/** Zapamatovaná poslední volba rozestavení a výzbroje. */
import type { Rozestaveni } from '../jadro'
import { najdiSestavu, overVlastni, ulozVlastni, type DataSestavy } from '../jadro/sestavy'
import type { StavBitvy } from '../jadro/typy'

/** ---- Poslední volba: kde kdo stál a s čím. Platí jen pro svaz téže třídy. ---- */
const KLIC = 'velkoadmiral-rozestaveni'
type Zapsano = Record<string, Omit<Rozestaveni, 'svaz'> & { trida: string }>
let pamet: Zapsano = {}

export function zapamatuj(stav: StavBitvy) {
  const z: Zapsano = { ...nacti() }
  for (const s of stav.svazy) {
    if (s.strana !== 'hrac' || s.prilet > 0) continue
    z[s.id] = { trida: s.trida, x: s.poloha[0], z: s.poloha[2], hladina: s.hladina, formace: s.formace, ...(s.vyzbroj ? { vyzbroj: s.vyzbroj } : {}) }
  }
  pamet = z
  try { localStorage.setItem(KLIC, JSON.stringify(z)) } catch { /* soukromé okno */ }
}
function nacti(): Zapsano {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KLIC) ?? 'null')
    return typeof x === 'object' && x !== null ? x as Zapsano : pamet
  } catch { return pamet }
}
export function zapamatovane(stav: StavBitvy): Rozestaveni[] {
  const z = nacti(), cislo = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
  return stav.svazy.flatMap((s) => {
    const v = z[s.id]
    if (s.strana !== 'hrac' || !v || v.trida !== s.trida || !cislo(v.x) || !cislo(v.z) || ![-1, 0, 1].includes(v.hladina)) return []
    return [{ svaz: s.id, x: v.x, z: v.z, hladina: v.hladina, formace: v.formace, vyzbroj: v.vyzbroj }]
  })
}

/** ---- Vlastní sestavy hráče: tři místa. ---- */
export const MIST_VLASTNICH = 3
const KLIC_SESTAV = 'velkoadmiral-sestavy'
interface Sestavy { vlastni: (DataSestavy | null)[]; posledni: string | null }
let pametSestav: Sestavy | null = null

export function nactiSestavy(): Sestavy {
  let x: Partial<Sestavy> | null = null
  try { x = JSON.parse(localStorage.getItem(KLIC_SESTAV) ?? 'null') as Partial<Sestavy> | null } catch { /* poškozené nebo zakázané úložiště */ }
  x ??= pametSestav
  return {
    vlastni: Array.from({ length: MIST_VLASTNICH }, (_, i) => overVlastni(x?.vlastni?.[i])),
    posledni: typeof x?.posledni === 'string' ? x.posledni : null,
  }
}
function ulozSestavy(x: Sestavy) {
  pametSestav = x
  try { localStorage.setItem(KLIC_SESTAV, JSON.stringify(x)) } catch { /* soukromé okno */ }
}
/** Hotová i vlastní sestava podle id. */
export const sestavaPodleId = (id: string) => najdiSestavu(id, nactiSestavy().vlastni.filter((v): v is DataSestavy => !!v))
export function zapamatujSestavu(posledni: string | null) { ulozSestavy({ ...nactiSestavy(), posledni }) }
export function ulozDoMista(stav: StavBitvy, misto: number) {
  const x = nactiSestavy()
  x.vlastni[misto] = ulozVlastni(stav, 'hrac', `Vlastní ${misto + 1}`, `vlastni-${misto + 1}`)
  ulozSestavy(x)
}
