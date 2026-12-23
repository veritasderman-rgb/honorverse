/**
 * Mise 19: Meteorický déšť. Praporec proletí loděnicí Santa Brígida a zmizí.
 * Dovnitř tiše (klín vypnutý, stráže spí) nebo hlasitě (rychleji, ale všichni
 * vzhůru), plošiny na doky, únik jednou ze dvou drah před přesilou.
 */
import type { Scenario } from '../../sim/types'
import { r, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, kTice, mimo, nastav, slovnik, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const PRAPOREC = 1
const DOKY = [2, 3, 4]
const STRAZE = [5, 6, 7]
const BOJE_BLIZKA = 8
const BOJE_DALEKA = 9
const REAKCE = [9191, 9192, 9193]

const s = slovnik()
const { p, zprava, volani, rec } = s

const DOK = {
  classId: 'station-zeta', side: 'enemy' as const, doctrine: 'dok', wedgeOn: false, throttle: 0,
  // trup skoro plný, ale bez štítů: na pouhou výzvu se dok nevzdá, na salvy ano
  hull: 560, missiles: 20, cms: 70, decoys: 0, vel: { x: 0, y: 0 },
  subsystems: { impellerFwd: 1, impellerAft: 1, sidewallPort: 0, sidewallStbd: 0, tubesPort: 0.3, tubesStbd: 0.3,
    energyPort: 0, energyStbd: 0, pdlc: 0.15, cm: 0.2, sensors: 1, ecm: 0.3 },
}

const scenario: Scenario = {
  id: 'mission19',
  title: 'Meteorický déšť',
  briefing:
    'Loděnice Santa Brígida staví tři nové lodě. Praporec proletí soustavou spolu s meteorickým '
    + 'rojem, rozbije aspoň dva doky ze tří a zmizí na druhé straně. Letíš setrvačností a s '
    + 'vypnutým klínem; dokud ho nezapneš, stráže tě mají za kámen a probudí se až zblízka. '
    + 'Plošiny jsou jen na jeden odpal, vyber jim cíl předem. Po útoku přiletí reakční svaz a '
    + 'v dlouhé přestřelce s ním prohraješ. Ven vedou dvě dráhy: krátká k bóji Sever a dlouhá '
    + 'k bóji Jih.',
  seed: 42802190,
  ambient: '#0d2a2c',
  hyperlimit: { kind: 'circle', center: { x: 0, y: 0 }, radius: 48_000_000 },
  decor: [
    { kind: 'asteroids', center: { x: -26_000_000, y: 7_000_000 }, radius: 15_000_000, count: 90, seed: 190 },
    { kind: 'asteroids', center: { x: 14_000_000, y: -6_000_000 }, radius: 9_000_000, count: 45, seed: 191 },
  ],
  ships: [
    { classId: 'bc-praporec', side: 'player', name: 'ANS Praporec', doctrine: 'player',
      pos: { x: -44_000_000, y: 12_000_000 }, vel: { x: 11_000, y: -3_000 }, wedgeOn: false },
    { ...DOK, name: 'Dok Uno', pos: { x: 0, y: 1_200_000 },
      desc: p('Dok Uno: rozestavěný křižník, kostra hotová, posádka zatím na papíře.',
        'Dock Uno: a cruiser under construction, the frame complete, the crew still on paper.') },
    { ...DOK, name: 'Dok Dos', pos: { x: 2_600_000, y: -1_800_000 },
      desc: p('Dok Dos: druhý trup. Podle plánu se spouští za čtyři měsíce.',
        'Dock Dos: the second hull. Launch is scheduled in four months.') },
    { ...DOK, name: 'Dok Tres', pos: { x: -1_400_000, y: -4_200_000 }, hull: 620,
      desc: p('Dok Tres: největší z trojice, stojí bokem u skladu munice.',
        'Dock Tres: the largest of the three, off to one side by the ammunition store.') },
    { classId: 'bc-aragon', side: 'enemy', name: 'IDS Ávila', doctrine: 'freighter', missiles: 120,
      pos: { x: -7_000_000, y: 6_000_000 }, vel: { x: 0, y: 150 }, throttle: 0.7 },
    { classId: 'cl-sevilla', side: 'enemy', name: 'IDS Segovia', doctrine: 'freighter', missiles: 120,
      pos: { x: 5_000_000, y: -6_500_000 }, vel: { x: 0, y: 150 }, throttle: 0.7 },
    { classId: 'cl-sevilla', side: 'enemy', name: 'IDS Soria', doctrine: 'freighter', missiles: 120,
      pos: { x: 7_000_000, y: 5_000_000 }, vel: { x: 0, y: -150 }, throttle: 0.7 },
    { classId: 'merch-freighter', side: 'neutral', name: 'Sever', doctrine: 'buoy',
      pos: { x: 46_000_000, y: 14_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Bod úniku Sever. Kratší cesta ven, kterou navrhl praporčík Soames.',
        'Exit point Sever. The shorter way out, as proposed by Ensign Soames.') },
    { classId: 'merch-freighter', side: 'neutral', name: 'Jih', doctrine: 'buoy',
      pos: { x: 32_000_000, y: -40_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Bod úniku Jih. Delší cesta, dál od všeho, co by mohlo přiletět.',
        'Exit point Jih. The longer way, further from anything that might turn up.') },
    { classId: 'planet', side: 'neutral', name: 'Brígida', doctrine: 'buoy',
      pos: { x: 6_000_000, y: 11_000_000 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Brígida: železo, prach a město pro dělníky z loděnice, které má jednu ulici.',
        'Brígida: iron, dust and a town for the yard workers that has one street.') },
  ],
  objectives: [
    { id: 'obj-doky', text: 'Znič aspoň dva doky ze tří', state: 'open' },
    { id: 'obj-unik', text: 'Unikni za hyperlimit u bóje Sever nebo Jih', state: 'open' },
    { id: 'obj-treti', text: '(Volitelné) Znič všechny tři doky', state: 'open' },
  ],
  triggers: [
    ...vyrazeni(DOKY),
    kdyz('trg-ticho', 15, rec('xo',
      'Klín nechte vypnutý, admirále. Mezi kameny je nejnápadnější ten, který zrychluje.',
      'Leave the wedge off, Admiral. Among rocks, the one that stands out is the one that accelerates.')),
    kdyz('trg-trysky', 40, rec('lindqvist',
      'Reaktor šeptá, admirále. Vysvětlila jsem mu proč a myslím, že to pochopil.',
      'The reactor is whispering, Admiral. I explained why, and I believe he understood.')),
    kdyz('trg-pocet', 90, rec('tactical',
      'Tři doky, tři stráže, jedna z nich bitevní křižník. Plošiny: šestatřicet raket, jeden odpal.',
      'Three docks, three guards, one of them a battlecruiser. Pods: thirty-six missiles, one launch.')),
    kdyz('trg-m18u', [cas(160), flag('choice:m18:udrzen')], rec('tactical',
      'Tři trupy na skluzu. U konvoje jsme jich potkali šest, tyhle tři už tam nepoletí.',
      'Three hulls on the slips. We met six at the convoy; these three will not be going.')),
    kdyz('trg-m18r', [cas(160), flag('choice:m18:rozbit')], rec('tactical',
      'Tři trupy na skluzu. Nám nedoletěly také tři.', 'Three hulls on the slips. We are three short as well.')),
    // Havel a Soames spolu mluví
    kdyz('trg-dopis-1', [cas(420), bezFlagu('poplach')], rec('soames',
      'Brácha mi psal, že jste u Cádizu dva dny šeptali a jedli studené, pane Havle.',
      'My brother wrote that you lot whispered for two days at Cádiz and ate everything cold, Mr Havel.')),
    kdyz('trg-dopis-2', [cas(445), bezFlagu('poplach')], rec('engineer',
      'Psal. A co psal o mně?', 'He wrote. And what did he write about me?')),
    kdyz('trg-dopis-3', [cas(470), bezFlagu('poplach')], rec('soames',
      'Že si u práce zpíváte a že je to na stížnost.', 'That you sing while you work and somebody ought to complain.')),
    kdyz('trg-dopis-4', [cas(500), bezFlagu('poplach')], rec('engineer',
      'To byl on, kdo zpíval. Já ho jenom doprovázel.', 'He was the one singing. I only did the harmony.')),
    kdyz('trg-draha', 900, rec('soames',
      'Únikovou dráhu mám, pane admirále, k bóji Sever. Počítal jsem ji třikrát a jednou vyšla jinak.',
      'I\'ve got the exit track, Admiral, sir, out to the Sever buoy. I worked it out three times and one of them came out different.')),
    kdyz('trg-draha-xo', 925, rec('xo',
      'Viděla jsem ji. Letíme po ní, praporčíku, pokud admirál nevybere jih.',
      'I have seen it. We fly it, Ensign, unless the Admiral prefers the south.')),
    kdyz('trg-draha-okafor', 950, rec('comms',
      'Ona vám ji neopravila, Soamesi. Víte, že jsem na tohle čekal čtyři roky?',
      'She didn\'t correct it, Soames. Do you know I waited four years for that?')),

    // poplach: zapnutý klín na dálku, blízký průlet, nebo zásah
    ...STRAZE.map(id => kdyz(`trg-klin-${id}`,
      [{ kind: 'wedgeOn', shipId: PRAPOREC }, bliz(PRAPOREC, id, 34_000_000)], nastav('poplach'))),
    ...STRAZE.map(id => kdyz(`trg-zblizka-${id}`, [bliz(PRAPOREC, id, 6_000_000)], nastav('poplach'))),
    ...DOKY.map(id => kdyz(`trg-zasah-${id}`, [{ kind: 'hullBelow', shipId: id, fraction: 0.6 }], nastav('poplach'))),
    ...DOKY.map(id => kdyz(`trg-dok-dolu-${id}`, [flag(mimo(id))], nastav('poplach'))),
    kdyz('trg-poplach', [flag('poplach')],
      ...STRAZE.map(id => doktrina(id, 'hunter')),
      volani('enemy-captain',
        'IDS Ávila: „Loděnice, ten kámen má klín! Všechny stráže na něj a zavolejte reakční svaz.“',
        'IDS Ávila: "Yard, that rock has a wedge! All guards on it, and get me the reaction squadron."'),
      { kind: 'hyperArrival', delay: 1_150, flag: 'reakce-tu',
        text: p('Loděnice volá o pomoc. Reakční svaz bude v soustavě asi za devatenáct minut.',
          'The yard is calling for help. The reaction squadron will be in the system in about nineteen minutes.'),
        arrivalText: p('Reakční svaz je tady: dva bitevní křižníky a těžký křižník na severu.',
          'The reaction squadron is here: two battlecruisers and a heavy cruiser to the north.'),
        ships: [
          { id: REAKCE[0], classId: 'bc-aragon', side: 'enemy', name: 'IDS Vengador', doctrine: 'hunter',
            pos: { x: 42_000_000, y: 38_000_000 }, vel: { x: -700, y: -4_600 } },
          { id: REAKCE[1], classId: 'bc-aragon', side: 'enemy', name: 'IDS Justiciero', doctrine: 'hunter',
            pos: { x: 43_500_000, y: 38_500_000 }, vel: { x: -700, y: -4_600 } },
          { id: REAKCE[2], classId: 'ca-burgos', side: 'enemy', name: 'IDS Jaén', doctrine: 'hunter',
            pos: { x: 40_500_000, y: 38_500_000 }, vel: { x: -700, y: -4_600 } },
        ] }),
    kdyz('trg-poplach-havel', [flag('poplach'), bliz(PRAPOREC, DOKY[0], 34_000_000)], rec('engineer',
      'Tak teď ji nechte zařvat, šéfe. Už jí to šeptání lezlo na nervy.',
      'Now let her roar, skipper. All that whispering was getting on her nerves.')),
    ...kTice(DOKY, 2).map((k, i) => kdyz(`trg-dva-${i}`, k.map(id => flag(mimo(id))), nastav('doky-splneno'))),
    kdyz('trg-splneno', [flag('doky-splneno')],
      { kind: 'objectiveComplete', objectiveId: 'obj-doky' }, rec('xo',
        'Dva doky. Třetí by byl hezký, ale nikdo ho po nás nechce, admirále.',
        'Two docks. A third would be pretty, but nobody has asked us for it, Admiral.')),
    kdyz('trg-treti', DOKY.map(id => flag(mimo(id))),
      { kind: 'objectiveComplete', objectiveId: 'obj-treti' }, nastav('treti-dok')),
    kdyz('trg-dok-lide', [flag('doky-splneno')], rec('comms',
      'Loděnice nás posílá do háje, pane, a z člunů je slyšet, že je v nich plno. Vypadá to, že většina stihla utéct.',
      'The yard\'s telling us where to go, sir, and you can hear the boats are full. Looks like most of them got out.')),
    kdyz('trg-prevaha', [flag('reakce-tu')], rec('tactical',
      'Reakční svaz: čtyřiatřicet šachet na bok. My deset a rychlost.',
      'Reaction squadron: thirty-four tubes a side. We have ten, and speed.')),
    kdyz('trg-prevaha-xo', [flag('reakce-tu'), { kind: 'distanceAbove', shipA: PRAPOREC, shipB: BOJE_BLIZKA, distance: 14_000_000 }], rec('xo',
      'Udeřili jsme. Druhá půlka rozkazu zní zmizet, admirále.',
      'We have struck. The other half of the order is to vanish, Admiral.')),

    ...[BOJE_BLIZKA, BOJE_DALEKA].flatMap(b => [
      kdyz(`trg-vyhra-${b}`, [flag('doky-splneno'), bliz(PRAPOREC, b, 7_000_000)],
        ...(b === BOJE_BLIZKA ? [nastav('soamesova-draha')] : []),
        { kind: 'objectiveComplete', objectiveId: 'obj-unik' },
        { kind: 'winMission', text: p('Praporec je za hyperlimitem. Loděnice Santa Brígida dnes nic nespustí.', 'Praporec is past the hyper limit. The Santa Brígida yard will launch nothing today.') }),
      kdyz(`trg-naprazdno-${b}`, [bezFlagu('doky-splneno'), bliz(PRAPOREC, b, 5_000_000)],
        { kind: 'loseMission', text: p('Praporec proletěl soustavou a doky stojí dál. Příště už budou vzhůru.', 'Praporec flew through the system and the docks still stand. Next time they will be awake.') }),
    ]),
    kdyz('trg-prohra', [znicena(PRAPOREC)],
      { kind: 'loseMission', text: p('ANS Praporec zůstal v roji, z kterého si půjčil jméno mise.', 'ANS Praporec stayed behind in the swarm that gave the mission its name.') }),
    // kdo soustavu mine bez výsledku, nesmí letět navěky
    kdyz('trg-dlouho', 14_000,
      { kind: 'loseMission', text: p('Palivo na návrat došlo. Nájezd, který trvá čtyři hodiny, je návštěva.', 'There is no fuel left for the way home. A raid that takes four hours is a visit.') }),
  ],
}

export const mise19: BalikMise = {
  scenario,
  uzel: { x: 330, y: 190, requires: 'mission18' },
  en: {
    title: 'Meteor Shower',
    briefing:
      'The Santa Brígida yard is building three new ships. Praporec will cross the system in the '
      + 'company of a meteor swarm, break at least two of the three docks and vanish on the far '
      + 'side. You are coasting with your wedge off; until you light it the guards take you for a '
      + 'rock and will only wake at close range. The pods are good for a single launch, so choose '
      + 'their target beforehand. After the strike a reaction squadron will arrive, and you will '
      + 'lose a long exchange with it. There are two ways out: the short one to the Sever buoy and '
      + 'the long one to the Jih buoy.',
    objectives: {
      'obj-doky': 'Destroy at least two of the three docks',
      'obj-unik': 'Escape past the hyper limit at the Sever or Jih buoy',
      'obj-treti': '(Optional) Destroy all three docks',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Praporec si tě pamatuje. Kdysi jsi s ním u Keravu přepadl zlatou flotilu a v tvojí '
        + 'kajutě pořád nejde dovřít skříň. Teď letíš vedle deseti tisíc kamenů, které v téhle '
        + 'soustavě padají jednou za jedenáct let, a snažíš se být desetitisící první. Klín je '
        + 'vypnutý, světla také. Dole ve strojovně sedí Havel s Viktorem Soamesem u jedné termosky, '
        + 'a i když si nemají moc co říct, ani jeden zatím neodešel.',
      epilog:
        'Snímky z loděnice dorazily na Admiralitu dřív než ty. Junta oznámila, že Santa Brígidu '
        + 'zasáhl meteorický roj, a je to poprvé, co jsi s jejím hlášením skoro souhlasil. Na jihu '
        + 'mezitím Impérium zkouší, jestli Kaledon vydrží sám, a Kaledon o pomoc nepožádal. Poslal '
        + 'jen pozvánku na bohoslužbu, s přiloženým seznamem lodí, které nemají velitele. '
        + 'Admiralita usoudila, že pozvánka je určena tobě.',
      epilogLose:
        'Santa Brígida spustila tři lodě podle plánu a jednu z nich pokřtila Meteoro. V Doradě se '
        + 'tomu smáli celý týden.',
    },
    en: {
      prolog:
        'Praporec remembers you. You once took her to Kerav to ambush the treasure fleet, and the '
        + 'locker in your cabin still will not close. Now you are flying beside ten thousand rocks '
        + 'that fall through this system once every eleven years, doing your best to be the ten '
        + 'thousand and first. The wedge is off and so are the lights. Down in engineering Havel '
        + 'and Viktor Soames are sharing a thermos, and although they have little to say to each '
        + 'other, neither of them has left yet.',
      epilog:
        'The pictures from the yard reached the Admiralty before you did. The junta announced that '
        + 'Santa Brígida had been struck by a meteor swarm, and for the first time you very nearly '
        + 'agreed with one of its communiqués. In the south, meanwhile, the Empire is testing '
        + 'whether Caledon can stand alone, and Caledon has not asked for help. It has merely sent '
        + 'an invitation to a church service, with a list attached of ships that have no commander. '
        + 'The Admiralty has concluded that the invitation is meant for you.',
      epilogLose:
        'Santa Brígida launched three ships on schedule and christened one of them Meteoro. They '
        + 'laughed about it in Dorada for a week.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm19-rezerva', when: { outcome: 'win' },
        place: t('Můstek Praporce, čtvrtá hodina v hyperprostoru', 'Bridge of Praporec, fourth hour in hyper'),
        lines: [
          r('tactical', 'Tři doky. Sedm set lidí stihlo do člunů, čtyřicet ne.', 'Three docks. Seven hundred people made it to the boats. Forty did not.', { flag: 'treti-dok' }),
          r('tactical', 'Dva doky. Pět set lidí stihlo do člunů, třicet ne.', 'Two docks. Five hundred people made it to the boats. Thirty did not.', { notFlag: 'treti-dok' }),
          r('xo', 'Praporčíku, ve vaší dráze byla chyba. Čtyři minuty.', 'Ensign, there was an error in your track. Four minutes.'),
          r('soames', 'Počítal jsem od odpalu. A odlétali jsme až po dopadu.', 'I counted from the launch. And we didn\'t leave until the impact.'),
          r('xo', 'Správně.', 'Correct.'),
          r('soames', 'Vy jste to věděla, když jste řekla, že po ní letíme.', 'You knew that when you said we\'d fly it.'),
          r('xo', 'Věděla. Také jste tam měl pět minut rezervy a nikde napsáno proč.', 'I did. You had also put in five minutes of reserve and nowhere written down why.'),
          r('soames', 'Nebyl jsem si jistý, tak jsem přidal. Přišlo mi hloupé to psát.', 'I wasn\'t sure, so I added some. It felt stupid to write that down.'),
          r('engineer', 'Váš brácha dával ke všemu palec navíc, pane Soamesi. Taky se vždycky tvářil, že to tak vyšlo.',
            'Your brother put an extra inch on everything, Mr Soames. He always made out it had just come out that way, too.'),
        ],
      },
      {
        id: 'm19-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Loděnice hlásí směnu jako obvykle, pane.', 'The yard reports business as usual, sir.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 6_500, mult: 1.7, maxCilu: 3 },
}
