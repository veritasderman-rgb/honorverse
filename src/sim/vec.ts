import type { Vec2 } from './types'

export const vec = (x = 0, y = 0): Vec2 => ({ x, y })
/** výška bodu nebo složka vektoru; rovinné vektory ji nemají */
export const zOf = (a: Vec2): number => a.z ?? 0
/** vektor s výškou; nulová se nezapisuje, ať rovinná bitva zůstane rovinná */
export const vec3 = (x: number, y: number, z: number): Vec2 => (z === 0 ? { x, y } : { x, y, z })
export const add = (a: Vec2, b: Vec2): Vec2 =>
  a.z === undefined && b.z === undefined
    ? { x: a.x + b.x, y: a.y + b.y } : vec3(a.x + b.x, a.y + b.y, zOf(a) + zOf(b))
export const sub = (a: Vec2, b: Vec2): Vec2 =>
  a.z === undefined && b.z === undefined
    ? { x: a.x - b.x, y: a.y - b.y } : vec3(a.x - b.x, a.y - b.y, zOf(a) - zOf(b))
export const scale = (a: Vec2, k: number): Vec2 =>
  a.z === undefined ? { x: a.x * k, y: a.y * k } : vec3(a.x * k, a.y * k, a.z * k)
export const dot = (a: Vec2, b: Vec2): number =>
  a.z === undefined || b.z === undefined ? a.x * b.x + a.y * b.y : a.x * b.x + a.y * b.y + a.z * b.z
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
export const len = (a: Vec2): number =>
  a.z === undefined ? hypot2(a.x, a.y) : hypot2(hypot2(a.x, a.y), a.z)
export const dist = (a: Vec2, b: Vec2): number => {
  const d = hypot2(a.x - b.x, a.y - b.y)
  return a.z === undefined && b.z === undefined ? d : hypot2(d, zOf(a) - zOf(b))
}
/** dist(a, b) < r; vzdálené dvojice odbaví bez odmocniny (přepona není kratší než odvěsna) */
export const within = (a: Vec2, b: Vec2, r: number): boolean => {
  const dx = a.x - b.x
  if (dx >= r || -dx >= r) return false
  const dy = a.y - b.y
  if (dy >= r || -dy >= r) return false
  return a.z === undefined && b.z === undefined ? hypot2(dx, dy) < r : dist(a, b) < r
}
export const norm = (a: Vec2): Vec2 => {
  const l = len(a)
  if (!(l > 0)) return { x: 0, y: 0 }
  return a.z === undefined ? { x: a.x / l, y: a.y / l } : vec3(a.x / l, a.y / l, a.z / l)
}
export const fromAngle = (rad: number, mag = 1): Vec2 => ({ x: Math.cos(rad) * mag, y: Math.sin(rad) * mag })
/** směr přídě: kurz v rovině a stoupání (rad) */
export const fromDir = (rad: number, pitch: number, mag = 1): Vec2 =>
  pitch === 0 ? fromAngle(rad, mag)
    : vec3(Math.cos(rad) * Math.cos(pitch) * mag, Math.sin(rad) * Math.cos(pitch) * mag, Math.sin(pitch) * mag)
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x)
/** stoupání vektoru nad rovinu (rad) */
export const pitchOf = (a: Vec2): number => (a.z === undefined ? 0 : Math.atan2(a.z, hypot2(a.x, a.y)))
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
