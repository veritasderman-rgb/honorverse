/**
 * Náhoda pro obraz boje. Před každou událostí se nasadí semínkem z ní samé, takže opakované přehrání kola
 * vybere stejné lodě, stejné úlomky i stejné směry.
 */
let s = 1
export function nahoda(): number {
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Zamíchá čísla a texty do 32bitového semínka. */
export function otisk(...x: (string | number)[]): number {
  let h = 2166136261
  for (const a of x) {
    if (typeof a === 'string') for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a.charCodeAt(i), 16777619)
    else { h = Math.imul(h ^ ((a * 1000) | 0), 16777619); h ^= h >>> 13 }
  }
  return h | 0
}
export function nasej(k: number) { s = k | 0 }
export const semeno = () => s
/** Náhodný jednotkový směr. */
export function nahodnySmer<V extends { set(x: number, y: number, z: number): V }>(v: V): V { const u = nahoda() * 6.2831853, y = nahoda() * 2 - 1, q = Math.sqrt(1 - y * y); return v.set(Math.cos(u) * q, y, Math.sin(u) * q) }
