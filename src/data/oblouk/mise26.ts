/**
 * Mise 26 „Přeběhlík": Aurora a imperiální křižník Rigel, který mění stranu.
 * Nápad: důvěra je trasa. Přeběhlík tvrdí, že zná díru v minovém poli; krátká
 * cesta vede přímo jí, dlouhá obloukem kolem. Díra je pravá, jen za ní leží
 * jedna mina, kterou položili až po něm. Kdo obletí pole, potká ještě hlídku.
 * Třetí možnost: prostřílet si vlastní průchod (aktivní senzory + salvy).
 * Rozhodnutí m26: 'veril' = prošel dírou, jinak 'neveril'.
 * Přebíhá Arriaga; když zahynul v misi 10, Ortizová s jeho zápisníkem.
 *
 * Id: 1 Aurora, 2 Rigel, 3 bóje na hyperlimitu, 4 díra, 5 obchvat,
 * 6–8 pronásledovatelé, 9+ miny, 9201 hlídka na obchvatu.
 */
import { r, t } from '../posadka/pomucky'
import type { BalikMise } from './typy'
import {
  bez, bliz, bod, cas, dej, flag, kdyz, MRTEV, slovnik, splneno, znicena, type Lod,
} from './pomucky5'

const AURORA = 1
const RIGEL = 2
const BOJE = 3
const DIRA = 4
const OBCHVAT = 5
/** mina položená až po Arriagově odchodu */
const NOVA_MINA = 9

const s = slovnik()
const { z, rekni, hlas } = s

const minaPopis = z('Mina: tucet raket na jeden povel. Zblízka ji vidí i pasivní senzory, s aktivními ji najdeš včas.',
  'A mine: a dozen missiles on a single command. Passive sensors see it only up close; with actives you find it in time.')
const mina = (i: number, x: number, y: number, range = 2_000_000): Lod => ({
  classId: 'probe', side: 'enemy', name: `Mina ${i}`, pos: { x, y }, vel: { x: 0, y: 0 },
  doctrine: 'mine', throttle: 0, mine: { range, missiles: 12 }, desc: minaPopis,
})
/** pás min napříč koridorem, díra je u y = 2 mil. km */
const PAS = [-10, -7, -4, -1, 5, 8, 11, 14].map((y, i) => mina(i + 2, -15_000_000, y * 1_000_000))

const lovec = (classId: string, name: string, y: number, missiles: number): Lod => ({
  classId, side: 'enemy', name, pos: { x: 18_500_000, y }, vel: { x: -3_000, y: 0 }, doctrine: 'hunter', missiles,
})

export const mise26: BalikMise = {
  scenario: {
    id: 'mission26',
    title: 'Přeběhlík',
    briefing:
      'Imperiální křižník IDS Rigel chce přejít na tvou stranu i s posádkou. V patách má tři vlastní lodě '
      + 'a mezi tebou a hyperlimitem leží minové pole. Přeběhlík tvrdí, že v něm zná DÍRU: cesta skrz je '
      + 'krátká, pokud mluví pravdu. OBCHVAT kolem pole je bezpečný od min, ale delší, a pronásledovatelé ho znají. '
      + 'Rigel poslechne tvoje rozkazy, jakmile se rozhodneš ho krýt. Doveď ho k bóji na hyperlimitu. '
      + 'Miny vidíš včas jen s aktivními senzory a jdou odstřelit salvou.',
    seed: 26_042_903,
    rules: { vyska: true }, // nepřítel útočí ve dvou výškách
    ambient: '#22122a',
    hyperlimit: { kind: 'lineX', x: -34_000_000 },
    decor: [{ kind: 'asteroids', center: { x: -14_000_000, y: 22_000_000 }, radius: 6_000_000, count: 50, seed: 26 }],
    ships: [
      { classId: 'cl-sokol', side: 'player', name: 'ANS Aurora', pos: { x: -1_000_000, y: 0 }, vel: { x: -1_500, y: 0 }, doctrine: 'player' },
      {
        classId: 'cl-sevilla', side: 'neutral', name: 'IDS Rigel', pos: { x: 12_000_000, y: 1_500_000 }, vel: { x: -3_000, y: 0 },
        doctrine: 'freighter', nav: { kind: 'course', dest: { x: 0, y: 1_000_000 }, arriveAtRest: false }, throttle: 0.9,
        hull: 130, missiles: 60, objective: true,
        subsystems: {
          impellerFwd: 1, impellerAft: 0.75, sidewallPort: 0.7, sidewallStbd: 0.9, tubesPort: 0.7, tubesStbd: 0.7,
          energyPort: 1, energyStbd: 1, pdlc: 0.8, cm: 0.8, sensors: 1, ecm: 1,
        },
        desc: z('IDS Rigel, lehký křižník Velké armády. Klín má nahoře, střílny zavřené a na trupu čerstvou díru od vlastních.',
          'IDS Rigel, a light cruiser of the Grand Army. Her wedge is up, her ports are closed and there is a fresh hole in her from her own side.'),
      },
      bod('merch-freighter', 'Hyperlimit', -36_000_000, 5_000_000, z(
        'Bóje na hyperlimitu. Odtud se skáče domů, nebo do vyšetřovací vazby.',
        'A buoy on the hyper limit. From here you jump for home, or into custody.')),
      bod('probe', 'Díra v poli', -15_000_000, 2_000_000, z(
        'Bod, který poslal přeběhlík. Podle něj tu mezi minami chybí jedna plošina, protože na ni nezbyly peníze.',
        'The point the defector sent. According to him there is one mine missing here because the money ran out.')),
      bod('probe', 'Obchvat', -14_000_000, -15_000_000, z(
        'Jižní okraj minového pole. Dál než sem miny nesahají.', 'The southern edge of the minefield. The mines go no further than this.')),
      lovec('dd-cadiz', 'IDS Obediencia', 1_000_000, 60),
      lovec('dd-cadiz', 'IDS Fervor', 3_000_000, 36),
      lovec('dd-cadiz', 'IDS Consigna', -1_500_000, 28),
      mina(1, -19_500_000, 1_600_000, 1_300_000),
      ...PAS,
    ],
    objectives: [
      { id: 'obj-rigel', text: 'Doveď IDS Rigel k bóji na hyperlimitu', state: 'open' },
    ],
    triggers: [
      kdyz('uvod', [cas(10)],
        hlas('comms', 'Jeden utíká a tři ho honí, pane. Ten první vysílá na našem kmitočtu a slušně zdraví.',
          'One\'s running and three are chasing him, sir. The one in front is sending on our frequency and saying good morning.')),
      kdyz('hlasi-se-arriaga', [cas(30), bez(MRTEV)],
        hlas('rival', 'Kapitáne Rowane, tady Arriaga, IDS Rigel. Vím, že jste admirál, ale v zápisníku vás mám pod K.',
          'Captain Rowan, this is Arriaga, IDS Rigel. I know you are an admiral, but in my notebook you are filed under C.')),
      kdyz('hlasi-se-ortizova', [cas(30), flag(MRTEV)],
        hlas('ortizova', 'Tady Ortizová, bývalá komisařka. Arriaga je mrtvý, jeho zápisník mám já a jeho lidi taky.',
          'This is Ortiz, former commissar. Arriaga is dead; I have his notebook and I have his people.')),
      kdyz('strili-po-nem', [cas(70)],
        { kind: 'setSide', shipId: RIGEL, side: 'player' },
        { kind: 'setDoctrine', shipId: RIGEL, doctrine: 'player' },
        dej('kryjeme'),
        { kind: 'podSalvo', shipId: 6, targetId: RIGEL, count: 8 },
        hlas('tactical', 'Pronásledovatelé střílejí ostrými. Rigel: trup dvě třetiny, zadní prstenec tři čtvrtiny.',
          'The pursuers are firing live. Rigel: hull at two thirds, aft ring at three quarters.'),
        s.zprava('IDS Rigel se staví pod tvoje velení. Můžeš jí dávat rozkazy jako vlastní lodi.',
          'IDS Rigel places herself under your command. You can give her orders like one of your own.')),
      kdyz('mapa-arriaga', [cas(110), bez(MRTEV)],
        hlas('rival', 'Před vámi je minové pole, kladl jsem ho osobně. Má jednu díru a její polohu vám právě posílám.',
          'There is a minefield ahead of you; I laid it myself. It has one gap and I am sending you its position now.')),
      kdyz('mapa-ortizova', [cas(110), flag(MRTEV)],
        hlas('ortizova', 'Před vámi jsou miny, kladl je Arriaga a do zápisníku napsal, kde jedna chybí. Věřte jemu, když nemůžete mně.',
          'There are mines ahead, Arriaga laid them, and he wrote down where one is missing. Trust him if you cannot trust me.')),
      kdyz('r-soames-arriaga', [cas(150), bez(MRTEV)],
        rekni('soames', 'Naposledy nám ukazoval cestu u Tharsis, pane admirále. Půjčil si na to jméno mrtvé lodi.',
          'Last time he showed us the way it was at Tharsis, Admiral, sir. He borrowed a dead ship\'s name to do it.')),
      kdyz('r-soames-ortizova', [cas(150), flag(MRTEV)],
        rekni('soames', 'Komisařka a zápisník mrtvého chlapa. Proč by zrovna tohle měla být ta první pravda, co nám řeknou?',
          'A commissar and a dead man\'s notebook. Why should this be the first true thing they ever tell us?')),
      kdyz('r-xo', [cas(190)],
        rekni('xo', 'Díra ušetří čtvrt hodiny, obchvat jedno zklamání. Kurz obou lodí čekám od vás, admirále.',
          'The gap saves a quarter of an hour, the detour saves a disappointment. I am waiting for a course for both ships, Admiral.')),
      kdyz('r-reyes', [cas(240)],
        rekni('tactical', 'Na naší mapě díra není. Naše mapa je dva roky stará.', 'There is no gap on our chart. Our chart is two years old.')),
      kdyz('r-zastaven', [cas(320), flag('choice:m14:zastaven')],
        rekni('comms', 'Toho ozbrojeného v karanténě jsme taky zastavili bez výstřelu, pane. Jenom připomínám, že se to jednou povedlo.',
          'We stopped that armed one at the quarantine without a shot too, sir. I\'m just saying it has worked once.')),
      kdyz('r-znicen', [cas(320), flag('choice:m14:znicen')],
        rekni('comms', 'Toho ozbrojeného v karanténě jsme rozstříleli, pane. Já si doteďka říkám, co by nám byl řekl, kdyby to stihnul.',
          'We shot that armed one at the quarantine to bits, sir. I still wonder what he\'d have told us if he\'d had the time.')),
      kdyz('r-havel', [cas(420)],
        rekni('engineer', 'Ta jejich holka zpívá falešně, šéfe, já ji slyším až sem. Doveďte mi ji domů a já ji naučím noty.',
          'That girl of theirs is singing flat, skipper, I can hear her from here. Get her home and I\'ll teach her the notes.')),
      kdyz('r-prah', [cas(640), flag('kryjeme')],
        rekni('xo', 'Držte Auroru mezi Rigelem a těmi třemi. Hosta nenecháváme stát na prahu, ani když mu nevěříme.',
          'Keep Aurora between Rigel and those three. One does not leave a guest on the doorstep, even one we do not trust.')),
      kdyz('r-lindqvist', [flag('kryjeme'), bliz(AURORA, RIGEL, 2_500_000)],
        rekni('lindqvist', 'Poslala jsem jejich strojníkovi náš postup na zadní prstenec, admirále. Odepsal, že děkuje a že takhle slušný návod ještě neviděl.',
          'I have sent their engineer our procedure for the aft ring, Admiral. He wrote back to say thank you, he had never seen such a polite manual.')),

      // --- rozhodnutí: díra, nebo obchvat ---
      ...[AURORA, RIGEL].map((id, i) => kdyz(`u-diry-${i}`, [flag('kryjeme'), bez('obchvat'), bliz(id, DIRA, 2_600_000)], dej('dira'))),
      ...[AURORA, RIGEL].map((id, i) => kdyz(`u-obchvatu-${i}`, [flag('kryjeme'), bez('dira'), bliz(id, OBCHVAT, 4_000_000)], dej('obchvat'))),
      kdyz('dira-arriaga', [flag('dira'), bez(MRTEV)],
        hlas('rival', 'Teď rovně a pomalu nemusíte. Rozestupy jsem měřil dvakrát, protože napoprvé vyšly dobře.',
          'Straight ahead, and no need to go slowly. I measured the spacing twice, because the first time it came out right.')),
      kdyz('dira-ortizova', [flag('dira'), flag(MRTEV)],
        hlas('ortizova', 'Stojí tu poznámka: chybí jedna mina, hlášeno třikrát, bez odpovědi. To jsem tehdy měla vyřídit já.',
          'There is a remark here: one mine missing, reported three times, no reply. Dealing with that was my job.')),
      ...[AURORA, RIGEL].flatMap((id, i) => [
        kdyz(`nova-mina-arriaga-${i}`, [flag('dira'), bez('nova-mina'), bez(MRTEV), bliz(id, NOVA_MINA, 6_000_000)],
          dej('nova-mina'), { kind: 'revealClass', shipId: NOVA_MINA, text: z('Mina přímo za dírou!', 'A mine directly behind the gap!') },
          hlas('rival', 'Ta mina za dírou není moje, tu tam dali až po mně. Sestřelte ji, prosím, kazí mi výkres.',
            'That mine behind the gap is not mine; they put it there after I left. Do shoot it down, it is spoiling my drawing.')),
        kdyz(`nova-mina-ortizova-${i}`, [flag('dira'), bez('nova-mina'), flag(MRTEV), bliz(id, NOVA_MINA, 6_000_000)],
          dej('nova-mina'), { kind: 'revealClass', shipId: NOVA_MINA, text: z('Mina přímo za dírou!', 'A mine directly behind the gap!') },
          hlas('ortizova', 'Ta mina za dírou v zápisníku není. Položili ji minulý týden, nejspíš kvůli mně.',
            'That mine behind the gap is not in the notebook. They laid it last week, most likely on my account.')),
      ]),
      kdyz('obchvat-arriaga', [flag('obchvat'), bez(MRTEV)],
        hlas('rival', 'Letíte obloukem, rozumím. Na vašem místě bych nevěřil výkresu ani kreslíři.',
          'You are going the long way round; I understand. In your place I would trust neither the drawing nor the draughtsman.')),
      kdyz('obchvat-ortizova', [flag('obchvat'), flag(MRTEV)],
        hlas('ortizova', 'Nevěříte mi. Aspoň v něčem jsme dělali stejnou školu.', 'You do not trust me. At least we were trained alike in one respect.')),
      kdyz('druha-smecka', [flag('obchvat')],
        {
          kind: 'hyperArrival', delay: 420, flag: 'smecka',
          text: z('Hyperstopa u konce obchvatu: někdo tě tam čeká. Sedm minut.', 'Hyper footprint at the end of the detour: someone means to meet you there. Seven minutes.'),
          arrivalText: z('Torpédoborec přímo na trase obchvatu.', 'A destroyer right on the detour route.'),
          ships: [
            { id: 9201, classId: 'dd-cadiz', side: 'enemy', name: 'IDS Denuncia', pos: { x: -31_000_000, y: -7_000_000 }, vel: { x: 0, y: 0 }, doctrine: 'hunter', missiles: 32 },
          ],
        }),

      kdyz('vyhra-veril', [flag('dira'), bliz(RIGEL, BOJE, 6_000_000)],
        dej('veril'), splneno('obj-rigel'),
        s.vyhra('Rigel je za hyperlimitem. Prošel dírou, která na žádné avalonské mapě nebyla, a dorazil i s posádkou.',
          'Rigel is past the hyper limit. She came through a gap that was on no Avalonian chart, and brought her whole crew.')),
      kdyz('vyhra-neveril', [bez('dira'), flag('kryjeme'), bliz(RIGEL, BOJE, 6_000_000)],
        dej('neveril'), splneno('obj-rigel'),
        s.vyhra('Rigel je za hyperlimitem. Trvalo to déle a stálo víc, ale zápisník dorazil suchý.',
          'Rigel is past the hyper limit. It took longer and cost more, but the notebook arrived dry.')),
      kdyz('prohra-rigel', [znicena(RIGEL)],
        s.prohra('Rigel je pryč i se zápisníkem. Pronásledovatelé se otočili dřív, než dohořela.',
          'Rigel is gone and the notebook with her. The pursuers turned for home before she had finished burning.')),
      kdyz('prohra-aurora', [znicena(AURORA)],
        s.prohra('Aurora je pryč. Rigel vypnula klín a počkala si na své.', 'Aurora is gone. Rigel struck her wedge and waited for her own side.')),
    ],
  },
  uzel: { x: 45, y: 420, requires: 'mission25' },
  en: {
    title: 'The Defector',
    briefing:
      'The Imperial cruiser IDS Rigel wants to come over to your side, crew and all. Three of her own are at her heels, and a '
      + 'minefield lies between you and the hyper limit. The defector claims to know a GAP in it: the way through is short, if '
      + 'that is the truth. The DETOUR round the field is clear of mines but longer, and the pursuers know it. Rigel will take '
      + 'your orders once you decide to cover her. Bring her to the buoy on the hyper limit. Mines show up in time only on '
      + 'active sensors, and a salvo will deal with one.',
    objectives: { 'obj-rigel': 'Bring IDS Rigel to the buoy on the hyper limit' },
  },
  pribeh: {
    cs: {
      prolog:
        'Rukopis poznal Okafor. Četl ho po Cádizu ve spisech tak dlouho, až se mu to drobné písmo začalo zdát. Stránka ze '
        + 'zápisníku kapitána Arriagy, souřadnice, datum. Rozvědka tvrdí, že je to past, a uvádí tři důvody. Halvorsen '
        + 'tvrdí, že je to pravda, a uvádí jeden: v pasti by rozvědka nic nenašla. Tvoje Aurora čeká na místě o hodinu dřív '
        + 'a s vypnutými světly. Mezi ní a cestou domů někdo rozložil miny. Podle úhledných rozestupů na nich záleželo někomu, '
        + 'kdo si práci po sobě kontroluje.',
      epilog:
        'V zápisníku je obrana Dorady stránku po stránce: miny, pevnosti, střídání hlídek a na okraji poznámky, komu ta čísla '
        + 'pisatel hlásil a kdo mu neodpověděl. Taky je tam jedna věta podtržená dvakrát. Junta stahuje všechny lodě, které '
        + 'ještě létají, k soustavě Vigilia, na jediný úzký průchod mezi tebou a hlavním městem. Je jich pětadvacet. Tolik jich '
        + 'má i Avalon, když se připočítá Kaledon a nikdo neonemocní.',
      epilogLose:
        'Doradské noviny přinesly krátkou zprávu o zrádci, který neuposlechl výzvu. O zápisníku v ní nebylo nic, takže ho nejspíš hledají taky.',
    },
    en: {
      prolog:
        'It was Okafor who knew the handwriting. After Cádiz he had read it in the files for so long that he began to dream in '
        + 'it. A page from the notebook of Captain Arriaga, coordinates, a date. Intelligence says it is a trap and offers three '
        + 'reasons. Halvorsen says it is genuine and offers one: if it were a trap, intelligence would not have noticed. Your '
        + 'Aurora is waiting on the spot an hour early with her lights off. Between her and the way home somebody has laid mines. '
        + 'To judge by the tidy spacing, they mattered to someone who checks his own work.',
      epilog:
        'The notebook holds the defences of Dorada page by page: mines, fortresses, the rota of the pickets, and in the margins '
        + 'the names of the people to whom the writer reported these figures and who never answered. It also has one sentence '
        + 'underlined twice. The junta is pulling every ship that still flies back to the Vigilia system, the only narrow way '
        + 'between you and the capital. There are twenty-five of them. Avalon has as many, if you count Caledon and nobody falls ill.',
      epilogLose:
        'The Doradan papers carried a short item about a traitor who failed to answer a challenge. It said nothing about a notebook, '
        + 'so they are probably looking for it too.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm26-arriaga', when: { outcome: 'win', notChoice: MRTEV.slice(7) },
        place: t('Aurora, velitelská kajuta. Na stole leží zápisník.', 'Aurora, the captain\'s cabin. There is a notebook on the table.'),
        lines: [
          r('rival', 'Strany jedna až sto dvanáct jsou stížnosti na zásobování, ty přeskočte. Dorada začíná na sto třináctce.',
            'Pages one to a hundred and twelve are complaints about supplies; skip those. Dorada begins on a hundred and thirteen.'),
          r('tactical', 'Miny, pevnosti, střídání hlídek. S naším průzkumem to sedí na tři desetinná místa.',
            'Mines, fortresses, picket rota. It agrees with our own survey to three decimal places.'),
          r('rival', 'Na čtvrtém jste měli chybu vy. Připsal jsem vám ji na okraj.', 'The fourth was your mistake. I noted it in the margin for you.'),
          r('soames', 'Vytrvalá. Tu máte zapsanou taky?', 'Vytrvalá. Have you got her written down as well?'),
          r('rival', 'Strana čtyřicet, praporčíku. Celá posádka jménem, opsal jsem ji, než jsem si to jméno půjčil.',
            'Page forty, Ensign. The whole crew by name; I copied them out before I borrowed hers.'),
          r('xo', 'Posaďte se, Soamesi. Kapitán Arriaga vám ji přečte a vy řeknete, kdy má přestat.',
            'Sit down, Soames. Captain Arriaga will read it to you, and you will say when he is to stop.'),
          r('rival', 'Proletěl jste dírou, kapitáne Rowane. Hlásil jsem ji třikrát a vy jste první, kdo tu zprávu použil.',
            'You flew through the gap, Captain Rowan. I reported it three times and you are the first person to make use of the report.', { flag: 'veril' }),
          r('rival', 'Obletěl jste mě obloukem, kapitáne Rowane. Zapsal jsem si to a na vašem místě bych udělal totéž.',
            'You went the long way round me, Captain Rowan. I have made a note of it, and in your place I would have done the same.', { notFlag: 'veril' }),
        ],
      },
      {
        id: 'm26-ortizova', when: { outcome: 'win' },
        place: t('Aurora, velitelská kajuta. Zápisník leží na stole zavřený.', 'Aurora, the captain\'s cabin. The notebook lies closed on the table.'),
        lines: [
          r('ortizova', 'Četla jsem ho kvůli chybám. Našla jsem jich devět a všechny byly moje.',
            'I read it to find his mistakes. I found nine, and all of them were mine.'),
          r('tactical', 'Miny, pevnosti, střídání hlídek Dorady. Poslední strana je Cádiz.', 'Mines, fortresses, the picket rota at Dorada. The last page is Cádiz.'),
          r('comms', 'Tu znám. Vysílal ji až do konce a já ji tehdy zapsal taky.', 'I know that one. He was sending it right to the end, and I took it down as well.'),
          r('soames', 'Proč jste s tím neodletěla dřív?', 'Why didn\'t you leave with it sooner?'),
          r('ortizova', 'Protože mi trvalo sedm let, než jsem ho dočetla bez tužky v ruce.', 'Because it took me seven years to get through it without a pencil in my hand.'),
          r('ortizova', 'Proletěli jste dírou, kterou našel on. Poděkoval by vám, mně to ještě nejde.',
            'You flew through the gap he found. He would have thanked you; I have not got the hang of it yet.', { flag: 'veril' }),
          r('ortizova', 'Obletěli jste nás. Na vašem místě bych si taky nevěřila a napsala bych o tom zprávu.',
            'You went round us. In your place I would not have trusted me either, and I would have written a report about it.', { notFlag: 'veril' }),
          r('xo', 'Kajuta vedle je volná, paní Ortizová. Klíč je zevnitř.', 'The cabin next door is free, Ms Ortiz. The key is on the inside.'),
        ],
      },
      {
        id: 'm26-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Rigel říkala, že se drží za námi, pane. Říkala to ještě, když už se nedržela.',
            'Rigel said she was right behind us, sir. She was still saying it when she wasn\'t.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  outcomes: [{
    id: 'm26',
    options: [
      { id: 'veril', when: { flag: 'veril' }, trust: { comms: 1, xo: 1 } },
      { id: 'neveril', when: {}, trust: { tactical: 1 } },
    ],
  }],
  skore: { par: 5_500, mult: 1.9, maxCilu: 1 },
}
