/**
 * Mise 12: „Lov na Krakena" (obrácená mise 2, CL + dvě návnadové lodě).
 * Kraken se schovává a sám nevyleze. Dvě řešení:
 *   A) návnada: Aurora zůstane dál než 20 mil. km od pole, nákladní lodě
 *      pod 16 mil. km → šalupy vyletí po nich a Kraken až po nich, z boku;
 *   B) vtrhnout do pole s Aurorou → vystartují všichni čtyři naráz.
 *
 * Id lodí (pořadí pole ships, od 1): 1 = ANS Aurora, 2 a 3 = Pampeliška
 * a Kopretina (řídí je hráč), 4–7 = odezvy v poli (4 je střed), za běhu
 * 9001 Medúza, 9002 Muréna, 9003 Kraken, 9004 Rejnok.
 */
import type { Scenario } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import { bliz, cas, dal, flag, kdyz, nastav, neni, vyrazen, zapisnik, znicena, type Lod, type Trigger } from './dejstvi3.pomucky'
import type { BalikMise } from './typy'

const AURORA = 1
const NAKLAD = [2, 3]
const STRED = 4
const MEDUZA = 9001
const MURENA = 9002
const KRAKEN = 9003
const REJNOK = 9004
const POLE = { x: 28_000_000, y: 4_000_000 }

const { texty, x, rekne, rec, zprava, vyhra, prohra } = zapisnik()

const vrak = (name: string, classId: string, dx: number, dy: number): Lod => ({
  classId: 'merch-freighter', side: 'neutral', name, doctrine: 'wreck',
  pos: { x: POLE.x + dx, y: POLE.y + dy }, vel: { x: 0, y: 0 }, echo: { classId },
  desc: x('Vybrakovaný trup zaklíněný mezi balvany. Zdálky vrací odezvu, jako by byl živý.',
    'A stripped hull wedged among the boulders. From a distance it echoes as if it were alive.'),
})

const salupa = (id: number, name: string, px: number, py: number, vx: number, vy: number): Lod => ({
  id, classId: 'dd-korzar', side: 'enemy', name, doctrine: 'pirate', activeSensors: true,
  pos: { x: px, y: py }, vel: { x: vx, y: vy },
})
/** Kraken: pirátský trup, ale zásobníky a elektronika přímo od výrobce */
const kraken = (px: number, py: number, vx: number, vy: number): Lod => ({
  id: KRAKEN, classId: 'cl-korzar', side: 'enemy', name: 'Kraken', doctrine: 'hunter', activeSensors: true,
  pos: { x: px, y: py }, vel: { x: vx, y: vy }, missiles: 80, cms: 70, missileQuality: 1, objective: true,
})

const scenario: Scenario = {
  id: 'mission12',
  title: 'Lov na Krakena',
  briefing:
    'Pirátský křižník Kraken bere konvoje v demarkačním pásmu a mizí v poli asteroidů. '
    + 'Máš ANS Auroru a dvě prázdné nákladní lodě s dobrovolníky na palubě. Všem třem velíš ty.\n\n'
    + 'Kraken nevyleze, dokud uvidí křižník. Nech Auroru dál než 20 mil. km od pole a nákladní lodě '
    + 'pošli na 15 mil. km k němu: šalupy vyrazí po kořisti a ty je dostaneš po dvou. Nebo do pole vleť '
    + 's Aurorou rovnou a ber se se všemi najednou.\n\n'
    + 'Kraken nesmí utéct. Aspoň jedna nákladní loď se musí vrátit. Poškozeného Krakena můžeš vyzvat ke kapitulaci.',
  seed: 42712001,
  ambient: '#0f2420',
  decor: [
    { kind: 'asteroids', center: POLE, radius: 11_000_000, count: 130, seed: 12 },
    { kind: 'asteroids', center: { x: 12_000_000, y: -24_000_000 }, radius: 7_000_000, count: 50, seed: 13 },
  ],
  ships: [
    {
      classId: 'cl-sokol', side: 'player', name: 'ANS Aurora', doctrine: 'player',
      pos: { x: -4_000_000, y: 0 }, vel: { x: 600, y: 0 },
    },
    {
      classId: 'merch-freighter', side: 'player', name: 'Pampeliška', doctrine: 'player',
      pos: { x: 0, y: 300_000 }, vel: { x: 2_000, y: 0 },
    },
    {
      classId: 'merch-freighter', side: 'player', name: 'Kopretina', doctrine: 'player',
      pos: { x: 0, y: -300_000 }, vel: { x: 2_000, y: 0 },
    },
    vrak('Odezva Alfa', 'cl-korzar', 0, 0),
    vrak('Odezva Bravo', 'dd-korzar', 4_000_000, 5_000_000),
    vrak('Odezva Charlie', 'dd-korzar', 5_500_000, -4_000_000),
    vrak('Odezva Delta', 'cl-korzar', 9_000_000, 1_500_000),
  ],
  objectives: [
    { id: 'obj-kraken', text: 'Vyřaď Krakena (znič ho, nebo donuť ke kapitulaci)', state: 'open' },
    { id: 'obj-naklad', text: 'Přiveď zpátky obě nákladní lodě', state: 'open' },
  ],
  triggers: [
    rec('trg-odezvy', [cas(15)],
      ['tactical', 'Pole: čtyři odezvy ve velikosti lodí. Kámen takhle úhledný nebývá.',
        'The field: four echoes the size of ships. Rock is not usually this tidy.']),
    rec('trg-navod', [cas(45)],
      ['xo', 'Aurora zůstane dvacet milionů kilometrů od pole, admirále. Nákladní lodě pošlete na patnáct.',
        'Aurora stays twenty million kilometres from the field, Admiral. Send the freighters in to fifteen.']),
    rec('trg-tvarit', [cas(110)],
      ['soames', 'Takže pošleme napřed dvě prázdné lodě a budeme se tvářit, že se nám to nelíbí?',
        'So we send two empty ships ahead and pretend we don\'t like it?'],
      ['xo', 'Vy se tvářit nemusíte, praporčíku.', 'You need not pretend, Ensign.']),
    rec('trg-plechovky', [cas(320)],
      ['engineer', 'Na Pampelišce je šest dobrovolníků a osm tisíc prázdnejch plechovek, šéfe. Já je naložil, já je pak budu vykládat.',
        'There\'s six volunteers and eight thousand empty tins on Pampeliška, skipper. I loaded them and I\'ll be the one unloading.']),
    rec('trg-manifest', [cas(700), neni('probuzeni')],
      ['comms', 'Pouštím do éteru náš manifest, pane: inzulin, čočky, náhradní díly. Na straně tři jsem nechal překlep, ať vypadá pravě.',
        'I\'m putting our manifest on the air, sir: insulin, lentils, spare parts. I left a typo on page three so it looks genuine.']),

    // A) návnada: nákladní loď blízko, Aurora daleko
    ...NAKLAD.map(id => kdyz(`trg-navnada-${id}`,
      [neni('probuzeni'), bliz(id, STRED, 16_000_000), dal(AURORA, STRED, 20_000_000)],
      nastav('probuzeni'), nastav('navnada'))),
    kdyz('trg-salupy', [flag('navnada')],
      zprava('Z pole vyletěly dva klíny. Šalupy jdou po nákladních lodích!', 'Two wedges out of the field. The sloops are going for the freighters!'),
      { kind: 'spawnShip', ship: salupa(MEDUZA, 'Medúza', 29_000_000, 9_000_000, -300, 0) },
      { kind: 'spawnShip', ship: salupa(MURENA, 'Muréna', 34_000_000, -2_000_000, -300, 0) },
      ...NAKLAD.map(id => ({ kind: 'revealClass' as const, shipId: id })),
      rekne('pirate', '„Pampeliško, Kopretino, vypněte to a ruce pryč od vysílačky. Kraken zdraví námořnictvo, které tu zase není.“',
        '"Pampeliška, Kopretina, shut it down and hands off the radio. Kraken sends his regards to the Navy, which once again isn\'t here."')),
    rec('trg-obratte', [flag('navnada'), cas(1)],
      ['xo', 'Teď je obraťte k nám, admirále. Ať ty šalupy doběhnou až pod naše šachty.',
        'Now turn them back towards us, Admiral. Let those sloops run all the way in under our tubes.']),
    // zvrat: Kraken v poli nebyl
    kdyz('trg-kraken-blizko', [flag('navnada'), bliz(AURORA, MEDUZA, 7_000_000)], nastav('kraken-jde')),
    ...[MEDUZA, MURENA].map(id =>
      kdyz(`trg-kraken-ztrata-${id}`, [flag('navnada'), flag(`out-${id}`)], nastav('kraken-jde'))),
    kdyz('trg-kraken', [flag('navnada'), flag('kraken-jde')],
      zprava('Dva nové klíny z opačné strany. Kraken v poli vůbec nebyl!', 'Two new wedges from the opposite side. Kraken was never in the field!'),
      { kind: 'spawnShip', ship: kraken(12_000_000, -30_000_000, 0, 500) },
      { kind: 'spawnShip', ship: salupa(REJNOK, 'Rejnok', 7_000_000, -36_000_000, 0, 500) },
      nastav('kraken-tu'),
      rekne('soames', 'Proč by taky čekal tam, kde ho hledáme? Já bych to udělal stejně, pane admirále.',
        'Why would he wait where we\'re looking for him? I\'d have done the same, Admiral, sir.')),
    // B) Aurora v poli: všichni najednou
    kdyz('trg-vtrhnuti', [neni('probuzeni'), bliz(AURORA, STRED, 20_000_000)],
      nastav('probuzeni'), nastav('vtrhnuti'), nastav('kraken-tu'),
      zprava('Čtyři klíny naráz. Viděli křižník a vystartovali všichni!', 'Four wedges at once. They saw a cruiser and scrambled everything!'),
      { kind: 'spawnShip', ship: salupa(MEDUZA, 'Medúza', 23_000_000, 12_000_000, -500, 0) },
      { kind: 'spawnShip', ship: salupa(MURENA, 'Muréna', 31_000_000, -8_000_000, -500, 0) },
      { kind: 'spawnShip', ship: kraken(47_000_000, 6_000_000, -300, 0) },
      { kind: 'spawnShip', ship: salupa(REJNOK, 'Rejnok', 52_000_000, 9_000_000, -300, 0) },
      rekne('pirate', '„Křižník, a sám? Kluci, dneska prodáváme námořnictvo na váhu.“',
        '"A cruiser, all alone? Boys, today we\'re selling the Navy by weight."')),
    rec('trg-vtrhnuti-xo', [flag('vtrhnuti')],
      ['xo', 'Couvejte, admirále. Šalupy jsou rychlejší než Kraken a doletí k nám dřív než on.',
        'Fall back, Admiral. The sloops are faster than Kraken and will reach us before he does.']),

    // imperiální plošina: teprve tady je vidět, kdo Krakena zásobuje
    kdyz('trg-plosina', [flag('kraken-tu'), bliz(AURORA, KRAKEN, 6_500_000)],
      { kind: 'podSalvo', shipId: KRAKEN, targetId: AURORA, count: 6 }, nastav('plosina'),
      rekne('tactical', 'Šest raket z plošiny. Zrychlení imperiální, výrobní série letošní.',
        'Six missiles off a pod. Acceleration Imperial, production run this year\'s.')),
    rec('trg-kaslou', [flag('plosina'), cas(2)],
      ['engineer', 'Tohle nejsou pirátský rakety, šéfe. Pirátský kašlou.',
        'Those aren\'t pirate missiles, skipper. Pirate ones cough.']),

    ...[MEDUZA, MURENA, KRAKEN].flatMap(vyrazen),
    rec('trg-nepocitam', [znicena(MEDUZA)],
      ['soames', 'Kolik lidí na té šalupě bylo?', 'How many people were on that sloop?'],
      ['tactical', 'Nepočítám.', 'I do not count.']),
    rec('trg-nabidnete', [{ kind: 'hullBelow', shipId: KRAKEN, fraction: 0.55 }],
      ['xo', 'Má dost. Vyzvěte ho, ať se vzdá, admirále, živý nám řekne, kdo mu ty rakety prodal.',
        'He has had enough. Call on him to surrender, Admiral; alive, he can tell us who sold him those missiles.']),
    ...NAKLAD.map((id): Trigger => kdyz(`trg-naklad-pryc-${id}`, [znicena(id)],
      nastav(`pryc-${id}`), { kind: 'objectiveFail', objectiveId: 'obj-naklad' })),
    rec('trg-naklad-okafor', [znicena(2)],
      ['comms', 'Pampeliška zhasla, pane. Šest lidí, hlásili se dobrovolně a já jim ráno dával podepsat papír.',
        'Pampeliška\'s gone dark, sir. Six people, they volunteered, and this morning I had them sign the form.']),
    rec('trg-naklad-okafor2', [znicena(3)],
      ['comms', 'Kopretina mlčí, pane. Jejich radista mi ještě před hodinou vyprávěl, co bude mít k večeři.',
        'Kopretina\'s silent, sir. An hour ago their radioman was telling me what he\'d be having for supper.']),
    rec('trg-ticho', [flag(`out-${KRAKEN}`)],
      ['comms', 'Na jejich vlně někdo poslouchal, pane. Celou dobu, z dálky, a teď si zavěsil.',
        'Somebody was listening on their channel, sir. The whole time, from far off, and he\'s just hung up.']),

    kdyz('trg-obe', [flag(`out-${KRAKEN}`), neni('pryc-2'), neni('pryc-3')],
      { kind: 'objectiveComplete', objectiveId: 'obj-naklad' }),
    kdyz('trg-lose-naklad', [flag('pryc-2'), flag('pryc-3')],
      prohra('Obě nákladní lodě jsou pryč, i s lidmi, kteří se přihlásili dobrovolně.', 'Both freighters are gone, along with the people who volunteered for them.')),
    kdyz('trg-lose-aurora', [znicena(AURORA)],
      prohra('ANS Aurora byla zničena. Kraken si ji připíše na seznam.', 'ANS Aurora has been destroyed. Kraken will add her to his list.')),
    kdyz('trg-win', [flag(`out-${KRAKEN}`)],
      { kind: 'objectiveComplete', objectiveId: 'obj-kraken' },
      vyhra('Kraken dolovil. Z jeho munice zbylo dost na to, aby si na ní člověk přečetl výrobce.', 'Kraken\'s hunting days are over. Enough of his ammunition is left to read the maker\'s name on it.')),
    kdyz('trg-lose-utek', [flag('kraken-tu'), dal(AURORA, KRAKEN, 70_000_000)],
      prohra('Kraken utekl z dosahu. Příště si návnadu prohlédne líp.', 'Kraken has slipped out of reach. Next time he will take a closer look at the bait.')),
    kdyz('trg-lose-cas', [cas(14_000), neni('kraken-tu')],
      prohra('Kraken se nedočkal a odletěl jinam. Pole je prázdné.', 'Kraken grew tired of waiting and moved on. The field is empty.')),
  ],
}

export const mise12: BalikMise = {
  scenario,
  uzel: { x: 845, y: 130, requires: 'mission11' },
  texty,
  en: {
    title: 'Hunting the Kraken',
    briefing:
      'The pirate cruiser Kraken has been taking convoys in the demarcation zone and vanishing into an asteroid field. '
      + 'You have ANS Aurora and two empty freighters crewed by volunteers. All three are yours to command.\n\n'
      + 'Kraken will not come out while he can see a cruiser. Keep Aurora more than 20 million km from the field and send '
      + 'the freighters to within 15 million: the sloops will go for the prize and you can take them two at a time. Or fly '
      + 'Aurora straight in and fight the whole pack at once.\n\n'
      + 'Kraken must not escape. At least one freighter has to come home. Once he is hurt, you can call on him to surrender.',
    objectives: {
      'obj-kraken': 'Take out Kraken (destroy him or force a surrender)',
      'obj-naklad': 'Bring both freighters home',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Ráno po simulaci. V sále Královny Eleanor ještě uklízejí chlebíčky a tvoje jméno už visí na rozkazu, o který nikdo '
        + 'jiný nestál: celní hlídka v demarkačním pásmu. Mírová smlouva tam nepustí nic většího než křižník, a tak si bereš '
        + 'Auroru. Je o pět let starší než u Cádizu. To ty taky. V pásmu se za poslední čtvrtletí ztratilo jedenáct nákladních '
        + 'lodí a pojišťovny tomu říkají nepřízeň počasí. Piráti tomu říkají Kraken.',
      epilog:
        'Kraken skončil a s ním jedna pohodlná výmluva. Imperiální rakety letošní výroby mu někdo dodával po bednách, pravidelně '
        + 'a s dodacím listem. V jeho deníku stojí u každé dodávky stejná adresa: Almadén, hornická osada v pásmu, kterou '
        + 'Impérium před měsícem uzavřelo kvůli cvičení. Rádio odtamtud mlčí. Admiralita potřebuje, aby se tam někdo '
        + 'podíval, a odmítá to napsat na papír.',
      epilogLose:
        'Kraken loví dál. Pojišťovny zvedly sazby a v kapitánských hospodách se vypráví, jak na něj námořnictvo políčilo '
        + 'plechovkami od čoček. Směje se u toho čím dál míň lidí.',
    },
    en: {
      prolog:
        'The morning after the simulation. They are still clearing sandwiches out of the Queen Eleanor Hall and your name is '
        + 'already on an order nobody else wanted: customs picket in the demarcation zone. The peace treaty allows nothing larger '
        + 'than a cruiser there, so you take Aurora. She is five years older than she was at Cádiz. So are you. Eleven freighters '
        + 'have gone missing in the zone this past quarter and the insurers call it bad weather. The pirates call it Kraken.',
      epilog:
        'Kraken is finished, and so is a comfortable excuse. Somebody was delivering this year\'s Imperial missiles to him by the '
        + 'crate, on schedule, with a delivery note. Every entry in his log carries the same address: Almadén, a mining settlement '
        + 'in the zone which the Empire closed a month ago for an exercise. Its radio has been silent since. The Admiralty needs '
        + 'somebody to go and look, and declines to put that in writing.',
      epilogLose:
        'Kraken goes on hunting. The insurers have raised their rates, and in the captains\' bars they tell the story of how the '
        + 'Navy tried to trap him with lentil tins. Fewer people laugh at it every week.',
    },
  },
  scenes: {
    before: {
      id: 'm12-nastup',
      place: t('Můstek Aurory, šest ráno. Nový praporčík přišel v pět padesát osm.', 'Aurora\'s bridge, six in the morning. The new ensign arrived at five fifty-eight.'),
      lines: [
        r('xo', 'Praporčík Soames, kormidlo a senzory. Akademie ho pustila o dva měsíce dřív a nemyslela to jako pochvalu.',
          'Ensign Soames, helm and sensors. The Academy released him two months early and did not mean it as a compliment.'),
        r('soames', 'Pane admirále, smím se zeptat? Velel jste u Cádizu a honíte piráty lodí, která má starší kávovar než já. Proč?',
          'Permission to ask, Admiral, sir? You commanded at Cádiz, and you\'re chasing pirates in a ship whose coffee machine is older than I am. Why?'),
        r('xo', 'Protože to nikdo jiný nechtěl.', 'Because nobody else wanted it.'),
        r('soames', 'A já jsem tu proč, madam?', 'And why am I here, ma\'am?'),
        r('xo', 'Kormidlo je támhle.', 'The helm is over there.'),
        r('comms', 'Já taky první den mluvil moc, Soamesi. Ono to přejde, teda nepřejde, ale začnou vás u toho poslouchat.',
          'I talked too much on my first day too, Soames. It passes, well, it doesn\'t, but they start listening while you do it.'),
        r('engineer', 'Já jsem tady jenom civilní poradce, šéfe. Radím, aby mi nikdo nesahal na hrnek. Vítejte na palubě, pane Soamesi.',
          'I\'m only the civilian adviser here, skipper. My advice is nobody touches my mug. Welcome aboard, Mr Soames.'),
        r('comms', 'Šéfe, vy někomu vykáte?', 'Chief, since when do you call anybody mister?'),
      ],
    },
    after: [
      {
        id: 'm12-vyhra', when: { outcome: 'win' },
        place: t('Hangár Aurory. Na plachtě leží raketa, kterou Kraken nestihl odpálit.', 'Aurora\'s hangar. On a tarpaulin lies a missile Kraken never got to fire.'),
        lines: [
          r('engineer', 'Čichněte si, šéfe. Konzervační tuk, doradskej, letošní. Do loňskýho dávali víc parafínu.',
            'Have a sniff, skipper. Preserving grease, Doradan, this year\'s. Last year\'s had more paraffin in it.'),
          r('soames', 'Takže Impérium nesmí pirátům nic prodávat, protože je to ve smlouvě. A my jsme nic nenašli, protože by jinak smlouva neplatila. Chápu to dobře?',
            'So the Empire can\'t sell pirates anything, because it\'s in the treaty. And we haven\'t found anything, because then there wouldn\'t be a treaty. Have I got that right?'),
          r('xo', 'Ano. Znepokojuje mě, jak rychle.', 'Yes. It worries me how quickly.'),
          r('comms', 'Kapitán Krakena trvá na tom, že ty rakety našel, pane. Čtyřicet kusů, na jedné hromadě, i s fakturou.',
            'Kraken\'s captain insists he found those missiles, sir. Forty of them, in one heap, with the invoice.', { surrendered: KRAKEN }),
          r('comms', 'Z Krakena volali o pomoc, pane. Ne nás, někoho na imperiální vlně, a ten někdo to vzal a neřekl ani slovo.',
            'Kraken was calling for help, sir. Not us, somebody on an Imperial channel, and that somebody picked up and didn\'t say a word.', { destroyed: KRAKEN }),
          r('soames', 'Ještě jedna věc. Pan Havel tyká Okaforovi, uklízečce i reaktoru. Proč mně ne?',
            'One more thing. Mr Havel calls everyone by their first name, Jules, the cleaner, the reactor. Why am I Mr Soames?'),
          r('engineer', 'Musím jít něco přeměřit.', 'I\'ve got to go and measure something.'),
          sami('engineer', 'Viděl jste, jak se podepsal do palubního deníku, šéfe? To velký S dělá úplně stejně.',
            'Did you see him sign the ship\'s log, skipper? He does the big S exactly the same way.'),
        ],
      },
      {
        id: 'm12-prohra', when: { outcome: 'lose' },
        place: t('Můstek Aurory', 'Aurora\'s bridge'),
        lines: [
          r('soames', 'Na Akademii se po prohrané simulaci rozsvítí světla.', 'At the Academy the lights come up after you lose a simulation.', { notDestroyed: AURORA }),
          r('xo', 'Tady ne. Znovu, admirále, od začátku.', 'Not here. Again, Admiral, from the top.', { notDestroyed: AURORA }),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.', { destroyed: AURORA }),
        ],
      },
    ],
  },
  skore: { par: 10_000, mult: 1.4, maxCilu: 2 },
}
