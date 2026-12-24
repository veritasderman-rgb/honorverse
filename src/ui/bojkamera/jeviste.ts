/**
 * Bojová kamera — jeviště: vykreslovač, světla, modely a společné efekty.
 * Konkrétní záběry (scena.ts, zaberUdalosti.ts) i hangár na něm jen hrají.
 */
import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { HVEZDA, OHEN, Stuhy, Zare } from './efekty'
import { STROP_LODI } from './flotila'
import { postavKulisu, type Kulisa } from './kulisy'
import { STUPNE } from './kvalita'
import {
  klinCas, nactiSablonu, nastavStav, postavLod, vzhledModelu, zrusLod, zrusSablonu, type Lod3D, type Sablona,
} from './lode'
import { nahoda, Povrchy, type Vzhled } from './materialy'
import { BEZ_POSKOZENI, type Poskozeni } from './poskozeni'
import { MAX_LODI, MODELY, zarStrany, type Zar } from './pravidla'
import { VYCHOZI, type Misto as MistoMise } from './mista'
import { postavOkoli, type Okoli } from './okoli'
import { odrazy, postavProstredi, smerV, type Prostredi } from './prostredi'
import type { LodVZaberu } from './salvy'

export interface Obdelnik { x: number; y: number; w: number; h: number }

export const V = (x = 0, y = 0, z = 0): T.Vector3 => new T.Vector3(x, y, z)
export const hladce = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
export const mix = (a: number, b: number, u: number): number => a + (b - a) * u

export const BILA = new T.Color(0xffffff)
export const TEPLA = new T.Color(0xffc98a)
export const MODRA = new T.Color(0x9fd2ff)
export const PAPRSEK = new T.Color(0xb48cff)
const BARVA_TRYSEK: Record<Zar, T.Color> = { avalon: MODRA, imperium: TEPLA, civil: TEPLA }

/** kolik stažených modelů držet v paměti (zbytek se uvolní, při další potřebě je v cache prohlížeče) */
const DRZET = { telefon: 3, pocitac: 6 }

export interface VolbyJeviste {
  telefon: boolean
  klid: boolean
  zaklad: string
  /** hangár nepotřebuje planetu ani mlhovinu */
  hangar?: boolean
}

/** jeden připravený záběr nad jevištěm */
export interface Zaber {
  readonly delka: number
  snimek(t: number): void
  zrus(): void
}

/** jak spolu dvě lodě stojí a odkud se točí */
export interface Dvojice {
  strelec: Lod3D
  cil: Lod3D
  /** směr od boku, kterým se pálí */
  bok: T.Vector3
  kbok: 'l' | 'p'
  /** strana osy, ze které se točí střelec a let / cíl (zásahy musí být na přivrácené straně) */
  strana: number
  stranaCile: number
  /** bok cíle přivrácený ke střelci */
  kcil: 'l' | 'p'
  /** 1 = rána jde do hrdla klínu, −1 do zádě, 0 do boku */
  konecTrupu: number
}

/** místo na jevišti: střelec a cíl, nebo dvě půlky rozlomené lodi */
export type Misto = 0 | 1

export class Jeviste {
  readonly scena = new T.Scene()
  readonly kamera = new T.PerspectiveCamera(34, 1, 0.5, 6000)
  /** true = kameru vede někdo jiný (volné otáčení v ukázce a v hangáru) */
  rucniKamera = false

  readonly r: T.WebGLRenderer
  private skladac: EffectComposer
  readonly zare = new Zare(1100)
  readonly stuhy = new Stuhy(9000)
  readonly slunce = new T.DirectionalLight(0xffe4c4, 6.2)
  private protisvetlo = new T.DirectionalLight(0x5a9fe8, 1.5)
  private blesk = new T.PointLight(0xffffff, 0, 90, 1.6)
  private obloha = new T.HemisphereLight(0x9fc0dc, 0x24465c, 0.5)
  protected svet: Prostredi | null = null
  private mise: MistoMise | null = null
  private okoli: Okoli | null = null
  /** o kolik ustoupí okolí za děj (velká bitva potřebuje víc místa) */
  private odstup = 0
  private stupen = 0
  private stranaOblohy = 1
  protected rozmer = { w: 1, h: 1, volno: { x: 0, y: 0, w: 1, h: 1 } as Obdelnik }

  private povrchy: Povrchy
  private sablony = new Map<string, Sablona>()
  private stahuje = new Map<string, Promise<void>>()
  private obsazeni: (Lod3D | null)[] = new Array<Lod3D | null>(MAX_LODI).fill(null)
  private prelozeno = false
  private zahrato = false
  /** dopečení oblohy a planet právě nastaveného místa */
  private obloha3d: Promise<void> | null = null
  /** zjednodušené modely (flotila) a kulisy: drží se do konce hry, je jich pár a jsou malé */
  private male = new Map<string, Sablona>()

  constructor(platno: HTMLCanvasElement, protected o: VolbyJeviste) {
    this.r = new T.WebGLRenderer({ canvas: platno, antialias: false, powerPreference: 'high-performance' })
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.12
    this.r.shadowMap.enabled = !o.telefon
    this.r.shadowMap.autoUpdate = false
    this.scena.background = new T.Color(0x020306)
    this.povrchy = new Povrchy(o.telefon, o.zaklad)

    const cilRt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: o.telefon ? 2 : 4 })
    this.skladac = new EffectComposer(this.r, cilRt)
    this.skladac.addPass(new RenderPass(this.scena, this.kamera))
    this.skladac.addPass(new UnrealBloomPass(new T.Vector2(4, 4), 0.34, 0.5, 1))
    this.skladac.addPass(new OutputPass())

    const s = this.slunce.shadow
    s.mapSize.setScalar(2048)
    s.bias = -0.0006
    s.normalBias = 0.05
    this.slunce.castShadow = !o.telefon
    this.scena.add(this.slunce, this.slunce.target, this.protisvetlo, this.protisvetlo.target, this.blesk,
      this.obloha, this.zare.mesh, this.stuhy.mesh)
  }

  // ---- modely ----

  /**
   * Přeloží shadery předem na pozadí. Se září se kreslí do mezicíle, bez ní rovnou na
   * plátno, a to jsou pro three dvě různé sady: chybějící by zastavila první snímek.
   */
  private async preloz(): Promise<void> {
    for (const cil of [null, this.skladac.readBuffer]) {
      const pred = this.r.getRenderTarget()
      this.r.setRenderTarget(cil)
      let p: Promise<unknown>
      try { p = this.r.compileAsync(this.scena, this.kamera) } finally { this.r.setRenderTarget(pred) }
      await p
    }
  }

  /** jsou modely stažené a připravené k záběru? */
  maModely(modely: readonly string[]): boolean { return modely.every(m => this.sablony.has(m)) }

  /** stáhne chybějící modely; shadery se přeloží předem, ať první snímek necukne */
  async priprav(modely: readonly string[]): Promise<void> {
    if (this.o.hangar) { if (!this.scena.environment) odrazy(this.r, this.scena) } else {
      if (!this.svet) {
        this.svet = postavProstredi(this.r, this.scena, this.o.telefon)
        this.obloha3d = this.svetlaMista(this.mise ?? VYCHOZI)
      }
      await this.obloha3d
    }
    await Promise.all(modely.map(m => this.stahni(m)))
    this.uklid(modely)
    if (this.prelozeno || modely.length === 0) return
    this.prelozeno = true
    // všechny lodě jedou na stejných shaderech, stačí přeložit jednu
    const l = this.obsad(0, modely[0], 'avalon')
    await this.preloz()
    l.skupina.visible = false
  }

  // ---- modely po instancích ----

  get telefon(): boolean { return this.o.telefon }
  /** kolik lodí snese celkový záběr */
  get stropLodi(): number {
    return this.o.telefon ? STROP_LODI.telefon : this.stupen >= 2 ? STROP_LODI.slabsi : STROP_LODI.pocitac
  }

  async pripravFlotilu(modely: readonly string[]): Promise<void> {
    await this.priprav([])
    await Promise.all([...new Set(modely)].filter(m => !this.male.has(m)).map(async m => {
      const [s] = await Promise.all([nactiSablonu(m, this.o.zaklad, true), this.povrchy.priprav(vzhledModelu(m).styl)])
      this.male.set(m, s)
    }))
    if (this.zahrato || modely.length === 0) return
    // skrytý kus drží přeložené shadery instancí: první snímek bitvy pak necukne
    this.zahrato = true
    const k = this.lodeFlotily(modely[0], 1, 'avalon')
    k.kolik(1)
    this.scena.add(k.skupina)
    await this.preloz().catch(() => { /* přeloží se při kreslení */ })
    k.skupina.visible = false
  }
  maFlotilu(modely: readonly string[]): boolean { return modely.every(m => this.male.has(m)) }
  lodeFlotily(model: string, max: number, zar: Zar): Kulisa {
    return postavKulisu(this.male.get(model)!, max, zar, this.povrchy, false)
  }
  /** délka lodi proti Bastionu, stejně jako Lod3D.meritko */
  meritkoFlotily(model: string): number {
    const o = this.male.get(model)!.obal
    return Math.max(o.max.x - o.min.x, (o.max.z - o.min.z) * 1.15) / 32
  }

  /** kulisa ze souboru models/<jmeno>.glb; telefon dostane zjednodušenou */
  async kulisa(jmeno: string, max: number, vzhled?: Vzhled, zar: Zar = 'civil', stin = !this.o.telefon): Promise<Kulisa> {
    await this.povrchy.priprav((vzhled ?? vzhledModelu(jmeno)).styl)
    let s = this.male.get(jmeno)
    if (!s) this.male.set(jmeno, s = await nactiSablonu(jmeno, this.o.zaklad, this.o.telefon))
    return postavKulisu(s, max, zar, this.povrchy, stin, vzhled)
  }

  private stahni(m: string): Promise<void> {
    if (this.sablony.has(m)) return Promise.resolve()
    let p = this.stahuje.get(m)
    if (!p) {
      p = Promise.all([nactiSablonu(m, this.o.zaklad, this.o.telefon), this.povrchy.priprav(vzhledModelu(m).styl)])
        .then(([s]) => { this.sablony.set(m, s) })
        .finally(() => { this.stahuje.delete(m) })
      this.stahuje.set(m, p)
    }
    return p
  }

  /** nejdéle nepoužité modely ven, ale nikdy ty žádané ani ty na jevišti */
  private uklid(zadane: readonly string[]): void {
    for (const m of zadane) {
      const s = this.sablony.get(m)
      if (s) { this.sablony.delete(m); this.sablony.set(m, s) }
    }
    const hraje = new Set([...zadane, ...this.obsazeni.map(l => l?.model)])
    const strop = this.o.telefon ? DRZET.telefon : DRZET.pocitac
    for (const [m, s] of this.sablony) {
      if (this.sablony.size <= strop) break
      if (hraje.has(m)) continue
      zrusSablonu(s)
      this.sablony.delete(m)
    }
  }

  /** postaví loď na dané místo jeviště (tutéž loď znovu použije) */
  obsad(misto: Misto, model: string, zar: Zar): Lod3D {
    const pred = this.obsazeni[misto]
    if (pred && pred.model === model && pred.zar === zar) { pred.skupina.visible = true; return pred }
    if (pred) zrusLod(pred)
    const s = this.sablony.get(model)
    if (!s) throw new Error(`model ${model} není stažený`)
    const l = postavLod(s, zar, this.povrchy, this.o.telefon)
    this.obsazeni[misto] = l
    this.scena.add(l.skupina)
    return l
  }

  /** postaví střelce do počátku a cíl na osu x; kurzy zůstávají skutečné, zkrácená je jen dálka */
  postavDvojici(
    s: LodVZaberu, c: LodVZaberu, cilPred: Poskozeni | undefined,
    smer: number, prilet: number, levobok: boolean, dalka: number,
  ): Dvojice {
    const strelec = this.obsad(0, MODELY[s.trida], zarStrany(s.strana))
    const cil = this.obsad(1, MODELY[c.trida], zarStrany(c.strana))
    this.stav(strelec, s.poskozeni, s.id)
    this.stav(cil, cilPred ?? c.poskozeni, c.id)
    // stanice kurz nemá: natočí se bokem k tomu, co na ni letí
    const ks = strelec.klin.userData.ma ? s.kurz - smer : levobok ? -Math.PI / 2 : Math.PI / 2
    const kc = cil.klin.userData.ma ? c.kurz - prilet : Math.PI / 2
    strelec.skupina.position.set(0, 0, 0)
    strelec.skupina.rotation.set(0, ks, 0)
    cil.skupina.position.set(dalka, 0, 0)
    cil.skupina.rotation.set(0, kc, 0)
    strelec.klin.visible &&= s.klin
    cil.klin.visible &&= c.klin
    strelec.trup.rotation.x = 0
    // odvalená loď nastavuje směru `odval` hřbet, a tím i horní rovinu klínu
    cil.trup.rotation.x = c.odval == null ? 0
      : Math.sin(c.odval - c.kurz) >= 0 ? -Math.PI / 2 : Math.PI / 2
    for (const l of [strelec, cil]) { l.skupina.visible = true; l.skupina.updateMatrixWorld(true) }

    // kamera musí na palebný bok vidět
    const bok = V(Math.sin(ks) * (levobok ? -1 : 1), 0, Math.cos(ks) * (levobok ? -1 : 1))
    const prid = V(Math.cos(ks), 0, -Math.sin(ks))
    const skore = (l: number): number => {
      const v = V(0.66, 0, 0.75 * l)
      return v.dot(bok) * 2 + v.dot(prid) * 0.4 + l * 0.05
    }
    const strana = skore(1) >= skore(-1) ? 1 : -1
    const kcil = Math.sin(kc) >= 0 ? 'l' : 'p'
    const naBok = kcil === 'l' ? -Math.cos(kc) : Math.cos(kc)
    // aspekt jako v simu: do otevřeného hrdla nebo zádě jde paprsek mezi rovinami klínu
    const konecTrupu = -Math.cos(kc) > Math.cos(0.5) ? 1 : Math.cos(kc) > Math.cos(0.35) ? -1 : 0
    const stranaCile = konecTrupu !== 0 || naBok * strana > -0.15 ? strana : -strana
    return { strelec, cil, bok, kbok: levobok ? 'l' : 'p', strana, stranaCile, kcil, konecTrupu }
  }

  stav(l: Lod3D, p: Poskozeni | undefined, seed: number, jizvy: Poskozeni | null = null): void {
    nastavStav(l, this.sablony.get(l.model)!.mista, p ?? BEZ_POSKOZENI, seed, jizvy)
  }

  /** vyklidí jeviště */
  skryjVse(): void { for (const l of this.obsazeni) if (l) l.skupina.visible = false }

  // ---- místo ----

  /** přesune jeviště na místo mise; kulisy se stáhnou, chybějící se vynechá */
  async pripravMisto(m: MistoMise): Promise<void> {
    if (this.mise === m) return
    this.mise = m
    this.okoli?.zrus()
    this.okoli = null
    if (this.svet) this.obloha3d = this.svetlaMista(m)
    await this.priprav([])
    if (this.mise !== m) return
    const okoli = await postavOkoli(m, {
      telefon: this.o.telefon, zaklad: this.o.zaklad, kulisa: (j, n, v, z) => this.kulisa(j, n, v, z, false),
    }, this.svet!)
    // mezitím mohla začít jiná mise
    if (this.mise !== m) { okoli.zrus(); return }
    this.scena.add(okoli.skupina)
    okoli.skupina.scale.z = this.stranaOblohy
    // shadery kulis přeložit předem, ať první snímek záběru necukne
    await this.preloz().catch(() => { /* přeloží se při kreslení */ })
    if (this.mise !== m) { okoli.zrus(); return }
    this.okoli = okoli
  }
  /** je místo mise postavené? záběr počká, jinak by se kulisy zjevily uprostřed */
  get maMisto(): boolean { return this.okoli !== null }

  private svetlaMista(m: MistoMise): Promise<void> {
    const hotovo = this.svet!.nastav(m)
    this.slunce.color.set(m.hvezda.barva).lerp(BILA, 0.25)
    this.slunce.intensity = 6.2 * (m.hvezda.sila ?? 1)
    const odraz = new T.Color(m.odraz ?? m.planeta?.vzduch ?? m.mlha[0])
    const hsl = { h: 0, s: 0, l: 0 }
    odraz.getHSL(hsl)
    this.protisvetlo.color.setHSL(hsl.h, Math.min(0.42, hsl.s), 0.62)
    // hrany lodi chytají světlo místa: trup se nesmí ztratit ani proti černé obloze
    this.povrchy.obrys.value.setHSL(hsl.h, Math.min(0.35, hsl.s), 0.6)
    this.obloha.groundColor.setHSL(hsl.h, Math.min(0.5, hsl.s), 0.25)
    // vzdálené kulisy se noří do barvy mlhoviny, loď před nimi vyniká
    const zavoj = new T.Color(m.mlha[0]).multiplyScalar(0.05).add(new T.Color(0.004, 0.006, 0.01))
    this.scena.fog = new T.Fog(zavoj, 130, 1150)
    return hotovo
  }

  /** velká bitva: kamení ustoupí za stěnu a stavby se natočí tam, kam se dívá kamera */
  probitvu(ano: boolean): void {
    this.odstup = ano ? 260 : 0
    this.okoli?.stavby?.rotation.set(0, ano ? -1.22 : 0, 0)
    this.okoli?.stavby?.position.set(0, 0, ano ? 140 : 0)
  }
  /** jen hvězdy a mlhovina: skok se odehrává daleko od planet */
  prazdno(ano: boolean): void {
    this.svet?.bezPlanet(ano)
    if (this.okoli) this.okoli.skupina.visible = !ano
  }

  /** volný pohled na jednu loď (ukázka, hangár) */
  ukazLod(model: string, zar: Zar, p?: Poskozeni, seed = 1, jizvy: Poskozeni | null = null, strana = 1): Lod3D {
    this.skryjVse()
    const l = this.obsad(0, model, zar)
    l.skupina.position.set(0, 0, 0)
    l.skupina.rotation.set(0, 0, 0)
    l.trup.rotation.x = 0
    this.stav(l, p, seed, jizvy)
    this.zrcadli(strana)
    this.nasvit(V(), V(0.5, 0.75, 0.62 * strana), l.meritko)
    return l
  }

  // ---- obraz ----

  velikost(w: number, h: number, volno: Obdelnik = { x: 0, y: 0, w, h }): void {
    this.rozmer = { w, h, volno }
    const d = Math.min(globalThis.devicePixelRatio || 1, STUPNE[this.stupen].rozliseni)
    this.r.setPixelRatio(d)
    this.r.setSize(w, h, false)
    this.skladac.setPixelRatio(d)
    this.skladac.setSize(w, h)
    // kompozice platí pro volnou plochu mezi panely, obraz pokračuje i pod nimi
    this.kamera.setViewOffset(volno.w, volno.h, -volno.x, -volno.y, w, h)
  }

  kvalita(stupen: number): void {
    this.stupen = stupen
    this.velikost(this.rozmer.w, this.rozmer.h, this.rozmer.volno)
  }

  /** zkušební snímek na nejnižší kvalitě: ms včetně čekání na grafiku */
  zkusRychlost(model: string, w: number, h: number): number {
    const pred = this.stupen
    this.stupen = STUPNE.length - 1
    this.velikost(w, h)
    const l = this.ukazLod(model, 'avalon')
    this.kamera.position.set(24, 9, 27)
    this.kamera.lookAt(0, 0, 0)
    const gl = this.r.getContext()
    let ms = 0
    // první snímek platí za nahrání geometrie a textur, měří se až druhý
    for (let i = 0; i < 2; i++) {
      const od = performance.now()
      this.vykresli(0, () => { this.trysky(l, 1) })
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      ms = performance.now() - od
    }
    l.skupina.visible = false
    this.stupen = pred
    return ms
  }

  nasvit(kolem: T.Vector3, smer: T.Vector3, meritko = 1): void {
    const s = smer.clone().normalize()
    if (this.mise) {
      // hlavní světlo patří režii záběru, hvězda místa ho jen stočí: loď musí být čitelná vždycky
      const h = smerV(this.mise.hvezda.smer)
      s.x += Math.sign(h.x) * 0.3
      s.y += (h.y - 0.35) * 0.5
      s.normalize()
      if (this.okoli) this.okoli.skupina.position.set(kolem.x, 0, kolem.z - this.odstup * this.stranaOblohy)
    }
    this.slunce.position.copy(kolem).addScaledVector(s, 70 * Math.max(1, meritko))
    this.slunce.target.position.copy(kolem)
    // stínová mapa se roztáhne jen kvůli lodi, která by se do ní nevešla
    const p = 20 * Math.max(1, meritko)
    const c = this.slunce.shadow.camera
    if (c.right !== p) {
      Object.assign(c, { left: -p, right: p, top: p, bottom: -p, near: 10, far: 140 * Math.max(1, meritko) })
      c.updateProjectionMatrix()
    }
    this.protisvetlo.position.copy(kolem).add(V(-s.x * 40, -22, -s.z * 50))
    this.protisvetlo.target.position.copy(kolem)
    this.slunce.target.updateMatrixWorld()
    this.protisvetlo.target.updateMatrixWorld()
    this.r.shadowMap.needsUpdate = true
  }

  /** poměr stran volné plochy — na výšku kamera poodstoupí */
  get pomer(): number { return this.rozmer.volno.w / this.rozmer.volno.h }

  zrcadli(strana: number): void {
    this.stranaOblohy = strana
    this.svet?.zrcadli(strana)
    if (this.okoli) this.okoli.skupina.scale.z = strana
  }

  /** snímek v čase t (s): efekty se skládají od nuly, takže je to čistá funkce času */
  vykresli(t: number, kresli: () => void): void {
    klinCas.value = t
    this.zare.zacni()
    this.stuhy.zacni()
    this.blesk.intensity = 0
    kresli()
    this.okoli?.snimek(t)
    this.zare.konec()
    this.stuhy.konec()
    this.svet?.obloha.position.copy(this.kamera.position)
    if (STUPNE[this.stupen].zare) this.skladac.render()
    else {
      this.r.setRenderTarget(null)
      this.r.render(this.scena, this.kamera)
    }
  }

  // ---- společné efekty ----

  /** jediné světlo záblesků: vyhrává nejjasnější */
  bleskni(p: T.Vector3, c: T.Color, sila: number): void {
    if (sila <= this.blesk.intensity) return
    this.blesk.position.copy(p)
    this.blesk.color.copy(c)
    this.blesk.intensity = sila
  }

  trysky(l: Lod3D, jas: number): void {
    const c = BARVA_TRYSEK[l.zar]
    const r = (l.zar === 'avalon' ? 2.6 : 2.2) * Math.max(0.7, l.meritko)
    for (const p of l.uchyty.trysky) this.zare.pridej(l.trup.localToWorld(p.clone()), r, c, 0.42 * jas * l.uniformy.pohon.value)
  }

  /** plameny a jiskry z čerstvých děr; v klidovém režimu jen stojící žár */
  ohne(l: Lod3D, t: number, sila = 1): void {
    const k = l.meritko
    const cas = this.o.klid ? 0.4 : t
    l.ohne.forEach((p, i) => {
      const ven = V(0, 0.35, Math.sign(p.z) || 1).normalize()
      for (let j = 0; j < 3; j++) {
        const u = (cas * (0.55 + j * 0.13) + j / 3 + i * 0.37) % 1
        const w = l.trup.localToWorld(p.clone().addScaledVector(ven, (0.1 + u * 1.7) * k).add(V(-u * 0.9 * k, 0, 0)))
        this.zare.pridej(w, (0.55 + u * 0.95) * k, BILA, 0.42 * sila * (1 - u) ** 0.7, OHEN, 0.15 + u * 0.8)
      }
      const zar = l.trup.localToWorld(p.clone().addScaledVector(ven, 0.2 * k))
      this.zare.pridej(zar, 1.9 * k, TEPLA, sila * (0.12 + 0.04 * Math.sin(cas * 13 + i * 2)))
      const q = nahoda(i * 71 + 3)
      for (let j = 0; j < 4; j++) {
        const u = (cas * (0.4 + q() * 0.5) + q()) % 1
        const d = V(q() - 0.7, q() * 0.8, (Math.sign(p.z) || 1) * (0.4 + q())).multiplyScalar(u * 3.4 * k)
        this.zare.pridej(l.trup.localToWorld(p.clone().add(d)), 0.13 * k, TEPLA, sila * (1 - u) ** 2 * 1.4)
      }
    })
  }

  /** ohnivá koule s jiskrami */
  vybuch(p: T.Vector3, s: number, r: number, seed: number, jas = 0.62): void {
    if (s < 0 || s > 1.3) return
    const u = s / 1.3
    this.zare.pridej(p, r * (0.45 + 0.75 * u ** 0.45), BILA, jas, OHEN, u)
    this.zare.pridej(p, r * 1.3, TEPLA, Math.exp(-s * 10) * 0.28)
    this.zare.pridej(p, r * 1.9, BILA, Math.max(0, 1 - s / 0.13) * 0.62 * jas, HVEZDA)
    const q = nahoda(seed * 131 + 5)
    for (let i = 0; i < 9; i++) {
      const d = V(q() - 0.5, q() - 0.5, q() - 0.5).normalize().multiplyScalar(r * (0.8 + q() * 1.8) * (1 - Math.exp(-s * 3)))
      this.zare.pridej(d.add(p), 0.2, TEPLA, (1 - u) ** 2 * 1.3)
    }
  }

  zlikviduj(): void {
    this.okoli?.zrus()
    for (const l of this.obsazeni) if (l) zrusLod(l)
    for (const s of [...this.sablony.values(), ...this.male.values()]) zrusSablonu(s)
    this.sablony.clear()
    this.povrchy.zlikviduj()
    this.skladac.dispose()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
