# Velkoadmirál – plán práce

Pracovní název. Tahová vesmírná bitva stovek až tisíců lodí ve 3D. Hráč velí 5–9 svazům, obě strany plánují naráz, 20 sekund boje se pak přehraje. Stará hra je ve větvi `claude/archiv-wall-of-battle`.

## Co musí platit
1. Na hráči záleží: dobře vedená slabší flotila porazí silnější. Měří se, viz Důkaz.
2. Dopad každého rozkazu je vidět předem (odhad) i potom (bilance).
3. Výška je zbraň: shora a zdola se trefuje slabá strana stěny.
4. Velí se svazům, nikdy jednotlivé lodi. Kolo zvládnu zadat do minuty.
5. Málo textu a panelů: jedna spodní lišta, detail vybraného svazu, scéna je hlavní.
6. Žádné klíny, žádné boční štíty, žádná jména, lodě ani pojmy z Weberových knih, Homeworldu, Star Treku nebo Star Wars.
7. Běží v prohlížeči na počítači i telefonu (dotyk, od 360 px na šířku i na výšku).
8. Čeština v celé hře, krátké věty.

## Kolo
1. Soupeř naplánuje rozkazy (nekouká na hráče). Hráč vidí záměry; část je utajená podle obtížnosti.
2. Hráč zadá svazům: kam (x, z, hladina), formaci, postoj, cíl, případně zásah velení (3 body za kolo).
3. Při každé změně se kolo potichu spočítá a ukáže odhad ztrát a zásahů.
4. Provést: kolo se spočítá jednou deterministicky → `ZaznamKola`. Scéna, zvuk a UI jen přehrávají záznam.
5. Shrnutí kola, další kolo.

Konec: zničená nebo zlomená vlajková loď, rozprášená flotila, nebo vypršená kola (rozhodnou body). Stanice uprostřed: kdo ji drží, má palebnou podporu, opravy a každé druhé kolo posily.

## Části a vlastníci (každý píše jen do své složky)
| Část | Složka | Smlouva |
|---|---|---|
| Jádro bitvy | `src/jadro/` (mimo typy.ts), `tests/jadro*` | `src/jadro/index.ts`: `novaBitva(n)`, `provedKolo(stav, rozkazy)`, `odhad(stav, rozkazyHrace, zamery)`, `vychoziRozkaz(stav, id)`, `dosahLetu(svaz, formace, zasah, hladina)`, `urciSmer(cil, odkud)` |
| Soupeř a důkaz | `src/souper/`, `mereni/`, `tests/souper*` | `naplanuj(stav, strana): Rozkaz[]`, `zamery(stav, rozkazy): Zamer[]`, `poradit(stav, hotove): Rozkaz[]` |
| Lodě a boj ve 3D | `src/scena/` (mimo plan/) | `vytvorScenu(kontejner): Scena` |
| Plánování ve 3D | `src/scena/plan/` | `vytvorPlan(jeviste): PlanVrstva` |
| Rozhraní | `src/ui/` | `pripojUI(koren, hra)` (Preact, TSX) |
| Modely a svět | `tools/`, `public/modely/`, `public/svet/` | `public/modely/index.json` |
| Zvuk | `src/zvuk/` | `vytvorZvuk(): Zvuk` |
| Spojení | `src/hra/`, `src/main.ts`, konfigurace | hlavní vlákno |

## Formace ve scéně
Místo lodi `i` ve formaci počítá sdílené `src/scena/lode/formace.ts`: `misto(formace, i, pocet, rozestup): Vec3` v osách svazu (−z = čelo, +y = nahoru). Používají ho lodě, plánovací vrstva (obrys) i efekty.

## Modely
`public/modely/index.json`: `{ "vladar": { "delka": 1, "lod": ["vladar-0.glb","vladar-1.glb","vladar-2.glb","vladar-3.glb"] } }`. Loď má délku 1, příď na −z, nahoru +y, střed v počátku. Jedna geometrie, jeden materiál, komprese EXT_meshopt_compression.
- `COLOR_0`: rgb = barva lineárně, a = svit (0 nic, 1 naplno; okna a motory).
- `COLOR_1`: r = maska barvy strany, g = zastínění (1 otevřené), b = holý kov, a = motor.
- Trojúhelníky lodí: LOD0 13–42 tisíc, LOD1 1,2–4,1 tisíce, LOD2 250–930, LOD3 110–220. Stanice 158 a 14 tisíc, kameny 3 000 a 200.
- Vše se staví skripty: `node tools/modely.mjs [jména]` (návrhy v `lode.mjs`), `node tools/stanice.mjs`, `node tools/kameny.mjs <skeny>`, `python3 tools/povrch.py <ambientCG> <Poly Haven>`. Společné díly jsou ve `stavebnice.mjs`. Zdroje a licence v `public/modely/LICENCE.txt`.
- `public/povrch/`: `panel-a.jpg` hráč a stanice, `panel-b.jpg` soupeř (R,G normála, B tón plátu × spáry), `kamen.jpg`, `kamen-n.jpg`.

## Pravidla práce pro agenty
- Necommitovat, neměnit cizí složky ani smlouvy (`typy.ts`, `smlouva.ts`, `hra.ts`). Chybí-li něco, napsat hlavnímu vláknu.
- Stroj má 2 jádra bez grafiky: snímky z prohlížeče přes `flock /tmp/snimek.lock`, nejvýš 1280×720, nic nenechat běžet.
- Typy: `npx tsc --noEmit 2>&1 | grep <moje složka>`.
- Hotovo = funguje a je to ověřené, ne napsané.

## Důkaz, že na hráči záleží (podmínky vydání)
- Rozumné velení proti pasivnímu (výchozí rozkazy): aspoň 85 % výher.
- Flotila o 25 % menší s dobrým velením porazí pasivní větší: aspoň 60 %.
- Každá třída, formace i zásah má situaci, kde je nejlepší; žádná není nejlepší vždy.
- Útok z vedlejší hladiny musí proti stěně prokazatelně vyplatit.
- Bitva skončí nejčastěji mezi 5. a 10. kolem.

# Druhé kolo: tažení, velitelé, hloubka

Příběh: `docs/PRIBEH.md`. Typy misí, kousků a vylepšení: `src/jadro/typy.ts`, `src/jadro/data.ts`. Smlouva tažení: `src/tazeni/typy.ts`. Obrazovky a akce: `src/hra/hra.ts`.

| Část | Složka |
|---|---|
| Mise v jádru: cíle, zvraty, doprovod, pevnost, kousky, zkušenost, vylepšení | `src/jadro/`, `tests/jadro*`, `tests/mise*` |
| Soupeř v misích, kousky, povahy, důkaz | `src/souper/`, `mereni/`, `docs/DUKAZ.md` |
| Příběh: postavy, dialogy, 12 zadání, rozhodnutí, konce, hlášky | `src/pribeh/` |
| Řízení tažení a ukládání | `src/tazeni/` |
| Obrazovky tažení, vysílačka, vylepšení bitvy | `src/ui/` |
| Scéna: mise, pevnost, transporty, kousky, filmové úvody, další stupeň obrazu | `src/scena/` |
| Modely: transporty, Maják, pevnost, vlajkové lodě | `tools/`, `public/modely/` |
| Zvuk: motivy, rádio, kousky | `src/zvuk/`, `public/audio/` |
| Spojení | `src/hra/`, `src/main.ts` |
