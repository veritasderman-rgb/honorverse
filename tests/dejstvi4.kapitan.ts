/** Automatický kapitán pro testy hratelnosti dějství IV: umí jen to, co hráč (rozkazy přes applyOrder). */
import { SHIP_CLASSES } from '../src/data/defs'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import type { FormationKind, Order, Scenario, ShipState, SimState } from '../src/sim/types'
import { dist } from '../src/sim/vec'

export interface Velitel {
  state: SimState
  lod(id: number): ShipState | undefined
  zije(id: number): boolean
  /** ovladatelné živé lodě */
  moje(): ShipState[]
  /** živí nepřátelé, které vidíme, od nejbližšího k lodi `od` */
  cile(od: ShipState): ShipState[]
  rozkaz(o: Order): void
  kurz(id: number, x: number, y: number, stat?: boolean): void
  stihej(id: number, cil: number): void
  tah(ids: number[], t: number): void
  sik(ids: number[], druh?: FormationKind): void
  palba(ids: number[], cil: number | 'nearest' | 'biggest' | 'spread' | 'hold'): void
  /** jednou za misi */
  jednou(klic: string, f: () => void): void
}

export interface Vysledek {
  outcome: string; t: number; ztraty: string[]; nepratele: string[]; state: SimState
}

/** odehraje misi; `krok` se volá každých 10 s; bez něj je hráč nečinný */
export function odehraj(
  mise: Scenario, seed: number, krok?: (v: Velitel) => void,
  flags: Record<string, boolean> = {}, strop = 20_000,
): Vysledek {
  const scenar: Scenario = { ...structuredClone(mise), seed, flags: { ...mise.flags, ...flags } }
  const state = sim.create(scenar)
  const lod = (id: number): ShipState | undefined => state.ships.find(s => s.id === id)
  const zije = (id: number): boolean => { const s = lod(id); return !!s && !s.destroyed && !s.surrendered }
  const rozkaz = (o: Order): void => sim.applyOrder(state, o)
  const hotovo = new Set<string>()
  const v: Velitel = {
    state, lod, zije, rozkaz,
    moje: () => state.ships.filter(s => s.side === 'player' && s.doctrine === 'player' && !s.destroyed),
    cile: od => state.contacts.player.filter(c => !c.memory).map(c => lod(c.shipId)!)
      .filter(s => s.side === 'enemy' && !s.destroyed && !s.surrendered)
      .sort((a, b) => dist(a.pos, od.pos) - dist(b.pos, od.pos)),
    kurz: (shipId, x, y, stat = false) => {
      const n = lod(shipId)?.nav
      if (n?.kind === 'course' && n.dest.x === x && n.dest.y === y) return
      rozkaz({ kind: 'setCourse', shipId, dest: { x, y }, arriveAtRest: stat })
    },
    stihej: (shipId, targetId) => {
      const n = lod(shipId)?.nav
      if (n?.kind !== 'intercept' || n.targetId !== targetId) rozkaz({ kind: 'intercept', shipId, targetId })
    },
    tah: (ids, throttle) => ids.forEach(shipId => rozkaz({ kind: 'setThrottle', shipId, throttle })),
    sik: (ids, druh = 'wall') => ids.slice(1).forEach((shipId, i) =>
      rozkaz({ kind: 'setFormation', shipId, leaderId: ids[0], slot: i + 1, formation: druh })),
    palba: (ids, cil) => {
      for (const id of ids) {
        const fc = lod(id)?.fireControl
        if (!fc) continue
        const chci = typeof cil === 'number' ? 'auto' : cil
        if (fc.mode === chci && (chci !== 'auto' || fc.targetId === cil)) continue
        rozkaz({ kind: 'setFireControl', shipId: id, fc: {
          mode: chci, driveMode: 'auto', salvoSize: 40, ...(typeof cil === 'number' ? { targetId: cil } : {}),
        } })
      }
    },
    jednou: (klic, f) => { if (!hotovo.has(klic)) { hotovo.add(klic); f() } },
  }
  let dalsi = 0
  while (state.outcome === 'running' && state.t < strop) {
    if (krok && state.t >= dalsi) {
      dalsi = state.t + 10
      krok(v)
      for (const s of v.moje()) {
        // návnada proti velké salvě, výzva poškozeným
        const leti = state.missiles.filter(m => m.targetId === s.id && m.side === 'enemy'
          && dist(m.pos, s.pos) < 3_000_000).length
        if (leti >= 5 && s.decoys > 0 && !s.decoyActive) rozkaz({ kind: 'deployDecoy', shipId: s.id })
      }
      const mluvci = v.moje()[0]
      if (mluvci) {
        for (const c of state.contacts.player) {
          const e = lod(c.shipId)
          if (!e || e.side !== 'enemy' || e.destroyed || e.surrendered || c.idQuality < 1 || c.memory) continue
          if (e.hull < 0.45 * SHIP_CLASSES[e.classId].hullPoints
            && state.t - e.lastSurrenderDemandAt > 185) {
            rozkaz({ kind: 'demandSurrender', shipId: mluvci.id, targetId: e.id })
          }
        }
      }
    }
    sim.tick(state, SIM_DT)
    state.events.length = 0
  }
  const mrtve = (side: string): string[] => state.ships
    .filter(s => s.side === side && (s.destroyed || s.surrendered) && !s.mine).map(s => s.name + (s.surrendered ? ' (vzdal)' : ''))
  return { outcome: state.outcome, t: Math.round(state.t), ztraty: mrtve('player'), nepratele: mrtve('enemy'), state }
}
