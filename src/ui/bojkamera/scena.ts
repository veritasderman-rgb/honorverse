/**
 * Bojová kamera — 3D scéna jednoho záběru. Stahuje se až při prvním použití
 * (dynamický import z index.ts), do hlavního balíku hry nepatří nic odsud.
 *
 * Souřadnice: osa x míří od střelce k cíli, y nahoru. Obě lodě stojí vůči té
 * ose tak, jak opravdu stály; zkrácená je jen vzdálenost. `renderuj(t)` je
 * čistá funkce času, takže se dá záběr přetáčet i nahrávat snímek po snímku.
 */
import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { DELKA, DOLET, planSalvy, podilDrahy, STRIHY, type PlanRakety } from './casovani'
import { HVEZDA, MEKKE, OHEN, PRSTENEC, Stuhy, Zare } from './efekty'
import { klinCas, nactiLod, type Lod3D } from './lode'
import { nahoda } from './materialy'
import { postavProstredi, type Prostredi } from './prostredi'
import { STUPNE } from './kvalita'
import type { VysledekSalvy } from './salvy'

export { DELKA }

/** zkrácená vzdálenost lodí (loď měří 30) */
const DALKA = 170
/** odstup, ve kterém laserová hlavice detonuje */
const ODSTUP = 20

export interface Obdelnik { x: number; y: number; w: number; h: number }

interface Raketa extends PlanRakety {
  krivka: T.CubicBezierCurve3
  dolet: number
  /** odkud a kam míří obrana, která ji sestřelí */
  obrana: T.Vector3
  /** body na trupu (zásah) nebo mimo loď (minutí), kam jdou paprsky */
  terce: T.Vector3[]
}

const V = (x = 0, y = 0, z = 0): T.Vector3 => new T.Vector3(x, y, z)
const hladce = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const mix = (a: number, b: number, u: number): number => a + (b - a) * u

const BILA = new T.Color(0xffffff)
const TEPLA = new T.Color(0xffc98a)
const MODRA = new T.Color(0x9fd2ff)
const PAPRSEK = new T.Color(0xb48cff)
const BARVA_STOPY = { avalon: new T.Color(0x66e8ff), imperium: new T.Color(0xff8a4a) }
const BARVA_OBRANY = { avalon: new T.Color(0x9affc8), imperium: new T.Color(0xffd27a) }

export class Zaber3D {
  readonly scena = new T.Scene()
  readonly kamera = new T.PerspectiveCamera(34, 1, 0.5, 6000)
  readonly lode = new Map<string, Lod3D>()
  /** true = kameru vede někdo jiný (volné otáčení v ukázce) */
  rucniKamera = false

  private r: T.WebGLRenderer
  private skladac: EffectComposer
  private zareni: UnrealBloomPass
  private zare: Zare
  private stuhy = new Stuhy(9000)
  private strely: T.InstancedMesh
  private slunce = new T.DirectionalLight(0xffe4c4, 6.2)
  private protisvetlo = new T.DirectionalLight(0x5a9fe8, 1.5)
  private blesk = new T.PointLight(0xffffff, 0, 90, 1.6)
  private svet!: Prostredi
  private stupen = 0
  private rozmer = { w: 1, h: 1, volno: { x: 0, y: 0, w: 1, h: 1 } as Obdelnik }

  // stav jednoho záběru
  private v: VysledekSalvy | null = null
  private strelec: Lod3D | null = null
  private cil: Lod3D | null = null
  private rakety: Raketa[] = []
  /** ze které strany osy se točí střelec a let */
  private strana = 1
  /** ze které strany osy se točí cíl: zásahy musí být na přivrácené straně */
  private stranaCile = 1
  private smerOdpalu = V(1, 0, 0)
  private posledniStrih = -1

  constructor(platno: HTMLCanvasElement, private o: { telefon: boolean; klid: boolean; zaklad: string }) {
    this.r = new T.WebGLRenderer({ canvas: platno, antialias: false, powerPreference: 'high-performance' })
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.12
    this.r.shadowMap.enabled = !o.telefon
    this.r.shadowMap.autoUpdate = false
    this.scena.background = new T.Color(0x020306)

    const cilRt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: o.telefon ? 2 : 4 })
    this.skladac = new EffectComposer(this.r, cilRt)
    this.skladac.addPass(new RenderPass(this.scena, this.kamera))
    this.zareni = new UnrealBloomPass(new T.Vector2(4, 4), 0.34, 0.5, 1)
    this.skladac.addPass(this.zareni)
    this.skladac.addPass(new OutputPass())

    this.zare = new Zare(520)
    const telo = new T.CylinderGeometry(0.13, 0.19, 1.5, 8)
    telo.rotateZ(-Math.PI / 2)
    this.strely = new T.InstancedMesh(telo, new T.MeshStandardMaterial({ color: 0xc8d0d4, metalness: 0.6, roughness: 0.4 }), 40)
    this.strely.frustumCulled = false

    const s = this.slunce.shadow
    s.mapSize.setScalar(2048)
    Object.assign(s.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 10, far: 140 })
    s.bias = -0.0006
    s.normalBias = 0.05
    this.slunce.castShadow = !o.telefon
    this.scena.add(this.slunce, this.slunce.target, this.protisvetlo, this.protisvetlo.target, this.blesk,
      new T.HemisphereLight(0x9fc0dc, 0x24465c, 0.5), this.zare.mesh, this.stuhy.mesh, this.strely)
  }

  /** modely a textury; shadery se přeloží předem, ať první snímek necukne */
  async priprav(modely: string[]): Promise<void> {
    this.svet ??= postavProstredi(this.r, this.scena, this.o.telefon)
    await Promise.all(modely.filter(m => !this.lode.has(m)).map(async m => {
      const l = await nactiLod(m, this.o.zaklad, this.o.telefon)
      this.lode.set(m, l)
      this.scena.add(l.skupina)
    }))
    for (const l of this.lode.values()) l.skupina.visible = true
    await this.r.compileAsync(this.scena, this.kamera)
    for (const l of this.lode.values()) l.skupina.visible = false
  }

  /** zkušební snímek na nejnižší kvalitě: ms včetně čekání na grafiku */
  zkusRychlost(model: string, w: number, h: number): number {
    const pred = this.stupen
    this.stupen = STUPNE.length - 1
    this.velikost(w, h)
    const l = this.ukazLod(model, true)
    this.kamera.position.set(24, 9, 27)
    this.kamera.lookAt(0, 0, 0)
    const gl = this.r.getContext()
    let ms = 0
    // první snímek platí za nahrání geometrie a textur, měří se až druhý
    for (let i = 0; i < 2; i++) {
      const od = performance.now()
      this.renderuj(0)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      ms = performance.now() - od
    }
    l.skupina.visible = false
    this.stupen = pred
    return ms
  }

  /** postaví záběr podle výsledku salvy */
  nastav(v: VysledekSalvy, modely: Record<string, string>, nadech?: string): void {
    for (const l of this.lode.values()) l.skupina.visible = false
    const strelec = this.lode.get(modely[v.strelec.trida])!
    const cil = this.lode.get(modely[v.cil.trida])!
    this.v = v
    this.strelec = strelec
    this.cil = cil
    this.posledniStrih = -1
    this.svet.nadech(nadech)

    // kurzy zůstávají skutečné: u střelce vůči směru palby, u cíle vůči směru příletu
    const ks = v.strelec.kurz - v.smer
    const kc = v.cil.kurz - v.prilet
    strelec.skupina.position.set(0, 0, 0)
    strelec.skupina.rotation.y = ks
    cil.skupina.position.set(DALKA, 0, 0)
    cil.skupina.rotation.y = kc
    strelec.klin.visible = v.strelec.klin
    cil.klin.visible = v.cil.klin
    strelec.trup.rotation.x = 0
    // odvalená loď nastavuje směru `odval` hřbet, a tím i horní rovinu klínu
    cil.trup.rotation.x = v.cil.odval == null ? 0
      : Math.sin(v.cil.odval - v.cil.kurz) >= 0 ? -Math.PI / 2 : Math.PI / 2
    for (const l of [strelec, cil]) { l.skupina.visible = true; l.skupina.updateMatrixWorld(true) }

    // bok, kterým se pálí, a strana, ze které kamera točí (musí na šachty vidět)
    const levobok = v.bok === 'levobok'
    const bok = this.smerOdpalu.set(Math.sin(ks) * (levobok ? -1 : 1), 0, Math.cos(ks) * (levobok ? -1 : 1))
    const prid = V(Math.cos(ks), 0, -Math.sin(ks))
    const skore = (l: number): number => {
      const c = V(0.66, 0, 0.75 * l)
      return c.dot(bok) * 2 + c.dot(prid) * 0.4 + l * 0.05
    }
    this.strana = skore(1) >= skore(-1) ? 1 : -1

    const q = nahoda(v.salvoId * 7919 + 13)
    const k = levobok ? 'l' : 'p'
    const sachty = strelec.uchyty[`sachty-${k}`]
    // obrana cíle střílí z boku přivráceného k raketám
    const kb = Math.sin(kc) >= 0 ? 'l' : 'p'
    const naBok = kb === 'l' ? -Math.cos(kc) : Math.cos(kc)
    // aspekt jako v simu: do otevřeného hrdla nebo zádě jde paprsek mezi rovinami klínu
    const konecTrupu = -Math.cos(kc) > Math.cos(0.5) ? 1 : Math.cos(kc) > Math.cos(0.35) ? -1 : 0
    this.stranaCile = konecTrupu !== 0 || naBok * this.strana > -0.15 ? this.strana : -this.strana
    const naCil = (p: T.Vector3): T.Vector3 => cil.trup.localToWorld(p.clone())
    const n = v.osudy.length
    this.rakety = planSalvy(v.osudy, v.salvoId).map((p): Raketa => {
      const f = n > 1 ? p.sachta / (n - 1) - 0.5 : 0
      // salva menší než bok: šachty od středu
      const s0 = sachty[(Math.floor((sachty.length - n) / 2) + p.sachta + sachty.length) % sachty.length]
      const a = strelec.trup.localToWorld(s0.clone())
      const vys = (p.sachta % 3 - 1) * 4.4 + (q() - 0.5) * 2.4
      const konec = V(DALKA - ODSTUP - q() * 5, vys * 1.3, -this.strana * 2 + f * 26)
      if (p.osud === 'klin') konec.set(DALKA - 10.5, vys * 0.5, f * 16)
      const krivka = new T.CubicBezierCurve3(
        a, a.clone().addScaledVector(bok, 20).add(V(6, vys * 0.5, 0)),
        V(DALKA * 0.66, vys * 1.9, konec.z * 0.7 - 6 * this.strana), konec,
      )
      const zdroj = cil.uchyty[`${p.osud === 'cm' ? 'cm' : 'pdlc'}-${kb}`]
      const obrana = naCil(zdroj[Math.floor(q() * zdroj.length)])
      const terce: T.Vector3[] = []
      if (p.osud === 'zasah' || p.osud === 'mimo') {
        // paprsky jdou do boku přivráceného k detonaci; minutí jde nad loď nebo pod ni
        const bokC = cil.uchyty[`sachty-${kb}`]
        const mimo = p.osud === 'mimo'
        const x0 = f * 13 + (q() - 0.5) * 5
        for (let i = 0; i < 4; i++) {
          if (mimo) terce.push(V(DALKA + 26, (vys >= 0 ? 1 : -1) * (15 + i * 3), konec.z + (i - 1.5) * 9))
          else {
            const b = bokC[0].clone()
            if (konecTrupu !== 0) {
              const kraj = konecTrupu < 0 ? -15.9 : cil.styl === 'avalon' ? 14 - i : 14.6
              terce.push(naCil(V(kraj, (q() - 0.4) * 2, (i - 1.5) * 1.6 + f * 2)))
              continue
            }
            b.x = x0 + (i - 1.5) * 1.7
            b.y = (q() - 0.4) * 2.4
            b.z *= 0.93
            terce.push(naCil(b))
          }
        }
      }
      return { ...p, krivka, dolet: p.konec < 3.4 ? DOLET : p.osud === 'pdlc' ? p.konec + 0.14 : p.konec, obrana, terce }
    })
  }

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

  /** poloha rakety v čase t */
  private kde(x: Raketa, t: number): T.Vector3 {
    const p = x.krivka.getPoint(podilDrahy(Math.min(t, x.konec), x.odpal, x.dolet))
    if (x.osud === 'svedena' || x.osud === 'navnada') {
      // ztracený zámek: raketa uhne z formace a zhasne
      const u = hladce(x.konec - 0.7, x.konec, t)
      const s = x.sachta % 2 ? 1 : -1
      p.y += u * u * 9 * s
      p.z -= u * u * 12 * this.strana
    }
    return p
  }

  /** kde by byl střed salvy, kdyby ji nikdo nezastavil */
  private stredSalvy(t: number): T.Vector3 {
    const s = V()
    for (const x of this.rakety) s.add(x.krivka.getPoint(podilDrahy(t, x.odpal, DOLET)))
    return s.divideScalar(Math.max(1, this.rakety.length))
  }

  /** natočí kameru podle střihu; vrací jeho číslo */
  private vedKameru(t: number): number {
    const pomer = this.rozmer.volno.w / this.rozmer.volno.h
    const strih = t < STRIHY[1] ? 0 : t < STRIHY[2] ? 1 : 2
    const l = strih === 2 ? this.stranaCile : this.strana
    const cas = this.o.klid ? STRIHY[strih] + 0.8 : t
    const u = (cas - STRIHY[strih]) / ((STRIHY[strih + 1] ?? DELKA) - STRIHY[strih])
    // na výšku širší objektiv a větší odstup, ať se vejde celá loď
    const uzky = Math.max(0, 1.5 - pomer)
    this.kamera.fov = 34 + uzky * 16
    const od = 1 + uzky * 0.5 + Math.max(0, uzky - 0.6) * 0.7
    const poz = V()
    const hled = V()
    if (strih === 0) {
      poz.set(mix(24, 31, u) * od, mix(4.5, 8, u) * (1 + uzky * 1.5), mix(34, 31, u) * od * l)
      hled.set(mix(1, 6, u), 0.8 - uzky * 2, 0)
    } else if (strih === 1) {
      // za salvou a kousek stranou; salva zrychluje a kamera za ní zaostává
      const s = this.stredSalvy(cas)
      const zpet = V(s.x - DALKA, 0, s.z).normalize()
      poz.copy(s).addScaledVector(zpet, mix(19, 27, u) * od).add(V(0, mix(4.5, 7, u) * od, mix(9, 12, u) * l))
      hled.copy(s).lerp(V(DALKA, 0, 0), 0.4)
    } else {
      poz.set(DALKA - mix(24, 15, u) * od, mix(10, 6.5, u) * (1 + uzky * 1.6), mix(44, 39, u) * od * l)
      hled.set(DALKA - mix(8, 3, u) + uzky * 4, 0.8 - uzky * 2, -2 * l)
      if (!this.o.klid) {
        // otřes po zásazích, rychle doznívá
        for (const r of this.rakety) {
          if (r.osud !== 'zasah' || t < r.konec) continue
          const a = Math.exp(-(t - r.konec) * 7) * 0.3
          poz.y += Math.sin(t * 71 + r.sachta) * a
          poz.x += Math.sin(t * 57 + r.sachta * 2) * a
        }
      }
    }
    this.kamera.position.copy(poz)
    this.kamera.lookAt(hled)
    this.kamera.updateProjectionMatrix()
    return strih
  }

  private nasvit(kolem: T.Vector3, smer: T.Vector3): void {
    this.slunce.position.copy(kolem).addScaledVector(smer.normalize(), 70)
    this.slunce.target.position.copy(kolem)
    this.protisvetlo.position.copy(kolem).add(V(-smer.x * 40, -22, -smer.z * 50))
    this.protisvetlo.target.position.copy(kolem)
    this.slunce.target.updateMatrixWorld()
    this.protisvetlo.target.updateMatrixWorld()
    this.r.shadowMap.needsUpdate = true
  }

  /** volný pohled na jednu loď (ukázka modelů) */
  ukazLod(model: string, klin: boolean): Lod3D {
    for (const l of this.lode.values()) l.skupina.visible = false
    const l = this.lode.get(model)!
    this.v = null
    l.skupina.visible = true
    l.skupina.position.set(0, 0, 0)
    l.skupina.rotation.y = 0
    l.trup.rotation.x = 0
    l.klin.visible = klin
    this.svet.zrcadli(1)
    this.nasvit(V(), V(0.5, 0.75, 0.62))
    return l
  }

  /** snímek záběru v čase t (s) */
  renderuj(t: number): void {
    klinCas.value = t
    this.zare.zacni()
    this.stuhy.zacni()
    this.blesk.intensity = 0
    this.strely.count = 0
    if (this.v) this.snimekZaberu(t)
    else for (const l of this.lode.values()) if (l.skupina.visible) this.trysky(l, 1)
    this.zare.konec()
    this.stuhy.konec()
    this.strely.visible = this.strely.count > 0
    this.svet.obloha.position.copy(this.kamera.position)
    if (STUPNE[this.stupen].zare) this.skladac.render()
    else {
      this.r.setRenderTarget(null)
      this.r.render(this.scena, this.kamera)
    }
  }

  /** jediné světlo záblesků: vyhrává nejjasnější */
  private bleskni(p: T.Vector3, c: T.Color, sila: number): void {
    if (sila <= this.blesk.intensity) return
    this.blesk.position.copy(p)
    this.blesk.color.copy(c)
    this.blesk.intensity = sila
  }

  private trysky(l: Lod3D, jas: number): void {
    const c = l.styl === 'avalon' ? MODRA : TEPLA
    for (const p of l.uchyty.trysky) {
      const w = l.trup.localToWorld(p.clone())
      this.zare.pridej(w, l.styl === 'avalon' ? 2.6 : 2.2, c, 0.42 * jas)
    }
  }

  private snimekZaberu(t: number): void {
    const strelec = this.strelec!
    const cil = this.cil!
    const l = this.strana
    const strih = this.rucniKamera ? (this.posledniStrih < 0 ? 0 : this.posledniStrih) : this.vedKameru(t)
    if (strih !== this.posledniStrih) {
      this.posledniStrih = strih
      this.svet.zrcadli(strih === 2 ? this.stranaCile : l)
      if (strih === 0) this.nasvit(V(), V(0.25, 0.62, 0.8 * l))
      else this.nasvit(V(DALKA, 0, 0), V(-0.75, 0.7, 0.42 * (strih === 2 ? this.stranaCile : l)))
    }
    // po odpalu je střelec za kamerou; jeho klín by do ní jen zasahoval
    strelec.skupina.visible = strih === 0
    const zanik = this.v!.znicen ? 4.75 : Infinity
    cil.skupina.visible = t < zanik + 0.12
    if (strelec.skupina.visible) this.trysky(strelec, 1)
    if (cil.skupina.visible) this.trysky(cil, 1)

    const oko = this.kamera.position
    const stopa = BARVA_STOPY[strelec.styl]
    const barvaObrany = BARVA_OBRANY[cil.styl]
    const m = new T.Matrix4()
    const kv = new T.Quaternion()
    for (const x of this.rakety) {
      if (t < x.odpal) continue
      const stari = t - x.odpal
      const a = x.krivka.v0
      // výšleh ze šachty
      if (stari < 0.5) {
        const u = stari / 0.5
        this.zare.pridej(a, 1.2 + u * 1.6, TEPLA, (1 - u) ** 2 * 0.8)
        this.zare.pridej(a, 2.6, TEPLA, (1 - Math.min(1, u * 3)) * 0.8, HVEZDA)
        this.zare.pridej(a.clone().addScaledVector(this.smerOdpalu, 0.6 + u * 2), 0.9 + u * 1.5, BILA, (1 - u) * 0.5, OHEN, u)
        this.bleskni(a.clone().addScaledVector(this.smerOdpalu, 2), TEPLA, (1 - u) ** 2 * 70)
      }
      const zhasla = t >= x.konec
      if (!zhasla) {
        const p = this.kde(x, t)
        const dal = this.kde(x, t + 0.02)
        const smer = dal.sub(p).normalize()
        if (smer.lengthSq() < 0.5) smer.copy(this.smerOdpalu)
        kv.setFromUnitVectors(V(1, 0, 0), smer)
        m.compose(p, kv, V(1, 1, 1))
        this.strely.setMatrixAt(this.strely.count++, m)
        const hori = hladce(0.12, 0.3, stari) * (x.osud === 'svedena' ? 1 - hladce(x.konec - 0.35, x.konec, t) : 1)
        const zad = p.clone().addScaledVector(smer, -0.9)
        this.zare.pridej(zad, 1.1, stopa, 0.9 * hori)
        this.zare.pridej(zad, 0.42, BILA, 1.6 * hori)
      }
      // stopa po zániku ještě chvíli doznívá
      const dozniva = zhasla ? 1 - (t - x.konec) / 0.45 : 1
      if (dozniva > 0) {
        const body: T.Vector3[] = []
        const do_ = Math.min(t, x.konec)
        const delka = 0.42 + 0.1 * strih
        for (let i = 0; i <= 26; i++) {
          const ti = do_ - (i / 26) ** 1.25 * delka
          if (ti < x.odpal) break
          body.push(this.kde(x, ti))
        }
        const sila = hladce(0.1, 0.35, stari) * dozniva ** 2
        this.stuhy.pridej(body, oko, stopa, u => 0.34 * (1 - u * 0.55), u => (1 - u) ** 1.7 * 1.25 * sila)
      }
      this.osud(x, t, oko, barvaObrany)
    }
    this.strely.instanceMatrix.needsUpdate = true
    this.stit(t)
    if (t > zanik) this.vybuchLodi(V(DALKA, 0, 0), t - zanik)
  }

  /** obrana, detonace a zásahy jedné rakety */
  private osud(x: Raketa, t: number, oko: T.Vector3, barvaObrany: T.Color): void {
    const konec = this.kde(x, x.konec)
    const po = t - x.konec
    if (x.osud === 'cm') {
      // protiraketa vyletí z cíle a potká raketu přesně v okamžiku sestřelu
      const od = x.konec - 0.95
      if (t > od && po < 0.3) {
        const draha = (u: number): T.Vector3 => {
          const p = x.obrana.clone().lerp(konec, u)
          p.y += Math.sin(u * Math.PI) * (5 + (x.sachta % 3) * 1.5)
          return p
        }
        const u1 = Math.min(1, (t - od) / 0.95)
        const body: T.Vector3[] = []
        for (let i = 0; i <= 14; i++) {
          const u = u1 - (i / 14) * 0.26
          if (u < 0) break
          body.push(draha(u))
        }
        const s = po > 0 ? 1 - po / 0.3 : 1
        this.stuhy.pridej(body, oko, barvaObrany, u => 0.2 * (1 - u * 0.6), u => (1 - u) ** 1.5 * 1.3 * s)
        if (po < 0) this.zare.pridej(body[0], 1.1, barvaObrany, 1.6)
      }
      if (po >= 0) this.vybuch(konec, po, 3.2, x.sachta)
    } else if (x.osud === 'pdlc') {
      // laserové věžičky: svazek krátkých pulzů, poslední trefí
      for (const [d, mimo] of [[-0.2, 1.8], [-0.09, 0.8], [0, 0]] as const) {
        const s = t - x.konec - d
        if (s < 0 || s > 0.11) continue
        const p = konec.clone().add(V(0, mimo, mimo))
        this.stuhy.pridej([x.obrana, p], oko, barvaObrany, () => 0.17, () => 2.4 * (1 - s / 0.11))
        this.zare.pridej(x.obrana, 1.5, barvaObrany, 1.6 * (1 - s / 0.11))
      }
      if (po >= 0) this.vybuch(konec, po, 3.4, x.sachta)
    } else if (x.osud === 'klin') {
      if (po >= 0 && po < 1) {
        this.vybuch(konec, po, 3.8, x.sachta)
        this.zare.pridej(konec, 3 + po * 15, MODRA, (1 - po) ** 2 * 1.4, PRSTENEC)
      }
    } else if (x.osud === 'navnada') {
      if (po >= 0) this.vybuch(konec, po, 4, x.sachta)
    } else if (x.osud === 'zasah' || x.osud === 'mimo') {
      if (po < 0) return
      // detonace laserové hlavice a z ní svazek paprsků
      if (po < 0.7) {
        const u = po / 0.7
        this.zare.pridej(konec, 7.5 * (0.6 + u), MODRA, (1 - u) ** 3 * 1.1)
        this.zare.pridej(konec, 10, BILA, Math.max(0, 1 - po / 0.22) * 1.2, HVEZDA)
        this.bleskni(konec, MODRA, (1 - u) ** 3 * 420)
      }
      if (po < 0.42) {
        const s = Math.min(1, po / 0.03) * (1 - po / 0.42) ** 1.4
        for (const c of x.terce) this.stuhy.pridej([konec, c], oko, PAPRSEK, () => 0.2, () => 2.6 * s)
      }
      if (x.osud === 'zasah') {
        x.terce.forEach((c, i) => {
          const s = po - 0.03 - i * 0.05
          if (s < 0) return
          this.vybuch(c, s, i % 2 ? 1.9 : 2.9, x.sachta + i * 3)
          // žhavý průstřel zůstává svítit do konce záběru
          const k = 0.55 + 0.45 * Math.sin(t * 19 + i * 2 + x.sachta)
          this.zare.pridej(c, 1.2, TEPLA, Math.min(1, s * 4) * (0.5 + 0.35 * k))
          if (i === 1) this.bleskni(c.clone().lerp(konec, 0.12), TEPLA, Math.exp(-s * 3.2) * 90)
        })
      }
    }
  }

  /** ohnivá koule s jiskrami */
  private vybuch(p: T.Vector3, s: number, r: number, seed: number): void {
    if (s > 1.3) return
    const u = s / 1.3
    this.zare.pridej(p, r * (0.45 + 0.75 * u ** 0.45), BILA, 0.62, OHEN, u)
    this.zare.pridej(p, r * 1.3, TEPLA, Math.exp(-s * 10) * 0.28)
    this.zare.pridej(p, r * 1.9, BILA, Math.max(0, 1 - s / 0.13) * 0.4, HVEZDA)
    const q = nahoda(seed * 131 + 5)
    for (let i = 0; i < 9; i++) {
      const d = V(q() - 0.5, q() - 0.5, q() - 0.5).normalize().multiplyScalar(r * (0.8 + q() * 1.8) * (1 - Math.exp(-s * 3)))
      this.zare.pridej(d.add(p), 0.2, TEPLA, (1 - u) ** 2 * 1.3)
    }
  }

  /** boční štít se rozsvítí v místě, kudy paprsky prošly */
  private stit(t: number): void {
    for (const x of this.rakety) {
      const s = t - x.konec
      if (x.osud !== 'zasah' || s < 0 || s > 0.6) continue
      const od = this.kde(x, x.konec)
      const u = s / 0.6
      x.terce.forEach((c, i) => {
        const p = c.clone().lerp(od, 0.2)
        this.zare.pridej(p, 0.8 + u * (3.2 + i * 0.5), MODRA, (1 - u) ** 2 * 0.3)
      })
    }
  }

  private vybuchLodi(p: T.Vector3, s: number): void {
    const u = Math.min(1, s / 1.05)
    this.zare.pridej(p, 60, BILA, Math.max(0, 1 - s / 0.35) ** 2 * 3, HVEZDA)
    this.zare.pridej(p, 34 * (0.5 + u), TEPLA, (1 - u) ** 2 * 2.6)
    this.zare.pridej(p, 8 + u * 46, MODRA, (1 - u) ** 1.5 * 0.9, PRSTENEC)
    const q = nahoda(77)
    for (let i = 0; i < 16; i++) {
      const d = V((q() - 0.5) * 26, (q() - 0.5) * 7, (q() - 0.5) * 9)
      this.zare.pridej(d.multiplyScalar(0.7 + u * 0.9).add(p), (3 + q() * 7) * (0.5 + u * 0.8), BILA, 1.2, OHEN, Math.min(0.98, u * (0.6 + q() * 0.4)))
    }
  }

  zlikviduj(): void {
    this.skladac.dispose()
    this.r.dispose()
  }
}
