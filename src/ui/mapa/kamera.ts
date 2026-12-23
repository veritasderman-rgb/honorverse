/**
 * Hvězdná mapa — kamera. ČISTÝ modul: stejnou projekci používá SVG varianta,
 * popisky i three.js, takže se při přechodu z plochy do 3D nic nepohne.
 * Svět: x doprava, y nahoru, z k hráči; mapa 1000×600 má střed v počátku.
 */
export type Bod = readonly [number, number, number]

export interface Pohled {
  /** cíl, na který se kamera dívá */
  x: number
  y: number
  z: number
  /** vzdálenost od cíle */
  d: number
  /** otočení kolem svislé osy a sklon nad rovinou (rad) */
  yaw: number
  sklon: number
}

/** plocha obrazovky a její okraje zakryté panely (px) */
export interface Platno { w: number; h: number; l: number; r: number; t: number; b: number }

export interface Prumet { x: number; y: number; /** px na jednotku světa; ≤ 0 = za kamerou */ m: number }

/** svislý zorný úhel (stupně) */
export const FOV = 38
export const SKLON = 0.84

export const ohnisko = (h: number): number => h / 2 / Math.tan(FOV * Math.PI / 360)

/** střed volné plochy vůči středu obrazovky */
export const posun = (p: Platno): { x: number; y: number } => ({ x: (p.l - p.r) / 2, y: (p.t - p.b) / 2 })

/** poloha kamery ve světě */
export function oko(v: Pohled): Bod {
  const c = Math.cos(v.sklon)
  return [v.x + v.d * Math.sin(v.yaw) * c, v.y + v.d * Math.sin(v.sklon), v.z + v.d * Math.cos(v.yaw) * c]
}

/** bod světa → obrazovka */
export function promitni(v: Pohled, p: Platno, [bx, by, bz]: Bod): Prumet {
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), ss = Math.sin(v.sklon), cs = Math.cos(v.sklon)
  const x = bx - v.x, y = by - v.y, z = bz - v.z
  const vpravo = x * cy - z * sy
  const kHraci = x * sy + z * cy
  const nahoru = y * cs - kHraci * ss
  const hloubka = v.d - (kHraci * cs + y * ss)
  if (hloubka < 1) return { x: -1e4, y: -1e4, m: 0 }
  const m = ohnisko(p.h) / hloubka
  const s = posun(p)
  return { x: p.w / 2 + s.x + vpravo * m, y: p.h / 2 + s.y - nahoru * m, m }
}

/** posune cíl po vodorovné rovině tak, aby se obraz pohnul o dx, dy pixelů */
export function posunPohled(v: Pohled, p: Platno, dx: number, dy: number): Pohled {
  const k = v.d / ohnisko(p.h)
  const a = -dx * k, b = -dy * k / Math.sin(v.sklon)
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw)
  return { ...v, x: v.x + a * cy + b * sy, z: v.z - a * sy + b * cy }
}

const MEZE = { x: 560, z: 380, dMin: 190, dMax: 2600 }
const mezi = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))

/** drží kameru nad sektorem a v rozumné výšce */
export const omez = (v: Pohled): Pohled => ({
  ...v, x: mezi(v.x, -MEZE.x, MEZE.x), z: mezi(v.z, -MEZE.z, MEZE.z), d: mezi(v.d, MEZE.dMin, MEZE.dMax),
})

/** přiblížení k bodu obrazovky (kolečko, dva prsty): bod pod prstem zůstane na místě */
export function priblizK(v: Pohled, p: Platno, k: number, sx: number, sy: number): Pohled {
  const d = mezi(v.d / k, MEZE.dMin, MEZE.dMax)
  const skutecne = v.d / d
  const s = posun(p)
  const ox = sx - p.w / 2 - s.x, oy = sy - p.h / 2 - s.y
  return posunPohled({ ...v, d }, p, ox * (1 - skutecne), oy * (1 - skutecne))
}

/**
 * Pohled, do jehož volné plochy se vejdou všechny body. `rozestup` = nejmenší
 * vzdálenost sousedů v px: když by se cíle slily pod prst, kamera zůstane blíž
 * a vycentruje `hlavni` (zbytek dějství je na dotažení prstem).
 */
export function ramuj(body: readonly Bod[], p: Platno, hlavni?: Bod, rozestup = 0): Pohled {
  let v: Pohled = { x: 0, y: 0, z: 0, d: 900, yaw: 0, sklon: SKLON }
  if (body.length === 0) return v
  v.y = body.reduce((a, b) => a + b[1], 0) / body.length
  const okraj = Math.min(60, p.w * 0.075)
  const sirka = Math.max(60, p.w - p.l - p.r - 2 * okraj)
  const vyska = Math.max(60, p.h - p.t - p.b - 2 * okraj)
  for (let i = 0; i < 24; i++) {
    const q = body.map(b => promitni(v, p, b)).filter(a => a.m > 0)
    if (q.length === 0) { v.d *= 1.5; continue }
    const xs = q.map(a => a.x), ys = q.map(a => a.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const s = posun(p)
    v = posunPohled(v, p, p.w / 2 + s.x - (x0 + x1) / 2, p.h / 2 + s.y - (y0 + y1) / 2)
    const k = Math.max((x1 - x0) / sirka, (y1 - y0) / vyska)
    v.d = mezi(v.d * Math.max(0.5, Math.min(2, k)), 420, MEZE.dMax)
  }
  if (rozestup > 0 && hlavni) {
    const q = body.map(b => promitni(v, p, b))
    let nej = Infinity
    for (let i = 0; i < q.length; i++) {
      for (let j = i + 1; j < q.length; j++) nej = Math.min(nej, Math.hypot(q[i].x - q[j].x, q[i].y - q[j].y))
    }
    if (nej < rozestup) {
      v.d = Math.max(MEZE.dMin, v.d * nej / rozestup)
      const s = posun(p)
      const h = promitni(v, p, hlavni)
      const blizko = posunPohled(v, p, p.w / 2 + s.x - h.x, p.h / 2 + s.y - h.y)
      // hlavní uzel musí být vidět, ale okolí zabere víc, když není přesně uprostřed
      v = { ...blizko, x: blizko.x * 0.9 + v.x * 0.1, z: blizko.z * 0.9 + v.z * 0.1 }
    }
  }
  return omez(v)
}

/** plynulé dojíždění; vrací true, dokud je co dojíždět */
export function dojed(ted: Pohled, cil: Pohled, dt: number, rychlost = 4.2): { v: Pohled; jede: boolean } {
  const u = 1 - Math.exp(-dt * rychlost)
  const klic = ['x', 'y', 'z', 'd', 'yaw', 'sklon'] as const
  const v = { ...ted }
  let zbyva = 0
  for (const k of klic) {
    v[k] = ted[k] + (cil[k] - ted[k]) * u
    zbyva = Math.max(zbyva, Math.abs(cil[k] - v[k]) / (k === 'yaw' || k === 'sklon' ? 0.001 : 0.25))
  }
  return zbyva < 1 ? { v: { ...cil }, jede: false } : { v, jede: true }
}
