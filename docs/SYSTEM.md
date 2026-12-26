# Plavba: hra na úrovni celého systému

Zadání Josefa (25. 12.): příběh unikající a manévrující flotily, létat po celém hvězdném systému, aby to nebyl jen nahuštěný boj, ale taktika a připravené formace. Inspirace vojenskou SF obecně (zpoždění světla, průlety, body skoku). Žádná jména, děj, názvy zbraní ani lodí z knih; všechno naše: Majáky, Prstenec, Varga…

## Základ
- Mapa systému ve 3D (rovina plus výška nad ekliptikou): slunce, planeta, měsíce, pás kamení, stanice, Majáky (průchody). Jednotka = **světelná minuta**, mapa asi 60 × 60 × 16.
- Tah = **jedna hodina**. Obě strany táhnou naráz, pak se hodina přehraje (několik vteřin, dá se zrychlit). Plavba systémem trvá 10–20 tahů, 10–15 minut hraní i se střety.
- **Uskupení**: hráč má flotilu rozdělenou na 1–4 uskupení (sada svazů, vlajková v jednom z nich). Dělí a slučuje je kdykoli jsou u sebe.
- **Setrvačnost**: uskupení má rychlost (vektor). Rozkaz mění kurz a rychlost jen o tolik, co dovolí nejpomalejší loď, a stojí to palivo. Let bez motoru je zdarma. Mapa ukazuje dráhu na příští 3 hodiny a kužel, kam se ještě dá dostat.
- **Zpoždění světla**: soupeře vidíš tam, kde byl před tolika minutami, kolik je to světelných minut. Od té doby je v kuželu možných poloh. Stejně tak on vidí tvůj manévr se zpožděním: změna kurzu těsně po tom, co se na něj „podíval“, ho nachytá. Planeta a pás kamení výhled zakrývají, vypnuté motory zkracují dálku, na kterou je tě vidět.
- **Rozkazy uskupení**: letět na místo · střetnout se (počítá předstih na místo setkání) · míjet na dálku · držet se v zákrytu · tiše plout (motory vypnuté) · doplnit u stanice nebo ledového měsíce (palivo, torpéda, miny; trvá hodiny) · položit miny · projít Majákem.
- **Sestava**: každé uskupení letí v připravené sestavě flotily (SESTAVY v src/jadro), v ní vstoupí do střetu.

## Střet
Když se dráhy dvou uskupení během hodiny přiblíží na 0,5 světelné minuty a aspoň jedno chce boj, vznikne taktická bitva. Mapa určuje, jak začne:
| Co se stalo na mapě | Co z toho je v bitvě |
| --- | --- |
| Vysoká vzájemná rychlost | **Průlet**: jen 4 kola, svazy se minou, palba je méně přesná, pak se strany rozletí |
| Podobný směr a rychlost | **Souboj**: plná bitva, 10–12 kol |
| Odkud jsem přiletěl | strana a hladina, na které začínám (z boku, shora, zezadu za prchajícím) |
| Kdo koho viděl později | překvapený nemá fázi rozestavení a první kolo neurčuje výzbroj |
| Pás kamení, stanice, miny na místě | pole, stanice a minová pole v bitvě |
| Připravená sestava | výchozí rozestavení |
Ztráty, náboje a palivo zůstávají. Po střetu je flotila rozptýlená a hodinu se řadí. Poražený může prchat, vítěz sbírat čluny (čas, nebo lidé).

## Režimy
1. **Průlom** (samostatný režim v menu): proveď flotilu třemi vygenerovanými systémy k domácímu Majáku. Mezi systémy volba cesty (kratší a hlídaná, delší a prázdná, se zásobami), události, dočasná vylepšení. Jedna výprava 40–60 minut, ukládá se, skóre do síně slávy.
2. **Tažení**: každá kapitola (Saturn, Jupiter, Mars, Země) se hraje na mapě svého prostoru. Příběhové mise jsou místa na mapě, mezi nimi pronásledování, zásoby a volitelná setkání. Příběh, volby a zadání misí se nemění; dnešní mapa tažení zůstává jako přehled.

## Soupeř
Pronásledovatelé (2–4 uskupení) mají stejná pravidla i stejné zpoždění: rozhodují podle toho, co vidí, odhadují, kam letíš, zavírají Majáky, dávají návnady. Obtížnost mění počet a předvídavost, ne pravidla.

## Rozhraní modulů
- `src/system/typy.ts` smlouva · `src/system/` čistá pravidla bez DOM, deterministická, s testy · `src/scena/system/` 3D mapa · `src/ui/system.tsx` ovládání · `src/hra/` spojení.
- Střet → taktika: `zadaniStretu(stav, stret): ZadaniMise` (novaMise), zpět `vysledekStretu(stav, stret, bitva): StavSystemu`.
