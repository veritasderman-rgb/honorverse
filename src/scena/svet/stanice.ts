/** Stanice uprostřed bojiště: sekce tmavnou a hoří podle trupu, světla nesou barvu držitele. */
import * as T from 'three'
import type { Sekce, StavBitvy, StranaPevnosti } from '../../jadro/typy'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { BARVA, type Sdilene } from '../sdilene'
import { Davka, materialLodi, materialStinu } from '../lode/material'
import type { Stiny } from './stiny'
import { sjednot, zKusu, type Modely } from '../lode/modely'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Cary } from '../boj/cary'
import { OHEN, type Zablesky } from '../boj/zablesky'

interface Dil { jmeno: string; davka: [Davka, Davka]; stin: Davka; stred: T.Vector3; sekce: number }
/** Průměr modelu je 1; baterie mají v modelu poloměr 0,41 a v jádře 75. */
const PRUMER = 182

export class Stanice3D {
  readonly skupina = new T.Group()
  readonly stred = new T.Vector3()
  polomer = PRUMER / 2
  drzi: StranaPevnosti = null
  private sekce: (Sekce & { je: number; cil: number })[] = []
  private dily: Dil[] = []
  private mat!: T.ShaderMaterial; private matStin = materialStinu()
  private barva = new T.Color(BARVA.nikdo); private barvaCil = new T.Color(BARVA.nikdo)
  private hori = 0
  private v = new T.Vector3()
  constructor(private sd: Sdilene, private sumTex: T.Texture, private plechy: { value: T.Texture }, private modely: Modely, private stiny: Stiny, kvalita: number) { this.nastavKvalitu(kvalita) }
  nastavKvalitu(kvalita: number) {
    const m = materialLodi(this.sd, BARVA.nikdo, this.sumTex, this.plechy, { nadech: 0.25, okraj: 0.3, jas: 0.95, svetla: 0.22, detail: true, kvalita })
    m.uniforms.uStrana.value = this.barva
    for (const d of this.dily) for (const x of d.davka) x.sit.material = m
    this.mat?.dispose(); this.mat = m
  }
  async nastav(st: StavBitvy) {
    this.stred.set(...st.stanice.poloha)
    this.sekce = st.stanice.sekce.map((s) => ({ ...s, je: s.max ? s.trup / s.max : 0, cil: s.max ? s.trup / s.max : 0 }))
    if (!this.dily.length) await this.nahraj()
    this.prirad(); this.srovnej(st, true)
  }
  srovnej(st: StavBitvy, hned: boolean) {
    this.drzi = st.stanice.drzi; this.barvaCil.setHex(BARVA[this.drzi ?? 'nikdo']); if (hned) this.barva.copy(this.barvaCil)
    for (const s of this.sekce) { const z = st.stanice.sekce.find((x) => x.id === s.id); if (z) { s.cil = z.max ? z.trup / z.max : 0; if (hned) s.je = s.cil } }
  }
  nastavDrzitele(d: StranaPevnosti) { this.drzi = d; this.barvaCil.setHex(BARVA[d ?? 'nikdo']) }
  cilSekce(id: string, c: number) { const s = this.sekce.find((x) => x.id === id); if (s) s.cil = c }
  znicSekci(id: string) { const s = this.sekce.find((x) => x.id === id); if (s) s.je = s.cil = 0 }

  private async nahraj() {
    const urovne: Map<string, T.BufferGeometry>[] = []
    const index = await this.modely.nactiIndex(), lod = index.stanice?.lod ?? []
    const nahravac = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    for (const f of lod.slice(0, 2)) {
      try {
        const g = (await nahravac.loadAsync((import.meta.env?.BASE_URL ?? '/') + 'modely/' + f)).scene, m = new Map<string, T.BufferGeometry>()
        g.updateMatrixWorld(true)
        for (const uzel of g.children.length === 1 && g.children[0].children.length ? g.children[0].children : g.children) {
          const casti: T.BufferGeometry[] = []
          uzel.traverse((o) => { const q = o as T.Mesh; if (q.isMesh) casti.push(sjednot(q.geometry, q.matrixWorld, (q.material as T.MeshStandardMaterial).color)) })
          if (casti.length) m.set(uzel.name, casti.length === 1 ? casti[0] : mergeGeometries(casti)!)
        }
        if (m.size) urovne.push(m)
      } catch (e) { console.warn('stanice', f, e) }
    }
    if (!urovne.length) urovne.push(this.nahradni())
    const hrube = urovne[1] ?? urovne[0]
    for (const [jmeno, g] of urovne[0]) {
      g.computeBoundingBox()
      const d: Dil = { jmeno, davka: [new Davka(g, this.mat, 1), new Davka(hrube.get(jmeno) ?? g, this.mat, 1)], stin: new Davka(hrube.get(jmeno) ?? g, this.matStin, 1), stred: g.boundingBox!.getCenter(new T.Vector3()).multiplyScalar(PRUMER), sekce: -1 }
      this.skupina.add(d.davka[0].sit, d.davka[1].sit); this.stiny.scena.add(d.stin.sit); this.dily.push(d)
    }
  }
  private nahradni() {
    const m = new Map<string, T.BufferGeometry>(), K = 0x9aa3ab, D = 0x565f68
    const kus = (x: number, y: number, z: number, q: number) => zKusu([[q, q * 0.8, q, x, y, z, 0.7, K], [q * 0.6, q * 0.3, q * 1.3, x, y + q * 0.3, z, 0.6, D], [q * 0.7, q * 0.06, q * 1.02, x, y, z, 1, 0xffe2a8, 0.8]])
    const zaklad = [zKusu([[0.05, 0.05, 0.7, 0, 0, 0, 1, D], [0.7, 0.05, 0.05, 0, 0, 0, 1, D], [0.05, 0.7, 0.05, 0, 0, 0, 1, D]]), sjednot(new T.TorusGeometry(0.41, 0.022, 8, 48).rotateX(Math.PI / 2), undefined, new T.Color(K))]
    m.set('zaklad', mergeGeometries(zaklad.map((g) => (g.index ? g.toNonIndexed() : g)))!)
    m.set('jadro', kus(0, 0, 0, 0.22)); m.set('baterie-1', kus(0.41, 0, 0, 0.13)); m.set('baterie-2', kus(-0.41, 0, 0, 0.13)); m.set('dok-1', kus(0, -0.33, 0, 0.15)); m.set('reaktor-1', kus(0, 0, 0.33, 0.14)); m.set('stit', kus(0, 0.33, 0, 0.14))
    return m
  }
  /** Každý díl modelu patří nejbližší sekci stejného druhu. */
  private prirad() {
    for (const d of this.dily) {
      d.sekce = -1; let nej = Infinity
      this.sekce.forEach((s, i) => {
        if (!d.jmeno.startsWith(s.druh)) return
        const v = (s.poloha[0] - this.stred.x - d.stred.x) ** 2 + (s.poloha[1] - this.stred.y - d.stred.y) ** 2 + (s.poloha[2] - this.stred.z - d.stred.z) ** 2
        if (v < nej) { nej = v; d.sekce = i }
      })
    }
  }
  private dilSekce(i: number, blizko?: T.Vector3): Dil | null {
    let nej: Dil | null = null, m = Infinity
    for (const d of this.dily) if (d.sekce === i) { const v = blizko ? this.v.copy(d.stred).add(this.stred).distanceToSquared(blizko) : Math.random(); if (v < m) { m = v; nej = d } }
    return nej
  }
  /** Bod sekce (nebo celé stanice). false = takové id není stanice. */
  bod(id: string, ven: T.Vector3, blizko?: T.Vector3): boolean {
    if (id === 'stanice') { ven.copy(this.stred); return true }
    const i = this.sekce.findIndex((s) => s.id === id); if (i < 0) return false
    const d = this.dilSekce(i, blizko)
    if (d) ven.copy(d.stred).add(this.stred); else ven.set(...this.sekce[i].poloha)
    return true
  }
  velikostSekce(id: string) { return id.includes('jadro') ? 46 : 34 }

  snimek(kam: T.Camera, dt: number, cas: number, z: Zablesky) {
    this.barva.lerp(this.barvaCil, 1 - Math.exp(-dt * 1.5))
    const blizko = kam.position.distanceTo(this.stred) < 420 ? 0 : 1
    let vrak = this.sekce.length > 0
    for (const s of this.sekce) { s.je += (s.cil - s.je) * (1 - Math.exp(-dt * 0.8)); if (s.je > 0) vrak = false }
    this.sd.uStanice.value.copy(this.stred); this.sd.uStinP.value.w = this.skupina.visible ? this.polomer : 0
    for (const d of this.dily) for (const u of [0, 1, 2]) {
      const b = u === 2 ? d.stin : d.davka[u]; b.zacni()
      if (this.skupina.visible && (u === blizko || (u === 2 && this.stiny.zapnuto))) {
        const a = b.misto(), D = b.data, zd = d.sekce >= 0 ? this.sekce[d.sekce].je : vrak ? 0 : 1
        D.fill(0, a, a + 20)
        D[a] = this.stred.x; D[a + 1] = this.stred.y; D[a + 2] = this.stred.z; D[a + 3] = PRUMER; D[a + 7] = 1
        D[a + 8] = zd <= 0.001 ? 1 : (1 - zd) * 0.85; D[a + 9] = zd <= 0.001 ? 0.75 : (1 - zd) * 0.5; D[a + 11] = 0.37; D[a + 12] = 1; D[a + 14] = 13; D[a + 15] = 1
      }
      b.hotovo()
    }
    // požáry na poškozených sekcích
    this.hori -= dt
    if (this.hori <= 0 && dt > 0) {
      this.hori = 0.22
      const i = (Math.random() * this.sekce.length) | 0, s = this.sekce[i]
      if (s && s.je < 0.75 && Math.random() < 1 - s.je) {
        const d = this.dilSekce(i)
        if (d) { const q = this.v.copy(d.stred).add(this.stred), r = 3 + Math.random() * 7 * (1.2 - s.je); z.pridej(q.x + (Math.random() - 0.5) * 18, q.y + (Math.random() - 0.5) * 18, q.z + (Math.random() - 0.5) * 18, cas, 1.4 + Math.random(), r * 0.3, r, OHEN, 1, 0.85, 0.7, 0.9, 0, 3, 0) }
      }
    }
  }
  /** Majáky v barvě držitele, blikají dokola. */
  majaky(z: Cary, cas: number) {
    if (!this.skupina.visible) return
    const b = this.barva, n = this.dily.length
    for (let i = 0; i < n; i++) {
      const d = this.dily[i], s = d.sekce >= 0 ? this.sekce[d.sekce] : null
      if (!s || s.je <= 0.001) continue
      const p = this.v.copy(d.stred).multiplyScalar(1.14).add(this.stred), a = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(cas * 2.2 - i * 0.8), 6)
      z.pridej(p.x, p.y + 9, p.z, p.x, p.y + 9.1, p.z, 7.5, b.r, b.g, b.b, a)
    }
  }
  viditelna(a: boolean) { this.skupina.visible = a }
  znicit() { for (const d of this.dily) { d.davka[0].znicit(); d.davka[1].znicit(); d.stin.znicit() } this.mat.dispose() }
}
