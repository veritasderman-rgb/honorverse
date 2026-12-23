/**
 * Mise 1 — „Hlídka u Strážné brány" (tutoriál, DD).
 * Celní kontrola u wormhole terminálu; „obchodník" Cygnus po výzvě odhodí
 * masku a od t=40 s PRCHÁ k hyperlimitu na plný vojenský kompenzátor —
 * celá mise je zadní honička s termínem. Viz docs/GAME_DESIGN.md kap. 7.
 *
 * Geometrie honičky (propočet, oba prakticky z klidu):
 *   Dauntless 520 g (5,10 km/s² na 100 %) vs. Cygnus 420 g (4,12 km/s²);
 *   start 25 mil. km, hyperlimit na 250 mil. km. Na 100 % tahu dostih
 *   u ~150 mil. km (rezerva ~40 %); na standardních 80 % (4,08 < 4,12)
 *   Cygnus NEdoženeš — lekce rozpočtu reaktoru. Zaváhání nad ~8 minut
 *   zachrání jen nouzových 120 %.
 *
 * Id lodí (pořadí pole ships, od 1):
 *   1 = ANS Dauntless (hráč), 2 = Cygnus, 3 = bóje „Hyperlimit"
 */
import type { Scenario } from '../../sim/types'

const DAUNTLESS = 1
const CYGNUS = 2
const BUOY = 3

export const mission01: Scenario = {
  id: 'mission01',
  title: 'Hlídka u Strážné brány',
  briefing:
    'ANS Dauntless drží celní hlídku u wormhole terminálu Strážné brány. '
    + 'Kontrola Brány hlásí nákladní loď Cygnus s podezřelým manifestem — '
    + 'proveďte kontrolu: přibližte se na 1 milion km a nedovolte jí '
    + 'opustit soustavu přes hyperlimit. Pozor: jestli má ta loď co '
    + 'skrývat, poběží — a hyperlimit je jen 250 milionů km daleko. '
    + 'VÝCVIK: akcelerace (klín nedává rychlost, ale zrychlení — rychlost '
    + 'se střádá), rozpočet reaktoru (tah vs. boční štíty) a vektor jako '
    + 'zbraň: někdy není cílem se potkat, ale PROLÉTNOUT kolem s výhodou '
    + 'rychlosti a udeřit po směru letu.',
  seed: 19881003, // pevný seed — determinismus
  ambient: '#0f2438', // nádech mlhoviny soustavy (fáze B)

  // hyperlimitní čára soustavy (plot ji kreslí jantarově); bóje zůstává pro triggery
  hyperlimit: { kind: 'lineX', x: 250_000_000 },

  ships: [
    {
      // hráčův torpédoborec, v klidu u terminálu
      classId: 'dd-vichr', side: 'player', name: 'ANS Dauntless',
      pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, doctrine: 'player',
    },
    {
      // „obchodník" — ve skutečnosti runner s vojenským kompenzátorem;
      // start 25 mil. km (viz propočet honičky v hlavičce souboru)
      // cíl mise: plot ho pojmenuje „Cygnus" i před klasifikací senzory
      classId: 'merch-runner', side: 'enemy', name: 'Cygnus',
      pos: { x: 25_000_000, y: 0 }, vel: { x: 500, y: 0 }, doctrine: 'freighter',
      objective: true,
    },
    {
      // statická bóje značící hyperlimitní čáru (klín vypnut, AI ji ignoruje)
      classId: 'merch-freighter', side: 'neutral', name: 'Hyperlimit',
      pos: { x: 250_000_000, y: 0 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0,
      desc: 'Navigační bóje na hyperlimitu soustavy — hranici, za kterou gravitační studna hvězdy dovolí přechod do hyperprostoru. Kdo ji protne, je pryč.',
    },
    // --- kosmetika soustavy (fáze B): svět u Křižovatky žije ---
    {
      // planeta soustavy — pevný bod mapy (kreslí se trvale)
      classId: 'planet', side: 'neutral', name: 'Gwynedd',
      pos: { x: -30_000_000, y: -18_000_000 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0,
      desc: 'Gwynedd — zemědělský svět Království na vnitřní orbitě Křižovatky. Tři sta milionů lidí, sýpka sektoru; mýto vybírané nad jejich hlavami platí jejich školy i orbitální výtah.',
    },
    {
      // civilní provoz Křižovatky — obchodník na trase (celní hlídka má co sledovat)
      classId: 'merch-freighter', side: 'neutral', name: 'Carmarthen',
      pos: { x: 8_000_000, y: 14_000_000 }, vel: { x: 180, y: -60 },
      doctrine: 'freighter',
      nav: { kind: 'course', dest: { x: 200_000_000, y: -50_000_000 }, arriveAtRest: false },
      throttle: 0.5,
      desc: 'Nákladní loď na lince Křižovatky — civilní provoz s platným tranzitem a manifestem, který výjimečně sedí.',
    },
    {
      classId: 'merch-freighter', side: 'neutral', name: 'Powys',
      pos: { x: 30_000_000, y: -12_000_000 }, vel: { x: -150, y: 40 },
      doctrine: 'freighter',
      nav: { kind: 'course', dest: { x: -60_000_000, y: 25_000_000 }, arriveAtRest: false },
      throttle: 0.5,
      desc: 'Nákladní loď na lince Křižovatky — pravidelná linka do Pomezí, náklad: náhradní díly a spotřební zboží.',
    },
    {
      // meteosonda — pulzující drobnost na plotu
      classId: 'probe', side: 'neutral', name: 'Meteo-7',
      pos: { x: 12_000_000, y: 8_000_000 }, vel: { x: 0, y: 0 },
      doctrine: 'buoy', wedgeOn: false, throttle: 0,
      desc: 'Meteorologická sonda Kontroly Brány: měří sluneční vítr a mikrometeority na tranzitních koridorech. Majetek správy terminálu — nesestřelovat, papírování je nekonečné.',
    },
  ],

  // pole asteroidů u vnitřního pásu — kosmetika (sim je ignoruje)
  decor: [
    { kind: 'asteroids', center: { x: 60_000_000, y: -28_000_000 }, radius: 14_000_000, count: 70, seed: 11 },
  ],

  objectives: [
    { id: 'obj-inspect', text: 'Proveď kontrolu kontaktu (přibliž se na 1 mil. km)', state: 'open' },
    { id: 'obj-no-escape', text: 'Nedovol mu uniknout za hyperlimit', state: 'open' },
  ],

  triggers: [
    {
      // civilní provoz je v celní databázi — identifikace hned (žádný falešný zvrat)
      id: 'trg-traffic-idents', once: true,
      conditions: [{ kind: 'time', t: 2 }],
      actions: [
        { kind: 'revealClass', shipId: 5 },
        { kind: 'revealClass', shipId: 6 },
      ],
    },
    {
      // úvodní komunikace: Kontrola Brány nařizuje Cygnu zastavit
      id: 'trg-comm-halt-order', once: true,
      conditions: [{ kind: 'time', t: 8 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c1', speaker: 'station',
          text: 'Kontrola Brány volá Cygnus: „Nákladní lodi Cygnus, vypněte klín a připravte se na celní kontrolu. Dauntless je na cestě k vám."',
        },
      ],
    },
    {
      // vzdorovitá odpověď Cygnusu
      id: 'trg-comm-cygnus-reply', once: true,
      conditions: [{ kind: 'time', t: 16 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c2', speaker: 'skipper',
          text: 'Cygnus: „Kontrolo, vezeme zemědělské stroje a máme skluz. Tohle si vyřídíme s vaším guvernérem — nezdržujte nás."',
        },
      ],
    },
    {
      // předzvěst: spojař zachytí detail, který k „zemědělským strojům" nesedí
      // (foreshadowing zvratu — přichází PŘED útěkem, hráč dostane šanci zbystřit)
      id: 'trg-comm-foreshadow', once: true,
      conditions: [{ kind: 'time', t: 25 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c3', speaker: 'comms',
          text: 'Pane, ten Cygnus mluví slušně, ale šifruje to vojenskou třídou D, a tu si traktorista nepořídí, teda leda že by ty traktory střílely. Můžu se plést, ale já se fakt nepletu.',
        },
      ],
    },
    {
      // ZVRAT: po vzdorovité odpovědi Cygnus odhodí masku a PRCHÁ na plný
      // vojenský kompenzátor — od téhle chvíle běží honička s termínem
      id: 'trg-runner-flees', once: true,
      conditions: [{ kind: 'time', t: 40 }],
      actions: [
        { kind: 'message', text: 'Cygnus zrychluje k hyperlimitu! Vojenský kompenzátor!' },
        { kind: 'setDoctrine', shipId: CYGNUS, doctrine: 'runner' },
        { kind: 'setFlag', flag: 'runner-fleeing' },
        { kind: 'revealClass', shipId: CYGNUS },
        {
          kind: 'comm', vo: 'm01-c4', speaker: 'comms',
          text: 'Cygnusi, zastavte a vypněte klín! A nic, pane, vůbec nic, oni mi normálně zavěsili, takhle se přece traktory nevozí.',
        },
      ],
    },
    {
      // ŠKOLA AKCELERACE: klín dává zrychlení, ne rychlost; propočet viz hlavička
      id: 'trg-tut-accel', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 70 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c5', speaker: 'tactical',
          text: 'Plný tah: my přibereme 306 kilometrů za sekundu každou minutu, on 247. Minuta čekání teď, statisíce kilometrů u hyperlimitu.',
        },
      ],
    },
    {
      // ŠKOLA VEKTORU: nebrzdit — cílem není se potkat, ale prolétnout
      // s převýšením rychlosti; salva po směru letu vektor dědí
      id: 'trg-tut-vector', once: true,
      conditions: [
        { kind: 'flag', flag: 'runner-fleeing' },
        { kind: 'distanceBelow', shipA: DAUNTLESS, shipB: CYGNUS, distance: 6_000_000 },
      ],
      actions: [
        {
          kind: 'comm', vo: 'm01-c6', speaker: 'xo',
          text: 'Nebrzděte, kapitáne. Proletíme kolem něj, salva zdědí naši rychlost a jeho obraně nezbude čas.',
        },
      ],
    },
    {
      // lekce rozpočtu reaktoru: na 80 % tahu runnera NEdoženeš (4,08 < 4,12)
      id: 'trg-comm-throttle-lesson', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 120 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c7', speaker: 'xo',
          text: 'Na osmdesát procent bychom ho nedohonili, kapitáne. Plný tah oslabí boční štíty, ale on skoro nemá čím střílet.',
        },
      ],
    },
    {
      // Reyes: druhý kus důkazu, čistě v číslech
      id: 'trg-talk-mass', once: true,
      conditions: [{ kind: 'time', t: 32 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c10', speaker: 'tactical', calm: true,
          text: 'Hmotnost Cygnusu sedí na dvě procenta. Kompenzátor je o dvě třídy silnější, než ten trup potřebuje.',
        },
      ],
    },
    {
      // Halvorsen se představuje: známkuje i spojaře
      id: 'trg-talk-first-grade', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 55 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c11', speaker: 'xo', calm: true,
          text: 'To byla první užitečná věta, kterou od vás dnes slyším, praporčíku Okafore. Kapitáne, čekám na kurz.',
        },
      ],
    },
    {
      // Havel: loď je živá; varování před nouzovým výkonem
      id: 'trg-talk-chief', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 140 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c12', speaker: 'engineer', calm: true,
          text: 'Štíty holce klidně odložte, stejně ji škrtí v ramenou. Jen mi ji nežeňte přes stovku, šéfe, to pak prstence zpívají a není to veselá písnička.',
        },
      ],
    },
    {
      // mezihra dlouhé honičky: posádka mluví mezi sebou
      id: 'trg-talk-intercom-1', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 600 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c13', speaker: 'engineer', calm: true,
          text: 'Julesi, ta nová první důstojnice mi přeměřila vůli u ventilů. Seděla na mikron a ona se tvářila, že jsem ji zklamal.',
        },
      ],
    },
    {
      // … a Halvorsen to slyší
      id: 'trg-talk-intercom-2', once: true,
      conditions: [{ kind: 'flag', flag: 'runner-fleeing' }, { kind: 'time', t: 620 }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c14', speaker: 'xo', calm: true,
          text: 'Máte otevřený interkom, šéfinženýre. Zklamal mě až ten hrnek na reaktoru.',
        },
      ],
    },
    {
      // kontrola provedena: dostih na 1 mil. km po vzplanutí útěku
      id: 'trg-inspection-done', once: true,
      conditions: [
        { kind: 'flag', flag: 'runner-fleeing' },
        { kind: 'distanceBelow', shipA: DAUNTLESS, shipB: CYGNUS, distance: 1_000_000 },
      ],
      actions: [
        { kind: 'objectiveComplete', objectiveId: 'obj-inspect' },
        {
          kind: 'comm', vo: 'm01-c8', speaker: 'tactical',
          text: 'Milion kilometrů. Obrana cíle stihne jeden pokus, my tři rakety na bok.',
        },
      ],
    },
    {
      // Cygnus zničen ⇒ vítězství
      id: 'trg-cygnus-destroyed', once: true,
      conditions: [{ kind: 'shipDestroyed', shipId: CYGNUS }],
      actions: [
        { kind: 'message', text: 'Kontrola Brány: dobrá práce.' },
        { kind: 'objectiveComplete', objectiveId: 'obj-no-escape' },
        { kind: 'winMission' },
      ],
    },
    {
      // Cygnus kapituloval ⇒ vítězství (zajetí lodi, nákladu i posádky)
      id: 'trg-cygnus-surrendered', once: true,
      conditions: [{ kind: 'shipSurrendered', shipId: CYGNUS }],
      actions: [
        {
          kind: 'comm', vo: 'm01-c9', speaker: 'station',
          text: 'Kontrola Brány: „Cygnus kapituloval a vypnul klín. Výsadková četa je na cestě — výborná práce, Dauntless."',
        },
        { kind: 'objectiveComplete', objectiveId: 'obj-no-escape' },
        { kind: 'winMission', text: 'Cygnus se vzdal i s nákladem. Zadrženou loď převezme Kontrola Brány.' },
      ],
    },
    {
      // Cygnus doletěl k hyperlimitní bóji ⇒ únik, prohra
      id: 'trg-cygnus-escaped', once: true,
      conditions: [
        { kind: 'distanceBelow', shipA: CYGNUS, shipB: BUOY, distance: 5_000_000 },
      ],
      actions: [
        { kind: 'objectiveFail', objectiveId: 'obj-no-escape' },
        { kind: 'loseMission', text: 'Cygnus unikl do hyperprostoru.' },
      ],
    },
    {
      // zničení hráče ⇒ prohra
      id: 'trg-player-destroyed', once: true,
      conditions: [{ kind: 'shipDestroyed', shipId: DAUNTLESS }],
      actions: [
        { kind: 'loseMission', text: 'ANS Dauntless byla zničena.' },
      ],
    },
  ],
}
