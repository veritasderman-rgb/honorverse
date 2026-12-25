/** SMLOUVA živé flotily, viz docs/FLOTILA.md. Všechno je JSON. Mění ji jen hlavní vlákno. */
import type { Smer, Trida } from '../jadro/typy'

export interface Jizva { /** kde na trupu, podle směru zásahu */ smer: Smer; kde: string; kolo: number; kdo: string | null }
export interface Lod {
  id: string; jmeno: string; trida: Trida
  /** id svazu a stálý index v Svaz.lode[] */ svaz: string; index: number
  kapitan: string
  vlajkova: boolean
  bitev: number; znicila: number
  jizvy: Jizva[]
  /** id z RYSY, nejvýš dva */ rysy: string[]
  stav: 'slouzi' | 'padla'
  konec?: { kde: string; kolo: number; kdo: string | null; veta: string }
  /** jméno zdědila po padlé lodi */ po?: string
}
export interface Rys {
  id: string; jmeno: string
  /** co loď udělala, že ho má */ zaCo: string
  /** co dělá svazu v bitvě, jednou větou s číslem */ ucinek: string
  stin?: string
}
export type ZpravaLodi =
  | { typ: 'padla'; lod: string; veta: string }
  | { typ: 'jizva'; lod: string; jizva: Jizva }
  | { typ: 'rys'; lod: string; rys: string }
  | { typ: 'zasluha'; lod: string; znicila: number }
/** Trvalý postup hráče: jen do šířky, nic nezvyšuje čísla. */
export interface Postup {
  verze: 1
  odemceno: string[]
  navratu: number; vyprav: number
  /** Síň padlých, nejnovější první, nejvýš 60 */ padle: { jmeno: string; trida: Trida; kapitan: string; veta: string; datum: string }[]
  veteran: Lod | null
}
