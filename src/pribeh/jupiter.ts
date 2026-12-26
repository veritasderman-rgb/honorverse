/** Kapitola 2: Jupiter. Palivo, past a papíry. */
import type { MisePribehu } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, ma, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat, type Nepritel } from './pomoc'

/** Kdo porušil hodinu klidu, potkává Prstenec slabší, ale bez zbytku trpělivosti. */
const poHodine = (porusena: boolean) => (porusena ? 0.9 : 1)

const tanker: MisePribehu = {
  id: 'tanker', cislo: 4, kapitola: 'jupiter', nazev: 'Cizí tanker', misto: 'jupiter', mist: 5,
  popisek: 'Tankovací stanice s jedním majitelem, dvěma účetnictvími a posádkou Prstence.',
  uvod: scena(
    ['vypravec', 'Jupiter, říjen. Krahe prošel průchodem den po nás a obsadil všechno, co mělo kohoutek.'],
    sHrdinou('haas', ['haas', 'Paliva máme na osm dní. Na sedm, když budeme topit.']),
    bezHrdiny('haas', ['varga', 'Paliva máme na sedm dní. Bruno by z toho vymáčkl osm.']),
    ['varga', 'Nejbližší stanice patří pašerákovi. Jasper Rook. Bez ní k Marsu nedoletíme. Dvakrát ho zavřeli, třikrát utekl.'],
    ['sip', 'Jak se dá utéct třikrát, když…'],
    ['varga', 'Jednou i z naší kantýny. Bez placení.'],
    ['rook', 'Vaše admirálstvo! Jasper Rook, majitel. Momentálně vystěhovaný. Slyšel jsem, že umíte vyklízet.'],
  ),
  pred: {
    id: 'rook',
    otazka: scena(
      ['rook', 'Palivo je moje, stanice je moje, jen ti chlapi na ní ne. Zevnitř vám pomůžu, když si plácneme.'],
      ['varga', 'Můžeme zaplatit, nebo si to vzít. Vzít si to je levnější. Dneska.'],
    ),
    volby: [
      {
        id: 'zaplatit', text: 'Zaplatit, co chce', naznak: 'Stojí 60 oceli. Uvnitř má svoje lidi.',
        nasledek: { priznaky: { rookZaplacen: true, rookPritel: true }, ocel: -60 },
        odpoved: scena(['rook', 'Ruku na to! A přidávám hrnek po slavném admirálovi. S certifikátem.'], ['varga', 'Ten certifikát jste psal propiskou.'], ['rook', 'Ručně psaný. O to je vzácnější.']),
      },
      {
        id: 'slibit', text: 'Slíbit mu jeden průchod bez otázek', naznak: 'Nestojí nic. Jednou si řekne kdy.',
        nasledek: { priznaky: { rookSlib: true, rookPritel: true } },
        odpoved: scena(['rook', 'Jeden průchod, jedna loď, nikdo nekouká do nákladu. Až řeknu.'], ['varga', 'Co poveze?'], ['rook', 'Vidíte? A tohle už byla otázka.']),
      },
      {
        id: 'sebrat', text: 'Vzít si stanici i s palivem. Je válka', naznak: 'Palivo navíc. Rook má dobrou paměť.',
        nasledek: { priznaky: { rookOkraden: true }, ocel: 70 },
        odpoved: scena(['rook', 'Aha. Takže jste jako ti před vámi, jen líp ostříhaní.'], ['reyes', 'Popřál nám hezký den a vypnul to. Takhle smutně mi hezký den ještě nikdo nepřál.']),
      },
    ],
  },
  ukol: ['Získat stanici uprostřed, než dojde 11 kol.', 'Stanice přejde k tomu, kdo má u ní víc lodí.'],
  rada: 'Nejdřív zdálky na svaz u stanice. Křižníky k ní pošlete, až bude volno.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 270])
    const okraden = ma(s, 'rookOkraden'), pritel = ma(s, 'rookPritel')
    const celkem = silaSoupere(s, nasi, 3.6, 1.05 * poHodine(ma(s, 'hodinaPorusena')) * (okraden ? 1.12 : 1))
    const n: Nepritel[] = [
      { id: 'zastava', jmeno: 'Pledge', trida: 'krizniky', dil: 0.24, kde: [30, 0, -130], vlajkova: true },
      { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.16, kde: [-170, 0, -180] },
      { id: 'penale', jmeno: 'Retribution', trida: 'bitevni', dil: 0.2, kde: [120, 0, -480] },
      { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.16, kde: [-430, 1, -260] },
      { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.16, kde: [420, 0, -640], prilet: 5 },
    ]
    if (okraden) n.push({ id: 'rookovi', jmeno: 'Unregistered', trida: 'fregaty', dil: 0.14, kde: [600, -1, 120], prilet: 3, velitel: 'rook', zkusenost: 2 })
    return bitva(s, {
      id: 'tanker', nazev: 'Cizí tanker', misto: 'jupiter', maxKol: 11, zamer: 'obrana', stanice: { rezim: 'sporna', drzi: 'souper' },
      hrac: nasi,
      souper: [...soupere(celkem, n), ...(pritel ? [svaz('brigadnici', 'Stopgap', 'fregaty', 14, [150, 0, -60], { zkusenost: 1 })] : [])],
      pole: [{ poloha: [-300, 120], hladina: 0, polomer: 110 }, { poloha: [320, 130], hladina: 0, polomer: 100 }],
      cile: [
        hlavni('stanice', 'Získat tankovací stanici', { druh: 'obsadit' }),
        vedlejsi('zastava', 'Zničit nebo zahnat svaz Pledge', { druh: 'znicit', svazy: ['zastava'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.25))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.25) }),
      ],
      zvraty: [
        pritel && zvrat('brigada', { kolo: 1 }, reci(s, ['rook', 'Ti brigádníci, co je Prstenec minulý týden nabral? Moji.'], ['varga', 'Kolik jim platíte?'], ['rook', 'Já? Nic. Mzdu berou od Prstence.']), { typ: 'prebeh', svaz: 'brigadnici', ke: 'hrac' }),
        okraden && zvrat('rookovi', { kolo: 2 }, reci(s, ['rook', 'Nic osobního, vaše admirálstvo. Vlastně ne. Je to hrozně osobní.'], ['reyes', 'Fregaty zprava zespodu. Mají na trupu namalované sprosté slovo. A naše číslo.'])),
        zvrat('jistina', { kolo: 4 }, reci(s, ['reyes', 'Letí jim pomoc zprava zezadu. Čistý signál, spěchají.'])),
      ],
    })
  },
  poVyhre: scena(
    sHrdinou('haas', ['haas', 'Nádrže plné. Pojďte si k ní dát ucho. Slyšíte? Přede.']),
    bezHrdiny('haas', ['varga', 'Nádrže plné. Strojovna hlásí, že motory předou. To slovo mají od Bruna.']),
    ['rook', 'Radost s vámi obchodovat. Dneska. Zítra uvidíme.', je('rookPritel')],
    ['reyes', 'Rook ještě vysílá. Prodává souřadnice naší flotily. Se slevou.', je('rookOkraden')],
    ['reyes', 'Dole pod nádržemi jsou ubikace. Čtyřicet lůžek a police s dětskými botami.'],
    ['rook', 'Sklad obuvi! Malé velikosti jdou na odbyt.', je('rookPritel')],
    ['varga', 'Lůžka byla ještě teplá. Kdo na nich spal, to nám nikdo říct nechce.'],
  ),
  poProhre: scena(
    ['varga', 'Stanice zůstala jim. Palivo máme jen z vraků, a to sotva k mračnům.'],
    ['rook', 'V noci jsem vám přečerpal šest cisteren. Neptejte se odkud. Účet přijde.', je('rookPritel')],
    ['reyes', 'Rook ještě vysílá. Prodává souřadnice naší flotily. Se slevou.', je('rookOkraden')],
    ['varga', 'Naši se dostali jen do ubikací pod nádržemi. Čtyřicet lůžek a police s dětskými botami. Pak museli pryč.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'rook2', kdyz: je('rookPritel'),
    otazka: scena(
      ['rook', 'Drobnost. Prstenec ví, že jsem vám pomohl. Potřeboval bych na čas změnit adresu.'],
      ['varga', 'On chce letět s námi.'],
      ['rook', 'Osmnáct rychlých fregat! Posádky bez dokladů a bez předsudků.'],
    ),
    volby: [
      {
        id: 'vzit', text: 'Vzít ho do flotily', naznak: 'Svaz zkušených fregat. A Rook na palubě.',
        nasledek: { priznaky: { rookSnami: true }, svaz: { id: 'bezdokladu', jmeno: 'Unregistered', trida: 'fregaty', lodi: 18, velitel: 'rook', zkusenost: 2 } },
        odpoved: scena(['varga', 'Spočítejte příbory. Teď a pak každý večer.'], ['rook', 'To mě uráží. S příbory jsem skončil loni.']),
      },
      {
        id: 'poslouchat', text: 'Ať zůstane v mracích a poslouchá pro nás', naznak: 'Uslyší, co my ne. Ocel navíc.',
        nasledek: { priznaky: { rookZdroj: true }, ocel: 25 },
        odpoved: scena(['rook', 'Špion s výsluhou. Máma by plakala dojetím.'], ['varga', 'Vaše máma nám ráno prodala filtry.']),
      },
    ],
  },
  odmena: { ocel: 90, zaCil: { zastava: { ocel: 20 }, ztraty: { ocel: 20 } } },
}

const mracna: MisePribehu = {
  id: 'mracna', cislo: 5, kapitola: 'jupiter', nazev: 'V mračnech', misto: 'jupiter', mist: 6,
  popisek: 'Zkratka mezi kameny. V mapě je u ní otazník a kapka něčeho zaschlého.',
  uvod: scena(
    ['reyes', 'V mračnech je ticho. Takové to, když vejdete do místnosti a všichni přestanou mluvit.'],
    ['roth', 'Čekají tam na nás.'],
    ['varga', 'Objížďka trvá devět dní. Na tolik nám palivo nevystačí.'],
    ['sip', 'Takže letíme do pasti, protože je to kratší.'],
    ['rook', 'Musím se k něčemu přiznat. Někdo nedávno kupoval maskovací plachty, dvě stě kusů. Ode mě.', je('rookPritel')],
    ['rook', 'Napínal jsem uši. Velí jim Summons, bitevní loď. Sedí vepředu nahoře a dívá se.', je('rookZdroj')],
    ['varga', 'Někdo jim prodal naši trasu. Mám tip. Měl moc hezké způsoby.', je('rookOkraden')],
    ['haas', 'Kámen do motoru a je po ní. Leťte zlehka. Jako když nesete spící dítě.'],
  ),
  ukol: ['Přežít léčku a najít svaz Summons, který ji řídí.', 'Svaz Summons zničit nebo zahnat.'],
  rada: 'Za návnadou neleťte. Svazy držte u sebe a fregaty nechte krýt.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 240], 0.8)
    const pritel = ma(s, 'rookPritel'), okraden = ma(s, 'rookOkraden')
    const celkem = silaSoupere(s, nasi, 3.9, 1 * poHodine(ma(s, 'hodinaPorusena')) * (okraden ? 1.15 : 1))
    // Rookovy plachty: kdo je prodal, ví i to, jak pod nimi svítí
    const skryty = pritel ? {} : { prilet: 2 }
    return bitva(s, {
      id: 'mracna', nazev: 'V mračnech', misto: 'jupiter', maxKol: 12, zamer: 'lov', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: [
        svaz('navnada', 'Opuštěný konvoj', 'transporty', 5, [60, 0, -230]),
        ...soupere(celkem, [
          { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.14, kde: [-120, 0, -330] },
          { id: 'kleste', jmeno: 'Pincer', trida: 'krizniky', dil: 0.2, kde: [-500, 0, 130], ...skryty },
          { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.17, kde: [430, -1, 230], ...skryty },
          { id: 'predvolani', jmeno: 'Summons', trida: 'bitevni', dil: 0.2, kde: [120, 1, -430], prilet: 3, vlajkova: true, zkusenost: 1 },
          { id: 'svedci', jmeno: 'Witness', trida: 'fregaty', dil: 0.13, kde: [-80, 1, -460], prilet: 3 },
          { id: 'urok', jmeno: 'Tithe', trida: 'krizniky', dil: 0.16, kde: [60, 0, 680], prilet: 5 },
        ]),
      ],
      pole: [
        { poloha: [-430, 90], hladina: 0, polomer: 130 }, { poloha: [410, 190], hladina: -1, polomer: 125 }, { poloha: [150, -330], hladina: 1, polomer: 120 },
        { poloha: [-130, 60], hladina: 0, polomer: 95 }, { poloha: [230, 20], hladina: 0, polomer: 105 }, { poloha: [-260, -250], hladina: -1, polomer: 120 },
      ],
      cile: [
        hlavni('velitel', 'Zničit nebo zahnat svaz Summons', { druh: 'znicit', svazy: ['predvolani'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.3))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.3) }),
      ],
      zvraty: [
        zvrat('prazdny', { kolo: 1 }, reci(s, ['reyes', 'Ten konvoj netopí. Nikdo v něm není!'],
          pritel ? ['rook', 'Vidíte ta dvě slabá světýlka po stranách? Plachty z výprodeje. Prosvítají.'] : ['varga', 'Zleva a zprava zespodu! Všichni k sobě, hned.'])),
        zvrat('velitel', { kolo: 2 }, reci(s, ['reyes', 'Všechny rozkazy jdou shora zepředu. Tam sedí ten, kdo to řídí.'])),
        zvrat('zezadu', { kolo: 4 }, reci(s, zije(s, 'roth') ? ['roth', 'Za námi. Věděl jsem to, jen ne kdy.'] : ['varga', 'Za námi! Tentokrát to nikdo neřekl předem.'])),
        zvrat('dite', { kolo: 5 }, reci(s, ['reyes', 'Na jejich vlně je dítě. Hlásí teplotu. Nic, střílejte. Řeknu vám to potom.'])),
      ],
    })
  },
  poVyhre: scena(
    ['reyes', 'Mám to dítě. Je ve staré spojce na oběžné dráze. Jede na baterie a dokola přehrává, co kdy zachytila.'],
    ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
    ['alma', 'Když nás slyšíte, ozvěte se, prosím. Stačí zaťukat.'],
    ['varga', 'Komu to říká?'],
    ['reyes', 'Nám. Je to třicet osm let staré. U každé zprávy je naše značka: přijato, neodpovídat.'],
    ['tove', 'To je Alma Krahe. Osvaldova holka. Myslel si, že po ní nic nezbylo.', je('toveZajata')],
    ['varga', 'Kolik těch zpráv je?'],
    ['reyes', 'Osm set dvanáct. Pak už ne.'],
  ),
  poProhre: scena(
    ['varga', 'Prorazili jsme jen proto, že jim došla torpéda. Bitevní loď Summons nás nechala jít a ani se neotočila.'],
    ['reyes', 'Musíte něco slyšet. Je to ze staré spojky, co tu pořád vysílá dokola.'],
    ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
    ['alma', 'Když nás slyšíte, ozvěte se, prosím. Stačí zaťukat.'],
    ['reyes', 'Je to třicet osm let staré. Osm set dvanáct zpráv a u každé naše značka: přijato, neodpovídat.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'nahravka',
    otazka: scena(
      ['reyes', 'Můžu to pustit do palubního rozhlasu. Nebo to zůstane tady v místnosti.'],
      ['roth', 'Mají právo to slyšet. Vy máte právo chtít, aby zítra stříleli. Obojí nedostanete.'],
      bezHrdiny('roth', ['varga', 'Když to uslyší, bude se jim zítra hůř střílet. Mně taky.']),
    ),
    volby: [
      {
        id: 'pustit', text: 'Pustit nahrávku celé flotile', naznak: 'Posádky budou vědět totéž co my. Morálka klesne.',
        nasledek: { priznaky: { nahravkaVsem: true }, moralka: -6 },
        odpoved: scena(
          sHrdinou('haas', ['haas', 'Ve strojovně nikdo nemluvil. Pak kluk od druhého kotle zaťukal na trubku. Dvakrát.']),
          bezHrdiny('haas', ['reyes', 'Někdo ve strojovně zaťukal na trubku. Dvakrát. Pak se přidali ostatní.']),
          ['varga', 'Dvě žádosti o přeložení do týlu. Čekala jsem jich čtyřicet.']),
      },
      {
        id: 'nechat', text: 'Nechat si ji ve štábu', naznak: 'Ve flotile bude klid. Zatím.',
        nasledek: { priznaky: { nahravkaTajna: true } },
        odpoved: scena(['reyes', 'Rozumím. Takže budu dál předstírat, že ladím.'], ['varga', 'Inés to dlouho nevydrží. A já taky ne.']),
      },
    ],
  },
  odmena: { ocel: 90, zaCil: { ztraty: { ocel: 30 } } },
}

const archiv: MisePribehu = {
  id: 'archiv', cislo: 6, kapitola: 'jupiter', nazev: 'Archiv na Io', misto: 'jupiter', mist: 6,
  popisek: 'Rada sem uklidila papíry, které nechtěla mít doma a bála se je spálit.',
  uvod: scena(
    ['reyes', 'Posádky chtějí vědět, proč večer nepouštím písničky. Říkám jim, že je to porucha.', je('nahravkaTajna')],
    ['varga', 'Na chodbách se ťuká na trubky. Vždycky dvakrát. Nikdo nepřizná, že s tím začal.', je('nahravkaVsem')],
    ['reyes', 'Ta značka „neodpovídat“ odkazuje na spis 17 z roku 2303. Leží na Io, v archivu Rady.'],
    ['mraz', 'Archiv Rady, pobočka Io, Mrázová. Máte žádanku?'],
    ['varga', 'Paní Mrázová, blíží se k vám flotila Prstence.'],
    ['mraz', 'Tím spíš ji vyplňte čitelně.'],
    sHrdinou('haas', ['haas', 'Dejte to sem. Já mám krasopis.']),
    bezHrdiny('haas', ['varga', 'Podejte mi tužku.']),
    ['varga', 'Data se stahují pět kol. Dostane je ten, kdo bude u archivu stát. Podruhé už tam nebudou.'],
  ),
  ukol: ['Obsadit archiv a držet ho na konci 5 kol.', 'Kola se sčítají, nemusí jít po sobě.'],
  rada: 'Archiv drží, kdo stojí u něj. Koule nemá slabou stranu a tady přiletí ze všech.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 210], 0.8)
    const celkem = silaSoupere(s, nasi, 4.1, 1.87 * poHodine(ma(s, 'hodinaPorusena')))
    const rady = Math.max(6, Math.round(celkem * 0.17 * 30))
    const nejvys = Math.ceil(pocet(nasi) * 0.35)
    return bitva(s, {
      id: 'archiv', nazev: 'Archiv na Io', misto: 'jupiter', maxKol: 11, zamer: 'utok', stanice: { rezim: 'sporna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem * 0.7, [
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.24, kde: [-90, 0, -330] },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.18, kde: [360, 1, -330] },
        { id: 'zastava', jmeno: 'Pledge', trida: 'bitevni', dil: 0.24, kde: [100, 0, -560], vlajkova: true },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.18, kde: [-640, 1, -60], prilet: 3 },
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.2, kde: [620, -1, -260], prilet: 6, velitel: 'ragna', zkusenost: 2 },
      ]),
      pole: [{ poloha: [-330, 190], hladina: 0, polomer: 105 }, { poloha: [330, -160], hladina: 0, polomer: 105 }],
      cile: [
        hlavni('data', 'Držet archiv na konci 5 kol', { druh: 'udrzet', kol: 5 }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(nejvys)}`, { druh: 'ztraty', nejvys }),
      ],
      zvraty: [
        zvrat('krabice', { kolo: 2 }, reci(s, ['mraz', 'Krabice čtrnáct, volání ze Saturnu. Alma Krahe, devět let. A netřeste mi tím, padají mi lístky.'], ['varga', ma(s, 'toveZajata') && ma(s, 'vyhra_mracna') ? 'To je ona. Ta z nahrávky.' : 'Krahe? Ten Krahe?'], ['mraz', 'Otec Osvald, topič. Odpověď žádná. Kdyby byla, měla bych ji tu.'])),
        zvrat('hrnek', { kolo: 3 }, reci(s, ['mraz', 'Mám tu položku „hrnek, jeden kus, zapomněl badatel J. Halm“. Chcete ho taky?'], ['varga', 'Halm tu byl? Kdy?'], ['mraz', 'Loni v dubnu. Chtěl stejný spis. Nedostal ho.'])),
        zvrat('rada', { kolo: 4 }, reci(s, ['reyes', 'Lodě zezadu! Jsou naše. Jsou z Rady!'], ['moll', 'Komisařka Moll. Archiv bude z bezpečnostních důvodů zlikvidován. Ustupte.'], ['varga', 'Ona na nás vážně míří.']),
          { typ: 'posily', strana: 'souper', svaz: svaz('pecet', 'Great Seal', 'krizniky', rady, [-160, 0, 660], { velitel: 'moll', zkusenost: 1 }) },
          { typ: 'posily', strana: 'souper', svaz: svaz('razitko', 'Mandate', 'torpedovci', Math.max(5, Math.round(rady * 0.6)), [200, 0, 690]) }),
      ],
    })
  },
  poVyhre: scena(
    ['mraz', 'Spis 17, Zimní usnesení. Dodávky k Saturnu se na tři roky zastavují. Přílohu C čtěte vsedě.'],
    ['varga', 'Odhad: umře dvacet jedna až dvacet šest tisíc lidí. Spočítali si to předem. A pak to schválili.'],
    ['reyes', 'Druhý spis je z první noci téhle války. Loď Lantern, vyjednavačka Judita Sahl. Měla rozsvícená světla.'],
    ['halm', 'Bellwether Radě. Žádám o potvrzení rozkazu ke střelbě. Ptám se potřetí.'],
    ['reyes', 'Potvrdili mu ho.'],
    sHrdinou('roth',
      ['roth', 'U té trubice jsem seděl já. O oko jsem přišel, až když pálili zpátky.'],
      ['varga', 'Proč jste to nikomu neřekl?'],
      ['roth', 'Nikdo se neptal. Jen vy, jednou.']),
    bezHrdiny('roth', ['varga', 'Obsluha trubice: Kilián Roth. Jednou jsem se ho ptala. Podruhé už jsem to nestihla.']),
    ['varga', 'V mém hlášení je to obráceně. Opsala jsem to přesně tak, jak mi to poslali.'],
    ['tove', 'Já vám to říkala. Hned první den.', je('toveZajata')],
  ),
  poProhre: scena(
    ['varga', 'Archiv hoří. Stihli jsme tři krabice ze čtyřiceti.'],
    ['reyes', 'Zimní usnesení je mezi nimi. Věděli předem, že bez dodávek umře přes dvacet tisíc lidí.'],
    ['reyes', 'A tohle je z první noci války. Loď Lantern, vyjednavačka Judita Sahl. Měla rozsvícená světla.'],
    ['halm', 'Bellwether Radě. Žádám o potvrzení rozkazu ke střelbě. Ptám se potřetí.'],
    sHrdinou('roth', ['roth', 'Potvrdili mu ho. U té trubice jsem seděl já. Nikdo se mě nikdy neptal.']),
    bezHrdiny('roth', ['varga', 'Potvrdili mu ho. U trubice seděl Kilián Roth. Měla jsem se ho ptát víc.']),
    ['tove', 'Já vám to říkala. Hned první den.', je('toveZajata')],
  ),
  prohraPokracuje: true,
  po: {
    id: 'originaly', kdyz: je('vyhra_archiv'),
    otazka: scena(
      ['mraz', 'Kopie máte. Originály jsou s razítkem a váží čtyři tuny. Já nikam nejedu, mám otevřeno do pěti.'],
      ['varga', 'Rada řekne, že jsme si to napsali sami. O originálech by se jí to říkalo hůř.'],
    ),
    volby: [
      {
        id: 'vzit', text: 'Naložit originály i s paní Mrázovou', naznak: 'Zaberou místo za 40 oceli.',
        nasledek: { priznaky: { archivarka: true }, ocel: -40 },
        odpoved: scena(['mraz', 'Dobrá. Ale krabice se nestohují a u nich se nejí.'], sHrdinou('rook', ['rook', 'Smím se zeptat, co by stála jedna taková krabice?', je('rookSnami')], ['mraz', 'Ruku.', je('rookSnami')]), ['varga', 'Ten Halmův hrnek nese sama. V náručí.', neni('rookSnami')], bezHrdiny('rook', ['varga', 'Ten Halmův hrnek nese sama. V náručí.'])),
      },
      {
        id: 'kopie', text: 'Stačí kopie. Nemáme místo ani čas', naznak: 'Papíry zůstanou na Io. A ona taky.',
        nasledek: { priznaky: { jenKopie: true } },
        odpoved: scena(['mraz', 'Jak chcete. V pět zavírám a zamknu.'], ['reyes', 'Komisařka je pár hodin za námi. Na ni zámek stačit nebude.']),
      },
    ],
  },
  odmena: { ocel: 90, priznaky: { celyArchiv: true }, zaCil: { ztraty: { ocel: 30 } } },
}

export const JUPITER: MisePribehu[] = [tanker, mracna, archiv]
