/**
 * Mise 10 — „Cádiz" (FINÁLE, dva konce).
 * Kruh se uzavírá: s daty z mise 4 a časem vykoupeným misí 7 vede Rowan
 * útok na nedostavěnou cádizskou základnu. Fáze: průlom zástěnou →
 * pole raketových podů na předvídané ose útoku (zvrat A) → politický
 * rozkaz přerušit útok (zvrat B). Dva plnohodnotné konce: doslovné splnění
 * rozkazu (ústup), nebo jeho duch (dorazit základnu). Padne-li základna
 * dřív, než rozkaz dorazí, je to čisté vítězství a rozkaz už nepřijde.
 * Viz docs/GAME_DESIGN.md kap. 7 a docs/LORE.md M10.
 *
 * Id lodí (pořadí pole ships, od 1):
 *   1 = ANS Vladař (DN, vlajková, hráč), 2 = ANS Praporec (BC),
 *   3 = ANS Bastion (CA), 4 = ANS Aurora (CL — táž loď, která Cádiz
 *   zmapovala v misi 4), 5 = základna Cádiz, 6–7 = hlídkové CA,
 *   8–9 = hlídkové CL, 10 = DN Sevilla (strážce základny),
 *   11 = ústupová bóje na hyperlimitu.
 */
import type { Scenario, Subsystems } from '../../sim/types'

const FLAGSHIP = 1
const BASE = 5
/** zástěna základny: 2× CA + 2× CL předsunuté na ose útoku */
const PATROL = [6, 7, 8, 9]
/** dreadnought Sevilla — poslední strážce základny, drží se u ní */
const GUARDIAN = 10
const BUOY = 11

/** nedostavěná základna: půlka šachet, díry v protiraketové obraně */
const unfinishedBase = (): Subsystems => ({
  impellerFwd: 1, impellerAft: 1,
  sidewallPort: 1, sidewallStbd: 1,
  tubesPort: 0.5, tubesStbd: 0.5,
  energyPort: 1, energyStbd: 1,
  pdlc: 1, cm: 0.6, sensors: 1, ecm: 1,
})

export const mission10: Scenario = {
  id: 'mission10',
  title: 'Cádiz',
  briefing:
    'Finále: útok na soustavu Cádiz. Mapy z průzkumu Aurory znáš nazpaměť '
    + 'a díky potopené zlaté flotile je základna pořád jen napůl dostavěná — '
    + 'teď, nebo nikdy. Vedeš úderný svaz: vlajkový dreadnought ANS Vladař, '
    + 'bitevní křižník ANS Praporec, těžký křižník ANS Bastion a lehký '
    + 'křižník ANS Aurora. Od hyperlimitu k základně je hluboko — nejdřív '
    + 'prorazíš zástěnu dvou těžkých a dvou lehkých křižníků, pak přijde '
    + 'všechno, co si obránce na předvídané ose útoku připravil — a u '
    + 'základny čeká dreadnought Sevilla, poslední, který Impériu zbývá. '
    + 'Rozkaz Admirality zní: základna nesmí být nikdy dokončena.',
  seed: 20051123, // pevný seed — determinismus
  rules: { vyska: true }, // nepřítel útočí ve dvou výškách
  ambient: '#2a1410', // nádech mlhoviny soustavy (fáze B)

  // hyperlimit Cádizu — svaz přistál na +x a padá dovnitř
  hyperlimit: { kind: 'lineX', x: 150_000_000 },

  ships: [
    {
      // vlajkový dreadnought — příchod z +x s náběhovou rychlostí dovnitř
      classId: 'dn-vladar', side: 'player', name: 'ANS Vladař',
      pos: { x: 140_000_000, y: 0 }, vel: { x: -3_000, y: 0 }, doctrine: 'player',
    },
    {
      classId: 'bc-praporec', side: 'player', name: 'ANS Praporec',
      pos: { x: 141_000_000, y: 2_000_000 }, vel: { x: -3_000, y: 0 }, doctrine: 'player',
    },
    {
      classId: 'ca-bastion', side: 'player', name: 'ANS Bastion',
      pos: { x: 141_000_000, y: 1_000_000 }, vel: { x: -3_000, y: 0 }, doctrine: 'player',
    },
    {
      classId: 'cl-sokol', side: 'player', name: 'ANS Aurora',
      pos: { x: 141_000_000, y: -1_000_000 }, vel: { x: -3_000, y: 0 }, doctrine: 'player',
    },
    {
      // nedostavěná základna hluboko v soustavě: nehybná, ale střílí —
      // AUTO palba na vlajkovou loď, jakmile se dostane do poháněné obálky
      classId: 'station-zeta', side: 'enemy', name: 'Základna Cádiz',
      pos: { x: -120_000_000, y: 0 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0, nav: null,
      hull: 600, subsystems: unfinishedBase(), activeSensors: true,
      fireControl: { mode: 'auto', targetId: FLAGSHIP, salvoSize: 6, driveMode: 0, engaged: false },
      desc: 'Předsunuté kotviště Velké armády — rozestavěné doky a zásobníky, ze kterých měl vyplout úder na Křižovatku. Zlatá flotila, která je měla dostavět, nedorazila.',
    },
    // zástěna základny: předsunutá clona na ose útoku, tichý drift;
    // na detekci svazu (< 40 mil. km) přejde do lovu — FÁZE 1 (průlom)
    // leží záměrně DALEKO před polem podů (< 60 mil. km od základny)
    {
      classId: 'ca-burgos', side: 'enemy', name: 'IDS Córdoba',
      pos: { x: -70_000_000, y: 6_000_000 }, vel: { x: 250, y: 0 },
      doctrine: 'freighter',
    },
    {
      classId: 'ca-burgos', side: 'enemy', name: 'IDS Granada',
      pos: { x: -70_000_000, y: -6_000_000 }, vel: { x: 250, y: 0 },
      doctrine: 'freighter',
    },
    {
      classId: 'cl-sevilla', side: 'enemy', name: 'IDS Altair',
      pos: { x: -66_000_000, y: 0 }, vel: { x: 250, y: 0 },
      doctrine: 'freighter',
    },
    {
      classId: 'cl-sevilla', side: 'enemy', name: 'IDS Sirius',
      pos: { x: -68_000_000, y: 2_500_000 }, vel: { x: 250, y: 0 },
      doctrine: 'freighter',
    },
    {
      // DN Sevilla — poslední dreadnought Impéria drží stráž u základny;
      // budí se spolu se zástěnou (setDoctrine v trg-patrol-wakes)
      classId: 'dn-ural', side: 'enemy', name: 'IDS Sevilla',
      pos: { x: -115_000_000, y: 3_000_000 }, vel: { x: 0, y: 0 },
      doctrine: 'freighter', activeSensors: true,
      missiles: 400, cms: 350, // potopená zlatá flotila — mise 7
    },
    {
      // ústupová bóje na hyperlimitu (konec A: doslovné splnění rozkazu)
      classId: 'merch-freighter', side: 'neutral', name: 'Hyperlimit',
      pos: { x: 155_000_000, y: 0 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0,
      desc: 'Ústupová bóje na hyperlimitu Cádizu. Kdyby se všechno pokazilo, tudy vede cesta domů.',
    },
  ],

  objectives: [
    { id: 'obj-base', text: 'Znič nedostavěnou základnu Cádiz', state: 'open' },
  ],

  triggers: [
    {
      // úvod: XO uzavírá kruh — mapy z mise 4, čas z mise 7
      id: 'trg-intro', once: true,
      conditions: [{ kind: 'time', t: 15 }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c1', speaker: 'xo',
          text: 'Hlídky stojí na metr tam, kde je Aurora našla. To se mi nelíbí, kapitáne, za rok by se posunul i nábytek.',
        },
      ],
    },

    // FÁZE 1 — průlom zástěnou: detekce svazu pod 40 mil. km budí hlídku
    ...PATROL.map((id): Scenario['triggers'][0] => ({
      id: `trg-patrol-contact-${id}`, once: true,
      conditions: [{ kind: 'distanceBelow', shipA: FLAGSHIP, shipB: id, distance: 40_000_000 }],
      actions: [{ kind: 'setFlag', flag: 'patrol-alert' }],
    })),
    {
      id: 'trg-patrol-wakes', once: true,
      conditions: [{ kind: 'flag', flag: 'patrol-alert' }],
      actions: [
        { kind: 'message', text: 'Zástěna základny mění vektor — jdou po nás. Průlom začíná.' },
        { kind: 'setDoctrine', shipId: PATROL[0], doctrine: 'hunter' },
        { kind: 'setDoctrine', shipId: PATROL[1], doctrine: 'hunter' },
        { kind: 'setDoctrine', shipId: PATROL[2], doctrine: 'hunter' },
        { kind: 'setDoctrine', shipId: PATROL[3], doctrine: 'hunter' },
        { kind: 'setDoctrine', shipId: GUARDIAN, doctrine: 'hunter' },
        {
          kind: 'comm', vo: 'm10-c2', speaker: 'rival',
          text: 'Kapitáne Rowane, hlídka soustavy Cádiz, velí Arriaga. Loni jste mi proletěl pod nosem, letos jsem si spočítal kudy.',
        },
      ],
    },

    {
      // ZVRAT A: pole raketových podů na předvídané ose útoku — vlajková
      // loď pod 60 mil. km od základny ⇒ saturační salva 32 raket
      id: 'trg-podfield', once: true,
      conditions: [{ kind: 'distanceBelow', shipA: FLAGSHIP, shipB: BASE, distance: 60_000_000 }],
      actions: [
        { kind: 'podSalvo', shipId: BASE, targetId: FLAGSHIP, count: 32 },
        { kind: 'message', text: 'Pole podů! Salva 32 raket!' },
        {
          kind: 'comm', vo: 'm10-c3', speaker: 'tactical',
          text: 'Dvaatřicet raket z plošin, přesně na naší dráze. Spočítal si nás.',
        },
      ],
    },

    // ZVRAT B — politický rozkaz: základna poškozená pod 60 % NEBO oba
    // hlídkové CA zástěny zničeny ⇒ Admiralita nařizuje přerušit útok
    {
      id: 'trg-order-cause-hull', once: true,
      conditions: [{ kind: 'hullBelow', shipId: BASE, fraction: 0.6 }],
      actions: [{ kind: 'setFlag', flag: 'order-cause' }],
    },
    {
      id: 'trg-order-cause-cas', once: true,
      conditions: [
        { kind: 'shipDestroyed', shipId: PATROL[0] },
        { kind: 'shipDestroyed', shipId: PATROL[1] },
      ],
      actions: [{ kind: 'setFlag', flag: 'order-cause' }],
    },
    // pád základny (zničení či kapitulace) ⇒ flag; MUSÍ být v poli PŘED
    // trg-order — padne-li základna v témže ticku, rozkaz už nedorazí
    {
      id: 'trg-base-dead', once: true,
      conditions: [{ kind: 'shipDestroyed', shipId: BASE }],
      actions: [{ kind: 'setFlag', flag: 'base-down' }],
    },
    {
      id: 'trg-base-surrendered', once: true,
      conditions: [{ kind: 'shipSurrendered', shipId: BASE }],
      actions: [
        { kind: 'setFlag', flag: 'base-down' },
        { kind: 'message', text: 'Základna Cádiz vypíná zbraňové systémy a kapituluje.' },
      ],
    },
    {
      // rozkaz přijde, jen dokud základna stojí (flagNot base-down)
      id: 'trg-order', once: true,
      conditions: [
        { kind: 'flag', flag: 'order-cause' },
        { kind: 'flagNot', flag: 'base-down' },
      ],
      actions: [
        {
          kind: 'comm', vo: 'm10-c4', speaker: 'comms',
          text: 'Rozkaz Admirality, pane: okamžitě přerušte útok a stáhněte se, příměří je podepsané. Pod tím je Wessexová.',
        },
        { kind: 'setFlag', flag: 'order-given' },
        { kind: 'addObjective', objectiveId: 'obj-retreat', text: 'Volba: stáhni se za hyperlimit — nebo dokonči útok' },
        { kind: 'message', text: 'Doslovné znění rozkazu, nebo jeho duch? Základna stojí a příměří platí až za hodinu.' },
      ],
    },

    // KONCE (vzájemně výlučné přes flag/flagNot 'order-given')
    {
      // čisté vítězství: základna padla DŘÍV, než rozkaz dorazil
      id: 'trg-ending-clean', once: true,
      conditions: [
        { kind: 'flag', flag: 'base-down' },
        { kind: 'flagNot', flag: 'order-given' },
      ],
      actions: [
        { kind: 'setFlag', flag: 'ending-clean' },
        { kind: 'objectiveComplete', objectiveId: 'obj-base' },
        { kind: 'winMission', text: 'Základna Cádiz je pryč. Rozkaz splněn do písmene — a žádný jiný už nedorazil.' },
      ],
    },
    {
      // konec B „Duch rozkazu": hráč základnu dorazil i po příchodu rozkazu
      id: 'trg-ending-spirit', once: true,
      conditions: [
        { kind: 'flag', flag: 'base-down' },
        { kind: 'flag', flag: 'order-given' },
      ],
      actions: [
        { kind: 'setFlag', flag: 'ending-spirit' },
        { kind: 'objectiveComplete', objectiveId: 'obj-base' },
        { kind: 'winMission', text: 'Základna padla minutu před platností příměří — Cádiz už Impérium nikdy neopevní.' },
      ],
    },
    {
      // konec A „Rozkaz je rozkaz": ústup vlajkové lodi za hyperlimit
      // (k ústupové bóji) BEZ zničení základny
      id: 'trg-ending-orders', once: true,
      conditions: [
        { kind: 'flag', flag: 'order-given' },
        { kind: 'flagNot', flag: 'base-down' },
        { kind: 'distanceBelow', shipA: FLAGSHIP, shipB: BUOY, distance: 8_000_000 },
      ],
      actions: [
        { kind: 'setFlag', flag: 'ending-orders' },
        { kind: 'objectiveComplete', objectiveId: 'obj-retreat' },
        { kind: 'winMission', text: 'Svaz se stáhl za hyperlimit. Příměří platí — a základna Cádiz stojí. Hořké vítězství je pořád vítězství. Snad.' },
      ],
    },
    {
      // prohra: zničení vlajkové lodi
      id: 'trg-flagship-destroyed', once: true,
      conditions: [{ kind: 'shipDestroyed', shipId: FLAGSHIP }],
      actions: [{ kind: 'loseMission', text: 'ANS Vladař zůstal v Cádizu navždy. Válka skončí bez tebe.' }],
    },

    // --- rozhovory posádky (calm: nezpomalí čas) ---
    {
      id: 'trg-talk-gap', once: true,
      conditions: [{ kind: 'time', t: 40 }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c5', speaker: 'tactical', calm: true,
          text: 'Nový je jen dreadnought. A na naší ose je čtyřicet milionů kilometrů prázdna, kde má něco být.',
        },
      ],
    },
    {
      id: 'trg-talk-notebook', once: true,
      conditions: [{ kind: 'flag', flag: 'patrol-alert' }, { kind: 'flag', flag: 'choice:m06p:znicen' }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c6', speaker: 'rival',
          text: 'Pollux vám nevyčítám, kapitáne. Ale v záchranném člunu je dlouhá noc a já měl papír a tužku.',
        },
      ],
    },
    {
      id: 'trg-talk-believe', once: true,
      conditions: [{ kind: 'flag', flag: 'patrol-alert' }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c7', speaker: 'comms', calm: true,
          text: 'Jemu konečně někdo uvěřil, pane. Škoda že zrovna teď.',
        },
      ],
    },
    {
      id: 'trg-talk-hold', once: true,
      conditions: [{ kind: 'distanceBelow', shipA: FLAGSHIP, shipB: BASE, distance: 58000000 }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c8', speaker: 'engineer', calm: true,
          text: 'Nevím, šéfe. Ptal jste se, jestli to vydrží, a já pořád nevím.',
        },
      ],
    },
    {
      id: 'trg-talk-order-xo', once: true,
      conditions: [{ kind: 'flag', flag: 'order-given' }],
      actions: [
        {
          kind: 'comm', vo: 'm10-c9', speaker: 'xo', calm: true,
          text: 'Poslechnete, a oni ji dostaví. Neposlechnete, a postaví vás před soud, kapitáne.',
        },
        {
          kind: 'comm', vo: 'm10-c10', speaker: 'engineer', calm: true,
          text: 'Za rok stojí, šéfe. A poletěj sem ti, co dneska nosej kafe.',
        },
      ],
    },
  ],
}
