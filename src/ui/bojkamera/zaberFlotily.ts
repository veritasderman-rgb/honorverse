/**
 * Bojová kamera — celkový záběr velké bitvy: naše stěna pálí, salva letí a
 * nepřátelská stěna se brání. Lodě jsou zjednodušené modely po instancích
 * (jeden draw call na díl třídy). Výsledek salvy ještě nikdo nezná, proto se
 * ukazuje obrana a detonace, ne ztráty.
 */
import * as T from 'three'
import { FLOTILA, odpalLodi } from './casovani'
import { HVEZDA } from './efekty'
import { vyberLode, type Flotila } from './flotila'
import { BILA, hladce, mix, MODRA, PAPRSEK, TEPLA, V, type Jeviste, type Zaber } from './jeviste'
import type { Kulisa } from './kulisy'
import { materialKlinu } from './lode'
import { nahoda } from './materialy'
import { MODELY, zarStrany, type Zar } from './pravidla'
import type { LodVZaberu } from './salvy'
import { SHIP_CLASSES } from '../../data/defs'

/** zkrácená vzdálenost obou stěn */
const DALKA = 560
const RAKET = { telefon: 46, pocitac: 110 }

interface Clen { trida: string; zar: Zar; p: T.Vector3; kv: T.Quaternion; k: number; faze: number }
interface Raketa { odpal: number; dopad: number; krivka: T.CubicBezierCurve3; osud: 'cm' | 'pdlc' | 'hlavice'; cil: Clen; seed: number }

const STOPA: Record<Zar, T.Color> = {
  avalon: new T.Color(0x66e8ff), imperium: new T.Color(0xff8a4a), civil: new T.Color(0xffd890),
}

/** stěna: nejtěžší uprostřed, lehčí kolem dokola; příď všech stejným směrem */
function rozestav(lode: readonly LodVZaberu[], x: number, smer: number, delky: (trida: string) => number): Clen[] {
  const k0 = Math.max(...lode.map(l => delky(l.trida)))
  const q = nahoda(lode.length * 97 + Math.round(x))
  const mista: [number, number][] = []
  for (let r = -2; r <= 2; r++) for (let s = -4; s <= 4; s++) mista.push([r, s + (r % 2 ? 0.5 : 0)])
  mista.sort((a, b) => Math.hypot(a[0] * 1.5, a[1]) - Math.hypot(b[0] * 1.5, b[1]))
  return lode.map((l, i): Clen => {
    const [r, s] = mista[i % mista.length]
    const k = delky(l.trida)
    const kv = new T.Quaternion().setFromEuler(new T.Euler((q() - 0.5) * 0.08, Math.PI / 2 + smer * 0.18 + (q() - 0.5) * 0.12, 0))
    // lehké lodě stojí před stěnou jako clona
    return {
      trida: l.trida, zar: zarStrany(l.strana), kv, k, faze: q() * 6,
      p: V(x + smer * (k0 - k) * 26 + (q() - 0.5) * 12, r * 25 * k0 + (q() - 0.5) * 7, s * 44 * k0 + (q() - 0.5) * 9),
    }
  })
}

export class ZaberFlotily implements Zaber {
  readonly delka = FLOTILA.delka
  private nase: Clen[]
  private jejich: Clen[]
  private skupina = new T.Group()
  private kusy: { kulisa: Kulisa; clenove: Clen[] }[] = []
  private kliny: { mesh: T.InstancedMesh; clenove: Clen[] }[] = []
  private rakety: Raketa[] = []
  private strih = -1
  private k0: number
  private stred: number

  constructor(private j: Jeviste, f: Flotila, private klid: boolean) {
    const v = vyberLode(f, j.stropLodi)
    const delka = (trida: string): number => j.meritkoFlotily(MODELY[trida])
    this.nase = rozestav(v.nase, 0, 1, delka)
    this.jejich = rozestav(v.jejich, DALKA, -1, delka)
    this.k0 = Math.max(...this.nase.map(c => c.k))
    this.stred = this.nase.reduce((a, c) => a + c.p.z, 0) / this.nase.length
    j.scena.add(this.skupina)
    for (const strana of [this.nase, this.jejich]) {
      for (const trida of new Set(strana.map(c => c.trida))) {
        const clenove = strana.filter(c => c.trida === trida)
        const kulisa = j.lodeFlotily(MODELY[trida], clenove.length, clenove[0].zar)
        kulisa.kolik(clenove.length)
        this.skupina.add(kulisa.skupina)
        this.kusy.push({ kulisa, clenove })
      }
      this.kliny.push({ mesh: klinyStrany(strana), clenove: strana })
      this.skupina.add(this.kliny[this.kliny.length - 1].mesh)
    }
    this.naplanuj()
  }

  private naplanuj(): void {
    const q = nahoda(this.nase.length * 131 + this.jejich.length)
    const sachet = this.nase.map(c => SHIP_CLASSES[c.trida].tubesPerBroadside)
    const celkem = sachet.reduce((a, b) => a + b, 0)
    const strop = this.j.telefon ? RAKET.telefon : RAKET.pocitac
    // vlna jde podél stěny, ne podle velikosti lodí
    const poradi = [...this.nase.keys()].sort((a, b) => this.nase[a].p.z - this.nase[b].p.z)
    poradi.forEach((n, i) => {
      const c = this.nase[n]
      const kolik = Math.max(1, Math.round(sachet[n] * Math.min(1, strop / celkem)))
      for (let r = 0; r < kolik; r++) {
        const u = kolik > 1 ? r / (kolik - 1) - 0.5 : 0
        const cil = this.jejich[Math.floor(q() * this.jejich.length)]
        const a = c.p.clone().add(V(4 * c.k, (r % 3 - 1) * 0.8 * c.k, u * 17 * c.k))
        const x = q()
        const osud = x < 0.46 ? 'cm' : x < 0.78 ? 'pdlc' : 'hlavice'
        const odstup = osud === 'cm' ? 60 + q() * 90 : osud === 'pdlc' ? 26 + q() * 26 : 24 * Math.max(1, cil.k)
        const b = cil.p.clone().add(V(-odstup - 14 * cil.k, (q() - 0.5) * 20 * cil.k, (q() - 0.5) * 34 * cil.k))
        const odpal = odpalLodi(i, this.nase.length) + r * 0.018
        this.rakety.push({
          odpal, osud, cil, seed: this.rakety.length, dopad: FLOTILA.dopad + q() * 1.7 - (osud === 'cm' ? 0.35 : 0),
          krivka: new T.CubicBezierCurve3(a, a.clone().add(V(90, (q() - 0.3) * 26, u * 30)), b.clone().lerp(a, 0.35).add(V(0, (q() - 0.4) * 46, (q() - 0.5) * 46)), b),
        })
      }
    })
  }

  private kde(r: Raketa, t: number): T.Vector3 {
    const u = Math.min(1, Math.max(0, (t - r.odpal) / (r.dopad - r.odpal)))
    return r.krivka.getPoint(0.03 * Math.min(1, u / 0.04) + 0.97 * u ** 1.7)
  }

  snimek(t: number): void {
    const { j } = this
    if (!j.rucniKamera) this.vedKameru(t)
    const oko = j.kamera.position
    // lodě se jen nepatrně sunou, stěna drží tvar
    const m = new T.Matrix4()
    for (const { kulisa, clenove } of this.kusy) {
      clenove.forEach((c, i) => { kulisa.postav(i, this.kdeLod(c, t), c.kv, 1) })
      kulisa.hotovo()
    }
    for (const { mesh, clenove } of this.kliny) {
      clenove.forEach((c, i) => { mesh.setMatrixAt(i, m.compose(this.kdeLod(c, t), c.kv, V(c.k, c.k, c.k))) })
      mesh.instanceMatrix.needsUpdate = true
    }
    // poziční světla: loď v dálce musí být vidět i jako bod, barva říká čí je
    for (const strana of [this.nase, this.jejich]) for (const c of strana) {
      const p = this.kdeLod(c, t)
      const dal = p.distanceTo(oko)
      j.zare.pridej(p, Math.max(5 * c.k, dal * 0.012), STOPA[c.zar], 0.1 + 0.3 * hladce(160, 520, dal))
      const zad = V(-15.5 * c.k, 0, 0).applyQuaternion(c.kv).add(p)
      j.zare.pridej(zad, 2.6 * c.k, STOPA[c.zar], 0.42)
    }
    const barva = STOPA[this.nase[0].zar]
    const obrana = STOPA[this.jejich[0].zar]
    for (const r of this.rakety) this.raketa(r, t, oko, barva, obrana)
  }

  private kdeLod(c: Clen, t: number): T.Vector3 {
    return c.p.clone().add(V(0, this.klid ? 0 : Math.sin(t * 0.5 + c.faze) * 0.35, -t * 2.1))
  }

  private raketa(r: Raketa, t: number, oko: T.Vector3, barva: T.Color, obrana: T.Color): void {
    if (t < r.odpal) return
    const { j } = this
    const s = t - r.odpal
    if (s < 0.4 && r.seed % 2 === 0) {
      j.zare.pridej(r.krivka.v0, 2.4 + s * 5, TEPLA, (1 - s / 0.4) ** 2 * 0.55)
    }
    const po = t - r.dopad
    if (po < 0) {
      const body: T.Vector3[] = []
      const ocas = 0.34
      for (let i = 0; i <= 11; i++) {
        const ti = t - (i / 11) ** 1.2 * ocas
        if (ti < r.odpal) break
        body.push(this.kde(r, ti))
      }
      j.stuhy.pridej(body, oko, barva, u => 0.42 * (1 - u * 0.6), u => (1 - u) ** 1.6 * 1.1 * Math.min(1, s * 5))
      if (body.length > 0) j.zare.pridej(body[0], 1.5, barva, 0.8)
    }
    const c = this.kdeLod(r.cil, t)
    const p = this.kde(r, r.dopad)
    if (r.osud === 'cm' && po > -0.8 && po < 0.25) {
      // protiraketa letí naproti
      const u1 = Math.min(1, (po + 0.8) / 0.8)
      const body: T.Vector3[] = []
      for (let i = 0; i <= 7; i++) {
        const u = u1 - i / 7 * 0.22
        if (u < 0) break
        const b = c.clone().lerp(p, u)
        b.y += Math.sin(u * Math.PI) * 7
        body.push(b)
      }
      j.stuhy.pridej(body, oko, obrana, u => 0.3 * (1 - u * 0.5), u => (1 - u) * 1.1 * (po > 0 ? 1 - po / 0.25 : 1))
    }
    if (r.osud === 'pdlc' && po > -0.14 && po < 0.08) {
      const od = c.clone().add(V(-3 * r.cil.k, (r.seed % 3 - 1) * 1.5 * r.cil.k, (r.seed % 5 - 2) * 5 * r.cil.k))
      j.stuhy.pridej([od, p], oko, obrana, () => 0.26, () => 1.6)
    }
    if (po < 0) return
    if (r.osud === 'hlavice') {
      if (po < 0.6) {
        const u = po / 0.6
        j.zare.pridej(p, 11 * (0.6 + u), MODRA, (1 - u) ** 3 * 0.8)
        j.zare.pridej(p, 13, BILA, Math.max(0, 1 - po / 0.2) * 0.8, HVEZDA)
      }
      if (po < 0.4) for (let i = 0; i < 3; i++) {
        const kam = c.clone().add(V(-3 * r.cil.k, (i - 1) * 1.6 * r.cil.k, ((r.seed + i * 3) % 7 - 3) * 3.4 * r.cil.k))
        j.stuhy.pridej([p, kam], oko, PAPRSEK, () => 0.32, () => 1.9 * (1 - po / 0.4) ** 1.4)
        j.vybuch(kam, po - 0.04, 2.6 * r.cil.k, r.seed + i, 0.5)
      }
    } else if (r.seed % 3 !== 2 || !j.telefon) j.vybuch(p, po, (r.osud === 'cm' ? 3.6 : 4.4) + (r.seed % 5) * 0.4, r.seed, 0.5)
  }

  private vedKameru(t: number): void {
    const { j, k0 } = this
    const S = FLOTILA.strihy
    const strih = t < S[1] ? 0 : t < S[2] ? 1 : 2
    const cas = this.klid ? S[strih] + 1 : t
    const u = (cas - S[strih]) / ((S[strih + 1] ?? FLOTILA.delka) - S[strih])
    const uzky = Math.max(0, 1.5 - j.pomer)
    const od = 1 + uzky * 0.6
    const kam = j.kamera
    kam.fov = 38 + uzky * 14
    const poz = V()
    const hled = V()
    if (strih === 0) {
      // jeřáb zpoza naší stěny: lodě vpředu velké, protivník jako řada světel na obzoru
      const e = hladce(0, 1, u)
      poz.set(mix(-74, -66, e) * k0 * od, mix(17, 30, e) * k0, this.stred + mix(66, 46, e) * k0 * od)
      hled.set(mix(36, 66, e) * k0, mix(3, 5, e) * k0, this.stred + mix(0, -10, e) * k0)
    } else if (strih === 1) {
      const c = V()
      for (const r of this.rakety) c.add(this.kde(r, cas))
      c.divideScalar(this.rakety.length)
      poz.copy(c).add(V(mix(-74, -96, u) * od, mix(20, 27, u) * od, mix(40, 56, u) * od))
      hled.copy(c).lerp(V(DALKA, 0, 0), 0.55)
    } else {
      poz.set(DALKA - mix(118, 96, u) * k0 * od, mix(24, 17, u) * k0, mix(70, 58, u) * k0 * od)
      hled.set(DALKA - 12 * k0, 0, mix(4, -4, u) * k0)
    }
    kam.position.copy(poz)
    kam.lookAt(hled)
    kam.updateProjectionMatrix()
    kam.updateMatrixWorld()
    if (strih === this.strih) return
    this.strih = strih
    j.zrcadli(1)
    if (strih < 2) j.nasvit(V(0, 0, this.stred), V(-0.62, 0.72, 0.5), 6)
    else j.nasvit(V(DALKA, 0, 0), V(-0.72, 0.66, 0.5), 6)
  }

  zrus(): void {
    this.skupina.removeFromParent()
    for (const { kulisa } of this.kusy) kulisa.zrus()
    for (const { mesh } of this.kliny) { mesh.geometry.dispose(); (mesh.material as T.Material).dispose(); mesh.dispose() }
  }
}

/** klíny celé strany v jednom meshi; dvě roviny na loď */
function klinyStrany(clenove: readonly Clen[]): T.InstancedMesh {
  const g = new T.BufferGeometry()
  const pol: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (const s of [1, -1]) {
    const n = pol.length / 3
    const sklon = s * 0.11
    for (const [x, z, a, b] of [[-22, 15, 0, 0], [22, 15, 1, 0], [22, -15, 1, 1], [-22, -15, 0, 1]]) {
      pol.push(x * Math.cos(sklon), s * 10.5 + x * Math.sin(sklon), z)
      uv.push(a, b)
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pol, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  // z dálky se desítky průsvitných rovin sčítají, každá proto svítí jen slabě
  const m = new T.InstancedMesh(g, materialKlinu(clenove[0].zar, 0.42), clenove.length)
  m.frustumCulled = false
  return m
}
