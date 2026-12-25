/** Poloha soustav Pomezí v prostoru a meze kamery. Čistý modul. */
import type { Bod, Pohled } from '../mapa/kamera'
import type { Soustava, StavPomezi } from '../../pomezi/typy'

export function hash(k: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x01000193)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
/** sektor není placka: soustavy leží až 75 jednotek nad rovinou i pod ní */
export const polohaSoustavy = (s: Pick<StavPomezi, 'seed'>) => (x: Soustava): Bod =>
  [(x.x - 500) * 1.15, (hash(`${s.seed}v${x.id}`) - 0.5) * 150, (x.y - 310) * 1.15]

const mezi = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
export const D_MIN = 34
export const D_MAX = 1700
export const omezPohled = (v: Pohled): Pohled => ({
  ...v, x: mezi(v.x, -620, 620), z: mezi(v.z, -430, 430), d: mezi(v.d, D_MIN, D_MAX), sklon: mezi(v.sklon, 0.12, 1.5),
})
