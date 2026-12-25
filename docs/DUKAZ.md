# Důkaz, že na hráči záleží

Stav 25. 12. 2026 před třetím kolem (větší vzdálenost na začátku, výzbroj). To čísla změní a všechno je potřeba přeměřit.

Velí počítač na obou stranách. „Štáb“ je `poradit()` a zastupuje průměrného hráče. Chyba (jedna směrodatná odchylka): 52 bitev ±7 bodů, 90 bitev ±5, 120 bitev ±4,5. Zopakovat:

`npx esbuild mereni/dukaz.mts --bundle --platform=node --format=esm --outfile=/tmp/dukaz.mjs && node /tmp/dukaz.mjs vse 60`
`npx esbuild mereni/tazeni.mts --bundle --platform=node --format=esm --outfile=/tmp/tazeni.mjs && node /tmp/tazeni.mjs 26 vse stab,hromada,stat,utek`

## Podmínky vydání (30 bitev na buňku)

| Podmínka | Cíl | Šarvátka | Bitva | Velkobitva | Armagedon |
|---|---|---|---|---|---|
| Velení proti pasivnímu | 85 % | 100 % | 100 % | 100 % | 100 % |
| O 25 % menší s velením proti pasivní | 60 % | 100 % | 100 % | 100 % | 100 % |
| Velení proti velení, výhry strany hráče | 50 % | 53 % | 53 % | 57 % | 70 % |
| Konec mezi 5. a 10. kolem | většina | 70 % | 77 % | 90 % | 90 % |
| Kola (10 % – medián – 90 %) | 5–9 | 3–6–8 | 4–6–7 | 4–6–8 | 5–7–10 |

## Obtížnost rychlé bitvy (štáb proti soupeři, 40 bitev na buňku)

| Obtížnost | Cíl | Šarvátka | Bitva | Velkobitva | Průměr |
|---|---|---|---|---|---|
| Lehká | 85 % | 90 % | 88 % | 83 % | 87 % |
| Střední | 60 % | 65 % | 45 % | 55 % | 55 % |
| Těžká | 35 % | 43 % | 30 % | 35 % | 36 % |

Střední pak dostala o dva pokusy méně (39 místo 41 nanečisto přehraných kol), samostatně to měřené není.

## Tažení, střední obtížnost (štáb, 52 bitev na misi)

Flotila = kolik z původní hodnoty hráč do mise průměrně přivedl. Ztráty = lodě obou stran v % přítomných po kolech 1–5.

| Mise | Cíl | Výhry | Flotila | Lodí | Ztráty 1. / 2. / 3. / 4. / 5. kolo |
|---|---|---|---|---|---|
| 1 První zvonění | 85 % | 100 % | 100 % | 282 | 5,0 / 21,2 / 12,8 / 6,1 / 5,7 |
| 2 Zhasnutý Maják | 85 % | 65 % (jiné seedy 90 %, dohromady 78 %) | 91 % | 278 | 1,6 / 10,9 / 10,4 / 6,8 / 5,8 |
| 3 Zadní voj | 60–75 % | 69 % | 88 % | 286 | 4,3 / 12,3 / 13,8 / 7,3 / 5,2 |
| 4 Cizí tanker | 60–75 % | 75 % | 78 % | 221 | 6,8 / 14,9 / 15,5 / 10,3 / 9,0 |
| 5 V mračnech | 60–75 % | 68 % | 77 % | 223 | 6,1 / 9,2 / 9,9 / 7,2 / 8,7 |
| 6 Archiv na Io | 60–75 % | 64 % | 74 % | 206 | 2,2 / 10,5 / 10,8 / 9,8 / 9,0 |
| 7 Nad kaňonem | 60–75 % | 68 % | 70 % | 175 | 2,0 / 12,2 / 11,9 / 10,4 / 9,4 |
| 8 Kdo velí | 60–75 % | 69 % | 80 % | 184 | 2,8 / 10,0 / 13,4 / 9,2 / 9,4 |
| 9 Dvě vlajky | 50–60 % | 64 % | 71 % | 354 | 6,1 / 12,3 / 12,5 / 9,4 / 8,9 |
| 10 Poslední směna | 50–60 % | 54 % | 71 % | 430 | 7,7 / 10,3 / 10,9 / 10,4 / 9,3 |
| 11 Noční Evropa | 50–60 % | 58 % | 70 % | 939 | 4,9 / 11,8 / 11,5 / 9,8 / 7,9 |
| 12 Slunovrat | 50–60 % | 70 % | 70 % | 881 | 5,7 / 11,2 / 11,1 / 9,5 / 7,8 |

Slunovrat podle cesty: mezi nimi 64 % (14 bitev), proti Prstenci 78 % (18), proti Radě 65 % (20). Rozdíly jsou v chybě měření.

**Oslabená flotila** (55 % lodí, mise 1–9, 18 bitev na misi, před posledním doladěním): 100, 100, 89, 72, 50, 39, 83, 39, 67 %. Před úpravou síly soupeře měly mise 4–7 13, 0, 6 a 0 %. Plná flotila se po poslední úpravě neměřila.

**Nudné strategie** (16 bitev na misi, před posledním doladěním): „všichni na nejbližšího“ vyhraje misi 2 (69 %) a 10 (31 %), jinde 0 %. „Jen stát“ nevyhraje nikde víc než 13 %. „Všichni couvají ke kraji“ vyhrávala misi 3 na 100 % a 11 na 85 %. Soupeř teď couvající flotilu pronásleduje a zálohy přilétají z boku: mise 11 klesla na 35 % (štáb tehdy 55 %), mise 3 zůstala na 100 %, ale stojí 28 % flotily místo 10 %.

## Je na výběr? (90 bitev na buňku, třídy 80)

Výhry velitele, který volbu nesmí použít, a velitele, který používá jen ji, proti volnému veliteli. Pod 50 % v prvním sloupci = volba je k něčemu.

| Volba | Bez ní | Jen s ní |
|---|---|---|
| Stěna | 46 % | 14 % |
| Kužel | 46 % | 58 % |
| Koule | 52 % | 28 % |
| Rozptyl | 46 % | 37 % |
| Útok | 47 % | 47 % |
| Držet | 43 % | 41 % |
| Krýt | 54 % | – |
| Ústup | 48 % | 6 % |
| Soustředit palbu | 38 % | 49 % |
| Rozevřít řady | 52 % | 27 % |
| Plný tah | 51 % | 33 % |
| Vzpruha | 50 % | 36 % |
| Všechny zásahy | 30 % | – |
| Kousky velitelů | 26 % | – |
| Změna hladiny | 32 % | – |

| Třída (bitva) | Místo jednoho křižníku | Celá flotila jen z ní | Flotila bez ní |
|---|---|---|---|
| Stíhači | 49 % | 40 % | 49 % |
| Fregaty | 59 % | 10 % | 26 % |
| Torpédovci | 46 % | 5 % | 53 % |
| Křižníky | – | 3 % | – |
| Bitevní lodě | 50 % | 18 % | 48 % |

Povahy: útočný × opatrný 49 %, obchvatný × opatrný 44 %, obchvatný × útočný 57 %. Kousky padají průměrně ve 2.–4. kole, v prvním nikdy.

Plánování na měřicím stroji: střední průměr do 47 ms, těžká do 62 ms, nejvíc 129 ms. V misích na vytíženém stroji až 480 ms, hra proto plánuje po částech. Telefon neměřen.

## Co prokázané není

- Krýt, Rozevřít řady, Plný tah, Vzpruha, Ústup a Koule: velitel bez nich neprohrává častěji, měření jejich užitek nenašlo.
- Flotila bez torpédovců nebo bez bitevních lodí si nepohorší.
- Mise 1 je pro štáb zadarmo a začátečníkovi, který jen útočí, se nová čísla neměřila (při silnějším soupeři nevyhrál ani jednou, při slabším 67 %).
- Armagedon hráč × hráč 70 % je jen z 30 bitev; jestli má strana hráče výhodu, se musí doměřit.
- Čísla platí pro počítačového velitele, ne pro živého hráče.
