/**
 * Bojiště tahové bitvy ve 3D. Stav bitvy jen zobrazuje: lodě stojí na polích
 * ve třech výškách, mezi koly visí v prostoru letící salvy a provedené kolo
 * se přehraje z událostí, které vrátila pravidla. Přehrávání je čistá funkce
 * času, takže stejný kód pouští kolo naživo i filmový záznam.
 */
import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { lodId } from '../../bitva/pravidla'
import type { Bitva, BLod, Bod, Salva, Udalost } from '../../bitva/typy'
import { HVEZDA, OHEN, PRSTENEC, Stuhy, VLNA, Zare } from '../bojkamera/efekty'
import { prelozNaPozadi } from '../bojkamera/sum'
import { klinCas, nactiSablonu, nastavKlin, postavLod, vzhledModelu, zrusLod, type Lod3D, type Sablona } from '../bojkamera/lode'
import { Povrchy } from '../bojkamera/materialy'
import { STUPNE } from '../bojkamera/kvalita'
import { MODELY, type Zar } from '../bojkamera/pravidla'
import { odrazy } from '../bojkamera/prostredi'
import { FOV, oko, posun, type Platno, type Pohled } from '../mapa/kamera'
import { hmotaHvezdy, postavOblohu, zareTextura } from '../pomezi/telesa'
import { kamen, mesic, PlanetaPod } from './planeta'
import { hash } from '../pomezi/geometrie'
import { BRANA_X, ROZTEC, SMER_Y, svet } from './prostor'
import { casovani, type Casy } from './casovani'

export interface VzhledMista { hvezda: string; planeta: string; plyn: boolean; zivot: number; seed: number; zarOni: Zar; /** flotila jen letí, klíny jsou stažené */ klid?: boolean; /** brána za pravým okrajem: otevřená domů, nebo zhaslá za námi */ brana?: 'otevrena' | 'zavrena' }

const VEL = 0.72
const MODEL: Record<string, string> = { ...MODELY, kolebka: 'kolebka' }
const MAX_POLI = 460
const B = {
  my: new T.Color(0x7fd0ff), oni: new T.Color(0xff5a4a), bila: new T.Color(0xffffff), tepla: new T.Color(0xffc27a), stit: new T.Color(0x66b8ff),
  klin: new T.Color(0x8fb8ff), zelena: new T.Color(0x7dffb0), zlata: new T.Color(0xffd070),
}
/** jak dlouho letí loď z okraje desky do hrdla brány */
export const PRULET = 2.4
const V = (x = 0, y = 0, z = 0): T.Vector3 => new T.Vector3(x, y, z)
const v3 = (b: Bod): T.Vector3 => { const [x, y, z] = svet(b); return V(x, y, z) }
const hlad = (u: number): number => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x) }
const mezi01 = (u: number): number => Math.min(1, Math.max(0, u))

/** políčko mřížky; jas 0–1 */
export interface PoleM { b: Bod; barva: number; jas: number; plne?: number }
/** hologram: kam loď dorazí */
export interface HoloM { klic: string; trida: string; stanice?: boolean; b: Bod; smer: number; barva: number; jas: number; odvalena?: boolean }
/** oblouk mezi body; `tok` = běžící světla ve směru palby */
export interface SipkaM { a: Bod; b: Bod; barva: number; jas: number; oblouk: number; tok?: boolean; sire?: number; pres?: Bod[] }

const POLE_VS = `attribute vec4 vzhled;varying vec2 P;varying vec4 C;void main(){P=position.xz;C=vzhled;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
const POLE_FS = `varying vec2 P;varying vec4 C;uniform float cas;void main(){
float d=max(abs(P.x),max(abs(dot(P,vec2(.5,.8660254))),abs(dot(P,vec2(-.5,.8660254)))))/.8660254;
float w=fwidth(d);float hrana=smoothstep(1.-w*2.6-.018,1.-w*1.2,d)*smoothstep(1.02,1.-w*.4,d);
float vnitrek=C.a*(.10+.26*d*d*d+.05*sin(d*16.-cas*3.));
gl_FragColor=vec4(C.rgb*(hrana+vnitrek),1.);}`
const HOLO_VS = `varying vec3 N,V;varying float Y;void main(){vec4 m=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=normalize(-m.xyz);Y=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*m;}`
const HOLO_FS = `varying vec3 N,V;varying float Y;uniform vec3 barva;uniform float cas,jas;void main(){float f=pow(1.-abs(dot(normalize(N),normalize(V))),1.6);float r=.62+.38*sin(Y*7.-cas*5.);gl_FragColor=vec4(barva*(.05+f*.85)*r*jas,1.);}`

/** štít: elipsoid kolem lodi, který se ukáže jen tam a tehdy, když do něj něco narazí */
const STIT_VS = `varying vec3 P,N,V;void main(){P=normalize(position);vec4 m=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*position);V=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`
const STIT_FS = `varying vec3 P,N,V;uniform vec3 smer,barva;uniform float t,sila;
float hexa(vec2 p){p*=vec2(1.,1.1547);p.y+=mod(floor(p.x),2.)*.5;p=abs(fract(p)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}
void main(){float d=acos(clamp(dot(P,smer),-1.,1.));float vlna=exp(-pow((d-t*2.6)*5.,2.));float skvrna=exp(-d*d*3.2)*exp(-t*3.);
float m=smoothstep(.16,.02,hexa(vec2(atan(P.z,P.x)*7.,P.y*6.5)));float f=pow(1.-abs(dot(normalize(N),normalize(V))),1.6);
float k=(vlna*.75+skvrna*1.5)*(.22+m*.95)+f*.35*exp(-t*2.4);gl_FragColor=vec4(barva*k*sila*(1.-smoothstep(.75,1.,t)),1.);}`

const JICEN = `varying vec2 P;uniform float cas;uniform vec3 barva;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float m(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){float r=length(P);if(r>1.)discard;float tah=2.2/(r+.18)-cas*.5;vec2 d=P/max(r,.001);
vec2 q=vec2(d.x*cos(tah)-d.y*sin(tah),d.x*sin(tah)+d.y*cos(tah));
float v=m(q*2.4+vec2(-log(r+.05)*2.2-cas*.22,cas*.05)),w=m(q*6.+vec2(-log(r+.05)*4.-cas*.5,3.));
float vlakna=smoothstep(.42,.8,v)*.9+pow(w,3.)*1.5,stred=exp(-r*r*16.)*1.6,okraj=smoothstep(1.,.72,r)*smoothstep(.0,.25,r+.25),lem=exp(-pow((r-.93)*20.,2.))*.7;
vec3 c=mix(mix(barva*vec3(.35,.3,.9),barva,smoothstep(.1,.7,vlakna)),vec3(.86,.95,1.),clamp(vlakna*vlakna*.22+stred*.8,0.,1.));gl_FragColor=vec4(c*(vlakna*okraj*.55+.05*okraj+stred*.55+lem*.6),clamp((vlakna+.35)*okraj+stred+lem,0.,1.));}`

interface Kus { l: Lod3D; odval: number; zhasla: number; otres: number }
export interface Prehravka { s0: Bitva; s1: Bitva; u: Udalost[]; c: Casy }

export { filmovyZaber } from './film'

export class Bojiste3D {
  private r: T.WebGLRenderer
  private scena = new T.Scene()
  readonly kamera = new T.PerspectiveCamera(FOV, 1, 2, 14000)
  private skladac: EffectComposer
  private zare = new Zare(1400)
  private stuhy = new Stuhy(14000)
  private povrchy: Povrchy
  private nebe: T.Group
  private pod: PlanetaPod
  private planetaM: T.Object3D[] = []
  private brana: { zebra: T.Group; jicen: T.ShaderMaterial | null; d: Lod3D } | null = null
  private bedny = new Map<string, T.Mesh>()
  private sablony = new Map<string, Sablona | null>()
  private lode = new Map<number, Kus>()
  private mriz: T.InstancedMesh
  private mrizV: T.InstancedBufferAttribute
  private mrizZa: T.InstancedMesh
  private hola = new Map<string, { g: T.Group; m: T.ShaderMaterial; podle: string }>()
  private stity: { o: T.Mesh; m: T.ShaderMaterial }[] = []
  private stitu = 0
  private sipkyM: SipkaM[] = []
  private barvy = new Map<number, T.Color>()
  private vraky: { p: T.Vector3; k: number; seed: number }[] = []
  private zahodit: { dispose(): void }[] = []
  private stupen = 0
  private konec = false
  private cas = 0
  /** otřes obrazu po zásahu */
  private otres = 0
  hotovo: Promise<void>

  constructor(platno: HTMLCanvasElement, private s: Bitva, private v: VzhledMista, private telefon: boolean) {
    this.r = new T.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' })
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.4
    this.r.setClearColor(0x02050a, 1)
    this.povrchy = new Povrchy(telefon, import.meta.env.BASE_URL)
    this.nebe = postavOblohu(telefon, this.zahodit, v.seed)
    odrazy(this.r, this.scena, v.hvezda, v.planeta)
    this.scena.environmentIntensity = 0.8
    const slunce = new T.DirectionalLight(new T.Color(v.hvezda).lerp(new T.Color(0xffffff), 0.45), 3.6)
    slunce.position.set(-1, 0.55, -0.75)
    const druhe = new T.DirectionalLight(0x5f93d8, 1.1)
    druhe.position.set(0.8, 0.5, 1)
    this.pod = new PlanetaPod(v, slunce.position, telefon, this.zahodit)
    if (this.pod.noc) { slunce.position.y = 0.12; druhe.intensity = 1.5 }
    this.scena.add(this.pod.skupina, slunce, druhe, this.nebe, this.zare.mesh, this.stuhy.mesh)
    this.mista()
    const hg = new T.CircleGeometry(1, 6, Math.PI / 6).rotateX(-Math.PI / 2)
    this.mrizV = new T.InstancedBufferAttribute(new Float32Array(MAX_POLI * 4), 4)
    hg.setAttribute('vzhled', this.mrizV)
    const hm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { cas: klinCas }, vertexShader: POLE_VS, fragmentShader: POLE_FS })
    this.mriz = new T.InstancedMesh(hg, hm, MAX_POLI)
    this.mriz.frustumCulled = false
    this.mriz.count = 0
    // pole za měsícem prosvítají: i na ně jde letět
    const hz = hm.clone()
    hz.uniforms = { cas: klinCas, k: { value: 0.3 } }
    hz.fragmentShader = POLE_FS.replace('uniform float cas;', 'uniform float cas,k;').replace('(hrana+vnitrek)', '(hrana+vnitrek)*k')
    hz.depthFunc = T.GreaterDepth
    this.mrizZa = new T.InstancedMesh(hg, hz, MAX_POLI)
    this.mrizZa.instanceMatrix = this.mriz.instanceMatrix
    this.mrizZa.frustumCulled = false
    this.mrizZa.renderOrder = 3
    this.scena.add(this.mriz, this.mrizZa)
    this.zahodit.push(hg, hm, hz, this.mriz, this.mrizZa)
    const cil = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: telefon ? 0 : 4 })
    this.skladac = new EffectComposer(this.r, cil)
    this.skladac.addPass(new RenderPass(this.scena, this.kamera))
    this.skladac.addPass(new UnrealBloomPass(new T.Vector2(4, 4), 0.55, 0.6, 0.92))
    this.skladac.addPass(new OutputPass())
    this.hotovo = this.nacti()
  }

  // ---------- stavba ----------

  private mista(): void {
    const koule = new T.SphereGeometry(1, 64, 40), zt = zareTextura()
    this.zahodit.push(koule, zt)
    // hvězda daleko za bojištěm
    const mh = hmotaHvezdy(this.v.hvezda, hash(`${this.v.seed}`)), hv = new T.Mesh(koule, mh)
    hv.position.set(-4700, this.pod.noc ? 60 : this.s.boure ? 950 : 2300, -3600)
    hv.scale.setScalar(this.s.boure ? 520 : 260)
    const ms = new T.SpriteMaterial({ map: zt, color: this.v.hvezda, blending: T.AdditiveBlending, depthWrite: false })
    const sp = new T.Sprite(ms)
    sp.position.copy(hv.position)
    sp.scale.setScalar(3400)
    this.scena.add(hv, sp)
    this.zahodit.push(mh, ms)
    for (const t of this.s.teren) {
      if (t.t !== 'planeta') continue
      const m = mesic(Math.floor(hash(`${this.v.seed}m${t.q}|${t.r}`) * 900), this.zahodit), [x, , z] = svet({ ...t, l: 0 })
      m.position.set(x, 0, z)
      m.scale.setScalar(ROZTEC * 0.47)
      this.planetaM.push(m)
      this.scena.add(m)
    }
    this.mlhovina()
    const ast = this.s.teren.filter(t => t.t === 'asteroidy')
    if (ast.length) {
      const g = kamen(this.v.seed), m = new T.MeshStandardMaterial({ color: 0x8f8070, roughness: 1 })
      const n = this.telefon ? 14 : 26, im = new T.InstancedMesh(g, m, ast.length * n), o = new T.Object3D()
      ast.forEach((t, i) => {
        const [x, , z] = svet({ ...t, l: 0 })
        for (let j = 0; j < n; j++) {
          const k = `${t.q}|${t.r}|${j}`, a = hash(k) * 6.283, d = Math.sqrt(hash(`d${k}`)) * ROZTEC * 0.5
          o.position.set(x + Math.cos(a) * d, (hash(`v${k}`) - 0.5) * 46, z + Math.sin(a) * d)
          o.rotation.set(a * 5, a * 3, a)
          o.scale.setScalar(0.5 + hash(`s${k}`) ** 3 * 4.2)
          o.updateMatrix()
          im.setMatrixAt(i * n + j, o.matrix)
        }
      })
      this.scena.add(im)
      this.zahodit.push(g, m, im)
    }
  }

  /** mlhovina na desce: pár převalujících se chuchvalců nad každým polem */
  private mlhaS: { s: T.Sprite; y: number; f: number }[] = []
  private mlhovina(): void {
    const pole = this.s.teren.filter(t => t.t === 'mlha')
    if (!pole.length) return
    const g = document.createElement('canvas'), n = 128, x = (g.width = g.height = n, g.getContext('2d')!), d = x.createImageData(n, n)
    const h = (a: number, b: number): number => hash(`${this.v.seed}f${a}|${b}`), sum = (a: number, b: number): number => { const i = Math.floor(a), j = Math.floor(b), u = hlad(a - i), w = hlad(b - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = Math.hypot(i - n / 2, j - n / 2) / (n / 2), v = sum(i / 22, j / 22) * 0.55 + sum(i / 10 + 40, j / 10) * 0.3 + sum(i / 5, j / 5 + 70) * 0.15
      d.data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 0.9 * Math.min(1, Math.max(0, v * 2.3 - 0.55))], (j * n + i) * 4)
    }
    x.putImageData(d, 0, 0)
    const tex = new T.CanvasTexture(g), barvy = [0x6a4fc0, 0x3f7fb0, 0x9a5fb8].map(c => { const m = new T.SpriteMaterial({ map: tex, color: c, transparent: true, opacity: 0.36, depthWrite: false }); this.zahodit.push(m); return m })
    this.zahodit.push(tex)
    pole.forEach((t, i) => {
      const [px, , pz] = svet({ ...t, l: 0 })
      for (let j = 0; j < (this.telefon ? 4 : 7); j++) {
        const k = `${t.q}|${t.r}|${j}`, a = hash(`m${k}`) * 6.283, r = Math.sqrt(hash(`n${k}`)) * ROZTEC * 0.55, m = barvy[(i + j) % 3].clone(), s = new T.Sprite(m)
        m.rotation = a
        this.zahodit.push(m)
        s.position.set(px + Math.cos(a) * r, (hash(`o${k}`) - 0.5) * 42, pz + Math.sin(a) * r)
        s.scale.setScalar(30 + hash(`p${k}`) * 26)
        this.scena.add(s)
        this.mlhaS.push({ s, y: s.position.y, f: a })
      }
    })
  }

  private async nacti(): Promise<void> {
    const vse = [...this.s.lode, ...this.s.zaloha, ...this.s.posily.flatMap(p => p.lode)]
    const modely = [...new Set(vse.map(l => (l.stanice ? 'pevnost' : MODEL[l.trida])))]
    await Promise.all(modely.map(async m => {
      try {
        const [x] = await Promise.all([nactiSablonu(m, import.meta.env.BASE_URL, this.telefon), this.povrchy.priprav(vzhledModelu(m).styl)])
        this.sablony.set(m, x)
      } catch { this.sablony.set(m, null) }
    }))
    if (this.v.brana) await this.postavBranu(this.v.brana)
    if (this.konec) return
    this.stav(this.s)
    // překlad shaderů běží vedle, stránka mezitím žije; kreslí se, až je všechno hotové
    await this.pod.pec(this.r)
    await (this.nebe.userData.pec as (r: T.WebGLRenderer) => Promise<void>)(this.r)
    if (this.konec) return
    await prelozNaPozadi(this.r, this.scena, this.kamera, this.skladac.renderTarget1)
  }

  /** tři žebra za okrajem desky; otevřená má v hrdle vír, zavřená jen stojí tmavá za námi */
  private async postavBranu(jaka: 'otevrena' | 'zavrena'): Promise<void> {
    try {
      const [s] = await Promise.all([nactiSablonu('brana', import.meta.env.BASE_URL, this.telefon), this.povrchy.priprav(vzhledModelu('brana').styl)])
      if (this.konec) return
      const zebra = new T.Group(), d = postavLod(s, 'civil', this.povrchy, this.telefon), znam = jaka === 'otevrena' ? 1 : -1
      // zhaslá brána: zářiče nesvítí, zbylo pár oken strážnice
      if (jaka === 'zavrena') d.uniformy.okna.value = 0.15
      d.trup.traverse(o => { if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial) o.material.color.multiplyScalar(jaka === 'zavrena' ? 0.03 : 0.62) })
      zebra.add(d.skupina)
      zebra.scale.setScalar(5.2)
      zebra.position.set(znam > 0 ? BRANA_X : -ROZTEC * 6 - 190, znam > 0 ? 18 : 40, znam > 0 ? 0 : -150)
      this.scena.add(zebra)
      let jicen: T.ShaderMaterial | null = null
      if (jaka === 'otevrena') {
        const g = new T.CircleGeometry(1, 72).rotateY(-Math.PI / 2)
        jicen = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { cas: klinCas, barva: { value: new T.Color(0x3f8dff) } }, vertexShader: 'varying vec2 P;void main(){P=position.zy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: JICEN })
        const m = new T.Mesh(g, jicen)
        m.scale.setScalar(68)
        m.position.copy(zebra.position)
        const sv = new T.PointLight(0x6fb0ff, 5000, 420)
        sv.position.copy(zebra.position).x -= 26
        this.scena.add(m, sv)
        this.zahodit.push(g, jicen)
      }
      this.brana = { zebra, jicen, d }
    } catch { this.brana = null }
  }

  private kus(l: BLod): Kus | null {
    let k = this.lode.get(l.id)
    if (k) return k
    const s = this.sablony.get(l.stanice ? 'pevnost' : MODEL[l.trida])
    if (!s) return null
    const zar: Zar = l.strana === 'my' ? 'avalon' : this.v.zarOni
    const d = postavLod(s, zar, this.povrchy, this.telefon)
    d.skupina.scale.setScalar(VEL * (l.stanice ? 0.85 : 1))
    d.skupina.position.copy(v3(l))
    d.skupina.rotation.y = SMER_Y(l.smer)
    this.scena.add(d.skupina)
    k = { l: d, odval: 0, zhasla: 0, otres: 0 }
    this.lode.set(l.id, k)
    return k
  }

  /** ustálený stav mezi koly */
  stav(s: Bitva): void {
    this.s = s
    // po vráceném kole vrak zase letí
    this.vraky = this.vraky.filter(w => { const l = s.lode.find(a => a.id === w.seed); return !l || l.stav === 'znicena' })
    for (const l of s.lode) {
      const k = this.kus(l)
      if (!k) continue
      const zije = l.stav === 'boj' || l.stav === 'zajata'
      k.l.skupina.visible = zije
      if (l.stav === 'znicena' && !this.vraky.some(w => w.seed === l.id)) this.vraky.push({ p: v3(l), k: k.l.meritko, seed: l.id })
    }
    const zbyle = new Set(s.bedny.map(b => `${b.q}|${b.r}|${b.l}`))
    for (const b of s.bedny) {
      const kl = `${b.q}|${b.r}|${b.l}`
      if (this.bedny.has(kl)) continue
      const g = new T.BoxGeometry(5, 3.4, 3.4), m = new T.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.6, metalness: 0.4 }), o = new T.Mesh(g, m)
      o.position.copy(v3(b))
      this.scena.add(o)
      this.bedny.set(kl, o)
      this.zahodit.push(g, m)
    }
    for (const [k, o] of this.bedny) o.visible = zbyle.has(k)
  }

  private b(c: number): T.Color {
    let x = this.barvy.get(c)
    if (!x) this.barvy.set(c, x = new T.Color(c))
    return x
  }
  /** mřížka: která pole svítí a jak */
  pole(p: readonly PoleM[]): void {
    const m = new T.Matrix4(), k = ROZTEC / Math.sqrt(3) * 0.95
    p.slice(0, MAX_POLI).forEach((a, i) => {
      const [x, y, z] = svet(a.b), c = this.b(a.barva)
      m.makeScale(k, 1, k).setPosition(x, y, z)
      this.mriz.setMatrixAt(i, m)
      this.mrizV.setXYZW(i, c.r * a.jas, c.g * a.jas, c.b * a.jas, a.plne ?? 0)
    })
    this.mriz.count = this.mrizZa.count = Math.min(MAX_POLI, p.length)
    this.mriz.instanceMatrix.needsUpdate = this.mrizV.needsUpdate = true
  }
  sipky(p: readonly SipkaM[]): void { this.sipkyM = [...p] }
  hologramy(p: readonly HoloM[]): void {
    const jsou = new Set<string>()
    for (const h of p) {
      const jm = h.stanice ? 'pevnost' : MODEL[h.trida], s = this.sablony.get(jm)
      if (!s) continue
      jsou.add(h.klic)
      let o = this.hola.get(h.klic)
      if (!o || o.podle !== jm) {
        if (o) { this.scena.remove(o.g); o.m.dispose() }
        const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { cas: klinCas, barva: { value: new T.Color() }, jas: { value: 1 } }, vertexShader: HOLO_VS, fragmentShader: HOLO_FS })
        const g = new T.Group(), t = new T.Group()
        t.scale.setScalar(s.mez)
        for (const d of s.dily) if (d.material === 'trup') t.add(new T.Mesh(d.geometrie, m))
        g.add(t)
        g.scale.setScalar(VEL * (h.stanice ? 0.85 : 1))
        this.scena.add(g)
        this.hola.set(h.klic, o = { g, m, podle: jm })
      }
      o.g.visible = true
      o.g.position.copy(v3(h.b))
      o.g.rotation.set(0, SMER_Y(h.smer), 0)
      o.g.children[0].rotation.x = h.odvalena ? Math.PI / 2 : 0
      o.m.uniforms.barva.value = this.b(h.barva)
      o.m.uniforms.jas.value = h.jas
    }
    for (const [k, o] of this.hola) if (!jsou.has(k)) o.g.visible = false
  }
  private kresliSipky(oci: T.Vector3): void {
    for (const s of this.sipkyM) {
      const c = this.b(s.barva), w = s.sire ?? 0.5
      if (s.pres && s.pres.length > 1) {
        const k = new T.CatmullRomCurve3(s.pres.map(v3), false, 'centripetal').getPoints(s.pres.length * 5)
        this.stuhy.pridej(k, oci, c, () => w, x => s.jas * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin((x * s.pres!.length * 3 - this.cas * 2.4) * 2))))
        continue
      }
      const a = v3(s.a), b = v3(s.b), n = 22, d = a.distanceTo(b), f = Math.max(0, 1 - 9 / Math.max(10, d))
      const bod = (u: number): T.Vector3 => { const p = a.clone().lerp(b, u * f + (1 - f) * 0.5); p.y += Math.sin(Math.PI * u) * s.oblouk * d; return p }
      this.stuhy.pridej(Array.from({ length: n }, (_, i) => bod(i / (n - 1))), oci, c, () => w, x => s.jas * (s.tok ? 0.28 + 0.9 * Math.max(0, Math.sin((x * d / 9 - this.cas * 1.5) * Math.PI)) ** 3 : 0.8))
      this.zare.pridej(bod(1), 3.4, c, s.jas)
    }
  }

  velikost(p: Platno, stupen: number): void {
    this.stupen = stupen
    const pr = Math.min(devicePixelRatio || 1, STUPNE[stupen].rozliseni)
    this.r.setPixelRatio(pr)
    this.r.setSize(p.w, p.h, false)
    this.skladac.setPixelRatio(pr)
    this.skladac.setSize(p.w, p.h)
    this.kamera.aspect = p.w / p.h
    const o = posun(p)
    if (o.x || o.y) this.kamera.setViewOffset(p.w, p.h, -o.x, -o.y, p.w, p.h)
    else this.kamera.clearViewOffset()
    this.kamera.updateProjectionMatrix()
  }

  /** poloha lodi v čase přehrávky; mimo ni stojí na svém poli */
  private pozice(l: BLod, p: Prehravka | null, t: number): { b: T.Vector3; y: number; tah: number } {
    const k = this.drahou(l, p, t), konec = p?.c.konce.get(l.id), a = konec?.jak === 'odletela' ? t - konec.t : 0
    if (a <= 0) return k
    // odlet: rozjede se po přídi pryč, u otevřené brány rovnou do hrdla
    if (this.brana?.jicen) { const u = mezi01(a / PRULET), c = this.brana.zebra.position; return { b: k.b.lerp(c, u * u), y: k.y * (1 - hlad(u * 2)), tah: 1 } }
    return { b: k.b.add(V(Math.cos(k.y), 0, -Math.sin(k.y)).multiplyScalar(a * a * 80)), y: k.y, tah: 1 }
  }
  private drahou(l: BLod, p: Prehravka | null, t: number): { b: T.Vector3; y: number; tah: number } {
    const e = p?.u.find(a => a.e === 'pohyb' && a.lod === l.id)
    if (!p || !e || e.e !== 'pohyb') { const z = p ? lodId(p.s0, l.id) ?? l : l; return { b: v3(z), y: SMER_Y(z.smer), tah: 0 } }
    const u = hlad((t - p.c.pohyb[0]) / (p.c.pohyb[1] - p.c.pohyb[0])), z = lodId(p.s0, l.id)!
    const c = e.cesta.map(v3)
    const y0 = SMER_Y(z.smer), y1 = SMER_Y(e.smer)
    let dy = y1 - y0
    while (dy > Math.PI) dy -= 2 * Math.PI
    while (dy < -Math.PI) dy += 2 * Math.PI
    if (c.length < 2) return { b: c[0], y: y0 + dy * u, tah: 0 }
    const krivka = new T.CatmullRomCurve3(c, false, 'centripetal'), b = krivka.getPoint(u)
    // příď jde po dráze letu a na konci se srovná do nařízeného směru
    const d = krivka.getTangent(Math.min(0.999, u)), po = Math.atan2(-d.z, d.x), k = u < 0.75 ? hlad(u * 4) : 1 - hlad((u - 0.75) * 4)
    let r = po - (y0 + dy * u)
    while (r > Math.PI) r -= 2 * Math.PI
    while (r < -Math.PI) r += 2 * Math.PI
    return { b, y: y0 + dy * u + r * k, tah: Math.sin(Math.PI * mezi01(u)) }
  }

  /** letící salva: roj raket mezi místem odpalu a cílem */
  private roj(v: Pick<Salva, 'id' | 'n' | 'strana'>, a: T.Vector3, b: T.Vector3, u: number, oci: T.Vector3, jas: number, sestrel = 0, pohasne = 1): void {
    const n = Math.min(v.n, this.telefon ? 10 : 20), smer = b.clone().sub(a), d = smer.length()
    smer.normalize()
    const bok = V(-smer.z, 0, smer.x).normalize(), nahoru = V().crossVectors(bok, smer)
    for (let i = 0; i < n; i++) {
      const h = hash(`${v.id}r${i}`), h2 = hash(`${v.id}q${i}`), f = Math.sin(Math.PI * u)
      const rozptyl = 3 + 9 * f
      const w = mezi01(u + (h - 0.5) * 0.06)
      const p = a.clone().addScaledVector(smer, d * w).addScaledVector(bok, (h - 0.5) * 2 * rozptyl).addScaledVector(nahoru, (h2 - 0.5) * rozptyl + 7 * f)
      p.x += Math.sin(this.cas * 1.7 + i) * 0.35
      p.y += Math.cos(this.cas * 1.3 + i * 2) * 0.35
      const zije = i / n >= sestrel || u < 0.62 + h * 0.2
      if (!zije) {
        const s = (u - 0.62 - h * 0.2) * 7
        if (s < 1) { this.zare.pridej(p, 2.6 * (0.5 + s), B.bila, 0.8 * (1 - s), OHEN, s); this.zare.pridej(p, 2.2, B.zelena, (1 - s) * 0.5, HVEZDA) }
        continue
      }
      const c = B[v.strana], ohon = 5 + 13 * f
      this.zare.pridej(p, 1.5, c, 1.1 * jas * pohasne)
      this.stuhy.pridej([p, p.clone().addScaledVector(smer, -ohon * 0.5).addScaledVector(nahoru, -0.2 * f), p.clone().addScaledVector(smer, -ohon)], oci, c, x => 0.34 * (1 - x * 0.6), x => (1 - x) * 0.9 * jas * pohasne)
    }
  }

  private vybuch(p: T.Vector3, s: number, k: number, seed: number): void {
    if (s < 0 || s > 3.4) return
    const z = Math.exp(-s * 5)
    this.zare.pridej(p, 24 * k, B.bila, z * 0.7, HVEZDA)
    this.zare.pridej(p, 15 * k * (0.4 + s), B.tepla, z * 0.4)
    for (let i = 0; i < 7; i++) {
      const h = hash(`${seed}v${i}`), t0 = i * 0.11, u = (s - t0) / 1.9
      if (u < 0 || u > 1) continue
      const o = V(hash(`${seed}x${i}`) - 0.5, (h - 0.5) * 0.6, hash(`${seed}z${i}`) - 0.5).multiplyScalar(15 * k)
      this.zare.pridej(o.add(p), (6 + 9 * h) * k * (0.5 + 0.8 * u ** 0.5), B.bila, 1.5 * (1 - u), OHEN, u)
    }
    const u = s / 2.6
    if (u < 1) { this.zare.pridej(p, 95 * k * u ** 0.6, B.tepla, 0.55 * (1 - u) ** 2, VLNA, 0.3); this.zare.pridej(p, 70 * k * u ** 0.7, B.my, 0.25 * (1 - u) ** 2, PRSTENEC) }
    for (let i = 0; i < 26; i++) {
      const a = hash(`${seed}a${i}`) * 6.283, e = (hash(`${seed}e${i}`) - 0.5) * 2, r = (6 + 34 * hash(`${seed}r${i}`)) * k * s ** 0.75
      this.zare.pridej(V(Math.cos(a) * r, e * r * 0.5, Math.sin(a) * r).add(p), 0.9 * k, B.tepla, 1.6 * (1 - s / 3.4) ** 2)
    }
  }

  /** rozsvítí štít lodi ve směru, odkud rána přišla; `a` = stáří zásahu v s */
  private stit(id: number, odkud: T.Vector3, a: number, sila: number, barva: T.Color): void {
    const k = this.lode.get(id), t = a / 0.95
    if (!k || t < 0 || t >= 1) return
    let x = this.stity[this.stitu]
    if (!x) {
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { smer: { value: V() }, barva: { value: new T.Color() }, t: { value: 0 }, sila: { value: 1 } }, vertexShader: STIT_VS, fragmentShader: STIT_FS })
      const g = this.stity[0]?.o.geometry ?? new T.SphereGeometry(1, 40, 26)
      x = { o: new T.Mesh(g, m), m }
      x.o.renderOrder = 5
      this.zahodit.push(m, g)
      this.stity.push(x)
    }
    this.stitu++
    const b = k.l.obal
    x.o.visible = true
    if (x.o.parent !== k.l.skupina) k.l.skupina.add(x.o)
    x.o.position.set((b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, 0)
    x.o.scale.set((b.max.x - b.min.x) * 0.62, (b.max.y - b.min.y) * 0.95, (b.max.z - b.min.z) * 0.95)
    const s = k.l.skupina.worldToLocal(odkud.clone()).divide(x.o.scale).normalize()
    ;(x.m.uniforms.smer.value as T.Vector3).copy(s)
    ;(x.m.uniforms.barva.value as T.Color).copy(barva)
    x.m.uniforms.t.value = t
    x.m.uniforms.sila.value = sila
  }

  /** nakreslí okamžik; `t` = sekundy přehrávky */
  snimek(pohled: Pohled | { oko: T.Vector3; cil: T.Vector3 }, dt: number, p: Prehravka | null = null, t = 0): void {
    this.cas += dt
    klinCas.value = this.cas
    this.zare.zacni()
    this.stuhy.zacni()
    this.stitu = 0
    for (const x of this.stity) x.o.visible = false
    const s = p ? p.s1 : this.s, poloha = new Map<number, T.Vector3>()
    this.otres = 0
    this.mriz.visible = this.mrizZa.visible = !p
    if (p) for (const h of this.hola.values()) h.g.visible = false
    for (const m of this.planetaM) m.rotation.y += dt * 0.01
    for (const m of this.mlhaS) { m.s.material.rotation += dt * 0.03 * (m.f > 3 ? 1 : -1); m.s.position.y = m.y + Math.sin(this.cas * 0.35 + m.f) * 2.5 }
    // erupce: celý obraz na okamžik přesvítí hvězda
    const er = p?.c.erupce !== undefined ? t - p.c.erupce : -1
    this.r.toneMappingExposure = 1.4 * (1 + (er > -0.25 && er < 0 ? 1.6 * (er + 0.25) * 4 : er >= 0 ? 1.6 * Math.exp(-er * 2.4) : 0))
    if (this.brana?.jicen) this.brana.zebra.rotation.x += dt * 0.06
    for (const o of this.bedny.values()) { o.rotation.x += dt * 0.3; o.rotation.y += dt * 0.4; if (o.visible) this.zare.pridej(o.position, 9, B.zlata, 0.35 + 0.25 * Math.sin(this.cas * 4)) }

    for (const l of s.lode) {
      const k = this.kus(l)
      if (!k) continue
      const q = this.pozice(l, p, t), g = k.l.skupina
      const pred = p ? lodId(p.s0, l.id) : l
      const posila = p && !pred ? p.c.posila : null
      const konec = p ? p.c.konce.get(l.id) : undefined
      const zije = p ? (pred ? pred.stav === 'boj' || pred.stav === 'zajata' : t >= (posila ?? 0)) && !(konec && t > konec.t + (konec.jak === 'znicena' ? 0.35 : konec.jak === 'odletela' ? (this.brana?.jicen ? PRULET : 0.8) : 1e9)) : l.stav === 'boj' || l.stav === 'zajata'
      g.visible = zije
      poloha.set(l.id, q.b)
      if (!zije) continue
      const klid = Math.sin(this.cas * 0.6 + l.id) * 0.35
      g.position.copy(q.b)
      g.position.y += klid
      g.rotation.y = q.y
      // odvalení: loď se položí na bok a klín se rozsvítí
      const odv = p ? (p.c.odval.has(l.id) ? hlad((t - p.c.pohyb[1] + 0.5) / 0.6) : pred?.odvalena ? 1 - hlad(t / 0.6) : 0) : l.odvalena ? 1 : 0
      k.odval = odv
      k.l.trup.rotation.x = odv * Math.PI / 2
      const zajata = l.stav === 'zajata' && (!konec || t > konec.t)
      if (!l.stanice) nastavKlin(k.l, zajata || this.v.klid ? 0 : 0.28 + odv * 0.9 + q.tah * 0.2)
      const zdr = (p && t < p.c.dopady[0] ? pred?.trup ?? l.trup : l.trup) / l.trupMax
      const poh = l.poruchy.includes('pohon') ? 0.3 : 1
      if (!zajata && !l.stanice) for (const u of k.l.uchyty.trysky) this.zare.pridej(k.l.trup.localToWorld(u.clone()), 2.6 * k.l.meritko * (0.6 + q.tah), k.l.zar === 'avalon' ? B.my : B.tepla, (0.45 + q.tah * 1.6) * poh)
      // stopa motorů: dráha za posledních pár okamžiků, stojící loď má jen krátký plamen
      if (!zajata && !l.stanice && p && t < p.c.pohyb[1] + 1.3) {
        const zad = V(k.l.obal.min.x, 0, 0).multiplyScalar(g.scale.x), body: T.Vector3[] = []
        for (let i = 0; i < 26; i++) { const a = this.pozice(l, p, Math.max(0, t - i * 0.055)); body.push(zad.clone().applyAxisAngle(V(0, 1, 0), a.y).add(a.b)) }
        if (body[0].distanceTo(body[25]) > 1.5) {
          const c = k.l.zar === 'avalon' ? B.my : B.tepla, oko0 = 'oko' in pohled ? pohled.oko : V(...oko(pohled)), w = 0.9 * k.l.meritko
          this.stuhy.pridej(body, oko0, c, x => w * (1.5 - x), x => (1 - x) ** 1.4 * 1.1)
          this.stuhy.pridej(body, oko0, B.bila, x => w * 0.45 * (1 - x * 0.7), x => (1 - x) ** 3 * 0.9)
        }
      }
      // poškozená loď hoří
      if (zdr < 0.75) for (let i = 0; i < Math.ceil((1 - zdr) * 6); i++) {
        const h = hash(`${l.id}o${i}`), u = (this.cas * 0.5 + h) % 1, m = k.l.obal
        const b = k.l.trup.localToWorld(V(m.min.x + (m.max.x - m.min.x) * (0.2 + 0.6 * h), m.max.y * 0.55, (hash(`${l.id}w${i}`) - 0.5) * (m.max.z - m.min.z) * 0.6))
        this.zare.pridej(b.add(V(0, u * 2.4, 0)), 1.2 + u * 1.8, B.bila, 0.55 * (1 - u), OHEN, 0.2 + u * 0.7)
      }
      if (posila !== null) {
        // příchod z hyperprostoru
        const u = (t - posila) / 1.2
        if (u < 1) { this.zare.pridej(q.b, 60 * (1 - u), B.my, 1.6 * (1 - u), HVEZDA); this.zare.pridej(q.b, 50 * u, B.my, (1 - u) ** 2, PRSTENEC) }
      }
    }
    for (const w of this.vraky) {
      if (p && lodId(p.s0, w.seed)?.stav === 'boj') continue
      for (let i = 0; i < 5; i++) { const h = hash(`${w.seed}k${i}`), u = (this.cas * 0.13 + h) % 1; this.zare.pridej(V((h - 0.5) * 14, (hash(`${w.seed}l${i}`) - 0.5) * 6, (hash(`${w.seed}m${i}`) - 0.5) * 12).multiplyScalar(w.k).add(w.p), 2.2 + u * 2, B.bila, 0.28 * (1 - u), OHEN, 0.45 + u * 0.5) }
    }

    const oci = 'oko' in pohled ? pohled.oko.clone() : V(...oko(pohled))
    if (p) this.udalosti(p, t, poloha, oci)
    else this.kresliSipky(oci)
    if (!p) for (const v of this.s.salvy) {
      const c = lodId(this.s, v.cil)
      if (c) this.roj(v, v3(v.od), v3(c), v.zbyva > 1 ? 0.3 : 0.58, oci, 0.85)
    }
    this.zare.konec()
    this.stuhy.konec()

    if ('oko' in pohled) { this.kamera.position.copy(oci); this.kamera.lookAt(pohled.cil) } else { this.kamera.position.copy(oci); this.kamera.lookAt(pohled.x, pohled.y, pohled.z) }
    if (this.otres > 0.01) this.kamera.position.add(V(Math.sin(this.cas * 71), Math.sin(this.cas * 83 + 1), Math.sin(this.cas * 67 + 2)).multiplyScalar(this.otres))
    this.nebe.position.copy(this.kamera.position)
    this.pod.snimek(this.kamera.position, this.cas)
    if (STUPNE[this.stupen].zare) this.skladac.render()
    else this.r.render(this.scena, this.kamera)
  }

  private udalosti(p: Prehravka, t: number, poloha: Map<number, T.Vector3>, oci: T.Vector3): void {
    const c = p.c, kde = (id: number): T.Vector3 => poloha.get(id) ?? V()
    // salvy, které v tomhle kole nedopadnou, popoletí
    for (const v of p.s0.salvy) {
      const cil = lodId(p.s1, v.cil)
      if (!cil) continue
      const spal = c.salvy.get(v.id)?.e.proc === 'erupce'
      if (spal) { const a = t - c.erupce!; if (a < 0.7) this.roj(v, v3(v.od), kde(v.cil), (v.zbyva > 1 ? 0.3 : 0.58) + t * 0.02, oci, 1, 0, a < 0 ? 1 : 1 - a / 0.7); continue }
      const d = c.salvy.get(v.id), z = v.zbyva > 1 ? 0.3 : 0.58
      if (!d) { if (p.s1.salvy.some(a => a.id === v.id)) this.roj(v, v3(v.od), kde(v.cil), z + (0.58 - 0.3) * hlad(t / c.delka), oci, 0.85); continue }
      const e = d.e, u = t < d.t0 ? z : z + (1 - z) * mezi01((t - d.t0) / (d.t1 - d.t0)) ** 1.6
      const cilP = kde(v.cil), odP = v3(v.od)
      if (t < d.t1) {
        const pryc = e.proc === 'daleko' || e.proc === 'pryc'
        if (e.proc === 'navnada') cilP.clone().add(V(0, 0, 22))
        this.roj(v, odP, e.proc === 'navnada' ? cilP.clone().add(V(6, 14, 24)) : cilP, u, oci, 1, v.n ? (e.sestreleno + (e.proc ? 0 : e.ztraceno)) / v.n : 0, pryc ? 1 - u : 1)
        // protirakety vylétají proti roji
        if (e.sestreleno && u > 0.6) for (let i = 0; i < Math.min(8, e.sestreleno); i++) {
          const h = hash(`${v.id}pr${i}`), w = mezi01((u - 0.6 - h * 0.12) * 5)
          if (w <= 0 || w >= 1) continue
          const m = odP.clone().lerp(cilP, 0.74 + 0.1 * h).add(V((h - 0.5) * 12, 7 * h, (hash(`${v.id}ps${i}`) - 0.5) * 12))
          const x = cilP.clone().lerp(m, w)
          this.stuhy.pridej([x, cilP.clone().lerp(m, Math.max(0, w - 0.35))], oci, B.zelena, () => 0.3, y => 1 - y)
        }
        continue
      }
      const po = t - d.t1
      if (po > 1.5) continue
      const smer = odP.clone().sub(cilP).normalize()
      if (e.proc === 'klin') {
        const m = cilP.clone().addScaledVector(smer, 7)
        this.zare.pridej(m, 34 * po ** 0.5, B.klin, 1.1 * (1 - po / 1.5) ** 2, VLNA, 0.2)
        for (let i = 0; i < 10; i++) this.zare.pridej(m.clone().add(V((hash(`${v.id}w${i}`) - 0.5) * 24, (hash(`${v.id}y${i}`) - 0.5) * 10, (hash(`${v.id}z${i}`) - 0.5) * 24)), 4, B.klin, Math.max(0, 0.9 - po * 2.4 + hash(`${v.id}g${i}`) * 0.5), HVEZDA)
        continue
      }
      if (e.proc === 'planeta') { this.zare.pridej(odP.clone().lerp(cilP, 0.5), 10 + po * 14, B.bila, Math.max(0, 1.2 - po), OHEN, mezi01(po / 1.5)); continue }
      if (e.proc === 'navnada') { this.zare.pridej(cilP.clone().add(V(6, 14, 24)), 9 + po * 10, B.bila, Math.max(0, 1.4 - po), OHEN, mezi01(po / 1.4)); continue }
      if (e.stit || e.sestreleno) this.stit(e.cil, odP, po, e.stit ? 1.7 : 0.7, B.stit)
      if (e.poskozeni) {
        this.otres = Math.max(this.otres, Math.max(0, 0.5 - po) * Math.min(5, e.poskozeni) * 0.9)
        for (let i = 0; i < Math.min(9, e.zasahy); i++) {
          const h = hash(`${v.id}z${i}`), a = po - i * 0.07, m = cilP.clone().add(V((h - 0.5) * 15, (hash(`${v.id}h${i}`) - 0.3) * 5, (hash(`${v.id}d${i}`) - 0.5) * 9))
          if (a < 0) continue
          // laserová hlavice: tenký paprsek z místa detonace
          if (a < 0.16) this.stuhy.pridej([m, m.clone().addScaledVector(smer, 26).add(V(0, 6 * h, 0))], oci, B[v.strana], () => 0.5, () => 2.2 * (1 - a / 0.16))
          const jas = 1 / Math.sqrt(Math.min(9, e.zasahy))
          this.zare.pridej(m, 4 + a * 8, B.bila, (0.45 + 0.8 * jas) * Math.max(0, 1 - a / 1.1), OHEN, mezi01(a / 1.1))
          this.zare.pridej(m, 9, B.tepla, jas * Math.max(0, 0.7 - a * 4), HVEZDA)
        }
      }
    }
    // energetické salvy
    for (const { e, t: t0 } of c.energie) {
      const a = t - t0
      if (a < 0 || a > 0.95 || e.e !== 'energie') continue
      const od = kde(e.od), cil = kde(e.cil), k = Math.sin(Math.PI * Math.min(1, a / 0.75)), st = lodId(p.s1, e.od)
      if (!st || e.proc === 'daleko') continue
      const konec = e.proc === 'klin' ? cil.clone().add(od.clone().sub(cil).normalize().multiplyScalar(6)) : cil
      for (let i = 0; i < 4; i++) {
        const o = V((i - 1.5) * 3.2, 0, 0).applyAxisAngle(V(0, 1, 0), SMER_Y(st.smer))
        const bl = 0.7 + 0.3 * Math.sin(this.cas * 60 + i * 2)
        this.stuhy.pridej([od.clone().add(o), konec.clone().add(o.multiplyScalar(0.5))], oci, B[st.strana], () => 1.0, () => 2.6 * k * bl)
      }
      this.zare.pridej(konec, 13 + a * 10, e.proc === 'klin' ? B.klin : B.bila, k * 1.6, e.n ? OHEN : VLNA, mezi01(a / 0.95))
      this.zare.pridej(konec, 22, B[st.strana], k * 0.9, HVEZDA)
      this.stit(e.cil, od, a, 1.6, B.stit)
      if (e.n) this.otres = Math.max(this.otres, k * Math.min(5, e.n) * 0.5)
    }
    // rušení, návnady, clona
    for (const { e, t: t0 } of c.postoje) {
      const a = t - t0
      if (e.e !== 'postoj' || a < 0 || a > 1.4) continue
      const m = kde(e.co === 'rusit' && e.n !== undefined ? e.n : e.lod), z = (1 - a / 1.4) ** 1.5
      if (e.co === 'rusit') { for (let i = 0; i < 3; i++) this.zare.pridej(m, 14 + ((a * 1.6 + i * 0.4) % 1.2) * 26, B.zelena, z * 0.3, PRSTENEC); this.stuhy.pridej([kde(e.lod), m], oci, B.zelena, () => 0.35, () => z) }
      else if (e.co === 'clona') this.zare.pridej(m, 30, B.stit, z * 0.8, VLNA, 0.4)
      else if (e.co === 'navnada') { const n = m.clone().add(V(6, 14, 24).multiplyScalar(mezi01(a * 2))); this.zare.pridej(n, 7, B.zlata, 1.2 * z, HVEZDA) }
      else if (e.co === 'oprava') for (let i = 0; i < 8; i++) this.zare.pridej(m.clone().add(V((hash(`${e.lod}s${i}`) - 0.5) * 14, 2, (hash(`${e.lod}t${i}`) - 0.5) * 6)), 2, B.zlata, z * (0.4 + 0.6 * Math.abs(Math.sin(this.cas * 20 + i * 3))), HVEZDA)
    }
    // odpaly
    for (const { e, t: t0 } of c.odpaly) {
      if (e.e !== 'odpal') continue
      const a = t - t0
      if (a < 0) continue
      const od = kde(e.od), v = p.s1.salvy.find(x => x.id === e.salva)
      if (!v) continue
      const cil = kde(e.cil), z = e.zbyva > 1 ? 0.3 : 0.58
      this.roj(v, od, cil, z * (1 - Math.exp(-a * 1.7)), oci, 1)
      if (a < 0.5) { this.zare.pridej(od, 18, B[v.strana], 1 - a * 2, HVEZDA); this.zare.pridej(od, 9 + a * 12, B.bila, 0.9 - a * 1.8, OHEN, a * 2) }
    }
    for (const [id, k] of c.konce) {
      const l = lodId(p.s1, id), a = t - k.t
      if (!l || a < 0) continue
      const m = kde(id), q = this.lode.get(id)?.l.meritko ?? 0.7
      if (k.jak === 'znicena') { this.vybuch(m, a, q, id); this.otres = Math.max(this.otres, Math.max(0, 1 - a) * 4 * q) }
      else if (k.jak === 'odletela' && this.brana?.jicen) { const w = a - PRULET + 0.25; if (w > 0 && w < 1.6) { this.zare.pridej(this.brana.zebra.position, 190 * (1 - w / 1.6), B.my, 1.3 * (1 - w / 1.6), HVEZDA); this.zare.pridej(this.brana.zebra.position, 40 + 130 * w, B.bila, (1 - w / 1.6) ** 2, PRSTENEC) } }
      else if (k.jak === 'odletela' && a < 1.6) { this.zare.pridej(m, 70 * (1 - a / 1.6), B.my, 2 * (1 - a / 1.6), HVEZDA); this.zare.pridej(m, 60 * a, B.my, (1 - a / 1.6) ** 2, PRSTENEC) }
      else if (k.jak === 'zajata' && a < 1.4) this.zare.pridej(m, 26 * a + 6, B.zlata, 1 - a / 1.4, PRSTENEC)
    }
  }

  zlikviduj(): void {
    this.konec = true
    for (const h of this.hola.values()) h.m.dispose()
    for (const k of this.lode.values()) zrusLod(k.l)
    for (const s of this.sablony.values()) if (s) for (const d of s.dily) d.geometrie.dispose()
    for (const x of this.zahodit) x.dispose()
    this.scena.environment?.dispose()
    this.povrchy.zlikviduj()
    this.skladac.dispose()
    this.r.dispose()
  }
}
export { casovani }
