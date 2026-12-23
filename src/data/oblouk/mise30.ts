/**
 * Mise 30 „Poslední hlídka": tiché zrcadlo mise 1. Torpédoborec Dauntless,
 * Strážná brána, tři nákladní lodě ke kontrole a jedna drží divný kurz.
 * Nic v ní není. Kontrola = podržet Dauntless u lodi (výzva k zastavení ji
 * usnadní, nutná není). Jediný výstřel je porážka; porážka je i nechat
 * Cygnus II odletět bez kontroly. Velí Soames, Rowan je host.
 *
 * Id: 1 Dauntless, 2 Carmarthen, 3 Powys, 4 Cygnus II, 5 bóje, 6 Gwynedd, 7 Meteo-7.
 */
import { r, sami, t } from '../posadka/pomucky'
import type { TriggerAction } from '../../sim/types'
import type { BalikMise } from './typy'
import { bez, bliz, bod, cas, dej, flag, kdyz, MRTEV, slovnik, splneno, znicena, type Lod } from './pomucky5'

const DAUNTLESS = 1
const CARMARTHEN = 2
const POWYS = 3
const CYGNUS = 4
const BOJE = 5

const s = slovnik()
const { z, rekni, hlas } = s

const vystrel = {
  cs: 'Dauntless vystřelila na neozbrojenou loď. Soames ti beze slova sebral místo pro hosty a už ti ho nevrátil.',
  en: 'Dauntless fired on an unarmed ship. Without a word Soames took the guest\'s seat away from you and never gave it back.',
}
const obchodnik = (
  name: string, x: number, y: number, vel: { x: number; y: number }, trasa: [number, number][], throttle: number, desc: string,
  text: { cs: string; en: string },
): Lod => ({
  classId: 'merch-freighter', side: 'neutral', name, pos: { x, y }, vel, doctrine: 'freighter', throttle, desc, objective: true,
  nav: {
    kind: 'course', dest: { x: trasa[0][0], y: trasa[0][1] }, arriveAtRest: false,
    then: trasa.slice(1).map(([px, py]) => ({ x: px, y: py })),
  },
  inspect: { reply: 'comply', text, loseText: vystrel },
})
/** kontrola: Dauntless zůstane chvíli poblízku */
const kontrola = (id: string, lod: number, cs: string, en: string, ...actions: TriggerAction[]) => ({
  id, once: true,
  conditions: [{ kind: 'holdZone' as const, shipId: DAUNTLESS, shipA: lod, distance: 800_000, t: 120, label: { cs, en } }],
  actions,
})

export const mise30: BalikMise = {
  scenario: {
    id: 'mission30',
    title: 'Poslední hlídka',
    briefing:
      'Celní hlídka u Strážné brány, torpédoborec ANS Dauntless. Velí praporčík Soames, ty jsi host. Ke kontrole '
      + 'jsou tři nákladní lodě: Carmarthen, Powys a Cygnus II. Ke každé se přibliž pod osm set tisíc kilometrů '
      + 'a dvě minuty se u ní drž, ať může přejít kontrola; výzva k zastavení ti to usnadní. Cygnus II drží '
      + 'divný kurz a míří k hyperlimitu. Je mír. Kdo dnes vystřelí, prohrál.',
    seed: 30_042_907,
    ambient: '#0f2438',
    hyperlimit: { kind: 'lineX', x: 45_000_000 },
    decor: [{ kind: 'asteroids', center: { x: 40_000_000, y: -24_000_000 }, radius: 10_000_000, count: 60, seed: 11 }],
    ships: [
      { classId: 'dd-vichr', side: 'player', name: 'ANS Dauntless', pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, doctrine: 'player' },
      obchodnik('Carmarthen', 4_000_000, 2_500_000, { x: 200, y: -40 }, [[200_000_000, -20_000_000]], 0.1, z(
        'Carmarthen, pravidelná linka z Křižovatky. Kapitán prošel touhle kontrolou jedenáctkrát a pokaždé chce vidět razítko.',
        'Carmarthen, the regular run out of the Junction. Her master has been through this inspection eleven times and asks to see the stamp every time.'), {
        cs: 'Zase vy? Dobře, zastavuji, konvice je na plotně.', en: 'You again? All right, heaving to, the kettle is on.',
      }),
      obchodnik('Powys', 8_000_000, -2_500_000, { x: 180, y: 30 }, [[200_000_000, 20_000_000]], 0.1, z(
        'Powys, stavební materiál do vypálených kolonií. Na manifestu má u tří set tun oken napsáno: křehké.',
        'Powys, building materials for the burnt-out colonies. Against three hundred tons of windows the manifest says: fragile.'), {
        cs: 'Powys rozumí, zastavujeme. Prosím opatrně, vezeme sklo.', en: 'Powys understands, heaving to. Gently, please, we are carrying glass.',
      }),
      obchodnik('Cygnus II', 13_000_000, 2_000_000, { x: 350, y: 0 },
        [[16_000_000, 3_500_000], [19_000_000, 500_000], [22_000_000, 3_500_000], [25_000_000, 500_000], [90_000_000, 0]], 0.3, z(
          'Cygnus II, zemědělské stroje podle manifestu. Kurz opravuje každých pár minut a pokaždé o kus vedle.',
          'Cygnus II, farm machinery according to the manifest. She corrects her course every few minutes and misses by a little each time.'), {
          cs: 'Moment, prosím! U kormidla je dcera, je jí dvanáct a zastavuje poprvé.',
          en: 'One moment, please! My daughter has the helm; she is twelve and has never stopped a ship before.',
        }),
      bod('merch-freighter', 'Hyperlimit', 45_000_000, 0, z(
        'Navigační bóje na hyperlimitu. Před osmi lety k ní jeden Cygnus utíkal.', 'The navigation buoy on the hyper limit. Eight years ago another Cygnus was running for it.')),
      bod('planet', 'Gwynedd', -30_000_000, -18_000_000, z(
        'Gwynedd, zemědělský svět na vnitřní orbitě Křižovatky. Je po žních.', 'Gwynedd, the farming world on the Junction\'s inner orbit. The harvest is in.')),
      bod('probe', 'Meteo-7', 12_000_000, 8_000_000, z(
        'Meteorologická sonda Kontroly Brány. Pořád měří sluneční vítr a pořád je zakázáno ji sestřelit.',
        'A Gate Control weather probe. Still measuring the solar wind, and it is still forbidden to shoot it down.')),
    ],
    objectives: [
      { id: 'obj-carmarthen', text: 'Zkontroluj nákladní loď Carmarthen', state: 'open' },
      { id: 'obj-powys', text: 'Zkontroluj nákladní loď Powys', state: 'open' },
      { id: 'obj-cygnus', text: 'Zkontroluj Cygnus II dřív, než dojede k hyperlimitu', state: 'open' },
    ],
    triggers: [
      kdyz('provoz', [cas(2)],
        { kind: 'revealClass', shipId: CARMARTHEN }, { kind: 'revealClass', shipId: POWYS }, { kind: 'revealClass', shipId: CYGNUS }),
      kdyz('uvod', [cas(8)],
        hlas('station', 'Kontrola Brány volá Dauntless: „Tři nákladní lodě, běžná celní kontrola. Přejeme pěknou nudu.“',
          'Gate Control to Dauntless: “Three freighters, routine customs inspection. We wish you a nice dull watch.”')),
      kdyz('r-velim', [cas(24)],
        hlas('soames', 'Tady hlídka Dauntless, velí praporčík Soames. Pane admirále, když něco zkazím, řekněte mi to prosím až potom.',
          'Dauntless picket here, Ensign Soames commanding. Admiral, sir, if I get anything wrong, please don\'t tell me until afterwards.')),
      kdyz('r-ventily', [cas(75)],
        rekni('engineer', 'Šéfe, ona mi zase přeměřuje ventily. Osm let, a pořád mi nevěří.',
          'Skipper, she\'s re-measuring my valves again. Eight years and she still doesn\'t trust me.'),
        rekni('xo', 'Máte otevřený interkom, šéfinženýre. A na reaktoru hrnek.', 'Your intercom is open, Chief. And there is a mug on the reactor.')),
      kdyz('r-reyes', [cas(150)],
        rekni('tactical', 'Já mám dovolenou. Tři lodě, dvanáct milionů tun, šachty žádné.', 'I am on leave. Three ships, twelve million tons, no tubes.')),
      kdyz('r-okafor', [cas(230)],
        rekni('comms', 'Já jsem se stavil jenom pozdravit, pane. Carmarthen nešifruje, tam někdo hraje na harmoniku, a hlavně to neumí.',
          'I only dropped in to say hello, sir. Carmarthen isn\'t encrypting, somebody over there\'s playing the accordion, and mostly not managing it.')),
      kdyz('r-klid', [cas(420)],
        rekni('soames', 'Proč si nikdo nesedne?', 'Why isn\'t anybody sitting down?'),
        rekni('engineer', 'Protože to už bychom byli návštěva.', 'Because then we\'d be visitors.')),
      kdyz('r-nater', [cas(1_150)],
        rekni('engineer', 'Má novej nátěr, holka jedna. Ve strojovně jsem jí nechal kousek starýho, ať ví, kdo je.',
          'New coat of paint on the old girl. I left her a patch of the old one in the engine room, so she knows who she is.')),
      kdyz('r-vlastni-lod', [cas(2_500)],
        rekni('comms', 'Od pondělí mám vlastní loď, pane, a zjistil jsem, že kapitán celý den jenom poslouchá ostatní. Osm let na to trénuju a nikdo mi nic neřekl.',
          'I\'ve had my own ship since Monday, sir, and it turns out a captain spends all day listening to other people. Eight years I\'ve been training for it and nobody said.')),
      kdyz('r-bratr', [cas(3_300)],
        rekni('soames', 'Můj brácha by tady usnul.', 'My brother would have fallen asleep here.'),
        rekni('engineer', 'Na Bastionu usínal opřenej o ventil, kluku. Dvakrát do týdne.', 'On Bastion he used to nod off against a valve, lad. Twice a week.')),
      kdyz('r-kormidlo', [cas(4_600)],
        rekni('xo', 'Držíte kormidlo dvěma prsty, praporčíku. Jedenáct let jsem za to strhávala body.',
          'You are holding the helm with two fingers, Ensign. For eleven years I took marks off for that.'),
        rekni('soames', 'A dneska?', 'And today?'),
        rekni('xo', 'Dneska jsem návštěva.', 'Today I am a visitor.')),
      kdyz('r-pomerance', [cas(540), flag('choice:m02:rekni')],
        rekni('comms', 'V doku je pro nás bedna pomerančů, pane. Od kapitánů z toho konvoje, posílají ji každý rok.',
          'There\'s a crate of oranges for us at the dock, sir. From the masters of that convoy, they send one every year.')),
      kdyz('r-karantena-zastaven', [cas(560), flag('choice:m14:zastaven')],
        rekni('tactical', 'Zastavených lodí za Soamesovu službu: devatenáct. Výstřelů: nula.', 'Ships stopped during Soames\'s service: nineteen. Shots fired: none.')),

      kontrola('kontrola-carmarthen', CARMARTHEN, 'Kontrola Carmarthenu', 'Inspecting Carmarthen',
        dej('k-carmarthen'), splneno('obj-carmarthen'),
        hlas('soames', 'Carmarthen: manifest sedí, razítko sedí, harmonika nehlášená. Šťastnou cestu.',
          'Carmarthen: manifest in order, stamp in order, accordion undeclared. Safe journey.')),
      kontrola('kontrola-powys', POWYS, 'Kontrola Powysu', 'Inspecting Powys',
        dej('k-powys'), splneno('obj-powys'),
        rekni('lindqvist', 'Prošla jsem Powys, pane Soamesi. Jejich reaktor je nemocný, ale milý, tak jsem jim nechala vzkaz a dvě pojistky.',
          'I have been over Powys, Mr Soames. Their reactor is poorly but sweet-natured, so I left them a note and two fuses.')),
      kdyz('r-kolonie-vsichni', [flag('k-powys'), flag('choice:m28:vsichni')],
        rekni('tactical', 'Příjemce skla: Santa Rosalía, Nueva Toro, Las Minas. Všichni tři podepsali.',
          'Consignees for the glass: Santa Rosalía, Nueva Toro, Las Minas. All three have signed.')),
      kdyz('r-kolonie-castecne', [flag('k-powys'), flag('choice:m28:castecne')],
        rekni('tactical', 'Na jedné bedně chybí jméno příjemce. Kapitán ji tam veze stejně, prý se někdo najde.',
          'One crate no longer has a name on it. The master is taking it there regardless; he says somebody will turn up.')),

      kdyz('r-divny-kurz', [cas(660), bez('k-cygnus')],
        rekni('tactical', 'Cygnus II: jedenáct stupňů vedle kurzu. Teď devět na druhou stranu.', 'Cygnus II: eleven degrees off course. Now nine the other way.'),
        hlas('soames', 'Zbraně nechte spát. Napřed se ho zeptáme, od toho tu jsme.', 'Leave the weapons asleep. We\'ll ask him first, that\'s what we\'re here for.')),
      kdyz('r-cygnus-blizko', [bliz(DAUNTLESS, CYGNUS, 6_000_000)],
        rekni('comms', 'Minulý Cygnus mi zavěsil, pane. Tenhle se omlouvá pořád dokola a někdo se mu u toho směje do mikrofonu.',
          'The last Cygnus hung up on me, sir. This one keeps apologising, and somebody\'s laughing into the microphone while he does it.')),
      kontrola('kontrola-cygnus', CYGNUS, 'Kontrola Cygnusu II', 'Inspecting Cygnus II',
        dej('k-cygnus'), splneno('obj-cygnus'),
        hlas('engineer', 'Šéfe, tohle je pluh. Vážně, tady má radlici a tady cenovku.', 'Skipper, this is a plough. Honestly, here\'s the blade and here\'s the price tag.'),
        hlas('soames', 'Zapisuji zemědělské stroje. U kormidla je slečna, dvanáct let, a kurz jí opravovat nebudu.',
          'I am writing down farm machinery. There\'s a young lady at the helm, aged twelve, and I\'m not going to correct her course.')),

      // ještě chvíli zůstat u poslední lodi, ať dozní, co se na ní našlo
      {
        id: 'vyhra', once: true,
        conditions: [flag('k-carmarthen'), flag('k-powys'), flag('k-cygnus'), {
          kind: 'holdZone', shipId: DAUNTLESS, shipA: DAUNTLESS, distance: 800_000, t: 40, label: { cs: 'Zápis do deníku', en: 'Writing up the log' },
        }],
        actions: [
        s.vyhra('Tři lodě zkontrolovány, závady žádné. Cygnus II odlétá k hyperlimitu a kurz drží skoro rovně.',
          'Three ships inspected, nothing to report. Cygnus II is leaving for the hyper limit and holding her course very nearly straight.'),
        ],
      },
      ...[CARMARTHEN, POWYS, CYGNUS].map(id => kdyz(`prohra-znicena-${id}`, [znicena(id)], s.prohra(vystrel.cs, vystrel.en))),
      kdyz('prohra-ujel', [bez('k-cygnus'), bliz(CYGNUS, BOJE, 4_000_000)],
        s.prohra('Cygnus II odletěl bez kontroly. Nic v něm nebylo, ale to v hlášení nikdo nenapíše, protože to nikdo neviděl.',
          'Cygnus II has left without being inspected. There was nothing in her, but nobody can put that in the report, because nobody looked.')),
    ],
  },
  uzel: { x: 30, y: 500, requires: 'mission29' },
  en: {
    title: 'The Last Watch',
    briefing:
      'Customs picket at the Watchgate, the destroyer ANS Dauntless. Ensign Soames is in command and you are a guest. There are '
      + 'three freighters to inspect: Carmarthen, Powys and Cygnus II. Come within eight hundred thousand kilometres of each and '
      + 'stay with her for two minutes so that the inspectors can cross; calling on her to heave to will make it easier. Cygnus II is on '
      + 'an odd course and heading for the hyper limit. It is peacetime. Whoever fires today has lost.',
    objectives: {
      'obj-carmarthen': 'Inspect the freighter Carmarthen',
      'obj-powys': 'Inspect the freighter Powys',
      'obj-cygnus': 'Inspect Cygnus II before she reaches the hyper limit',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Prosinec 429. Pozvánka byla na služebním papíře a zněla: praporčík V. Soames přebírá celní hlídku u Strážné brány a dovoluje si '
        + 'pozvat admirála Rowana, pokud nemá nic lepšího. Neměl jsi nic lepšího. Dauntless má nový nátěr a na můstku jedno křeslo navíc, '
        + 'přišroubované tak, aby se z něj nedalo na nic dosáhnout. Tvoje staré místo je obsazené. U strojovny stojí Havel, který je v '
        + 'penzi, na spojení Okafor, který má od pondělí vlastní loď, a u taktického pultu Reyes, která má dovolenou. Všichni tvrdí, že '
        + 'jdou zrovna kolem. Halvorsen odjíždí zítra na Akademii a v ruce drží posuvné měřítko.',
      epilog:
        'V lodním deníku ANS Dauntless stojí k tomu dni pět řádků. Tři lodě zkontrolovány. Závady žádné. Výstřely žádné. Na palubě hosté. '
        + 'Pátý řádek je připsaný jinou rukou, červeně, a je v něm jedno slovo a datum.',
      epilogLose:
        'Hlídka skončila dřív, než měla. Kontrola Brány poslala formulář a prosila, aby ho tentokrát někdo vyplnil čitelně.',
    },
    en: {
      prolog:
        'December 429. The invitation was on service paper and read: Ensign V. Soames is taking over the customs picket at the Watchgate and '
        + 'ventures to invite Admiral Rowan, if he has nothing better to do. You had nothing better to do. Dauntless has a new coat of '
        + 'paint and one extra chair on the bridge, bolted down where nothing can be reached from it. Your old place is taken. By the '
        + 'engine room stands Havel, who is retired; at communications Okafor, who has had his own ship since Monday; and at the tactical '
        + 'desk Reyes, who is on leave. They all maintain that they were just passing. Halvorsen leaves for the Academy tomorrow and has a '
        + 'pair of calipers in her hand.',
      epilog:
        'The log of ANS Dauntless has five lines for that day. Three ships inspected. Nothing to report. No shots fired. Guests aboard. The '
        + 'fifth line is in another hand, in red ink, and consists of one word and the date.',
      epilogLose:
        'The watch ended sooner than it should have. Gate Control sent a form and asked if somebody would fill it in legibly this time.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm30-vyhra', when: { outcome: 'win' },
        place: t('Můstek Dauntless, konec hlídky', 'Bridge of Dauntless, end of the watch'),
        lines: [
          r('engineer', 'Zemědělské stroje. Osm let na ně čekám, šéfe, a teď nevím, co s rukama.',
            'Farm machinery. Eight years I\'ve waited for it, skipper, and now I don\'t know what to do with my hands.'),
          r('comms', 'Queipa zvolili do rady obchodní banky, pane. Na té fotce má loket pořád v šátku.',
            'They\'ve elected Queipo to the board of a merchant bank, sir. In the photograph he\'s still got that elbow in a sling.', { choice: 'm29:kapitulace' }),
          r('tactical', 'Rodinám z Invicta jsem napsala sedm set padesát dopisů. Zbývá šedesát dva, na ty mám tu dovolenou.',
            'I have written seven hundred and fifty letters to the families from Invicto. Sixty-two to go; that is what the leave is for.', { choice: 'm29:znicen' }),
          r('comms', 'Od Arriagy přišel pohled, pane. Napsal na něj čas, místo a že prší.',
            'There\'s a postcard from Arriaga, sir. He\'s put down the time, the place and that it\'s raining.', { notChoice: MRTEV.slice(7) }),
          r('comms', 'Ortizová poslala ten zápisník zpátky, pane. Na poslední stranu připsala: Měl pravdu, viděla jsem to.',
            'Ortiz has sent the notebook back, sir. On the last page she\'s added: He was right, I saw it.', { choice: MRTEV.slice(7) }),
          r('soames', 'Tak proč jste přišli všichni, když se tu celý den nic nestalo?', 'So why did you all come, when nothing\'s happened here all day?'),
          r('xo', 'Právě proto, praporčíku.', 'Precisely, Ensign.'),
          sami('xo', 'Před osmi lety jsem vám řekla, že vás tahle hlídka naučí pokoře, nebo zabije nudou. Dneska jste se nudil, admirále. Výborně.',
            'Eight years ago I told you this picket would teach you humility or bore you to death. Today you were bored, Admiral. Full marks.'),
        ],
      },
      {
        id: 'm30-prohra', when: { outcome: 'lose' },
        place: t('Můstek Dauntless', 'Bridge of Dauntless'),
        lines: [
          r('soames', 'To se mi do hlášení nevejde.', 'That\'s not going to fit in my report.'),
          r('xo', 'Znovu. Od začátku, a tentokrát si sedněte na ruce, admirále.', 'Again. From the top, and this time sit on your hands, Admiral.'),
        ],
      },
    ],
  },
  skore: { par: 6_000, mult: 1.0, maxCilu: 3 },
}
