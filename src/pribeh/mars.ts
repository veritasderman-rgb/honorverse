/** Kapitola 3: Mars. Kdo komu velí a proč. */
import type { SestavaSvazu } from '../jadro/typy'
import type { MisePribehu, Replika, StavTazeni, Volba } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, kdyz, kdyzVse, ma, nebo, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat } from './pomoc'

/** Brandlova obhajoba; v jedné věci má pravdu a mise 10 mu ji dá. */
const BRANDL: Replika[] = scena(
  ['brandl', 'Tady Viktor Brandl. Vím, co vezete z Io. Prosím vás, nečtěte to nikomu nahlas.'],
  ['brandl', 'Tu přílohu jsem počítal já. Bylo mi čtyřiadvacet. S dodávkami by do jara zhasla půlka Evropy.'],
  ['varga', 'Tři roky, stojí tam. Proč to trvá třicet osm?'],
  ['brandl', 'Protože pak už nikdo nechtěl být ten, kdo to otevře. Ani já ne.'],
)

const kanon: MisePribehu = {
  id: 'kanon', cislo: 7, kapitola: 'mars', nazev: 'Nad kaňonem', misto: 'mars', mist: 6,
  popisek: 'Loděnice nad Údolími Marineru. Postavili tu Bastion. Teď po něm budou střílet.',
  uvod: scena(
    ['varga', 'Paní Mrázová v pět zamkla. V šest jí Moll vyrazila dveře. Víc jsme se nedozvěděli.', je('jenKopie')],
    ['varga', 'Ragna Holt drží loděnici devátý den. Bez doku polovina našich lodí k Zemi nedoletí.'],
    nebo('roth', 'Čtyři baterie a nad nimi štít. Živí ho dva reaktory zespodu. Bez nich je to skladiště s děly.', 'Čtyři baterie a nad nimi štít. Živí ho dva reaktory zespodu. Kilián by řekl: bez nich je to skladiště s děly.'),
    ['haas', 'V tom levém doku se narodila loď Bastion. Kdo ten dok rozbije, toho si najdu.'],
    ['dorn', 'Kapitán Dorn, domobrana Marsu. Do minulého týdne jsem řídil přístav. Kam si mám stoupnout?'],
    ['varga', 'Co máte za lodě, kapitáne?'],
    ['dorn', 'Remorkéry. A jednu válečnou, ta je na splátky.'],
  ),
  pred: {
    id: 'lazaret', kdyz: neni('hodinaPorusena'),
    otazka: scena(
      ['reyes', 'Za loděnicí visí tři lodě s bílým pruhem. Lazaret. Ragna si jimi zakryla záda.'],
      ['varga', 'Tyhle lodě jsme slíbili nechat letět. Krahemu, za tu hodinu na raněné.', je('slibKrahe')],
      ['varga', 'Nic jsme neslíbili. Ranění na nich leží stejně.', neni('slibKrahe')],
      ['sip', 'Zezadu by to bylo o dost snazší. Jenom říkám. A nelíbí se mi, že to říkám.'],
    ),
    volby: [
      { id: 'obletet', text: 'Lazaret obletět, slovo platí', naznak: 'Zaútočíme jen zepředu. Bude to dražší.', kdyz: je('slibKrahe'),
        nasledek: { priznaky: { slovoDodrzeno: true, lazaretCely: true } }, odpoved: scena(['reyes', 'Lazaret nám bliká. Tři krátké. Nevím, co to u nich znamená. Zablikala jsem to samé zpátky.']) },
      { id: 'obletet', text: 'Lazaret obletět', naznak: 'Zaútočíme jen zepředu. Bude to dražší.', kdyz: neni('slibKrahe'),
        nasledek: { priznaky: { lazaretCely: true } }, odpoved: scena(['reyes', 'Lazaret nám bliká. Tři krátké. Nevím, co to u nich znamená. Zablikala jsem to samé zpátky.']) },
      { id: 'odehnat', text: 'Odehnat ho palbou, i když jsme slíbili opak', naznak: 'Obrana zeslábne. Krahe se to dozví.', kdyz: je('slibKrahe'),
        nasledek: { priznaky: { slovoPoruseno: true, lazaretPryc: true }, moralka: -5 }, odpoved: scena(['reyes', 'Dvě odletěly. Třetí už ne.'], ['varga', 'Jméno na ní nebylo, jen ten bílý pruh. Zeptala jsem se jich, jak se jmenovala. Deka.']) },
      { id: 'odehnat', text: 'Odehnat ho palbou', naznak: 'Obrana zeslábne. Krahe se to dozví.', kdyz: neni('slibKrahe'),
        nasledek: { priznaky: { lazaretPryc: true }, moralka: -5 }, odpoved: scena(['reyes', 'Dvě odletěly. Třetí už ne.'], ['varga', 'Jméno na ní nebylo, jen ten bílý pruh. Zeptala jsem se jich, jak se jmenovala. Deka.']) },
    ],
  },
  ukol: ['Zničit oba reaktory pod loděnicí, tím spadne štít.', 'Pak umlčet přední a pravou baterii.'],
  rada: 'Reaktory jsou dole: pošlete tam torpédovce a křižníky, ostatní ať zaměstnají baterie.',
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
        zvrat('dorn', { kolo: 1 }, reci(s, ['dorn', 'Tady je zákaz stání! Promiňte. Zvyk.'])),
        zvrat('neslysi', { kolo: 3 }, reci(s, ['ragna', 'Krahe mi poručil vydat loděnici v celku. Měla jsem zrovna poruchu na lince.'])),
        zvrat('stit', { cil: 'reaktory' }, reci(s, ['reyes', 'Štít je dole! Slyším, jak se tam hádají, kdo to zavinil.'], ['varga', 'Teď přední a pravou baterii. Tamtudy se dostaneme dovnitř, na zbytek se vykašleme.']),
          { typ: 'cil', cil: hlavni('baterie', 'Umlčet přední a pravou baterii', { druh: 'sekce', sekce: ['baterie-1', 'baterie-3'] }) }),
        zvrat('jistina', { kolo: 4 }, reci(s, ['reyes', 'Torpédovci zleva zezadu. Přiletí za chvíli.'])),
        zvrat('exekuce', { pryc: 'exekuce' }, reci(s, ['ragna', 'Loděnici si nechte. Já si dojdu k vám domů.'])),
      ],
    })
  },
  poVyhre: scena(
    ['dorn', 'Přístav otevřen. Musím se posadit.'],
    ['haas', 'Tady se narodila loď Bastion. Trochu jsme jí rozbili dětský pokoj.'],
    bezHrdiny('haas', ['varga', 'V levém doku je deska s datem spuštění Bastionu. Bruno k němu vyryl srdíčko. Nikdy to nepřiznal.']),
    BRANDL,
  ),
  poProhre: scena(
    ['varga', 'Loděnici mají pořád oni. Dorn nás schoval v dolech na dně kaňonu.'],
    ['dorn', 'Je to tu těsné, ale parkovné nevybírám.'],
    BRANDL,
  ),
  prohraPokracuje: true,
  po: {
    id: 'archiv',
    otazka: scena(
      ['brandl', 'Když to pustíte, lidé se poběží ptát, místo aby se běželi schovat. A Krahe je čtyři týdny od Země.'],
      ['varga', 'Vysílač loděnice dosáhne všude. Čeká se jen na vás, {osloveni}.', je('vyhra_kanon')],
      ['varga', 'Dorn má přístavní vysílač, dosáhne všude. Čeká se jen na vás, {osloveni}.', neni('vyhra_kanon')],
    ),
    volby: [
      {
        id: 'zverejnit', text: 'Zveřejnit všechno', naznak: 'Uslyší to Země, Prstenec i naše vlastní posádky. Naráz.',
        nasledek: { priznaky: { archivVerejny: true }, moralka: -4 },
        odpoved: scena(
          ['reyes', 'Vysílám na všech pásmech. I na tom s dechovkou.'],
          ['mraz', 'Kdo nevěří, dostane ověřenou kopii. Ve dvou vyhotoveních, úřední hodiny do pěti.', je('archivarka')],
          ['brandl', 'Řekneme, že je to padělek. Půjde to snadno a já na to nebudu pyšný.', neni('archivarka')]),
      },
      {
        id: 'zatajit', text: 'Zatajit. Nejdřív přežít, potom číst', naznak: 'Rada pošle pomoc. Reyes nebude spát.',
        nasledek: { priznaky: { archivTajny: true, radaKlidna: true } },
        odpoved: scena(['brandl', 'Děkuji. Vím, o co vás žádám. Pošlu vám lodě, které jsem měl poslat už na jaře.'], ['reyes', 'Takže přijato, neodpovídat.']),
      },
      {
        id: 'krahemu', text: 'Poslat to jen Krahemu', naznak: 'Patří to jemu. Naše posádky se to dozví z drbů.',
        nasledek: { priznaky: { archivKrahe: true } },
        odpoved: scena(['reyes', 'Přišla odpověď. Jedno slovo: „Přečteno.“ Trvalo mu to šest hodin.'],
          ['roth', 'Nepřítel ví víc než moji lidi. To se nedělá.'], bezHrdiny('roth', ['varga', 'V jídelně už se o tom mluví. Zatím potichu a pokaždé jinak.'])),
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
  id: 'propustit', text: 'Nechat je odletět i s loděmi', naznak: 'Přijdeme o jejich svaz. Neodejdou ve zlém.',
  kdyz: padl ? je(archiv, `padl_${padl}`) : kdyz([archiv], [`padl_${kdo}`]),
  nasledek: { priznaky: { vzpouraVolna: true, [`odesel_${kdo}`]: true }, ztrati: kdo }, odpoved: kdyzVse(je(`odesel_${kdo}`), scena(...odpoved)),
})

const veleni: MisePribehu = {
  id: 'veleni', cislo: 8, kapitola: 'mars', nazev: 'Kdo velí', misto: 'mars', mist: 6,
  popisek: 'Dnes proti nám nestojí Prstenec.',
  uvod: scena(
    ['brandl', 'Vraťte se k Zemi a data odevzdejte komisařce. Neposílám ji rád. Ona letí ráda.'],
    ['moll', 'Komisařka Moll. Předáte mi velení a materiály z Io. Do oběda.'],
    pro('archivTajny', 'reyes',
      ['reyes', 'Týden čekám, že to pustíte. Moll mi slíbila soud a otevřený mikrofon. Beru si fregaty Sentry a letím k ní.'],
      ['varga', 'Slíbila mikrofon. Neslíbila, že bude zapojený.']),
    pro('archivVerejny', 'haas',
      ['haas', 'Kluci to dočetli a vypnuli kotle. Chtějí domů. Dal jsem jim klíče, tak se zlobte na mě.'],
      ['varga', 'Moll jim slíbila odvoz k Zemi. Zadarmo. Rada ještě nikdy nic nedala zadarmo.']),
    pro('archivKrahe', 'roth',
      ['roth', 'Nepřítel to dostal poštou a naši lidé z drbů. Pro takové velení mířit nebudu.'],
      ['varga', 'Odletěl k Moll, a tu nemůže ani vidět. Tak moc jsme ho naštvali.']),
    dorn(scena(
      ['dorn', 'Půlka mola přestala poslouchat. Moll jim slíbila, že bude klid. Já… taky bych chtěl klid.'],
      ['varga', 'Dorn stojí u Moll. Rovně a přesně na čáře, to se mu musí nechat.'])),
    ['varga', 'Jsou to naši. Miřte na Moll a jim leda do motorů.'],
    ['sip', 'Já na naše střílet nebudu. Já je budu akorát strašit.'],
  ),
  pred: {
    id: 'data', kdyz: neni('archivVerejny'),
    otazka: scena(['moll', 'Čekám na odpověď. Máte na ni formulář i lhůtu.'], ['varga', 'Můžeme jí dát kopii. Brandl se uklidní. A já půjdu na chvíli křičet do skladu.']),
    volby: [
      { id: 'vydat', text: 'Vydat kopii dat', naznak: 'Rada bude klidnější. Taky bude vědět, co máme.', nasledek: { priznaky: { dataVydana: true, radaKlidna: true } }, odpoved: scena(['moll', 'Převzato. Na věci se tím nic nemění, velení předáte stejně.'], ['varga', 'Mohla aspoň poděkovat.']) },
      { id: 'odmitnout', text: 'Odmítnout', naznak: 'Posádkám to zvedne hlavu. Brandlovi žaludek.', nasledek: { priznaky: { radaOdmitnuta: true }, moralka: 5 }, odpoved: scena(['varga', 'Vyplnila jsem jí ten formulář. Do kolonky důvod jsem napsala: ne.'], ['moll', 'To není platný důvod.']) },
    ],
  },
  ukol: ['Zničit nebo zahnat Overseer, svaz komisařky Moll.', 'Vzbouřené svazy jsou naši lidé. Jakmile Overseer padne, vrátí se.'],
  rada: 'Po našich lidech nikdo sám nevystřelí. Oni po nás ano. Overseer stojí vzadu, hladina Nahoře. Obleťte je.',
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
        zvrat('prvni', { kolo: 1 }, reci(s, ['moll', 'Zahajte palbu. Podle rozkazu.'],
          kdo === 'reyes' && ['reyes', 'Rušit vás nebudu. Víc vám slíbit nemůžu.'],
          kdo === 'haas' && ['haas', 'Holka, na ně ne. Vedle. Miř vedle.'],
          kdo === 'roth' && ['roth', 'Ještě nikdy jsem neminul. Dneska minu.'],
          kdo === 'dorn' && ['dorn', 'Já nevím, kde mám stát! Kde mám stát?'])),
        // komu jsme pustili hlas té holky, ten se vrátí dřív
        ma(s, 'nahravkaVsem')
          ? zvrat('nocni', { kolo: 2 }, reci(s, ['varga', 'Night Shift se obrací k nám. Někdo tam na otevřené vlně ťuká na trubku. Dvakrát.']), { typ: 'prebeh', svaz: 'nocni', ke: 'hrac' })
          : zvrat('nocni', { kolo: 5 }, reci(s, ['varga', 'Night Shift už nestřílí a letí k nám. Neptejte se jich proč, aspoň ne dneska.']), { typ: 'prebeh', svaz: 'nocni', ke: 'hrac' }),
        // i když se Overseer jen rozprchne se zbytkem, vzbouřenci se vracejí
        zvrat('konec', { cil: 'dohled' }, reci(s, ['varga', 'Overseer končí. Všem lodím: nestřílet. Slyšíte? Nestřílet!']),
          { typ: 'prebeh', svaz: vzb, ke: 'hrac' }, { typ: 'prebeh', svaz: 'sedma', ke: 'hrac' }),
      ],
    })
  },
  poVyhre: scena(
    ['moll', 'Přerušuji jednání. Budete o mně slyšet písemně.'],
    ['varga', 'Čluny ven. Pro všechny. Uniformy mají stejné, tak se nikoho neptejte, čí je.'],
    ['sip', 'Trefil jsem Karla ze Seventh Shift. Dlužím mu dvacku. Žije. Teď mu dlužím i motor.'],
    pro('archivTajny', 'reyes', ['reyes', 'Omlouvat se nebudu. Můžu si sednout?']),
    pro('archivVerejny', 'haas', ['haas', 'Kluci sedí v hangáru a mlčí. Jestli někoho zavřít, tak mě. Jen ať pak na ty lodě někdo mluví.']),
    pro('archivKrahe', 'roth', ['roth', 'Mířil jsem vedle. Je to v záznamu, kdyby se někdo ptal. Vím, že se nikdo neptá.']),
    dorn(scena(['dorn', 'Stál jsem na špatném místě. Mně se to nikdy nestalo.'])),
  ),
  poProhre: scena(
    ['moll', 'Materiály z Io přebírám. Potvrzení dostanete poštou.'],
    ['varga', 'Odvezla krabice z Io a kus flotily. Nás tu nechala. Prý se po cestě rozpadneme sami.'],
    ['sip', 'Karel ze Seventh Shift odletěl s ní. Dlužím mu dvacku. Teď nemám jak mu ji vrátit.'],
    ['varga', 'Kdo zůstal, zůstal schválně. To mi stačí.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'vzbourenci', kdyz: je('vyhra_veleni'),
    otazka: scena(['varga', 'Podle řádu je to vzpoura. Jenže když je zavřeme, nemá kdo letět. Co s nimi?']),
    volby: [
      {
        id: 'odpustit', text: 'Vrátit jim lodě i místo u stolu', naznak: 'Kdo dnes stál na naší straně, bude skřípat zuby.',
        nasledek: { priznaky: { vzpouraOdpustena: true }, moralka: -4 },
        odpoved: scena(['varga', 'Židli jsem nechala, kde byla.'], ['varga', 'Ze Seventh Shift se ptali, kam si mají stoupnout. Řekla jsem jim, že k nám.']),
      },
      {
        id: 'zapsat', text: 'Zapsat to a nechat je sloužit pod dohledem', naznak: 'Řád zůstane řádem. Důvěra ne.',
        nasledek: { priznaky: { vzpouraZapsana: true }, moralka: 3 },
        odpoved: scena(['varga', 'Na Seventh Shift si to přečetli a podepsali bez řečí. Od té doby nám nikdo z nich nekouká do očí.']),
      },
      propustit('reyes', 'archivTajny', null, ['reyes', 'Kdybyste mě hledali, poznáte mě podle šumu. Nechávám vám tu písničky.']),
      propustit('haas', 'archivVerejny', null, ['haas', 'Kdyby Meridianu zase teklo čerpadlo, zaklepejte na něj. Zleva. A na tu loď mluvte.']),
      propustit('roth', 'archivKrahe', null, ['roth', 'Tohle bylo slušné. Slušné věci si pamatuju. Je jich málo.']),
      propustit('dorn', 'archivTajny', 'reyes', ['dorn', 'Děkuju. Zaparkuju u Měsíce. Rovně.']),
      propustit('dorn', 'archivVerejny', 'haas', ['dorn', 'Děkuju. Zaparkuju u Měsíce. Rovně.']),
      propustit('dorn', 'archivKrahe', 'roth', ['dorn', 'Děkuju. Zaparkuju u Měsíce. Rovně.']),
    ],
  },
  odmena: { ocel: 100, zaCil: { nasi: { ocel: 30, priznaky: { cistaVzpoura: true } }, ztraty: { ocel: 20 } } },
}

/* ---- Dvě vlajky ---- */
const HALM: Replika[] = scena(
  ['krahe', 'Co říkal Halm, než umřel?'],
  ['varga', 'Ať vám řekneme, že se ptal třikrát.'],
)
const ALMA: Replika[] = scena(
  ['reyes', 'Já pro vás taky něco mám. Nechtěla jsem to posílat poštou.', neni('nahravkaPoslana')],
  ['varga', 'Inés Reyes vám tu něco nechala. Je to staré třicet osm let.', kdyz(['odesel_reyes'], ['nahravkaPoslana'])],
  ['varga', 'Vzal si ty nahrávky s sebou a jednu nám tu pustil nahlas. Nechtěl ji poslouchat sám.', je('nahravkaPoslana')],
  ['alma', 'Hlásí Alma, protože táta spí. Den šest set jedenáct. V ubikaci jsou čtyři stupně. Máme dvě rajčata.'],
  ['krahe', 'Nespal jsem. Seděl jsem vedle a počítal příděly. Nechtěl jsem, aby to viděla.'],
)
const vlajky: MisePribehu = {
  id: 'vlajky', cislo: 9, kapitola: 'mars', nazev: 'Dvě vlajky', misto: 'mars', mist: 6,
  popisek: 'Osvald Krahe čeká nad kaňonem. Přiletěl o hodinu dřív, aby nepřišel pozdě.',
  uvod: scena(
    ['krahe', 'Tady Krahe. Stojím nad kaňonem s jednou lodí a s rozsvícenými světly. Chci mluvit.', neni('hodinaPorusena')],
    ['varga', 'Rozsvícená světla. Jednu takovou loď už jsme potkali.', neni('hodinaPorusena')],
    ['krahe', 'Ten spis jsem četl šest hodin. Umím číst rychleji.', kdyz(['archivKrahe'], ['hodinaPorusena'])],
    ['krahe', 'U loděnice jste obletěli lazaret. Stálo vás to lodě. Vím přesně kolik.', kdyz(['slovoDodrzeno'], ['hodinaPorusena'])],
    ['krahe', 'Nic jste mi neslíbili. A lazaret jste přesto obletěli. Dvakrát jsem si to nechal zopakovat.', je('bezSlibu', 'lazaretCely')],
    ['krahe', 'Ten váš spis se čte nahlas i u nás. V ubikacích. Děti posíláme ven.', kdyz(['archivVerejny'], ['hodinaPorusena'])],
    ['krahe', 'U loděnice jste stříleli na lazaret. Slovo jsem od vás měl. Volám jen proto, že po mně přijde Ragna.', je('slovoPoruseno')],
    ['krahe', 'Minule jste dostali hodinu. Dneska přiletím se zhasnutými světly.', je('hodinaPorusena')],
    ['varga', 'Je tu celá jejich flotila. A on má pravdu, to je na tom nejhorší.', je('hodinaPorusena')],
    ['varga', 'Ragna Holt mu visí za zády a mluví do otevřené vlny. Říká mu dědku.'],
  ),
  pred: {
    id: 'setkani',
    otazka: scena(
      ['varga', 'Dvě vlajkové lodě proti sobě. S ním se domluvit dá. S Ragnou, která čeká za ním, ne.', neni('hodinaPorusena')],
      ['varga', 'Pořád tu máme těch osm set dvanáct zpráv od jeho holky. Nám nepatří.', je('hodinaPorusena')],
    ),
    volby: [
      { id: 'mluvit', text: 'Rozsvítit a letět mu naproti', naznak: 'Jeho lidé mu to neodpustí. Začnou střílet na oba.', kdyz: neni('hodinaPorusena'),
        nasledek: { priznaky: { jednani: true } }, odpoved: scena(['varga', 'Rozsvítit všechno. I kuchyň.'], ['krahe', 'Vidím vás. Děkuju. Ti, co letí za mnou, to dělají bez rozkazu. Neumím jim to vymluvit.']) },
      { id: 'strelit', text: 'Využít toho, že je sám', naznak: 'Jedna rána a mohl by být konec. Takhle nějak to začalo.', kdyz: neni('hodinaPorusena'),
        nasledek: { priznaky: { souboj: true }, moralka: -5 }, odpoved: scena(['varga', 'Potvrďte mi ten rozkaz, {osloveni}.'], ['varga', 'Rozumím. Já se zeptám jen jednou.'], ['varga', 'Stihl zavolat flotilu. Zhasíná světla. Jedno po druhém, pomalu.']) },
      { id: 'nahravka', text: 'Poslat mu před bitvou hlas jeho dcery', naznak: 'Trik to není. Bude to tak vypadat.', kdyz: je('hodinaPorusena'),
        nasledek: { priznaky: { jednani: true, nahravkaPoslana: true } }, odpoved: scena(['varga', 'Odesláno. Všech osm set dvanáct.'], ['krahe', 'Zastavuju flotilu. Přiletím sám. Jestli to byl trik, řekněte mi to hned, ať to mám za sebou.']) },
      { id: 'strelit', text: 'Přijmout bitvu', naznak: 'Celá flotila proti celé flotile.', kdyz: je('hodinaPorusena'),
        nasledek: { priznaky: { souboj: true } }, odpoved: scena(['varga', 'Na stanoviště. Kdo chce ještě někomu něco říct, má na to čtyři minuty.']) },
    ],
  },
  // úkol záleží na volbě, porada ho bere z cílů bitvy
  ukol: [],
  rada: 'Při jednání postavte svaz Old Debt doprostřed do Koule. Při souboji neútočte na jeho řadu čelně.',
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
          zvrat('ragna', { kolo: 1 }, reci(s, ['krahe', 'Ragno, zastav. To je rozkaz.'], ['ragna', 'Celý život poslouchám, že mám počkat. Dočkala jsem se!'])),
          ma(s, 'toveVolna') && zvrat('tove', { kolo: 2 }, reci(s, ['tove', 'Osvalde, nejsi sám! Mám čtyřiadvacet stíhačů a půlku čokolády.'], ['krahe', 'Zakázal jsem ti letět.'], ['tove', 'No. To jo.']),
            { typ: 'posily', strana: 'hrac', svaz: svaz('svetla', 'Running Lights', 'stihaci', 24, [300, 1, 420], { velitel: 'tove', zkusenost: 1 }) }),
          ma(s, 'toveZajata') && zvrat('tove', { kolo: 2 }, reci(s, ['tove', 'Ragno, tady Tove. Jsem u nich. Nakrmili mě a nikdo mi nic neudělal. Přestaň!'], ['ragna', 'Vypněte ji někdo.']), { typ: 'moralka', strana: 'souper', o: -12 }),
          ma(s, 'slovoDodrzeno') && zvrat('urok', { kolo: 3 }, reci(s, ['varga', 'Tithe se obrací k nám. Měli na tom lazaretu své lidi.']), { typ: 'prebeh', svaz: 'urok', ke: 'hrac' }),
          zvrat('zernov', { kolo: 4 }, reci(s, ['varga', 'Vzadu vlevo nahoře se rozsvítil svaz Millstone. Bitevní lodě. Už jen tři kola.'])),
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
        zvrat('jmena', { kolo: 2 }, reci(s, ['krahe', 'Vaše ztráty vám budeme hlásit jmény. Předpokládám, že si je píšete.'], ['varga', 'Píšu. Děkuju. A teď ho, prosím, někdo trefte.'])),
        zvrat('ragna', { kolo: 3 }, reci(s, ['ragna', 'Konečně mluvíme jednou řečí. Vlevo nahoře, úředníci.'])),
      ],
    })
  },
  poVyhre: scena(
    kdyzVse(je('jednani'), scena(
      ['krahe', 'Ragna mi v zimě chodila zpívat za polévku. Byly jí čtyři. Teď po mně střílí a já se jí nedivím.'],
      HALM,
      ['krahe', 'Pil u mě čaj, dva týdny před tou nocí s Lantern. Zapomněl tu hrnek. Nesl jsem ho vrátit.'],
      ALMA)),
    kdyzVse(je('souboj'), scena(
      ['varga', 'Old Debt nemá motory. Krahe je na můstku a spouští čluny. Sám do žádného nenasedl.'],
      ['krahe', 'Vyhráli jste. Moje lidi pusťte domů. Já tu počkám.'],
      HALM,
      ['krahe', 'Pil u mě čaj, dva týdny před tou nocí s Lantern. Zapomněl tu hrnek.'])),
  ),
  poProhre: scena(
    kdyzVse(je('jednani'), scena(
      ['varga', 'Remorkéry táhnou Old Debt. Krahe leží na ošetřovně, ruce má obvázané. Vynesl z můstku květináč.'],
      HALM,
      ALMA)),
    kdyzVse(je('souboj'), scena(
      ['krahe', 'Mohl bych to teď dokončit. Ragna si to přeje.'],
      ['krahe', 'Kvůli vám tu ale nejsem, jen stojíte v cestě. Seberte si lidi. Máte na to hodinu.'],
      ['varga', 'Zase hodinu.'],
      ['krahe', 'Nad Zemí budu jedenadvacátého prosince v poledne. Přiletím včas.'])),
  ),
  prohraPokracuje: true,
  po: {
    id: 'krahe',
    otazka: scena(
      ['krahe', 'Tak. Mluvili jsme. Co se mnou bude?', je('jednani')],
      ['varga', 'Čeká. Zatopil si na můstku, vidím ho na termokameře. Sedí. Co s ním?', je('souboj')],
    ),
    volby: [
      { id: 'spojenec', text: 'Nabídnout mu místo vedle nás', naznak: 'Prstenec se rozdělí. Rada nám to nezapomene.', kdyz: kdyz(['jednani'], ['slovoPoruseno']),
        nasledek: { priznaky: { kraheSpojenec: true } },
        odpoved: scena(
          ['krahe', 'Flotilu slíbit nemůžu, ta patří svým lidem. Slíbím sebe a ty, kdo půjdou se mnou.'],
          sHrdinou('sip', ['krahe', 'Adam Šíp tu má vzkaz od bratra. Prý mu dluží dvacku.'], ['sip', 'Lže! On mně!']),
          bezHrdiny('sip', ['krahe', 'Technik na Majáku vám posílá dvacku. Prý ji dlužil bratrovi. Nevěděl, komu jinému.'])) },
      { id: 'nechat', text: 'Nechat ho odletět', naznak: 'Zůstane velitelem Prstence. Ještě se potkáme.', kdyz: je('jednani'),
        nasledek: { priznaky: { krahePropusten: true } },
        odpoved: scena(['krahe', 'Nad Zemí budu jedenadvacátého prosince v poledne. Přiletím včas.'], ['krahe', 'Na transporty nevystřelím. Na to máte moje slovo.'], ['varga', 'Ten hrnek tu nechal. Umytý.']) },
      { id: 'nechat', text: 'Nechat ho odletět', naznak: 'Zůstane velitelem Prstence. Ještě se potkáme.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { krahePropusten: true } },
        odpoved: scena(['krahe', 'Tomu nerozumím. Dejte mi chvilku.'], ['krahe', 'Nad Zemí budu jedenadvacátého prosince v poledne. Na transporty nevystřelím. Na to máte moje slovo.']) },
      { id: 'zatknout', text: 'Zatknout ho', naznak: 'Prstenec povede Ragna. S ní se mluvit nebude.', kdyz: je('jednani'),
        nasledek: { priznaky: { kraheZajat: true }, moralka: -3 },
        odpoved: scena(['krahe', 'Pod rozsvícenými světly. Halm se aspoň ptal třikrát.'], ['varga', 'Dala jsem mu kajutu s oknem. Chtěl jen vodu. Na rajčata.']) },
      { id: 'zatknout', text: 'Zatknout ho', naznak: 'Prstenec povede Ragna. S ní se mluvit nebude.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { kraheZajat: true } },
        odpoved: scena(['krahe', 'Je to vaše právo. Rajčata zalévejte ráno, večer ne.'], ['varga', 'Dala jsem mu kajutu s oknem.']) },
      { id: 'skoncit', text: 'Skončit to', naznak: 'Jedna salva. Nebrání se.', kdyz: je('souboj', 'vyhra_vlajky'),
        nasledek: { priznaky: { kraheMrtev: true, padl_krahe: true }, moralka: -4 },
        odpoved: scena(['varga', 'Old Debt zmizel z přístrojů. Předtím znovu rozsvítil. Všechno, až po záď.'], ['varga', 'Posledním člunem poslal květináč. Bez dopisu.'], ['varga', 'Osvald Krahe. Píšu ho mezi naše. Jiný sešit nemám.']) },
    ],
  },
  odmena: { ocel: 120, zaCil: { ragna: { ocel: 30, priznaky: { ragnaBita: true } }, ztraty: { ocel: 30 } } },
}

export const MARS: MisePribehu[] = [kanon, veleni, vlajky]
