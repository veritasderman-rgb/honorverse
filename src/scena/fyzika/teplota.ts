/**
 * Barva žhavých věcí z teploty: Planckův zákon na třech vlnových délkách, chladnutí vyzařováním (Stefan–Boltzmann, dT/dt = −k·T⁴).
 */
import type { Color } from 'three'
const L = [612, 549, 465] as const, C2 = 1.4388e7
const planck = (l: number, T: number) => Math.pow(l / 560, -5) / (Math.exp(Math.min(80, C2 / (l * T))) - 1)
/** vyvážení: 6500 K je bílá */
const W = L.map((l) => 1 / planck(l, 6500))
const jas = (r: number, g: number, b: number) => 0.3 * r + 0.55 * g + 0.15 * b

/** Lineární barva černého tělesa s jasem 1. */
export function teleso(K: number, ven: Color): Color {
  const T = Math.max(700, K), r = planck(L[0], T) * W[0], g = planck(L[1], T) * W[1], b = planck(L[2], T) * W[2], j = 1 / jas(r, g, b)
  return ven.setRGB(r * j, g * j, b * j)
}
/** Viditelný jas vůči 3000 K. */
export function svitivost(K: number): number { return jas(planck(L[0], K) * W[0], planck(L[1], K) * W[1], planck(L[2], K) * W[2]) / S3 }
const S3 = jas(planck(L[0], 3000) * W[0], planck(L[1], 3000) * W[1], planck(L[2], 3000) * W[2])
/** Teplota po čase t; `k` = rychlost chladnutí: za 1/(3k) s klesne z 2000 K na 2000/∛2. */
export function chladne(T0: number, t: number, k: number): number { const x = T0 / 2000; return T0 / Math.cbrt(1 + 3 * k * x * x * x * Math.max(0, t)) }

const f = (x: number) => x.toExponential(5)
export const GLSL_TELESO = /* glsl */ `
vec3 planck(float K){ vec3 l=vec3(${L.map((x) => x.toFixed(1)).join(',')}); return vec3(${L.map((l, i) => f(Math.pow(l / 560, -5) * W[i])).join(',')})/(exp(min(vec3(80.),${C2.toFixed(1)}/(l*max(K,500.))))-1.); }
vec3 teleso(float K){ vec3 c=planck(max(K,700.)); return c/dot(c,vec3(.3,.55,.15)); }
/* barva i s jasem vůči 3000 K */
vec3 zhne(float K){ return planck(K)*${f(1 / S3)}; }
/* totéž pro tmavý kov v záběru: barva přesně, jas stlačený, jako když se oko přizpůsobí (1600 K doutná, 2200 K svítí) */
vec3 zar(float K){ vec3 c=planck(max(K,600.)); float j=dot(c,vec3(.3,.55,.15)); return c/j*pow(j*${f(1 / S3)},.4)*3.; }
float chladne(float T0,float t,float k){ float x=T0*.0005; return T0*pow(1.+3.*k*x*x*x*max(t,0.),-.33333); }
`
