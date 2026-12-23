/** Jednoduchý automatický kapitán pro testy dějství III (mise 12–16). */
import { SHIP_CLASSES } from '../src/data/defs'
import { SIM_DT } from '../src/sim/constants'
import { sim } from '../src/sim/engine'
import type { Order, Scenario, ShipState, SimEvent, SimState } from '../src/sim/types'
import { dist } from '../src/sim/vec'

export interface Hra {
  st: SimState
  /** události se speakerem v pořadí, jak zazněly */
  comm: SimEvent[]
  order: (o: Order) => void
  lod: (id: number) => ShipState | undefined
  /** vzdálenost dvou lodí (neexistující = nekonečno) */
  d: (a: number, b: number) => number
}

export const SEEDY = [1, 2, 3]

/** odehraje misi; kapitán rozhoduje každých 10 s simulace */
export function hraj(
  sc: Scenario, seed: number, kapitan: (h: Hra) => void, maxT = 60_000, flags: string[] = [],
): Hra {
  const st = sim.create({
    ...structuredClone(sc), seed,
    flags: { ...sc.flags, ...Object.fromEntries(flags.map(f => [f, true])) },
  })
  const lod = (id: number) => st.ships.find(s => s.id === id)
  const h: Hra = {
    st, comm: [], lod,
    order: o => sim.applyOrder(st, o),
    d: (a, b) => {
      const p = lod(a), q = lod(b)
      return p && q ? dist(p.pos, q.pos) : Infinity
    },
  }
  for (let n = 0; st.t < maxT && st.outcome === 'running'; n++) {
    if (n % (10 / SIM_DT) === 0) kapitan(h)
    sim.tick(st, SIM_DT)
    for (const e of st.events.splice(0)) if (e.kind === 'comm') h.comm.push(e)
  }
  return h
}

/** nepřátelé, které hráč vidí, od nejbližšího k lodi `od` */
export const videni = (h: Hra, od: number): ShipState[] => h.st.contacts.player
  .filter(c => !c.memory).map(c => h.lod(c.shipId)!)
  .filter(s => s.side === 'enemy' && !s.destroyed && !s.surrendered)
  .sort((a, b) => h.d(od, a.id) - h.d(od, b.id))

/** boj jedné lodi: přiblížit se k cíli, zblízka pálit, plošiny a návnady */
export function bojuj(h: Hra, id: number, cil: ShipState | undefined, dostrel = 6_500_000): void {
  const s = h.lod(id)
  if (!s || s.destroyed) return
  const pod = h.st.missiles.some(m => m.targetId === id && m.phase !== 'dead' && m.side !== s.side)
  if (pod && !s.decoyActive && s.decoys > 0) h.order({ kind: 'deployDecoy', shipId: id })
  if (!cil) { h.order({ kind: 'holdFire', shipId: id }); return }
  const d = h.d(id, cil.id)
  if (!s.activeSensors && d < 10_000_000) h.order({ kind: 'setActiveSensors', shipId: id, on: true })
  h.order({ kind: 'intercept', shipId: id, targetId: cil.id })
  h.order({ kind: 'setThrottle', shipId: id, throttle: d < 8_000_000 ? 0.6 : 0.95 })
  h.order({
    kind: 'setFireControl', shipId: id,
    fc: { mode: d < dostrel ? 'auto' : 'hold', targetId: cil.id, salvoSize: SHIP_CLASSES[s.classId].tubesPerBroadside, driveMode: 'auto' },
  })
  if (s.pods > 0 && d < 3_000_000 && SHIP_CLASSES[cil.classId].hullPoints > 100) h.order({ kind: 'launchPods', shipId: id, targetId: cil.id })
  if (cil.hull < 0.5 * SHIP_CLASSES[cil.classId].hullPoints && h.st.t - cil.lastSurrenderDemandAt > 180) {
    h.order({ kind: 'demandSurrender', shipId: id, targetId: cil.id })
  }
}

export const kurz = (h: Hra, id: number, x: number, y: number, stat = false): void =>
  h.order({ kind: 'setCourse', shipId: id, dest: { x, y }, arriveAtRest: stat })

/** krátký souhrn běhu pro výpis */
export const souhrn = (h: Hra): string => {
  const ztraty = h.st.ships.filter(s => s.side === 'player' && s.destroyed).map(s => s.name)
  const hrac = h.lod(1)!
  return `${h.st.outcome} t=${Math.round(h.st.t)} trup=${Math.round(100 * Math.max(0, hrac.hull) / SHIP_CLASSES[hrac.classId].hullPoints)}% `
    + `ztráty=[${ztraty}] flagy=[${Object.keys(h.st.flags).filter(f => !/^(said|coach|revealed)/.test(f))}]`
}
