/**
 * Místa lodí ve formaci. Sdílí je lodě, plánovací vrstva (obrys) i efekty.
 * Osy svazu: −z = čelo, +y = nahoru, +x = vpravo. Index lodi je stálý, `pocet` je původní počet lodí svazu
 * (včetně zničených), takže po ztrátě zůstane díra a nikdo neskáče. Loď 0 je vlajková a stojí uprostřed.
 */
import type { Formace, Vec3 } from '../../jadro/typy'

const cache = new Map<string, Float32Array>()
const polomery = new WeakMap<Float32Array, number>()
const ZLATY = Math.PI * (3 - Math.sqrt(5))

/** Deterministický šum 0..1 podle dvou celých čísel. */
export function sum(i: number, k: number): number {
  let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function stena(p: Float32Array, n: number, d: number) {
  // šestiúhelníková mříž seřazená od středu: terč o něco širší než vyšší, téměř bez hloubky
  const mrize: [number, number, number][] = []
  const m = Math.ceil(Math.sqrt(n)) + 3
  for (let r = -m; r <= m; r++) for (let q = -m; q <= m; q++) {
    const x = (q + (r & 1) * 0.5) * d, y = r * d * 0.866
    mrize.push([x, y, Math.hypot(x / 1.22, y) + Math.atan2(y, x) * 1e-3])
  }
  mrize.sort((a, b) => a[2] - b[2])
  for (let i = 0; i < n; i++) {
    const [x, y, v] = mrize[i]
    p[i * 3] = x; p[i * 3 + 1] = y
    p[i * 3 + 2] = (v * v) / (d * (8 + m * 4)) + (sum(i, 3) - 0.5) * d * 0.16 // okraje lehce vzadu
  }
}

function kuzel(p: Float32Array, n: number, d: number) {
  // plášť špicí dopředu, vlajková uvnitř
  const dr = 0.64 * d, dz = 0.98 * d
  let i = 1, k = 0
  while (i < n) {
    const naKruhu = k === 0 ? 1 : Math.max(3, Math.floor((2 * Math.PI * k * dr) / d))
    const zde = Math.min(naKruhu, n - i)
    for (let j = 0; j < zde; j++, i++) {
      const a = (j / zde) * Math.PI * 2 + k * 0.55 + Math.PI / 2
      p[i * 3] = Math.cos(a) * k * dr; p[i * 3 + 1] = Math.sin(a) * k * dr; p[i * 3 + 2] = k * dz
    }
    k++
  }
  const stred = Math.max(0, k - 1) * dz * 0.58
  for (let j = 1; j < n; j++) p[j * 3 + 2] -= stred
  if (n > 0) p[2] = k > 3 ? dz * 0.45 : dz
}

function koule(p: Float32Array, n: number, d: number) {
  const r = Math.max(0.95 * d, 0.31 * d * Math.sqrt(Math.max(1, n - 1)))
  for (let i = 1; i < n; i++) {
    const y = 1 - (2 * (i - 0.5)) / (n - 1), q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * ZLATY
    p[i * 3] = Math.cos(a) * q * r; p[i * 3 + 1] = y * r; p[i * 3 + 2] = Math.sin(a) * q * r
  }
}

function rozptyl(p: Float32Array, n: number, d: number) {
  // řídký mrak: posloupnost s nízkou diskrepancí, takže se lodě nesrazí a mrak nemá shluky
  const r = 1.62 * d * Math.cbrt((3 * n) / (4 * Math.PI)) + 0.2 * d
  let i = 1
  for (let k = 1; i < n && k < n * 40; k++) {
    const x = ((k * 0.8191725134) % 1) * 2 - 1, y = ((k * 0.6710436067) % 1) * 2 - 1, z = ((k * 0.5497004779) % 1) * 2 - 1
    const v = x * x + y * y + z * z
    if (v > 1 || v < 0.02) continue
    p[i * 3] = x * r * 1.15; p[i * 3 + 1] = y * r * 0.72; p[i * 3 + 2] = z * r
    i++
  }
}

/** Všechna místa naráz [x,y,z, x,y,z…]. Pole je sdílené, neměnit. */
export function mistaFormace(formace: Formace, pocet: number, rozestup: number): Float32Array {
  const klic = formace + pocet + '|' + rozestup
  let p = cache.get(klic)
  if (!p) {
    p = new Float32Array(Math.max(0, pocet) * 3)
    if (pocet > 0) ({ stena, kuzel, koule, rozptyl })[formace](p, pocet, rozestup)
    if (cache.size > 400) cache.clear()
    cache.set(klic, p)
  }
  return p
}

export function misto(formace: Formace, i: number, pocet: number, rozestup: number): Vec3 {
  const p = mistaFormace(formace, pocet, rozestup)
  return [p[i * 3] ?? 0, p[i * 3 + 1] ?? 0, p[i * 3 + 2] ?? 0]
}

/** Poloměr koule, do které se formace vejde (od středu svazu po nejvzdálenější loď + půl rozestupu). */
export function polomerFormace(formace: Formace, pocet: number, rozestup: number): number {
  const p = mistaFormace(formace, pocet, rozestup)
  let v = polomery.get(p)
  if (v === undefined) {
    let m = 0
    for (let i = 0; i < p.length; i += 3) m = Math.max(m, p[i] * p[i] + p[i + 1] * p[i + 1] + p[i + 2] * p[i + 2])
    v = Math.sqrt(m) + rozestup * 0.5
    polomery.set(p, v)
  }
  return v
}
