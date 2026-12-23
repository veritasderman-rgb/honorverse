/**
 * Mise 27 „Dlouhá noc": největší bitva hry, 25 na 25 u hnědého trpaslíka Vigilia.
 * Nápad: vidíš jich patnáct a víš, že jich je pětadvacet. Druhý sled vystoupí
 * za zády stěny; otočit celou stěnu znamená ukázat boky prvnímu. Řešení: rozbít
 * první sled dřív, než druhý dojede, nebo proti druhému vyčlenit část lodí.
 * Kdo v misi 26 věřil přeběhlíkovi, má výstrahu o dvacet minut dřív.
 *
 * Id: 1–4 dreadnoughty (1 = Vladař), 5–8 bitevní křižníky, 9–13 CA, 14–20 lehké,
 * 21–25 Kaledon (21 = Claymore II), 26–40 první sled (26–28 DN),
 * 9301–9310 druhý sled (9301, 9302 DN).
 */
import { r, sami, t } from '../posadka/pomucky'
import type { BalikMise } from './typy'
import {
  bez, bliz, bod, cas, dej, flag, kdyz, MRTEV, PADL_EWAN, slovnik, splneno, trupPod, ztraty, znicena, type Lod,
} from './pomucky5'

const VLADAR = 1
const CLAYMORE = 21
const PRVNI_DN = 26
const DRUHY_DN = [9301, 9302]
/** druhý sled vystupuje vždy ve stejnou chvíli, liší se jen délka výstrahy */
const DRUHY_SLED = 2_700

const s = slovnik()
const { z, rekni, hlas } = s

const ans = (classId: string, name: string, x: number, y: number): Lod => ({
  classId, side: 'player', name, pos: { x: x * 1e6, y: y * 1e6 }, vel: { x: 600, y: 0 }, doctrine: 'player', activeSensors: true,
})
const kns = (classId: string, name: string, x: number, y: number): Lod => ({ ...ans(classId, name, x, y), missileQuality: 0.9 })

/** zásobníky junty: skladiště jsou prázdná */
const ZASOBA: Record<string, number> = { 'dn-ural': 320, 'bc-aragon': 200, 'ca-burgos': 120, 'cl-sevilla': 72, 'dd-cadiz': 40 }
const ids = (classId: string, name: string, x: number, y: number, vx: number, id?: number): Lod => ({
  ...(id ? { id } : {}), classId, side: 'enemy', name, pos: { x: x * 1e6, y: y * 1e6 }, vel: { x: vx, y: 0 },
  doctrine: classId === 'cl-sevilla' || classId === 'dd-cadiz' ? 'escort' : 'hunter',
  activeSensors: true, throttle: 0.6, missiles: ZASOBA[classId],
})

const DRUHY: Lod[] = [
  ids('dn-ural', 'IDS Numancia', -11, 0.6, 2_200, 9301),
  ids('dn-ural', 'IDS Sagunto', -11, -0.6, 2_200, 9302),
  ids('bc-aragon', 'IDS Mérida', -11, 1.8, 2_200, 9303),
  ids('bc-aragon', 'IDS Cáceres', -11, -1.8, 2_200, 9304),
  ids('ca-burgos', 'IDS Ávila', -10, 3, 2_200, 9305),
  ids('ca-burgos', 'IDS Segovia', -10, -3, 2_200, 9306),
  ids('ca-burgos', 'IDS Toro', -10, 0, 2_200, 9307),
  ids('cl-sevilla', 'IDS Jerez', -9, 1.2, 2_200, 9308),
  ids('cl-sevilla', 'IDS Vigo', -9, -1.2, 2_200, 9309),
  ids('cl-sevilla', 'IDS Ferrol', -9, 2.4, 2_200, 9310),
]
const druhySled = (vystraha: number) => ({
  kind: 'hyperArrival' as const, delay: vystraha, flag: 'druhy-sled', ships: DRUHY,
  arrivalText: z('Deset klínů za zády stěny. Teď jich je pětadvacet.', 'Ten wedges behind the wall. Now there are twenty-five.'),
})

export const mise27: BalikMise = {
  scenario: {
    id: 'mission27',
    title: 'Dlouhá noc',
    briefing:
      'Soustava Vigilia, hnědý trpaslík, který nesvítí, a jediný průchod k Doradě. Junta sem stáhla posledních '
      + 'pětadvacet lodí stěny. Ty máš dvacet svých a pět kaledonských a velíš všem. Vidět jich je '
      + 'patnáct. Zbylých deset vystoupí někde, kde tě to bude nejvíc bolet, takže první sled rozbij rychle, '
      + 'nebo si nech stranou lodě, které druhý zdrží. Vyřaď osmnáct lodí z pětadvaceti a oba dreadnoughty '
      + 'druhého sledu. Drž stěnu, nespěchej přes šedesát procent tahu a plošiny si nech na zblízka.',
    seed: 27_042_904,
    ambient: '#1a0808',
    hyperlimit: { kind: 'lineX', x: -60_000_000 },
    ships: [
      ans('dn-vladar', 'ANS Vladař', 0, 0.4),
      ans('dn-vladar', 'ANS Koruna', 0, -0.4),
      ans('dn-vladar', 'ANS Sovereign', 0, 1.2),
      ans('dn-vladar', 'ANS Excalibur', 0, -1.2),
      ans('bc-praporec', 'ANS Praporec', 0, 2),
      ans('bc-praporec', 'ANS Lancelot', 0, -2),
      ans('bc-praporec', 'ANS Gauvain', 0, 2.8),
      ans('bc-praporec', 'ANS Tristan', 0, -2.8),
      ans('ca-bastion', 'ANS Hradba', 1.2, 0),
      ans('ca-bastion', 'ANS Val', 1.2, 1.6),
      ans('ca-bastion', 'ANS Palisáda', 1.2, -1.6),
      ans('ca-bastion', 'ANS Bašta', 1.2, 3.2),
      ans('ca-bastion', 'ANS Opevnění', 1.2, -3.2),
      ans('cl-sokol', 'ANS Aurora', 2.2, 0.8),
      ans('cl-sokol', 'ANS Sokol', 2.2, -0.8),
      ans('cl-sokol', 'ANS Ostříž', 2.2, 2.4),
      ans('cl-sokol', 'ANS Raroh', 2.2, -2.4),
      ans('cl-sokol', 'ANS Krahujec', 2.2, 3.6),
      ans('dd-vichr', 'ANS Dauntless', 3, 0),
      ans('dd-vichr', 'ANS Bouře', 3, 1.6),
      kns('ca-bastion', 'KNS Claymore II', 0.6, 4.4),
      kns('ca-bastion', 'KNS Dirk', 0.6, 5.2),
      kns('ca-bastion', 'KNS Targe', 0.6, 6),
      kns('cl-sokol', 'KNS Skye', 1.6, 4.8),
      kns('cl-sokol', 'KNS Lorne', 1.6, 5.6),
      ids('dn-ural', 'IDS Valladolid', 26, 0, -700),
      ids('dn-ural', 'IDS Salamanca', 26, 1.2, -700),
      ids('dn-ural', 'IDS Oviedo', 26, -1.2, -700),
      ids('bc-aragon', 'IDS Badajoz', 26, 2.4, -700),
      ids('bc-aragon', 'IDS Logroño', 26, -2.4, -700),
      ids('ca-burgos', 'IDS Alcázar', 25, 0.6, -700),
      ids('ca-burgos', 'IDS Escorial', 25, -0.6, -700),
      ids('ca-burgos', 'IDS Alhambra', 25, 3.4, -700),
      ids('ca-burgos', 'IDS Aranjuez', 25, -3.4, -700),
      ids('cl-sevilla', 'IDS Málaga', 24, 1.8, -700),
      ids('cl-sevilla', 'IDS Bilbao', 24, -1.8, -700),
      ids('cl-sevilla', 'IDS Almería', 24, 0, -700),
      ids('cl-sevilla', 'IDS Huelva', 24, 4, -700),
      ids('dd-cadiz', 'IDS Lanza', 23, 0.8, -700),
      ids('dd-cadiz', 'IDS Daga', 23, -0.8, -700),
      bod('planet', 'Vigilia', 8_000_000, -26_000_000, z(
        'Vigilia, hnědý trpaslík. Na hvězdu málo, na planetu moc, a tak si tu nikdo nikdy nepostavil ani bóji.',
        'Vigilia, a brown dwarf. Too small for a star, too big for a planet, and so nobody ever built so much as a buoy here.')),
    ],
    objectives: [
      { id: 'obj-stena', text: 'Zlom stěnu junty: vyřaď 18 z 25 lodí', state: 'open' },
    ],
    triggers: [
      kdyz('uvod', [cas(12)],
        hlas('tactical', 'Vidím patnáct klínů. Zápisník jich uvádí pětadvacet.', 'I can see fifteen wedges. The notebook says twenty-five.')),
      kdyz('r-queipo', [cas(60)],
        hlas('queipo', '„Vojáci Impéria, generál-komodor Queipo stojí dnes v noci po vašem boku. Tělem v Doradě, jinak všude.“',
          '“Soldiers of the Empire, tonight General-Commodore Queipo stands at your side. His body is in Dorada, the rest of him is everywhere.”')),
      kdyz('r-ewan', [cas(120), bez(PADL_EWAN)],
        rekni('claymore', 'Rowane, Kaledon drží levé křídlo. Ptal jsem se Pána, proč zrovna levé, a řekl, ať se zeptám vás.',
          'Rowan, Caledon holds the left wing. I asked the Lord why the left, and He told me to ask you.')),
      kdyz('r-morag', [cas(120), flag(PADL_EWAN)],
        rekni('morag', 'Kaledon má levé křídlo, admirále. Rozkaz jsem četla dvakrát, protože napoprvé mi připadal rozumný.',
          'Caledon has the left wing, Admiral. I read the order twice, because the first time it struck me as sensible.')),
      kdyz('r-avalonsky', [cas(170), flag('choice:m20:avalonsky')],
        rekni('comms', 'Kaledonci drží rozestupy podle pravítka, pane. Pak si je šeptem počítají, já je slyším, a jeden pořád vynechává sedmičku.',
          'The Caledonians are holding their spacing to the ruler, sir. Then they count it under their breath, I can hear them, and one of them keeps leaving out seven.')),
      kdyz('r-posvem', [cas(170), flag('choice:m20:posvem')],
        rekni('comms', 'Kaledonci si zase rozdali místa sami, pane. Od té doby, co jste je nechal bojovat po svém, nám aspoň hlásí, kde stojí.',
          'The Caledonians have dealt out their own places again, sir. Ever since you let them fight their own way they do at least tell us where they are.')),
      kdyz('r-udrzen', [cas(240), flag('choice:m18:udrzen')],
        rekni('tactical', 'Protirakety: plný stav. Přivezl je konvoj, který dojel.', 'Counter-missiles: full. They came with the convoy that got through.')),
      kdyz('r-rozbit', [cas(240), flag('choice:m18:rozbit')],
        rekni('tactical', 'Protirakety: do plného stavu, záloha žádná. Záloha byla na konvoji.',
          'Counter-missiles: full load, no reserve. The reserve was on the convoy.')),
      kdyz('r-lindqvist', [cas(330)],
        rekni('lindqvist', 'Všech dvacet strojoven mi potvrdilo šedesát procent, admirále. Kaledonské taky, jen k tomu připsaly prosím.',
          'All twenty engine rooms have confirmed sixty percent, Admiral. So have the Caledonian ones, only theirs added a please.')),
      kdyz('r-soames', [cas(480)],
        rekni('soames', 'Proč jim nejdeme naproti?', 'Why aren\'t we going out to meet them?'),
        rekni('xo', 'Protože za chvíli přijedou sami a unavení. Držte kurz, praporčíku.',
          'Because they will be along by themselves shortly, and tired. Hold your course, Ensign.')),
      kdyz('plosiny', [bliz(VLADAR, PRVNI_DN, 9_000_000)],
        { kind: 'podSalvo', shipId: PRVNI_DN, targetId: VLADAR, count: 30 },
        hlas('tactical', 'Třicet raket z plošin, všechny na Vladaře. Teď my.', 'Thirty missiles off pods, all on Vladař. Now us.')),

      // druhý sled: stejný čas, jiná výstraha
      kdyz('vystraha-drive', [cas(DRUHY_SLED - 1_500), flag('choice:m26:veril')],
        { ...druhySled(1_500), text: z('Druhý sled vystoupí za naší stěnou za 25 minut. Přeběhlík to napsal i s minutou.',
          'The second echelon drops out behind our wall in 25 minutes. The defector wrote it down to the minute.') }),
      kdyz('rada-arriaga', [cas(DRUHY_SLED - 1_480), flag('choice:m26:veril'), bez(MRTEV)],
        rekni('rival', 'Ten plán jsem psal já, kapitáne Rowane. Radil jsem jim přiletět o hodinu dřív a zase to nikdo nečetl.',
          'I wrote that plan, Captain Rowan. I advised them to come an hour earlier, and once again nobody read it.')),
      kdyz('rada-ortizova', [cas(DRUHY_SLED - 1_480), flag('choice:m26:veril'), flag(MRTEV)],
        rekni('ortizova', 'Arriaga jim v zápisníku radí přiletět o hodinu dřív. Tu stránku jsem jim nikdy nepředala.',
          'In the notebook Arriaga advises them to come an hour earlier. I never handed them that page.')),
      kdyz('vystraha-pozde', [cas(DRUHY_SLED - 300), bez('choice:m26:veril')],
        { ...druhySled(300), text: z('Hyperstopa za naší stěnou! Druhý sled, pět minut.', 'Hyper footprint behind our wall! Second echelon, five minutes.') },
        rekni('xo', 'V zápisníku to stálo. Na přepisu ještě pořád visí razítko Neověřeno.',
          'It was in the notebook. The transcript still has an Unverified stamp hanging off it.')),
      kdyz('druhy', [flag('druhy-sled')],
        hlas('xo', 'Stěna se neotáčí, admirále. Otočte jen ty, které si můžete dovolit postrádat.',
          'The wall does not turn, Admiral. Turn only those you can afford to do without.'),
        s.novyCil('obj-druhy', 'Zastav druhý sled: znič dreadnoughty Numancia a Sagunto',
          'Stop the second echelon: destroy the dreadnoughts Numancia and Sagunto')),
      {
        id: 'vydrzi', once: true,
        conditions: [flag('druhy-sled'), bliz(VLADAR, DRUHY_DN[0], 9_000_000)],
        actions: [
          hlas('soames', 'Pane Havle, já se ptám znovu.', 'Mr Havel, I\'m asking again.'),
          hlas('engineer', 'Vydrží, kluku. A než se zeptáš, ano, měřil jsem to.', 'She\'ll hold, lad. And before you ask, yes, I measured it.'),
        ],
      },
      kdyz('r-bok', [trupPod(VLADAR, 0.8)],
        rekni('lindqvist', 'Třetí paluba mi pořád odpovídá, admirále. Mluvím na ni potichu, aby se nelekla.',
          'Deck three is still answering me, Admiral. I am keeping my voice down so as not to startle her.')),
      kdyz('zpev', [ztraty('enemy', 9), bez('choice:m08:ztratil')],
        rekni('comms', 'Kaledon zpívá, pane. Za ty roky už umím slova, tak jestli dovolíte, já si trochu…',
          'Caledon\'s singing, sir. I\'ve picked up the words over the years, so if you don\'t mind, I\'ll just…')),
      kdyz('zpev-ztratil', [ztraty('enemy', 9), flag('choice:m08:ztratil')],
        rekni('comms', 'Kaledon zpívá, pane, a začali uprostřed. Od místa, kde tehdy Claymore přestal.',
          'Caledon\'s singing, sir, and they\'ve started in the middle. From the place where Claymore stopped.')),
      kdyz('claymore-pryc', [znicena(CLAYMORE)],
        hlas('comms', 'Claymore II je pryč, pane. Ostatní Kaledonci zpívají dál, jenom o jeden hlas míň.',
          'Claymore II is gone, sir. The rest of the Caledonians are still singing, one voice short.')),
      kdyz('r-pocet', [ztraty('enemy', 12)],
        rekni('tactical', 'Dvanáct z pětadvaceti. Naše ztráty hlásím, až je budu mít jménem.',
          'Twelve of twenty-five. I will report our own losses when I have them by name.')),

      kdyz('stena', [ztraty('enemy', 18)], dej('stena'), splneno('obj-stena')),
      kdyz('druhy-stoji', DRUHY_DN.map(znicena), dej('druhy-zastaven'), splneno('obj-druhy')),
      kdyz('vyhra', [flag('stena'), flag('druhy-zastaven')],
        s.vyhra('Zbytek stěny junty vypíná klíny jeden po druhém. Nad Vigilií je poprvé za celou noc tma.',
          'What is left of the junta\'s wall is striking its wedges one by one. For the first time all night it is dark over Vigilia.')),
      kdyz('prohra-vlajka', [znicena(VLADAR)],
        s.prohra('Vladař je pryč. Stěna drží ještě dvacet minut, z toho deset ze zvyku.',
          'Vladař is gone. The wall holds for another twenty minutes, ten of them out of habit.')),
      kdyz('prohra-stena', [ztraty('player', 17)],
        s.prohra('Sedmnáct lodí. Zbylých osm se vrací domů a nikdo z nich nechce letět první.',
          'Seventeen ships. The remaining eight turn for home and none of them wants to go first.')),
    ],
  },
  uzel: { x: 330, y: 350, requires: 'mission26' },
  en: {
    title: 'The Long Night',
    briefing:
      'The Vigilia system, a brown dwarf that gives no light, and the only way through to Dorada. The junta has pulled its last '
      + 'twenty-five ships of the wall back here. You have twenty of your own and five Caledonians, and you command them all. '
      + 'Fifteen of the enemy are in sight. The other ten will drop out wherever it hurts you most, so break the first echelon '
      + 'quickly, or keep some ships aside to delay the second. Knock out eighteen ships of the twenty-five and both dreadnoughts '
      + 'of the second echelon. Hold the wall, do not hurry past sixty percent thrust, and save your pods for close range.',
    objectives: { 'obj-stena': 'Break the junta\'s wall: knock out 18 of 25 ships' },
  },
  pribeh: {
    cs: {
      prolog:
        'U Vigilie se nesvítí. Hnědý trpaslík dává tolik tepla co lepší kamna a posádky tomu místu začaly říkat Noc, ještě než '
        + 'sem dorazily. Dvacet avalonských lodí a pět kaledonských stojí v řadě a tvoje je uprostřed. V poledne lodního '
        + 'času přišla z Admirality depeše, že je to nejspíš naposledy. Dopoledne přišla podobná, jenom bez slova nejspíš. Havel ji '
        + 'použil na podložení stolu ve strojovně, protože se kýval. Junta stáhla k Vigilii všechno, co ještě letí. Kdo tudy projde, '
        + 'bude mít za čtrnáct dní Doradu v okně.',
      epilog:
        'K ránu lodního času napočítala Reyes klíny, které ještě svítily, a předala ti je na lístku, protože to číslo nechtěla '
        + 'říct nahlas. Kaledonci zpívali, dokud nebylo spojení tak dobré, že je mohl někdo okřiknout, a pak ještě chvíli. '
        + 'Junta přišla o stěnu, ne o rádio. Druhý den vyšel z Dorady rozkaz pro všechny ustupující jednotky: nenechat Avalonu nic, co '
        + 'stojí. U Rosalíe jsou tři kolonie, sedmapadesát tisíc lidí, a všechny patří Impériu.',
      epilogLose:
        'Zbytek stěny se vrátil ke Křižovatce a dva dny se tam lodě hlásily opožděně, jedna po druhé, až přestaly. Junta vyhlásila '
        + 'svátek. Cesta na Doradu je zavřená.',
    },
    en: {
      prolog:
        'There is no light at Vigilia. The brown dwarf gives off about as much heat as a good stove, and the crews were calling '
        + 'the place Night before they ever got here. Twenty Avalonian ships and five Caledonian stand in line with yours in the '
        + 'middle. At noon ship\'s time a dispatch came from the Admiralty to say that this is probably the last time. There had been '
        + 'a similar one that morning, only without the word probably. Havel used it to level the table in the engine room, which '
        + 'had a wobble. The junta has pulled back to Vigilia everything that still flies. Whoever gets through will have Dorada in '
        + 'the window in a fortnight.',
      epilog:
        'Towards morning, ship\'s time, Reyes counted the wedges that were still lit and handed you the figure on a slip of paper, '
        + 'because she did not want to say it aloud. The Caledonians sang until the circuits were good enough for somebody to tell '
        + 'them to stop, and then for a while longer. The junta had lost its wall but not its radio. The next day an order went out '
        + 'from Dorada to all retreating units: leave Avalon nothing standing. In the Rosalía system there are three colonies, '
        + 'fifty-seven thousand people, and every one of them belongs to the Empire.',
      epilogLose:
        'What was left of the wall came back to the Junction, and for two days ships reported in late, one after another, until they '
        + 'stopped. The junta declared a public holiday. The road to Dorada is shut.',
    },
  },
  texty: s.texty,
  scenes: {
    before: {
      id: 'm27-pred',
      place: t('Vladař, strojovna, hodinu před kontaktem', 'Vladař, engine room, an hour before contact'),
      lines: [
        r('lindqvist', 'Prohlédla jsem prstence, štíty i to, co pan Havel schovává za panelem tři. Byla to slivovice, admirále, a je v pořádku.',
          'I have inspected the rings, the sidewalls and whatever Mr Havel keeps behind panel three. It was plum brandy, Admiral, and it is in good order.'),
        r('soames', 'Pane Havle, vydrží to?', 'Mr Havel, will she hold?'),
        r('engineer', 'Počkej s tím. Dojdu si pro měřák.', 'Hold that thought. I\'ll fetch my gauge.'),
        r('soames', 'Já se neptal měřáku.', 'I wasn\'t asking the gauge.'),
        r('engineer', 'Já vím, kluku. Proto pro něj jdu.', 'I know, lad. That\'s why I\'m fetching it.'),
        r('tactical', 'Jejich lodí dvacet pět. Našich dvacet pět i s Kaledonem.', 'Twenty-five ships of theirs. Twenty-five of ours, with Caledon.'),
        sami('xo', 'Dnes budu na druhém konci můstku, admirále. Kdyby vám chyběl nesouhlas, stačí se otočit.',
          'Tonight I shall be at the far end of the bridge, Admiral. Should you find yourself short of a dissenting view, you need only turn round.'),
      ],
    },
    after: [
      {
        id: 'm27-vyhra', when: { outcome: 'win' },
        place: t('Vladař, strojovna, ráno', 'Vladař, engine room, morning'),
        lines: [
          r('lindqvist', 'Drží. Šla bych si lehnout, admirále, ale ona by si mohla myslet, že mě to nezajímá.',
            'She is holding. I would go to bed, Admiral, but she might think I did not care.'),
          r('soames', 'Vy jste to měřil doopravdy.', 'You really did measure it.'),
          r('engineer', 'Třikrát. Tehdy jsem to řekl jen tak, u kafe.', 'Three times. That other day I just said it, over coffee.'),
          r('soames', 'Já vím. Říkal jste mi to.', 'I know. You told me.'),
          r('engineer', 'Podej mi ten klíč, Viktore.', 'Pass me that spanner, Viktor.'),
          r('claymore', 'Pán byl dnes v noci s námi, Rowane. Slyšel jsem ho klít u třetí baterie.',
            'The Lord was with us tonight, Rowan. I heard Him swearing at number three battery.', { notChoice: PADL_EWAN.slice(7), notDestroyed: CLAYMORE }),
          r('morag', 'Dozpívali jsme to až do konce, admirále. Falešně, bratr by byl spokojený.',
            'We sang it to the very end, Admiral. Out of tune; my brother would be pleased.', { choice: PADL_EWAN.slice(7), notDestroyed: CLAYMORE }),
          r('comms', 'Most Claymoru II vylovili celý, pane. Zpívali i v tom záchranném člunu, a že v něm bylo těsno.',
            'They picked up the whole bridge crew of Claymore II, sir. They were singing in the lifeboat too, and it was a tight fit.', { destroyed: CLAYMORE }),
          sami('xo', 'Celou noc jste se ani jednou neotočil. Nesouhlasila jsem dvakrát.',
            'You did not turn round once all night. I disagreed twice.'),
        ],
      },
      {
        id: 'm27-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Kaledon ještě zpívá, pane. Dva hlasy.', 'Caledon\'s still singing, sir. Two voices.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 6_500, mult: 2.4, maxCilu: 2 },
}
