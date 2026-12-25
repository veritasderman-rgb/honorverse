/**
 * Mise 17: První úder. Kotviště Otava v neděli: čtyři křižníky se studenými
 * klíny, tři nastražené plošiny, dva nájezdy a trajekt s posádkami z vycházky.
 * Rozhodování: co odstřelit dřív, než klíny naskočí, a jak eskadru rozdělit.
 */
import type { Scenario } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, flag, kdyz, kTice, mimo, nastav, slovnik, vsichniMimo, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const HRADBA = 1
const ZASTITA = 2
const PALISADA = 3
const STRAZCE = 4
const OTAVA = 5
const TRAJEKT = 6
const PLOSINY = [7, 8, 9]
const PRVNI = [10, 11, 12]
const DRUHY = [9171, 9172, 9173]

const s = slovnik()
const { p, zprava, volani, rec } = s

const plosina = (i: number, t0: number, cil: number): Scenario['triggers'] => [
  kdyz(`trg-plosina-${i}`, [cas(t0), bezFlagu(mimo(PLOSINY[i]))],
    { kind: 'podSalvo', shipId: PLOSINY[i], targetId: cil, count: 26 },
    nastav(`vypalila-${i}`)),
]

const scenario: Scenario = {
  id: 'mission17',
  title: 'První úder',
  briefing:
    'Kotviště Otava, neděle ráno. Čtyři těžké křižníky stojí u stanice se studenými klíny '
    + 'a polovina posádek je na vycházce. V kotvišti visí tři cizí raketové plošiny a od '
    + 'hyperlimitu letí nájezd. Klíny naskočí postupně během dvou až šesti minut; do té doby '
    + 'nemáš boční štíty ani pohon. Šachty ale klín nepotřebují: plošiny se dají odstřelit '
    + 'dřív, než vypálí. Drž se u stanice, její protirakety kryjí i tebe. Ubraň Otavu a '
    + 'vlajkovou Hradbu.',
  seed: 42701213,
  rules: { vyska: true }, // nepřítel útočí ve dvou výškách
  ambient: '#14202e',
  hyperlimit: { kind: 'circle', center: { x: 0, y: 0 }, radius: 40_000_000 },
  ships: [
    { classId: 'ca-bastion', side: 'player', name: 'ANS Hradba', doctrine: 'player',
      pos: { x: -600_000, y: 200_000 }, vel: { x: 0, y: 0 }, wedgeSpinUp: 150 },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Záštita', doctrine: 'player',
      pos: { x: 500_000, y: -400_000 }, vel: { x: 0, y: 0 }, wedgeSpinUp: 210 },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Palisáda', doctrine: 'player',
      pos: { x: 500_000, y: 500_000 }, vel: { x: 0, y: 0 }, wedgeSpinUp: 280 },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Strážce', doctrine: 'player',
      pos: { x: -500_000, y: -600_000 }, vel: { x: 0, y: 0 }, wedgeSpinUp: 360 },
    { classId: 'station-zeta', side: 'player', name: 'Otava', doctrine: 'buoy',
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0, hull: 420, cms: 260,
      subsystems: { impellerFwd: 1, impellerAft: 1, sidewallPort: 0.7, sidewallStbd: 0.7, tubesPort: 0,
        tubesStbd: 0, energyPort: 0, energyStbd: 0, pdlc: 0.5, cm: 0.5, sensors: 1, ecm: 0.6 },
      desc: p('Kotviště Otava: stanice, doky a devět set lidí na nedělní směně. Obrana jede na půl výkonu, druhá půlka se točí v prádelně.',
        'Otava anchorage: a station, docks and nine hundred people on the Sunday shift. Defences are running at half strength; the other half is in the laundry.') },
    { classId: 'merch-freighter', side: 'player', name: 'Trajekt Vesna', doctrine: 'freighter',
      pos: { x: -20_000_000, y: 5_000_000 }, vel: { x: 2_600, y: -650 },
      nav: { kind: 'course', dest: { x: -1_200_000, y: 300_000 }, arriveAtRest: true },
      desc: p('Nedělní trajekt z planety. Tři sta dvanáct lidí z tvých posádek se vrací z vycházky.',
        'The Sunday ferry from the planet. Three hundred and twelve of your own crew are coming back from liberty.') },
    { classId: 'probe', side: 'enemy', name: 'Plošina 1', doctrine: 'buoy',
      pos: { x: 3_600_000, y: 1_500_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0 },
    { classId: 'probe', side: 'enemy', name: 'Plošina 2', doctrine: 'buoy',
      pos: { x: -2_800_000, y: 4_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0 },
    { classId: 'probe', side: 'enemy', name: 'Plošina 3', doctrine: 'buoy',
      pos: { x: 1_000_000, y: -5_600_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0 },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Tenerife', doctrine: 'hunter',
      pos: { x: 24_000_000, y: 3_000_000 }, vel: { x: -5_200, y: -400 }, missiles: 280 },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Lanzarote', doctrine: 'hunter',
      pos: { x: 22_000_000, y: 5_000_000 }, vel: { x: -5_200, y: -400 }, missiles: 180 },
    { classId: 'cl-sevilla', side: 'enemy', name: 'IDS Gomera', doctrine: 'hunter',
      pos: { x: 22_000_000, y: 1_000_000 }, vel: { x: -5_200, y: -400 }, missiles: 180 },
    { classId: 'planet', side: 'neutral', name: 'Vltavín', doctrine: 'buoy',
      pos: { x: -28_000_000, y: 8_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Vltavín: teplé moře, dvě hospody a trajekt každou neděli v osm.',
        'Vltavín: a warm sea, two pubs and a ferry every Sunday at eight.') },
  ],
  objectives: [
    { id: 'obj-otava', text: 'Ubraň kotviště Otava', state: 'open' },
    { id: 'obj-utok', text: 'Odraz nájezd na kotviště', state: 'open' },
  ],
  triggers: [
    ...vyrazeni(PRVNI), ...vyrazeni(DRUHY),
    ...PLOSINY.map((id, i) => kdyz(`trg-plosina-pryc-${i}`, [znicena(id)], nastav(mimo(id)))),
    ...plosina(0, 110, HRADBA), ...plosina(1, 240, PALISADA), ...plosina(2, 330, STRAZCE),

    kdyz('trg-prstence', 8, rec('lindqvist',
      'Prstence jsou studené, admirále, a potřebují minuty, které nemáme. Budím je a omlouvám se jim, je neděle.',
      'The rings are cold, Admiral, and they need minutes we do not have. I am waking them and apologising; it is Sunday.')),
    kdyz('trg-pocet', 16, rec('tactical',
      'Tři raketové plošiny, čtyři až šest milionů kilometrů. V pátek tam nebyly.',
      'Three missile pods, four to six million kilometres. They were not there on Friday.')),
    kdyz('trg-kormidlo', 28, rec('soames',
      'Kormidelník Dušek je na trajektu, pane admirále, takže u kormidla sedím já. Zeptal bych se, jestli to vadí, ale nikdo jiný sem nedoběhl.',
      'Helmsman Dušek is on the ferry, Admiral, sir, so I\'ve got the helm. I\'d ask if that\'s a problem, but nobody else made it up here.')),
    kdyz('trg-sachty', 40, rec('xo',
      'Šachty klín nepotřebují, admirále. Ty plošiny jde rozbít dřív, než vypálí všechny.',
      'Tubes do not need a wedge, Admiral. Those pods can be broken before they have all fired.')),
    kdyz('trg-nahota', 118, rec('engineer',
      'Bez štítů je holka nahá, šéfe. Pusťte za ni návnadu, ať mají na co koukat.',
      'No sidewalls, she\'s standing there naked, skipper. Stream a decoy, give them something else to look at.')),
    kdyz('trg-queipo', 175, volani('queipo',
      '„Generál-komodor Queipo oznamuje, že dnes ráno předešel avalonskou agresi. Generál-komodor lituje, že to vyšlo na neděli.“',
      '"General-Commodore Queipo announces that this morning he forestalled Avalonian aggression. The General-Commodore regrets that it fell on a Sunday."')),
    kdyz('trg-m16-vysilat', [cas(190), flag('choice:m16:vysilat')], rec('comms',
      'Záznam od Almadénu jsme pustili celý, pane, tak tomuhle uvěří jenom ten, kdo chce. Bude jich dost, já vím.',
      'We put the whole Almadén recording out, sir, so the only ones who\'ll believe this are the ones who want to. There\'ll be plenty, I know.')),
    kdyz('trg-m16-mlcet', [cas(190), flag('choice:m16:mlcet')], rec('comms',
      'U Almadénu jsme mlčeli, pane. On teď mluví i za nás.',
      'We kept quiet at Almadén, sir. Now he\'s talking for us as well.')),
    kdyz('trg-najezd', 230, rec('tactical',
      'Od hyperlimitu tři lodě: dva těžké křižníky, jeden lehký. Dostřel za deset minut.',
      'Three ships from the hyper limit: two heavy cruisers, one light. In range in ten minutes.')),
    kdyz('trg-odstreleno', PLOSINY.slice(1).map(id => flag(mimo(id))), rec('xo',
      'Dvě plošiny jsou pryč a nevypálily. Teď stěnu, admirále, jakmile bude z čeho.',
      'Two pods gone, unfired. Now a wall, Admiral, as soon as there is something to build it from.')),
    kdyz('trg-trajekt', 420, volani('station',
      'Kotviště Otava: „Hradbo, na cestě je trajekt z planety. Veze vám tři sta dvanáct lidí z vycházky.“',
      'Otava anchorage: "Hradba, there\'s a ferry inbound from the planet. She\'s bringing three hundred and twelve of your people back from liberty."'),
    { kind: 'addObjective', objectiveId: 'obj-trajekt', text: p('(Volitelné) Trajekt Vesna doletí ke stanici', '(Optional) The ferry Vesna reaches the station') }),
    kdyz('trg-m13', [cas(450), flag('choice:m13:posta'), bezFlagu('trajekt-ztracen')], rec('comms',
      'Trajekt veze i poštu z Pomezí, pane. Odpovědi na ty dopisy, co jsme tam vezli my.',
      'The ferry\'s carrying post from the Marches too, sir. The answers to those letters we took out there.')),

    // zvrat: druhý nájezd vystoupí u trajektu
    kdyz('trg-zvrat-ztrata', [{ kind: 'shipsDestroyedCount', side: 'enemy', count: 4 }, cas(700)], nastav('druhy')),
    kdyz('trg-zvrat-cas', 1_300, nastav('druhy')),
    kdyz('trg-zvrat', [flag('druhy')],
      { kind: 'hyperArrival', delay: 60, flag: 'druhy-tu',
        text: p('Hyperstopa za zády! Míří k trajektu.', 'Hyper footprint behind us! It is on the ferry\'s side.'),
        arrivalText: p('Tři imperiální lodě vystoupily mezi planetou a kotvištěm.', 'Three Imperial ships have dropped out between the planet and the anchorage.'),
        ships: [
          { id: DRUHY[0], classId: 'cl-sevilla', side: 'enemy', name: 'IDS Hierro', doctrine: 'hunter',
            pos: { x: -33_000_000, y: -14_000_000 }, vel: { x: 4_600, y: 1_700 }, missiles: 160 },
          { id: DRUHY[1], classId: 'dd-cadiz', side: 'enemy', name: 'IDS Alborán', doctrine: 'hunter',
            pos: { x: -33_000_000, y: -12_000_000 }, vel: { x: 4_600, y: 1_700 }, missiles: 110 },
          { id: DRUHY[2], classId: 'dd-cadiz', side: 'enemy', name: 'IDS Perejil', doctrine: 'hunter',
            pos: { x: -32_000_000, y: -16_000_000 }, vel: { x: 4_600, y: 1_700 }, missiles: 110 },
        ] },
      volani('comms',
        'Druhá skupina, pane, a trajekt k nim má blíž než k nám. Já ho mám na lince, oni tam mají puštěnou dechovku.',
        'A second group, sir, and the ferry\'s closer to them than to us. I\'ve got her on the line, they\'re playing a brass band over there.')),
    kdyz('trg-rozdelit', [flag('druhy-tu')], rec('xo',
      'Dvě lodě pro trajekt a dvě pro stanici, nebo jinak. Ale rozdělte je hned, admirále.',
      'Two ships for the ferry and two for the station, or some other split. But split them now, Admiral.')),
    kdyz('trg-otocka', [flag('druhy-tu'), bezFlagu('trajekt-ztracen')], rec('soames',
      'Umím ji otočit rychleji, než předpis dovoluje, pane admirále. Stačí, když se budete chvíli dívat jinam.',
      'I can turn her faster than regulations allow, Admiral, sir. You\'d just have to look the other way for a bit.')),
    kdyz('trg-trajekt-doma', [bliz(TRAJEKT, OTAVA, 3_000_000)],
      nastav('trajekt-doma'), { kind: 'objectiveComplete', objectiveId: 'obj-trajekt' }, rec('comms',
        'Trajekt je pod deštníkem stanice, pane! Hrajou dál, já myslím, že to vůbec nezaznamenali.',
        'Ferry\'s under the station\'s umbrella, sir! They\'re still playing, I don\'t think they noticed a thing.')),
    kdyz('trg-trajekt-ztracen', [znicena(TRAJEKT)],
      nastav('trajekt-ztracen'), { kind: 'objectiveFail', objectiveId: 'obj-trajekt' }, volani('comms',
        'Ta hudba přestala, pane.', 'The music has stopped, sir.')),

    kdyz('trg-vyhra', [...vsichniMimo([...PRVNI, ...DRUHY])],
      { kind: 'objectiveComplete', objectiveId: 'obj-otava' },
      { kind: 'objectiveComplete', objectiveId: 'obj-utok' },
      { kind: 'objectiveComplete', objectiveId: 'obj-trajekt' },
      { kind: 'winMission', text: p('Nájezd je odražen a kotviště Otava stojí. Válka začala v neděli v deset dopoledne.',
        'The raid is beaten off and Otava anchorage still stands. The war began on a Sunday, at ten in the morning.') }),
    kdyz('trg-otava-padla', [znicena(OTAVA)],
      { kind: 'loseMission', text: p('Kotviště Otava je pryč i s devíti sty lidmi.', 'Otava anchorage is gone, and nine hundred people with it.') }),
    kdyz('trg-hradba-padla', [znicena(HRADBA)],
      { kind: 'loseMission', text: p('ANS Hradba shořela u mola.', 'ANS Hradba burned at her moorings.') }),
    ...kTice([ZASTITA, PALISADA, STRAZCE], 3).map((k, i) => kdyz(`trg-eskadra-${i}`, k.map(znicena),
      { kind: 'loseMission', text: p('Z eskadry zbyla jediná loď. Kotviště nemá kdo bránit.', 'One ship is left of the squadron. There is nobody to hold the anchorage.') })),
  ],
}

export const mise17: BalikMise = {
  scenario,
  uzel: { x: 440, y: 120, requires: 'mission16' },
  en: {
    title: 'First Strike',
    briefing:
      'Otava anchorage, Sunday morning. Four heavy cruisers lie at the station with cold wedges '
      + 'and half their crews on liberty. Three foreign missile pods are hanging in the anchorage '
      + 'and a raid is coming in from the hyper limit. The wedges will come up one by one over two '
      + 'to six minutes; until then you have neither sidewalls nor drive. Your tubes, however, do '
      + 'not need a wedge: the pods can be shot before they fire. Stay close to the station, her '
      + 'counter-missiles cover you as well. Hold Otava and keep the flagship Hradba alive.',
    objectives: {
      'obj-otava': 'Hold Otava anchorage', 'obj-utok': 'Beat off the raid on the anchorage',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Caudillo je po smrti, v metropoli vládne junta a smlouva z Cádizu platí jen na papíře, '
        + 'který nikdo nevypověděl. Dostal jsi čtyři těžké křižníky a kotviště Otava, kde se dá '
        + 'v moři koupat a kde trajekt jezdí podle jízdního řádu. V sobotu večer jsi podepsal '
        + 'vycházky, tři sta dvanáct kusů. V neděli dopoledne piješ na můstku druhou kávu, '
        + 'tvoje Hradba má studené prstence a Viktor Soames se nudí u senzorů. Pak se nudit přestane.',
      epilog:
        'Vyhlášení války dorazilo dvě hodiny po první salvě, jako příloha k žádosti o vrácení '
        + 'nespotřebované munice. Podobné neděle měla ten den ještě čtyři další kotviště a dvě '
        + 'z nich už se neozvala. Flotila se stahuje k vnitřním soustavám a stanice na Pomezí '
        + 'zůstaly bez paliva a bez léků. Někdo jim je musí dovézt. Dostaneš na to šest '
        + 'obchodníků a dva torpédoborce, protože víc jich není.',
      epilogLose:
        'Kotviště Otava padlo dřív, než prstence stačily vychladnout podruhé. V hlášení junty '
        + 'stojí, že generál-komodor předešel útoku. O neděli se v něm nepíše.',
    },
    en: {
      prolog:
        'The caudillo is dead, a junta rules the capital, and the Cádiz treaty survives only on '
        + 'paper that nobody has bothered to denounce. You have been given four heavy cruisers and '
        + 'Otava anchorage, where the sea is warm and the ferry runs to a timetable. On Saturday '
        + 'evening you signed the liberty passes, three hundred and twelve of them. On Sunday '
        + 'morning you are on Hradba\'s bridge with your second coffee, the rings are cold and '
        + 'Viktor Soames is bored at the sensors. Then he stops being bored.',
      epilog:
        'The declaration of war arrived two hours after the first salvo, attached to a request for '
        + 'the return of unexpended ordnance. Four other anchorages had the same kind of Sunday, '
        + 'and two of them have not been heard from since. The fleet is pulling back to the inner '
        + 'systems, and the stations in the Marches have been left without fuel or medicine. '
        + 'Somebody has to bring it to them. You are given six freighters and two destroyers for '
        + 'the job, because there are no more to give.',
      epilogLose:
        'Otava anchorage fell before the rings had time to go cold a second time. The junta\'s '
        + 'communiqué says the General-Commodore forestalled an attack. It does not mention Sunday.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm17-pernik', when: { outcome: 'win', notFlag: 'trajekt-ztracen' },
        place: t('Můstek Hradby, neděle odpoledne', 'Bridge of Hradba, Sunday afternoon'),
        lines: [
          r('comms', 'Trajekt vyložil všech tři sta dvanáct, pane. Kormidelník Dušek se omlouvá, že jde pozdě, a nese vám perník.',
            'The ferry\'s landed all three hundred and twelve, sir. Helmsman Dušek apologises for being late and he\'s brought you gingerbread.'),
          r('soames', 'Takže se vracím k senzorům?', 'So I\'m back on sensors?'),
          r('xo', 'Ne. Duškovi jsem prodloužila vycházku.', 'No. I have extended Dušek\'s liberty.'),
          r('engineer', 'Mladej ji točil přes červenou, šéfe. Příště mi to řekněte předem, pane Soamesi, ať se stihnu koukat jinam.',
            'The lad took her past the red line in that turn, skipper. Next time tell me first, Mr Soames, so I can be looking the other way.'),
          r('soames', 'Já to řekl. Panu admirálovi.', 'I did say. To the Admiral.'),
          r('lindqvist', 'Zadní prstenec se mnou nemluví. Nahřála jsem ho za sto padesát vteřin a má na to plné právo.',
            'The aft ring is not speaking to me. I heated it up in a hundred and fifty seconds and it has every right.'),
          sami('xo', 'Vyhlášení války přišlo ve dvanáct deset, admirále. Jako příloha.',
            'The declaration of war came at ten past twelve, Admiral. As an attachment.'),
        ],
      },
      {
        id: 'm17-dechovka', when: { outcome: 'win' },
        place: t('Můstek Hradby, neděle odpoledne', 'Bridge of Hradba, Sunday afternoon'),
        lines: [
          r('comms', 'Hráli tam dechovku, pane. Já ji celé roky pouštěl lidem pro legraci.',
            'It was a brass band, sir. I\'ve spent years playing that to people for a laugh.'),
          r('tactical', 'Seznam má třináct stran. Okafore, budu číst já.', 'The list is thirteen pages. I will do the reading, Okafor.'),
          r('engineer', 'Půlka strojovny byla na pivu, šéfe. Já je tam poslal, ať vypadnou na vzduch.',
            'Half of engineering was out for a beer, skipper. I sent them, told them to get some air.'),
          r('soames', 'Kormidelník Dušek mi v pátek říkal, že na tuhle židli si ještě pár let počkám.',
            'Helmsman Dušek told me on Friday I\'d be waiting a few years yet for this chair.'),
          r('xo', 'Zůstaňte na ní.', 'Stay in it.'),
          sami('xo', 'Ty vycházky jste podepsal vy a já jsem je kontrasignovala. Obě pera jsou v hlášení, admirále.',
            'You signed those passes and I countersigned them. Both pens are in the report, Admiral.'),
        ],
      },
      {
        id: 'm17-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('lindqvist', 'Chybělo jim pár minut, admirále. Prstencům, myslím.', 'They were a few minutes short, Admiral. The rings, I mean.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 4_200, mult: 1.6, maxCilu: 3 },
}
