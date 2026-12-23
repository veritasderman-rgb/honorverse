/**
 * Mise 29 „Dorada": finále, dva konce.
 * Tři pásma za sebou: minový přístup, dvě pevnosti a poslední stěna. Když se
 * stěna zlomí, vyjede zpoza planety Invicto s prázdnými zásobníky a Queipo
 * nabídne kapitulaci výměnou za beztrestnost. Rozhodnutí je rozkaz: vyzvat
 * Invicto ke kapitulaci (vždycky přijme), nebo ho zničit.
 * Dřívější volby: kdo v 26 věřil, má tři miny místo osmi; kdo v 28 zachránil
 * všechny, proti tomu dvě lodě s posádkami z Rosalíe střílet nebudou.
 *
 * Id: 1–2 DN, 3–4 BC, 5–7 CA, 8–9 CL, 10 KNS Bannock, 11 planeta, 12–13 pevnosti,
 * 14–23 stěna (22, 23 posádky z Rosalíe), 9501+ miny, 9601 Invicto.
 */
import { r, sami, t } from '../posadka/pomucky'
import type { BalikMise } from './typy'
import {
  bez, bliz, bod, cas, dej, doktrina, flag, kdyz, MRTEV, PADL_EWAN, priletne, slovnik, splneno, trupPod, vzdala, znicena, ztraty, type Lod,
} from './pomucky5'

const VLADAR = 1
const DORADA = 11
const PEVNOSTI = [12, 13]
/** posádky z kolonií Rosalíe */
const ROSALIE = [22, 23]
const INVICTO = 9601
const HRAC = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

const s = slovnik()
const { z, rekni, hlas } = s

const ans = (classId: string, name: string, x: number, y: number): Lod => ({
  classId, side: 'player', name, pos: { x: x * 1e6, y: y * 1e6 }, vel: { x: 2_200, y: 0 }, doctrine: 'player', activeSensors: true,
})
const ZASOBA: Record<string, number> = { 'dn-ural': 400, 'bc-aragon': 260, 'ca-burgos': 170, 'cl-sevilla': 96, 'dd-cadiz': 60 }
const ids = (classId: string, name: string, x: number, y: number): Lod => ({
  classId, side: 'enemy', name, pos: { x: x * 1e6, y: y * 1e6 }, vel: { x: 0, y: 0 }, doctrine: 'freighter',
  activeSensors: true, throttle: 0.6, missiles: ZASOBA[classId],
})
const pevnost = (name: string, y: number, desc: string): Lod => ({
  ...bod('station-zeta', name, 1_000_000, y, desc, 'enemy'), activeSensors: true, missiles: 240, cms: 350, objective: true,
  fireControl: { mode: 'nearest', targetId: null, salvoSize: 6, driveMode: 0, engaged: false },
})
const minaPopis = z('Mina na přístupu k Doradě. Osmnáct raket na jeden povel a žádná obsluha.',
  'A mine on the approach to Dorada. Eighteen missiles on a single command and nobody at the switch.')
const mina = (i: number, x: number, y: number): Lod => ({
  id: 9500 + i, classId: 'probe', side: 'enemy', name: `Mina ${i}`, pos: { x: x * 1e6, y: y * 1e6 }, vel: { x: 0, y: 0 },
  doctrine: 'mine', throttle: 0, mine: { range: 2_000_000, missiles: 18 }, desc: minaPopis,
})
/** první tři zůstanou vždy, dalších pět poslouchá heslo ze zápisníku */
const MINY = [mina(1, -13, 0), mina(2, -11, 3.4), mina(3, -11, -3.4)]
const MINY_NAVIC = [mina(4, -13.5, 2), mina(5, -13.5, -2), mina(6, -10, 1), mina(7, -10, -1.4), mina(8, -12, 5)]

export const mise29: BalikMise = {
  scenario: {
    id: 'mission29',
    title: 'Dorada',
    briefing:
      'Hlavní město. Na přístupu leží miny, za nimi stojí pevnosti Alcázar a Giralda a za pevnostmi poslední '
      + 'stěna junty. Miny vidíš jen s aktivními senzory a jdou odstřelit z dálky; na tři miliony kilometrů '
      + 'k nim neleť. Pevnosti samy nikam nepojedou, ale jejich zásobníky nejsou bezedné. Stěna vyrazí, '
      + 'jakmile se přiblížíš. Umlč obě pevnosti a zlom stěnu. Co přijde potom, v žádném rozkazu není: '
      + 'Admiralita ti vzkazuje, že o konci války rozhodneš na místě.',
    seed: 29_042_906,
    ambient: '#2c2008',
    hyperlimit: { kind: 'lineX', x: -30_000_000 },
    ships: [
      ans('dn-vladar', 'ANS Vladař', -24, 0.4),
      ans('dn-vladar', 'ANS Koruna', -24, -0.4),
      ans('bc-praporec', 'ANS Praporec', -24, 1.2),
      ans('bc-praporec', 'ANS Lancelot', -24, -1.2),
      ans('ca-bastion', 'ANS Hradba', -23, 0.8),
      ans('ca-bastion', 'ANS Val', -23, -0.8),
      ans('ca-bastion', 'ANS Bašta', -23, 0),
      ans('cl-sokol', 'ANS Aurora', -22, 1),
      ans('cl-sokol', 'ANS Ostříž', -22, -1),
      { ...ans('ca-bastion', 'KNS Bannock', -24, 2.2), missileQuality: 0.9 },
      bod('planet', 'Dorada', 16_000_000, 0, z(
        'Dorada. Dvě miliardy lidí, caudillův palác, dnes tiskové středisko, a na noční straně poprvé za osm let rozsvícená okna.',
        'Dorada. Two billion people, the caudillo\'s palace, now a press centre, and on the night side, for the first time in eight years, lighted windows.')),
      pevnost('Alcázar', 3_200_000, z('Pevnost Alcázar, severní brána hlavního města. Zásobníky má plné z poloviny a posádku z třetiny.',
        'Fortress Alcázar, the northern gate of the capital. Her magazines are half full and her crew a third.')),
      pevnost('Giralda', -3_200_000, z('Pevnost Giralda, jižní brána. Velitel si vyžádal rozkazy písemně a od té doby na ně čeká.',
        'Fortress Giralda, the southern gate. Her commander asked for his orders in writing and has been waiting ever since.')),
      ids('dn-ural', 'IDS Covadonga', 11, 0.8),
      ids('dn-ural', 'IDS Lepanto', 11, -0.8),
      ids('bc-aragon', 'IDS Ebro', 11, 2.2),
      ids('ca-burgos', 'IDS Tajo', 10, 1.4),
      ids('ca-burgos', 'IDS Duero', 10, -1.4),
      ids('cl-sevilla', 'IDS Segura', 9, 0.6),
      ids('cl-sevilla', 'IDS Júcar', 9, -0.6),
      ids('dd-cadiz', 'IDS Turia', 8.5, 0),
      ids('ca-burgos', 'IDS Nalón', 11, -2.4),
      ids('cl-sevilla', 'IDS Genil', 9.5, -3),
    ],
    objectives: [
      { id: 'obj-pevnosti', text: 'Umlč pevnosti Alcázar a Giralda', state: 'open' },
      { id: 'obj-stena', text: 'Zlom poslední stěnu junty', state: 'open' },
    ],
    triggers: [
      kdyz('miny', [cas(1)], ...MINY.map(priletne)),
      kdyz('miny-navic', [cas(1), bez('choice:m26:veril')], ...MINY_NAVIC.map(priletne)),
      kdyz('uvod', [cas(12)],
        hlas('queipo', '„Občané Dorady, nepřítel stojí na prahu a generál-komodor Queipo je mezi vámi. Otevřete okna, bude na co se dívat.“',
          '“Citizens of Dorada, the enemy is on the threshold and General-Commodore Queipo is among you. Open your windows; there will be something to see.”')),
      kdyz('r-mapa', [cas(60)],
        rekni('xo', 'Dorada. Dvanáct ročníků jsem na téhle mapě zkoušela a vždycky končila otázkou, co potom.',
          'Dorada. I examined twelve classes on this map, and the last question was always what comes next.')),
      kdyz('r-miny-arriaga', [cas(110), flag('choice:m26:veril'), bez(MRTEV)],
        hlas('rival', 'Pět z osmi min poslouchá moje heslo, právě jsem je uspal. Zbylé tři kladl někdo, kdo mě neměl rád.',
          'Five of the eight mines answer to my password; I have just put them to sleep. The other three were laid by someone who did not care for me.')),
      kdyz('r-miny-ortizova', [cas(110), flag('choice:m26:veril'), flag(MRTEV)],
        hlas('ortizova', 'Pět z osmi min slyší na Arriagovo heslo, už spí. Tím heslem je číslo jeho první zamítnuté žádosti.',
          'Five of the eight mines answer to Arriaga\'s password, and they are asleep. The password is the reference number of his first rejected request.')),
      kdyz('r-miny-nevime', [cas(110), bez('choice:m26:veril')],
        hlas('tactical', 'Osm min na přístupu. Heslo k nim v zápisníku je, naši šifranti ho ještě ověřují.',
          'Eight mines on the approach. The password is in the notebook; our cipher people are still verifying it.')),
      kdyz('r-kaledon-ewan', [cas(190), bez(PADL_EWAN)],
        rekni('claymore', 'Bannock pluje s vámi, Rowane. Babylon taky neměl čekat, že přijdeme pěšky.',
          'Bannock sails with you, Rowan. Babylon should not have expected us on foot either.')),
      kdyz('r-kaledon-morag', [cas(190), flag(PADL_EWAN)],
        rekni('morag', 'Bannock pluje s vámi, admirále. Knihu Zjevení jsem posádce zakázala, dokud neuvidíme, jak to dopadne.',
          'Bannock sails with you, Admiral. I have forbidden the crew the Book of Revelation until we see how this turns out.')),
      kdyz('r-havel', [cas(300)],
        rekni('engineer', 'Osm let se sem chystám, šéfe, a neměl jsem ani čas se oholit.', 'Eight years I\'ve been getting ready to come here, skipper, and I never had time to shave.')),
      kdyz('r-soames', [cas(420)],
        rekni('soames', 'Proč se nevzdají? Musí to přece umět spočítat.', 'Why don\'t they surrender? They must be able to do the sum.'),
        rekni('tactical', 'Umějí. Čekají, kdo ho řekne první.', 'They can. They are waiting to see who says it first.')),

      // posádky z Rosalíe
      kdyz('rosalie', [cas(540), flag('choice:m28:vsichni')],
        dej('rosalie-nestrili'),
        hlas('enemy-captain', 'IDS Nalón: „Půlka mojí posádky má doma Rosalíi, admirále. Ptal jsem se jich a střílet na vás nebudeme.“',
          'IDS Nalón: “Half my crew come from Rosalía, Admiral. I asked them, and we shall not be firing on you.”')),
      kdyz('rosalie-castecne', [cas(540), flag('choice:m28:castecne')],
        rekni('comms', 'Nalón vysílá jména z Rosalíe, pane, a u některých se ptá. Já jim odpovídám, jenom u některých nemám co.',
          'Nalón is reading out names from Rosalía, sir, and asking about some of them. I\'m answering, only for some of them I\'ve got nothing.')),

      // stěna vyráží
      ...HRAC.slice(0, 7).map(id => kdyz(`kontakt-${id}`, [bliz(id, PEVNOSTI[0], 11_000_000)], dej('poplach'))),
      kdyz('stena-jede', [flag('poplach')],
        ...[14, 15, 16, 17, 18].map(id => doktrina(id, 'hunter')),
        ...[19, 20, 21].map(id => doktrina(id, 'escort')),
        hlas('tactical', 'Stěna vychází zpoza pevností. Oba dreadnoughty vpředu.', 'The wall is coming out from behind the forts. Both dreadnoughts in front.')),
      kdyz('rosalie-jede', [flag('poplach'), bez('rosalie-nestrili')],
        doktrina(ROSALIE[0], 'hunter'), doktrina(ROSALIE[1], 'escort')),
      kdyz('r-lindqvist', [trupPod(VLADAR, 0.8)],
        rekni('lindqvist', 'Štíty vás prosí o trochu míň tahu, admirále. A já taky, jenom ne tak zdvořile.',
          'The sidewalls would like a little less thrust, please, Admiral. So would I, only less politely.')),
      // Ortizová, kterou v misi 23 vypnuli za přečtené varování (jen když žije Arriaga; jinak letí s námi)
      kdyz('r-hudba-ortizova', [flag('poplach'), ztraty('enemy', 3), flag('choice:m23:varovat'), bez(MRTEV)],
        rekni('comms', 'Kanál komisařky Ortizové ožil, pane! Pouští do celého města taneční hudbu a na dotazy tvrdí, že je to porucha.',
          'Commissar Ortiz\'s channel is alive again, sir! She\'s playing dance music to the whole city and telling anyone who asks that it\'s a fault.'),
        dej('hudba')),
      kdyz('r-hudba', [flag('poplach'), ztraty('enemy', 3), bez('hudba')],
        rekni('comms', 'Hlavní město přestalo vysílat zprávy, pane. Hraje tam taneční hudba a nikdo se nehlásí k tomu, že ji pustil.',
          'The capital\'s stopped broadcasting the news, sir. It\'s playing dance music and nobody will own up to putting it on.')),

      // pevnosti
      ...PEVNOSTI.map((id, i) => kdyz(`pevnost-plosiny-${i}`, [bliz(VLADAR, id, 9_000_000)],
        { kind: 'podSalvo', shipId: id, targetId: VLADAR, count: 28 },
        ...(i === 0 ? [hlas('tactical', 'Pevnosti pálí z plošin, dvacet osm raket z každé. Podruhé už nemají z čeho.',
          'The forts are firing pods, twenty-eight missiles each. They have nothing to do it with twice.')] : []))),
      ...PEVNOSTI.flatMap((id, i) => [
        kdyz(`pevnost-${i}-znicena`, [znicena(id)], dej(`pevnost-${i}`)),
        kdyz(`pevnost-${i}-vzdana`, [vzdala(id)], dej(`pevnost-${i}`)),
      ]),
      kdyz('pevnosti', [flag('pevnost-0'), flag('pevnost-1')], dej('pevnosti'), splneno('obj-pevnosti'),
        rekni('engineer', 'Obě brány otevřený, šéfe. A pantama to nebylo.', 'Both gates open, skipper. And it wasn\'t the hinges.')),
      // stěna je zlomená, když padnou oba dreadnoughty a s nimi aspoň pět lodí celkem
      kdyz('dn-1', [znicena(14)], dej('dn-1')), kdyz('dn-1v', [vzdala(14)], dej('dn-1')),
      kdyz('dn-2', [znicena(15)], dej('dn-2')), kdyz('dn-2v', [vzdala(15)], dej('dn-2')),
      kdyz('stena', [flag('dn-1'), flag('dn-2'), ztraty('enemy', 6)], dej('stena'), splneno('obj-stena')),

      // nabídka
      {
        id: 'nabidka', once: true, conditions: [flag('pevnosti'), flag('stena')],
        actions: [
          dej('nabidka'),
          // zbytek stěny zastavuje palbu
          ...[14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map(id => doktrina(id, 'freighter')),
          priletne({
            id: INVICTO, classId: 'dn-ural', side: 'enemy', name: 'IDS Invicto', pos: { x: 22_000_000, y: 3_000_000 }, vel: { x: 0, y: 0 },
            doctrine: 'buoy', activeSensors: false, throttle: 0, hull: 300, missiles: 0, cms: 0, decoys: 0, objective: true,
            desc: z('IDS Invicto, nedostavěná vlajková loď junty. Prázdné zásobníky, osm set dvanáct lidí a generál-komodor.',
              'IDS Invicto, the junta\'s unfinished flagship. Empty magazines, eight hundred and twelve people and the General-Commodore.'),
          }),
          { kind: 'revealClass', shipId: INVICTO, text: z('Zpoza planety vychází IDS Invicto.', 'IDS Invicto is coming out from behind the planet.') },
          hlas('queipo', '„Tady Queipo, jenom Queipo. Zaručte mi volný odchod, admirále, a válka skončí ještě dnes.“',
            '“This is Queipo, just Queipo. Guarantee me safe conduct, Admiral, and the war ends today.”'),
          hlas('comms', 'Z podpalubí Invicta vysílá ještě někdo, pane, na ruční vysílačku. Že se vzdávají, a jestli je slyšíme.',
            'There\'s someone else sending from below decks on Invicto, sir, on a hand set. They say they surrender, and can we hear them.'),
          rekni('tactical', 'Invicto: zásobníky prázdné, osm set dvanáct lidí. Zbytek stěny přestal střílet.',
            'Invicto: magazines empty, eight hundred and twelve people. The rest of the wall has ceased fire.'),
          hlas('xo', 'Když to přijmete, jednou ho potkáte v divadle. Když ne, bude těch osm set naše číslo, admirále.',
            'Accept, and one day you will meet him at the theatre. Refuse, and that eight hundred will be our number, Admiral.'),
          s.novyCil('obj-konec', 'Rozhodni: vyzvi Invicto ke kapitulaci a přijmi Queipovy podmínky, nebo ho znič',
            'Decide: call on Invicto to surrender and accept Queipo\'s terms, or destroy her'),
        ],
      },
      kdyz('r-soames-konec', [flag('nabidka'), bliz(VLADAR, INVICTO, 18_000_000)],
        rekni('soames', 'U Vesperu nechal naše čluny být, pane admirále. Seděl jsem v jednom z nich a stejně nevím.',
          'At Vesper he left our boats alone, Admiral, sir. I was sitting in one of them, and I still don\'t know.')),

      kdyz('konec-kapitulace', [vzdala(INVICTO)],
        dej('ending-kapitulace'), splneno('obj-konec'),
        s.vyhra('Invicto vypíná klín. V jedenáct hodin a čtyři minuty místního času válka končí, protože to někdo dovolil.',
          'Invicto strikes her wedge. At four minutes past eleven, local time, the war ends, because somebody allowed it to.')),
      kdyz('konec-znicen', [znicena(INVICTO)],
        dej('ending-znicen'), splneno('obj-konec'),
        s.vyhra('Invicto je pryč. Válka končí v jedenáct hodin a čtyři minuty místního času a na všech kanálech je ticho.',
          'Invicto is gone. The war ends at four minutes past eleven, local time, and there is silence on every channel.')),
      kdyz('prohra', [znicena(VLADAR)],
        s.prohra('Vladař je pryč. V hlavním městě někdo zase zavřel okna.', 'Vladař is gone. In the capital somebody has closed the windows again.')),
      kdyz('prohra-svaz', [ztraty('player', 8)],
        s.prohra('Z invazní flotily zbyly dvě lodě. Dorada vydržela a sama neví proč.', 'Two ships are left of the invasion fleet. Dorada has held, and does not know why.')),
    ],
  },
  uzel: { x: 400, y: 545, requires: 'mission28' },
  en: {
    title: 'Dorada',
    briefing:
      'The capital. There are mines on the approach, behind them the fortresses Alcázar and Giralda, and behind the fortresses the '
      + 'last wall the junta has. Mines show up only on active sensors and can be shot from a distance; do not come within three '
      + 'million kilometres of one. The forts are going nowhere, but their magazines are not bottomless. The wall will come out as '
      + 'soon as you close. Silence both forts and break the wall. What comes after that is in no order: the Admiralty sends word '
      + 'that the end of the war is for you to decide on the spot.',
    objectives: {
      'obj-pevnosti': 'Silence the fortresses Alcázar and Giralda',
      'obj-stena': 'Break the junta\'s last wall',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Osm let ses díval na Doradu jako na okraj mapy. Teď ji máš v okně a vypadá jako každá jiná planeta, na které bydlí lidé: '
        + 'modrá, trochu zamračená, na noční straně drobná světla. Tvoje flotila má deset lodí, všechny záplatované, a na Vladaři '
        + 'si někdo ke dveřím strojovny připsal křídou počet dní do domova, pak ho setřel a napsal znovu. V kajutě leží rozkaz '
        + 'od Dame Alice Wessexové. Má dvě strany a místo podpisu je prázdná linka.',
      epilog:
        'Válka skončila v jedenáct hodin a čtyři minuty místního času. Ve skutečnosti skončila o něco později, protože dvě hlídky u Pomezí '
        + 'neměly zapnuté rádio.',
      epilogByFlag: {
        'ending-kapitulace':
          'Generál-komodor Queipo opustil Doradu téhož odpoledne s jedním kufrem a s tvým podpisem. V podpalubí Invicta mezitím '
          + 'stála fronta na jediný telefon a posádka si do ní losovala čísla. Do hlavního města vešla správa, která se představila '
          + 'jménem, a nikdo při tom nevystřelil. O Queipovi budeš číst ještě jednou, v zimě, malým písmem na ekonomické straně: '
          + 'obchodní banka oznamuje nového člena rady. Teď je ale srpen, lodě se vracejí po dvou po třech domů a u Strážné brány se '
          + 'zase vybírá clo. Někdo tu celní hlídku musí sloužit.',
        'ending-znicen':
          'Osm set dvanáct jmen přišlo z hlavního města druhý den, opsaných rukou, protože tiskárny ještě patřily tiskovému '
          + 'oddělení. Reyes si ten seznam vzala do kajuty. Junta bez Queipa nevydržela do večera a do města vešla správa, která se '
          + 'představila jménem, a nikdo při tom nevystřelil. V Trůnní radě se tě jeden pán zeptal, jestli tu nabídku někdo slyšel. '
          + 'Slyšela ji celá flotila. Teď je srpen, lodě se vracejí po dvou po třech domů a u Strážné brány se zase vybírá clo. Někdo '
          + 'tu celní hlídku musí sloužit.',
      },
      epilogLose:
        'Zbytek flotily se vrátil k Vigilii. Na Doradě se slavilo na rozkaz a ve čtvrtek se zase stála fronta na chleba. Válka '
        + 'bude pokračovat, dokud ji někdo nedokáže přestat vést.',
    },
    en: {
      prolog:
        'For eight years you looked on Dorada as the edge of the map. Now you have it in the window and it looks like any other '
        + 'planet with people living on it: blue, rather cloudy, small lights on the night side. Your fleet is ten ships, every one of them '
        + 'patched, and on Vladař somebody has chalked the number of days till home beside the engine room door, rubbed it out '
        + 'and written it up again. In your cabin lies an order from Dame Alice Wessex. It runs to two pages, and where the signature '
        + 'should be there is an empty line.',
      epilog:
        'The war ended at four minutes past eleven, local time. In fact it ended somewhat later, because two pickets out in the Marches '
        + 'did not have their radios switched on.',
      epilogByFlag: {
        'ending-kapitulace':
          'General-Commodore Queipo left Dorada that same afternoon with one suitcase and your signature. Below decks on Invicto they '
          + 'were queueing for the only telephone and drawing lots for places. The administration that walked into the capital introduced '
          + 'itself by name, and not a shot was fired. You will read about Queipo once more, in the winter, in small print on '
          + 'the business page: a merchant bank announces a new member of its board. But now it is August, the ships are going home in '
          + 'twos and threes, and at the Watchgate they are collecting customs again. Somebody has to stand that picket.',
        'ending-znicen':
          'Eight hundred and twelve names came up from the capital the next day, copied out by hand, because the printers still belonged '
          + 'to the press office. Reyes took the list to her cabin. Without Queipo the junta did not last until evening, and the '
          + 'administration that walked into the city introduced itself by name, and not a shot was fired. In the Council a gentleman '
          + 'asked you whether anybody had heard that offer. The whole fleet had heard it. Now it is August, the ships are going home in '
          + 'twos and threes, and at the Watchgate they are collecting customs again. Somebody has to stand that picket.',
      },
      epilogLose:
        'What was left of the fleet went back to Vigilia. On Dorada there were celebrations by order, and on Thursday the bread queue '
        + 'was back. The war will go on until somebody manages to stop waging it.',
    },
  },
  texty: s.texty,
  scenes: {
    before: {
      id: 'm29-pred',
      place: t('Vladař, vlajková kajuta. Na stole leží rozkaz bez podpisu.', 'Vladař, the flag cabin. There is an unsigned order on the table.'),
      lines: [
        r('admiral', 'Admirále Rowane. Rozkaz, který držíte, jsem nepodepsala a Trůnní radě jsem ho neukázala.',
          'Admiral Rowan. The order you are holding I have not signed, and I have not shown it to the Council.'),
        r('admiral', 'Jestli vám u Dorady někdo nabídne konec, rozhodnete sám. Do protokolu jsem dala, že jsem vám odmítla poradit.',
          'If someone at Dorada offers you an end to this, you will decide alone. I have put it on record that I declined to advise you.'),
        r('admiral', 'Podepisuji tuhle válku osm let. Radila bych vám jako někdo, kdo ji chce mít z krku, a to vám nemohu udělat.',
          'I have been signing this war for eight years. I would advise you as someone who wants to be rid of it, and I cannot do that to you.'),
        r('comms', 'To je konec záznamu, pane. Pak je tam ještě chvíli slyšet, jak si nalévá čaj.', 'That\'s the end of the recording, sir. After that you can hear her pouring tea for a while.'),
        r('xo', 'Mně přišel taky dopis. Admiralita mi nabízí Akademii, celou, od podzimu.', 'I have had a letter as well. The Admiralty is offering me the Academy, the whole of it, from the autumn.'),
        r('soames', 'A vezmete ji, madam?', 'And will you take it, ma\'am?'),
        r('xo', 'Zeptejte se mě, až bude mít odpověď smysl, praporčíku.', 'Ask me when the answer will mean something, Ensign.'),
      ],
    },
    after: [
      {
        id: 'm29-kapitulace', when: { outcome: 'win', flag: 'ending-kapitulace' },
        place: t('Oběžná dráha Dorady. Nikdo nestřílí.', 'Dorada orbit. Nobody is shooting.'),
        lines: [
          r('tactical', 'Invicto: osm set dvanáct lidí. Vystoupilo osm set dvanáct.', 'Invicto: eight hundred and twelve people. Eight hundred and twelve have disembarked.'),
          r('comms', 'Arriaga převzal hlavní město bez výstřelu, pane. Napřed se prý zapsal na vrátnici, i s časem.',
            'Arriaga\'s taken over the capital without a shot, sir. They say he signed in at the porter\'s lodge first, with the time.', { notChoice: MRTEV.slice(7) }),
          r('comms', 'Ortizová převzala hlavní město bez výstřelu, pane. Vešla do rozhlasu a řekla jedinou větu: Jděte domů, je konec.',
            'Ortiz has taken over the capital without a shot, sir. She walked into the radio station and said one sentence: Go home, it\'s over.', { choice: MRTEV.slice(7) }),
          r('soames', 'A on si odletěl. S kufrem.', 'And he just flew off. With a suitcase.'),
          r('engineer', 'Pojď sem ke sluchátku, kluku. Osm set chlapů volá domů, že přijdou pozdě na večeři.',
            'Come and listen to this, lad. Eight hundred fellows ringing home to say they\'ll be late for supper.'),
          r('admiral', 'Podepsala jsem to, admirále. Dala jsem tam včerejší datum, ať v tom nejste sám.',
            'I have signed it, Admiral. I put yesterday\'s date on it, so that you are not alone in this.'),
          sami('xo', 'Já bych to přijala taky a pak bych si dlouho myla ruce. Tu Akademii vezmu, admirále, ale napřed si musím ještě něco přeměřit.',
            'I would have accepted as well, and then spent a long time washing my hands. I shall take the Academy, Admiral, but there is something I have to measure first.'),
        ],
      },
      {
        id: 'm29-znicen', when: { outcome: 'win' },
        place: t('Oběžná dráha Dorady. Kde bylo Invicto, je mračno a pomalu řídne.', 'Dorada orbit. Where Invicto was there is a cloud, thinning slowly.'),
        lines: [
          r('comms', 'Tu ruční vysílačku jsem poslouchal až do konce, pane. Zrovna se ptala, jestli mají rozsvítit.',
            'I listened to that hand set right to the end, sir. It was just asking if they should turn the lights on.'),
          r('tactical', 'Osm set dvanáct. Queipo je jeden z nich.', 'Eight hundred and twelve. Queipo is one of them.'),
          r('soames', 'Já to chtěl. Celou dobu jsem chtěl, abyste vystřelil.', 'I wanted it. The whole time I was wanting you to fire.'),
          r('engineer', 'Já vím, kluku. Pusť to kormidlo, já ho chvíli podržím.', 'I know, lad. Let go of the helm, I\'ll hold it for a bit.'),
          r('comms', 'Arriaga převzal hlavní město bez výstřelu, pane. Posílá seznam posádky Invicta a prosí, jestli by ho u nás někdo přečetl nahlas.',
            'Arriaga\'s taken over the capital without a shot, sir. He\'s sending Invicto\'s crew list and asks if someone here would read it aloud.', { notChoice: MRTEV.slice(7) }),
          r('comms', 'Ortizová převzala hlavní město bez výstřelu, pane. V rozhlase čte posádku Invicta, jméno po jménu, a nikdo ji nevypíná.',
            'Ortiz has taken over the capital without a shot, sir. She\'s on the radio reading out Invicto\'s crew, name by name, and nobody\'s switching her off.', { choice: MRTEV.slice(7) }),
          r('admiral', 'Podepsala jsem to, admirále. Dala jsem tam včerejší datum, ať v tom nejste sám.',
            'I have signed it, Admiral. I put yesterday\'s date on it, so that you are not alone in this.'),
          sami('xo', 'Tu Akademii vezmu. Dnešek tam budu muset učit, admirále, a ještě nevím, co mám napsat na tabuli.',
            'I shall take the Academy. I shall have to teach today there, Admiral, and I do not yet know what to write on the board.'),
        ],
      },
      {
        id: 'm29-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Na Doradě zvoní zvony, pane. Všechny začaly ve stejnou vteřinu.', 'The bells are ringing on Dorada, sir. They all started in the same second.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  outcomes: [{
    id: 'm29',
    options: [
      { id: 'kapitulace', when: { flag: 'ending-kapitulace' }, trust: { comms: 1, tactical: 1 } },
      { id: 'znicen', when: { flag: 'ending-znicen' }, trust: { comms: -1 } },
    ],
  }],
  skore: { par: 7_000, mult: 2.5, maxCilu: 3 },
}
