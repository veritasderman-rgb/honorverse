/** Rysy lodí: skutek, účinek, stín. Čísla počítá jádro (UCINKY_RYSU v src/jadro/data.ts); věty tady s nimi musí sedět. */
import { TEXTY_RYSU } from './texty'
import type { Rys } from './typy'

export const MAX_RYSU = 2
/** Kolik různých rysů smí najednou pomáhat jednomu svazu. */
export const MAX_NA_SVAZ = 3
/** Skutky v číslech. */
export const SKUTKY = { lovkyne: 8, trup: 0.3, pohrbena: 2, pruletu: 3, sestreleno: 40, jizev: 4, bezJizvy: 4, sester: 2 }
export const UCINKY: Record<string, string> = {
  sama: 'Morálka svazu klesá o 8 % pomaleji.', lovkyne: 'Svaz pálí o 6 % silněji.', stitkonvoje: 'Trupy svazu vydrží o 6 % víc.', pohrbena: 'Slabou stranou projde o 7 % míň ran.',
  proklouzla: 'Svaz doletí o 6 % dál.', srazilavlajku: 'Svaz pálí o 5 % silněji.', destnik: 'Svaz sestřelí o 8 % víc torpéd.', sesivana: 'Trupy svazu vydrží o 7 % víc.',
  nedotknutelna: 'Slabou stranou projde o 6 % míň ran.', sestry: 'Morálka svazu klesá o 5 % pomaleji a svaz pálí o 3 % silněji.',
}
const STINY: Record<string, string> = {
  lovkyne: 'Morálka klesá o 4 % rychleji.', pohrbena: 'Doletí o 3 % blíž.', srazilavlajku: 'Trupy vydrží o 3 % míň.', sesivana: 'Otáčí se o 5 % pomaleji.', nedotknutelna: 'Morálka klesá o 4 % rychleji.',
}
export const RYSY = Object.keys(UCINKY)
/** Zděděný rys má za id `:pul` a účinkuje napůl. */
export const PUL = ':pul'
export const zaklad = (id: string) => (id.endsWith(PUL) ? id.slice(0, -PUL.length) : id)
/** Rys do karty lodi; null = neznámé id. */
export function rys(id: string): (Rys & { pul: boolean }) | null {
  const z = zaklad(id), pul = z !== id, t = (TEXTY_RYSU as Record<string, { jmeno: string; zaCo: string; stin?: string }>)[z]
  if (!Object.hasOwn(UCINKY, z)) return null
  const stin = [t?.stin, STINY[z]].filter(Boolean).join(' ')
  return { id, jmeno: t?.jmeno ?? z, zaCo: t?.zaCo ?? '', ucinek: UCINKY[z] + (pul ? ' Zděděný rys: jen napůl.' : ''), ...(stin ? { stin } : {}), pul }
}
