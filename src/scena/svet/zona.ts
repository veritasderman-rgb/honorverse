/** Průchod: cíl doprovodu a únikové místo ve 3D. Maják (nebo náhradní věnec), v kruhu závoj, který se při každém skoku rozzáří. */
import * as T from 'three'
import { VYSKA_HLADINY } from '../../jadro/data'
import type { StavBitvy } from '../../jadro/typy'
import type { Cary } from '../boj/cary'
import { Davka, materialLodi, materialStinu } from '../lode/material'
import type { Modely } from '../lode/modely'
import { GLSL_KONEC, type Sdilene } from '../sdilene'
import { nactiUzly } from './stanice'
import type { Stiny } from './stiny'

/** poloměr volného kruhu v modelu majáku (největší rozměr modelu je 1) */
const KRUH = 0.29
export interface Zona { poloha: T.Vector3; polomer: number; osa: T.Vector3 }

export class Pruchod {
  readonly skupina = new T.Group()
  zona: Zona | null = null
  /** 0 = lucerna zhasnutá, 1 = svítí */
  lucerna = 1
  private zar = 0; private q = new T.Quaternion(); private v = new T.Vector3()
  private uniformy = { uSila: { value: 0 }, uCas: { value: 0 }, uSum: { value: null as T.Texture | null }, uB: { value: new T.Color(0.42, 0.78, 1) } }
  private zavoj: T.Mesh
  private dily: { jmeno: string; davka: Davka[]; stin: Davka }[] = []; private nahravani: Promise<void> | null = null
  private mat!: T.ShaderMaterial; private matStin = materialStinu(); private barva = new T.Color(0x8fd0ff)
  constructor(private sd: Sdilene, private sum: T.Texture, private plechy: { value: T.Texture }, private modely: Modely, private stiny: Stiny, kvalita: number) {
    this.uniformy.uSum.value = sum
    this.zavoj = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: this.uniformy,
      vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU=position.xy; vec4 v=modelViewMatrix*vec4(position,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }',
      fragmentShader: /* glsl */ `uniform float uSila,uCas; uniform sampler2D uSum; uniform vec3 uB; varying vec2 vU; varying float vZ;
void main(){
  float r=length(vU); if(r>1.) discard; float a=atan(vU.y,vU.x)*.15915;
  // vír vláken stahovaný do středu
  float t=uCas*.05, n=texture2D(uSum,vec2(a*2.+r*.55-t,log(r+.06)*.55+t*2.2)).r, m=texture2D(uSum,vec2(a*3.-r*.8+t*1.7,log(r+.05)*.9+t*3.)).g;
  float vl=smoothstep(.45,.95,n*.6+m*.55), okraj=exp(-pow((r-.955)*34.,2.)), lem=smoothstep(.35,.96,r)*(1.-smoothstep(.96,1.,r));
  float stred=exp(-r*r*7.), dech=.8+.2*sin(uCas*1.3);
  vec3 c=uB*(okraj*1.5+lem*(.10+vl*.55)+vl*.13*(1.-r*.4))*dech*(.55+uSila*1.3)+mix(uB,vec3(1.),.7)*(stred*uSila*1.6+vl*uSila*uSila*1.2);
  float kryt=(.10+lem*.25)*(1.-uSila*.6); float bl=smoothstep(8.,60.,vZ); gl_FragColor=vec4(c*bl,kryt*bl); ${GLSL_KONEC}
}` }))
    this.zavoj.renderOrder = 4; this.zavoj.frustumCulled = false
    this.skupina.add(this.zavoj); this.skupina.visible = false
    this.nastavKvalitu(kvalita)
  }
  nastavKvalitu(kvalita: number) {
    const m = materialLodi(this.sd, 0x8fd0ff, this.sum, this.plechy, { nadech: 0.15, okraj: 0.3, jas: 0.95, svetla: 0.2, detail: true, kvalita }); m.uniforms.uStrana.value = this.barva
    for (const d of this.dily) for (const x of d.davka) x.sit.material = m
    this.mat?.dispose(); this.mat = m
  }
  /** Najde v misi cíl doprovodu a postaví tam průchod; bez něj zmizí. */
  async nastav(st: StavBitvy) {
    const c = st.mise?.cile.find((x) => x.cil.druh === 'dovest')?.cil
    this.zona = null; this.skupina.visible = false
    if (c?.druh !== 'dovest') return
    const p = new T.Vector3(c.kam.x, c.kam.hladina * VYSKA_HLADINY, c.kam.z), z = new T.Vector3()
    const moji = st.svazy.filter((s) => c.svazy.includes(s.id)); for (const s of moji) z.addScaledVector(this.v.set(...s.poloha), 1 / moji.length)
    // průchod čelí tomu, kdo k němu letí
    const osa = p.clone().sub(z).setY(0); if (osa.lengthSq() < 1) osa.set(0, 0, -1); osa.normalize()
    this.postav({ poloha: p, polomer: c.kam.polomer, osa })
    await this.nahraj()
  }
  postav(z: Zona | null) {
    this.zona = z; this.skupina.visible = !!z; if (!z) return
    const R = this.kruh; this.q.setFromUnitVectors(this.v.set(0, 0, -1), z.osa)
    this.zavoj.position.copy(z.poloha); this.zavoj.quaternion.copy(this.q); this.zavoj.scale.setScalar(R * 1.12); this.zavoj.updateMatrix()
  }
  /** poloměr volného kruhu ve scéně */
  get kruh() { return this.zona ? Math.min(120, Math.max(52, this.zona.polomer * 0.72)) : 0 }
  async nahraj() {
    await (this.nahravani ??= (async () => {
      const lod = (await this.modely.nactiIndex()).majak?.lod ?? [], u = (await Promise.all((lod.length > 1 ? lod.slice(1, 2) : lod).map(nactiUzly))).filter((x) => !!x)
      if (!u.length) return
      const h = u[1] ?? u[0]
      for (const [j, g] of u[0]) { const d = { jmeno: j, davka: [new Davka(g, this.mat, 1), new Davka(h.get(j) ?? g, this.mat, 1)], stin: new Davka(h.get(j) ?? g, this.matStin, 1) }; this.skupina.add(d.davka[0].sit, d.davka[1].sit); this.stiny.scena.add(d.stin.sit); this.dily.push(d) }
    })())
  }
  /** V nejvyšší kvalitě po začátku bitvy vymění maják za podrobný. */
  async dotahni() {
    const f = (await this.modely.nactiIndex()).majak?.lod
    if (this.podrobny || !this.dily.length || !f || f.length < 2) return
    this.podrobny = true
    const m = await nactiUzly(f[0])
    for (const d of this.dily) { const g = m?.get(d.jmeno); if (g) d.davka[0].zaklad(g) }
  }
  private podrobny = false
  /** Loď prošla: závoj se rozzáří. */
  zableskni(sila = 0.5) { this.zar = Math.min(1.4, this.zar + sila) }
  snimek(kam: T.Camera, dt: number, cas: number) {
    this.zar = Math.max(0, this.zar - dt * 0.55 * (0.4 + this.zar)); this.uniformy.uSila.value = this.zar * this.lucerna; this.uniformy.uCas.value = cas
    const z = this.zona, M = this.kruh / KRUH, blizko = z && kam.position.distanceTo(z.poloha) < M * 1.6 ? 0 : 1
    for (const d of this.dily) for (const u of [0, 1, 2]) {
      const b = u === 2 ? d.stin : d.davka[u]; b.zacni()
      if (z && (u === blizko || (u === 2 && this.stiny.zapnuto)) && !(d.jmeno === 'lucerna' && this.lucerna < 0.05)) {
        const a = b.misto(), D = b.data; D.fill(0, a, a + 20)
        D[a] = z.poloha.x; D[a + 1] = z.poloha.y; D[a + 2] = z.poloha.z; D[a + 3] = M; D[a + 4] = this.q.x; D[a + 5] = this.q.y; D[a + 6] = this.q.z; D[a + 7] = this.q.w; D[a + 11] = 0.4; D[a + 12] = 1; D[a + 14] = 16; D[a + 15] = 1
      }
      b.hotovo()
    }
  }
  /** Světla na věnci: běží dokola směrem dovnitř, ať je průchod poznat i zdálky. */
  svetla(c: Cary, cas: number) {
    const z = this.zona; if (!z) return
    const R = this.kruh * 1.02, n = 16, b = this.barva
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI * 2; this.v.set(Math.cos(u) * R, Math.sin(u) * R, 0).applyQuaternion(this.q).add(z.poloha)
      const a = 0.25 + 1.1 * Math.pow(0.5 + 0.5 * Math.cos(u * 2 - cas * 2.4), 10) + this.zar * 0.5
      c.pridej(this.v.x, this.v.y, this.v.z, this.v.x, this.v.y + 0.1, this.v.z, R * 0.035, b.r, b.g, b.b, a * this.lucerna)
    }
    // lucerna: otáčivé kužele majáku
    if (this.lucerna > 0.05) for (const k of [0, Math.PI]) {
      const u = cas * 0.5 + k, L = R * 3.2; this.v.set(Math.cos(u), 0.10, Math.sin(u)).multiplyScalar(L)
      c.pridej(z.poloha.x, z.poloha.y, z.poloha.z, z.poloha.x + this.v.x, z.poloha.y + this.v.y, z.poloha.z + this.v.z, R * 0.09, 0.75, 0.9, 1, 0.32 * this.lucerna)
    }
  }
  znicit() { for (const d of this.dily) { d.davka.forEach((x) => x.znicit()); d.stin.znicit() } this.zavoj.geometry.dispose(); (this.zavoj.material as T.Material).dispose(); this.mat.dispose(); this.matStin.dispose() }
}
