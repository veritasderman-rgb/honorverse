/** Kapitola 2: Jupiter. Palivo, past a papíry. */
import type { MisePribehu } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, ma, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat, type Nepritel } from './pomoc'

/** Kdo porušil hodinu klidu, potkává Prstenec slabší, ale bez zbytku trpělivosti. */
const poHodine = (porusena: boolean) => (porusena ? 0.9 : 1)

const tanker: MisePribehu = {
  id: 'tanker', cislo: 4, kapitola: 'jupiter', nazev: 'Cizí tanker', misto: 'jupiter', mist: 5,
  popisek: 'Tankovací stanice patří pašerákovi. Obsadil ji Prstenec a bez paliva k Marsu nedoletíme.',
  uvod: scena(
    ['vypravec', 'Jupiter, říjen 2341. Krahe prošel Majákem den po nás a obsadil většinu tankovacích stanic.'],
    sHrdinou('haas', ['haas', 'Paliva máme na osm dní. K Marsu potřebujeme dvacet.']),
    bezHrdiny('haas', ['varga', 'Paliva máme na osm dní. K Marsu potřebujeme dvacet.']),
    ['varga', 'Nejbližší stanici provozuje Jasper Rook. Pašerák, dvakrát odsouzený. Teď na ní sedí posádka Prstence.'],
    ['sip', 'A on nám ji jen tak nechá?'],
    ['varga', 'Sám se ozval. Čeká na vlně.'],
    ['rook', 'Dobrý den, vaše admirálstvo. Prstenec mi bere palivo a neplatí. Pomůžu vám je vyhnat, ale něco za to chci.'],
  ),
  pred: {
    id: 'rook',
    otazka: scena(
      ['rook', 'Mám uvnitř čtrnáct fregat. Prstenec si je najal a neví, že jsou moje. Když se dohodneme, přejdou k vám.'],
      ['varga', 'Co za ně chcete?'],
      ['rook', 'Šedesát oceli. Nebo jeden průchod vaší hlídkou bez prohlídky, až si o něj řeknu.'],
      ['varga', 'Taky bychom si tu stanici mohli prostě vzít.'],
      ['rook', 'To mi říkal ten poslední taky.'],
    ),
    volby: [
      {
        id: 'zaplatit', text: 'Zaplatit mu 60 oceli', naznak: 'Jeho fregaty u stanice přejdou k nám.',
        nasledek: { priznaky: { rookZaplacen: true, rookPritel: true }, ocel: -60 },
        odpoved: scena(['rook', 'Platí. Počkejte, až dostanou rozkaz střílet. Pak se otočí.'], ),
      },
      {
        id: 'slibit', text: 'Slíbit mu jeden průchod bez prohlídky', naznak: 'Nic neplatíme. Jednou si o ten průchod řekne.',
        nasledek: { priznaky: { rookSlib: true, rookPritel: true } },
        odpoved: scena(['rook', 'Dobře. Jeden průchod, jedna loď.'], ['varga', 'Co na ní bude?'], ['rook', 'Bez prohlídky znamená i bez otázek.']),
      },
      {
        id: 'sebrat', text: 'Vzít si stanici i palivo', naznak: 'Ocel navíc. Rook se postaví proti nám.',
        nasledek: { priznaky: { rookOkraden: true }, ocel: 70 },
        odpoved: scena(['rook', 'Takže jste stejní jako oni. Dobře. Zařídím se podle toho.'], ['reyes', 'Vypnul vysílání.']),
      },
    ],
  },
  ukol: ['Získat stanici uprostřed, než dojde 11 kol.', 'Stanice přejde k tomu, kdo má u ní víc lodí.'],
  rada: 'Nejdřív zdálky odstřelte svaz, který stanici hlídá. Křižníky k ní pošlete, až tam bude volno.',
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
        pritel && zvrat('brigada', { kolo: 1 }, reci(s, ['rook', 'Teď. Ty fregaty u stanice jsou moje, otáčejí se.'], ['varga', 'Všem svazům: Stopgap letí s námi, nestřílejte na něj.']), { typ: 'prebeh', svaz: 'brigadnici', ke: 'hrac' }),
        okraden && zvrat('rookovi', { kolo: 2 }, reci(s, ['rook', 'Říkal jsem, že se podle toho zařídím.'], ['reyes', 'Fregaty zprava zespodu. Jsou Rookovy a jdou po nás.'])),
        zvrat('jistina', { kolo: 4 }, reci(s, ['reyes', 'Letí jim pomoc, křižníky zprava.'])),
      ],
    })
  },
  poVyhre: scena(
    sHrdinou('haas', ['haas', 'Tankujeme. Za šest hodin můžeme letět.']),
    bezHrdiny('haas', ['varga', 'Tankujeme. Za šest hodin můžeme letět.']),
    ['rook', 'Tak jsme si kvit. Jak dlouho se tu chcete zdržet?', je('rookPritel')],
    ['reyes', 'Rook vysílá Prstenci, kam letíme. Bere si za to peníze.', je('rookOkraden')],
    ['reyes', 'Pod nádržemi jsou ubikace. Čtyřicet lůžek, na polici dětské boty.'],
    ['rook', 'Skladuju tam boty.', je('rookPritel')],
    ['varga', 'Ty postele byly teplé. Někdo tam ráno spal a odletěl těsně před námi.'],
  ),
  poProhre: scena(
    ['varga', 'Stanici jsme nedostali. Palivo bereme z vraků a stačí sotva k mračnům.'],
    ['rook', 'Šest cisteren jsem vám přečerpal bokem. Víc nemám.', je('rookPritel')],
    ['reyes', 'Rook vysílá Prstenci, kam letíme. Bere si za to peníze.', je('rookOkraden')],
    ['varga', 'Naši se dostali jen pod nádrže. Jsou tam ubikace pro čtyřicet lidí a dětské boty. Pak museli pryč.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'rook2', kdyz: je('rookPritel'),
    otazka: scena(
      ['rook', 'Prstenec ví, že jsem vám pomohl. Tady už zůstat nemůžu.'],
      ['varga', 'Chcete letět s námi?'],
      ['rook', 'Mám osmnáct fregat a posádky, které umějí létat. Papíry nemají, tak se na ně neptejte.'],
    ),
    volby: [
      {
        id: 'vzit', text: 'Vzít ho do flotily', naznak: 'Získáme svaz zkušených fregat.',
        nasledek: { priznaky: { rookSnami: true }, svaz: { id: 'bezdokladu', jmeno: 'Unregistered', trida: 'fregaty', lodi: 18, velitel: 'rook', zkusenost: 2 } },
        odpoved: scena(['varga', 'Budete plnit rozkazy jako všichni ostatní.'], ['rook', 'Většinou.']),
      },
      {
        id: 'poslouchat', text: 'Ať zůstane tady a poslouchá pro nás', naznak: 'Dozvíme se víc o Prstenci. Ocel navíc.',
        nasledek: { priznaky: { rookZdroj: true }, ocel: 25 },
        odpoved: scena(['rook', 'Budu se ozývat jednou denně. Když se neozvu, nehledejte mě.'], ['varga', 'Kdyby vás našli, letěte za námi. Místo se najde.']),
      },
    ],
  },
  odmena: { ocel: 90, zaCil: { zastava: { ocel: 20 }, ztraty: { ocel: 20 } } },
}

const mracna: MisePribehu = {
  id: 'mracna', cislo: 5, kapitola: 'jupiter', nazev: 'V mračnech', misto: 'jupiter', mist: 6,
  popisek: 'Cesta mezi kameny je kratší. Na objížďku nemáme palivo a Prstenec to ví.',
  uvod: scena(
    ['reyes', 'V mračnech nikdo nevysílá. Včera tam bylo dvacet lodí.'],
    ['roth', 'Čekají tam na nás.'],
    ['varga', 'Objížďka je na devět dní. Na tolik palivo nemáme.'],
    ['sip', 'Takže tam poletíme, i když víme, že tam jsou?'],
    ['rook', 'Minulý měsíc jsem prodal dvě stě maskovacích plachet. Kupec chtěl zůstat v anonymitě. Asi už víme, kdo to byl.', je('rookPritel')],
    ['rook', 'Velí jim bitevní loď Summons. Drží se vpředu nahoře a řídí ostatní.', je('rookZdroj')],
    ['varga', 'Rook jim řekl, kudy poletíme. Budou připravení.', je('rookOkraden')],
    ['haas', 'Držte se dál od větších kamenů. Jeden zásah do motoru a loď tam zůstane.'],
  ),
  ukol: ['Přežít léčku a najít svaz Summons, který ji řídí.', 'Svaz Summons zničit nebo zahnat.'],
  rada: 'K tomu konvoji neleťte, je to návnada. Držte svazy u sebe a krytí nechte na fregatách.',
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
        zvrat('prazdny', { kolo: 1 }, reci(s, ['reyes', 'Z konvoje nejde žádné teplo. Nikdo v něm není!'],
          pritel ? ['rook', 'Po stranách jsou ty moje plachty. Poznáte je, okraje prosvítají.'] : ['varga', 'Zleva a zprava zespodu! Všechny svazy k sobě.'])),
        zvrat('velitel', { kolo: 2 }, reci(s, ['reyes', 'Všechny rozkazy vysílá jedna loď, vpředu nahoře. To bude Summons.'])),
        zvrat('zezadu', { kolo: 4 }, reci(s, zije(s, 'roth') ? ['roth', 'Za námi. Ještě jeden svaz.'] : ['varga', 'Za námi! Ještě jeden svaz.'])),
        zvrat('dite', { kolo: 5 }, reci(s, ['reyes', 'Na jejich vlně mluví dítě. Hlásí teplotu. Teď ne, řeknu vám to potom.'])),
      ],
    })
  },
  poVyhre: scena(
    ['reyes', 'Našla jsem to dítě. Není to člověk, je to stará spojová družice. Pořád dokola vysílá, co kdysi zachytila.'],
    ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
    ['alma', 'Když nás slyšíte, ozvěte se, prosím. Stačí zaťukat.'],
    ['varga', 'Komu volá?'],
    ['reyes', 'Radě. Je to třicet osm let staré. U každé zprávy je naše značka: přijato, neodpovídat.'],
    ['tove', 'To je Alma Krahe, Osvaldova dcera. Umřela. Myslí si, že po ní nic nezbylo.', je('toveZajata')],
    ['varga', 'Kolik těch zpráv je?'],
    ['reyes', 'Osm set dvanáct. Poslední je z dubna.'],
  ),
  poProhre: scena(
    ['varga', 'Prorazili jsme, protože jim došla torpéda. Summons nás nechal letět.'],
    ['reyes', 'Musím vám něco pustit. Vysílá to stará spojová družice, pořád dokola.'],
    ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
    ['alma', 'Když nás slyšíte, ozvěte se, prosím. Stačí zaťukat.'],
    ['reyes', 'Je to třicet osm let staré. Zpráv je osm set dvanáct a u každé je naše značka: přijato, neodpovídat.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'nahravka',
    otazka: scena(
      ['reyes', 'Mám to pustit posádkám, nebo to zůstane mezi námi?'],
      ['roth', 'Když to uslyší, budou se zítra ptát, za co bojují.'],
      sHrdinou('roth', ['varga', 'Takže jim to nemáme říkat?'], ['roth', 'To jsem neřekl.']),
      bezHrdiny('roth', ['varga', 'Když to uslyší, budou se zítra ptát, za co bojují. Kilián by jim to pustil.']),
    ),
    volby: [
      {
        id: 'pustit', text: 'Pustit nahrávku celé flotile', naznak: 'Posádky budou vědět totéž co my. Morálka klesne.',
        nasledek: { priznaky: { nahravkaVsem: true }, moralka: -6 },
        odpoved: scena(
          sHrdinou('haas', ['haas', 'Ve strojovně nikdo nemluvil. Pak jeden kluk dvakrát zaťukal na trubku.']),
          bezHrdiny('haas', ['reyes', 'Ve strojovně nikdo nemluvil. Pak jeden kluk dvakrát zaťukal na trubku.']),
          ['varga', 'Dva lidé požádali o přeložení. Čekala jsem jich víc.']),
      },
      {
        id: 'nechat', text: 'Nechat to mezi námi', naznak: 'Posádky zatím nic nevědí.',
        nasledek: { priznaky: { nahravkaTajna: true } },
        odpoved: scena(['reyes', 'Dobře. Ale jestli se mě někdo zeptá přímo, lhát mu nebudu.'], ['varga', 'To po vás nikdo nechce.']),
      },
    ],
  },
  odmena: { ocel: 90, zaCil: { ztraty: { ocel: 30 } } },
}

const archiv: MisePribehu = {
  id: 'archiv', cislo: 6, kapitola: 'jupiter', nazev: 'Archiv na Io', misto: 'jupiter', mist: 6,
  popisek: 'Pobočka archivu Rady. Je tu spis, který vysvětluje, proč Saturnu nikdo neodpověděl.',
  uvod: scena(
    ['reyes', 'Lidé se ptají, co jsem to v mračnech poslouchala. Říkám, že o tom nesmím mluvit.', je('nahravkaTajna')],
    ['varga', 'Posádky se ptají, proč Rada na ty zprávy neodpověděla. Nemám jim co říct.', je('nahravkaVsem')],
    ['reyes', 'Ta značka „neodpovídat“ odkazuje na spis 17 z roku 2303. Leží tady, v archivu na Io.'],
    ['mraz', 'Archiv Rady, Mrázová. Badatelna je otevřená jen na objednání.'],
    ['varga', 'Paní Mrázová, blíží se k vám flotila Prstence. Potřebujeme spis 17.'],
    ['mraz', 'Ten si za celou dobu vyžádal jediný člověk. Pošlu vám ho, ale chvíli to potrvá.'],
    bezHrdiny('haas', ),
    ['varga', 'Přenos trvá pět kol a musíme být u archivu. Když nás vytlačí, přeruší se.'],
  ),
  ukol: ['Obsadit archiv a držet ho na konci 5 kol.', 'Kola se sčítají, nemusí jít po sobě.'],
  rada: 'U archivu mějte pořád víc lodí než oni. Přiletí ze všech stran, takže se hodí formace Koule.',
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
        zvrat('krabice', { kolo: 2 }, reci(s, ['mraz', 'Mám tu ta volání ze Saturnu. Alma Krahe, devět let.'], ['varga', ma(s, 'toveZajata') && ma(s, 'vyhra_mracna') ? 'To je ta holka z nahrávky.' : 'Krahe? Příbuzná toho Kraheho?'], ['mraz', 'Otec Osvald, topič. Volala dva roky. Odpověď ve spisu není.'])),
        zvrat('hrnek', { kolo: 3 }, reci(s, ['mraz', 'Ten člověk, co chtěl stejný spis, byl admirál Halm. Loni v dubnu.'], ['varga', 'Halm? A co vám řekl?'], ['mraz', 'Nic. Rada mu ho zakázala vydat a on odjel.'])),
        zvrat('rada', { kolo: 4 }, reci(s, ['reyes', 'Lodě zezadu! Jsou naše, z Rady!'], ['moll', 'Komisařka Moll. Archiv na rozkaz Rady ničíme. Uvolněte prostor.'], ['varga', 'Míří na nás. Berte je jako nepřítele.']),
          { typ: 'posily', strana: 'souper', svaz: svaz('pecet', 'Great Seal', 'krizniky', rady, [-160, 0, 660], { velitel: 'moll', zkusenost: 1 }) },
          { typ: 'posily', strana: 'souper', svaz: svaz('razitko', 'Mandate', 'torpedovci', Math.max(5, Math.round(rady * 0.6)), [200, 0, 690]) }),
      ],
    })
  },
  poVyhre: scena(
    ['mraz', 'Spis 17, Zimní usnesení. Zastavuje dodávky k Saturnu na tři roky. V příloze C je odhad následků.'],
    ['varga', 'Dvacet jedna až dvacet šest tisíc mrtvých. Věděli to předem a schválili to.'],
    ['reyes', 'Je tu ještě záznam z první noci téhle války. Loď Lantern, vyjednavačka Judita Sahl. Měla rozsvícená světla.'],
    ['halm', 'Bellwether Radě. Ta loď svítí a nestřílí. Ptám se potřetí: opravdu mám pálit?'],
    ['reyes', 'Odpověděli mu, že ano.'],
    sHrdinou('roth',
      ['roth', 'To torpédo jsem odpálil já.'],
      ['varga', 'Proč jste to nikomu neřekl?'],
      ['roth', 'Hlásil jsem to dvakrát. Vrátili mi to s tím, že se spletl čas.']),
    bezHrdiny('roth', ['varga', 'To torpédo odpálil Kilián Roth. Hlásil to dvakrát a dvakrát mu to vrátili.']),
    ['varga', 'Já psala hlášení, že první vystřelili oni. Podle toho, co mi přišlo z Rady. Neověřila jsem to.'],
    ['tove', 'Říkala jsem vám to.', je('toveZajata')],
  ),
  poProhre: scena(
    ['varga', 'Archiv hoří. Přenos se přerušil, máme jen část.'],
    ['reyes', 'Zimní usnesení máme. Věděli předem, že bez dodávek umře přes dvacet tisíc lidí.'],
    ['reyes', 'A záznam z první noci války. Loď Lantern, vyjednavačka Judita Sahl. Měla rozsvícená světla.'],
    ['halm', 'Bellwether Radě. Ta loď svítí a nestřílí. Ptám se potřetí: opravdu mám pálit?'],
    sHrdinou('roth', ['reyes', 'Odpověděli mu, že ano.'], ['roth', 'To torpédo jsem odpálil já. Hlásil jsem to dvakrát a dvakrát mi to vrátili.']),
    bezHrdiny('roth', ['varga', 'Odpověděli mu, že ano. To torpédo odpálil Kilián Roth. Hlásil to dvakrát a nikdo na to nereagoval.']),
    ['tove', 'Říkala jsem vám to.', je('toveZajata')],
  ),
  prohraPokracuje: true,
  po: {
    id: 'originaly', kdyz: je('vyhra_archiv'),
    otazka: scena(
      ['mraz', 'Kopie máte. Originály mají podpisy, ale jsou to čtyři tuny papíru.'],
      ['varga', 'Rada bude tvrdit, že jsme si to napsali sami. S originály by to měla těžší.'],
    ),
    volby: [
      {
        id: 'vzit', text: 'Naložit originály i s paní Mrázovou', naznak: 'Potřebují místo za 40 oceli.',
        nasledek: { priznaky: { archivarka: true }, ocel: -40 },
        odpoved: scena(['mraz', 'Dvaadvacet let jsem odsud nebyla. Dejte mi hodinu.'], ['varga', 'Remorkéry už pro ty krabice letí.']),
      },
      {
        id: 'kopie', text: 'Stačí kopie, musíme letět', naznak: 'Originály i archivářka zůstanou na Io.',
        nasledek: { priznaky: { jenKopie: true } },
        odpoved: scena(['mraz', 'Dobře. Já tu zůstanu, někdo ty spisy hlídat musí.'], ['reyes', 'Komisařka Moll se vrací. Bude tu za pár hodin.']),
      },
    ],
  },
  odmena: { ocel: 90, priznaky: { celyArchiv: true }, zaCil: { ztraty: { ocel: 30 } } },
}

export const JUPITER: MisePribehu[] = [tanker, mracna, archiv]
