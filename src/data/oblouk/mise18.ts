/**
 * Mise 18: Konvoj smrti. Dva torpédoborce, šest obchodníků a jedna opozdilá
 * loď. Nájezdy z různých stran a cizí loď, která se chce přidat: vyzvat ji
 * včas, nebo ji nepustit blíž. Rozhodnutí m18: kolik lodí konvoj ztratil.
 */
import type { Scenario } from '../../sim/types'
import { r, sami, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, kTice, nastav, slovnik, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const DAUNTLESS = 1
const VANICE = 2
const KONVOJ = [3, 4, 5, 6, 7, 8]
const LUDMILA = 8
const BOJE = 9
const STELLA = 10
const VLNA1 = [9181, 9182]
const VLNA2 = [9183, 9184]
const CEUTA = 9185

const s = slovnik()
const { p, zprava, volani, rec } = s

const JMENA = ['Merkur', 'Božena', 'Kormorán', 'Severka', 'Tereza', 'Ludmila']
const LIDI: [string, string][] = [
  ['Merkur. Dvacet osm lidí.', 'Merkur. Twenty-eight people.'],
  ['Božena. Třicet šest.', 'Božena. Thirty-six.'],
  ['Kormorán. Třicet čtyři lidí.', 'Kormorán. Thirty-four people.'],
  ['Severka. Dvacet devět.', 'Severka. Twenty-nine.'],
  ['Tereza. Čtyřicet, z toho dva pasažéři.', 'Tereza. Forty, two of them passengers.'],
  ['Ludmila. Třicet jedna lidí.', 'Ludmila. Thirty-one people.'],
]
const MISTA = [[0, 900_000], [0, -900_000], [-1_100_000, 0], [-1_600_000, 1_300_000], [-1_600_000, -1_300_000], [-6_500_000, 300_000]]

const vyresena = (id: number): string => `vyresena-${id}`

const scenario: Scenario = {
  id: 'mission18',
  title: 'Konvoj smrti',
  briefing:
    'Šest obchodníků veze palivo, léky a jídlo stanicím na Pomezí. Ty máš dva torpédoborce: '
    + 'Dauntless a Vánici. Imperiální nájezdníci přijdou víckrát a pokaždé odjinud. Drž aspoň '
    + 'jednu loď u konvoje, její protirakety chrání i obchodníky kolem. Ludmila má unavený '
    + 'prstenec a zaostává. Cizí lodi, které se chtějí přidat, můžeš vyzvat k zastavení stejným '
    + 'rozkazem jako ke kapitulaci. Doveď ke skokové bóji co nejvíc lodí. Čtyři ztracené '
    + 'znamenají konec.',
  seed: 42710502,
  ambient: '#231a16',
  hyperlimit: { kind: 'lineX', x: 30_000_000 },
  ships: [
    { classId: 'dd-vichr', side: 'player', name: 'ANS Dauntless', doctrine: 'player',
      pos: { x: 1_500_000, y: 0 }, vel: { x: 5_000, y: 0 },
      nav: { kind: 'course', dest: { x: 34_000_000, y: 0 }, arriveAtRest: false }, throttle: 0.6 },
    { classId: 'dd-vichr', side: 'player', name: 'ANS Vánice', doctrine: 'player',
      pos: { x: -2_600_000, y: 0 }, vel: { x: 5_000, y: 0 },
      nav: { kind: 'course', dest: { x: 34_000_000, y: 0 }, arriveAtRest: false }, throttle: 0.6 },
    ...KONVOJ.map((_, i) => ({
      classId: 'merch-freighter', side: 'player' as const, name: JMENA[i], doctrine: 'freighter',
      pos: { x: MISTA[i][0], y: MISTA[i][1] }, vel: { x: 5_000, y: 0 }, throttle: 0.15,
      nav: { kind: 'course' as const, dest: { x: 40_000_000, y: MISTA[i][1] }, arriveAtRest: false },
      ...(i === 5 ? { subsystems: { impellerFwd: 1, impellerAft: 0.3, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1,
        tubesStbd: 1, energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1 },
      desc: p('Ludmila veze léky a má třicet let starý zadní prstenec. Její kapitán se za obojí omlouvá.',
        'Ludmila carries medicine and has a thirty-year-old aft ring. Her master apologises for both.') } : {}),
    })),
    { classId: 'merch-freighter', side: 'neutral', name: 'Skoková bóje', doctrine: 'buoy',
      pos: { x: 32_000_000, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Skoková bóje na hyperlimitu. Za ní si konvoj převezme eskorta z Pomezí, pokud ještě nějaká je.',
        'The jump buoy on the hyper limit. Past it a Marches escort takes over the convoy, if there still is one.') },
    { classId: 'merch-qship', side: 'neutral', name: 'Stella Maris', doctrine: 'freighter', missiles: 40, hull: 160,
      pos: { x: 15_000_000, y: 3_500_000 }, vel: { x: 1_400, y: -200 }, throttle: 0,
      inspect: {
        reply: 'run', doctrine: 'pirate',
        text: { cs: 'Zastavit? My vezeme mouku. Vypadněte.', en: 'Heave to? We are carrying flour. Get lost.' },
      },
      desc: p('Nákladní loď Stella Maris, prý s moukou. Letí stejným směrem jako konvoj, jen o něco pomaleji.',
        'The freighter Stella Maris, with flour, she says. She is flying the convoy\'s course, only a little slower.') },
  ],
  objectives: [
    { id: 'obj-konvoj', text: 'Doveď konvoj ke skokové bóji (ztraceny nejvýš tři lodě)', state: 'open' },
    { id: 'obj-ludmila', text: '(Volitelné) Ludmila doletí', state: 'open' },
  ],
  triggers: [
    // osud každé lodi: doletěla, nebo je pryč
    ...KONVOJ.flatMap((id, i) => [
      kdyz(`trg-ztrata-${id}`, [znicena(id)],
        nastav(vyresena(id)), nastav('ztrata-lode'), rec('tactical', ...LIDI[i])),
      kdyz(`trg-doletela-${id}`, [bliz(id, BOJE, 4_000_000)], nastav(vyresena(id))),
    ]),

    kdyz('trg-sram', 12, rec('engineer',
      'Dauntless, šéfe. Ten šrám na poklopu strojovny je ještě od vás a nikdo si ho netroufl zatmelit.',
      'Dauntless, skipper. That dent in the engine room hatch is still one of yours and nobody\'s dared fill it in.')),
    kdyz('trg-smery', 30, rec('xo',
      'Dva torpédoborce na všechny strany, admirále. Jeden ať zůstane u konvoje, i kdyby ten druhý hořel.',
      'Two destroyers to cover every direction, Admiral. One stays with the convoy, even if the other is on fire.')),
    kdyz('trg-ludmila', 60, rec('comms',
      'Ludmila zaostává, pane, a její kapitán mi vzkazuje, ať na ni nečekáme. On to říká hrozně zdvořile.',
      'Ludmila\'s falling behind, sir, and her master says we\'re not to wait for her. He\'s being terribly polite about it.')),

    kdyz('trg-vlna1', 240,
      ...VLNA1.map((id, i) => ({ kind: 'spawnShip' as const, ship: {
        id, classId: 'dd-korzar', side: 'enemy' as const, name: ['Rapaz', 'Urraca'][i], doctrine: 'pirate',
        pos: { x: 20_000_000 + i * 900_000, y: -11_000_000 }, vel: { x: -1_500, y: 1_600 } } })),
      zprava('Dva impelerové kontakty vpravo vpředu. Jdou po konvoji.', 'Two impeller contacts off the starboard bow. They are going for the convoy.')),
    kdyz('trg-reyes-1', 262, rec('tactical',
      'Dvě kaperské šalupy, letos s imperiálním klíčem k šifrám. Zaměřují obchodníky.',
      'Two privateer sloops, this year with Imperial cipher keys. They are targeting the freighters.')),

    // Stella Maris
    kdyz('trg-stella', 700, volani('merchant',
      'Stella Maris: „Konvoji, vezeme mouku a jsme tu sami. Nevadilo by, kdybychom se přidali?“',
      'Stella Maris: "Convoy, we\'re hauling flour and we\'re all alone out here. Would you mind if we tagged along?"')),
    kdyz('trg-stella-xo', [cas(730), bezFlagu(`running:${STELLA}`)], rec('xo',
      'Letí přesně tam, kam my, a právě o tolik pomaleji, abychom ji dohonili. Vyzvěte ji, dokud je daleko, admirále.',
      'She is flying exactly our course, and just slowly enough for us to catch up. Challenge her while she is still far off, Admiral.')),
    kdyz('trg-stella-m14z', [cas(760), flag('choice:m14:zastaven'), bezFlagu(`running:${STELLA}`)], rec('soames',
      'V karanténě jsme se nejdřív zeptali a nikdo neumřel, pane admirále. Já se klidně zeptám zas.',
      'In the quarantine we asked first and nobody died, Admiral, sir. I\'m happy to ask again.')),
    kdyz('trg-stella-m14x', [cas(760), flag('choice:m14:znicen'), bezFlagu(`running:${STELLA}`)], rec('soames',
      'V karanténě jsem chtěl střílet a pak jsem to taky viděl zblízka, pane admirále. Tak bych se tentokrát napřed zeptal.',
      'In the quarantine I wanted to shoot, and then I saw what it looks like up close, Admiral, sir. So this time I\'d ask first.')),
    kdyz('trg-stella-hmota', [cas(1_100), bezFlagu(`running:${STELLA}`)], rec('tactical',
      'Stella Maris: klín na pět milionů tun, hmotnost tři. Mouka to nevysvětluje.',
      'Stella Maris: a wedge for five million tons, a mass of three. Flour does not explain that.')),
    kdyz('trg-stella-vyzvana', [flag(`running:${STELLA}`), bezFlagu('stella-blizko')],
      nastav('stella-vyzvana'), rec('soames',
        'Zeptal jsem se jí, co veze, a ona odjistila šachty. Aspoň nelhala dlouho.',
        'I asked her what she was carrying and she opened her tubes. At least she didn\'t lie for long.')),
    ...KONVOJ.map(id => kdyz(`trg-stella-u-${id}`,
      [bezFlagu(`running:${STELLA}`), bliz(STELLA, id, 1_800_000)], nastav('stella-blizko'))),
    kdyz('trg-stella-past', [flag('stella-blizko'), bezFlagu(`running:${STELLA}`)],
      { kind: 'setSide', shipId: STELLA, side: 'enemy' }, doktrina(STELLA, 'pirate'), nastav(`running:${STELLA}`),
      zprava('Stella Maris odhazuje kryty šachet! Je to pomocný křižník, uprostřed konvoje.',
        'Stella Maris is blowing her tube covers! She is an armed auxiliary, in the middle of the convoy.')),

    // druhá vlna jde po opozdilé lodi
    kdyz('trg-vlna2', 1_700,
      ...VLNA2.map((id, i) => ({ kind: 'spawnShip' as const, ship: {
        id, classId: 'dd-cadiz', side: 'enemy' as const, name: ['IDS Melilla', 'IDS Huelva'][i], doctrine: 'pirate', missiles: 44,
        pos: { x: -12_000_000, y: 9_000_000 + i * 900_000 }, vel: { x: 7_000, y: -1_200 } } })),
      volani('comms',
        'Další dva, pane, tentokrát zezadu. Ludmila je mezi nimi a námi a pořád se omlouvá.',
        'Two more, sir, from astern this time. Ludmila\'s between them and us and she\'s still apologising.')),
    kdyz('trg-vlna2-havel', 1_730, rec('engineer',
      'Ten její prstenec znám po hlase, šéfe. Jestli tam má někdo něco udělat, tak my.',
      'I know the voice of that ring of hers, skipper. If somebody\'s going to do something about it, it\'s us.')),

    kdyz('trg-prvni-ztrata', [flag('ztrata-lode')],
      rec('comms', 'Reyes, ty jsi neřekla lodě. Tys řekla lidí.', 'Reyes, you didn\'t say ships. You said people.'),
      rec('tactical', 'Slyšel jsi dobře.', 'You heard correctly.')),

    kdyz('trg-vlna3', 3_100,
      { kind: 'spawnShip', ship: { id: CEUTA, classId: 'cl-sevilla', side: 'enemy', name: 'IDS Ceuta', doctrine: 'pirate', missiles: 54,
        pos: { x: 33_000_000, y: 9_000_000 }, vel: { x: -500, y: -900 } } },
      zprava('U hyperlimitu čeká lehký křižník. Sám a s vypnutými světly.',
        'A light cruiser is waiting at the hyper limit. Alone, with her lights off.')),
    kdyz('trg-vlna3-xo', 3_125, rec('xo',
      'Ten si přišel pro zbytky. Jděte mu naproti, admirále, ke konvoji ho nepustíme.',
      'That one has come for the leftovers. Go and meet him, Admiral; he does not get to the convoy.')),
    kdyz('trg-soames-konec', [cas(3_300), bezFlagu('ztrata-lode')], rec('soames',
      'Reyes má na okraji displeje šestku a co chvíli na ni sáhne, pane admirále. Neptal jsem se.',
      'Reyes has a six written in the corner of her display and she keeps touching it, Admiral, sir. I haven\'t asked.')),
    kdyz('trg-ludmila-doma', [flag(vyresena(LUDMILA)), bliz(LUDMILA, BOJE, 4_000_000)],
      { kind: 'objectiveComplete', objectiveId: 'obj-ludmila' }),
    kdyz('trg-ludmila-pryc', [znicena(LUDMILA)], { kind: 'objectiveFail', objectiveId: 'obj-ludmila' }),

    ...kTice(KONVOJ, 4).map((k, i) => kdyz(`trg-konec-${i}`, k.map(znicena),
      { kind: 'loseMission', text: p('Čtyři lodě ze šesti jsou pryč. Tomu už nikdo neřekne konvoj.', 'Four ships of six are gone. Nobody would call that a convoy any more.') })),
    ...kTice(KONVOJ, 3).map((k, i) => kdyz(`trg-rozbit-${i}`, k.map(znicena), nastav('konvoj-rozbit'))),
    kdyz('trg-dauntless', [znicena(DAUNTLESS)],
      { kind: 'loseMission', text: p('Dauntless je pryč a konvoj letí dál bez světel.', 'Dauntless is gone and the convoy flies on without lights.') }),
    kdyz('trg-vanice', [znicena(VANICE)], rec('comms',
      'Vánice přestala vysílat, pane. Zbytek konvoje se ptá, kde má letět, tak říkám, že za námi.',
      'Vánice has stopped transmitting, sir. The rest of the convoy\'s asking where to go, so I\'m telling them behind us.')),
    kdyz('trg-vyhra', KONVOJ.map(id => flag(vyresena(id))),
      { kind: 'objectiveComplete', objectiveId: 'obj-konvoj' },
      { kind: 'winMission', text: p('Konvoj je za hyperlimitem. Stanice na Pomezí budou mít čím svítit.', 'The convoy is past the hyper limit. The stations in the Marches will have something to burn.') }),
  ],
}

export const mise18: BalikMise = {
  scenario,
  uzel: { x: 350, y: 60, requires: 'mission17' },
  en: {
    title: 'Convoy of Death',
    briefing:
      'Six freighters are carrying fuel, medicine and food to the stations in the Marches. You have '
      + 'two destroyers, Dauntless and Vánice. Imperial raiders will come more than once and from a '
      + 'different side each time. Keep at least one ship with the convoy; her counter-missiles '
      + 'protect the freighters around her as well. Ludmila has a tired ring and is falling behind. '
      + 'A strange ship that wants to join can be ordered to heave to with the same order you use to '
      + 'demand surrender. Bring as many ships as you can to the jump buoy. Four lost means the end.',
    objectives: {
      'obj-konvoj': 'Bring the convoy to the jump buoy (three ships lost at most)',
      'obj-ludmila': '(Optional) Ludmila makes it',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Admirálové většinou neveleli dvěma torpédoborcům. Většinou jich ale také měli víc. '
        + 'Stoupáš na můstek Dauntless poprvé po šesti letech a tvoje křeslo je níž, než si pamatuješ. '
        + 'Za oknem stojí šest nákladních lodí a na jejich palubách sto devadesát osm lidí, kteří '
        + 'dostali rozkazy na jedné stránce: držte se u sebe, nevysílejte, nečekejte na nikoho. '
        + 'Námořníci téhle trase říkají jménem, které v rozkazech není. Reyes si před odletem '
        + 'opsala seznamy posádek a na dotaz odpověděla, že je to kvůli hmotnosti.',
      epilog:
        'Stanice na Pomezí svítí a na třech z nich už se nestojí fronta na vodu. Admiralita si '
        + 'z tvého hlášení vypsala jediné číslo a poslala další konvoj. A pak ještě něco: obálku '
        + 's fotografiemi loděnice Santa Brígida, kde stojí v řadě tři rozestavěné trupy a tedy '
        + 'i příští rok nájezdů. Půjčují ti Praporec. Rozkaz má tři slova: udeř a zmiz.',
      epilogLose:
        'Konvoj nedoletěl. Na stanicích Pomezí zhasnou nejdřív reklamy, potom chodby a nakonec '
        + 'nemocnice. Další konvoj vypluje za tři týdny, bude-li s čím.',
    },
    en: {
      prolog:
        'Admirals do not as a rule command two destroyers. As a rule they also have more of them. '
        + 'You step onto Dauntless\'s bridge for the first time in six years and the chair is lower '
        + 'than you remember. Outside the window lie six freighters with a hundred and ninety-eight '
        + 'people aboard, who have been given their orders on a single page: stay together, do not '
        + 'transmit, wait for no one. The sailors have a name for this route that is not in the '
        + 'orders. Before departure Reyes copied out the crew lists, and when asked she said it was '
        + 'to do with the mass.',
      epilog:
        'The stations in the Marches have their lights on, and at three of them people no longer '
        + 'queue for water. The Admiralty copied a single number out of your report and sent the '
        + 'next convoy. Then it sent something else: an envelope of photographs of the Santa '
        + 'Brígida yard, where three unfinished hulls stand in a row, and with them next year\'s '
        + 'raids. You are being lent Praporec. The order is three words long: strike and vanish.',
      epilogLose:
        'The convoy did not arrive. On the stations in the Marches the advertisements will go dark '
        + 'first, then the corridors and finally the hospitals. The next convoy sails in three '
        + 'weeks, if there is anything to sail in.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm18-rozbit', when: { outcome: 'win', flag: 'konvoj-rozbit' },
        place: t('Můstek Dauntless, za hyperlimitem', 'Bridge of Dauntless, past the hyper limit'),
        lines: [
          r('tactical', 'Doletěly tři. Druhá půlka je na zvláštním listu, jméno po jménu.',
            'Three arrived. The other half is on a separate sheet, name by name.'),
          r('comms', 'Já ty jejich kanály nechal otevřené, Reyes. Kdyby někdo.', 'I\'ve left their channels open, Reyes. In case anybody.'),
          r('tactical', 'Kolik jich je?', 'How many?'),
          r('comms', 'Tři. Ty je přece máš napsaný.', 'Three. You\'ve got them written down.'),
          r('engineer', 'Na Sázavě nás čekali s guláškem, šéfe. Navařili pro šest posádek.',
            'They were waiting for us with goulash at Sázava, skipper. They\'d cooked for six crews.'),
          r('soames', 'A co se s tím dělá, když jich přiletí půlka?', 'And what do you do with it when half of them turn up?'),
          r('engineer', 'Sní se to, pane Soamesi. Sednete si a sníte to.', 'You eat it, Mr Soames. You sit down and you eat it.'),
          sami('xo', 'Reyes zase počítá. Tentokrát si všimněte, kdy skončí, admirále.',
            'Reyes is counting again. This time, take note of when she stops, Admiral.'),
        ],
      },
      {
        id: 'm18-udrzen', when: { outcome: 'win' },
        place: t('Jídelna Dauntless, u Sázavy', 'Mess deck of Dauntless, off Sázava'),
        lines: [
          r('tactical', 'Šest lodí. Sto devadesát osm lidí.', 'Six ships. One hundred and ninety-eight people.', { notFlag: 'ztrata-lode' }),
          r('tactical', 'Kdo nedoletěl, toho mám na zvláštním listu.', 'Those who did not arrive are on a separate sheet.', { flag: 'ztrata-lode' }),
          r('comms', 'Ty zase počítáš. Od Cádizu jsi to nedělala.', 'You\'re counting again. You haven\'t done that since Cádiz.'),
          r('tactical', 'Ano.', 'Yes.'),
          r('comms', 'A pomáhá to?', 'Does it help?'),
          r('tactical', 'Ne. Ale vychází to.', 'No. But it adds up.'),
          r('soames', 'Stella Maris nám popřála šťastnou cestu a já jí poděkoval. Tu nahrávku bych rád smazal.',
            'Stella Maris wished us a pleasant voyage and I thanked her. I\'d quite like to erase that recording.', { notFlag: 'stella-vyzvana' }),
          r('soames', 'Zeptal jsem se jí na mouku a ona vystřelila. Od té doby se bojím ptát kuchaře.',
            'I asked her about the flour and she opened fire. I\'ve been scared to ask the cook anything since.', { flag: 'stella-vyzvana' }),
          r('engineer', 'Dva kontejnery byly kapusta, šéfe. Na Sázavě se seběhli napřed ke kapustě a až pak k lékům.',
            'Two of the containers were cabbage, skipper. At Sázava they ran for the cabbage first and the medicine second.'),
        ],
      },
      {
        id: 'm18-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('tactical', 'Sto devadesát osm. Začínala jsem na sto devadesáti osmi.', 'One hundred and ninety-eight. That is the number I started from.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  outcomes: [{
    id: 'm18',
    options: [
      { id: 'rozbit', when: { flag: 'konvoj-rozbit' }, trust: { tactical: -1 } },
      { id: 'udrzen', when: {}, trust: { tactical: 1, xo: 1 } },
    ],
  }],
  skore: { par: 6_000, mult: 1.7, maxCilu: 2 },
}
