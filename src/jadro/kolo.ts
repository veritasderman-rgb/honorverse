/**
 * Výpočet jednoho kola. Jediná simulace: `provedKolo` z ní dělá záznam, `odhad` ji pouští potichu.
 * Vše se v kroku nejdřív spočítá a teprve pak zapíše, takže pořadí svazů nikoho nezvýhodňuje.
 */
import {
  BOJISTE, CENA_HLADINY, DALKA, DELKA_KOLA, FORMACE, HONBA, KROK, KRYT, MORALKA, PEVNOST, POLE, PRULOM, ROZPRASENI, SKLON_CELA, SOUSTREDIT, STANICE, TAH, TEMPO, TEMPO_VELIKOST, UTOK, TORPEDO,
  TRIDY, UCINKY, UCINNOST, USTUP, VAHA_VYSKY, VELENI_ZA_KOLO, VYSKA_HLADINY, ZASAHY, type DataFormace, type DataTridy,
} from './data'
import { delka, letiPruletem, letZaKolo, odkrytiSekce, orizniKam, polomerSvazu, smerVOsach } from './geometrie'
import { nahoda, smichej, type Nahoda } from './nahoda'
import { uzavriMisi } from './mise'
import { posilovySvaz } from './nova'
import { sectiVysledek } from './vysledek'
import { mistaFormace } from '../scena/lode/formace'
import type { Hladina, Kousek, Rozkaz, Smer, Snimek, StavBitvy, Strana, StranaPevnosti, Svaz, Udalost, Vec3, Vysledek, Zasah, ZaznamKola, Zvrat } from './typy'
export { sectiVysledek }

export const SMERY: Smer[] = ['celo', 'bok', 'zad', 'shora', 'zdola']
const SI: Record<Smer, number> = { celo: 0, bok: 1, zad: 2, shora: 3, zdola: 4 }
const PRECHOD_S = 5            // přestavění formace
const LETOVY_CAS = DELKA_KOLA * 0.8
const UTEK_KRYT = 1.3          // utíkající svaz dostává víc

export function vychoziRozkaz(stav: StavBitvy, id: string): Rozkaz {
  const s = stav.svazy.find((v) => v.id === id)
  return { svaz: id, kam: null, formace: s?.formace ?? 'stena', postoj: 'drzet', cil: null, kryje: null, zasah: null }
}
export const vBoji = (s: Svaz, kolo: number) => s.stav === 'boj' && s.prilet <= kolo

/** Svaz během výpočtu. */
interface S {
  i: number; v: Svaz; d: DataTridy; r: Rozkaz
  x: number; y: number; z: number; cx: number; cy: number; cz: number; uhel: number
  lode: number[]; zive: number[]; n: number; trup0: number
  fm: DataFormace; fs: DataFormace; prechod: number
  moralka: number; stav: Svaz['stav']
  kx: number; ky: number; kz: number; leti: boolean; rychlost: number; vmax: number; rezerva: number
  /** přepočet svislé dráhy na vodorovný let */ svisle: number
  polomer: number; dalsi: number; cil: S | null; sekce: number; klid: number; pole: boolean
  dostal: number; slabina: boolean; podelnaV: number
  soustredit: boolean; rozevrit: boolean; tah: boolean; vzpruha: boolean; kryje: S | null
  jeVlajka: boolean; poradi: number
  odboj: number; moral: number
  /** násobky ze zkušenosti a vylepšení (bez nich 1) */ palba: number; trup: number; clony: number; torpeda: number; obrat: number
  /** kousek použitý v tomto kole */ kousek: Kousek | null; salvaDo: number; odletel: boolean
}
interface Torpeda { od: S; na: S | null; sekce: number; dopad: number; sila: number; pocet: number; x: number; y: number; z: number; u: Extract<Udalost, { typ: 'palba' }> | null }

export interface Vypocet {
  po: StavBitvy; rozkazy: Rozkaz[]; snimky: Snimek[]; udalosti: Udalost[]
  /** [cíl][střelec][směr] poškození v lodích */ matice: Float64Array; pocet: number; ids: string[]
  znicil: Float64Array; ztratil: Float64Array; palil: Uint8Array
  /** kolik trupu svaz ubral sekcím stanice */ sekcim: Float64Array
  /** zvraty mise po tomto kole */ zvraty: Zvrat[]
}

/** Doplní chybějící rozkazy, ořízne lety a hlídá body velení. */
export function srovnejRozkazy(stav: StavBitvy, rozkazy: Rozkaz[]): Rozkaz[] {
  const podle = new Map(rozkazy.map((r) => [r.svaz, r]))
  const zbyva = { ...stav.veleni }
  const ven: Rozkaz[] = []
  for (const s of stav.svazy) {
    if (!vBoji(s, stav.kolo)) continue
    const r = { ...(podle.get(s.id) ?? vychoziRozkaz(stav, s.id)) }
    if (r.zasah) {
      const cena = ZASAHY[r.zasah].cena
      if (cena > zbyva[s.strana]) r.zasah = null
      else zbyva[s.strana] -= cena
    }
    if (r.kousek !== undefined && !(r.kousek && s.kousek && !s.kousekPouzit)) delete r.kousek
    if (r.kam) r.kam = orizniKam(s, r.kam, r.formace, r.zasah, letiPruletem(s, r))
    if (r.cil && !(stav.svazy.some((c) => c.id === r.cil && c.strana !== s.strana && c.stav !== 'pryc' && c.prilet <= stav.kolo) || stav.stanice.sekce.some((c) => c.id === r.cil && c.trup > 0))) r.cil = null
    if (r.cil && s.strana === stav.stanice.drzi && stav.stanice.rezim === 'pevnost' && stav.stanice.sekce.some((c) => c.id === r.cil)) r.cil = null
    if (r.postoj === 'kryt' && !stav.svazy.some((c) => c.id === r.kryje && c.id !== s.id && c.strana === s.strana && vBoji(c, stav.kolo))) { r.postoj = 'drzet'; r.kryje = null }
    if (r.postoj !== 'kryt') r.kryje = null
    ven.push(r)
  }
  return ven
}

export function spocti(stav: StavBitvy, vstup: Rozkaz[], o: { zaznam: boolean; odhad?: boolean }): Vypocet {
  const rozkazy = srovnejRozkazy(stav, vstup)
  const podle = new Map(rozkazy.map((r) => [r.svaz, r]))
  const rnd: Nahoda = nahoda(smichej(stav.seed, stav.kolo * 97 + (o.odhad ? 50021 : 0)))
  const tempo = TEMPO * (stav.mise ? 1 : TEMPO_VELIKOST[stav.velikost])
  const udalosti: Udalost[] = [], snimky: Snimek[] = []
  const hlas = (u: Udalost) => { if (o.zaznam) udalosti.push(u) }

  const poradiStrany = { hrac: 0, souper: 0 }
  const vse: S[] = stav.svazy.map((v, i) => zaloz(v, i, podle.get(v.id) ?? vychoziRozkaz(stav, v.id), poradiStrany[v.strana]++))
  const N = vse.length
  const matice = new Float64Array(N * N * 5), znicil = new Float64Array(N), ztratil = new Float64Array(N), palil = new Uint8Array(N), sekcim = new Float64Array(N)
  /** živé svazy v bitvě (boj i útěk) */
  let ziva = vse.filter((s) => s.stav !== 'pryc' && s.v.prilet <= stav.kolo && s.n > 0)
  const poId = new Map(ziva.map((s) => [s.v.id, s]))

  // stanice
  const rezim = stav.stanice.rezim ?? 'sporna', pevnost = rezim === 'pevnost', zadna = rezim === 'zadna'
  const sekce = stav.stanice.sekce.map((s) => ({ ...s }))
  const baterieDalsi = sekce.map((_, i) => 1 + (i % 2) * 0.5)
  let drzi: StranaPevnosti = stav.stanice.drzi, obsazeni = stav.stanice.obsazeni
  const ceny = { x: stav.stanice.poloha[0], y: stav.stanice.poloha[1], z: stav.stanice.poloha[2] }
  const funguje = (d: string) => sekce.some((s) => s.druh === d && s.trup > 0)
  const nasobekStanice = sekce.length ? sekce[0].max / (pevnost ? PEVNOST.jadro : 700) : 1
  /** kolik ze štítu pevnosti drží: potřebuje generátor i proud z reaktorů */
  const stit = () => (funguje('stit') ? sekce.reduce((a, s) => a + (s.druh === 'reaktor' && s.trup > 0 ? 0.5 : 0), 0) : 0)
  // mise: kam se odlétá do bezpečí
  const odlety = (stav.mise?.cile ?? []).flatMap((c) => (c.cil.druh === 'dovest' && c.stav !== 'nesplnen' ? [c.cil] : []))
  const zadniVoj = stav.mise?.zamer === 'ustup' && stav.kolo >= 2   // soupeř se stahuje: u svého kraje odletí
  let zvraty: Zvrat[] = []

  const vlajky: Partial<Record<Strana, number>> = {}   // kdy padla vlajková
  const leti: Torpeda[] = []

  for (const s of ziva) {
    if (s.stav !== 'boj') continue
    s.kryje = s.r.postoj === 'kryt' ? poId.get(s.r.kryje!) ?? null : null
    if (s.r.cil) { s.cil = poId.get(s.r.cil) ?? null; s.sekce = s.cil ? -1 : sekce.findIndex((c) => c.id === s.r.cil) }
    if (s.vzpruha) s.moralka = Math.min(100, s.moralka + 30)
    if (s.r.zasah) hlas({ typ: 'zasah', t: 0, svaz: s.v.id, zasah: s.r.zasah })
    if (s.kousek) hlas({ typ: 'kousek', t: 0, svaz: s.v.id, kousek: s.kousek })
    if (s.r.postoj === 'ustup' && !s.r.kam) {
      const n = nejblizsi(s)
      if (n) {
        const l = delka(s.x - n.x, s.z - n.z) || 1, k = letZaKolo(s.v.trida, s.r.formace, s.r.zasah, s.v.vylepseni, s.kousek === 'prulet') * 0.6 / l
        s.kx = mez(s.x + (s.x - n.x) * k); s.kz = mez(s.z + (s.z - n.z) * k); s.leti = true
      }
    }
  }
  // kousky: kdo v tomto kole ruší, láká palbu a loví; opravy a slib platí hned
  const kdoMa = (k: Kousek) => ziva.filter((s) => s.kousek === k)
  const rusici = kdoMa('ruseni'), navnady = kdoMa('navnada'), lovci = kdoMa('lov')
  for (const s of kdoMa('oprava')) opravy(s)
  for (const s of kdoMa('slib')) for (const g of ziva) if (g.v.strana === s.v.strana && g.stav === 'boj') g.moralka = Math.min(100, g.moralka + UCINKY.slib)
  const pevnyCil = new Map(ziva.map((s) => [s, { cil: s.cil, sekce: s.sekce }]))
  snimek(0)

  const KROKU = Math.round(DELKA_KOLA / KROK)
  const zasahy: { na: S; od: S | null; smer: number; trup: number; lx: number; ly: number; lz: number; slabina: number }[] = []
  for (let k = 1; k <= KROKU; k++) {
    const t = k * KROK, tp = t - KROK
    // --- pohyb a natočení
    for (const s of ziva) pohyb(s, KROK)
    rozestup()
    if (odlety.length || zadniVoj) odleti(t)
    for (const s of ziva) {
      if (s.prechod < 1) { s.prechod = Math.min(1, s.prechod + KROK / PRECHOD_S) }
      natoc(s, KROK)
      s.pole = false
      for (const p of stav.pole) {
        const dx = s.x - p.poloha[0], dy = s.y - p.poloha[1], dz = s.z - p.poloha[2]
        if (dx * dx + dy * dy + dz * dz < p.polomer * p.polomer) { s.pole = true; break }
      }
    }
    // --- palba
    for (const s of ziva) {
      if (s.stav !== 'boj' || s.tah || tp < s.dalsi || s.d.sila === 0) continue
      vyber(s)
      if (!s.cil && s.sekce < 0) continue
      const torp = s.d.zbran === 'torpedo'
      const cx = s.cil ? s.cil.x : sekce[s.sekce].poloha[0], cy = s.cil ? s.cil.y : sekce[s.sekce].poloha[1], cz = s.cil ? s.cil.z : sekce[s.sekce].poloha[2]
      const dx = cx - s.x, dy = cy - s.y, dz = cz - s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      const let_ = torp ? Math.max(1, d / (TORPEDO.rychlost * s.torpeda)) : 0
      if (torp && tp + let_ > DELKA_KOLA) { s.dalsi = 99; continue }
      s.dalsi = tp + s.d.interval
      palil[s.i] = 1
      const sw = smerVOsach(s.cx, s.cy, s.cz, dx, dy, dz)
      let sila = s.n * s.d.sila * s.d.interval * tempo * tabulka(s, 'palba', sw) * dalka(d, s.d.dosah)
      sila *= s.r.postoj === 'utok' ? UTOK.palba : s.r.postoj === 'ustup' ? USTUP.palba : s.r.postoj === 'kryt' ? 0.85 : 1
      if (s.rozevrit) sila *= 0.5
      sila *= s.palba
      if (s.kousek === 'salva') { if (s.salvaDo < 0) s.salvaDo = tp + UCINKY.salvaDoba; if (tp < s.salvaDo) sila *= UCINKY.salva }
      if (s.kousek === 'lov' && s.cil && slaby(s.cil)) sila *= UCINKY.lov
      for (const g of rusici) if (g.v.strana !== s.v.strana && g.stav === 'boj' && vzd(g, s) < UCINKY.ruseniDosah) { sila *= UCINKY.ruseni; break }
      if (s.soustredit && (!s.r.cil || s.cil?.v.id === s.r.cil || (s.sekce >= 0 && sekce[s.sekce].id === s.r.cil))) sila *= SOUSTREDIT
      if (!o.odhad) sila *= 0.96 + rnd() * 0.08
      if (torp) {
        const u: Torpeda['u'] = o.zaznam ? { typ: 'palba', t: tp, od: s.v.id, na: s.cil ? s.cil.v.id : sekce[s.sekce].id, zbran: 'torpedo', pocet: s.n, zasah: 0, smer: 'celo', let: Math.round(let_ * 100) / 100, sestreleno: 0 } : null
        if (u) udalosti.push(u)
        leti.push({ od: s, na: s.cil, sekce: s.sekce, dopad: tp + let_, sila, pocet: s.n, x: s.x, y: s.y, z: s.z, u })
      } else if (s.cil) {
        const { smer, zasah } = zasahni(s, s.cil, sila, s.x, s.y, s.z, tp)
        hlas({ typ: 'palba', t: tp, od: s.v.id, na: s.cil.v.id, zbran: s.d.zbran, pocet: s.n, zasah, smer, let: 0, sestreleno: 0 })
      } else {
        hlas({ typ: 'palba', t: tp, od: s.v.id, na: sekce[s.sekce].id, zbran: s.d.zbran, pocet: s.n, zasah: 0.8, smer: smerSekce(sekce[s.sekce].poloha, s.x, s.y, s.z), let: 0, sestreleno: 0 })
        doSekce(s.sekce, sila, tp, s, s.x, s.y, s.z)
      }
    }
    // --- dopady torpéd
    for (let j = leti.length - 1; j >= 0; j--) {
      const w = leti[j]
      if (w.dopad > t) continue
      leti.splice(j, 1)
      if (!w.na) { if (w.u) { w.u.zasah = 0.8; w.u.smer = smerSekce(sekce[w.sekce].poloha, w.x, w.y, w.z) } doSekce(w.sekce, w.sila, w.dopad, w.od, w.x, w.y, w.z); continue }
      if (w.na.stav === 'pryc') continue
      const obrana = odbojKolem(w)
      const dil = obrana / (obrana + TORPEDO.odpor * w.pocet)
      const { smer, zasah } = zasahni(w.od, w.na, w.sila * (1 - dil), w.x, w.y, w.z, w.dopad)
      if (w.u) { w.u.smer = smer; w.u.zasah = zasah * (1 - dil); w.u.sestreleno = Math.round(w.pocet * dil) }
    }
    baterie(tp)
    // --- zápis zásahů, morálka, zlom
    for (const h of zasahy) zapis(h, t)
    zasahy.length = 0
    stanice(t)
    for (const s of ziva) if (s.stav === 'boj') moralka(s, KROK)
    for (const s of ziva) if (s.stav === 'boj' && s.n > 0 && s.moralka <= 0) {
      if (s.vzpruha) { s.moralka = 5; continue }
      s.stav = 'utek'; s.moralka = 0
      hlas({ typ: 'zlom', t, svaz: s.v.id })
      otres(s, MORALKA.soused, 280)
      if (s.v.vlajkova) padla(s, t)
    }
    let zmena = false
    for (const s of ziva) {
      if (s.n === 0) { s.stav = 'pryc'; zmena = true }
      else if (s.stav === 'utek' && (Math.abs(s.x) > BOJISTE + 40 || Math.abs(s.z) > BOJISTE + 40)) { s.stav = 'pryc'; zmena = true }
    }
    if (zmena) ziva = ziva.filter((s) => s.stav !== 'pryc')
    snimek(t)
  }

  const po = zaver()
  if (o.zaznam) udalosti.sort((a, b) => a.t - b.t)
  return { po, rozkazy, snimky, udalosti, matice, pocet: N, ids: vse.map((s) => s.v.id), znicil, ztratil, palil, sekcim, zvraty }

  // ================= pomocné =================
  function mez(v: number) { return Math.max(-BOJISTE, Math.min(BOJISTE, v)) }

  function zaloz(v: Svaz, i: number, r: Rozkaz, poradi: number): S {
    const d = TRIDY[v.trida], tah = r.zasah === 'plnyTah'
    const lode = v.lode.slice(), zive: number[] = []
    for (let j = 0; j < lode.length; j++) if (lode[j] > 0) zive.push(j)
    const kousek = r.kousek && v.kousek && !v.kousekPouzit && v.stav === 'boj' ? v.kousek : null
    const R = letZaKolo(v.trida, r.formace, r.zasah, v.vylepseni, kousek === 'prulet')
    const zk = v.zkusenost ?? 0, ma = (x: string) => !!v.vylepseni?.includes(x)
    const hl = r.kam ? r.kam.hladina : v.hladina
    return {
      i, v, d, r, x: v.poloha[0], y: v.poloha[1], z: v.poloha[2], cx: v.celo[0], cy: v.celo[1], cz: v.celo[2], uhel: Math.atan2(v.celo[0], v.celo[2]),
      lode, zive, n: zive.length, trup0: lode.length * d.trup,
      fm: FORMACE[v.formace], fs: FORMACE[r.formace], prechod: v.formace === r.formace ? 1 : 0,
      moralka: v.moralka, stav: v.stav,
      kx: r.kam ? r.kam.x : v.poloha[0], ky: hl * VYSKA_HLADINY, kz: r.kam ? r.kam.z : v.poloha[2],
      leti: !!r.kam || Math.abs(hl * VYSKA_HLADINY - v.poloha[1]) > 1, rychlost: 0, vmax: R / LETOVY_CAS, rezerva: R * 1.001,
      svisle: (CENA_HLADINY * R) / VYSKA_HLADINY,
      polomer: polomerSvazu(v.trida, zive.length), dalsi: d.zbran === 'torpedo' ? 0.5 + (poradi % 3) * 0.5 : (poradi % 4) * 0.5,
      cil: null, sekce: -1, klid: 0, pole: false, dostal: 0, slabina: false, podelnaV: -9,
      soustredit: r.zasah === 'soustredit', rozevrit: r.zasah === 'rozevrit', tah, vzpruha: r.zasah === 'vzpruha', kryje: null,
      jeVlajka: v.vlajkova, poradi,
      odboj: d.odboj * FORMACE[r.formace].odboj, moral: FORMACE[r.formace].drzi * (v.vlajkova ? MORALKA.vlajkovySvaz : 1) * (1 - UCINKY.zkusenostMoralka * zk) * (ma('hlasnice') ? UCINKY.hlasnice : 1) * (v.trida === 'transporty' ? MORALKA.transporty : 1),
      palba: (1 + UCINKY.zkusenostPalba * zk) * (ma('zamerovace') ? UCINKY.zamerovace : 1), trup: d.trup * (ma('pancir') ? UCINKY.pancir : 1),
      clony: ma('clony') ? UCINKY.clony : 1, torpeda: ma('torpeda') ? UCINKY.torpeda : 1, obrat: ma('motory') ? UCINKY.motoryObrat : 1,
      kousek, salvaDo: -1, odletel: false,
    }
  }
  function tabulka(s: S, co: 'palba' | 'dostava', smer: Smer): number {
    const b = s.fs[co][smer]
    return s.prechod >= 1 ? b : s.fm[co][smer] * (1 - s.prechod) + b * s.prechod
  }
  function dalka(d: number, dosah: number): number {
    const p = d / dosah
    if (p >= 1) return p > 1 ? 0 : DALKA.nejmin
    return p <= DALKA.blizko ? 1 : 1 - (1 - DALKA.nejmin) * (p - DALKA.blizko) / (1 - DALKA.blizko)
  }
  function vzd(a: S, b: S) { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return Math.sqrt(x * x + y * y + z * z) }
  function nejblizsi(s: S): S | null {
    let n: S | null = null, nd = 1e9
    for (const c of ziva) if (c.v.strana !== s.v.strana && c.stav === 'boj') { const d = vzd(s, c); if (d < nd) { nd = d; n = c } }
    return n
  }

  function pohyb(s: S, dt: number) {
    if (s.stav === 'utek') {
      const n = nejblizsi(s), dom = s.v.strana === 'hrac' ? 1 : -1
      let ux = Math.sign(s.x) * 0.25, uz = dom
      if (n) { const l = delka(s.x - n.x, s.z - n.z) || 1; ux += ((s.x - n.x) / l) * 0.7; uz += ((s.z - n.z) / l) * 0.7 }
      const l = delka(ux, uz) || 1
      s.rychlost = Math.min(s.d.let * 1.1 / LETOVY_CAS, s.rychlost + s.d.let / LETOVY_CAS * dt * 0.5)
      const v = lovci.some((g) => g.cil === s && g.stav === 'boj') ? s.rychlost * UCINKY.lovUtek : s.rychlost
      s.kx = s.x + (ux / l) * 100; s.kz = s.z + (uz / l) * 100
      s.x += (ux / l) * v * dt; s.z += (uz / l) * v * dt
      return
    }
    if (s.kryje && s.kryje.stav === 'boj') {
      // místo mezi krytým svazem a jeho nejbližším nepřítelem
      const c = s.kryje, n = nejblizsi(c)
      let ux = c.cx, uz = c.cz
      if (n) { const l = delka(n.x - c.x, n.z - c.z) || 1; ux = (n.x - c.x) / l; uz = (n.z - c.z) / l }
      const o = Math.min(KRYT.dosah * 0.8, (c.polomer + s.polomer) * 0.85)
      s.kx = c.x + ux * o; s.kz = c.z + uz * o; s.ky = c.y
      s.leti = delka(s.kx - s.x, s.kz - s.z) > 12 || Math.abs(s.ky - s.y) > 4
    }
    if (!s.leti) { s.rychlost = 0; return }
    const dx = s.kx - s.x, dy = s.ky - s.y, dz = s.kz - s.z
    const D = delka(dx, dz) + Math.abs(dy) * s.svisle
    const a = s.vmax / 1.5
    s.rychlost = Math.min(s.vmax, s.rychlost + a * dt, Math.sqrt(2 * a * D) + 0.5)
    const krok = Math.min(s.rychlost * dt * (s.pole ? POLE.let : 1), s.rezerva)
    s.rezerva -= krok
    if (D <= krok || D < 0.5) { s.x = s.kx; s.y = s.ky; s.z = s.kz; s.leti = false; return }
    const f = krok / D
    s.x += dx * f; s.y += dy * f; s.z += dz * f
  }
  /** Svazy se neprolínají: mírné odpuzování, těžší uhne méně. Obletují i stanici. */
  function rozestup() {
    for (let a = 0; a < ziva.length; a++) for (let b = a + 1; b < ziva.length; b++) {
      const p = ziva[a], q = ziva[b]
      const dy = Math.abs(p.y - q.y)
      const min = (p.polomer + q.polomer) * 0.85
      if (dy > min * 0.9) continue
      if ((p.kousek === 'prulet' || q.kousek === 'prulet') && p.v.strana !== q.v.strana) continue
      let dx = q.x - p.x, dz = q.z - p.z
      let d = delka(dx, dz)
      if (d >= min) continue
      if (d < 0.01) { dx = p.v.strana === q.v.strana ? 1 : 0.6; dz = 0.8; d = 1 }
      const tlak = Math.min(14, (min - d) * 0.5), mp = p.d.trup * p.lode.length, mq = q.d.trup * q.lode.length, m = mp + mq
      p.x -= (dx / d) * tlak * (mq / m); p.z -= (dz / d) * tlak * (mq / m)
      q.x += (dx / d) * tlak * (mp / m); q.z += (dz / d) * tlak * (mp / m)
      zastav(p); zastav(q)
    }
    for (const s of ziva) {
      const navic = pevnost ? PEVNOST.odstup : 0
      const dx = s.x - ceny.x, dz = s.z - ceny.z, d = delka(dx, dz), min = Math.min(150, 75 + s.polomer * 0.7) + navic
      if (!zadna && d < min && Math.abs(s.y - ceny.y) < 110 + navic * 0.5) {
        const tlak = Math.min(10, (min - d) * 0.4), l = d || 1
        s.x += (d ? dx / l : 0) * tlak; s.z += (d ? dz / l : s.v.strana === 'hrac' ? 1 : -1) * tlak
      }
      if (s.stav === 'boj') { s.x = mez(s.x); s.z = mez(s.z) }
    }
  }
  /** Místo je obsazené: svaz se netlačí dál a zůstane vedle. */
  function zastav(s: S) {
    if (!s.leti || s.kryje || s.stav !== 'boj' || delka(s.kx - s.x, s.kz - s.z) > s.polomer * 1.3) return
    s.kx = s.x; s.kz = s.z
  }
  function natoc(s: S, dt: number) {
    let tx = s.kx - s.x, ty = 0, tz = s.kz - s.z, na = s.leti || s.stav === 'utek'
    if (s.stav === 'boj') {
      const p = pevnyCil.get(s)!
      let c = p.cil && p.cil.stav !== 'pryc' ? p.cil : s.cil && s.cil.stav !== 'pryc' && !s.leti ? s.cil : s.cil && s.cil.stav === 'boj' && vzd(s, s.cil) < s.d.dosah * 1.1 ? s.cil : null
      if (!c && p.sekce < 0) { const n = nejblizsi(s); if (n && (!s.leti || s.r.postoj === 'ustup' || vzd(s, n) < s.d.dosah * 1.2)) c = n }
      if (c) { tx = c.x - s.x; ty = c.y - s.y; tz = c.z - s.z; na = true }
      else if (p.sekce >= 0 && sekce[p.sekce].trup > 0) { tx = sekce[p.sekce].poloha[0] - s.x; ty = -s.y; tz = sekce[p.sekce].poloha[2] - s.z; na = true }
    }
    if (!na) return
    let dif = Math.atan2(tx, tz) - s.uhel
    if (dif > Math.PI) dif -= 2 * Math.PI; else if (dif < -Math.PI) dif += 2 * Math.PI
    const max = (s.d.otaceni * s.obrat * Math.PI / 180) * dt * (s.stav === 'utek' ? 2 : 1)
    s.uhel += Math.max(-max, Math.min(max, dif))
    if (s.uhel > Math.PI) s.uhel -= 2 * Math.PI; else if (s.uhel < -Math.PI) s.uhel += 2 * Math.PI
    const sklon = Math.atan2(ty, delka(tx, tz) || 1) * SKLON_CELA
    const cy = s.cy + (Math.sin(sklon) - s.cy) * Math.min(1, dt * 0.5), h = Math.sqrt(1 - cy * cy)
    s.cy = cy; s.cx = Math.sin(s.uhel) * h; s.cz = Math.cos(s.uhel) * h
  }

  /** Vybere cíl; Návnada na sebe strhne palbu mířenou na své sousedy. */
  function vyber(s: S) {
    vyberCil(s)
    const c = s.cil
    if (c && navnady.length) for (const g of navnady) if (g !== c && g.v.strana === c.v.strana && g.stav === 'boj' && g.n > 0 && vzd(g, c) < UCINKY.navnadaDosah && vzd(g, s) <= s.d.dosah) { s.cil = g; break }
  }
  /** Zadaný cíl, když je v dosahu, jinak ten, kterému teď svaz ublíží nejvíc. */
  function vyberCil(s: S) {
    const p = pevnyCil.get(s)!
    if (p.cil && p.cil.stav !== 'pryc' && p.cil.n > 0 && vzd(s, p.cil) <= s.d.dosah) { s.cil = p.cil; s.sekce = -1; return }
    if (p.sekce >= 0 && sekce[p.sekce].trup > 0 && drzi !== s.v.strana) {
      const q = sekce[p.sekce].poloha
      if (delka(q[0] - s.x, q[1] - s.y, q[2] - s.z) <= s.d.dosah) { s.sekce = p.sekce; s.cil = null; return }
    }
    let nej: S | null = null, ns = 0
    for (const c of ziva) {
      if (c.v.strana === s.v.strana || c.n === 0) continue
      const dx = c.x - s.x, dy = c.y - s.y, dz = c.z - s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d > s.d.dosah) continue
      let h = UCINNOST[s.v.trida][c.v.trida] * tabulka(s, 'palba', smerVOsach(s.cx, s.cy, s.cz, dx, dy, dz)) * dalka(d, s.d.dosah) * obrana(c, smerVOsach(c.cx, c.cy, c.cz, -dx, -dy, -dz))
      if (c === s.cil) h *= 1.3
      if (c.jeVlajka) h *= 1.15
      if (c.v.trida === 'transporty') h *= 1.25
      if (c.stav === 'utek') h *= s.v.trida === 'stihaci' ? HONBA : 0.6
      if (h > ns) { ns = h; nej = c }
    }
    s.cil = nej; s.sekce = -1
    // proti pevnosti nikdo nezahálí: bez svazu v dosahu se pálí na sekci, která je odsud nejvíc odkrytá
    if (!nej && pevnost && drzi !== s.v.strana) {
      let nv = 0
      for (let j = 0; j < sekce.length; j++) if (sekce[j].trup > 0) {
        const q = sekce[j].poloha, d = delka(q[0] - s.x, q[1] - s.y, q[2] - s.z)
        if (d > s.d.dosah) continue
        const h = odkrytiSekce(sekce[j], stav.stanice.poloha, [s.x, s.y, s.z]) * dalka(d, s.d.dosah) * (sekce[j].druh === 'baterie' ? 1.3 : sekce[j].druh === 'jadro' ? 1 - PEVNOST.stitJadro * stit() : 1)
        if (h > nv) { nv = h; s.sekce = j }
      }
    }
  }
  /** Kořist pro Lov: utíká, má málo morálky nebo půlku lodí. */
  function slaby(c: S) { return c.stav === 'utek' || c.moralka < UCINKY.lovMoralka || c.n < c.lode.length * UCINKY.lovLode }
  /** Násobek poškození podle tvaru svazu a zasažené strany; Zeď a Clony chrání slabiny. */
  function tvarObrany(c: S, smer: Smer): number {
    if (c.kousek === 'zed') return tabulka(c, 'dostava', 'celo') * UCINKY.zed
    const v = tabulka(c, 'dostava', smer)
    return c.clony !== 1 && v >= 1.15 ? v * c.clony : v
  }
  /** Násobek poškození, které svaz z daného směru dostane. */
  function obrana(c: S, smer: Smer): number {
    if (c.stav === 'utek') return UTEK_KRYT
    let m = tvarObrany(c, smer)
    m *= c.r.postoj === 'utok' ? UTOK.dostava : c.r.postoj === 'ustup' ? USTUP.dostava : 1
    if (c.rozevrit) m *= 0.5
    if (c.tah && c.leti) m *= TAH.dostava
    if (c.pole) m *= POLE.zasah
    if (c.kousek === 'navnada') m *= UCINKY.navnada
    return m
  }
  function zasahni(od: S, na: S, sila: number, x: number, y: number, z: number, t: number): { smer: Smer; zasah: number } {
    let dil = 1
    for (const g of ziva) if (g.kryje === na && g.stav === 'boj' && g.n > 0 && vzd(g, na) < KRYT.dosah) {
      zaradDo(od, g, sila * KRYT.podil, x, y, z); dil = 1 - KRYT.podil; break
    }
    const v = zaradDo(od, na, sila * dil, x, y, z)
    if (v.tvar >= 1.5 && t - na.podelnaV > 5) { na.podelnaV = t; hlas({ typ: 'podelna', t, od: od.v.id, na: na.v.id, smer: v.smer }) }
    return { smer: v.smer, zasah: Math.max(0.05, Math.min(1, 0.5 * v.m * dil)) }
  }
  function zaradDo(od: S | null, na: S, sila: number, x: number, y: number, z: number, ucinnost?: number) {
    const dx = x - na.x, dy = y - na.y, dz = z - na.z
    const smer = smerVOsach(na.cx, na.cy, na.cz, dx, dy, dz), m = obrana(na, smer)
    const tvar = na.stav === 'utek' ? 1 : tvarObrany(na, smer)
    const l = delka(dx, dy, dz) || 1, h = delka(na.cx, na.cz) || 1
    zasahy.push({
      na, od, smer: SI[smer], trup: sila * m * (ucinnost ?? UCINNOST[od!.v.trida][na.v.trida]) * (od && od.v.trida === 'stihaci' && na.stav === 'utek' ? HONBA : 1),
      lx: (dx * -na.cz + dz * na.cx) / h / l, ly: dy / l, lz: -(dx * na.cx + dy * na.cy + dz * na.cz) / l, slabina: tvar >= 1.5 ? 1 : 0,
    })
    return { smer, m, tvar }
  }
  function odbojKolem(w: Torpeda): number {
    const c = w.na!
    let o = c.stav === 'utek' ? c.odboj * c.n * 0.3 : c.odboj * c.n
    for (const g of ziva) {
      if (g === c || g.v.strana !== c.v.strana || g.stav !== 'boj') continue
      const d = vzd(g, c)
      if (d < 200) o += g.odboj * g.n * (g.kryje === c || g.r.formace === 'koule' ? 1 : 0.4)
      else if (g.v.trida === 'stihaci') {
        const dx = c.x - w.x, dy = c.y - w.y, dz = c.z - w.z
        const f = ((g.x - w.x) * dx + (g.y - w.y) * dy + (g.z - w.z) * dz) / (dx * dx + dy * dy + dz * dz || 1)
        if (f > 0 && f < 1 && delka(w.x + dx * f - g.x, w.y + dy * f - g.y, w.z + dz * f - g.z) < 110) o += g.odboj * g.n
      }
    }
    return o
  }
  function doSekce(j: number, sila: number, t: number, od: S, x: number, y: number, z: number) {
    const c = sekce[j]
    if (!c || c.trup <= 0) return
    let k = c.druh !== 'stit' && funguje('stit') ? 0.6 : 1.2
    if (pevnost) k = 1.2 * PEVNOST.ucinnost[od.v.trida] * odkrytiSekce(c, stav.stanice.poloha, [x, y, z]) * (c.druh === 'stit' ? 1 : 1 - stit() * (c.druh === 'jadro' ? PEVNOST.stitJadro : PEVNOST.stitOstatni))
    const pred = c.trup
    c.trup = Math.max(0, c.trup - sila * k)
    sekcim[od.i] += pred - c.trup
    if (c.trup > 0) return
    hlas({ typ: 'sekce', t, sekce: c.id })
    // bez jádra je po pevnosti: zbylé sekce zhasnou s ním
    if (pevnost && c.druh === 'jadro') for (const d of sekce) if (d.trup > 0) { d.trup = 0; hlas({ typ: 'sekce', t, sekce: d.id }) }
  }
  function smerSekce(p: Vec3, x: number, y: number, z: number): Smer {
    if (!pevnost || Math.abs(y - p[1]) * VAHA_VYSKY < delka(x - p[0], z - p[2])) return 'celo'
    return y > p[1] ? 'shora' : 'zdola'
  }
  /** Kousek Za letu: opraví trupy a každou šestou loď svazu vrátí ze ztracených do boje. */
  function opravy(s: S) {
    for (const g of ziva) if (g.v.strana === s.v.strana && g.stav === 'boj' && (g === s || vzd(g, s) < UCINKY.opravaDosah)) {
      for (const j of g.zive) g.lode[j] = Math.min(1, g.lode[j] + (g === s ? UCINKY.opravaTrup : UCINKY.opravaSoused))
    }
    let zpet = Math.max(1, Math.floor(s.lode.length / UCINKY.opravaLodi))
    for (let j = 0; j < s.lode.length && zpet > 0; j++) if (s.lode[j] <= 0) { s.lode[j] = UCINKY.opravaTrup; s.zive.push(j); s.n++; zpet-- }
  }
  /** Mise: svazy ze seznamu, které doletěly do cíle, a soupeř na ústupu u svého kraje zmizí do bezpečí. */
  function odleti(t: number) {
    let zmena = false
    for (const s of ziva) if (s.stav === 'boj') {
      const doma = zadniVoj && s.v.strana === 'souper' && s.z <= -(BOJISTE - 30)
      if (!doma && !odlety.some((o) => s.v.strana === 'hrac' && o.svazy.includes(s.v.id) && Math.abs(s.y - o.kam.hladina * VYSKA_HLADINY) < 60 && delka(s.x - o.kam.x, s.z - o.kam.z) <= o.kam.polomer)) continue
      s.stav = 'pryc'; s.odletel = true; zmena = true
      hlas({ typ: 'odlet', t, svaz: s.v.id })
    }
    if (zmena) ziva = ziva.filter((s) => s.stav !== 'pryc')
  }

  /** Rozdělí poškození konkrétním lodím: nejdřív ty na zasažené straně a už načaté. */
  function zapis(h: (typeof zasahy)[number], t: number) {
    const s = h.na
    if (s.n === 0) return
    const trup = s.trup, misto = mistaFormace(s.r.formace, s.lode.length, s.d.rozestup)
    const meritko = 1 / s.polomer
    let zbyva = h.trup / trup, celkem = 0, mrtvych = 0
    const davka = Math.max(0.6, zbyva / 12)
    while (zbyva > 1e-6 && s.n > 0) {
      let nej = 0, nv = -1e9
      const pokusu = Math.min(6, s.n)
      for (let p = 0; p < pokusu; p++) {
        const q = Math.floor(rnd() * s.n), j = s.zive[q]
        const v = (misto[j * 3] * h.lx + misto[j * 3 + 1] * h.ly + misto[j * 3 + 2] * h.lz) * meritko + (1 - s.lode[j]) * 3 - (j === 0 && s.jeVlajka ? 50 : 0)
        if (v > nv) { nv = v; nej = q }
      }
      let j = s.zive[nej]
      // vlajková loď padá jako poslední ze svazu
      if (j === 0 && s.jeVlajka && s.n > 1) { nej = nej ? 0 : 1; j = s.zive[nej] }
      const rana = Math.min(zbyva, s.lode[j], davka)
      s.lode[j] -= rana; zbyva -= rana; celkem += rana
      if (s.lode[j] <= 0.02) {
        s.lode[j] = 0; mrtvych++
        s.zive[nej] = s.zive[s.n - 1]; s.zive.pop(); s.n--
        hlas({ typ: 'ztrata', t: Math.max(0, t - rnd() * KROK), svaz: s.v.id, lod: j, smer: SMERY[h.smer] })
      }
    }
    ztratil[s.i] += mrtvych
    if (h.od) { znicil[h.od.i] += mrtvych; matice[(s.i * N + h.od.i) * 5 + h.smer] += celkem }
    s.klid = 0
    if (s.stav === 'boj') {
      const podil = celkem / s.lode.length
      s.moralka -= podil * MORALKA.ztraty * (h.slabina ? MORALKA.slabina : 1) * s.moral * (s.r.postoj === 'drzet' ? MORALKA.drzet : 1)
    }
    if (s.n === 0) {
      otres(s, MORALKA.soused, 280)
      if (s.v.vlajkova && s.stav === 'boj') { hlas({ typ: 'vlajkova', t, svaz: s.v.id }); padla(s, t) }
    }
  }
  function otres(s: S, kolik: number, dosah: number) {
    for (const g of ziva) if (g !== s && g.stav === 'boj' && vzd(g, s) < dosah) g.moralka += g.v.strana === s.v.strana ? -kolik : kolik * 0.5
  }
  function padla(s: S, t: number) {
    if (vlajky[s.v.strana] !== undefined) return
    vlajky[s.v.strana] = t
    for (const g of ziva) if (g !== s && g.stav === 'boj') g.moralka = g.v.strana === s.v.strana ? Math.max(g.vzpruha ? 5 : 0, g.moralka - MORALKA.vlajkova) : g.moralka + 10
  }
  function moralka(s: S, dt: number) {
    s.klid += dt
    let zisk = 0
    if (s.klid > 4) zisk += MORALKA.klid
    if (s.r.postoj === 'ustup') zisk += USTUP.moralka
    if (drzi === s.v.strana && uStanice(s)) zisk += MORALKA.stanice
    for (const g of ziva) if (g.jeVlajka && g !== s && g.v.strana === s.v.strana && g.stav === 'boj' && vzd(g, s) < 260) { zisk += MORALKA.uVlajky; break }
    // kužel zblízka
    for (const g of ziva) if (g.cil === s && g.fs.prulom > 0 && g.prechod >= 1 && g.stav === 'boj' && !g.tah && g.r.postoj !== 'ustup' && vzd(g, s) < PRULOM.dosah + s.polomer) {
      const pomer = (g.n * g.d.trup) / (s.n * s.d.trup || 1)
      zisk -= PRULOM.moralka * g.fs.prulom * Math.min(1.4, 0.5 + pomer * 0.5) * (s.r.postoj === 'drzet' ? 0.8 : 1)
    }
    s.moralka = Math.min(100, s.moralka + zisk * dt)
  }
  function uStanice(s: S) { return !zadna && Math.abs(s.y - ceny.y) < VYSKA_HLADINY * 0.6 && delka(s.x - ceny.x, s.z - ceny.z) < STANICE.polomer }

  function stanice(t: number) {
    if (zadna) return
    if (pevnost && (funguje('stit') || funguje('baterie') || !funguje('jadro'))) { opravujStanice(); return } // obsadit jde až pevnost bez štítu a baterií
    let h = 0, p = 0
    for (const s of ziva) if (s.stav === 'boj' && uStanice(s)) { const v = s.n / s.lode.length * Math.sqrt(s.trup0); if (s.v.strana === 'hrac') h += v; else p += v }
    const kdo: StranaPevnosti = h > p * 1.5 ? 'hrac' : p > h * 1.5 ? 'souper' : null
    if (kdo) obsazeni += (kdo === 'hrac' ? 1 : -1) * STANICE.tempo * KROK * Math.min(1.6, 0.7 + (kdo === 'hrac' ? h : p) / 45 / Math.sqrt(nasobekStanice))
    else if (!h && !p && drzi) obsazeni += (drzi === 'hrac' ? 1 : -1) * KROK
    obsazeni = Math.max(-100, Math.min(100, obsazeni))
    const novy: StranaPevnosti = obsazeni >= 100 ? 'hrac' : obsazeni <= -100 ? 'souper' : drzi
    if (novy !== drzi) { drzi = novy; hlas({ typ: 'stanice', t, drzi }) }
    opravujStanice()
  }
  function opravujStanice() {
    if (drzi && funguje('jadro')) for (const s of ziva) if (s.v.strana === drzi && s.stav === 'boj' && uStanice(s)) for (let j = 0; j < s.n; j++) { const l = s.zive[j]; if (s.lode[l] < 1) s.lode[l] = Math.min(1, s.lode[l] + STANICE.oprava * KROK) }
  }
  function baterie(t: number) {
    if (!drzi) return
    const sila = STANICE.sila * nasobekStanice * 2 * tempo * (pevnost ? PEVNOST.sila * (0.5 + 0.25 * sekce.filter((x) => x.druh === 'reaktor' && x.trup > 0).length) : funguje('reaktor') ? 1 : 0.5)
    for (let j = 0; j < sekce.length; j++) {
      const b = sekce[j]
      if (b.druh !== 'baterie' || b.trup <= 0 || t < baterieDalsi[j]) continue
      let c: S | null = null, cd = pevnost ? PEVNOST.dosah : STANICE.dosah
      for (const s of ziva) if (s.v.strana !== drzi && s.stav === 'boj' && s.n > 0) {
        // baterie pevnosti pálí jen na svůj bok
        if (pevnost && (s.x - b.poloha[0]) * (b.poloha[0] - ceny.x) + (s.z - b.poloha[2]) * (b.poloha[2] - ceny.z) <= 0) continue
        const d = delka(s.x - b.poloha[0], s.y - b.poloha[1], s.z - b.poloha[2])
        if (d < cd) { cd = d; c = s }
      }
      if (!c) continue
      baterieDalsi[j] = t + 2
      const v = zaradDo(null, c, pevnost && Math.abs(c.y - b.poloha[1]) > VYSKA_HLADINY / 2 ? sila * PEVNOST.jinaHladina : sila, b.poloha[0], b.poloha[1], b.poloha[2], 1)
      hlas({ typ: 'palba', t, od: b.id, na: c.v.id, zbran: 'paprsek', pocet: 2, zasah: Math.min(1, 0.5 * v.m), smer: v.smer, let: 0, sestreleno: 0 })
    }
  }

  function snimek(t: number) {
    if (!o.zaznam) return
    const svazy: Snimek['svazy'] = {}
    for (const s of vse) if (s.v.prilet <= stav.kolo) svazy[s.v.id] = { poloha: [s.x, s.y, s.z], celo: [s.cx, s.cy, s.cz], prechod: s.prechod, zivych: s.n, moralka: Math.max(0, s.moralka), stav: s.stav }
    snimky.push({ t, svazy, obsazeni })
  }

  function zaver(): StavBitvy {
    const svazy: Svaz[] = vse.map((s) => s.v.prilet > stav.kolo || s.v.stav === 'pryc' ? { ...s.v, lode: s.v.lode.slice(), poloha: [...s.v.poloha] as Vec3, celo: [...s.v.celo] as Vec3 } : {
      ...s.v, lode: s.lode, poloha: [s.x, s.y, s.z], celo: [s.cx, s.cy, s.cz], formace: s.r.formace,
      hladina: (Math.max(-1, Math.min(1, Math.round(s.y / VYSKA_HLADINY))) || 0) as Hladina, moralka: Math.max(0, Math.min(100, s.moralka)), stav: s.stav,
    })
    const vysledny: StavBitvy = {
      ...stav, svazy, stanice: { ...(stav.stanice.rezim ? { rezim } : {}), poloha: [...stav.stanice.poloha] as Vec3, drzi, obsazeni, sekce },
      pole: stav.pole.map((p) => ({ ...p, poloha: [...p.poloha] as Vec3 })), veleni: { hrac: VELENI_ZA_KOLO, souper: VELENI_ZA_KOLO }, konec: stav.konec,
    }
    vse.forEach((s, i) => { if (s.odletel) svazy[i].odletel = true; if (s.kousek) svazy[i].kousekPouzit = true })
    if (o.odhad) return vysledny
    if (stav.mise) zvraty = uzavriMisi(vysledny, { udalosti, snimky, ztratil })
    else vysledny.konec = stav.konec ?? konec(vysledny)
    if (!vysledny.konec) {
      if (pevnost) {
        // každý živý dok pevnosti pošle posilu jednou za tři kola, střídavě
        const doky = sekce.filter((s) => s.druh === 'dok')
        if (drzi && funguje('jadro')) doky.forEach((d, i) => {
          if (d.trup <= 0 || (stav.kolo + i * 2) % PEVNOST.posilyPo !== 0) return
          const n = posilovySvaz(vysledny, drzi!, stav.kolo + 1, STANICE.posilyDil), l = delka(d.poloha[0], d.poloha[2]) || 1
          n.poloha = [d.poloha[0] / l * 230, 0, d.poloha[2] / l * 230]
          svazy.push(n); hlas({ typ: 'posily', t: DELKA_KOLA, svaz: n.id })
        })
      } else if (drzi && funguje('dok') && stav.kolo % STANICE.posily === 0) {
        const n = posilovySvaz(vysledny, drzi, stav.kolo + 1, STANICE.posilyDil)
        svazy.push(n)
        hlas({ typ: 'posily', t: DELKA_KOLA, svaz: n.id })
      }
      vysledny.kolo = stav.kolo + 1
    }
    return vysledny
  }
  function konec(p: StavBitvy): Vysledek | null {
    const v = sectiVysledek(p)
    const h = vlajky.hrac, s = vlajky.souper
    if (h !== undefined || s !== undefined) {
      // padly-li obě, prohrál ten, komu dřív; přesně naráz rozhodnou body
      const vitez = (s ?? 99) < (h ?? 99) ? 'hrac' : (h ?? 99) < (s ?? 99) ? 'souper' : v.vitez
      return { ...v, vitez, duvod: 'vlajkova' }
    }
    // kolik trupu ještě bojuje proti tomu, s čím strana začínala
    const sila = (k: Strana) => {
      let ted = 0, start = 0
      for (const x of p.svazy) if (x.strana === k) {
        if (x.prilet === 0) start += x.lode.length * TRIDY[x.trida].trup
        if (x.stav === 'boj') ted += x.lode.reduce((a, l) => a + (l > 0 ? 1 : 0), 0) * TRIDY[x.trida].trup
      }
      return ted / (start || 1)
    }
    const sh = sila('hrac'), ss = sila('souper')
    if (sh < ROZPRASENI || ss < ROZPRASENI) return { ...v, vitez: sh > ss ? 'hrac' : ss > sh ? 'souper' : v.vitez, duvod: 'rozprasen' }
    return p.kolo >= p.maxKol ? v : null
  }
}

export function provedKolo(stav: StavBitvy, rozkazy: Rozkaz[]): ZaznamKola {
  const v = spocti(stav, rozkazy, { zaznam: true })
  const bilance: ZaznamKola['bilance'] = {}
  v.ids.forEach((id, i) => {
    if (stav.svazy[i].prilet > stav.kolo || stav.svazy[i].stav === 'pryc') return
    const zeSmeru: Record<Smer, number> = { celo: 0, bok: 0, zad: 0, shora: 0, zdola: 0 }
    for (let j = 0; j < v.pocet; j++) for (let k = 0; k < 5; k++) zeSmeru[SMERY[k]] += v.matice[(i * v.pocet + j) * 5 + k]
    for (const k of SMERY) zeSmeru[k] = Math.round(zeSmeru[k] * 10) / 10
    bilance[id] = { znicil: v.znicil[i], ztratil: v.ztratil[i], zeSmeru }
  })
  return { kolo: stav.kolo, delka: DELKA_KOLA, pred: stav, po: v.po, rozkazy: v.rozkazy, snimky: v.snimky, udalosti: v.udalosti, bilance, ...(v.zvraty.length ? { zvraty: v.zvraty } : {}) }
}
export type { Zasah }
