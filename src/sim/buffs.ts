/**
 * Bonusy lodi: trvalý (veteránství, zkušenost posádky) a dočasný z události
 * v boji. Dočasný trvalý nemaže — odloží ho stranou a po vypršení platí dál.
 */
import type { ShipBuffs } from './types'

/** od tohoto času konce je bonus trvalý (zadává se 1e12) */
const PERMANENT = 1e11

export const lockBonusAt = (b: ShipBuffs, t: number): number =>
  Math.max(b.lockBase ?? 0, t < b.lockUntil ? b.lockBonus : 0)

export const repairBonusAt = (b: ShipBuffs, t: number): number =>
  Math.max(b.repairBase ?? 1, t < b.repairUntil ? b.repairBonus : 1)

export function giveLock(b: ShipBuffs, bonus: number, until: number): void {
  if (b.lockUntil >= PERMANENT) b.lockBase = b.lockBonus
  b.lockBonus = bonus
  b.lockUntil = until
}

export function giveRepair(b: ShipBuffs, bonus: number, until: number): void {
  if (b.repairUntil >= PERMANENT) b.repairBase = b.repairBonus
  b.repairBonus = bonus
  b.repairUntil = until
}
