/** Mise 12–30 (docs/OBLOUK_12_30.md), složené z balíků po dějstvích. */
import { DEJSTVI3 } from './dejstvi3'
import { DEJSTVI4 } from './dejstvi4'
import { DEJSTVI5 } from './dejstvi5'
import type { BalikMise } from './typy'

export type { BalikMise } from './typy'

export const OBLOUK: BalikMise[] = [...DEJSTVI3, ...DEJSTVI4, ...DEJSTVI5]

/** část balíků podle id mise */
export const zOblouku = <T>(cast: (b: BalikMise) => T): Record<string, T> =>
  Object.fromEntries(OBLOUK.map(b => [b.scenario.id, cast(b)]))
