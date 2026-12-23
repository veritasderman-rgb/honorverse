/**
 * Bojová kamera — palba energetických zbraní (laser a graser zblízka). ČISTÝ modul.
 * Událost `energyHit` nese jen cíl; střelce poznáme podle hlášení a čerstvě
 * vybitých baterií.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { SimEvent, SimState, ShipState } from '../../sim/types'
import { poskozeniZeStavu, type Poskozeni } from './poskozeni'
import { palebnyBok, portret, type LodVZaberu } from './salvy'

export interface SalvaEnergie {
  strelec: LodVZaberu
  cil: LodVZaberu
  /** směr střelec → cíl (rad) */
  smer: number
  dalka: number
  bok: 'levobok' | 'pravobok'
  /** kolik zbraní na boku pálilo */
  zbrani: number
  znicen: boolean
  cilPred: Poskozeni
}

/** loď, která právě vypálila energetickou salvu na cíl; null = nevíme */
export function strelecEnergie(u: SimEvent, stav: SimState): ShipState | null {
  const cil = stav.ships.find(s => s.id === u.shipId)
  if (!cil) return null
  const mozni = stav.ships.filter(s => s.id !== cil.id && s.side !== cil.side && s.energyCooldown > 0)
  return mozni.find(s => u.text.startsWith(`${s.name}:`))
    ?? mozni.reduce<ShipState | null>((a, s) => (!a || s.energyCooldown > a.energyCooldown ? s : a), null)
}

export class SberacEnergie {
  private pred = new Map<number, Poskozeni>()

  zpracuj(udalosti: readonly SimEvent[], stav: SimState): SalvaEnergie[] {
    const ven: SalvaEnergie[] = []
    const znicene = new Set(udalosti.filter(u => u.kind === 'shipDestroyed').map(u => u.shipId))
    for (const u of udalosti) {
      if (u.kind !== 'energyHit') continue
      const s = strelecEnergie(u, stav)
      const c = stav.ships.find(x => x.id === u.shipId)
      if (!s || !c) continue
      const smer = Math.atan2(c.pos.y - s.pos.y, c.pos.x - s.pos.x)
      const bok = palebnyBok(s.heading, smer)
      const zivych = Math.max(s.subsystems.energyPort, s.subsystems.energyStbd)
      ven.push({
        strelec: portret(s), cil: portret(c), smer, bok,
        dalka: Math.hypot(c.pos.x - s.pos.x, c.pos.y - s.pos.y),
        zbrani: Math.max(1, Math.floor(SHIP_CLASSES[s.classId].energyMountsPerBroadside * zivych)),
        znicen: znicene.has(c.id), cilPred: this.pred.get(c.id) ?? poskozeniZeStavu(c),
      })
    }
    // stav před ranou stačí držet u lodí, které jsou nablízku něčímu ústí
    for (const s of stav.ships) if (!s.destroyed) this.pred.set(s.id, poskozeniZeStavu(s))
    return ven
  }
}
