/**
 * SMLOUVA mezi částmi hry. Mění ji jen hlavní vlákno; kdo potřebuje změnu, řekne si o ni.
 * Souřadnice: x vpravo, y nahoru, z k hráči. Hráč začíná na +z a letí k −z. Jednotka ≈ 1 délka křižníku / 14.
 */
export type Strana = 'hrac' | 'souper'
export type StranaPevnosti = Strana | null
export type Vec3 = [number, number, number]
export type Hladina = -1 | 0 | 1
/** transporty: neozbrojené, jen v misích (doprovod, evakuace) */
export type Trida = 'stihaci' | 'fregaty' | 'torpedovci' | 'krizniky' | 'bitevni' | 'transporty'
/** Mistrovský kousek velitele svazu: jednou za bitvu, nestojí body velení. */
export type Kousek = 'prulet' | 'zed' | 'salva' | 'navnada' | 'oprava' | 'ruseni' | 'lov' | 'slib'
export type Formace = 'stena' | 'kuzel' | 'koule' | 'rozptyl'
/** Odkud přišel zásah vůči natočení svazu. */
export type Smer = 'celo' | 'bok' | 'zad' | 'shora' | 'zdola'
export type Postoj = 'utok' | 'drzet' | 'kryt' | 'ustup'
export type Zasah = 'soustredit' | 'rozevrit' | 'plnyTah' | 'vzpruha'
/** delo = lehké kanóny stíhačů, tezke = těžká děla */
export type Zbran = 'paprsek' | 'torpedo' | 'delo' | 'flak' | 'tezke' | 'miny'
export type Velikost = 'sarvatka' | 'bitva' | 'velkobitva' | 'armagedon'
export type Obtiznost = 'lehka' | 'stredni' | 'tezka'
/** Kde se bojuje: určuje planetu, oblohu a světlo. Na pravidla nemá vliv. */
export type Misto = 'zeme' | 'mars' | 'jupiter' | 'saturn'

export interface Svaz {
  id: string            // 'h1'…, 's1'…
  strana: Strana
  jmeno: string         // High Keep, Kestrel…
  trida: Trida
  vlajkova: boolean     // nese admirála
  /** Trup každé lodi 0..1; 0 = zničená. Index lodi je stálý, scéna podle něj drží místo ve formaci. */
  lode: number[]
  poloha: Vec3          // střed; y = hladina * VYSKA_HLADINY (za letu mezi hladinami i mezi)
  hladina: Hladina
  celo: Vec3            // jednotkový vektor, kam svaz míří (může mít i složku y)
  formace: Formace
  moralka: number       // 0..100
  stav: 'boj' | 'utek' | 'pryc' // utek = zlomený, letí pryč a neposlouchá; pryc = mimo bitvu nebo zničený
  /** Kolo, ve kterém dorazí (posily); do té doby se nekreslí. 0 = od začátku. */
  prilet: number
  /** id velitele (postava příběhu nebo generovaný); bez velitele není kousek */
  velitel?: string
  kousek?: Kousek
  kousekPouzit?: boolean
  /** 0 nováčci … 3 legendy: drobná výhoda v morálce a přesnosti */
  zkusenost?: 0 | 1 | 2 | 3
  /** trvalá vylepšení z tažení, viz VYLEPSENI v data.ts */
  vylepseni?: string[]
  /** id výzbroje z VYZBROJ; bez ní platí výchozí pro třídu */
  vyzbroj?: string
  /** zbývající náboje omezených zbraní (salvy torpéd, nálože min) */
  zasoba?: Partial<Record<Zbran, number>>
  /** druhá strana už ví, co je zač (průzkum); false = jen kontakt */
  urceny?: boolean
  /** vlastní lidé na druhé straně: naše zbraně si je samy za cíl nevyberou, jen na výslovný rozkaz */
  vlastni?: boolean
  /** průlet: o kolik svaz za kolo unáší setrvačnost [x, z]; rozkaz k ní jen přidává */
  unasi?: [number, number]
  /** doletěl do cíle doprovodu nebo se spořádaně stáhl z bojiště: v bezpečí, nepočítá se jako ztráta */
  odletel?: boolean
}

export interface Rozkaz {
  svaz: string
  /** Kam. null = zůstat. Dosah se ořízne na maximum třídy, viz dosahLetu(). */
  kam: { x: number; z: number; hladina: Hladina } | null
  formace: Formace
  postoj: Postoj
  /** id nepřátelského svazu, id sekce stanice, nebo null = nejlepší cíl v dosahu */
  cil: string | null
  /** Koho kryje při postoji 'kryt' */
  kryje: string | null
  /** Kam natočit čelo: id cíle/svazu nebo null = na cíl, jinak ve směru letu */
  zasah: Zasah | null
  /** po doletu položit miny (jen svazy s náloží) */
  miny?: boolean
  /** použít v tomto kole mistrovský kousek velitele */
  kousek?: boolean
}

export interface Sekce { id: string; druh: 'baterie' | 'dok' | 'jadro' | 'reaktor' | 'stit'; jmeno: string; poloha: Vec3; trup: number; max: number }
export interface Stanice {
  poloha: Vec3
  drzi: StranaPevnosti
  /** −100 (soupeř) … +100 (hráč); přetahovaná, drzi se změní při dosažení kraje */
  obsazeni: number
  sekce: Sekce[]
  /** sporna = přetahovaná jako ve skirmishi; pevnost = patří jedné straně, dobývá se po sekcích; zadna = stanice tu není */
  rezim?: 'sporna' | 'pevnost' | 'zadna'
}
/** Minové pole: zraní, kdo do něj v dané hladině vletí nebo v něm stojí. sila 0..1 = kolik min zbývá. */
export interface Miny { id: string; strana: Strana; poloha: Vec3; polomer: number; sila: number; /** druhá strana o něm ví */ odhalene: boolean }
/** Kryt: mrak asteroidů. Svaz uvnitř dostává méně zásahů a letí pomaleji. */
export interface Pole { id: string; poloha: Vec3; polomer: number }

/**
 * Pozadí bitvy v generovaném systému: totéž nejbližší těleso, měsíce a hvězda jako na mapě. Nastavuje ho jen src/system/stret.ts,
 * čte ho jen scéna; jádro ho předává dál a do výpočtu kola nesahá. Bez něj se kreslí `misto`.
 */
export interface NebeBitvy {
  /** hlavní těleso; pas = žádné těleso, kolem dokola kamení */
  druh: 'plynny' | 'ledovy' | 'poustni' | 'oceansky' | 'lavovy' | 'mrtvy' | 'pas'
  /** semínko vzhledu, stejné jako na mapě */ id: string
  /** 0 daleko … 1 těsně u něj */ blizko: number
  /** bez pole žlutá hvězda */ slunce?: { druh: 'zlute' | 'cerveny' | 'bile' | 'dvojhvezda'; /** 0..1 jak velká je na obloze */ velikost: number }
  /** nejvýš dva měsíce v dálce: semínko vzhledu a úhlový poloměr ve stupních */ mesice?: { id: string; velikost: number }[]
  /** semínko mlhoviny, ve které se bojuje */ mlhovina?: string
}

export interface StavBitvy {
  verze: 1
  seed: number
  velikost: Velikost
  obtiznost: Obtiznost
  misto: Misto
  kolo: number          // 1…
  maxKol: number
  svazy: Svaz[]
  stanice: Stanice
  pole: Pole[]
  /** v jaké sestavě flotila letí (id ze SESTAVY nebo vlastní) */
  sestavy?: Partial<Record<Strana, string>>
  miny?: Miny[]
  /** Body velení na zásahy v tomto kole */
  veleni: Record<Strana, number>
  konec: null | Vysledek
  mise?: StavMise
  /** jen pro scénu */ nebe?: NebeBitvy
}
export interface Vysledek {
  vitez: Strana | 'nikdo'
  duvod: 'vlajkova' | 'rozprasen' | 'cas' | 'vzdal' | 'cile'
  ztraty: Record<Strana, number>       // zničené lodě
  celkem: Record<Strana, number>
  body: Record<Strana, number>
}

/** ---- Záznam odehraného kola: jediné, co scéna, zvuk a UI o boji ví. ---- */
export interface SnimekSvazu { poloha: Vec3; celo: Vec3; /** 0..1 přechod z minulé formace na novou */ prechod: number; zivych: number; moralka: number; stav: Svaz['stav'] }
export interface Snimek { t: number; svazy: Record<string, SnimekSvazu>; obsazeni: number }
export type Udalost =
  /** Salva svazu na cíl. pocet = kolik lodí pálí, zasah 0..1 podíl zásahů, smer = kam to cíl dostal. let = doba letu (torpéda). */
  | { typ: 'palba'; t: number; od: string; na: string; zbran: Zbran; pocet: number; zasah: number; smer: Smer; let: number; sestreleno: number }
  | { typ: 'ztrata'; t: number; svaz: string; lod: number; smer: Smer }
  /** svaz položil pole min, pole vybuchlo pod svazem, pole bylo odstřeleno nebo dosloužilo */
  | { typ: 'miny'; t: number; co: 'polozeno' | 'vybuch' | 'zniceno'; pole: string; svaz: string; poloha: Vec3 }
  /** průzkum určil nepřátelský svaz (kdo = náš svaz, který ho uviděl) */
  | { typ: 'urcen'; t: number; svaz: string; kdo: string }
  | { typ: 'zlom'; t: number; svaz: string }                       // morálka na nule, svaz utíká
  | { typ: 'vlajkova'; t: number; svaz: string }                   // vlajková loď zničena
  | { typ: 'podelna'; t: number; od: string; na: string; smer: Smer } // zásah do slabé strany, hodí se na hlášku a záběr
  | { typ: 'stanice'; t: number; drzi: StranaPevnosti }
  | { typ: 'sekce'; t: number; sekce: string }
  | { typ: 'posily'; t: number; svaz: string }
  | { typ: 'zasah'; t: number; svaz: string; zasah: Zasah }
  | { typ: 'kousek'; t: number; svaz: string; kousek: Kousek }
  | { typ: 'odlet'; t: number; svaz: string }                      // svaz dosáhl cíle a zmizel do bezpečí
export interface ZaznamKola {
  kolo: number
  delka: number         // s (DELKA_KOLA)
  pred: StavBitvy       // stav na začátku kola (neměnit)
  po: StavBitvy         // stav na konci kola
  rozkazy: Rozkaz[]     // obou stran, jak se opravdu provedly
  snimky: Snimek[]      // po KROK sekundách, první t=0, poslední t=delka
  udalosti: Udalost[]   // seřazené podle t
  /** Rozpad: kolik lodí komu svaz zničil a odkud dostával. Pro shrnutí kola a výsledek. */
  /** zvraty scénáře, které nastaly po tomto kole (už promítnuté do `po`); UI ukáže řeči, scéna přílety */
  zvraty?: Zvrat[]
  bilance: Record<string, { znicil: number; ztratil: number; zeSmeru: Record<Smer, number> }>
}

/** Odhad dopadu rozkazu, ukazuje se živě při plánování. */
export interface Odhad {
  svaz: string
  ztratim: [number, number]   // rozmezí lodí
  znicim: [number, number]
  moralkaPo: number
  /** nejhorší odkrytá strana, null = nic nehrozí */
  hrozba: { smer: Smer; od: string } | null
  /** strana, kterou zasáhnu cíl */
  zasahnu: { smer: Smer; na: string } | null
  vDosahu: boolean
}
/** Co hráč vidí z plánu soupeře (soupeř plánuje dřív a nekouká na rozkazy hráče). */
export interface Zamer { svaz: string; znamy: boolean; rozkaz: Rozkaz | null }

export interface NastaveniBitvy { velikost: Velikost; obtiznost: Obtiznost; seed: number; /** jinak podle seedu */ misto?: Misto; /** sestava hráče, jinak výchozí */ sestava?: Trida[] }

/** ---- Mise: bitva se zadáním. Jádro ji umí rozehrát, vyhodnotit cíle a spouštět zvraty. ---- */
export interface SestavaSvazu {
  id?: string; jmeno: string; trida: Trida; lodi: number
  poloha: [number, number]; hladina: Hladina; formace?: Formace
  velitel?: string; kousek?: Kousek; vlajkova?: boolean; prilet?: number; moralka?: number
  zkusenost?: 0 | 1 | 2 | 3; vylepseni?: string[]
  /** id z VYZBROJ, jinak výchozí pro třídu */ vyzbroj?: string
  /** 0..1, kolik munice omezených zbraní svaz veze; bez pole plná */ zasoba?: number
  /** známe ho od začátku, není to neurčený kontakt */ znamy?: boolean
  /** vzbouřený vlastní svaz: je známý a sami po něm nepálíme */ vlastni?: boolean
}
export type DruhCile =
  | { druh: 'znicit'; svazy: string[] | 'vlajkova' | 'vse' }      // zničit nebo zahnat
  | { druh: 'prezit'; kol: number; svazy?: string[] }             // vydržet do konce kola N (svazy = kdo musí přežít)
  | { druh: 'udrzet'; kol: number }                               // držet stanici na konci N kol celkem
  | { druh: 'obsadit' }                                           // získat stanici
  | { druh: 'sekce'; sekce: string[] }                            // zničit sekce pevnosti
  | { druh: 'dovest'; svazy: string[]; kam: { x: number; z: number; hladina: Hladina; polomer: number }; lodi: number } // aspoň tolik lodí celkem
  | { druh: 'ztraty'; nejvys: number }                            // ztratit nejvýš tolik vlastních lodí (vedlejší)
export interface Cil { id: string; text: string; /** hlavní: bez něj není výhra; vedlejší: odměna */ hlavni: boolean; cil: DruhCile }
export interface StavCile extends Cil { stav: 'bezi' | 'splnen' | 'nesplnen'; /** 0..1 */ postup: number }
export type Podminka = { kolo: number } | { pryc: string } | { sekce: string } | { cil: string } | { ztratyHrace: number } | { stanice: StranaPevnosti }
export type AkceZvratu =
  | { typ: 'rec'; kdo: string; text: string }
  | { typ: 'posily'; strana: Strana; svaz: SestavaSvazu }
  | { typ: 'zkaza'; svaz: string; /** podíl lodí */ podil: number }
  | { typ: 'moralka'; strana: Strana; o: number }
  | { typ: 'prebeh'; svaz: string; ke: Strana }
  | { typ: 'cil'; cil: Cil }
  | { typ: 'konec'; vitez: Strana }
export interface Zvrat { id: string; kdy: Podminka; akce: AkceZvratu[] }
export interface ZadaniMise {
  id: string; nazev: string; misto: Misto; obtiznost: Obtiznost; seed: number; maxKol: number
  hrac: SestavaSvazu[]; souper: SestavaSvazu[]
  stanice: { rezim: 'sporna' | 'pevnost' | 'zadna'; drzi: StranaPevnosti }
  pole?: { poloha: [number, number]; hladina: Hladina; polomer: number }[]
  cile: Cil[]; zvraty: Zvrat[]
  /** průlet: flotily se minou vysokou rychlostí (0..1, 1 = nejrychlejší), nejvýš 4 kola, na konci všichni odletí */ prulet?: { rychlost: number }
  /** kdo je zaskočený: v prvním kole nepálí */ prekvapeny?: Strana
  miny?: { strana: Strana; poloha: [number, number]; hladina: Hladina; polomer: number; sila: number; odhalene?: boolean }[]
  /** rozestavit podle sestavy (id ze SESTAVY); polohy u svazů jsou pak jen záloha */ sestavy?: Partial<Record<Strana, string>>
  /** co dělá soupeř: podle toho plánuje */
  zamer: 'utok' | 'obrana' | 'lov' | 'ustup'
  /** pozadí v generovaném systému, jen pro scénu */ nebe?: NebeBitvy
}
export interface StavMise { id: string; nazev: string; cile: StavCile[]; zvraty: Zvrat[]; hotove: string[]; zamer: ZadaniMise['zamer']; /** hráčovy lodě padlé scénářem (akce zkaza); nepočítají se do cíle 'ztraty' */ zkaza?: number; prulet?: { rychlost: number }; prekvapeny?: Strana }
