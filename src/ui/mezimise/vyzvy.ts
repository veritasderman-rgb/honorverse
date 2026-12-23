/**
 * Volitelné výzvy (E2) volné a denní bitvy: podmínka a násobič skóre. Nesplněná
 * výzva nic nebere. Kampaně se netýkají.
 */
import type { Scenario, SimState } from '../../sim/types'
import {
  hodnotaFlotily, RANGE_PRESETS, SKIRMISH_CLASSES_ENEMY, type SkirmishConfig,
} from '../../data/skirmish'

export type Vyzva = 'bezztrat' | 'cas' | 'pasivni' | 'presila'
export const VYZVY: readonly Vyzva[] = ['bezztrat', 'cas', 'pasivni', 'presila']
/** denní bitva má složení pro všechny stejné, přesila do ní nepatří */
export const VYZVY_DENNI: readonly Vyzva[] = ['bezztrat', 'cas', 'pasivni']

export const NASOBIC: Record<Vyzva, number> = { bezztrat: 1.25, cas: 1.2, pasivni: 1.4, presila: 1.3 }

export const vyzvaDne = (cislo: number): Vyzva => VYZVY_DENNI[cislo % VYZVY_DENNI.length]

/** limit výzvy „do času" (s) podle počáteční vzdálenosti */
export function casovyLimit(rangeKm: number): number {
  if (rangeKm <= RANGE_PRESETS[0].km) return 180
  return rangeKm <= RANGE_PRESETS[1].km ? 420 : 1200
}

/** přesila: nepřítel navíc dostane lodě za aspoň 30 % své váhy */
export function presila(cfg: SkirmishConfig): SkirmishConfig {
  const enemy = { ...cfg.enemy }
  let chybi = hodnotaFlotily(enemy) * 0.3
  for (const id of [...SKIRMISH_CLASSES_ENEMY].reverse()) {
    const v = hodnotaFlotily({ [id]: 1 })
    while (v <= chybi) { enemy[id] = (enemy[id] ?? 0) + 1; chybi -= v }
  }
  if (chybi > 0) enemy['dd-cadiz'] = (enemy['dd-cadiz'] ?? 0) + 1
  return { ...cfg, enemy }
}

/** úprava scénáře před startem (pasivní senzory = vlastní lodě začínají potichu) */
export function pripravVyzvu(sc: Scenario, vyzva: Vyzva | null): Scenario {
  if (vyzva !== 'pasivni') return sc
  return { ...sc, ships: sc.ships.map(s => s.side === 'player' ? { ...s, activeSensors: false } : s) }
}

export interface SledovaniVyzvy { vyzva: Vyzva; limit: number; porusena: boolean }

/** volat na každý snapshot */
export function sleduj(s: SledovaniVyzvy, state: SimState): void {
  if (s.vyzva === 'pasivni' && state.ships.some(x => x.side === 'player' && !x.destroyed && x.activeSensors)) {
    s.porusena = true
  }
}

export function splnena(s: SledovaniVyzvy, state: SimState): boolean {
  if (state.outcome !== 'win' || s.porusena) return false
  if (s.vyzva === 'bezztrat') return !state.ships.some(x => x.side === 'player' && x.destroyed)
  if (s.vyzva === 'cas') return state.t <= s.limit
  return true
}
