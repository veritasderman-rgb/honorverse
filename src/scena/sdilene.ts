/** Uniformy a kousky GLSL společné lodím, troskám, asteroidům a stanici. */
import * as T from 'three'

export const BARVA = { hrac: 0x49b0ff, souper: 0xff5638, nikdo: 0xffc46a } as const
export const POCET_BLESKU = 4

export interface Sdilene {
  uCas: { value: number }                 // čas scény (zrychluje se s přehráváním), hodiny všech efektů
  uSlunce: { value: T.Vector3 }           // směr ke slunci
  uSlunceBarva: { value: T.Color }
  uNebe: { value: T.Color }
  uZem: { value: T.Color }
  uBlesk: { value: T.Vector4[] }          // xyz + dosah
  uBleskBarva: { value: T.Vector3[] }
  uPx: { value: number }                  // velikost pixelu ve vzdálenosti 1
}
export function vytvorSdilene(): Sdilene {
  return {
    uCas: { value: 0 },
    uSlunce: { value: new T.Vector3(-0.5, 0.45, 0.6).normalize() },
    uSlunceBarva: { value: new T.Color(1, 0.94, 0.84).multiplyScalar(2.1) },
    uNebe: { value: new T.Color(0x8fb4d8).multiplyScalar(0.42) },
    uZem: { value: new T.Color(0x20283a).multiplyScalar(0.6) },
    uBlesk: { value: Array.from({ length: POCET_BLESKU }, () => new T.Vector4(0, 0, 0, 1)) },
    uBleskBarva: { value: Array.from({ length: POCET_BLESKU }, () => new T.Vector3()) },
    uPx: { value: 0.001 },
  }
}

export const GLSL_KVAT = /* glsl */ `
vec3 otoc(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
vec4 osa(vec3 n, float a){ return vec4(n*sin(a*.5), cos(a*.5)); }
`
/** Světlo výbuchů, počítá se ve vrcholech. */
export const GLSL_BLESKY = /* glsl */ `
uniform vec4 uBlesk[${POCET_BLESKU}];
uniform vec3 uBleskBarva[${POCET_BLESKU}];
vec3 blesky(vec3 p, vec3 n){
  vec3 s = vec3(0.);
  for(int i=0;i<${POCET_BLESKU};i++){
    vec3 d = uBlesk[i].xyz - p; float r = length(d)/uBlesk[i].w;
    s += uBleskBarva[i] * (max(dot(n, d/(r*uBlesk[i].w+1e-3)),0.)*.85+.15) / (1. + 5.*r*r);
  }
  return s;
}
`
export const GLSL_SVETLO = /* glsl */ `
uniform vec3 uSlunce, uSlunceBarva, uNebe, uZem;
vec3 svetlo(vec3 N){
  float l = dot(N, uSlunce);
  return uSlunceBarva * max(l, 0.) + mix(uZem, uNebe, N.y*.5+.5);
}
`
export const GLSL_KONEC = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`

/** Malá šumová textura (dvě nezávislé složky, opakuje se bez švu). */
export function sumovaTextura(n = 128): T.DataTexture {
  const d = new Uint8Array(n * n * 4)
  const nahoda = (() => { let s = 1234567; return () => (s = (s * 48271) % 2147483647) / 2147483647 })()
  for (let k = 0; k < 4; k++) {
    const v = new Float32Array(n * n)
    let soucet = 0
    for (let o = 0, a = 1; o < 5; o++, a *= 0.55) {
      const m = 4 << o, g = new Float32Array(m * m)
      for (let i = 0; i < g.length; i++) g[i] = nahoda()
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = (x / n) * m, fy = (y / n) * m, ix = fx | 0, iy = fy | 0
        let u = fx - ix, w = fy - iy; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w)
        const jx = (ix + 1) % m, jy = (iy + 1) % m
        v[y * n + x] += a * ((g[iy * m + ix] * (1 - u) + g[iy * m + jx] * u) * (1 - w) + (g[jy * m + ix] * (1 - u) + g[jy * m + jx] * u) * w)
      }
      soucet += a
    }
    for (let i = 0; i < v.length; i++) d[i * 4 + k] = Math.max(0, Math.min(255, ((v[i] / soucet - 0.5) * 1.7 + 0.5) * 255))
  }
  const t = new T.DataTexture(d, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
