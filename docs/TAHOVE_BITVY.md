# Tahové bitvy, Výprava a Dobývání Pomezí

Tři režimy z prosince 2026. Vznikly z jedné výtky: hráč pošle lodě proti sobě a vyhraje větší flotila.

## Co ukázalo měření staré bitvy

`scripts/audit-vliv.mts` pustí každou misi kampaně s nečinným hráčem, s „línou“ taktikou (všichni na nejbližšího) a s jednoduchým taktikem.

- Nečinný hráč vyhrál jen misi 8 a vedlejší operaci 1, obě pokaždé. V misi 8 rozkazy dokonce škodily (nečinný 100 %, taktik 40 %).
- Ve většině porovnatelných misí dopadl líný stejně jako taktik, lišily se jen ztráty.
- Část misí automatičtí hráči neumí vůbec, tam audit nic neříká.

Kampaň se tu neměnila. Nové režimy mají vlastní bitvu.

## Z čeho jsme se učili

| Hra | Co si bereme |
|---|---|
| Into the Breach | nepřítel ukáže záměr předem, nic nehází kostkou, předpověď je přesná |
| BattleStar Galactica Deadlock, Frozen Synapse | obě strany táhnou naráz, rozhoduje odhad místa |
| Homeworld | třetí rozměr, putující flotila, zajímání lodí, malovaná obloha, pohled senzorů |
| FTL | cesta s volbou, stíhači v zádech, každá oprava něco stojí |
| Star Trek | rada na můstku, dva hlasy proti sobě, velitelský deník, štíty |

Bereme principy. Jména, lodě, tvary ani texty cizích děl ve hře nejsou a nesmějí být.

## Tahová bitva (`src/bitva`, `src/ui/bitva`)

Deska z šestiúhelníků ve třech výškách, nejvýš 9 kol. Každá loď dostane pole, výšku, natočení a jednu akci. Pak se provede: pohyb, energetické zbraně, dopad raket, nové salvy.

Co rozhoduje víc než počet lodí:

1. **Natočení.** Plnou salvu pálí bok a jen bok má štít. Příď a záď dostávají dvojnásob.
2. **Souběh.** Obrana sestřelí za kolo jen určitý počet raket. Salva zdálky letí dvě kola, zblízka jedno, a tak se dá načasovat společný dopad.
3. **Odvalení.** Klín zastaví vše z vlastní výšky, třikrát za bitvu. Shora a zdola je loď naopak odkrytá.
4. **Místo.** Oběžná dráha (zlatá pole) dává body, měsíce kryjí zblízka, asteroidy půlí salvy.
5. **Posádka.** Druhá akce, přesměrování salvy, nouzový tah, zahlcení kanálů.

`proved(stav, tahy)` je čistá funkce. Stejná počítá předpověď u lodí i skutečné kolo, takže se nikdy nerozejdou.

**Mlhovina** (fialová pole): dovnitř ani ven nikdo nezaměří dál než na dvě pole a letící salva cíl ztratí. **Erupce** (lišta nahoře): v ohlášeném kole hvězda spálí všechny rakety v letu, salvy odpálené až v tom kole přežijí.

Kamera po každém kole najede na lodě. Když si ji hráč nastaví sám, nechá ji být až do tlačítka „Celá deska“.

Pravidla, která při měření jen brzdila a jsou pryč: planeta uprostřed desky (schovávačka), skrytá ochrana klínem při strmé palbě, zákaz odvalit se dvakrát po sobě, výjimka pro energii strmě nahoru.

### Kolik záleží na hráči (automatičtí hráči, vyrovnané i slabší sestavy)

| Hráč | Výhry |
|---|---|
| pošle lodě proti sobě | 0 až 7 % |
| kapitáni bez velitele | asi 35 % |
| velitel, který čte záměry nepřítele | asi 75 % |

Čísla jsou z desítek bitev na sestavu, ne z hraní lidí. Hlídají je `tests/bitva.test.ts` a `tests/vyprava.test.ts`.

## Výprava (`src/vyprava`, `src/ui/vyprava`)

Archa Kolébka letí devíti skoky domů. Flotila, škody i kapitáni přecházejí z bitvy do bitvy. Náskok před stíhači ubývá těžbou a zdržováním. Osmnáct rozhodnutí na můstku má vždy dva hlasy proti sobě a cenu složenou z dat, ne z textu. Některá se vrátí u brány (`stopy`). Deník se píše ze skutečných událostí.

**Tadeo Arriaga** z kampaně letí Výpravě v patách na lodi Regulus (`lovec` ve stavu). Potkáme ho ve třetím a šestém sloupci, když nás stíhači doženou, a u brány. Poškození si nese dál, zčásti ho opraví a s každým setkáním přidá jednu obranu (nejvýš tři). Když se vzdá nebo ho najdeme bez motoru, rozhoduje se o něm na můstku. Kdo mu pomůže, tomu u brány nepošle druhou vlnu.

**Brána** není na vydržení: Kolébka musí do deseti kol projet pravým okrajem. První verze („přežij osm kol“) se dala odsedět i s jediným torpédoborcem.

Automatičtí hráči, 16 her na obtížnost, kolikrát dojeli:

| Obtížnost | útok „všichni dopředu“ | kapitáni | velitel |
|---|---|---|---|
| Klidnější | 0 | 15 | 16 |
| Těžká | 0 | 9 | 12 |
| Zoufalá | 0 | 7 | 11 |

**Začátky.** Vyplout se dá čtyřmi způsoby (`STARTY`): Hlídka (tři lodě), Hradba (těžký křižník, méně paliva), Veteráni (dvě lodě, kapitáni se schopností), Dílna (dva torpédoborce, plné sklady). Na Těžké cestě dojel domů ve 12 hrách bot „kapitáni“ 6, 5, 6 a 5krát, „velitel“ 8, 9, 10 a 10krát. Pět nejlepších cest se pamatuje v prohlížeči; body (`skore`) slouží jen k porovnání vlastních výprav.

**Soutěžení bez serveru** (`src/ui/vyzva.ts`). Výprava dne má pro všechny stejnou cestu a počítá se první pokus. Po konci Výpravy i Pomezí jde poslat odkaz `#vyzva=…` se stejnou mapou, podmínkami a body k překonání. Body v odkazu nikdo neověřuje. Veřejný žebříček by chtěl nové povolené `mission_id` v databázi, to je zásah do ostrého provozu a zatím není.

## Operace (`src/bitva/operace.ts`)

Deset ručně postavených bitev, každá na jeden trik. Test hlídá, že žádnou nevyhraje útok „všichni dopředu“ a že každou jde vyhrát. První dvě ukazují jen část tlačítek a důstojníků (`skryj`), nově odemčené mají v další bitvě tečku.

## Dobývání Pomezí (`src/pomezi`, `src/ui/pomezi`)

Stavba a boj o sektor. Bitvy se hrají stejnou tahovou bitvou. Před bitvou hráč vidí přesný výsledek bez sebe, po bitvě rozdíl. Moduly, kapitáni se schopnostmi, odříznutá soustava vyrábí polovinu, na pomoc letí lodě ze sousedství. Území na mapě počítá shader z poloh soustav: hranice vznikne tam, kde se pole dvou stran potkají.

## Grafika

- Při provádění kola kameru vede `rezie()` v `obrazovka.ts`: let, palba zblízka, dopady, odpaly. Na velký zásah stříhá `film.ts`. Kdo kamerou pohne, převezme ji do konce kola; při omezeném pohybu v systému se nehýbe.
- Nové režimy a three.js se stahují až na klepnutí (`src/ui/rezimy.ts`), test hlídá, že hlavní balík zůstane bez nich.
- Planeta pod bojištěm se jednou spočítá na grafice do dvou textur a pak se jen osvětluje (`src/ui/bitva/planeta.ts`): oceán, poušť, skála, láva, led, plyn, u části noční strana.
- Modely `brana`, `kolebka`, `dul`, `rafinerie`, `habitat`, `laborator`, `pevnost` staví Blender (`tools/blender/stavby.py`).
- Bez WebGL se stejná data kreslí na plochu.

## Co není ověřené

- Plynulost na telefonu. Na RTX 5070 v Chromu měřeno 25. 12. 2026: Výprava kolem 3 ms na snímek, Pomezí 2,8 ms, bitva deseti lodí 3,4–3,9 ms se špičkou 11 ms.
- Obtížnost pro živé hráče.
