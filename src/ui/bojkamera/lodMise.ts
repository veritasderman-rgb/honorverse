/** Hangár — kterou loď a v jakém stavu ukázat. ČISTÝ modul. */
import { SHIP_CLASSES } from '../../data/defs'
import type { Scenario, Side } from '../../sim/types'
import { MODELY } from './pravidla'
import type { StavLodi } from './poskozeni'

type ShipSpec = Scenario['ships'][number]

/** třídy, na kterých hráč nevelí ani když patří jeho straně */
const CIVILNI = new Set(['MERCH', 'STN', 'PLT', 'PRB', 'DB'])

/** loď hráče: první válečná loď jeho strany ve scénáři */
export function lodMise(sc: Pick<Scenario, 'ships'>): ShipSpec | null {
  const nase = sc.ships.filter(s => s.side === 'player' && s.classId in MODELY)
  return nase.find(s => !CIVILNI.has(SHIP_CLASSES[s.classId].hullCode)) ?? nase[0] ?? null
}

/** stav, jaký lodi při startu mise nastaví spawnShip (chybějící údaj = nepoškozeno) */
export function stavZeScenare(s: Pick<ShipSpec, 'classId' | 'hull' | 'subsystems'>): StavLodi {
  return {
    classId: s.classId,
    hull: s.hull ?? SHIP_CLASSES[s.classId].hullPoints,
    subsystems: {
      impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1, tubesStbd: 1,
      energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1, ...s.subsystems,
    },
  }
}

/** čí je loď třídy, když to neříká situace (karta třídy) */
export function stranaTridy(classId: string): Side {
  if (/^(merch|station|disp)-/.test(classId)) return classId === 'merch-qship' ? 'enemy' : 'neutral'
  return ['dd-vichr', 'cl-sokol', 'ca-bastion', 'bc-praporec', 'dn-vladar'].includes(classId) ? 'player' : 'enemy'
}
