/**
 * Všechny lodě bitvy: poloha každé lodi, přelety mezi formacemi, vraky a roztřídění do instancí podle velikosti na obrazovce.
 * Stav drží v plochých polích, za snímek nic nealokuje.
 */
import * as T from 'three'
import { nahoda, nasej, otisk } from '../fyzika/nahoda'
import { chladne } from '../fyzika/teplota'
import { DELKA_KOLA, TRIDY } from '../../jadro/data'
import type { Formace, Kousek, StavBitvy, Strana, Svaz, Trida, Vec3, ZaznamKola } from '../../jadro/typy'
import { BARVA, type Sdilene } from '../sdilene'
import { mistaFormace, polomerFormace, sum } from './formace'
import type { Stiny } from '../svet/stiny'
import { KOUSEK_BARVA } from '../znaky'
import { Davka, materialDucha, materialLodi, materialStinu } from './material'
import { Modely, nahradniLod, najdiTrysky, oznacVeze, type Index } from './modely'
import type { Jmena } from './jmena'
import { VEZE } from './veze'
import type { Cary } from '../boj/cary'
import { tvarZ, type Fyzika } from '../fyzika/fyzika'
import type { Tvar as TvarTelesa } from '../fyzika/tvar'

/**
 * Loď jako hmota: smer = jak moc natáčí příď do vlastního letu, let = jak tuze drží místo ve formaci (1/s), tah = největší zrychlení motorů,
 * otaceni = jak rychle srovná příď (1/s; malé číslo = velký moment setrvačnosti), naklon = náklon na jednotku bočního zrychlení a jeho mez.
 */
const HMOTA: Record<Trida, { smer: number; let: number; tah: number; otaceni: number; naklon: number; mez: number; houp: number }> = {
  stihaci: { smer: 0.07, let: 3.6, tah: 220, otaceni: 7.5, naklon: 0.030, mez: 1.15, houp: 0.5 }, fregaty: { smer: 0.03, let: 2.6, tah: 80, otaceni: 3.4, naklon: 0.030, mez: 0.6, houp: 0.12 },
  torpedovci: { smer: 0.03, let: 2.4, tah: 75, otaceni: 3.1, naklon: 0.030, mez: 0.6, houp: 0.1 }, krizniky: { smer: 0.014, let: 1.9, tah: 42, otaceni: 1.9, naklon: 0.024, mez: 0.34, houp: 0.05 },
  bitevni: { smer: 0.008, let: 1.35, tah: 24, otaceni: 1.0, naklon: 0.016, mez: 0.16, houp: 0.022 }, transporty: { smer: 0.009, let: 1.4, tah: 20, otaceni: 0.95, naklon: 0.014, mez: 0.14, houp: 0.03 },
}
/** Poloviční šířka a výška trupu v délkách lodi, kde sedí manévrovací trysky. */
const BOKY: Record<Trida, [number, number]> = { stihaci: [0.10, 0.06], fregaty: [0.10, 0.08], torpedovci: [0.10, 0.07], krizniky: [0.09, 0.075], bitevni: [0.12, 0.095], transporty: [0.12, 0.10] }

/** Jak rychle posádka srovná loď po nárazu nebo tlakové vlně (1/s). */
const VRATNOST: Record<Trida, number> = { stihaci: 2.6, fregaty: 1.7, torpedovci: 1.7, krizniky: 1.15, bitevni: 0.75, transporty: 0.8 }

export interface SvazScena {
  id: string; jmeno: string; strana: Strana; trida: Trida; vlajkova: boolean
  /** strana, která lodě postavila: podle ní je model a plechy, barva jde vždy podle `strana` */
  puvod: Strana
  velitel: string | null; kousek: Kousek | null
  start: number; n: number; delka: number; rozestup: number
  poloha: T.Vector3; celo: T.Vector3; rychlost: T.Vector3
  osaX: T.Vector3; osaY: T.Vector3; osaZ: T.Vector3
  formaceA: Formace; formaceB: Formace; prechod: number; polomer: number
  stav: 'boj' | 'utek' | 'pryc'; zivych: number
  /** 0 = není v prostoru, 1 = je; mezi tím skok dovnitř/ven */
  vid: number; vidCil: number
  /** kam míří věže svazu (bod ve scéně), jak moc jsou natočené a do kdy mají cíl */
  mir: T.Vector3; mirCil: T.Vector3; mira: number; miraDo: number
  /** 0 = jen kontakt na radaru, 1 = určený svaz; mezi tím se zaostřuje */
  urcen: number; urcenCil: number
  /** nájezdy stíhačů: na koho a jak moc */
  najezdNa: SvazScena | null; najezd: number; najezdDo: number
  /** čas scény, kdy svaz přeběhl (lodě přebarvují jedna po druhé); -1e3 = už dávno */
  prebeh: number
  /** kousky: světelná stopa za loděmi, přeludy kolem svazu, zlatý jas, blikání z rušení (0..1) */
  stopa: number; prelud: number; zlato: number; rusen: number
  sady: { barva: Strana; ted: Sada; stara: Sada; vlajka: Sada | null } | null
  snimky: { t: Float32Array; p: Float32Array; c: Float32Array; k: Float32Array } | null
}

/** p = těžiště kusu, stred = kde to těžiště v lodi leží (v délkách lodi), dil = zvláštní model kusu nebo -1 */
export interface Vrak { svaz: SvazScena; lod: number; /** řez: náklon roviny, střed a poloviční tloušťka kusu; tloušťka 0 = hotový díl */ rez: [number, number, number, number]; /** kus vlajkového modelu */ vlajka: boolean; p: T.Vector3; v: T.Vector3; q: T.Quaternion; osa: T.Vector3; tocivost: number; t0: number; meritko: number; stred: T.Vector3; dil: number; /** těleso ve fyzice, -1 = letí jen rovně */ telo: number; vek: number }
/** Geometrie jednoho modelu a dávky v konkrétní barvě strany. */
interface Tvar { trida: Trida; lod: (T.BufferGeometry | null)[]; nahrada: T.BufferGeometry; stin: Davka; trysky: { usti: number[][]; stred: number[] } | null; dily: { g: T.BufferGeometry; stred: T.Vector3 }[]; nahrano: boolean }
interface Sada { tvar: Tvar; lod: Davka[]; dily: Davka[]; puvod: Strana; barva: Strana }

const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), koule = new T.Sphere()
const PRAH = [120, 30, 9]                  // px délky lodi pro LOD0, 1, 2; pod BOD jen světlo
const BOD = 3.2
/** dlaždic plechu na délku lodi */
const DLAZDIC: Record<Trida, number> = { stihaci: 2.2, fregaty: 2.6, torpedovci: 2.6, krizniky: 4, bitevni: 6, transporty: 5 }
/** velké lodě stojí těsněji, zvětšují se méně, aby se neprotnuly */
const ZVETSENI: Record<Trida, number> = { stihaci: 1, fregaty: 0.95, torpedovci: 0.95, krizniky: 0.8, bitevni: 0.45, transporty: 0.5 }
/** o kolik je vlajková bitevní loď větší než ostatní */
const VLAJKA = 1.16
const STROP = [[2, 34, 260], [5, 90, 520], [42, 440, 1900]] as const   // podle kvality: nejvýš lodí v LOD0, 1, 2

export class Flotila {
  readonly skupina = new T.Group()
  svazy: SvazScena[] = []
  /** změna sestavy (nový svaz, nová bitva) */
  verze = 0
  /** pojmenované lodě; null = žádné nejsou */
  jmenovite: Jmena | null = null
  podle = new Map<string, SvazScena>()
  n = 0
  P = new Float32Array(0); V = new Float32Array(0); Q = new Float32Array(0)
  zivy = new Uint8Array(0); trup = new Float32Array(0); trupA = new Float32Array(0); trupB = new Float32Array(0)
  zar = new Float32Array(0); S = new Float32Array(0); lodLod = new Uint8Array(0)
  /** 1 = loď dostala smrtelnou ránu a dohořívá (velké lodě umírají déle) */
  umira = new Uint8Array(0)
  onPrilet: ((s: SvazScena) => void) | null = null
  /** přídavný tah motorů (v menu flotila letí) */
  tah = 0
  /** přidá další svítící čáry (majáky stanice) */
  navic: ((z: Cary) => void) | null = null
  svazLodi = new Uint16Array(0)
  /** výchylka kolem dráhy ze záznamu: posun, jeho rychlost, natočení (malé úhly ve světě), jeho rychlost */
  K = new Float32Array(0); KV = new Float32Array(0); U = new Float32Array(0); UV = new Float32Array(0)
  fyzika: Fyzika | null = null
  /** skutečná úhlová rychlost, úhlové zrychlení v osách lodi (z něj hoří trysky) a zrychlení po přídi */
  OM = new Float32Array(0); AL = new Float32Array(0); AF = new Float32Array(0)
  /** proudy z trysek nejbližších lodí pro částice */
  proudy: { zacni(): void; pridej(x: number, y: number, z: number, dx: number, dy: number, dz: number, sila: number, dosah: number): void } | null = null
  vraky: Vrak[] = []
  onOdlet: ((s: SvazScena) => void) | null = null
  private tvary = new Map<string, Tvar>(); private sady = new Map<string, Sada>()
  /** podle původu a barvy: [zblízka s plechy, v dálce] */
  private mat = new Map<string, [T.ShaderMaterial, T.ShaderMaterial]>()
  private matDuch: T.ShaderMaterial; private duchove = new Map<Tvar, Davka>()
  private kvalita = 2
  /** až po začátku bitvy se dotahují nejpodrobnější modely a rozlámané díly */
  private detail = false
  /** poslední zásah: místo v osách lodi a žár */
  Z = new Float32Array(0)
  private matStin = materialStinu()
  private prah = [...PRAH]
  private frustum = new T.Frustum()
  private vzorek = new Uint32Array(4)
  /** zvětšení malých lodí v dálce, ať je formace čitelná */
  zvetseni = 1

  constructor(private sd: Sdilene, private modely: Modely, private sumTex: T.Texture, private plechy: Record<Strana, { value: T.Texture }>, private zare: Cary, private stiny: Stiny, kvalita: number) {
    this.kvalita = kvalita; this.matDuch = materialDucha(sd)
    this.skupina.matrixAutoUpdate = false
  }

  nastavKvalitu(kvalita: number) {
    this.kvalita = kvalita
    const stare = [...this.mat.values()]; this.mat.clear()
    for (const x of this.sady.values()) { const m = this.material(x.puvod, x.barva); x.lod.forEach((d, l) => { d.sit.material = m[l < 2 ? 0 : 1] }); for (const d of x.dily) d.sit.material = m[0] }
    for (const p of stare) for (const x of p) x.dispose()
  }
  private material(puvod: Strana, barva: Strana) {
    const k = puvod + barva; let m = this.mat.get(k)
    if (!m) { const f = (detail: boolean) => materialLodi(this.sd, BARVA[barva], this.sumTex, this.plechy[puvod], { detail, veze: detail, kvalita: this.kvalita, jas: 0.6 }); this.mat.set(k, (m = [f(true), f(false)])) }
    return m
  }
  /** Tvar modelu; dokud nedojede, drží místo náhradní loď. */
  private tvar(model: string, trida: Trida): Tvar {
    let t = this.tvary.get(model)
    if (!t) {
      const g = nahradniLod(trida), st = new Davka(g, this.matStin); this.stiny.scena.add(st.sit)
      t = { trida, lod: [null, null, null, null], nahrada: g, stin: st, trysky: null, dily: [], nahrano: false }; this.tvary.set(model, t)
    }
    return t
  }
  private sada(model: string, trida: Trida, puvod: Strana, barva: Strana): Sada {
    const k = model + '|' + puvod + '|' + barva; let x = this.sady.get(k)
    if (!x) {
      const t = this.tvar(model, trida), m = this.material(puvod, barva)
      x = { tvar: t, puvod, barva, lod: [0, 1, 2, 3].map((l) => new Davka(this.nej(t, l), m[l < 2 ? 0 : 1])), dily: [] }
      for (const d of x.lod) this.skupina.add(d.sit)
      this.doplnDily(x); this.sady.set(k, x)
    }
    return x
  }
  private doplnDily(x: Sada) { for (let i = x.dily.length; i < x.tvar.dily.length; i++) { const d = new Davka(x.tvar.dily[i].g, this.material(x.puvod, x.barva)[0], 4); x.dily.push(d); this.skupina.add(d.sit) } }
  /** Nejbližší stupeň podrobnosti, který už je nahraný. */
  private nej(t: Tvar, l: number): T.BufferGeometry { for (const k of [l, l + 1, l - 1, l + 2, l - 2, l + 3, l - 3]) if (t.lod[k]) return t.lod[k]!; return t.nahrada }
  /** První loď svazu s vlastním modelem: Haasův Bastion a Kraheho loď, ať bojuje na kterékoli straně. */
  private modelVlajky(s: SvazScena): string | null { return s.trida !== 'bitevni' ? null : s.velitel === 'haas' ? 'vlajka-hrac' : s.velitel === 'krahe' ? 'vlajka-souper' : null }
  private sadySvazu(s: SvazScena) {
    if (s.sady?.barva === s.strana) return s.sady
    const m = TRIDY[s.trida].model[s.puvod], vl = this.modelVlajky(s), jina: Strana = s.strana === 'hrac' ? 'souper' : 'hrac'
    const ted = this.sada(m, s.trida, s.puvod, s.strana)
    return (s.sady = { barva: s.strana, ted, stara: s.prebeh > 0 ? this.sada(m, s.trida, s.puvod, jina) : ted, vlajka: vl && this.tvary.get(vl)?.nahrano ? this.sada(vl, s.trida, s.puvod, s.strana) : null })
  }

  /** Nová bitva. */
  async zaloz(st: StavBitvy, postup?: (p: number) => void): Promise<void> {
    this.vycisti()
    this.detail = false
    for (const z of st.svazy) this.pridejSvaz(z)
    this.srovnej(st, true)
    await this.pripravModely(postup)
  }

  private pridejSvaz(z: Svaz): SvazScena {
    this.verze++
    const d = TRIDY[z.trida], n0 = this.n, n = n0 + z.lode.length, k = this.svazy.length
    const s: SvazScena = {
      id: z.id, jmeno: z.jmeno, strana: z.strana, puvod: z.id[0] === 's' ? 'souper' : z.id[0] === 'h' ? 'hrac' : z.strana, velitel: z.velitel ?? null, kousek: z.kousek ?? null, trida: z.trida, vlajkova: z.vlajkova, start: n0, n: z.lode.length, delka: d.delka, rozestup: d.rozestup,
      poloha: new T.Vector3(...z.poloha), celo: new T.Vector3(...z.celo), rychlost: new T.Vector3(),
      osaX: new T.Vector3(1, 0, 0), osaY: new T.Vector3(0, 1, 0), osaZ: new T.Vector3(0, 0, 1),
      formaceA: z.formace, formaceB: z.formace, prechod: 1, polomer: polomerFormace(z.formace, z.lode.length, d.rozestup),
      stav: z.stav, zivych: 0, vid: 0, vidCil: 0, mir: new T.Vector3(), mirCil: new T.Vector3(), mira: 0, miraDo: -1, urcen: z.strana === 'souper' && z.urceny === false ? 0 : 1, urcenCil: z.strana === 'souper' && z.urceny === false ? 0 : 1, najezdNa: null, najezd: 0, najezdDo: 0, snimky: null, prebeh: -1e3, stopa: 0, prelud: 0, zlato: 0, rusen: 0, sady: null,
    }
    const f = (a: Float32Array, m: number) => { const b = new Float32Array(n * m); b.set(a); return b }
    this.P = f(this.P, 3); this.V = f(this.V, 3); this.Q = f(this.Q, 4); this.Z = f(this.Z, 4); this.K = f(this.K, 3); this.KV = f(this.KV, 3); this.U = f(this.U, 3); this.UV = f(this.UV, 3); this.OM = f(this.OM, 3); this.AL = f(this.AL, 3); this.AF = f(this.AF, 1)
    this.trup = f(this.trup, 1); this.trupA = f(this.trupA, 1); this.trupB = f(this.trupB, 1); this.zar = f(this.zar, 1); this.S = f(this.S, 1)
    const u = (a: Uint8Array) => { const b = new Uint8Array(n); b.set(a); return b }
    this.zivy = u(this.zivy); this.umira = u(this.umira); this.lodLod = u(this.lodLod)
    const w = new Uint16Array(n); w.set(this.svazLodi); this.svazLodi = w
    for (let i = n0; i < n; i++) { this.S[i] = sum(i - n0, k * 13 + 5); this.svazLodi[i] = k; this.lodLod[i] = 3 }
    this.n = n; this.svazy.push(s); this.podle.set(s.id, s)
    this.osy(s, 1); this.usad(s)
    return s
  }

  /** Srovná stav lodí se stavem bitvy. skok = okamžitě na místo. */
  srovnej(st: StavBitvy, skok: boolean, cas = 0) {
    let novy = false
    for (const s of this.svazy) if (!st.svazy.some((z) => z.id === s.id)) this.odlet(s, skok)
    for (const z of st.svazy) {
      let s = this.podle.get(z.id)
      // souboj na dálku: kontakt je do určení jen zástupce, pak přijde jiná třída a jiný počet lodí
      const stary = s && (s.trida !== z.trida || s.n !== z.lode.length) ? s : null, vid = stary?.vid ?? 0, vidCil = stary?.vidCil ?? 0
      if (stary) { stary.id += '?'; stary.vid = stary.vidCil = stary.zivych = 0; this.zivy.fill(0, stary.start, stary.start + stary.n); this.podle.delete(z.id); s = undefined }
      const cerstvy = !s || s.zivych === 0
      if (!s) { s = this.pridejSvaz(z); novy = true; s.vid = vid; s.vidCil = vidCil }
      s.urcenCil = z.strana === 'souper' && z.urceny === false ? 0 : 1; if (skok || s.urcenCil < s.urcen) s.urcen = s.urcenCil
      s.snimky = null; s.stav = z.stav; s.velitel = z.velitel ?? null; s.kousek = z.kousek ?? null
      if (s.strana !== z.strana) this.prebehni(s, z.strana, skok || s.vid === 0 ? -1e3 : cas)
      s.formaceA = s.formaceB = z.formace; s.prechod = 1; s.najezdDo = 0
      s.poloha.set(...z.poloha); s.rychlost.set(0, 0, 0)
      if (z.celo[0] || z.celo[1] || z.celo[2]) s.celo.set(...z.celo).normalize()
      const cil = z.prilet > st.kolo || z.stav === 'pryc' ? 0 : 1
      const prilet = cil === 1 && s.vidCil === 0 && !skok
      if (cil === 0) this.odlet(s, skok); else { s.vidCil = 1; if (skok) s.vid = 1 }
      let ziv = 0
      for (let i = 0; i < s.n; i++) {
        const j = s.start + i, h = z.lode[i] ?? 0
        if (h > 0) { this.zivy[j] = 1; this.umira[j] = 0; ziv++ } else if (this.zivy[j]) {
          if (this.umira[j]) { ziv++; continue }          // právě dohořívá, zanikne sama
          this.znic(s, i, cas, s.trida !== 'stihaci' && s.vid > 0, true)
        }
        this.trup[j] = this.trupA[j] = this.trupB[j] = h
      }
      s.zivych = ziv
      s.polomer = polomerFormace(z.formace, s.n, s.rozestup)
      if (skok || (cerstvy && s.vid === 0)) { this.osy(s, 1); this.usad(s) }
      if (prilet) this.onPrilet?.(s)
    }
    if (novy) void this.pripravModely()
    // vraky lodí, které ve stavu žijí (přehrání kola znovu), zmizí
    this.vraky = this.vraky.filter((w) => { const z = this.zivy[w.svaz.start + w.lod]; if (z) this.fyzika?.zahodVrak(w.telo); return !z })
  }

  /** Nový svaz uprostřed přehrávání: přiletí skokem, zbytek bitvy se nehne. */
  pridejPosily(z: Svaz, cas: number) {
    let s = this.podle.get(z.id)
    if (!s) { s = this.pridejSvaz(z); void this.pripravModely() }
    s.stav = z.stav; s.snimky = null; s.formaceA = s.formaceB = z.formace; s.prechod = 1; s.poloha.set(...z.poloha); s.rychlost.set(0, 0, 0)
    if (z.celo[0] || z.celo[1] || z.celo[2]) s.celo.set(...z.celo).normalize()
    let n = 0; for (let i = 0; i < s.n; i++) { const j = s.start + i, h = z.lode[i] ?? 0; this.zivy[j] = h > 0 ? 1 : 0; if (h > 0) n++; this.trup[j] = this.trupA[j] = this.trupB[j] = h }
    s.zivych = n; s.polomer = polomerFormace(z.formace, s.n, s.rozestup); this.osy(s, 1); this.usad(s)
    if (s.vidCil === 0) { s.vidCil = 1; this.onPrilet?.(s) }
  }
  /** Svaz mizí skokem: buď do bezpečí, nebo na útěku. */
  odlet(s: SvazScena, hned = false) {
    if (s.vidCil === 1 && s.vid > 0 && s.zivych > 0 && !hned) this.onOdlet?.(s)
    s.vidCil = 0; if (hned) s.vid = 0
  }
  /** Průzkum svaz určil: odrazy se sevřou a z nich se zaostří lodě. */
  urci(s: SvazScena) { s.urcenCil = 1 }
  kvat(j: number, q: T.Quaternion) { const k = j * 4; return q.set(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3]) }
  /** Svaz mění stranu: lodě přepínají světla a nátěr jedna po druhé od času t0. */
  prebehni(s: SvazScena, strana: Strana, t0: number) { if (s.strana === strana) return; s.strana = strana; s.prebeh = t0; s.sady = null }
  /** Jak moc je loď v prostoru: 0 pryč, 1 celá. Lodě svazu skáčou postupně podle semínka. */
  vidLodi(s: SvazScena, r: number) { return s.vid >= 1 ? 1 : Math.max(0, Math.min(1, s.vid * 1.75 - r * 0.75)) }

  /** Připraví kolo k přehrání. */
  nactiZaznam(z: ZaznamKola, cas: number) {
    this.srovnej(z.pred, this.vzdaleno(z.pred), cas)
    for (const s of this.svazy) {
      const po = z.po.svazy.find((x) => x.id === s.id), r = z.rozkazy.find((x) => x.svaz === s.id)
      s.formaceB = r?.formace ?? po?.formace ?? s.formaceA
      if (po && po.formace !== s.formaceB && po.stav === 'boj') s.formaceB = po.formace
      s.prechod = 0
      const m = z.snimky.length
      const sn = { t: new Float32Array(m), p: new Float32Array(m * 3), c: new Float32Array(m * 3), k: new Float32Array(m) }
      let posledni: Vec3 = [s.poloha.x, s.poloha.y, s.poloha.z], celo: Vec3 = [s.celo.x, s.celo.y, s.celo.z], prech = 0
      z.snimky.forEach((f, i) => {
        const a = f.svazy[s.id]
        if (a) { posledni = a.poloha; if (a.celo[0] || a.celo[1] || a.celo[2]) celo = a.celo; prech = a.prechod }
        sn.t[i] = f.t; sn.k[i] = prech
        for (let k = 0; k < 3; k++) { sn.p[i * 3 + k] = posledni[k]; sn.c[i * 3 + k] = celo[k] }
      })
      s.snimky = m ? sn : null
      if (po) for (let i = 0; i < s.n; i++) this.trupB[s.start + i] = po.lode[i] ?? 0
    }
  }
  private vzdaleno(st: StavBitvy) {
    return st.svazy.some((z) => { const s = this.podle.get(z.id); return !!s && (s.poloha.x - z.poloha[0]) ** 2 + (s.poloha.y - z.poloha[1]) ** 2 + (s.poloha.z - z.poloha[2]) ** 2 > 90 ** 2 })
  }

  /** Poloha svazu v čase t záznamu (Catmullův–Romův oblouk mezi snímky). */
  polohaV(s: SvazScena, t: number, cil: T.Vector3): T.Vector3 {
    const f = s.snimky
    if (!f || f.t.length < 2) return cil.copy(s.poloha)
    const m = f.t.length, krok = f.t[1] - f.t[0] || 0.5
    const x = Math.max(0, Math.min(m - 1.0001, t / krok)), i = x | 0, u = x - i
    const a = Math.max(0, i - 1) * 3, b = i * 3, c = Math.min(m - 1, i + 1) * 3, d = Math.min(m - 1, i + 2) * 3, p = f.p
    const h = (k: number) => 0.5 * (2 * p[b + k] + (p[c + k] - p[a + k]) * u + (2 * p[a + k] - 5 * p[b + k] + 4 * p[c + k] - p[d + k]) * u * u + (3 * p[b + k] - p[a + k] - 3 * p[c + k] + p[d + k]) * u * u * u)
    return cil.set(h(0), h(1), h(2))
  }

  /** Posun simulace o dt (čas scény). t = čas v záznamu, nebo null mimo přehrávání. */
  krok(dt: number, t: number | null, cas: number) {
    for (const s of this.svazy) {
      if (t !== null && s.snimky) {
        const f = s.snimky, m = f.t.length, krok = f.t[1] - f.t[0] || 0.5
        const x = Math.max(0, Math.min(m - 1.0001, t / krok)), i = x | 0, u = x - i, j = Math.min(m - 1, i + 1)
        v1.copy(s.poloha); this.polohaV(s, t, s.poloha)
        if (dt > 0) s.rychlost.copy(s.poloha).sub(v1).divideScalar(dt)
        s.prechod = f.k[i] + (f.k[j] - f.k[i]) * u
        s.celo.set(f.c[i * 3] * (1 - u) + f.c[j * 3] * u, f.c[i * 3 + 1] * (1 - u) + f.c[j * 3 + 1] * u, f.c[i * 3 + 2] * (1 - u) + f.c[j * 3 + 2] * u)
        if (s.celo.lengthSq() < 1e-4) s.celo.set(0, 0, s.strana === 'hrac' ? -1 : 1)
        s.celo.normalize()
      } else s.rychlost.multiplyScalar(Math.max(0, 1 - dt * 2))
      this.osy(s, 1 - Math.exp(-dt * 3))
      if (s.vid !== s.vidCil) s.vid = s.vidCil > s.vid ? Math.min(1, s.vid + dt / 1.5) : Math.max(0, s.vid - dt / 1.8)
      s.najezd += ((cas < s.najezdDo && s.najezdNa && s.najezdNa.zivych > 0 ? 1 : 0) - s.najezd) * (1 - Math.exp(-dt * 0.9))
      if (s.urcen < s.urcenCil) s.urcen = Math.min(1, s.urcen + dt / 1.6)
      // věže se otáčejí pomalu a po boji se vracejí do klidové polohy
      if (s.mira < 0.01) s.mir.copy(s.mirCil); else s.mir.lerp(s.mirCil, 1 - Math.exp(-dt * 0.9))
      s.mira = Math.max(0, Math.min(1, s.mira + (cas < s.miraDo ? 0.55 : -0.25) * dt))
      if (s.vid > 0) this.lode(s, dt, t, cas)
    }
    for (const w of this.vraky) {
      if (w.telo >= 0) continue
      const k = 1 - Math.exp(-dt * 0.12)
      w.p.addScaledVector(w.v, dt); w.v.multiplyScalar(1 - k)
      if (w.tocivost > 0.02) { q1.setFromAxisAngle(w.osa, w.tocivost * dt); w.q.premultiply(q1).normalize(); w.tocivost *= 1 - k * 0.4 }
    }
  }

  private osy(s: SvazScena, k: number) {
    const z = v1.copy(s.celo).negate()
    s.osaZ.lerp(z, k); if (s.osaZ.lengthSq() < 0.01) s.osaZ.copy(z); s.osaZ.normalize()
    v2.set(0, 1, 0); if (Math.abs(s.osaZ.y) > 0.97) v2.set(0, 0, -Math.sign(s.osaZ.y))
    s.osaX.crossVectors(v2, s.osaZ).normalize(); s.osaY.crossVectors(s.osaZ, s.osaX)
  }

  /** Místo lodi i ve svazu bez houpání a dohánění. */
  misto(s: SvazScena, i: number, cil: T.Vector3): T.Vector3 {
    const A = mistaFormace(s.formaceA, s.n, s.rozestup), B = mistaFormace(s.formaceB, s.n, s.rozestup), r = this.S[s.start + i]
    let e = Math.max(0, Math.min(1, s.prechod * 1.3 - r * 0.3)); e = e * e * (3 - 2 * e)
    const k = i * 3, x = A[k] + (B[k] - A[k]) * e, y = A[k + 1] + (B[k + 1] - A[k + 1]) * e, z = A[k + 2] + (B[k + 2] - A[k + 2]) * e
    const o = s.stav === 'utek' ? 1.25 + r * 0.5 : 1
    return cil.set(
      s.poloha.x + (s.osaX.x * x + s.osaY.x * y + s.osaZ.x * z) * o,
      s.poloha.y + (s.osaX.y * x + s.osaY.y * y + s.osaZ.y * z) * o,
      s.poloha.z + (s.osaX.z * x + s.osaY.z * y + s.osaZ.z * z) * o)
  }

  private usad(s: SvazScena) {
    for (let i = 0; i < s.n; i++) {
      const j = s.start + i; this.misto(s, i, v1)
      this.P[j * 3] = v1.x; this.P[j * 3 + 1] = v1.y; this.P[j * 3 + 2] = v1.z
      for (let c = j * 3; c < j * 3 + 3; c++) this.V[c] = this.OM[c] = this.AL[c] = this.K[c] = this.KV[c] = this.U[c] = this.UV[c] = 0
      this.AF[j] = 0
      this.natoc(s, j, s.celo.x, s.celo.y, s.celo.z, 0)
    }
  }

  private lode(s: SvazScena, dt: number, t: number | null, cas: number) {
    const h = HMOTA[s.trida], { smer, houp } = h, { P, V, OM, AL, AF, Q } = this
    const om = VRATNOST[s.trida], tl = 1 / (1 + 1.1 * om * dt + om * om * dt * dt), { K, KV, U, UV } = this
    const amp = s.delka * houp * 2.2, f = t === null ? 0 : Math.min(1, t / DELKA_KOLA)
    const cil = s.najezdNa, hladit = 1 - Math.exp(-dt * 7)
    let ziv = 0
    for (let i = 0; i < s.n; i++) {
      const j = s.start + i
      if (!this.zivy[j]) continue
      ziv++
      const j3 = j * 3, r = this.S[j]
      this.misto(s, i, v1)
      const a = cas * (0.35 + r * 0.4) + r * 40
      v1.x += Math.sin(a) * amp; v1.y += Math.sin(a * 1.31 + 2) * amp; v1.z += Math.cos(a * 0.83 + 1) * amp
      if (cil && s.najezd > 0.01) {
        // stíhači střídavě vylétají k cíli, prolétnou ho a vracejí se
        const faze = (cas * 0.17 + r * 3.7) % 1, w = s.najezd * Math.max(0, Math.sin(faze * Math.PI * 2 - 0.6)) * (0.55 + 0.45 * ((r * 7.3) % 1))
        const b = r * 77 + cas * 0.9, R = cil.polomer * (0.55 + 0.65 * ((r * 13.7) % 1)), y = Math.sin(r * 131 + cas * 0.5)
        v1.x += (cil.poloha.x + Math.cos(b) * R - v1.x) * w; v1.y += (cil.poloha.y + y * R * 0.7 - v1.y) * w; v1.z += (cil.poloha.z + Math.sin(b) * R - v1.z) * w
      }
      if (dt > 1e-4) {
        const umira = this.umira[j] === 1, skoda = this.trup[j] < 0.35 ? 1 - this.trup[j] / 0.35 : 0
        // motory táhnou k místu ve formaci: tlumená pružina, nejvýš tahem, který třída má; umírající loď letí setrvačností
        const w = umira ? 0 : h.let * (0.8 + r * 0.4), jm = 1 / (1 + 1.7 * w * dt + w * w * dt * dt), px = V[j3], py = V[j3 + 1], pz = V[j3 + 2]
        let ax = (px + dt * w * (w * (v1.x - P[j3]) + 1.7 * s.rychlost.x)) * jm - px, ay = (py + dt * w * (w * (v1.y - P[j3 + 1]) + 1.7 * s.rychlost.y)) * jm - py, az = (pz + dt * w * (w * (v1.z - P[j3 + 2]) + 1.7 * s.rychlost.z)) * jm - pz
        const al = Math.hypot(ax, ay, az), mez = h.tah * dt * (s.stav === 'utek' ? 1.6 : 1); if (al > mez) { const c = mez / al; ax *= c; ay *= c; az *= c }
        V[j3] = px + ax; V[j3 + 1] = py + ay; V[j3 + 2] = pz + az; P[j3] += V[j3] * dt; P[j3 + 1] += V[j3 + 1] * dt; P[j3 + 2] += V[j3 + 2] * dt
        const id = 1 / dt, bok = (ax * s.osaX.x + ay * s.osaX.y + az * s.osaX.z) * id, vpred = -(ax * s.osaZ.x + ay * s.osaZ.y + az * s.osaZ.z) * id; AF[j] += (vpred - AF[j]) * hladit
        // kam má loď mířit: čelo svazu, vlastní let, náklon do zatáčky
        const q = s.stav === 'utek' ? smer * 2 : smer, k4 = j * 4, q0 = Q[k4], q1_ = Q[k4 + 1], q2 = Q[k4 + 2], q3 = Q[k4 + 3]
        const cx = s.celo.x + V[j3] * q, cy = s.celo.y + V[j3 + 1] * q, cz = s.celo.z + V[j3 + 2] * q
        this.natoc(s, j, cx, cy, cz, Math.max(-h.mez, Math.min(h.mez, -bok * h.naklon)) + Math.sin(a * 0.7) * houp * 0.35)
        // odchylka od cíle jako vektor otočení a její dohánění s momentem setrvačnosti
        const c0 = Q[k4], c1 = Q[k4 + 1], c2 = Q[k4 + 2], c3 = Q[k4 + 3]; let ex = c0 * q3 - c3 * q0 - (c1 * q2 - c2 * q1_), ey = c1 * q3 - c3 * q1_ - (c2 * q0 - c0 * q2), ez = c2 * q3 - c3 * q2 - (c0 * q1_ - c1 * q0)
        if (c0 * q0 + c1 * q1_ + c2 * q2 + c3 * q3 < 0) { ex = -ex; ey = -ey; ez = -ez }
        const o = umira ? 0 : h.otaceni * (1 - 0.55 * skoda), jo = 1 / (1 + 1.5 * o * dt + o * o * dt * dt), ox = OM[j3], oy = OM[j3 + 1], oz = OM[j3 + 2]
        let nx = (ox + dt * o * o * 2 * ex) * jo, ny = (oy + dt * o * o * 2 * ey) * jo, nz = (oz + dt * o * o * 2 * ez) * jo
        // unikající vzduch a škubající motory: poškozená loď se cuká, umírající se roztáčí
        if (skoda > 0 || umira) {
          const m = (umira ? 1.5 : skoda * (0.25 + 0.35 * Math.max(0, Math.sin(cas * 1.9 + r * 50)))) * dt * h.otaceni * (umira ? 0.45 : 0.6), b1 = Math.sin(r * 91.7), b2 = Math.cos(r * 57.3), b3 = Math.sin(r * 33.1 + 1)
          nx += (s.osaX.x * b1 + s.osaY.x * b2 + s.osaZ.x * b3) * m; ny += (s.osaX.y * b1 + s.osaY.y * b2 + s.osaZ.y * b3) * m; nz += (s.osaX.z * b1 + s.osaY.z * b2 + s.osaZ.z * b3) * m
        }
        OM[j3] = nx; OM[j3 + 1] = ny; OM[j3 + 2] = nz
        // točivý moment v osách lodi pro trysky (i ten, který rovná loď po nárazu)
        if (s.delka > 6) { const gx = (nx - ox) * id - om * om * U[j3], gy = (ny - oy) * id - om * om * U[j3 + 1], gz = (nz - oz) * id - om * om * U[j3 + 2], X = -q0, Y = -q1_, Z = -q2, tx = 2 * (Y * gz - Z * gy), ty = 2 * (Z * gx - X * gz), tz = 2 * (X * gy - Y * gx); AL[j3] += (gx + q3 * tx + Y * tz - Z * ty - AL[j3]) * hladit; AL[j3 + 1] += (gy + q3 * ty + Z * tx - X * tz - AL[j3 + 1]) * hladit; AL[j3 + 2] += (gz + q3 * tz + X * ty - Y * tx - AL[j3 + 2]) * hladit }
        const dx = nx * dt * 0.5, dy = ny * dt * 0.5, dz = nz * dt * 0.5, W = 1, l = 1 / Math.sqrt(1 + dx * dx + dy * dy + dz * dz)
        Q[k4] = (W * q0 + dx * q3 + dy * q2 - dz * q1_) * l; Q[k4 + 1] = (W * q1_ + dy * q3 + dz * q0 - dx * q2) * l; Q[k4 + 2] = (W * q2 + dz * q3 + dx * q1_ - dy * q0) * l; Q[k4 + 3] = (W * q3 - dx * q0 - dy * q1_ - dz * q2) * l
        const nn = Q[k4] ** 2 + Q[k4 + 1] ** 2 + Q[k4 + 2] ** 2 + Q[k4 + 3] ** 2; if (Math.abs(nn - 1) > 1e-4) { const c = 1 / Math.sqrt(nn); Q[k4] *= c; Q[k4 + 1] *= c; Q[k4 + 2] *= c; Q[k4 + 3] *= c }
      }
      if (K[j3] !== 0 || KV[j3] !== 0 || U[j3] !== 0 || UV[j3] !== 0) {
        let m = 0
        for (let c = j3; c < j3 + 3; c++) {
          KV[c] = (KV[c] - om * om * K[c] * dt) * tl; K[c] += KV[c] * dt; UV[c] = (UV[c] - om * om * U[c] * dt) * tl; U[c] += UV[c] * dt
          m = Math.max(m, Math.abs(K[c]) + Math.abs(KV[c]), (Math.abs(U[c]) + Math.abs(UV[c])) * 5)
        }
        if (m < 0.004) for (let c = j3; c < j3 + 3; c++) K[c] = KV[c] = U[c] = UV[c] = 0
      }
      if (t !== null) this.trup[j] = Math.max(0.02, this.trupA[j] + (Math.max(0.05, this.trupB[j]) - this.trupA[j]) * f)
      if (this.Z[j * 4 + 3] > 0) this.Z[j * 4 + 3] = Math.max(0, this.Z[j * 4 + 3] * (1 - dt * 0.55) - dt * 0.06)   // zasažené místo chladne
      if (this.zar[j] > 0) this.zar[j] = Math.max(0, this.zar[j] - dt * (this.zar[j] > 1 ? 5 : 0.7))
    }
    s.zivych = ziv
  }

  /** Kvaternion ze směru přídě (−z) a náklonu. */
  private natoc(s: SvazScena, j: number, dx: number, dy: number, dz: number, naklon: number) {
    let l = Math.hypot(dx, dy, dz) || 1
    const zx = -dx / l, zy = -dy / l, zz = -dz / l
    const ux = s.osaY.x, uy = s.osaY.y, uz = s.osaY.z
    let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx
    l = Math.hypot(xx, xy, xz)
    if (l < 1e-3) { xx = s.osaX.x; xy = s.osaX.y; xz = s.osaX.z; l = 1 }
    xx /= l; xy /= l; xz /= l
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx
    let qx, qy, qz, qw
    const tr = xx + yy + zz
    if (tr > 0) { const q = 0.5 / Math.sqrt(tr + 1); qw = 0.25 / q; qx = (yz - zy) * q; qy = (zx - xz) * q; qz = (xy - yx) * q }
    else if (xx > yy && xx > zz) { const q = 2 * Math.sqrt(1 + xx - yy - zz); qw = (yz - zy) / q; qx = 0.25 * q; qy = (yx + xy) / q; qz = (zx + xz) / q }
    else if (yy > zz) { const q = 2 * Math.sqrt(1 + yy - xx - zz); qw = (zx - xz) / q; qx = (yx + xy) / q; qy = 0.25 * q; qz = (zy + yz) / q }
    else { const q = 2 * Math.sqrt(1 + zz - xx - yy); qw = (xy - yx) / q; qx = (zx + xz) / q; qy = (zy + yz) / q; qz = 0.25 * q }
    // náklon kolem podélné osy
    const c = Math.cos(naklon / 2), n = Math.sin(naklon / 2), k = j * 4, Q = this.Q
    Q[k] = qx * c + qy * n; Q[k + 1] = qy * c - qx * n; Q[k + 2] = qz * c + qw * n; Q[k + 3] = qw * c - qz * n
  }

  /** Náhodná živá loď svazu; když je dán směr, vybere z několika tu, která je tím směrem nejdál. -1 = žádná. */
  vyber(s: SvazScena, smer?: T.Vector3, pokusu = 3): number {
    let nej = -1, nejV = -Infinity
    for (let p = 0; p < pokusu; p++) {
      let i = (nahoda() * s.n) | 0, k = 0
      while (k < s.n && !this.zivy[s.start + i]) { i = (i + 1) % s.n; k++ }
      if (k >= s.n) return -1
      const j = s.start + i
      if (!smer) return j
      const v = (this.P[j * 3] - s.poloha.x) * smer.x + (this.P[j * 3 + 1] - s.poloha.y) * smer.y + (this.P[j * 3 + 2] - s.poloha.z) * smer.z
      if (v > nejV) { nejV = v; nej = j }
    }
    return nej
  }
  /** Zpomalí otáčení starého vraku (klidné záběry). */
  zklidni(w: Vrak, k: number) { w.tocivost *= k; const e = this.fyzika?.telesa; if (e && w.telo >= 0) for (let c = w.telo * 3; c < w.telo * 3 + 3; c++) { e.W[c] *= k; e.L[c] *= k } }
  /** Ústí náhodné věže lodi, která na cíl vidí. false = loď věže nemá. */
  usti(j: number, kam: T.Vector3, ven: T.Vector3): boolean {
    const s = this.svazy[this.svazLodi[j]], vl = j === s.start && this.modelVlajky(s), veze = VEZE[(vl && this.tvary.get(vl)?.nahrano ? vl : TRIDY[s.trida].model[s.puvod])]; if (!veze) return false
    const k = j * 4; this.poloha(j, v1); q1.set(-this.Q[k], -this.Q[k + 1], -this.Q[k + 2], this.Q[k + 3]); v2.copy(kam).sub(v1).normalize().applyQuaternion(q1)
    for (let p = 0; p < 5; p++) {
      const v = veze[(nahoda() * veze.length) | 0], u = v2.x * v[3] + v2.y * v[4] + v2.z * v[5]; if (u < -0.25 && p < 4) continue
      const tx = v2.x - u * v[3], ty = v2.y - u * v[4], tz = v2.z - u * v[5], l = Math.hypot(tx, ty, tz) || 1, d = (v[9] * 0.9 + v[10]) / l
      this.doSveta(j, ven.set(v[0] + v[3] * v[9] * 0.62 + tx * d, v[1] + v[4] * v[9] * 0.62 + ty * d, v[2] + v[5] * v[9] * 0.62 + tz * d).multiplyScalar(s.delka)); return true
    }
    return false
  }
  poloha(j: number, cil: T.Vector3) { const k = j * 3; return cil.set(this.P[k] + this.K[k], this.P[k + 1] + this.K[k + 1], this.P[k + 2] + this.K[k + 2]) }
  /** Strčí do lodi: přidá rychlost výchylky a jejího natočení. Dráha ze záznamu se nemění, pružina ji vrátí. */
  kopni(j: number, x: number, y: number, z: number, wx: number, wy: number, wz: number) {
    const k = j * 3, s = this.svazy[this.svazLodi[j]], w = VRATNOST[s.trida], m = s.delka * 0.55 * w, o = w * 0.26, { KV, UV } = this, c = (v: number, q: number) => (v > q ? q : v < -q ? -q : v)
    KV[k] = c(KV[k] + x, m); KV[k + 1] = c(KV[k + 1] + y, m); KV[k + 2] = c(KV[k + 2] + z, m); UV[k] = c(UV[k] + wx, o); UV[k + 1] = c(UV[k + 1] + wy, o); UV[k + 2] = c(UV[k + 2] + wz, o)
  }
  /** Tvar trupu pro nárazy; dokud nedojede model, null. */
  tvarLodi(s: SvazScena): TvarTelesa | null {
    if (s.trida === 'stihaci') return null
    const t = this.sadySvazu(s).ted.tvar, g = t.lod[2] ?? t.lod[1]; return g ? tvarZ(g) : null
  }
  rychlostLodi(j: number, cil: T.Vector3) { return cil.set(this.V[j * 3], this.V[j * 3 + 1], this.V[j * 3 + 2]) }
  pridFwd(j: number, cil: T.Vector3) { const k = j * 4; q1.set(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3]); return cil.set(0, 0, -1).applyQuaternion(q1) }

  /** Bod v osách lodi (v jednotkách scény) do světa. */
  doSveta(j: number, v: T.Vector3) { this.natoceni(j, v); const k = j * 3; v.x += this.P[k] + this.K[k]; v.y += this.P[k + 1] + this.K[k + 1]; v.z += this.P[k + 2] + this.K[k + 2]; return v }
  natoceni(j: number, v: T.Vector3) { const k = j * 4; return v.applyQuaternion(q1.set(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3])) }

  /** Zásah trupu v bodě světa: místo se rozžhaví. */
  zasahni(j: number, bod: T.Vector3, zar: number) {
    const s = this.svazy[this.svazLodi[j]], k = j * 4
    q1.set(-this.Q[k], -this.Q[k + 1], -this.Q[k + 2], this.Q[k + 3])
    v1.set(bod.x - this.P[j * 3] - this.K[j * 3], bod.y - this.P[j * 3 + 1] - this.K[j * 3 + 1], bod.z - this.P[j * 3 + 2] - this.K[j * 3 + 2]).applyQuaternion(q1).divideScalar(s.delka)
    this.Z[k] = v1.x; this.Z[k + 1] = v1.y; this.Z[k + 2] = v1.z; this.Z[k + 3] = Math.min(1.6, zar)
  }

  /** Loď končí: zmizí z formace, zůstane po ní vrak (u větších dvě půlky). */
  znic(s: SvazScena, i: number, cas: number, vrak: boolean, klid = false) {
    const j = s.start + i
    if (!this.zivy[j]) return
    this.umira[j] = 0; this.zivy[j] = 0; s.zivych = Math.max(0, s.zivych - 1)
    if (!vrak) return
    nasej(otisk('lom', j)); this.poloha(j, v1)
    const k = j * 4
    const L = s.delka, velka = s.trida === 'bitevni' || s.trida === 'transporty', vlajka = i === 0 && !!this.sadySvazu(s).vlajka
    // bitevní loď se jednou rozpadne na hotové díly, podruhé praskne tam, kam dostala poslední ránu
    const dily = s.trida === 'bitevni' && this.kvalita > 0 && !vlajka && nahoda() < 0.5 ? this.sadySvazu(s).ted.tvar.dily : []
    const kusy: { rez: Vrak['rez']; stred: T.Vector3; dil: number; z0: number; z1: number }[] = dily.map((d, n) => ({ rez: [0, 0, 0, 0], stred: d.stred, dil: n, z0: d.stred.z - 0.12, z1: d.stred.z + 0.12 }))
    if (!kusy.length) {
      const zasah = this.Z[k] || this.Z[k + 2] ? this.Z[k + 2] * 0.85 + (nahoda() - 0.5) * 0.12 : (nahoda() - 0.5) * 0.5, c1 = Math.max(-0.27, Math.min(0.27, zasah)), rezy = [c1]
      if (nahoda() < (velka ? 0.85 : s.trida === 'krizniky' ? 0.4 : 0.12)) rezy.push(c1 + (c1 > 0 ? -1 : 1) * (0.2 + 0.2 * nahoda()))
      if (velka && nahoda() < 0.4) rezy.push(rezy[0] > 0 ? Math.min(0.42, rezy[0] + 0.17) : Math.max(-0.42, rezy[0] - 0.17))
      rezy.sort((x, y) => x - y); const nx = (nahoda() - 0.5) * 0.95, ny = (nahoda() - 0.5) * 0.75
      for (let n = 0; n <= rezy.length; n++) { const z0 = n ? rezy[n - 1] : -0.5, z1 = n < rezy.length ? rezy[n] : 0.5, a = n ? z0 : -3, b = n < rezy.length ? z1 : 3; kusy.push({ rez: [nx, ny, (a + b) / 2, (b - a) / 2], stred: new T.Vector3(0, 0, (z0 + z1) / 2), dil: -1, z0, z1 }) }
    }
    const tvar = this.tvarLodi(s)
    for (const { rez, stred, dil, z0, z1 } of kusy) {
      const q = new T.Quaternion(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3]), c = stred.clone().applyQuaternion(q)
      const o = new T.Vector3(nahoda() - 0.5, nahoda() - 0.5, nahoda() - 0.5).normalize()
      const v = new T.Vector3(this.V[j * 3], this.V[j * 3 + 1], this.V[j * 3 + 2]).multiplyScalar(0.5).addScaledVector(c, L * (velka ? 0.38 : 0.32)).addScaledVector(o, L * 0.05)
      // trup se láme od středu: příď a záď se převracejí proti sobě
      if (velka && Math.abs(stred.z) > 0.1) o.multiplyScalar(0.45).addScaledVector(v2.set(1, 0, 0).applyQuaternion(q), Math.sign(stred.z) * (this.S[j] > 0.5 ? 1 : -1)).normalize()
      const w: Vrak = { svaz: s, lod: i, rez, vlajka, p: v1.clone().addScaledVector(c, L), v, q, osa: o, tocivost: (0.12 + nahoda() * 0.25) * Math.min(3, 16 / L), t0: cas, meritko: L, stred, dil, telo: -1, vek: 0 }
      if (klid) { w.p.addScaledVector(v, velka ? 2 : 4); w.v.multiplyScalar(0.2); w.t0 = -99; q1.setFromAxisAngle(o, nahoda() * 3); w.q.premultiply(q1) }
      if (this.fyzika) {
        w.telo = this.fyzika.novyVrak(s, tvar, w.p, w.v, w.q, v2.copy(o).multiplyScalar(w.tocivost).add(v3.set(this.OM[j * 3], this.OM[j * 3 + 1], this.OM[j * 3 + 2])), z0, z1, cas)
        // místa těles se střídají: starý vrak, kterému patřilo, zmizí
        const stary = this.vraky.findIndex((x) => x.telo === w.telo); if (stary >= 0) this.vraky.splice(stary, 1)
      }
      this.vraky.push(w)
    }
    if (this.vraky.length > 900) for (const w of this.vraky.splice(0, this.vraky.length - 900)) this.fyzika?.zahodVrak(w.telo)
  }

  /** Místo na trupu, kde poškozená loď hoří a uniká z ní vzduch: v osách lodi, délka 1. */
  rana(j: number, n: number, cil: T.Vector3) {
    const a = sum(j, n * 3 + 11), b = sum(j, n * 3 + 12), u = 6.283 * sum(j, n * 3 + 13)
    const z = (a - 0.4) * 0.56 + (b - 0.5) * 0.1, r = z < -0.15 ? 0.55 : 1
    return cil.set(Math.cos(u) * 0.07 * r, Math.sin(u) * 0.05 * r, z)
  }
  /** Roztřídí lodě do instancí podle velikosti na obrazovce. */
  vykresli(kam: T.PerspectiveCamera, vyska: number, cas: number, kvalita: 0 | 1 | 2) {
    m4.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(m4)
    const naPx = vyska / (2 * Math.tan((kam.fov * Math.PI) / 360)), kx = kam.position.x, ky = kam.position.y, kz = kam.position.z
    const strop = STROP[kvalita], { P, Q, V, K, U, zare } = this
    for (const x of this.sady.values()) { for (const l of x.lod) l.zacni(); for (const l of x.dily) l.zacni() }
    for (const d of this.duchove.values()) d.zacni()
    zare.zacni(); this.proudy?.zacni(); const jm = this.jmenovite; jm?.zacni()
    this.vzorek.fill(0)
    for (const s of this.svazy) {
      if (s.vid <= 0.001) continue
      const zvM = 1 + (this.zvetseni - 1) * ZVETSENI[s.trida], sady = this.sadySvazu(s), prech = cas - s.prebeh, meni = prech >= 0 && prech < 3.2
      // rušené svazy blikají, zlatý slib a průlet přidají jas
      const ruch = s.rusen > 0.01 ? 1 - s.rusen * (Math.sin(cas * 47) * Math.sin(cas * 31 + s.start) > 0.1 ? 0.85 : 0.2) : 1
      const smerSkoku = s.vidCil ? -1 : 1
      for (let i = 0; i < s.n; i++) {
        const j = s.start + i
        if (!this.zivy[j]) continue
        const r = this.S[j], e = this.vidLodi(s, r), zao = s.urcen >= 1 ? 1 : Math.max(0, Math.min(1, s.urcen * 2.4 - 0.7 - r * 0.7))
        if (e <= 0.001 || zao <= 0) continue
        const j3 = j * 3, k4 = j * 4; let qx = Q[k4], qy = Q[k4 + 1], qz = Q[k4 + 2], qw = Q[k4 + 3]
        const ux = U[j3] * 0.5, uy = U[j3 + 1] * 0.5, uz = U[j3 + 2] * 0.5
        if (ux !== 0 || uy !== 0 || uz !== 0) { const l = 1 / Math.sqrt(1 + ux * ux + uy * uy + uz * uz), X = qx, Y = qy, Z = qz, W = qw; qx = (X + ux * W + uy * Z - uz * Y) * l; qy = (Y + uy * W + uz * X - ux * Z) * l; qz = (Z + uz * W + ux * Y - uy * X) * l; qw = (W - ux * X - uy * Y - uz * Z) * l }
        // příď = −z otočené kvaternionem
        const fx = -2 * (qx * qz + qw * qy), fy = -2 * (qy * qz - qw * qx), fz = -(1 - 2 * (qx * qx + qy * qy))
        let x = P[j3] + K[j3], y = P[j3 + 1] + K[j3 + 1], z = P[j3 + 2] + K[j3 + 2]
        // skok do prostoru a z něj: loď se natáhne a vystřelí po přídi, při příletu dobrzdí odzadu
        if (e < 1) { const o = smerSkoku * Math.pow(1 - e, 2.6) * (220 + s.delka * 5); x += fx * o; y += fy * o; z += fz * o }
        const prot = e < 1 ? 1 + (1 - e) * (1 - e) * 9 : 1, zm = e < 1 ? Math.min(1, e * 3) : 1
        koule.center.set(x, y, z); koule.radius = s.delka * 0.9 * prot * (s.stopa > 0 ? 3 : 1)
        if (!this.frustum.intersectsSphere(koule)) continue
        const vz = Math.hypot(x - kx, y - ky, z - kz)
        const vlajka = i === 0 && sady.vlajka, zv = (1 + (zvM - 1) * Math.min(1, Math.max(0, (vz - 220) / 1080))) * (i === 0 && (sady.vlajka || (s.vlajkova && s.trida === 'bitevni')) ? VLAJKA : 1)
        const px = (s.delka * zv / Math.max(1, vz)) * naPx, M = s.delka * zv * zm
        let stara = false
        if (meni) { const kdy = 0.2 + r * 2.2; stara = prech < kdy || (prech < kdy + 0.6 && Math.sin(prech * 55 + r * 20) > 0) }
        const hrac = (s.strana === 'hrac') !== stara
        const cr = (hrac ? 0.42 : 1.0) * ruch, cg = (hrac ? 0.78 : 0.42) * ruch, cb = (hrac ? 1.0 : 0.2) * ruch
        const tah = Math.min(1.6, 0.35 + this.tah + Math.hypot(V[j3], V[j3 + 1], V[j3 + 2]) * 0.022 + Math.max(-0.2, Math.min(0.7, this.AF[j] * 0.02))) * ruch + (1 - e) * 3 + s.stopa * 0.8
        const o = M * 0.47 * prot, dl = M * (0.12 + 0.34 * tah), sirka = M * (s.trida === 'bitevni' ? 0.085 : s.trida === 'krizniky' ? 0.085 : 0.11)
        if (s.stopa > 0.02) { const d = o + M * 1.2 + 70 * s.stopa * (0.6 + r); zare.pridej(x - fx * o, y - fy * o, z - fz * o, x - fx * d, y - fy * d, z - fz * d, M * 0.10, 0.35, 0.75, 1, 0.5 * s.stopa, r) }
        if (i === 0 && (s.vlajkova || s.kousek)) this.znameni(s, x, y, z, M, vz, cas, e)
        if (px < BOD) { // jen světlo
          zare.pridej(x + fx * M * 0.3, y + fy * M * 0.3, z + fz * M * 0.3, x - fx * M * 0.5, y - fy * M * 0.5, z - fz * M * 0.5, M * 0.12, cr, cg, cb, 0.9 * zm)
          continue
        }
        const sada = vlajka || (stara ? sady.stara : sady.ted), trysky = sada.tvar.trysky
        if (trysky) {
          // zblízka kužel z každé trysky, v dálce jeden společný
          const u = px > 60 ? trysky.usti : null, n = u ? u.length : 1
          for (let k = 0; k < n; k++) {
            const t = u ? u[k] : trysky.stred
            q1.set(qx, qy, qz, qw); v1.set(t[0] * M, t[1] * M, t[2] * M * prot).applyQuaternion(q1)
            const ax = x + v1.x, ay = y + v1.y, az = z + v1.z, w = t[3] * M * (u ? 0.95 : 1.1), d = u ? Math.min(dl, w * (3.5 + 5.5 * tah)) + (prot - 1) * M * 0.2 : dl
            zare.pridej(ax, ay, az, ax - fx * d, ay - fy * d, az - fz * d, w, cr, cg, cb, (0.35 + 0.4 * tah) * zm * (u ? 0.8 : 1), r + k * 0.13)
          }
        } else zare.pridej(x - fx * o, y - fy * o, z - fz * o, x - fx * (o + dl), y - fy * (o + dl), z - fz * (o + dl), sirka, cr, cg, cb, (0.35 + 0.4 * tah) * zm, r)
        if (px > 55 && s.delka > 6) this.manevr(s, j, x, y, z, qx, qy, qz, qw, M, cas, r)
        if (this.proudy && px > 90 && s.delka > 6 && trysky && tah > 0.4) { const u = trysky.stred; q1.set(qx, qy, qz, qw); v1.set(u[0] * M, u[1] * M, u[2] * M).applyQuaternion(q1); this.proudy.pridej(x + v1.x, y + v1.y, z + v1.z, -fx, -fy, -fz, 26 * tah, M * 2.6) }
        // z proražených trupů velkých lodí uniká vzduch
        if (px > 70 && s.delka > 12 && this.trup[j] < 0.6) for (let n = 0; n < (this.trup[j] < 0.3 ? 3 : 2); n++) {
          const syk = Math.sin(cas * (2.3 + n) + r * 30 + n * 2) * 0.5 + 0.5; if (syk < 0.25) continue
          q1.set(qx, qy, qz, qw); this.rana(j, n, v1); v2.set(v1.x * 5, v1.y * 5, v1.z * 0.4 + 0.12).normalize()
          v1.multiplyScalar(M).applyQuaternion(q1); v2.applyQuaternion(q1); const d = M * (0.10 + 0.22 * syk)
          zare.pridej(x + v1.x, y + v1.y, z + v1.z, x + v1.x + v2.x * d, y + v1.y + v2.y * d, z + v1.z + v2.z * d, M * 0.016, 0.75, 0.88, 1, 0.16 + 0.16 * syk, r + n)
        }
        // hystereze: do podrobnějšího stupně až s rezervou
        const l0 = this.lodLod[j]
        let l = px > this.prah[0] * (l0 <= 0 ? 0.88 : 1) ? 0 : px > this.prah[1] * (l0 <= 1 ? 0.88 : 1) ? 1 : px > this.prah[2] * (l0 <= 2 ? 0.88 : 1) ? 2 : 3
        this.vzorek[l]++
        if (l === 0 && this.vzorek[0] > strop[0]) l = 1
        this.lodLod[j] = l
        const d = sada.lod[l], a = d.misto(), D = d.data
        D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = M
        D[a + 4] = qx; D[a + 5] = qy; D[a + 6] = qz; D[a + 7] = qw
        D[a + 8] = 1 - this.trup[j]; D[a + 9] = this.zar[j]; D[a + 10] = 0; D[a + 11] = r
        D[a + 12] = prot; D[a + 13] = tah; D[a + 14] = DLAZDIC[s.trida]; D[a + 15] = 1 + (1 - zao) * 9 + s.zlato * 1.5 + (meni ? 5 * Math.max(0, 1 - Math.abs(prech - 0.4 - r * 2.2)) : 0)
        D[a + 16] = this.Z[k4]; D[a + 17] = this.Z[k4 + 1]; D[a + 18] = this.Z[k4 + 2]; D[a + 19] = this.Z[k4 + 3]; D[a + 23] = 0
        D[a + 27] = s.mira
        if (jm) { const o = jm.opotrebeni(j); if (o > D[a + 8]) D[a + 8] = o; if (l < 2) jm.pridej(j, x, y, z, M, qx, qy, qz, qw, sada.tvar.lod[1] ?? sada.tvar.nahrada, px, cas, true) }
        if (l < 2 && s.mira > 0) { q1.set(-qx, -qy, -qz, qw); v1.set(s.mir.x - x, s.mir.y - y, s.mir.z - z).normalize().applyQuaternion(q1); D[a + 24] = v1.x; D[a + 25] = v1.y; D[a + 26] = v1.z }
        // přeludy: tři blikající dvojníci obíhají skutečnou loď
        if (s.prelud > 0.02) for (let n = 0; n < 3; n++) {
          const u = cas * (0.5 + 0.1 * n) + n * 2.09 + r * 0.6, R = s.polomer * (0.75 + 0.25 * n) + s.delka
          const b = this.duch(sada.tvar), E = b.data, g = b.misto()
          E[g] = x + Math.cos(u) * R; E[g + 1] = y + Math.sin(u * 1.7 + n) * R * 0.45; E[g + 2] = z + Math.sin(u) * R; E[g + 3] = M
          E[g + 4] = qx; E[g + 5] = qy; E[g + 6] = qz; E[g + 7] = qw; E[g + 8] = s.prelud * 0.55; E[g + 9] = n; E[g + 10] = 0; E[g + 11] = r; E[g + 12] = 1
        }
      }
    }
    for (const w of this.vraky) {
      koule.center.copy(w.p); koule.radius = w.meritko * 0.6
      if (!this.frustum.intersectsSphere(koule)) continue
      const px = (w.meritko / Math.max(1, w.p.distanceTo(kam.position))) * naPx
      if (px < 4) continue
      const sady = this.sadySvazu(w.svaz), sada = (w.vlajka && sady.vlajka) || sady.ted
      const l = px > this.prah[0] * 1.3 ? 0 : px > this.prah[1] ? 1 : px > this.prah[2] ? 2 : 3
      this.vzorek[l]++
      const d = w.dil >= 0 && sada.dily[w.dil] ? sada.dily[w.dil] : sada.lod[l], a = d.misto(), D = d.data, st = cas - w.t0
      v1.copy(w.stred).multiplyScalar(-w.meritko).applyQuaternion(w.q).add(w.p)
      D[a] = v1.x; D[a + 1] = v1.y; D[a + 2] = v1.z; D[a + 3] = w.meritko
      D[a + 4] = w.q.x; D[a + 5] = w.q.y; D[a + 6] = w.q.z; D[a + 7] = w.q.w
      // hrany lomu chladnou vyzařováním; v utrženém kusu ještě chvíli blikají okna, než dojde proud
      const K = chladne(2450, Math.max(0, st), 0.045)
      D[a + 8] = w.dil >= 0 ? 0.45 + 0.5 * (1 - Math.exp(-st * 0.035)) : 0.62 + 0.38 * (1 - Math.exp(-st * 0.22)); D[a + 9] = Math.max(0, (K - 700) / 1800) + 0.45 * Math.exp(-st * 1.2); D[a + 10] = 0; D[a + 11] = this.S[w.svaz.start + w.lod]
      D[a + 12] = 1; D[a + 13] = 0; D[a + 14] = DLAZDIC[w.svaz.trida]; D[a + 15] = 0.12; D[a + 16] = D[a + 17] = D[a + 18] = D[a + 19] = 0; D[a + 20] = w.rez[0]; D[a + 21] = w.rez[1]; D[a + 22] = w.rez[2]; D[a + 23] = w.rez[3]; D[a + 27] = 0
      if (jm && l < 2) jm.pridej(w.svaz.start + w.lod, v1.x, v1.y, v1.z, w.meritko, w.q.x, w.q.y, w.q.z, w.q.w, sada.tvar.lod[1] ?? sada.tvar.nahrada, px, cas, false)
    }
    if (this.stiny.zapnuto) this.vrhni()
    // prahy se samy posouvají, aby počet podrobných lodí nepřerostl strop
    for (let l = 0; l < 3; l++) {
      if (this.vzorek[l] > strop[l]) this.prah[l] = Math.min(PRAH[l] * 6, this.prah[l] * 1.06)
      else if (this.vzorek[l] < strop[l] * 0.8 && this.prah[l] > PRAH[l]) this.prah[l] = Math.max(PRAH[l], this.prah[l] * 0.97)
    }
    for (const x of this.sady.values()) { for (const l of x.lod) l.hotovo(); for (const l of x.dily) l.hotovo() }
    for (const d of this.duchove.values()) d.hotovo()
    jm?.hotovo(kvalita); this.navic?.(zare)
    zare.hotovo()
  }
  /** Manévrovací trysky: hoří ty, které opravdu dávají potřebný točivý moment; při brzdění tryská příď dopředu. */
  private manevr(s: SvazScena, j: number, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number, M: number, cas: number, r: number) {
    const k = j * 3, kl = HMOTA[s.trida].otaceni ** 2 * 0.10, [bx, by] = BOKY[s.trida], ax = this.AL[k], ay = this.AL[k + 1], az = this.AL[k + 2]
    const puls = 0.55 + 0.45 * Math.sign(Math.sin(cas * 26 + r * 90) + 0.4)
    const tryska = (lx: number, ly: number, lz: number, dx: number, dy: number, dz: number, sila: number) => {
      const i = Math.min(1, sila) * puls; if (i < 0.12) return
      q1.set(qx, qy, qz, qw); v1.set(lx, ly, lz).multiplyScalar(M).applyQuaternion(q1); v2.set(dx, dy, dz).applyQuaternion(q1); const d = M * (0.05 + 0.11 * i)
      this.zare.pridej(x + v1.x, y + v1.y, z + v1.z, x + v1.x + v2.x * d, y + v1.y + v2.y * d, z + v1.z + v2.z * d, M * 0.012, 0.75, 0.88, 1, 0.75 * i, r + lz)
    }
    if (Math.abs(ay) > kl) { const n = Math.sign(ay), i = Math.abs(ay) / kl * 0.3; tryska(n * bx * 0.75, 0, -0.33, n, 0, 0, i); tryska(-n * bx, 0, 0.32, -n, 0, 0, i) }
    if (Math.abs(ax) > kl) { const n = Math.sign(ax), i = Math.abs(ax) / kl * 0.3; tryska(0, -n * by * 0.75, -0.33, 0, -n, 0, i); tryska(0, n * by, 0.32, 0, n, 0, i) }
    if (Math.abs(az) > kl) { const n = Math.sign(az), i = Math.abs(az) / kl * 0.3; tryska(bx, 0, 0.1, 0, -n, 0, i); tryska(-bx, 0, 0.1, 0, n, 0, i) }
    const brzdi = -this.AF[j] / HMOTA[s.trida].tah; if (brzdi > 0.12) for (const n of [1, -1]) tryska(n * bx * 0.6, 0, -0.40, n * 0.35, 0, -0.94, brzdi * 2.5)
  }
  private duch(t: Tvar): Davka {
    let d = this.duchove.get(t)
    if (!d) { d = new Davka(this.nej(t, 2), this.matDuch); d.sit.renderOrder = 6; this.skupina.add(d.sit); this.duchove.set(t, d) }
    return d
  }
  /** Rozpoznávací světla: vlajková loď nese dva zlaté majáky, velitel dvojblik v barvě svého kousku. V dálce drží stálou velikost. */
  private znameni(s: SvazScena, x: number, y: number, z: number, M: number, vz: number, cas: number, e: number) {
    // zblízka loď poznáš sama a z tečky by byla kapka
    e *= Math.min(1, Math.max(0, (vz / M - 7) / 9)); if (e <= 0.01) return
    const u = s.osaY, w = Math.max(M * 0.045, vz * 0.0021), h = M * 0.24
    if (s.vlajkova) {
      const a = (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(cas * 2.6), 3)) * e
      for (const k of [1, -1]) { const q = h * (k > 0 ? 1 : 0.8); this.zare.pridej(x + u.x * q * k, y + u.y * q * k, z + u.z * q * k, x + u.x * q * k, y + u.y * q * k + 0.02, z + u.z * q * k, w, 1, 0.74, 0.28, a * 1.7) }
    }
    if (s.kousek) {
      const f = (cas * 0.8 + s.start * 0.13) % 1, a = (f < 0.09 || (f > 0.17 && f < 0.26) ? 1.9 : 0.28) * e, c = barvaK.setHex(KOUSEK_BARVA[s.kousek]), q = h * (s.vlajkova ? 1.9 : 1.2)
      this.zare.pridej(x + u.x * q, y + u.y * q, z + u.z * q, x + u.x * q * 1.02, y + u.y * q * 1.02, z + u.z * q * 1.02, w * 1.15, c.r, c.g, c.b, a)
    }
  }

  /** Lodě a vraky v dosahu stínové mapy (i mimo záběr, stíní dovnitř). */
  private vrhni() {
    for (const t of this.tvary.values()) t.stin.zacni()
    const { P, Q } = this
    for (const s of this.svazy) {
      if (s.vid < 1 || s.urcen < 1) continue
      const sady = this.sadySvazu(s)
      for (let j = s.start; j < s.start + s.n; j++) {
        if (!this.zivy[j] || !this.stiny.uvnitr(P[j * 3], P[j * 3 + 1], P[j * 3 + 2], s.delka)) continue
        const vl = j === s.start && (!!sady.vlajka || (s.vlajkova && s.trida === 'bitevni')), d = (vl && sady.vlajka ? sady.vlajka : sady.ted).tvar.stin, a = d.misto(), D = d.data
        D[a] = P[j * 3] + this.K[j * 3]; D[a + 1] = P[j * 3 + 1] + this.K[j * 3 + 1]; D[a + 2] = P[j * 3 + 2] + this.K[j * 3 + 2]; D[a + 3] = s.delka * (vl ? VLAJKA : 1)
        D[a + 4] = Q[j * 4]; D[a + 5] = Q[j * 4 + 1]; D[a + 6] = Q[j * 4 + 2]; D[a + 7] = Q[j * 4 + 3]; D[a + 10] = 0; D[a + 12] = 1; D[a + 23] = 0
      }
    }
    for (const w of this.vraky) {
      if (!this.stiny.uvnitr(w.p.x, w.p.y, w.p.z, w.meritko)) continue
      const sady = this.sadySvazu(w.svaz), z = w.stred.z, konec = Math.abs(z) > 0.28, d = ((w.vlajka && sady.vlajka) || sady.ted).tvar.stin, a = d.misto(), D = d.data
      v1.copy(w.stred).multiplyScalar(-w.meritko).applyQuaternion(w.q).add(w.p)
      D[a] = v1.x; D[a + 1] = v1.y; D[a + 2] = v1.z; D[a + 3] = w.meritko; D[a + 4] = w.q.x; D[a + 5] = w.q.y; D[a + 6] = w.q.z; D[a + 7] = w.q.w; D[a + 10] = 0; if (w.dil < 0) D.set(w.rez, a + 20); else { const h = konec ? 1.5 : 0.12; D[a + 20] = D[a + 21] = 0; D[a + 22] = konec ? z + Math.sign(z) * 1.38 : z; D[a + 23] = h } D[a + 11] = this.S[w.svaz.start + w.lod]; D[a + 12] = 1
    }
    for (const t of this.tvary.values()) t.stin.hotovo()
  }

  /** Nejmenší vzdálenost bodu od živé lodi v násobcích její délky; do `ven` dá směr od ní. */
  nejblizsi(b: T.Vector3, ven: T.Vector3): number {
    let m = Infinity
    for (const s of this.svazy) {
      if (s.vid <= 0 || b.distanceToSquared(s.poloha) > (s.polomer * 2 + 260) ** 2) continue
      for (let j = s.start; j < s.start + s.n; j++) {
        if (!this.zivy[j]) continue
        const x = b.x - this.P[j * 3], y = b.y - this.P[j * 3 + 1], z = b.z - this.P[j * 3 + 2], d = Math.sqrt(x * x + y * y + z * z) / s.delka
        if (d < m) { m = d; ven.set(x, y, z) }
      }
    }
    return m
  }

  /** Modely, které bitva potřebuje: model → třída. */
  private chtene(index: Index) {
    const chci = new Map<string, Trida>()
    for (const s of this.svazy) { chci.set(TRIDY[s.trida].model[s.puvod], s.trida); const v = this.modelVlajky(s); if (v && index[v]) chci.set(v, s.trida) }
    return chci
  }
  private async nactiLod(model: string, trida: Trida, l: number) {
    const g = await this.modely.lod(model, l); if (!g) return
    const t = this.tvar(model, trida)
    t.lod[l] = g; if (l < 2 && VEZE[model]) oznacVeze(g, VEZE[model])
    if (l === 1 || (!t.trysky && l === 0)) {
      const u = najdiTrysky(g)
      if (u.length) { const w = u.reduce((a, q) => a + q[3] * q[3], 0), st = [0, 1, 2].map((k) => u.reduce((a, q) => a + q[k] * q[3] * q[3], 0) / w); t.trysky = { usti: u, stred: [...st, Math.min(0.11, Math.sqrt(w))] } }
    }
    t.stin.zaklad(this.nej(t, trida === 'bitevni' || trida === 'krizniky' || trida === 'transporty' ? 2 : 3))
    this.duchove.get(t)?.zaklad(this.nej(t, 2))
    for (const x of this.sady.values()) if (x.tvar === t) x.lod.forEach((d, k) => d.zaklad(this.nej(t, k)))
  }
  private async pripravModely(postup?: (p: number) => void) {
    const chci = this.chtene(await this.modely.nactiIndex())
    let hotovo = 0
    const celkem = chci.size * 3
    await Promise.all([...chci].map(async ([model, trida]) => {
      const t = this.tvar(model, trida); if (t.nahrano) { hotovo += 3; postup?.(hotovo / celkem); return }
      await Promise.all([3, 2, 1].map((l) => this.nactiLod(model, trida, l).then(() => postup?.(++hotovo / celkem))))
      t.nahrano = t.lod.some(Boolean)
    }))
    for (const s of this.svazy) s.sady = null
  }
  /** Po začátku bitvy, na pozadí: v nejvyšší kvalitě nejpodrobnější modely, od střední rozlámané díly. Dokud nejsou, kreslí se menší. */
  async dotahni() {
    if (this.detail || this.kvalita === 0) return
    this.detail = true
    const index = await this.modely.nactiIndex()
    for (const [model, trida] of this.chtene(index)) {
      const t = this.tvar(model, trida)
      if (this.kvalita === 2 && !t.lod[0]) void this.nactiLod(model, trida, 0)
      if (!t.dily.length) void this.nactiDily(model, t, index)
    }
  }
  private async nactiDily(model: string, t: Tvar, index: Index) {
    const g: T.BufferGeometry[] = []
    for (let i = 0; index[`${model}-dil-${i}`]; i++) { const x = await this.modely.lod(`${model}-dil-${i}`, 0); if (x) g.push(x) }
    if (g.length < 2) return
    t.dily = g.map((x, n) => { x.computeBoundingBox(); const c = index[`${model}-dil-${n}`]?.stred; return { g: x, stred: c ? new T.Vector3(...c) : x.boundingBox!.getCenter(new T.Vector3()) } })
    for (const x of this.sady.values()) if (x.tvar === t) this.doplnDily(x)
  }

  vycisti() {
    this.verze++
    this.svazy = []; this.podle.clear(); this.vraky = []; this.n = 0
    this.OM = this.AL = this.AF = this.K = this.KV = this.U = this.UV = this.P = this.V = this.Z = this.Q = this.trup = this.trupA = this.trupB = this.zar = this.S = new Float32Array(0)
    this.zivy = this.umira = this.lodLod = new Uint8Array(0); this.svazLodi = new Uint16Array(0)
  }
  znicit() {
    this.vycisti()
    for (const x of this.sady.values()) for (const l of [...x.lod, ...x.dily]) l.znicit()
    for (const t of this.tvary.values()) t.stin.znicit()
    for (const d of this.duchove.values()) d.znicit()
    this.sady.clear(); this.tvary.clear(); this.duchove.clear()
    for (const p of this.mat.values()) for (const x of p) x.dispose(); this.matStin.dispose(); this.matDuch.dispose()
  }
}
const barvaK = new T.Color()
