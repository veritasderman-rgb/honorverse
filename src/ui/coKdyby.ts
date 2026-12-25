/**
 * Co kdyby: po volné bitvě přehraje tutéž bitvu na pozadí s každým plánem zvlášť
 * a ukáže výsledky vedle sebe. Stejný scénář, stejný seed, stejná pravidla.
 * Hraje se po krátkých dávkách, aby stránka nezamrzla. Volá se jen přes import().
 */
import { SHIP_CLASSES } from '../data/defs'
import { SIM_DT } from '../sim/constants'
import { sim } from '../sim/engine'
import type { Scenario, SimState } from '../sim/types'
import { cilPlanu, dalsiCil, rozkazyPlanu, type BeziciPlan, type Plan } from './plany'

export interface Vyhled { plan: Plan; vyhra: boolean; konec: boolean; lodi: number; z: number; trup: number; t: number }
export const HRANE: readonly Plan[] = ['utok', 'kleste', 'odstup', 'obrana']
/** nejdelší přehrávaná bitva (s v simulaci) */
const STROP = 10_000

const flotila = (s: SimState): SimState['ships'] => s.ships.filter(l => l.side === 'player' && l.doctrine === 'player')
export function shrn(plan: Plan, s: SimState): Vyhled {
  const f = flotila(s)
  const plny = f.reduce((a, l) => a + SHIP_CLASSES[l.classId].hullPoints, 0)
  return {
    plan, vyhra: s.outcome === 'win', konec: s.outcome !== 'running', t: s.t,
    lodi: f.filter(l => !l.destroyed).length, z: f.length,
    trup: plny > 0 ? f.reduce((a, l) => a + (l.destroyed ? 0 : Math.max(0, l.hull)), 0) / plny : 0,
  }
}

/** jedna bitva; `pauza` se volá mezi dávkami a může přehrávání zastavit (false) */
export async function prehraj(sc: Scenario, plan: Plan, pauza: () => Promise<boolean>): Promise<Vyhled | null> {
  const s = sim.create(structuredClone(sc))
  let bezi: BeziciPlan | null = null, krok = 0, od = performance.now()
  while (s.outcome === 'running' && s.t < STROP) {
    if (krok++ % 20 === 0) {
      const lode = flotila(s).filter(l => !l.destroyed)
      const cil: number | null = bezi ? dalsiCil(bezi, s, lode) : cilPlanu(s, lode, null)
      if (cil !== null) {
        for (const o of rozkazyPlanu(plan, s, lode, cil)) sim.applyOrder(s, o)
        bezi = { p: plan, cil, t: s.t }
      }
    }
    sim.tick(s, SIM_DT)
    s.events.length = 0
    if (performance.now() - od > 10) { if (!await pauza()) return null; od = performance.now() }
  }
  return shrn(plan, s)
}

/** nejlepší výsledek první: výhra, pak co z flotily zbylo */
export const serad = (v: readonly Vyhled[]): Vyhled[] =>
  [...v].sort((a, b) => Number(b.vyhra) - Number(a.vyhra) || b.trup - a.trup)
