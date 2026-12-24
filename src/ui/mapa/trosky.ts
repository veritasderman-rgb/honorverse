/** Co v soustavě zůstalo po vyhrané misi: třída, strana a počet zničených lodí. Uložení s verzí. */
import { SHIP_CLASSES } from '../../data/defs'
import type { Side, SimState } from '../../sim/types'

const KLIC = 'wob-trosky-v1'

export interface Vrak { trida: string; strana: Side; pocet: number }
export type Trosky = Record<string, Vrak[]>

/** zničené lodě a stanice; miny, bóje a sondy vrak nenechají */
export function troskyZeStavu(state: Pick<SimState, 'ships'>): Vrak[] {
  const m = new Map<string, Vrak>()
  for (const s of state.ships) {
    const def = SHIP_CLASSES[s.classId]
    if (!s.destroyed || !def || s.mine || s.classId === 'probe' || s.classId === 'planet') continue
    const v = m.get(`${s.side}|${s.classId}`)
    if (v) v.pocet++
    else m.set(`${s.side}|${s.classId}`, { trida: s.classId, strana: s.side, pocet: 1 })
  }
  // nejtěžší napřed
  return [...m.values()].sort((a, b) => SHIP_CLASSES[b.trida].hullPoints - SHIP_CLASSES[a.trida].hullPoints)
}

const jeVrak = (v: unknown): v is Vrak => {
  const x = v as Partial<Vrak> | null
  return !!x && typeof x.trida === 'string' && x.trida in SHIP_CLASSES
    && (x.strana === 'player' || x.strana === 'enemy' || x.strana === 'neutral')
    && Number.isInteger(x.pocet) && x.pocet! > 0 && x.pocet! < 1000
}

export function parseTrosky(raw: string | null): Trosky {
  try {
    const p: unknown = JSON.parse(raw ?? '{}')
    if (!p || typeof p !== 'object' || Array.isArray(p)) return {}
    return Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).filter(jeVrak)]))
  } catch { return {} }
}
export function nactiTrosky(): Trosky {
  try { return parseTrosky(localStorage.getItem(KLIC)) } catch { return {} }
}
/** poslední vyhraná bitva v soustavě přepíše tu předchozí */
export function zapisTrosky(state: SimState, mise: string): void {
  try { localStorage.setItem(KLIC, JSON.stringify({ ...nactiTrosky(), [mise]: troskyZeStavu(state) })) } catch { /* noop */ }
}
