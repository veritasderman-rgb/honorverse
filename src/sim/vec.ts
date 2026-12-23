import type { Vec2 } from './types'

export const vec = (x = 0, y = 0): Vec2 => ({ x, y })
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y })
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y
/**
 * Totéž co Math.hypot(x, y) ve V8, bit po bitu, jen bez jeho režie (volá se
 * statisíckrát za krok velké bitvy). Dělení větší složkou je kvůli shodě nutné.
 */
export function hypot2(x: number, y: number): number {
  const a = x < 0 ? -x : x
  const b = y < 0 ? -y : y
  if (a === Infinity || b === Infinity) return Infinity
  if (a !== a || b !== b) return NaN
  const max = a > b ? a : b
  if (max === 0) return 0
  const p = a / max
  const q = b / max
  return Math.sqrt(p * p + q * q) * max
}
export const len = (a: Vec2): number => hypot2(a.x, a.y)
export const dist = (a: Vec2, b: Vec2): number => hypot2(a.x - b.x, a.y - b.y)
/** dist(a, b) < r; vzdálené dvojice odbaví bez odmocniny (přepona není kratší než odvěsna) */
export const within = (a: Vec2, b: Vec2, r: number): boolean => {
  const dx = a.x - b.x
  if (dx >= r || -dx >= r) return false
  const dy = a.y - b.y
  if (dy >= r || -dy >= r) return false
  return hypot2(dx, dy) < r
}
export const norm = (a: Vec2): Vec2 => {
  const l = len(a)
  return l > 0 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 }
}
export const fromAngle = (rad: number, mag = 1): Vec2 => ({ x: Math.cos(rad) * mag, y: Math.sin(rad) * mag })
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x)
/** nejkratší úhlový rozdíl a-b v (-PI, PI] */
export const angleDiff = (a: number, b: number): number => {
  let d = (a - b) % (2 * Math.PI)
  if (d > Math.PI) d -= 2 * Math.PI
  if (d <= -Math.PI) d += 2 * Math.PI
  return d
}
/** omezí délku vektoru na max */
export const clampLen = (a: Vec2, max: number): Vec2 => {
  const l = len(a)
  return l > max ? scale(a, max / l) : a
}
