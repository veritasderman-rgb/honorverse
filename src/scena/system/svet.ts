/** Co v soustavě stojí: slunce, planety, měsíce, pás, stanice, Majáky, vraky a jejich dráhy. */
import * as T from 'three'
import type { StavSystemu, Teleso } from '../../system/typy'
import type { Modely } from '../lode/modely'
import { GLSL_KONEC } from '../sdilene'
import type { SpolecneU } from './flotily'
import type { Stuhy } from './cary'
import { M } from './smlouva'
import { vytvorTeleso, type DruhVzhledu, type Teleso3D } from './telesa'

export interface Svet {
  id: string; skupina: T.Group; slunce: T.Vector3; hotovo: Promise<unknown>
  /** poloměr na mapě teď; drobné stavby se zvětšují, aby šly z dálky vidět */ polomer(id: string, kam: T.Vector3): number
  /** držitelé stanic a Majáků se mění */ nastav(s: StavSystemu): void; cary(s: Stuhy, barva: T.Color): void; /** px = pixelů na jednotku ve vzdálenosti 1 */ snimek(dt: number, k: T.PerspectiveCamera, cas: number, px: number): void; znicit(): void
}
const bezHacku = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const MESICE: [RegExp, string][] = [[/titan/, 'titan'], [/\bio\b/, 'io'], [/europa/, 'europa'], [/gan[iy]m/, 'ganymed'], [/[ck]al+ist/, 'callisto'], [/phob|fob/, 'phobos'], [/deim/, 'deimos'], [/encel/, 'enceladus'], [/rhea/, 'rhea'], [/[ij]apet/, 'iapetus'], [/mimas/, 'mimas'], [/tet?hy/, 'tethys'], [/dione/, 'dione'], [/^mesic|luna/, 'mesic']]
const PEVNE: DruhVzhledu[] = ['ledovy', 'poustni', 'oceansky', 'lavovy', 'mrtvy']
const haz = (s: string) => { let h = 7; for (const z of s) h = (Math.imul(h, 31) + z.charCodeAt(0)) >>> 0; return h }
/** Podle jména skutečné těleso, jinak vymyšlené, ale pořád stejné. */
export function vzhled(t: Teleso, s: Pick<StavSystemu, 'telesa' | 'seed'>): [DruhVzhledu, string] {
  const j = bezHacku(t.jmeno), id = `${s.seed}-${t.id}`
  if (t.druh === 'slunce') return ['slunce', /dvoj/.test(j) ? 'dvojhvezda' : /trpas|cerven/.test(j) ? 'cerveny' : /bil/.test(j) ? 'bile' : 'zlute']
  if (t.druh === 'pas') return [s.telesa.some((p) => p.druh === 'planeta' && Math.hypot(p.poloha[0] - t.poloha[0], p.poloha[1] - t.poloha[1], p.poloha[2] - t.poloha[2]) < p.polomer) ? 'prstenec' : 'pas', id]
  if (t.druh === 'mesic') return ['mesic', MESICE.find(([r]) => r.test(j))?.[1] ?? id]
  for (const [r, d] of [[/saturn/, 'saturn'], [/jupiter/, 'jupiter'], [/mars/, 'mars'], [/^zeme|\bzeme$/, 'zeme']] as [RegExp, DruhVzhledu][]) if (r.test(j)) return [d, id]
  // plynný obr je velký a jen on; menší planety jsou pevné
  if (t.id === 'obr' || t.polomer >= 2.5) return ['plynny', id]
  return [PEVNE[haz(id) % PEVNE.length], id]
}

const VS = 'attribute vec4 barva,data; varying vec4 vC,vD; varying vec3 vN,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=barva; vD=data; gl_Position=projectionMatrix*viewMatrix*w; }'
const FS = `uniform vec3 uSlPoz,uStr; uniform float uSvit,uCas; varying vec4 vC,vD; varying vec3 vN,vW; void main(){ vec3 N=normalize(vN),S=normalize(uSlPoz-vW),V=normalize(cameraPosition-vW); vec3 b=mix(vC.rgb,uStr*.5,vD.x*.7)*vD.y; vec3 c=b*(vec3(1.,.93,.84)*max(dot(N,S),0.)*2.+vec3(.10,.13,.19)); c+=uStr*pow(1.-max(0.,dot(N,V)),2.5)*.30+(vC.rgb*vC.a*1.6+uStr*vD.w*2.)*uSvit; gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`
/** Stavba na mapě: skutečný model, který z dálky neklesne pod čitelnou velikost. */
class Stavba {
  readonly skupina = new T.Group(); readonly hotovo: Promise<void>; r = 6
  private u: Record<string, T.IUniform>; private zar: T.Mesh | null = null
  constructor(readonly t: Teleso, modely: Modely, spol: SpolecneU) {
    const majak = t.druh === 'majak', vrak = t.druh === 'vrak', jm = majak ? 'majak' : vrak ? 'burgos' : /tank|cerpa|palivo|led/.test(bezHacku(t.jmeno)) ? 'stanice-tanky' : /dok|obytn|mesto/.test(bezHacku(t.jmeno)) ? 'stanice-obytna' : 'stanice'
    this.u = { ...spol, uStr: { value: this.barva(t) }, uSvit: { value: vrak ? 0 : 1 } }
    this.skupina.position.set(...t.poloha).multiplyScalar(M)
    if (majak) {
      this.zar = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xy+=position.xy*length(modelMatrix[0].xyz)*2.2; gl_Position=projectionMatrix*v; }',
        // maják bliká jako maják: jeden dlouhý záblesk za čtyři vteřiny
        fragmentShader: `uniform vec3 uStr; uniform float uCas; varying vec2 vU; void main(){ float r=length(vU); if(r>1.) discard; float f=fract(uCas*.25),b=exp(-f*5.); float k=.07/(r*r+.025)*pow(1.-r,3.)*(.55+1.2*b)+exp(-pow((r-f)*16.,2.))*.5*(1.-f); gl_FragColor=vec4(mix(uStr,vec3(1.),exp(-r*r*40.)*.7)*k,1.); ${GLSL_KONEC}}`,
      })); this.zar.renderOrder = 5; this.zar.frustumCulled = false; this.skupina.add(this.zar)
    }
    this.hotovo = modely.lod(jm, vrak ? 1 : 1).then((g) => { if (g) { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; m.name = 'model'; m.scale.setScalar(2); if (vrak) m.rotation.set(0.7, 1.1, 0.5); this.skupina.add(m) } })
  }
  barva(t: Teleso) { return new T.Color(t.drzi === 'hrac' ? 0x6cb4ff : t.drzi === 'souper' ? 0xff5638 : 0xcfe0f5) }
  snimek(kam: T.Vector3, cas: number, t: Teleso) {
    const d = kam.distanceTo(this.skupina.position); this.r = T.MathUtils.clamp(d * (this.t.druh === 'majak' ? 0.022 : 0.016), 6, this.t.druh === 'majak' ? 46 : 30); this.skupina.scale.setScalar(this.r)
    const m = this.skupina.getObjectByName('model'); if (m && this.t.druh !== 'majak') m.rotation.y = cas * (this.t.druh === 'vrak' ? 0.02 : 0.05); (this.u.uStr.value as T.Color).copy(this.barva(t))
  }
  znicit() { this.skupina.traverse((o) => { const m = o as T.Mesh; (m.material as T.Material | undefined)?.dispose?.(); if (o === this.zar) m.geometry.dispose() }) }
}

export function postavSvet(r: T.WebGLRenderer, s: StavSystemu, kvalita: 0 | 1 | 2, modely: Modely, spol: SpolecneU, _sum: T.Texture): Svet {
  const skupina = new T.Group(), v = (t: Teleso) => new T.Vector3(...t.poloha).multiplyScalar(M), sl = s.telesa.find((t) => t.druh === 'slunce'), slunce = sl ? v(sl) : new T.Vector3(-2400, 1100, 2000)
  const koule: { t: Teleso; o: Teleso3D; z: T.Vector3; r: number }[] = [], stavby = new Map<string, Stavba>()
  const saturn = s.telesa.some((t) => t.druh === 'planeta' && vzhled(t, s)[0] === 'saturn')
  for (const t of s.telesa) {
    if (t.druh === 'pas' && saturn && vzhled(t, s)[0] === 'prstenec') continue // prstence má už planeta
    if (t.druh === 'stanice' || t.druh === 'majak' || t.druh === 'vrak') { const b = new Stavba(t, modely, spol); stavby.set(t.id, b); skupina.add(b.skupina); continue }
    const [d, id] = vzhled(t, s), o = vytvorTeleso(r, d, id, t.polomer * M, kvalita); o.objekt.position.copy(v(t)); skupina.add(o.objekt); koule.push({ t, o, z: o.objekt.scale.clone(), r: t.polomer * M })
  }
  // měsíce patří nejbližší planetě, planety slunci
  const planety = s.telesa.filter((t) => t.druh === 'planeta').map((t) => ({ t, p: v(t) }))
  const drahy = s.telesa.filter((t) => t.druh === 'mesic').flatMap((t) => { const p = v(t), n = planety.reduce<(typeof planety)[0] | null>((a, x) => (!a || x.p.distanceTo(p) < a.p.distanceTo(p) ? x : a), null); return n && n.p.distanceTo(p) < 16 * M ? [oblouk(n.p, p, 1)] : [] })
  if (sl) for (const x of planety) drahy.push(oblouk(slunce, x.p, 0.16))
  let nynejsi = s
  return {
    id: s.id + s.seed, skupina, slunce, hotovo: Promise.all([...koule.map((k) => k.o.hotovo), ...[...stavby.values()].map((b) => b.hotovo)]),
    polomer: (id) => stavby.get(id)?.r ?? koule.find((k) => k.t.id === id)?.r ?? M,
    cary(c, barva) { for (const d of drahy) { const n = Math.floor(d.length / 2); c.pridej(d.slice(0, n + 1), { barva, sirka: 1.1, kryt: [0.03, 0.42] }); c.pridej(d.slice(n), { barva, sirka: 1.1, kryt: [0.42, 0.03] }) } },
    snimek(dt, k, cas, px) { for (const x of koule) {
      // malý měsíc zdálky neklesne pod pár pixelů, zblízka má svou skutečnou velikost
      const nejm = x.t.druh === 'mesic' || x.t.druh === 'planeta' ? (k.position.distanceTo(x.o.objekt.position) * (x.t.druh === 'mesic' ? 6.5 : 14)) / px : 0, r = x.t.polomer * M, m = Math.max(1, nejm / r); x.r = r * m; x.o.objekt.scale.copy(x.z).multiplyScalar(m); x.o.snimek(dt, slunce, k)
    } for (const b of stavby.values()) b.snimek(k.position, cas, nynejsi.telesa.find((t) => t.id === b.t.id) ?? b.t) },
    znicit() { skupina.removeFromParent(); for (const x of koule) x.o.znicit(); for (const b of stavby.values()) b.znicit() },
    nastav(n) { nynejsi = n },
  }
}
/** Část kruhu kolem středu, která prochází tělesem; těleso je uprostřed oblouku. dil = jaká část kruhu. */
function oblouk(stred: T.Vector3, p: T.Vector3, dil: number): T.Vector3[] {
  const a = p.clone().sub(stred), R = a.length(), x = a.clone().normalize(), y = new T.Vector3(0, 1, 0).cross(x).normalize(), n = dil >= 1 ? 128 : 48, b: T.Vector3[] = []
  for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * 6.28319 * dil; b.push(stred.clone().addScaledVector(x, Math.cos(u) * R).addScaledVector(y, Math.sin(u) * R)) }
  return b
}
