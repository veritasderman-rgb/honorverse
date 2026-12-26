/**
 * Cíle mise očima plánovače: jak daleko je hráč k výhře. Obě strany počítají totéž, soupeř s opačným znaménkem,
 * takže sám od sebe brání to, co hráč chce získat, a jde po tom, co hráč musí uchránit.
 */
import { CENA_HLADINY, KRAJ_USTUPU, ROZPRASENI_MISE, TRIDY, VYSKA_HLADINY } from '../jadro/data'
import { letZaKolo, odkrytiSekce } from '../jadro/geometrie'
import type { DruhCile, StavBitvy, StavCile, StavMise, Svaz } from '../jadro/typy'
import { cena, zivych } from './sila'
import { dosah, tlak } from './zbrane'

export type Dovest = Extract<DruhCile, { druh: 'dovest' }>
/** Váha cílů v dílech celé síly na bojišti. */
export const VAHA_CILE = { hlavni: 0.4, vedlejsi: 0.05, vlajkaHrace: 0.3, ohrozeni: 0.45, unik: 0.5, odchod: 0.4, /** útočící soupeř: být na dostřel, i když hráč couvá do kouta */ dotah: 0.12 }

/** Kolik kol letu zbývá svazu do kruhu, nejrychlejší formací a bez zásahů velení. */
export function kolDoKruhu(s: Svaz, kam: Dovest['kam']): number {
  const d = Math.max(0, Math.hypot(s.poloha[0] - kam.x, s.poloha[2] - kam.z) - kam.polomer * 0.9), dh = Math.abs(s.poloha[1] - kam.hladina * VYSKA_HLADINY) / VYSKA_HLADINY
  return d / letZaKolo(s.trida, 'kuzel', null, s.vylepseni) + dh * CENA_HLADINY
}
/** Cíle doprovodu, na kterých ještě záleží, hlavní první. */
export const doprovody = (m: StavMise | undefined): { c: StavCile; d: Dovest }[] =>
  (m?.cile ?? []).flatMap((c) => (c.cil.druh === 'dovest' && c.stav !== 'nesplnen' ? [{ c, d: c.cil }] : [])).sort((a, b) => Number(b.c.hlavni) - Number(a.c.hlavni))
export const kruhSvazu = (m: StavMise | undefined, id: string): Dovest | null => doprovody(m).find((x) => x.d.svazy.includes(id))?.d ?? null

/** Svazy, na kterých stojí cíle: koho musí hráč uchránit a koho dostat. */
export function klicove(m: StavMise | undefined): { chranit: Set<string>; znicit: Set<string> } {
  const chranit = new Set<string>(), znicit = new Set<string>()
  for (const c of m?.cile ?? []) {
    if (c.stav === 'nesplnen') continue
    if (c.cil.druh === 'dovest') for (const x of c.cil.svazy) chranit.add(x)
    if (c.stav !== 'bezi') continue
    if (c.cil.druh === 'prezit') for (const x of c.cil.svazy ?? []) chranit.add(x)
    if (c.cil.druh === 'znicit' && Array.isArray(c.cil.svazy)) for (const x of c.cil.svazy) znicit.add(x)
  }
  return { chranit, znicit }
}
/** Sekce, které chce hráč zničit, a co jim stojí v cestě. */
export function chteneSekce(stav: StavBitvy): Set<string> {
  const v = new Set<string>()
  if (stav.stanice.rezim !== 'pevnost' || stav.stanice.drzi !== 'souper') return v
  const zive = (druh: string) => stav.stanice.sekce.filter((s) => s.druh === druh && s.trup > 0)
  for (const c of stav.mise?.cile ?? []) if (c.stav === 'bezi') {
    if (c.cil.druh === 'sekce') for (const x of c.cil.sekce) v.add(x)
    if (c.cil.druh === 'obsadit' || c.cil.druh === 'udrzet') for (const s of stav.stanice.sekce) if (s.druh === 'stit' || s.druh === 'baterie') v.add(s.id)
  }
  // jádro kryje štít: dokud drží, je první na řadě
  if (v.has('jadro') && zive('reaktor').length) for (const s of zive('stit')) v.add(s.id)
  for (const s of stav.stanice.sekce) if (s.trup <= 0) v.delete(s.id)
  return v
}

const zdraviLodi = (s: Svaz) => { let n = 0; for (const l of s.lode) n += l > 0 ? 0.6 + 0.4 * l : 0; return n }
const mez = (v: number) => Math.max(0, Math.min(1, v))

/** Jak blízko je hráč výhře, v bodech trupu (kladné = dobré pro hráče). `meritko` = celková cena flotil. */
export function hodnotaCilu(po: StavBitvy, meritko: number, w = VAHA_CILE): number {
  const m = po.mise
  if (!m) return 0
  const zbyva = po.maxKol - po.kolo, boj = po.svazy.filter((s) => s.stav === 'boj' && s.prilet <= po.kolo + 1), podle = (id: string) => po.svazy.find((s) => s.id === id)
  let v = 0
  const vlajkaH = po.svazy.find((s) => s.strana === 'hrac' && s.vlajkova)
  if (vlajkaH && vlajkaH.stav === 'boj') {
    // pád vlajkové je prohra: počítá se i to, kolik po ní může v příštím kole střílet
    let rana = 0
    for (const a of boj) if (a.strana === 'souper') rana += tlak(a, zivych(a), vlajkaH)
    v -= w.vlajkaHrace * w.ohrozeni * Math.min(1.2, rana / (zdraviLodi(vlajkaH) * TRIDY[vlajkaH.trida].trup + 1))
  }
  if (vlajkaH && !vlajkaH.odletel) v += w.vlajkaHrace * (vlajkaH.stav === 'boj' ? 0.4 * mez(zivych(vlajkaH) / vlajkaH.lode.length) + 0.6 * mez(vlajkaH.moralka / 50) : -2.5)
  if (vlajkaH?.odletel) v += w.vlajkaHrace
  let nasTrup = 0, nasStart = 0
  for (const s of po.svazy) if (s.strana === 'hrac' && s.trida !== 'transporty' && s.prilet <= po.kolo) { const t = TRIDY[s.trida].trup; nasStart += s.lode.length * t; if (s.stav === 'boj' || s.odletel) nasTrup += zivych(s) * t }
  const nase = nasStart ? nasTrup / nasStart : 1
  // v průletu se flotily potkají samy, dotahovat se nemusí nikdo
  if (!m.prulet && (m.zamer === 'utok' || m.zamer === 'lov')) v -= w.dotah * dotah()
  for (const c of m.cile) {
    // splněný doprovod dál stojí za to: každá další loď v bezpečí se počítá
    if (c.stav === 'nesplnen' || (c.stav === 'splnen' && c.cil.druh !== 'dovest')) continue
    const vaha = c.hlavni ? w.hlavni : w.vedlejsi, d = c.cil
    v += vaha * (d.druh === 'dovest' ? dovest(d) : postup(c))
  }
  return v * meritko

  /** Jaký díl soupeřovy palby má hráčovy válečné lodě na dostřel, nebo se k nim aspoň blíží. */
  function dotah(): number {
    const cile = boj.filter((s) => s.strana === 'hrac' && s.trida !== 'transporty')
    if (!cile.length) return 1
    let ma = 0, vse = 0
    for (const a of boj) if (a.strana === 'souper' && TRIDY[a.trida].sila > 0) {
      const t = TRIDY[a.trida], c = zivych(a) * cena(a)
      let d = 1e9
      for (const x of cile) d = Math.min(d, Math.hypot(x.poloha[0] - a.poloha[0], x.poloha[1] - a.poloha[1], x.poloha[2] - a.poloha[2]))
      ma += c * mez(1 - Math.max(0, d - dosah(a) * 0.7) / (t.let * 3)); vse += c
    }
    return vse ? ma / vse : 0
  }
  function dovest(d: Dovest): number {
    let doma = 0, ceka = 0, vse = 0
    const svoje: { s: Svaz; n: number; k: number }[] = []
    for (const id of d.svazy) {
      const s = podle(id)
      if (!s || s.strana !== 'hrac') continue
      vse += s.lode.length
      if (s.odletel) doma += zivych(s)
      else if (s.stav === 'boj') svoje.push({ s, n: zdraviLodi(s), k: kolDoKruhu(s, d.kam) })
    }
    // kdo na ně v příštím kole může střílet: každý na jeden cíl
    const rana = new Map<Svaz, number>()
    for (const a of boj) if (a.strana === 'souper') {
      let nej = 0, na: Svaz | null = null
      const n = zivych(a)
      for (const x of svoje) { const t = tlak(a, n, x.s) / TRIDY[x.s.trida].trup; if (t > nej) { nej = t; na = x.s } }
      if (na) rana.set(na, (rana.get(na) ?? 0) + nej)
    }
    for (const x of svoje) {
      const zije = Math.max(x.n * 0.25, x.n - 0.6 * (rana.get(x.s) ?? 0) * Math.min(1, x.k))
      ceka += zije * (x.k > zbyva + 0.2 ? 0.12 : 0.92 - 0.5 * Math.min(1, x.k / 5) - (x.k > zbyva - 1 ? 0.12 : 0)) * (0.6 + 0.4 * mez(x.s.moralka / 60))
    }
    const e = doma + ceka
    return 0.55 * Math.min(1, e / d.lodi) + 0.25 * Math.min(1, doma / d.lodi) + 0.35 * Math.min(1, e / Math.max(1, vse))
  }
  function postup(c: StavCile): number {
    const d = c.cil
    if (d.druh === 'prezit') {
      if (!d.svazy) return mez((nase - ROZPRASENI_MISE) / 0.6)
      let nej = 1
      for (const id of d.svazy) { const s = podle(id); if (s) nej = Math.min(nej, zivych(s) ? 0.25 + 0.75 * zdraviLodi(s) / s.lode.length * (s.stav === 'boj' ? 1 : 0.7) : -0.5) }
      return nej
    }
    if (d.druh === 'znicit') {
      const cizi = d.svazy === 'vse' ? po.svazy.filter((s) => s.strana === 'souper') : d.svazy === 'vlajkova' ? po.svazy.filter((s) => s.strana === 'souper' && s.vlajkova) : d.svazy.map(podle).filter((s): s is Svaz => !!s)
      let suma = 0, celkem = 0
      for (const s of cizi) {
        const t = d.svazy === 'vse' ? s.lode.length * TRIDY[s.trida].trup : 1
        celkem += t
        if (s.odletel) suma -= t * 0.5
        else if (s.strana === 'hrac' || s.stav !== 'boj') suma += t
        else suma += t * (0.65 * (1 - zivych(s) / s.lode.length) + 0.25 * (1 - mez(s.moralka / 90)))
      }
      return celkem ? suma / celkem : 1
    }
    const drzeni = (po.stanice.obsazeni + 100) / 200
    if (d.druh === 'udrzet') {
      const mam = Math.round(c.postup * d.kol) + (po.stanice.drzi === 'hrac' ? 1 : 0)
      // kolik kol držení se ještě stihne, když se teď nic nezmění
      const stihne = mam + zbyva >= d.kol ? 1 : 0.2
      return (0.55 * mez(mam / d.kol) + 0.2 * drzeni + (po.stanice.drzi === 'hrac' ? 0.25 : 0)) * stihne
    }
    const sekce = (ids: (s: { id: string; druh: string }) => boolean) => { let je = 0, max = 0; for (const s of po.stanice.sekce) if (ids(s)) { je += s.trup; max += s.max } return max ? 1 - je / max : 1 }
    if (d.druh === 'obsadit') return po.stanice.rezim === 'pevnost' ? 0.7 * sekce((s) => s.druh === 'stit' || s.druh === 'baterie') + 0.3 * drzeni : drzeni
    if (d.druh === 'sekce') {
      const zbyvaji = chteneSekce(po)
      return 0.75 * sekce((s) => d.sekce.includes(s.id)) + (d.sekce.includes('jadro') ? 0.15 * (zbyvaji.has('stit') ? sekce((s) => s.druh === 'stit') : 1) : 0.15) + 0.1 * naDostrel(zbyvaji)
    }
    // ztráty
    let z = -(m!.zkaza ?? 0)
    for (const s of po.svazy) if (s.strana === 'hrac') z += s.lode.length - zivych(s)
    return d.druh === 'ztraty' ? (z > d.nejvys ? -0.3 : 1 - 0.8 * z / Math.max(1, d.nejvys)) : 0
  }
  /** Jaký díl hráčovy palby má příště volnou ránu na sekci, která je na řadě. */
  function naDostrel(chci: Set<string>): number {
    if (!chci.size) return 1
    let ma = 0, vse = 0
    for (const s of boj) if (s.strana === 'hrac' && TRIDY[s.trida].sila > 0) {
      const c = zivych(s) * cena(s) * (s.trida === 'stihaci' || s.trida === 'fregaty' ? 0.2 : 1), t = TRIDY[s.trida]
      let nej = 0
      for (const q of po.stanice.sekce) if (chci.has(q.id) && q.trup > 0) {
        const daleko = Math.hypot(q.poloha[0] - s.poloha[0], q.poloha[1] - s.poloha[1], q.poloha[2] - s.poloha[2]) - dosah(s) * 0.9
        nej = Math.max(nej, (daleko <= 0 ? 1 : 0.7 * Math.max(0, 1 - daleko / (t.let * 3))) * (daleko <= 0 ? odkrytiSekce(q, po.stanice.poloha, s.poloha) : 0.8))
      }
      ma += c * nej; vse += c
    }
    return vse ? ma / vse : 0
  }
}

/** Soupeř na ústupu: kolik si cení svazu, který je blíž svému kraji (0..1). */
export const unik = (s: Svaz) => (s.odletel ? 1 : mez(1 - (s.poloha[2] + KRAJ_USTUPU) / 1150))
/** Průchod, který se teprve otevře: úkol o něm mluví od začátku, tak se s ním dá počítat. */
function ohlaseny(m: StavMise, id: string): Dovest | null {
  for (const z of m.zvraty) if ('kolo' in z.kdy && !m.hotove.includes(z.id)) for (const a of z.akce) if (a.typ === 'cil' && a.cil.cil.druh === 'dovest' && a.cil.cil.svazy.includes(id)) return a.cil.cil
  return null
}
/** Hráčův svaz, který se má stáhnout do průchodu: jak blízko je bezpečí (0..1). null = na něm to nestojí. */
export function odchod(m: StavMise | undefined, s: Svaz): number | null {
  if (!m || s.strana !== 'hrac' || s.trida === 'transporty') return null
  const d = kruhSvazu(m, s.id)
  if (!d) { const b = ohlaseny(m, s.id); return b ? mez(1 - kolDoKruhu(s, b.kam) / 5) * 0.4 : null }
  return d ? (s.odletel ? 1 : mez(1 - kolDoKruhu(s, d.kam) / 5) * 0.8) : null
}
