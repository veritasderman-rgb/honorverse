-- Žebříček denní bitvy: mission_id 'daily-RRRR-MM-DD'.
--
-- NENASAZUJE SE SAMA. Spusť ručně (Supabase → SQL Editor) PO migraci
-- 20261221120000_ochrana_zebricku.sql. Dokud neproběhne, hra zápis denní bitvy
-- nechá jen v zařízení.
--
-- POZOR na celkové pořadí: view wob_overall v repozitáři není. Pokud sčítá
-- nejlepší skóre per mission_id, denní bitvy do něj po spuštění začnou růst
-- každý den. Před spuštěním zkontroluj `select pg_get_viewdef('public.wob_overall')`
-- a do view přidej podmínku:  where mission_id not like 'daily-%'
--
-- Server neumí ověřit „jeden pokus denně" (hra ho hlídá jen u sebe).
--
-- Vrácení: znovu spustit create or replace function z předchozí migrace.
begin;

create or replace function wob_private.guard_score() returns trigger
language plpgsql security definer set search_path = ''
as $fn$
declare
  max_score integer;
  den date;
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip_key text;
  max_writes integer := 10;  -- zápisů z jedné IP za 10 minut
  win timestamptz := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  used integer;
  today date := (now() at time zone 'utc')::date;
begin
  -- strop skóre mise = maxScore() v src/ui/leaderboardRules.ts
  select m.max_score into max_score from (values
    ('mission00', 1800),
    ('mission01', 3600),
    ('mission02', 3960),
    ('mission03', 3960),
    ('mission04', 5005),
    ('mission05', 4680),
    ('mission06', 4020),
    ('mission07', 5400),
    ('mission08', 5400),
    ('mission09', 6480),
    ('mission10', 7200),
    ('mission11', 9625),
    ('mission12', 5040),
    ('mission13', 5775),
    ('mission14', 5400),
    ('mission15', 5760),
    ('mission16', 6930),
    ('mission17', 6160),
    ('mission18', 6120),
    ('mission19', 6545),
    ('mission20', 6480),
    ('mission21', 7790),
    ('mission22', 6970),
    ('mission23', 7700),
    ('mission24', 7315),
    ('mission25', 7200),
    ('mission26', 6365),
    ('mission27', 8640),
    ('mission28', 9020),
    ('mission29', 9625),
    ('mission30', 3850),
    ('side01', 3960),
    ('side02', 4680),
    ('side03', 6030)
  ) as m(id, max_score) where m.id = new.mission_id;

  -- denní bitva: jen dnešní (a včerejší, rozehraná přes půlnoc) datum UTC
  if new.mission_id ~ '^daily-[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    begin
      den := substr(new.mission_id, 7)::date;
    exception when others then
      den := null;
    end;
    if den between today - 1 and today then
      max_score := 5250;
    end if;
  end if;

  -- hlášky záměrně neopakují, co klient poslal
  if not coalesce(
    max_score is not null
    and new.score between 1 and max_score
    and new.time_s between 1 and 1000000
    and new.losses between 0 and 100
    and new.launched between 0 and 100000
    and new.hits between 0 and new.launched
    and char_length(new.nickname) between 2 and 24
    and new.nickname = btrim(new.nickname)
    and new.nickname !~ '[\u0001-\u001f\u007f-\u009f<>&"`\\\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
    and new.consent is not null
    and (new.email is null or (
      new.consent and char_length(new.email) <= 254
      and new.email ~ '^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$')),
    false)
  then
    raise exception using errcode = 'check_violation', message = 'invalid score entry';
  end if;

  -- limit jen pro zápisy přes API (SQL editor hlavičky nemá)
  if headers is not null then
    begin
      ip_key := headers->>'cf-connecting-ip';
      ip_key := case when family(ip_key::inet) = 6
        then network(set_masklen(ip_key::inet, 64))::text else host(ip_key::inet) end;
    exception when others then
      ip_key := null;
    end;
    if ip_key is null then
      ip_key := 'bez-ip';
      max_writes := 60;
    end if;

    delete from wob_private.score_rate where window_start < win;
    insert into wob_private.score_rate as r values (ip_key, win, 1)
      on conflict (client, window_start) do update set n = r.n + 1
      returning r.n into used;
    if used > max_writes then
      raise sqlstate 'PGRST' using
        message = '{"code":"429","message":"too many submissions"}',
        detail = '{"status":429,"headers":{"Retry-After":"600"}}';
    end if;
  end if;
  return new;
end $fn$;
revoke all on function wob_private.guard_score() from public;

commit;
