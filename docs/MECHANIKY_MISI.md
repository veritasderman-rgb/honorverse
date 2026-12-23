# Mechaniky pro mise 12–29 (zápis pro autory)

Všechno se zapíná polem ve scénáři. Bez pole se nic nemění. Kód: `src/sim/mechaniky.ts`,
testy s příklady: `tests/mechaniky.test.ts`. Texty `{ cs, en }` piš vždy v obou jazycích.
Lodím přidaným za běhu dávej pevné `id` od 9000.

## a) Vraky s falešnou odezvou (mise 15)
```ts
{ classId: 'ca-burgos', side: 'neutral', name: 'Trosky', doctrine: 'wreck',
  pos, vel: { x: 0, y: 0 }, echo: { classId: 'ca-burgos' } }
// skrytá stanice mezi vraky: živá loď, která se tváří stejně
{ classId: 'station-zeta', side: 'enemy', name: 'Odposlech', doctrine: 'buoy',
  pos, vel: { x: 0, y: 0 }, echo: { classId: 'ca-burgos', revealRange: 1_000_000 } }
```
Z dálky (`detectRange`, výchozí 30 M km) hráč vidí třídu z `echo.classId`. Do `revealRange`
(1,5 M km, s aktivními senzory 3 M km) se objekt prozradí a nastaví se flag `echo:<id>`.
Pozor: živá loď s `echo` má vypnutý klín. Triggery: `{ kind: 'flag', flag: 'echo:12' }`.

## b) Studený klín (mise 17)
```ts
{ classId: 'ca-bastion', side: 'player', name: 'ANS Hradba', pos, vel, wedgeSpinUp: 150 }
```
150 s bez klínu a bez bočních štítů, jen trysky. Klín pak naskočí sám a nastaví flag
`wedge-ready:<id>`. Zbývající čas je `ship.wedgeSpinUp` (UI z něj může kreslit odpočet).

## c) Posily hyperskokem (mise 22)
```ts
{ id: 'posily', once: true, conditions: [{ kind: 'flag', flag: 'past' }],
  actions: [{ kind: 'hyperArrival', delay: 90, flag: 'posily-tu',
    text: L('…', '…'),          // výstraha (nepovinná)
    arrivalText: L('…', '…'),   // hláška po příletu (nepovinná)
    ships: [{ id: 9001, classId: 'bc-aragon', side: 'enemy', name: 'IDS …', pos, vel, doctrine: 'hunter' }] }] }
```
Mapa ukazuje místo příletu a odpočet. Lodě do příletu neexistují: `shipDestroyed` na ně
neplatí a `shipsDestroyedCount` s nimi musí počítat.

## d) Miny (mise 23, 29)
```ts
{ classId: 'probe', side: 'enemy', name: 'Mina 1', doctrine: 'mine', pos, vel: { x: 0, y: 0 },
  mine: { range: 2_000_000, missiles: 24 } }
```
Do `range` odpálí všechny rakety najednou a zmizí (flag `mine-fired:<id>`). Pasivy ji vidí
do `detectRange` (1,5 M km), aktivní senzory třikrát dál. Jde odstřelit salvou i energií.
Do `shipsDestroyedCount` se nepočítá.

## e) Drž pozici (mise 24, 14)
```ts
{ kind: 'holdZone', shipId: 1,        // bez shipId kterákoli hráčova loď
  center: { x, y },                   // nebo shipA: 5 = kruh kolem lodi 5
  distance: 600_000, t: 180,
  maxSpeed: 800,                      // nepovinné, vůči shipA (nebo vůči klidu)
  keep: false,                        // true: opuštění kruhu odpočet nenuluje
  label: { cs: 'Výsadek', en: 'Boarding' } }
```
Čas běží jen, dokud platí ostatní podmínky téhož triggeru. Mapa kreslí kruh a procenta,
data jsou v `state.holds['<idTriggeru>:<index>']`. Intercept prolétá kolem cíle rychlostí
kolem 500 km/s, proto nedávej menší `maxSpeed` ani poloměr pod 500 000 km.

## f) Výzva k zastavení a kontrola (mise Karanténa)
```ts
{ classId: 'merch-freighter', side: 'neutral', name: 'Merkur', doctrine: 'freighter', pos, vel,
  inspect: { reply: 'comply', text: { cs: '…', en: '…' }, loseText: { cs: '…', en: '…' } } }
// běžec: inspect: { reply: 'run', doctrine: 'hunter' }
```
Výzva je rozkaz `demandSurrender` na neutrála. Odpověď dorazí po 2·d/c. `comply`: loď vypne
pohon a letí setrvačností, flag `halted:<id>`. `run`: přejde k nepříteli, flag `running:<id>`.
Palba hráče do `comply` neutrála misi prohraje (flag `fired-on-neutral`). Palba do běžce ho
jen prozradí. Vlastní kontrolu zapiš jako `holdZone` se `shipA` a podmínkou `halted:<id>`.

## g) Spojenecká eskadra s horší elektronikou (mise 20)
Lodě `side: 'player'` s doktrínou `'player'` hráč ovládá už dnes. Novinka je jen vlastní
kvalita elektroniky: `missileQuality: 0.9`.

## Pravidla mise: křižování T a asteroidy
```ts
rules: { crossingT: true, asteroidCover: true },
decor: [{ kind: 'asteroids', center: { x, y }, radius: 16_000_000, seed: 3 }],
```
`crossingT`: salva odpálená z kuželu hrdla má zámek o 0,05 lepší a taktický křižování ohlásí.
`asteroidCover`: pole z `decor` kryjí. Loď v poli je na klín vidět na 5 % běžného dosahu
(aktivní senzory 50 %), loď za polem na 15 % (70 %), pod 1,5 M km nekryje nic. Nad 60 % tahu
nebo 3 000 km/s v poli hrozí zásah balvanem. Trup pod 1 bod neklesne. Laditelné v `constants.ts`.

## Povahy nepřátelských velitelů
`personality: 'cautious' | 'aggressive' | 'spammer' | 'cunning'` u lodi s doktrínou
`hunter`, `escort`, `pirate` nebo `runner`. Opatrný couvá pod 4 M km a má tah 60 %, útočný
jede naplno s aktivními senzory, marnotratník pálí do 14 M km, lstivý šetří polovinu zásobníku,
mlčí senzory do 4 M km, pouští rušičku a brzy návnady. Hráč povahu vidí po identifikaci.
