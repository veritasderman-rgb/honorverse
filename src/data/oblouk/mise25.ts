/**
 * Mise 25 „Souboj admirálů": Vladař proti Queipovu Caudillu, jedna na jednu.
 * Nápad: škola vzdálenosti. Zdálky sype on (víc šachet, ohlášené plošiny),
 * zblízka jsme lepší my; tah stojí štíty. Když mu trup klesne pod dvě třetiny,
 * Queipo se zlomí a utíká a za čtvrt hodiny přiletí jeho krytí. Do té doby ho
 * lze nechat jít, dobít, nebo vyzvat ke kapitulaci. Queipo sám vždycky ujde.
 *
 * Id: 1 Vladař, 2 Caudillo, 3 bóje na jeho straně, 4 planeta, 9101–9103 krytí.
 */
import { r, t } from '../posadka/pomucky'
import type { BalikMise } from './typy'
import {
  bez, bliz, bod, cas, dej, doktrina, flag, kdyz, slovnik, splneno, trupPod, vzdala, znicena,
} from './pomucky5'

const VLADAR = 1
const CAUDILLO = 2

const s = slovnik()
const { z, rekni, hlas } = s

export const mise25: BalikMise = {
  scenario: {
    id: 'mission25',
    title: 'Souboj admirálů',
    briefing:
      'Generál-komodor Queipo tě v novinách vyzval na souboj a Admiralita ho přijala: dokud se bude '
      + 'předvádět on, projdou Pomezím transporty. ANS Vladař proti IDS Caudillo, nikdo další. '
      + 'Zdálky má výhodu on, sype o dvě rakety na salvu víc a něco si nechává v záloze. Pod půl milionu '
      + 'kilometrů rozhodují grasery a tam jsi silnější ty. Přibližuj se s mírou: každé procento tahu '
      + 'nad šedesát platíš bočním štítem. Rozbij Caudillu trup pod dvě třetiny a Queipo couvne.',
    seed: 25_042_902,
    ambient: '#2b1a08',
    hyperlimit: { kind: 'lineX', x: 60_000_000 },
    ships: [
      { classId: 'dn-vladar', side: 'player', name: 'ANS Vladař', pos: { x: -8_000_000, y: 0 }, vel: { x: 1_200, y: 0 }, doctrine: 'player', pods: 3, activeSensors: true },
      {
        classId: 'dn-ural', side: 'enemy', name: 'IDS Caudillo', pos: { x: 8_000_000, y: 1_500_000 }, vel: { x: -1_200, y: 0 },
        doctrine: 'hunter', throttle: 0.6, activeSensors: true, cms: 800, objective: true,
      },
      bod('merch-freighter', 'Hyperlimit', 60_000_000, 0, z(
        'Bóje na doradské straně soustavy. Queipův tiskový mluvčí si ji vybral kvůli výhledu.',
        'A buoy on the Doradan side of the system. Queipo\'s press officer picked it for the view.')),
      bod('planet', 'Talavera', 4_000_000, -15_000_000, z(
        'Talavera, neutrální plynný obr. Fotografové obou stran si tu pronajali tentýž měsíc.',
        'Talavera, a neutral gas giant. The photographers of both sides have rented the same moon.')),
    ],
    objectives: [
      { id: 'obj-souboj', text: 'Rozbij Caudillu trup pod dvě třetiny a donuť Queipa couvnout', state: 'open' },
    ],
    triggers: [
      kdyz('uvod', [cas(12)],
        hlas('queipo', '„Generál-komodor Queipo vítá admirála Rowana na poli cti. Kamery jsou připraveny a generál-komodor rovněž.“',
          '“General-Commodore Queipo welcomes Admiral Rowan to the field of honour. The cameras are ready, and so is the General-Commodore.”')),
      kdyz('r-pozvanka', [cas(45)],
        rekni('xo', 'V pozvánce stojí jedna loď proti jedné. Přečtěte si ji ještě jednou, admirále, slovo loď tam má poznámku pod čarou.',
          'The invitation says one ship against one. Read it again, Admiral; there is a footnote on the word ship.')),
      kdyz('r-cisla', [cas(100)],
        rekni('tactical', 'Caudillo: šestnáct šachet na bok, my čtrnáct. Pod půl milionu kilometrů máme silnější grasery.',
          'Caudillo: sixteen tubes a side to our fourteen. Inside half a million kilometres our grasers are heavier.')),
      kdyz('r-proc', [cas(180)],
        rekni('soames', 'Proč o sobě mluví, jako by u toho nebyl?', 'Why does he talk about himself as if he weren\'t there?'),
        rekni('comms', 'Protože až to prohraje, tak u toho nebyl.', 'Because when he loses it, he won\'t have been.')),
      kdyz('r-vysilat', [cas(260), flag('choice:m16:vysilat')],
        hlas('queipo', '„U Almadénu jste si pustil vlastní přenos, admirále, a generál-komodora to mrzelo. Dnes stojí jeho kamera blíž.“',
          '“At Almadén you ran a broadcast of your own, Admiral, and the General-Commodore was hurt. Today his camera is nearer.”')),
      kdyz('r-mlcet', [cas(260), flag('choice:m16:mlcet')],
        hlas('queipo', '„U Almadénu jste mlčel, admirále, a tak váš text napsal generál-komodor. Slušel vám.“',
          '“At Almadén you kept silent, Admiral, so the General-Commodore wrote your lines. They suited you.”')),
      kdyz('r-varovat', [cas(420), flag('choice:m23:varovat')],
        hlas('queipo', '„U Sevilly jste varoval doky a generál-komodor vám děkuje. Stihl díky tomu odvézt svůj kabát.“',
          '“At Sevilla you warned the docks, and the General-Commodore thanks you. It gave him time to fetch his overcoat.”')),
      kdyz('r-bezvarovani', [cas(420), flag('choice:m23:bezvarovani')],
        hlas('queipo', '„V sevillských docích zůstali dělníci, admirále. Generál-komodor dnes večer přečte jejich jména, zítra ta vaše.“',
          '“There were workers left in the docks at Sevilla, Admiral. Tonight the General-Commodore will read out their names, tomorrow yours.”')),

      // plošiny, které si poctivě ohlásil
      kdyz('plosiny', [bliz(VLADAR, CAUDILLO, 5_000_000)],
        { kind: 'podSalvo', shipId: CAUDILLO, targetId: VLADAR, count: 40 },
        hlas('tactical', 'Čtyřicet raket z plošin. Ohlásil je včera v tiskové zprávě, strana čtyři.',
          'Forty missiles off pods. He announced them yesterday in a press release, page four.'),
        rekni('comms', 'Já to četl, pane. Myslel jsem, že je to básnický obrat.', 'I read that, sir. I thought it was a figure of speech.')),
      kdyz('r-kuze', [bliz(VLADAR, CAUDILLO, 3_000_000)],
        rekni('engineer', 'Odtud už je to jenom o tom, kdo má tlustší kůži, šéfe. Naše holka má, přeměřil jsem ji včera i dneska.',
          'From here it\'s just who\'s got the thicker hide, skipper. Our girl has, I measured her yesterday and again today.')),
      kdyz('r-bok', [trupPod(VLADAR, 0.65)],
        rekni('lindqvist', 'Levý bok vám půjčím ještě na čtvrt hodiny, admirále. Pak si ho vezmu zpátky a omluvím se mu.',
          'You may borrow the port side for another quarter of an hour, Admiral. Then I am taking it back and apologising to it.')),

      // zlom: poprvé mluví v první osobě
      kdyz('zlom', [trupPod(CAUDILLO, 0.66)],
        dej('zlom'), dej('runner-fleeing'),
        doktrina(CAUDILLO, 'runner'),
        splneno('obj-souboj'),
        hlas('queipo', '„Kdo mi vypnul stroje? Já jsem tady, slyšíte mě, já!“',
          '“Who shut down my drives? I am here, do you hear me, I am!”'),
        hlas('comms', 'On řekl já, pane.', 'He said I, sir.'),
        {
          kind: 'hyperArrival', delay: 900, flag: 'kryti',
          text: z('Caudillo couvá. Za čtvrt hodiny vystoupí z hyperprostoru jeho krytí.',
            'Caudillo is backing off. His covering force drops out of hyper in a quarter of an hour.'),
          arrivalText: z('Tři těžké křižníky mezi námi a Caudillem.', 'Three heavy cruisers between us and Caudillo.'),
          ships: [
            { id: 9101, classId: 'ca-burgos', side: 'enemy', name: 'IDS Lealtad', pos: { x: 45_000_000, y: 0 }, vel: { x: -1_000, y: 0 }, doctrine: 'escort' },
            { id: 9102, classId: 'ca-burgos', side: 'enemy', name: 'IDS Honor', pos: { x: 45_000_000, y: 1_000_000 }, vel: { x: -1_000, y: 0 }, doctrine: 'escort' },
            { id: 9103, classId: 'ca-burgos', side: 'enemy', name: 'IDS Deber', pos: { x: 45_000_000, y: -1_000_000 }, vel: { x: -1_000, y: 0 }, doctrine: 'escort' },
          ],
        },
        hlas('xo', 'Utíká a nekryje si záda. Máte patnáct minut na to rozhodnout, jestli mu stačila ostuda, admirále.',
          'He is running and not covering his back. You have fifteen minutes to decide whether the disgrace was enough, Admiral.'),
        s.novyCil('obj-caudillo', '(Volitelné) Vyřaď Caudillo, než mu přiletí krytí',
          '(Optional) Knock Caudillo out before her covering force arrives')),

      kdyz('vrak', [znicena(CAUDILLO)],
        dej('caudillo-vrak'), splneno('obj-souboj'), splneno('obj-caudillo'),
        s.vyhra('Caudillo se rozlomil. Čtyři minuty předtím z něj odrazil kurýr s jedním cestujícím a kufrem.',
          'Caudillo has broken up. Four minutes earlier a courier pulled away from her with one passenger and a suitcase.')),
      kdyz('zajat', [vzdala(CAUDILLO)],
        dej('caudillo-zajat'), splneno('obj-souboj'), splneno('obj-caudillo'),
        s.vyhra('Caudillo vypnul klín. Kapitulaci podepsal zástupce velitele, protože velitel odletěl kurýrem.',
          'Caudillo has struck her wedge. The surrender was signed by the first officer, the commander having left by courier.')),
      kdyz('odletel', [flag('kryti')],
        dej('caudillo-ujel'),
        s.vyhra('Caudillo se schoval za své krytí a skočil. Doradské zprávy hlásí vítězství a posílají pro remorkér.',
          'Caudillo slipped behind her cover and jumped. The Doradan news is reporting a victory and sending for a tug.')),
      kdyz('prohra', [znicena(VLADAR)],
        s.prohra('Vladař je pryč. Generál-komodor si před kamerou sundal čepici a držel ji přesně tak dlouho, jak mu ukázali.',
          'Vladař is gone. In front of the camera the General-Commodore took off his cap and held it for exactly as long as he was cued to.')),
      kdyz('r-utek', [flag('zlom'), bez('kryti'), bliz(VLADAR, CAUDILLO, 1_500_000)],
        rekni('engineer', 'Šéfe, z toho jejich reaktoru leze kouř i přes vakuum. Ať si ten chlap pospíší s balením.',
          'Skipper, that reactor of theirs is smoking and it\'s in a vacuum. The fellow had better hurry his packing.')),
    ],
  },
  uzel: { x: 150, y: 360, requires: 'mission24' },
  en: {
    title: 'A Duel of Admirals',
    briefing:
      'General-Commodore Queipo has challenged you to a duel in the newspapers and the Admiralty has accepted: while he is '
      + 'busy performing, transports can cross the Marches. ANS Vladař against IDS Caudillo and nobody else. At long range the '
      + 'advantage is his, two more missiles a salvo and something held in reserve. Inside half a million kilometres it is '
      + 'grasers that decide, and there you are the stronger. Close with care: every percent of thrust above sixty is paid '
      + 'for in sidewall. Break Caudillo\'s hull below two thirds and Queipo will back away.',
    objectives: { 'obj-souboj': 'Break Caudillo\'s hull below two thirds and force Queipo to back away' },
  },
  pribeh: {
    cs: {
      prolog:
        'Výzva zabrala celou stranu a fotografie generála-komodora Queipa tři čtvrtiny z ní. Podle textu Impérium nikdy '
        + 'nechtělo válku, jen satisfakci. Dame Alice Wessexová ti ten výstřižek poslala bez průvodního dopisu, zato '
        + 's razítkem Přijato. Dokud se všechny doradské objektivy budou dívat k Talaveře, proklouzne Pomezím čtyřicet '
        + 'transportů s posilami. Je to rozumný obchod a tvoje loď je v něm ta zaplacená položka. Vladař vyplul v noci. '
        + 'Halvorsen si do kapsy dala pravidla souboje, i když je Queipo napsal sám.',
      epilog:
        'Doradské večerní zprávy ukázaly Queipa s rukou v šátku. Žádná ze čtyřiceti transportních lodí se do zpráv nedostala, '
        + 'a všechny dorazily. Týden nato ležela na stole tvé kajuty obálka, kterou nikdo neposlal. Byla v ní jediná stránka '
        + 'vytržená ze zápisníku: drobné písmo, čísla z Cádizu hodinu po hodině, a u jednoho z nich poznámka, že tudy letěl stín '
        + 'bez klínu. Na rubu jinou tužkou souřadnice a datum.',
      epilogLose:
        'Souboj trval přesně tak dlouho, aby se vešel do večerních zpráv. Transporty se otočily a posily do Pomezí nedorazily.',
    },
    en: {
      prolog:
        'The challenge took up a whole page and the photograph of General-Commodore Queipo took up three quarters of that. '
        + 'According to the text the Empire never wanted a war, only satisfaction. Dame Alice Wessex sent you the cutting without '
        + 'a covering letter but with an Accepted stamp on it. While every lens in Dorada is pointed at Talavera, forty transports '
        + 'of reinforcements will slip through the Marches. It is a sensible bargain and your ship is the part that has been paid. '
        + 'Vladař sailed at night. Halvorsen put the rules of the duel in her pocket, although Queipo had written them himself.',
      epilog:
        'The Doradan evening news showed Queipo with his arm in a sling. None of the forty transports made the bulletin, and all '
        + 'of them arrived. A week later there was an envelope on the desk in your cabin that nobody had sent. It held a single '
        + 'page torn from a notebook: small handwriting, figures from Cádiz hour by hour, and beside one of them a remark that a '
        + 'shadow without a wedge had passed this way. On the back, in a different pencil, coordinates and a date.',
      epilogLose:
        'The duel lasted exactly long enough to fit the evening news. The transports turned back and the reinforcements never '
        + 'reached the Marches.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm25-vyhra', when: { outcome: 'win' },
        place: t('Vladař, vlajkový můstek. Na obrazovce běží doradské zprávy.', 'Vladař, flag bridge. The Doradan news is on the screen.'),
        lines: [
          r('comms', 'Generál-komodor Queipo prý odvrátil avalonskou ofenzivu, pane, a utrpěl při tom lehké zranění lokte.',
            'General-Commodore Queipo is said to have repelled the Avalonian offensive, sir, sustaining a slight injury to the elbow.'),
          r('soames', 'Proč zrovna loket?', 'Why the elbow?'),
          r('engineer', 'Koleno měl minule.', 'He had the knee last time.'),
          r('tactical', 'Na Caudillu bylo tisíc sto lidí. Queipo odletěl s pilotem a kameramanem.',
            'There were eleven hundred people on Caudillo. Queipo left with a pilot and a cameraman.', { flag: 'caudillo-vrak' }),
          r('tactical', 'Zajatci: tisíc sto. Ptají se na něj a já jim říkám čas odletu.',
            'Prisoners: eleven hundred. They ask after him and I tell them his departure time.', { flag: 'caudillo-zajat' }),
          r('tactical', 'Caudillo: trup na odpis, doky na čtyři měsíce. Ztráty nevyhlásili.',
            'Caudillo: hull a write-off, four months in dock. They have not announced their losses.', { flag: 'caudillo-ujel' }),
          r('comms', 'On tam doopravdy řekl já, pane. Mám to nahrané, v těch zprávách to vystřihli.',
            'He really did say I, sir. I\'ve got it recorded; they cut it out of the news.'),
          r('xo', 'Přiblížil jste se ve chvíli, kdy přebíjel. Za tu pozvánku vám ale dávám dvě minus, admirále, takové věci se nepřijímají.',
            'You closed at the moment he was reloading. For the invitation I am marking you down all the same, Admiral; one does not accept such things.'),
        ],
      },
      {
        id: 'm25-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Dávají to s hudbou, pane.', 'They\'re showing it with music, sir.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 3_600, mult: 2.0, maxCilu: 2 },
}
