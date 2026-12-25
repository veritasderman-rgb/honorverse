/** Filmová kamera: z odehraných kol skládá záběry. Pomalý průlet, stíhání lodi, detail zásahu. Čistá funkce času. */
import * as T from 'three'
import { lodId } from '../../bitva/pravidla'
import type { Bitva, BLod } from '../../bitva/typy'
import { hash } from '../pomezi/geometrie'
import { BRANA_X, svet } from './prostor'
import type { Prehravka } from './scena'

const V = (b: readonly [number, number, number]): T.Vector3 => new T.Vector3(...b)
const stred = (l: readonly BLod[]): T.Vector3 => l.reduce((a, x) => a.add(V(svet(x))), new T.Vector3()).multiplyScalar(1 / Math.max(1, l.length))
const zive = (s: Bitva): BLod[] => s.lode.filter(l => l.stav === 'boj')

/** směr, ze kterého na loď je vidět: měsíc ani jiná loď nesmí stát mezi ní a kamerou */
function volnyUhel(s: Bitva, m: T.Vector3, a0: number): number {
  const prek = [...s.teren.filter(t => t.t === 'planeta').map(t => ({ p: V(svet({ ...t, l: 0 })), r: 22 })), ...s.teren.filter(t => t.t === 'asteroidy').map(t => ({ p: V(svet({ ...t, l: 0 })), r: 12 })), ...zive(s).map(l => ({ p: V(svet(l)), r: 13 }))].filter(q => q.p.distanceTo(m) > 14)
  let nej = a0, volno = -1e9
  for (let i = 0; i < 12; i++) {
    const a = a0 + i * 0.5236, u = new T.Line3(m, m.clone().add(new T.Vector3(Math.cos(a) * 62, 22, Math.sin(a) * 62))), b = new T.Vector3()
    const k = Math.min(20, ...prek.map(q => u.closestPointToPoint(q.p, true, b).distanceTo(q.p) - q.r))
    if (k > volno + 0.5) { volno = k; nej = a }
  }
  return nej
}

/** úseky kola: pro každý okamžik jeden střih */
export function filmovyZaber(p: Prehravka, t: number, seed: number): { oko: T.Vector3; cil: T.Vector3; zpomal: number } {
  const c = p.c, lode = zive(p.s0), h = (k: string): number => hash(`${seed}${p.s0.kolo}${k}`)
  const v = c.vrchol
  if (v?.brana && t > v.t - 1.2) {
    // za zádí archy, před ní se otevírá hrdlo
    const m = V(svet(lodId(p.s1, v.lod)!)), u = Math.min(1, Math.max(0, (t - v.t + 1.2) / 4.8))
    return { oko: m.clone().add(new T.Vector3(-74 + u * 46, 26 - u * 14, 46 - u * 30)), cil: m.lerp(new T.Vector3(BRANA_X, 18, 0), 0.25 + 0.75 * u), zpomal: 0.8 }
  }
  if (v && t > v.t - 1.0 && t < v.t + 1.7) {
    // detail na zasaženou loď, kamera pomalu couvá
    const l = lodId(p.s1, v.lod)!, m = V(svet(l)), a = volnyUhel(p.s0, m, h('v') * 6.283), u = (t - v.t + 1) / 2.7
    const d = (l.stanice ? 62 : 40) + u * 16 + (v.vaha >= 30 ? 40 : 0)
    return { oko: m.clone().add(new T.Vector3(Math.cos(a + u * 0.25) * d, 9 + u * 9 + h('y') * 12, Math.sin(a + u * 0.25) * d)), cil: m, zpomal: Math.abs(t - v.t) < 0.5 ? 0.35 : 0.8 }
  }
  if (t < c.pohyb[1] && lode.length) {
    // stíhací záběr: za zádí jedné z lodí, které letí
    const leti = p.u.filter(e => e.e === 'pohyb' && e.cesta.length > 1), e = leti[Math.floor(h('m') * leti.length)]
    if (e && e.e === 'pohyb') {
      const z = V(svet(e.cesta[0])), k = V(svet(e.cesta[e.cesta.length - 1])), u = t / c.pohyb[1], m = z.clone().lerp(k, u * u * (3 - 2 * u)), s = k.clone().sub(z).normalize()
      const bok = new T.Vector3(-s.z, 0, s.x).multiplyScalar(h('b') < 0.5 ? 20 : -20)
      return { oko: z.clone().addScaledVector(s, -26 + u * 14).add(bok).add(new T.Vector3(0, 10, 0)), cil: m.addScaledVector(s, 10), zpomal: 1 }
    }
  }
  // celek nízko nad deskou, pomalu obchází střed bitvy
  const m = stred(lode), r = Math.max(70, ...lode.map(l => V(svet(l)).distanceTo(m))) * 1.35 + 45, a = h('c') * 6.283 + t * 0.07
  return { oko: m.clone().add(new T.Vector3(Math.cos(a) * r, 34 + h('w') * 60, Math.sin(a) * r)), cil: m, zpomal: 1 }
}
