/**
 * Mise 20: Bratrská pomoc. Kaledonská eskadra má horší elektroniku a dvakrát
 * víc plošin: vyhrává se jednou velkou vlnou. Volba m20 rozhoduje, jestli
 * čtyři lodě stojí od začátku ve stěně pod velením hráče, nebo útočí samy.
 * Zvrat: „tankery“ za nepřátelskou stěnou jsou dva bitevní křižníky.
 */
import type { Scenario } from '../../sim/types'
import { r, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, kTice, mimo, nastav, slovnik, vsichniMimo, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const CLAYMORE = 1
const SALTIRE = 2
const OPATSTVI = 3
const STENA = [4, 5, 6, 7]
const TANKERY = [8, 9]
const KLAN = [9201, 9202, 9203, 9204]

const s = slovnik()
const { p, zprava, volani, rec } = s

/** kaledonská elektronika: zámky 0,9, slabší rušení */
const kaledon = { missileQuality: 0.9, subsystems: {
  impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1, tubesStbd: 1,
  energyPort: 1, energyStbd: 1, pdlc: 1, cm: 0.9, sensors: 0.8, ecm: 0.65 } }

const LODE: [string, string, number][] = [
  ['ca-bastion', 'KNS Thistle', 6], ['cl-sokol', 'KNS Heather', 4], ['cl-sokol', 'KNS Skerryvore', 4], ['cl-sokol', 'KNS Stirling', 4],
]
const klan = (poSvem: boolean): Scenario['triggers'][0]['actions'] => LODE.map(([classId, name, pods], i) => ({
  kind: 'spawnShip' as const,
  ship: {
    ...kaledon, id: KLAN[i], classId, side: 'player' as const, name, pods,
    ...(poSvem
      ? { doctrine: 'hunter', pos: { x: 5_500_000, y: [1_000_000, -1_000_000, 1_600_000, -1_600_000][i] }, vel: { x: 0, y: 0 } }
      : { doctrine: 'player', pos: { x: 4_000_000, y: [800_000, -800_000, 1_200_000, -1_200_000][i] }, vel: { x: 0, y: 0 },
        throttle: 0.6, formation: { leaderId: CLAYMORE, slot: i + 2, kind: 'wall' as const } }),
  },
}))

/** totéž řekne MacAllan, nebo jeho sestra (když padl v misi 8) */
const kapitan = (id: string, kdy: Scenario['triggers'][0]['conditions'],
  ewan: [string, string], morag: [string, string], ticho = false): Scenario['triggers'] => {
  const f = ticho ? rec : volani
  return [
    kdyz(`${id}-e`, [...kdy, bezFlagu('choice:m08:ztratil')], f('claymore', ...ewan)),
    kdyz(`${id}-m`, [...kdy, flag('choice:m08:ztratil')], f('morag', ...morag)),
  ]
}

const scenario: Scenario = {
  id: 'mission20',
  title: 'Bratrská pomoc',
  briefing:
    'Kaledon ti svěřil šest lodí a obranu opatství Iona. Jejich rakety míří hůř než tvoje, '
    + 'zato táhnou dvakrát víc plošin: proti obraně, která stihne sestřelit deset raket, jich '
    + 'pošli sto naráz a na stejný cíl. Od hyperlimitu se blíží imperiální stěna o čtyřech '
    + 'lodích a za ní dva tankery. Nevystřílej všechno hned na začátku. Ubraň opatství '
    + 'a vlajkovou loď Claymore II.',
  seed: 42803300,
  rules: { vyska: true }, // nepřítel útočí ve dvou výškách
  ambient: '#0b2b1c',
  hyperlimit: { kind: 'lineX', x: 60_000_000 },
  ships: [
    { ...kaledon, classId: 'ca-bastion', side: 'player', name: 'KNS Claymore II', doctrine: 'player', pods: 6,
      pos: { x: 4_000_000, y: 0 }, vel: { x: 0, y: 0 }, throttle: 0.6 },
    { ...kaledon, classId: 'ca-bastion', side: 'player', name: 'KNS Saltire', doctrine: 'player', pods: 6,
      pos: { x: 4_000_000, y: 400_000 }, vel: { x: 0, y: 0 }, throttle: 0.6,
      formation: { leaderId: CLAYMORE, slot: 1, kind: 'wall' } },
    { classId: 'station-zeta', side: 'player', name: 'Opatství Iona', doctrine: 'buoy',
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0, hull: 500, cms: 220, missiles: 0,
      subsystems: { impellerFwd: 1, impellerAft: 1, sidewallPort: 0.6, sidewallStbd: 0.6, tubesPort: 0, tubesStbd: 0,
        energyPort: 0, energyStbd: 0, pdlc: 0.4, cm: 0.4, sensors: 1, ecm: 0.4 },
      desc: p('Opatství Iona: orbitální klášter se čtyřmi sty bratry a sestrami, kteří si svoje protirakety světí sami.',
        'Iona Abbey: an orbital monastery of four hundred brothers and sisters who bless their own counter-missiles.') },
    { classId: 'bc-aragon', side: 'enemy', name: 'IDS Numancia', doctrine: 'hunter', missiles: 210,
      pos: { x: 34_000_000, y: 2_000_000 }, vel: { x: -3_000, y: 0 } },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Sagunto', doctrine: 'hunter', missiles: 150,
      pos: { x: 34_000_000, y: -500_000 }, vel: { x: -3_000, y: 0 } },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Lepanto', doctrine: 'hunter', missiles: 150,
      pos: { x: 34_000_000, y: 4_500_000 }, vel: { x: -3_000, y: 0 } },
    { classId: 'cl-sevilla', side: 'enemy', name: 'IDS Bailén', doctrine: 'hunter', missiles: 120,
      pos: { x: 33_000_000, y: 7_000_000 }, vel: { x: -3_000, y: 0 } },
    ...TANKERY.map((_, i) => ({
      classId: 'bc-aragon', side: 'enemy' as const, name: `Tanker ${i + 1}`, doctrine: 'freighter', missiles: 80, hull: 320, wedgeOn: true,
      pos: { x: 43_000_000, y: -6_000_000 - i * 1_500_000 }, vel: { x: -7_200, y: 700 }, throttle: 0.6,
      echo: { classId: 'merch-freighter', revealRange: 4_000_000, detectRange: 60_000_000 },
    })),
    { classId: 'planet', side: 'neutral', name: 'Skye', doctrine: 'buoy',
      pos: { x: -12_000_000, y: -5_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Skye: ovce, déšť a školy, kde se děti učí plavat a střílet ve stejném věku.',
        'Skye: sheep, rain, and schools where children learn to swim and to shoot at the same age.') },
  ],
  objectives: [
    { id: 'obj-iona', text: 'Ubraň opatství Iona', state: 'open' },
    { id: 'obj-stena', text: 'Zlom imperiální stěnu', state: 'open' },
  ],
  triggers: [
    kdyz('trg-klan-stena', [bezFlagu('choice:m20:posvem'), cas(0)], ...klan(false)),
    kdyz('trg-klan-posvem', [flag('choice:m20:posvem'), cas(0)], ...klan(true)),
    ...vyrazeni([...STENA, ...TANKERY]),

    ...kapitan('trg-uvod', [cas(12)],
      ['Rowane, starý Claymore stojí doma a káže se v něm. Tenhle je druhý a dosud hříšný.',
        'Rowan, the old Claymore stands at home and they preach in her. This is the second, and she is still a sinner.'],
      ['Admirále Rowane, Morag MacAllanová. Bratr vaše rozkazy nikdy nečetl, já je čtu dvakrát.',
        'Admiral Rowan, Morag MacAllan. My brother never read your orders; I read them twice.']),
    kdyz('trg-stena', 34, rec('tactical',
      'Bitevní křižník, dva těžké, jeden lehký. Osmatřicet šachet na bok.',
      'One battlecruiser, two heavy, one light. Thirty-eight tubes a side.')),
    kdyz('trg-kovar', 60, rec('engineer',
      'Tyhle prstence dělal kovář, šéfe. To je poklona.', 'These rings were made by a blacksmith, skipper. That\'s a compliment.')),
    kdyz('trg-reaktor', 95, rec('lindqvist',
      'Omluvila jsem se jejich reaktoru, admirále. Odpověděl mi za něj jejich šéfinženýr, a docela dlouze.',
      'I apologised to their reactor, Admiral. Their chief engineer answered on its behalf, at some length.')),
    kdyz('trg-m16v', [cas(130), flag('choice:m16:vysilat')], rec('comms',
      'Záznam od Almadénu tu promítali v kostele, pane. Proto nám ty lodě dali.',
      'They showed the Almadén recording in church here, sir. That\'s why they gave us the ships.')),
    kdyz('trg-m16m', [cas(130), flag('choice:m16:mlcet')], rec('comms',
      'Ptali se mě, proč jsme u Almadénu nic neřekli, pane. Řekl jsem, že ze slušnosti, a oni se za nás pomodlili.',
      'They asked me why we said nothing at Almadén, sir. I told them it was good manners, and they prayed for us.')),
    kdyz('trg-saturace', 240, rec('xo',
      'Po jedné jsou jejich rakety skoro slepé. Pošlete jich sto najednou a nebude na tom záležet, admirále.',
      'One at a time their missiles are nearly blind. Send a hundred together and it will not matter, Admiral.')),
    kdyz('trg-kormidelnik', 420, rec('soames',
      'Kaledonský kormidelník se před otočkou pomodlí, pane admirále. Mám ten text na papírku u páky.',
      'A Caledonian helmsman says a prayer before he turns, Admiral, sir. I\'ve got the words on a bit of paper by the lever.')),
    kdyz('trg-tankery', 640, rec('tactical',
      'Za stěnou dva tankery. Na čtyři lodě vezou paliva na rok.',
      'Two tankers behind their wall. For four ships that is a year\'s worth of fuel.')),
    kdyz('trg-pulka', 670, rec('xo',
      'Nechte si půlku plošin, admirále. Na to palivo.', 'Keep half the pods, Admiral. For the fuel.')),
    kdyz('trg-zpev', 1_000, rec('comms',
      'Už zase zpívají, pane. Tentokrát jsem si vyžádal noty a ten falešný tón tam mají napsaný.',
      'They\'re singing again, sir. This time I asked for the sheet music and that wrong note is written in.')),

    // zvrat: z tankerů jsou bitevní křižníky
    ...TANKERY.flatMap(id => [
      kdyz(`trg-tanker-odhalen-${id}`, [flag(`echo:${id}`)], nastav('tankery')),
      kdyz(`trg-tanker-blizko-${id}`, [bliz(CLAYMORE, id, 9_000_000)], nastav('tankery')),
    ]),
    ...kTice(STENA, 2).map((k, i) => kdyz(`trg-tankery-ztraty-${i}`, k.map(id => flag(mimo(id))), nastav('tankery'))),
    kdyz('trg-zvrat', [flag('tankery')],
      ...TANKERY.flatMap(id => [nastav(`echo:${id}`), doktrina(id, 'hunter')]),
      zprava('Tankery odhazují nástavby. Jsou to dva bitevní křižníky třídy Aragon!',
        'The tankers are shedding their superstructures. They are two Aragon-class battlecruisers!'),
      volani('enemy-captain',
        'IDS Numancia: „Kaledonci, Avalon si přišel pro vaše lodě, protože vlastní už nemá. Vypněte klíny a domluvíme se bez něj.“',
        'IDS Numancia: "Caledonians, Avalon has come for your ships because it has none left of its own. Strike your wedges and we shall come to terms without it."')),
    ...kapitan('trg-odpoved', [flag('tankery'), cas(1)],
      ['Numancie, domluvíme se hned po posledním soudu. Zapište se do pořadí.',
        'Numancia, we shall come to terms directly after the Last Judgement. Put your name on the list.'],
      ['Numancie, přečetla jsem vaši nabídku celou. Odpověď je ne a přikládám plošiny.',
        'Numancia, I have read your offer in full. The answer is no, with pods attached.']),
    kdyz('trg-velet', [flag('tankery'), flag('choice:m20:posvem')], ...KLAN.map(id => doktrina(id, 'player')),
      zprava('Kaledonské lodě přecházejí pod tvoje velení.', 'The Caledonian ships are coming under your command.')),
    ...kapitan('trg-poslouchaji', [flag('tankery'), flag('choice:m20:posvem')],
      ['Moji hoši se vybili, Rowane, a teď poslouchají. Mluvte, než je to přejde.',
        'My lads have had their fill, Rowan, and now they are listening. Speak before it passes.'],
      ['Čtyři kapitáni hlásí, že jsou ochotni poslouchat, admirále. Zapsala jsem přesný čas.',
        'Four captains report that they are willing to listen, Admiral. I have noted the exact time.'], true),
    // po svém: každá loď odhodí první plošiny sama, všechny na nejbližší těžký křižník
    ...KLAN.flatMap((id, i) => STENA.map(cil => kdyz(`trg-klan-salva-${id}-${cil}`,
      [flag('choice:m20:posvem'), bezFlagu(`salva-${id}`), bliz(id, cil, 5_500_000)],
      nastav(`salva-${id}`), { kind: 'podSalvo', shipId: id, targetId: cil, count: LODE[i][2] * 6 }))),
    kdyz('trg-prvni-ztrata', [{ kind: 'shipsDestroyedCount', side: 'player', count: 1 }], rec('xo',
      'Jedna loď je pryč a ostatní zrychlují, místo aby couvli. Zkroťte je, admirále, nebo toho využijte.',
      'One ship is gone and the rest are speeding up instead of falling back. Rein them in, Admiral, or make use of it.')),

    kdyz('trg-vyhra', vsichniMimo([...STENA, ...TANKERY]),
      { kind: 'objectiveComplete', objectiveId: 'obj-iona' },
      { kind: 'objectiveComplete', objectiveId: 'obj-stena' },
      { kind: 'winMission', text: p('Imperiální stěna je zlomená. Opatství Iona zvoní a nikdo mu to nevymlouvá.', 'The Imperial wall is broken. Iona Abbey is ringing its bells and nobody is talking it out of it.') }),
    kdyz('trg-iona', [znicena(OPATSTVI)],
      { kind: 'loseMission', text: p('Opatství Iona shořelo. Kaledon už o pomoc nikdy nepožádá.', 'Iona Abbey has burned. Caledon will never ask for help again.') }),
    kdyz('trg-claymore', [znicena(CLAYMORE)],
      { kind: 'loseMission', text: p('KNS Claymore II byla zničena i s admirálem, kterého si Kaledon půjčil.', 'KNS Claymore II was destroyed, along with the admiral Caledon had borrowed.') }),
    ...kTice([SALTIRE, ...KLAN], 4).map((k, i) => kdyz(`trg-eskadra-${i}`, k.map(znicena),
      { kind: 'loseMission', text: p('Ze šesti lodí zbyly dvě. Kaledonská eskadra přestala existovat.', 'Two ships are left out of six. The Caledonian squadron has ceased to exist.') })),
  ],
}

const ewan = { notChoice: 'm08:ztratil' }
const sestra = { choice: 'm08:ztratil' }

export const mise20: BalikMise = {
  scenario,
  uzel: { x: 215, y: 110, requires: 'mission19' },
  en: {
    title: 'Brotherly Aid',
    briefing:
      'Caledon has entrusted you with six ships and the defence of Iona Abbey. Their missiles aim '
      + 'worse than yours, but they tow twice as many pods: against a defence that can stop ten '
      + 'missiles, send a hundred at once and at the same target. An Imperial wall of four ships '
      + 'is coming in from the hyper limit, with two tankers behind it. Do not fire everything at '
      + 'the start. Protect the abbey and the flagship Claymore II.',
    objectives: { 'obj-iona': 'Protect Iona Abbey', 'obj-stena': 'Break the Imperial wall' },
  },
  pribeh: {
    cs: {
      prolog:
        'Bohoslužba trvala dvě hodiny a tvoje jméno v ní zaznělo jednou, mezi modlitbou za déšť '
        + 'a modlitbou za neposlušné syny. Potom tě odvedli do loděnice. Šest kaledonských lodí '
        + 'má boky zalátané ručně, plošiny uvázané po dvou a na každém můstku kříž, který si '
        + 'posádka vyrobila z prvního zásahu. Mají horší zaměřovače než Avalon a říkají to nahlas, '
        + 'aby to neřekl někdo jiný. Za tři hodiny tu bude imperiální stěna.',
      epilog:
        'Kaledon drží a jeho zvony bylo slyšet i na imperiálních frekvencích. Mezitím ale Impérium '
        + 'udeřilo tam, kde se nezvoní. U Vesperu ztratila Avalonská stěna za jedno odpoledne pět '
        + 'velkých lodí. Vladař mezi nimi není, zato je tam sám, prostřílený a s konvojem raněných, '
        + 'který neumí letět rychleji. Voláš o hodinu později. Odpoví ti hlas, který neznáš, '
        + 'a prosí, abys přijel velet, protože už tam není nikdo, kdo by směl.',
      epilogLose:
        'Kaledon si své mrtvé pohřbil sám a na pohřeb Avalon nepozval. Spojenectví tím nekončí. '
        + 'Jen o něm od té doby nikdo nezpívá.',
    },
    en: {
      prolog:
        'The service lasted two hours, and your name was spoken in it once, between a prayer for '
        + 'rain and a prayer for disobedient sons. Then they took you to the yard. The six '
        + 'Caledonian ships have hand-patched flanks, pods lashed together in pairs, and on every '
        + 'bridge a cross that the crew made out of their first hit. Their fire control is worse '
        + 'than Avalon\'s, and they say so aloud before anybody else can. In three hours an '
        + 'Imperial wall will be here.',
      epilog:
        'Caledon is holding, and its bells could be heard on the Imperial frequencies as well. In '
        + 'the meantime, though, the Empire has struck where there are no bells. At Vesper the '
        + 'Avalonian wall lost five capital ships in one afternoon. Vladař is not among them, but '
        + 'she is out there alone, shot full of holes, with a convoy of wounded that cannot fly any '
        + 'faster. You call an hour later. A voice you do not know answers and asks you to come and '
        + 'take command, because there is nobody left there who is entitled to.',
      epilogLose:
        'Caledon buried its own dead and did not invite Avalon to the funeral. The alliance does '
        + 'not end with that. It is only that nobody sings about it any more.',
    },
  },
  texty: s.texty,
  scenes: {
    before: {
      id: 'm20-lodenice',
      place: t('Loděnice na Skye, tři hodiny před bitvou', 'The yard on Skye, three hours before the battle'),
      lines: [
        r('claymore', 'Šest lodí, Rowane, a na každé kapitán, který se radí jen se svým Stvořitelem. Jsou vaše, jestli vás k té poradě pustí.',
          'Six ships, Rowan, and aboard each a captain who takes counsel only with his Maker. They are yours, if they let you into the meeting.', ewan),
        r('morag', 'Šest lodí, admirále. Vaše signální předpisy jsem přečetla celé a na Skye jsem v tom sama.',
          'Six ships, Admiral. I have read your signal regulations from cover to cover, and on Skye I am alone in that.', sestra),
        r('tactical', 'Zámky o šestinu horší než naše. Plošin dvojnásobek.', 'Locks one sixth worse than ours. Twice the pods.'),
        r('comms', 'Domluvil jsem se s jejich spojaři, pane. Místo „potvrzuji“ říkají „amen“, takže aspoň poznám, kde končí zpráva.',
          'I\'ve sorted things out with their comms people, sir. They say "amen" for "acknowledged", so at least I can tell where a message ends.'),
        r('engineer', 'Oni ty plošiny přivázali lanem, šéfe. Já ten uzel zkoušel povolit a nešlo to.',
          'They\'ve tied those pods on with rope, skipper. I had a go at undoing the knot and couldn\'t.'),
        r('xo', 'Postavte je do stěny, nebo jim ukažte, kde je nepřítel, a uhněte. Něco mezi tím je zabije.',
          'Put them in a wall, or show them where the enemy is and step aside. Anything in between will kill them.'),
      ],
    },
    choice: {
      id: 'm20',
      options: [
        {
          id: 'avalonsky', text: t('„Poletí ve stěně a na můj povel.“', '"They fly in the wall and on my word."'),
          note: t('Všech šest lodí ovládáš od začátku a stojí ve stěně.', 'You control all six ships from the start and they hold a wall.'),
          trust: { xo: 1 },
        },
        {
          id: 'posvem', text: t('„Bojujte, jak umíte. Já se přidám.“', '"Fight the way you know how. I will join in."'),
          note: t('Čtyři lodě zaútočí samy a dřív. Pod tvoje velení přejdou až uprostřed bitvy.',
            'Four ships attack on their own and earlier. They come under your command only in mid-battle.'),
          trust: { engineer: 1, xo: -1 },
        },
      ],
    },
    after: [
      {
        id: 'm20-refektar', when: { outcome: 'win' },
        place: t('Refektář opatství Iona. Lavice jsou z trupu.', 'The refectory of Iona Abbey. The benches are hull plate.'),
        lines: [
          r('claymore', 'Šest vyplulo a šest se vrátilo. Tolik milosti nikdo nečekal, Rowane, a kněz teď přepisuje kázání.',
            'Six sailed and six came home. Nobody looked for so much grace, Rowan, and the priest is rewriting his sermon.', { ...ewan, ownLossesMax: 0 }),
          r('claymore', 'Židle těch, kdo se nevrátili, zůstávají u stolu. U nás se neodnášejí, Rowane.',
            'The chairs of those who did not return stay at the table. Here we do not carry them out, Rowan.', { ...ewan, ownLossesMin: 1 }),
          r('morag', 'Šest z šesti. Bratr by řekl, že to byl zázrak. Já to do deníku píšu jako plošiny.',
            'Six out of six. My brother would have called it a miracle. I am logging it as pods.', { ...sestra, ownLossesMax: 0 }),
          r('morag', 'Židle těch, kdo se nevrátili, zůstávají u stolu. Bratrova tu stojí šest let a pořád si k ní nikdo nesedl.',
            'The chairs of those who did not return stay at the table. My brother\'s has stood here six years and still nobody has sat in it.', { ...sestra, ownLossesMin: 1 }),
          r('xo', 'Stěnu drželi na kilometr přesně. Kapitán Stirlingu při tom podle spojařů plakal vzteky.',
            'They held the wall to the kilometre. According to comms, the captain of Stirling wept with rage while he did it.', { notChoice: 'm20:posvem' }),
          r('xo', 'Zaútočili o čtvrt hodiny dřív, než bylo rozumné. Zapsala jsem to jako kaledonský čas.',
            'They attacked a quarter of an hour before it was sensible. I have logged it as Caledonian time.', { choice: 'm20:posvem' }),
          r('tactical', 'Ze sta jejich raket jich trefí osm. Poslali jich přes tisíc.', 'Of a hundred of their missiles, eight hit. They sent more than a thousand.'),
          r('soames', 'Děkuju, já ve službě nepiju.', 'Thank you, I don\'t drink on duty.'),
          r('engineer', 'Služba skončila, pane Soamesi, a začala diplomacie. Do dna.', 'Duty\'s over, Mr Soames, and diplomacy\'s begun. Drink up.'),
          r('comms', 'Pane, volá Admiralita a chce mluvit jenom s vámi. Já… řekl bych, že radši hned.',
            'Sir, it\'s the Admiralty and they\'ll only talk to you. I… I\'d say now would be best.'),
        ],
      },
      {
        id: 'm20-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Zvonili až do konce, pane.', 'They kept ringing to the very end, sir.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 5_500, mult: 1.8, maxCilu: 2 },
}
