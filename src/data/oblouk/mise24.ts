/**
 * Mise 24 „Záchrana Hermes II": zajatecký tábor na měsíci San Lázaro.
 * Nápad: dvojí „drž pozici" pod časem. Aurora vysadí výsadek (180 s u měsíce),
 * pak se ukáže, že vězňů je 412, a k měsíci musí i vlajkový Praporec. Od
 * poplachu běží 80 minut do příletu reakční eskadry.
 * Řešení: rozbít stráže předem a nakládat v klidu; nebo je Praporcem a Bouří
 * odtáhnout od měsíce a nakládat rovnou.
 *
 * Id: 1 Praporec (vlajka), 2 Aurora (výsadek), 3 Bouře, 4 měsíc, 5 bóje,
 * 6–8 stráže tábora, 9001–9004 reakční eskadra.
 */
import type { BalikMise } from './typy'
import { bez, bliz, bod, cas, dej, doktrina, flag, kdyz, slovnik, splneno, znicena } from './pomucky5'

const PRAPOREC = 1
const AURORA = 2
const MESIC = 4
const BOJE = 5
const STRAZE = [6, 7, 8]

const s = slovnik()
const { z, rekni, hlas } = s

export const mise24: BalikMise = {
  scenario: {
    id: 'mission24',
    title: 'Záchrana Hermes II',
    briefing:
      'Zajatecký tábor na měsíci San Lázaro: podle účtů za jídlo šedesát lidí, snad i posádka '
      + 'kurýra Hermes II. Doveď ANS Aurora k měsíci a DRŽ ji v kruhu, dokud výsadek neotevře bránu. '
      + 'Tábor si přivolá pomoc ve chvíli, kdy tě uvidí; reakční eskadra tu bude za osmdesát '
      + 'minut a na tu nestačíš. Tři strážní lodě můžeš rozbít cestou, nebo je Praporcem a Bouří '
      + 'odtáhnout od měsíce. Až budou lidé na palubě, zmiz k bóji na hyperlimitu.',
    seed: 24_042_901,
    rules: { vyska: true }, // nepřítel útočí ve dvou výškách
    ambient: '#1b2620',
    hyperlimit: { kind: 'lineX', x: -20_000_000 },
    ships: [
      { classId: 'bc-praporec', side: 'player', name: 'ANS Praporec', pos: { x: -18_000_000, y: 0 }, vel: { x: 2_500, y: 0 }, doctrine: 'player' },
      { classId: 'cl-sokol', side: 'player', name: 'ANS Aurora', pos: { x: -18_600_000, y: -900_000 }, vel: { x: 2_500, y: 0 }, doctrine: 'player' },
      { classId: 'dd-vichr', side: 'player', name: 'ANS Bouře', pos: { x: -18_600_000, y: 900_000 }, vel: { x: 2_500, y: 0 }, doctrine: 'player' },
      {
        ...bod('planet', 'San Lázaro', 0, 0, z(
          'San Lázaro, měsíc bez atmosféry. Tábor je pod povrchem a na mapách Impéria má název Rekreační zařízení 6.',
          'San Lázaro, an airless moon. The camp is under the surface; on Imperial charts it is called Recreational Facility 6.')),
        objective: true,
      },
      bod('merch-freighter', 'Hyperlimit', -22_000_000, 0, z(
        'Bóje na hyperlimitu. Za ní se dá skočit domů, ať je ve skladech kdokoli.',
        'A buoy on the hyper limit. Past it you can jump for home, whoever is in the holds.')),
      { classId: 'cl-sevilla', side: 'enemy', name: 'IDS Alcaide', pos: { x: 1_500_000, y: 1_500_000 }, vel: { x: 0, y: 0 }, doctrine: 'freighter', missiles: 78 },
      { classId: 'dd-cadiz', side: 'enemy', name: 'IDS Cerrojo', pos: { x: 1_500_000, y: -1_800_000 }, vel: { x: 0, y: 0 }, doctrine: 'freighter', missiles: 48 },
      { classId: 'dd-cadiz', side: 'enemy', name: 'IDS Candado', pos: { x: -800_000, y: 2_600_000 }, vel: { x: 0, y: 0 }, doctrine: 'freighter', missiles: 48 },
    ],
    objectives: [
      { id: 'obj-tabor', text: 'Drž Auroru u měsíce San Lázaro, dokud výsadek neotevře tábor', state: 'open' },
      { id: 'obj-domu', text: 'Doveď Auroru i Praporec k bóji na hyperlimitu', state: 'open' },
    ],
    triggers: [
      kdyz('uvod', [cas(12)],
        hlas('xo', 'Tři lodě, jeden měsíc a pod ním tábor. Na druhý pokus si nás tam počkají, admirále.',
          'Three ships, one moon and a camp beneath it. If we need a second try they will be waiting, Admiral.')),
      kdyz('poplach', [cas(60)],
        dej('poplach'),
        hlas('comms', 'Tábor křičí o pomoc na všech pásmech, pane. Já je ruším, ale jedno slovo jim proklouzlo a bylo to zrovna to správné.',
          'The camp\'s screaming for help on every band, sir. I\'m jamming them, but one word got through and it was exactly the right one.'),
        {
          kind: 'hyperArrival', delay: 4800, flag: 'reakce',
          text: z('Reakční eskadra je na cestě: u měsíce bude za 80 minut.', 'A reaction squadron is on its way: 80 minutes to the moon.'),
          arrivalText: z('Reakční eskadra vystoupila z hyperprostoru. Dva bitevní křižníky a dva lehké.',
            'The reaction squadron is out of hyper. Two battlecruisers and two light cruisers.'),
          ships: [
            { id: 9001, classId: 'bc-aragon', side: 'enemy', name: 'IDS Zaragoza', pos: { x: 17_000_000, y: 7_000_000 }, vel: { x: -2_000, y: -600 }, doctrine: 'hunter' },
            { id: 9002, classId: 'bc-aragon', side: 'enemy', name: 'IDS Teruel', pos: { x: 17_000_000, y: 8_200_000 }, vel: { x: -2_000, y: -600 }, doctrine: 'hunter' },
            { id: 9003, classId: 'cl-sevilla', side: 'enemy', name: 'IDS Huesca', pos: { x: 16_500_000, y: 6_000_000 }, vel: { x: -2_000, y: -600 }, doctrine: 'hunter' },
            { id: 9004, classId: 'cl-sevilla', side: 'enemy', name: 'IDS Jaca', pos: { x: 16_500_000, y: 9_200_000 }, vel: { x: -2_000, y: -600 }, doctrine: 'hunter' },
          ],
        }),
      kdyz('straze-1', [bliz(PRAPOREC, MESIC, 11_000_000)], dej('straze')),
      kdyz('straze-2', [bliz(AURORA, MESIC, 11_000_000)], dej('straze')),
      kdyz('straze-vyletely', [flag('straze')],
        ...STRAZE.map(id => doktrina(id, 'hunter')),
        hlas('tactical', 'Stráže zvedají klíny a jdou proti nám. Čtrnáct šachet na bok.',
          'The guards are raising wedges and coming for us. Fourteen tubes a side.')),

      // --- výsadek, zvrat, nakládání ---
      {
        id: 'vysadek', once: true,
        conditions: [{
          kind: 'holdZone', shipId: AURORA, shipA: MESIC, distance: 700_000, t: 180, maxSpeed: 900,
          label: { cs: 'Výsadek', en: 'Landing party' },
        }],
        actions: [
          dej('tabor'),
          splneno('obj-tabor'),
          hlas('soames', 'Brána je dole, pane admirále. Účet byl za šedesát lidí a mně jich tu stojí čtyři sta dvanáct.',
            'The gate is down, Admiral, sir. The bill was for sixty people and I have four hundred and twelve standing in front of me.'),
          rekni('tactical', 'Aurora uveze dvě stě. Zbytek Praporec, když přiletí až k měsíci.',
            'Aurora can take two hundred. Praporec the rest, if she comes right in to the moon.'),
          hlas('xo', 'Nenechám nikoho vybírat, kdo poletí. Praporec dolů, admirále.',
            'I will not have anyone choosing who gets to leave. Take Praporec in, Admiral.'),
          s.novyCil('obj-nalozit', 'Podrž u měsíce Auroru i Praporec, dokud nenaloží všech 412 lidí',
            'Hold both Aurora and Praporec at the moon until all 412 people are aboard'),
        ],
      },
      {
        id: 'nakladka-aurora', once: true,
        conditions: [flag('tabor'), {
          kind: 'holdZone', shipId: AURORA, shipA: MESIC, distance: 700_000, t: 150, maxSpeed: 900, keep: true,
          label: { cs: 'Nakládá Aurora', en: 'Aurora loading' },
        }],
        actions: [dej('aurora-plna')],
      },
      {
        id: 'nakladka-praporec', once: true,
        conditions: [flag('tabor'), {
          kind: 'holdZone', shipId: PRAPOREC, shipA: MESIC, distance: 700_000, t: 150, maxSpeed: 900, keep: true,
          label: { cs: 'Nakládá Praporec', en: 'Praporec loading' },
        }],
        actions: [dej('praporec-plny')],
      },
      kdyz('nalozeno', [flag('aurora-plna'), flag('praporec-plny')],
        dej('nalozeno'),
        splneno('obj-nalozit'),
        hlas('comms', 'Čtyři sta dvanáct, pane, počítal jsem je já i Reyes. Jeden z nich se ptal, jestli jsme opravdoví.',
          'Four hundred and twelve, sir, counted by me and by Reyes. One of them asked if we were real.')),
      kdyz('domu', [flag('nalozeno'), bliz(AURORA, BOJE, 4_000_000), bliz(PRAPOREC, BOJE, 4_000_000)],
        splneno('obj-domu'),
        s.vyhra('Praporec i Aurora jsou za hyperlimitem. Na palubách je čtyři sta dvanáct lidí navíc a nikdo nemluví.',
          'Praporec and Aurora are past the hyper limit. There are four hundred and twelve extra people aboard and nobody is talking.')),
      kdyz('prohra-vlajka', [znicena(PRAPOREC)],
        s.prohra('Praporec se rozlomil nad San Lázarem. Tábor si večer přepočítal vězně a seděli.',
          'Praporec broke up over San Lázaro. That evening the camp counted its prisoners and the number was right.')),
      kdyz('prohra-aurora', [znicena(AURORA)],
        s.prohra('Aurora je pryč i s výsadkem. Bez ní se k bráně nikdo nedostane.',
          'Aurora is gone and the landing party with her. Without her nobody can reach the gate.')),

      // --- rozhovory ---
      kdyz('r-soames', [cas(300)],
        rekni('soames', 'Proč na záchranu lidí letí zrovna Aurora? Do té se nevejde ani naše pošta, pane admirále.',
          'Why is it Aurora going to pick people up? We can\'t even fit our own mail in her, Admiral, sir.')),
      kdyz('r-lindqvist', [cas(620)],
        rekni('lindqvist', 'Auroře jsem vyklidila skladiště a za ten nepořádek se jí omluvila, admirále. Lidé v něm budou muset stát.',
          'I have cleared out Aurora\'s hold and apologised to her for the mess, Admiral. People will have to stand in it.')),
      kdyz('r-reyes', [cas(900)],
        rekni('tactical', 'Brzdit začneme v polovině. Kdo kolem měsíce jen proletí, nenaloží nikoho.',
          'We start braking at the halfway mark. Fly past the moon and we load nobody.')),
      kdyz('r-hermes-zna', [bliz(AURORA, MESIC, 5_000_000), flag('choice:m04:zachranil')],
        rekni('comms', 'Někdo tam dole klepe do trubky, pane, a klepe moje volací znamení! To je radista z Hermes, ten, co mi jeho holka nakreslila Auroru s komínem.',
          'Somebody down there is tapping on a pipe, sir, and he\'s tapping my call sign! It\'s the radioman from Hermes, the one whose little girl drew me Aurora with a chimney.')),
      kdyz('r-hermes-ticho', [bliz(AURORA, MESIC, 5_000_000), bez('choice:m04:zachranil')],
        rekni('comms', 'Hermes jsem tehdy poslouchal, dokud vysílala, pane. Ten tábor poslouchám taky a klepe na trubky, takže tam pořád někdo je.',
          'I listened to Hermes for as long as she was sending, sir. I\'m listening to this camp too, and they\'re tapping on the pipes, so somebody\'s still there.')),
      kdyz('r-posta', [flag('nalozeno'), flag('choice:m13:posta')],
        rekni('comms', 'Jeden z nich má v botě dopis, co propašovala Vlaštovka, pane. Umí ho nazpaměť, ale tu botu si zout nedal.',
          'One of them has a letter in his boot, sir, one that Vlaštovka smuggled out. He knows it by heart, but he wouldn\'t let us take the boot off.')),
      kdyz('r-nalehko', [flag('nalozeno'), flag('choice:m13:nalehko')],
        rekni('comms', 'Jeden z nich se ptal, proč mu žena nepsala, pane. Psala, já ten pytel na molu viděl.',
          'One of them asked why his wife never wrote, sir. She did, I saw that sack on the quay.')),
      kdyz('r-kuchyne', [flag('nalozeno')],
        rekni('engineer', 'Mám na palubě dvě stě hladovejch, šéfe, a ani jeden se nehrne do kuchyně. To jsem na lodi ještě nezažil.',
          'I\'ve two hundred hungry men aboard, skipper, and not one of them\'s heading for the galley. Never seen that on a ship before.')),
      kdyz('r-majetek', [flag('reakce')],
        hlas('enemy-captain', 'IDS Zaragoza: „Avalonské lodě, vezete majetek Impéria. Vraťte jej a necháme vás odletět.“',
          'IDS Zaragoza: “Avalonian ships, you are carrying property of the Empire. Return it and we will let you go.”'),
        rekni('xo', 'Neodpovídejte mu. Ať si myslí, že hledáme účtenku.',
          'Do not answer him. Let him think we are looking for the receipt.')),
    ],
  },
  uzel: { x: 60, y: 300, requires: 'mission23' },
  en: {
    title: 'Rescuing Hermes II',
    briefing:
      'A prison camp on the moon San Lázaro: going by the food bills, sixty people, perhaps with the crew of the courier Hermes II among them. '
      + 'Take ANS Aurora to the moon and HOLD her inside the circle until the landing party opens the gate. '
      + 'The camp will call for help the moment it sees you; the reaction squadron will be here in eighty minutes and '
      + 'you cannot beat it. The three guard ships can be broken on the way in, or drawn off by Praporec and Bouře. '
      + 'Once the people are aboard, run for the buoy on the hyper limit.',
    objectives: {
      'obj-tabor': 'Hold Aurora at the moon San Lázaro until the landing party opens the camp',
      'obj-domu': 'Bring both Aurora and Praporec to the buoy on the hyper limit',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Rok 429, leden. Seznam ze Sevilly má čtyři sta jmen a měsíc, který na žádné mapě nemá jméno. Kurýr Hermes II je na něm '
        + 'taky, i se všemi devíti lidmi. Rozvědka mezitím koupila od bývalého skladníka účet za brambory: zařízení, které je '
        + 'odebírá, platí za šedesát porcí denně. Čtyři sta jmen, šedesát porcí. Nikdo na poradě ten rozdíl nahlas neodečetl. Tvoje rychlá skupina má tři lodě: Praporec, který už jednou ušel '
        + 'silnějším, starou Auroru a torpédoborec Bouře. Halvorsen položila účet na stůl a dlouho hledala, kam se na '
        + 'takový papír píše rozkaz.',
      epilog:
        'V doku u Křižovatky vystupovalo z Aurory a Praporce čtyři sta dvanáct lidí skoro dvě hodiny, protože se pořád '
        + 'zastavovali a pouštěli jeden druhého. Kuchař z Rekreačního zařízení 6 vařil sedmkrát víc, než kolik účtoval, '
        + 'a za brambory navíc platil ze svého; toho muže teď hledá Impérium i Admiralita, každý kvůli něčemu jinému. '
        + 'O dva dny později vyšla v doradských novinách celostránková výzva. Generál-komodor Queipo zve admirála Rowana '
        + 'na souboj. Jedna loď proti jedné, s fotografem.',
      epilogLose:
        'Tábor na San Lázaru druhý den odebral šedesát porcí jako obvykle. Hermes II se dál vede jako nezvěstná.',
    },
    en: {
      prolog:
        'January 429. The list from Sevilla has four hundred names on it and a moon that is nameless on every chart. The courier '
        + 'Hermes II is there too, with all nine of her people. Meanwhile intelligence has bought a potato bill from a former '
        + 'storeman: the facility that takes the potatoes pays for sixty portions a day. Four hundred names, sixty portions. Nobody '
        + 'at the briefing did that subtraction aloud. Your fast group is three ships: Praporec, who '
        + 'has walked away from stronger company before, old Aurora, and the destroyer Bouře. Halvorsen laid the bill on the '
        + 'table and spent a long time looking for the place on it where one writes an order.',
      epilog:
        'At the Junction dock it took four hundred and twelve people nearly two hours to come off Aurora and Praporec, because '
        + 'they kept stopping to let each other go first. The cook at Recreational Facility 6 had been making seven times what '
        + 'he billed for and paying for the extra potatoes himself; the Empire and the Admiralty are both looking for him now, '
        + 'for different reasons. Two days later the Doradan papers carried a full-page challenge. General-Commodore Queipo '
        + 'invites Admiral Rowan to a duel. One ship against one, with a photographer.',
      epilogLose:
        'The next day the camp on San Lázaro took delivery of its usual sixty portions. Hermes II is still listed as missing.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm24-vyhra', when: { outcome: 'win' },
        place: { cs: 'Skladiště Aurory, hyperprostor', en: 'Aurora\'s cargo hold, hyperspace' },
        lines: [
          { who: 'soames', text: { cs: 'Stavěli je tam podle abecedy, pane admirále. Já bych stál skoro na konci a měl bych nejvíc času koukat na ty před sebou.', en: 'They lined them up in alphabetical order, Admiral, sir. I\'d have been nearly last, with the longest time to look at the ones in front.' } },
          { who: 'tactical', text: { cs: 'Čtyři sta dvanáct. Průměrná váha padesát jedna kilo.', en: 'Four hundred and twelve. Average weight, fifty-one kilos.' } },
          { who: 'engineer', text: { cs: 'Kuchař se zavřel ve spíži, šéfe. Prý pláče kvůli cibuli, jenže tu jsme snědli v úterý.', en: 'The cook\'s locked himself in the pantry, skipper. Says it\'s the onions making him cry, only we ate the onions on Tuesday.' } },
          { who: 'comms', when: { choice: 'm04:zachranil' }, text: { cs: 'Ten radista mě objal, pane, a pak se omlouval, že smrdí. Holce už je čtrnáct a Auroru prý kreslí bez komína.', en: 'That radioman hugged me, sir, and then apologised for the smell. His girl\'s fourteen now and draws Aurora without the chimney, he says.' } },
          { who: 'comms', when: { notChoice: 'm04:zachranil' }, text: { cs: 'Na zdi bylo vyškrábaných čtrnáct jmen, pane, z té první Hermes. Soames mi je četl do vysílačky a já mu je od třetího říkal napřed.', en: 'There were fourteen names scratched into the wall, sir, from the first Hermes. Soames read them to me over the radio, and from the third one on I was saying them before he did.' } },
          { who: 'xo', when: { notChoice: 'm04:zachranil' }, text: { cs: 'Nechala jsem ten kus zdi vyříznout. Váží devadesát kilo a pojede s námi.', en: 'I had that piece of wall cut out. It weighs ninety kilos and it is coming with us.' } },
          { who: 'xo', text: { cs: 'Hermes II přišla o loď a zachránila posádku. Admiralita má kolonku jenom na opačný případ.', en: 'Hermes II lost the ship and kept the crew. The Admiralty only has a form for the reverse.' } },
        ],
      },
      {
        id: 'm24-prohra', when: { outcome: 'lose' },
        place: { cs: 'Ticho', en: 'Silence' },
        lines: [
          { who: 'comms', text: { cs: 'Pořád klepou, pane. Pomalejc, aby jim to vydrželo.', en: 'They\'re still tapping, sir. Slower, to make it last.' } },
          { who: 'xo', text: { cs: 'Znovu, admirále. Od začátku.', en: 'Again, Admiral. From the top.' } },
        ],
      },
    ],
  },
  skore: { par: 7_500, mult: 1.9, maxCilu: 3 },
}
