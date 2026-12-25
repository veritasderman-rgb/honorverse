/** Rozestavení před bitvou: přesuny ve vlastním pásmu, formace a výzbroj. Čisté funkce. */
import { FORMACE_START, rozestrkej, vychoziVyzbroj } from './nova'
import { PASMO, VYSKA_HLADINY, VYZBROJ } from './data'
import { polomerSvazu } from './geometrie'
import { nahoda, smichej } from './nahoda'
import type { Formace, Hladina, StavBitvy, Strana, Svaz, Trida, Vec3 } from './typy'

export interface Rozestaveni { svaz: string; x: number; z: number; hladina: Hladina; formace?: Formace; celo?: Vec3; vyzbroj?: string }

/** Ořízne místo na pásmo strany (viz PASMO, soupeř zrcadlově). */
export function doPasma(strana: Strana, x: number, z: number): { x: number; z: number } {
  const k = strana === 'hrac' ? 1 : -1
  return { x: Math.max(-PASMO.x, Math.min(PASMO.x, x)), z: k * Math.max(PASMO.od, Math.min(PASMO.do, k * z)) }
}
/** Jde ještě přesouvat? Volná bitva před prvním kolem; mise mají místa daná, mění se jen výzbroj a formace. */
export const jdeRozestavit = (stav: StavBitvy) => stav.kolo === 1 && !stav.konec && !stav.mise

/** Použije přesuny obou stran. Neznámé svazy, cizí výzbroj a cokoli po prvním kole tiše vynechá; místo ořízne na pásmo. */
export function rozestav(stav: StavBitvy, presuny: Rozestaveni[]): StavBitvy {
  if (stav.kolo !== 1 || stav.konec) return stav
  const podle = new Map(presuny.map((p) => [p.svaz, p])), smim = jdeRozestavit(stav)
  return { ...stav, svazy: stav.svazy.map((s): Svaz => {
    const p = podle.get(s.id)
    if (!p) return s
    const n: Svaz = { ...s }
    if (p.formace) n.formace = p.formace
    if (p.vyzbroj && VYZBROJ[s.trida].some((v) => v.id === p.vyzbroj)) { n.vyzbroj = p.vyzbroj; delete n.zasoba }
    if (smim && s.prilet <= 1) {
      const m = doPasma(s.strana, p.x, p.z), h = (Math.max(-1, Math.min(1, Math.round(p.hladina))) || 0) as Hladina
      n.poloha = [m.x, h * VYSKA_HLADINY, m.z]; n.hladina = h
      if (p.celo) n.celo = p.celo
    }
    return n
  }) }
}

/** Které dva svazy téže strany stojí ve stejné hladině přes sebe. */
export function prekryv(stav: StavBitvy, strana: Strana): [string, string][] {
  const m = stav.svazy.filter((s) => s.strana === strana && s.prilet <= 1), ven: [string, string][] = []
  m.forEach((a, i) => { for (const b of m.slice(i + 1)) if (a.hladina === b.hladina && Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[2] - b.poloha[2]) < (polomerSvazu(a.trida, a.lode.length) + polomerSvazu(b.trida, b.lode.length)) * 0.7) ven.push([a.id, b.id]) })
  return ven
}

/** Štáb: vyrovnané rozestavení a pestrá výzbroj podle seedu, bez jakékoli znalosti soupeře. */
export function stabRozestavi(stav: StavBitvy, strana: Strana): Rozestaveni[] {
  const r = nahoda(smichej(stav.seed, strana === 'hrac' ? 61 : 67)), k = strana === 'hrac' ? 1 : -1, poradi: Partial<Record<Trida, number>> = {}
  const mista = stav.svazy.filter((s) => s.strana === strana && s.prilet <= 1).map((s) => {
    const p = poradi[s.trida] ?? 0
    poradi[s.trida] = p + 1
    const posun = Math.round((r() - 0.5) * 70), hloubka = Math.round((r() - 0.5) * 30)
    const m = doPasma(strana, s.poloha[0] + posun, s.poloha[2] + k * hloubka)
    return { ...s, poloha: [m.x, s.poloha[1], m.z] as Vec3, nova: vychoziVyzbroj(s.trida, p, r) }
  })
  return rozestrkej(mista).map((s) => ({ svaz: s.id, x: s.poloha[0], z: s.poloha[2], hladina: s.hladina, formace: FORMACE_START[s.trida], vyzbroj: s.nova }))
}
