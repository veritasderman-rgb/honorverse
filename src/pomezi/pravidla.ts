/**
 * Pravidla módu Dobývání Pomezí: co stojí, co vynáší, kdo co vidí a jak proběhne
 * kolo. Rozkazy vracejí null, nebo důvod odmítnutí (klíč textu pomezi.ne.*).
 *
 * Kolo: letí hráč → bitvy → letí soupeři → bitvy → suroviny a stavby → soupeři
 * naplánují další tah. Jejich cíle jsou tedy vidět dřív, než na ně hráč odpovídá.
 * Bitva hráče kolo přeruší (`stav.bitva`), po vyřešení pokračuje `pokracuj`.
 */
import { rozhodniBitvu, silaLodi, silaPevnosti } from './boj'
import {
  BUDOVY, CENA_BUDOVY, CENA_OSADY, CENA_TECHU, KOL_CELKEM, LODE, NASKOK, OBSLUHA, PODIL_VYHRY, PROVOZ_PALIVO,
  SPRAVA, TRIDY, VYDATNOST, VYNOS,
} from './data'
import { naplanuj } from './souper'
import { nahoda, novaLod, skoky } from './svet'
import type {
  Bitva, Budova, Frakce, Lod, Majitel, Soustava, StavPomezi, Strana, Tech, VysledekBitvy, Zprava,
} from './typy'
import { losujUdalost } from './udalosti'

export const frakce = (s: StavPomezi, k: Strana): Frakce => s.frakce.find(f => f.strana === k)!
export const lodeV = (s: StavPomezi, kde: number, k?: Majitel): Lod[] =>
  s.lode.filter(l => l.kde === kde && (k === undefined || l.strana === k))
export const vlastni = (s: StavPomezi, k: Strana): Soustava[] => s.soustavy.filter(x => x.vlastnik === k)
export const uroven = (x: Soustava, b: Budova): number => x.budovy[b] ?? 0
export const zprava = (s: StavPomezi, klic: string, o: Omit<Zprava, 'kolo' | 'klic'> = {}): void => {
  s.zpravy.push({ kolo: s.kolo, klic, ...o })
  if (s.zpravy.length > 120) s.zpravy.splice(0, s.zpravy.length - 120)
}

export const vMiru = (s: StavPomezi, a: Majitel, b: Majitel): boolean => {
  const jiny = a === 'hrac' ? b : b === 'hrac' ? a : null
  return !!jiny && jiny !== 'nikdo' && jiny !== 'hrac' && (s.mir[jiny] ?? 0) >= s.kolo
}
export const nepratele = (s: StavPomezi, a: Majitel, b: Majitel): boolean => a !== b && !vMiru(s, a, b)

// ---------- lidé a suroviny ----------

export function kapacitaLidi(s: StavPomezi, k: Strana): number {
  return vlastni(s, k).reduce((n, x) => n + 6 + 6 * x.zivot + 14 * uroven(x, 'habitat'), 0)
}
export function obsazeniLide(s: StavPomezi, k: Strana): number {
  const budovy = vlastni(s, k).reduce((n, x) => n + (x.domov === k ? 0 : SPRAVA)
    + BUDOVY.reduce((m, b) => m + OBSLUHA[b] * uroven(x, b), 0), 0)
  const lode = s.lode.filter(l => l.strana === k).reduce((n, l) => n + LODE[l.trida].lide, 0)
  const stavby = s.stavby.filter(t => t.strana === k)
    .reduce((n, t) => n + (t.druh === 'lod' ? LODE[t.trida].lide : OBSLUHA[t.budova]), 0)
  return budovy + lode + stavby
}
export const volniLide = (s: StavPomezi, k: Strana): number => frakce(s, k).lide - obsazeniLide(s, k)

export interface Bilance { ruda: number; palivo: number; vyzkum: number; lide: number; vykon: number; provoz: number }

/** soustavy spojené s domovem (nebo s loděnicí, když domov padl) po vlastním území */
export function zasobovane(s: StavPomezi, k: Strana): Set<number> {
  const moje = vlastni(s, k), doma = moje.filter(x => x.domov === k), start = doma.length ? doma : moje.filter(x => uroven(x, 'lodenice')), out = new Set(start.map(x => x.id)), fr = [...out]
  while (fr.length) for (const j of s.soustavy[fr.shift()!].sousedi) if (!out.has(j) && s.soustavy[j].vlastnik === k) { out.add(j); fr.push(j) }
  return out
}
/** odříznutá soustava vyrábí polovinu */
export const ODRIZNUTA = 0.5

/** co přinese konec kola; `vykon` < 1, když budovám a lodím chybějí lidé */
export function bilance(s: StavPomezi, k: Strana): Bilance {
  const f = frakce(s, k)
  const vykon = Math.min(1, f.lide / Math.max(1, obsazeniLide(s, k)))
  const m = (k === 'hrac' ? 1 : NASKOK[s.obtiznost]) * vykon
  const t = 1 + 0.15 * f.tech.tezba
  let ruda = 0, palivo = 0, vyzkum = 0
  const spojene = zasobovane(s, k)
  for (const x of vlastni(s, k)) {
    const z = spojene.has(x.id) ? 1 : ODRIZNUTA
    ruda += z * (VYNOS.zakladRuda + VYNOS.dul * uroven(x, 'dul') * VYDATNOST[x.ruda] * t)
    palivo += z * (VYNOS.zakladPalivo + VYNOS.rafinerie * uroven(x, 'rafinerie') * VYDATNOST[x.plyn] * t)
    vyzkum += z * VYNOS.laborator * uroven(x, 'laborator')
  }
  const provoz = s.lode.filter(l => l.strana === k).reduce((n, l) => n + LODE[l.trida].vaha, 0) * PROVOZ_PALIVO
  const misto = kapacitaLidi(s, k) - f.lide
  const rust = 1 + vlastni(s, k).reduce((n, x) => n + 0.4 * x.zivot + uroven(x, 'habitat'), 0)
  return {
    ruda: Math.round(ruda * m), palivo: Math.round(palivo * m - provoz), vyzkum: Math.round(vyzkum * m),
    lide: misto > 0 ? Math.min(misto, Math.round(rust)) : Math.max(misto, -2), vykon, provoz: Math.round(provoz),
  }
}

export const dosahSkoku = (f: Frakce): number => (f.tech.pohon >= 2 ? 2 : 1)
export const cenaSkoku = (f: Frakce, lode: readonly Lod[]): number =>
  Math.ceil(lode.reduce((n, l) => n + LODE[l.trida].vaha, 0) * (1 - 0.2 * f.tech.pohon))

// ---------- viditelnost a trasy ----------

/** soustavy, do kterých strana právě vidí */
export function vidi(s: StavPomezi, k: Strana): Set<number> {
  const dosah = 1 + frakce(s, k).tech.pruzkum
  const out = new Set<number>()
  const zdroje = new Set([...vlastni(s, k).map(x => x.id), ...s.lode.filter(l => l.strana === k).map(l => l.kde)])
  for (const z of zdroje) skoky(s.soustavy, z).forEach((d, i) => { if (d <= dosah) out.add(i) })
  return out
}
export function objev(s: StavPomezi): void {
  const v = vidi(s, 'hrac')
  s.znam = [...new Set([...s.znam, ...v])]
}

const zavreno = (s: StavPomezi, k: Majitel, i: number): boolean => {
  const v = s.soustavy[i].vlastnik
  return !!v && v !== k && vMiru(s, k, v)
}
/** nejkratší trasa bez soustav v příměří; [] = tam se nedá */
export function trasa(s: StavPomezi, k: Majitel, z: number, kam: number): number[] {
  const odkud = new Map<number, number>([[z, -1]])
  const fronta = [z]
  for (const i of fronta) {
    if (i === kam) break
    for (const j of s.soustavy[i].sousedi) {
      if (!odkud.has(j) && !zavreno(s, k, j)) { odkud.set(j, i); fronta.push(j) }
    }
  }
  if (!odkud.has(kam)) return []
  const out: number[] = []
  for (let i = kam; i !== z; i = odkud.get(i)!) out.unshift(i)
  return out
}

// ---------- rozkazy (společné hráči i soupeřům) ----------

type Ne = string | null

export function zadejStavbu(s: StavPomezi, k: Strana, kde: number, budova: Budova): Ne {
  const x = s.soustavy[kde], f = frakce(s, k), u = uroven(x, budova)
  if (x.vlastnik !== k) return 'cizi'
  if (s.stavby.some(t => t.druh === 'budova' && t.kde === kde)) return 'stavi'
  const cena = CENA_BUDOVY[budova][u]
  if (cena === undefined) return 'strop'
  if (u === 0 && Object.values(x.budovy).filter(n => n! > 0).length >= x.mista) return 'misto'
  if (f.ruda < cena) return 'ruda'
  if (volniLide(s, k) < OBSLUHA[budova]) return 'lide'
  f.ruda -= cena
  s.stavby.push({ strana: k, kde, druh: 'budova', budova, zbyva: 1 + u })
  return null
}

export function zadejLod(s: StavPomezi, k: Strana, kde: number, trida: string): Ne {
  const x = s.soustavy[kde], f = frakce(s, k), c = LODE[trida]
  if (x.vlastnik !== k) return 'cizi'
  if (!TRIDY[k].includes(trida) || uroven(x, 'lodenice') < c.lodenice) return 'lodenice'
  if (s.stavby.some(t => t.druh === 'lod' && t.kde === kde)) return 'dok'
  if (f.ruda < c.ruda) return 'ruda'
  if (f.palivo < c.palivo) return 'palivo'
  if (volniLide(s, k) < c.lide) return 'lide'
  f.ruda -= c.ruda
  f.palivo -= c.palivo
  s.stavby.push({ strana: k, kde, druh: 'lod', trida, zbyva: c.kola })
  return null
}

/** zrušit budovu: uvolní lidi a místo, vrátí část rudy */
export function zbourej(s: StavPomezi, kde: number, budova: Budova): Ne {
  const x = s.soustavy[kde], u = uroven(x, budova)
  if (x.vlastnik !== 'hrac') return 'cizi'
  if (!u) return 'strop'
  if (s.stavby.some(t => t.kde === kde && (t.druh === 'budova' ? t.budova === budova : budova === 'lodenice'))) return 'stavi'
  x.budovy[budova] = u - 1
  frakce(s, 'hrac').ruda += Math.round(CENA_BUDOVY[budova][u - 1] * 0.4)
  return null
}
/** vyřadit loď do šrotu: vrátí lidi a část rudy */
export function sesrotuj(s: StavPomezi, id: number): Ne {
  const l = s.lode.find(a => a.id === id)
  if (!l || l.strana !== 'hrac') return 'cizi'
  if (s.soustavy[l.kde].vlastnik !== 'hrac') return 'domaSrot'
  s.lode = s.lode.filter(a => a !== l)
  frakce(s, 'hrac').ruda += Math.round(LODE[l.trida].ruda * 0.4 * l.trup)
  return null
}

export function osad(s: StavPomezi, k: Strana, kde: number): Ne {
  const x = s.soustavy[kde], f = frakce(s, k)
  if (x.vlastnik) return 'cizi'
  if (!lodeV(s, kde, k).length) return 'lod'
  if (s.lode.some(l => l.kde === kde && l.strana !== k)) return 'straz'
  if (f.ruda < CENA_OSADY) return 'ruda'
  if (volniLide(s, k) < SPRAVA) return 'lide'
  f.ruda += x.nalez - CENA_OSADY
  if (k === 'hrac' && x.nalez) zprava(s, 'nalez', { v: { s: x.jmeno, n: x.nalez }, ton: 'dobre', kde })
  x.nalez = 0
  x.vlastnik = k
  if (k === 'hrac') objev(s)
  return null
}

export function posli(s: StavPomezi, k: Strana, ids: readonly number[], cil: number | null): Ne {
  const lode = s.lode.filter(l => l.strana === k && ids.includes(l.id))
  if (!lode.length) return 'lod'
  if (cil !== null && lode.some(l => l.kde !== cil && !trasa(s, k, l.kde, cil).length)) return 'cesta'
  for (const l of lode) l.cil = cil === l.kde ? null : cil
  return null
}

export function vyzkoumej(s: StavPomezi, k: Strana, t: Tech): Ne {
  const f = frakce(s, k), cena = CENA_TECHU[f.tech[t]]
  if (cena === undefined) return 'strop'
  if (f.vyzkum < cena) return 'vyzkum'
  f.vyzkum -= cena
  f.tech[t]++
  if (k === 'hrac') objev(s)
  return null
}

// ---------- příměří ----------

export const silaStrany = (s: StavPomezi, k: Strana): number =>
  s.lode.filter(l => l.strana === k).reduce((n, l) => n + silaLodi(s, l), 0)
/** cena příměří na 6 kol: silnější soupeř chce víc, výrazně silnější nejedná */
export function cenaMiru(s: StavPomezi, k: Strana): number | null {
  const pomer = silaStrany(s, k) / Math.max(1, silaStrany(s, 'hrac'))
  if (pomer > 2.5) return null
  return Math.round((25 + s.kolo * 2) * Math.max(0.4, pomer) / 5) * 5
}
export function uzavriMir(s: StavPomezi, k: Strana): Ne {
  const f = frakce(s, 'hrac'), cena = cenaMiru(s, k)
  if (cena === null) return 'nejedna'
  if ((s.mir[k] ?? 0) >= s.kolo) return 'mir'
  if (f.ruda < cena) return 'ruda'
  f.ruda -= cena
  frakce(s, k).ruda += cena
  s.mir[k] = s.kolo + 6
  // lodě mířící k sobě se zastaví
  for (const l of s.lode) {
    if (l.cil === null) continue
    const v = s.soustavy[l.cil].vlastnik
    if (v && v !== l.strana && vMiru(s, l.strana, v)) l.cil = null
  }
  zprava(s, 'mir', { v: { k: `@strana:${k}`, n: 6 }, ton: 'dobre' })
  return null
}

// ---------- pohyb a bitvy ----------

const ZADNA_PEVNOST = 0
function leti(s: StavPomezi, k: Strana): void {
  const f = frakce(s, k)
  for (let skok = 0; skok < dosahSkoku(f); skok++) {
    const skupiny = new Map<string, Lod[]>()
    for (const l of s.lode) {
      if (l.strana !== k || l.cil === null) continue
      // druhý skok jen odtud, kde nikdo nestojí v cestě
      if (skok > 0 && (l.odkud === null || protivnici(s, l.kde, k).length || pevnostProti(s, l.kde, k))) continue
      const kl = `${l.kde}>${l.cil}`
      skupiny.set(kl, [...(skupiny.get(kl) ?? []), l])
    }
    for (const lode of skupiny.values()) {
      const t = trasa(s, k, lode[0].kde, lode[0].cil!)
      const cena = cenaSkoku(f, lode)
      if (!t.length || f.palivo < cena) {
        if (skok === 0) {
          if (k === 'hrac') zprava(s, t.length ? 'bezPaliva' : 'zavreno', { v: { s: s.soustavy[lode[0].kde].jmeno }, ton: 'zle', kde: lode[0].kde })
          if (!t.length) for (const l of lode) l.cil = null
        }
        continue
      }
      f.palivo -= cena
      for (const l of lode) {
        l.odkud = l.kde
        l.kde = t[0]
        if (l.kde === l.cil) l.cil = null
      }
    }
  }
}

const protivnici = (s: StavPomezi, kde: number, k: Majitel): Lod[] =>
  s.lode.filter(l => l.kde === kde && nepratele(s, k, l.strana))
const pevnostProti = (s: StavPomezi, kde: number, k: Majitel): number => {
  const x = s.soustavy[kde]
  return x.vlastnik && nepratele(s, k, x.vlastnik) ? uroven(x, 'pevnost') : ZADNA_PEVNOST
}

/** kdo soustavě přijde na pomoc: lodě, které stojí v sousední vlastní soustavě a nikam neletí */
export const POSILY_LODI = 3
export const posilyObrance = (s: StavPomezi, kde: number, k: Strana): Lod[] => s.lode
  .filter(l => l.strana === k && l.cil === null && s.soustavy[kde].sousedi.includes(l.kde) && s.soustavy[l.kde].vlastnik === k && l.trup > 0.4 && l.zasoby > 0.25 && !protivnici(s, l.kde, k).length)
  .sort((a, b) => LODE[b.trida].vaha - LODE[a.trida].vaha).slice(0, POSILY_LODI)

/** další střet po příletu strany k; null = žádný */
function najdiBitvu(s: StavPomezi, k: Strana): Bitva | null {
  for (const x of s.soustavy) {
    const moje = lodeV(s, x.id, k)
    if (!moje.length) continue
    const oni = protivnici(s, x.id, k)
    const pevnost = pevnostProti(s, x.id, k)
    if (!oni.length && !pevnost) continue
    const strany = [...new Set(oni.map(l => l.strana))]
    const obrance = pevnost || strany.includes(x.vlastnik as Majitel) ? x.vlastnik! : strany[0]
    return {
      kde: x.id, utocnik: k, obrance, utoci: moje.map(l => l.id),
      brani: oni.filter(l => l.strana === obrance).map(l => l.id), pevnost: obrance === x.vlastnik ? pevnost : 0,
      ...(obrance === x.vlastnik && (k === 'hrac' || obrance === 'hrac') ? { posily: posilyObrance(s, x.id, x.vlastnik).map(l => l.id) } : {}),
    }
  }
  return null
}

/** kam může strana ustoupit: odkud přiletěla, jinak nejbližší volný soused */
export function ustupovaSoustava(s: StavPomezi, k: Majitel, kde: number, odkud: number | null): number | null {
  const volna = (i: number): boolean => !zavreno(s, k, i) && !protivnici(s, i, k).length && !pevnostProti(s, i, k)
  if (odkud !== null && odkud !== kde && volna(odkud)) return odkud
  const c = s.soustavy[kde].sousedi.filter(volna)
  return c.find(i => s.soustavy[i].vlastnik === k) ?? c[0] ?? null
}

function ustup(s: StavPomezi, ids: readonly number[], kde: number): void {
  for (const l of s.lode.filter(a => ids.includes(a.id))) {
    const kam = ustupovaSoustava(s, l.strana, kde, l.odkud)
    if (kam === null) { l.trup = 0; continue }
    l.odkud = kde
    l.kde = kam
    l.cil = null
  }
  pohrbi(s, s.lode.filter(l => l.trup <= 0))
}

/** ztracené lodě: část posádky se zachrání */
function pohrbi(s: StavPomezi, mrtve: readonly Lod[]): void {
  for (const l of mrtve) {
    if (l.strana === 'nikdo') continue
    frakce(s, l.strana).lide -= Math.round(LODE[l.trida].lide * 0.6)
    if (l.strana === 'hrac') {
      s.statistika.ztracenych++
      // zkušený kapitán se z vraku dostane a počká na novou loď
      if (l.kapitan?.perky.length) s.volni = [...(s.volni ?? []), l.kapitan].slice(-4)
    }
  }
  s.lode = s.lode.filter(l => !mrtve.includes(l))
}

/** hráč ustoupí ještě před bojem: lodě odejdou pošramocené a pole mají ti druzí */
export function ustupPredBojem(s: StavPomezi): Ne {
  const b = s.bitva
  if (!b) return 'lod'
  const ids = b.utocnik === 'hrac' ? b.utoci : b.brani
  const moje = s.lode.filter(l => ids.includes(l.id))
  if (moje.some(l => ustupovaSoustava(s, 'hrac', b.kde, l.odkud) === null)) return 'obklicen'
  const utocim = b.utocnik === 'hrac'
  const lode: VysledekBitvy['lode'] = {}
  for (const l of moje) lode[l.id] = { trup: Math.max(0.1, l.trup - 0.12), zasoby: l.zasoby }
  provedBitvu(s, { vitez: utocim ? 'obrance' : 'utocnik', lode, pevnostZnicena: !utocim && b.pevnost > 0 }, false)
  return null
}

/** zapíše výsledek čekající bitvy a posune kolo dál */
export function provedBitvu(s: StavPomezi, v: VysledekBitvy, velel: boolean): void {
  const b = s.bitva
  if (!b) return
  s.bitva = null
  uzavriBitvu(s, b, v, velel)
}

function uzavriBitvu(s: StavPomezi, b: Bitva, v: VysledekBitvy, velel: boolean): void {
  const x = s.soustavy[b.kde]
  const vitez = v.vitez === 'utocnik' ? b.utocnik : v.vitez === 'obrance' ? b.obrance : null
  const hrac = b.utocnik === 'hrac' || b.obrance === 'hrac'
  const pred = s.lode.filter(l => v.lode[l.id])
  for (const l of pred) {
    const n = v.lode[l.id]
    l.trup = Math.max(0, Math.min(1, n.trup))
    l.zasoby = Math.max(0, Math.min(1, n.zasoby))
    l.bitvy++
    if (l.kapitan) l.kapitan.bitvy += velel ? 2 : 1
  }
  const zajate = pred.filter(l => v.lode[l.id].konec === 'zajata')
  const mrtve = pred.filter(l => v.lode[l.id].konec === 'znicena' || l.trup <= 0)
  const jejich = (k: Majitel): number => [...mrtve, ...zajate].filter(l => l.strana === k).length
  const zpravaV = {
    s: x.jmeno, a: `@strana:${b.utocnik}`, b: `@strana:${b.obrance}`, m: jejich(b.utocnik), n: jejich(b.obrance),
  }
  const nase = hrac ? jejich('hrac') : 0
  pohrbi(s, [...mrtve, ...zajate])
  if (v.pevnostZnicena) x.budovy.pevnost = 0
  if (hrac) {
    s.statistika.bitev++
    if (velel) s.statistika.velenych++
    if (vitez === 'hrac') s.statistika.vyhranych++
    const oni = b.utocnik === 'hrac' ? b.obrance : b.utocnik
    zprava(s, vitez === 'hrac' ? 'vyhra' : vitez ? 'prohra' : 'pat', {
      v: { s: x.jmeno, k: `@strana:${oni}`, m: nase, n: jejich(oni) }, ton: vitez === 'hrac' ? 'dobre' : 'zle', kde: x.id,
    })
    const kor = zajate.filter(l => l.strana !== 'hrac')
    if (vitez === 'hrac') {
      s.statistika.zajatych += kor.length
      s.korist.push(...kor.map(l => ({ ...l, strana: 'hrac' as const, kde: x.id, cil: null, trup: Math.max(0.15, l.trup), bitvy: 0 })))
    }
  } else if (s.znam.includes(x.id) && vidi(s, 'hrac').has(x.id)) zprava(s, 'cizi', { v: zpravaV, kde: x.id })
  // kdo prohrál a žije, ustupuje; remíza vrací útočníka
  const porazeni = vitez === b.utocnik ? b.brani : b.utoci
  ustup(s, porazeni.filter(id => s.lode.some(l => l.id === id)), b.kde)
  if (vitez === b.utocnik) for (const l of s.lode) if (b.utoci.includes(l.id) && l.cil !== null && l.kde === l.cil) l.cil = null
}

/** po bitvách: kdo stojí v nepřátelské soustavě sám, ten ji má */
function obsad(s: StavPomezi, k: Strana): void {
  for (const x of s.soustavy) {
    const byl = x.vlastnik
    if (!byl || byl === k || vMiru(s, k, byl)) continue
    if (!lodeV(s, x.id, k).length || lodeV(s, x.id, byl).length || uroven(x, 'pevnost')) continue
    // dobytí něco zničí a k něčemu se dobyvatel dostane
    for (const b of BUDOVY) if (x.budovy[b]) x.budovy[b]!--
    s.stavby = s.stavby.filter(t => t.kde !== x.id)
    const lup = Math.min(frakce(s, byl).ruda, k === 'korzari' ? 60 : 25)
    frakce(s, byl).ruda -= lup
    frakce(s, k).ruda += lup
    x.vlastnik = k
    if (k === 'hrac' || byl === 'hrac') {
      zprava(s, k === 'hrac' ? 'dobyto' : 'ztraceno', {
        v: { s: x.jmeno, k: `@strana:${k === 'hrac' ? byl : k}`, n: lup }, ton: k === 'hrac' ? 'dobre' : 'zle', kde: x.id,
      })
    } else if (vidi(s, 'hrac').has(x.id)) zprava(s, 'zmena', { v: { s: x.jmeno, k: `@strana:${k}` }, kde: x.id })
  }
}

// ---------- kolo ----------

export function konecKola(s: StavPomezi): void {
  if (s.faze !== 'tah' || s.konec || s.korist.length || s.udalost) return
  leti(s, 'hrac')
  s.faze = 'hrac-letu'
  pokracuj(s)
}

/** jede kolem dál, dokud nečeká bitva hráče nebo kolo neskončí */
export function pokracuj(s: StavPomezi): void {
  if (s.bitva || s.konec) return
  if (s.faze === 'hrac-letu') {
    if (!vyresBitvy(s, 'hrac')) return
    s.faze = 'souperi-letu'
    for (const f of s.frakce) if (f.strana !== 'hrac' && !f.porazena) leti(s, f.strana)
  }
  if (s.faze === 'souperi-letu') {
    for (const f of s.frakce) if (f.strana !== 'hrac' && !f.porazena && !vyresBitvy(s, f.strana)) return
    vyroba(s)
    s.faze = 'tah'
    vyhodnot(s)
    if (s.konec) return
    s.kolo++
    for (const f of s.frakce) if (f.strana !== 'hrac' && !f.porazena) naplanuj(s, f.strana)
    objev(s)
    losujUdalost(s)
  }
}

/** false = čeká se na hráče */
function vyresBitvy(s: StavPomezi, k: Strana): boolean {
  for (let i = 0; i < 60; i++) {
    const b = najdiBitvu(s, k)
    if (!b) break
    if (b.utocnik === 'hrac' || b.obrance === 'hrac') {
      s.bitva = b
      return false
    }
    uzavriBitvu(s, b, rozhodniBitvu(s, b, () => nahoda(s)), false)
  }
  obsad(s, k)
  return true
}

function vyroba(s: StavPomezi): void {
  for (const f of s.frakce) {
    if (f.porazena) continue
    const k = f.strana, b = bilance(s, k)
    f.ruda += b.ruda
    f.vyzkum += b.vyzkum
    f.lide = Math.max(4, f.lide + b.lide)
    f.palivo += b.palivo
    const sucho = f.palivo < 0
    f.palivo = Math.max(0, f.palivo)
    if (sucho && k === 'hrac') zprava(s, 'sucho', { ton: 'zle' })
    for (const l of s.lode.filter(a => a.strana === k)) {
      const x = s.soustavy[l.kde], c = LODE[l.trida]
      if (x.vlastnik !== k || sucho) { l.zasoby = Math.max(0, l.zasoby - (sucho ? 0.15 : 0.08)); continue }
      const dopln = Math.min(1 - l.zasoby, f.ruda / (c.ruda * 0.2))
      l.zasoby += dopln
      f.ruda -= Math.round(dopln * c.ruda * 0.2)
      const oprava = Math.min(1 - l.trup, uroven(x, 'lodenice') ? 0.5 : 0.12, f.ruda / (c.ruda * 0.4))
      l.trup += oprava
      f.ruda -= Math.round(oprava * c.ruda * 0.4)
    }
    f.ruda = Math.max(0, f.ruda)
  }
  for (const t of s.stavby) {
    // bez lidí práce stojí
    if (volniLide(s, t.strana) >= 0) t.zbyva--
    if (t.zbyva > 0) continue
    const x = s.soustavy[t.kde]
    if (t.druh === 'budova') {
      x.budovy[t.budova] = uroven(x, t.budova) + 1
      if (t.strana === 'hrac') zprava(s, 'postaveno', { v: { s: x.jmeno, b: `@budova:${t.budova}`, n: uroven(x, t.budova) }, ton: 'dobre', kde: x.id })
    } else {
      const l = novaLod(s, t.strana, t.trida, t.kde)
      if (t.strana === 'hrac') zprava(s, 'spusteno', { v: { l: l.jmeno, t: `@trida:${t.trida}`, s: x.jmeno }, ton: 'dobre', kde: x.id })
    }
  }
  s.stavby = s.stavby.filter(t => t.zbyva > 0)
}

export function body(s: StavPomezi, k: Strana): number {
  const f = frakce(s, k)
  if (f.porazena) return 0
  return Math.round(vlastni(s, k).reduce((n, x) => n + 10 + BUDOVY.reduce((m, b) => m + 2 * uroven(x, b), 0), 0)
    + s.lode.filter(l => l.strana === k).reduce((n, l) => n + 4 * LODE[l.trida].vaha * (0.5 + l.trup / 2), 0)
    + 5 * Object.values(f.tech).reduce((a, b) => a + b, 0))
}

function vyhodnot(s: StavPomezi): void {
  for (const f of s.frakce) {
    if (!f.porazena && !vlastni(s, f.strana).length && !s.lode.some(l => l.strana === f.strana)) {
      f.porazena = true
      if (f.strana !== 'hrac') zprava(s, 'vyrazen', { v: { k: `@strana:${f.strana}` }, ton: 'dobre' })
    }
  }
  s.historie.push(Object.fromEntries(s.frakce.map(f => [f.strana, body(s, f.strana)])))
  const mez = potrebaSoustav(s)
  if (!vlastni(s, 'hrac').length) s.konec = { vyhra: false, duvod: 'znicen' }
  else if (s.frakce.every(f => f.strana === 'hrac' || f.porazena)) s.konec = { vyhra: true, duvod: 'souperi' }
  else if (vlastni(s, 'hrac').length >= mez) s.konec = { vyhra: true, duvod: 'prevaha' }
  else if (s.frakce.some(f => f.strana !== 'hrac' && vlastni(s, f.strana).length >= mez)) s.konec = { vyhra: false, duvod: 'predstizen' }
  else if (s.kolo >= KOL_CELKEM) {
    const ja = body(s, 'hrac')
    s.konec = { vyhra: s.frakce.every(f => f.strana === 'hrac' || body(s, f.strana) < ja), duvod: 'cas' }
  }
  if (s.konec) s.faze = 'konec'
}
export const potrebaSoustav = (s: StavPomezi): number => Math.ceil(s.soustavy.length * PODIL_VYHRY)

/** co se zajatou lodí: obsadit posádkou, rozebrat, nebo vyměnit posádku za klid */
export function rozhodniKorist(s: StavPomezi, id: number, co: 'posadka' | 'srot'): Ne {
  const l = s.korist.find(a => a.id === id)
  if (!l) return 'lod'
  if (co === 'posadka') {
    if (volniLide(s, 'hrac') < LODE[l.trida].lide) return 'lide'
    s.lode.push(l)
  } else frakce(s, 'hrac').ruda += Math.round(LODE[l.trida].ruda * 0.5)
  s.korist = s.korist.filter(a => a !== l)
  return null
}

export { silaPevnosti }
