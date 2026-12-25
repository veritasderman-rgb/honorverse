/**
 * Mise 23: Pevnost Sevilla. Útočná stěna, minové pole a pevnost, která se dá
 * přestřílet jen jednou velkou vlnou. Volba m23: varovat civilní doky (stráže
 * vzhůru, posily na cestě), nebo ne (v docích zůstane čtyři tisíce lidí).
 * Zvrat: rozestavěná Skořepina vedle pevnosti je druhá pevnost.
 */
import type { Scenario } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, kTice, mimo, nastav, slovnik, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const KANCLER = 1
const LODE = [1, 2, 3, 4, 5, 6]
const PEVNOST = 7
const SKOREPINA = 8
const STRAZE = [9, 10, 11]
const DOKY = 12
const MINY = [13, 14, 15, 16, 17, 18, 19]
const POSILY = [9231, 9232]

const s = slovnik()
const { p, zprava, volani, rec } = s

const VAROVAT = 'choice:m23:varovat'

const stanice = (cm: number, tubes: number) => ({
  impellerFwd: 1, impellerAft: 1, sidewallPort: 0.6, sidewallStbd: 0.6, tubesPort: tubes, tubesStbd: tubes,
  energyPort: 1, energyStbd: 1, pdlc: 0.7, cm, sensors: 1, ecm: 1,
})

const scenario: Scenario = {
  id: 'mission23',
  title: 'Pevnost Sevilla',
  briefing:
    'Pevnost Sevilla drží celou frontu. Má skoro nevyčerpatelnou zásobu protiraket, ale naráz '
    + 'jich vypustí jen tolik, kolik má odpalovačů: drobné salvy vyplýtváš, jedna velká vlna '
    + 'plošin projde. Před pevností leží miny. Každá vypálí čtyřiadvacet raket na první loď, '
    + 'která se přiblíží, ale aktivní senzory je najdou včas a jediná salva je odstřelí, nebo '
    + 'je můžeš obletět. Stráží je tu dreadnought a dva křižníky. Vedle pevnosti stojí civilní '
    + 'doky a na ty se nestřílí.',
  seed: 42806230,
  rules: { vyska: true }, // nepřítel útočí ve dvou výškách
  ambient: '#2b2009',
  hyperlimit: { kind: 'lineX', x: -32_000_000 },
  ships: [
    { classId: 'dn-vladar', side: 'player', name: 'ANS Kancléř', doctrine: 'player', throttle: 0.6,
      pos: { x: -30_000_000, y: 0 }, vel: { x: 3_000, y: 0 } },
    { classId: 'dn-vladar', side: 'player', name: 'ANS Regent', doctrine: 'player', throttle: 0.6,
      pos: { x: -30_000_000, y: 400_000 }, vel: { x: 3_000, y: 0 }, formation: { leaderId: KANCLER, slot: 1, kind: 'wall' } },
    { classId: 'bc-praporec', side: 'player', name: 'ANS Standarta', doctrine: 'player', throttle: 0.6,
      pos: { x: -30_000_000, y: -400_000 }, vel: { x: 3_000, y: 0 }, formation: { leaderId: KANCLER, slot: 2, kind: 'wall' } },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Hradba', doctrine: 'player', throttle: 0.6,
      pos: { x: -30_000_000, y: 800_000 }, vel: { x: 3_000, y: 0 }, formation: { leaderId: KANCLER, slot: 3, kind: 'wall' } },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Tvrz', doctrine: 'player', throttle: 0.6,
      pos: { x: -30_000_000, y: -800_000 }, vel: { x: 3_000, y: 0 }, formation: { leaderId: KANCLER, slot: 4, kind: 'wall' } },
    { classId: 'dd-vichr', side: 'player', name: 'ANS Krahujec', doctrine: 'player', throttle: 0.6,
      pos: { x: -29_000_000, y: 1_800_000 }, vel: { x: 3_000, y: 0 } },
    // pevnost: doktrína mimo seznam AI = mlčí, dokud ji poplach neprobudí
    { classId: 'station-zeta', side: 'enemy', name: 'Pevnost Sevilla', doctrine: 'pevnost', wedgeOn: false, throttle: 0,
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, cms: 1_600, missiles: 420, decoys: 8, subsystems: stanice(1, 1),
      desc: p('Pevnost Sevilla: čtyřicet let stará, dvakrát přestavěná, nikdy dobytá. Čtrnáct set lidí posádky.',
        'Fortress Sevilla: forty years old, twice rebuilt, never taken. A garrison of fourteen hundred.') },
    { classId: 'station-zeta', side: 'enemy', name: 'Skořepina', doctrine: 'pevnost', wedgeOn: false, throttle: 0,
      pos: { x: 3_500_000, y: 4_800_000 }, vel: { x: 0, y: 0 }, hull: 460, cms: 420, missiles: 260, decoys: 4, subsystems: stanice(0.6, 1),
      echo: { classId: 'merch-freighter', revealRange: 3_500_000, detectRange: 60_000_000 },
      desc: p('Skořepina: podle rozvědky rozestavěný trup druhé pevnosti, bez posádky a bez zbraní.',
        'The Shell: according to intelligence the unfinished hull of a second fortress, with no crew and no weapons.') },
    { classId: 'dn-ural', side: 'enemy', name: 'IDS Alcázar', doctrine: 'freighter', missiles: 320,
      pos: { x: 4_000_000, y: -2_500_000 }, vel: { x: 0, y: 0 }, throttle: 0.6 },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Giralda', doctrine: 'freighter', missiles: 220,
      pos: { x: 4_500_000, y: -4_500_000 }, vel: { x: 0, y: 0 }, throttle: 0.6 },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Triana', doctrine: 'freighter', missiles: 220,
      pos: { x: 5_500_000, y: 500_000 }, vel: { x: 0, y: 0 }, throttle: 0.6 },
    { classId: 'station-zeta', side: 'neutral', name: 'Civilní doky', doctrine: 'buoy', wedgeOn: false, throttle: 0,
      pos: { x: 1_600_000, y: -900_000 }, vel: { x: 0, y: 0 }, missiles: 0, cms: 0,
      desc: p('Civilní doky: čtyři tisíce sto lidí, tři směny, jedna školka.',
        'The civilian docks: four thousand one hundred people, three shifts, one nursery school.') },
    ...MINY.map((_, i) => ({
      classId: 'probe', side: 'enemy' as const, name: `Mina ${i + 1}`, doctrine: 'mine', wedgeOn: false, throttle: 0,
      pos: { x: -10_500_000 + Math.abs(i - 3) * 900_000, y: (i - 3) * 1_900_000 }, vel: { x: 0, y: 0 },
      mine: { range: 1_900_000, missiles: 24, detectRange: 2_000_000 },
    })),
    { classId: 'planet', side: 'neutral', name: 'Guadaíra', doctrine: 'buoy',
      pos: { x: 14_000_000, y: 7_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Guadaíra: jih Impéria. Pomeranče, cihelny a výhled na pevnost, kterou stavěli dědové.',
        'Guadaíra: the Empire\'s south. Oranges, brickworks, and a view of the fortress their grandfathers built.') },
  ],
  objectives: [
    { id: 'obj-pevnost', text: 'Znič nebo donuť ke kapitulaci pevnost Sevilla', state: 'open' },
    { id: 'obj-kancler', text: 'Vlajková loď Kancléř přežije', state: 'open' },
  ],
  triggers: [
    ...vyrazeni([PEVNOST, SKOREPINA, ...STRAZE, ...POSILY]),
    kdyz('trg-soames', 12, rec('soames',
      'Jsem zpátky u kormidla, pane admirále, mám na to papír od sestry. Píše v něm, že za nic neručí.',
      'I\'m back at the helm, Admiral, sir, I\'ve got a note from the nurse. It says she accepts no responsibility.')),
    kdyz('trg-pocet', 40, rec('tactical',
      'Sevilla: dvacet odpalovačů protiraket, šestnáct set kusů v zásobníku. Naše plošiny: sto šedesát osm raket.',
      'Sevilla: twenty counter-missile launchers, sixteen hundred rounds in the magazine. Our pods: one hundred and sixty-eight missiles.')),
    kdyz('trg-miny', 70, rec('xo',
      'Před pevností jsou miny. Krahujce napřed s aktivními senzory, admirále, a stěna ať nespěchá.',
      'There are mines in front of the fortress. Send Krahujec ahead with active sensors, Admiral, and let the wall take its time.')),
    kdyz('trg-m13p', [cas(130), flag('choice:m13:posta')], rec('comms',
      'V těch docích dělají i lidé z Pomezí, pane. Vozili jsme jim poštu, já poznávám adresy.',
      'There are people from the Marches working in those docks, sir. We carried their post, I recognise the addresses.')),
    kdyz('trg-m13n', [cas(130), flag('choice:m13:nalehko')], rec('comms',
      'V těch docích dělají i lidé z Pomezí, pane. Ti, co nám tehdy chtěli dát dopisy.',
      'There are people from the Marches working in those docks, sir. The ones who wanted to give us letters that time.')),
    kdyz('trg-m20a', [cas(190), flag('choice:m20:avalonsky')], rec('comms',
      'Kaledon poslal signální kód na štěstí, pane. Podle našeho předpisu, a mají ho líp než my.',
      'Caledon\'s sent us a signal for luck, sir. By our own regulations, and they\'ve got it neater than we have.')),
    kdyz('trg-m20p', [cas(190), flag('choice:m20:posvem')], rec('comms',
      'Kaledon poslal žalm na štěstí, pane. Má jedenáct slok a u osmé se prý má střílet.',
      'Caledon\'s sent us a psalm for luck, sir. It has eleven verses, and apparently you\'re meant to open fire at the eighth.')),

    // volba m23
    kdyz('trg-varovani', [cas(20), flag(VAROVAT)], volani('ortizova',
      'Komisařka Ortizová, civilní doky. Vaše varování jsem přečetla nahlas a generál-komodor se to dozví ode mě.',
      'Commissar Ortiz, civilian docks. I have read your warning out loud, and the General-Commodore will hear about it from me.')),
    kdyz('trg-m14', [cas(240), flag(VAROVAT), flag('choice:m14:zastaven')], rec('soames',
      'Nejdřív se zeptat, potom střílet. Začíná z toho být zvyk, pane admirále.',
      'Ask first, shoot later. It\'s turning into a habit, Admiral, sir.')),
    kdyz('trg-varovani-posily', [flag(VAROVAT), cas(1_500)],
      { kind: 'hyperArrival', delay: 240, flag: 'posily-tu',
        text: p('Sevilla si zavolala pomoc. Hyperstopa za tvými zády.', 'Sevilla has called for help. Hyper footprint behind you.'),
        arrivalText: p('Dva bitevní křižníky. Dvě hodiny náskoku jim stačily.', 'Two battlecruisers. Two hours\' notice was enough for them.'),
        ships: [
          { id: POSILY[0], classId: 'bc-aragon', side: 'enemy', name: 'IDS Itálica', doctrine: 'hunter', missiles: 240,
            pos: { x: -33_000_000, y: 14_000_000 }, vel: { x: 5_500, y: -2_600 } },
          { id: POSILY[1], classId: 'bc-aragon', side: 'enemy', name: 'IDS Carmona', doctrine: 'hunter', missiles: 240,
            pos: { x: -33_500_000, y: 15_500_000 }, vel: { x: 5_500, y: -2_600 } },
        ] }),
    // varovaná pevnost začne střílet na hraně dostřelu, zaskočená až zblízka
    ...LODE.map(id => kdyz(`trg-zblizka-${id}`, [bliz(id, PEVNOST, 7_600_000)], nastav('poplach'))),
    ...LODE.map(id => kdyz(`trg-zdalky-${id}`, [flag(VAROVAT), bliz(id, PEVNOST, 14_000_000)], nastav('poplach'))),
    ...MINY.map(id => kdyz(`trg-mina-${id}`, [flag(`mine-fired:${id}`)], nastav('poplach'), nastav('mina'))),
    ...[PEVNOST, ...STRAZE].map(id => kdyz(`trg-zasah-${id}`, [{ kind: 'hullBelow', shipId: id, fraction: 0.97 }], nastav('poplach'))),
    kdyz('trg-poplach', [flag('poplach')], doktrina(PEVNOST, 'hunter'), ...STRAZE.map(id => doktrina(id, 'hunter')),
      volani('enemy-captain',
        'Pevnost Sevilla: „Tahle stanice stojí čtyřicet let a nikdy nemusela zvýšit hlas. Otočte se, prosím.“',
        'Fortress Sevilla: "This station has stood for forty years and has never had to raise its voice. Turn around, please."')),
    kdyz('trg-mina-xo', [flag('mina')], rec('tactical',
      'Mina odpálila. Zbylé mají stejný dosah: necelé dva miliony kilometrů.',
      'A mine has fired. The others have the same reach: just under two million kilometres.')),

    // Lindqvistová se poprvé neomluví
    kdyz('trg-neomluva', [flag('poplach'), bliz(KANCLER, PEVNOST, 7_500_000)],
      volani('lindqvist',
        'Neomlouvám se jí, admirále. Omluvím se až těm, co ji postavili.',
        'I am not apologising to her, Admiral. I shall apologise to the people who built her.')),
    kdyz('trg-neomluva-havel', [flag('poplach'), bliz(KANCLER, PEVNOST, 7_300_000)], rec('engineer',
      'Tohle jsem od tebe za jedenáct let neslyšel, Noro.', 'Eleven years and I\'ve never heard that out of you, Nora.')),
    kdyz('trg-vlna', [bliz(KANCLER, PEVNOST, 9_000_000)], rec('xo',
      'Všechny plošiny na jeden cíl a najednou, admirále. Po druhé už to nepůjde.',
      'All the pods at one target and all together, Admiral. There will be no second time.')),

    // zvrat: Skořepina je druhá pevnost
    kdyz('trg-skorepina-blizko', [flag(`echo:${SKOREPINA}`)], nastav('skorepina')),
    kdyz('trg-skorepina-trup', [{ kind: 'hullBelow', shipId: PEVNOST, fraction: 0.6 }], nastav('skorepina')),
    kdyz('trg-skorepina-pad', [flag(mimo(PEVNOST))], nastav('skorepina')),
    kdyz('trg-skorepina', [flag('skorepina')], nastav(`echo:${SKOREPINA}`), doktrina(SKOREPINA, 'hunter'),
      zprava('Skořepina rozsvítila zaměřovače! Druhá pevnost je dostavěná a střílí.',
        'The Shell has lit its targeting arrays! The second fortress is finished, and it is firing.'),
      { kind: 'addObjective', objectiveId: 'obj-skorepina', text: p('Umlč i druhou pevnost, Skořepinu', 'Silence the second fortress, the Shell, as well') }),
    kdyz('trg-skorepina-havel', [flag('skorepina')], rec('engineer',
      'Skořepina, šéfe. Rozestavěná je asi jako já svobodnej.', 'The Shell, skipper. She\'s about as unfinished as I am single.')),
    kdyz('trg-skorepina-soames', [flag('skorepina')], rec('soames',
      'Na mapě ji rozvědka vybarvila šedě, pane admirále. Navrhuju jinou pastelku.',
      'Intelligence coloured her in grey on the map, Admiral, sir. I\'d like to suggest a different crayon.')),

    kdyz('trg-doky-bez', [znicena(PEVNOST), bezFlagu(VAROVAT)], nastav('doky-zasazeny'), volani('ortizova',
      'Komisařka Ortizová, civilní doky. Trosky dopadly na třetí dok a nikdo nám neřekl ani slovo, tak to říkám já vám.',
      'Commissar Ortiz, civilian docks. The debris came down on dock three and nobody said a word to us, so I am saying it to you.')),
    kdyz('trg-doky-varovany', [flag(mimo(PEVNOST)), flag(VAROVAT)], rec('comms',
      'Trosky míří na doky, pane, a doky jsou prázdné. Svítí tam jenom školka, někdo nezhasnul.',
      'The debris is heading for the docks, sir, and the docks are empty. There\'s only a light on in the nursery, somebody forgot to switch it off.')),
    kdyz('trg-pevnost-splneno', [flag(mimo(PEVNOST))], { kind: 'objectiveComplete', objectiveId: 'obj-pevnost' }),
    kdyz('trg-vyhra', [flag(mimo(PEVNOST)), flag(mimo(SKOREPINA))],
      { kind: 'objectiveComplete', objectiveId: 'obj-pevnost' },
      { kind: 'objectiveComplete', objectiveId: 'obj-skorepina' },
      { kind: 'objectiveComplete', objectiveId: 'obj-kancler' },
      { kind: 'winMission', text: p('Pevnost Sevilla mlčí. Fronta, kterou držela, se dnes večer posune o tři soustavy.', 'Fortress Sevilla is silent. The front it held will move three systems tonight.') }),
    kdyz('trg-kancler', [znicena(KANCLER)],
      { kind: 'loseMission', text: p('ANS Kancléř shořel před Sevillou. Pevnost dál stojí a dál nezvyšuje hlas.', 'ANS Kancléř burned before Sevilla. The fortress still stands, and still does not raise its voice.') }),
    ...kTice(LODE.slice(1), 4).map((k, i) => kdyz(`trg-stena-${i}`, k.map(znicena),
      { kind: 'loseMission', text: p('Z útočné stěny zbyly dvě lodě. Na dobývání je to málo a na ústup skoro taky.', 'Two ships are left of the assault wall. Too few to storm anything, and almost too few to retreat.') })),
  ],
}

const varovali = { choice: 'm23:varovat' }

export const mise23: BalikMise = {
  scenario,
  uzel: { x: 120, y: 190, requires: 'mission22' },
  en: {
    title: 'Fortress Sevilla',
    briefing:
      'Fortress Sevilla holds the entire front. Its supply of counter-missiles is all but '
      + 'inexhaustible, but it can only launch as many at once as it has launchers: small salvos '
      + 'are wasted, one great wave of pods will get through. There are mines in front of the '
      + 'fortress. Each fires twenty-four missiles at the first ship to come close, but active '
      + 'sensors will find them in time and a single salvo will clear them, or you can fly around. '
      + 'The guard is a dreadnought and two cruisers. Beside the fortress are civilian docks, and '
      + 'those are not to be fired on.',
    objectives: {
      'obj-pevnost': 'Destroy Fortress Sevilla or force its surrender',
      'obj-kancler': 'The flagship Kancléř survives',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Dva dreadnoughty, jeden bitevní křižník a plošiny, které Admiralita posbírala po celém '
        + 'Avalonu, včetně dvou z muzea. Tak velkou stěnu jsi nevedl od Cádizu. Tvoje mapa '
        + 'má u Sevilly kolečko s číslem čtyřicet, to jsou roky. Postavil ji muž, který předtím stavěl '
        + 'katedrály, a Lindqvistová má jeho výkresy rozložené po celé strojovně. Hned vedle '
        + 'pevnosti je druhé kolečko, menší, a u něj nikdo nenapsal nic. To jsou civilní doky.',
      epilog:
        'Za Sevillou už je vidět vnitřní Impérium a cesta na Doradu má poprvé délku, která se dá '
        + 'říct nahlas. V archivu pevnosti našla Reyes seznam převozů: vězni, čtyři sta jmen, cíl '
        + 'měsíc bez jména. Jedna z lodí na seznamu se jmenuje Hermes. Okafor si ten řádek přečetl '
        + 'dvakrát, sundal si sluchátka a šel za tebou, a cestou neřekl nikomu ani slovo.',
      epilogLose:
        'Sevilla stojí jedenačtyřicátý rok. Dva dreadnoughty Admiralita odepsala a plošiny '
        + 'z muzea zapsala jako ztrátu kulturní.',
    },
    en: {
      prolog:
        'Two dreadnoughts, one battlecruiser, and pods the Admiralty has gathered from all over '
        + 'Avalon, two of them out of a museum. You have not led a wall this size since Cádiz. On '
        + 'your map Sevilla is a circle with the number forty in it, which is years. It was built by '
        + 'a man who had built cathedrals before that, and Lindqvist has his drawings spread out all '
        + 'over engineering. Right beside the fortress is a second circle, a smaller one, and nobody '
        + 'has written anything next to it. Those are the civilian docks.',
      epilog:
        'Beyond Sevilla you can already see the inner Empire, and for the first time the road to '
        + 'Dorada has a length that can be said out loud. In the fortress archive Reyes found a list '
        + 'of transports: prisoners, four hundred names, destination a moon without one. One of the '
        + 'ships on the list is called Hermes. Okafor read that line twice, took off his headset and '
        + 'went to find you, and on the way he did not say a word to anybody.',
      epilogLose:
        'Sevilla is standing for its forty-first year. The Admiralty has written off two '
        + 'dreadnoughts and entered the pods from the museum as a cultural loss.',
    },
  },
  texty: s.texty,
  scenes: {
    before: {
      id: 'm23-kajuta',
      place: t('Kancléř, kajuta s mapou, večer před Sevillou', 'Kancléř, the chart cabin, the evening before Sevilla'),
      lines: [
        r('tactical', 'V docích u pevnosti pracuje čtyři tisíce sto lidí. Směny se střídají v šest.',
          'Four thousand one hundred people work in the docks by the fortress. The shifts change at six.'),
        r('comms', 'Stačila by jedna věta na civilním kanálu, pane. Mám ji napsanou, teda mám ji napsanou od včerejška.',
          'It would only take one sentence on the civilian channel, sir. I\'ve written it, I mean, I wrote it yesterday.'),
        r('xo', 'Tu větu uslyší i pevnost. Stráže se probudí a do dvou hodin přiletí posily.',
          'The fortress will hear that sentence as well. The guards will wake, and within two hours there will be reinforcements.'),
        r('soames', 'Queipo nechal u Vesperu naše čluny být, madam.', 'At Vesper Queipo left our boats alone, ma\'am.'),
        r('xo', 'Nechal. Stěnu nám předtím potopil celou, ale čluny nechal.',
          'He did. He had sunk our whole wall first, but he left the boats.'),
        r('lindqvist', 'Prošla jsem výkresy té pevnosti třikrát, admirále. Je postavená krásně a chybu jsem nenašla.',
          'I have been through that fortress\'s drawings three times, Admiral. She is beautifully built and I have not found a flaw.'),
      ],
    },
    choice: {
      id: 'm23',
      options: [
        {
          id: 'varovat', text: t('„Pošlete to, Okafore. Dvě hodiny.“', '"Send it, Okafor. Two hours."'),
          note: t('Doky se vyprázdní. Stráže budou vzhůru od začátku a za tebou přiletí posily.',
            'The docks are evacuated. The guards are awake from the start and reinforcements arrive behind you.'),
          trust: { comms: 1, xo: 1 },
        },
        {
          id: 'bezvarovani', text: t('„Nikdo nic neposílá. Začneme potichu.“', '"Nobody sends anything. We begin quietly."'),
          note: t('Stráže spí, dokud nebudeš blízko, a posily nepřiletí. V docích zůstane čtyři tisíce lidí.',
            'The guards sleep until you are close and no reinforcements come. Four thousand people stay in the docks.'),
          trust: { comms: -1, tactical: 1 },
        },
      ],
    },
    after: [
      {
        id: 'm23-stavitel', when: { outcome: 'win', ...varovali },
        place: t('Kancléř, důstojnická jídelna. Za oknem dohořívá Sevilla.', 'Kancléř, the wardroom. Outside the window Sevilla is burning down.'),
        lines: [
          r('tactical', 'Civilní doky: čtyři tisíce sto lidí. Všichni venku včas.', 'Civilian docks: four thousand one hundred people. All out in time.'),
          r('lindqvist', 'Našla jsem ho, admirále. Stavitel Ferreira, je mu osmdesát tři a seděl v evakuačním člunu s kočkou.',
            'I found him, Admiral. The builder, Ferreira. He is eighty-three, and he was sitting in an evacuation boat with a cat.'),
          r('engineer', 'A omluvila ses?', 'And did you apologise?'),
          r('lindqvist', 'Omluvila. Ptal se, jestli držely svary na jižní straně, a já řekla, že až do konce.',
            'I did. He asked whether the welds on the south side had held, and I said right to the end.'),
          r('comms', 'Komisařka Ortizová četla to varování v rozhlase, pane. Vypnuli jí mikrofon a ona ho dočetla po chodbách.',
            'Commissar Ortiz read the warning over the tannoy, sir. They cut her microphone, so she finished it in the corridors.'),
          r('soames', 'Co s ní za to udělají?', 'What will they do to her for that?'),
          r('comms', 'Nevím. Od té doby je její kanál prázdný a já ho mám pořád puštěný.', 'I don\'t know. Her channel\'s been empty since, and I\'ve still got it open.'),
          sami('xo', 'To varování mohlo stát lodě a já bych vám to byla připomněla, admirále. Tuhle větu si napíšu i pro sebe.',
            'That warning might have cost us ships, and I would have reminded you of it, Admiral. I shall write that sentence down for myself as well.'),
        ],
      },
      {
        id: 'm23-dok', when: { outcome: 'win' },
        place: t('Kancléř, důstojnická jídelna. Nikdo nejí.', 'Kancléř, the wardroom. Nobody is eating.'),
        lines: [
          r('tactical', 'Trosky pevnosti: dok tři. Šest set dvanáct lidí, směna od šesti.', 'Debris from the fortress: dock three. Six hundred and twelve people, the six o\'clock shift.', { flag: 'doky-zasazeny' }),
          r('tactical', 'Rakety, které pevnost minuly: dok tři. Sto čtyřicet lidí, směna od šesti.', 'Missiles that missed the fortress: dock three. One hundred and forty people, the six o\'clock shift.', { notFlag: 'doky-zasazeny' }),
          r('comms', 'Já tu větu měl napsanou, pane. Mám ji tady pořád.', 'I had that sentence written, sir. I\'ve still got it here.'),
          r('soames', 'Kdybychom ji poslali, přiletěly by posily a dneska by chyběli naši. To se přece taky počítá.',
            'If we\'d sent it, there\'d have been reinforcements, and today it\'d be our people missing. That counts too, doesn\'t it?'),
          r('tactical', 'Počítá se všechno.', 'Everything counts.'),
          r('lindqvist', 'Chtěla jsem se omluvit člověku, který ji postavil, admirále. Bydlel v docích.',
            'I wanted to apologise to the man who built her, Admiral. He lived in the docks.'),
          r('engineer', 'Pojď dolů, Noro. Potřebuju přeměřit prstence a sám na to nevidím.', 'Come below, Nora. I need the rings measured and I can\'t see to do it on my own.'),
          sami('xo', 'Varovat jsem vám nedoporučila. Nevarovat také ne, a to je horší, admirále.',
            'I did not advise you to warn them. Nor did I advise you not to, and that is worse, Admiral.'),
        ],
      },
      {
        id: 'm23-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('lindqvist', 'Říkala jsem, že je postavená krásně.', 'I did say she was beautifully built.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 6_000, mult: 2, maxCilu: 3 },
}
