/** Převádí události záznamu na paprsky, torpéda, výbuchy a vraky mezi skutečnými loděmi. */
import * as T from 'three'
import type { Udalost } from '../../jadro/typy'
import { BARVA, MAX_SVETEL, SVETEL, type Sdilene } from '../sdilene'
import type { Flotila, SvazScena } from '../lode/flotila'
import type { Stanice3D } from '../svet/stanice'
import { Strely, Torpeda } from './cary'
import { Kousky } from './kousky'
import { Obaly } from './obaly'
import { DISK, HVEZDA, JISKRA, OHEN, Ulomky, VLNA, Zablesky, ZARE } from './zablesky'

type Kval = 0 | 1 | 2
const KAPACITA = [{ strel: 260, torped: 160, zablesku: 900, ulomku: 380, dilku: 7 }, { strel: 700, torped: 340, zablesku: 1900, ulomku: 900, dilku: 9 }, { strel: 1700, torped: 620, zablesku: 4200, ulomku: 2200, dilku: 12 }]
/** nejvýš střel za sekundu a na jednu salvu */
const TOK = [45, 110, 230], SALVA = [7, 16, 32]
const MODRY = new T.Color(0.15, 0.48, 1.0), RUDY = new T.Color(1.0, 0.22, 0.07), ZLATY = new T.Color(1, 0.72, 0.36), BILA = new T.Color(1, 0.86, 0.6)
const barvaStrany = (s: string) => (s === 'hrac' ? MODRY : s === 'souper' ? RUDY : ZLATY)

const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3(), g = new T.Vector3(), k0 = new T.Vector3()
const nah = (x: number) => (Math.random() - 0.5) * 2 * x
const nahSmer = (v: T.Vector3) => { const u = Math.random() * 6.283, y = nah(1), q = Math.sqrt(1 - y * y); return v.set(Math.cos(u) * q, y, Math.sin(u) * q) }

/** kolik sekund umírá pevnost, než vybuchne */
export const KONEC_PEVNOSTI = 3.1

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
  /** čas scény v posledním kroku */
  cas = 0
  readonly obaly: Obaly; readonly kousky: Kousky
  readonly zelena = new T.Color(0.3, 1, 0.6); readonly oranzova = new T.Color(1, 0.45, 0.12)
  /** kdo má v tomto kole připravenou jedinou ránu */
  private nabito = new Set<string>()
  /** odkud se kouká: drobnosti na trupech se kreslí jen poblízku */
  readonly oko = new T.Vector3(0, 0, 1e6)
  onPruchod: ((sila: number) => void) | null = null
  get kval() { return this.kvalita }
  constructor(private sd: Sdilene, private fl: Flotila, private st: Stanice3D, private sum: T.Texture, private kvalita: Kval) { this.obaly = new Obaly(sd, sum); this.kousky = new Kousky(fl, this); this.postav(kvalita); this.skupina.add(this.obaly.sit) }

  private postav(q: Kval) {
    this.kvalita = q; this.kap = KAPACITA[q]
    this.strely = new Strely(this.sd, this.kap.strel); this.torpeda = new Torpeda(this.sd, this.kap.torped, this.kap.dilku)
    this.zablesky = new Zablesky(this.sd, this.kap.zablesku, this.sum); this.ulomky = new Ulomky(this.sd, this.kap.ulomku)
    this.skupina.add(this.strely.sit, this.torpeda.sit, this.zablesky.sit, this.ulomky.sit)
  }
  nastavKvalitu(q: Kval) { this.kvalita = q }

  smaz(iUlomky = true) {
    this.strely.z.smaz(); this.torpeda.z.smaz(); this.zablesky.z.smaz(); if (iUlomky) this.ulomky.smaz()
    this.blesky.length = 0; this.vlny.length = 0; this.fronta.length = 0; this.otres = 0; this.fl.umira.fill(0); this.obaly.smaz(); this.kousky.smaz(); this.nabito.clear()
  }

  krok(cas: number, dt: number) {
    this.cas = cas
    this.zasobnik = Math.min(TOK[this.kvalita] * 0.6, this.zasobnik + dt * TOK[this.kvalita])
    if (this.fronta.length) {
      for (let i = 0; i < this.fronta.length; i++) if (this.fronta[i].t <= cas) { const f = this.fronta[i].f; this.fronta[i] = this.fronta[this.fronta.length - 1]; this.fronta.pop(); i--; f() }
    }
    this.otres = Math.max(0, this.otres - dt * 1.1)
    this.kousky.krok(cas, dt); this.obaly.snimek(cas); this.pozary(cas, dt)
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
  blesk(p: T.Vector3, t0: number, trva: number, sila: number, dosah: number, r = 1, g_ = 0.5, b_ = 0.19) {
    if (this.blesky.length < 90) this.blesky.push({ p: p.clone(), t0, trva, sila, dosah, r, g: g_, b: b_, ted: 0 })
  }
  /** Tři nejsilnější světla, která dosvítí až na planetu. */
  nejsilnejsi() { return this.blesky.filter((x) => x.ted > 7 && x.dosah > 24).sort((x, y) => y.ted * y.dosah - x.ted * x.dosah).slice(0, 3).map((x) => ({ p: x.p, r: x.r, g: x.g, b: x.b, sila: x.ted, dosah: x.dosah })) }
  za(t: number, f: () => void) { this.fronta.push({ t, f }) }

  /** t = čas v záznamu (kvůli předpovědi, kde cíl bude), cas = čas scény. */
  udalost(u: Udalost, t: number, cas: number, ozveny = true) {
    switch (u.typ) {
      case 'palba': return this.palba(u, t, cas)
      case 'ztrata': { const s = this.fl.podle.get(u.svaz); if (s) this.ztrata(s, u.lod, cas); return }
      case 'podelna': return this.podelna(u.od, u.na, cas)
      case 'vlajkova': { const s = this.fl.podle.get(u.svaz); if (s) { this.velkyKonec(k0.copy(s.poloha), s, cas + 0.6) } return }
      case 'kousek': {
        const s = this.fl.podle.get(u.svaz); if (!s || s.vid <= 0) return
        this.kousky.spust(s, u.kousek, this.cilSvazu(s), cas); if (u.kousek === 'salva') this.nabito.add(s.id)
        return
      }
      case 'odlet': { const s = this.fl.podle.get(u.svaz); if (s) this.fl.odlet(s); return }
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

  /** Cíle svazů v tomto kole (z rozkazů); plní je scéna při spuštění záznamu. */
  cile = new Map<string, string>()
  private cilSvazu(s: SvazScena): SvazScena | null {
    const c = this.fl.podle.get(this.cile.get(s.id) ?? ''); if (c && c.strana !== s.strana && c.zivych > 0) return c
    let n: SvazScena | null = null, m = Infinity
    for (const x of this.fl.svazy) if (x.strana !== s.strana && x.vid > 0.5 && x.zivych > 0) { const v = x.poloha.distanceTo(s.poloha) - (x.stav === 'utek' ? 300 : 0); if (v < m) { m = v; n = x } }
    return n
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
    const rana = strelec && this.nabito.delete(strelec.id) ? 2.6 : 1   // „jedna rána“: vše naráz, tlustě a bíle
    const podilSestrel = u.pocet > 0 ? Math.min(1, u.sestreleno / u.pocet) : 0
    for (let i = 0; i < n; i++) {
      if (!this.odkud(u.od, c, a)) return
      const t0 = cas + (rana > 1 ? 0.75 + Math.random() * 0.12 : Math.random() * (u.zbran === 'torpedo' ? 1.1 : 1.5)), tref = Math.random() < Math.max(0.12, u.zasah)
      let loc = -1, L = 14
      if (cil) {
        d.copy(a).sub(cil.poloha).normalize(); loc = this.fl.vyber(cil, d, 3)
        if (loc < 0) return
        this.fl.poloha(loc, b); L = cil.delka
        const dopad = (u.zbran === 'torpedo' ? u.let : 0.15) + (t0 - cas)
        this.fl.polohaV(cil, t + dopad, g).sub(cil.poloha); if (cil.snimky) b.add(g)
        b.x += nah(L * 0.16); b.y += nah(L * 0.08); b.z += nah(L * 0.16)
      } else { this.st.bod(u.na, b, a); b.x += nah(6); b.y += nah(5); b.z += nah(6) }
      // rány na stanici zastaví štít, dokud drží
      const stit = !cil && this.st.stitDrzi && this.st.naStit(a, b, t0 + (u.zbran === 'torpedo' ? Math.max(0.6, u.let) : 0.08))
      if (rana > 1) { this.zablesky.pridej(a.x, a.y, a.z, t0, 0.7, 4, L * 0.9 + 16, HVEZDA, 1, 0.95, 0.8, 1.4); this.strely.pridej(a, b, t0, 1.0, 2.4, BILA, 1.3, 0); this.blesk(b, t0, 0.9, 20, 34, 1, 0.9, 0.7) }

      if (u.zbran === 'torpedo') { this.torpedo(q, t0, Math.max(0.6, u.let), Math.random() < podilSestrel, tref || stit, loc, L, cil ?? null, (strelec?.delka ?? 9) * (rana > 1 ? 1.7 : 1)); continue }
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
        this.clona(b, t0 + tr_, zp, cil ? Math.min(26, 6 + cil.polomer * 0.12) : 9)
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

  /** Clonová palba: shluk ostrých záblesků, po kterých zůstanou obláčky dýmu. */
  private clona(p: T.Vector3, t0: number, zp: number, r: number) {
    const n = [2, 3, 4][this.kvalita]
    for (let k = 0; k < n; k++) {
      const x = p.x + nah(r), y = p.y + nah(r * 0.7), z = p.z + nah(r), t = t0 + Math.random() * 0.45
      this.zablesky.pridej(x, y, z, t, (0.16 + Math.random() * 0.14) * zp, 0.7, 4.2, ZARE, 1, 0.84, 0.55, 1.1)
      if (k < 2 && this.kvalita > 0) this.zablesky.pridej(x, y, z, t - 0.35, (1.2 + Math.random() * 0.9) * zp, 0.6, 1.5 + Math.random() * 1.2, OHEN, 0.6, 0.55, 0.5, 0.35, nah(2), nah(2), nah(2))
    }
    if (Math.random() < 0.25) this.blesk(p, t0, 0.35, 5, 12, 1, 0.75, 0.45)
  }
  /** Požáry na trupech velkých poškozených lodí poblízku kamery a na jejich vracích. */
  private horiZa = 0
  private pozary(cas: number, dt: number) {
    if (dt <= 0 || this.kvalita === 0) return
    this.horiZa -= dt; if (this.horiZa > 0) return
    this.horiZa = this.kvalita === 2 ? 0.035 : 0.08
    const { fl } = this, velke = fl.svazy.filter((s) => s.delka > 12 && s.vid > 0.9 && s.zivych > 0 && s.poloha.distanceTo(this.oko) < 520 + s.polomer)
    // z několika náhodných poškozených lodí hoří ta, která je ke kameře nejblíž
    let nejS: SvazScena | null = null, nejJ = -1, nejD = 430
    if (velke.length) for (let pokus = 0; pokus < 14; pokus++) {
      const s = velke[(Math.random() * velke.length) | 0], j = s.start + ((Math.random() * s.n) | 0), t = fl.trup[j]
      if (!fl.zivy[j] || t > 0.66) continue
      const D = fl.poloha(j, a).distanceTo(this.oko); if (D < nejD * (0.55 + Math.random() * 0.6)) { nejD = D; nejJ = j; nejS = s }
    }
    if (nejS) for (let k = 0; k < 1; k++) {
      const s = nejS, j = nejJ, t = fl.trup[j]
      const L = s.delka; fl.rana(j, (Math.random() * (t < 0.3 ? 3 : t < 0.5 ? 2 : 1)) | 0, b); d.set(b.x * 4, b.y * 4 + 0.05, 0).normalize()
      fl.doSveta(j, b.multiplyScalar(L)); fl.natoceni(j, d); fl.rychlostLodi(j, e)
      const v = L * (0.10 + Math.random() * 0.12), r = L * (0.030 + 0.045 * (1 - t)) * (0.7 + Math.random() * 0.6)
      // stopa ohně se táhne za lodí: částice letí jen částí její rychlosti
      this.zablesky.pridej(b.x, b.y, b.z, cas, 0.8 + Math.random() * 0.8, r * 0.45, r * 1.5, OHEN, 1, 0.92, 0.8, 1.15, d.x * v + e.x * 0.9, d.y * v + e.y * 0.9, d.z * v + e.z * 0.9)
      if (Math.random() < 0.12) { this.zablesky.pridej(b.x, b.y, b.z, cas, 0.22, r * 0.5, r * 3, ZARE, 1, 0.78, 0.45, 1, e.x, e.y, e.z); this.blesk(b, cas, 0.4, 7, L * 0.5); c.copy(b); this.jiskry(c, cas, 3, L * 0.9, L * 0.006) }
      break
    }
    // kusy rozlámaných lodí ještě chvíli hoří a dým se za nimi vine
    for (let k = fl.vraky.length - 1, n = 0; k >= 0 && n < 6; k--, n++) {
      const w = fl.vraky[k], st = cas - w.t0; if (st > 9 || w.meritko < 12 || Math.random() > 0.5 - st * 0.05 || w.p.distanceTo(this.oko) > 700) continue
      nahSmer(d); const r = w.meritko * (0.05 + Math.random() * 0.07) * (1 - st * 0.07)
      b.copy(w.p).addScaledVector(d, w.meritko * 0.12); this.zablesky.pridej(b.x, b.y, b.z, cas, 1.2 + Math.random(), r * 0.5, r * 1.7, OHEN, 1, 0.9, 0.8, 1, w.v.x * 0.45, w.v.y * 0.45, w.v.z * 0.45)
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

  /** Posily: každá loď vyskočí ve své chvíli, za ní doletí šmouha. */
  prilet(s: SvazScena, cas: number) {
    s.vidCil = 1
    const q = barvaStrany(s.strana), kr = Math.max(1, Math.ceil(s.n / [18, 34, 70][this.kvalita]))
    for (let i = 0; i < s.n; i += kr) {
      const j = s.start + i; if (!this.fl.zivy[j]) continue
      this.fl.poloha(j, a)
      const kdy = cas + 0.64 * this.fl.S[j], L = s.delka; this.fl.pridFwd(j, d); b.copy(a).addScaledVector(d, -(220 + L * 5))
      this.strely.pridej(b, a, kdy, 0.7, L * 0.05 + 0.25, q, 1, 1, 160)
      this.zablesky.pridej(a.x, a.y, a.z, kdy + 0.45, 0.7, L * 0.4, L * 2.2, HVEZDA, 0.5 + q.r * 0.5, 0.5 + q.g * 0.5, 0.5 + q.b * 0.5, 1.2)
    }
    this.blesk(s.poloha, cas + 0.4, 1.6, 9, s.polomer * 0.9, q.r, q.g, q.b)
  }

  /** Skok do bezpečí: lodě se natáhnou, zmizí v hvězdě a zůstane po nich světelná šmouha. */
  odlet(s: SvazScena, cas: number, pruchod: T.Vector3 | null) {
    const q = barvaStrany(s.strana), kr = Math.max(1, Math.ceil(s.n / [14, 28, 60][this.kvalita]))
    for (let i = 0; i < s.n; i += kr) {
      const j = s.start + i; if (!this.fl.zivy[j]) continue
      const kdy = cas + 0.77 * (1 - this.fl.S[j]) + 0.42, L = s.delka
      this.fl.poloha(j, a); this.fl.pridFwd(j, d); b.copy(a).addScaledVector(d, 220 + L * 5)
      this.strely.pridej(a, b, kdy - 0.1, 0.9, L * 0.05 + 0.25, q, 1.1, 1, 160)
      this.zablesky.pridej(a.x + d.x * L, a.y + d.y * L, a.z + d.z * L, kdy, 0.75, L * 0.4, L * 2.6, HVEZDA, 0.75 + q.r * 0.25, 0.9, 1, 1.3)
      this.zablesky.pridej(a.x + d.x * L, a.y + d.y * L, a.z + d.z * L, kdy, 0.9, L * 0.3, L * 1.9, DISK, 0.6, 0.85, 1, 0.7, d.x, d.y, d.z)
      if (pruchod) this.za(kdy, () => this.onPruchod?.(0.12 + L * 0.008))
    }
    this.blesk(s.poloha, cas + 0.7, 1.6, 12, s.polomer * 1.1, 0.6, 0.85, 1)
    if (pruchod) for (const k of [0.6, 1.1]) this.zablesky.pridej(pruchod.x, pruchod.y, pruchod.z, cas + k, 1.6, 30, 260, DISK, 0.5, 0.8, 1, 0.8, s.celo.x, s.celo.y, s.celo.z)
  }

  /** Přeběhnutí: po svazu běží záblesky, jak lodě jedna po druhé přepínají světla. */
  prebeh(s: SvazScena, cas: number) {
    const q = barvaStrany(s.strana), kr = Math.max(1, Math.ceil(s.n / [16, 30, 60][this.kvalita]))
    for (let i = 0; i < s.n; i += kr) { const j = s.start + i; if (!this.fl.zivy[j]) continue; const kdy = cas + 0.35 + this.fl.S[j] * 2.2; this.fl.poloha(j, a); this.zablesky.pridej(a.x, a.y, a.z, kdy, 0.6, s.delka * 0.4, s.delka * 2, HVEZDA, q.r, q.g, q.b, 1.2) }
    for (const k of [0.2, 2.5]) this.zablesky.pridej(s.poloha.x, s.poloha.y, s.poloha.z, cas + k, 1.8, s.polomer * 0.4, s.polomer * 2.2, DISK, q.r, q.g, q.b, 0.9, 0, 1, 0)
    this.blesk(s.poloha, cas + 1.4, 2.4, 8, s.polomer, q.r, q.g, q.b)
  }

  /** Smrt jádra: řetěz výbuchů po celé pevnosti, světlo se stáhne dovnitř a pak ji roztrhne. */
  private konecPevnosti(cas: number) {
    const st = this.st, S = st.stred.clone(), R = st.polomer, n = [14, 26, 40][this.kvalita], D = KONEC_PEVNOSTI, nic = new T.Vector3()
    for (let k = 0; k < n; k++) {
      const t0 = cas + D * Math.pow(k / n, 0.75)
      this.za(t0, () => {
        const p = st.bodNahodny(new T.Vector3()), r = R * (0.05 + 0.10 * (k / n)); nahSmer(d).multiplyScalar(R * 0.12)
        this.ohen(p, t0, 1.1 + Math.random() * 0.8, r * 1.5, d, 1.3); this.zablesky.pridej(p.x, p.y, p.z, t0, 0.3, r * 0.6, r * 3.4, ZARE, 1, 0.76, 0.42, 1); this.jiskry(p, t0, 4, R * 0.5, 0.5); this.blesk(p, t0, 0.5, 12, R * 0.3); this.otres = Math.min(0.6, this.otres + 0.1); this.otresKde.copy(S)
      })
    }
    for (let k = 0; k < 4; k++) this.zablesky.pridej(S.x, S.y, S.z, cas + D * 0.62 + k * 0.26, 0.6, R * (3 - k * 0.4), R * 0.3, DISK, 0.6, 0.85, 1, 1, Math.sin(k), 1, Math.cos(k * 1.7))
    this.zablesky.pridej(S.x, S.y, S.z, cas + D * 0.55, D * 0.5, R * 0.2, R * 0.9, ZARE, 0.6, 0.85, 1, 1.6); this.blesk(S, cas + D * 0.5, D * 0.6, 20, R * 1.2, 0.6, 0.85, 1)
    this.za(cas + D, () => {
      const t0 = cas + D, z = this.zablesky; st.rozpadni()
      z.pridej(S.x, S.y, S.z, t0, 0.55, R, R * 7, ZARE, 1, 0.92, 0.8, 2.4); z.pridej(S.x, S.y, S.z, t0, 1.1, R * 2, R * 7, HVEZDA, 0.85, 0.93, 1, 1.8)
      z.pridej(S.x, S.y, S.z, t0 + 0.05, 3.4, R * 0.5, R * 9, DISK, 0.75, 0.88, 1, 1.5, 0.25, 1, 0.1); z.pridej(S.x, S.y, S.z, t0 + 0.25, 2.6, R * 0.4, R * 5.5, DISK, 1, 0.7, 0.4, 1.1, 1, 0.3, -0.4)
      for (let k = 0; k < [10, 18, 28][this.kvalita]; k++) { nahSmer(d); c.copy(S).addScaledVector(d, R * 0.45 * Math.random()); d.multiplyScalar(R * (0.15 + Math.random() * 0.5)); this.ohen(c, t0 + Math.random() * 0.35, 2.2 + Math.random() * 2, R * (0.35 + Math.random() * 0.45), d, 1.25) }
      this.jiskry(S, t0, 60, R * 1.8, 1.1)
      for (let k = 0; k < [30, 70, 130][this.kvalita]; k++) { nahSmer(d); c.copy(S).addScaledVector(d, R * 0.3); d.multiplyScalar(R * (0.05 + Math.random() * 0.45)); const o = 0.05 + Math.random() * 0.06; this.ulomky.pridej(-1, c, d, 0.8 + Math.random() ** 3 * 9, t0, o, o, o * 1.05, 1 + Math.random()) }
      this.blesk(S, t0, 3.2, 60, R * 3.2, 1, 0.75, 0.5)
      this.vlny.push({ p: S.clone(), t0, trva: 2.2, r: R * 8, sila: 1.6 }); this.otres = 1; this.otresKde.copy(S)
      for (let k = 0; k < 16; k++) { const t = t0 + 0.8 + Math.random() * 6; this.za(t, () => { const p = st.bodNahodny(new T.Vector3()); this.ohen(p, t, 1.6, R * 0.14, nic, 1.1); this.zablesky.pridej(p.x, p.y, p.z, t, 0.3, R * 0.05, R * 0.4, ZARE, 1, 0.75, 0.42, 1); this.blesk(p, t, 0.6, 10, R * 0.3) }) }
    })
  }

  private zanikSekce(id: string, cas: number) {
    const p = new T.Vector3(); if (!this.st.bod(id, p)) return
    const druh = this.st.druhSekce(id), drzel = this.st.stitDrzi; this.st.znicSekci(id, cas)
    if ((druh === 'jadro' && this.st.pevnost) || !this.st.zije) return this.konecPevnosti(cas)
    if (drzel && !this.st.stitDrzi && this.st.polomer) { // bublina se trhá, po ní přejede vlna
      const S = this.st.stred, R = this.st.polomer; this.zablesky.pridej(S.x, S.y, S.z, cas + 0.1, 1.6, R * 1.1, R * 2.6, DISK, 0.8, 0.9, 1, 1, 0, 1, 0); this.zablesky.pridej(S.x, S.y, S.z, cas, 0.5, R, R * 2.2, ZARE, 0.7, 0.88, 1, 0.8); this.blesk(S, cas, 1.4, 14, R * 1.3, 0.7, 0.88, 1)
    }
    const L = this.st.velikostSekce(id), v = new T.Vector3()
    for (let k = 0; k < 6; k++) { nahSmer(d); c.copy(p).addScaledVector(d, L * 0.4); this.ohen(c, cas + k * 0.16, 1.1, L * 0.4, v); this.zablesky.pridej(c.x, c.y, c.z, cas + k * 0.16, 0.3, L * 0.2, L * 0.9, ZARE, 1, 0.75, 0.42, 1) }
    this.za(cas + 1, () => { this.vybuch(p, v, L, cas + 1, 0, 1.3); this.otres = Math.min(1, this.otres + 0.5); this.otresKde.copy(p) })
  }
  znicit() { this.obaly.znicit(); this.strely.znicit(); this.torpeda.znicit(); this.zablesky.znicit(); this.ulomky.znicit() }
}
void VLNA; void BARVA
