/**
 * Ukazatel převahy (D3). Počítá JEN z toho, co hráč smí vědět: vlastní lodě
 * a jeho kontakty. Neznámá třída se do síly nepočítá (jen „+N ?"), poškození
 * nepřítele jen při plné identifikaci a živém kontaktu, jeho zásoby nikdy.
 */
import type { SimState } from '../../sim/types'
import { SHIP_CLASSES } from '../../data/defs'
import { HODNOTA_TRUPU } from '../../data/skirmish'

export interface Prevaha {
  /** podíl hráče 0–1 */
  podil: number
  /** neidentifikované kontakty (jen klín) */
  neznamych: number
}

const vaha = (classId: string): number => {
  const d = SHIP_CLASSES[classId]
  if (!d || (d.tubesPerBroadside === 0 && d.energyMountsPerBroadside === 0)) return 0
  return HODNOTA_TRUPU[d.hullCode] ?? 1
}

/** null = není co porovnávat */
export function prevaha(state: SimState): Prevaha | null {
  let moje = 0
  for (const s of state.ships) {
    if (s.side !== 'player' || s.destroyed || s.surrendered) continue
    const d = SHIP_CLASSES[s.classId]
    const v = vaha(s.classId)
    if (!d || v === 0) continue
    const podil = (x: number, max: number): number => max > 0 ? Math.min(1, Math.max(0, x / max)) : 1
    const y = s.subsystems
    moje += v * (0.5 * podil(s.hull, d.hullPoints) + 0.25 * podil(s.missiles, d.magazineMissiles)
      + 0.25 * (podil(s.cms, d.magazineCMs) + y.pdlc + y.cm) / 3)
  }
  let jejich = 0
  let neznamych = 0
  for (const c of state.contacts.player) {
    const s = state.ships.find(x => x.id === c.shipId)
    // neutrální a zakreslené objekty do bitvy nepatří; kapitulaci hráč vidí
    if (!s || s.side !== 'enemy' || s.destroyed || s.surrendered) continue
    if (!SHIP_CLASSES[c.classGuess]) { neznamych++; continue }
    const celost = c.idQuality === 2 && !c.memory
      ? Math.min(1, Math.max(0, s.hull / SHIP_CLASSES[s.classId].hullPoints)) : 1
    // váha podle ODHADU třídy, ne podle pravdy
    jejich += vaha(c.classGuess) * (0.5 + 0.5 * celost)
  }
  if (jejich === 0 || moje + jejich === 0) return null
  return { podil: moje / (moje + jejich), neznamych }
}
