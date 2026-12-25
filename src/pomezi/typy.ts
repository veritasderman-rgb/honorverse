/**
 * Dobývání Pomezí: strategický mód (stavba, suroviny, soupeři). Stav je čistá
 * data (JSON do localStorage), pravidla v pravidla.ts jsou bez DOM a náhoda
 * jde jen ze `stav.rng`, takže stejný seed a stejné tahy dají stejný výsledek.
 */
import type { Perk } from '../bitva/typy'

export type Strana = 'hrac' | 'dorada' | 'korzari' | 'liga'
/** 'nikdo' = místní stráž neobsazené soustavy; stojí a brání se */
export type Majitel = Strana | 'nikdo'
export type Budova = 'dul' | 'rafinerie' | 'habitat' | 'laborator' | 'lodenice' | 'pevnost'
export type Tech = 'rakety' | 'obrana' | 'pohon' | 'tezba' | 'pruzkum'
export type Obtiznost = 'lehka' | 'stredni' | 'tezka'
export type Velikost = 'mala' | 'velka'

export interface Soustava {
  id: number
  jmeno: string
  x: number
  y: number
  sousedi: number[]
  vlastnik: Strana | null
  /** vydatnost 1–3 */
  ruda: number
  plyn: number
  /** obyvatelnost 0–3 */
  zivot: number
  /** kolik různých budov se sem vejde */
  mista: number
  asteroidy: boolean
  budovy: Partial<Record<Budova, number>>
  /** domovská soustava strany */
  domov?: Strana
  /** ruda pro toho, kdo soustavu první osadí */
  nalez: number
}

export type Modul = 'sachty' | 'protirakety' | 'stity' | 'laser' | 'pohon' | 'senzory' | 'plosiny' | 'dilna' | 'vysadek'
export interface Kapitan { jmeno: string; perky: Perk[]; bitvy: number }

export interface Lod {
  id: number
  strana: Majitel
  trida: string
  jmeno: string
  kde: number
  odkud: number | null
  cil: number | null
  /** 0–1 */
  trup: number
  /** rakety a protirakety, 0–1 */
  zasoby: number
  bitvy: number
  moduly?: Modul[]
  kapitan?: Kapitan
}

export interface Frakce {
  strana: Strana
  ruda: number
  palivo: number
  /** všichni lidé včetně posádek a obsluhy budov */
  lide: number
  vyzkum: number
  tech: Record<Tech, number>
  porazena: boolean
}

export type Stavba =
  | { strana: Strana; kde: number; druh: 'budova'; budova: Budova; zbyva: number }
  | { strana: Strana; kde: number; druh: 'lod'; trida: string; zbyva: number }

export interface Bitva {
  kde: number
  utocnik: Majitel
  obrance: Majitel
  utoci: number[]
  brani: number[]
  /** úroveň pevnosti obránce */
  pevnost: number
  /** lodě obránce ze sousedních soustav, dorazí později */
  posily?: number[]
}

export interface StavLodi { trup: number; zasoby: number; konec?: 'znicena' | 'zajata' }
export interface VysledekBitvy {
  vitez: 'utocnik' | 'obrance' | 'pat'
  lode: Record<number, StavLodi>
  pevnostZnicena: boolean
}

export interface Zprava {
  kolo: number
  klic: string
  /** hodnoty do textu; '@trida:…' a '@strana:…' přeloží UI */
  v?: Record<string, string | number>
  ton?: 'dobre' | 'zle'
  kde?: number
}

export type Faze = 'tah' | 'hrac-letu' | 'souperi-letu' | 'konec'

export interface StavPomezi {
  v: 1
  seed: number
  rng: number
  obtiznost: Obtiznost
  velikost: Velikost
  kolo: number
  dalsiId: number
  soustavy: Soustava[]
  lode: Lod[]
  /** kapitáni, kteří přežili svou loď a čekají na novou */
  volni?: Kapitan[]
  frakce: Frakce[]
  stavby: Stavba[]
  /** soustavy, které už hráč někdy viděl */
  znam: number[]
  /** příměří hráče se stranou platí do konce tohoto kola */
  mir: Partial<Record<Strana, number>>
  faze: Faze
  /** bitva čekající na rozhodnutí hráče */
  bitva: Bitva | null
  /** zajaté lodě čekající na rozhodnutí hráče */
  korist: Lod[]
  udalost: string | null
  bylyUdalosti: string[]
  zpravy: Zprava[]
  /** body z výzvy odkazem, které má hráč překonat */
  vyzva?: number
  konec: { vyhra: boolean; duvod: 'prevaha' | 'souperi' | 'cas' | 'znicen' | 'predstizen' } | null
  /** body stran na konci každého kola (graf) */
  historie: Partial<Record<Strana, number>>[]
  statistika: { bitev: number; vyhranych: number; velenych: number; zajatych: number; ztracenych: number }
}
