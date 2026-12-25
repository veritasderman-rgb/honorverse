/** Jak těleso vypadá: podle jména skutečné, jinak vymyšlené, ale pořád stejné. Bez three.js, čte to mapa i zadání střetu (system/stret.ts), aby bitva měla totéž nebe. */
import type { StavSystemu, Teleso } from '../../system/typy'
import type { DruhVzhledu } from './telesa'

export const bezHacku = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const MESICE: [RegExp, string][] = [[/titan/, 'titan'], [/\bio\b/, 'io'], [/europa/, 'europa'], [/gan[iy]m/, 'ganymed'], [/[ck]al+ist/, 'callisto'], [/phob|fob/, 'phobos'], [/deim/, 'deimos'], [/encel/, 'enceladus'], [/rhea/, 'rhea'], [/[ij]apet/, 'iapetus'], [/mimas/, 'mimas'], [/tet?hy/, 'tethys'], [/dione/, 'dione'], [/^mesic|luna/, 'mesic']]
const PEVNE: DruhVzhledu[] = ['ledovy', 'poustni', 'oceansky', 'lavovy', 'mrtvy']
const haz = (s: string) => { let h = 7; for (const z of s) h = (Math.imul(h, 31) + z.charCodeAt(0)) >>> 0; return h }
/** Systém typu mlhovina. V id jsou za dvojtečkou i cíle Majáků, proto nestačí hledat slovo. */
export const jeMlhovina = (id: string) => id.split(':')[1] === 'mlhovina'
export type DruhHvezdy = 'zlute' | 'cerveny' | 'bile' | 'dvojhvezda'
/** Hvězdy vymyšlených systémů mají různou barvu: průvodce dvojhvězdy a vyhaslé hvězdy jsou červené, zbytek podle jména a semínka. */
function hvezda(t: Teleso, j: string, id: string, gen: boolean): DruhHvezdy {
  if (/dvoj/.test(j)) return 'dvojhvezda'
  if (/trpas|cerven/.test(j)) return 'cerveny'
  if (/bil/.test(j)) return 'bile'
  if (!gen) return 'zlute'
  if (t.id === 'slunce-b' || t.polomer < 1 || /pohasn|uhlik|doutnak/.test(j)) return 'cerveny'
  if (/vanice|zarovka/.test(j)) return 'bile'
  const h = haz(id) % 10; return h < 2 && t.id !== 'slunce-a' ? 'cerveny' : h < 5 ? 'bile' : 'zlute'
}
/** Podle jména skutečné těleso, jinak vymyšlené, ale pořád stejné. */
export function vzhled(t: Teleso, s: Pick<StavSystemu, 'telesa' | 'seed'> & { id?: string }): [DruhVzhledu, string] {
  const j = bezHacku(t.jmeno), id = `${s.seed}-${t.id}`
  if (t.druh === 'slunce') return ['slunce', hvezda(t, j, id, !!s.id?.startsWith('gen:'))]
  if (t.druh === 'pas') return [s.telesa.some((p) => p.druh === 'planeta' && Math.hypot(p.poloha[0] - t.poloha[0], p.poloha[1] - t.poloha[1], p.poloha[2] - t.poloha[2]) < p.polomer) ? 'prstenec' : 'pas', id]
  if (t.druh === 'mesic') return ['mesic', MESICE.find(([r]) => r.test(j))?.[1] ?? id]
  for (const [r, d] of [[/saturn/, 'saturn'], [/jupiter/, 'jupiter'], [/mars/, 'mars'], [/^zeme|\bzeme$/, 'zeme']] as [RegExp, DruhVzhledu][]) if (r.test(j)) return [d, id]
  // plynný obr je velký a jen on; menší planety jsou pevné
  if (t.id === 'obr' || t.polomer >= 2.5) return ['plynny', id]
  return [PEVNE[haz(id) % PEVNE.length], id]
}
