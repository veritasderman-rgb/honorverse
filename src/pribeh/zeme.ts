/** Kapitola 4: Země. Všechno, co se cestou slíbilo, tu někdo připomene. */
import { LODI_VE_SVAZU } from '../jadro/data'
import type { AkceZvratu, SestavaSvazu, Trida, ZadaniMise, Zvrat } from '../jadro/typy'
import type { MisePribehu, Replika, StavTazeni, SvazTazeni, Volba } from '../tazeni/typy'
import { VZPOURA } from './mars'
import { bezHrdiny, bitva, hlavni, je, kdyz, kdyzVse, ma, neni, nLodi, pocet, rada, reci, sHrdinou, scena, sila, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat, type Nepritel } from './pomoc'

/** Krahe je volný a velí Prstenci (nechali jsme ho letět, nebo nás porazil). */
const kraheVede = (s: StavTazeni) => !ma(s, 'kraheSpojenec') && !ma(s, 'kraheZajat') && !ma(s, 'kraheMrtev')
const maTechniky = (s: StavTazeni) => ma(s, 'prvniTechnici') || ma(s, 'posledniSmena')

/* ---- 10: Poslední směna ---- */
/** Každý, kdo nejde první, to vidí. Nesplněný slib Rookovi stojí i jeho svaz. */
function prvni(id: 'rodiny' | 'technici', text: string, naznak: string, priznak: string, moralka: number, ...odpoved: Parameters<typeof scena>): Volba[] {
  return [
    { id, text, naznak, kdyz: kdyz([], ['rookSlib']), nasledek: { priznaky: { [priznak]: true }, moralka }, odpoved: scena(...odpoved) },
    { id, text, naznak: `${naznak} A slib Rookovi padá.`, kdyz: je('rookSlib'), nasledek: { priznaky: { [priznak]: true, rookZrazen: true, odesel_rook: true }, moralka, ztrati: 'rook' },
      odpoved: scena(...odpoved, ['rook', 'Dali jste mi slovo. Loď odvezu sám a svoje fregaty si beru zpátky.', je('odesel_rook')]) },
  ]
}
const smena: MisePribehu = {
  id: 'smena', cislo: 10, kapitola: 'zeme', nazev: 'Poslední směna', misto: 'zeme', mist: 6,
  popisek: 'Na stanici Lávka nad Evropou je čtyřicet tisíc lidí. Ragna Holt tam bude dřív než zbytek flotily.',
  uvod: scena(
    ['jitka', 'Lávka, vedoucí směny Haasová. Mám tu čtyřicet tisíc lidí a lodě jen pro část z nich.'],
    kdyzVse(kdyz([], ['padl_haas', 'odesel_haas']), scena(
      ['haas', 'Jitko, sedni do první lodi a leť pryč.'],
      ['jitka', 'Poletím poslední, Bruno. Když odejdu já, odejdou všichni od vrat.'])),
    ['jitka', 'O Brunovi vím. Teď o něm mluvit nechci. Potřebuju lodě.', je('padl_haas')],
    ['jitka', 'Bruno psal, že jste ho nechali odletět. Děkuju. Teď potřebuju lodě.', je('odesel_haas')],
    ['varga', 'Ragna Holt letí tři dny napřed, bez rozkazu. Lodě s lidmi musíme dostat Majákem k Měsíci.'],
    ['krahe', 'Moji lidé na transporty střílet nebudou. Ragna mě ale neposlouchá.', neni('kraheSpojenec', 'kraheZajat', 'kraheMrtev')],
    ['krahe', 'Old Debt letí s vámi. Postavím se mezi Ragnu a ty lodě.', je('kraheSpojenec')],
    ['jitka', 'Lidi nechtějí nastoupit. Četli ten spis z Io a chtějí, aby jim to někdo vysvětlil.', je('archivVerejny')],
    ['brandl', 'Tohohle jsem se bál. Každá hodina bude stát životy.', je('archivVerejny')],
  ),
  pred: {
    id: 'prvni',
    otazka: scena(
      ['jitka', 'První loď odletí v klidu, další už budou pod palbou. Kdo půjde první?'],
      ['varga', 'Obsluha Majáku říká, že jim tam Rada něco montuje. Kdybychom je dostali ven, řeknou nám co.'],
      ['rook', 'Slíbili jste mi jeden průchod bez prohlídky. Chci ho teď.', je('rookSlib')],
      ['rook', 'Mám tu loď s lidmi a nemám na vás žádný nárok. Vezměte je, prosím.', neni('rookSlib')],
      ['rook', 'Dvě stě čtyřicet lidí ze Saturnu, hodně dětí. Rada by je poslala zpátky.'],
      bezHrdiny('rook',
        ['varga', 'Stojí tu ještě Rookova loď. Dvě stě čtyřicet lidí ze Saturnu bez papírů. Rada by je poslala zpátky.'],
        ['varga', 'Slíbili jsme mu jeden průchod. Umřel, ale ti lidé jsou tady.', je('rookSlib')]),
    ),
    volby: [
      ...prvni('rodiny', 'Rodiny z dolních palub', 'Zachráníme nejvíc lidí. Obsluha Majáku počká.', 'prvniRodiny', 5,
        ['jitka', 'Dolní paluby nastupují.']),
      ...prvni('technici', 'Obsluhu Majáku', 'Vědí, co Rada na Majáku staví. Rodiny budou čekat pod palbou.', 'prvniTechnici', -4,
        ['jitka', 'Rodinám to řeknu sama. Pospěšte si s tím.']),
      { id: 'rook', text: 'Rookovu loď, jak jsme slíbili', naznak: 'Je na ní 240 lidí. Ostatní počkají.', kdyz: je('rookSlib'),
        nasledek: { priznaky: { prvniRook: true, rookSplaceno: true }, moralka: -3 },
        odpoved: scena(sHrdinou('rook', ['rook', 'Děkuju. Upřímně, nečekal jsem to.'], ['varga', 'Tak leťte, než si to Rada všimne.']), bezHrdiny('rook', ['varga', 'Pusťte je první. A nikdo se jich na nic neptá.'])) },
      { id: 'rook', text: 'Rookovu loď s lidmi bez papírů', naznak: 'Je na ní 240 lidí. Rada to zakázala.', kdyz: neni('rookSlib'),
        nasledek: { priznaky: { prvniRook: true, rookSplaceno: true }, moralka: -3 },
        odpoved: scena(['rook', 'Co za to chcete?'], ['varga', 'Nic. Ty dětské boty u Jupiteru byly jejich, že?']) },
    ],
  },
  ukol: ['Dovést lodě s lidmi do průchodu za námi, hladina Dole. Startují od stanice postupně.', 'Dokud držíme stanici, její baterie pálí za nás.'],
  rada: 'Transporty posílejte hned do průchodu a jednu rychlou skupinu nechte u něj. Útok přijde i tam.',
  zadani(s, vybrane) {
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, -60], 0.9, 150), svaz('zeme', 'Domobrana Země', 'krizniky', ma(s, 'radaKlidna') ? 60 : 44, [260, 0, -40], { zkusenost: 0 })]
    if (ma(s, 'kraheSpojenec')) nasi.push(svaz('dluh', 'Old Debt', 'bitevni', 8, [-250, 0, -110], { velitel: 'krahe', zkusenost: 3 }))
    const posun = ma(s, 'archivVerejny') ? 1 : 0, navic = ma(s, 'radaKlidna') ? 4 : 0
    const jmeno1 = ma(s, 'prvniRook') ? 'Undocumented' : ma(s, 'prvniTechnici') ? 'Obsluha Majáku' : 'Lower Decks'
    const lode: SestavaSvazu[] = [
      svaz('prvni', jmeno1, 'transporty', 10, [-60, 0, 170]),
      svaz('kantyna', 'Galley', 'transporty', 10 + navic, [80, 0, 130], { prilet: 2 + posun }),
      svaz('jizni', 'South Arm', 'transporty', 10, [-100, 0, 120], { prilet: 3 + posun }),
      svaz('posledni', 'Last Shift', 'transporty', 8, [60, 0, 110], { prilet: 4 + posun }),
    ]
    const ids = lode.map((x) => x.id!), lidi = pocet(lode), staci = Math.ceil(lidi * 0.5)
    const kam = { x: -120, z: 600, hladina: -1 as const, polomer: 140 }
    const celkem = silaSoupere(s, nasi, 6.2, 1.85 * (kraheVede(s) ? 0.88 : 1))
    return bitva(s, {
      id: 'smena', nazev: 'Poslední směna', misto: 'zeme', maxKol: 9 + posun, zamer: 'lov', stanice: { rezim: 'sporna', drzi: 'hrac' },
      hrac: [...nasi, ...lode],
      souper: soupere(celkem, [
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.2, kde: [-80, 0, -480], velitel: 'ragna', vlajkova: true, zkusenost: 2 },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.16, kde: [430, 1, -420] },
        { id: 'urok', jmeno: 'Toll', trida: 'fregaty', dil: 0.1, kde: [180, 0, -480] },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.16, kde: [-420, -1, -500], prilet: 2 },
        { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.2, kde: [640, -1, 300], prilet: 4 },
        { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.18, kde: [0, 0, -680], prilet: 4 },
      ]),
      cile: [
        hlavni('lidi', `Dovést do průchodu aspoň ${staci} lodí z ${lidi}`, { druh: 'dovest', svazy: ids, kam, lodi: staci }),
        vedlejsi('smena', 'Dovést aspoň polovinu lodí Last Shift', { druh: 'dovest', svazy: ['posledni'], kam, lodi: 4 }),
        vedlejsi('vsichni', `Dovést aspoň ${Math.ceil(lidi * 0.8)} lodí`, { druh: 'dovest', svazy: ids, kam, lodi: Math.ceil(lidi * 0.8) }),
      ],
      zvraty: [
        zvrat('prvni', { kolo: 1 }, reci(s, ['jitka', 'První loď je venku.'])),
        zvrat('ragna', { kolo: 2 }, reci(s, ['ragna', 'Tady mají loď pro každého. Nám neposlali ani jednu.'])),
        zvrat('bok', { kolo: 3 }, reci(s, ['varga', 'Hammerfall letí na průchod, zprava zespodu. Někdo se tam musí vrátit.'])),
        zvrat('posledni', { kolo: 4 + posun }, reci(s, ['jitka', 'Nastupuje poslední směna. Zavřu za nimi a jdu.'], ['haas', 'Jitko, hned!'])),
      ],
    })
  },
  poVyhre: scena(
    ['jitka', 'Jsme venku všichni. Vrata jsem zavřela v šest nula čtyři.', je('posledniSmena')],
    ['haas', 'Čtyři minuty jsem nevěděl, jestli žiješ.', je('posledniSmena')],
    ['varga', 'Lodě Last Shift nedoletěly. Jitka Haasová zůstala na stanici, vrata šla zavřít jen zvenku.', neni('posledniSmena')],
    ['haas', 'Půjdu do strojovny. Nechoďte za mnou.', neni('posledniSmena')],
    ['rook', 'Všech dvě stě čtyřicet doletělo. Máte to u mě.', je('prvniRook')],
    ['varga', 'Obsluha Majáku mi řekla, co tam Rada montuje. Říkají tomu Zhášedlo a umí průchod zavřít.', je('prvniTechnici')],
    ['varga', 'Lávka je prázdná. Kolik lidí doletělo, ještě počítáme.'],
    ['ragna', 'Lidi si odvezte. Já se vrátím s celou flotilou.'],
  ),
  poProhre: scena(
    ['varga', 'Lávka se rozpadá. Kdo nenastoupil, toho už nedostaneme.'],
    ['jitka', 'Moje směna doletěla. Ostatních málo. Kolik, to mi zatím nikdo neřekl.', je('posledniSmena')],
    ['varga', 'Jitka Haasová zavřela vrata zvenku a zůstala tam. Brunovi to řeknu sama.', neni('posledniSmena', 'padl_haas')],
    ['varga', 'Jitka Haasová zavřela vrata zvenku a zůstala tam. Haasovi nemají nikoho, komu to oznámit.', kdyz(['padl_haas'], ['posledniSmena'])],
    ['ragna', 'U Saturnu jich umřelo dvacet tři tisíc. Teď víte, jaké to je.'],
    ['varga', 'Mám seznam těch, kdo nedoletěli. Pošlete mi někoho na pomoc, sama to nezvládnu.'],
  ),
  prohraPokracuje: true,
  odmena: { ocel: 120, priznaky: { lavka: true }, zaCil: { smena: { priznaky: { posledniSmena: true } }, vsichni: { ocel: 40 } } },
}

/* ---- Kdo přiletí na pomoc ---- */
/** Víc svazů se za minutu velet nedá. */
const KARET = 12
interface Pomoc { svazy: SestavaSvazu[]; reci: AkceZvratu[] }
/** Komu hráč cestou pomohl, ten se ukáže. Pořadí = kdo dorazí dřív. */
export function pomoc(s: StavTazeni): Pomoc[] {
  const ven: Pomoc[] = []
  if (ma(s, 'kraheSpojenec')) ven.push({
    svazy: [svaz('dluh', 'Old Debt', 'bitevni', 14, [-420, 0, 480], { velitel: 'krahe', zkusenost: 3 }), svaz('promlceni', 'Null and Void', 'krizniky', 70, [-300, 0, 600], { zkusenost: 2 })],
    reci: reci(s, ['krahe', 'Tady Krahe. Přivedl jsem ty, kdo chtěli jít. Dva svazy.'], ['varga', 'Všem svazům: Old Debt a Null and Void jsou s námi. Nestřílet na ně!']),
  })
  if (ma(s, 'vzpouraVolna')) {
    const v = VZPOURA.find((x) => ma(s, x.archiv)) ?? VZPOURA[0], kdo = ma(s, `padl_${v.kdo}`) ? 'dorn' : v.kdo
    const co: Record<string, [string, Trida, number, string]> = {
      reyes: ['Sentry', 'fregaty', 80, 'Tady Reyes. Vracím se se Sentry. Kam nás chcete?'],
      haas: ['Bastion', 'bitevni', 17, 'Tady Haas. Bastion je zpátky. Kam mám letět?'],
      roth: ['Halberd', 'torpedovci', 76, 'Tady Roth. Nechali jste mě odejít. Jsem zpátky.'],
      dorn: ['Domobrana Marsu', 'krizniky', 66, 'Tady Dorn. Vedu Domobranu Marsu, šestašedesát lodí.'],
    }
    const [jmeno, trida, lodi, text] = co[kdo]
    if (!ma(s, `padl_${kdo}`)) ven.push({ svazy: [svaz('zpatky', jmeno, trida, lodi, [430, 0, 520], { velitel: kdo, zkusenost: 2 })], reci: [{ typ: 'rec', kdo, text }] })
  }
  if (ma(s, 'rookSplaceno') && !ma(s, 'padl_rook')) ven.push({
    svazy: [svaz('celadka', 'Homestead', 'fregaty', 90, [560, 1, 380], { zkusenost: 2, ...(ma(s, 'rookSnami') ? {} : { velitel: 'rook' }) })],
    reci: reci(s, ['rook', 'Devadesát lodí, vaše admirálstvo. Ti lidé z vaší první lodi mají příbuzné.']),
  })
  if (ma(s, 'toveVolna')) ven.push({
    svazy: [svaz('svetla', 'Running Lights', 'stihaci', 140, [-560, 1, 360], { velitel: 'tove', zkusenost: 1 })],
    reci: reci(s, ['tove', 'Tady Tove! Je nás sto čtyřicet. Kde nás potřebujete?']),
  })
  if (ma(s, 'vzpouraOdpustena')) ven.push({
    svazy: [svaz('sedma', 'Seventh Shift', 'krizniky', 56, [120, 0, 640], { zkusenost: 1 })],
    reci: reci(s, ['varga', 'Seventh Shift se hlásí do boje. Jsou s námi.']),
  })
  return ven
}
const pomocnych = (s: StavTazeni) => Math.min(4, pomoc(s).reduce((a, x) => a + x.svazy.length, 0))
/** Kdo stojí u Země od začátku. */
function domaci(s: StavTazeni): SestavaSvazu[] {
  const klid = ma(s, 'radaKlidna')
  // čím víc lidí přiletí na pomoc, tím míň musí Domobrana posbírat; pomoc je ale vždycky víc
  const ven = [svaz('zeme', 'Domobrana Země', 'krizniky', (klid ? 200 : 185) - 22 * pomocnych(s), [250, 0, 260], { zkusenost: 0 })]
  if (klid) ven.push(svaz('straz', 'Stráž Majáku', 'bitevni', 18, [-230, 0, 440], { zkusenost: 1 }))
  if (ma(s, 'lidiVsichni') && ma(s, 'lidiProsli')) ven.push(svaz('koza', 'Drover', 'fregaty', 56, [-280, 0, 260], { zkusenost: 0, moralka: 96 }))
  return ven
}

/* ---- 11: Noční Evropa ---- */
const evropa: MisePribehu = {
  id: 'evropa', cislo: 11, kapitola: 'zeme', nazev: 'Noční Evropa', misto: 'zeme', mist: 6,
  popisek: 'Noc před slunovratem. Celá flotila Prstence míří na Evropu a my ji musíme zdržet do rána.',
  uvod: scena(
    ['vypravec', 'Země, dvacátého prosince, tři hodiny ráno. Města svítí. Rada nenařídila zatemnění, aby nevyvolala paniku.'],
    ['ragna', 'Podívejte se na ta světla. Tohle všechno měli, když nám řekli, že nemají nic.'],
    ['brandl', 'Dávám vám všechno, co umí létat, i Stráž Majáku.', je('radaKlidna')],
    ['brandl', 'Část domobrany nechávám u Majáku. Po tom, co se stalo, vám ho svěřit nemůžu.', neni('radaKlidna')],
    ['reyes', 'Hlásí se nám padesát šest lodí ze Saturnu. Lidi, které jsme odvezli. Chtějí bojovat s námi.', je('lidiVsichni', 'lidiProsli')],
    ['reyes', 'S Ragnou letí svaz Left Behind. To jsou lidé, které jsme nechali u Saturnu.', je('lidiNechani')],
    ['varga', 'Ragna ví, jak stojíme. Rook jí to prodal.', kdyz(['rookOkraden'], ['rookSplaceno'])],
    ['krahe', 'Letím mluvit se svými. Když se do tří hodin nevrátím, nečekejte na mě.', je('kraheSpojenec')],
    sHrdinou('sip', ['sip', 'Kolik jich je?'], ['varga', 'Přes osm set.']),
    bezHrdiny('sip', ['varga', 'Je jich přes osm set.']),
    ['roth', 'Tolik jich neporazíme. Stačí, když je do rána nepustíme k Zemi.'],
  ),
  ukol: ['Vydržet do konce 8. kola.', 'Útočí ve třech vlnách: zepředu, shora a zezadu zespodu.'],
  rada: 'Nechte si v záloze jeden rychlý svaz. Druhá vlna přiletí shora, kde nikdo nestojí.',
  zadani(s, vybrane) {
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, 200], 1.1, 190), ...domaci(s)]
    // nejvýš dvanáct karet: kdo dorazí dřív, má přednost
    let mista = KARET - nasi.length
    const pomocnici = pomoc(s).filter((x) => x.svazy.length <= mista && (mista -= x.svazy.length) >= 0).slice(0, 3)
    const celkem = silaSoupere(s, nasi, 4.2 + sila(domaci(s)), 1.6) + 0.5 * sila(pomocnici.flatMap((x) => x.svazy))
    const okraden = ma(s, 'rookOkraden') && !ma(s, 'rookSplaceno')
    return bitva(s, {
      id: 'evropa', nazev: 'Noční Evropa', misto: 'zeme', maxKol: 8, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem * (okraden ? 1.06 : 1), [
        { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.13, kde: [0, 0, -430], zkusenost: 1 },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.13, kde: [-240, 0, -300], zkusenost: 1 },
        { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.13, kde: [240, 0, -300], zkusenost: 1 },
        { id: 'splatka', jmeno: ma(s, 'lidiNechani') ? 'Left Behind' : 'Levy', trida: 'stihaci', dil: 0.1, kde: [500, 0, -340] },
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.13, kde: [-140, 1, -160], velitel: 'ragna', vlajkova: true, zkusenost: 3, prilet: okraden ? 2 : 3 },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.13, kde: [160, 1, -200], prilet: 3 },
        { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.13, kde: [-560, -1, 480], prilet: 5 },
        { id: 'poplatek', jmeno: 'Toll', trida: 'stihaci', dil: 0.12, kde: [560, -1, 480], prilet: 5 },
      ]),
      cile: [
        hlavni('vydrzet', 'Vydržet do konce 8. kola', { druh: 'prezit', kol: 8 }),
        vedlejsi('ragna', 'Zničit nebo zahnat svaz Vendetta', { druh: 'znicit', svazy: ['exekuce'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.45))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.45) }),
      ],
      zvraty: [
        zvrat('shora', { kolo: 2 }, reci(s, ['reyes', 'Druhá vlna, shora!'], !zije(s, 'reyes') && ['varga', 'Druhá vlna, shora! Kdo je volný, nahoru.'])),
        ...pomocnici.map((p, i) => zvrat(`pomoc${i + 1}`, { kolo: 3 + i }, p.reci, p.svazy.map((x): AkceZvratu => ({ typ: 'posily', strana: 'hrac', svaz: x })), i === 0 && { typ: 'moralka', strana: 'hrac', o: 10 })),
        !pomocnici.length && zvrat('nikdo', { kolo: 3 }, reci(s, ['varga', 'Nikdo další nepřiletí. Musíme to zvládnout sami.']), { typ: 'moralka', strana: 'hrac', o: -5 }),
        zvrat('zezadu', { kolo: 4 }, reci(s, ['varga', 'Třetí vlna! Za námi, zespodu.'])),
        ma(s, 'vzpouraZapsana') && zvrat('sedma', { kolo: 6 }, reci(s, ['varga', 'Seventh Shift nestřílí. Čekají na písemný rozkaz, po tom, co jsme je dali pod dohled.'])),
        zvrat('svita', { kolo: 7 }, reci(s, ['varga', 'Ještě jedno kolo. Vydržte.'])),
      ],
    })
  },
  poVyhre: scena(
    ['varga', 'Udrželi jsme se. Ragna couvla k Měsíci a čeká na zbytek flotily.'],
    ['brandl', 'Děkuji vám. Teď ustupte od Majáku. Spouštíme Opatření dvanáct.'],
    ['varga', 'To je to Zhášedlo, o kterém mluvila obsluha.', je('prvniTechnici')],
    ['varga', 'Zavře to průchody. Všechny a natrvalo.'],
    ['brandl', 'Prstenec se sem už nikdy nedostane. Vím, co to znamená pro ty na druhé straně.'],
    ['roth', 'Minule to mělo být na tři roky.'],
    ['sip', 'Daniel je u Saturnu. Zavřete ho tam.'],
    bezHrdiny('sip', ['varga', 'U Saturnu drží Maják Daniel Šíp. Bratr mu už padl.']),
  ),
  poProhre: scena(
    ['varga', 'Prorazili nás. Ragna se zastavila a čeká na zbytek flotily.'],
    ['brandl', 'Udělali jste, co šlo. Spouštíme Opatření dvanáct.'],
    ['varga', 'To je to Zhášedlo, o kterém mluvila obsluha.', je('prvniTechnici')],
    ['varga', 'Zavře to průchody. Všechny a natrvalo.'],
    ['roth', 'Minule to mělo být na tři roky.'],
    ['sip', 'Daniel je u Saturnu. Zavřete ho tam.'],
    bezHrdiny('sip', ['varga', 'U Saturnu drží Maják Daniel Šíp. Bratr mu už padl.']),
  ),
  prohraPokracuje: true,
  po: {
    id: 'pozde', kdyz: neni('archivVerejny'),
    otazka: scena(
      ['varga', 'Spis z Io zná pořád jen pár lidí. Zítra už může být pozdě ho zveřejnit.'],
      ['brandl', 'Udělejte to, jestli chcete. Už vám v tom bránit nebudu.', je('archivTajny')],
    ),
    volby: [
      { id: 'pustit', text: 'Pustit ho všem, teď', naznak: 'Posádky Rady ho budou číst před bitvou. Část možná odmítne bojovat.', nasledek: { priznaky: { archivPozde: true }, moralka: -3 },
        odpoved: scena(['varga', 'Odesláno. Za hodinu to vysílaly všechny stanice.']) },
      { id: 'mlcet', text: 'Nechat si ho pro sebe', naznak: 'Morálka se nezhorší. Naše ani jejich.', nasledek: { priznaky: { archivPohrben: true }, moralka: 3 },
        odpoved: scena(['varga', 'Dobře. Zítra na to ale nebude čas.']) },
    ],
  },
  odmena: { ocel: 140, zaCil: { ragna: { ocel: 30, priznaky: { ragnaOtresena: true } }, ztraty: { ocel: 40 } } },
}

/* ---- 12: Slunovrat ---- */
type Vysek = Pick<ZadaniMise, 'maxKol' | 'zamer' | 'stanice' | 'hrac' | 'souper' | 'cile' | 'pole'> & { zvraty: (Zvrat | false)[] }

/** Spojenci v poslední bitvě: stejní lidé, co se ukázali nad Evropou, hned na místě. */
function druhove(s: StavTazeni, vynech: string[] = [], kolik = 3): SestavaSvazu[] {
  const mista: [number, number][] = [[-330, 330], [330, 340], [-150, 470], [160, 480]]
  return pomoc(s).flatMap((p) => p.svazy).filter((x) => !vynech.includes(x.id!)).slice(0, kolik).map((x, i) => ({ ...x, poloha: mista[i % mista.length], hladina: 0 }))
}

/** Kdo s námi v noci držel Evropu, nestřílí v poledne na nás. */
const nocniHlidka = (s: StavTazeni): SestavaSvazu[] => [
  svaz('nocni', 'Night Watch', 'krizniky', (ma(s, 'vyhra_evropa') ? 220 : 195) - 22 * pomocnych(s), [240, 0, 290], { zkusenost: 1 }),
  svaz('letka', 'Daybreak', 'stihaci', ma(s, 'vyhra_evropa') ? 210 : 185, [-280, 1, 300], { zkusenost: 0 }),
]
/** Porazit Prstenec. Zhášedlo je za námi a pálí s námi. */
function protiPrstenci(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const ragnaVede = ma(s, 'kraheZajat') || ma(s, 'kraheMrtev')
  const nasi = [...rada(vybrane, [0, 260], 1.1, 230), ...domaci(s), nocniHlidka(s)[1], ...druhove(s, ['dluh', 'promlceni', 'svetla'], 2)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.91 * (ma(s, 'ragnaOtresena') ? 0.95 : 1))
  const vudce: Partial<Nepritel> = ragnaVede ? { velitel: 'ragna' } : { velitel: 'krahe' }
  return {
    maxKol: 12, zamer: 'utok', stanice: { rezim: 'sporna', drzi: 'hrac' }, hrac: nasi,
    souper: soupere(celkem, [
      { id: 'dluh', jmeno: ragnaVede ? 'Legacy' : 'Old Debt', trida: 'bitevni', dil: 0.17, kde: [0, 0, -400], vlajkova: true, zkusenost: 3, ...vudce },
      { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.1, kde: [-240, 0, -420], zkusenost: 2 },
      { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.14, kde: [-170, 0, -200], zkusenost: 2 },
      { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.14, kde: [170, 0, -200], zkusenost: 2 },
      { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.1, kde: [0, 0, -310] },
      { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.12, kde: [260, -1, -390], zkusenost: 1 },
      { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.11, kde: [-520, 1, -400] },
      { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.12, kde: [560, 1, -560], prilet: 4, zkusenost: 2, ...(ragnaVede ? {} : { velitel: 'ragna' }) },
    ]),
    cile: [
      hlavni('vudce', `Zničit nebo zahnat vlajkový svaz ${ragnaVede ? 'Legacy' : 'Old Debt'}`, { druh: 'znicit', svazy: ['dluh'] }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      ma(s, 'kraheSpojenec') && zvrat('krahe', { kolo: 1 }, reci(s, ['krahe', 'Do svých lidí střílet nemůžu. Letím k nim a zkusím je zastavit.'])),
      kraheVede(s) && zvrat('krahe', { kolo: 1 }, reci(s, ['krahe', 'Rada mě nevyslechla. Všem lodím: útok na Zhášedlo.'])),
      zvrat('zhasedlo', { kolo: 3 }, reci(s, ['brandl', 'Zhášedlo je připravené. Nespustím ho, dokud se držíte.'])),
      zvrat('exekuce', { kolo: 3 }, reci(s, ['ragna', 'Vendetta útočí zprava shora. Za mnou!'])),
      zvrat('zlom', { pryc: 'jistina' }, reci(s, ['varga', 'Bondsman je vyřazený, střed mají otevřený. Teď!'])),
    ],
  }
}
/** Zničit Zhášedlo dřív, než ho Rada spustí. Hodiny jsou soupeř. */
function protiRade(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const technici = maTechniky(s), cteno = ma(s, 'archivVerejny') || ma(s, 'archivPozde'), verohodne = cteno && ma(s, 'archivarka')
  const nasi = [...rada(vybrane, [0, 340], 1.1, 200), ...nocniHlidka(s), ...druhove(s, [], 4)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.31 * (ma(s, 'radaKlidna') ? 1.1 : 1))
  const vpad = !ma(s, 'slovoDodrzeno') && !ma(s, 'kraheSpojenec')
  const kol = technici ? 14 : 12
  return {
    maxKol: kol, zamer: 'obrana', stanice: { rezim: 'pevnost', drzi: 'souper' }, hrac: nasi,
    souper: soupere(celkem, [
      { id: 'dohled', jmeno: 'Overseer', trida: 'bitevni', dil: 0.2, kde: [0, 0, -260], velitel: 'moll', vlajkova: true, zkusenost: 2 },
      { id: 'pecet', jmeno: 'Great Seal', trida: 'krizniky', dil: 0.2, kde: [-250, 0, -80], zkusenost: 1 },
      { id: 'domobrana-zeme', jmeno: 'Domobrana Země', trida: 'krizniky', dil: 0.2, kde: [250, 0, -80], moralka: 70 },
      { id: 'eskorta', jmeno: 'Eskorta', trida: 'fregaty', dil: 0.13, kde: [0, -1, -160] },
      { id: 'razitko', jmeno: 'Mandate', trida: 'stihaci', dil: 0.2, kde: [-460, 1, -240] },
      { id: 'lhuta', jmeno: 'Deadline', trida: 'torpedovci', dil: 0.14, kde: [380, 0, -620], prilet: 3 },
    ]),
    cile: [
      hlavni('reaktory', `Zničit oba reaktory Zhášedla do konce ${kol}. kola`, { druh: 'sekce', sekce: ['reaktor-1', 'reaktor-2'] }),
      vedlejsi('dohled', 'Zničit nebo zahnat svaz Overseer', { druh: 'znicit', svazy: ['dohled'] }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      zvrat('cas', { kolo: 1 }, reci(s, technici
        ? ['varga', 'Obsluha Majáku ví, jak Zhášedlo zdržet. Získali nám dvě kola.']
        : ['varga', 'Nevíme, kdy ho spustí. Obsluha, která by to věděla, zůstala na Lávce.'])),
      cteno && zvrat('domobrana', { kolo: verohodne ? 2 : 4 }, reci(s, ['varga', verohodne ? 'Domobrana Země přechází k nám. Paní Mrázová jim ukázala originály.' : 'Domobrana Země přechází k nám. Ten spis si ověřili sami.']), { typ: 'prebeh', svaz: 'domobrana-zeme', ke: 'hrac' }),
      zvrat('jadro', { cil: 'reaktory' }, reci(s, ['varga', 'Zhášedlo je bez proudu. Teď jádro, než ho nahodí.']),
        { typ: 'cil', cil: hlavni('jadro', `Zničit jádro do konce ${kol}. kola`, { druh: 'sekce', sekce: ['jadro'] }) }),
      vpad && zvrat('vpad', { kolo: 4 }, reci(s, ['ragna', 'Střílejí po sobě sami. Vendetta, útok!']),
        { typ: 'posily', strana: 'souper', svaz: svaz('exekuce', 'Vendetta', 'krizniky', Math.max(12, Math.round(celkem * 0.12 * LODI_VE_SVAZU.krizniky)), [-300, 0, 690], { velitel: 'ragna', zkusenost: 3 }) }),
      !vpad && zvrat('stoji', { kolo: 4 }, reci(s, ['krahe', 'Prstenec dnes střílet nebude. Máte na to moje slovo.'], !zije(s, 'krahe') && ['varga', 'Prstenec stojí a nestřílí. Nechte je být.'])),
      zvrat('brandl', { kolo: 6 }, reci(s, ['brandl', 'Zastavte palbu, prosím. Na těch lodích jsou stejní lidé jako na vašich.'])),
    ],
  }
}
/** Stoupnout si mezi ně. Lantern musí doletět, tentokrát s doprovodem. */
function meziNimi(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const slovo = ma(s, 'slovoDodrzeno') || ma(s, 'kraheSpojenec'), cteno = ma(s, 'archivVerejny') || ma(s, 'archivPozde')
  const nasi = [...rada(vybrane, [0, 230], 0.9, 180), ...nocniHlidka(s), ...druhove(s, ['svetla'], 3)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.84 * (ma(s, 'ragnaOtresena') ? 0.95 : 1))
  const kam = { x: 0, z: -20, hladina: 0 as const, polomer: 120 }
  return {
    maxKol: 10, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
    hrac: [...nasi, svaz('lucerna', 'Lantern', 'transporty', 7, [0, 0, 520], { velitel: 'tove', moralka: 100, vylepseni: ['pancir', 'clony'], prilet: 3 })],
    souper: soupere(celkem, [
      { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.17, kde: [-400, 0, -200], velitel: 'ragna', vlajkova: true, zkusenost: 3 },
      { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.14, kde: [-390, 0, 20], zkusenost: 1 },
      { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.1, kde: [-460, 1, -100] },
      { id: 'dohled', jmeno: 'Overseer', trida: 'bitevni', dil: 0.17, kde: [430, 0, -220], velitel: 'moll', zkusenost: 2 },
      { id: 'domobrana-zeme', jmeno: 'Domobrana Země', trida: 'krizniky', dil: 0.15, kde: [390, 0, 20], moralka: 75 },
      { id: 'lhuta', jmeno: 'Deadline', trida: 'torpedovci', dil: 0.13, kde: [600, 1, -420], prilet: 3 },
      { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.14, kde: [-560, -1, -500], prilet: 3 },
    ]),
    pole: [{ poloha: [-190, 60], hladina: 0, polomer: 85 }, { poloha: [190, 60], hladina: 0, polomer: 85 }],
    cile: [
      hlavni('lucerna', 'Dovést Lantern na místo setkání před námi', { druh: 'dovest', svazy: ['lucerna'], kam, lodi: 1 }),
      hlavni('stat', 'Vydržet mezi flotilami do konce 7. kola', { druh: 'prezit', kol: 7 }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      zvrat('uklid', { kolo: 1 }, reci(s, ['tove', 'Letím za vámi. Udržte mi volnou cestu.'])),
      zvrat('svetla', { kolo: 2 }, reci(s, ['tove', 'Mám rozsvícená všechna světla. Vidíte mě?'], ['varga', 'Vidíme vás. Všechny svazy kolem Lantern, nepusťte k ní nikoho.'])),
      slovo && zvrat('penale', { kolo: 2 }, reci(s, ['krahe', 'Retribution, zastavte. Ti lidé před vámi dodrželi slovo.'], !zije(s, 'krahe') && ['varga', 'Retribution zastavil. Na tom lazaretu měli svoje lidi.']), { typ: 'prebeh', svaz: 'penale', ke: 'hrac' }),
      cteno && zvrat('domobrana', { kolo: ma(s, 'archivarka') ? 2 : 3 }, reci(s, ['varga', 'Domobrana Země zastavila. Četli ten spis a střílet nechtějí.']), { typ: 'prebeh', svaz: 'domobrana-zeme', ke: 'hrac' }),
      zvrat('stul', { cil: 'lucerna' }, reci(s, ['tove', 'Jsem na místě. Lantern je na místě!'], ['varga', 'Všem lodím: Lantern doletěla. Zastavte palbu.']), { typ: 'moralka', strana: 'hrac', o: 15 }, { typ: 'moralka', strana: 'souper', o: -15 }),
      zvrat('ragna', { kolo: 5 }, reci(s, ['ragna', 'Já s nimi jednat nebudu. Vendetta, útok!'])),
    ],
  }
}

const zavreno: Replika[] = scena(
  ['brandl', 'Spouštíme. Jinou možnost už nevidím.'],
  ['daniel', 'Tady Maják Saturn. Něco mi bere řízení. To děláte vy?'],
  sHrdinou('sip', ['sip', 'Dane, běž odtamtud! Zavírají průchod.'], ['daniel', 'V průchodu jsou ještě tři lodě. Podržím ho, dokud neproletí.']),
  bezHrdiny('sip', ['varga', 'Danieli, běžte odtamtud! Zavírají průchod.'], ['daniel', 'V průchodu jsou ještě tři lodě. Podržím ho, dokud neproletí.']),
  ['vypravec', 'Maják Saturn zhasl ve dvanáct čtyřicet jedna. Ostatní do večera.'],
)
const slunovrat: MisePribehu = {
  id: 'slunovrat', cislo: 12, kapitola: 'zeme', nazev: 'Slunovrat', misto: 'zeme', mist: 6,
  popisek: 'Jedenadvacátého prosince v poledne. Nad Zemí stojí Prstenec, Rada a my mezi nimi.',
  uvod: scena(
    ['krahe', 'Je poledne. Přiletěl jsem, jak jsem řekl. Vyslechne mě Rada, nebo ne?', neni('kraheSpojenec', 'kraheZajat', 'kraheMrtev')],
    ['krahe', 'Naproti jsou moji lidé, kteří se mnou nešli. Polovinu z nich jsem učil létat.', je('kraheSpojenec')],
    ['ragna', 'Krahe chtěl jednat a zavřeli jste ho. Se mnou jednat nebudete.', je('kraheZajat')],
    ['ragna', 'Krahe přiletěl jednat a zabili jste ho. Se mnou jednat nebudete.', je('kraheMrtev')],
    ['brandl', 'Zhášedlo bude hotové během hodiny. Potřebuji, abyste je do té doby zdrželi.'],
    ['varga', 'Prstenec chce k Zemi. Rada chce zavřít průchody. Oběma vyhovět nejde.'],
    ['sip', 'Ráno jsem mluvil s Danielem. Neví o tom nic. Nikdo mu to neřekl.'],
    ['roth', 'Dokud nebudu vědět proč, nevystřelím. Jednou mi to stačilo.'],
    ['varga', 'Ten spis mám pořád u sebe. Zveřejnit ho můžeme i teď.', je('archivPohrben')],
    ['varga', 'Jaký je rozkaz, {osloveni}?'],
  ),
  pred: {
    id: 'cesta',
    otazka: [],
    volby: [
      { id: 'prstenec', text: 'Zastavit Prstenec a ubránit Zemi', naznak: 'Zhášedlo zůstane Radě. O něm rozhodneme po bitvě.',
        nasledek: { priznaky: { cestaPrstenec: true } }, odpoved: scena(['varga', 'Všem svazům: čelem k Prstenci.'], ['krahe', 'Tak jste se rozhodli. Děkuju, že jste to řekli rovnou.', neni('kraheMrtev', 'kraheZajat')]) },
      { id: 'rada', text: 'Zničit Zhášedlo, než ho Rada spustí', naznak: 'Budeme střílet na lodě Rady a máme málo času.',
        nasledek: { priznaky: { cestaRada: true } }, odpoved: scena(['moll', 'Komisařka Moll. Tohle je vlastizrada. Budeme střílet.'], ['varga', 'Night Watch letí s námi. Po dnešní noci na nás střílet nechtějí.']) },
      { id: 'mezi', text: 'Stoupnout si mezi ně a dovést je ke stolu', naznak: 'Krahovi lidé nám věří, Rada ne. Střílet budou obě strany.', kdyz: je('slovoDodrzeno'),
        nasledek: { priznaky: { cestaMezi: true } }, odpoved: scena(['tove', 'Poletím první. S rozsvícenými světly a bez zbraní, jako máma.'], ['varga', 'Vaše máma letěla sama. Vy poletíte s doprovodem.']) },
      { id: 'mezi', text: 'Stoupnout si mezi ně a dovést je ke stolu', naznak: 'Nevěří nám ani jedni. Střílet budou obě strany.', kdyz: neni('slovoDodrzeno'),
        nasledek: { priznaky: { cestaMezi: true } }, odpoved: scena(['tove', 'Poletím první. S rozsvícenými světly a bez zbraní, jako máma.'], ['varga', 'Vaše máma letěla sama. Vy poletíte s doprovodem.']) },
    ],
  },
  // úkol záleží na volbě, porada ho bere z cílů bitvy
  ukol: [],
  rada: 'Tohle je poslední bitva. Kousky velitelů si nešetřete.',
  zadani(s, vybrane) {
    const v = ma(s, 'cestaRada') ? protiRade(s, vybrane) : ma(s, 'cestaMezi') ? meziNimi(s, vybrane) : protiPrstenci(s, vybrane)
    return bitva(s, { id: 'slunovrat', nazev: 'Slunovrat', misto: 'zeme', ...v })
  },
  poVyhre: scena(
    kdyzVse(je('cestaPrstenec'), scena(
      ['varga', 'Jejich vlajkový svaz je vyřazený. Ostatní vypínají motory.'],
      ['krahe', 'Vzdáváme se. Nestřílejte, máme na palubách raněné.', neni('kraheMrtev', 'kraheZajat')],
      ['ragna', 'Vzdáváme se. Tak do toho, zavřete to.', je('kraheMrtev')],
      ['ragna', 'Vzdáváme se. Tak do toho, zavřete to.', je('kraheZajat')],
      ['brandl', 'Zhášedlo je připravené. Bez vašeho souhlasu ho nespustím.'],
      ['roth', 'Tentokrát se aspoň někdo zeptal předem.'])),
    kdyzVse(je('cestaRada'), scena(
      ['varga', 'Zhášedlo je zničené. Průchody zůstávají otevřené.'],
      ['moll', 'Za tohle vás postavím před soud.'],
      ['brandl', 'Nechte toho, Edito. Je konec. Já jsem ten rozkaz dal, soudit musí mě.'],
      ['daniel', 'Tady Maják Saturn. Průchod na chvíli vypadl a zase naskočil. Jste tam někdo?'],
      ['sip', 'Jsme tady, Dane.'], bezHrdiny('sip', ['varga', 'Jsme tady, Danieli. O Adamovi vám musím něco říct.']))),
    kdyzVse(je('cestaMezi'), scena(
      ['varga', 'Nikdo nestřílí. Lantern stojí mezi nimi a svítí.'],
      ['ragna', 'Měla jsem ji na mušce. Nevystřelila jsem. Tak mluvte.'],
      ['brandl', 'Přiletím sám. Moll zůstane na lodi.'],
      ['krahe', 'Já přiletím taky.', neni('kraheMrtev', 'kraheZajat')],
      ['varga', 'Krahe letí taky. Pustila jsem ho.', kdyz(['kraheZajat'], ['kraheMrtev'])],
      ['tove', 'Pospěšte si, prosím. Mám strach, že to někdo pokazí.'])),
  ),
  poProhre: zavreno,
  prohraPokracuje: true,
  po: {
    id: 'konec', kdyz: je('vyhra_slunovrat'),
    otazka: scena(
      ['varga', 'Prstenec se vzdal a Zhášedlo je připravené. Co s ním, {osloveni}?', je('cestaPrstenec')],
      ['varga', 'Zimní usnesení pořád platí. Dodávky k Saturnu nikdo neobnovil. Co uděláme?', neni('cestaPrstenec')],
    ),
    volby: [
      { id: 'rozebrat', text: 'Rozebrat Zhášedlo a nechat Prstenec odletět', naznak: 'Průchody zůstanou otevřené. O dodávkách se nerozhodne nic.', kdyz: je('cestaPrstenec'),
        nasledek: { priznaky: { rozebrano: true } }, odpoved: scena(['varga', 'Rozumím. Do večera bude rozebrané.']) },
      { id: 'zhasnout', text: 'Spustit Zhášedlo a zavřít průchody', naznak: 'Natrvalo. K Saturnu se už nikdo nedostane.', kdyz: je('cestaPrstenec'),
        nasledek: { priznaky: { zhasnuto: true } }, odpoved: scena(['varga', 'Halm se ptal třikrát. Já se ptám taky: opravdu to chcete?'], ['varga', 'Rozumím. Spouštím.'], ['daniel', 'Tady Maják Saturn. Něco mi bere řízení. To děláte vy?']) },
      { id: 'stul', text: 'Posadit Radu a Prstenec k jednomu stolu', naznak: 'Začnou jednat o dluhu a o dodávkách.', kdyz: neni('cestaPrstenec'),
        nasledek: { priznaky: { stul: true } }, odpoved: scena(['varga', 'Pozvu je na Lávku. Je to jediné místo, na kterém se shodli.']) },
      { id: 'saturn', text: 'Naložit zásoby a vést lodě k Saturnu', naznak: 'Hned a bez souhlasu Rady.', kdyz: neni('cestaPrstenec'),
        nasledek: { priznaky: { navrat: true } }, odpoved: scena(['varga', 'Kolik lodí?'], ['varga', 'Všechny. Dobře. Začnu s topením.']) },
    ],
  },
  odmena: { ocel: 0 },
}

export const ZEME: MisePribehu[] = [smena, evropa, slunovrat]
