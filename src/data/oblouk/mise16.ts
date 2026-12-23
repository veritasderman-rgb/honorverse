/**
 * Mise 16: „Incident Almadén" (bitevní křižník + 2 lehké křižníky).
 * Imperiální „cvičení" je neutrální, dokud samo nevystřelí: kdo na něj pálí
 * první, prohrál (hlídá sim přes `inspect`). Čekání má svůj úkol: krýt osadu.
 *   - krytí drženo 10 minut → první salva jde jen na Praporec,
 *   - krytí nedrženo → druhá půlka letí na Almadén.
 * Volba m16: vysilat = slabší první salva, ale loď navíc v boku;
 *            mlcet = plná první salva, nikdo navíc.
 * Po ztrátě dvou lodí přijde zpráva o smrti caudilla a zbytek ustupuje.
 *
 * Id lodí: 1 = ANS Praporec, 2 = ANS Aurora, 3 = ANS Rorýs, 4 = Almadén,
 * 5 = IDS Covadonga (BC), 6 = IDS Numancia (CA), 7 = IDS Garza (CL),
 * 8 = IDS Lince (DD), 9 = cvičný terč, 10 = demarkační bóje; 9001 = IDS Zorro.
 */
import type { Scenario } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import { bliz, cas, dal, flag, kdyz, nastav, neni, vyrazen, zapisnik, znicena, type Lod } from './dejstvi3.pomucky'
import type { BalikMise } from './typy'

const PRAPOREC = 1
const ALMADEN = 4
const COVADONGA = 5
const NUMANCIA = 6
const GARZA = 7
const CVICENI = [COVADONGA, NUMANCIA, GARZA, 8]
const TERC = 9
const BOJE = 10
const ZORRO = 9001

const { texty, x, rekne, rec, zprava, vyhra, prohra } = zapisnik()

/** mírová údržba: měsíc „cvičení“ bez doku je na eskadře vidět */
const poMesiciVPoli = (): NonNullable<Lod['subsystems']> => ({
  impellerFwd: 1, impellerAft: 1, sidewallPort: 0.8, sidewallStbd: 0.8, tubesPort: 0.6, tubesStbd: 0.6,
  energyPort: 0.8, energyStbd: 0.8, pdlc: 0.7, cm: 0.7, sensors: 1, ecm: 0.8,
})
const cviceni = (name: string, classId: string, px: number, py: number, over: Partial<Lod> = {}): Lod => ({
  classId, side: 'neutral', name, doctrine: 'freighter', activeSensors: true,
  pos: { x: px, y: py }, vel: { x: -3_000, y: 0 }, throttle: 0.6,
  nav: { kind: 'course', dest: { x: 5_500_000, y: py }, arriveAtRest: true },
  inspect: {
    reply: 'comply',
    text: { cs: 'Manévr přerušen na žádost sousedů. Kamery to mají.', en: 'Manoeuvre suspended at the neighbours\' request. The cameras have it.' },
    loseText: {
      cs: 'První výstřel u Almadénu byl náš. Celý zbytek války bude začínat touhle větou.',
      en: 'The first shot at Almadén was ours. The whole rest of the war will begin with that sentence.',
    },
  },
  ...over,
})

const scenario: Scenario = {
  id: 'mission16',
  title: 'Incident Almadén',
  briefing:
    'Imperiální eskadra překročí demarkační čáru a bude čekat, až ztratíš nervy. Admiralita zakázala střílet první: '
    + 'jediná raketa na „cvičící“ lodě a mise končí.\n\n'
    + 'Máš bitevní křižník ANS Praporec a lehké křižníky Aurora a Rorýs. Drž Praporec aspoň deset minut do 3 mil. km od osady '
    + 'Almadén, jinak půlka první salvy poletí na ni. Uber tah na 60 %, ať jsou boční štíty plné, a připrav návnady.\n\n'
    + 'Až vystřelí oni, máš volné ruce. Rozbij aspoň dvě jejich lodě.',
  seed: 42712016,
  ambient: '#2c1616',
  hyperlimit: { kind: 'lineX', x: 60_000_000 },
  ships: [
    {
      classId: 'bc-praporec', side: 'player', name: 'ANS Praporec', doctrine: 'player',
      pos: { x: -7_000_000, y: 1_000_000 }, vel: { x: 0, y: 0 },
    },
    {
      classId: 'cl-sokol', side: 'player', name: 'ANS Aurora', doctrine: 'player',
      pos: { x: -7_500_000, y: 2_200_000 }, vel: { x: 0, y: 0 },
    },
    {
      classId: 'cl-sokol', side: 'player', name: 'ANS Rorýs', doctrine: 'player',
      pos: { x: -7_500_000, y: -200_000 }, vel: { x: 0, y: 0 },
    },
    {
      classId: 'station-zeta', side: 'player', name: 'Almadén', doctrine: 'buoy',
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      hull: 420, missiles: 0, cms: 160,
      desc: x('Hornická osada, tři tisíce lidí. Od rána stojí u oken a nikdo jim neřekl, na co se dívají.',
        'A mining settlement, three thousand people. They have been standing at the windows since morning and nobody has told them what they are looking at.'),
    },
    cviceni('IDS Covadonga', 'bc-aragon', 42_000_000, 1_500_000, { hull: 340, missiles: 130, cms: 200, subsystems: poMesiciVPoli(), objective: true }),
    cviceni('IDS Numancia', 'ca-burgos', 43_000_000, -1_500_000, { hull: 230, missiles: 100, cms: 160, subsystems: poMesiciVPoli() }),
    cviceni('IDS Garza', 'cl-sevilla', 41_000_000, 4_000_000, { missiles: 60 }),
    cviceni('IDS Lince', 'dd-cadiz', 41_000_000, -4_000_000, { missiles: 40 }),
    {
      classId: 'probe', side: 'neutral', name: 'Cvičný terč', doctrine: 'buoy',
      pos: { x: -1_500_000, y: 3_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: x('Imperiální cvičný terč. Někdo ho v noci zakotvil tak, aby rakety na něj letěly těsně kolem osady.',
        'An Imperial practice target. Overnight somebody anchored it where any missile aimed at it has to fly close past the settlement.'),
    },
    {
      classId: 'probe', side: 'neutral', name: 'Demarkační bóje', doctrine: 'buoy',
      pos: { x: 26_000_000, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: x('Tady podle smlouvy končí Impérium. Bóje bliká pravidelně a je to jediné, co se tu pravidelně dodržuje.',
        'According to the treaty the Empire ends here. The buoy blinks regularly, which is the only thing about this place that is kept to.'),
    },
  ],
  objectives: [
    { id: 'obj-kryt', text: 'Kryj Almadén: Praporec 10 minut do 3 mil. km od osady', state: 'open' },
    { id: 'obj-nestrilej', text: 'Nestřílej první', state: 'open' },
    { id: 'obj-almaden', text: 'Almadén musí přežít', state: 'open' },
  ],
  triggers: [
    kdyz('trg-wessex', [cas(15)],
      rekne('admiral', 'Admirále Rowane, kdo dnes vystřelí první, prohrál, i kdyby vyhrál. Vy to nebudete.',
        'Admiral Rowan, whoever fires first today has lost, even if he wins. It will not be you.')),
    rec('trg-prenos-ano', [cas(60), flag('choice:m16:vysilat')],
      ['comms', 'Vysíláme, pane. Dívá se jedenáct soustav a moje máma.', 'We\'re live, sir. Eleven systems are watching, and my mum.']),
    rec('trg-prenos-ne', [cas(60), neni('choice:m16:vysilat')],
      ['comms', 'Vysílají jenom oni, pane. Komentátor nám říká neznámá hrozba a já mu do toho nesmím skočit.',
        'They\'re the only ones broadcasting, sir. The commentator\'s calling us an unknown threat and I\'m not allowed to butt in.']),
    rec('trg-stity', [cas(120)],
      ['lindqvist', 'Na šedesáti procentech tahu drží boční štíty naplno, admirále. Praporec by vám to neřekl, on se stydí.',
        'At sixty percent throttle the sidewalls hold in full, Admiral. Praporec wouldn\'t tell you herself, she\'s shy.']),

    // provokace jedna: čára
    kdyz('trg-cara', [bliz(COVADONGA, BOJE, 3_000_000)],
      zprava('Imperiální eskadra překročila demarkační čáru.', 'The Imperial squadron has crossed the demarcation line.'),
      rekne('queipo', '„Generál-komodor Queipo vítá avalonské pozorovatele na mírovém cvičení. Čára na mapě je podle něj věcí výkladu.“',
        '"General-Commodore Queipo welcomes the Avalonian observers to this peaceful exercise. The line on the map, in his view, is a matter of interpretation."')),
    rec('trg-cara-reyes', [bliz(COVADONGA, BOJE, 3_000_000), cas(1)],
      ['tactical', 'Jejich bitevní křižník je za čárou od deseti čtyřiceti. Smlouvu porušili první.', 'Their battlecruiser has been across the line since ten forty. They broke the treaty first.'],
      ['comms', 'Mluví z Caudilla, pane, šedesát milionů kilometrů za čárou. Asi je tam lepší světlo.',
        'He\'s talking from the Caudillo, sir, sixty million kilometres behind the line. I expect the light\'s better there.']),
    kdyz('trg-m14-znicen', [bliz(COVADONGA, ALMADEN, 21_000_000), flag('choice:m14:znicen')],
      rekne('queipo', '„Generál-komodor vzpomíná padesáti tří námořníků z obchodní lodi Kolchida. Jejich jména poběží pod obrazem.“',
        '"The General-Commodore remembers the fifty-three sailors of the merchant ship Kolchida. Their names will run beneath the picture."')),
    rec('trg-m14-zastaven', [bliz(COVADONGA, ALMADEN, 21_000_000), flag('choice:m14:zastaven')],
      ['comms', 'Kapitán Kolchidy se zrovna přihlásil jako svědek, pane. Poslal na to formulář, trojmo.',
        'Kolchida\'s captain has just come forward as a witness, sir. He sent the form in triplicate.']),

    // krytí osady
    kdyz('trg-kryti', [neni('valka'), {
      kind: 'holdZone', shipId: PRAPOREC, shipA: ALMADEN, distance: 3_000_000, t: 600,
      label: { cs: 'Krytí osady', en: 'Covering the settlement' },
    }], nastav('kryti'), { kind: 'objectiveComplete', objectiveId: 'obj-kryt' }),
    rec('trg-kryti-havel', [flag('kryti'), neni('valka')],
      ['engineer', 'Z oken nám mávaj, šéfe. Nějaká paní drží ceduli, že máme zhasnuto levý poziční světlo.',
        'They\'re waving at us from the windows, skipper. There\'s a lady holding up a sign that our port running light\'s out.']),

    // provokace dvě: salva na terč
    kdyz('trg-terc', [neni('valka'), bliz(COVADONGA, ALMADEN, 13_500_000)],
      { kind: 'podSalvo', shipId: GARZA, targetId: TERC, count: 12 }, nastav('terc'),
      rekne('soames', 'Dvanáct raket, letí to na nás! Proč nestřílíme?', 'Twelve missiles, they\'re coming at us! Why aren\'t we shooting?')),
    rec('trg-terc-reyes', [flag('terc')],
      ['tactical', 'Letí na terč. Nás minou.', 'They are going for the target. They will miss us.'],
      ['xo', 'A vaši otázku si dnes objednali, praporčíku. Ruce z panelu.', 'And your question is what they ordered for today, Ensign. Hands off the panel.']),
    kdyz('trg-terc-queipo', [znicena(TERC), neni('valka')],
      rekne('queipo', '„Diváci právě viděli cvičné rakety na cvičném terči. Generál-komodor lituje, jestli se někdo polekal.“',
        '"Viewers have just seen practice missiles strike a practice target. The General-Commodore regrets it if anybody was startled."')),

    // první ostrá salva
    kdyz('trg-prvni-rana', [bliz(COVADONGA, ALMADEN, 7_500_000)], nastav('valka')),
    kdyz('trg-prvni-rana-cas', [cas(9_000)], nastav('valka')),
    kdyz('trg-valka', [flag('valka')],
      ...CVICENI.map(shipId => ({ kind: 'setSide' as const, shipId, side: 'enemy' as const })),
      ...CVICENI.map(shipId => ({ kind: 'setDoctrine' as const, shipId, doctrine: 'hunter' })),
      { kind: 'objectiveComplete', objectiveId: 'obj-nestrilej' },
      zprava('Imperiální salva! Vystřelili první.', 'Imperial salvo! They fired first.'),
      rekne('tactical', 'Tahle je ostrá. Cíl: Praporec.', 'This one is live. Target: Praporec.')),
    kdyz('trg-salva-plna', [flag('valka'), neni('choice:m16:vysilat')],
      { kind: 'podSalvo', shipId: COVADONGA, targetId: PRAPOREC, count: 20 }),
    kdyz('trg-salva-mensi', [flag('valka'), flag('choice:m16:vysilat')],
      { kind: 'podSalvo', shipId: COVADONGA, targetId: PRAPOREC, count: 12 },
      {
        kind: 'spawnShip', ship: {
          id: ZORRO, classId: 'dd-cadiz', side: 'enemy', name: 'IDS Zorro', doctrine: 'hunter', activeSensors: true,
          pos: { x: -4_000_000, y: 21_000_000 }, vel: { x: 0, y: -1_500 }, missiles: 60,
        },
      },
      zprava('Další klín z boku. V přenosu viděli, kde stojíme.', 'Another wedge on the flank. They saw our positions in the broadcast.')),
    kdyz('trg-salva-osada', [flag('valka'), neni('kryti')],
      { kind: 'podSalvo', shipId: NUMANCIA, targetId: ALMADEN, count: 16 },
      { kind: 'objectiveFail', objectiveId: 'obj-kryt' },
      zprava('Druhá půlka salvy letí na Almadén!', 'The other half of the salvo is heading for Almadén!')),
    rec('trg-ted', [flag('valka'), cas(1)],
      ['xo', 'Teď, admirále.', 'Now, Admiral.'],
      ['comms', 'Pane, to jejich prohlášení o našem útoku má časové razítko. Je o čtyři minuty starší než ten útok.',
        'Sir, their statement about our attack carries a time stamp. It\'s four minutes older than the attack.']),
    // Soames čte měřák
    rec('trg-merak', [{ kind: 'hullBelow', shipId: PRAPOREC, fraction: 0.95 }],
      ['engineer', 'Co ukazuje měřák, pane Soamesi?', 'What does the gauge say, Mr Soames?'],
      ['soames', 'Klesá, ale pomalu, pane Havle. Podíval jsem se dvakrát.', 'Falling, but slowly, Mr Havel. I looked twice.']),

    // zvrat: caudillo je mrtev
    ...CVICENI.flatMap(vyrazen),
    ...CVICENI.flatMap((a, i) => CVICENI.slice(i + 1).map(b =>
      kdyz(`trg-dve-${a}-${b}`, [flag(`out-${a}`), flag(`out-${b}`)], nastav('salazar')))),
    kdyz('trg-salazar', [flag('salazar')],
      nastav('runner-fleeing'),
      ...CVICENI.map(shipId => ({ kind: 'setDoctrine' as const, shipId, doctrine: 'runner' })),
      zprava('Imperiální lodě přerušují boj a ustupují za čáru.', 'The Imperial ships are breaking off and withdrawing across the line.'),
      rekne('queipo', '„Caudillo Salazar dnes ráno skonal. Generál-komodor Queipo s hlubokým zármutkem přebírá odpovědnost za vlast.“',
        '"Caudillo Salazar passed away this morning. With profound sorrow General-Commodore Queipo assumes responsibility for the homeland."')),
    rec('trg-salazar-xo', [flag('salazar'), cas(1)],
      ['comms', 'Na všech jejich vlnách hraje dechovka, pane. Pomalu.', 'There\'s a brass band on every one of their channels, sir. Playing slowly.'],
      ['xo', 'Ráno, řekl. Umřel tedy dřív, než nás začali provokovat.', 'This morning, he said. So he died before they began provoking us.']),
    ...[COVADONGA, NUMANCIA].flatMap(id => [
      kdyz(`trg-pryc-${id}`, [flag('salazar'), flag(`out-${id}`)], nastav(`pryc-${id}`)),
      kdyz(`trg-ustoupil-${id}`, [flag('salazar'), dal(id, ALMADEN, 24_000_000)], nastav(`pryc-${id}`)),
    ]),

    kdyz('trg-lose-almaden', [znicena(ALMADEN)],
      { kind: 'objectiveFail', objectiveId: 'obj-almaden' },
      prohra('Almadén je pryč. V obou verzích zpráv za to může ten druhý.', 'Almadén is gone. In both versions of the news it is the other side\'s fault.')),
    kdyz('trg-lose-praporec', [znicena(PRAPOREC)],
      prohra('ANS Praporec byl zničen. Podle smlouvy tam ani neměl být.', 'ANS Praporec has been destroyed. According to the treaty she was never supposed to be there.')),
    kdyz('trg-win', [flag(`pryc-${COVADONGA}`), flag(`pryc-${NUMANCIA}`)],
      { kind: 'objectiveComplete', objectiveId: 'obj-almaden' },
      vyhra('Almadén stojí a první výstřel nebyl náš. Válka začala i tak.', 'Almadén still stands and the first shot was not ours. The war has started all the same.')),
  ],
}

export const mise16: BalikMise = {
  scenario,
  uzel: { x: 555, y: 55, requires: 'mission15' },
  texty,
  en: {
    title: 'The Almadén Incident',
    briefing:
      'An Imperial squadron is going to cross the demarcation line and wait for you to lose your nerve. The Admiralty forbids you to '
      + 'fire first: a single missile at the "exercising" ships and the mission is over.\n\n'
      + 'You have the battlecruiser ANS Praporec and the light cruisers Aurora and Rorýs. Keep Praporec within 3 million km of the '
      + 'settlement of Almadén for at least ten minutes, or half of the first salvo will go to it. Throttle back to 60% so the '
      + 'sidewalls are at full strength, and have your decoys ready.\n\n'
      + 'Once they fire, your hands are free. Break at least two of their ships.',
    objectives: {
      'obj-kryt': 'Cover Almadén: Praporec within 3M km for 10 minutes',
      'obj-nestrilej': 'Do not fire first',
      'obj-almaden': 'Almadén must survive',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'U Almadénu postavili tribunu. Přijelo devět kamer, dvě minerálky pro každého hosta a eskadra, která podle programu '
        + 'dopoledne překročí hranici. Tvoje loď je Praporec, bitevní křižník, který v pásmu nesmí být, stejně jako ten jejich. '
        + 'Wessexová ti k němu přibalila jediný rozkaz a ten rozkaz je zákaz. Osada za tvými zády má tři tisíce lidí a mizerný výhled.',
      epilog:
        'Caudillo Salazar zemřel v pět ráno ve své posteli, což se v jeho rodině ještě nikomu nepodařilo. Moc převzala junta '
        + 'a její tvář už znáš z přenosu. Mír trval pět let a skončil v jedenáct dvacet, s časovým razítkem. Admiralita stahuje lodě '
        + 'na kotviště, aby je přezbrojila. V neděli jich tam bude stát celá eskadra, bok po boku, se zhaslými klíny.',
      epilogLose:
        'Večerní vydání doradských novin mělo fotografii přes celou stranu a titulek hotový od středy. Almadén na ní není vidět. '
        + 'Nikdo si toho nevšiml.',
    },
    en: {
      prolog:
        'They have put up a stand at Almadén. Nine cameras have arrived, two bottles of table water for every guest, and a squadron '
        + 'which according to the programme will cross the border before noon. Your ship is Praporec, a battlecruiser that is not allowed '
        + 'in the zone, just like theirs. Wessex has sent a single order along with her, and that order is a prohibition. The settlement '
        + 'behind your back has three thousand people and a wretched view.',
      epilog:
        'Caudillo Salazar died at five in the morning in his own bed, something nobody in his family had managed before. A junta has '
        + 'taken power, and you know its face from the broadcast. The peace lasted five years and ended at eleven twenty, with a time '
        + 'stamp. The Admiralty is pulling its ships back to the anchorage to rearm them. On Sunday a whole squadron will be lying '
        + 'there side by side with its wedges cold.',
      epilogLose:
        'The evening edition of the Doradan papers carried a full-page photograph and a headline that had been ready since Wednesday. '
        + 'You cannot see Almadén in it. Nobody noticed.',
    },
  },
  scenes: {
    before: {
      id: 'm16-pozvanka',
      place: t('Praporec, kapitánská kajuta. Na stole leží pozvánka pro novináře.', 'Praporec, the captain\'s cabin. On the table lies an invitation for the press.'),
      lines: [
        r('admiral', 'Podepsala jsem vám loď, která tam nesmí být, a zákaz střílet první. Prosím, abyste obojí bral stejně vážně.',
          'I have signed you a ship that must not be there and an order not to fire first. I would ask you to take both equally seriously.'),
        r('tactical', 'Cvičení: čtyři lodě. Kamery: devět.', 'Exercise: four ships. Cameras: nine.'),
        r('comms', 'Můžu to vysílat taky, pane, z našeho můstku a bez střihu. Jenže to pak uvidí i oni, kde stojíme, a uslyší, co si říkáme.',
          'I could broadcast it too, sir, from our bridge, uncut. Only then they\'ll see where we\'re standing as well, and hear what we say.'),
        r('soames', 'Tak to pusťte! Ať každý vidí, kdo si začal.', 'Then put it out! Let everybody see who started it.'),
        r('xo', 'Uvidí i to, co uděláte vy, praporčíku. Živě se nedá nic vzít zpátky.', 'They will also see what you do, Ensign. Nothing can be taken back live.'),
        r('engineer', 'Já bych se kvůli tomu musel oholit, šéfe.', 'I\'d have to shave for it, skipper.'),
      ],
    },
    choice: {
      id: 'm16',
      options: [
        {
          id: 'vysilat', text: t('„Vysílejte. I kdyby nám to neslušelo.“', '"Broadcast it. Even if it doesn\'t flatter us."'),
          note: t('Před kamerami bude jejich první salva slabší. Uvidí ale naši sestavu a pošlou loď do boku.', 'On camera their first salvo will be weaker. But they will see our formation and send a ship at our flank.'),
          trust: { comms: 1, engineer: 1, xo: -1 },
        },
        {
          id: 'mlcet', text: t('„Mlčíme. Záznam si necháme na potom.“', '"We stay silent. We keep the recording for afterwards."'),
          note: t('Naši sestavu neuvidí nikdo. První salva bude plná.', 'Nobody will see our formation. The first salvo will be a full one.'),
          trust: { xo: 1, tactical: 1, comms: -1 },
        },
      ],
    },
    after: [
      {
        id: 'm16-vyhra', when: { outcome: 'win' },
        place: t('Můstek Praporce. Na všech obrazovkách běží příprava státního pohřbu.', 'Praporec\'s bridge. Every screen is showing preparations for a state funeral.'),
        lines: [
          r('tactical', 'Salazar zemřel v pět nula nula. První salva byla v jedenáct dvacet.', 'Salazar died at oh five hundred. The first salvo was at eleven twenty.'),
          r('xo', 'Měli hotovou válku dřív než rakev.', 'They had the war ready before the coffin.'),
          r('comms', 'Náš přenos vidělo jedenáct soustav, pane. Deset z nich věří, že jsme počkali, a ta jedenáctá, že máme dobrého střihače.',
            'Eleven systems watched our broadcast, sir. Ten of them believe we waited, and the eleventh believes we\'ve got a good editor.', { choice: 'm16:vysilat' }),
          r('comms', 'Admiralita pustila náš záznam ven po šesti hodinách, pane. Do té doby ho oni stihli třikrát popřít.',
            'The Admiralty released our recording after six hours, sir. By then they\'d had time to deny it three times.', { notChoice: 'm16:vysilat' }),
          r('comms', 'A Almadén má zase rádio. První hovor šel domů, kvůli tomu zubu.', 'And Almadén\'s got its radio back. The first call went home, about that tooth.', { choice: 'm13:posta' }),
          r('comms', 'A Almadén má zase rádio. Ptají se, kdy dorazí těch devět pytlů.', 'And Almadén\'s got its radio back. They\'re asking when those nine sacks are coming.', { notChoice: 'm13:posta' }),
          r('soames', 'My jsme to vydrželi. Nikdo z nás nesáhl na spoušť a válka je stejně.', 'We held out. Not one of us touched the trigger, and there\'s a war anyway.', { ownLossesMax: 0 }),
          r('soames', 'Čekali jsme na jejich první ránu a stálo nás to loď. Podle čeho poznám, že to bylo správně?', 'We waited for their first shot and it cost us a ship. How will I know that it was right?', { ownLossesMin: 1 }),
          r('admiral', 'Smlouva zanikla v jedenáct dvacet, admirále. Od té chvíle vám smím dát všechno, o co požádáte, a velmi mě to mrzí.',
            'The treaty lapsed at eleven twenty, Admiral. From that moment I may give you anything you ask for, and I am very sorry for it.'),
          sami('xo', 'Havel učí Soamese číst měřáky. Ne, admirále, nezeptáte se mě, jestli jsem to takhle chtěla.',
            'Havel is teaching Soames to read gauges. No, Admiral, you are not going to ask me whether I meant it to happen.'),
        ],
      },
      {
        id: 'm16-prvni-vystrel', when: { outcome: 'lose', flag: 'fired-on-neutral' },
        place: t('Můstek Praporce', 'Praporec\'s bridge'),
        lines: [
          r('comms', 'Večerní vydání vyšlo ještě předtím, než naše salva doletěla, pane.', 'The evening edition was out before our salvo had even arrived, sir.'),
          r('xo', 'Znovu, admirále. Od začátku a s prázdnýma rukama.', 'Again, Admiral. From the top, and with empty hands.'),
        ],
      },
      {
        id: 'm16-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('tactical', 'Kamery pořád běží.', 'The cameras are still running.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 8_000, mult: 1.8, maxCilu: 3 },
}
