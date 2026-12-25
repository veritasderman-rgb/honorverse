/**
 * Tahová bitva: šestiúhelníková deska se třemi výškami. Pravidla nehází kostkou,
 * takže co hráč vidí v předpovědi, to se stane. Čistá data, bez DOM.
 */
export type Str = 'my' | 'oni'
export interface Bod { q: number; r: number; /** výška −1, 0, 1 */ l: number }
export type Bok = 'prid' | 'zad' | 'levy' | 'pravy'
export type Porucha = 'sachty' | 'pohon' | 'senzory'

/** schopnost kapitána: mění pravidlo, ne číslo */
export type Perk = 'otacka' | 'kolibka' | 'dravec' | 'strelec' | 'hlidka' | 'mechanik'

export interface BLod extends Bod {
  id: number
  strana: Str
  trida: string
  jmeno: string
  /** směr přídě 0–5, po 60° */
  smer: number
  trup: number
  trupMax: number
  /** s čím do bitvy přišla: ztráty se počítají odsud, ne od nové lodi */
  trup0: number
  /** rakety v plné boční salvě */
  salva: number
  /** kolik raket za kolo sestřelí */
  po: number
  /** kolik zásahů za kolo pohltí každý boční štít */
  stit: number
  /** poškození energetických zbraní na dvě pole */
  energie: number
  pohyb: number
  /** na kolik polí čte záměry nepřítele */
  senzory: number
  munice: number
  navnady: number
  plosiny: number
  opravy: number
  poruchy: Porucha[]
  odvalena: boolean
  /** kolikrát se ještě smí odvalit: přetížené generátory klínu vydrží jen pár manévrů */
  odvaly: number
  clona: boolean
  stanice?: boolean
  stav: 'boj' | 'znicena' | 'zajata' | 'odletela'
  /** povaha velitele nepřítele */
  povaha?: Povaha
  /** nákladní loď a jiný cíl, který nebojuje */
  civil?: boolean
  perky?: Perk[]
  /** výsadek: vzdá se mu i loď s polovinou trupu */
  vysadek?: boolean
}
export type Povaha = 'utocna' | 'opatrna' | 'lstiva' | 'palebna'

export interface Salva {
  id: number
  strana: Str
  strelec: number
  cil: number
  od: Bod
  n: number
  /** za kolik kol dopadne (1 = v tomhle) */
  zbyva: number
}

export type Akce =
  | { a: 'nic' }
  | { a: 'salva' | 'plosiny' | 'energie' | 'vyzva'; cil: number }
  | { a: 'odval' | 'clona' | 'oprava' | 'odlet' }
  /** rušení chrání vlastní loď do tří polí: jedna salva na ni přijde o polovinu raket */
  | { a: 'rusit'; koho: number }
  | { a: 'navnada' }

export interface Tah { kam: Bod; smer: number; akce: Akce }
export type Tahy = Record<number, Tah>

export type Teren = 'planeta' | 'asteroidy' | 'mlha'
export interface Pole { q: number; r: number; t: Teren }

/** co se po bitvě počítá jako úspěch */
export type Ukol =
  | { druh: 'boj' }
  /** hlídaná loď strany `kdo` musí přežít `kol` kol */
  | { druh: 'ochrana'; lod: number; kol: number }
  /** strana my musí dostat aspoň `kolik` lodí na okraj za nepřítele; s `lod` počítá jen ta jedna */
  | { druh: 'prulom'; kolik: number; lod?: number }
  /** loď `lod` musí být zajatá; když vybuchne nebo uteče, je po všem */
  | { druh: 'zajeti'; lod: number }

export type Velitel = 'xo' | 'tactical' | 'engineer' | 'comms'

export interface Bitva {
  v: 1
  kolo: number
  /** poslední kolo; pak ustupuje, kdo je na tom hůř */
  kol: number
  utocnik: Str
  polomer: number
  /** střed oběžné dráhy, o kterou se bojuje */
  stred: { q: number; r: number }
  teren: Pole[]
  lode: BLod[]
  /** lodě, které čekají na místo v bitvě */
  zaloha: BLod[]
  salvy: Salva[]
  dalsiId: number
  /** kolik kol po sobě drží strana oběžnou dráhu sama */
  orbita: Record<Str, number>
  /** náklad plující prostorem */
  bedny: (Bod & { n: number })[]
  sebrano: number
  /** zbývající zásahy posádky */
  velitele: Record<Velitel, number>
  /** plán nepřítele na tohle kolo */
  plan: Tahy
  ukol: Ukol
  vysledek: { vitez: Str; jak: 'zniceni' | 'orbita' | 'cas' | 'ukol' | 'odlet' } | null
  seed: number
  /** kola, ve kterých hvězda vyšlehne a spálí všechny rakety, co jsou zrovna v letu */
  boure?: number[]
  /** posily: v kolik kole, čí a jaké */
  posily: { kolo: number; lode: BLod[] }[]
}

/** co se v kole stalo, v pořadí pro animaci */
export type Udalost =
  | { e: 'pohyb'; lod: number; cesta: Bod[]; smer: number }
  | { e: 'postoj'; lod: number; co: 'odval' | 'clona' | 'rusit' | 'navnada' | 'oprava' | 'odlet'; n?: number }
  | { e: 'energie'; od: number; cil: number; n: number; proc?: Proc }
  | { e: 'dopad'; salva: number; cil: number; doletelo: number; sestreleno: number; ztraceno: number; zasahy: number; stit: number; poskozeni: number; bok: Bok; proc?: Proc }
  | { e: 'odpal'; salva: number; od: number; cil: number; n: number; zbyva: number }
  | { e: 'porucha'; lod: number; co: Porucha }
  | { e: 'konec'; lod: number; jak: 'znicena' | 'zajata' | 'odletela' }
  | { e: 'orbita'; strana: Str; n: number }
  | { e: 'bedna'; lod: number; n: number }
  | { e: 'posila'; lod: number }
  | { e: 'erupce' }
export type Proc = 'klin' | 'planeta' | 'asteroidy' | 'daleko' | 'navnada' | 'pryc' | 'mlha' | 'erupce'
