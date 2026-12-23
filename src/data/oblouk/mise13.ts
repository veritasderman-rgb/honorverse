/**
 * Mise 13: „Tichá pošta" (neozbrojený kurýr skrz blokádu).
 * Zbraní je ticho. Pravidla, která mise hlídá:
 *   - bez klínu nás hlídka uvidí až pod 2,5 mil. km,
 *   - klín do 12 mil. km od hlídky = odhalení hned,
 *   - klín dál od hlídek smí běžet nejvýš 45 s v kuse (kruh kolem lodi),
 *   - do 2 mil. km od zásobovačky Burro nás nepřehluší nic: klín i průlet
 *     kolem hlídek jsou zadarmo.
 * Dvě řešení: krátké pulzy a drift mezerou, nebo stín Burra.
 *
 * Id lodí: 1 = ANS Vlaštovka, 2 = IDS Lince, 3 = IDS Garza, 4 = IDS Tejón,
 * 5 = Almadén, 6 = hyperlimit, 7 = Burro; za běhu 9001 = IDS Gavilán.
 */
import { ZONE_ONLY } from '../../sim/mechaniky'
import type { Scenario, TriggerCondition } from '../../sim/types'
import { r, t } from '../posadka/pomucky'
import { bliz, cas, dal, flag, kdyz, nastav, neni, zapisnik, znicena, type Lod } from './dejstvi3.pomucky'
import type { BalikMise } from './typy'

const VLASTOVKA = 1
const ALMADEN = 5
const HYPER = 6
const BURRO = 7
const GAVILAN = 9001
const HLIDKY = [2, 3, 4, GAVILAN]

/** stín zásobovačky */
const STIN = 2_000_000
const mimoStin: TriggerCondition = dal(VLASTOVKA, BURRO, STIN)
const klin: TriggerCondition = { kind: 'wedgeOn', shipId: VLASTOVKA }

const shoz = (distance: number): TriggerCondition => ({
  kind: 'holdZone', shipId: VLASTOVKA, shipA: ALMADEN, distance, t: 1,
  label: { cs: 'Shoz kontejneru', en: 'Container drop' },
})

const { texty, x, rekne, rec, zprava, vyhra, prohra } = zapisnik()

const hlidka = (name: string, classId: string, px: number, py: number): Lod => ({
  classId, side: 'enemy', name, doctrine: 'freighter', activeSensors: true,
  pos: { x: px, y: py }, vel: { x: 0, y: 0 },
})

const scenario: Scenario = {
  id: 'mission13',
  title: 'Tichá pošta',
  briefing:
    'Impérium uzavřelo hornickou osadu Almadén kvůli „cvičení“. Kurýr ANS Vlaštovka proletí blokádou, shodí '
    + 'osadě kontejner a zmizí za hyperlimitem. Nemá jedinou raketu.\n\n'
    + 'Bez klínu tě hlídka uvidí až pod 2,5 mil. km. Klín je slyšet: pod 12 mil. km od hlídky okamžitě, jinde po 45 vteřinách. '
    + 'Naber směr krátkými pulzy, dokud jsou hlídky daleko, a pak driftuj.\n\n'
    + 'Druhá cesta: imperiální zásobovačka Burro letí stejným směrem a řve na celé pásmo. Do 2 mil. km od ní tě nikdo neuslyší '
    + 'ani s klínem, ani těsně u hlídky.',
  seed: 42712013,
  ambient: '#141a2e',
  hyperlimit: { kind: 'lineX', x: 125_000_000 },
  ships: [
    {
      classId: 'disp-courier', side: 'player', name: 'ANS Vlaštovka', doctrine: 'player',
      pos: { x: 0, y: 0 }, vel: { x: 4_000, y: 0 }, wedgeOn: false,
    },
    hlidka('IDS Lince', 'dd-cadiz', 28_000_000, 700_000),
    hlidka('IDS Garza', 'cl-sevilla', 61_000_000, 5_000_000),
    hlidka('IDS Tejón', 'dd-cadiz', 43_000_000, 9_700_000),
    {
      classId: 'station-zeta', side: 'neutral', name: 'Almadén', doctrine: 'buoy',
      pos: { x: 60_000_000, y: 9_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: x('Hornická osada v demarkačním pásmu, tři tisíce lidí a rtuťový důl. Třicátý den jí nefunguje rádio a nikdo nechce říct proč.',
        'A mining settlement in the demarcation zone, three thousand people and a mercury mine. Its radio has been dead for thirty days and nobody will say why.'),
    },
    {
      classId: 'merch-freighter', side: 'neutral', name: 'Hyperlimit', doctrine: 'buoy',
      pos: { x: 132_000_000, y: 20_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: x('Bóje za hyperlimitem. Tady smí Vlaštovka zase dýchat nahlas.', 'A buoy past the hyper limit. Here Vlaštovka may breathe out loud again.'),
    },
    {
      classId: 'merch-freighter', side: 'enemy', name: 'IDS Burro', doctrine: 'freighter',
      pos: { x: 2_000_000, y: -3_000_000 }, vel: { x: 3_800, y: 740 },
      desc: x('Zásobovací loď blokády. Starý klín, špatně seřízený, je slyšet přes půl soustavy.',
        'The blockade\'s supply ship. An old wedge, badly tuned, audible across half the system.'),
    },
  ],
  objectives: [
    { id: 'obj-shoz', text: 'Proleť kolem Almadénu a shoď kontejner', state: 'open' },
    { id: 'obj-ven', text: 'Dostaň Vlaštovku za hyperlimit', state: 'open' },
    { id: 'obj-ticho', text: 'Zůstaň neodhalen', state: 'open' },
  ],
  triggers: [
    rec('trg-kamen', [cas(15)],
      ['comms', 'Zbraně žádné, klín zhasnutý, a kdyby se někdo ptal, jsme kámen. Já už jednou kámen dělal, pane, u Cádizu, chce to hlavně trpělivost.',
        'No weapons, wedge cold, and if anyone asks, we\'re a rock. I\'ve been a rock before, sir, at Cádiz, it\'s mostly patience.']),
    rec('trg-nula', [cas(35)],
      ['tactical', 'Zásobníky: nula. Dlouho jsem neměla tak přesný stav.', 'Magazines: zero. I have not had so exact a figure in years.']),
    rec('trg-pravidla', [cas(70)],
      ['xo', 'Klín smí hořet čtyřicet pět vteřin, potom ho slyší. Do dvanácti milionů od hlídky ani vteřinu, admirále.',
        'The wedge may burn for forty-five seconds; after that they hear it. Within twelve million of a picket, not even one, Admiral.']),
    rec('trg-burro', [cas(160)],
      ['comms', 'Tamhle funí imperiální zásobovačka Burro, pane, a dělá rámus za celé stádo. Do dvou milionů od ní by neslyšeli ani náš klín.',
        'That\'s the Imperial supply ship Burro puffing along over there, sir, making the racket of a whole herd. Within two million of her they wouldn\'t even hear our wedge.'],
      ['soames', 'A když se ohlédne?', 'And if she looks back?'],
      ['engineer', 'Nákladní lodě se neohlížej, pane Soamesi. Maj vzadu náklad.', 'Freighters don\'t look back, Mr Soames. There\'s cargo in the way.']),
    rec('trg-sum', [cas(1_500), neni('detected')],
      ['soames', 'Já v tom slyším jenom šum.', 'All I can hear is static.'],
      ['comms', 'To nevadí, Soamesi. Poslouchejte, kde ten šum chybí, tam někdo stojí a drží pusu.',
        'That\'s fine, Soames. Listen for where the static isn\'t, that\'s where somebody\'s standing with his mouth shut.']),
    rec('trg-stin', [bliz(VLASTOVKA, BURRO, STIN)],
      ['engineer', 'Jsme jí za zadkem, šéfe. Teď si holka může odkašlat a nikdo se neotočí.',
        'We\'re right up her backside, skipper. The old girl can cough all she likes now and nobody\'ll turn round.']),
    rec('trg-slysi', [bliz(VLASTOVKA, ALMADEN, 22_000_000), neni('detected')],
      ['soames', 'Ten křižník u osady mlčí jinak než ostatní. Je k nám zády a poslouchá osadu.',
        'That cruiser by the settlement is quiet in a different way. He\'s got his back to us, he\'s listening to the settlement.'],
      ['comms', 'No vidíte. A řekl jste to šeptem.', 'There you go. And you said it in a whisper.']),

    // stín Burra na mapě (jen oblast, nic se neodpočítává)
    kdyz('trg-stin-kruh', [cas(160), {
      kind: 'holdZone', shipId: VLASTOVKA, shipA: BURRO, distance: STIN, t: ZONE_ONLY,
      label: { cs: 'Stín Burra', en: 'Burro\'s shadow' },
    }]),
    // shoz: těžký kontejner s poštou jen zblízka; kruh ukazuje, kam až doletět
    kdyz('trg-shoz-posta', [neni('doruceno'), flag('choice:m13:posta'), shoz(1_000_000)], nastav('doruceno')),
    kdyz('trg-shoz-nalehko', [neni('doruceno'), neni('choice:m13:posta'), shoz(2_000_000)], nastav('doruceno')),
    kdyz('trg-doruceno', [flag('doruceno')],
      zprava('Kontejner je venku. Almadén ho chytá do sítě na rudu.', 'Container away. Almadén is catching it in an ore net.'),
      { kind: 'objectiveComplete', objectiveId: 'obj-shoz' }),
    rec('trg-baterka-posta', [flag('doruceno'), flag('choice:m13:posta')],
      ['comms', 'Blikají na nás baterkou z okna, pane. Devět pytlů převzato, a že předák teď chvíli nebude k řeči.',
        'They\'re signalling with a torch from a window, sir. Nine sacks received, and the foreman won\'t be fit to talk for a while.']),
    rec('trg-baterka-nalehko', [flag('doruceno'), neni('choice:m13:posta')],
      ['comms', 'Blikají na nás baterkou z okna, pane. Potvrzují rozkazy a ptají se, jestli nemáme náhodou i poštu.',
        'They\'re signalling with a torch from a window, sir. They confirm the orders and ask if by any chance we\'ve brought the mail.']),
    rec('trg-jmena', [flag('doruceno'), dal(VLASTOVKA, ALMADEN, 5_000_000)],
      ['soames', 'Oni nepřestali. Tohle už není děkování, to jsou jména lodí.',
        'They haven\'t stopped. That\'s not a thank-you any more, those are ship names.']),

    // zvrat: posila blokády přímo na naší dráze
    kdyz('trg-gavilan', [flag('doruceno')], {
      kind: 'hyperArrival', delay: 1_500, flag: 'gavilan-tu',
      text: x('Hyperstopa před námi! Blokáda dostává posilu.', 'Hyper footprint ahead! The blockade is being reinforced.'),
      arrivalText: x('IDS Gavilán zastavil mezi námi a hyperlimitem.', 'IDS Gavilán has come to rest between us and the hyper limit.'),
      ships: [{ ...hlidka('IDS Gavilán', 'cl-sevilla', 99_000_000, 15_000_000), id: GAVILAN }],
    }),
    rec('trg-uhyb', [flag('gavilan-tu'), neni('detected')],
      ['tactical', 'Lehký křižník, třída Sevilla. Stojí tam, kudy letíme.', 'Light cruiser, Sevilla class. She is standing where we are going.'],
      ['xo', 'Uhněte teď, admirále. Za hodinu už budete moci jenom doufat.', 'Turn now, Admiral. In an hour you will only be able to hope.']),

    // odhalení
    kdyz('trg-klin-dlouho', [
      klin, mimoStin,
      {
        kind: 'holdZone', shipId: VLASTOVKA, shipA: VLASTOVKA, distance: 500_000, t: 45,
        label: { cs: 'Slyší náš klín', en: 'They hear our wedge' },
      },
    ], nastav('detected')),
    ...HLIDKY.flatMap(id => [
      kdyz(`trg-klin-${id}`, [klin, mimoStin, bliz(VLASTOVKA, id, 12_000_000)], nastav('detected')),
      kdyz(`trg-blizko-${id}`, [mimoStin, bliz(VLASTOVKA, id, 2_500_000)], nastav('detected')),
    ]),
    kdyz('trg-detected', [flag('detected')],
      zprava('Vidí nás! Blokáda zapíná klíny.', 'They see us! The blockade is lighting its wedges.'),
      { kind: 'objectiveFail', objectiveId: 'obj-ticho' },
      ...[2, 3, 4].map(shipId => ({ kind: 'setDoctrine' as const, shipId, doctrine: 'hunter' })),
      rekne('enemy-captain', '„Neznámý kurýre, vlétl jste do cvičení generál-komodora Queipa. Vypněte pohon a tvařte se přirozeně, natáčí se to.“',
        '"Unknown courier, you have flown into General-Commodore Queipo\'s exercise. Shut down your drive and look natural, this is being filmed."')),
    kdyz('trg-gavilan-lovi', [flag('detected'), flag('gavilan-tu')],
      { kind: 'setDoctrine', shipId: GAVILAN, doctrine: 'hunter' }),
    rec('trg-utikej', [flag('detected'), cas(1)],
      ['xo', 'Ticho skončilo. Plný tah k hyperlimitu, admirále.', 'So much for silence. Full throttle to the hyper limit, Admiral.'],
      ['engineer', 'Stěny má z papíru, šéfe, ale nohy až ke krku. Nechte ji běžet.', 'She\'s got paper walls, skipper, but she\'s all legs. Let her run.']),

    kdyz('trg-win', [flag('doruceno'), bliz(VLASTOVKA, HYPER, 14_000_000)],
      { kind: 'objectiveComplete', objectiveId: 'obj-ven' }, nastav('venku')),
    kdyz('trg-win-ticho', [flag('venku'), neni('detected')], { kind: 'objectiveComplete', objectiveId: 'obj-ticho' }),
    kdyz('trg-win-konec', [flag('venku')],
      vyhra('Vlaštovka je za hyperlimitem. Almadén ví, že o něm někdo ví.', 'Vlaštovka is past the hyper limit. Almadén knows that somebody knows.')),
    kdyz('trg-lose-znicena', [znicena(VLASTOVKA)],
      prohra('ANS Vlaštovka byla zničena. V tiskové zprávě se o ní píše jako o cvičném cíli.', 'ANS Vlaštovka has been destroyed. The press release calls her a practice target.')),
    kdyz('trg-lose-minuli', [neni('doruceno'), dal(VLASTOVKA, ALMADEN, 72_000_000)],
      prohra('Almadén zůstal za zádí a kontejner v nákladovém prostoru. Druhý průlet by už čekali.', 'Almadén is astern and the container still in the hold. They would be waiting for a second pass.')),
  ],
}

export const mise13: BalikMise = {
  scenario,
  uzel: { x: 750, y: 60, requires: 'mission12' },
  texty,
  en: {
    title: 'Silent Post',
    briefing:
      'The Empire has sealed off the mining settlement of Almadén for an "exercise". The courier ANS Vlaštovka is to slip through '
      + 'the blockade, drop a container to the settlement and vanish past the hyper limit. She does not carry a single missile.\n\n'
      + 'With the wedge down, a picket will not see you until 2.5 million km. The wedge can be heard: at once within 12 million km '
      + 'of a picket, elsewhere after 45 seconds. Set your course with short pulses while the pickets are far away, then drift.\n\n'
      + 'The other way: the Imperial supply ship Burro is flying the same way and bellowing across the band. Within 2 million km '
      + 'of her nobody will hear you, wedge or no wedge, even right beside a picket.',
    objectives: {
      'obj-shoz': 'Fly past Almadén and drop the container',
      'obj-ven': 'Get Vlaštovka past the hyper limit',
      'obj-ticho': 'Stay undetected',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Almadén leží v pásmu, kde má mír svoje vlastní nařízení. Těží se tam rtuť, žijí tam tři tisíce lidí a před měsícem '
        + 'kolem nich Impérium vyhlásilo cvičení. Od té doby osada mlčí. Admiralita by ráda věděla proč a ještě raději by se '
        + 'neptala nahlas. Tvoje loď na příštích pár dní je kurýr Vlaštovka: dvacet tisíc tun motoru a šest lidí, kteří si '
        + 'musí vybrat, kdo bude zrovna stát.',
      epilog:
        'Předák z Almadénu vyblikal baterkou čtyři jména. Čtyři nákladní lodě, které v uzavřené osadě překládají bedny, o nichž '
        + 'nikdo neví, a pak mizí v Pomezí. Cvičení slouží jako plot, aby se na to nikdo nedíval. Admiralita vyhlásila '
        + 'na trase karanténu a řekla tomu hygienické opatření. Zastavovat lodě budeš ty.',
      epilogLose:
        'Almadén mlčí dál a za oknem s baterkou nikdo není. Cvičení generál-komodora Queipa pokračuje podle plánu, '
        + 'o kterém se dá číst v každých doradských novinách.',
    },
    en: {
      prolog:
        'Almadén lies in the zone where peace comes with its own regulations. They mine mercury there, three thousand people live '
        + 'there, and a month ago the Empire declared an exercise around them. The settlement has been silent since. The Admiralty '
        + 'would like to know why and would prefer not to ask out loud. For the next few days your ship is the courier Vlaštovka: '
        + 'twenty thousand tons of engine and six people who have to take turns standing up.',
      epilog:
        'With a torch, the foreman of Almadén flashed out four names. Four freighters that tranship crates nobody admits to in the '
        + 'closed settlement, then vanish into the Marches. The exercise is a fence, put up so that no one looks. The Admiralty has '
        + 'declared a quarantine on the route and called it a sanitary measure. The one stopping the ships will be you.',
      epilogLose:
        'Almadén stays silent, and there is nobody at the window with the torch. General-Commodore Queipo\'s exercise proceeds '
        + 'according to plan, as you can read in every Doradan newspaper.',
    },
  },
  scenes: {
    before: {
      id: 'm13-molo',
      place: t('Kurýrní dok u Strážné brány. Na mole leží devět pytlů.', 'The courier dock at the Watchgate. Nine sacks are lying on the pier.'),
      lines: [
        r('comms', 'Tohle jsou rozkazy pro Almadén, pane, jedna destička. A tohle přinesly rodiny z Pomezí, když zjistily, že tam někdo letí.',
          'These are the orders for Almadén, sir, one data slate. And these the families from the Marches brought when they found out somebody was flying there.'),
        r('soames', 'Jak to zjistily? Vždyť je to tajné.', 'How did they find out? It\'s supposed to be secret.'),
        r('xo', 'Nakládáme v noci a potichu. V Pomezí vědí, co to znamená, praporčíku.', 'We are loading at night and quietly. In the Marches they know what that means, Ensign.'),
        r('tactical', 'Devět pytlů. Sto osmdesát kilogramů.', 'Nine sacks. One hundred and eighty kilograms.'),
        r('engineer', 'S tím bude kontejner jak pračka, šéfe. Ten nehodíte z dálky, s tím musíte skoro k oknu.',
          'That makes the container the size of a washing machine, skipper. You won\'t throw that from far off, you\'ll have to go nearly up to the window.'),
        r('comms', 'V jedné obálce je zub, pane, mléčný. Teda já to nečetl, ono to chrastí a je na ní napsáno: tati, vypadl.',
          'There\'s a tooth in one of the envelopes, sir, a milk tooth. I mean, I didn\'t read it, it rattles, and on the front it says: Dad, it came out.'),
      ],
    },
    choice: {
      id: 'm13',
      options: [
        {
          id: 'posta', text: t('„Naložte to. Všech devět.“', '"Load them. All nine."'),
          note: t('Těžký kontejner: shodit ho jde až pod milion kilometrů od Almadénu.', 'A heavy container: you can only drop it within one million kilometres of Almadén.'),
          trust: { comms: 1, engineer: 1, xo: -1 },
        },
        {
          id: 'nalehko', text: t('„Jenom rozkazy. Pytle počkají.“', '"Just the orders. The sacks can wait."'),
          note: t('Malý kontejner: shodit ho jde už ze dvou milionů kilometrů. Pytle zůstanou na mole.', 'A small container: you can drop it from two million kilometres. The sacks stay on the pier.'),
          trust: { xo: 1, comms: -1 },
        },
      ],
    },
    after: [
      {
        id: 'm13-vyhra', when: { outcome: 'win' },
        place: t('Vlaštovka, dvě hodiny za hyperlimitem. Šest lidí, tři lehátka.', 'Vlaštovka, two hours past the hyper limit. Six people, three bunks.'),
        lines: [
          r('soames', 'Už můžu mluvit nahlas?', 'Can I talk out loud now?'),
          r('comms', 'Můžete. Já po Cádizu šeptal ještě týden, i na mámu.', 'You can. After Cádiz I went on whispering for a week, even to my mum.'),
          r('tactical', 'Čtyři jména lodí. Bliká devět písmen za minutu, trvalo to jedenáct minut.', 'Four ship names. He flashes nine letters a minute; it took eleven minutes.'),
          r('comms', 'Ten zub došel v pořádku, pane. To vyblikali jako první, ještě před těma loděma.',
            'The tooth arrived safely, sir. They flashed that first, before the ships.', { choice: 'm13:posta' }),
          r('comms', 'Já jim na tu poštu neodpověděl, pane. Nevím, jak se baterkou řekne, že zůstala na mole.',
            'I never answered them about the mail, sir. I don\'t know how you say with a torch that it\'s still on the pier.', { notChoice: 'm13:posta' }),
          r('xo', 'Nikdo o nás neví. Lepší známku tahle loď dostat nemůže a já ji nemám kam zapsat.',
            'Nobody knows we were there. This ship cannot earn a better mark, and I have nowhere to write it down.', { notFlag: 'detected' }),
          r('xo', 'Viděli nás. Zítra o tom vyjde článek a my v něm budeme piráti.',
            'They saw us. There will be an article tomorrow, and in it we shall be pirates.', { flag: 'detected' }),
          r('soames', 'Pane Havle, vy jste mi dvě noci po sobě nechal svoje lehátko.', 'Mr Havel, that\'s two nights running you\'ve left me your bunk.'),
          r('engineer', 'Já na lodi moc nespím, pane Soamesi. To už bude pět let.', 'I don\'t sleep much aboard ship, Mr Soames. Going on five years now.'),
        ],
      },
      {
        id: 'm13-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Almadén pořád bliká, pane. Neví, že se už nikdo nedívá.', 'Almadén is still flashing, sir. They don\'t know nobody\'s looking any more.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 16_000, mult: 1.5, maxCilu: 3 },
}
