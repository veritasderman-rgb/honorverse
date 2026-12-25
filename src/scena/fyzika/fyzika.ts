/**
 * Fyzika prostředí: spojuje tuhá tělesa se scénou. Jen obraz: lodě drží dráhu ze záznamu, náraz nebo tlaková vlna je
 * nejvýš rozhoupe kolem ní. Počítá pevným krokem, mezi kroky dopočítá volný let grafika.
 */
import * as T from 'three'
import type { Misto } from '../../jadro/typy'
import type { Flotila, SvazScena } from '../lode/flotila'
import { MAX_VLN, type Sdilene } from '../sdilene'
import type { Asteroidy } from '../svet/asteroidy'
import type { Dil, Stanice3D } from '../svet/stanice'
import { nahoda, nahodnySmer, nasej, otisk } from './nahoda'
import { Prekazka, Telesa, VOLNO, VRAK, type Naraz, type Prekazky } from './telesa'
import { Tvar } from './tvar'

/** úlomků, vraků, nejvýš bdělých těles */
export const TELES = [{ u: 390, v: 160, b: 0 }, { u: 900, v: 420, b: 130 }, { u: 2400, v: 900, b: 440 }] as const
const H = 1 / 30, NEJVIC_KROKU = 9
/** tíha k planetě (jednotky/s²): jen náznak, ale trosky opravdu padají */
const TIZE: Record<Misto, number> = { zeme: 0.30, mars: 0.16, jupiter: 0.34, saturn: 0.12 }
/** náhradní tvar trupu, než dojede model: poloviční šířka a výška v délkách lodi */
const TRUP: Record<string, [number, number]> = { stihaci: [0.26, 0.07], fregaty: [0.15, 0.09], torpedovci: [0.15, 0.08], krizniky: [0.12, 0.08], bitevni: [0.13, 0.10], transporty: [0.15, 0.11] }
export const LOD = 1, KAMEN = 2, DIL = 3

const tvary = new WeakMap<T.BufferGeometry, Tvar>()
/** Mřížka vzdáleností z geometrie; počítá se jednou. */
export function tvarZ(g: T.BufferGeometry, dilku = 28): Tvar | null {
  let t = tvary.get(g)
  if (!t) { const p = g.attributes.position; if (!p || p.count < 4) return null; t = new Tvar(p.array as Float32Array, (g.index?.array as Uint16Array) ?? null, dilku); tvary.set(g, t) }
  return t
}

interface Vlna { x: number; y: number; z: number; t0: number; trva: number; R: number; r0: number; S: number; celo: number }
type Otisk = { klic: string; t: ReturnType<Telesa['otisk']>; vraky: Flotila['vraky']; ulomky: unknown; dalsi: number }
/** Co fyzika potřebuje od boje: jiskry a nové úlomky. */
export interface Ohlas { naraz(n: Naraz, velikost: number): void; ulomek(lod: number, p: T.Vector3, v: T.Vector3, velikost: number, t: number, barvaZ: number, teplota: number): void }

const a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion()

export class Fyzika implements Prekazky {
  readonly telesa: Telesa
  private vlny: Vlna[] = []
  private t = 0; private pocatek = 0
  n = 0; K = new Float32Array(4 * 4096); private kdo = new Int32Array(4096); private typ = new Uint8Array(4096)
  private dily: { d: Dil; tvar: Tvar; o: T.Vector3; q: T.Quaternion; v: T.Vector3; b: number }[] = []
  private roztristit: { i: number; v: number; nx: number; ny: number; nz: number }[] = []
  private otisky: Otisk[] = []
  ohlas: Ohlas | null = null
  /** měření: ms posledního snímku */
  ms = 0
  private dalsiVrak = 0; private body = new Float32Array(0)
  /** rozpis času posledního snímku: vlny, překážky, tělesa */
  casy = [0, 0, 0]
  constructor(private sd: Sdilene, private fl: Flotila, private st: Stanice3D, private ast: Asteroidy, private kvalita: number) {
    const k = TELES[2]; this.telesa = new Telesa(k.u + k.v + 40, k.b); this.body = new Float32Array(this.telesa.kapacita * 4)
    this.telesa.onNaraz = (x) => this.naraz(x); this.nastavKvalitu(kvalita)
    fl.fyzika = this
  }
  nastavKvalitu(x: number) { this.kvalita = x; this.telesa.nejvyseBdi = TELES[x].b }
  misto(m: Misto, kPlanete: T.Vector3) {
    this.sd.uTize.value.copy(kPlanete).normalize().multiplyScalar(TIZE[m]); this.telesa.tize = this.sd.uTize.value.toArray()
  }
  /** Nová bitva. */
  smaz() { this.telesa.smaz(); this.vlny.length = 0; this.otisky.length = 0; this.roztristit.length = 0; this.dily = []; this.dalsiVrak = 0; for (const v of this.sd.uVlnyS.value) v.set(0, 0, 0, 0); this.st.veduDily = false; this.ast.klid() }
  /** Přeskočení nebo nové přehrání: vlny zmizí, tělesa zůstanou. */
  klid(cas: number) { this.vlny.length = 0; this.t = cas; for (const v of this.sd.uVlnyS.value) v.set(0, 0, 0, 0); this.ast.klid() }

  /** Stav trosek na začátku kola: poprvé se uloží, při opakovaném přehrání se vrátí. */
  zacatekKola(klic: string, cas: number, ulomky: { otisk(): unknown; vrat(o: unknown): void }) {
    this.t = this.pocatek = cas
    const o = this.otisky.find((x) => x.klic === klic)
    if (o) { this.telesa.vrat(o.t, cas); this.fl.vraky = o.vraky.slice(); for (const w of this.fl.vraky) w.t0 = cas - w.vek; ulomky.vrat(o.ulomky); this.dalsiVrak = o.dalsi }
    else {
      for (const w of this.fl.vraky) w.vek = cas - w.t0
      this.otisky.push({ klic, t: this.telesa.otisk(cas), vraky: this.fl.vraky.slice(), ulomky: ulomky.otisk(), dalsi: this.dalsiVrak }); if (this.otisky.length > 3) this.otisky.shift()
    }
    this.srovnejVraky(cas)
  }

  // ---- díly lodí ----
  /** Založí těleso kusu lodi; vrací jeho index. z0, z1 = rozsah kusu podél lodi v délkách. */
  novyVrak(s: SvazScena, tvar: Tvar | null, p: T.Vector3, v: T.Vector3, r: T.Quaternion, w: T.Vector3, z0: number, z1: number, t: number): number {
    const u = TELES[2].u, i = u + this.dalsiVrak; this.dalsiVrak = (this.dalsiVrak + 1) % TELES[this.kvalita].v
    const L = s.delka, n = TRUP[s.trida], hx = (tvar ? -tvar.x0 - 3 * tvar.h : n[0]) * L * 0.8, hy = (tvar ? tvar.ny * tvar.h / 2 - 3 * tvar.h : n[1]) * L * 0.8
    this.telesa.poloz(i, VRAK, p.x, p.y, p.z, v.x, v.y, v.z, r.x, r.y, r.z, r.w, w.x, w.y, w.z, Math.max(0.04 * L, hx), Math.max(0.03 * L, hy), Math.max(0.03 * L, (z1 - z0) * L * 0.5), t, 2200, 0.45)
    this.telesa.od[i] = t + 0.25
    return i
  }
  /** Vraky ve scéně drží krok s tělesy. */
  srovnejVraky(cas: number) {
    const e = this.telesa
    for (const w of this.fl.vraky) {
      const i = w.telo; if (i < 0 || e.stav[i] === VOLNO) continue
      const k = i * 3, j = i * 4; e.poloha(i, cas, w.p); w.v.set(e.V[k], e.V[k + 1], e.V[k + 2]); w.q.set(e.Q[j], e.Q[j + 1], e.Q[j + 2], e.Q[j + 3])
      const wl = Math.hypot(e.W[k], e.W[k + 1], e.W[k + 2]); if (wl > 1e-5) w.q.premultiply(q.setFromAxisAngle(a.set(e.W[k] / wl, e.W[k + 1] / wl, e.W[k + 2] / wl), wl * (cas - e.t0[i])))
    }
  }
  zahodVrak(i: number) { if (i >= 0) this.telesa.odeber(i) }

  // ---- tlakové vlny ----
  /** Výbuch v bodě p: S = rychlost, kterou dostane metrový kus ve vzdálenosti r0; vlna doběhne do R za `trva`. */
  vlna(p: T.Vector3, t0: number, trva: number, R: number, r0: number, S: number) {
    this.vlny.push({ x: p.x, y: p.y, z: p.z, t0, trva, R, r0, S, celo: 0 })
    // příliš mnoho vln najednou: zahodí se nejslabší
    if (this.vlny.length > 24) { let m = 0; this.vlny.forEach((w, i) => { const q = this.vlny[m]; if (w.S * w.R < q.S * q.R) m = i }); this.vlny.splice(m, 1) }
    // čtyři nejsilnější hýbou i prachem a kouřem v grafice
    const U = this.sd.uVlny.value, W = this.sd.uVlnyS.value; let k = 0, m = Infinity
    for (let i = 0; i < MAX_VLN; i++) { const v = W[i].z <= 0 || t0 > U[i].w + W[i].y + 14 ? -1 : W[i].z * Math.exp(-(t0 - U[i].w) * 0.15); if (v < m) { m = v; k = i } }
    const posun = Math.min(R * 0.4, S * 0.9); if (posun > m) { U[k].set(p.x, p.y, p.z, t0); W[k].set(R, trva, posun, 0) }
  }
  private krokVln(t: number) {
    const e = this.telesa, { fl, ast } = this, B = this.body
    // polohy všech těles stačí spočítat jednou za krok
    let nB = 0; for (let i = 0; i < e.kapacita; i++) { if (e.stav[i] === VOLNO) continue; e.poloha(i, t, a); const o = nB++ * 4; B[o] = a.x; B[o + 1] = a.y; B[o + 2] = a.z; B[o + 3] = i }
    for (let k = this.vlny.length - 1; k >= 0; k--) {
      const w = this.vlny[k], u = Math.min(1, Math.max(0, (t - w.t0) / w.trva)), c0 = w.celo, c1 = (w.celo = w.R * (1 - Math.pow(1 - u, 2.2)))
      if (c1 > c0) {
        const sila = (d: number) => w.S / (1 + (d / w.r0) ** 2)
        const c02 = c0 * c0, c12 = c1 * c1
        for (let o = 0; o < nB * 4; o += 4) {
          const dx = B[o] - w.x, dy = B[o + 1] - w.y, dz = B[o + 2] - w.z, d2 = dx * dx + dy * dy + dz * dz
          if (d2 < c02 || d2 >= c12 || d2 < 1e-6) continue
          const i = B[o + 3], d = Math.sqrt(d2)
          // tlak působí na plochu, zpomaluje ho hmotnost: zrychlení klesá s velikostí
          const dv = sila(d) / Math.max(0.6, e.R[i]); if (dv < 0.05) continue
          e.dotahni(i, t); const J = dv / e.M[i], R = e.R[i] * 0.35; nahodnySmer(b)
          e.impulz(i, dx / d * J, dy / d * J, dz / d * J, e.P[i * 3] + b.x * R, e.P[i * 3 + 1] + b.y * R, e.P[i * 3 + 2] + b.z * R)
        }
        ast.vlna(w.x, w.y, w.z, c0, c1, sila)
        for (const s of fl.svazy) {
          if (s.vid < 1 || !s.zivych) continue
          const D = Math.hypot(s.poloha.x - w.x, s.poloha.y - w.y, s.poloha.z - w.z); if (D - s.polomer * 1.7 - 40 > c1 || D + s.polomer * 1.7 + 40 < c0 || w.S * 4 / s.delka < 0.05) continue
          for (let j = s.start; j < s.start + s.n; j++) {
            if (!fl.zivy[j]) continue
            const dx = fl.P[j * 3] - w.x, dy = fl.P[j * 3 + 1] - w.y, dz = fl.P[j * 3 + 2] - w.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < c0 || d >= c1 || d < 1e-3) continue
            const dv = sila(d) * 4 / s.delka; if (dv < 0.04) continue
            nahodnySmer(b); const o = 1.7 * dv / s.delka
            fl.kopni(j, dx / d * dv, dy / d * dv, dz / d * dv, (dy * b.z - dz * b.y) / d * o, (dz * b.x - dx * b.z) / d * o, (dx * b.y - dy * b.x) / d * o)
          }
        }
      }
      if (u >= 1) this.vlny.splice(k, 1)
    }
  }

  // ---- překážky ----
  private pridejPrek(typ: number, kdo: number, x: number, y: number, z: number, r: number) {
    const i = this.n; if (i >= this.kdo.length) return; this.n++; const k = i * 4, K = this.K; K[k] = x; K[k + 1] = y; K[k + 2] = z; K[k + 3] = r; this.typ[i] = typ; this.kdo[i] = kdo
  }
  private sberPrekazky() {
    this.n = 0; const { fl, ast } = this
    for (const s of fl.svazy) { if (s.vid < 1 || !s.zivych) continue; const r = s.delka * 0.52; for (let j = s.start; j < s.start + s.n; j++) if (fl.zivy[j]) this.pridejPrek(LOD, j, fl.P[j * 3] + fl.K[j * 3], fl.P[j * 3 + 1] + fl.K[j * 3 + 1], fl.P[j * 3 + 2] + fl.K[j * 3 + 2], r) }
    for (let i = 0; i < ast.n; i++) this.pridejPrek(KAMEN, i, ast.P[i * 4], ast.P[i * 4 + 1], ast.P[i * 4 + 2], ast.P[i * 4 + 3] * 0.44)
    this.dily.forEach((x, i) => { if (x.b >= 0 && !x.d.jmeno.startsWith('zaklad')) return; a.set(...x.tvar.stred).multiplyScalar(this.st.prumer).applyQuaternion(x.q).add(x.o); this.pridejPrek(DIL, i, a.x, a.y, a.z, x.tvar.polomer * this.st.prumer) })
  }
  detail(i: number, p: Prekazka) {
    const kdo = this.kdo[i], K = this.K, { fl, ast } = this; p.druh = this.typ[i]; p.index = kdo
    p.x = K[i * 4]; p.y = K[i * 4 + 1]; p.z = K[i * 4 + 2]; p.tvar = null; p.pul = 0
    if (p.druh === LOD) {
      const s = fl.svazy[fl.svazLodi[kdo]], k = kdo * 4, n = TRUP[s.trida]; p.qx = fl.Q[k]; p.qy = fl.Q[k + 1]; p.qz = fl.Q[k + 2]; p.qw = fl.Q[k + 3]
      p.vx = fl.V[kdo * 3] + fl.KV[kdo * 3]; p.vy = fl.V[kdo * 3 + 1] + fl.KV[kdo * 3 + 1]; p.vz = fl.V[kdo * 3 + 2] + fl.KV[kdo * 3 + 2]
      p.tvar = fl.tvarLodi(s); p.m = s.delka; p.r = (n[0] + n[1]) * 0.5 * s.delka; p.pul = Math.max(0, s.delka * 0.48 - p.r); p.im = 1 / (4 * n[0] * n[1] * s.delka ** 3)
    } else if (p.druh === KAMEN) {
      p.r = K[i * 4 + 3]; p.qx = p.qy = p.qz = 0; p.qw = 1; p.vx = ast.V[kdo * 3]; p.vy = ast.V[kdo * 3 + 1]; p.vz = ast.V[kdo * 3 + 2]; p.im = 1 / (4.2 * p.r ** 3 * 2.5)
    } else {
      const d = this.dily[kdo]; p.x = d.o.x; p.y = d.o.y; p.z = d.o.z; p.qx = d.q.x; p.qy = d.q.y; p.qz = d.q.z; p.qw = d.q.w; p.vx = d.v.x; p.vy = d.v.y; p.vz = d.v.z; p.tvar = d.tvar; p.m = this.st.prumer; p.im = 0
    }
  }
  private pripravDily() {
    const st = this.st
    if (!st.skupina.visible || !st.polomer) { this.dily.length = 0; return }
    if (this.dily.length !== st.dily.length || (this.dily.length && this.dily[0].d !== st.dily[0])) {
      this.dily = []
      for (const d of st.dily) { const t = tvarZ(d.davka[1].sit.geometry, 26); if (t) this.dily.push({ d, tvar: t, o: new T.Vector3(), q: new T.Quaternion(), v: new T.Vector3(), b: -1 }) }
    }
    this.rozpad(st)
    for (const x of this.dily) { x.q.copy(x.d.rot).multiply(st.otoceni); x.o.copy(x.d.puv).applyQuaternion(x.q).multiplyScalar(-1).add(x.d.stred).add(x.d.posun).add(st.stred); if (st.rozpadla) x.v.copy(x.d.v); else x.v.set(0, 0, 0) }
  }

  /** Rozpadlá stanice: každý díl je těleso a sráží se s ostatními; nosná konstrukce letí jako překážka. */
  private rozpad(st: Stanice3D) {
    const e = this.telesa, od = TELES[2].u + TELES[2].v
    if (!st.rozpadla) { if (st.veduDily) { st.veduDily = false; for (const x of this.dily) if (x.b >= 0) { e.odeber(x.b); x.b = -1 } } return }
    if (st.veduDily) return
    st.veduDily = true
    this.dily.forEach((x, i) => {
      const d = x.d, zaklad = d.jmeno.startsWith('zaklad'); if (i >= 40) return
      x.b = od + i; a.copy(st.stred).add(d.stred).add(d.posun)
      e.poloz(x.b, VRAK, a.x, a.y, a.z, d.v.x, d.v.y, d.v.z, d.rot.x, d.rot.y, d.rot.z, d.rot.w, d.osa.x * d.toc, d.osa.y * d.toc, d.osa.z * d.toc, Math.max(1, d.pul.x * 0.6), Math.max(1, d.pul.y * 0.6), Math.max(1, d.pul.z * 0.6), this.t, 2400, 0.4)
      e.od[x.b] = zaklad ? Infinity : this.t + 0.9
    })
  }
  private srovnejDily(cas: number) {
    if (!this.st.veduDily) return
    const e = this.telesa
    for (const x of this.dily) {
      const i = x.b; if (i < 0 || e.stav[i] === VOLNO) continue
      const k = i * 3, j = i * 4; e.poloha(i, cas, a); x.d.posun.copy(a).sub(this.st.stred).sub(x.d.stred); x.d.v.set(e.V[k], e.V[k + 1], e.V[k + 2]); x.d.rot.set(e.Q[j], e.Q[j + 1], e.Q[j + 2], e.Q[j + 3])
      const wl = Math.hypot(e.W[k], e.W[k + 1], e.W[k + 2]); if (wl > 1e-6) x.d.rot.premultiply(q.setFromAxisAngle(a.set(e.W[k] / wl, e.W[k + 1] / wl, e.W[k + 2] / wl), wl * (cas - e.t0[i])))
    }
  }
  /** Během nahrávání postaví tvary trupů a dílů stanice, ať první náraz nezdrží snímek. */
  async priprav() {
    if (!TELES[this.kvalita].b) return
    this.pripravDily()
    for (const s of this.fl.svazy) { const t = performance.now(); this.fl.tvarLodi(s); if (performance.now() - t > 6) await new Promise((r) => setTimeout(r)) }
  }

  // ---- nárazy ----
  private naraz(n: Naraz) {
    const e = this.telesa, vel = e.R[n.teleso]
    if (n.p?.druh === LOD) {
      const j = n.p.index, s = this.fl.svazy[this.fl.svazLodi[j]], dv = n.J * n.p.im
      if (dv > 0.02) { a.set(n.x - n.p.x, n.y - n.p.y, n.z - n.p.z); const o = 6 * dv / (s.delka * s.delka); this.fl.kopni(j, -n.nx * dv, -n.ny * dv, -n.nz * dv, -(a.y * n.nz - a.z * n.ny) * o, -(a.z * n.nx - a.x * n.nz) * o, -(a.x * n.ny - a.y * n.nx) * o) }
      if (n.v > 5 && vel > 0.5) this.fl.zasahni(j, a.set(n.x, n.y, n.z), Math.min(0.9, n.v * vel * 0.03))
    } else if (n.p?.druh === KAMEN) { const dv = n.J * n.p.im; if (dv > 0.01) this.ast.kopni(n.p.index, -n.nx * dv, -n.ny * dv, -n.nz * dv, (n.nz - n.ny) * dv * 0.3, (n.nx - n.nz) * dv * 0.3, (n.ny - n.nx) * dv * 0.3) }
    if (n.v > 2.5) this.ohlas?.naraz(n, vel)
    if (n.v > 7 && vel > 0.45 && this.roztristit.length < 12) this.roztristit.push({ i: n.teleso, v: n.v, nx: n.nx, ny: n.ny, nz: n.nz })
    if (n.druhe >= 0 && n.v > 7 && e.R[n.druhe] > 0.45 && this.roztristit.length < 12) this.roztristit.push({ i: n.druhe, v: n.v, nx: -n.nx, ny: -n.ny, nz: -n.nz })
  }
  /** Prudce naražený kus se rozlomí: úlomky dědí rychlost povrchu, zbytek se zmenší. */
  private tristi(t: number) {
    const e = this.telesa
    for (const x of this.roztristit) {
      if (e.stav[x.i] === VOLNO || !this.ohlas) continue
      const k = x.i * 3, vrak = e.druh[x.i] === VRAK, R = e.R[x.i], n = vrak ? Math.min(5, 2 + (x.v * 0.15 | 0)) : 2 + (nahoda() * 2 | 0)
      for (let c = 0; c < n; c++) {
        nahodnySmer(b); a.set(e.P[k] - x.nx * R * 0.5 + b.x * R * 0.4, e.P[k + 1] - x.ny * R * 0.5 + b.y * R * 0.4, e.P[k + 2] - x.nz * R * 0.5 + b.z * R * 0.4)
        b.multiplyScalar(x.v * 0.25).add(c1.set(e.V[k] + x.nx * x.v * 0.3, e.V[k + 1] + x.ny * x.v * 0.3, e.V[k + 2] + x.nz * x.v * 0.3))
        this.ohlas.ulomek(vrak ? -1 : -1, a, b, vrak ? R * (0.03 + nahoda() * 0.08) : R * (0.25 + nahoda() * 0.3), t, x.i, Math.min(1900, 900 + x.v * 45))
      }
      if (!vrak) e.odeber(x.i)
    }
    this.roztristit.length = 0
  }

  /** Posune fyziku do času scény. */
  krok(cas: number, dt: number) {
    if (dt <= 0) return
    const z = performance.now(), C = this.casy; C[0] = C[1] = C[2] = 0
    if (cas - this.t > H * NEJVIC_KROKU || cas < this.t) this.t = Math.max(0, cas - H * Math.min(NEJVIC_KROKU, Math.ceil(dt / H)))
    while (this.t + H <= cas) {
      this.t += H; nasej(otisk('krok', Math.round((this.t - this.pocatek) / H)))
      const t0 = performance.now()
      if (this.vlny.length) this.krokVln(this.t)
      this.ast.krok(H, this.t); const t1 = performance.now(); let t2 = t1
      if (this.telesa.nejvyseBdi && (this.telesa.zije || this.st.rozpadla)) { this.pripravDily(); this.sberPrekazky(); t2 = performance.now(); this.telesa.krok(H, this.t, this); this.tristi(this.t) }
      C[0] += t1 - t0; C[1] += t2 - t1; C[2] += performance.now() - t2
    }
    this.srovnejVraky(cas); this.srovnejDily(cas)
    this.ms = performance.now() - z
  }
  mereni() { return { ms: this.ms, tel: this.telesa.zije, bdi: this.telesa.nBdi, prekazek: this.n, vln: this.vlny.length } }
}
const c1 = new T.Vector3()
