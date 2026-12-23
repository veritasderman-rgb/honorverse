/**
 * Bojová kamera — záběry mimo salvu: loď se rozlomí, vzdá se, nebo dostane
 * těžký zásah. Každý je čistá funkce času nad jednou lodí uprostřed scény.
 */
import * as T from 'three'
import { KAPITULACE, TEZKY, ZNICENI } from './casovani'
import { HVEZDA, OHEN, VLNA } from './efekty'
import { BILA, hladce, mix, MODRA, PAPRSEK, TEPLA, V, type Jeviste, type Zaber } from './jeviste'
import { nastavKlin, type Lod3D } from './lode'
import { nahoda } from './materialy'
import { BEZ_POSKOZENI, horsi, type Poskozeni } from './poskozeni'
import { MODELY, zarStrany } from './pravidla'
import type { UdalostLodi } from './udalosti'

const DELKY = { zniceni: ZNICENI.delka, kapitulace: KAPITULACE.delka, tezkyZasah: TEZKY.delka }
/** okamžik, kdy se trup rozlomí */
const LOM = ZNICENI.lom
const TRISEK = 70

export class ZaberUdalosti implements Zaber {
  readonly delka: number
  private lod: Lod3D
  /** druhá půlka rozlomené lodi */
  private pulka: Lod3D | null = null
  private trisky: T.InstancedMesh | null = null
  private k: number
  /** bok, který to schytal: −1 levobok, 1 pravobok (osa z); odtud se i točí */
  private strana: number
  private faze = -1
  private strih = -1
  private seed: number
  private po: Poskozeni
  /** místa zásahů na boku */
  private body: T.Vector3[] = []
  private odkud: T.Vector3
  private lom: number

  constructor(private j: Jeviste, private u: UdalostLodi, private klid: boolean) {
    this.delka = DELKY[u.druh]
    const model = MODELY[u.lod.trida]
    const zar = zarStrany(u.lod.strana)
    this.seed = u.lod.id
    this.lod = j.obsad(0, model, zar)
    this.k = this.lod.meritko
    this.po = u.lod.poskozeni ?? BEZ_POSKOZENI
    const zSmeru = u.smer == null ? 0 : Math.sin(u.lod.kurz - u.smer)
    this.strana = Math.abs(zSmeru) > 0.2 ? (zSmeru > 0 ? -1 : 1) : this.po.bokL > this.po.bokP ? -1 : 1
    if (u.druh === 'zniceni') {
      // nic nevybuchne z celé lodi: zničená má roztrhaný bok, i kdyby ji dorazila jediná rána
      const bok = this.strana < 0 ? { bokL: 0.95 } : { bokP: 0.95 }
      this.po = horsi(this.po, { ...BEZ_POSKOZENI, ...bok, trup: 0.05, okna: 0.4 })
      this.pulka = j.obsad(1, model, zar)
      this.trisky = noveTrisky()
      j.scena.add(this.trisky)
    }
    const q = nahoda(this.seed * 97 + 11)
    this.lom = (q() - 0.4) * 7 * this.k
    const sachty = this.lod.uchyty[this.strana < 0 ? 'sachty-l' : 'sachty-p']
    const z = sachty[0]?.z ?? (this.strana < 0 ? this.lod.obal.min.z : this.lod.obal.max.z) * 0.85
    for (let i = 0; i < 6; i++) this.body.push(V((i / 5 - 0.5) * 17 * this.k + (q() - 0.5) * 3, (q() - 0.45) * 2.6 * this.k, z))
    this.odkud = V(7 * this.k, 5 * this.k, this.strana * 27 * this.k)
    for (const l of [this.lod, this.pulka]) if (l) this.srovnej(l)
    if (this.pulka) this.pulka.skupina.visible = false
    this.nastavFazi(0)
  }

  private srovnej(l: Lod3D): void {
    l.skupina.position.set(0, 0, 0)
    l.skupina.rotation.set(0, 0, 0)
    l.trup.rotation.x = 0
    l.skupina.updateMatrixWorld(true)
  }

  snimek(t: number): void {
    if (!this.j.rucniKamera) this.vedKameru(t)
    if (this.u.druh === 'zniceni') this.zniceni(t)
    else if (this.u.druh === 'kapitulace') this.kapitulace(t)
    else this.zasah(t)
  }

  /** stav lodi se překládá jen při změně fáze, ne každý snímek */
  private nastavFazi(f: number): void {
    if (f === this.faze) return
    this.faze = f
    const { j, lod } = this
    if (this.u.druh === 'zniceni') {
      const p = f === 0 ? this.u.pred : f === 1 ? { ...this.po, klin: 1, uzlyPrid: 0.6, uzlyZad: 0.5 }
        : { ...this.po, klin: 0, uzlyPrid: 0, uzlyZad: 0, okna: f === 2 ? 0.22 : 0, sachtyL: 0, sachtyP: 0, energieL: 0, energieP: 0 }
      for (const l of [lod, this.pulka!]) {
        j.stav(l, { ...p, klin: f < 2 ? Math.max(0.5, p.klin) : 0 }, this.seed)
        if (f >= 2) l.uniformy.pohon.value = f === 2 ? 0.25 : 0
      }
      this.pulka!.skupina.visible = f === 3
      if (f === 3) {
        lod.uniformy.lom.value.set(this.lom, 1, 1)
        this.pulka!.uniformy.lom.value.set(this.lom, -1, 1)
      } else for (const l of [lod, this.pulka!]) this.srovnej(l)
    } else if (this.u.druh === 'kapitulace') {
      const p = f === 0 ? { ...this.po, klin: Math.max(0.45, this.u.pred.klin) }
        : { ...this.po, klin: 0, sachtyL: 0, sachtyP: 0, energieL: 0, energieP: 0, uzlyPrid: 0, uzlyZad: 0, okna: this.po.okna * 0.55 }
      j.stav(lod, p, this.seed)
    } else j.stav(lod, f === 0 ? this.u.pred : this.po, this.seed)
    j.r.shadowMap.needsUpdate = true
  }

  // ---- zničení ----

  private zniceni(t: number): void {
    const { j, k, lod } = this
    this.nastavFazi(t < 0.55 ? 0 : t < 1.75 ? 1 : t < LOM ? 2 : 3)
    if (this.faze < 2) {
      // klín se před zhasnutím trhá
      const trha = this.faze === 0 ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(t * 23) * Math.sin(t * 9 + 1))
      nastavKlin(lod, trha * (1 - hladce(1.45, 1.75, t)), this.faze ? 0.5 : 1, this.faze ? 0.6 : 1)
    }
    if (this.faze < 3) { this.j.trysky(lod, 1 - hladce(1.5, 2, t)) }
    // poslední salva: tři hlavice, pak už jen výbuchy zevnitř
    for (const [i, od] of ZNICENI.hlavice.entries()) this.hlavice(t - od, i, 3)
    for (const [i, od] of ZNICENI.vybuchy.entries()) {
      const p = this.body[(i * 5 + 2) % 6]
      const s = t - od
      if (s < 0) continue
      const w = lod.trup.localToWorld(p.clone().add(V(0, i % 2 ? 1.2 * k : 0, 0)))
      j.vybuch(w, s, (2.4 + (i % 3) * 0.9) * k, i + 20)
      j.bleskni(w.clone().add(V(0, 2, this.strana * 3)), TEPLA, Math.exp(-s * 5) * 130)
    }
    if (this.trisky) this.trisky.visible = t > LOM
    if (t < LOM) { j.ohne(lod, t, 1.2); return }

    const s = t - LOM
    // půlky se rozcházejí a pomalu převracejí
    const kus = (1 - Math.exp(-s * 1.1)) * k
    for (const [l, z] of [[lod, 1], [this.pulka!, -1]] as const) {
      l.skupina.position.set(z * 3.4 * kus, z * 1.1 * kus, -this.strana * 1.2 * kus)
      l.skupina.rotation.set(z * 0.12 * s, z * 0.05 * s, z * 0.085 * s)
      l.uniformy.lom.value.z = Math.exp(-s * 0.32)
      l.skupina.updateMatrixWorld(true)
      j.ohne(l, t, Math.exp(-s * 0.35))
      // lom dohořívá
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.75 + i * 0.23) % 1
        const p = l.trup.localToWorld(V(this.lom + z * (0.4 + (i % 3) * 0.5) * k, (i - 2) * 0.9 * k, ((i * 3) % 5 - 2) * 0.9 * k))
        p.x -= z * u * 1.6 * k
        j.zare.pridej(p, (1.1 + u * 1.7) * k, BILA, 0.6 * Math.exp(-s * 0.45) * (1 - u), OHEN, 0.1 + u * 0.8)
      }
    }
    this.rozhazejTrisky(s)
    const p = V(this.lom, 0, 0)
    const jas = this.klid ? 0.35 : 1
    const u = Math.min(1, s / 1.6)
    j.zare.pridej(p, 32 * k, BILA, Math.max(0, 1 - s / 0.4) ** 2 * 0.6 * jas, HVEZDA)
    j.zare.pridej(p, 24 * k * (0.5 + u), TEPLA, (1 - u) ** 4 * 0.6 * jas)
    j.zare.pridej(p, (6 + u * 44) * k, MODRA, (1 - u) ** 2 * 0.5 * jas * Math.min(1, s * 3), VLNA, u)
    j.bleskni(p.clone().add(V(0, 4 * k, this.strana * 9 * k)), TEPLA, Math.exp(-s * 2.4) * 260 * jas)
    const q = nahoda(77)
    for (let i = 0; i < 15; i++) {
      const d = V((q() - 0.5) * 17, (q() - 0.5) * 7, (q() - 0.5) * 9).multiplyScalar((0.6 + u * 1.1) * k)
      const r = (2.6 + q() * 5) * (0.5 + u * 0.8) * k
      const stari = s / (1.3 + q() * 1.2)
      if (stari < 1) j.zare.pridej(d.add(p), r * 0.85, BILA, 0.34 * jas * Math.min(1, (1 - stari) * 3), OHEN, stari)
    }
  }

  private rozhazejTrisky(s: number): void {
    const q = nahoda(this.seed * 13 + 7)
    const m = new T.Matrix4()
    const kv = new T.Quaternion()
    const { k } = this
    for (let i = 0; i < TRISEK; i++) {
      const d = V((q() - 0.5) * 1.3, q() - 0.5, q() - 0.5).normalize()
      const rych = 2.5 + q() ** 2 * 11
      const p = d.multiplyScalar((1.5 + rych * (1 - Math.exp(-s * 0.7))) * k).add(V(this.lom, 0, 0))
      kv.setFromAxisAngle(V(q() - 0.5, q() - 0.5, q() - 0.5).normalize(), q() * 6 + s * (0.6 + q() * 2.5))
      const r = (0.14 + q() ** 3 * 0.55) * k
      m.compose(p, kv, V(r * (1 + q() * 1.6), r * 0.45, r * (0.5 + q() * 0.7)))
      this.trisky!.setMatrixAt(i, m)
    }
    this.trisky!.instanceMatrix.needsUpdate = true
  }

  /** detonace hlavice a svazek paprsků do boku */
  private hlavice(s: number, i: number, kolik: number): void {
    if (s < 0) return
    const { j, k } = this
    if (this.u.energie) { this.svazek(s, i); return }
    const od = this.odkud.clone().add(V((i - 1) * 13 * k, (i % 2) * 5 * k, 0))
    if (s < 0.7) {
      const u = s / 0.7
      j.zare.pridej(od, 7 * k * (0.6 + u), MODRA, (1 - u) ** 3 * 1.1)
      j.zare.pridej(od, 9 * k, BILA, Math.max(0, 1 - s / 0.22) * 1.1, HVEZDA)
      j.bleskni(od, MODRA, (1 - u) ** 3 * 420)
    }
    for (let n = 0; n < kolik; n++) {
      const c = this.body[(i * 2 + n) % 6]
      if (s < 0.4) j.stuhy.pridej([od, c], j.kamera.position, PAPRSEK, () => 0.2 * k, () => 2.6 * Math.min(1, s / 0.03) * (1 - s / 0.4) ** 1.4)
      j.vybuch(c, s - 0.03 - n * 0.05, (n % 2 ? 1.6 : 2.3) * k, i * 3 + n, 0.5)
    }
    j.bleskni(this.body[i % 6].clone().lerp(od, 0.12), TEPLA, Math.exp(-s * 3.2) * 90)
  }

  /** energetická rána: silný svazek z dálky, který po boku kousek popojede */
  private svazek(s: number, i: number): void {
    const { j, k } = this
    const c = this.body[(i * 2) % 6].clone().lerp(this.body[(i * 2 + 1) % 6], Math.min(1, s * 1.4) * 0.5)
    const od = this.odkud.clone().multiplyScalar(7).add(V((i - 1) * 20 * k, 0, 0))
    if (s < 0.55) {
      const jas = Math.min(1, s / 0.04) * (1 - s / 0.55) ** 0.6
      const barva = this.u.kdo && zarStrany(this.u.kdo.strana) === 'avalon' ? MODRA : TEPLA
      j.stuhy.pridej([c, od], j.kamera.position, barva, () => 0.34 * k, () => 2.2 * jas)
      j.zare.pridej(c, 2.4 * k, barva, jas * 0.8)
    }
    j.vybuch(c, s - 0.06, 2.6 * k, i * 3)
    j.bleskni(c.clone().lerp(od, 0.03), TEPLA, Math.exp(-s * 3.2) * 90)
  }

  // ---- kapitulace ----

  private kapitulace(t: number): void {
    const { j, k, lod } = this
    this.nastavFazi(t < 1.9 ? 0 : 1)
    if (this.faze === 0) {
      const skuba = t < 1.1 ? 1 : (1 - hladce(1.1, 1.9, t)) * (0.4 + 0.6 * Math.abs(Math.sin(t * 31)))
      nastavKlin(lod, skuba, this.po.uzlyZad, this.po.uzlyPrid)
      if (skuba < 0.05) lod.klin.visible = false
    }
    const pohon = 1 - hladce(1.9, 2.9, t)
    lod.uniformy.pohon.value = Math.max(0.06, pohon)
    j.trysky(lod, pohon)
    j.ohne(lod, t, 1 - 0.55 * hladce(2, 4, t))
    // bílá poziční světla: mezinárodní „nestřílejte"
    if (t < 2.4) return
    const o = lod.obal
    const sviti = this.klid ? 0.8 : Math.max(0, Math.sin((t - 2.4) * 5.2)) ** 2
    for (const p of [V(o.max.x - 0.6, 0.4, 0), V(o.min.x + 1, o.max.y * 0.3, 0), V(-2 * k, o.max.y * 0.72, 0)]) {
      const w = lod.trup.localToWorld(p)
      j.zare.pridej(w, 2.6 * k, BILA, sviti * 0.9)
      j.zare.pridej(w, 5 * k, BILA, sviti * 0.45, HVEZDA)
    }
  }

  // ---- těžký zásah ----

  private zasah(t: number): void {
    const { j, k, lod } = this
    this.nastavFazi(t < 0.75 ? 0 : 1)
    j.trysky(lod, 1)
    for (const [i, od] of TEZKY.hlavice.entries()) this.hlavice(t - od, i, 4)
    for (const [i, od] of TEZKY.vybuchy.entries()) j.vybuch(this.body[(i * 2 + 1) % 6], t - od, (1.6 + i * 0.4) * k, 40 + i)
    if (this.faze === 1) j.ohne(lod, t, 1.15)
    if (!this.klid && t > 0.7) {
      const a = Math.exp(-(t - 0.7) * 2.6) * 0.5 * k
      j.kamera.position.y += Math.sin(t * 71) * a
      j.kamera.position.x += Math.sin(t * 57 + 1) * a
      j.kamera.updateMatrixWorld()
    }
  }

  // ---- kamera ----

  private vedKameru(t: number): void {
    const { j, k } = this
    const l = this.strana
    const kam = j.kamera
    const zn = this.u.druh === 'zniceni'
    const strih = zn && t >= 1.25 ? 1 : 0
    const cas = this.klid ? (strih ? 3.4 : 0.9) : t
    const uzky = Math.max(0, 1.5 - j.pomer)
    kam.fov = 34 + uzky * 16
    const od = 1 + uzky * 0.7
    const poz = V()
    const hled = V()
    if (zn && strih === 0) {
      const u = cas / 1.25
      poz.set(mix(21, 17, u), mix(6.5, 5.5, u), mix(27, 24, u) * l)
      hled.set(mix(1.5, 0, u), 0.5, 0)
    } else if (zn) {
      const u = hladce(1.25, this.delka, cas)
      poz.set(mix(-19, -29, u), mix(9, 14, u), mix(39, 50, u) * l)
      hled.set(mix(-1, 0.5, u), 0, 0)
    } else if (this.u.druh === 'kapitulace') {
      const u = hladce(0, this.delka, cas)
      poz.set(mix(33, 21, u), mix(10, 7, u), mix(29, 36, u) * l)
      hled.set(mix(2, 0, u), 1, 0)
    } else {
      const u = 1 - (1 - cas / this.delka) ** 2
      poz.set(mix(12, 19, u), mix(5.5, 8.5, u), mix(23, 34, u) * l)
      hled.set(mix(-2, 0, u), 0.4, 0)
    }
    kam.position.copy(poz.multiplyScalar(od * k))
    kam.lookAt(hled.multiplyScalar(k))
    kam.updateProjectionMatrix()
    kam.updateMatrixWorld()
    if (strih === this.strih) return
    this.strih = strih
    j.zrcadli(l)
    j.nasvit(V(), strih ? V(-0.7, 0.75, 0.5 * l) : V(0.45, 0.68, 0.7 * l), k)
  }

  zrus(): void {
    this.trisky?.removeFromParent()
    this.trisky?.geometry.dispose()
    ;(this.trisky?.material as T.Material | undefined)?.dispose()
    this.trisky?.dispose()
    this.trisky = null
  }
}

function noveTrisky(): T.InstancedMesh {
  const m = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: 0x3a3a3c, metalness: 0.7, roughness: 0.55, flatShading: true }), TRISEK,
  )
  m.frustumCulled = false
  m.visible = false
  return m
}
