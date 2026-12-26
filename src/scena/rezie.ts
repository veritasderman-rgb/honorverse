/** Filmová kamera: vybírá nejzajímavější události kola a staví záběry, ze kterých je poznat, kdo střílí na koho. */
import * as T from 'three'
import type { Udalost, ZaznamKola } from '../jadro/typy'
import type { Flotila, SvazScena } from './lode/flotila'
import type { Jmena } from './lode/jmena'
import type { Stanice3D } from './svet/stanice'
import type { Pruchod } from './svet/zona'

type Druh = 'stret' | 'obrys' | 'prulet' | 'smrt' | 'souboj' | 'kuzel' | 'torpeda' | 'podelna' | 'zlom' | 'stanice' | 'roj' | 'jadro' | 'odlet' | 'posily' | 'prebeh' | 'kousek' | 'paluba' | 'stopar' | 'reakce' | 'stit' | 'rada' | 'hrdina'
interface Namet { t: number; vaha: number; druh: Druh; od: SvazScena | null; na: SvazScena | null; lod: number; bod: T.Vector3 | null; /** pojmenovaná loď svazu `od`, přes kterou se záběr dívá (číslo ve flotile) */ hrdina?: number }
interface Zaber { druh: Druh | 'celek'; delka: number; cas: number; strana: number; vyska: number; n: Namet | null; k: number; uhel: number }

const A = new T.Vector3(), B = new T.Vector3(), S = new T.Vector3(), D = new T.Vector3(), N = new T.Vector3(0, 1, 0), P = new T.Vector3(), L = new T.Vector3(), O = new T.Vector3(), Q = new T.Vector3()
const OSA_A = new T.Vector3(), OSA_B = new T.Vector3()
const mez = T.MathUtils.clamp, hladce = T.MathUtils.smoothstep

export class Rezie {
  private namety: Namet[] = []
  private palby: { t: number; od: string; na: string; pocet: number }[] = []
  /** mraky asteroidů: nesmí zakrýt střed obrazu */
  private pole: { p: T.Vector3; r: number }[] = []
  private zaber: Zaber | null = null
  private poloha = new T.Vector3(); private pohled = new T.Vector3(); private uhyb = new T.Vector3()
  private odPol = new T.Vector3(); private odPoh = new T.Vector3(); private prolnuti = 1
  private klidnych = 0; private akci = 0; private nedavno: (SvazScena | null)[] = []; private delkaKola = 20; private az = 0.5; private cas = 0
  private podA = new T.Vector3(); private podB = new T.Vector3()   // vyhlazené polohy aktérů
  /** vzdálenost kamery od děje a síla rozostření (jen v detailech) */
  vzdalenost = 500; hloubka = 0
  pruchod: Pruchod | null = null
  constructor(private fl: Flotila, private st: Stanice3D, private slunce: T.Vector3) {}
  /** Záběr na to, co se stalo po kole: přílet posil nebo přeběhnutí. */
  dohra(druh: 'posily' | 'prebeh', s: SvazScena | null) {
    if (!s) return
    this.zaber = { druh, delka: 20, cas: 0, strana: s.poloha.x > 0 ? -1 : 1, vyska: 1, n: { t: 0, vaha: 200, druh, od: null, na: s, lod: -1, bod: null }, k: Math.random(), uhel: 0 }
    this.podB.copy(s.poloha); this.podA.copy(s.poloha); this.akteri(this.zaber, 1); this.prolnuti = 1; this.uhyb.set(0, 0, 0)
  }

  /** vysek = přehrává se jen kus kola: kamera začne rovnou na jeho nejdůležitější události. */
  /** živá flotila; null = žádná loď jméno nemá a nic se nemění */
  jmena: Jmena | null = null
  private prvni: Namet | null = null; private radVrade = 0
  zacni(z: ZaznamKola, kam: T.PerspectiveCamera, vysek: [number, number] | null = null) {
    this.prvni = null
    this.namety = []; this.zaber = null; this.palby = z.udalosti.flatMap((u) => (u.typ === 'palba' ? [{ t: u.t, od: u.od, na: u.na, pocet: u.pocet }] : [])); this.pole = z.pred.pole.map((x) => ({ p: new T.Vector3(...x.poloha), r: x.polomer })); this.akci = 0; this.nedavno = []; this.delkaKola = z.delka
    const shodi = this.st.shodiStit(z.udalosti.flatMap((u) => (u.typ === 'sekce' ? [u.sekce] : [])))
    this.poloha.copy(kam.position); kam.getWorldDirection(D); this.pohled.copy(kam.position).addScaledVector(D, 700)
    this.az = Math.atan2(kam.position.x, kam.position.z)
    const s = (id: string) => this.fl.podle.get(id) ?? null
    const p = (t: number, vaha: number, druh: Druh, od: SvazScena | null, na: SvazScena | null, lod = -1, bod: T.Vector3 | null = null) => this.namety.push({ t, vaha, druh, od, na, lod, bod })
    const kdoNa = new Map<string, string>(), kdoNaV: { t: number; svaz: string; od: string; lod: number }[] = []
    let bitevniMinule = -9
    for (const u of z.udalosti) switch (u.typ) {
      case 'palba': {
        kdoNa.set(u.na, u.od); const o = s(u.od), n = s(u.na); if (!o) break
        // hromadná salva dlouhé řady: záběr na měřítko, ne na jednu loď
        if (u.pocet >= 22 && (o.trida === 'krizniky' || o.trida === 'bitevni') && n) p(u.t, 30 + Math.min(26, u.pocet / 5), 'rada', n, o)
        if (u.zbran === 'torpedo') p(u.t, 30 + u.zasah * 26, 'torpeda', o, n, -1, n ? null : this.bod(u.na))
        else if (o.trida === 'bitevni' && u.t - bitevniMinule > 2) { bitevniMinule = u.t; p(u.t, 26 + u.zasah * 14, 'souboj', o, n, -1, n ? null : this.bod(u.na)) }
        else if (o.trida === 'stihaci') p(u.t, 13 + u.zasah * 8, 'roj', o, n)
        else p(u.t, 14 + u.zasah * 12, 'souboj', o, n, -1, n ? null : this.bod(u.na))
        break
      }
      case 'ztrata': { const n = s(u.svaz); kdoNaV.push({ t: u.t, svaz: u.svaz, od: kdoNa.get(u.svaz) ?? '', lod: u.lod }); if (n?.trida === 'bitevni') p(u.t, n.vlajkova && u.lod === 0 ? 130 : 78, 'smrt', s(kdoNa.get(u.svaz) ?? ''), n, u.lod); break }
      case 'vlajkova': { const n = s(u.svaz); p(u.t, 125, 'zlom', s(kdoNa.get(u.svaz) ?? ''), n); break }
      case 'zlom': p(u.t, 56, 'zlom', s(kdoNa.get(u.svaz) ?? ''), s(u.svaz)); break
      case 'podelna': p(u.t, 50, 'podelna', s(u.od), s(u.na)); break
      case 'stanice': p(u.t, 46, 'stanice', null, null, -1, this.st.stred.clone()); break
      case 'sekce': { const j = this.st.pevnost && this.st.druhSekce(u.sekce) === 'jadro'; const st = u.sekce === shodi; p(u.t, j ? 220 : st ? 160 : this.st.pevnost ? 72 : 44, j ? 'jadro' : st ? 'stit' : 'stanice', null, null, -1, this.bod(u.sekce)); break }
      case 'odlet': p(u.t + 0.5, 92, 'odlet', null, s(u.svaz)); break
      case 'posily': p(u.t, 60, 'posily', null, s(u.svaz)); break
      case 'kousek': p(u.t + 0.2, 74, 'kousek', null, s(u.svaz)); break
    }
    // průraz kužele: kdy se dostane nepříteli na tělo
    for (const r of z.rozkazy) {
      const k = s(r.svaz); if (!k || r.formace !== 'kuzel' || r.postoj === 'ustup' || k.trida === 'stihaci') continue
      for (const f of z.snimky) {
        const a = f.svazy[k.id]; if (!a || a.stav !== 'boj') continue
        const c = this.fl.svazy.find((x) => { const b = f.svazy[x.id]; return x.strana !== k.strana && b && b.zivych > 0 && Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[1] - b.poloha[1], a.poloha[2] - b.poloha[2]) < 190 })
        if (c) { p(f.t, 48, 'kuzel', k, c); break }
      }
    }
    if (this.jmena?.zaznamy.length) this.hrdinove(z, kdoNaV, p)
    this.namety.sort((x, y) => x.t - y.t)
    if (vysek) { this.delkaKola = vysek[1]; for (const n of this.namety) if (n.t >= vysek[0] - 0.01 && n.t <= vysek[1] && (!n.na || (n.na.vid > 0.5 && n.na.zivych > 0)) && (!this.prvni || n.vaha > this.prvni.vaha)) this.prvni = n }
  }
  /** Chvíle pojmenovaných lodí: pád, zásah z jejich svazu, který ničí nepřítele, a krytí svazu pod palbou. */
  private hrdinove(z: ZaznamKola, ztraty: { t: number; svaz: string; od: string; lod: number }[], p: (t: number, vaha: number, druh: Druh, od: SvazScena | null, na: SvazScena | null, lod?: number) => void) {
    const jm = this.jmena!, fl = this.fl, padne = new Map<string, number>(); for (const u of ztraty) padne.set(u.svaz + '|' + u.lod, u.t)
    for (const u of ztraty) {
      const n = fl.podle.get(u.svaz); if (!n || u.lod >= n.n) continue
      const r = jm.zaznam(n.start + u.lod); if (!r) continue
      const stary = this.namety.find((x) => x.druh === 'smrt' && x.t === u.t && x.na === n && x.lod === u.lod), v = r.lod.vlajkova ? 145 : 108
      if (stary) stary.vaha = Math.max(stary.vaha, v); else p(u.t, v, 'smrt', fl.podle.get(u.od) ?? null, n, u.lod)
    }
    // kdo ničí a kdo zachraňuje; z každého svazu nejsilnější dvě chvíle, celkem nejvýš čtyři
    const kand: { t: number; v: number; od: SvazScena; na: SvazScena; lod: number; hrdina: number }[] = []
    const zkus = (t: number, v: number, od: SvazScena | undefined, na: SvazScena | undefined, lod: number) => {
      if (!od || !na || od.strana === na.strana) return
      const h = jm.vSvazu(od.id).filter((x) => (padne.get(od.id + '|' + x.lod.index) ?? 1e9) > t + 1.5 && fl.zivy[x.j]).sort((a, b) => +b.lod.vlajkova - +a.lod.vlajkova || b.lod.znicila - a.lod.znicila || a.j - b.j)[0]
      if (h) kand.push({ t, v: v + (h.lod.vlajkova ? 8 : 0), od, na, lod, hrdina: h.j })
    }
    for (const u of ztraty) { const na = fl.podle.get(u.svaz); if (na) zkus(u.t - 0.4, na.trida === 'bitevni' ? 88 : na.trida === 'krizniky' ? 76 : na.trida === 'stihaci' ? 26 : 40, fl.podle.get(u.od), na, na.trida === 'stihaci' ? -1 : u.lod) }
    for (const r of z.rozkazy) if (r.postoj === 'kryt' && r.kryje) {
      const kryty = this.palby.filter((u) => u.na === r.kryje).map((u) => u.od), u = this.palby.find((q) => q.od === r.svaz && kryty.includes(q.na)); if (u) zkus(u.t, 78, fl.podle.get(r.svaz), fl.podle.get(u.na), -1)
    }
    const pocet = new Map<SvazScena, number>(); let n = 0
    for (const k of kand.sort((a, b) => b.v - a.v || a.t - b.t)) { const c = pocet.get(k.od) ?? 0; if (c >= 2 || n >= 4) continue; pocet.set(k.od, c + 1); n++; p(k.t, k.v, 'hrdina', k.od, k.na, k.lod); this.namety[this.namety.length - 1].hrdina = k.hrdina }
  }
  /** Loď, o které záběr je, a svazy v něm (pro štítky); -1 = žádná. */
  hrdinaZaberu(): { hrdina: number; svazy: Set<string> } {
    const n = this.zaber?.n; return { hrdina: n?.hrdina ?? (n?.druh === 'smrt' && n.na && n.lod >= 0 ? n.na.start + n.lod : -1), svazy: new Set([n?.od?.id, n?.na?.id].filter((x): x is string => !!x)) }
  }
  private bod(id: string) { const v = new T.Vector3(); return this.st.bod(id, v) ? v : null }

  private vyber(t: number, r: number): Namet | null {
    let nej: Namet | null = null, v = 0
    for (const n of this.namety) {
      if (n.t < t + 0.15 * r) continue
      if (n.t > t + 2.4 * r) break
      if (n.na && n.druh !== 'posily' && (n.na.vid < 0.5 || n.na.zivych === 0)) continue
      if (n.od && (n.od.vid < 0.5 || n.od.zivych === 0)) continue
      let w = n.vaha - (n.t - t) / r * 3
      if (n.na && this.nedavno.includes(n.na)) w *= 0.62
      if (n.od && this.nedavno.includes(n.od)) w *= 0.8
      if (this.zaber?.druh === n.druh) w *= 0.8
      if (w > v) { v = w; nej = n }
    }
    return v > 17 ? nej : null
  }

  /** Jak moc se kolem svazu teď střílí a umírá: 0 klid … 1 a víc jatka. */
  private ruch(id: string, t: number, r: number): number {
    let v = 0; for (const u of this.palby) if (u.t >= t - 0.4 && u.t < t + 3.2 * r && (u.od === id || u.na === id)) v += Math.sqrt(u.pocet) * (u.od === id ? 1 : 0.7)
    return v / 14
  }
  /** Co je v obraze: součet dění na obou stranách boje; víc má záběr, který ukazuje obě. */
  private obsah(p: T.Vector3, d: T.Vector3, ruch: Map<SvazScena, number>): number {
    let h = 0, n = 0; const sire = Math.min(0.62, 0.40 * this.pomer)
    for (const [s, k] of ruch) {
      O.copy(s.poloha).sub(p); const l = O.length() || 1, u = Math.acos(mez(O.dot(d) / l, -1, 1)); if (u > sire) continue
      const v = (0.25 + k) * Math.min(1, (s.polomer / l) * 3.4) * (1 - 0.55 * (u / sire)); if (s.strana === 'hrac') h += v; else n += v
    }
    return 17 * Math.min(0.8, Math.min(h, n)) + 6 * Math.min(1.2, h + n) - (h + n < 0.25 ? 12 : 0)
  }
  /** Asteroidy mezi kamerou a dějem, nebo kamera přímo v nich. */
  private kameni(p: T.Vector3, d: T.Vector3, dal: number): number {
    let v = 0
    for (const k of this.pole) {
      O.copy(k.p).sub(p); const l = O.length(); if (l < k.r * 1.25) { v += 45; continue }
      const pod = O.dot(d); if (pod <= 0 || pod > dal * 1.15) continue
      const kol = Math.sqrt(Math.max(0, l * l - pod * pod)); v += 48 * Math.max(0, 1 - kol / (k.r * 1.1 + pod * 0.10))
    }
    return v
  }
  /** Z několika postavení vybere to, kde je vidět nejvíc boje a nic nestojí v cestě. Vrací jeho cenu. */
  private postaveni(z: Zaber, ruch: Map<SvazScena, number>, stary: Zaber | null, osa: number): number {
    const n = z.n!; let nejV = -Infinity, sS = 1, vV = 1, sK = 0
    const zvlastni = n.druh === 'paluba' || n.druh === 'stopar' || n.druh === 'prulet' || n.druh === 'smrt' || n.druh === 'hrdina'
    for (const st of [1, -1]) for (const vy of [1, -0.8, 2.2, 3.2]) for (const uh of [0, 0.55, 1.1]) {
      z.strana = st; z.vyska = vy; z.uhel = uh; this.postavZ(z, 0.3, P, L)
      const b = Math.min(4, this.fl.nejblizsi(P, O)); D.copy(L).sub(P); const d = D.length(); D.divideScalar(d)
      let v = b * 6 + (vy === 1 ? 2 : 0) + Math.random() * 2
      O.copy(this.st.stred).sub(P); const pod = O.dot(D), kol = Math.sqrt(Math.max(0, O.lengthSq() - pod * pod))
      // stanice nesmí stát v záběru velká ani zakrývat aktéry
      if (n.druh !== 'stanice' && n.druh !== 'jadro' && n.druh !== 'stit' && pod > 0 && this.st.polomer) v -= 60 * Math.min(1.2, this.st.polomer / pod) * Math.max(0, 1 - kol / (this.st.polomer + pod * 0.42)) * (pod < d ? 1.6 : 1)
      if (!zvlastni) { v += this.obsah(P, D, ruch); }
      v -= this.kameni(P, D, d)
      // protisvětlo a boční světlo modelují trupy, slunce přímo v zádech je placka
      { const sv = -D.dot(this.slunce); v += sv < 0 ? 5 * Math.min(1, -sv * 1.6) : sv > 0.75 ? -5 : 2 }
      if (P.distanceTo(this.st.stred) < this.st.polomer * 1.5) v -= 25
      if (osa && n.od && n.na && this.stranaOsy(P) !== osa) v -= 7   // nepřeskočit osu děje
      if (stary && P.distanceTo(this.poloha) < 60) v -= 5
      if (v > nejV) { nejV = v; sS = st; vV = vy; sK = uh }
    }
    z.strana = sS; z.vyska = vV; z.uhel = sK
    return nejV
  }

  private novy(t: number, r: number): void {
    const zbyva = (this.delkaKola - t) / r, stary = this.zaber, osa = stary ? this.stranaOsy(this.poloha) : 0
    const ruch = new Map<SvazScena, number>(); for (const s of this.fl.svazy) if (s.vid > 0.5 && s.zivych > 0 && s.stav !== 'pryc') ruch.set(s, this.ruch(s.id, t, r))
    const kandidati: Namet[] = [], pridej = (n: Namet | null) => { if (n) kandidati.push(n) }
    const akcni = stary !== null && (this.akci < 2 || zbyva <= 3) ? this.vyber(t, r) : stary !== null ? ((q) => (q && q.vaha > 70 ? q : null))(this.vyber(t, r)) : null
    const vysek = stary === null ? this.prvni : null; pridej(akcni); pridej(vysek)
    if (!vysek && (!akcni || akcni.vaha < 70)) {
      if (stary && (stary.druh === 'smrt' || stary.druh === 'zlom')) pridej(this.zvlastni(t, ruch))
      const klid = this.klidnych++ % 4
      if (stary && !akcni && klid === 1) pridej(this.svetelny(t, ruch)); else if (stary && !akcni && klid === 3) pridej(this.zvlastni(t, ruch))
      for (const n of this.rady(t, ruch)) pridej(n)
      for (const n of this.strety(t, r)) pridej(n)
    }
    let nej: Zaber | null = null, nejV = -Infinity
    for (const n of kandidati) {
      const z: Zaber = { druh: n.druh, delka: 4, cas: 0, strana: 1, vyska: 1, n, k: Math.random(), uhel: 0 }
      this.akteri(z, 1)
      const klidny = n.druh === 'obrys' || n.druh === 'prulet' || n.druh === 'paluba' || n.druh === 'stopar' || n.druh === 'reakce'
      const v = this.postaveni(z, ruch, stary, osa) + n.vaha * 0.45 + (klidny ? 14 : 0) - (stary?.druh === n.druh ? 9 : 0) - (n.druh === 'rada' ? 11 * this.radVrade : 0) - (this.nedavno.includes(n.na) ? 7 : 0) + (stary === null && n.druh === 'rada' ? 7 : 0)
      if (v > nejV) { nejV = v; nej = z }
    }
    const z = nej ?? { druh: 'celek' as const, delka: 3.6, cas: 0, strana: 1, vyska: 1, n: null, k: Math.random(), uhel: 0 }, n = z.n
    const akce = n !== null && n === akcni
    this.radVrade = n?.druh === 'rada' ? this.radVrade + 1 : Math.max(0, this.radVrade - 0.5)   // měřítko ano, ale ne pořád dokola
    let delka = n?.druh === 'jadro' ? 12 : n?.druh === 'odlet' ? 4.6 : n?.druh === 'kousek' || n?.druh === 'stopar' ? 3.6 : n ? (n.vaha > 70 ? 5.2 : n.druh === 'rada' ? 4.6 : 4.2) : 3.6
    if (n?.druh === 'smrt' && n.na && n.lod >= 0 && this.jmena?.zaznam(n.na.start + n.lod)) delka += 1   // se jménem se loučí o vteřinu déle
    if (zbyva < delka + 3 && n?.druh !== 'stopar') delka = Math.max(delka, zbyva + 1)   // ke konci už nestříhat
    if (akce) { this.akci++; this.nedavno.push(n!.na, n!.od); if (this.nedavno.length > 4) this.nedavno.splice(0, 2) } else { this.akci = 0; if (n) this.nedavno = [n.na, n.od] }
    z.delka = delka; this.akteri(z, 1)
    this.zaber = z; this.uhyb.set(0, 0, 0)
    this.postavZ(z, 0, P, L)
    // blízký záběr přejede, vzdálený se střihne; první záběr kola vždy střihem rovnou na nejlepší místo
    if (stary !== null && P.distanceTo(this.poloha) < 380) { this.odPol.copy(this.poloha); this.odPoh.copy(this.pohled); this.prolnuti = 0 } else this.prolnuti = 1
  }

  /** Měřítko: podél dlouhé řady lodí, která právě pálí, s nepřítelem na konci pohledu. */
  private rady(t: number, ruch: Map<SvazScena, number>): Namet[] {
    return [...ruch].filter(([s]) => s.trida !== 'stihaci' && s.stav === 'boj' && s.zivych >= 5).map(([s, k]) => ({ s, v: Math.sqrt(s.zivych * s.delka) * (0.35 + k) })).sort((a, b) => b.v - a.v).slice(0, 3)
      .map(({ s }) => ({ t, vaha: 22, druh: 'rada' as const, od: this.souperSvazu(s, t), na: s, lod: -1, bod: null }))
  }
  /** Na koho svaz v příštích vteřinách nejvíc střílí, jinak nejbližší nepřítel. */
  private souperSvazu(s: SvazScena, t: number): SvazScena | null {
    let nej: SvazScena | null = null, m = Infinity
    for (const x of this.fl.svazy) if (x.strana !== s.strana && x.vid > 0.5 && x.zivych > 0) {
      let p = 0; for (const u of this.palby) if (u.t >= t && u.t < t + 5 && ((u.od === s.id && u.na === x.id) || (u.od === x.id && u.na === s.id))) p++
      const v = x.poloha.distanceTo(s.poloha) - p * 90; if (v < m) { m = v; nej = x }
    }
    return nej
  }

  /** Na které straně osy hráč → soupeř bod leží (+1/−1); střih ji nepřeskakuje, jinak by si lodě prohodily směr. */
  private stranaOsy(p: T.Vector3): number {
    const a = OSA_A.set(0, 0, 0), b = OSA_B.set(0, 0, 0); let n = 0, m = 0
    for (const s of this.fl.svazy) if (s.vid > 0.5 && s.zivych > 0 && s.stav === 'boj') { if (s.strana === 'hrac') { a.add(s.poloha); n++ } else { b.add(s.poloha); m++ } }
    if (!n || !m) return 0
    a.divideScalar(n); b.divideScalar(m); const dx = b.x - a.x, dz = b.z - a.z, x = p.x - (a.x + b.x) / 2, z = p.z - (a.z + b.z) / 2
    return Math.sign(dx * z - dz * x)
  }
  /** Klidný záběr navíc: z paluby, stíhač na stopě, nebo kdo se dívá na zkázu souseda. */
  private zvlastni(t: number, ruch: Map<SvazScena, number>): Namet | null {
    const min = this.zaber?.n, zive = this.fl.svazy.filter((s) => s.vid > 0.9 && s.zivych > 0 && s.stav === 'boj' && (ruch.get(s) ?? 0) > 0.15)
    if (min && (min.druh === 'smrt' || min.druh === 'zlom') && min.na) {
      let nej: SvazScena | null = null, m = 700; for (const s of zive) if (s !== min.na && s.strana === min.na.strana && s.trida !== 'stihaci') { const d = s.poloha.distanceTo(min.na.poloha); if (d < m) { m = d; nej = s } }
      if (nej) return { t, vaha: 24, druh: 'reakce', od: min.na, na: nej, lod: -1, bod: null }
    }
    const st = zive.filter((s) => s.trida === 'stihaci' && s.najezd > 0.4), bit = zive.filter((s) => s.trida === 'bitevni' || s.trida === 'krizniky' && s.vlajkova)
    if (st.length && Math.random() < 0.55) { const s = st[(Math.random() * st.length) | 0], j = this.fl.vyber(s, undefined, 1); if (j >= 0) return { t, vaha: 23, druh: 'stopar', od: null, na: s, lod: j - s.start, bod: null } }
    if (bit.length) { const s = bit[(Math.random() * bit.length) | 0], j = this.fl.vyber(s, undefined, 1); if (j >= 0) return { t, vaha: 23, druh: 'paluba', od: null, na: s, lod: j - s.start, bod: null } }
    return null
  }
  /** Obrys flotily proti slunci, nebo průlet těsně kolem velké lodi. */
  private svetelny(t: number, ruch: Map<SvazScena, number>): Namet | null {
    const velke = this.fl.svazy.filter((s) => s.vid > 0.5 && s.zivych > 2 && s.stav === 'boj' && s.trida !== 'stihaci' && (ruch.get(s) ?? 0) > 0.12 && s.poloha.distanceTo(this.st.stred) > this.st.polomer + s.polomer * 0.6)
    if (!velke.length) return null
    const bit = velke.filter((s) => s.trida === 'bitevni')
    const prulet = bit.length > 0 && Math.random() < 0.55
    const s = prulet ? bit[(Math.random() * bit.length) | 0] : velke.sort((a, b) => b.zivych * b.delka - a.zivych * a.delka)[(Math.random() * Math.min(3, velke.length)) | 0]
    return { t, vaha: 22, druh: prulet ? 'prulet' : 'obrys', od: null, na: s, lod: prulet ? Math.max(0, this.fl.vyber(s) - s.start) : -1, bod: null }
  }
  /** Vzdálenost stanice od spojnice dvou bodů. */
  private usecka(a: T.Vector3, b: T.Vector3) {
    Q.copy(b).sub(a); O.copy(this.st.stred).sub(a); const u = mez(O.dot(Q) / Math.max(1, Q.lengthSq()), 0, 1)
    return O.addScaledVector(Q, -u).length()
  }
  /** Nejvážnější dvojice, která je na sebe na dostřel. */
  /* přednost mají ti, kdo po sobě v příštích vteřinách opravdu střílejí */
  private strety(t: number, r: number): Namet[] {
    const v: { v: number; n: Namet }[] = []
    for (const a of this.fl.svazy) {
      if (a.strana !== 'hrac' || a.vid < 0.5 || !a.zivych || a.stav !== 'boj') continue
      for (const b of this.fl.svazy) {
        if (b.strana === 'hrac' || b.vid < 0.5 || !b.zivych || b.stav !== 'boj') continue
        let strili = 0; for (const u of this.palby) if (u.t >= t && u.t < t + 4 * r && ((u.od === a.id && u.na === b.id) || (u.od === b.id && u.na === a.id))) strili += 0.5 + Math.sqrt(u.pocet) * 0.25
        const w = Math.min(7, strili) * 6 + Math.sqrt(a.zivych * a.delka) * 0.6 + Math.sqrt(b.zivych * b.delka) * 0.6 - Math.max(130, a.poloha.distanceTo(b.poloha)) * 0.09 - (this.nedavno.includes(a) ? 8 : 0) - (this.nedavno.includes(b) ? 8 : 0) - (this.usecka(a.poloha, b.poloha) < this.st.polomer ? 7 : 0) - (strili === 0 ? 25 : 0)
        v.push({ v: w, n: { t, vaha: strili ? 22 : 8, druh: 'stret', od: a, na: b, lod: -1, bod: null } })
      }
    }
    return v.sort((x, y) => y.v - x.v).slice(0, 3).map((x) => x.n)
  }

  /** Vyhlazené polohy útočníka a cíle. */
  private akteri(z: Zaber, k: number) {
    const n = z.n; if (!n) return
    if (n.lod >= 0 && n.na && this.fl.zivy[n.na.start + n.lod]) this.fl.poloha(n.na.start + n.lod, B)
    else if (n.lod >= 0 && k < 1) B.copy(this.podB)
    else if (n.na) B.copy(n.na.poloha); else if (n.bod) B.copy(n.bod); else B.copy(this.st.stred)
    if (n.hrdina !== undefined && this.fl.zivy[n.hrdina]) this.fl.poloha(n.hrdina, A)
    else if (n.od && n.od.zivych > 0) A.copy(n.od.poloha)
    else if (k < 1) A.copy(this.podA); else A.copy(B).add(Q.set(260, 60, 260))
    this.podA.lerp(A, k); this.podB.lerp(B, k)
  }

  /** Postavení i s pootočením kolem cíle a s couvnutím kvůli spodní liště. */
  private postavZ(z: Zaber, u: number, p: T.Vector3, l: T.Vector3) {
    this.postav(z, u, p, l)
    if (z.uhel && z.druh !== 'stret' && z.druh !== 'zlom' && z.druh !== 'obrys' && z.druh !== 'prulet' && z.druh !== 'odlet' && z.druh !== 'rada' && z.druh !== 'paluba' && z.druh !== 'stopar') p.sub(l).applyAxisAngle(N, z.uhel * z.strana).add(l)
    if (z.druh !== 'paluba') p.sub(l).multiplyScalar(1 + this.posun * 1.7).add(l)   // volná část obrazu nad lištou je nižší
  }
  /** Postavení kamery záběru v jeho čase u (s). */
  private postav(z: Zaber, u: number, p: T.Vector3, l: T.Vector3) {
    const n = z.n, r = z.strana, e = u / z.delka
    if (!n) return this.celek(u, p, l)
    A.copy(this.podA); B.copy(this.podB)
    const rA = n.od?.polomer ?? 60, rB = n.na?.polomer ?? 60
    D.copy(B).sub(A); const vzd = Math.max(1, D.length()); D.divideScalar(vzd)
    if (Math.abs(D.y) > 0.92) { D.x += 0.4; D.normalize() }
    S.crossVectors(D, N).normalize()
    const v = z.vyska
    switch (n.druh) {
      case 'smrt': {
        const d = n.na!.delka
        O.copy(B).sub(n.na!.poloha); if (O.length() < d * 0.6) O.copy(S).multiplyScalar(r).addScaledVector(D, -0.5); O.normalize()
        O.addScaledVector(S, r * (0.85 + e * 0.35)).addScaledVector(D, -0.55 + e * 0.3); O.y += 0.3 * v; O.normalize()
        p.copy(B).addScaledVector(O, d * (3.9 + e * 1.5)); l.copy(B).addScaledVector(D, -d * 0.3); return
      }
      case 'stret': {
        if (vzd > 480) { // daleko od sebe: přes rameno jednoho podél paprsků na druhého
          const d = rA * 0.95 + 70; p.copy(A).addScaledVector(D, -d + e * 30).addScaledVector(S, r * (rA * 0.75 + 30)); p.y += (rA * 0.45 + 26) * v; l.copy(A).lerp(B, 0.62); return
        }
        const w = vzd / 2 + (rA + rB) * 0.55, d = Math.max(130, w * 1.28 * Math.max(1, 1.45 / this.pomer)), a = 0.32 + z.uhel - e * 0.22
        p.copy(A).lerp(B, 0.5); l.copy(p)
        p.addScaledVector(S, r * d * Math.cos(a)).addScaledVector(D, -d * Math.sin(a)); p.y += d * 0.24 * v; return
      }
      case 'obrys': { // slunce za svazem, trochu stranou od středu
        O.copy(this.slunce).negate().addScaledVector(Q.crossVectors(this.slunce, N).normalize(), r * (0.30 + 0.10 * z.uhel) - e * 0.10).addScaledVector(N, 0.10 * v).normalize()
        p.copy(B).addScaledVector(O, (rB * 1.7 + 90) * Math.max(1, 1.2 / this.pomer)); l.copy(B).addScaledVector(N, rB * 0.12); return
      }
      case 'prulet': { // kamera se sune podél trupu bitevní lodi
        const d = n.na!.delka; Q.copy(n.na!.celo); S.crossVectors(Q, N).normalize()
        p.copy(B).addScaledVector(Q, d * (1.15 - e * 1.9)).addScaledVector(S, r * d * (0.95 + 0.25 * z.uhel)).addScaledVector(N, d * 0.30 * v); l.copy(B).addScaledVector(Q, d * (0.25 - e * 0.35)); return
      }
      case 'hrdina': { // přes bok pojmenované lodi na toho, koho právě ničí
        const d = n.od!.delka; p.copy(A).addScaledVector(D, -d * (1.55 - e * 0.35)).addScaledVector(S, r * d * (1.25 + 0.3 * z.uhel)); p.y += d * 0.55 * v; l.copy(A).addScaledVector(D, Math.min(vzd, d * 3)); return
      }
      case 'kuzel': case 'roj':
        p.copy(A).addScaledVector(D, -(rA * 1.05 + 46) + e * 26).addScaledVector(S, r * (rA * 0.55 + 14)); p.y += (rA * 0.45 + 16) * v
        l.copy(A).lerp(B, 0.8); return
      case 'torpeda': case 'souboj':
        if (vzd < 430 || n.druh === 'torpeda' && vzd < 520) {
          p.copy(A).addScaledVector(D, -(rA * 0.9 + 60) + e * 34).addScaledVector(S, r * (rA * 0.9 + 34 + e * 18)); p.y += (rA * 0.5 + 30) * v
          l.copy(A).lerp(B, 0.66)
        } else {
          p.copy(B).addScaledVector(D, rB * 0.8 + 70 - e * 24).addScaledVector(S, r * (rB * 1.15 + 60)); p.y += (rB * 0.5 + 32) * v
          l.copy(B).lerp(A, 0.24)
        }
        return
      case 'podelna': // podél řady: kamera vedle dráhy střely, za cílem vidět dlouhou řadu lodí
        p.copy(B).addScaledVector(D, -(rB * 1.25 + 78) + e * 20).addScaledVector(S, r * (rB * 0.62 + 34)); p.y += (rB * 0.42 + 26) * v
        l.copy(B).addScaledVector(D, rB * 0.35); return
      case 'paluba': { // z nástavby přes příď na nepřítele
        const s = n.na!, d = s.delka, f = this.fl.pridFwd(s.start + n.lod, Q); S.crossVectors(f, N).normalize()
        p.copy(B).addScaledVector(f, -d * (0.46 - 0.10 * e)).addScaledVector(S, r * d * 0.25); p.y += d * (0.33 + 0.03 * e)
        l.copy(B).addScaledVector(f, d * 6); l.y += d * 0.1; return
      }
      case 'stopar': { // těsně za stíhačem
        const s = n.na!, d = s.delka, f = this.fl.pridFwd(s.start + n.lod, Q); S.crossVectors(f, N).normalize()
        p.copy(B).addScaledVector(f, -d * (4.2 - e * 0.8)).addScaledVector(S, r * d * 0.8); p.y += d * 1.1; l.copy(B).addScaledVector(f, d * 2.2); return
      }
      case 'rada': { // těsně vedle krajní lodi, řada ubíhá do dálky a za ní nepřítel
        const s = n.na!, d = Math.max(16, s.delka); Q.copy(s.celo); S.copy(s.osaX); O.copy(s.osaY)
        const sir = s.formaceB === 'stena' ? 0.92 : 0.8
        p.copy(B).addScaledVector(S, r * (rB * sir + d * 1.5 - e * d * 0.9)).addScaledVector(Q, -d * (1.9 + z.uhel * 1.6) + e * d * 1.4).addScaledVector(O, (rB * 0.16 + d * 0.7) * v)
        l.copy(B).addScaledVector(S, -r * rB * 0.25).addScaledVector(Q, rB * 0.75); if (n.od) l.lerp(A, mez(rB / vzd, 0.12, 0.34)); return
      }
      case 'reakce': { // od zkázy zpátky na ty, kdo se dívají
        Q.copy(A).sub(B).normalize(); S.crossVectors(Q, N).normalize(); const d = Math.max(90, rB * 1.9)
        p.copy(B).addScaledVector(Q, d).addScaledVector(S, r * d * (0.35 - 0.15 * e)); p.y += d * 0.12; l.copy(B); return
      }
      case 'stit': { // bublina přes celý obraz, sotva se vejde
        const R = this.st.polomer, d = R * (2.75 + 0.35 * e), a = z.k * 6.28 + u * 0.05
        p.copy(this.st.stred); p.x += Math.cos(a) * d; p.z += Math.sin(a) * d; p.y += d * 0.3 * v; l.copy(this.st.stred); return
      }
      case 'jadro': { // celá pevnost, zpočátku blízko, pak couvá před výbuchem
        const R = this.st.polomer, d = R * (3.0 + 2.6 * hladce(u, 1.5, 5)), a = z.k * 6.28 + u * 0.035
        p.copy(this.st.stred); p.x += Math.cos(a) * d; p.z += Math.sin(a) * d; p.y += d * 0.22 * v; l.copy(this.st.stred); return
      }
      case 'odlet': { // zezadu přes lodě do průchodu, bez průchodu z boku podél letu
        const m = this.pruchod?.zona, s = n.na!; Q.copy(m && s.poloha.distanceTo(m.poloha) < m.polomer * 2.5 ? m.osa : s.celo); S.crossVectors(Q, N).normalize(); O.copy(m ? m.poloha : s.poloha)
        const K = m ? this.pruchod!.kruh : rB; p.copy(O).addScaledVector(Q, -(K * 2.5 + rB * 0.5) + e * 22).addScaledVector(S, r * (K * 0.95 + 20)); p.y += K * 0.5 * v; l.copy(O).addScaledVector(Q, K * 0.4); return
      }
      case 'posily': case 'prebeh': case 'kousek': { // čelní tříčtvrteční pohled, svaz přes celý obraz
        const s = n.na!, d = Math.max(110, rB * (n.druh === 'kousek' ? 3.1 : 2.5)) * Math.max(1, 1.35 / this.pomer), a = 0.62 + z.uhel - e * 0.28
        Q.copy(s.celo).setY(0); if (Q.lengthSq() < 0.01) Q.set(0, 0, 1); Q.normalize(); S.crossVectors(Q, N)
        p.copy(B).addScaledVector(Q, Math.cos(a) * d).addScaledVector(S, r * Math.sin(a) * d); p.y += d * 0.26 * v; l.copy(B); return
      }
      case 'zlom': {
        const a = 0.7 + z.uhel + e * 0.35
        p.copy(B).addScaledVector(D, -Math.cos(a) * (rB * 1.9 + 95)).addScaledVector(S, r * Math.sin(a) * (rB * 1.9 + 95)); p.y += (rB * 0.55 + 40) * v
        l.copy(B); return
      }
      default: {
        const a = z.k * 6.28 + e * 0.3, d = this.st.polomer * 2.7
        p.copy(this.st.stred); p.x += Math.cos(a) * d; p.z += Math.sin(a) * d; p.y += d * 0.34 * v; l.copy(this.st.stred).lerp(B, 0.4)
      }
    }
  }

  /** Celkový pohled na bojiště, nízko a šikmo, pomalu krouží. */
  private celek(u: number, p: T.Vector3, l: T.Vector3) {
    let n = 0; l.set(0, 0, 0)
    for (const s of this.fl.svazy) if (s.vid > 0.5 && s.zivych > 0) { const w = s.stav === 'utek' ? 0.2 : 1; l.addScaledVector(s.poloha, w); n += w }
    if (n) l.divideScalar(n)
    let m = 0; for (const s of this.fl.svazy) if (s.vid > 0.5 && s.zivych > 0 && s.stav !== 'utek') m += s.poloha.distanceTo(l) + s.polomer * 0.6
    const R = mez(n ? m / Math.max(1, n) : 500, 220, 760), d = R * 1.95 * Math.max(1, 1.25 / this.pomer), a = this.az + u * 0.035
    l.y -= R * 0.05
    p.set(l.x + Math.sin(a) * d * 0.93, l.y + d * 0.36, l.z + Math.cos(a) * d * 0.93)
  }
  private pomer = 1.7
  /** podíl výšky, o který je střed záběru posunutý nad spodní lištu */
  posun = 0

  snimek(kam: T.PerspectiveCamera, dt: number, t: number, r: number, otres: number, otresKde: T.Vector3) {
    this.pomer = kam.aspect / (1 + this.posun * 1.6); this.cas += dt
    if (!this.zaber) this.novy(t, r)
    let z = this.zaber!
    z.cas += dt
    const velka = z.cas > 3 && z.n && z.n.vaha < 70 ? this.namety.some((n) => n.vaha >= 75 && n.t > t && n.t < t + 1.2 * r) : false
    const vrchol = z.cas > 0.8 && (z.n?.vaha ?? 0) < 150 && this.namety.some((n) => n.vaha >= 150 && n.t > t && n.t < t + 0.9 * r)
    if ((z.cas >= z.delka || velka || vrchol) && t < this.delkaKola - 0.5 * r) { this.novy(t, r); z = this.zaber! }
    this.akteri(z, 1 - Math.exp(-dt * (z.druh === 'prulet' || z.druh === 'smrt' || z.druh === 'paluba' || z.druh === 'hrdina' ? 14 : z.druh === 'rada' ? 6 : z.druh === 'stopar' ? 16 : 2.2)))
    this.postavZ(z, z.cas, P, L)
    // nikdy uvnitř lodi
    const b = this.fl.nejblizsi(P, O)
    const mez_ = z.druh === 'prulet' ? 0.85 : z.druh === 'hrdina' ? 1.1 : z.druh === 'paluba' ? 0.4 : z.druh === 'stopar' ? 1.5 : 2.1
    if (b < mez_) { const j = O.length() || 1; Q.copy(O).multiplyScalar((mez_ - b) * (j / Math.max(0.2, b)) / j) } else Q.set(0, 0, 0)
    if (P.distanceTo(this.st.stred) < this.st.polomer * 1.25) { O.copy(P).sub(this.st.stred); const j = O.length() || 1; Q.addScaledVector(O, (this.st.polomer * 1.25 - j) / j) }
    this.uhyb.lerp(Q, z.cas < 0.05 ? 1 : 1 - Math.exp(-dt * 3)); P.add(this.uhyb)
    if (this.prolnuti < 1) { this.prolnuti = Math.min(1, this.prolnuti + dt / 1.5); const e = hladce(this.prolnuti, 0, 1); P.lerpVectors(this.odPol, Q.copy(P), e); L.lerpVectors(this.odPoh, Q.copy(L), e) }
    this.poloha.copy(P); this.pohled.copy(L)
    this.vzdalenost = P.distanceTo(L); const chciH = z.druh === 'smrt' ? 0.75 : z.druh === 'prulet' ? 0.9 : z.druh === 'paluba' ? 0.35 : z.druh === 'hrdina' ? 0.2 : 0
    this.hloubka += (chciH - this.hloubka) * (1 - Math.exp(-dt * 3))
    kam.position.copy(P); kam.up.set(0, 1, 0)
    const c = this.cas, d = P.distanceTo(L)
    L.x += Math.sin(c * 0.9) * d * 0.0022; L.y += Math.sin(c * 1.27 + 1) * d * 0.0018
    if (otres > 0.01) { const s = otres * otres * d * 0.022 * (220 / (220 + P.distanceTo(otresKde))); L.x += Math.sin(c * 61) * s; L.y += Math.sin(c * 73 + 2) * s; L.z += Math.sin(c * 67 + 4) * s }
    kam.lookAt(L); kam.updateMatrixWorld()
  }
  // ---- po kole: pomalý odjezd na celek obou flotil ----
  private odj = 1; private odjAz = 0.4
  /** skok = hráč přehrávání přeskočil: neletět z posledního záběru, rovnou ukázat celek */
  /** střed a poloměr planety ve scéně, pro závěr bez lodí */ planeta: T.Vector4 | null = null
  zacniOdjezd(kam: T.PerspectiveCamera, skok = false) {
    this.odPol.copy(kam.position); kam.getWorldDirection(D); this.odPoh.copy(kam.position).addScaledVector(D, 600); this.odj = skok ? 0.7 : 0; this.hloubka = 0
    // vždy ze strany hráče, a radši odtamtud, odkud svítí slunce, ať celek nekončí ve tmě
    const a = Math.atan2(kam.position.x, kam.position.z), sv = Math.atan2(this.slunce.x, Math.max(0.05, this.slunce.z)); this.odjAz = mez(a, -0.75, 0.75) * 0.3 + mez(sv, -0.75, 0.75) * 0.7
  }
  odjezd(kam: T.PerspectiveCamera, dt: number) {
    this.odj = Math.min(1, this.odj + dt / 4.5); this.odjAz += dt * 0.012
    const a = this.odjAz, el = 0.44; D.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)); S.set(Math.cos(a), 0, -Math.sin(a)); O.crossVectors(D, S)
    const ty = Math.tan((kam.fov * Math.PI) / 360) * 0.62, tx = Math.tan((kam.fov * Math.PI) / 360) * kam.aspect * 0.9
    const zive = this.fl.svazy.filter((s) => s.vid > 0.5 && s.zivych > 0 && s.stav === 'boj'); L.set(0, 0, 0)
    for (const s of zive) L.addScaledVector(s.poloha, 1 / zive.length)
    let d = 260
    for (const s of zive) { Q.copy(s.poloha).sub(L); const z = Q.dot(D); d = Math.max(d, z + (Math.abs(Q.dot(S)) + s.polomer) / tx, z + (Math.abs(Q.dot(O)) + s.polomer) / ty) }
    P.copy(L).addScaledVector(D, Math.min(d, 2600))
    // po průletu už na místě nikdo není: závěr patří okraji planety, ne prázdné tmě
    const pl = this.planeta
    if (!zive.length && pl && pl.y > -9e5) {
      Q.set(pl.x, pl.y, pl.z); const dal = Q.length() || 1; Q.divideScalar(dal); P.copy(Q).multiplyScalar(-220)
      L.copy(Q).multiplyScalar(1000); L.y += 1000 * Math.tan(Math.asin(Math.min(0.8, pl.w / dal))) * 0.75
    }
    const e = hladce(this.odj, 0, 1); P.lerpVectors(this.odPol, Q.copy(P), e); L.lerpVectors(this.odPoh, Q.copy(L), e)
    kam.position.copy(P); kam.up.set(0, 1, 0); kam.lookAt(L); kam.updateMatrixWorld()
  }
  /** Koho popsat ve filmu: útočníka a cíl; u obrazových záběrů nikoho. */
  akteriZaberu(): (SvazScena | null)[] {
    const z = this.zaber, n = z?.n; if (!z || !n || z.cas < 0.25 || this.prolnuti < 0.6 || n.druh === 'obrys' || n.druh === 'prulet' || n.druh === 'jadro' || n.druh === 'paluba' || n.druh === 'stopar') return []
    return n.druh === 'smrt' ? [n.na] : [n.od, n.na].filter(Boolean)
  }
  popis() { return this.zaber ? this.zaber.druh : '' }
}

/** Průlet v menu: uzavřená křivka kolem flotily, jeden oběh asi 100 s. */
export class Prulet {
  private p = new T.CatmullRomCurve3([[-230, 40, -270], [-60, -26, -140], [115, 30, -95], [330, 80, 10], [190, 60, 420], [-120, 130, 480], [-390, 150, 250], [-420, 85, -60]].map((x) => new T.Vector3(...(x as [number, number, number]))), true, 'centripetal')
  private l = new T.CatmullRomCurve3([[10, 0, 60], [120, 0, 40], [-80, 10, 40], [-40, 0, 90], [-40, -10, -160], [40, -30, -60], [60, -10, 0], [40, 0, 60]].map((x) => new T.Vector3(...(x as [number, number, number]))), true, 'centripetal')
  private c = 0.06
  constructor(private fl: Flotila) {}
  private uhyb = new T.Vector3()
  snimek(kam: T.PerspectiveCamera, dt: number) {
    this.c = (this.c + dt / 110) % 1
    this.p.getPoint(this.c, P); this.l.getPoint(this.c, L)
    const b = this.fl.nejblizsi(P, O)
    Q.set(0, 0, 0); if (b < 1.9) { const j = O.length() || 1; Q.copy(O).multiplyScalar((1.9 - b) / Math.max(0.3, b) * Math.min(1, 40 / j)) }
    this.uhyb.lerp(Q, 1 - Math.exp(-dt * 1.2)); P.add(this.uhyb)
    kam.position.copy(P); kam.up.set(0, 1, 0); kam.lookAt(L); kam.updateMatrixWorld()
  }
  nastav(c: number) { this.c = c }
}
void ({} as Udalost)
