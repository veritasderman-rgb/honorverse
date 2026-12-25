/** Šestiúhelníková mřížka: osy q (doprava) a r (dolů doprava), směr 0 míří po +q. */
import type { BLod, Bod, Bok } from './typy'

export const SMERY = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const
export const vzdal = (a: { q: number; r: number }, b: { q: number; r: number }): number =>
  (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2
/** vzdálenost včetně výšky */
export const daleko = (a: Bod, b: Bod): number => vzdal(a, b) + Math.abs(a.l - b.l)
export const klic = (b: Bod): number => (b.q + 32) * 4096 + (b.r + 32) * 8 + (b.l + 1)
export const klic2 = (b: { q: number; r: number }): number => (b.q + 32) * 64 + b.r + 32
export const stejne = (a: Bod, b: Bod): boolean => a.q === b.q && a.r === b.r && a.l === b.l
/** plocha: x doprava, y k hráči; jednotka = rozteč středů */
export const plocha = (b: { q: number; r: number }): { x: number; y: number } => ({ x: b.q + b.r / 2, y: b.r * Math.sqrt(3) / 2 })
export const uhelSmeru = (s: number): number => s * Math.PI / 3

/** odchylka cíle od přídě, 0 (před přídí) až π (za zádí), se znaménkem: + = pravobok */
export function odchylka(lod: Pick<BLod, 'q' | 'r' | 'smer'>, k: { q: number; r: number }): number {
  const a = plocha(lod), b = plocha(k)
  let d = Math.atan2(b.y - a.y, b.x - a.x) - uhelSmeru(lod.smer)
  while (d > Math.PI) d -= 2 * Math.PI
  while (d <= -Math.PI) d += 2 * Math.PI
  return d
}
/** ze které strany lodi leží bod */
export function bokK(lod: Pick<BLod, 'q' | 'r' | 'smer'>, k: { q: number; r: number }): Bok {
  if (lod.q === k.q && lod.r === k.r) return 'pravy'
  const d = odchylka(lod, k), a = Math.abs(d)
  // hrana 45°: šestinové směry padají jednoznačně, 30° je ještě příď a 60° už bok
  return a < Math.PI / 4 ? 'prid' : a > 3 * Math.PI / 4 ? 'zad' : d > 0 ? 'pravy' : 'levy'
}
/** pole na přímce mezi dvěma body bez obou konců */
export function mezi(a: { q: number; r: number }, b: { q: number; r: number }): { q: number; r: number }[] {
  const n = vzdal(a, b), out: { q: number; r: number }[] = []
  for (let i = 1; i < n; i++) {
    const t = i / n, q = a.q + (b.q - a.q) * t + 1e-6, r = a.r + (b.r - a.r) * t + 2e-6, s = -q - r
    let x = Math.round(q), y = Math.round(r)
    const z = Math.round(s), dx = Math.abs(x - q), dy = Math.abs(y - r), dz = Math.abs(z - s)
    if (dx > dy && dx > dz) x = -y - z
    else if (dy > dz) y = -x - z
    out.push({ q: x, r: y })
  }
  return out
}
