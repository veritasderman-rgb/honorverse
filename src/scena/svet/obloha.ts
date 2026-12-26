/** Pozadí bitvy: skutečná Mléčná dráha a hvězdy (NASA), slunce s odleskem a planeta (planeta*.ts). Nic z toho nezapisuje hloubku. */
import * as T from 'three'
import type { Misto, NebeBitvy } from '../../jadro/typy'
import { GLSL_KONEC, type Sdilene } from '../sdilene'
import { temaNebe, zadaniNebe, type TemaNebe } from './nebe'
import { MISTA_PLANET, Planeta, sestav, ZADANI, type MistoPlanety, type Zadani } from './planeta'
import { mala, ostra } from './planeta-mapy'
import { VS_PAPRSEK } from './planeta-shader'

const ZAKLAD = (import.meta.env?.BASE_URL ?? '/') + 'svet/'
/** stred a polomer: kde by planeta stála ve scéně (jen směr a úhlová velikost, vykresluje se zvlášť); nebe = natočení oblohy */
export interface Tema { slunce: T.Vector3; barvaSlunce: number; stred: T.Vector3; polomer: number; atmosfera: number; nebe: [number, number, number]; jasNebe: number; /** jen v generovaném systému */ cizi?: TemaNebe & { korekce: [number[], number[]]; ovzdusi: boolean; /** barva okolního světla z mlhoviny */ okoli?: T.Color } }
const tema = (m: Misto, barvaSlunce: number, atmosfera: number, nebe: [number, number, number], jasNebe: number): Tema => {
  const p = MISTA_PLANET[m]; return { slunce: p.slunce, barvaSlunce, stred: p.stred.clone().multiplyScalar(9000), polomer: 9000 * Math.sin((p.uhel * Math.PI) / 180), atmosfera, nebe, jasNebe }
}
export const TEMATA: Record<Misto, Tema> = {
  zeme: tema('zeme', 0xfff0da, 0x4a98ff, [0.5, 2.2, 0.5], 1),
  mars: tema('mars', 0xfff0e0, 0xe8a070, [0.9, 0.4, 0.2], 1),
  jupiter: tema('jupiter', 0xffeed8, 0xe8c8a0, [-0.6, 1.3, 0.9], 1),
  saturn: tema('saturn', 0xffeed6, 0xe8d0a0, [0.3, 3.0, -0.7], 1),
}

/**
 * Stín planety na bojišti pro shadery: vec3 stinPlanety(vec3 p) = propustnost slunečního světla v bodě scény (1 = plné slunce).
 * Uniformy jsou v Obloha.stin (uStinStred = střed planety, w = poloměr ve scéně; uStinSlunce = směr slunce).
 */
export const GLSL_STIN_PLANETY = /* glsl */ `
uniform vec4 uStinStred; uniform vec3 uStinSlunce;
vec3 stinPlanety(vec3 p){ vec3 k=p-uStinStred.xyz; float b=dot(k,uStinSlunce); if(b>0.) return vec3(1.); float d=length(k-uStinSlunce*b)/uStinStred.w; return smoothstep(vec3(.998,1.001,1.004),vec3(1.010,1.014,1.020),vec3(d)); }
`

export class Obloha {
  readonly skupina = new T.Group()
  tema: Tema = TEMATA.zeme
  misto: Misto = 'zeme'
  /** pozadí generovaného systému, jinak se kreslí `misto` */ nebeBitvy: NebeBitvy | undefined
  /** kde planeta stojí a kudy chodí slunce */ zadani: Zadani = ZADANI.zeme
  /** mlhovina, kterou má vidět i krychle okolí */ mlhovina: { sit: T.Mesh; u: { uInvP: { value: T.Matrix4 }; uSila: { value: number } }; barva: T.Color; znicit(): void } | null = null
  private mesice: { sit: T.Mesh; znicit(): void }[] = []; private klicNebe = ''; private druhe: T.Mesh
  private uS2 = { uB: { value: new T.Color() }, uPom: { value: 1 }, uHdr: { value: new T.Vector3(1, 8, 1) }, uD: { value: new T.Vector3(0, 1, 0) } }
  /** světlo odražené od planety na bojiště: směr k nejjasnější části a lineární barva se silou (slunce = 1) */
  readonly odraz = { smer: new T.Vector3(0, -1, 0), barva: new T.Color(0, 0, 0) }
  /** uniformy pro GLSL_STIN_PLANETY */
  readonly stin = { uStinStred: { value: new T.Vector4(0, -1e6, 0, 1) }, uStinSlunce: { value: new T.Vector3(0, 1, 0) } }
  /** 0 = slunce je z kamery za planetou, 1 = svítí */
  slunceVidet = 1
  readonly planeta: Planeta
  readonly nebe: T.Mesh; private hvezdy: T.Points; private slunce: T.Mesh; private odlesky: T.Mesh
  readonly uN = { uM: { value: null as T.Texture | null }, uJas: { value: 1 }, uInvP: { value: new T.Matrix4() }, uOsy: { value: new T.Matrix3() } }
  private beh = 0; private zije = true; private ostreNebe = false
  private uS = { uB: { value: new T.Color() }, uPom: { value: 1 }, uHdr: { value: new T.Vector3(1, 8, 1) } }
  private uO = { uPoz: { value: new T.Vector2() }, uPom: { value: 1 }, uS: { value: 0 }, uB: { value: new T.Color() } }
  constructor(private r: T.WebGLRenderer, private sd: Sdilene, private kvalita: number) {
    this.planeta = new Planeta(r)
    r.domElement.addEventListener('webglcontextlost', this.ztrata)
    const troj = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.nebe = new T.Mesh(troj, new T.ShaderMaterial({
      transparent: true, blending: T.NoBlending, depthWrite: false, uniforms: this.uN, vertexShader: VS_PAPRSEK,
      // mapa má uloženou odmocninu jasu; tma mimo Mléčnou dráhu zůstává černá
      fragmentShader: `uniform sampler2D uM; uniform float uJas; varying vec3 vR; void main(){ vec3 d=normalize(vR); vec2 u=vec2(atan(d.x,-d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989);
 vec3 c=textureLod(uM,u,0.).rgb; c=c*c*.5; float j=max(c.r,max(c.g,c.b)); c*=smoothstep(.012,.16,j)*uJas*.42; float s=dot(c,vec3(.3,.55,.15)); c=mix(vec3(s),c,1.15);
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0006; gl_FragColor=vec4(max(c,0.),1.); ${GLSL_KONEC}}`,
    }))
    this.nebe.renderOrder = -10
    // skutečné hvězdy: ostré body, jas podle hvězdné velikosti
    this.hvezdy = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { uR: { value: 1 }, uOsy: this.uN.uOsy, uJas: this.uN.uJas },
      vertexShader: `attribute vec4 barva; uniform float uR,uJas; uniform mat3 uOsy; varying vec3 vC; varying float vS; void main(){ vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(position*uOsy),1.); gl_Position=p.xyww;
 float j=exp2(barva.w*16.); vec3 b=mix(vec3(1.),barva.rgb,.85); float r=uR*(.95+1.5*pow(j,.38)); vC=b*(.035+2.6*pow(j,.72))*uJas; vS=j; gl_PointSize=max(2.,r*2.2); }`,
      fragmentShader: `varying vec3 vC; varying float vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float k=exp(-r*5.5)*1.25+.10*(1.-r)*smoothstep(.05,.4,vS); gl_FragColor=vec4(vC*k,1.); ${GLSL_KONEC}}`,
    }))
    this.hvezdy.renderOrder = -9
    const ctv = new T.PlaneGeometry(2, 2)
    // sluneční kotouč se září
    this.slunce = new T.Mesh(ctv, new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { ...this.uS, uD: sd.uSlunce },
      vertexShader: 'uniform vec3 uD; uniform float uPom; varying vec2 vU; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(uD,0.); v=vec4(v.xyz+vec3(position.xy*.62,0.),1.); vec4 p=projectionMatrix*v; gl_Position=p.xyww; }',
      fragmentShader: `uniform vec3 uB,uHdr; varying vec2 vU; void main(){ float r=length(vU); if(r>1.)discard; float k=smoothstep(.026*uHdr.x,.019*uHdr.x,r)*uHdr.y; float z=.0065/(r*r+.0055)*pow(1.-r,3.); float a=atan(vU.y,vU.x); z*=.92+.08*sin(a*14.+1.3)*sin(a*5.); gl_FragColor=vec4((uB*z*uHdr.z+mix(uB,vec3(1.),.7)*k),1.); ${GLSL_KONEC}}`,
    }))
    this.slunce.renderOrder = -8
    // průvodce dvojhvězdy: týž kotouč, jiná barva a místo
    this.druhe = new T.Mesh(ctv, (this.slunce.material as T.ShaderMaterial).clone()); (this.druhe.material as T.ShaderMaterial).uniforms = this.uS2; this.druhe.renderOrder = -8.1; this.druhe.visible = false
    // odlesk v objektivu: řada kotoučků na spojnici slunce–střed obrazu
    const og = new T.InstancedBufferGeometry(); og.setAttribute('position', ctv.attributes.position); og.setIndex(ctv.index)
    og.setAttribute('iK', new T.InstancedBufferAttribute(new Float32Array([0, 1.15, 0, 0.5, 0.35, 0.055, 1, 0.16, 0.62, 0.028, 1, 0.22, 1.25, 0.11, 1, 0.10, 1.55, 0.05, 1, 0.2, 1.9, 0.19, 1, 0.07]), 4)); og.instanceCount = 6
    this.odlesky = new T.Mesh(og, new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: this.uO,
      vertexShader: 'attribute vec4 iK; uniform vec2 uPoz; uniform float uPom; varying vec2 vU; varying vec2 vK; void main(){ vU=position.xy; vK=iK.zw; vec2 s=iK.z<.5?vec2(iK.y,iK.y*.012):vec2(iK.y); gl_Position=vec4(uPoz*(1.-iK.x)+position.xy*s*vec2(1./uPom,1.),0.,1.); }',
      fragmentShader: `uniform float uS; uniform vec3 uB; varying vec2 vU,vK; void main(){ float r=length(vU); if(r>1.)discard; float k=vK.x<.5?exp(-abs(vU.x)*3.5)*(1.-vU.y*vU.y)*(1.-r):smoothstep(1.,.9,r)*(.35+.65*r*r*r); gl_FragColor=vec4(mix(uB,vec3(.4,.7,1.),vK.x*.5)*k*vK.y*uS,1.); ${GLSL_KONEC}}`,
    }))
    this.odlesky.renderOrder = 20
    this.skupina.add(this.nebe, this.hvezdy, this.druhe, this.slunce, this.planeta.sit, this.odlesky)
    this.skupina.traverse((o) => { o.frustumCulled = false })
  }

  /** `uprava` = jiné postavení planety nebo slunce než v bitvě (mapa, záběry). */
  async nastav(misto: Misto, kvalita: number, uprava?: Partial<Pick<MistoPlanety, 'uhel' | 'slunce' | 'stred'>>, nebe?: NebeBitvy) {
    this.kvalita = kvalita
    this.misto = misto; this.nebeBitvy = nebe; this.novaObloha = true; const muj = ++this.beh, plati = () => muj === this.beh
    // vymyšlené světy se nahrají až s prvním generovaným systémem
    const modul = nebe ? await import('./cizi') : null; if (!plati()) return
    const c = nebe && modul ? modul.ciziPlaneta(nebe, zadaniNebe(nebe)) : null; this.zadani = c?.zadani ?? ZADANI[misto] ?? ZADANI.zeme
    const p = { ...(c ? sestav(c.zadani) : MISTA_PLANET[misto] ?? MISTA_PLANET.zeme), ...uprava }, z = nebe && c ? this.temaCizi(nebe, c, p) : TEMATA[misto] ?? TEMATA.zeme, t: Tema = (this.tema = { ...z, slunce: p.slunce.clone().normalize() })
    const klic = nebe ? `${JSON.stringify(nebe)}|${kvalita}` : ''; if (klic !== this.klicNebe) this.uklidNebe()
    this.sd.uSlunce.value.copy(t.slunce).normalize()
    const b = new T.Color(t.barvaSlunce); this.sd.uSlunceBarva.value.copy(b).multiplyScalar(2.1); this.uS.uB.value.copy(b); if (t.cizi) this.uS.uB.value.set(t.cizi.zare); this.uO.uB.value.copy(b)
    this.uN.uOsy.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...t.nebe))); this.podleKvality()
    this.stin.uStinStred.value.set(t.stred.x, t.stred.y, t.stred.z, t.polomer); this.stin.uStinSlunce.value.copy(this.sd.uSlunce.value)
    await Promise.all([this.planeta.nastav(p, kvalita), this.nahrajNebe()])
    if (!plati()) return
    this.odraz.smer.copy(this.planeta.odrazSmer); this.odraz.barva.copy(this.planeta.odrazBarva)
    if (modul && t.cizi && !this.klicNebe) { this.postavNebe(modul, t.cizi, p, kvalita); this.klicNebe = klic }
    if (t.cizi?.mlhovina && t.cizi.mlhovina.sila > 0.5) t.cizi.okoli = this.mlhovina?.barva
    if (kvalita === 2 && !this.ostreNebe) void ostra(this.r, 'mlecna-draha', 4096, 4096, {}, () => this.zije).then((x) => { if (x) { this.ostreNebe = true; this.uN.uM.value?.dispose(); this.uN.uM.value = x } })
  }
  /** podle kterého skutečného místa se chovají drobnosti (prach, tíže) */
  get vzor(): Misto { return this.tema.cizi?.vzor ?? this.misto }
  private novaObloha = true; private silaMlhy = 1
  /** Plánování: tlum = povrch ustoupí, odsun = planeta ke kraji. Ztlumení trvá 0,4 s, odsun jde pomalu s odjezdem kamery; `strih` = kamera skočila, odsun taky. */
  klid(tlum: number, odsun: number, dt: number, strih: boolean) {
    const p = this.planeta; if (!this.tema.cizi) { p.tlum = p.odsun = 0; return }
    if (this.novaObloha) { this.novaObloha = false; p.tlum = tlum; p.odsun = odsun }
    p.tlum += T.MathUtils.clamp(tlum - p.tlum, -dt / 0.4, dt / 0.4); p.odsun = strih ? odsun : p.odsun + T.MathUtils.clamp(odsun - p.odsun, -dt / 1.6, dt / 1.6)
    if (this.mlhovina) this.mlhovina.u.uSila.value = this.silaMlhy * (1 - 0.55 * p.tlum)
  }
  private temaCizi(n: NebeBitvy, c: { zadani: Zadani; atmosfera: number; korekce: [number[], number[]] }, p: MistoPlanety): Tema {
    const cizi = temaNebe(n, c.zadani), koule = n.druh !== 'pas'
    return { slunce: p.slunce, barvaSlunce: cizi.barvaSlunce, stred: p.stred.clone().multiplyScalar(9000), polomer: koule ? 9000 * Math.sin((p.uhel * Math.PI) / 180) : 1, atmosfera: c.atmosfera, nebe: cizi.nebe, jasNebe: cizi.jasNebe, cizi: { ...cizi, korekce: c.korekce, ovzdusi: !!c.zadani.cizi?.vzduch } }
  }
  /** Mlhovina a měsíce; další bitva se stejným nebem je nechá být. */
  private postavNebe(modul: typeof import('./cizi'), c: TemaNebe, p: MistoPlanety, kvalita: number) {
    const svit = new T.Color(c.barvaSlunce).multiplyScalar(5.2 * c.silaSlunce)
    if (c.mlhovina) { this.mlhovina = modul.mlhovinaNebe(this.r, c.mlhovina.id, c.mlhovina.sila, kvalita); this.silaMlhy = c.mlhovina.sila; this.skupina.add(this.mlhovina.sit) }
    this.mesice = c.mesice.map((m) => modul.mesicNebe(this.r, m.id, m.velikost, m.smer, this.sd.uSlunce, svit, { smer: p.stred.clone().normalize(), barva: this.odraz.barva }))
    for (const m of this.mesice) this.skupina.add(m.sit)
  }
  private uklidNebe() {
    this.klicNebe = ''
    if (this.mlhovina) { this.mlhovina.sit.removeFromParent(); this.mlhovina.znicit(); this.mlhovina = null }
    for (const m of this.mesice) { m.sit.removeFromParent(); m.znicit() }
    this.mesice = []
  }
  /** Slunce jde po obloze: změní světlo, odraz planety i stín na bojišti. */
  nastavSlunce(s: T.Vector3) {
    if (this.tema.slunce.dot(s) > 0.9999985) return
    this.tema.slunce.copy(s).normalize(); this.planeta.nastavSlunce(this.tema.slunce); this.stin.uStinSlunce.value.copy(this.tema.slunce)
    this.odraz.smer.copy(this.planeta.odrazSmer); this.odraz.barva.copy(this.planeta.odrazBarva)
  }
  /** Obloha je pro všechna místa stejná, nahraje se jednou. */
  private async nahrajNebe() {
    if (this.uN.uM.value) return
    const [m, h] = await Promise.all([mala(this.r, 'mlecna-draha', {}), fetch(ZAKLAD + 'hvezdy.bin').then((o) => (o.ok ? o.arrayBuffer() : null), () => null)])
    if (!this.zije || this.uN.uM.value) return void m?.dispose()
    if (m) this.uN.uM.value = m
    if (h && h.byteLength % 11 === 0) {
      const n = h.byteLength / 11, s = new Int16Array(h, 0, n * 4), b = new Uint8Array(h, n * 8), po = new Float32Array(n * 3), ba = new Float32Array(n * 4), pocet = Math.min(n, [2200, 4000, 6000][this.kvalita])
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { po[i * 3 + k] = s[i * 4 + k] / 32767; ba[i * 4 + k] = (b[i * 3 + k] / 255) ** 1.4 } ba[i * 4 + 3] = s[i * 4 + 3] / 32768 }
      const g = this.hvezdy.geometry; g.setAttribute('position', new T.BufferAttribute(po, 3)); g.setAttribute('barva', new T.BufferAttribute(ba, 4)); g.setDrawRange(0, pocet)
    }
  }

  /** ostré mapy žijí jen v grafice, po ztrátě kontextu se nahrají znovu */
  private ztrata = () => { this.uN.uM.value = null; this.planeta.nahrano = false; this.ostreNebe = false; this.uklidNebe() }
  /** V kvalitě 2 záři dělá objektiv z opravdového jasu kotouče (post.ts), malovaná zůstává jen náznakem. */
  private podleKvality() {
    if (this.kvalita === 2) this.uS.uHdr.value.set(0.55, 800, 0.22); else this.uS.uHdr.value.set(1, 8, 1)
    const c = this.tema.cizi, d = c?.druhe; this.druhe.visible = !!d
    if (d) { this.uS2.uHdr.value.copy(this.uS.uHdr.value).multiply(this.v.set(d.kotouc, 0.35, 0.8)); this.uS2.uB.value.set(d.barva) }
    if (c) this.uS.uHdr.value.x *= c.kotouc
    this.uN.uJas.value = this.tema.jasNebe * (this.kvalita === 2 ? 0.42 : 1)
  }
  /** Změna kvality za běhu: jen přeloží shader, mapy nechá být. */
  nastavKvalitu(q: number) { this.kvalita = q; this.podleKvality(); this.planeta.nastavKvalitu(q) }

  private v = new T.Vector3(); private w = new T.Vector3()
  snimek(kam: T.PerspectiveCamera, cas: number, r: number) {
    this.planeta.snimek(kam, cas); this.uN.uInvP.value.copy(kam.projectionMatrixInverse); this.mlhovina?.u.uInvP.value.copy(kam.projectionMatrixInverse)
    const d = this.tema.cizi?.druhe
    if (d) { const s = this.sd.uSlunce.value, x = this.v.set(0, 1, 0).cross(s).normalize(), y = this.w.crossVectors(s, x), k = Math.tan(d.uhel * 0.01745); this.uS2.uD.value.copy(s).addScaledVector(x, k * Math.cos(d.bok)).addScaledVector(y, k * Math.sin(d.bok)).normalize() }
    ;(this.hvezdy.material as T.ShaderMaterial).uniforms.uR.value = r
    const s = this.sd.uSlunce.value, vid = (this.slunceVidet = this.planeta.slunceVidet(kam.position))
    const p = this.w.copy(kam.position).addScaledVector(s, 1000).project(kam)
    const pred = this.v.copy(s).applyQuaternion(kam.quaternion.clone().invert()).z < 0
    const kraj = Math.max(Math.abs(p.x), Math.abs(p.y)), sila = pred ? vid * (1 - T.MathUtils.smoothstep(kraj, 0.8, 1.15)) : 0
    this.uO.uS.value = sila * (this.kvalita === 2 ? 0.07 : 0.26); this.odlesky.visible = sila > 0.01
    this.uO.uPoz.value.set(p.x, p.y); this.uO.uPom.value = kam.aspect
  }
  znicit() { this.r.domElement.removeEventListener('webglcontextlost', this.ztrata); this.zije = false; this.beh++; this.planeta.znicit(); this.uklidNebe(); this.uN.uM.value?.dispose(); this.skupina.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose() }) }
}
