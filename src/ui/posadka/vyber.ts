/**
 * Vyhodnocení podmínek scén a replik. Čisté funkce bez DOM a úložiště.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { CrewId, Line, Scene, When } from '../../data/posadka'
import type { ShipState, SimState } from '../../sim/types'

export interface Kontext {
  missionId: string
  /** jen po misi */
  outcome?: 'win' | 'lose'
  flags: Record<string, boolean>
  ships: ShipState[]
  volby: Record<string, string>
  /** kdo z jádra je při TÉTO misi zraněný */
  wounded: CrewId[]
}

/** hráčova loď: první ovladatelná na straně hráče */
export const playerShip = (ships: readonly ShipState[]): ShipState | undefined =>
  ships.find(s => s.side === 'player' && s.doctrine === 'player')
  ?? ships.find(s => s.side === 'player')

export const hullFraction = (ship: ShipState): number => {
  if (ship.destroyed) return 0
  const def = SHIP_CLASSES[ship.classId]
  return def ? ship.hull / def.hullPoints : 1
}

export function kontext(
  missionId: string, crew: { volby: Record<string, string>; members: Record<CrewId, { woundedFor: string | null }> },
  state?: SimState,
): Kontext {
  return {
    missionId,
    outcome: state && state.outcome !== 'running' ? state.outcome : undefined,
    flags: state?.flags ?? {},
    ships: state?.ships ?? [],
    volby: crew.volby,
    wounded: (Object.keys(crew.members) as CrewId[]).filter(id => crew.members[id].woundedFor === missionId),
  }
}

/** volba ve tvaru 'idVolby:idMožnosti' */
const chose = (ctx: Kontext, key: string): boolean => {
  const i = key.indexOf(':')
  return ctx.volby[key.slice(0, i)] === key.slice(i + 1)
}

export function matches(when: When | undefined, ctx: Kontext): boolean {
  if (!when) return true
  const ship = (id: number): ShipState | undefined => ctx.ships.find(s => s.id === id)
  const own = playerShip(ctx.ships)
  if (when.outcome !== undefined && ctx.outcome !== when.outcome) return false
  if (when.flag !== undefined && ctx.flags[when.flag] !== true) return false
  if (when.notFlag !== undefined && ctx.flags[when.notFlag] === true) return false
  if (when.destroyed !== undefined && ship(when.destroyed)?.destroyed !== true) return false
  if (when.notDestroyed !== undefined && ship(when.notDestroyed)?.destroyed === true) return false
  if (when.surrendered !== undefined && ship(when.surrendered)?.surrendered !== true) return false
  if (when.ownLossesMin !== undefined
    && ctx.ships.filter(s => s.side === 'player' && s.destroyed).length < when.ownLossesMin) return false
  if (when.ownLossesMax !== undefined
    && ctx.ships.filter(s => s.side === 'player' && s.destroyed).length > when.ownLossesMax) return false
  if (when.hullBelow !== undefined && !(own && hullFraction(own) < when.hullBelow)) return false
  if (when.choice !== undefined && !chose(ctx, when.choice)) return false
  if (when.notChoice !== undefined && chose(ctx, when.notChoice)) return false
  if (when.wounded !== undefined && !ctx.wounded.includes(when.wounded)) return false
  if (when.notWounded !== undefined && ctx.wounded.includes(when.notWounded)) return false
  return true
}

/** první platná scéna po misi */
export const pickScene = (scenes: readonly Scene[], ctx: Kontext): Scene | null =>
  scenes.find(s => matches(s.when, ctx)) ?? null

/** pořadová čísla replik, které v tomto kontextu zazní */
export const lineIndexes = (scene: Scene, ctx: Kontext): number[] =>
  scene.lines.flatMap((l: Line, i) => (matches(l.when, ctx) ? [i] : []))
