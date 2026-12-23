/**
 * Mise 15: „Hřbitov u Tharsis" (těžký křižník mezi vraky eskadry z mise 6).
 * Odposlechová stanice se tváří jako vrak a stojí vedle Vytrvalé. Dvě řešení:
 *   - prohlížet vraky zblízka (po dvou poradí Soames) a najít ji včas,
 *   - počkat na kurýra, který k ní pro záznamy doletí, a sledovat ho.
 * Kurýr se záznamy nesmí odletět.
 *
 * Id lodí: 1 = ANS Hradba, 2 = vrak Naděje, 3 = vrak Vytrvalé, 4 = vrak
 * Svornosti, 5 = vrak IDS Mizar, 6 = vrak Odvahy, 7 = stanice; za běhu
 * 9001 = kurýr Lechuza, 9002 = torpédoborec Comadreja.
 */
import type { Scenario } from '../../sim/types'
import type { Scene } from '../posadka/typy'
import { r, t } from '../posadka/pomucky'
import { bliz, cas, dal, flag, kdyz, nastav, neni, vyrazen, zapisnik, znicena, type Lod } from './dejstvi3.pomucky'
import type { BalikMise } from './typy'
import { BASTION } from './varianty'

const HRADBA = 1
const VYTRVALA = 3
const STANICE = 7
const KURYR = 9001
const DOPROVOD = 9002
const VRAKY = [2, 4, 5, 6]
const SKRYS = { x: 35_600_000, y: -8_500_000 }

const { texty, x, rekne, rec, zprava, vyhra, prohra } = zapisnik()

const vrak = (name: string, classId: string, px: number, py: number, cs: string, en: string): Lod => ({
  classId, side: 'neutral', name, doctrine: 'wreck',
  pos: { x: px, y: py }, vel: { x: 0, y: 0 }, echo: { classId }, desc: x(cs, en),
})

/** scéna po výhře; loď podle toho, jestli Bastion přežil misi 9 */
const prstenec = (bastion: boolean): Scene => ({
  id: bastion ? 'm15-prstenec-bastion' : 'm15-prstenec',
  when: bastion ? { outcome: 'win', choice: 'm09b:zije' } : { outcome: 'win' },
  place: bastion
    ? t('Bastion, zadní prstenec, po službě. Nechali pootevřeno a ty stojíš na chodbě.', 'Bastion, the aft ring, off watch. They left the hatch ajar and you are standing in the passage.')
    : t('Hradba, zadní prstenec, po službě. Nechali pootevřeno a ty stojíš na chodbě.', 'Hradba, the aft ring, off watch. They left the hatch ajar and you are standing in the passage.'),
  lines: [
    bastion
      ? r('engineer', 'Sedněte si, pane Soamesi. Je to náš starej prstenec, Křižovatku ustál a stojí to na něm napsaný.',
        'Sit down, Mr Soames. It\'s our old ring, it stood the Junction and you can read it on her.')
      : r('engineer', 'Sedněte si, pane Soamesi. Je to stejnej prstenec jako na Bastionu, má jenom jiný číslo.',
        'Sit down, Mr Soames. It\'s the same ring as on Bastion, only the number\'s different.'),
    r('soames', 'Na desce v Akademii jsou čtyři jména. Dneska jste řekl tři a podíval se na mě a já od Krakena čekám, kdy to ze sebe dostanete.',
      'There are four names on the plaque at the Academy. Today you said three and looked at me, and I\'ve been waiting since Kraken for you to get it out.'),
    r('engineer', 'To ráno stál váš brácha přesně tam, co teď sedíte, jenom na jiný lodi, a ptal se, jestli ta spojka vydrží. Já jí poklepal na bok a řek, že vydrží, a na měřák jsem se nepodíval.',
      'That morning your brother stood right where you\'re sitting, only one ship over, and asked me if that coupling would hold. I gave her a pat and told him she\'d hold, and I never looked at the gauge.'),
    r('soames', 'Co na něm bylo?', 'What did it say?'),
    r('engineer', 'Když jsem tam pak vlez, byl roztavenej. Měl jsem na to deset minut a většinu z nich jsem koukal na ten měřák.',
      'By the time I crawled in there it had melted. I had ten minutes, and I spent most of them looking at that gauge.', { choice: 'm06:jdi' }),
    r('engineer', 'To už se nedozvím. Dovnitř se pak nesmělo a prstenec šel do šrotu i s měřákem.',
      'I\'ll never know. Nobody was let in there afterwards, and the ring went for scrap with the gauge still in it.', { notChoice: 'm06:jdi' }),
    r('soames', 'Večer předtím nám psal. Že má šéfa, co mluví na stroje, a že vedle něj nemá strach. Máma to má na ledničce.',
      'He wrote to us the night before. That he had a chief who talks to the machines, and that he wasn\'t scared next to him. Mum\'s got it on the fridge.'),
    r('engineer', 'Jemu jsem tykal. U vás mi to nejde přes pusu.', 'Him I called by his first name. Yours won\'t come out.'),
    r('soames', 'Tak mi vykejte dál. Dneska vám to neodpustím, ale v šest mám službu a vy mě naučíte ten měřák číst.',
      'Then go on calling me Mr Soames. I\'m not forgiving you today, but I\'m on watch at six and you\'re going to teach me to read that gauge.'),
  ],
})

const scenario: Scenario = {
  id: 'mission15',
  title: 'Hřbitov u Tharsis',
  briefing:
    'Mezi vraky u Tharsis poslouchá imperiální stanice celou hranici. Tváří se jako jeden z nich. Máš těžký křižník '
    + 'ANS Hradba a čas, než si pro záznamy přiletí kurýr.\n\n'
    + 'Zdálky vypadá každý vrak jako loď. Proleť kolem nich na 1,5 mil. km a uvidíš, co jsou zač. Stanice se prozradí '
    + 'až pod milion, s aktivními senzory pod dva, jenže podle nich pak líp zaměří ona tebe.\n\n'
    + 'Kurýr ti cestu ke stanici ukáže sám. Pak ho ale musíš dohnat dřív, než se záznamy odletí.',
  seed: 42712015,
  ambient: '#1c1226',
  decor: [
    { kind: 'asteroids', center: { x: 29_000_000, y: 0 }, radius: 17_000_000, count: 160, seed: 15 },
  ],
  ships: [
    {
      classId: 'ca-bastion', side: 'player', name: 'ANS Hradba', doctrine: 'player',
      pos: { x: 0, y: 0 }, vel: { x: 1_500, y: 0 },
    },
    vrak('ANS Naděje', 'ca-bastion', 15_000_000, 3_000_000,
      'Vrak těžkého křižníku. Na boku je pořád čitelné číslo a pod ním čísi kresba koně.',
      'The wreck of a heavy cruiser. The hull number is still legible, and under it somebody\'s drawing of a horse.'),
    vrak('ANS Vytrvalá', 'cl-sokol', 35_000_000, -9_000_000,
      'Vrak lehkého křižníku. Její poslední zpráva skončila uprostřed slova.',
      'The wreck of a light cruiser. Her last message ended in the middle of a word.'),
    vrak('ANS Svornost', 'dd-vichr', 28_000_000, 11_000_000,
      'Vrak torpédoborce. Obě poloviny drží pohromadě jediný kabel.',
      'The wreck of a destroyer. The two halves are held together by a single cable.'),
    vrak('Imperiální vrak', 'ca-burgos', 42_000_000, 4_000_000,
      'Vrak imperiálního křižníku. V tiskových zprávách z Tharsis o něm nic není.',
      'The wreck of an Imperial cruiser. The press releases about Tharsis do not mention it.'),
    vrak('ANS Odvaha', 'dd-vichr', 24_000_000, -4_500_000,
      'Vrak torpédoborce. Záchranné čluny jsou všechny na svých místech.',
      'The wreck of a destroyer. The lifeboats are all still in their cradles.'),
    {
      classId: 'station-zeta', side: 'enemy', name: 'Odposlech', doctrine: 'buoy',
      pos: { ...SKRYS }, vel: { x: 0, y: 0 }, throttle: 0,
      echo: { classId: 'cl-sokol', revealRange: 1_000_000, detectRange: 7_000_000 },
      hull: 320, missiles: 70, cms: 120, decoys: 2,
      subsystems: {
        impellerFwd: 1, impellerAft: 1, sidewallPort: 0.6, sidewallStbd: 0.6, tubesPort: 0.7, tubesStbd: 0.7,
        energyPort: 0.4, energyStbd: 0.4, pdlc: 0.4, cm: 0.4, sensors: 1, ecm: 0.6,
      },
    },
  ],
  objectives: [
    { id: 'obj-stanice', text: 'Najdi odposlechovou stanici a znič ji', state: 'open' },
    { id: 'obj-zaznamy', text: 'Nedovol, aby záznamy opustily Tharsis', state: 'open' },
  ],
  triggers: [
    rec('trg-pet', [cas(15)],
      ['tactical', 'Pět vraků. Čtyři naše.', 'Five wrecks. Four of them ours.']),
    rec('trg-navod', [cas(45)],
      ['xo', 'Jeden z nich není mrtvý, admirále. Prohlížejte je zblízka a senzory nechte pasivní, ať nás nezaměří dřív než my ji.',
        'One of them is not dead, Admiral. Look at them up close and keep your sensors passive, or she will have us before we have her.']),
    rec('trg-piska', [cas(150)],
      ['comms', 'Na tísňovém kanálu tu pořád něco píská, pane. Po pěti letech, nějaká baterie, které nikdo neřekl, že může přestat.',
        'Something\'s still beeping on the distress channel, sir. After five years, some battery nobody ever told it could stop.']),
    rec('trg-m13-posta', [cas(420), flag('choice:m13:posta')],
      ['comms', 'Ten kluk od zubu dostal z Almadénu dopis, pane, propašovali ho přes tři lodě. Táta mu za zub slíbil dva kredity, až ho pustí domů.',
        'The tooth boy got a letter from Almadén, sir, they smuggled it out over three ships. His dad\'s promised him two credits for the tooth, as soon as they let him come home.']),
    rec('trg-m13-nalehko', [cas(420), flag('choice:m13:nalehko')],
      ['comms', 'Těch devět pytlů pořád leží na mole, pane. Chodím si pro kafe druhou stranou.',
        'Those nine sacks are still on the pier, sir. I go the other way round to get my coffee.']),
    rec('trg-m14-zastaven', [cas(300), flag('choice:m14:zastaven')],
      ['tactical', 'Kapitán Kolchidy vypověděl: kurýr sem létá pro záznamy každých pět dní. Další přiletí asi za hodinu a půl.',
        'Kolchida\'s captain has testified: a courier comes for the recordings every five days. The next is due in about an hour and a half.']),
    rec('trg-m14-znicen', [cas(300), flag('choice:m14:znicen')],
      ['xo', 'Na Kolchidě věděli, kdy si pro záznamy někdo přiletí. My to nevíme, admirále.',
        'Aboard Kolchida they knew when somebody comes for the recordings. We do not, Admiral.']),

    // vraky
    rec('trg-vrak-2', [flag('echo:2')],
      ['xo', 'Naděje, kapitán Dahl. Z taktiky ode mě dostal dvojku a celý rok mě kvůli ní nezdravil.',
        'Naděje, Captain Dahl. I gave him a B in tactics and he did not greet me for a year over it.']),
    rec('trg-vrak-4', [flag('echo:4')],
      ['comms', 'Svornost. S jejich spojařem jsem hrál po služební lince šachy, pane, a on byl na tahu.',
        'Svornost. I used to play chess with their comms officer over the duty line, sir, and it was his move.']),
    rec('trg-vrak-5', [flag('echo:5')],
      ['soames', 'Tohle je jejich loď. Proč si pro ni nepřiletěli?', 'This one\'s theirs. Why did they never come for her?'],
      ['xo', 'Museli by přiznat, že tu byli.', 'They would have had to admit they were here.']),
    rec('trg-vrak-6', [flag('echo:6')],
      ['tactical', 'Odvaha. To číslo znám a neřeknu ho.', 'Odvaha. I know the number and I am not saying it.']),
    // Havel čte jména
    ...[2, 4, 5, 6].map(id => kdyz(`trg-prvni-${id}`, [flag(`echo:${id}`)], nastav('prvni-vrak'))),
    kdyz('trg-prvni-blizko', [bliz(HRADBA, VYTRVALA, 10_000_000)], nastav('prvni-vrak')),
    rec('trg-jmena', [flag('prvni-vrak')],
      ['engineer', 'Tady někde jsme je pustili ven, šéfe, za jízdy, na zastavení nebyl čas. Brandt, Ilić, Vokounová.',
        'Somewhere round here we let them out, skipper, under way, there was no time to stop. Brandt, Ilić, Vokounová.'],
      ['soames', 'To jsou tři, pane Havle.', 'That\'s three, Mr Havel.'],
      ['engineer', 'Jsou.', 'It is.']),
    // nápověda po dvou prohlédnutých vracích
    ...VRAKY.flatMap((a, i) => VRAKY.slice(i + 1).map(b =>
      kdyz(`trg-dva-${a}-${b}`, [flag(`echo:${a}`), flag(`echo:${b}`)], nastav('dva-vraky')))),
    rec('trg-tepla', [flag('dva-vraky'), neni('echo:7')],
      ['soames', 'Vraky jsou pět let studené. Vytrvalá je o čtyři stupně teplejší než ostatní, proč?',
        'Wrecks have been cold for five years. Vytrvalá is four degrees warmer than the rest, why?'],
      ['comms', 'Vytrvalou jsem tehdy ztratil uprostřed slova, pane. Jestli se za ní někdo schovává, tak mu to slovo rád dořeknu.',
        'I lost Vytrvalá in the middle of a word back then, sir. If somebody\'s hiding behind her, I\'d be glad to finish that word for him.']),
    kdyz('trg-tepla-cil', [flag('dva-vraky'), neni('echo:7')],
      zprava('Vytrvalá vyzařuje teplo. Prohlédni si ji zblízka.', 'Vytrvalá is giving off heat. Take a close look at her.')),

    // stanice odhalena
    kdyz('trg-odhalena', [flag('echo:7')],
      { kind: 'setDoctrine', shipId: STANICE, doctrine: 'hunter' }, { kind: 'revealClass', shipId: STANICE },
      rekne('enemy-captain', '„Zde meteorologická stanice Doradského impéria. Důrazně protestujeme, měříme tu počasí.“',
        '"This is a weather station of the Dorado Empire. We protest in the strongest terms; we are measuring the weather."')),
    rec('trg-sachty', [flag('echo:7'), cas(1)],
      ['lindqvist', 'Šachty jsou nabité, admirále. Poprosila jsem je, ať netrefí nic, co už jednou umřelo.',
        'Tubes are loaded, Admiral. I\'ve asked them please not to hit anything that has died once already.']),

    // zvrat: kurýr si letí pro záznamy
    kdyz('trg-kuryr', [cas(5_400), neni('out-7')], {
      kind: 'hyperArrival', delay: 240, flag: 'kuryr-tu',
      text: x('Hyperstopa. Někdo si letí pro záznamy.', 'Hyper footprint. Somebody is coming for the recordings.'),
      arrivalText: x('Kurýr a torpédoborec. Kurýr míří přímo ke stanici.', 'A courier and a destroyer. The courier is heading straight for the station.'),
      ships: [
        {
          id: KURYR, classId: 'disp-courier', side: 'enemy', name: 'IDS Lechuza', doctrine: 'freighter',
          pos: { x: 74_000_000, y: -24_000_000 }, vel: { x: -500, y: 200 }, objective: true, throttle: 0.7,
          nav: { kind: 'course', dest: { ...SKRYS }, arriveAtRest: true },
        },
        {
          id: DOPROVOD, classId: 'dd-cadiz', side: 'enemy', name: 'IDS Comadreja', doctrine: 'hunter',
          pos: { x: 73_000_000, y: -22_000_000 }, vel: { x: -500, y: 200 },
        },
      ],
    }),
    rec('trg-kuryr-xo', [flag('kuryr-tu'), neni('echo:7')],
      ['xo', 'Buď stanici najdeme před ním, admirále, nebo ji on najde za nás.', 'Either we find the station before he does, Admiral, or he finds it for us.']),
    kdyz('trg-predano', [flag('kuryr-tu'), neni('out-7'), bliz(KURYR, STANICE, 1_200_000)],
      nastav('predano'), nastav('runner-fleeing'), { kind: 'setDoctrine', shipId: KURYR, doctrine: 'runner' },
      zprava('Kurýr má záznamy a prchá. Nesmí odletět!', 'The courier has the recordings and is running. He must not get away!'),
      rekne('tactical', 'Kurýr zrychluje, pět set šedesát gé. My čtyři sta devadesát.', 'Courier accelerating, five hundred and sixty gees. We have four hundred and ninety.')),
    kdyz('trg-odletel', [flag('predano'), dal(KURYR, STANICE, 60_000_000)],
      { kind: 'objectiveFail', objectiveId: 'obj-zaznamy' },
      prohra('Kurýr skočil i se záznamy. Impérium ví, co víme my, a ví to o den dřív.', 'The courier has jumped with the recordings. The Empire knows what we know, and has known it a day longer.')),

    ...vyrazen(STANICE), ...vyrazen(KURYR),
    rec('trg-slovo', [flag('out-7')],
      ['comms', 'Stanice mlčí, pane. A ta baterka na tísňovém kanálu taky, zrovna teď.', 'The station\'s silent, sir. And so\'s that battery on the distress channel, just this moment.']),
    kdyz('trg-obj-stanice', [flag('out-7')], { kind: 'objectiveComplete', objectiveId: 'obj-stanice' }),
    kdyz('trg-win-vcas', [flag('out-7'), neni('predano')],
      { kind: 'objectiveComplete', objectiveId: 'obj-zaznamy' },
      vyhra('Stanice je zničená a záznamy zůstaly tady. Mezi vraky je zase ticho.', 'The station is destroyed and the recordings stayed here. It is quiet among the wrecks again.')),
    kdyz('trg-win-kuryr', [flag('out-7'), flag('predano'), flag(`out-${KURYR}`)],
      { kind: 'objectiveComplete', objectiveId: 'obj-zaznamy' },
      vyhra('Stanice i kurýr jsou vyřízení. Záznamy z Tharsis si poslechneme my.', 'The station and the courier are both dealt with. We shall be the ones listening to the Tharsis recordings.')),
    kdyz('trg-lose-hradba', [neni(BASTION), znicena(HRADBA)],
      prohra('Hradba zůstala mezi ostatními. Zdálky vypadá jako loď.', 'Hradba has stayed among the others. From a distance she looks like a ship.')),
    kdyz('trg-lose-bastion', [flag(BASTION), znicena(HRADBA)],
      prohra('Bastion zůstal mezi ostatními. Zdálky vypadá jako loď.', 'Bastion has stayed among the others. From a distance she looks like a ship.')),
    kdyz('trg-lose-cas', [cas(30_000)],
      prohra('Stanice odvysílala všechno, co za pět let slyšela. Najít ji teď už nemá cenu.', 'The station has transmitted everything it heard in five years. There is no point in finding it now.')),
  ],
}

export const mise15: BalikMise = {
  scenario,
  uzel: { x: 680, y: 300, requires: 'mission14' },
  texty,
  en: {
    title: 'The Graveyard at Tharsis',
    briefing:
      'Among the wrecks at Tharsis an Imperial station is listening to the entire border. It is passing itself off as one of them. '
      + 'You have the heavy cruiser ANS Hradba and as much time as it takes a courier to come for the recordings.\n\n'
      + 'From a distance every wreck looks like a ship. Fly past within 1.5 million km and you will see what it is. The station '
      + 'gives itself away only under one million, or under two with active sensors, but those also give it a better fix on you.\n\n'
      + 'The courier will show you the way himself. Then you have to catch him before he gets away with the recordings.',
    objectives: {
      'obj-stanice': 'Find the listening station and destroy it',
      'obj-zaznamy': 'Do not let the recordings leave Tharsis',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'K Tharsis se nelétá. Na mapách je kolem něj přerušovaná čára a slovo pietní, které tam napsal někdo z kanceláře. '
        + 'Ty víš přesně, kde co leží, protože jsi odtamtud odlétal poslední. Teď se vracíš s Hradbou, sesterskou lodí Bastionu, '
        + 'a tvoje posádka je tišší než obvykle. Havel si dnes ráno vzal kravatu. Nikdo se ho na ni nezeptal.',
      epilog:
        'V paměti stanice je pět let cizích hovorů a jeden rozkaz, starý tři dny. Cvičení u Almadénu skončí ostrou částí: eskadra '
        + 'překročí demarkační čáru a bude čekat, až někdo z Avalonu vystřelí první. Kamery jsou objednané. Datum je pozítří. '
        + 'Admiralita ti dává bitevní křižník, který podle smlouvy v pásmu nesmí být, a prosí tě, abys s ním nic nedělal.',
      epilogLose:
        'Mezi vraky u Tharsis je o jednu loď víc, nebo o jedno tajemství míň. V Paláci si pouštějí nahrávky z avalonských můstků '
        + 'a u Almadénu se staví tribuna pro novináře.',
    },
    en: {
      prolog:
        'Nobody flies to Tharsis. On the charts there is a dashed line around it and the word memorial, put there by somebody in an '
        + 'office. You know exactly where everything lies, because you were the last to leave. Now you are going back with Hradba, '
        + 'Bastion\'s sister ship, and your crew is quieter than usual. Havel put on a tie this morning. Nobody asked him about it.',
      epilog:
        'The station\'s memory holds five years of other people\'s conversations and one order, three days old. The exercise at '
        + 'Almadén will end with a live phase: a squadron will cross the demarcation line and wait for somebody from Avalon to fire '
        + 'first. The cameras have been booked. The date is the day after tomorrow. The Admiralty is giving you a battlecruiser that '
        + 'the treaty does not allow in the zone, and asks you kindly to do nothing with it.',
      epilogLose:
        'There is one more ship among the wrecks at Tharsis, or one secret fewer. In the Palace they are playing recordings from '
        + 'Avalonian bridges, and at Almadén a stand for the press is going up.',
    },
  },
  scenes: {
    after: [
      prstenec(true),
      prstenec(false),
      {
        id: 'm15-prohra', when: { outcome: 'lose' },
        place: t('Tharsis', 'Tharsis'),
        lines: [
          r('comms', 'Ta baterka na tísňovém kanálu pořád píská, pane.', 'That battery on the distress channel is still beeping, sir.'),
          r('xo', 'Podruhé odsud tak neodletím. Znovu, admirále, od začátku.', 'I will not leave here like this a second time. Again, Admiral, from the top.'),
        ],
      },
    ],
  },
  skore: { par: 11_000, mult: 1.6, maxCilu: 2 },
}
