/**
 * Mise 21: Ztracená stěna. Ústup zbytku stěny od Vesperu: poškozený Vladař,
 * loď s raněnými a křižník Stálice, který nedoletí. Zvrat: někdo musí zdržet
 * předvoj a Halvorsen tam osobně pošle Soamese. Mise 6 v měřítku stěny.
 */
import type { Scenario, Subsystems, TriggerCondition } from '../../sim/types'
import { r, t } from '../posadka/pomucky'
import {
  bezFlagu, bliz, cas, doktrina, flag, kdyz, mimo, nastav, slovnik, vsichniMimo, vyrazeni, znicena,
} from './pomucky4'
import type { BalikMise } from './typy'

const VLADAR = 1
const STALICE = 2
const KOPINIK = 3
const POSTOLKA = 4
const SAMARITAN = 5
const PREDVOJ = [6, 7, 8]
const KRIZNIKY = [9, 10]
const EMPERADOR = 11
const BOJE = 12
const HONCI = [...PREDVOJ, ...KRIZNIKY, EMPERADOR]

const s = slovnik()
const { p, zprava, volani, rec } = s

const skody = (o: Partial<Subsystems>): Subsystems => ({
  impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1, tubesStbd: 1,
  energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1, ...o,
})

/** Stálice drží předvoj: čtyři minuty blízko jeho vedoucí lodi */
const zadniVoj: TriggerCondition = {
  kind: 'holdZone', shipId: STALICE, shipA: PREDVOJ[0], distance: 8_000_000, t: 240, keep: true,
  label: { cs: 'Zadní voj', en: 'Rearguard' },
}

const scenario: Scenario = {
  id: 'mission21',
  title: 'Ztracená stěna',
  briefing:
    'Bitva u Vesperu je prohraná. Ze stěny zbyl prostřílený Vladař, bitevní křižník Kopiník, '
    + 'torpédoborec Poštolka a těžký křižník Stálice, který sotva drží tempo. Mezi nimi letí '
    + 'Samaritán s jedenácti sty raněnými. Imperiální předvoj je rychlejší než vy a za ním jde '
    + 'dreadnought. Vladař a Samaritán musejí za hyperlimit. Urči opravám prioritu, šetři '
    + 'návnady a nenech se vtáhnout do bitvy, na kterou čeká jejich druhá linie. Co s ostatními '
    + 'loděmi, je na tobě.',
  seed: 42804211,
  rules: { vyska: true }, // nepřítel útočí ve dvou výškách
  ambient: '#2a1016',
  hyperlimit: { kind: 'lineX', x: 58_000_000 },
  ships: [
    { classId: 'dn-vladar', side: 'player', name: 'ANS Vladař', doctrine: 'player',
      pos: { x: 0, y: 0 }, vel: { x: 7_000, y: 0 }, hull: 560, missiles: 300, cms: 420, decoys: 6, pods: 0,
      subsystems: skody({ impellerFwd: 0.75, impellerAft: 0.6, sidewallPort: 0.5, sidewallStbd: 0.7, tubesPort: 0.5,
        tubesStbd: 0.85, energyPort: 0.4, pdlc: 0.7, cm: 0.7, ecm: 0.8 }) },
    { classId: 'ca-bastion', side: 'player', name: 'ANS Stálice', doctrine: 'player',
      pos: { x: -2_500_000, y: 900_000 }, vel: { x: 7_000, y: 0 }, hull: 230, missiles: 260, cms: 240, decoys: 5, pods: 2,
      subsystems: skody({ impellerFwd: 0.6, impellerAft: 0.25, tubesPort: 0.7, sensors: 0.8 }),
      desc: p('ANS Stálice: můstek zasažený přímo, velitel i jeho zástupce mrtví. Tři sta čtyřicet lidí a zadní prstenec na čtvrtinu.',
        'ANS Stálice: a direct hit on the bridge, her captain and his deputy dead. Three hundred and forty people and an aft ring at a quarter.') },
    { classId: 'bc-praporec', side: 'player', name: 'ANS Kopiník', doctrine: 'player',
      pos: { x: 1_000_000, y: -1_100_000 }, vel: { x: 7_000, y: 0 }, hull: 300, missiles: 200, cms: 260, decoys: 5, pods: 0,
      subsystems: skody({ impellerFwd: 0.8, impellerAft: 0.8, sidewallPort: 0.7, tubesStbd: 0.6, pdlc: 0.8 }) },
    { classId: 'dd-vichr', side: 'player', name: 'ANS Poštolka', doctrine: 'player',
      pos: { x: 2_600_000, y: 1_400_000 }, vel: { x: 7_000, y: 0 }, missiles: 90, pods: 0 },
    { classId: 'merch-freighter', side: 'player', name: 'Samaritán', doctrine: 'freighter',
      pos: { x: 1_800_000, y: 0 }, vel: { x: 7_000, y: 0 }, throttle: 0.95,
      nav: { kind: 'course', dest: { x: 80_000_000, y: 0 }, arriveAtRest: false },
      desc: p('Samaritán: nákladní loď přestavěná na lazaret. Jedenáct set raněných a osm doktorů.',
        'Samaritán: a freighter turned hospital ship. Eleven hundred wounded and eight doctors.') },
    { classId: 'bc-aragon', side: 'enemy', name: 'IDS Valiente', doctrine: 'hunter', activeSensors: true, missiles: 300,
      pos: { x: -24_000_000, y: 1_500_000 }, vel: { x: 8_600, y: 0 } },
    { classId: 'bc-aragon', side: 'enemy', name: 'IDS Audaz', doctrine: 'hunter', activeSensors: true, missiles: 300,
      pos: { x: -24_500_000, y: -1_500_000 }, vel: { x: 8_600, y: 0 } },
    { classId: 'bc-aragon', side: 'enemy', name: 'IDS Osado', doctrine: 'hunter', activeSensors: true, missiles: 300,
      pos: { x: -25_000_000, y: 0 }, vel: { x: 8_600, y: 0 } },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Úbeda', doctrine: 'hunter', missiles: 260,
      pos: { x: -27_000_000, y: 3_500_000 }, vel: { x: 8_400, y: 0 } },
    { classId: 'ca-burgos', side: 'enemy', name: 'IDS Baeza', doctrine: 'hunter', missiles: 260,
      pos: { x: -27_000_000, y: -3_500_000 }, vel: { x: 8_400, y: 0 } },
    { classId: 'dn-ural', side: 'enemy', name: 'IDS Emperador', doctrine: 'hunter',
      pos: { x: -42_000_000, y: 0 }, vel: { x: 8_200, y: 0 } },
    { classId: 'merch-freighter', side: 'neutral', name: 'Hyperlimit', doctrine: 'buoy',
      pos: { x: 60_000_000, y: 0 }, vel: { x: 0, y: 0 }, wedgeOn: false, throttle: 0,
      desc: p('Bóje na hyperlimitu Vesperu. Za ní se dá skočit domů, pokud je s kým.',
        'The buoy on Vesper\'s hyper limit. Past it you can jump for home, if there is anyone to jump with.') },
  ],
  objectives: [
    { id: 'obj-vladar', text: 'Doveď Vladaře za hyperlimit', state: 'open' },
    { id: 'obj-samaritan', text: 'Samaritán s raněnými přežije a doletí', state: 'open' },
  ],
  triggers: [
    ...vyrazeni(HONCI),
    kdyz('trg-dok', 10, rec('lindqvist',
      'Zadní prstenec šedesát procent, levé šachty na půl, admirále. Slíbila jsem mu dok a on mi nevěří.',
      'Aft ring at sixty percent, port tubes at half, Admiral. I promised him a dock and he does not believe me.')),
    kdyz('trg-pocet', 26, rec('tactical',
      'Stěna měla devět lodí. Vidím čtyři.', 'The wall had nine ships. I see four.')),
    kdyz('trg-samaritan', 48, rec('comms',
      'Samaritán, pane. Kapitán se ptá, jestli smí letět rychleji, než smí, a já mu řekl, že smí.',
      'It\'s Samaritán, sir. Her master\'s asking if he\'s allowed to go faster than he\'s allowed to, and I told him he is.')),
    kdyz('trg-poradi', 80, rec('xo',
      'Vladař a Samaritán za hyperlimit, admirále. O pořadí těch ostatních rozhodnete vy.',
      'Vladař and Samaritán past the hyper limit, Admiral. The order of the others is for you to decide.')),
    kdyz('trg-kormidlo', 112, rec('soames',
      'Kormidlo táhne doleva, pane admirále. Nebo já doprava, po takové noci to nikdo nerozezná.',
      'The helm\'s pulling to port, Admiral, sir. Or I\'m pulling to starboard; after a night like that nobody can tell.')),
    kdyz('trg-queipo', 150, volani('queipo',
      '„Generál-komodor Queipo zaznamenal, že avalonská stěna mění své umístění směrem k domovu. Generál-komodor ji doprovodí.“',
      '"General-Commodore Queipo has observed that the Avalonian wall is altering its position in the direction of home. The General-Commodore will see it to the door."')),
    kdyz('trg-m20a', [cas(260), flag('choice:m20:avalonsky')], rec('comms',
      'Ze Skye hlásí, že cvičí stěnu i bez nás, pane. Přiletěli by, ale potřebují den.',
      'Skye reports they\'re drilling the wall without us, sir. They\'d come, but they need a day.')),
    kdyz('trg-m20p', [cas(260), flag('choice:m20:posvem')], rec('comms',
      'Ze Skye už vypluli, pane. Nikdo jim to nepřikázal a dorazí zítra.',
      'Skye\'s already sailed, sir. Nobody ordered them to, and they\'ll be here tomorrow.')),
    kdyz('trg-prstenec', 420, rec('engineer',
      'Stálice kulhá na zadní prstenec, šéfe. Takovej už jsem jednou slyšel.',
      'Stálice\'s limping on her aft ring, skipper. I\'ve heard one like that before.')),
    kdyz('trg-vypocet', 700, rec('tactical',
      'Předvoj nás dožene dvanáct minut před hyperlimitem. Všechny.',
      'Their vanguard will catch us twelve minutes short of the hyper limit. All of us.')),

    // zvrat: rozkaz, který Halvorsen tentokrát řekne nahlas
    kdyz('trg-rozkaz-cas', 900, nastav('rozkaz')),
    ...PREDVOJ.map(id => kdyz(`trg-rozkaz-blizko-${id}`, [bliz(SAMARITAN, id, 16_000_000)], nastav('rozkaz'))),
    kdyz('trg-rozkaz', [flag('rozkaz'), bezFlagu('stalice-pryc')],
      volani('xo',
        'Praporčíku Soamesi, na Stálici nezbyl nikdo, kdo smí velet. Půjdete tam a zůstanete, dokud vás neodvolám.',
        'Ensign Soames, there is no one left aboard Stálice who is entitled to command. You will go across and stay there until I recall you.'),
      { kind: 'addObjective', objectiveId: 'obj-voj', text: p('Stálice zdrží předvoj: čtyři minuty do 8 milionů km od IDS Valiente',
        'Stálice holds the vanguard: four minutes within 8 million km of IDS Valiente') },
      { kind: 'addObjective', objectiveId: 'obj-cluny', text: p('(Volitelné) Poštolka potom vyzvedne její čluny: tři čtvrtě minuty do 2 milionů km od Stálice',
        '(Optional) Poštolka then picks up her boats: forty-five seconds within 2 million km of Stálice') }),
    // odpovědi s odstupem: na telefonu se vejdou jen dvě hlášky najednou
    kdyz('trg-rozkaz-ano', [flag('rozkaz'), bezFlagu('stalice-pryc'), cas(912)], volani('soames', 'Ano, madam.', 'Yes, ma\'am.')),
    kdyz('trg-rozkaz-proc', [flag('rozkaz'), bezFlagu('stalice-pryc'), cas(930)], rec('comms',
      'On se nezeptal proč, pane. Viktor se vždycky ptá proč.', 'He didn\'t ask why, sir. Viktor always asks why.')),
    kdyz('trg-merak', [flag('rozkaz'), bezFlagu('stalice-pryc'), bliz(STALICE, PREDVOJ[0], 11_000_000)],
      volani('engineer', 'Pane Soamesi, co ukazuje měřák u zadní spojky?', 'Mr Soames, what does the gauge on the aft coupling say?'),
      volani('soames',
        'Osmdesát devět a leze. Poslal jsem všechny dopředu, pane Havle.',
        'Eighty-nine and climbing. I\'ve sent everybody forward, Mr Havel.')),
    kdyz('trg-voj', [flag('rozkaz'), bezFlagu('stalice-pryc'), zadniVoj], nastav('voj-splnen')),
    kdyz('trg-voj-vyhrany', [flag('rozkaz'), bezFlagu('stalice-pryc'), ...vsichniMimo(PREDVOJ)], nastav('voj-splnen')),
    kdyz('trg-odvolani', [flag('voj-splnen'), bezFlagu('stalice-pryc')],
      { kind: 'objectiveComplete', objectiveId: 'obj-voj' },
      volani('xo', 'Stálice, splněno. Do člunů, praporčíku, a vy do prvního.', 'Stálice, that is enough. Take to the boats, Ensign, and you in the first one.'),
      volani('soames', 'Do posledního, madam. Velím jí.', 'The last one, ma\'am. I\'m in command of her.')),
    kdyz('trg-cluny', [flag('voj-splnen'), bezFlagu('stalice-pryc'), {
      kind: 'holdZone', shipId: POSTOLKA, shipA: STALICE, distance: 2_000_000, t: 45, keep: true,
      label: { cs: 'Čluny', en: 'Boats' },
    }],
      nastav('vyzvednuti'), { kind: 'objectiveComplete', objectiveId: 'obj-cluny' }, volani('comms',
        'Poštolka nabrala jejich čluny, pane, a rovnou je předává na Samaritána! Viktor byl v posledním, prý ho praštily dveře, a prý to byly velké dveře.',
        'Poštolka\'s picked up their boats, sir, and she\'s passing them straight on to Samaritán! Viktor was in the last one, says he was hit by a door, and says it was a big door.')),
    kdyz('trg-stalice-pryc', [znicena(STALICE)], nastav('stalice-pryc'),
      { kind: 'objectiveFail', objectiveId: 'obj-voj' }, { kind: 'objectiveFail', objectiveId: 'obj-cluny' }),
    // Queipo zastaví palbu kvůli člunům; předvoj čtyři minuty jen letí
    kdyz('trg-klid', [flag('stalice-pryc'), flag('rozkaz')], ...HONCI.map(id => doktrina(id, 'freighter')), nastav('klid'),
      volani('queipo',
        '„Nepřítel má venku čluny. Generál-komodor zastavuje palbu na čtyři minuty a žádá, aby se to do hlášení nepsalo.“',
        '"The enemy has boats out. The General-Commodore is ceasing fire for four minutes and asks that this be kept out of the report."')),
    kdyz('trg-klid-xo', [flag('klid')], rec('xo',
      'Dodrží to, admirále. Na vteřinu, a potom začne znovu střílet stejně přesně.',
      'He will keep to it, Admiral. To the second, and then he will start shooting again just as precisely.')),
    kdyz('trg-klid-soames', [flag('klid'), bezFlagu('vyzvednuti')], rec('comms',
      'Čluny ze Stálice mlčí, jenom jeden počítá lidi nahlas, pane. To je Viktor, a mluví divně, jako by měl plnou pusu.',
      'Stálice\'s boats are quiet, only one of them\'s counting heads out loud, sir. That\'s Viktor, and he sounds odd, like his mouth\'s full.')),
    kdyz('trg-klid-konec', [flag('klid'), {
      kind: 'holdZone', shipId: VLADAR, shipA: VLADAR, distance: 900_000, t: 240, label: { cs: 'Klid zbraní', en: 'Ceasefire' },
    }], ...HONCI.map(id => doktrina(id, 'hunter')),
      zprava('Čtyři minuty uplynuly. Imperiální lodě znovu zahajují palbu.', 'Four minutes have passed. The Imperial ships are opening fire again.')),
    // Stálice shořela dřív, než padl rozkaz: Soames na ní nebyl, jde pro čluny
    kdyz('trg-pozde', [flag('stalice-pryc'), bezFlagu('klid')], rec('xo',
      'Stálice je pryč dřív, než měla velitele. Praporčík Soames bere pinasu a letí pro čluny, admirále.',
      'Stálice is gone before she had a captain. Ensign Soames is taking the pinnace out for the boats, Admiral.')),

    kdyz('trg-kopinik', [znicena(KOPINIK)], rec('tactical', 'Kopiník. Pět set dvacet lidí.', 'Kopiník. Five hundred and twenty people.')),
    kdyz('trg-samaritan-doma', [bliz(SAMARITAN, BOJE, 7_000_000)], nastav('samaritan-doma'),
      { kind: 'objectiveComplete', objectiveId: 'obj-samaritan' }, rec('tactical',
        'Samaritán: za hyperlimitem. Jedenáct set lidí.', 'Samaritán: past the hyper limit. Eleven hundred people.')),
    kdyz('trg-vladar-doma', [bliz(VLADAR, BOJE, 9_000_000)], nastav('vladar-doma')),
    kdyz('trg-vyhra', [flag('samaritan-doma'), flag('vladar-doma')],
      { kind: 'objectiveComplete', objectiveId: 'obj-vladar' },
      { kind: 'winMission', text: p('Vladař a Samaritán jsou za hyperlimitem. Pronásledovatelé zhasli senzory a otočili se.', 'Vladař and Samaritán are past the hyper limit. The pursuers have shut down their sensors and turned back.') }),
    kdyz('trg-samaritan-pryc', [znicena(SAMARITAN)],
      { kind: 'loseMission', text: p('Samaritán shořel s jedenácti sty raněnými. Na záznamu je slyšet, jak doktoři pracují dál.', 'Samaritán burned with eleven hundred wounded aboard. On the recording you can hear the doctors still working.') }),
    kdyz('trg-vladar-pryc', [znicena(VLADAR)],
      { kind: 'loseMission', text: p('ANS Vladař zůstal u Vesperu. Stěna už nemá za kým stát.', 'ANS Vladař stayed at Vesper. The wall has nobody left to form on.') }),
  ],
}

export const mise21: BalikMise = {
  scenario,
  uzel: { x: 430, y: 270, requires: 'mission20' },
  en: {
    title: 'The Lost Wall',
    briefing:
      'The battle of Vesper is lost. What remains of the wall is the battered Vladař, the '
      + 'battlecruiser Kopiník, the destroyer Poštolka and the heavy cruiser Stálice, which can '
      + 'barely keep up. Between them flies Samaritán with eleven hundred wounded. The Imperial '
      + 'vanguard is faster than you are, and a dreadnought is coming up behind it. Vladař and '
      + 'Samaritán must get past the hyper limit. Set repair priorities, be sparing with your '
      + 'decoys and do not let yourself be drawn into the battle their second line is waiting for. '
      + 'What to do with the other ships is up to you.',
    objectives: {
      'obj-vladar': 'Bring Vladař past the hyper limit',
      'obj-samaritan': 'Samaritán survives with the wounded and gets through',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Kurýr tě přesadil na Vladaře za letu, protože nebyl čas zastavit. Na vlajkovém můstku '
        + 'chybí strop a tvoje křeslo má na opěradle ruku někoho, kdo se ho držel moc pevně. Bitvu '
        + 'u Vesperu prohrál admirál, jehož jméno se dozvíš až z hlášení. Tobě z ní zbyly čtyři '
        + 'lodě, jeden lazaret a šedesát milionů kilometrů. Halvorsen si prošla seznamy posádek '
        + 'dvakrát. U křižníku Stálice se zastavila a do deníku si k němu zapsala: velitel, zástupce '
        + 'velitele, navigátor. A za každé jméno udělala tečku.',
      epilog:
        'Generál-komodor Queipo vydal o Vesperu zprávu na šest stran a vítězství v ní popsal '
        + 'střízlivě, což je na tom nejhorší. Naši četli jen seznam lodí, které se vrátily. Vladař '
        + 'zůstane v doku dva měsíce a Impérium to ví. Jeho bitevní křižníky teď loví po dvojicích '
        + 'na trasách, které nemá kdo hlídat, a všiml si toho jen jeden člověk. Leží '
        + 'na ošetřovně, píše levou rukou a svůj nápad nazval Past na lovce.',
      epilogByFlag: {
        klid:
        'Generál-komodor Queipo vydal o Vesperu zprávu na šest stran a o čtyřech minutách ticha '
        + 'v ní není ani slovo. Napsal je Okafor do tvého hlášení, s časem začátku a konce. Vladař '
        + 'zůstane v doku dva měsíce a Impérium to ví. Jeho bitevní křižníky teď loví po dvojicích '
        + 'na trasách, které nemá kdo hlídat, a všiml si toho jen jeden člověk. Leží '
        + 'na ošetřovně, píše levou rukou a svůj nápad nazval Past na lovce.',
      },
      epilogLose:
        'Od Vesperu se nevrátil nikdo, kdo by mohl vyprávět, jak to bylo. Generál-komodor to '
        + 'vyprávěl za ně a mluvil o nich s uznáním.',
    },
    en: {
      prolog:
        'The courier transferred you to Vladař in flight, because there was no time to stop. The '
        + 'flag bridge is missing its ceiling, and on the back of your chair is the handprint of '
        + 'someone who held on to it too hard. The battle of Vesper was lost by an admiral whose '
        + 'name you will only learn from the report. What it left you is four ships, one hospital '
        + 'and sixty million kilometres. Halvorsen has been through the crew lists twice. At the '
        + 'cruiser Stálice she stopped, and wrote beside it in the log: captain, deputy captain, '
        + 'navigator. After each of them she put a full stop.',
      epilog:
        'General-Commodore Queipo issued a six-page communiqué on Vesper and described his victory '
        + 'soberly, which is the worst thing about it. Our people read only the list of ships that '
        + 'came back. Vladař will be in dock for two months, and the Empire '
        + 'knows it. Its battlecruisers are now hunting in pairs along routes that nobody is left '
        + 'to guard, and only one person has noticed. He is lying in sickbay, '
        + 'writing with his left hand, and he has called his idea the Hunter\'s Trap.',
      epilogByFlag: {
        klid:
        'General-Commodore Queipo issued a six-page communiqué on Vesper, and it does not contain a '
        + 'word about four minutes of silence. Okafor put them in your report, with the time they '
        + 'began and the time they ended. Vladař will be in dock for two months, and the Empire '
        + 'knows it. Its battlecruisers are now hunting in pairs along routes that nobody is left '
        + 'to guard, and only one person has noticed. He is lying in sickbay, '
        + 'writing with his left hand, and he has called his idea the Hunter\'s Trap.',
      },
      epilogLose:
        'Nobody came back from Vesper who could tell how it had been. The General-Commodore told it '
        + 'for them, and spoke of them with respect.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm21-osetrovna', when: { outcome: 'win' },
        place: t('Ošetřovna Vladaře, tři ráno. Halvorsen sedí u lůžka číslo čtyři od půlnoci, v kabátě.',
          'Vladař\'s sickbay, three in the morning. Halvorsen has been sitting by bed four since midnight, in her coat.'),
        lines: [
          r('soames', 'Kolik nás vyvázlo?', 'How many of us got out?'),
          r('xo', 'Tři sta jedna ze tří set čtyřiceti. Ten rozkaz nemá podpis, praporčíku. Řekla jsem vám ho sama.',
            'Three hundred and one of three hundred and forty. That order has no signature, Ensign. I gave it to you myself.', { flag: 'vyzvednuti' }),
          r('xo', 'Dvě stě šedesát dva ze tří set čtyřiceti. Ten rozkaz nemá podpis, praporčíku. Řekla jsem vám ho sama.',
            'Two hundred and sixty-two of three hundred and forty. That order has no signature, Ensign. I gave it to you myself.', { notFlag: 'vyzvednuti' }),
          r('soames', 'Umím kormidlo a nebyl jsem potřeba jinde, madam. Tak jsem se neptal.',
            'I can handle a helm and I wasn\'t needed anywhere else, ma\'am. So I didn\'t ask.'),
          r('xo', 'Byl jste potřeba jinde.', 'You were needed elsewhere.'),
          r('engineer', 'Zadní prstenec shořel prázdnej, Viktore. Pustil jsem si ten záznam dvakrát.',
            'The aft ring burned empty, Viktor. I played the recording twice.'),
          r('soames', 'Měřák se nakonec roztavil. Ale do té doby šel přečíst.', 'The gauge melted in the end. But up till then you could read it.'),
          r('engineer', 'Dáš si kafe? Je hrozný.', 'Want a coffee? It\'s terrible.'),
          r('soames', 'Dám.', 'I do.'),
        ],
      },
      {
        id: 'm21-porazka', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('tactical', 'Čtyři.', 'Four.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  skore: { par: 4_800, mult: 1.9, maxCilu: 4 },
}
