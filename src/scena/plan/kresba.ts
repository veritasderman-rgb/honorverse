/** Úsporné dávky plánovací vrstvy: čáry v pixelech, barevné plochy a tři roviny. Každá dávka má jeden přepisovaný buffer. */
import * as T from 'three'

export type Barva = readonly [number, number, number]
const b = (hex: number): Barva => { const c = new T.Color(hex); return [c.r, c.g, c.b] }
export const MODRA = b(0x49b0ff), CERVENA = b(0xff5638), ZLATA = b(0xffc857), ZELENA = b(0x59e38c), SEDA = b(0xa9bccd), LED = b(0xbfe4ff)

const POLOZEK = 18 // A3 B3 barvaA4 barvaB4 sirkaA sirkaB perioda posun

const VRCHOL = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 iA; attribute vec3 iB; attribute vec4 iCA; attribute vec4 iCB; attribute vec4 iP;
uniform vec2 rozliseni;
varying vec4 vC; varying float vK; varying float vH; varying float vS; varying float vPer;
void main() {
  vec4 a = viewMatrix * vec4(iA, 1.0), c = viewMatrix * vec4(iB, 1.0);
  float ne = -1.0;
  vS = iP.w + distance(iA, iB) * position.x;
  if (a.z > ne && c.z > ne) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  if (a.z > ne) a = mix(c, a, (ne - c.z) / (a.z - c.z));
  if (c.z > ne) c = mix(a, c, (ne - a.z) / (c.z - a.z));
  vec4 pa = projectionMatrix * a, pc = projectionMatrix * c;
  vec2 pul = rozliseni * 0.5;
  vec2 na = pa.xy / pa.w * pul, nc = pc.xy / pc.w * pul;
  vec2 s = nc - na; float d = length(s); s = d > 0.001 ? s / d : vec2(0.0, 1.0);
  if (iP.z < 0.0) { na = nc + s * iP.z; pa = pc; }   // hrot: pevná délka v pixelech
  float w = mix(iP.x, iP.y, position.x);
  vH = w * 0.5; vK = position.y * (vH + 2.5);
  vec2 px = mix(na, nc, position.x) + vec2(-s.y, s.x) * vK;
  vec4 p = mix(pa, pc, position.x);
  gl_Position = vec4(px / pul * p.w, p.z, p.w);
  vC = mix(iCA, iCB, position.x); vPer = iP.z;
  #include <logdepthbuf_vertex>
}`
const ZLOMEK = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float cas; uniform float sila;
varying vec4 vC; varying float vK; varying float vH; varying float vS; varying float vPer;
void main() {
  #include <logdepthbuf_fragment>
  float d = abs(vK) - vH, a = clamp(0.5 - d, 0.0, 1.0) * min(1.0, vH * 2.0);
  float lem = (1.0 - smoothstep(0.0, 2.4, d)) * 0.5; // tmavý lem, ať je čára vidět i na světlé planetě
  if (vPer > 0.0) {
    float x = (vS - cas * 46.0) / vPer, fw = fwidth(x), f = abs(fract(x) - 0.5) * 2.0;
    float m = mix(smoothstep(0.42 - fw, 0.42 + fw, f), 0.55, clamp(fw * 1.6 - 0.4, 0.0, 1.0));
    a *= m; lem *= m;
  }
  a *= vC.a * sila; lem *= vC.a * sila;
  float ven = a + lem * (1.0 - a);
  if (ven < 0.004) discard;
  gl_FragColor = vec4(vC.rgb * a / ven, ven);
  #include <colorspace_fragment>
}`

/** Všechny čáry vrstvy v jedné instancované geometrii. Kreslí se dvakrát: před loděmi plně, za nimi slabě. */
export class Cary {
  readonly skupina = new T.Group()
  private data = new Float32Array(POLOZEK * 2048)
  private n = 0
  private geo = new T.InstancedBufferGeometry()
  private buf!: T.InstancedInterleavedBuffer
  private mat: T.ShaderMaterial[]
  readonly rozliseni = { value: new T.Vector2(1, 1) }
  readonly cas = { value: 0 }
  /** měřítko hrotů šipek; na telefonu menší */
  hroty = 1
  constructor() {
    this.geo.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3))
    this.geo.setIndex([0, 1, 2, 0, 2, 3])
    this.pripoj()
    this.mat = [1, 0.32].map((sila, i) => new T.ShaderMaterial({
      vertexShader: VRCHOL, fragmentShader: ZLOMEK, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false,
      depthFunc: i ? T.GreaterDepth : T.LessEqualDepth,
      uniforms: { rozliseni: this.rozliseni, cas: this.cas, sila: { value: sila } },
    }))
    for (const m of this.mat) { const o = new T.Mesh(this.geo, m); o.frustumCulled = false; o.renderOrder = 60; this.skupina.add(o) }
  }
  private pripoj() {
    this.buf = new T.InstancedInterleavedBuffer(this.data, POLOZEK, 1); this.buf.setUsage(T.DynamicDrawUsage)
    const p = (j: string, k: number, o: number) => this.geo.setAttribute(j, new T.InterleavedBufferAttribute(this.buf, k, o))
    p('iA', 3, 0); p('iB', 3, 3); p('iCA', 4, 6); p('iCB', 4, 10); p('iP', 4, 14)
  }
  zacni() { this.n = 0 }
  /** perioda > 0 = tekoucí čárky po tolika jednotkách, < 0 = hrot dlouhý tolik pixelů */
  usek(ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: Barva, alfa: number, sirka: number, alfaB = alfa, sirkaB = sirka, perioda = 0, posun = 0) {
    if ((this.n + 1) * POLOZEK > this.data.length) {
      const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d
      this.geo.dispose(); this.pripoj()
    }
    const d = this.data, o = this.n++ * POLOZEK
    d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = bx; d[o + 4] = by; d[o + 5] = bz
    d[o + 6] = c[0]; d[o + 7] = c[1]; d[o + 8] = c[2]; d[o + 9] = alfa
    d[o + 10] = c[0]; d[o + 11] = c[1]; d[o + 12] = c[2]; d[o + 13] = alfaB
    d[o + 14] = sirka; d[o + 15] = sirkaB; d[o + 16] = perioda; d[o + 17] = posun
  }
  hrot(a: T.Vector3, z: T.Vector3, c: Barva, alfa: number, px: number) {
    px *= this.hroty
    this.usek(a.x, a.y, a.z, z.x, z.y, z.z, c, alfa, px * 0.95, alfa, 0, -px)
  }
  /** Vodorovný kruh nebo oblouk. alfaU(uhel) umí část zeslabit. mez ořízne kruh okrajem bojiště. */
  kruh(x: number, y: number, z: number, r: number, c: Barva, alfa: number, sirka: number, dilku = 48, mez = 0, alfaU?: (u: number) => number) {
    let px = 0, pz = 0, pa = 0
    for (let i = 0; i <= dilku; i++) {
      const u = (i / dilku) * Math.PI * 2
      let qx = x + Math.sin(u) * r, qz = z + Math.cos(u) * r
      if (mez) { qx = Math.max(-mez, Math.min(mez, qx)); qz = Math.max(-mez, Math.min(mez, qz)) }
      const a = alfa * (alfaU ? alfaU(u) : 1)
      if (i && (a > 0.01 || pa > 0.01)) this.usek(px, y, pz, qx, y, qz, c, pa, sirka, a, sirka)
      px = qx; pz = qz; pa = a
    }
  }
  hotovo() {
    this.geo.instanceCount = this.n
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * POLOZEK); this.buf.needsUpdate = true
  }
  get pocet() { return this.n }
  znicit() { this.geo.dispose(); for (const m of this.mat) m.dispose() }
}

/** Barevné průhledné plochy (slabé strany). */
export class Plochy {
  readonly sit: T.Mesh
  private p = new Float32Array(3 * 6 * 600); private c = new Float32Array(4 * 6 * 600); private n = 0
  private geo = new T.BufferGeometry()
  private mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false, fog: false })
  constructor() {
    this.geo.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage))
    this.geo.setAttribute('color', new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage))
    this.sit = new T.Mesh(this.geo, this.mat); this.sit.frustumCulled = false; this.sit.renderOrder = 55
  }
  zacni() { this.n = 0 }
  ctverec(s: T.Vector3, u: T.Vector3, v: T.Vector3, c: Barva, alfa: number) {
    if (this.n + 6 > this.p.length / 3) return
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const k = this.n++
      this.p[k * 3] = s.x + u.x * i + v.x * j; this.p[k * 3 + 1] = s.y + u.y * i + v.y * j; this.p[k * 3 + 2] = s.z + u.z * i + v.z * j
      this.c[k * 4] = c[0]; this.c[k * 4 + 1] = c[1]; this.c[k * 4 + 2] = c[2]; this.c[k * 4 + 3] = alfa
    }
  }
  /** Vodorovná výseč (nebo celý kruh) kolem bodu, u kraje sytější než uprostřed. mez ji ořízne okrajem bojiště. */
  vysec(x: number, y: number, z: number, r: number, od: number, po: number, c: Barva, alfa0: number, alfa1: number, mez = 1e9) {
    const dilku = Math.max(6, Math.ceil((po - od) / 0.09)), bod = (u: number, k: number) => [Math.max(-mez, Math.min(mez, x + Math.sin(u) * r * k)), Math.max(-mez, Math.min(mez, z + Math.cos(u) * r * k))]
    const pis = ([px, pz]: number[], a: number) => { const k = this.n++; this.p[k * 3] = px; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = pz; this.c[k * 4] = c[0]; this.c[k * 4 + 1] = c[1]; this.c[k * 4 + 2] = c[2]; this.c[k * 4 + 3] = a }
    const s = alfa0 + (alfa1 - alfa0) * 0.35
    for (let i = 0; i < dilku; i++) {
      if (this.n + 9 > this.p.length / 3) return
      const a = od + (po - od) * i / dilku, b = od + (po - od) * (i + 1) / dilku
      const a7 = bod(a, 0.7), b7 = bod(b, 0.7), a1 = bod(a, 1), b1 = bod(b, 1)
      pis([x, z], alfa0); pis(a7, s); pis(b7, s)
      pis(a7, s); pis(a1, alfa1); pis(b1, alfa1); pis(a7, s); pis(b1, alfa1); pis(b7, s)
    }
  }
  hotovo() {
    this.geo.setDrawRange(0, this.n); this.sit.visible = this.n > 0
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true
  }
  znicit() { this.geo.dispose(); this.mat.dispose() }
}

const ROVINA_V = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vM;
void main() {
  vec4 m = modelMatrix * vec4(position, 1.0); vM = m.xz; gl_Position = projectionMatrix * viewMatrix * m;
  #include <logdepthbuf_vertex>
}`
const ROVINA_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 barva; uniform vec3 dosah; uniform vec3 ohnisko; uniform vec3 barvaDosahu; uniform float jas; uniform float mez;
varying vec2 vM;
void main() {
  #include <logdepthbuf_fragment>
  vec2 fw = max(fwidth(vM), vec2(0.0001));
  vec2 g = abs(fract(vM / 120.0 - 0.5) - 0.5) * 120.0 / fw;
  vec2 l = (1.0 - clamp(g - 0.1, 0.0, 1.0)) * (1.0 - smoothstep(12.0, 48.0, fw));
  float cara = max(l.x, l.y);
  vec2 k = abs(vM) / mez; float okraj = max(k.x, k.y);
  float a = (0.006 + cara * 0.085) * smoothstep(1.0, 0.6, okraj) * jas;
  vec3 c = barva;
  if (ohnisko.z > 0.0) { // hladina vybraného svazu: měkká skvrna kolem něj, nic přes celou obrazovku
    float o = 1.0 - smoothstep(0.35, 1.0, length(vM - ohnisko.xy) / ohnisko.z);
    a += o * (0.055 + cara * 0.14);
  }
  if (dosah.z > 0.0) {
    float d = length(vM - dosah.xy) / dosah.z;
    float uv = 1.0 - smoothstep(0.985, 1.0, d);
    a += uv * (0.10 + 0.13 * d * d * d + cara * 0.12);
    c = mix(c, barvaDosahu, uv * 0.8);
  }
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`

/** Tři hladiny. Jas a dosah letu se mění uniformami. */
export class Roviny {
  readonly skupina = new T.Group()
  private geo: T.PlaneGeometry
  private mat: T.ShaderMaterial[]
  constructor(private mez: number, vyska: number) {
    this.geo = new T.PlaneGeometry(mez * 2, mez * 2); this.geo.rotateX(-Math.PI / 2)
    this.mat = [-1, 0, 1].map((h) => {
      const m = new T.ShaderMaterial({
        vertexShader: ROVINA_V, fragmentShader: ROVINA_F, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false,
        uniforms: { barva: { value: new T.Color(0x7fb8e6) }, barvaDosahu: { value: new T.Color(0x49b0ff) }, dosah: { value: new T.Vector3() }, ohnisko: { value: new T.Vector3() }, jas: { value: 1 }, mez: { value: mez } },
      })
      const o = new T.Mesh(this.geo, m); o.position.y = h * vyska; o.renderOrder = 40 + h; this.skupina.add(o)
      return m
    })
  }
  nastav(vybrana: number | null, dosah: { x: number; z: number; r: number } | null, ohnisko: { x: number; z: number; r: number } | null) {
    this.mat.forEach((m, i) => {
      const h = i - 1
      m.uniforms.jas.value = h === 0 ? 0.85 : 0.12
      if (dosah && h === vybrana) (m.uniforms.dosah.value as T.Vector3).set(dosah.x, dosah.z, dosah.r)
      else (m.uniforms.dosah.value as T.Vector3).z = 0
      if (ohnisko && h === vybrana) (m.uniforms.ohnisko.value as T.Vector3).set(ohnisko.x, ohnisko.z, ohnisko.r)
      else (m.uniforms.ohnisko.value as T.Vector3).z = 0
    })
  }
  znicit() { this.geo.dispose(); for (const m of this.mat) m.dispose() }
}

/** Ztlumí oblohu a planetu za bojištěm, lodě nechá být: průhledná deska postavená až za ním. */
export class Zatemneni {
  readonly sit: T.Mesh
  private geo = new T.PlaneGeometry(2, 2)
  private mat: T.ShaderMaterial
  constructor() {
    this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, uniforms: { sila: { value: 0 }, dal: { value: 3000 } },
      vertexShader: 'uniform float dal; void main(){ vec4 p = projectionMatrix * vec4(0., 0., -dal, 1.); gl_Position = vec4(position.xy * p.w, p.z, p.w); }',
      fragmentShader: 'uniform float sila; void main(){ gl_FragColor = vec4(0.003, 0.006, 0.014, sila); }',
    })
    this.sit = new T.Mesh(this.geo, this.mat); this.sit.frustumCulled = false; this.sit.renderOrder = -5
  }
  nastav(dal: number, dt: number) { this.mat.uniforms.dal.value = dal; const s = this.mat.uniforms.sila; s.value += (0.6 - s.value) * (1 - Math.exp(-dt * 5)) }
  zhasni() { this.mat.uniforms.sila.value = 0 }
  znicit() { this.geo.dispose(); this.mat.dispose() }
}
