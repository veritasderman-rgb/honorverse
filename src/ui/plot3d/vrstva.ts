/**
 * 3D mapa bitvy — skutečné modely lodí. Stahuje se líně, až když se hráč
 * v náklonu přiblíží; do té doby (a bez WebGL pořád) kreslí mapa značky.
 * Lodě stojí tam, kam je promítla kamera mapy, ve velikosti pro čtení, ne ve
 * skutečném měřítku. Hotový obrázek si mapa zkopíruje na plátno, popisky a
 * výběr tak zůstávají nahoře.
 */
import * as T from 'three'
import { Kvalita, STUPNE } from '../bojkamera/kvalita'
import { klinCas, nactiSablonu, nastavKlin, postavLod, vzhledModelu, zrusLod, type Lod3D, type Sablona } from '../bojkamera/lode'
import { Povrchy } from '../bojkamera/materialy'
import type { Zar } from '../bojkamera/pravidla'
import type { Kamera } from './kamera'

export interface LodNaPlose {
  id: number
  model: string
  zar: Zar
  /** střed na obrazovce a délka trupu (px) */
  x: number
  y: number
  delka: number
  heading: number
  pitch: number
  /** kam je odvalená (rad); null = normálně */
  odval: number | null
  klin: boolean
  /** blíž k hráči = větší číslo */
  hloubka: number
}

const HLOUBKA = 4000
/** kolik neviditelných lodí držet připravených */
const REZERVA = 6

export class VrstvaLodi {
  readonly platno = document.createElement('canvas')
  /** kreslení to nestíhá nebo selhalo: mapa se natrvalo vrátí ke značkám */
  nejde = false
  private r: T.WebGLRenderer
  private scena = new T.Scene()
  private oko = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2 * HLOUBKA)
  private povrchy: Povrchy
  private sablony = new Map<string, Sablona | 'chystam'>()
  private lode = new Map<number, { l: Lod3D; naposled: number }>()
  private kvalita: Kvalita
  private rozmer = ''
  private snimek = 0
  private kam: Kamera | null = null

  constructor(private telefon: boolean, private zaklad: string, private vynutit: boolean) {
    this.r = new T.WebGLRenderer({ canvas: this.platno, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.r.setClearColor(0, 0)
    // kontrola překladu čeká na grafiku; chybu v shaderu mají najít vývoj a testy, ne hráč
    this.r.debug.checkShaderErrors = import.meta.env.DEV
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.25
    this.povrchy = new Povrchy(telefon, zaklad)
    this.kvalita = new Kvalita(telefon ? 1 : 0)
    this.platno.addEventListener('webglcontextlost', () => { this.nejde = true })
    const slunce = new T.DirectionalLight(0xffe9d0, 5)
    slunce.position.set(-0.55, 0.9, 0.35)
    const protisvetlo = new T.DirectionalLight(0x6fa8e8, 1.8)
    protisvetlo.position.set(0.7, -0.5, -0.6)
    this.scena.add(slunce, protisvetlo, new T.HemisphereLight(0xb4cfe6, 0x2b4a5a, 2.2), this.oko)
  }

  /** je model stažený a jeho shadery přeložené? chybějící se začne chystat na pozadí */
  ma(model: string): boolean {
    const s = this.sablony.get(model)
    if (s) return s !== 'chystam'
    this.sablony.set(model, 'chystam')
    void this.priprav(model).catch(() => { /* loď zůstane značkou */ })
    return false
  }

  private async priprav(model: string): Promise<void> {
    const [s] = await Promise.all([
      nactiSablonu(model, this.zaklad, true), this.povrchy.priprav(vzhledModelu(model).styl),
    ])
    // překlad na pozadí se stejným cílem kreslení, jaký má snímek: první ostrý pak necukne
    const zkusebni = this.postav(s, 'avalon')
    this.r.setRenderTarget(null)
    await this.r.compileAsync(zkusebni.skupina, this.oko, this.scena)
    // textury po jedné za snímek, ať se nahrávání nesečte
    const textury = new Set<T.Texture>()
    zkusebni.skupina.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      for (const v of Object.values(o.material as object)) if (v instanceof T.Texture) textury.add(v)
    })
    const snimek = (): Promise<unknown> => new Promise(r => { requestAnimationFrame(r) })
    for (const t of textury) {
      await snimek()
      this.r.initTexture(t)
    }
    // plátno v plné velikosti a geometrie na kartě: taky každé ve svém snímku
    await snimek()
    if (this.kam) this.nastavRozmer(this.kam)
    await snimek()
    if (this.nejde) return
    for (const z of this.lode.values()) z.l.skupina.visible = false
    this.scena.add(zkusebni.skupina)
    this.r.setViewport(0, 0, 1, 1)
    this.r.render(this.scena, this.oko)
    this.r.setViewport(0, 0, this.kam?.w ?? 1, this.kam?.h ?? 1)
    zrusLod(zkusebni)
    this.sablony.set(model, s)
  }

  private postav(s: Sablona, zar: Zar): Lod3D {
    const l = postavLod(s, zar, this.povrchy, true)
    const hotove = new Set<T.Material>() // obě roviny klínu mají materiál společný
    l.skupina.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      const m = o.material as T.Material
      o.frustumCulled = false
      if (hotove.has(m)) return
      hotove.add(m)
      if (m instanceof T.ShaderMaterial) {
        // klín přes průhledné plátno: krytí podle jasu, jinak by jeho plocha zčernala
        m.fragmentShader = m.fragmentShader.replace(/\}\s*$/,
          'float kryti=clamp(max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)),.001,1.);gl_FragColor=vec4(gl_FragColor.rgb/kryti,kryti);}')
        m.blending = T.NormalBlending
      } else if (m instanceof T.MeshStandardMaterial) {
        // bez odrazové mapy (její výpočet by zastavil hru) by čistý kov zčernal
        m.metalness = 0.25
      }
    })
    return l
  }

  /** nakreslí připravené lodě; vrací čísla těch, které mapa už kreslit nemá */
  kresli(k: Kamera, lode: readonly LodNaPlose[]): Set<number> {
    const hotove = new Set<number>()
    if (this.nejde) return hotove
    this.kam = k
    const kresli = lode.filter(l => this.ma(l.model))
    if (kresli.length === 0) return hotove
    this.snimek++
    for (const z of this.lode.values()) z.l.skupina.visible = false

    // kamera mapy: x doprava, y nahoru, z k hráči → three: y svisle, z = −sever
    const osa = ([x, y, z]: readonly [number, number, number]): T.Vector3 => new T.Vector3(x, z, -y)
    const vpravo = osa(k.vpravo), nahoru = osa(k.nahoru), kHraci = osa(k.kHraci)
    this.oko.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(vpravo, nahoru, kHraci))
    this.oko.position.copy(kHraci).multiplyScalar(HLOUBKA)
    this.nastavRozmer(k)

    const poradi = [...kresli].sort((a, b) => a.hloubka - b.hloubka)
    poradi.forEach((d, i) => {
      const s = this.sablony.get(d.model) as Sablona
      let z = this.lode.get(d.id)
      if (z && (z.l.model !== d.model || z.l.zar !== d.zar)) { zrusLod(z.l); z = undefined }
      if (!z) {
        z = { l: this.postav(s, d.zar), naposled: 0 }
        this.lode.set(d.id, z)
        this.scena.add(z.l.skupina)
      }
      z.naposled = this.snimek
      const g = z.l.skupina
      g.visible = true
      g.scale.setScalar(d.delka / (s.obal.max.x - s.obal.min.x))
      // vlastní vrstva hloubky pro každou loď: jinak by se na ploše prolínaly
      g.position.copy(vpravo).multiplyScalar(d.x - k.w / 2)
        .addScaledVector(nahoru, k.h / 2 - d.y)
        .addScaledVector(kHraci, ((i + 0.5) / poradi.length * 2 - 1) * HLOUBKA * 0.8)
      g.rotation.set(0, d.heading, d.pitch)
      z.l.trup.rotation.x = d.odval === null ? 0 : Math.sin(d.odval - d.heading) >= 0 ? -Math.PI / 2 : Math.PI / 2
      nastavKlin(z.l, d.klin ? 0.75 : 0)
      hotove.add(d.id)
    })
    this.uklid()
    klinCas.value = performance.now() / 1000
    this.r.render(this.scena, this.oko)
    return hotove
  }

  private nastavRozmer(k: Kamera): void {
    const d = Math.min(globalThis.devicePixelRatio || 1, STUPNE[this.kvalita.stupen].rozliseni)
    const klic = `${k.w}×${k.h}×${d}`
    if (klic === this.rozmer) return
    this.rozmer = klic
    this.r.setPixelRatio(d)
    this.r.setSize(k.w, k.h, false)
    Object.assign(this.oko, { left: -k.w / 2, right: k.w / 2, top: k.h / 2, bottom: -k.h / 2 })
    this.oko.updateProjectionMatrix()
  }

  /** doba celého snímku mapy: pomalému zařízení se ubere rozlišení, pak modely */
  zmer(ms: number): void {
    if (this.vynutit || this.nejde) return
    if (this.kvalita.zmer(ms) === 'vzdat') this.zlikviduj()
  }

  private uklid(): void {
    if (this.lode.size <= REZERVA) return
    for (const [id, z] of this.lode) {
      if (this.snimek - z.naposled < 300) continue
      zrusLod(z.l)
      this.lode.delete(id)
    }
  }

  private zlikviduj(): void {
    this.nejde = true
    for (const z of this.lode.values()) zrusLod(z.l)
    this.lode.clear()
    this.povrchy.zlikviduj()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
