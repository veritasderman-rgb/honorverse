/**
 * Stráž na klíně: loď se sama odvalí klínem k salvě, která na ni právě dopadá,
 * a jakmile proletí, vrátí se a střílí dál. Zapíná ji rozkaz `setStraz` (plán
 * Obrana). Bez něj se nic neděje, takže ostatní bitvy běží beze změny.
 */
import { rollBlocks, roofBlocks } from './defense'
import type { ShipState, SimState, Vec2 } from './types'
import { add, angleOf, len, scale, sub } from './vec'

export const STRAZ = {
  /** kolik sekund před dopadem se loď odvalí */
  predstih: 12,
  /** jak daleko musí být další salva, aby stálo za to vrátit se ke zbraním (s) */
  klid: 22,
  /** menší salvy zvládne bodová obrana; kvůli nim se nepřestává střílet */
  raket: 5,
}

/** nejbližší vlna na loď: za jak dlouho dopadne, odkud a kolik raket má */
function vlna(state: SimState, ship: ShipState): { eta: number; odkud: Vec2 } | null {
  const vlny = new Map<number, { eta: number; n: number; s: Vec2 }>()
  for (const m of state.missiles) {
    if (m.targetId !== ship.id || m.side === ship.side) continue
    const d = sub(m.pos, ship.pos), eta = len(d) / Math.max(1, len(sub(m.vel, ship.vel)))
    const w = vlny.get(m.salvoId)
    if (w) { w.eta = Math.min(w.eta, eta); w.n++; w.s = add(w.s, d) } else vlny.set(m.salvoId, { eta, n: 1, s: d })
  }
  let nej: { eta: number; odkud: Vec2 } | null = null
  for (const w of vlny.values()) {
    if (w.n >= STRAZ.raket && (!nej || w.eta < nej.eta)) nej = { eta: w.eta, odkud: add(ship.pos, scale(w.s, 1 / w.n)) }
  }
  return nej
}

/** kam se odvalit; null = zůstat rovně, protože salvu shora a zdola kryje klín sám, nebo by ji odval nezastavil */
function odval(state: SimState, ship: ShipState, odkud: Vec2): number | null {
  if (roofBlocks(state, { ...ship, rolledTo: null }, odkud)) return null
  const uhel = angleOf(sub(odkud, ship.pos))
  return rollBlocks({ ...ship, rolledTo: uhel }, odkud) ? uhel : null
}

export function updateStraz(state: SimState): void {
  for (const ship of state.ships) {
    if (!ship.straz || ship.destroyed || ship.surrendered) continue
    if (!ship.wedgeOn || (ship.wedgeSpinUp ?? 0) > 0) { ship.rolledTo = null; continue }
    const w = vlna(state, ship)
    if (w && w.eta <= STRAZ.predstih) ship.rolledTo = odval(state, ship, w.odkud)
    else if (ship.rolledTo !== null && (!w || w.eta > STRAZ.klid)) ship.rolledTo = null
  }
}
