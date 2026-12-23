/**
 * Mise 14: „Karanténa" (dva torpédoborce, čtyři nákladní lodě).
 * Kontrola = být do 900 tis. km: zastavené lodi stačí 90 s, za letu 240 s.
 * Argonautka utíká, protože má strach (z Kolchidy, ne z nás). Kolchida je
 * vzorně zdvořilá a ozbrojená. Dvě řešení:
 *   - sevřít ji oběma torpédoborci najednou → vzdá se bez výstřelu,
 *   - vyzvat ji zdálky nebo přiletět sám → shodí masku a bojuje se.
 * Výstřel na skutečného neutrála misi prohrává (hlídá sim přes `inspect`).
 *
 * Id lodí: 1 = ANS Dauntless, 2 = ANS Konipas, 3 = Argonautka, 4 = Santa
 * Rita, 5 = Kolchida (běžec), 6 = Vranka, 7 = karanténní bóje.
 */
import type { Scenario, TriggerCondition } from '../../sim/types'
import { r, t } from '../posadka/pomucky'
import { bliz, cas, dal, flag, kdyz, nastav, neni, vyrazen, zapisnik, znicena, type Lod, type Trigger } from './dejstvi3.pomucky'
import type { BalikMise } from './typy'

const DAUNTLESS = 1
const KONIPAS = 2
const ARGONAUTKA = 3
const SANTA_RITA = 4
const KOLCHIDA = 5
const VRANKA = 6
const BOJE = 7
const NEUTRALOVE = [ARGONAUTKA, SANTA_RITA, VRANKA]
const CARA = { x: 72_000_000, y: 0 }

const { texty, x, rekne, rec, zprava, vyhra, prohra } = zapisnik()

const loseText = {
  cs: 'Stříleli jsme na loď, která nic neprovedla. Karanténa tím skončila a my s ní.',
  en: 'We fired on a ship that had done nothing. That ends the quarantine, and us with it.',
}
const nakladni = (name: string, px: number, py: number, v: number, desc: [string, string], cs: string, en: string): Lod => ({
  classId: 'merch-freighter', side: 'neutral', name, doctrine: 'freighter',
  pos: { x: px, y: py }, vel: { x: v, y: 0 }, throttle: 0.1,
  nav: { kind: 'course', dest: { ...CARA }, arriveAtRest: false },
  desc: x(...desc), inspect: { reply: 'comply', text: { cs, en }, loseText },
})
/** loď je do 900 tis. km od kontrolované dost dlouho */
const uLodi = (id: number, s: number): TriggerCondition => ({
  kind: 'holdZone', shipA: id, distance: 900_000, t: s, label: { cs: 'Kontrola', en: 'Inspection' },
})
const kontrola = (id: number): Trigger[] => [
  kdyz(`trg-kontrola-${id}`, [neni(`hotovo-${id}`), flag(`halted:${id}`), uLodi(id, 90)], nastav(`ok-${id}`), nastav(`hotovo-${id}`)),
  kdyz(`trg-kontrola-let-${id}`, [neni(`hotovo-${id}`), neni(`halted:${id}`), uLodi(id, 240)], nastav(`ok-${id}`), nastav(`hotovo-${id}`)),
  kdyz(`trg-ujela-${id}`, [neni(`hotovo-${id}`), bliz(id, BOJE, 9_000_000)],
    nastav(`ujela-${id}`), nastav(`hotovo-${id}`), { kind: 'objectiveFail', objectiveId: 'obj-neutral' },
    zprava('Loď prošla karanténní čárou bez kontroly.', 'A ship has crossed the quarantine line uninspected.')),
]
const sevreni = (shipId: number): TriggerCondition => ({
  kind: 'holdZone', shipId, shipA: KOLCHIDA, distance: 1_300_000, t: 60, label: { cs: 'Sevření', en: 'Boxed in' },
})

const scenario: Scenario = {
  id: 'mission14',
  title: 'Karanténa',
  briefing:
    'Čtyři nákladní lodě přeložily v Almadénu cizí bedny a míří k hyperlimitu. Jedna z nich je ozbrojená a neřekne ti která. '
    + 'Máš ANS Dauntless a ANS Konipas. Každou loď zkontroluj dřív, než doletí ke karanténní bóji.\n\n'
    + 'Kontrola: drž se do 900 tis. km od lodi. Když ji vyzveš a ona zastaví, stačí 90 vteřin, za letu to trvá 240.\n\n'
    + 'Běžec se vzdá bez výstřelu, jen když ho sevřeš oběma torpédoborci naráz. Osamocený torpédoborec si troufne přeprat. '
    + 'Výstřel na nevinnou loď znamená konec mise.',
  seed: 42712014,
  ambient: '#2a2412',
  hyperlimit: { kind: 'lineX', x: 72_000_000 },
  ships: [
    {
      classId: 'dd-vichr', side: 'player', name: 'ANS Dauntless', doctrine: 'player',
      pos: { x: 58_000_000, y: 1_500_000 }, vel: { x: 0, y: 0 },
    },
    {
      classId: 'dd-vichr', side: 'player', name: 'ANS Konipas', doctrine: 'player',
      pos: { x: 58_000_000, y: -1_500_000 }, vel: { x: 0, y: 0 },
    },
    nakladni('Argonautka', 33_000_000, -6_000_000, 1_500,
      ['Rodinná nákladní loď z Pomezí. Na bok jí někdo ručně domaloval ženskou koncovku.',
        'A family freighter from the Marches. Somebody has painted the feminine ending on her side by hand.'],
      'Zastavuju, prosím vás, nestřílejte! A hlavně mi nestůjte v cestě, až zastaví ta Kolchida.',
      'I\'m stopping, please don\'t shoot! And for pity\'s sake don\'t block my way when that Kolchida pulls up.'),
    nakladni('Santa Rita', 38_000_000, 6_000_000, 1_300,
      ['Doradská nákladní loď s kaplí v podpalubí. Veze obilí a čtyřicet poutníků, kteří si spletli termín.',
        'A Doradan freighter with a chapel below decks. She carries grain and forty pilgrims who got the date wrong.'],
      'Santa Rita zastavuje, bratři. Kdo z vás je katolík, stihne večerní mši.',
      'Santa Rita is stopping, brothers. Any Catholics among you are in time for evening Mass.'),
    {
      classId: 'merch-qship', side: 'neutral', name: 'Kolchida', doctrine: 'freighter',
      pos: { x: 22_000_000, y: 2_000_000 }, vel: { x: 1_600, y: 0 }, throttle: 0.07,
      nav: { kind: 'course', dest: { ...CARA }, arriveAtRest: false },
      // přestavba narychlo: část šachet se zasekla pod plachtou
      hull: 150, missiles: 24, cms: 45,
      subsystems: {
        impellerFwd: 1, impellerAft: 1, sidewallPort: 0.8, sidewallStbd: 0.8, tubesPort: 0.5, tubesStbd: 0.5,
        energyPort: 0.4, energyStbd: 0.4, pdlc: 0.8, cm: 0.8, sensors: 1, ecm: 0.7,
      },
      desc: x('Nákladní loď se vzorně vyplněným manifestem. Každá kolonka, každé razítko, i to nepovinné.',
        'A freighter with an exemplary manifest. Every box, every stamp, including the optional one.'),
      inspect: {
        reply: 'run', doctrine: 'hunter',
        text: { cs: 'Kolchida má všechny papíry v pořádku. Tohle je k nim příloha.', en: 'Kolchida\'s papers are all in order. This is the appendix.' },
      },
    },
    nakladni('Vranka', 12_000_000, -3_000_000, 1_600,
      ['Trampová loď. Zpožděná, špinavá a pojištěná na dvojnásobek.', 'A tramp freighter. Late, dirty and insured for twice her worth.'],
      'Vranka stojí. Stejně nám zrovna chcíp motor, tak si poslužte.', 'Vranka\'s stopped. Engine\'s just died anyway, so help yourselves.'),
    {
      classId: 'probe', side: 'neutral', name: 'Karanténní bóje', doctrine: 'buoy',
      pos: { ...CARA }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: x('Konec karanténního pásma. Kdo proletí kolem bóje, toho už zastavit nesmíme.',
        'The end of the quarantine zone. Once a ship is past the buoy we have no right to stop her.'),
    },
  ],
  objectives: [
    { id: 'obj-bezec', text: 'Najdi ozbrojenou loď a zastav ji', state: 'open' },
    { id: 'obj-neutral', text: 'Zkontroluj všechny ostatní lodě', state: 'open' },
  ],
  triggers: [
    rec('trg-stul', [cas(15)],
      ['engineer', 'Slyšíte, jak vrže, šéfe? Ona nás poznala, a ten šroub v madle jsem utahoval ještě já.',
        'Hear her creak, skipper? She knows us, and that screw in the handrail, I tightened it myself.'],
      ['lindqvist', 'Já ho loni vyměnila, šéfe. Promiňte.', 'I replaced it last year, Chief. Sorry.']),
    rec('trg-ctyri', [cas(50)],
      ['tactical', 'Čtyři lodě, dva torpédoborce. Nejrychlejší je u bóje za tři hodiny.', 'Four ships, two destroyers. The fastest reaches the buoy in three hours.']),
    rec('trg-vzorna', [cas(130)],
      ['comms', 'Santa Rita se modlí na otevřeném kanálu, Vranka nadává a Kolchida odpovídá na všechno do čtyř vteřin. Tak rychle mi nikdy žádná nákladní loď neodpověděla, pane.',
        'Santa Rita\'s praying on an open channel, Vranka\'s swearing, and Kolchida answers everything within four seconds. No freighter has ever answered me that fast, sir.']),
    // vystrašená kapitánka: utíká, jakmile uvidí torpédoborec
    ...[DAUNTLESS, KONIPAS].map(id => kdyz(`trg-argonautka-strach-${id}`,
      [neni('halted:3'), neni('hotovo-3'), bliz(id, ARGONAUTKA, 16_000_000)], nastav('strach'))),
    kdyz('trg-argonautka-utika', [flag('strach'), neni('halted:3')],
      nastav('runner-fleeing'), { kind: 'setDoctrine', shipId: ARGONAUTKA, doctrine: 'runner' },
      zprava('Argonautka zavěsila a dala plný tah k hyperlimitu.', 'Argonautka has hung up and gone to full throttle for the hyper limit.'),
      rekne('soames', 'Utíká! Jedna varovná přes příď, pane admirále, a je naše.', 'She\'s running! One warning shot across the bow, Admiral, sir, and she\'s ours.')),
    rec('trg-varovna', [flag('strach'), neni('halted:3'), cas(1)],
      ['xo', 'A když ta varovná nemine, praporčíku? Doženeme ji.', 'And if the warning shot does not miss, Ensign? We will catch her up.']),

    ...NEUTRALOVE.flatMap(kontrola),
    rec('trg-ok-3', [flag('ok-3')],
      ['comms', 'Kapitánka Jelínková, pane, její táta s námi letěl konvojem Pomezím. A neutíkala před námi: Kolchida jí dýchá na záda od Almadénu a má pod plachtou šachty.',
        'It\'s Captain Jelínková, sir, her dad flew with us in the convoy through the Marches. And it wasn\'t us she ran from: Kolchida\'s been on her tail since Almadén and has got tubes under that tarpaulin.']),
    rec('trg-ok-3-rekni', [flag('ok-3'), flag('choice:m02:rekni')],
      ['comms', 'Táta jí prý psal, že jste jim tehdy o těch pirátech řekl předem. Kvůli tomu nakonec zvedla.',
        'Her dad wrote home that you told them about the pirates up front that time. That\'s why she picked up in the end.']),
    rec('trg-ok-3-mlcet', [flag('ok-3'), flag('choice:m02:mlcet')],
      ['comms', 'A vzkazuje, že u nich doma se ví, že jste tehdy o těch pirátech věděl. Chtěla, abych vám to řekl.',
        'And she says that at home they know you knew about the pirates that time. She wanted me to tell you.']),
    rec('trg-ok-4', [flag('ok-4')],
      ['tactical', 'Santa Rita: obilí, čtyřicet poutníků. Jedna bedna mimo manifest.', 'Santa Rita: grain, forty pilgrims. One crate not on the manifest.']),
    rec('trg-ok-6', [flag('ok-6')],
      ['engineer', 'Vranka veze pračky, šéfe. Opravdický pračky, jednu jsem si zapnul.', 'Vranka\'s carrying washing machines, skipper. Real ones, I switched one on.']),

    // Kolchida: sevřená se vzdá, osamělému torpédoborci ukáže zuby
    // Kolchida má na mapě stejný kruh jako ostatní, jinak by ji prozradil
    kdyz('trg-kontrola-let-5', [neni('running:5'), neni('zastaven'), uLodi(KOLCHIDA, 240)]),
    // kruhy sevření až ve chvíli, kdy jsou u ní oba
    kdyz('trg-sevrena', [neni('running:5'), bliz(DAUNTLESS, KOLCHIDA, 1_300_000), bliz(KONIPAS, KOLCHIDA, 1_300_000),
      sevreni(DAUNTLESS), sevreni(KONIPAS)],
      nastav('zastaven'), nastav('hotovo-5'), { kind: 'setDoctrine', shipId: KOLCHIDA, doctrine: 'surrendered' },
      { kind: 'revealClass', shipId: KOLCHIDA },
      zprava('Kolchida vypíná řízení palby. Nepadl jediný výstřel.', 'Kolchida is powering down her fire control. Not a shot has been fired.'),
      rekne('enemy-captain', '„Dva torpédoborce, každý z jedné strany. Dobře, i na kapitulaci je formulář, pošlu vám ho vyplněný.“',
        '"Two destroyers, one on either side. Very well, there is a form for surrender too, I shall send it to you completed."')),
    ...([[DAUNTLESS, KONIPAS], [KONIPAS, DAUNTLESS]] as const).map(([blizko, daleko]) => kdyz(`trg-sam-${blizko}`,
      [neni('running:5'), neni('zastaven'), bliz(blizko, KOLCHIDA, 1_800_000), dal(daleko, KOLCHIDA, 10_000_000)],
      nastav('running:5'), { kind: 'setSide', shipId: KOLCHIDA, side: 'enemy' }, { kind: 'setDoctrine', shipId: KOLCHIDA, doctrine: 'hunter' },
      rekne('enemy-captain', '„Přiletěl jste sám? Kolchida má všechny papíry v pořádku, tohle je k nim příloha.“',
        '"You came alone? Kolchida\'s papers are all in order; this is the appendix."'))),
    kdyz('trg-maska', [flag('running:5'), neni('zastaven')],
      { kind: 'revealClass', shipId: KOLCHIDA },
      zprava('Kolchida odhazuje plachty. Pod nimi jsou raketové šachty!', 'Kolchida is throwing off her tarpaulins. There are missile tubes underneath!')),
    rec('trg-maska-xo', [flag('running:5'), neni('zastaven'), cas(1)],
      ['xo', 'Teď střílet smíte, admirále. Oba na ni, ale vyzvěte ji, než z ní nic nezbude.',
        'Now you may fire, Admiral. Both ships on her, but call on her to surrender while there is something left.'],
      ['lindqvist', 'Konipas hlásí štíty na devadesáti, admirále. Omlouvá se za těch deset.', 'Konipas reports sidewalls at ninety, Admiral. She apologises for the other ten.']),
    // už se vzdala: opožděná výzva z ní nepřítele neudělá
    {
      ...kdyz('trg-zastaven-drzi', [flag('zastaven'), flag('running:5')],
        { kind: 'setSide', shipId: KOLCHIDA, side: 'neutral' }, { kind: 'setDoctrine', shipId: KOLCHIDA, doctrine: 'surrendered' }),
      once: false,
    },
    ...vyrazen(KOLCHIDA),
    kdyz('trg-kolchida-hotovo', [flag('out-5')], nastav('hotovo-5')),
    kdyz('trg-obj-bezec', [flag('hotovo-5')], { kind: 'objectiveComplete', objectiveId: 'obj-bezec' }),
    rec('trg-nevim-kolik', [znicena(KOLCHIDA)],
      ['tactical', 'Kolchida zničena. A ne, praporčíku, nevím kolik.', 'Kolchida destroyed. And no, Ensign, I do not know how many.']),

    kdyz('trg-obj-neutral', [flag('ok-3'), flag('ok-4'), flag('ok-6')], { kind: 'objectiveComplete', objectiveId: 'obj-neutral' }),
    ...([[3, 4], [3, 6], [4, 6]] as const).map(([a, b]) => kdyz(`trg-lose-ujely-${a}-${b}`, [flag(`ujela-${a}`), flag(`ujela-${b}`)],
      prohra('Dvě lodě prošly bez kontroly. Karanténa, kterou projde každý druhý, je jenom drahá bóje.', 'Two ships went through uninspected. A quarantine that stops every other ship is just an expensive buoy.'))),
    kdyz('trg-lose-kolchida', [neni('hotovo-5'), neni('running:5'), bliz(KOLCHIDA, BOJE, 4_000_000)],
      prohra('Kolchida proletěla kolem bóje, poděkovala za spolupráci a skočila.', 'Kolchida flew past the buoy, thanked us for our cooperation and jumped.')),
    kdyz('trg-lose-dauntless', [znicena(DAUNTLESS)],
      prohra('Dauntless už nikdo neopraví. Zbytek lodí projel, zatímco nás vylovovali z člunů.', 'Nobody will be repairing Dauntless again. The rest of the ships went through while we were being picked out of the lifeboats.')),
    rec('trg-konipas', [znicena(KONIPAS)],
      ['comms', 'Konipas je pryč, pane. Slyším čluny, počítám hlasy, vydržte.', 'Konipas is gone, sir. I can hear lifeboats, I\'m counting voices, give me a moment.']),
    kdyz('trg-win', [flag('hotovo-3'), flag('hotovo-4'), flag('hotovo-5'), flag('hotovo-6')],
      vyhra('Karanténa drží. Z jedné bedny navíc je adresa.', 'The quarantine holds. One extra crate has given us an address.')),
  ],
}

export const mise14: BalikMise = {
  scenario,
  uzel: { x: 640, y: 110, requires: 'mission13' },
  texty,
  en: {
    title: 'Quarantine',
    briefing:
      'Four freighters transhipped somebody else\'s crates at Almadén and are heading for the hyper limit. One of them is armed and '
      + 'will not tell you which. You have ANS Dauntless and ANS Konipas. Inspect every ship before she reaches the quarantine buoy.\n\n'
      + 'To inspect a ship, stay within 900,000 km of her. If you hail her and she heaves to, 90 seconds will do; under way it takes 240.\n\n'
      + 'The runner will give up without a shot only if both destroyers box her in together. A lone destroyer she will try to fight. '
      + 'Firing on an innocent ship ends the mission.',
    objectives: {
      'obj-bezec': 'Find the armed ship and stop her',
      'obj-neutral': 'Inspect all the other ships',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Admiralita vyhlásila na trase z Almadénu karanténu a jako důvod uvedla spalničky. Dostal jsi na ni dva torpédoborce. '
        + 'Na jednom z nich pořád visí v umývárně cedulka, kterou jsi tam kdysi přišrouboval: Dauntless, tvoje první loď. Čtyři '
        + 'jména z baterky se blíží jedno po druhém. Tři patří lidem, kteří jen vezou, co se naloží. Jedno patří někomu, '
        + 'kdo má pod plachtou raketové šachty a výborné vychování.',
      epilog:
        'V bedně mimo manifest leží anténní díly tak jemné, že je Havel nechtěl vzít do holé ruky. Poslouchá se s nimi celá '
        + 'hranice najednou. Na víku stojí místo určení, vytištěné úředním písmem, jako by to bylo nádraží: Tharsis. Pět let '
        + 'tam nikdo nelétal, protože tam není nic než vraky. Na tom místě jsi přišel o eskadru.',
      epilogLose:
        'Karanténa skončila dřív než spalničky, kvůli kterým se vyhlásila. Lodě z Almadénu teď létají v noci a v páru '
        + 'a bedny navíc už nikdo nepočítá.',
    },
    en: {
      prolog:
        'The Admiralty has declared a quarantine on the Almadén route and given measles as the reason. You have been handed two '
        + 'destroyers for it. In the washroom of one of them there is still a little sign you once screwed to the wall: Dauntless, '
        + 'your first ship. The four names from the torch are coming in one by one. Three belong to people who simply carry whatever '
        + 'is loaded. One belongs to somebody with missile tubes under a tarpaulin and excellent manners.',
      epilog:
        'In the crate that was not on the manifest lie antenna parts so fine that Havel would not touch them with bare hands. With '
        + 'those you can listen to the whole border at once. The destination is printed on the lid in official type, as if it were a '
        + 'railway station: Tharsis. Nobody has flown there for five years, because there is nothing there but wrecks. It is the '
        + 'place where you lost a squadron.',
      epilogLose:
        'The quarantine was over sooner than the measles it was declared for. The ships from Almadén now fly at night and in pairs, '
        + 'and nobody counts the extra crates any more.',
    },
  },
  scenes: {
    after: [
      {
        id: 'm14-vyhra', when: { outcome: 'win' },
        place: t('Dauntless, jídelna. Šuplík na lžičky se pořád zasekává.', 'Dauntless, the mess. The teaspoon drawer still sticks.'),
        lines: [
          r('soames', 'Já bych na Argonautku vystřelil, pane admirále. Byl jsem si jistý.', 'I\'d have fired on Argonautka, Admiral, sir. I was certain.'),
          r('xo', 'Já vím. Proto sedíte u kormidla a šachty má Reyes.', 'I know. That is why you have the helm and Reyes has the tubes.'),
          r('tactical', 'Kolchida: padesát tři lidí, všichni živí. Naše rakety: počet beze změny.',
            'Kolchida: fifty-three people, all alive. Our missiles: count unchanged.', { flag: 'zastaven' }),
          r('tactical', 'Kolchida: kapitulovala po zásahu. Padesát tři na listině, na ošetřovně devět.',
            'Kolchida: surrendered after taking hits. Fifty-three on the crew list, nine in sickbay.', { notFlag: 'zastaven', notDestroyed: KOLCHIDA }),
          r('tactical', 'Kolchida: padesát tři lidí. Já to číslo nehledala, přišlo s papíry.',
            'Kolchida: fifty-three people. I did not go looking for that number, it came with the paperwork.', { notFlag: 'zastaven', destroyed: KOLCHIDA }),
          r('comms', 'Ten jejich kapitán mi ten formulář opravdu poslal, pane. Je tam kolonka, jak jsem byl spokojen s průběhem kapitulace.',
            'Their captain really did send me that form, sir. There\'s a box for how satisfied I was with the surrender.', { notDestroyed: KOLCHIDA }),
          r('comms', 'Odpovídala vždycky do čtyř vteřin, pane. Já na ni po tom výbuchu zavolal ještě jednou, ze zvyku, a počítal do čtyř.',
            'She always answered within four seconds, sir. After the explosion I called her once more, out of habit, and counted to four.', { destroyed: KOLCHIDA }),
          r('comms', 'A kapitánka Jelínková se zasmála, když jsme se loučili. Přesně tak se tehdy v konvoji smála do rádia její máma.',
            'And Captain Jelínková laughed when we signed off. That\'s exactly how her mum laughed on the radio, back in the convoy.', { flag: 'ok-3', ownLossesMax: 0 }),
          r('lindqvist', 'Čtyřicet jedna lidí z Konipasu je v člunech, admirále. Osmnáct ne, a lodi jsem se tentokrát omluvila až po nich.',
            'Forty-one people from Konipas are in the lifeboats, Admiral. Eighteen are not, and this time I apologised to them before I did to the ship.', { ownLossesMin: 1 }),
          r('engineer', 'Z tý bedny na Santa Ritě koukaj anténní díly, šéfe, poslechový. Na víku je Tharsis.',
            'That crate on Santa Rita\'s full of antenna parts, skipper, listening gear. The lid says Tharsis.'),
          r('soames', 'A co je u Tharsis?', 'And what\'s at Tharsis?'),
          r('xo', 'Vraky, praporčíku. Naše.', 'Wrecks, Ensign. Ours.'),
        ],
      },
      {
        id: 'm14-vystrel', when: { outcome: 'lose', flag: 'fired-on-neutral' },
        place: t('Můstek Dauntless', 'Dauntless\'s bridge'),
        lines: [
          r('comms', 'Oni volali, že zastavují, pane. Jenom to k nám ještě nedoletělo.', 'They were calling that they\'d stopped, sir. It just hadn\'t reached us yet.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
      {
        id: 'm14-prohra', when: { outcome: 'lose' },
        place: t('Můstek Dauntless', 'Dauntless\'s bridge'),
        lines: [
          r('soames', 'Která to vlastně byla?', 'Which one was it, in the end?'),
          r('xo', 'Ta, o které jsme nemluvili. Znovu, admirále, od začátku.', 'The one nobody mentioned. Again, Admiral, from the top.'),
        ],
      },
    ],
  },
  outcomes: [{
    id: 'm14',
    options: [
      { id: 'zastaven', when: { flag: 'zastaven' }, trust: { xo: 1, tactical: 1 } },
      { id: 'znicen', when: { destroyed: KOLCHIDA }, trust: { comms: -1 } },
      // kapitulovala až v boji: posádka žije, počítá se jako zastavená
      { id: 'zastaven', when: {} },
    ],
  }],
  skore: { par: 12_000, mult: 1.5, maxCilu: 2 },
}
