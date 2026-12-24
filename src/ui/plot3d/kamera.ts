/**
 * 3D mapa bitvy — kamera. ČISTÝ modul: stejnou projekci používá plátno, výběr
 * lodí i vrstva s 3D modely. Svět: x doprava, y nahoru, z výška nad rovinou (km).
 * Pohled přesně shora je rovnoběžný a dává na chlup totéž co dřívější plochá
 * mapa; perspektiva přibývá s náklonem.
 */
import { vec3, zOf } from '../../sim/vec'
import type { Vec2 } from '../../sim/types'

export type Bod3 = readonly [number, number, number]

export interface Pohled {
  /** otočení kolem svislice (rad); 0 = sever nahoře */
  yaw: number
  /** náklon od pohledu shora (rad); 0 = přesně shora */
  naklon: number
}

export const SHORA: Pohled = { yaw: 0, naklon: 0 }
/** výchozí šikmý pohled */
export const SIKMO: Pohled = { yaw: -0.45, naklon: 1.02 }
/** skoro z boku; dál už by rovina splynula v čáru */
export const NAKLON_MAX = 1.36
/** pod tímhle náklonem se pohled dorovná přesně shora */
export const NAKLON_NULA = 0.06

/** svislý zorný úhel plné perspektivy (rad) */
const FOV = 0.7
/** kolikrát dál než střed mapy se ještě kreslí (za obzorem není nic) */
const DAL = 9
const BLIZ = 0.06

export interface Kamera {
  c: Bod3
  kmPerPx: number
  w: number
  h: number
  vpravo: Bod3
  nahoru: Bod3
  /** od středu mapy k hráči */
  kHraci: Bod3
  /** převrácená vzdálenost kamery od středu (1/km); 0 = rovnoběžně */
  k: number
}

export interface Prumet {
  x: number
  y: number
  /** px na km v místě bodu; 0 = za kamerou */
  m: number
}

const hladce = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export const jeShora = (p: Pohled): boolean => p.yaw === 0 && p.naklon === 0

export function kamera(stred: Vec2, kmPerPx: number, p: Pohled, w: number, h: number): Kamera {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw)
  const cn = Math.cos(p.naklon), sn = Math.sin(p.naklon)
  const ohnisko = h / 2 / Math.tan(FOV / 2)
  return {
    c: [stred.x, stred.y, zOf(stred)], kmPerPx, w, h,
    vpravo: [cy, sy, 0],
    nahoru: [-sy * cn, cy * cn, sn],
    kHraci: [sy * sn, -cy * sn, cn],
    k: hladce(0, 0.45, p.naklon) / (ohnisko * kmPerPx),
  }
}

const skal = (a: Bod3, x: number, y: number, z: number): number => a[0] * x + a[1] * y + a[2] * z

/** svět → obrazovka */
export function promitni(k: Kamera, p: Vec2): Prumet {
  const x = p.x - k.c[0], y = p.y - k.c[1], z = zOf(p) - k.c[2]
  const dal = 1 - skal(k.kHraci, x, y, z) * k.k
  if (dal < BLIZ) return { x: -1e5, y: -1e5, m: 0 }
  const s = k.kmPerPx * dal
  return { x: k.w / 2 + skal(k.vpravo, x, y, z) / s, y: k.h / 2 - skal(k.nahoru, x, y, z) / s, m: 1 / s }
}

/** směr nebo rychlost, jak je vidět na obrazovce (x doprava, y NAHORU, bez měřítka) */
export const smerObrazu = (k: Kamera, v: Vec2): Vec2 =>
  ({ x: skal(k.vpravo, v.x, v.y, zOf(v)), y: skal(k.nahoru, v.x, v.y, zOf(v)) })

/**
 * Obrazovka → bod ve vodorovné rovině o výšce `z`. Paprsek nad obzor rovinu
 * mine: vrátí se nejvzdálenější bod, který ještě dává smysl.
 */
export function naRovinu(k: Kamera, sx: number, sy: number, z = 0): Vec2 {
  const a = (sx - k.w / 2) * k.kmPerPx
  const b = (k.h / 2 - sy) * k.kmPerPx
  const jm = k.kHraci[2] - k.nahoru[2] * b * k.k
  // u = o kolik blíž k hráči než střed mapy paprsek rovinu protne
  let u = jm > 1e-9 ? (z - k.c[2] - k.nahoru[2] * b) / jm : -Infinity
  if (k.k > 0) u = Math.max((1 - DAL) / k.k, Math.min((1 - BLIZ) / k.k, u))
  const r = 1 - u * k.k
  return vec3(
    k.c[0] + k.vpravo[0] * a * r + k.nahoru[0] * b * r + k.kHraci[0] * u,
    k.c[1] + k.vpravo[1] * a * r + k.nahoru[1] * b * r + k.kHraci[1] * u,
    z)
}

/** výška, ve které svislice nad bodem protne řádek obrazovky `sy` (tažení kurzu) */
export function vyskaNaRadku(k: Kamera, bod: Vec2, sy: number): number {
  const x = bod.x - k.c[0], y = bod.y - k.c[1]
  const b = (k.h / 2 - sy) * k.kmPerPx
  const n0 = skal(k.nahoru, x, y, -k.c[2])
  const h0 = skal(k.kHraci, x, y, -k.c[2])
  const jm = k.nahoru[2] + b * k.kHraci[2] * k.k
  return jm > 0.05 ? (b * (1 - h0 * k.k) - n0) / jm : 0
}

/** úsečka oříznutá o část za kamerou; null = není vidět nic */
export function usecka(k: Kamera, a: Vec2, b: Vec2): [Prumet, Prumet] | null {
  const dal = (p: Vec2): number =>
    1 - skal(k.kHraci, p.x - k.c[0], p.y - k.c[1], zOf(p) - k.c[2]) * k.k
  const da = dal(a), db = dal(b), mez = BLIZ * 1.01
  if (da < mez && db < mez) return null
  const rez = (p: Vec2, q: Vec2, dp: number, dq: number): Vec2 => {
    const t = (mez - dp) / (dq - dp)
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: zOf(p) + (zOf(q) - zOf(p)) * t }
  }
  return [promitni(k, da < mez ? rez(a, b, da, db) : a), promitni(k, db < mez ? rez(b, a, db, da) : b)]
}

/** posun středu, po kterém se obraz pohne o dx, dy pixelů (po rovině) */
export function posunStredu(k: Kamera, dx: number, dy: number): Vec2 {
  const cn = Math.max(0.3, k.kHraci[2])
  // směr „nahoru" po rovině: kolmice na `vpravo`
  return {
    x: (-dx * k.vpravo[0] - dy * k.vpravo[1] / cn) * k.kmPerPx,
    y: (-dx * k.vpravo[1] + dy * k.vpravo[0] / cn) * k.kmPerPx,
  }
}

/** natočení a náklon tažením o dx, dy pixelů */
export function natoc(p: Pohled, dx: number, dy: number): Pohled {
  const naklon = Math.min(NAKLON_MAX, Math.max(0, p.naklon - dy * 0.006))
  const yaw = p.yaw - dx * 0.006
  return { yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), naklon }
}

/** plynulé dojíždění k cíli kratší stranou; `jede` = ještě není na místě */
export function dojed(ted: Pohled, cil: Pohled, dt: number): { p: Pohled; jede: boolean } {
  const u = 1 - Math.exp(-dt * 9)
  const dy = Math.atan2(Math.sin(cil.yaw - ted.yaw), Math.cos(cil.yaw - ted.yaw))
  const dn = cil.naklon - ted.naklon
  if (Math.abs(dy) < 0.004 && Math.abs(dn) < 0.004) return { p: { ...cil }, jede: false }
  return { p: { yaw: ted.yaw + dy * u, naklon: ted.naklon + dn * u }, jede: true }
}

/** uložený pohled; cokoli podezřelého = pohled shora */
export function zUlozeneho(s: string | null): Pohled {
  try {
    const o = JSON.parse(s ?? '') as Partial<Pohled>
    if (Number.isFinite(o.yaw) && Number.isFinite(o.naklon) && o.naklon! >= 0 && o.naklon! <= NAKLON_MAX) {
      return { yaw: o.yaw!, naklon: o.naklon! }
    }
  } catch { /* nic uloženého */ }
  return { ...SHORA }
}
