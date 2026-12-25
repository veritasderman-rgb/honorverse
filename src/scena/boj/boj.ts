/** Převádí události záznamu na paprsky, torpéda, výbuchy a vraky mezi skutečnými loděmi. */
import * as T from 'three'
import type { Udalost } from '../../jadro/typy'
import { BARVA, MAX_SVETEL, SVETEL, type Sdilene } from '../sdilene'
import type { Flotila, SvazScena } from '../lode/flotila'
import type { Stanice3D } from '../svet/stanice'
import { Strely, Torpeda } from './cary'
import { DISK, HVEZDA, JISKRA, OHEN, Ulomky, VLNA, Zablesky, ZARE } from './zablesky'

type Kval = 0 | 1 | 2
const KAPACITA = [{ strel: 260, torped: 160, zablesku: 900, ulomku: 380, dilku: 7 }, { strel: 700, torped: 340, zablesku: 1900, ulomku: 900, dilku: 9 }, { strel: 1700, torped: 620, zablesku: 4200, ulomku: 2200, dilku: 12 }]
/** nejvýš střel za sekundu a na jednu salvu */
const TOK = [45, 110, 230], SALVA = [7, 16, 32]
const MODRY = new T.Color(0.15, 0.48, 1.0), RUDY = new T.Color(1.0, 0.22, 0.07), ZLATY = new T.Color(1, 0.72, 0.36)
const barvaStrany = (s: string) => (s === 'hrac' ? MODRY : s === 'souper' ? RUDY : ZLATY)

const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3(), g = new T.Vector3(), k0 = new T.Vector3()
const nah = (x: number) => (Math.random() - 0.5) * 2 * x
const nahSmer = (v: T.Vector3) => { const u = Math.random() * 6.283, y = nah(1), q = Math.sqrt(1 - y * y); return v.set(Math.cos(u) * q, y, Math.sin(u) * q) }

interface Blesk { p: T.Vector3; t0: number; trva: number; sila: number; dosah: number; r: number; g: number; b: number; ted: number }

export class Boj {
  readonly skupina = new T.Group()
  strely!: Strely; torpeda!: Torpeda; zablesky!: Zablesky; ulomky!: Ulomky
  /** otřes kamery 0..1, ubývá sám */
  otres = 0; otresKde = new T.Vector3()
  private blesky: Blesk[] = []
  /** tlakové vlny, které v obraze lámou světlo */
  vlny: { p: T.Vector3; t0: number; trva: number; r: number; sila: number }[] = []
  private fronta: { t: number; f: () => void }[] = []
  private zasobnik = 0
  private kap = KAPACITA[2]
  rychlost = 1
  constructor(private sd: Sdilene, private fl: Flotila, private st: Stanice3D, private sum: T.Texture, private kvalita: Kval) { this.postav(kvalita) }

  private postav(q: Kval) {
    this.kvalita = q; this.kap = KAPACITA[q]
    this.strely = new Strely(this.sd, this.kap.strel); this.torpeda = new Torpeda(this.sd, this.kap.torped, this.kap.dilku)
    this.zablesky = new Zablesky(this.sd, this.kap.zablesku, this.sum); this.ulomky = new Ulomky(this.sd, this.kap.ulomku)
    this.skupina.add(this.strely.sit, this.torpeda.sit, this.zablesky.sit, this.ulomky.sit)
  }
  nastavKvalitu(q: Kval) { this.kvalita = q }

  smaz(iUlomky = true) {
    this.strely.z.smaz(); this.torpeda.z.smaz(); this.zablesky.z.smaz(); if (iUlomky) this.ulomky.smaz()
    this.blesky.length = 0; this.vlny.length = 0; this.fronta.length = 0; this.otres = 0; this.fl.umira.fill(0)
  }

  krok(cas: number, dt: number) {
    this.zasobnik = Math.min(TOK[this.kvalita] * 0.6, this.zasobnik + dt * TOK[this.kvalita])
    if (this.fronta.length) {
      for (let i = 0; i < this.fronta.length; i++) if (this.fronta[i].t <= cas) { const f = this.fronta[i].f; this.fronta[i] = this.fronta[this.fronta.length - 1]; this.fronta.pop(); i--; f() }
    }
    this.otres = Math.max(0, this.otres - dt * 1.1)
    this.strely.snimek(cas); this.torpeda.snimek(cas); this.zablesky.snimek(cas); this.ulomky.snimek()
    // nejsilnější světla boje do uniformů
    for (let i = this.blesky.length - 1; i >= 0; i--) if (cas > this.blesky[i].t0 + this.blesky[i].trva) { this.blesky[i] = this.blesky[this.blesky.length - 1]; this.blesky.pop() }
    const n = SVETEL[this.kvalita]
    for (const x of this.blesky) {
      const u = (cas - x.t0) / x.trva
      x.ted = u < 0 ? 0 : x.sila * Math.min(1, u * 14 + 0.3) * Math.pow(1 - u, 1.8) * (0.88 + 0.12 * Math.sin(cas * 51 + x.t0 * 9))
    }
    if (this.blesky.length > n) this.blesky.sort((x, y) => y.ted * y.dosah - x.ted * x.dosah)
    for (let i = 0; i < MAX_SVETEL; i++) {
      const x = i < n ? this.blesky[i] : undefined, v = this.sd.uSvB.value[i]
      if (!x) { v.set(0, 0, 0); continue }
      this.sd.uSv.value[i].set(x.p.x, x.p.y, x.p.z, x.dosah); v.set(x.r * x.ted, x.g * x.ted, x.b * x.ted)
    }
    for (let i = this.vlny.length - 1; i >= 0; i--) if (cas > this.vlny[i].t0 + this.vlny[i].trva) this.vlny.splice(i, 1)
  }
  /** Světlo: síla v násobcích slunce (to má asi 4), dosah = vzdálenost, kde klesne na osminu. */
  private blesk(p: T.Vector3, t0: number, trva: number, sila: number, dosah: number, r = 1, g_ = 0.5, b_ = 0.19) {
    if (this.blesky.length < 90) this.blesky.push({ p: p.clone(), t0, trva, sila, dosah, r, g: g_, b: b_, ted: 0 })
  }
  private za(t: number, f: () => void) { this.fronta.push({ t, f }) }

  /** t = čas v záznamu (kvůli předpovědi, kde cíl bude), cas = čas scény. */
  udalost(u: Udalost, t: number, cas: number, ozveny = true) {
    switch (u.typ) {
      case 'palba': return this.palba(u, t, cas)
      case 'ztrata': { const s = this.fl.podle.get(u.svaz); if (s) this.ztrata(s, u.lod, cas); return }
      case 'podelna': return this.podelna(u.od, u.na, cas)
      case 'vlajkova': { const s = this.fl.podle.get(u.svaz); if (s) { this.velkyKonec(k0.copy(s.poloha), s, cas + 0.6) } return }
      case 'posily': { const s = this.fl.podle.get(u.svaz); if (s && s.vidCil === 0) this.prilet(s, cas); return }
      case 'stanice': {
        const p = this.st.stred, q = barvaStrany(u.drzi ?? 'nikdo')
        this.zablesky.pridej(p.x, p.y, p.z, cas, 2.6, 10, this.st.polomer * 3.2, DISK, q.r, q.g, q.b, 1.1, 0, 1, 0)
        this.zablesky.pridej(p.x, p.y, p.z, cas, 1.2, this.st.polomer * 0.4, this.st.polomer * 1.6, ZARE, q.r, q.g, q.b, 0.7)
        return
      }
      case 'sekce': return this.zanikSekce(u.sekce, cas)
      case 'zlom': {
        const s = this.fl.podle.get(u.svaz)
        if (s && ozveny) { const q = barvaStrany(s.strana); this.zablesky.pridej(s.poloha.x, s.poloha.y, s.poloha.z, cas, 1.8, s.polomer * 0.5, s.polomer * 2.1, DISK, q.r, q.g * 0.8, q.b * 0.7, 0.5, 0, 1, 0) }
        return
      }
      case 'zasah': {
        const s = this.fl.podle.get(u.svaz)
        if (s && ozveny && s.vid > 0) this.zablesky.pridej(s.poloha.x, s.poloha.y, s.poloha.z, cas, 1.1, s.polomer * 0.3, s.polomer * 1.5, DISK, 0.6, 0.85, 1, 0.35, s.osaZ.x, s.osaZ.y, s.osaZ.z)
      }
    }
  }

  /** Bod výstřelu: živá loď svazu na straně k cíli, nebo sekce stanice. */
  private odkud(id: string, kam: T.Vector3, ven: T.Vector3): SvazScena | 'stanice' | null {
    const s = this.fl.podle.get(id)
    if (s) {
      d.copy(kam).sub(s.poloha).normalize()
      const j = this.fl.vyber(s, d, 2)
      if (j < 0) return null
      this.fl.poloha(j, ven); this.fl.pridFwd(j, e); ven.addScaledVector(e, s.delka * 0.4)
      return s
    }
    if (this.st.bod(id, ven, kam)) return 'stanice'
    return null
  }
  private stredCile(id: string, ven: T.Vector3): number {
    const s = this.fl.podle.get(id)
    if (s) { ven.copy(s.poloha); return s.polomer }
    return this.st.bod(id, ven) ? 20 : -1
  }

  private palba(u: Extract<Udalost, { typ: 'palba' }>, t: number, cas: number) {
    const cil = this.fl.podle.get(u.na), rCile = this.stredCile(u.na, c)
    if (rCile < 0) return
    const strelec = this.fl.podle.get(u.od), tr = strelec?.trida, kdo = strelec?.strana ?? this.st.drzi ?? 'nikdo', q = barvaStrany(kdo)
    if (strelec && (strelec.vid <= 0 || strelec.zivych === 0)) return
    if (strelec && cil && tr === 'stihaci') { strelec.najezdNa = cil; strelec.najezdDo = cas + 3.5 }
    const chci = Math.min(u.pocet, SALVA[this.kvalita]), n = Math.max(1, Math.round(chci * Math.min(1, this.zasobnik / (TOK[this.kvalita] * 0.3))))
    this.zasobnik = Math.max(0, this.zasobnik - n)
    const zp = 0.5 + 0.5 * this.rychlost     // při zrychlení trvají jevy déle v čase scény, ať jsou vidět
    const podilSestrel = u.pocet > 0 ? Math.min(1, u.sestreleno / u.pocet) : 0
    for (let i = 0; i < n; i++) {
      if (!this.odkud(u.od, c, a)) return
      const t0 = cas + Math.random() * (u.zbran === 'torpedo' ? 1.1 : 1.5), tref = Math.random() < Math.max(0.12, u.zasah)
      let loc = -1, L = 14
      if (cil) {
        d.copy(a).sub(cil.poloha).normalize(); loc = this.fl.vyber(cil, d, 3)
        if (loc < 0) return
        this.fl.poloha(loc, b); L = cil.delka
        const dopad = (u.zbran === 'torpedo' ? u.let : 0.15) + (t0 - cas)
        this.fl.polohaV(cil, t + dopad, g).sub(cil.poloha); if (cil.snimky) b.add(g)
        b.x += nah(L * 0.16); b.y += nah(L * 0.08); b.z += nah(L * 0.16)
      } else { this.st.bod(u.na, b, a); b.x += nah(6); b.y += nah(5); b.z += nah(6) }

      if (u.zbran === 'torpedo') { this.torpedo(q, t0, Math.max(0.6, u.let), Math.random() < podilSestrel, tref, loc, L, cil ?? null, strelec?.delka ?? 9); continue }
      if (u.zbran === 'delo') {
        const vzd = a.distanceTo(b); if (vzd > 190 && strelec) { a.lerp(b, 1 - 150 / vzd) }
        const tr_ = Math.max(0.12, a.distanceTo(b) / 420) * zp
        if (!tref) { nahSmer(e); b.addScaledVector(e, L * 1.2) }
        for (let k = 0; k < 2; k++) this.strely.pridej(a, b, t0 + k * 0.09, tr_, 0.42, q, 1.0, 1, 16)
        if (tref) this.zablesky.pridej(b.x, b.y, b.z, t0 + tr_ * 0.9, 0.22 * zp, L * 0.1, L * 0.34, ZARE, 1, 0.75, 0.4, 0.9)
        continue
      }
      if (u.zbran === 'flak') {
        const tr_ = Math.max(0.1, a.distanceTo(b) / 700) * zp
        this.strely.pridej(a, b, t0, tr_, 0.4, q, 0.75, 1, 22)
        for (let k = 0; k < 2; k++) this.zablesky.pridej(b.x + nah(9), b.y + nah(9), b.z + nah(9), t0 + tr_ + k * 0.08, (0.2 + Math.random() * 0.18) * zp, 0.8, 3.2, ZARE, 1, 0.82, 0.5, 0.8)
        continue
      }
      // paprsek
      const velka = tr === 'bitevni' || !strelec, sirka = velka ? 1.15 : 0.5, trva = (velka ? 0.7 : 0.48) * zp
      if (!tref) { d.copy(b).sub(a).normalize(); nahSmer(e); b.addScaledVector(e, L * (0.9 + Math.random())).addScaledVector(d, 60 + Math.random() * 140) }
      this.strely.pridej(a, b, t0, trva, sirka, q, velka ? 1.05 : 0.8, 0)
      if (velka) { // souběžný svazek
        nahSmer(e).multiplyScalar(1.6); g.copy(a).add(e); e.multiplyScalar(0.7).add(b)
        this.strely.pridej(g, e, t0 + 0.05, trva, sirka * 0.6, q, 0.8, 0)
        this.zablesky.pridej(a.x, a.y, a.z, t0, 0.3 * zp, 1.5, 5, ZARE, q.r, q.g, q.b, 0.8)
        this.blesk(a, t0, 0.5 * zp, 8, 15, q.r, q.g, q.b)
      }
      if (tref) {
        const r = velka ? 7 : 3.4
        this.zablesky.pridej(b.x, b.y, b.z, t0 + 0.05, 0.36 * zp, r * 0.5, r * 1.5, ZARE, 1, 0.66, 0.34, 0.85)
        if (velka || Math.random() < 0.3) this.jiskry(b, t0 + 0.05, velka ? 5 : 2, velka ? 26 : 14, 0.16)
        if (loc >= 0) this.fl.zasahni(loc, b, velka ? 1.5 : 1.0)
        if (velka || Math.random() < 0.35) this.blesk(b, t0, (velka ? 0.6 : 0.4) * zp, velka ? 11 : 6, velka ? 17 : 9)
      }
    }
  }

  private torpedo(q: T.Color, t0: number, let_: number, sestrel: boolean, tref: boolean, lod: number, L: number, cil: SvazScena | null, delka: number) {
    const vzd = a.distanceTo(b)
    d.copy(b).sub(a).normalize(); nahSmer(e); e.addScaledVector(d, -e.dot(d)).normalize(); e.y *= 1.35
    e.multiplyScalar(vzd * (0.07 + Math.random() * 0.17))
    const konec = sestrel ? 0.5 + Math.random() * 0.42 : 1
    if (!tref && !sestrel) { b.addScaledVector(d, 40 + Math.random() * 60); nahSmer(g); b.addScaledVector(g, L * 1.4) }
    this.torpeda.pridej(a, b, e, t0, let_, delka * 0.055, q, konec)
    this.zablesky.pridej(a.x, a.y, a.z, t0, 0.35, 1, delka * 0.55, ZARE, q.r, q.g, q.b, 0.7)
    const kdy = t0 + Torpeda.casNa(konec) * let_
    Torpeda.bod(a, b, e, konec, g)
    if (sestrel) {
      this.zablesky.pridej(g.x, g.y, g.z, kdy, 0.45, 1.2, 5.5, OHEN, 1, 0.9, 0.7, 1.1); this.zablesky.pridej(g.x, g.y, g.z, kdy, 0.25, 2, 6, ZARE, 1, 0.8, 0.5, 0.8)
      if (cil) { // obrana cíle do něj pálí
        const j = this.fl.vyber(cil, undefined, 1)
        if (j >= 0) { const p = g.clone(), s = cil; this.za(kdy - 0.35, () => { if (this.fl.zivy[j]) for (let k = 0; k < 2; k++) this.strely.pridej(this.fl.poloha(j, k0), p, kdy - 0.3 + k * 0.1, 0.22, 0.4, barvaStrany(s.strana), 0.8, 1, 20) }) }
      }
    } else if (tref) {
      const r = Math.max(4.5, L * 0.34)
      this.zablesky.pridej(g.x, g.y, g.z, kdy, 0.75, r * 0.4, r * 1.15, OHEN, 1, 0.95, 0.85, 1.25)
      this.zablesky.pridej(g.x, g.y, g.z, kdy, 0.3, r * 0.6, r * 2, ZARE, 1, 0.75, 0.42, 0.95)
      this.jiskry(g, kdy, 4, 30, 0.2)
      const p = g.clone()
      this.za(kdy, () => { if (lod >= 0) this.fl.zasahni(lod, p, 1.6); this.blesk(p, kdy, 0.7, 12, 24) })
    }
  }

  private jiskry(p: T.Vector3, t0: number, n: number, v: number, w: number) {
    n = Math.ceil(n * [0.35, 0.65, 1][this.kvalita])
    for (let i = 0; i < n; i++) { nahSmer(e).multiplyScalar(v * (0.4 + Math.random())); this.zablesky.pridej(p.x, p.y, p.z, t0, 0.5 + Math.random() * 0.7, w, 0.09, JISKRA, 1, 0.55, 0.2, 1.3, e.x, e.y, e.z) }
  }

  /** Střela podél řady: paprsek projde celým svazem a cestou škrtá o lodě. */
  private podelna(od: string, na: string, cas: number) {
    const s = this.fl.podle.get(na); if (!s) return
    const q = barvaStrany(this.fl.podle.get(od)?.strana ?? this.st.drzi ?? 'nikdo'), n = [2, 3, 5][this.kvalita]
    for (let i = 0; i < n; i++) {
      if (!this.odkud(od, s.poloha, a)) return
      const j = this.fl.vyber(s); if (j < 0) return
      this.fl.poloha(j, b); d.copy(b).sub(a); const vzd = d.length(); d.divideScalar(vzd); b.addScaledVector(d, s.polomer * 1.3)
      const t0 = cas + i * 0.16; this.strely.pridej(a, b, t0, 0.75, 1.0, q, 1.1, 0)
      for (let k = 0; k < 5; k++) { g.copy(a).addScaledVector(d, vzd + s.polomer * (k / 2.2 - 0.9)); this.zablesky.pridej(g.x + nah(3), g.y + nah(3), g.z + nah(3), t0 + k * 0.05, 0.4, 2, 8, ZARE, 1, 0.7, 0.4, 0.9) }
    }
  }

  private ohen(p: T.Vector3, t0: number, trva: number, r: number, v: T.Vector3, sila = 1.2) { this.zablesky.pridej(p.x, p.y, p.z, t0, trva, r * 0.35, r, OHEN, 1, 0.95, 0.88, sila, v.x, v.y, v.z) }

  private ztrata(s: SvazScena, i: number, cas: number) {
    const j = s.start + i
    if (i < 0 || i >= s.n || !this.fl.zivy[j]) return
    const L = s.delka, p = this.fl.poloha(j, new T.Vector3()), v = this.fl.rychlostLodi(j, new T.Vector3()).multiplyScalar(0.6)
    const q = this.kvalita
    if (this.fl.umira[j]) return
    if (s.trida === 'bitevni') return this.smrtBitevni(s, i, cas)
    if (s.trida === 'krizniky') {
      const f = this.fl.pridFwd(j, new T.Vector3())
      for (let k = 0; k < 3; k++) { c.copy(p).addScaledVector(f, nah(L * 0.4)); this.ohen(c, cas + k * 0.13, 0.7, L * 0.26, v); this.zablesky.pridej(c.x, c.y, c.z, cas + k * 0.13, 0.25, L * 0.15, L * 0.6, ZARE, 1, 0.75, 0.4, 1, v.x, v.y, v.z) }
      this.fl.zar[j] = 1.9; this.fl.umira[j] = 1
      this.za(cas + 0.42, () => {
        if (!this.fl.zivy[j]) return
        this.fl.poloha(j, p); this.fl.znic(s, i, cas, true); this.vybuch(p, v, L, cas + 0.42, j, 1)
      })
      return
    }
    const maly = s.trida === 'stihaci'
    this.fl.znic(s, i, cas, !maly && q > 0)
    this.zablesky.pridej(p.x, p.y, p.z, cas, 0.3, L * 0.3, L * (maly ? 1.5 : 1.7), ZARE, 1, 0.78, 0.45, 1.05, v.x, v.y, v.z)
    this.ohen(p, cas, maly ? 0.7 : 1.1, L * (maly ? 0.75 : 0.8), v, 1.25)
    if (!maly) { c.copy(p); c.x += nah(L * 0.4); c.y += nah(L * 0.3); this.ohen(c, cas + 0.1, 0.9, L * 0.5, v) }
    this.jiskry(p, cas, maly ? 3 : 7, L * 3.2, 0.13)
    this.kusy(p, v, L, cas, j, maly ? 2 : 4)
    this.blesk(p, cas, maly ? 0.45 : 0.8, maly ? 6 : 12, maly ? 10 : 20)
  }

  /** Hlavní výbuch: záblesk, ohnivé koule, vlna, jiskry, úlomky. */
  private vybuch(p: T.Vector3, v: T.Vector3, L: number, t0: number, lod: number, m: number) {
    const z = this.zablesky
    z.pridej(p.x, p.y, p.z, t0, 0.38 * (0.7 + m * 0.3), L * 0.5, L * 1.9 * m, ZARE, 1, 0.66, 0.34, 0.85, v.x, v.y, v.z)
    z.pridej(p.x, p.y, p.z, t0, 0.5, L * 1.2, L * 2.6 * m, HVEZDA, 1, 0.8, 0.55, 0.8, v.x, v.y, v.z)
    nahSmer(d); z.pridej(p.x, p.y, p.z, t0 + 0.04, 1.0 * (0.6 + m * 0.5), L * 0.3, L * 2.3 * m, DISK, 1, 0.68, 0.4, 0.7, d.x, d.y, d.z)
    const n = Math.round((2 + m) * [0.6, 1, 1.2][this.kvalita])
    for (let k = 0; k < n; k++) { nahSmer(d); c.copy(p).addScaledVector(d, L * 0.24); d.multiplyScalar(L * 0.35).add(v); this.ohen(c, t0 + k * 0.05, 1.3 + Math.random() * 0.9, L * (0.45 + Math.random() * 0.3) * (0.7 + m * 0.3), d, 1.1) }
    this.jiskry(p, t0, 12 * m, L * 2.6, L * 0.014)
    this.kusy(p, v, L, t0, lod, Math.round(6 * m))
    this.blesk(p, t0, 1.5 * m, L > 30 ? 24 * m : 14, L * (L > 30 ? 3.6 : 2.2))
    this.vlny.push({ p: p.clone(), t0, trva: 0.9 + 0.5 * m, r: L * (L > 30 ? 6 : 3.5), sila: L > 30 ? 1 : 0.4 })
  }

  private kusy(p: T.Vector3, v: T.Vector3, L: number, t0: number, lod: number, n: number) {
    n = Math.ceil(n * [0.4, 0.75, 1][this.kvalita])
    const hrac = this.fl.svazy[this.fl.svazLodi[lod]]?.strana === 'hrac'
    for (let k = 0; k < n; k++) {
      nahSmer(d); c.copy(p).addScaledVector(d, L * 0.18); d.multiplyScalar(L * (0.12 + Math.random() * 0.5)).addScaledVector(v, 0.35)
      const o = 0.035 + Math.random() * 0.06
      this.ulomky.pridej(lod, c, d, L * (0.025 + Math.random() ** 2 * 0.085), t0, hrac ? o * 0.85 : o * 1.15, o, hrac ? o * 1.2 : o * 0.85, 0.5 + Math.random())
    }
  }

  /** Bitevní loď umírá přes dvě sekundy: řetěz výbuchů podél trupu, pak se rozlomí. */
  private smrtBitevni(s: SvazScena, i: number, cas: number) {
    const j = s.start + i, L = s.delka, m = s.vlajkova ? 1.5 : 1.15, delka = 1.9, n = [6, 9, 13][this.kvalita]
    this.fl.umira[j] = 1
    const mrtvy = () => !this.fl.zivy[j]
    for (let k = 0; k < n; k++) {
      const t0 = cas + Math.pow(k / n, 0.8) * delka, kde = (k % 2 ? 1 : -1) * (0.42 - 0.4 * (k / n))
      this.za(t0, () => {
        if (mrtvy()) return
        const p = this.fl.poloha(j, new T.Vector3()), f = this.fl.pridFwd(j, new T.Vector3()), v = this.fl.rychlostLodi(j, new T.Vector3())
        p.addScaledVector(f, kde * L); nahSmer(d); p.addScaledVector(d, L * 0.07)
        const w = v.clone().addScaledVector(d, L * 0.25)
        this.ohen(p, t0, 0.9 + Math.random() * 0.5, L * (0.13 + 0.1 * (k / n)), w, 1.3)
        this.zablesky.pridej(p.x, p.y, p.z, t0, 0.28, L * 0.08, L * 0.4, ZARE, 1, 0.74, 0.4, 1.0, v.x, v.y, v.z)
        this.jiskry(p, t0, 4, L * 1.2, L * 0.008)
        this.fl.zar[j] = 0.7 + 0.9 * (k / n)
        this.blesk(p, t0, 0.5, 13, L * 0.9)
      })
    }
    this.za(cas + delka, () => {
      if (mrtvy()) return
      const p = this.fl.poloha(j, new T.Vector3()), v = this.fl.rychlostLodi(j, new T.Vector3()).multiplyScalar(0.5)
      this.fl.znic(s, i, cas + delka, true)
      this.vybuch(p, v, L, cas + delka, j, m)
      this.zablesky.pridej(p.x, p.y, p.z, cas + delka + 0.12, 2.4, L * 0.5, L * 5.2 * m, DISK, 0.6, 0.78, 1, 0.6, nah(0.3), 1, nah(0.3))
      this.otres = Math.min(1, this.otres + 0.75); this.otresKde.copy(p)
    })
  }

  /** Konec vlajkové lodi: druhý, větší výbuch s vlnou přes celý svaz. */
  private velkyKonec(p: T.Vector3, s: SvazScena, t0: number) {
    const q = p.clone()
    this.za(t0 + 1.4, () => {
      this.vybuch(q, new T.Vector3(), s.delka * 1.2, t0 + 1.4, s.start, 1.8)
      this.zablesky.pridej(q.x, q.y, q.z, t0 + 1.5, 3.2, 20, s.polomer * 3.2, DISK, 1, 0.8, 0.6, 0.8, 0, 1, 0)
      this.otres = 1; this.otresKde.copy(q)
    })
  }

  prilet(s: SvazScena, cas: number) {
    s.vidCil = 1
    const q = barvaStrany(s.strana), kr = Math.max(1, Math.ceil(s.n / [18, 34, 70][this.kvalita]))
    for (let i = 0; i < s.n; i += kr) {
      const j = s.start + i; if (!this.fl.zivy[j]) continue
      this.fl.poloha(j, a)
      this.zablesky.pridej(a.x, a.y, a.z, cas + Math.random() * 0.4, 0.55, s.delka * 0.3, s.delka * 1.7, HVEZDA, q.r, q.g, q.b, 1.1)
    }
    this.blesk(s.poloha, cas, 1.1, 9, s.polomer * 0.9, q.r, q.g, q.b)
  }

  private zanikSekce(id: string, cas: number) {
    const p = new T.Vector3(); if (!this.st.bod(id, p)) return
    const L = this.st.velikostSekce(id), v = new T.Vector3()
    for (let k = 0; k < 6; k++) { nahSmer(d); c.copy(p).addScaledVector(d, L * 0.4); this.ohen(c, cas + k * 0.16, 1.1, L * 0.4, v); this.zablesky.pridej(c.x, c.y, c.z, cas + k * 0.16, 0.3, L * 0.2, L * 0.9, ZARE, 1, 0.75, 0.42, 1) }
    this.za(cas + 1, () => { this.vybuch(p, v, L, cas + 1, 0, 1.3); this.otres = Math.min(1, this.otres + 0.5); this.otresKde.copy(p) })
    this.st.znicSekci(id)
  }
  znicit() { this.strely.znicit(); this.torpeda.znicit(); this.zablesky.znicit(); this.ulomky.znicit() }
}
void VLNA; void BARVA
