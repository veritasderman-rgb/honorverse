/** Trvalý postup v prohlížeči. Poškozený zápis se tváří, že neexistuje. */
import { novyPostup, zkontrolujPostup } from './postup'
import type { Postup } from './typy'

export const KLIC_POSTUPU = 'velkoadmiral-postup-1'
let pamet: Postup | null = null
export function nactiPostup(): Postup {
  if (pamet) return pamet
  try { return zkontrolujPostup(JSON.parse(globalThis.localStorage?.getItem(KLIC_POSTUPU) ?? 'null')) } catch { return novyPostup() }
}
/** V soukromém okně vydrží aspoň do zavření stránky. */
export function ulozPostup(p: Postup): void {
  try { globalThis.localStorage.setItem(KLIC_POSTUPU, JSON.stringify(p)); pamet = null } catch { pamet = p }
}
