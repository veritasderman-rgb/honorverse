import type { Vec3 } from '../jadro/typy'
export const plus = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const krat = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const skal = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// sqrt místo hypot: na mapě nic nepřeteče a je to několikrát rychlejší
export const delka = (a: Vec3) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
export const vzdal = (a: Vec3, b: Vec3) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z) }
export const smer = (a: Vec3, jinak: Vec3 = [1, 0, 0]): Vec3 => { const d = delka(a); return d > 1e-9 ? krat(a, 1 / d) : jinak }
export const nejvys = (a: Vec3, m: number): Vec3 => { const d = delka(a); return d > m ? krat(a, m / d) : a }
/** Nejkratší vzdálenost bodu c od úsečky a–b a kde na ní leží (0..1). */
export function odUsecky(c: Vec3, a: Vec3, b: Vec3): { d: number; k: number } {
  const u = minus(b, a), l = skal(u, u), k = l > 1e-12 ? Math.max(0, Math.min(1, skal(minus(c, a), u) / l)) : 0
  return { d: vzdal(c, plus(a, u, k)), k }
}
/** Dva body letí rovně po dobu T: kdy a na jakou dálku si budou nejblíž. */
export function nejbliz(p: Vec3, v: Vec3, T: number): { t: number; d: number } {
  const vv = skal(v, v), t = vv > 1e-12 ? Math.max(0, Math.min(T, -skal(p, v) / vv)) : 0
  return { t, d: delka(plus(p, v, t)) }
}
