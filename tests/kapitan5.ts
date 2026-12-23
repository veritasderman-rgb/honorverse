/**
 * Automatický kapitán pro mise 24–30: jednoduchá pravidla, žádné kouzlení.
 * Drží stěnu, střílí zblízka na jeden cíl, vypouští návnady.
 */
import { SIM_DT } from '../src/sim/constants'
import { sim } from '../src/sim/engine'
import type { Scenario, ShipState, SimState, Vec2 } from '../src/sim/types'

export const lod = (st: SimState, id: number): ShipState => st.ships.find(s => s.id === id)!
export const zije = (st: SimState, id: number): boolean => {
  const s = st.ships.find(x => x.id === id)
  return !!s && !s.destroyed && !s.surrendered
}
export const vzdal = (a: { pos: Vec2 }, b: { pos: Vec2 }): number => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y)
export const moje = (st: SimState): ShipState[] =>
  st.ships.filter(s => s.side === 'player' && s.doctrine === 'player' && !s.destroyed)
export const nepratele = (st: SimState): ShipState[] =>
  st.ships.filter(s => s.side === 'enemy' && !s.destroyed && !s.surrendered && !s.mine)

export const tah = (st: SimState, ids: number[], throttle: number): void =>
  ids.forEach(shipId => sim.applyOrder(st, { kind: 'setThrottle', shipId, throttle }))
export const stena = (st: SimState, vudce: number, ids: number[]): void => ids.forEach((shipId, i) =>
  sim.applyOrder(st, { kind: 'setFormation', shipId, leaderId: vudce, slot: i + 1, formation: 'wall' }))
export const kurz = (st: SimState, shipId: number, x: number, y: number, stat = true): void =>
  sim.applyOrder(st, { kind: 'setCourse', shipId, dest: { x, y }, arriveAtRest: stat })
export const pal = (st: SimState, ids: number[], targetId: number): void => ids.forEach(shipId => {
  const fc = st.ships.find(s => s.id === shipId)?.fireControl
  if (fc?.mode === 'auto' && fc.targetId === targetId) return
  sim.applyOrder(st, { kind: 'setFireControl', shipId, fc: { mode: 'auto', targetId, salvoSize: 16, driveMode: 'auto' } })
})
export const nestrilej = (st: SimState, ids: number[]): void =>
  ids.forEach(shipId => sim.applyOrder(st, { kind: 'holdFire', shipId }))
export const senzory = (st: SimState, ids: number[], on = true): void =>
  ids.forEach(shipId => sim.applyOrder(st, { kind: 'setActiveSensors', shipId, on }))
export const plosiny = (st: SimState, ids: number[], targetId: number): void =>
  ids.forEach(shipId => sim.applyOrder(st, { kind: 'launchPods', shipId, targetId }))

export const opravy = (st: SimState, ids: number[], focus: 'drive' | 'defense' | 'balanced'): void =>
  ids.forEach(shipId => sim.applyOrder(st, { kind: 'setRepairFocus', shipId, focus }))

/** návnady lodím, na které něco letí */
export function navnady(st: SimState): void {
  for (const s of moje(st)) {
    if (s.decoyActive || s.decoys <= 0) continue
    if (st.missiles.some(m => m.targetId === s.id && m.phase !== 'dead')) {
      sim.applyOrder(st, { kind: 'deployDecoy', shipId: s.id })
    }
  }
}

/** nejbližší nepřítel k lodi (jen co je na mapě) */
export function nejblizsi(st: SimState, k: ShipState, dosah = Infinity, jen?: (s: ShipState) => boolean): ShipState | null {
  const videt = new Set(st.contacts.player.filter(c => !c.memory).map(c => c.shipId))
  let best: ShipState | null = null
  for (const e of nepratele(st)) {
    if (!videt.has(e.id) || (jen && !jen(e))) continue
    const d = vzdal(k, e)
    if (d < dosah && (!best || d < vzdal(k, best))) best = e
  }
  return best
}

export interface Vysledek { outcome: string; t: number; mojeZtraty: number; jejichZtraty: number; texty: string[]; st: SimState }

/** odehraje misi; `velitel` se ptá každých 10 s herního času */
export function odehraj(
  zdroj: Scenario, seed: number, velitel: (st: SimState) => void,
  o: { flags?: Record<string, boolean>; limit?: number } = {},
): Vysledek {
  const sc = structuredClone(zdroj)
  sc.seed = seed
  sc.flags = { ...sc.flags, ...o.flags }
  const st = sim.create(sc)
  const texty: string[] = []
  let dalsi = 0
  while (st.outcome === 'running' && st.t < (o.limit ?? 14_000)) {
    if (st.t >= dalsi) { velitel(st); dalsi = st.t + 10 }
    sim.tick(st, SIM_DT)
    for (const e of st.events) {
      if (e.kind === 'comm' || e.kind === 'message' || e.kind === 'objective') texty.push(`${Math.round(e.t)} ${e.speaker ?? '-'}: ${e.text}`)
    }
    st.events.length = 0
  }
  return {
    outcome: st.outcome, t: Math.round(st.t), texty, st,
    mojeZtraty: st.ships.filter(s => s.side === 'player' && s.destroyed).length,
    jejichZtraty: st.ships.filter(s => s.side === 'enemy' && s.destroyed && !s.mine).length,
  }
}
export const necinny = (): void => {}
