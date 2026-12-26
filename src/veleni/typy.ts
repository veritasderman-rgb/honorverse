/** SMLOUVA velení záměrem, viz docs/VELENI.md. Mění ji jen hlavní vlákno. */
import type { Hladina } from '../jadro/typy'

export type IdKridla = 'linie' | 'uder' | 'clona'
export interface Kridlo { id: IdKridla; jmeno: string; svazy: string[] }
export type Zamysl =
  /** přiblížit se na dostřel a pálit; cil = nepřátelský svaz nebo sekce stanice */
  | { typ: 'uder'; cil: string }
  /** jít na slabou stranu cíle z jiné hladiny nebo zboku */
  | { typ: 'obejit'; cil: string; odkud: 'shora' | 'zdola' | 'zboku' }
  | { typ: 'drzet'; kam: { x: number; z: number; hladina: Hladina } | null }
  | { typ: 'kryt'; koho: IdKridla | 'transporty' }
  | { typ: 'stahnout' }
/** Velení transportům v doprovodných misích; výchozí je let k průchodu. */
export type ZamyslTransportu = 'pruchod' | 'pockat' | 'schovat'
export type Zamysly = Partial<Record<IdKridla, Zamysl>>
export interface OdhadKridla { kridlo: IdKridla; ztratim: [number, number]; znicim: [number, number]; hrozba: string | null; vDosahu: boolean }
