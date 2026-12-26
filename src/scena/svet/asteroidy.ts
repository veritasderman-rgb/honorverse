/** Pole asteroidů: kryt pro svazy. Všechny kameny všech polí jsou v několika instancovaných sítích. */
import * as T from 'three'
import type { Pole } from '../../jadro/typy'
import { sum } from '../lode/formace'
import type { Modely } from '../lode/modely'
import { GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_STIN, GLSL_SVETLO, SVETEL, type Sdilene } from '../sdilene'
import { HLOUBKA_STINU, type Stiny } from './stiny'

/** iA poloha + velikost, iQ natočení v čase iB.w, iB úhlová rychlost + čas */
const POSAD = 'vec3 posad(out vec4 q){ float w=length(iB.xyz); vec4 d=osa(iB.xyz/max(w,1e-5),w*(uCas-iB.w)); q=vec4(d.w*iQ.xyz+iQ.w*d.xyz+cross(d.xyz,iQ.xyz),d.w*iQ.w-dot(d.xyz,iQ.xyz)); return iA.xyz+otoc(q,position)*iA.w; }'
/** jak silně drží kámen jeho místo v poli (1/s) a jak se uklidňuje */
const DRZI = 0.22, UTLUM = 0.5

function nahradni(k: number): T.BufferGeometry {
  const g = new T.IcosahedronGeometry(0.5, 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2
    const n = 0.78 + 0.16 * Math.sin(x * 2.3 + k * 3 + y * 1.7) + 0.12 * Math.sin(z * 3.9 - x * 2.1 + k) + 0.06 * Math.sin(y * 9.1 + z * 7.3)
    p.setXYZ(i, p.getX(i) * n * (1 + 0.2 * Math.sin(k)), p.getY(i) * n * 0.8, p.getZ(i) * n)
  }
  g.computeVertexNormals()
  return g
}

export class Asteroidy {
  readonly skupina = new T.Group()
  private mat!: T.ShaderMaterial; private matStin: T.ShaderMaterial
  private poradi = 0; private stinove: T.Mesh[] = []
  private kamen: { value: T.Texture | null } = { value: null }; private kamenN: { value: T.Texture | null } = { value: null }
  // stav kamenů pro fyziku: poloha + velikost, výchozí místo, rychlost, natočení, úhlová rychlost
  n = 0; P = new Float32Array(0); V = new Float32Array(0); private P0 = new Float32Array(0); private Q = new Float32Array(0); private W = new Float32Array(0); private W0 = new Float32Array(0); private T0 = new Float64Array(0)
  /** kde je kámen nakreslený: dávka a pořadí v ní; stín má vlastní */
  private kde: { a: Float32Array; b: Float32Array; q: Float32Array; ba: T.InstancedBufferAttribute[] }[] = []; private davka = new Uint8Array(0); private poradiV = new Uint16Array(0); private stinD = new Uint8Array(0); private stinP = new Uint16Array(0)
  private hybe = new Set<number>(); private zmeneno = new Set<number>()
  constructor(private sd: Sdilene, private sumTex: T.Texture, private modely: Modely, private stiny: Stiny, kvalita: number) {
    this.matStin = new T.ShaderMaterial({ uniforms: { uCas: sd.uCas }, vertexShader: `attribute vec4 iA,iB,iQ; uniform float uCas; ${GLSL_KVAT} ${POSAD} void main(){ vec4 q; gl_Position=projectionMatrix*viewMatrix*vec4(posad(q),1.); }`, fragmentShader: `void main(){ gl_FragColor=vec4(gl_FragCoord.z*${HLOUBKA_STINU.toFixed(1)}); }` })
    this.nastavKvalitu(kvalita)
  }
  /** Dlaždice kamene (barva a normála); bez nich se kreslí ze šumu. */
  textury(barva: T.Texture, normala: T.Texture) { this.kamen.value = barva; this.kamenN.value = normala; this.nastavKvalitu(this.q) }
  private q = 2
  nastavKvalitu(q: number) {
    this.q = q; this.mat?.dispose()
    const defines: Record<string, number> = { SVETEL: SVETEL[q] }
    if (this.kamen.value && q > 0) defines.KAMEN = 1
    this.mat = new T.ShaderMaterial({
      defines, uniforms: { ...this.sd, uSum: { value: this.sumTex }, uKamen: this.kamen, uKamenN: this.kamenN },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iQ; uniform float uCas; varying vec3 vN,vW,vBl,vL,vNl; varying float vT; flat varying vec4 vQ; ${GLSL_KVAT}${GLSL_BOD}${POSAD}
void main(){ vec4 q; vec3 p=posad(q); vN=otoc(q,normal); vNl=normal; vQ=q; vW=p; vL=position; vT=iA.w; vBl=bodova(p,normalize(vN)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum,uKamen,uKamenN; varying vec3 vN,vW,vBl,vL,vNl; varying float vT; flat varying vec4 vQ; ${GLSL_KVAT}${GLSL_SVETLO}${GLSL_STIN}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW); vec3 b; float dut=1.;
  #ifdef KAMEN
  vec3 n=normalize(vNl), v=pow(abs(n),vec3(4.)); v/=v.x+v.y+v.z; vec3 p=vL*max(1.,vT*.07)+vT;
  b=texture2D(uKamen,p.zy).rgb*v.x+texture2D(uKamen,p.xz).rgb*v.y+texture2D(uKamen,p.xy).rgb*v.z; b*=.75;
  vec2 na=texture2D(uKamenN,p.zy).rg*2.-1., nb=texture2D(uKamenN,p.xz).rg*2.-1., nc=texture2D(uKamenN,p.xy).rg*2.-1.;
  N=normalize(otoc(vQ,normalize(n+(vec3(0.,na.y,na.x)*v.x+vec3(nb.x,0.,nb.y)*v.y+vec3(nc.xy,0.)*v.z)*1.1)));
  #else
  float n=texture2D(uSum,vL.xy*1.3+vT).r*.5+texture2D(uSum,vL.zy*1.7+vT).g*.5; b=mix(vec3(.045,.041,.038),vec3(.17,.15,.13),smoothstep(.3,.7,n)); dut=.55+.7*n;
  #endif
  float nl=dot(N,uSlunce); float st=nl>0.?stin(vW,N):0.;
  vec3 c=b*(uSlunceBarva*max(nl,0.)*st*dut+okoli(N)*dut+vBl); c+=uSlunceBarva*st*b*pow(1.-max(dot(N,V),0.),4.)*max(dot(-V,uSlunce),0.)*.8;
  // slabé světlo od kamery: ve stínu planety zůstane tvar kamene znát
  c+=b*vec3(.11,.13,.18)*(.3+.7*max(dot(N,V),0.))*dut;
  gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
    })
    for (const o of this.skupina.children) (o as T.Mesh).material = this.mat
  }
  async nastav(pole: Pole[], kvalita: number) {
    const muj = ++this.poradi
    const geo = await Promise.all([0, 1, 2].map(async (k) => { const g = (await this.modely.lod('asteroid-' + k, 0)) ?? nahradni(k); return [g, (await this.modely.lod('asteroid-' + k, 1)) ?? g] }))
    if (muj !== this.poradi) return
    for (const o of this.skupina.children) (o as T.Mesh).geometry.dispose(); this.skupina.clear(); for (const o of this.stinove) { o.geometry.dispose(); o.removeFromParent() } this.stinove = []
    this.hybe.clear(); this.kde = []; this.n = 0
    if (!pole.length) { this.P = new Float32Array(0); return }
    const na = [66, 150, 260][kvalita], naGeo = Math.ceil(na / 3), n = (this.n = pole.length * naGeo * 3)
    this.P = new Float32Array(n * 4); this.V = new Float32Array(n * 3); this.Q = new Float32Array(n * 4); this.W = new Float32Array(n * 3); this.T0 = new Float64Array(n); this.davka = new Uint8Array(n); this.poradiV = new Uint16Array(n); this.stinD = new Uint8Array(n); this.stinP = new Uint16Array(n)
    let c = 0
    geo.forEach((dva, k) => {
      const kdo: number[][] = [[], []]
      pole.forEach((p, pi) => {
        for (let i = 0; i < naGeo; i++) {
          const s = i * 3 + k + pi * 991, u = sum(s, 1) * 6.283, y = sum(s, 2) * 2 - 1, q = Math.sqrt(1 - y * y), r = p.polomer * Math.pow(sum(s, 3), 0.5) * 1.05
          const vel = 2.6 + Math.pow(sum(s, 4), 3.6) * p.polomer * 0.36 + sum(s, 5) * 4, a = sum(s, 6) * 6.283, w = (sum(s, 7) - 0.5) * 0.5 / Math.sqrt(vel), f = vel * 3.5
          this.P.set([p.poloha[0] + Math.cos(u) * q * r, p.poloha[1] + y * r * 0.62, p.poloha[2] + Math.sin(u) * q * r, vel], c * 4)
          this.W.set([Math.cos(a) * 0.8 * w, 0.6 * w, Math.sin(a) * 0.8 * w], c * 3); this.Q.set([Math.cos(a) * 0.8 * Math.sin(f), 0.6 * Math.sin(f), Math.sin(a) * 0.8 * Math.sin(f), Math.cos(f)], c * 4)
          kdo[kvalita < 2 || vel < 7 ? 1 : 0].push(c++)
        }
      })
      const sit = (g: T.BufferGeometry, seznam: number[], mat: T.Material, D: Uint8Array, O: Uint16Array) => {
        const m = seznam.length, a = new Float32Array(m * 4), b = new Float32Array(m * 4), q = new Float32Array(m * 4), ig = new T.InstancedBufferGeometry(); ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal); ig.setIndex(g.index)
        const ba = [a, b, q].map((x) => new T.InstancedBufferAttribute(x, 4).setUsage(T.DynamicDrawUsage) as T.InstancedBufferAttribute); ['iA', 'iB', 'iQ'].forEach((j, i) => ig.setAttribute(j, ba[i])); ig.instanceCount = m
        const d = this.kde.push({ a, b, q, ba }) - 1; seznam.forEach((i, o) => { D[i] = d; O[i] = o; this.zapis(d, o, i) })
        const o = new T.Mesh(ig, mat); o.frustumCulled = false; return o
      }
      for (const u of [0, 1]) if (kdo[u].length) this.skupina.add(sit(dva[u], kdo[u], this.mat, this.davka, this.poradiV))
      const st = sit(dva[1], [...kdo[0], ...kdo[1]], this.matStin, this.stinD, this.stinP); this.stiny.scena.add(st); this.stinove.push(st)
    })
    this.P0 = this.P.slice(); this.W0 = this.W.slice()
  }
  private zapis(d: number, o: number, i: number) {
    const k = this.kde[d]; for (let c = 0; c < 4; c++) { k.a[o * 4 + c] = this.P[i * 4 + c]; k.q[o * 4 + c] = this.Q[i * 4 + c] }
    for (let c = 0; c < 3; c++) k.b[o * 4 + c] = this.W[i * 3 + c]; k.b[o * 4 + 3] = this.T0[i]; this.zmeneno.add(d)
  }
  private srovnejCas(i: number, t: number) {
    const h = t - this.T0[i], a = i * 3, b = i * 4, { W, Q } = this, wl = Math.hypot(W[a], W[a + 1], W[a + 2]); this.T0[i] = t; if (wl < 1e-6) return
    const s = Math.sin(wl * h / 2) / wl, c = Math.cos(wl * h / 2), x = W[a] * s, y = W[a + 1] * s, z = W[a + 2] * s, X = Q[b], Y = Q[b + 1], Z = Q[b + 2], w = Q[b + 3]
    Q[b] = c * X + x * w + y * Z - z * Y; Q[b + 1] = c * Y + y * w + z * X - x * Z; Q[b + 2] = c * Z + z * w + x * Y - y * X; Q[b + 3] = c * w - x * X - y * Y - z * Z
  }
  /** Strčí do kamene: změna rychlosti a otáčení. */
  kopni(i: number, x: number, y: number, z: number, wx: number, wy: number, wz: number) {
    this.srovnejCas(i, this.sd.uCas.value); const a = i * 3, m = 0.9; this.V[a] += x; this.V[a + 1] += y; this.V[a + 2] += z
    this.W[a] = Math.max(-m, Math.min(m, this.W[a] + wx)); this.W[a + 1] = Math.max(-m, Math.min(m, this.W[a + 1] + wy)); this.W[a + 2] = Math.max(-m, Math.min(m, this.W[a + 2] + wz)); this.hybe.add(i)
  }
  /** Čelo tlakové vlny mezi poloměry c0 a c1. */
  vlna(x: number, y: number, z: number, c0: number, c1: number, sila: (d: number) => number) {
    for (let i = 0; i < this.n; i++) {
      const dx = this.P[i * 4] - x, dy = this.P[i * 4 + 1] - y, dz = this.P[i * 4 + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < c0 * c0 || d2 >= c1 * c1 || d2 < 1e-4) continue
      const d = Math.sqrt(d2), dv = sila(d) * 1.3 / this.P[i * 4 + 3]; if (dv < 0.06) continue
      const s = sum(i, 91) - 0.5, r = sum(i, 92) - 0.5, o = 1.6 * dv / this.P[i * 4 + 3]; this.kopni(i, dx / d * dv, dy / d * dv, dz / d * dv, o * r, o * s, o * (s - r))
    }
  }
  /** Rozhýbané kameny: vzájemná přitažlivost pole je pomalu vrací na místo, otáčení jim zůstane. */
  krok(h: number, t: number) {
    const e = Math.exp(-UTLUM * h), { P, P0, V } = this
    for (const i of this.hybe) {
      const a = i * 3, b = i * 4; let m = 0
      this.srovnejCas(i, t)
      for (let c = 0; c < 3; c++) { const o = P[b + c] - P0[b + c]; V[a + c] = V[a + c] * e - o * DRZI * DRZI * h; P[b + c] += V[a + c] * h; m = Math.max(m, Math.abs(o), Math.abs(V[a + c]) * 3) }
      this.zapis(this.davka[i], this.poradiV[i], i); this.zapis(this.stinD[i], this.stinP[i], i)
      if (m < 0.03) this.hybe.delete(i)
    }
    this.nahraj()
  }
  private nahraj() { if (!this.zmeneno.size) return; for (const d of this.zmeneno) for (const x of this.kde[d]?.ba ?? []) x.needsUpdate = true; this.zmeneno.clear() }
  /** Vrátí kameny na místo. */
  klid() {
    for (const i of this.hybe) { this.srovnejCas(i, this.sd.uCas.value); for (let c = 0; c < 3; c++) { this.P[i * 4 + c] = this.P0[i * 4 + c]; this.V[i * 3 + c] = 0; this.W[i * 3 + c] = this.W0[i * 3 + c] } this.zapis(this.davka[i], this.poradiV[i], i); this.zapis(this.stinD[i], this.stinP[i], i) }
    this.hybe.clear(); this.nahraj()
  }
  znicit() { this.poradi++; for (const o of this.stinove) { o.geometry.dispose(); o.removeFromParent() } this.skupina.traverse((o) => (o as T.Mesh).geometry?.dispose()); this.mat.dispose(); this.matStin.dispose() }
}
