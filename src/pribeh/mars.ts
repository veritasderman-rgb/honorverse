/** Kapitola 3: Mars. Kdo komu velí a proč. */
import type { SestavaSvazu } from '../jadro/typy'
import type { MisePribehu, Replika, StavTazeni, Volba } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, kdyz, kdyzVse, ma, nebo, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat } from './pomoc'

/** Brandlova obhajoba; v jedné věci má pravdu a mise 10 mu ji dá. */
const BRANDL: Replika[] = scena(
  ['brandl', 'Kancléř Brandl. Vím, co vezete z Io. Žádám vás, abyste to nezveřejňovali.'],
  ['brandl', 'Ten odhad jsem počítal já. Bylo mi čtyřiadvacet. S dodávkami by do jara neměla čím topit půlka Evropy.'],
  ['varga', 'Mělo to platit tři roky. Je to třicet osm let.'],
  ['brandl', 'Kdo by to zrušil, musel by vysvětlit, proč to vzniklo. Nikdo to neudělal. Ani já ne.'],
)

const kanon: MisePribehu = {
  id: 'kanon', cislo: 7, kapitola: 'mars', nazev: 'Nad kaňonem', misto: 'mars', mist: 6,
  popisek: 'Ragna Holt obsadila loděnici nad Údolími Marineru. Bez doku se k Zemi nedostaneme.',
  uvod: scena(
    ['varga', 'Io se neozývá. Moll byla v archivu hodinu po nás. O paní Mrázové nic nevíme.', je('jenKopie')],
    ['varga', 'Ragna Holt drží loděnici devátý den. Polovina našich lodí potřebuje dok, jinak k Zemi nedoletí.'],
    nebo('roth', 'Má čtyři baterie a štít. Štít napájejí dva reaktory zespodu. Když je zničíme, spadne.', 'Má čtyři baterie a štít. Štít napájejí dva reaktory zespodu. Když je zničíme, spadne.'),
    ['haas', 'Levý dok nechte být. Bez něj Bastion neopravím.'],
    ['dorn', 'Kapitán Dorn, domobrana Marsu. Hlásím se s čtyřiadvaceti loděmi. Kam nás chcete?'],
    ['varga', 'Co je to za lodě, kapitáne?'],
    ['dorn', 'Remorkéry. Přivařili jsme na ně děla. Do minulého týdne jsem řídil přístav.'],
  ),
  pred: {
    id: 'lazaret', kdyz: neni('hodinaPorusena'),
    otazka: scena(
      ['reyes', 'Za loděnicí stojí tři lodě s označením lazaretu. Ragna si jimi kryje záda.'],
      ['varga', 'Krahemu jsme slíbili, že na lazarety střílet nebudeme.', je('slibKrahe')],
      ['varga', 'Nic jsme neslíbili. Ale jsou na nich ranění.', neni('slibKrahe')],
      ['sip', 'Zezadu bychom ztratili míň lidí. Jen to říkám, rozhodnout musíte vy.'],
    ),
    volby: [
      { id: 'obletet', text: 'Lazaret obletět, dali jsme slovo', naznak: 'Zaútočíme jen zepředu a ztratíme víc lodí.', kdyz: je('slibKrahe'),
        nasledek: { priznaky: { slovoDodrzeno: true, lazaretCely: true } }, odpoved: scena(['reyes', 'Lazaret děkuje. Mají na palubě šest set lidí.']) },
      { id: 'obletet', text: 'Lazaret obletět', naznak: 'Zaútočíme jen zepředu a ztratíme víc lodí.', kdyz: neni('slibKrahe'),
        nasledek: { priznaky: { lazaretCely: true } }, odpoved: scena(['reyes', 'Lazaret děkuje. Mají na palubě šest set lidí.']) },
      { id: 'odehnat', text: 'Odehnat ho palbou, i když jsme slíbili opak', naznak: 'Obrana zeslábne. Krahe se to dozví.', kdyz: je('slibKrahe'),
        nasledek: { priznaky: { slovoPoruseno: true, lazaretPryc: true }, moralka: -5 }, odpoved: scena(['reyes', 'Dvě lodě odletěly. Třetí jsme zasáhli.'], ['varga', 'Jmenovala se Deka. Zjistila jsem to až od nich.']) },
      { id: 'odehnat', text: 'Odehnat ho palbou', naznak: 'Obrana zeslábne. Krahe se to dozví.', kdyz: neni('slibKrahe'),
        nasledek: { priznaky: { lazaretPryc: true }, moralka: -5 }, odpoved: scena(['reyes', 'Dvě lodě odletěly. Třetí jsme zasáhli.'], ['varga', 'Jmenovala se Deka. Zjistila jsem to až od nich.']) },
    ],
  },
  ukol: ['Zničit oba reaktory pod loděnicí, tím spadne štít.', 'Pak umlčet přední a pravou baterii.'],
  rada: 'Reaktory jsou v hladině Dole. Pošlete na ně torpédovce a křižníky, ostatní ať zaměstnají baterie.',
  zadani(s, vybrane) {
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, 330], 1, 130), svaz('remorkery', 'Towline', 'krizniky', 24, [-260, -1, 420], { velitel: 'dorn', zkusenost: 0, moralka: 70 })]
    const celkem = silaSoupere(s, nasi, 4.8, ma(s, 'lazaretPryc') ? 0.51 : 0.57)
    const nejvys = Math.ceil(pocet(nasi) * 0.5)
    return bitva(s, {
      id: 'kanon', nazev: 'Nad kaňonem', misto: 'mars', maxKol: 13, zamer: 'obrana', stanice: { rezim: 'pevnost', drzi: 'souper' },
      hrac: nasi,
      souper: soupere(celkem, [
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.27, kde: [40, 0, -230], velitel: 'ragna', vlajkova: true, zkusenost: 2 },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.2, kde: [-300, 1, -200] },
        { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.16, kde: [210, -1, -120] },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.15, kde: [430, 0, -180] },
        { id: 'jistina', jmeno: 'Bondsman', trida: 'torpedovci', dil: 0.22, kde: [-420, 0, -640], prilet: 5 },
      ]),
      pole: [{ poloha: [360, 190], hladina: 0, polomer: 95 }],
      cile: [
        hlavni('reaktory', 'Zničit oba reaktory (hladina Dole)', { druh: 'sekce', sekce: ['reaktor-1', 'reaktor-2'] }),
        vedlejsi('ragna', 'Zničit nebo zahnat svaz Vendetta', { druh: 'znicit', svazy: ['exekuce'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(nejvys)}`, { druh: 'ztraty', nejvys }),
      ],
      zvraty: [
        zvrat('dorn', { kolo: 1 }, reci(s, ['dorn', 'Všem remorkérům: držet se u sebe a poslouchat admirála.'])),
        zvrat('neslysi', { kolo: 3 }, reci(s, ['ragna', 'Krahe mi nařídil loděnici vydat. Neudělám to.'])),
        zvrat('stit', { cil: 'reaktory' }, reci(s, ['reyes', 'Štít je dole! Baterie jsou bez krytí.'], ['varga', 'Teď přední a pravou baterii. Tou stranou se dostaneme dovnitř.']),
          { typ: 'cil', cil: hlavni('baterie', 'Umlčet přední a pravou baterii', { druh: 'sekce', sekce: ['baterie-1', 'baterie-3'] }) }),
        zvrat('jistina', { kolo: 4 }, reci(s, ['reyes', 'Torpédovci zleva zezadu. Budou tu za chvíli.'])),
        zvrat('exekuce', { pryc: 'exekuce' }, reci(s, ['ragna', 'Loděnici si nechte. Já letím k Zemi.'])),
      ],
    })
  },
  poVyhre: scena(
    ['dorn', 'Přístav je volný. Ztratil jsem devět remorkérů. Můžu si na chvíli sednout?'],
    ['haas', 'Levý dok je celý. Bastion může dovnitř hned.'],
    bezHrdiny('haas', ['varga', 'Levý dok je celý. Bruno tu před dvaadvaceti lety Bastion stavěl.']),
    BRANDL,
  ),
  poProhre: scena(
    ['varga', 'Loděnici jsme nedobyli. Dorn nás schoval v dolech na dně kaňonu.'],
    ['dorn', 'Opravíme, co půjde. Velké lodě se sem ale nevejdou.'],
    BRANDL,
  ),
  prohraPokracuje: true,
  po: {
    id: 'archiv',
    otazka: scena(
      ['brandl', 'Krahe je čtyři týdny od Země. Když to pustíte, lidé budou protestovat místo evakuace.'],
      ['varga', 'Vysílač loděnice dosáhne všude. Rozhodněte, {osloveni}.', je('vyhra_kanon')],
      ['varga', 'Dorn má přístavní vysílač, dosáhne všude. Rozhodněte, {osloveni}.', neni('vyhra_kanon')],
    ),
    volby: [
      {
        id: 'zverejnit', text: 'Zveřejnit všechno', naznak: 'Uslyší to Země, Prstenec i naše posádky.',
        nasledek: { priznaky: { archivVerejny: true }, moralka: -4 },
        odpoved: scena(
          ['reyes', 'Odesláno na všech pásmech.'],
          ['mraz', 'Originály mám tady. Kdo nevěří, může si je přijít přečíst.', je('archivarka')],
          ['brandl', 'Řekneme, že je to padělek. Bez originálů vám to bude trvat měsíce.', neni('archivarka')]),
      },
      {
        id: 'zatajit', text: 'Zatajit to, dokud trvá válka', naznak: 'Rada pošle pomoc. Reyes s tím nesouhlasí.',
        nasledek: { priznaky: { archivTajny: true, radaKlidna: true } },
        odpoved: scena(['brandl', 'Děkuji. Pošlu vám lodě, které jste chtěli už na jaře.'], ['reyes', 'Udělali jsme přesně to, co tenkrát oni.']),
      },
      {
        id: 'krahemu', text: 'Poslat to jen Krahemu', naznak: 'Týká se to jeho dcery. Naše posádky se to doslechnou.',
        nasledek: { priznaky: { archivKrahe: true } },
        odpoved: scena(['reyes', 'Odpověděl po šesti hodinách. Jedno slovo: „Přečteno.“'],
          ['roth', 'Krahe to ví a naše posádky ne. Tohle si nenechají líbit.'], bezHrdiny('roth', ['varga', 'Krahe to ví a naše posádky ne. Už se o tom mluví v jídelně.'])),
      },
    ],
  },
  odmena: { ocel: 130, svaz: { id: 'domobrana', jmeno: 'Domobrana Marsu', trida: 'krizniky', lodi: 18, velitel: 'dorn', zkusenost: 0 }, zaCil: { ragna: { ocel: 20, priznaky: { ragnaBita: true } }, ztraty: { ocel: 30 } } },
}

/* ---- Kdo velí ---- */
/** Kdo odmítne rozkaz, rozhodlo naložení s archivem. Za padlého nastoupí Dorn. */
export const VZPOURA: { archiv: string; kdo: string }[] = [
  { archiv: 'archivTajny', kdo: 'reyes' }, { archiv: 'archivVerejny', kdo: 'haas' }, { archiv: 'archivKrahe', kdo: 'roth' },
]
export function vzbourenec(s: StavTazeni): string {
  const v = VZPOURA.find((x) => ma(s, x.archiv)) ?? VZPOURA[0]
  return zije(s, v.kdo) ? v.kdo : 'dorn'
}
const pro = (archiv: string, kdo: string, ...r: Parameters<typeof scena>): Replika[] => kdyzVse(kdyz([archiv], [`padl_${kdo}`, `odesel_${kdo}`]), scena(...r))
const dorn = (r: Replika[]): Replika[] => VZPOURA.flatMap((v) => kdyzVse(je(v.archiv, `padl_${v.kdo}`), r))
const propustit = (kdo: string, archiv: string, padl: string | null, ...odpoved: Parameters<typeof scena>): Volba => ({
  id: 'propustit', text: 'Nechat je odletět i s loděmi', naznak: 'Přijdeme o jejich svaz. Možná se vrátí.',
  kdyz: padl ? je(archiv, `padl_${padl}`) : kdyz([archiv], [`padl_${kdo}`]),
  nasledek: { priznaky: { vzpouraVolna: true, [`odesel_${kdo}`]: true }, ztrati: kdo }, odpoved: kdyzVse(je(`odesel_${kdo}`), scena(...odpoved)),
})

const veleni: MisePribehu = {
  id: 'veleni', cislo: 8, kapitola: 'mars', nazev: 'Kdo velí', misto: 'mars', mist: 6,
  popisek: 'Rada nám bere velení. Část našich lodí se přidala k ní.',
  uvod: scena(
    ['brandl', 'Vraťte se k Zemi a data odevzdejte komisařce Moll. Je to rozhodnutí Rady.'],
    ['moll', 'Komisařka Moll. Předáte mi velení a všechno, co máte z Io.'],
    pro('archivTajny', 'reyes',
      ['reyes', 'Týden čekám, že to pustíte. Moll mi slíbila veřejné slyšení. Beru si Sentry a letím k ní.'],
      ['varga', 'Inés, ona ten spis chce zničit.'],
      ['reyes', 'Možná. Vy ho schováváte.']),
    pro('archivVerejny', 'haas',
      ['haas', 'Chlapi to dočetli a vypnuli motory. Chtějí domů. Dal jsem jim za pravdu a letím s nimi.'],
      ['varga', 'Bruno, Moll vás domů nepustí. Potřebuje posádky.']),
    pro('archivKrahe', 'roth',
      ['roth', 'Krahemu jste to poslali. Našim lidem ne. Pod takovým velením nezůstanu.'],
      ['varga', 'Odletěl k Moll. A to ji nemůže ani vystát.']),
    dorn(scena(
      ['dorn', 'Moje posádky chtějí poslechnout Radu. A já… já je v tom nenechám.'],
      ['varga', 'Dorn stojí u Moll. Nestřílejte na něj, pokud nemusíte.'])),
    ['varga', 'Jsou to naši lidé. Střílejte na Moll. Naše zastavte, ale nezabíjejte.'],
    ['sip', 'Létal jsem s nimi tři roky. Budu mířit vedle.'],
  ),
  pred: {
    id: 'data', kdyz: neni('archivVerejny'),
    otazka: scena(['moll', 'Čekám na odpověď. Do poledne.'], ['varga', 'Můžeme jí dát kopii. Rada se uklidní, ale bude vědět, co všechno máme.']),
    volby: [
      { id: 'vydat', text: 'Vydat kopii dat', naznak: 'Rada nám pošle posily. Bude vědět, co máme.', nasledek: { priznaky: { dataVydana: true, radaKlidna: true } }, odpoved: scena(['moll', 'Převzala jsem to. Velení předáte stejně.'], ['varga', 'Nedostane ho.']) },
      { id: 'odmitnout', text: 'Odmítnout', naznak: 'Morálka stoupne. Brandl to bude brát jako vzpouru.', nasledek: { priznaky: { radaOdmitnuta: true }, moralka: 5 }, odpoved: scena(['varga', 'Odpověď je ne.'], ['moll', 'Pak vás budu považovat za vzbouřence.']) },
    ],
  },
  ukol: ['Zničit nebo zahnat Overseer, svaz komisařky Moll.', 'Vzbouřené svazy jsou naši lidé. Jakmile Overseer padne, vrátí se.'],
  rada: 'Naše svazy nestřílejí na své, dokud jim to nenařídíte. Vzbouřenci na nás ano. Overseer stojí vzadu, hladina Nahoře.',
  zadani(s, vybrane) {
    const kdo = vzbourenec(s)
    // vzbouřencův vlastní svaz letí proti nám pod svým jménem, takže se po bitvě vrátí i se ztrátami
    const jeho = vybrane.length > 1 ? vybrane.find((x) => x.velitel === kdo && !x.vlajkova) : undefined
    const nasi = rada(vybrane.filter((x) => x !== jeho), [0, 280], 1, 140)
    const celkem = silaSoupere(s, nasi, 4.2, 0.69)
    const vzb = jeho ? jeho.id : 'odmitnuti'
    const prvni = jeho
      ? svaz(jeho.id, jeho.jmeno, jeho.trida, jeho.lodi, [40, 0, -90], { velitel: kdo, zkusenost: jeho.zkusenost, vylepseni: jeho.vylepseni, vyzbroj: jeho.vyzbroj, moralka: 65, vlastni: true })
      : svaz(vzb, 'Odmítnutí', 'krizniky', Math.max(6, Math.round(celkem * 5)), [40, 0, -90], { velitel: kdo, zkusenost: 1, moralka: 65, vlastni: true })
    const nejvys = Math.ceil(pocet(nasi) * 0.4)
    return bitva(s, {
      id: 'veleni', nazev: 'Kdo velí', misto: 'mars', maxKol: 12, zamer: 'obrana', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: [prvni, ...soupere(celkem, [
        { id: 'sedma', jmeno: 'Seventh Shift', trida: 'krizniky', dil: 0.2, kde: [-210, 0, -130], moralka: 60, vlastni: true },
        { id: 'nocni', jmeno: 'Night Shift', trida: 'fregaty', dil: 0.15, kde: [250, 0, -150], moralka: 60, vlastni: true },
        { id: 'dohled', jmeno: 'Overseer', trida: 'bitevni', dil: 0.27, kde: [0, 1, -470], velitel: 'moll', vlajkova: true, zkusenost: 1, znamy: true },
        { id: 'eskorta', jmeno: 'Eskorta', trida: 'fregaty', dil: 0.16, kde: [-120, 1, -420] },
        { id: 'razitko', jmeno: 'Mandate', trida: 'stihaci', dil: 0.14, kde: [470, 1, -560], prilet: 4 },
      ])],
      pole: [{ poloha: [-340, 60], hladina: 1, polomer: 110 }, { poloha: [320, 40], hladina: 1, polomer: 110 }],
      cile: [
        hlavni('dohled', 'Zničit nebo zahnat svaz Overseer', { druh: 'znicit', svazy: ['dohled'] }),
        vedlejsi('nasi', 'Žádný vzbouřený svaz nezničit do posledního', { druh: 'prezit', kol: 12, svazy: [vzb, 'sedma', 'nocni'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(nejvys)}`, { druh: 'ztraty', nejvys }),
      ],
      zvraty: [
        zvrat('prvni', { kolo: 1 }, reci(s, ['moll', 'Zahajte palbu.'],
          kdo === 'reyes' && ['reyes', 'Rušit vás nebudu. Víc pro vás udělat nemůžu.'],
          kdo === 'haas' && ['haas', 'Miř vedle. Slyšíš? Vedle!'],
          kdo === 'roth' && ['roth', 'Budu mířit vedle.'],
          kdo === 'dorn' && ['dorn', 'Nechci na vás střílet! Co mám dělat?'])),
        // komu jsme pustili hlas té holky, ten se vrátí dřív
        ma(s, 'nahravkaVsem')
          ? zvrat('nocni', { kolo: 2 }, reci(s, ['varga', 'Night Shift se obrací k nám. Slyšeli tu nahrávku. Prý na nás střílet nebudou.']), { typ: 'prebeh', svaz: 'nocni', ke: 'hrac' })
          : zvrat('nocni', { kolo: 5 }, reci(s, ['varga', 'Night Shift přestal střílet a letí k nám.']), { typ: 'prebeh', svaz: 'nocni', ke: 'hrac' }),
        // i když se Overseer jen rozprchne se zbytkem, vzbouřenci se vracejí
        zvrat('konec', { cil: 'dohled' }, reci(s, ['varga', 'Overseer je vyřazený. Všem lodím: nestřílet. Opakuju, nestřílet!']),
          { typ: 'prebeh', svaz: vzb, ke: 'hrac' }, { typ: 'prebeh', svaz: 'sedma', ke: 'hrac' }),
      ],
    })
  },
  poVyhre: scena(
    ['moll', 'Stahuji se. Rada se o tomhle dozví.'],
    ['varga', 'Čluny ven. Berte všechny, naše i jejich.'],
    ['sip', 'Trefil jsem Karla ze Seventh Shift. Žije. Mířil jsem vedle a stejně jsem ho trefil.'],
    pro('archivTajny', 'reyes', ['reyes', 'Omlouvat se nebudu. Pořád si myslím, že jste to měli pustit.']),
    pro('archivVerejny', 'haas', ['haas', 'Chlapi jsou v hangáru. Jestli chcete někoho zavřít, tak mě. Oni šli za mnou.']),
    pro('archivKrahe', 'roth', ['roth', 'Mířil jsem vedle. Je to v záznamu.']),
    dorn(scena(['dorn', 'Udělal jsem chybu. Stálo to životy.'])),
  ),
  poProhre: scena(
    ['moll', 'Materiály z Io přebírám. Velení vám zatím nechávám, nemám ho komu dát.'],
    ['varga', 'Vzala nám krabice z Io a část flotily.'],
    ['sip', 'Karel ze Seventh Shift odletěl s ní. Ani se nerozloučil.'],
    ['varga', 'Kdo tu zůstal, mohl odletět taky. S těmi můžeme počítat.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'vzbourenci', kdyz: je('vyhra_veleni'),
    otazka: scena(['varga', 'Podle řádu je to vzpoura. Když je ale zavřeme, nebude mít kdo letět.']),
    volby: [
      {
        id: 'odpustit', text: 'Vrátit jim lodě a hodnosti', naznak: 'Těm, kdo zůstali s námi, se to líbit nebude.',
        nasledek: { priznaky: { vzpouraOdpustena: true }, moralka: -4 },
        odpoved: scena(['varga', 'Řeknu jim to. Těm, co zůstali, taky.'], ['varga', 'Seventh Shift se hlásí zpátky do služby.']),
      },
      {
        id: 'zapsat', text: 'Zapsat to a dát je pod dohled', naznak: 'Kázeň se udrží. Vzbouřené svazy nám přestanou věřit.',
        nasledek: { priznaky: { vzpouraZapsana: true }, moralka: 3 },
        odpoved: scena(['varga', 'Podepsali to. Od té chvíle s námi mluví jen služebně.']),
      },
      propustit('reyes', 'archivTajny', null, ['reyes', 'Spojení má po mně Milena. Je dobrá, nechte ji mluvit.']),
      propustit('haas', 'archivVerejny', null, ['haas', 'Meridianu protéká čerpadlo na levé straně. Hlídejte ho.']),
      propustit('roth', 'archivKrahe', null, ['roth', 'Čekal jsem soud. Zapamatuju si to.']),
      propustit('dorn', 'archivTajny', 'reyes', ['dorn', 'Děkuju. Budu u Měsíce, kdybyste mě potřebovali.']),
      propustit('dorn', 'archivVerejny', 'haas', ['dorn', 'Děkuju. Budu u Měsíce, kdybyste mě potřebovali.']),
      propustit('dorn', 'archivKrahe', 'roth', ['dorn', 'Děkuju. Budu u Měsíce, kdybyste mě potřebovali.']),
    ],
  },
  odmena: { ocel: 100, zaCil: { nasi: { ocel: 30, priznaky: { cistaVzpoura: true } }, ztraty: { ocel: 20 } } },
}

/* ---- Dvě vlajky ---- */
const HALM: Replika[] = scena(
  ['varga', 'Halm s vámi mluvil minutu předtím, než jste ho zabili. Co vám řekl?'],
  ['krahe', 'Že se ptal třikrát. Věřil jsem mu. Rozkaz k palbě už ale běžel.'],
)
const ALMA: Replika[] = scena(
  ['reyes', 'Něco pro vás mám. Našli jsme to u Jupiteru.', neni('nahravkaPoslana')],
  ['varga', 'Inés Reyes pro vás něco nechala. Našla to u Jupiteru.', kdyz(['odesel_reyes'], ['nahravkaPoslana'])],
  ['varga', 'Jednu z těch nahrávek nám pustil. Nechtěl ji poslouchat sám.', je('nahravkaPoslana')],
  ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
  ['krahe', 'Nespal jsem. Počítal jsem příděly a nechtěl jsem, aby to viděla.'],
)
const vlajky: MisePribehu = {
  id: 'vlajky', cislo: 9, kapitola: 'mars', nazev: 'Dvě vlajky', misto: 'mars', mist: 6,
  popisek: 'Osvald Krahe čeká nad kaňonem s celou flotilou.',
  uvod: scena(
    ['krahe', 'Tady Krahe. Přiletěl jsem s jednou lodí a mám rozsvícená světla. Chci mluvit.', neni('hodinaPorusena')],
    ['varga', 'Rozsvícená světla měla i Lantern.', neni('hodinaPorusena')],
    ['krahe', 'Ten spis jsem četl šest hodin. Mám na vás otázky.', kdyz(['archivKrahe'], ['hodinaPorusena'])],
    ['krahe', 'U loděnice jste obletěli lazaret, i když vás to stálo lodě. Proto jsem tady.', kdyz(['slovoDodrzeno'], ['hodinaPorusena'])],
    ['krahe', 'Nic jste mi neslíbili, a stejně jste lazaret obletěli. Proto jsem tady.', je('bezSlibu', 'lazaretCely')],
    ['krahe', 'Ten spis četli i moji lidé. Polovina chce jednat. Druhá chce střílet.', kdyz(['archivVerejny'], ['hodinaPorusena'])],
    ['krahe', 'U loděnice jste stříleli na lazaret, i když jste slíbili opak. S Ragnou by to bylo ještě horší, jen proto volám.', je('slovoPoruseno')],
    ['krahe', 'Dal jsem vám hodinu na raněné a vy jste stříleli. Dnes žádnou nedostanete.', je('hodinaPorusena')],
    ['varga', 'Je tu celá jejich flotila. A s tou hodinou má pravdu.', je('hodinaPorusena')],
    ['varga', 'Ragna Holt stojí za ním a vysílá na otevřené vlně. Říká, že zradil.'],
  ),
  pred: {
    id: 'setkani',
    otazka: scena(
      ['varga', 'S Krahem se domluvit dá. S Ragnou, která stojí za ním, ne.', neni('hodinaPorusena')],
      ['varga', 'Pořád máme těch osm set dvanáct zpráv od jeho dcery. Měl by je dostat.', je('hodinaPorusena')],
    ),
    volby: [
      { id: 'mluvit', text: 'Rozsvítit a letět mu naproti', naznak: 'Část jeho lidí začne střílet na nás na oba.', kdyz: neni('hodinaPorusena'),
        nasledek: { priznaky: { jednani: true } }, odpoved: scena(['varga', 'Rozsvítit všechna světla. Letíme k němu.'], ['krahe', 'Vidím vás. Ti za mnou letí proti mému rozkazu. Neposlouchají mě.']) },
      { id: 'strelit', text: 'Využít toho, že je sám', naznak: 'Mohli bychom to skončit hned. Stejně tak začala válka.', kdyz: neni('hodinaPorusena'),
        nasledek: { priznaky: { souboj: true }, moralka: -5 }, odpoved: scena(['varga', 'Má rozsvícená světla a chce mluvit. Potvrďte mi ten rozkaz, {osloveni}.'], ['varga', 'Rozumím. Pálíme.'], ['varga', 'Přežil to. Zhasl světla a volá flotilu.']) },
      { id: 'nahravka', text: 'Poslat mu před bitvou hlas jeho dcery', naznak: 'Není to lest, ale může to tak vypadat.', kdyz: je('hodinaPorusena'),
        nasledek: { priznaky: { jednani: true, nahravkaPoslana: true } }, odpoved: scena(['varga', 'Odesláno. Všech osm set dvanáct.'], ['krahe', 'Zastavil jsem flotilu. Přiletím sám. Jestli to byla lest, řekněte mi to hned.']) },
      { id: 'strelit', text: 'Přijmout bitvu', naznak: 'Celá flotila proti celé flotile.', kdyz: je('hodinaPorusena'),
        nasledek: { priznaky: { souboj: true } }, odpoved: scena(['varga', 'Na stanoviště. Budou tu za čtyři minuty.']) },
    ],
  },
  // úkol záleží na volbě, porada ho bere z cílů bitvy
  ukol: [],
  rada: 'Při jednání dejte Old Debt doprostřed a kolem něj formaci Koule. Při souboji na něj neútočte čelně.',
  zadani(s, vybrane) {
    if (ma(s, 'jednani')) {
      const nasi: SestavaSvazu[] = [...rada(vybrane, [0, 60], 0.8), svaz('dluh', 'Old Debt', 'bitevni', 9, [0, 0, -70], { velitel: 'krahe', zkusenost: 3, moralka: 95 }), svaz('verni', 'Steadfast', 'krizniky', 44, [-190, 0, -40], { zkusenost: 2 })]
      const celkem = silaSoupere(s, nasi, 7.2, 1.24 * (ma(s, 'ragnaBita') ? 0.92 : 1))
      const nejvys = Math.ceil(pocet(nasi) * 0.4)
      return bitva(s, {
        id: 'vlajky', nazev: 'Dvě vlajky', misto: 'mars', maxKol: 7, zamer: 'lov', stanice: { rezim: 'zadna', drzi: null },
        hrac: nasi,
        souper: soupere(celkem, [
          { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.2, kde: [-60, 0, -480], velitel: 'ragna', vlajkova: true, zkusenost: 2 },
          { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.13, kde: [500, 1, -40] },
          { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.15, kde: [-560, -1, 60], prilet: 2 },
          { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.13, kde: [260, 0, -470] },
          { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.2, kde: [80, 0, 660], prilet: 3 },
          { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.19, kde: [-240, 1, -650], prilet: 5 },
        ]),
        pole: [{ poloha: [-280, -190], hladina: 0, polomer: 100 }, { poloha: [290, 200], hladina: 0, polomer: 100 }],
        cile: [
          hlavni('krahe', 'Svaz Old Debt musí vydržet do konce 7. kola', { druh: 'prezit', kol: 7, svazy: ['dluh'] }),
          vedlejsi('ragna', 'Zničit nebo zahnat svaz Vendetta', { druh: 'znicit', svazy: ['exekuce'] }),
          vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(nejvys)}`, { druh: 'ztraty', nejvys }),
        ],
        zvraty: [
          zvrat('ragna', { kolo: 1 }, reci(s, ['krahe', 'Ragno, zastav. To je rozkaz.'], ['ragna', 'Mluvíte s nimi, zatímco doma umírají lidi. Rozkazy od vás už neberu.'])),
          ma(s, 'toveVolna') && zvrat('tove', { kolo: 2 }, reci(s, ['tove', 'Osvalde, letím k tobě! Mám čtyřiadvacet stíhačů.'], ['krahe', 'Zakázal jsem ti letět.'], ['tove', 'To jsi ale Ragně taky.']),
            { typ: 'posily', strana: 'hrac', svaz: svaz('svetla', 'Running Lights', 'stihaci', 24, [300, 1, 420], { velitel: 'tove', zkusenost: 1 }) }),
          ma(s, 'toveZajata') && zvrat('tove', { kolo: 2 }, reci(s, ['tove', 'Ragno, tady Tove. Jsem u nich a nic mi neudělali. Přestaň!'], ['ragna', 'Vypněte ten kanál.']), { typ: 'moralka', strana: 'souper', o: -12 }),
          ma(s, 'slovoDodrzeno') && zvrat('urok', { kolo: 3 }, reci(s, ['varga', 'Tithe přechází k nám. V tom lazaretu měli svoje lidi.']), { typ: 'prebeh', svaz: 'urok', ke: 'hrac' }),
          zvrat('zernov', { kolo: 4 }, reci(s, ['varga', 'Vzadu vlevo nahoře je svaz Millstone, bitevní lodě. Zbývají tři kola.'])),
        ],
      })
    }
    // Mars se dívá, komu věřit; Dornovi lidé stojí s námi v každém případě
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, 280], 1, 200), svaz('molo', 'Pier Three', 'krizniky', 46, [250, 0, 250], { zkusenost: 1 }), svaz('hlidka', 'Přístavní hlídka', 'fregaty', 52, [-250, 0, 260], { zkusenost: 0 })]
    const celkem = silaSoupere(s, nasi, 7.4, 0.86 * (ma(s, 'hodinaPorusena') ? 0.92 : 1) * (ma(s, 'ragnaBita') ? 0.95 : 1))
    const nejvys = Math.ceil(pocet(nasi) * 0.4)
    return bitva(s, {
      id: 'vlajky', nazev: 'Dvě vlajky', misto: 'mars', maxKol: 11, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem, [
        { id: 'dluh', jmeno: 'Old Debt', trida: 'bitevni', dil: 0.2, kde: [0, 0, -350], velitel: 'krahe', vlajkova: true, zkusenost: 3 },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.18, kde: [-160, 0, -170], zkusenost: 2 },
        { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.18, kde: [160, 0, -170], zkusenost: 2 },
        { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.13, kde: [0, 0, -260], zkusenost: 1 },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.14, kde: [220, -1, -340], zkusenost: 1 },
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'stihaci', dil: 0.17, kde: [-520, 1, -520], velitel: 'ragna', zkusenost: 2, prilet: 4 },
      ]),
      pole: [{ poloha: [-250, 40], hladina: 0, polomer: 105 }, { poloha: [250, -40], hladina: 0, polomer: 105 }],
      cile: [
        hlavni('dluh', 'Zničit nebo zahnat svaz Old Debt', { druh: 'znicit', svazy: ['dluh'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(nejvys)}`, { druh: 'ztraty', nejvys }),
      ],
      zvraty: [
        zvrat('jmena', { kolo: 2 }, reci(s, ['krahe', 'Vaše zajaté vám po bitvě vrátím. Na to máte moje slovo.'], ['varga', 'Slyšeli jste ho. Pálit dál.'])),
        zvrat('ragna', { kolo: 3 }, reci(s, ['ragna', 'Tady Ragna. Jdu na ně zleva shora.'])),
      ],
    })
  },
  poVyhre: scena(
    kdyzVse(je('jednani'), scena(
      ['krahe', 'Ragně byly tu zimu čtyři. Nosil jsem jí polévku. Nemůžu na ni střílet.'],
      HALM,
      ['krahe', 'S Halmem jsme dva týdny před Lantern seděli u stolu. Dohodu jsme měli skoro hotovou.'],
      ALMA)),
    kdyzVse(je('souboj'), scena(
      ['varga', 'Old Debt nemá motory. Krahe zůstal na můstku a posílá pryč posádku.'],
      ['krahe', 'Vyhráli jste. Moje lidi pusťte domů. Já tu počkám.'],
      HALM,
      ['krahe', 'S Halmem jsme dva týdny před Lantern seděli u stolu. Dohodu jsme měli skoro hotovou.'])),
  ),
  poProhre: scena(
    kdyzVse(je('jednani'), scena(
      ['varga', 'Remorkéry táhnou Old Debt. Krahe je na ošetřovně, má popálené ruce.'],
      HALM,
      ALMA)),
    kdyzVse(je('souboj'), scena(
      ['krahe', 'Mohl bych to teď dokončit. Ragna to chce.'],
      ['krahe', 'Nepřiletěl jsem kvůli vám. Máte hodinu na raněné. Tentokrát ji dodržte.'],
      ['krahe', 'Jedenadvacátého prosince budu nad Zemí. Když nás Rada vyslechne, střílet nebudu.'])),
  ),
  prohraPokracuje: true,
  po: {
    id: 'krahe',
    otazka: scena(
      ['krahe', 'Řekl jsem, co jsem chtěl. Co se mnou bude?', je('jednani')],
      ['varga', 'Krahe čeká na můstku. Nebrání se. Co s ním?', je('souboj')],
    ),
    volby: [
      { id: 'spojenec', text: 'Nabídnout mu místo vedle nás', naznak: 'Prstenec se rozdělí. Rada to bude brát jako zradu.', kdyz: kdyz(['jednani'], ['slovoPoruseno']),
        nasledek: { priznaky: { kraheSpojenec: true } },
        odpoved: scena(
          ['krahe', 'Za flotilu mluvit nemůžu. Přijdu já a ti, kdo půjdou se mnou.'],
          sHrdinou('sip', ['krahe', 'Adam Šíp by měl vědět, že jeho bratr žije. Drží Maják s našimi techniky.'], ['sip', 'Děkuju. Měsíc jsem o něm nic nevěděl.']),
          bezHrdiny('sip', ['krahe', 'Daniel Šíp se ptá na bratra. Mám mu to říct já, nebo vy?'])) },
      { id: 'nechat', text: 'Nechat ho odletět', naznak: 'Zůstane velitelem Prstence. Ještě se potkáme.', kdyz: je('jednani'),
        nasledek: { priznaky: { krahePropusten: true } },
        odpoved: scena(['krahe', 'Jedenadvacátého prosince budu nad Zemí. Když nás Rada vyslechne, střílet nebudu.'], ['krahe', 'Na transporty nevystřelím. Na to máte moje slovo.'], ['varga', 'Pusťte ho. Kdo ví, kolik takových tam ještě mají.']) },
      { id: 'nechat', text: 'Nechat ho odletět', naznak: 'Zůstane velitelem Prstence. Ještě se potkáme.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { krahePropusten: true } },
        odpoved: scena(['krahe', 'Proč to děláte? Já bych vás nepustil.'], ['krahe', 'Jedenadvacátého prosince budu nad Zemí. Na transporty nevystřelím. Na to máte moje slovo.']) },
      { id: 'zatknout', text: 'Zatknout ho', naznak: 'Prstenec povede Ragna. S ní se mluvit nebude.', kdyz: je('jednani'),
        nasledek: { priznaky: { kraheZajat: true }, moralka: -3 },
        odpoved: scena(['krahe', 'Přiletěl jsem jednat, s rozsvícenými světly. Příště už nikdo nepřiletí.'], ['varga', 'Je v kajutě pod stráží. Ragna už převzala velení.']) },
      { id: 'zatknout', text: 'Zatknout ho', naznak: 'Prstenec povede Ragna. S ní se mluvit nebude.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { kraheZajat: true } },
        odpoved: scena(['krahe', 'Je to vaše právo. Ragně to ale usnadní práci.'], ['varga', 'Je v kajutě pod stráží. Ragna už převzala velení.']) },
      { id: 'skoncit', text: 'Skončit to', naznak: 'Jedna salva. Nebrání se.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { kraheMrtev: true, padl_krahe: true }, moralka: -4 },
        odpoved: scena(['varga', 'Old Debt je zničený. Těsně předtím rozsvítil všechna světla.'], ['varga', 'V posledním člunu byl jeho pobočník. Chce vědět, kdo dal ten rozkaz.']) },
    ],
  },
  odmena: { ocel: 120, zaCil: { ragna: { ocel: 30, priznaky: { ragnaBita: true } }, ztraty: { ocel: 30 } } },
}

export const MARS: MisePribehu[] = [kanon, veleni, vlajky]
