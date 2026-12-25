/** Skupiny, kterým hráč velí záměrem: křídla a v doprovodných misích i transporty. */
import type { IdKridla } from '../veleni/typy'
import type { StavVeleni } from './hra'

export type IdSkupiny = IdKridla | 'transporty'
export const svazySkupiny = (v: Pick<StavVeleni, 'kridla' | 'transporty'>, id: IdSkupiny | null): string[] =>
  (id === 'transporty' ? v.transporty?.svazy : v.kridla.find((k) => k.id === id)?.svazy) ?? []
