/**
 * Mise 6 — „Ústup od Tharsis" (running fight, poškozený CA).
 * Po ztraceném střetnutí ústup poškozené lodi před rychlejším imperiálním
 * svazem. Lekce: geometrie zadního aspektu, mikrořízení poškozených systémů,
 * hospodaření s návnadami. Zvrat: „záchranná" eskadra vysílá správné kódy…
 * ale je to léčka — poznáš to jen z detailu v signálu.
 * Viz docs/GAME_DESIGN.md kap. 7.
 *
 * Id lodí (pořadí pole ships, od 1):
 *   1 = ANS Bastion (hráč), 2–4 = pronásledovatelé, 5 = bóje „Hyperlimit".
 * Zvratem spawnuté lodě mají pevná id: 9041 = ANS Vytrvalá, 9042 = ANS Naděje
 * (ve skutečnosti imperiální léčka — trigger je přepne na stranu enemy).
 */
import type { Scenario } from '../../sim/types'

const BASTION = 1
const PURSUERS = [2, 3, 4]
const BUOY = 5
const DECOY1 = 9041
const DECOY2 = 9042

export const mission06: Scenario = {
  id: 'mission06',
  title: 'Ústup od Tharsis',
  briefing:
    'Střetnutí u Tharsis jsme prohráli. ANS Bastion ustupuje s vyřazeným '
    + 'zadním impelerovým prstencem, potrhaným pravým bočním štítem a polovinou '
    + 'levobokých šachet — a za zádí visí imperiální svaz, který je '
    + 'RYCHLEJŠÍ než ty. Jediná šance: udržet náskok do hyperlimitu, šetřit '
    + 'návnady na jejich salvy a nenechat se stáhnout do boje. Každý zbytečný manévr '
    + 'tě stojí metry náskoku.',
  seed: 19960614, // pevný seed — determinismus
  ambient: '#1c1226', // nádech mlhoviny soustavy (fáze B)

  // hyperlimit soustavy Tharsis — úniková čára na +x
  hyperlimit: { kind: 'lineX', x: 180_000_000 },

  ships: [
    {
      // hráčův poškozený těžký křižník v plném úprku (8000 km/s po +x)
      classId: 'ca-bastion', side: 'player', name: 'ANS Bastion',
      pos: { x: 0, y: 0 }, vel: { x: 8_000, y: 0 }, doctrine: 'player',
      hull: 180, // z 300 — šrámy z prohraného střetnutí
      subsystems: {
        impellerFwd: 1, impellerAft: 0.35,
        sidewallPort: 1, sidewallStbd: 0.6,
        tubesPort: 0.5, tubesStbd: 1,
        energyPort: 1, energyStbd: 1,
        pdlc: 1, cm: 1, sensors: 1, ecm: 1,
      },
    },
    {
      // pronásledovatelé: nepoškození a rychlejší — dohánějí
      classId: 'ca-burgos', side: 'enemy', name: 'IDS Vega',
      pos: { x: -35_000_000, y: 2_000_000 }, vel: { x: 9_000, y: 0 },
      doctrine: 'hunter', activeSensors: true,
    },
    {
      classId: 'ca-burgos', side: 'enemy', name: 'IDS Deneb',
      pos: { x: -35_000_000, y: -2_000_000 }, vel: { x: 9_000, y: 0 },
      doctrine: 'hunter', activeSensors: true,
    },
    {
      classId: 'cl-sevilla', side: 'enemy', name: 'IDS Mizar',
      pos: { x: -37_000_000, y: 0 }, vel: { x: 9_000, y: 0 },
      doctrine: 'hunter', activeSensors: true,
    },
    {
      // bóje za hyperlimitem — cíl útěku
      classId: 'merch-freighter', side: 'neutral', name: 'Hyperlimit',
      pos: { x: 190_000_000, y: 0 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0,
      desc: 'Navigační bóje na hyperlimitu — pro Bastion čára života: za ní se dá skočit domů i s tím, co zbylo z eskadry… a se záznamy z Tharsis.',
    },
  ],

  objectives: [
    { id: 'obj-escape', text: 'Doveď poškozený Bastion za hyperlimit (k bóji)', state: 'open' },
  ],

  triggers: [
    {
      // úvodní hlášení strojovny — mikrořízení poškozených systémů
      id: 'trg-comm-damage', once: true,
      conditions: [{ kind: 'time', t: 20 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c1', speaker: 'engineer',
          text: 'Zadní prstenec kulhá a víc mi holka nedá. Nedivím se jí, šéfe, dneska už toho odnesla dost.',
        },
      ],
    },
    {
      // Reyes: stav honičky
      id: 'trg-talk-count', once: true,
      conditions: [{ kind: 'time', t: 40 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c5', speaker: 'tactical', calm: true,
          text: 'Tři lodě za zádí, 35 milionů kilometrů. Přibližují se o tisíc za sekundu.',
        },
      ],
    },
    {
      // Halvorsen: čím se dá bránit
      id: 'trg-talk-roll', once: true,
      conditions: [{ kind: 'time', t: 75 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c6', speaker: 'xo', calm: true,
          text: 'Pravý boční štít druhou salvu neunese. Vypusťte návnadu, kapitáne, dřív než k nám doletí první.',
        },
      ],
    },
    {
      // Okafor hledá živé (sází naději před léčku)
      id: 'trg-talk-silence', once: true,
      conditions: [{ kind: 'time', t: 600 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c7', speaker: 'comms', calm: true,
          text: 'Volám eskadru dokola, pane, Vytrvalou, Naději, kohokoli. Na tom kanálu slyším jenom sebe.',
        },
      ],
    },
    {
      // Reyes počítá i lodě
      id: 'trg-talk-squadron', once: true,
      conditions: [{ kind: 'time', t: 620 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c8', speaker: 'tactical', calm: true,
          text: 'Eskadra měla sedm lodí. Počítám jednu.',
        },
      ],
    },
    {
      // Havel osloví mrtvou; nikdo to nekomentuje
      id: 'trg-talk-habit', once: true,
      conditions: [{ kind: 'time', t: 1100 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c9', speaker: 'engineer', calm: true,
          text: 'Vokounová, podej mi ten… Nic. Prstenec drží.',
        },
      ],
    },
    {
      // ZVRAT (1. dějství): „záchranná eskadra" se objeví před hráčem
      id: 'trg-rescue-spawn', once: true,
      conditions: [{ kind: 'time', t: 1_800 }],
      actions: [
        { kind: 'message', text: 'Dva impelerové kontakty vpředu — vysílají avalonské identifikační kódy a zvou tě k sobě.' },
        {
          // „eskadra" číhá kousek POD únikovou osou — přímý kurz k bóji vede
          // do pasti (< 12 mil. km), vyhnutí obloukem nad osu je možné
          kind: 'spawnShip',
          ship: {
            id: DECOY1, classId: 'cl-sokol', side: 'player', name: 'ANS Vytrvalá',
            pos: { x: 60_000_000, y: -7_000_000 }, vel: { x: -300, y: 0 },
            doctrine: 'freighter',
          },
        },
        {
          kind: 'spawnShip',
          ship: {
            id: DECOY2, classId: 'cl-sokol', side: 'player', name: 'ANS Naděje',
            pos: { x: 61_000_000, y: -10_000_000 }, vel: { x: -300, y: 0 },
            doctrine: 'freighter',
          },
        },
        {
          kind: 'comm', vo: 'm06-c2', speaker: 'comms',
          text: 'Vytrvalá a Naděje, kódy sedí, pane, oni žijí! Jenom ten signál je 40 ms mimo protokol, a Vytrvalá nikdy nebyla mimo ani o jednu.',
        },
      ],
    },
    {
      // ZVRAT (2. dějství): přiblížení k „záchraně" sklapne past
      id: 'trg-trap-close-1', once: true,
      conditions: [{ kind: 'distanceBelow', shipA: BASTION, shipB: DECOY1, distance: 12_000_000 }],
      actions: [{ kind: 'setFlag', flag: 'trap-sprung' }],
    },
    {
      id: 'trg-trap-close-2', once: true,
      conditions: [{ kind: 'distanceBelow', shipA: BASTION, shipB: DECOY2, distance: 12_000_000 }],
      actions: [{ kind: 'setFlag', flag: 'trap-sprung' }],
    },
    {
      id: 'trg-trap', once: true,
      conditions: [{ kind: 'flag', flag: 'trap-sprung' }],
      actions: [
        { kind: 'message', text: 'Léčka! „Záchranná eskadra" shazuje falešné transpondéry — jsou to imperiální křižníky!' },
        { kind: 'setSide', shipId: DECOY1, side: 'enemy' },
        { kind: 'setSide', shipId: DECOY2, side: 'enemy' },
        { kind: 'setDoctrine', shipId: DECOY1, doctrine: 'hunter' },
        { kind: 'setDoctrine', shipId: DECOY2, doctrine: 'hunter' },
        {
          kind: 'comm', vo: 'm06-c3', speaker: 'rival',
          text: 'Kapitán Arriaga, IDS Pollux. Jméno Vytrvalá jsem si jen půjčil, kapitáne Rowane, její posádka už ho nepotřebuje.',
        },
        {
          kind: 'comm', vo: 'm06-c4', speaker: 'comms', calm: true,
          text: 'Já to slyšel, pane. Slyšel jsem to a řekl jsem to moc potichu.',
        },
      ],
    },
    {
      // hádka o záchranu: Havel chce věřit (a mýlí se)
      id: 'trg-talk-want', once: true,
      conditions: [{ kind: 'time', t: 1820 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c10', speaker: 'engineer', calm: true,
          text: 'Rozladěný vysílač má po takovém dni každý. Oni mají doktora, šéfe, a já dole pět lidí, co ho potřebujou.',
        },
      ],
    },
    {
      // Reyes: druhá stopa, bez výkladu
      id: 'trg-talk-clean', once: true,
      conditions: [{ kind: 'time', t: 1840 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c11', speaker: 'tactical', calm: true,
          text: 'Dva lehké křižníky, klíny čisté. Poškození po Tharsis: nula.',
        },
      ],
    },
    {
      // Halvorsen nerozhodne za hráče
      id: 'trg-talk-decide', once: true,
      conditions: [{ kind: 'time', t: 1860 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c12', speaker: 'xo', calm: true,
          text: 'Strojovna jim věřit chce, spojař nemůže. Rozhodnout musíte vy, kapitáne.',
        },
      ],
    },
    {
      // prokouknutá léčka: Arriaga se představí stejně
      id: 'trg-trap-avoided', once: true,
      conditions: [
        // léčka zůstala za zádí (x > 90 mil. km) a nesklapla
        { kind: 'flagNot', flag: 'trap-sprung' },
        { kind: 'distanceBelow', shipA: BASTION, shipB: BUOY, distance: 100_000_000 },
      ],
      actions: [
        { kind: 'setFlag', flag: 'trap-avoided' },
        {
          kind: 'comm', vo: 'm06-c13', speaker: 'rival',
          text: 'Kapitán Arriaga, IDS Pollux. Čtyřicet milisekund, kapitáne Rowane, zapíšu si, že u vás někdo poslouchá.',
        },
        {
          kind: 'comm', vo: 'm06-c14', speaker: 'comms', calm: true,
          text: 'On o té chybě věděl, pane. Věděl o ní a stejně ho tak poslali, tak… kdo koho tam vlastně neposlouchá?',
        },
      ],
    },
    {
      // Havel mluví s lodí
      id: 'trg-talk-home', once: true,
      conditions: [{ kind: 'distanceBelow', shipA: BASTION, shipB: BUOY, distance: 40_000_000 }],
      actions: [
        {
          kind: 'comm', vo: 'm06-c15', speaker: 'engineer', calm: true,
          text: 'Ještě kousek, holka. Doma ti vyměním, co si řekneš, i kdybych to měl ukrást Admiralitě ze dveří.',
        },
      ],
    },
    {
      // výhra: poškozená loď za hyperlimitem (u bóje)
      id: 'trg-escape', once: true,
      // velkorysý poloměr: hráč po vyhýbacím oblouku nemusí trefit přesný bod
      conditions: [{ kind: 'distanceBelow', shipA: BASTION, shipB: BUOY, distance: 15_000_000 }],
      actions: [
        { kind: 'objectiveComplete', objectiveId: 'obj-escape' },
        { kind: 'winMission', text: 'ANS Bastion přešla hyperlimit a zmizela v hyperprostoru. Tharsis si necháme na jindy.' },
      ],
    },
    {
      // prohra: zničení hráče
      id: 'trg-player-destroyed', once: true,
      conditions: [{ kind: 'shipDestroyed', shipId: BASTION }],
      actions: [{ kind: 'loseMission', text: 'ANS Bastion se nedostala k hyperlimitu.' }],
    },
  ],
}
