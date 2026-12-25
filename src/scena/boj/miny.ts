/**
 * Minová pole: tenký disk malých ostnatých těles v jedné hladině. Poznají se podle rytmu: po poli běží od středu dvojblik
 * v barvě strany. Pole se vysype ze svazu, který ho klade, a ubývá podle zbývající síly. Cizí neodhalené pole vidět není.
 */
import * as T from 'three'
import type { Miny as PoleMin, Strana } from '../../jadro/typy'
import { nahoda, nasej, otisk } from '../fyzika/nahoda'
import { sum } from '../lode/formace'
import { BARVA, GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_SVETLO, SVETEL, type Sdilene } from '../sdilene'

const NA_POLE = [46, 90, 170], NEJVIC = 1400, KROK = 12
interface Pole { id: string; strana: Strana; p: T.Vector3; r: number; sila: number; videt: boolean; /** odkud a kdy se miny vysypaly */ zdroj: T.Vector3 | null; t0: number }

export class Miny {
  readonly skupina = new T.Group()
  private pole: Pole[] = []
  private data = new Float32Array(NEJVIC * KROK); private buf = new T.InstancedInterleavedBuffer(this.data, KROK, 1); private n = 0; private zmena = true
  private telo: T.InstancedBufferGeometry; private zar: T.InstancedBufferGeometry; private mT: T.ShaderMaterial; private mZ: T.ShaderMaterial
  constructor(sd: Sdilene, private kvalita: number) {
    // koule se šesti ostny
    const g = new T.IcosahedronGeometry(0.62, 0), P = [...g.attributes.position.array] as number[], osy = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
    for (const o of osy) { const u = new T.Vector3(o[1], o[2], o[0]), v = new T.Vector3(...o).cross(u), w = 0.17, b = [0, 1, 2].map((k) => { const a = k * 2.094; return [o[0] * 0.5 + (u.x * Math.cos(a) + v.x * Math.sin(a)) * w, o[1] * 0.5 + (u.y * Math.cos(a) + v.y * Math.sin(a)) * w, o[2] * 0.5 + (u.z * Math.cos(a) + v.z * Math.sin(a)) * w] }); for (let k = 0; k < 3; k++) P.push(...b[k], ...b[(k + 1) % 3], o[0] * 1.25, o[1] * 1.25, o[2] * 1.25) }
    const s = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); s.computeVertexNormals()
    const inst = (z: T.BufferGeometry) => { const x = new T.InstancedBufferGeometry(); x.setAttribute('position', z.attributes.position); if (z.attributes.normal) x.setAttribute('normal', z.attributes.normal); if (z.index) x.setIndex(z.index); ['iA', 'iB', 'iC'].forEach((k, i) => x.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4))); x.instanceCount = 0; return x }
    this.telo = inst(s); this.zar = inst(new T.PlaneGeometry(2, 2))
    // iA místo + semínko, iB odkud přiletěla + čas, iC barva + vzdálenost od středu pole 0..1
    const MISTO = `attribute vec4 iA,iB,iC; uniform float uCas; vec3 misto(){ float u=clamp((uCas-iB.w-iA.w*1.6)/2.4,0.,1.); u=1.-pow(1.-u,3.); vec3 p=mix(iB.xyz,iA.xyz,u); p.y+=sin(uCas*.4+iA.w*40.)*.8; return p; }
float blik(){ float f=fract(uCas*.55-iC.w*.8+iA.w*.06); return smoothstep(.05,.0,abs(f-.10))+smoothstep(.05,.0,abs(f-.24)); }`
    this.mT = new T.ShaderMaterial({
      defines: { SVETEL: SVETEL[0] }, uniforms: { ...sd },
      vertexShader: `${GLSL_KVAT}${GLSL_BOD}${MISTO} varying vec3 vN,vBl; varying vec3 vB; void main(){ vec4 q=osa(normalize(vec3(sin(iA.w*90.),.6,cos(iA.w*70.))),uCas*(.3+iA.w)+iA.w*9.); vec3 p=misto(); vN=otoc(q,normal); vBl=bodova(p,vN); vB=iC.rgb*blik(); gl_Position=projectionMatrix*viewMatrix*vec4(p+otoc(q,position)*(1.3+.5*iA.w),1.); }`,
      fragmentShader: `varying vec3 vN,vBl,vB; ${GLSL_SVETLO} void main(){ vec3 N=normalize(vN); gl_FragColor=vec4(vec3(.10,.105,.11)*(svetlo(N)+vBl)+vB*.12,1.); ${GLSL_KONEC}}`,
    })
    this.mZ = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uCas: sd.uCas, uPx: sd.uPx },
      vertexShader: `${MISTO} uniform float uPx; varying vec2 vU; varying vec3 vC; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(misto(),1.); float b=blik(), w=max(2.6,uPx*-v.z*2.6); if(b<.02){ gl_Position=vec4(2.,2.,2.,1.); return; } vC=iC.rgb*b; v.xy+=position.xy*w; v.z+=1.5; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float r=dot(vU,vU); if(r>1.) discard; gl_FragColor=vec4((vC*exp(-r*4.)+vec3(.8)*exp(-r*26.)*length(vC))*(1.-r)*1.5,1.); ${GLSL_KONEC}}`,
    })
    for (const [z, m, o] of [[this.telo, this.mT, 0], [this.zar, this.mZ, 5]] as const) { const x = new T.Mesh(z, m); x.frustumCulled = false; x.renderOrder = o; this.skupina.add(x) }
    this.skupina.visible = false
  }
  nastavKvalitu(q: number) { this.kvalita = q; this.zmena = true }
  /** Srovná pole se stavem bitvy. */
  srovnej(m: PoleMin[] | undefined) {
    const stare = this.pole; this.pole = (m ?? []).map((x) => { const s = stare.find((q) => q.id === x.id); return { id: x.id, strana: x.strana, p: new T.Vector3(...x.poloha), r: x.polomer, sila: x.sila, videt: x.strana === 'hrac' || x.odhalene, zdroj: s?.zdroj ?? null, t0: s?.t0 ?? -99 } }); this.zmena = true
  }
  poloz(id: string, strana: Strana, p: T.Vector3, zdroj: T.Vector3, cas: number, r = 95) { if (this.pole.some((x) => x.id === id)) return; this.pole.push({ id, strana, p: p.clone(), r, sila: 1, videt: strana === 'hrac', zdroj: zdroj.clone(), t0: cas }); this.zmena = true }
  /** Část pole vybuchla nebo ho odstřelili. */
  uber(id: string, naKolik: number) { const x = this.pole.find((q) => q.id === id); if (!x) return; x.sila = naKolik; x.videt = true; if (naKolik <= 0) this.pole = this.pole.filter((q) => q !== x); this.zmena = true }
  polomer(id: string) { return this.pole.find((x) => x.id === id)?.r ?? 95 }
  /** Náhodné místo miny v poli. */
  misto(p: T.Vector3, r: number, ven: T.Vector3) { const u = nahoda() * 6.283, q = Math.sqrt(nahoda()) * r; return ven.set(p.x + Math.cos(u) * q, p.y + (nahoda() - 0.5) * 14, p.z + Math.sin(u) * q) }
  snimek() {
    if (!this.zmena) return
    this.zmena = false; this.n = 0; const D = this.data, c = new T.Color()
    this.pole.forEach((x) => {
      if (!x.videt) return
      nasej(otisk(x.id)); c.setHex(BARVA[x.strana]); const n = NA_POLE[this.kvalita]
      for (let i = 0; i < n && this.n < NEJVIC; i++) {
        const u = i * 2.39996 + sum(i, 7) * 0.8, q = Math.sqrt((i + 0.5) / n), y = (sum(i, 8) - 0.5) * 16; if (sum(i, 9) > x.sila) continue
        const k = this.n++ * KROK, X = x.p.x + Math.cos(u) * q * x.r, Y = x.p.y + y, Z = x.p.z + Math.sin(u) * q * x.r
        D[k] = X; D[k + 1] = Y; D[k + 2] = Z; D[k + 3] = sum(i, 10); D[k + 4] = x.zdroj?.x ?? X; D[k + 5] = x.zdroj?.y ?? Y; D[k + 6] = x.zdroj?.z ?? Z; D[k + 7] = x.zdroj ? x.t0 : -99; D[k + 8] = c.r; D[k + 9] = c.g; D[k + 10] = c.b; D[k + 11] = q
      }
    })
    this.buf.needsUpdate = true; this.telo.instanceCount = this.zar.instanceCount = this.n; this.skupina.visible = this.n > 0
  }
  smaz() { this.pole = []; this.zmena = true }
  znicit() { this.telo.dispose(); this.zar.dispose(); this.mT.dispose(); this.mZ.dispose() }
}
