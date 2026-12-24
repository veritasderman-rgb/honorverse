/**
 * Sektor Pomezí ve 3D: hvězdy, planety, skutečné modely staveb a lodí. Kamera
 * jede plynule od celého sektoru až k lodi. Modely se stahují a staví teprve,
 * když se k soustavě přiblížíš; z dálky je zastupují značky na 2D vrstvě.
 */
import * as T from 'three'
import { MODELY, type Zar } from '../bojkamera/pravidla'
import { nactiSablonu, postavLod, vzhledModelu, zrusLod, type Lod3D, type Sablona } from '../bojkamera/lode'
import { Povrchy } from '../bojkamera/materialy'
import { odrazy } from '../bojkamera/prostredi'
import { FOV, oko, posun, type Bod, type Platno, type Pohled } from '../mapa/kamera'
import type { Budova, Lod, Soustava, StavPomezi } from '../../pomezi/typy'
import { hash } from './geometrie'

/** pod touto vzdáleností kamery jsou vidět modely */
export const BLIZKO = 330
const ZAR: Record<string, Zar> = { hrac: 'avalon', liga: 'civil', dorada: 'imperium', korzari: 'imperium', nikdo: 'civil' }
const HVEZDY = ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6', '#ff9a78', '#dfe8ff']
/** planeta stojí vedle hvězdy, stavby a lodě kolem ní */
const PLANETA: Bod = [17, -1, 7]
const MISTA_STAVEB: Record<Budova, Bod> = {
  habitat: [9, 3.5, 17], lodenice: [21, 1.5, 19], dul: [31, 5, 10], rafinerie: [30, 0.5, -1], laborator: [19, 9, 1], pevnost: [9, 7, 8],
}
const VEL_STAVBY: Record<Budova, number> = { habitat: 0.2, lodenice: 0.17, dul: 0.17, rafinerie: 0.17, laborator: 0.16, pevnost: 0.19 }

function planetaTextura(barva: string, seed: number, plyn: boolean): T.CanvasTexture {
  const W = 256, H = 128, c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!, o = g.createImageData(W, H), z = new T.Color(barva)
  const n3 = (x: number, y: number, k: number): number => hash(`${Math.floor(x)}|${Math.floor(y)}|${k}|${seed}`)
  const mek = (x: number, y: number, per: number, k: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = (i: number, j: number): number => n3((xi + i) % per, yi + j, k)
    return (a(0, 0) * (1 - sx) + a(1, 0) * sx) * (1 - sy) + (a(0, 1) * (1 - sx) + a(1, 1) * sx) * sy
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0, a = 0.5, f = plyn ? 2 : 6
    for (let k = 0; k < 5; k++) { v += a * mek(x / W * f, y / H * f * (plyn ? 6 : 0.6), f, k); f *= 2; a *= 0.5 }
    const led = !plyn && Math.abs(y / H - 0.5) > 0.42 + v * 0.06
    const m = led ? 1.7 : plyn ? 0.6 + v * 0.9 : v > 0.5 ? 0.75 + (v - 0.5) * 2.2 : 0.35 + v * 0.35
    const i = (y * W + x) * 4
    o.data[i] = Math.min(255, 255 * (led ? 0.55 : z.r ** 0.45) * m); o.data[i + 1] = Math.min(255, 255 * (led ? 0.58 : z.g ** 0.45) * m)
    o.data[i + 2] = Math.min(255, 255 * (led ? 0.62 : z.b ** 0.45) * m); o.data[i + 3] = 255
  }
  g.putImageData(o, 0, 0)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = T.RepeatWrapping
  return t
}

function zareTextura(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, a] of [[0, 1], [0.12, 0.75], [0.3, 0.22], [0.6, 0.05], [1, 0]]) r.addColorStop(k, `rgba(255,255,255,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}

interface Zivy { l: Lod3D; cil: T.Vector3; model: string }

export class Sektor3D {
  private r: T.WebGLRenderer
  private scena = new T.Scene()
  private kamera = new T.PerspectiveCamera(FOV, 1, 1, 9000)
  private povrchy: Povrchy
  private sablony = new Map<string, Sablona | Promise<Sablona> | null>()
  private stavby = new Map<string, Zivy>()
  private lode = new Map<number, Zivy>()
  private planety: T.Mesh[] = []
  private nebe = new T.Group()
  private zahodit: { dispose(): void }[] = []
  private konec = false
  /** kresli znovu, i když se kamera nehýbe */
  spinave = true

  constructor(platno: HTMLCanvasElement, private s: StavPomezi, private poloha: (x: Soustava) => Bod, private telefon: boolean) {
    this.r = new T.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' })
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.35
    this.r.setClearColor(0x03060b, 1)
    this.povrchy = new Povrchy(telefon, import.meta.env.BASE_URL)
    odrazy(this.r, this.scena)
    this.scena.environmentIntensity = 0.95
    const slunce = new T.DirectionalLight(0xffe4c0, 3.4)
    slunce.position.set(-1, 0.75, 0.55)
    const protisvetlo = new T.DirectionalLight(0x5f93d8, 0.7)
    protisvetlo.position.set(1, -0.3, -0.7)
    this.scena.add(slunce, protisvetlo, this.nebe)
    this.obloha()
    this.telesa()
  }

  private obloha(): void {
    const g = new T.SphereGeometry(4500, 32, 20)
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 D;void main(){D=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 D;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
void main(){vec3 p=D*2.2+7.;float a=f(p+f(p*1.7)*1.1),b=f(p*2.3+4.);
vec3 c=vec3(.006,.010,.018)+vec3(.022,.060,.075)*smoothstep(.42,.8,a)+vec3(.12,.055,.03)*smoothstep(.55,.85,a*b*2.);gl_FragColor=vec4(c,1.);}`,
    })
    const n = this.telefon ? 1400 : 3600, p: number[] = [], b: number[] = []
    for (let i = 0; i < n; i++) {
      const a = hash(`a${i}`) * Math.PI * 2, w = hash(`w${i}`) * 2 - 1, q = Math.sqrt(1 - w * w), j = 0.25 + hash(`j${i}`) ** 5
      p.push(q * Math.cos(a) * 4200, w * 4200, q * Math.sin(a) * 4200)
      b.push(j, j * 0.95, j * (0.85 + hash(`t${i}`) * 0.3))
    }
    const hg = new T.BufferGeometry()
    hg.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    hg.setAttribute('color', new T.Float32BufferAttribute(b, 3))
    const hm = new T.PointsMaterial({ size: this.telefon ? 1.6 : 2, sizeAttenuation: false, vertexColors: true, depthWrite: false })
    const body = new T.Points(hg, hm)
    this.nebe.add(new T.Mesh(g, m), body)
    this.nebe.traverse(o => { o.frustumCulled = false; o.renderOrder = -1 })
    this.zahodit.push(g, m, hg, hm)
  }

  private telesa(): void {
    const zare = zareTextura(), koule = new T.SphereGeometry(1, 40, 24)
    this.zahodit.push(zare, koule)
    for (const x of this.s.soustavy) {
      const p = this.poloha(x), h = hash(`${this.s.seed}h${x.id}`), barva = HVEZDY[Math.floor(h * HVEZDY.length)]
      const skupina = new T.Group()
      skupina.position.set(...p)
      const mh = new T.ShaderMaterial({
        uniforms: { b: { value: new T.Color(barva) }, o: { value: h * 50 } },
        vertexShader: 'varying float k;varying vec3 P;void main(){P=position;vec4 v=modelViewMatrix*vec4(position,1.);k=abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));gl_Position=projectionMatrix*v;}',
        fragmentShader: `varying float k;varying vec3 P;uniform vec3 b;uniform float o;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float z=n(P*9.+o)*.6+n(P*23.+o)*.4;vec3 c=mix(b*b*.75,b*1.05,pow(k,.55))*(.72+.5*z);gl_FragColor=vec4(c,1.);}`,
      })
      const hv = new T.Mesh(koule, mh)
      hv.scale.setScalar(3 + h * 2)
      const ms = new T.SpriteMaterial({ map: zare, color: barva, blending: T.AdditiveBlending, depthWrite: false })
      const sp = new T.Sprite(ms)
      sp.scale.setScalar(34 + h * 16)
      const plyn = x.zivot === 0 && x.plyn === 3
      const barvaP = plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][x.zivot]
      const tex = planetaTextura(barvaP, x.id + this.s.seed % 1000, plyn)
      const mp = new T.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0 })
      const pl = new T.Mesh(koule, mp)
      pl.position.set(...PLANETA)
      pl.scale.setScalar(plyn ? 7.5 : 5 + x.zivot * 0.4)
      pl.rotation.z = 0.3 * h
      skupina.add(hv, sp, pl)
      if (x.zivot > 0) {
        const ma = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { b: { value: new T.Color(x.zivot > 1 ? 0x5fb0ff : 0xd8a070) } },
          vertexShader: 'varying float k;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);k=1.-abs(dot(n,normalize(v.xyz)));gl_Position=projectionMatrix*v;}',
          fragmentShader: 'varying float k;uniform vec3 b;void main(){gl_FragColor=vec4(b*(smoothstep(.45,.85,k)*(1.-smoothstep(.85,1.,k)))*.55,1.);}',
        })
        const at = new T.Mesh(koule, ma)
        at.position.copy(pl.position)
        at.scale.copy(pl.scale).multiplyScalar(1.07)
        skupina.add(at)
        this.zahodit.push(ma)
      }
      if (x.asteroidy) {
        const ga = new T.IcosahedronGeometry(1, 1), v = ga.getAttribute('position')
        for (let i = 0; i < v.count; i++) { const k = 0.75 + hash(`${v.getX(i).toFixed(2)}${v.getY(i).toFixed(2)}${v.getZ(i).toFixed(2)}`) * 0.5; v.setXYZ(i, v.getX(i) * k, v.getY(i) * k, v.getZ(i) * k) }
        ga.computeVertexNormals()
        const ma = new T.MeshStandardMaterial({ color: 0x8a7a68, roughness: 1, flatShading: true })
        const im = new T.InstancedMesh(ga, ma, 130), mt = new T.Object3D()
        for (let i = 0; i < 130; i++) {
          const a = hash(`q${x.id}${i}`) * Math.PI * 2, r = 42 + (hash(`r${x.id}${i}`) - 0.5) * 9
          mt.position.set(Math.cos(a) * r, (hash(`y${x.id}${i}`) - 0.5) * 3, Math.sin(a) * r)
          mt.rotation.set(a * 3, a * 7, a)
          mt.scale.setScalar(0.12 + hash(`s${x.id}${i}`) ** 3 * 0.85)
          mt.updateMatrix()
          im.setMatrixAt(i, mt.matrix)
        }
        skupina.add(im)
        this.zahodit.push(ga, ma, im)
      }
      this.planety.push(pl)
      this.scena.add(skupina)
      this.zahodit.push(mh, ms, mp, tex)
    }
  }

  private sablona(model: string): Sablona | null {
    const s = this.sablony.get(model)
    if (s === undefined) {
      const p = Promise.all([nactiSablonu(model, import.meta.env.BASE_URL, this.telefon), this.povrchy.priprav(vzhledModelu(model).styl)])
        .then(([x]) => x)
      this.sablony.set(model, p)
      p.then(x => { if (!this.konec) { this.sablony.set(model, x); this.spinave = true } }, () => this.sablony.set(model, null))
      return null
    }
    return s && 'dily' in s ? s : null
  }

  private postav(model: string, zar: Zar, vel: number, kde: T.Vector3): Zivy | null {
    const s = this.sablona(model)
    if (!s) return null
    const l = postavLod(s, zar, this.povrchy, this.telefon)
    l.klin.visible = false
    l.skupina.scale.setScalar(vel)
    l.skupina.position.copy(kde)
    this.scena.add(l.skupina)
    return { l, cil: kde.clone(), model }
  }

  /** místo lodi v soustavě: řady před planetou, cizí naproti */
  private mistoLodi(l: Lod, vidim: readonly Lod[]): T.Vector3 {
    const p = this.poloha(this.s.soustavy[l.kde])
    const stejne = vidim.filter(a => a.kde === l.kde && a.strana === l.strana), i = stejne.indexOf(l)
    const strany = [...new Set(vidim.filter(a => a.kde === l.kde).map(a => a.strana))].sort((a, b) => (a === 'hrac' ? -1 : b === 'hrac' ? 1 : a.localeCompare(b)))
    const rada = strany.indexOf(l.strana)
    return new T.Vector3(p[0] - 6 + (i % 5) * 8.5 + rada * 3, p[1] - 3 - Math.floor(i / 5) * 3.2, p[2] + 27 + Math.floor(i / 5) * 6 + rada * 10)
  }

  /** srovná modely se stavem hry; `vidim` = lodě, které hráč smí vidět */
  srovnej(vidim: readonly Lod[], znam: ReadonlySet<number>, v: Pohled): void {
    const blizko = (x: Soustava): boolean => {
      const o = oko(v), p = this.poloha(x)
      return Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < BLIZKO
    }
    const chci = new Set<string>()
    for (const x of this.s.soustavy) {
      if (!znam.has(x.id) || !blizko(x)) continue
      for (const [b, n] of Object.entries(x.budovy) as [Budova, number][]) {
        for (let i = 0; i < n; i++) {
          const k = `${x.id}:${b}:${i}:${x.vlastnik}`
          chci.add(k)
          if (this.stavby.has(k)) continue
          const p = this.poloha(x), m = MISTA_STAVEB[b]
          const z = this.postav(b, x.vlastnik ? ZAR[x.vlastnik] : 'civil', VEL_STAVBY[b] * (1 - 0.18 * i),
            new T.Vector3(p[0] + m[0] + i * 4.5, p[1] + m[1] + i * 3.6, p[2] + m[2] - i * 4.5))
          if (z) { z.l.skupina.rotation.y = hash(k) * 6.28; this.stavby.set(k, z) }
        }
      }
    }
    for (const [k, z] of this.stavby) if (!chci.has(k)) { this.scena.remove(z.l.skupina); zrusLod(z.l); this.stavby.delete(k) }
    const zive = new Set<number>()
    for (const l of vidim) {
      const z = this.lode.get(l.id)
      const cil = this.mistoLodi(l, vidim)
      if (!z) {
        if (!blizko(this.s.soustavy[l.kde])) continue
        const n = this.postav(MODELY[l.trida], ZAR[l.strana], 0.2, cil)
        if (n) { this.lode.set(l.id, n); zive.add(l.id) }
        continue
      }
      z.cil.copy(cil)
      const daleko = !blizko(this.s.soustavy[l.kde]) && z.l.skupina.position.distanceTo(cil) < 1
      if (!daleko) zive.add(l.id)
    }
    for (const [id, z] of this.lode) if (!zive.has(id)) { this.scena.remove(z.l.skupina); zrusLod(z.l); this.lode.delete(id) }
    this.spinave = true
  }

  /** hra pokračuje s novým stavem (stejná mapa) */
  stav(s: StavPomezi): void { this.s = s }

  velikost(p: Platno, rozliseni: number): void {
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, rozliseni))
    this.r.setSize(p.w, p.h, false)
    this.kamera.aspect = p.w / p.h
    const s = posun(p)
    this.kamera.setViewOffset(p.w, p.h, -s.x, -s.y, p.w, p.h)
    this.kamera.updateProjectionMatrix()
    this.spinave = true
  }

  /** true, dokud se něco pohybuje */
  snimek(v: Pohled, dt: number): boolean {
    let zije = false
    for (const z of this.lode.values()) {
      const g = z.l.skupina, d = z.cil.clone().sub(g.position), n = d.length()
      if (n > 0.05) {
        zije = true
        g.position.addScaledVector(d, Math.min(1, dt * 2.6))
        if (n > 2) g.rotation.y = Math.atan2(-d.z, d.x)
      } else if (Math.abs(g.rotation.y) > 0.01) { g.rotation.y *= Math.exp(-dt * 2); zije = true }
    }
    for (const [k, z] of this.stavby) if (k.includes('habitat')) z.l.skupina.rotateY(dt * 0.08)
    for (const p of this.planety) p.rotation.y += dt * 0.012
    const [x, y, z] = oko(v)
    this.kamera.position.set(x, y, z)
    this.kamera.lookAt(v.x, v.y, v.z)
    this.kamera.near = Math.max(0.5, v.d * 0.02)
    this.kamera.updateProjectionMatrix()
    this.nebe.position.copy(this.kamera.position)
    this.r.render(this.scena, this.kamera)
    this.spinave = false
    return zije
  }

  zlikviduj(): void {
    this.konec = true
    for (const z of [...this.lode.values(), ...this.stavby.values()]) zrusLod(z.l)
    for (const s of this.sablony.values()) if (s && 'dily' in s) for (const d of s.dily) d.geometrie.dispose()
    for (const x of this.zahodit) x.dispose()
    this.scena.environment?.dispose()
    this.povrchy.zlikviduj()
    this.r.dispose()
  }
}
