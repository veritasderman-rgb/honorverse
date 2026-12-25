import * as T from 'three'
import { GLSL_BLESKY, GLSL_KONEC, GLSL_KVAT, GLSL_SVETLO, type Sdilene } from '../sdilene'

/** Plovoucích čísel na instanci: iA poloha+měřítko, iQ natočení, iS poškození/žár/řez/semínko, iT protažení/tah/-/- */
export const KROK_INSTANCE = 16

export function materialLodi(sd: Sdilene, barva: number, sum: T.Texture, o: { nadech?: number; okraj?: number; jas?: number; svetla?: number } = {}): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: {
      ...sd, uSum: { value: sum }, uStrana: { value: new T.Color(barva) },
      uNadech: { value: o.nadech ?? 0.52 }, uOkraj: { value: o.okraj ?? 1.15 }, uJas: { value: o.jas ?? 1 }, uSvetla: { value: o.svetla ?? 0 },
    },
    vertexShader: /* glsl */ `
attribute vec4 barva, iA, iQ, iS, iT;
varying vec3 vN, vW, vBl, vL; varying vec4 vB; varying vec4 vS; varying float vO;
${GLSL_KVAT}${GLSL_BLESKY}
void main(){
  vec3 p = position; float rez = 1.;
  if(abs(iS.z) > .5){                       // rozlomený trup: vrcholy za řezem se přitisknou k němu
    float c = .03*sin(p.x*47.+iS.w*9.) + .035*sin(p.y*61.+iS.w*5.) + (iS.w-.5)*.22;
    if(iS.z > 0.){ rez = c - p.z; p.z = min(p.z, c); } else { rez = p.z - c; p.z = max(p.z, c); }
  }
  vL = p; p.z *= iT.x;
  vec3 w = otoc(iQ, p*iA.w) + iA.xyz;
  vN = otoc(iQ, normal); vW = w; vB = barva; vS = vec4(iS.xy, rez, iS.w);
  vBl = blesky(w, vN);
  vO = mix(.34, 1., smoothstep(5., 42., distance(cameraPosition, iA.xyz)/max(iA.w,.01)));   // zblízka jemný obrys, v dálce výrazný
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uSum; uniform vec3 uStrana; uniform float uNadech, uOkraj, uCas, uJas, uSvetla;
varying vec3 vN, vW, vBl, vL; varying vec4 vB; varying vec4 vS; varying float vO;
${GLSL_SVETLO}
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if(dot(N,V) < 0.) N = -N;
  vec4 s = texture2D(uSum, vL.zy*1.7 + vL.x*1.1 + vS.w*7.);
  float pos = vS.x, spal = smoothstep(.0,.35, pos*1.25 - s.r);      // spálená místa přibývají se škodou
  vec3 b = vB.rgb;
  float jas = dot(b, vec3(.3,.55,.15));
  b = mix(b, uStrana*(jas*1.05+.05), uNadech);
  b *= (.46 + .26*s.g)*uJas;
  b *= 1. - .82*spal;
  vec3 c = b*(svetlo(N) + vBl);
  vec3 H = normalize(V + uSlunce);
  float les = pow(max(dot(N,H),0.), 38.)*(1.-spal);
  c += uSlunceBarva*les*.32*(.3+jas)*uJas;
  float okraj = pow(1. - max(dot(N,V),0.), 2.2);
  c += uStrana*okraj*uOkraj*vO*(1.-.75*spal);
  float zivy = 1. - smoothstep(.55,1.,pos)*(.55+.45*step(.45, fract(sin(floor(uCas*9.)+vS.w*91.)*43758.5)));
  c = mix(c, mix(vB.rgb, uStrana*1.25, uSvetla)*2.3*max(zivy,0.), vB.a*step(pos,.985));          // okna a motory
  float zhave = smoothstep(.055,.0, vS.z)*smoothstep(.25,.7,s.r) + smoothstep(.5,.62,s.b)*smoothstep(.35,.9,pos)*.55;
  c += vec3(1.9,.48,.09)*(.35+s.g)*zhave*min(vS.y,1.2);                                 // žhavé hrany a trhliny
  c += vec3(2.6,1.25,.5)*max(vS.y-1.,0.)*smoothstep(.5,.72,s.r);                             // záblesk zásahu
  gl_FragColor = vec4(c, 1.);
  ${GLSL_KONEC}
}`,
  })
}

/** Síť s vlastním polem instancí; kapacita roste po dvojnásobcích. */
export class Davka {
  readonly sit: T.Mesh
  data: Float32Array
  pocet = 0
  private buf: T.InstancedInterleavedBuffer
  private geo: T.InstancedBufferGeometry
  trojuhelniku = 0
  constructor(g: T.BufferGeometry, mat: T.Material, private kapacita = 8) {
    this.data = new Float32Array(kapacita * KROK_INSTANCE)
    this.buf = new T.InstancedInterleavedBuffer(this.data, KROK_INSTANCE, 1)
    this.geo = new T.InstancedBufferGeometry()
    this.sit = new T.Mesh(this.geo, mat)
    this.sit.frustumCulled = false; this.sit.visible = false; this.sit.matrixAutoUpdate = false
    this.zaklad(g); this.pripoj()
  }
  zaklad(g: T.BufferGeometry) {
    const n = new T.InstancedBufferGeometry()
    for (const k of ['position', 'normal', 'barva']) n.setAttribute(k, g.attributes[k])
    n.setIndex(g.index); n.instanceCount = 0
    this.geo.dispose()
    this.geo = n; this.sit.geometry = n
    this.trojuhelniku = (g.index ? g.index.count : g.attributes.position.count) / 3
    this.pripoj()
  }
  private pripoj() {
    ['iA', 'iQ', 'iS', 'iT'].forEach((k, i) => this.geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
  }
  zacni() { this.pocet = 0 }
  /** Vrátí index do `data`, kam zapsat 16 čísel. */
  misto(): number {
    if (this.pocet >= this.kapacita) {
      this.kapacita *= 2
      const d = new Float32Array(this.kapacita * KROK_INSTANCE); d.set(this.data); this.data = d
      this.buf = new T.InstancedInterleavedBuffer(d, KROK_INSTANCE, 1)
      const stare = this.geo, n = new T.InstancedBufferGeometry()
      for (const k of ['position', 'normal', 'barva']) n.setAttribute(k, stare.attributes[k])
      n.setIndex(stare.index); this.geo = n; this.sit.geometry = n; stare.dispose(); this.pripoj()
    }
    return this.pocet++ * KROK_INSTANCE
  }
  hotovo() {
    this.sit.visible = this.pocet > 0
    this.geo.instanceCount = this.pocet
    if (!this.pocet) return
    this.buf.setUsage(T.DynamicDrawUsage)
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.pocet * KROK_INSTANCE)
    this.buf.needsUpdate = true
  }
  znicit() { this.geo.dispose(); this.sit.removeFromParent() }
}
