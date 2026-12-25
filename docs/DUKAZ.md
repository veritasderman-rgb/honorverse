# Důkaz, že na hráči záleží

Velí počítač na obou stranách. „Rozumné velení“ je střední obtížnost (`naplanuj`), „pasivní“ jsou výchozí rozkazy. Hlavní měření 50–100 bitev na řádek, chyba zhruba ±5 až ±7 procentních bodů. Zopakovat:

`npx esbuild mereni/dukaz.mts --bundle --platform=node --format=esm --outfile=/tmp/dukaz.mjs && node /tmp/dukaz.mjs vse 60`

## Podmínky vydání

| Podmínka | Cíl | Šarvátka | Bitva | Velkobitva | Armagedon |
|---|---|---|---|---|---|
| Velení proti pasivnímu | 85 % | 100 % | 100 % | 100 % | 100 % |
| O 25 % menší s velením proti pasivní | 60 % | 100 % | 100 % | 98 % | 100 % |
| Velení proti velení, výhry strany hráče | 50 % | 52 % | 47 % | 58 % | 50 % |
| Konec mezi 5. a 10. kolem | většina | 53 % | 82 % | 78 % | 85 % |
| Kola (10 % – medián – 90 %) | 5–9 | 3–5–7 | 4–6–7 | 4–5–7 | 7–9–11 |
| Rozhodla vlajková / rozprášení / čas | – | 52/47/2 | 32/68/0 | 8/92/0 | 20/75/5 |

Velitel pozná, že protivník stojí na místě, a útočí podle toho. Bez téhle úvahy vyhrál o 25 % menší flotilou ve velkobitvě jen 13 % (starší čísla pravidel).

## Spád (ztráty v % flotily po kolech, velení × velení)

| Bitva | 1. | 2. | 3. | 4. | 5. | 6. |
|---|---|---|---|---|---|---|
| Šarvátka | 4,6 | 20,8 | 15,4 | 9,1 | 8,0 | 5,1 |
| Bitva | 5,3 | 15,3 | 14,1 | 9,6 | 6,0 | 5,0 |
| Velkobitva | 4,8 | 18,5 | 16,4 | 11,1 | 8,6 | 7,5 |
| Armagedon | 6,0 | 14,1 | 11,9 | 9,1 | 6,9 | 5,6 |

## Je na výběr?

Výhry velitele, který volbu nesmí použít, a velitele, který používá jen ji, proti volnému veliteli. Pod 50 % v prvním sloupci = volba je k něčemu. Pod 50 % ve druhém = nestačí sama.

| Volba | Bez ní | Jen s ní |
|---|---|---|
| Stěna | 41 % | 28 % |
| Kužel | 47 % | 55 % |
| Koule | 42 % | 38 % |
| Rozptyl | 52 % | 36 % |
| Útok | 48 % | 43 % |
| Držet | 44 % | 51 % |
| Krýt | 46 % | – |
| Ústup | 54 % | 1 % |
| Soustředit palbu | 39 % | 44 % |
| Rozevřít řady | 47 % | 34 % |
| Plný tah | 50 % | 30 % |
| Vzpruha | 42 % | 46 % |
| Změna hladiny | 33 % | – |

| Třída (bitva) | Místo jednoho křižníku | Celá flotila jen z ní | Flotila bez ní |
|---|---|---|---|
| Stíhači | 40 % | 40 % | 60 % |
| Fregaty | 36 % | 4 % | 22 % |
| Torpédovci | 60 % | 12 % | 38 % |
| Křižníky | – | 2 % | – |
| Bitevní lodě | 50 % | 38 % | 34 % |

## Výška je zbraň

Křižníky proti stěně křižníků (30 lodí), jedno kolo z místa. Obránce míří na jiný svaz před sebou.

| Odkud | Formace útočníka | Zničil | Ztratil |
|---|---|---|---|
| zepředu | Stěna | 3,5 | 3,4 |
| zepředu | Rozptyl | 0,1 | 2,9 |
| shora | Rozptyl | 5,7 | 0,0 |
| z boku | Stěna | 12,6 | 0,0 |
| zezadu | Stěna | 13,6 | 3,7 |

## Stanice, odhad, obtížnost

- Stanice náhodně darovaná jedné straně na začátku 4. kola: držitel vyhraje 59 %, od 1. kola 67 %. Vítěz ji sice drží v 80–91 % bitev, ale hlavně proto, že silnější ji snáz obsadí: dřív, s vypnutými účinky, vyhrával první držitel taky 85 %.
- Odhad při známých záměrech: 89–90 % skutečností padne do ukázaného rozmezí.
- Střední × lehká 100 %, těžká × střední 74 %, lehká × pasivní 93 %.
- Povahy: útočný × opatrný 55 %, obchvatný × opatrný 47 %, obchvatný × útočný 47 %.
- Plánování na měřicím stroji: střední do 60 ms, těžká průměr do 99 ms, nejvíc 152 ms. Telefon neměřen.

## Co prokázané není

- Rozptyl, Ústup a Plný tah: velitel bez nich neprohrává častěji. Rozptyl má jasnou situaci při útoku shora, u Ústupu a Plného tahu ji měření nenašlo.
- Stíhači: flotila bez nich vyhrává 60 %.
- Čísla platí pro počítačového velitele, ne pro živého hráče.
- Hlavní tabulky vznikly těsně před zmenšením náhodného rozptylu palby z ±6 na ±4 %. Kontrola potom (20 bitev) potvrdila jen první dva řádky podmínek a odhad.
