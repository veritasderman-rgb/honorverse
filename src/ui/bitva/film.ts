/** Filmová kamera: z odehraných kol skládá záběry. Pomalý průlet, stíhání lodi, detail zásahu. Čistá funkce času. */
import * as T from 'three'
import { lodId } from '../../bitva/pravidla'
import type { Bitva, BLod } from '../../bitva/typy'
import { hash } from '../pomezi/geometrie'
import { svet } from './prostor'
import type { Prehravka } from './scena'

const V = (b: readonly [number, number, number]): T.Vector3 => new T.Vector3(...b)
const stred = (l: readonly BLod[]): T.Vector3 => l.reduce((a, x) => a.add(V(svet(x))), new T.Vector3()).multiplyScalar(1 / Math.max(1, l.length))
const zive = (s: Bitva): BLod[] => s.lode.filter(l => l.stav === 'boj')

/** úseky kola: pro každý okamžik jeden střih */
export function filmovyZaber(p: Prehravka, t: number, seed: number): { oko: T.Vector3; cil: T.Vector3; zpomal: number } {
  const c = p.c, lode = zive(p.s0), h = (k: string): number => hash(`${seed}${p.s0.kolo}${k}`)
  const v = c.vrchol
  if (v && t > v.t - 1.0 && t < v.t + 1.7) {
    // detail na zasaženou loď, kamera pomalu couvá
    const l = lodId(p.s1, v.lod)!, m = V(svet(l)), a = h('v') * 6.283, u = (t - v.t + 1) / 2.7
    const d = (l.stanice ? 62 : 40) + u * 16 + (v.vaha >= 30 ? 14 : 0)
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
