# Důkaz, že na hráči záleží

Stav 26. 12. 2026, pravidla třetího kola: větší vzdálenost na začátku, výzbroj, miny, sestavy, průlet, zakryté kontakty.

Velí počítač na obou stranách. „Štáb“ je `poradit()` a zastupuje průměrného hráče. Obě strany plánují jen z toho, co vidí. Chyba (jedna směrodatná odchylka) u výsledků kolem poloviny: 24 bitev ±10 bodů, 40 ±8, 80 ±6, 120 ±5.

Měření mají tři stáří, u každé tabulky je uvedené:

- **A**: před srovnáním výzbroje.
- **B**: po srovnání výzbroje.
- **C**: po poslední změně, posádkám se při Ústupu vrací morálka 1,3 místo 1,2 za sekundu.

Zopakovat:

`npx esbuild mereni/dukaz.mts --bundle --platform=node --format=esm --outfile=/tmp/dukaz.mjs && node /tmp/dukaz.mjs stab,rovne,kousky,zasahy,formace,postoje 40`
`npx esbuild mereni/tazeni.mts --bundle --platform=node --format=esm --outfile=/tmp/tazeni.mjs && node /tmp/tazeni.mjs 12 vse stab --od=2025`

## Obtížnost rychlé bitvy (B, štáb proti soupeři, 40 bitev na buňku)

| Obtížnost | Cíl | Šarvátka | Bitva | Velkobitva | Průměr |
|---|---|---|---|---|---|
| Lehká | 85 % | 89 % | 90 % | 93 % | 90 % |
| Střední | 55 % | 55 % | 48 % | 50 % | 51 % |
| Těžká | 35 % | 30 % | 25 % | 28 % | 28 % |

Medián 7–9 kol. Před srovnáním výzbroje vyšlo 90 / 60 / 35 %. Těžká je teď o něco pod cílem.

## Tažení, střední obtížnost (štáb, 36 tažení)

Cíl: mise 1 snadná, ostatní 55–80 %. Sloučeno 12 a 14 tažení (B) a 10 tažení (C), chyba ±8 bodů. Flotila = kolik z původní hodnoty hráč do mise průměrně přivedl, lodě obou stran a ztráty v % přítomných po kolech jsou z B.

| Mise | Výhry 12 / 14 / 10 | Dohromady | Flotila | Lodí | Ztráty 1.–5. kolo |
|---|---|---|---|---|---|
| 1 První zvonění | 100 / 100 / 100 | 100 % | 100 % | 282 | 6,5 / 18,5 / 9,1 / 7,0 / 6,2 |
| 2 Zhasnutý Maják | 67 / 86 / 50 | 69 % | 91 % | 266 | 3,9 / 4,1 / 8,4 / 8,4 / 5,2 |
| 3 Zadní voj | 33 / 64 / 50 | **50 %** | 91 % | 288 | 2,6 / 11,5 / 11,7 / 7,8 / 5,0 |
| 4 Cizí tanker | 75 / 36 / 80 | 61 % | 82 % | 224 | 5,6 / 10,9 / 12,4 / 9,4 / 12,0 |
| 5 V mračnech | 100 / 71 / 80 | 83 % | 79 % | 203 | 2,2 / 9,0 / 8,0 / 6,8 / 6,7 |
| 6 Archiv na Io | 75 / 79 / 100 | 83 % | 77 % | 215 | 6,5 / 8,9 / 11,6 / 5,1 / 6,3 |
| 7 Nad kaňonem | 100 / 86 / 90 | **92 %** | 72 % | 179 | 1,5 / 8,5 / 11,9 / 9,2 / 6,5 |
| 8 Kdo velí | 58 / 93 / 50 | 69 % | 85 % | 167 | 1,5 / 5,4 / 6,2 / 5,5 / 9,3 |
| 9 Dvě vlajky | 67 / 57 / 90 | 69 % | 82 % | 374 | 4,9 / 11,8 / 8,7 / 8,5 / 9,7 |
| 10 Poslední směna | 83 / 100 / 90 | **92 %** | 78 % | 441 | 7,9 / 10,1 / 8,6 / 9,4 / 7,3 |
| 11 Noční Evropa | 92 / 71 / 60 | 75 % | 78 % | 939 | 5,8 / 12,0 / 10,6 / 7,9 / 6,5 |
| 12 Slunovrat | 50 / 57 / 70 | 58 % | 73 % | 880 | 4,0 / 7,4 / 7,3 / 9,1 / 6,2 |

Mise 7 a 10 jsou příliš snadné, mise 3 je pod cílem, 5 a 6 těsně nad ním. Síly soupeře se po srovnání výzbroje neladily. Ztráty po kolech jsou jen z prvních 12 tažení.

**Oslabená flotila** (A, 55 % lodí, 10 bitev na misi): 100, 100, 60, 70, 80, 80, 80, 60, 80, 90, 60, 40 %. Skoro jako běžná flotila, úleva pro oslabené je možná moc štědrá.

**Nudné strategie** (10 bitev na misi):

- „Všichni na nejbližšího“ (A): mise 1 60 %, **mise 2 100 %**, mise 10 30 %, jinde 0.
- „Jen stát“ (A): mise 1 80 %, mise 9 10 %, jinde 0.
- „Všichni couvají ke kraji“ (C): mise 1 60 %, 2 10 %, 3 40 %, 10 50 %, jinde 0.

## Výzbroj (B 80 bitev + C 40 bitev na výzbroj)

Jeden velitel má na všech svazech třídy danou výzbroj, druhý losovanou.

| Třída | Výzbroj | B | C | Dohromady |
|---|---|---|---|---|
| Fregaty | Clona | 53 % | 65 % | 57 % |
| | Lovecká | 50 % | 33 % | 44 % |
| | Minonosná | 48 % | 53 % | 50 % |
| Křižníky | Paprsková | 51 % | 55 % | 52 % |
| | Dělová | 50 % | 55 % | 52 % |
| | Smíšená | 49 % | 40 % | 46 % |

Před srovnáním měla Clona 70, Dělová 65 a Paprsková 33 %. Čísla B vznikla ze stejných losování, na kterých se ladilo, takže jsou trochu příznivá; C jsou nová.

Ostatní třídy (A, 40 bitev): stíhači přepadová 55, bombardovací 45, průzkumná 50; torpédovci těžká 55, rojová 55, zadní voj 40; bitevní ostřelovací 60, baterie 43, pevnostní 48 %.

## Sestavy (A, 40 bitev, proti losované sestavě)

Štít 60, půlměsíc 55, schodiště 53, kladivo 48, **kleště 35**, klín 50, karavana 58, **zadní voj 63 %**.

## Je na výběr? (B, 40 bitev na buňku)

Výhry velitele, který volbu nesmí použít, a velitele, který používá jen ji, proti volnému veliteli. Pod 50 % v prvním sloupci = volba je k něčemu. Chyba ±8, takže rozdíl do 16 bodů nic nedokazuje.

| Volba | Bez ní | Jen s ní |
|---|---|---|
| Stěna | 45 % | 28 % |
| Kužel | 45 % | 48 % |
| Koule | 53 % | 48 % |
| Rozptyl | 60 % | 50 % |
| Útok | 45 % | 43 % |
| Držet | 58 % | 53 % |
| Krýt | 50 % | – |
| Ústup | 45 % | 0 % |
| Soustředit palbu | 45 % | 40 % |
| Rozevřít řady | 38 % | 48 % |
| Plný tah | 55 % | 43 % |
| Vzpruha | 45 % | 45 % |
| Všechny zásahy | 45 % | – |
| Kousky velitelů | 38 % | – |
| Změna hladiny | 40 % | – |

## Velení proti pasivnímu (A, 24 bitev, Armagedon 8)

Velení proti pasivnímu vyhraje 100 % ve všech velikostech. Flotila o 25 % menší s velením proti pasivní plné 100 / 75 / 96 / 88 %.

## Vyrovnanost stran

Střední velitel na obou stranách, stejné flotily, výhry strany hráče.

| Bitva | B (24 bitev, Armagedon 8) | C (60 bitev, Armagedon 30) | Kola v C (10 % – medián – 90 %) |
|---|---|---|---|
| Šarvátka | 75 % | 42 % | 5–7–10 |
| Bitva | 50 % | 57 % | 7–9–11 |
| Velkobitva | 67 % | 57 % | 6–9–12 |
| Armagedon | 75 % | 60 % | 7–10–13 |

C dohromady 53 % z 210 bitev (cíl 50 ± 5). Obě měření dohromady 56 % z 290 bitev, chyba ±3: malá výhoda strany hráče vyloučená není. Na čas skončilo v C 7 z 210 bitev.

## Průlet a rychlost (A)

Stejné flotily, ztráty hráče a soupeře: pomalý průlet 30 a 43 %, střední 24 a 38 %, rychlý 20 a 24 %. Soupeř o 30 % slabší: 9–20 a 36–55 %.

Nejdelší plán soupeře v misi na vytíženém stroji 374–485 ms, hra proto plánuje po částech. Telefon neměřen.

## Co prokázané není

- Většina jednotlivých voleb. Bez zásahů se vyhrává skoro stejně (45 %), dřív to bylo 25–30 %. Nejblíž důkazu jsou kousky velitelů, Rozevřít řady a změna hladiny, i ty jen na jednu a půl odchylky.
- Užitek tříd ve flotile se s novými pravidly nepřeměřil.
- Oslabená flotila, sestavy, průlet a dvě z nudných strategií jsou měřené před srovnáním výzbroje.
- Čísla platí pro počítačového velitele, ne pro živého hráče.
