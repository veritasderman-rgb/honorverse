/** Uskupení na mapě: malá formace skutečných lodí s motory. Cizí je obraz v dalekohledu, který stárnutím zrní a bledne. */
import * as T from 'three'
import { TRIDY } from '../../jadro/data'
import type { Formace, Strana, Trida, Vec3 } from '../../jadro/typy'
import { mistaFormace } from '../lode/formace'
import { nahradniLod, type Modely } from '../lode/modely'
import { BARVA, GLSL_KONEC } from '../sdilene'

export interface SvazObrazu { trida: Trida; lodi: number; /** místo svazu vůči vlajkové lodi, osy: −z vpřed, +y nahoru, v jednotkách bojiště */ misto?: Vec3; formace?: Formace }
export interface ObrazUskupeni { id: string; strana: Strana; svazy: SvazObrazu[]; /** neznámý kontakt: jen pár světel */ nejasny: boolean }
/** Kde která třída letí, dokud sestavu neurčí jádro. */
const VYCHOZI: Record<Trida, [number, number]> = { stihaci: [40, -190], fregaty: [-30, -110], torpedovci: [45, 80], krizniky: [0, -20], bitevni: [0, 60], transporty: [-10, 170] }

const VS = `attribute vec4 barva,data,iA; uniform float uCas; varying vec4 vC,vD; varying vec3 vN,vW; void main(){ vec3 p=iA.xyz+position*iA.w; p.y+=sin(uCas*.6+iA.x*.21+iA.z*.13)*iA.w*.04; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=barva; vD=data; gl_Position=projectionMatrix*viewMatrix*w; }`
const FS = `uniform vec3 uSlPoz,uStr; uniform float uCas,uStari,uKryt,uTah,uJas,uVyb; varying vec4 vC,vD; varying vec3 vN,vW;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ if(uKryt<.99&&h(floor(gl_FragCoord.xy)+.5)>uKryt) discard; if(h(floor(gl_FragCoord.xy*.7)+floor(uCas*7.)*3.1)<uStari*.42) discard;
 vec3 N=normalize(vN),S=normalize(uSlPoz-vW),V=normalize(cameraPosition-vW); float ndl=dot(N,S); vec3 b=mix(vC.rgb,uStr*(.35+dot(vC.rgb,vec3(.6))),vD.x*.8+.10)*vD.y;
 vec3 c=b*(vec3(1.,.93,.84)*max(ndl,0.)*2.1+vec3(.10,.13,.20)*(1.+.5*N.y)); c+=pow(max(0.,dot(N,normalize(S+V))),30.)*vD.z*.5*step(0.,ndl);
 c+=uStr*pow(1.-max(0.,dot(N,V)),2.2)*(.34+.5*uVyb); c+=vC.rgb*vC.a*(1.-vD.w)*1.3+uStr*vD.w*(.4+4.*uTah);
 float l=dot(c,vec3(.3,.59,.11)); c=mix(c,uStr*(l*1.3+.04),smoothstep(.02,.5,uStari)*.75)*mix(1.,.55,uStari); gl_FragColor=vec4(c*uJas,1.); ${GLSL_KONEC}}`
const VSM = 'attribute float iR; uniform float uPx,uTah,uCas,uZv; varying float vJ; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float r=iR*uZv*uPx/max(1.,-v.z); vJ=(.35+uTah)*(.85+.15*sin(uCas*9.+position.x*3.))*min(1.,r*.7+.25); gl_PointSize=clamp(r*(3.2+2.*uTah),2.5,64.); }'
const FSM = `uniform vec3 uStr; uniform float uStari,uKryt,uJas; varying float vJ; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float k=exp(-r*7.)*2.2+exp(-r*2.2)*.35*(1.-r); gl_FragColor=vec4(mix(uStr,vec3(1.),exp(-r*16.)*.75)*k*vJ*uKryt*mix(1.,.3,uStari)*uJas,1.); ${GLSL_KONEC}}`

export type SpolecneU = Record<'uCas' | 'uSlPoz' | 'uJas' | 'uPx', T.IUniform>
export class Formace3D {
  readonly skupina = new T.Group()
  readonly u: SpolecneU & Record<'uStr' | 'uStari' | 'uKryt' | 'uTah' | 'uVyb' | 'uZv', T.IUniform>
  /** kam uskupení míří a jak moc hoří motory; nastavuje mapa */ readonly celo = new T.Vector3(0, 0, -1); tah = 0
  /** poloměr na mapě teď */ polomer = 10
  private R = 1; private casti: { trida: Trida; site: (T.Mesh | null)[]; a: T.InstancedBufferAttribute; n: number }[] = []; private lod = -1; private zije = true; private novy = true
  constructor(readonly obraz: ObrazUskupeni, private modely: Modely, spolecne: SpolecneU, private strop: number) {
    const c = new T.Color(BARVA[obraz.strana]); if (obraz.strana === 'hrac') c.lerp(new T.Color(0x9fd2ff), 0.25)
    this.u = { ...spolecne, uStr: { value: c }, uStari: { value: 0 }, uKryt: { value: 1 }, uTah: { value: 0.5 }, uVyb: { value: 0 }, uZv: { value: 1 } }
    this.sestav(); this.nastavLod(2)
  }
  private sestav() {
    const { svazy, nejasny } = this.obraz, celkem = Math.max(1, svazy.reduce((a, s) => a + s.lodi, 0)), krat = Math.min(1, this.strop / celkem), mista: number[] = [], rm: number[] = []
    const poradi = new Map<Trida, number>(), podle = new Map<Trida, number[]>()
    for (const s of svazy) {
      const d = TRIDY[s.trida], n = Math.max(1, Math.round(s.lodi * krat)), k = poradi.get(s.trida) ?? 0, ze = svazy.filter((x) => x.trida === s.trida).length; poradi.set(s.trida, k + 1)
      const stred = s.misto ?? [(k - (ze - 1) / 2) * (120 + d.rozestup * 2.4), ...VYCHOZI[s.trida]], f = mistaFormace(s.formace ?? (s.trida === 'stihaci' ? 'kuzel' : 'stena'), n, d.rozestup / Math.pow(krat, 0.4)), p = podle.get(s.trida) ?? []; podle.set(s.trida, p)
      // malé lodě by z dálky zmizely, proto se rozdíly velikostí trochu srovnají
      const vel = (d.delka ** 0.72 * 2.9) / Math.pow(krat, 0.3)
      for (let i = 0; i < n; i++) { const x = stred[0] + f[i * 3], y = stred[1] + f[i * 3 + 1], z = stred[2] + f[i * 3 + 2]; p.push(x, y, z, vel); mista.push(x, y, z + vel * 0.5); rm.push(vel * 0.16); this.R = Math.max(this.R, Math.hypot(x, y * 1.2, z) + vel * 0.4) }
    }
    if (nejasny || !svazy.length) { mista.length = rm.length = 0; podle.clear(); this.R = 60; for (const [x, y, z, r] of [[0, 0, 0, 9], [26, 8, 18, 6], [-22, -6, 26, 6], [9, 14, -24, 5]]) { mista.push(x, y, z); rm.push(r) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(mista, 3)); g.setAttribute('iR', new T.Float32BufferAttribute(rm, 1))
    const motory = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: this.u, vertexShader: VSM, fragmentShader: FSM })); motory.frustumCulled = false; motory.renderOrder = 5; this.skupina.add(motory)
    for (const [trida, p] of podle) this.casti.push({ trida, site: [null, null, null], a: new T.InstancedBufferAttribute(new Float32Array(p), 4), n: p.length / 4 })
  }
  /** 2 = zdálky … 0 = zblízka */
  private nastavLod(l: number) {
    if (l === this.lod) return; this.lod = l
    for (const c of this.casti) if (!c.site[l]) {
      c.site[l] = new T.Mesh(); void this.modely.lod(TRIDY[c.trida].model[this.obraz.strana], l).then((z) => {
        if (!this.zije) return
        const zdroj = z ?? nahradniLod(c.trida), g = new T.InstancedBufferGeometry(); for (const j of ['position', 'normal', 'barva', 'data']) g.setAttribute(j, zdroj.attributes[j]); g.setIndex(zdroj.index); g.setAttribute('iA', c.a); g.instanceCount = c.n
        const s = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS })); s.frustumCulled = false; c.site[l] = s; this.skupina.add(s); this.ukazLod()
      })
    }
    this.ukazLod()
  }
  private ukazLod() { for (const c of this.casti) { const mam = [this.lod, 2, 1, 0].find((l) => c.site[l]?.parent); c.site.forEach((s, l) => { if (s?.parent) s.visible = l === mam }) } }
  /** pxNaJednotku: kolik pixelů má jednotka ve vzdálenosti 1 */
  snimek(kam: T.Vector3, dt: number, pxNaJednotku: number, zvetsi: number) {
    const d = kam.distanceTo(this.skupina.position), r = (this.polomer = T.MathUtils.clamp(d * 0.030, 7.5, 62) * zvetsi), m = r / this.R
    this.skupina.scale.setScalar(m); this.u.uZv.value = m
    E.setFromQuaternion(Q.setFromUnitVectors(VPRED, V.copy(this.celo).normalize()), 'YXZ'); E.z = 0; Q.setFromEuler(E)
    if (this.novy) { this.skupina.quaternion.copy(Q); this.novy = false } else this.skupina.quaternion.slerp(Q, 1 - Math.exp(-dt * 3.2))
    this.u.uTah.value += (this.tah - this.u.uTah.value) * (1 - Math.exp(-dt * 4))
    const lodPx = (m * 40 * pxNaJednotku) / Math.max(1, d); this.nastavLod(lodPx > 170 ? 0 : lodPx > 42 ? 1 : 2)
  }
  znicit() { this.zije = false; this.skupina.removeFromParent(); this.skupina.traverse((o) => { const m = o as T.Mesh; if (m.geometry?.attributes.position) m.geometry.dispose(); (m.material as T.Material | undefined)?.dispose?.() }) }
}
const VPRED = new T.Vector3(0, 0, -1), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler()
