/** Uniformy a kousky GLSL společné lodím, troskám, asteroidům, stanici a prachu. */
import * as T from 'three'

export const BARVA = { hrac: 0x49b0ff, souper: 0xff5638, nikdo: 0xffc46a } as const
/** Nejvýš tolik bodových světel boje najednou (podle kvality se jich počítá míň, viz SVETEL). */
export const MAX_SVETEL = 28
export const SVETEL = [6, 14, 28] as const

export interface Sdilene {
  uCas: { value: number }                 // čas scény (zrychluje se s přehráváním), hodiny všech efektů
  uSlunce: { value: T.Vector3 }           // směr ke slunci
  uSlunceBarva: { value: T.Color }
  uNebe: { value: T.Color }               // slabé světlo hvězd a mlhoviny
  uPlanSmer: { value: T.Vector3 }         // směr k planetě a barva světla, které odráží
  uPlanBarva: { value: T.Color }
  uSv: { value: T.Vector4[] }             // xyz + dosah
  uSvB: { value: T.Vector3[] }
  uPx: { value: number }                  // velikost pixelu ve vzdálenosti 1
  uStin: { value: T.DepthTexture | null } // stínová mapa slunce
  uStinM: { value: T.Matrix4 }
  uStinP: { value: T.Vector4 }            // 1/rozlišení, síla mapy 0/1, posun po normále, poloměr stanice (náhradní stín)
  uStanice: { value: T.Vector3 }
}
export function vytvorSdilene(): Sdilene {
  return {
    uCas: { value: 0 },
    uSlunce: { value: new T.Vector3(-0.5, 0.45, 0.6).normalize() },
    uSlunceBarva: { value: new T.Color(4, 3.6, 3.1) },
    uNebe: { value: new T.Color(0.018, 0.024, 0.036) },
    uPlanSmer: { value: new T.Vector3(0.3, -0.7, -0.65).normalize() },
    uPlanBarva: { value: new T.Color(0.05, 0.1, 0.18) },
    uSv: { value: Array.from({ length: MAX_SVETEL }, () => new T.Vector4(0, 0, 0, 1)) },
    uSvB: { value: Array.from({ length: MAX_SVETEL }, () => new T.Vector3()) },
    uPx: { value: 0.001 },
    uStin: { value: null }, uStinM: { value: new T.Matrix4() }, uStinP: { value: new T.Vector4(1 / 2048, 0, 1, 0) }, uStanice: { value: new T.Vector3() },
  }
}

export const GLSL_KVAT = /* glsl */ `
vec3 otoc(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
vec4 osa(vec3 n, float a){ return vec4(n*sin(a*.5), cos(a*.5)); }
`
/** Bodová světla boje. Potřebuje #define SVETEL. */
export const GLSL_BOD = /* glsl */ `
uniform vec4 uSv[SVETEL]; uniform vec3 uSvB[SVETEL];
float utlum(vec3 d, float R){ float r=dot(d,d)/(R*R); float o=max(0.,1.-r*r*.0016); return o*o/(1.+7.*r); }
vec3 bodova(vec3 p, vec3 n){
  vec3 s=vec3(0.);
  for(int i=0;i<SVETEL;i++){ vec3 d=uSv[i].xyz-p; float l=sqrt(dot(d,d))+1e-3; s+=uSvB[i]*utlum(d,uSv[i].w)*(max(dot(n,d)/l,0.)*.93+.07); }
  return s;
}
vec3 bodovaMlha(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<SVETEL;i++) s+=uSvB[i]*utlum(uSv[i].xyz-p,uSv[i].w); return s; }
`
/** Stín slunce: mapa v okolí kamery, jinak aspoň stín stanice jako koule. */
export const GLSL_STIN = /* glsl */ `
uniform highp sampler2DShadow uStin; uniform mat4 uStinM; uniform vec4 uStinP; uniform vec3 uStanice;
float stin(vec3 w, vec3 N){
  float nah=1.;
  if(uStinP.w>0.){ vec3 d=uStanice-w; float b=dot(d,uSlunce); if(b>0.) nah=smoothstep(.72,1.08,sqrt(max(0.,dot(d,d)-b*b))/uStinP.w); nah=mix(.12,1.,nah); }
  if(uStinP.y<.5) return nah;
  vec4 s=uStinM*vec4(w+N*uStinP.z,1.); vec3 q=s.xyz;
  vec2 k=abs(q.xy-.5); float okraj=max(k.x,k.y);
  if(okraj>.5||q.z>1.) return nah;
  float t=uStinP.x, a=6.2831*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec2 r=vec2(cos(a),sin(a))*t*1.5, u=vec2(-r.y,r.x);
  float v=texture(uStin,q)*2.+texture(uStin,vec3(q.xy+r,q.z))+texture(uStin,vec3(q.xy-r,q.z))+texture(uStin,vec3(q.xy+u,q.z))+texture(uStin,vec3(q.xy-u,q.z));
  return mix(v/6.,nah,smoothstep(.42,.5,okraj));
}
`
/** Světlo okolí a slunce (bez lesku) pro jednoduché materiály. */
export const GLSL_SVETLO = /* glsl */ `
uniform vec3 uSlunce, uSlunceBarva, uNebe, uPlanSmer, uPlanBarva;
vec3 okoli(vec3 N){ float p=dot(N,uPlanSmer)*.5+.5; return uNebe*(1.+.35*N.y) + uPlanBarva*p*p; }
vec3 svetlo(vec3 N){ return uSlunceBarva*max(dot(N,uSlunce),0.) + okoli(N); }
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

/** Dlaždice plechů, dokud nedojede public/povrch: RG normála, B tón plátu krát spáry (0,5 = běžný plát). */
export function platovaTextura(n = 512): T.DataTexture {
  let s = 90210
  const R = () => (s = (s * 48271) % 2147483647) / 2147483647
  const h = new Float32Array(n * n).fill(1), ton = new Float32Array(n * n)
  const del = (x: number, y: number, w: number, v: number, hl: number) => {
    if (hl > 0 && (w > 60 || v > 60 || (R() < 0.6 && w * v > 900))) {
      const p = 0.3 + R() * 0.4
      if (w > v) { const q = Math.round(w * p); del(x, y, q, v, hl - 1); del(x + q, y, w - q, v, hl - 1) } else { const q = Math.round(v * p); del(x, y, w, q, hl - 1); del(x, y + q, w, v - q, hl - 1) }
      return
    }
    const t = 0.5 + (R() - 0.5) * 0.3, vys = R() < 0.25 ? 0.86 + R() * 0.1 : 1, nyty = R() < 0.35, zebra = R() < 0.12
    for (let j = 0; j < v; j++) for (let i = 0; i < w; i++) {
      const k = ((y + j) % n) * n + ((x + i) % n), o = Math.min(i, j, w - 1 - i, v - 1 - j)
      ton[k] = t; h[k] = o < 1 ? 0.25 : o < 2 ? 0.7 : vys
      if (nyty && o === 5 && (i % 9 === 4 || j % 9 === 4)) { h[k] = 1.25; ton[k] = t * 0.8 }
      if (zebra && o > 4 && j % 6 < 2) { h[k] = 0.6; ton[k] = t * 0.6 }
    }
  }
  del(0, 0, n, n, 9)
  const d = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const H = (a: number, b: number) => h[((b + n) % n) * n + ((a + n) % n)], k = y * n + x, o = k * 4
    const dx = (H(x - 1, y) - H(x + 1, y)) * 1.1, dy = (H(x, y - 1) - H(x, y + 1)) * 1.1, l = 1 / Math.hypot(dx, dy, 1)
    d[o] = (dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255
    d[o + 2] = Math.min(255, ton[k] * Math.min(1, 0.25 + h[k] * 0.75) * 255); d[o + 3] = 255
  }
  const t = new T.DataTexture(d, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return t
}
