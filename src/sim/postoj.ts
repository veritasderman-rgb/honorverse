/**
 * Postoj flotily hráče před bitvou: čistá úprava vstupních hodnot scénáře.
 * Výkon bočních štítů se řídí tahem (sidewallPowerFactor): nižší tah = silnější
 * boční štíty. 'vychozi' nemění nic.
 */
import type { Scenario } from './types'
import { SHIP_CLASSES } from '../data/defs'

export type Postoj = 'vychozi' | 'utocny' | 'obranny' | 'skryty'

export const POSTOJE: readonly Postoj[] = ['vychozi', 'utocny', 'obranny', 'skryty']

/** klíče textů do slovníku (ui/texty/manevry.ts) */
export const postojKlic = (p: Postoj): { nazev: string; popis: string } =>
  ({ nazev: `manevry.postoj.${p}`, popis: `manevry.postoj.${p}.popis` })

/** vrátí klon scénáře s postojem u lodí, které hráč ovládá */
export function aplikujPostoj(scenario: Scenario, postoj: Postoj): Scenario {
  const out = structuredClone(scenario)
  if (postoj === 'vychozi') return out
  for (const s of out.ships) {
    if (s.side !== 'player' || (s.doctrine ?? 'player') !== 'player') continue
    const def = SHIP_CLASSES[s.classId]
    if (!def) continue
    const salvo = Math.max(1, def.tubesPerBroadside)
    const fire = (mode: 'hold' | 'nearest'): void => {
      s.fireControl = {
        salvoSize: salvo, ...s.fireControl,
        mode, targetId: null, driveMode: 'auto', engaged: false,
      }
    }
    // studený klín (mise) postoj nepřebíjí
    const cold = (s.wedgeSpinUp ?? 0) > 0
    if (postoj === 'utocny') {
      s.throttle = 1
      s.activeSensors = true
      if (!cold) s.wedgeOn = true
      fire('nearest')
    } else if (postoj === 'obranny') {
      s.throttle = 0.4 // boční štíty 120 %
      s.activeSensors = false
      if (!cold) s.wedgeOn = true
      s.repairFocus = 'defense'
      s.decoyActive = (s.decoys ?? def.decoyCount) > 0
      fire('hold')
    } else {
      s.throttle = 0.4
      s.activeSensors = false
      s.wedgeOn = false
      fire('hold')
    }
  }
  return out
}
