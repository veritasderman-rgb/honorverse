-- Ochrana žebříčku (wob_scores) proti nesmyslným zápisům a spamu.
--
-- NENASAZUJE SE SAMA: sloučení PR ani Vercel build ji nespustí. Spusť ji ručně
-- (Supabase → SQL Editor) v projektu wall-of-battle, nejdřív na kopii.
-- Existující řádky nemění ani nekontroluje; platí jen pro nové zápisy.
--
-- Po změně misí, cílů nebo násobičů skóre aktualizuj tabulku stropů níže
-- (shodu s hrou hlídá tests/leaderboard.test.ts) a funkci spusť znovu.
--
-- Vrácení: drop trigger wob_scores_guard on public.wob_scores;
--          grant insert on public.wob_scores to anon;
begin;

-- bez RLS by následující kroky dávaly falešný pocit bezpečí
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.wob_scores'::regclass) then
    raise exception 'wob_scores nemá zapnuté RLS, migrace končí beze změny';
  end if;
end $$;

-- Klient smí jen vkládat, a to jen sloupce, které hra posílá
-- (id, created_at a další sloupce podvrhnout nejde).
revoke insert, update, delete, truncate on public.wob_scores from public, anon, authenticated;
grant insert (mission_id, nickname, email, consent, score, time_s, losses, launched, hits)
  on public.wob_scores to anon, authenticated;

-- Jednoduchý view je v Postgresu zapisovatelný a může obejít RLS tabulky.
revoke insert, update, delete, truncate on public.wob_leaderboard, public.wob_overall
  from public, anon, authenticated;

-- mimo schéma public = nedostupné přes API
create schema if not exists wob_private;
revoke all on schema wob_private from public;

-- počítadlo zápisů; IP zůstává jen po dobu limitu (maže se při dalším zápisu)
create table if not exists wob_private.score_rate (
  client text not null,
  window_start timestamptz not null,
  n integer not null,
  primary key (client, window_start)
);
revoke all on wob_private.score_rate from public;

create or replace function wob_private.guard_score() returns trigger
language plpgsql security definer set search_path = ''
as $fn$
declare
  max_score integer;
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip_key text;
  max_writes integer := 10;  -- zápisů z jedné IP za 10 minut
  win timestamptz := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  used integer;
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
    ('side01', 3960),
    ('side02', 4680),
    ('side03', 6030)
  ) as m(id, max_score) where m.id = new.mission_id;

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
      -- cf-connecting-ip nastavuje Cloudflare před Supabase; začátek
      -- x-forwarded-for si může klient vymyslet, proto se nepoužívá
      ip_key := headers->>'cf-connecting-ip';
      -- IPv6: celý rozsah /64 patří jedné přípojce
      ip_key := case when family(ip_key::inet) = 6
        then network(set_masklen(ip_key::inet, 64))::text else host(ip_key::inet) end;
    exception when others then
      ip_key := null;
    end;
    if ip_key is null then
      ip_key := 'bez-ip';  -- společný, volnější příděl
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

drop trigger if exists wob_scores_guard on public.wob_scores;
create trigger wob_scores_guard before insert on public.wob_scores
  for each row execute function wob_private.guard_score();

commit;
