/**
 * Výchozí postoj flotily před misí (B2). Funkci aplikujPostoj dodá simulace
 * (src/sim); do té doby tu stojí zástupce, který scénář nemění, a ovládání je
 * schované za příznakem.
 */
import type { Scenario } from '../../sim/types'

export type Postoj = 'beze' | 'utocny' | 'obranny' | 'skryty'
export const POSTOJE: readonly Postoj[] = ['beze', 'utocny', 'obranny', 'skryty']

/** ZÁSTUPCE — nahradit importem z src/sim a POSTOJE_ZAPNUTE přepnout na true */
export function aplikujPostoj(scenario: Scenario, _postoj: Postoj): Scenario {
  return scenario
}

export const POSTOJE_ZAPNUTE = false

/** ovládání ukázat? (localStorage 'wob-postoj-ui' = '1' pro zkoušení) */
export function postojeViditelne(): boolean {
  if (POSTOJE_ZAPNUTE) return true
  try { return localStorage.getItem('wob-postoj-ui') === '1' } catch { return false }
}
