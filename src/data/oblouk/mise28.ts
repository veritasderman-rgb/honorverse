/**
 * Mise 28 „Spálená země": junta pálí vlastní kolonie v soustavě Rosalía.
 * Nápad: tři kolonie a nad každou loď, která do ní po dvojicích sází rakety.
 * Bombardér nechá kolonii být, jakmile se k němu někdo přiblíží pod 9 mil. km,
 * takže jde buď brát je po řadě celou eskadrou, nebo rozdělit lodě a stáhnout
 * bombardéry na sebe. Uprostřed Okafor nařídí ticho a ozve se čtvrtý maják:
 * transport Esperanza s uprchlíky a lovcem v patách.
 * Rozhodnutí m28: 'vsichni' (nic neztraceno) / 'castecne'.
 *
 * Id: 1 Praporec, 2–3 CA, 4–5 CL, 6–8 kolonie, 9–11 bombardéry, 12–14 doprovod,
 * 15 hvězda, 9401 Esperanza, 9402 její lovec.
 */
import { r, sami, t } from '../posadka/pomucky'
import type { BalikMise } from './typy'
import {
  bez, bliz, bod, cas, dej, doktrina, flag, kdyz, MRTEV, nesplneno, priletne, slovnik, splneno, vzdala, znicena, type Lod,
} from './pomucky5'

const PRAPOREC = 1
const KOLONIE = [6, 7, 8]
const BOMBARDERY = [9, 10, 11]
const CLEMENCIA = 13
const ESPERANZA = 9401
const LOVEC = 9402
const HRAC = [1, 2, 3, 4, 5]
/** pod tuto vzdálenost se bombardér otočí proti útočníkovi */
const VYRUSENI = 9_000_000

const s = slovnik()
const { z, rekni, hlas } = s

const ans = (classId: string, name: string, x: number, y: number): Lod => ({
  classId, side: 'player', name, pos: { x, y }, vel: { x: 3_000, y: 0 }, doctrine: 'player', activeSensors: true,
})
const kolonie = (name: string, x: number, y: number, hull: number, desc: string): Lod => ({
  ...bod('station-zeta', name, x, y, desc), // neutrální: loď na ni sama nestřílí, jen salvy podle plánu
  hull, missiles: 0, cms: 0, decoys: 0, pods: 0, objective: true,
  subsystems: {
    impellerFwd: 1, impellerAft: 1, sidewallPort: 0.4, sidewallStbd: 0.4, tubesPort: 0, tubesStbd: 0,
    energyPort: 0, energyStbd: 0, pdlc: 0.5, cm: 0, sensors: 1, ecm: 0.2,
  },
})
/** bombardér stojí stranou a kolonii ostřeluje z plošin (triggery `ostrel-*`) */
const bombarder = (classId: string, name: string, x: number, y: number, missiles: number): Lod => ({
  classId, side: 'enemy', name, pos: { x, y }, vel: { x: 0, y: 0 }, doctrine: 'freighter', activeSensors: true, missiles,
})
/** kdy bombardér dokončí nabíjení plošin a kolonii dorazí (s) */
const KONEC = [3_600, 4_500, 5_400]
const doprovod = (classId: string, name: string, x: number, y: number, missiles: number): Lod => ({
  classId, side: 'enemy', name, pos: { x, y }, vel: { x: 0, y: 0 }, doctrine: 'freighter', missiles,
})

export const mise28: BalikMise = {
  scenario: {
    id: 'mission28',
    title: 'Spálená země',
    briefing:
      'Junta ustupuje a pálí za sebou vlastní kolonie. V soustavě Rosalía jsou tři a nad každou stojí loď, '
      + 'která do ní střílí a nabíjí plošiny na poslední salvu: Santa Rosalía má hodinu, Nueva Toro pět čtvrtin '
      + 'hodiny, Las Minas hodinu a půl. Priorita jsou BOMBARDÉRY, doprovod tě má jen zdržet. Bombardér přestane, '
      + 'jakmile se k němu někdo přiblíží pod devět milionů kilometrů, a obrátí se proti němu. Můžeš je brát po '
      + 'řadě celou eskadrou, nebo se rozdělit a stáhnout je na sebe všechny. '
      + 'Ztratíš-li dvě kolonie, nebylo proč přiletět.',
    seed: 28_042_906,
    ambient: '#33150a',
    hyperlimit: { kind: 'lineX', x: -34_000_000 },
    ships: [
      ans('bc-praporec', 'ANS Praporec', -22_000_000, 0),
      ans('ca-bastion', 'ANS Hradba', -22_000_000, 900_000),
      ans('ca-bastion', 'ANS Bašta', -22_000_000, -900_000),
      ans('cl-sokol', 'ANS Aurora', -21_000_000, 1_800_000),
      ans('cl-sokol', 'ANS Sokol', -21_000_000, -1_800_000),
      kolonie('Santa Rosalía', 0, 5_000_000, 640, z(
        'Santa Rosalía, čtyřicet tisíc lidí, sýrárny a jedna katedrála bez věže. Patří Impériu a Impérium do ní střílí.',
        'Santa Rosalía, forty thousand people, some dairies and one cathedral without a tower. It belongs to the Empire and the Empire is shelling it.')),
      kolonie('Nueva Toro', 4_000_000, -9_000_000, 800, z(
        'Nueva Toro, jedenáct tisíc lidí. Založili ji vysloužilci Velké armády, kterým slíbili půdu a klid.',
        'Nueva Toro, eleven thousand people. Founded by Grand Army veterans who had been promised land and quiet.')),
      kolonie('Las Minas', 15_000_000, 3_000_000, 800, z(
        'Las Minas, šest tisíc lidí a doly. Většina obyvatel je pod zemí, protože tam pracuje, a dnes je to výhoda.',
        'Las Minas, six thousand people and the mines. Most of them are underground because that is where they work, and today it helps.')),
      bombarder('ca-burgos', 'IDS Purgador', 2_500_000, 6_500_000, 160),
      bombarder('ca-burgos', 'IDS Vindicador', 7_000_000, -10_000_000, 160),
      bombarder('bc-aragon', 'IDS Castigo', 18_000_000, 4_500_000, 240),
      doprovod('cl-sevilla', 'IDS Rigor', 500_000, 7_500_000, 60),
      doprovod('cl-sevilla', 'IDS Clemencia', 6_000_000, -7_500_000, 60),
      doprovod('dd-cadiz', 'IDS Olvido', 16_000_000, 5_500_000, 48),
      bod('planet', 'Rosalía', 9_000_000, 16_000_000, z(
        'Rosalía, obyčejné žluté slunce. Na doradských mapách je od dnešního rána přeškrtnutá.',
        'Rosalía, an ordinary yellow sun. On the Doradan charts it has been crossed out since this morning.')),
    ],
    objectives: [
      { id: 'obj-rosalia', text: 'Zachraň kolonii Santa Rosalía: vyřaď IDS Purgador', state: 'open' },
      { id: 'obj-toro', text: 'Zachraň kolonii Nueva Toro: vyřaď IDS Vindicador', state: 'open' },
      { id: 'obj-minas', text: 'Zachraň kolonii Las Minas: vyřaď IDS Castigo', state: 'open' },
    ],
    triggers: [
      kdyz('uvod', [cas(10)],
        hlas('xo', 'Tři kolonie a nad každou loď, která ji má rozkaz spálit. Všude být nemůžeme, admirále, tak buďme aspoň někde rychle.',
          'Three colonies, and over each a ship with orders to burn it. We cannot be everywhere, Admiral, so let us at least be somewhere quickly.')),
      kdyz('r-priorita', [cas(50)],
        rekni('tactical', 'Nabíjejí plošiny. Purgador dorazí Santu Rosalíi za hodinu, zbylé dva po čtvrthodinách.',
          'They are loading pods. Purgador finishes Santa Rosalía in an hour, the other two at quarter-hour intervals.')),
      kdyz('r-proc', [cas(140)],
        rekni('soames', 'Vždyť jsou to jejich vlastní lidi. Proč by někdo…', 'But they\'re their own people. Why would anybody…'),
        rekni('xo', 'Aby je nikdo neviděl mluvit s námi. Kurz, praporčíku.', 'So that nobody sees them talking to us. Your course, Ensign.')),
      kdyz('r-varovat', [cas(240), flag('choice:m23:varovat')],
        rekni('station', 'Santa Rosalía: „Avalonské lodě, u Sevilly jste prý napřed zavolali. Tak tentokrát voláme my vám.“',
          'Santa Rosalía: “Avalonian ships, they say that at Sevilla you called first. So this time we are calling you.”')),
      kdyz('r-bezvarovani', [cas(240), flag('choice:m23:bezvarovani')],
        rekni('station', 'Santa Rosalía: „Avalonské lodě, o Seville se tu ví. Řekněte rovnou, jestli letíte za námi, nebo na nás.“',
          'Santa Rosalía: “Avalonian ships, we have heard about Sevilla. Tell us straight whether you are coming for us or at us.”')),
      kdyz('r-havel', [cas(360)],
        rekni('engineer', 'Kdo tohle podepsal, šéfe, ten v životě nic nestavěl. Já bych mu nesvěřil ani kurník.',
          'Whoever signed this never built a thing in his life, skipper. I wouldn\'t trust him with a henhouse.')),
      kdyz('r-rozkaz', [cas(460)],
        hlas('enemy-captain', 'IDS Purgador: „Mám rozkaz nenechat nic stát, avalonská lodi. Líbit se mi nemusí.“',
          'IDS Purgador: “My orders are to leave nothing standing, Avalonian ship. I am not required to like them.”')),

      // zvrat: ticho a čtvrtý maják
      kdyz('ticho', [cas(720)],
        dej('ticho'),
        hlas('comms', 'Ticho na všech kanálech. Celá eskadra, i vlajka, i vy, pane.', 'Silence on all channels. The whole squadron, the flag, and you too, sir.')),
      kdyz('ctvrty-majak', [cas(780)],
        priletne({
          id: ESPERANZA, classId: 'merch-freighter', side: 'player', name: 'Esperanza', pos: { x: -5_000_000, y: -3_000_000 }, vel: { x: -1_200, y: 0 },
          doctrine: 'freighter', nav: { kind: 'course', dest: { x: -40_000_000, y: -3_000_000 }, arriveAtRest: false }, throttle: 0.9,
          objective: true, missiles: 0,
          desc: z('Esperanza, obilná loď ze Santa Rosalíe. Místo obilí veze tři sta osmdesát lidí a maják na baterky.',
            'Esperanza, a grain ship out of Santa Rosalía. Instead of grain she is carrying three hundred and eighty people and a battery-powered beacon.'),
        }),
        priletne({
          id: LOVEC, classId: 'dd-cadiz', side: 'enemy', name: 'IDS Silencio', pos: { x: 5_500_000, y: -4_000_000 }, vel: { x: -1_500, y: 0 },
          doctrine: 'hunter', missiles: 40,
        }),
        hlas('comms', 'Kolonie jsou tři a já slyším čtyři majáky. Ten poslední se hýbe.', 'There are three colonies and I can hear four beacons. The last one\'s moving.'),
        s.novyCil('obj-esperanza', 'Ochraň transport Esperanza s 380 uprchlíky', 'Protect the transport Esperanza with 380 refugees aboard')),
      kdyz('r-ticho', [cas(840)],
        rekni('tactical', 'Transport Esperanza, tři sta osmdesát lidí. Lovec za ní: jeden torpédoborec.',
          'Transport Esperanza, three hundred and eighty people. Hunter behind her: one destroyer.')),

      // ostřelování: do termínu pár raket, které obrana kolonie zvládne, pak salva, kterou nezvládne
      ...KONEC.flatMap((konec, i) => {
        const dokud = [bez(`vyrusen-${BOMBARDERY[i]}`), bez(`hotovo-${i}`)]
        const salva = (id: string, kdy: number, count: number) => kdyz(id, [cas(kdy), ...dokud],
          { kind: 'podSalvo' as const, shipId: BOMBARDERY[i], targetId: KOLONIE[i], count })
        return [
          ...Array.from({ length: Math.floor(konec / 400) }, (_, k) => salva(`ostrel-${i}-${k}`, 90 + i * 60 + k * 400, 2)),
          ...[0, 1, 2, 3].map(k => salva(`zkaza-${i}-${k}`, konec + k * 90, 48)),
        ]
      }),

      // vyrušení bombardérů a doprovodu
      ...BOMBARDERY.flatMap((b, i) => HRAC.map(h =>
        kdyz(`vyrusen-${b}-${h}`, [bez(`vyrusen-${b}`), bliz(h, b, VYRUSENI)],
          dej(`vyrusen-${b}`), doktrina(b, 'hunter'), doktrina(12 + i, 'escort')))),
      kdyz('r-vyrusen', [flag('vyrusen-9')],
        rekni('tactical', 'Purgador přestal střílet na kolonii. Střílí na nás.', 'Purgador has stopped firing on the colony. She is firing on us.')),

      // zachráněné kolonie: Reyes počítá živé
      ...([
        [0, 'obj-rosalia', 'Santa Rosalía: čtyřicet tisíc. Zapisuji.', 'Santa Rosalía: forty thousand. Writing it down.'],
        [1, 'obj-toro', 'Nueva Toro: jedenáct tisíc. Sčítám.', 'Nueva Toro: eleven thousand. Adding it on.'],
        [2, 'obj-minas', 'Las Minas: šest tisíc. Nerušte mě, sčítám živé.', 'Las Minas: six thousand. Do not disturb me, I am counting the living.'],
      ] as const).flatMap(([i, obj, cs, en]) => [znicena(BOMBARDERY[i]), vzdala(BOMBARDERY[i])].map((konec, j) =>
        kdyz(`zachranena-${i}-${j}`, [konec, bez(`ztracena-${i}`), bez(`hotovo-${i}`)],
          dej(`hotovo-${i}`), splneno(obj), hlas('tactical', cs, en)))),
      ...([
        [0, 'obj-rosalia', 'Santa Rosalía přestala vysílat, pane. Poslední byla nějaká paní a četla, kdo je v kterém krytu.',
          'Santa Rosalía has stopped transmitting, sir. The last one on was a lady reading out who was in which shelter.'],
        [1, 'obj-toro', 'Nueva Toro mlčí, pane. Ještě před minutou se tam hádali o klíče od skladu.',
          'Nueva Toro\'s gone quiet, sir. A minute ago they were still arguing over the storeroom keys.'],
        [2, 'obj-minas', 'Las Minas nic, pane. Jenom ten maják, a ten už nikdo nevypne.',
          'Nothing from Las Minas, sir. Only the beacon, and there\'s nobody to switch it off.'],
      ] as const).map(([i, obj, cs, en]) => kdyz(`ztracena-kolonie-${i}`, [znicena(KOLONIE[i]), bez(`hotovo-${i}`)],
        dej(`ztracena-${i}`), dej(`hotovo-${i}`), dej('ztrata'), nesplneno(obj), hlas('comms', cs, en))),

      // Clemencia: rozkaz bez podpisu
      kdyz('clemencia-arriaga', [flag('hotovo-1'), bez('ztracena-1'), bez(MRTEV)],
        doktrina(CLEMENCIA, 'freighter'),
        hlas('rival', 'Clemencie, tady Arriaga. Ukažte mi ten rozkaz písemně a já vám ukážu, že ho nikdo nepodepsal.',
          'Clemencia, this is Arriaga. Show me that order in writing and I will show you that nobody signed it.')),
      kdyz('clemencia-ortizova', [flag('hotovo-1'), bez('ztracena-1'), flag(MRTEV)],
        doktrina(CLEMENCIA, 'freighter'),
        hlas('ortizova', 'Clemencie, tady Ortizová. Takové rozkazy jsem roky razítkovala a na tomhle razítko není.',
          'Clemencia, this is Ortiz. I stamped orders like that for years, and there is no stamp on this one.')),

      // Esperanza
      kdyz('esperanza-ok', [znicena(LOVEC), bez('esperanza-pryc')],
        dej('esperanza-hotovo'), splneno('obj-esperanza'),
        rekni('lindqvist', 'Esperanza letí na jeden prstenec a na dobré slovo, admirále. Ten prstenec bych ráda poznala osobně.',
          'Esperanza is flying on one ring and a kind word, Admiral. I should like to meet that ring in person.')),
      kdyz('esperanza-vzdal', [vzdala(LOVEC), bez('esperanza-pryc')], dej('esperanza-hotovo'), splneno('obj-esperanza')),
      kdyz('esperanza-pryc', [znicena(ESPERANZA), bez('esperanza-hotovo')],
        dej('esperanza-pryc'), dej('esperanza-hotovo'), dej('ztrata'), nesplneno('obj-esperanza'),
        hlas('comms', 'Čtvrtý maják zhasl, pane.', 'The fourth beacon\'s gone out, sir.')),

      // konce
      kdyz('dve-kolonie-01', [flag('ztracena-0'), flag('ztracena-1')], dej('pozde')),
      kdyz('dve-kolonie-02', [flag('ztracena-0'), flag('ztracena-2')], dej('pozde')),
      kdyz('dve-kolonie-12', [flag('ztracena-1'), flag('ztracena-2')], dej('pozde')),
      kdyz('prohra-kolonie', [flag('pozde')],
        s.prohra('Dvě kolonie mlčí. Bombardéry se otočily k domovu a jejich rozkaz byl splněn.',
          'Two colonies are silent. The bombers have turned for home with their orders carried out.')),
      kdyz('prohra-vlajka', [znicena(PRAPOREC)],
        s.prohra('Praporec je pryč. Nad Rosalíí zůstalo tolik světla, že majáky nejsou vidět.',
          'Praporec is gone. There is so much light over Rosalía that the beacons cannot be seen.')),
      kdyz('vyhra-vsichni', [flag('hotovo-0'), flag('hotovo-1'), flag('hotovo-2'), flag('esperanza-hotovo'), bez('ztrata')],
        dej('vsichni'),
        s.vyhra('Všechny tři kolonie svítí a Esperanza taky. Reyes má na papíře číslo a poprvé ho nikomu neukáže, jen se na něj dívá.',
          'All three colonies have their lights on, and so does Esperanza. Reyes has a number on a piece of paper and for once shows it to nobody, she just looks at it.')),
      kdyz('vyhra-castecne', [flag('hotovo-0'), flag('hotovo-1'), flag('hotovo-2'), flag('esperanza-hotovo'), flag('ztrata'), bez('pozde')],
        s.vyhra('Bombardéry mlčí. Majáky, které zbyly, vysílají dál a Okafor je nechává.',
          'The bombers are silent. The beacons that are left go on transmitting, and Okafor lets them.')),
    ],
  },
  uzel: { x: 170, y: 520, requires: 'mission27' },
  en: {
    title: 'Scorched Earth',
    briefing:
      'The junta is retreating and burning its own colonies behind it. There are three in the Rosalía system, and over each stands '
      + 'a ship that is firing on it and loading pods for one last salvo: Santa Rosalía has an hour, Nueva Toro an hour and a '
      + 'quarter, Las Minas an hour and a half. The BOMBERS come first; the escorts are only there to delay you. A bomber will stop as soon as '
      + 'anyone comes within nine million kilometres, and turn on them instead. You can take the bombers one after another with the '
      + 'whole squadron, or split up and draw them all onto yourselves.'
      + ' Lose two colonies and there was no point in coming.',
    objectives: {
      'obj-rosalia': 'Save the colony of Santa Rosalía: knock out IDS Purgador',
      'obj-toro': 'Save the colony of Nueva Toro: knock out IDS Vindicador',
      'obj-minas': 'Save the colony of Las Minas: knock out IDS Castigo',
    },
  },
  pribeh: {
    cs: {
      prolog:
        'Rozkaz z Dorady má jednu větu a žádný podpis: nenechat Avalonu nic, co stojí. Netýká se kasáren ani doků, ty už junta '
        + 'nemá. Týká se domů. Dva dny za frontou letíš kolem míst, která jsou na mapě a jinde ne. Teď tvoje eskadra vystoupila u Rosalíe '
        + 's hodinou k dobru a na obzoru to ještě svítí jako světla v oknech, ne jako oheň. Okafor si sundal sluchátka, otřel je '
        + 'rukávem a nasadil si je znovu.',
      epilog:
        'Lidé z Rosalíe vyšli z krytů druhý den ráno a první, co udělali, byla snídaně. Dali ji i tvým výsadkářům, kteří předtím '
        + 'nevěděli, kam s rukama. Odpoledne se u velitelského stanu zastavil starosta a chtěl vědět, komu má teď odvádět daně. '
        + 'Večer přišla depeše z Admirality: Dorada. Vigilia je volná, stěna junty leží u ní a hlavní město brání dvě pevnosti, '
        + 'zbytek flotily a generál-komodor Queipo, který konečně nemá kam odletět.',
      epilogLose:
        'Majáky z Rosalíe byly slyšet ještě čtyři dny. Doradské zprávy je označily za avalonskou propagandu a na páté ráno měly pravdu aspoň v tom, že už nehrály.',
    },
    en: {
      prolog:
        'The order from Dorado is one sentence long and has no signature: leave Avalon nothing standing. It does not mean barracks '
        + 'or docks, the junta has none left. It means houses. For two days behind the front you have been flying past places that '
        + 'are on the chart and nowhere else. Now your squadron has come out at Rosalía with an hour in hand, and what glows on the '
        + 'horizon still looks like lights in windows and not like fire. Okafor took off his headphones, wiped them on his sleeve '
        + 'and put them back on.',
      epilog:
        'The people of Rosalía came out of the shelters the next morning and the first thing they did was make breakfast. They gave '
        + 'some to your landing parties, who until then had not known what to do with their hands. In the afternoon the mayor stopped '
        + 'by the command tent and wanted to know to whom he should be paying his taxes now. In the evening a dispatch came from the '
        + 'Admiralty: Dorado. Vigilia is open, the junta\'s wall lies beside it, and the capital is defended by two fortresses, the '
        + 'remains of a fleet and General-Commodore Queipo, who has finally run out of places to fly to.',
      epilogLose:
        'The beacons of Rosalía could be heard for four more days. The Doradan news called them Avalonian propaganda, and by the '
        + 'fifth morning there was nothing left to contradict it.',
    },
  },
  texty: s.texty,
  scenes: {
    after: [
      {
        id: 'm28-vyhra', when: { outcome: 'win' },
        place: t('Santa Rosalía, shromaždiště. Stoly jsou prostřené.', 'Rosalía system, an assembly area. The tables are laid.'),
        lines: [
          r('tactical', 'Padesát sedm tisíc tři sta osmdesát. Tenhle součet má smysl.',
            'Fifty-seven thousand three hundred and eighty. That sum means something.', { flag: 'vsichni' }),
          r('tactical', 'Zachráněné mám sečtené. Druhý sloupec dopíšu zítra, dneska se mi do něj nechce.',
            'I have the saved added up. The second column I will finish tomorrow; I do not feel like it today.', { notFlag: 'vsichni' }),
          r('comms', 'Já jsem na vás na všechny křikl, pane. Na vlajku!', 'I shouted at all of you, sir. At the flag!'),
          r('xo', 'Nekřikl. Řekl jste to obyčejným hlasem a celá eskadra zmlkla. Na to jsem čekala osm let, poručíku.',
            'You did not shout. You said it in an ordinary voice and the whole squadron went quiet. I have waited eight years for that, Lieutenant.'),
          r('soames', 'Proč nás tam dole objímali? Ještě předevčírem jsme jim stříleli po lodích.',
            'Why were they hugging us down there? The day before yesterday we were shooting at their ships.'),
          r('engineer', 'Protože jsi stál nejblíž. A teď jez, nebo se urazí.', 'Because you were standing nearest. Now eat, or they\'ll take offence.'),
          r('rival', 'Ten rozkaz opravdu nikdo nepodepsal, kapitáne Rowane. Místo jména je tam číslo do tiskového oddělení.',
            'Nobody did sign that order, Captain Rowan. Where the name should be there is a telephone number for the press office.', { notChoice: MRTEV.slice(7) }),
          r('ortizova', 'Volala jsem na číslo, které je na tom rozkaze místo podpisu. Zvedli to v tiskovém oddělení.',
            'I rang the number that stands where the signature should be. The press office picked up.', { choice: MRTEV.slice(7) }),
          sami('engineer', 'Jeden kluk mi dal klíče od domu, šéfe. Dům už nemá, tak ať je prej pohlídám.',
            'A boy gave me the keys to his house, skipper. He hasn\'t got the house any more, so would I look after them.', { notFlag: 'vsichni' }),
        ],
      },
      {
        id: 'm28-prohra', when: { outcome: 'lose' },
        place: t('Ticho', 'Silence'),
        lines: [
          r('comms', 'Teď už to ticho nepotřebuju, pane. Klidně mluvte.', 'I don\'t need the silence any more, sir. Go ahead and talk.'),
          r('xo', 'Znovu, admirále. Od začátku.', 'Again, Admiral. From the top.'),
        ],
      },
    ],
  },
  outcomes: [{
    id: 'm28',
    options: [
      { id: 'vsichni', when: { flag: 'vsichni' }, trust: { comms: 1, tactical: 1 } },
      { id: 'castecne', when: {}, trust: { comms: 1 } },
    ],
  }],
  skore: { par: 5_500, mult: 2.2, maxCilu: 4 },
}
