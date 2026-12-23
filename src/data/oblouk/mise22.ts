/**
 * Mise 22: Past na lovce. Aurora a tři lodě s pěnou vlákají imperiální
 * bitevní křižník hluboko do soustavy a teprve pak zavolají posily. Kdo volá
 * brzy, lovce vyplaší. Zvrat: lovec byl taky návnada.
 */
import type { Scenario, TriggerAction } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, kTice, mimo, nastav, slovnik, vsichniMimo, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const AURORA = 1
const KONVOJ = [2, 3, 4]
const PAST = 5
const RELE = 6
const CAZADOR = 9221
const DRUZKA = 9222
const HALCON = 9223
const AZOR = 9224
const PRAPOREC = 9225
const KOROUHEV = 9226
const GERIFALTE = 9227

const s = slovnik()
const { p, zprava, volani, rec } = s

const NAKLAD: [string, string, string][] = [
  ['Kapusta', 'Kapusta: podle manifestu čtyři miliony tun zeleniny. Ve skutečnosti stavební pěna, tři zesilovače a čtyři dobrovolníci s kartami.',
    'Kapusta, which is Czech for cabbage: four million tons of vegetables, says the manifest. In fact building foam, three amplifiers and four volunteers with a deck of cards.'],
  ['Mouka', 'Mouka: loď plná pěny. Jméno vybral praporčík Soames a tvrdí, že jde o taktiku.',
    'Mouka, which means flour: a shipful of foam. Ensign Soames chose the name and maintains that it is tactics.'],
  ['Cibule', 'Cibule: třetí návnada. Má nejhorší klín z celého konvoje, a to schválně.',
    'Cibule, which means onion: the third bait. She has the worst wedge in the convoy, on purpose.'],
]

/** zvrat: druhá dvojice čekala za hyperlimitem, až se posily ukážou */
const druhaDvojice: TriggerAction = {
  kind: 'hyperArrival', delay: 420, flag: 'halcon-tu',
  text: p('Další hyperstopa, za Praporcem! Tohle už naše není.', 'Another hyper footprint, behind Praporec! This one is not ours.'),
  arrivalText: p('Druhý bitevní křižník a těžký křižník. Čekali, až se ukážeme.', 'A second battlecruiser and a heavy cruiser. They were waiting for us to show ourselves.'),
  ships: [
    { id: HALCON, classId: 'bc-aragon', side: 'enemy', name: 'IDS Halcón', doctrine: 'hunter', missiles: 260,
      pos: { x: 41_000_000, y: 12_000_000 }, vel: { x: -6_500, y: -1_200 } },
    { id: AZOR, classId: 'ca-burgos', side: 'enemy', name: 'IDS Azor', doctrine: 'hunter', missiles: 200,
      pos: { x: 41_500_000, y: 13_500_000 }, vel: { x: -6_500, y: -1_200 } },
  ],
}

const scenario: Scenario = {
  id: 'mission22',
  title: 'Past na lovce',
  briefing:
    'Imperiální bitevní křižníky loví naše konvoje a před bitvou utíkají k hyperlimitu. Dostanou '
    + 'konvoj, který chtějí: Auroru a tři nákladní lodě plné pěny. Vlákej lovce k bóji Past. '
    + 'Dva naše bitevní křižníky čekají za hyperlimitem na signál. Vyšleš ho z bóje Relé, stačí '
    + 'u ní Aurorou zpomalit a zůstat půl minuty. Volej, až bude lovec do 24 milionů kilometrů od Pasti. '
    + 'Když zavoláš dřív, otočí se k hyperlimitu a past sklapne naprázdno.',
  seed: 42805022,
  ambient: '#1f2410',
  hyperlimit: { kind: 'lineX', x: 40_000_000 },
  decor: [{ kind: 'asteroids', center: { x: -4_000_000, y: -9_000_000 }, radius: 10_000_000, count: 70, seed: 22 }],
  ships: [
    { classId: 'cl-sokol', side: 'player', name: 'ANS Aurora', doctrine: 'player',
      pos: { x: 8_000_000, y: 6_000_000 }, vel: { x: -2_500, y: 0 },
      nav: { kind: 'course', dest: { x: 3_000_000, y: 5_000_000 }, arriveAtRest: true }, throttle: 0.4 },
    ...NAKLAD.map(([name, cs, en], i) => ({
      classId: 'merch-freighter', side: 'player' as const, name, doctrine: 'freighter', decoys: 6, cms: 60,
      pos: { x: 11_000_000 + i * 900_000, y: [0, 900_000, -900_000][i] }, vel: { x: -3_200, y: 0 }, throttle: 0.6,
      nav: { kind: 'course' as const, dest: { x: -40_000_000, y: [0, 900_000, -900_000][i] }, arriveAtRest: true },
      desc: p(cs, en),
    })),
    { classId: 'merch-freighter', side: 'neutral', name: 'Past', doctrine: 'buoy',
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Bóje Past. Kdo se dostane až sem, nemá to k hyperlimitu blíž než my.',
        'The Past buoy; the word is Czech for trap. Anyone who gets this far is no closer to the hyper limit than we are.') },
    { classId: 'merch-freighter', side: 'neutral', name: 'Relé', doctrine: 'buoy',
      pos: { x: 3_000_000, y: 10_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Relé: vysílač maskovaný za meteorologickou bóji. Aurora z něj zavolá posily.',
        'The Relé buoy: a transmitter disguised as a weather station. Aurora calls the reinforcements from here.') },
  ],
  objectives: [
    { id: 'obj-lovec', text: 'Vlákej lovce k bóji Past a zničte ho', state: 'open' },
    { id: 'obj-signal', text: 'Zavolej posily: Aurora půl minuty u bóje Relé', state: 'open' },
    { id: 'obj-konvoj', text: '(Volitelné) Aspoň jedna návnada přežije', state: 'open' },
  ],
  triggers: [
    ...vyrazeni([CAZADOR, DRUZKA, HALCON, AZOR, GERIFALTE]),
    kdyz('trg-soames-1', 10, rec('soames',
      '(interkomem z ošetřovny) Julesi, pusť konvoji tu nahrávku s hádkou o přesčasy. Obchodníci se vždycky hádají.',
      '(over the intercom from sickbay) Jules, play the convoy the recording of the overtime row. Merchant crews are always arguing.')),
    kdyz('trg-okafor-1', 28, rec('comms',
      'Praporčík Soames má dvě žebra a předloktí v sádře a velí mi z postele, pane. Já jenom, abyste věděl, kdo to tady vlastně řídí.',
      'Ensign Soames has two ribs and a forearm in plaster and he\'s commanding me from his bed, sir. I just thought you should know who\'s in charge here.')),
    kdyz('trg-naklad', 50, rec('tactical',
      'Kapusta, Mouka, Cibule. Náklad: pěna, dvanáct dobrovolníků, tři balíčky karet.',
      'Kapusta, Mouka, Cibule. Cargo: foam, twelve volunteers, three decks of cards.')),
    kdyz('trg-xo-1', 80, rec('xo',
      'Lovec musí být hluboko, než se ozveme, admirále. Kdo sklapne past brzy, má jen hlasitou krabici.',
      'The hunter must be in deep before we call, Admiral. Spring a trap too soon and all you have is a loud box.')),
    kdyz('trg-havel-1', 120, rec('engineer',
      'Cibuli jsem rozladil prstenec, šéfe, aby vypadala bídně. Čtyřicet let je ladím a tohle bolelo.',
      'I put Cibule\'s ring out of tune so she\'d look poorly, skipper. Forty years I\'ve been tuning them, and that hurt.')),
    kdyz('trg-m18u', [cas(170), flag('choice:m18:udrzen')], rec('comms',
      'Na Mouku se přihlásil kapitán z našeho konvoje, pane. Omlouvá se předem, kdyby překážel.',
      'One of the masters from our convoy\'s volunteered for Mouka, sir. He apologises in advance in case he\'s in the way.')),
    kdyz('trg-m18r', [cas(170), flag('choice:m18:rozbit')], rec('tactical',
      'Na trase k Sázavě mi chybějí tři lodě. Tyhle tři mají čluny odjištěné předem.',
      'I am three ships short on the Sázava route. These three have their boats unlocked in advance.')),

    kdyz('trg-prilet', 300,
      { kind: 'hyperArrival', delay: 60, flag: 'lovec-tu',
        text: p('Hyperstopa na východě. Někdo zavětřil zeleninu.', 'Hyper footprint to the east. Somebody has smelled vegetables.'),
        arrivalText: p('Bitevní křižník a torpédoborec. Míří na konvoj.', 'A battlecruiser and a destroyer. They are heading for the convoy.'),
        ships: [
          { id: CAZADOR, classId: 'bc-aragon', side: 'enemy', name: 'IDS Cazador', doctrine: 'pirate', missiles: 72,
            pos: { x: 38_500_000, y: 2_000_000 }, vel: { x: -5_200, y: 0 } },
          { id: DRUZKA, classId: 'dd-cadiz', side: 'enemy', name: 'IDS Galgo', doctrine: 'pirate', missiles: 36,
            pos: { x: 39_000_000, y: 800_000 }, vel: { x: -5_200, y: 0 } },
        ] }),
    kdyz('trg-vyzva', [flag('lovec-tu')], volani('enemy-captain',
      'IDS Cazador: „Konvoji, vypněte klíny a nedělejte hluk. Slibuji rychlou a zdvořilou prohlídku.“',
      'IDS Cazador: "Convoy, strike your wedges and make no noise. I promise a quick and courteous inspection."')),
    kdyz('trg-lekni', [flag('lovec-tu'), cas(375)], rec('soames',
      'Teď se lekni, Julesi. Víc, lekáš se jako účetní.', 'Now be scared, Jules. More than that, you\'re scared like an accountant.')),
    kdyz('trg-lekni-2', [flag('lovec-tu'), cas(390)], rec('comms',
      'Já se lekám úplně normálně! Pane, smím mu vypnout interkom?', 'I\'m scared perfectly normally! Sir, may I switch his intercom off?')),
    kdyz('trg-lekni-3', [flag('lovec-tu'), cas(405)], rec('xo', 'Nesmíte. Je na předpis.', 'You may not. It is on prescription.')),
    ...[CAZADOR].map(id => kdyz('trg-hluboko', [bliz(id, PAST, 24_000_000), bezFlagu('utika')], nastav('hluboko'),
      volani('tactical',
        'Cazador je čtyřiadvacet milionů od Pasti a brzdí kvůli Kapustě. Na otočku už nemá místo.',
        'Cazador is twenty-four million from the Past buoy and slowing down for Kapusta. He has no room left to turn.'),
      rec('soames', 'Teď. Relé, Julesi, než si všimne, že Kapusta nevoní.', 'Now. The Relé, Jules, before he notices Kapusta doesn\'t smell.'))),

    // signál: brzy = lovec uteče
    kdyz('trg-signal', [flag('lovec-tu'), {
      kind: 'holdZone', shipId: AURORA, shipA: RELE, distance: 4_000_000, t: 30, maxSpeed: 2_500, label: { cs: 'Signál', en: 'Signal' },
    }],
      nastav('signal'), { kind: 'objectiveComplete', objectiveId: 'obj-signal' },
      { kind: 'hyperArrival', delay: 200, flag: 'posily-tu',
        text: p('Signál odešel. Praporec a Korouhev budou tady za tři minuty.', 'The signal is away. Praporec and Korouhev will be here in three minutes.'),
        arrivalText: p('Praporec a Korouhev jsou v soustavě, za zády lovce. Velíš jim.', 'Praporec and Korouhev are in the system, behind the hunter. They are yours to command.'),
        ships: [
          { id: PRAPOREC, classId: 'bc-praporec', side: 'player', name: 'ANS Praporec', doctrine: 'player', pods: 3,
            pos: { x: 27_000_000, y: 5_000_000 }, vel: { x: -10_500, y: 0 } },
          { id: KOROUHEV, classId: 'bc-praporec', side: 'player', name: 'ANS Korouhev', doctrine: 'player', pods: 3,
            pos: { x: 27_000_000, y: 4_600_000 }, vel: { x: -10_500, y: 0 },
            formation: { leaderId: PRAPOREC, slot: 1, kind: 'wall' } },
        ] }),
    kdyz('trg-brzy', [flag('posily-tu'), bezFlagu('hluboko')], nastav('utika'), nastav('runner-fleeing'),
      doktrina(CAZADOR, 'runner'), doktrina(DRUZKA, 'runner'), volani('xo',
        'Volali jsme brzy, otáčí se. A neutíká, admirále, někoho čeká.',
        'We called too soon and he is turning. He is not running, Admiral. He is expecting someone.'),
      {
        ...druhaDvojice, delay: 60,
        arrivalText: p('Dva bitevní křižníky a těžký křižník. Lovec stihl zavolat celou smečku.', 'Two battlecruisers and a heavy cruiser. The hunter had time to call the whole pack.'),
        ships: [...druhaDvojice.ships!, { id: GERIFALTE, classId: 'bc-aragon', side: 'enemy', name: 'IDS Gerifalte', doctrine: 'hunter', missiles: 260,
          pos: { x: 40_500_000, y: 3_000_000 }, vel: { x: -9_000, y: 0 } }],
      }),
    kdyz('trg-brzy-spolu', [flag('utika'), flag('halcon-tu')], doktrina(CAZADOR, 'hunter'), doktrina(DRUZKA, 'hunter'),
      zprava('Imperiální lodě se spojily a jdou na Praporec společně.', 'The Imperial ships have joined up and are going for Praporec together.')),
    kdyz('trg-utekl', [flag('utika'), bezFlagu('posily-tu'), { kind: 'distanceAbove', shipA: CAZADOR, shipB: PAST, distance: 46_000_000 }],
      { kind: 'loseMission', text: p('Cazador utekl za hyperlimit. Zítra bude vědět celá flotila, jak vypadá naše zelenina.', 'Cazador has escaped past the hyper limit. By tomorrow the whole fleet will know what our vegetables look like.') }),

    // zvrat: i lovec byl návnada
    kdyz('trg-zvrat', [flag('posily-tu'), flag('hluboko')], druhaDvojice),
    kdyz('trg-zvrat-cil', [flag('halcon-tu')],
      { kind: 'addObjective', objectiveId: 'obj-druhy', text: p('Znič i druhou dvojici', 'Destroy the second pair as well') }),
    kdyz('trg-zvrat-soames', [flag('halcon-tu')], volani('soames',
      'Takže naše návnada chytila jejich návnadu. Tohle mi v posteli nedošlo.', 'So our bait has caught their bait. That one hadn\'t occurred to me in bed.')),
    kdyz('trg-zvrat-xo', [flag('halcon-tu')], rec('xo',
      'Nejdřív jednu dvojici, potom druhou, admirále. Nenechte je, aby se sešly.',
      'One pair first, then the other, Admiral. Do not let them meet.')),
    kdyz('trg-havel-2', [flag('halcon-tu')], rec('engineer',
      'Halcón, šéfe. Ten má prstence seřízený líp než my, škoda ho.', 'Halcón, skipper. His rings are tuned better than ours, it\'s a shame.')),

    ...KONVOJ.map(id => kdyz(`trg-navnada-${id}`, [znicena(id)], nastav('navnada-ztracena'))),
    kdyz('trg-navnady-pryc', KONVOJ.map(znicena), { kind: 'objectiveFail', objectiveId: 'obj-konvoj' }),
    kdyz('trg-pena', [flag('navnada-ztracena')], rec('tactical',
      'Jedna návnada pryč. Čtyři lidé ve člunu, karty zachráněny.', 'One bait gone. Four people in the boat, cards saved.')),
    kdyz('trg-cazador-dolu', [flag(mimo(CAZADOR))], rec('comms',
      'Cazador je hotový, pane! Viktor to slyšel přes interkom a sestra mu zakázala tleskat.',
      'Cazador\'s done for, sir! Viktor heard it over the intercom and the nurse has forbidden him to clap.')),
    // hlídá i třetí křižník, když přiletěl
    kdyz('trg-smecka', [flag('utika'), flag('halcon-tu')], nastav('smecka')),
    kdyz('trg-klid-1', [flag('halcon-tu'), bezFlagu('smecka'), ...vsichniMimo([CAZADOR, DRUZKA, HALCON, AZOR])], nastav('cisto')),
    kdyz('trg-klid-2', [...vsichniMimo([CAZADOR, DRUZKA, HALCON, AZOR, GERIFALTE])], nastav('cisto')),
    kdyz('trg-vyhra', [flag('cisto')],
      { kind: 'objectiveComplete', objectiveId: 'obj-lovec' },
      { kind: 'objectiveComplete', objectiveId: 'obj-druhy' },
      { kind: 'objectiveComplete', objectiveId: 'obj-konvoj' },
      { kind: 'winMission', text: p('Lovci jsou z trasy pryč. Konvoje mají aspoň měsíc klid.', 'The hunters are off the route. The convoys have at least a month of peace.') }),
    kdyz('trg-aurora', [znicena(AURORA)],
      { kind: 'loseMission', text: p('ANS Aurora byla zničena. Pasti zůstala jen návnada.', 'ANS Aurora was destroyed. All that was left of the trap was the bait.') }),
    kdyz('trg-posily-pryc', [znicena(PRAPOREC), znicena(KOROUHEV)],
      { kind: 'loseMission', text: p('Praporec i Korouhev jsou pryč. Lovci vyšli z pasti předními dveřmi.', 'Praporec and Korouhev are both gone. The hunters walked out of the trap by the front door.') }),
    ...kTice(KONVOJ, 3).map(k => kdyz('trg-bez-navnady', [...k.map(znicena), bezFlagu('signal')], nastav('utika'), nastav('runner-fleeing'),
      doktrina(CAZADOR, 'runner'), doktrina(DRUZKA, 'runner'),
      zprava('Konvoj je pryč a lovec se otáčí domů. Nemá tu už co lovit.', 'The convoy is gone and the hunter is turning for home. There is nothing left here to hunt.'))),
  ],
}

export const mise22: BalikMise = {
  scenario,
  uzel: { x: 240, y: 260, requires: 'mission21' },
  en: {
    title: 'The Hunter\'s Trap',
    briefing:
      'Imperial battlecruisers are hunting our convoys and running for the hyper limit whenever a '
      + 'battle looms. They shall have the convoy they want: Aurora and three freighters full of '
      + 'foam. Lure the hunter to the Past buoy. Two of our own battlecruisers are waiting beyond '
      + 'the hyper limit for a signal. You send it from the Relé buoy; slowing Aurora down and keeping her beside it '
      + 'for half a minute is enough. Call when the hunter is within 24 million kilometres of the Past '
      + 'buoy. Call any sooner and he will turn for the hyper limit, and the trap will close on nothing.',
    objectives: {
      'obj-lovec': 'Lure the hunter to the Past buoy and destroy him',
      'obj-signal': 'Call the reinforcements: Aurora half a minute at the Relé buoy',
      'obj-konvoj': '(Optional) At least one bait survives',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Plán má jedenáct stran a je psaný levou rukou. Na první je nakreslená past na myši, na '
        + 'poslední seznam zeleniny. Admiralita ho schválila za dvacet minut, protože nic jiného '
        + 'neměla. Tvoje Aurora je po osmi letech zase celá šedá a v nákladovém prostoru Kapusty '
        + 'tuhne stavební pěna. Praporčík Soames nesmí z ošetřovny. Nechal si tam natáhnout '
        + 'interkom a sestra tvrdí, že od té doby má lepší tlak on i ona.',
      epilog:
        'Impérium přestalo lovit ve dvojicích a začalo hledat zeleninu. Tři týdny nepřepadlo jediný '
        + 'konvoj, protože každý vypadal podezřele. Ty tři týdny stačily: Admiralita sehnala dva '
        + 'dreadnoughty, plošiny z celého Avalonu a mapu soustavy, kterou nikdo z tvých lidí nemá '
        + 'rád. V Seville stojí pevnost, která drží celou frontu. Vedle ní jsou civilní doky. '
        + 'A ty budeš muset rozhodnout, jestli se před útokem zaklepe.',
      epilogLose:
        'Past sklapla naprázdno. Imperiální rozhlas četl manifest Kapusty v pořadu pro zahrádkáře '
        + 'a tentokrát se smáli i v Avalonu.',
    },
    en: {
      prolog:
        'The plan is eleven pages long and written with the left hand. The first page has a drawing '
        + 'of a mousetrap, the last a list of vegetables. The Admiralty approved it in twenty '
        + 'minutes, having nothing else. After eight years your Aurora is grey all over again, and '
        + 'building foam is setting in Kapusta\'s hold. Ensign Soames is not allowed out of sickbay. '
        + 'He had an intercom run in there, and the nurse claims that his blood pressure has '
        + 'improved since then, and so has hers.',
      epilog:
        'The Empire stopped hunting in pairs and started looking for vegetables. For three weeks it '
        + 'did not attack a single convoy, because every one of them looked suspicious. Those three '
        + 'weeks were enough: the Admiralty scraped together two dreadnoughts, pods from all over '
        + 'Avalon and a map of a system none of your people like. At Sevilla stands a fortress that '
        + 'holds the whole front. Beside it are civilian docks. And you will have to decide whether '
        + 'to knock before you attack.',
      epilogLose:
        'The trap snapped shut on nothing. Imperial radio read Kapusta\'s manifest out on its '
        + 'gardening programme, and this time they laughed in Avalon as well.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm22-velitelstvi', when: { outcome: 'win' },
        place: t('Ošetřovna Aurory. Na dveřích visí cedule „Velitelství“.', 'Aurora\'s sickbay. There is a sign on the door that says "Headquarters".'),
        lines: [
          r('soames', 'Všechny! Já ti říkal, že na hádku o přesčasy skočí každý.', 'All of them! I told you nobody can resist a row about overtime.'),
          r('comms', 'Z postele. Já u toho seděl na můstku a potil se do sluchátek.', 'From your bed. I was up on the bridge sweating into my headset.'),
          r('tactical', 'Zajatci chtějí vědět, kdo to vymyslel. Řekla jsem, že praporčík s rukou v sádře. Nevěří.',
            'The prisoners want to know who thought of it. I told them an ensign with his arm in plaster. They do not believe me.'),
          r('engineer', 'Kapusta je celá, šéfe. Do kuchyně dostala kapustu a kluci z ní nechtěj vystoupit.',
            'Kapusta\'s in one piece, skipper. We sent cabbage up to her galley and now the lads won\'t come off her.', { notFlag: 'navnada-ztracena' }),
          r('engineer', 'Pěna nehoří, ta se jenom urazí, šéfe. Kluci ze člunů si sebou vzali karty a zapomněli boty.',
            'Foam doesn\'t burn, skipper, it just takes offence. The lads in the boats took their cards and forgot their boots.', { flag: 'navnada-ztracena' }),
          r('soames', 'Víš, že mi pan Havel tyká?', 'Did you know Mr Havel calls me Viktor?'),
          r('comms', 'Ví to celá strojovna, Viktore. Měli kvůli tomu dort.', 'All of engineering knows, Viktor. They had a cake.'),
          sami('xo', 'Přečetla jsem ten jeho plán, admirále. Je v něm rezerva dvanáct minut a vedle je napsáno proč.',
            'I have read that plan of his, Admiral. There is a reserve of twelve minutes in it, and beside it he has written down why.'),
        ],
      },
      {
        id: 'm22-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('soames', '(interkomem) Julesi? Proč je tam takové ticho?', '(over the intercom) Jules? Why\'s it gone so quiet up there?'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 7_800, mult: 1.7, maxCilu: 4 },
}
