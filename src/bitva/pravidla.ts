/**
 * Pravidla tahové bitvy. Kolo: 1. pohyb obou stran, 2. energetické zbraně,
 * 3. dopad raket vypuštěných dřív, 4. nové salvy, 5. oběžná dráha.
 *
 * Tři věci rozhodují víc než počet lodí:
 *  - NATOČENÍ. Příď a záď nemají boční štít a zásah tam bolí dvojnásob. Plnou
 *    salvu ale vypustí jen bok.
 *  - KLÍN. Odvalená loď je z vlastní výšky nezranitelná, ale nestřílí. Shora a
 *    zdola má naopak obnažené boky. Neodvalenou kryje klín před strmou palbou.
 *  - SOUBĚH. Obrana sestřelí za kolo jen určitý počet raket, ať je salv kolik chce.
 */
import { DOHLED_V_MLZE, ODVALY, DOLET, DOSAH_ENERGIE, DOSAH_RUSENI, DOSAH_VYZVY, DVE_KOLA, HODNOTY, NARAZ, ORBITA, ORBITA_VYHRA } from './data'
import { bokK, daleko, klic, klic2, mezi, SMERY, stejne, vzdal } from './hex'
import type { Akce, Bitva, BLod, Bod, Bok, Perk, Proc, Salva, Str, Tah, Tahy, Teren, Udalost, Velitel } from './typy'

export const zive = (s: Bitva, k?: Str): BLod[] => s.lode.filter(l => l.stav === 'boj' && (!k || l.strana === k))
export const lodId = (s: Bitva, id: number): BLod | undefined => s.lode.find(l => l.id === id)
export const druha = (k: Str): Str => (k === 'my' ? 'oni' : 'my')
export const teren = (s: Bitva, b: { q: number; r: number }): Teren | null => {
  for (const p of s.teren) if (p.q === b.q && p.r === b.r) return p.t
  return null
}
export const naDesce = (s: Bitva, b: { q: number; r: number }): boolean => vzdal(b, { q: 0, r: 0 }) <= s.polomer
export const naOkraji = (s: Bitva, b: { q: number; r: number }): boolean => vzdal(b, { q: 0, r: 0 }) === s.polomer
export const naOrbite = (s: Bitva, b: { q: number; r: number }): boolean => vzdal(b, s.stred) <= ORBITA

/** mlhovina: kdo stojí uvnitř, toho zdálky nezaměří, a on nezaměří nikoho */
export const vMlze = (s: Bitva, b: { q: number; r: number }): boolean => teren(s, b) === 'mlha'
export const skryta = (s: Bitva, od: Bod, c: Bod): boolean => daleko(od, c) > DOHLED_V_MLZE && (vMlze(s, od) || vMlze(s, c))
/** shoří salva, které zbývá tolik kol letu? erupce přijde dřív než dopad */
export const shori = (s: Bitva, zbyva: number): boolean => !!s.boure?.some(k => k >= s.kolo && k < s.kolo + zbyva)
export const salvaLodi = (l: BLod): number => Math.max(1, Math.round(l.salva * (l.poruchy.includes('sachty') ? 0.6 : 1)))
export const pohybLodi = (l: BLod): number => (l.stanice ? 0 : Math.max(1, l.pohyb - (l.poruchy.includes('pohon') ? 2 : 0)))
export const senzoryLodi = (l: BLod): number => l.senzory - (l.poruchy.includes('senzory') ? 3 : 0)

export function postavLod(id: number, strana: Str, trida: string, jmeno: string, b: Bod, smer: number, o: Partial<BLod> = {}): BLod {
  const x = HODNOTY[trida]
  return {
    id, strana, trida, jmeno, ...b, smer, trup: x.trupMax, trup0: o.trup ?? o.trupMax ?? x.trupMax, ...x, opravy: 1, poruchy: [], odvalena: false, odvaly: ODVALY, clona: false, stav: 'boj',
    ...(trida === 'station-zeta' ? { stanice: true } : {}), ...(x.salva === 0 ? { civil: true } : {}), ...o,
  }
}

// ---------- pohyb ----------

export interface Krok { b: Bod; cena: number; smer: number; z: number | null }
/** kam loď v tomhle kole doletí; `smer` = příď po posledním kroku */
export function dosah(s: Bitva, l: BLod, navic = 0): Map<number, Krok> {
  const max = pohybLodi(l) + (l.stanice ? 0 : navic)
  const out = new Map<number, Krok>([[klic(l), { b: { q: l.q, r: l.r, l: l.l }, cena: 0, smer: l.smer, z: null }]])
  const fronta = [out.get(klic(l))!]
  while (fronta.length) {
    fronta.sort((a, b) => a.cena - b.cena)
    const k = fronta.shift()!
    if (out.get(klic(k.b)) !== k) continue
    const zkus = (b: Bod, cena: number, smer: number): void => {
      const kl = klic(b), je = out.get(kl)
      if (cena > max || (je && je.cena <= cena)) return
      const n = { b, cena, smer, z: klic(k.b) }
      out.set(kl, n)
      fronta.push(n)
    }
    SMERY.forEach(([q, r], i) => {
      const b = { q: k.b.q + q, r: k.b.r + r, l: k.b.l }, t = teren(s, b)
      if (naDesce(s, b) && t !== 'planeta') zkus(b, k.cena + (t === 'asteroidy' ? 2 : 1), i)
    })
    for (const d of [-1, 1]) if (Math.abs(k.b.l + d) <= 1) zkus({ ...k.b, l: k.b.l + d }, k.cena + 1, k.smer)
  }
  return out
}
const umi = (l: BLod, p: Perk): boolean => !!l.perky?.includes(p)
/** natočit loď jinak, než letí, stojí jeden bod pohybu */
export const lzeNatocit = (l: BLod, k: Krok, smer: number, navic = 0): boolean =>
  smer === k.smer || (!!l.stanice || umi(l, 'otacka') || k.cena + 1 <= pohybLodi(l) + navic)
export function cesta(d: Map<number, Krok>, kam: Bod): Bod[] {
  const out: Bod[] = []
  for (let k = d.get(klic(kam)); k; k = k.z === null ? undefined : d.get(k.z)) out.unshift(k.b)
  return out
}

// ---------- palba ----------

export const letKol = (od: Bod, k: Bod): number => (daleko(od, k) < DVE_KOLA ? 1 : 2)
/** plnou salvu vypustí jen bok, příď a záď polovinu */
export const raketNa = (l: BLod, k: Bod): number => {
  const b = bokK(l, k), n = salvaLodi(l)
  return l.stanice || b === 'levy' || b === 'pravy' ? n : Math.ceil(n * (umi(l, 'strelec') ? 0.8 : 0.5))
}
/** překážka mezi body: planeta zastaví všechno, asteroidy půlku raket a celý paprsek */
export function prekazka(s: Bitva, a: Bod, b: Bod): 'planeta' | 'asteroidy' | null {
  let ast = teren(s, b) === 'asteroidy'
  for (const p of mezi(a, b)) {
    const t = teren(s, p)
    if (t === 'planeta') return 'planeta'
    if (t === 'asteroidy') ast = true
  }
  return ast ? 'asteroidy' : null
}
/** co udělá klín: 'kryje' = nic neprojde, 'odkryta' = rána do nechráněného boku, null = platí strany lodi */
export function klin(cil: Bod & { odvalena: boolean; stanice?: boolean }, od: Bod): 'kryje' | 'odkryta' | null {
  if (cil.stanice) return null
  const vys = Math.abs(cil.l - od.l)
  if (cil.odvalena) return vys === 0 ? 'kryje' : 'odkryta'
  return null
}

/** co stojí raketám v cestě: měsíc zastaví jen rány zblízka, z pěti a víc polí ho obletí */
export const prekazkaRaket = (s: Bitva, od: Bod, c: Bod): 'planeta' | 'asteroidy' | null => {
  const p = prekazka(s, od, c)
  return p === 'planeta' && daleko(od, c) >= DVE_KOLA ? null : p
}

export interface Dopad { doletelo: number; sestreleno: number; ztraceno: number; zasahy: number; stit: number; poskozeni: number; bok: Bok; proc?: Proc }

export const obranaLodi = (l: BLod): number => l.po + (umi(l, 'hlidka') ? 2 : 0)
/** obrana jednoho kola: kolik raket ještě kdo sestřelí a pohltí */
export class Obrana {
  private po = new Map<number, number>()
  private st = new Map<string, number>()
  constructor(private s: Bitva) { for (const l of zive(s)) this.po.set(l.id, l.clona ? Math.ceil(obranaLodi(l) * 1.5) : obranaLodi(l)) }
  sestrel(c: BLod, n: number): number {
    let zb = n
    const kryci = [c, ...zive(this.s, c.strana).filter(l => l !== c && l.clona && daleko(l, c) <= 1)]
    for (const l of kryci) {
      const m = Math.min(zb, this.po.get(l.id) ?? 0)
      this.po.set(l.id, (this.po.get(l.id) ?? 0) - m)
      zb -= m
    }
    return n - zb
  }
  pohlt(c: BLod, bok: Bok, n: number): number {
    const k = `${c.id}${bok}`, m = Math.min(n, this.st.get(k) ?? c.stit)
    this.st.set(k, (this.st.get(k) ?? c.stit) - m)
    return m
  }
}

export function dopad(s: Bitva, sv: Salva, c: BLod, o: Obrana, n = sv.n): Dopad {
  const bok = bokK(c, sv.od)
  const z = (proc: Proc): Dopad => ({ doletelo: 0, sestreleno: 0, ztraceno: n, zasahy: 0, stit: 0, poskozeni: 0, bok, proc })
  if (daleko(sv.od, c) > DOLET) return z('daleko')
  if (skryta(s, sv.od, c)) return z('mlha')
  const p = prekazkaRaket(s, sv.od, c), k = klin(c, sv.od)
  if (p === 'planeta') return z('planeta')
  if (k === 'kryje') return z('klin')
  const leti = p ? Math.floor(n / 2) : n
  const sestreleno = o.sestrel(c, leti), zb = leti - sestreleno
  const naBok = bok === 'levy' || bok === 'pravy'
  const stit = k === 'odkryta' || !naBok ? 0 : o.pohlt(c, bok, zb)
  const zasahy = zb - stit
  return { doletelo: leti, sestreleno, ztraceno: n - leti, zasahy, stit, poskozeni: zasahy * (naBok || k === 'odkryta' ? 1 : 2), bok, ...(p ? { proc: p } : {}) }
}

export function ranaEnergie(s: Bitva, a: BLod, c: BLod): { n: number; bok: Bok; proc?: Proc } {
  const bok = bokK(c, a)
  if (daleko(a, c) > DOSAH_ENERGIE) return { n: 0, bok, proc: 'daleko' }
  if (prekazka(s, a, c)) return { n: 0, bok, proc: 'asteroidy' }
  const k = klin(c, a)
  if (k === 'kryje') return { n: 0, bok, proc: 'klin' }
  const m = a.stanice || umi(a, 'dravec') || ['levy', 'pravy'].includes(bokK(a, c)) ? a.energie : Math.ceil(a.energie / 2)
  return { n: k !== 'odkryta' && (bok === 'levy' || bok === 'pravy') ? Math.max(1, Math.ceil(m / 2)) : m, bok }
}

/** kapituluje jen loď na pokraji sil, kolem které je víc našich než jejich */
export function vzdaSe(s: Bitva, a: BLod, c: BLod): boolean {
  if (c.stanice || c.strana === a.strana || c.stav !== 'boj' || c.trup > c.trupMax / (a.vysadek ? 2 : 3) || daleko(a, c) > DOSAH_VYZVY) return false
  const kolem = (k: Str): number => zive(s, k).filter(l => !l.civil && l !== c && daleko(l, c) <= DOSAH_VYZVY).length
  return kolem(a.strana) > kolem(c.strana)
}

/** loď, která se má dostat ven, musí na druhou stranu desky; couvnout domů není průlom */
export const zaNepritelem = (s: Bitva, b: { q: number; r: number }): boolean => b.q + b.r / 2 > (s.ukol.druh === 'prulom' && s.ukol.lod !== undefined ? 4 : 1)
export const jenZaNepritele = (s: Bitva, l: BLod): boolean => l.strana === 'my' && (s.ukol.druh === 'prulom' || (s.ukol.druh === 'ochrana' && s.ukol.lod === l.id))
/** může loď akci zadat z místa, kam doletí? null = ano, jinak důvod */
export function lzeAkce(s: Bitva, l: BLod, t: Tah): string | null {
  const a = t.akce, tam: BLod = { ...l, ...t.kam, smer: t.smer }
  if (a.a === 'nic') return null
  if (l.civil && a.a !== 'odlet') return 'civil'
  if (l.stanice && (a.a === 'odval' || a.a === 'odlet')) return 'stanice'
  if (a.a === 'odlet') return !naOkraji(s, t.kam) ? 'okraj' : jenZaNepritele(s, l) && !zaNepritelem(s, t.kam) ? 'okraj2' : null
  if (a.a === 'odval') return l.odvaly < 1 ? 'odval' : null
  if (a.a === 'navnada') return l.navnady > 0 ? null : 'navnady'
  if (a.a === 'oprava') return l.opravy > 0 && (l.trup < l.trupMax || l.poruchy.length) ? null : 'oprava'
  if (a.a === 'salva' && l.munice < 1) return 'munice'
  if (a.a === 'plosiny' && l.plosiny < 1) return 'plosiny'
  if ('cil' in a) {
    const c = lodId(s, a.cil)
    if (!c || c.stav !== 'boj' || c.strana === l.strana) return 'cil'
    if (a.a === 'salva' || a.a === 'plosiny') return daleko(tam, c) > DOLET ? 'daleko' : skryta(s, tam, c) ? 'mlha' : null
    // na energii a výzvu se cíl teprve pohne, tady stačí šance
    if (a.a === 'energie') return daleko(tam, c) > DOSAH_ENERGIE + pohybLodi(c) ? 'daleko' : null
    if (a.a === 'vyzva') return c.trup > c.trupMax / (l.vysadek ? 2 : 3) || c.stanice ? 'silny' : daleko(tam, c) > DOSAH_VYZVY + pohybLodi(c) ? 'daleko' : null
  }
  if (a.a === 'rusit') { const c = lodId(s, a.koho); return c && c.strana === l.strana && c.stav === 'boj' ? null : 'cil' }
  return null
}

// ---------- kolo ----------

const kopie = (s: Bitva): Bitva => ({
  ...s, lode: s.lode.map(l => ({ ...l, poruchy: [...l.poruchy] })), salvy: s.salvy.map(v => ({ ...v })), orbita: { ...s.orbita },
  bedny: s.bedny.map(b => ({ ...b })), velitele: { ...s.velitele }, zaloha: [...s.zaloha], posily: [...s.posily],
})
const STOJ = (l: BLod): Tah => ({ kam: { q: l.q, r: l.r, l: l.l }, smer: l.smer, akce: { a: 'nic' } })

export interface Navic { /** druhá akce lodi (rozkaz první důstojnice) */ druha?: Record<number, Akce>; /** nouzový tah */ tah?: number[]; /** umlčené lodě nepřítele */ ticho?: number[] }

/** provede kolo; vstupní stav nemění */
export function proved(s0: Bitva, tahy: Tahy, navic: Navic = {}): { s: Bitva; u: Udalost[] } {
  const s = kopie(s0), u: Udalost[] = []
  const vse = zive(s)
  const tah = (l: BLod): Tah => {
    const t = tahy[l.id] ?? STOJ(l)
    return navic.ticho?.includes(l.id) ? { ...t, akce: { a: 'nic' } } : t
  }
  const akce = (l: BLod): Akce[] => [tah(l).akce, ...(navic.druha?.[l.id] ? [navic.druha[l.id]] : [])]
  const dela = (l: BLod, a: Akce['a']): boolean => akce(l).some(x => x.a === a)

  // 1. pohyb: nejdřív nepřítel, hráč jeho cíl zná a obsazené pole mu nedovolíme
  const obsazeno = new Set(vse.filter(l => l.stanice).map(klic))
  for (const l of [...vse].sort((a, b) => (a.strana === 'oni' ? 0 : 1) - (b.strana === 'oni' ? 0 : 1) || a.id - b.id)) {
    l.odvalena = l.clona = false
    if (l.stanice) { const t = tah(l); l.smer = t.smer; continue }
    const t = tah(l), n = navic.tah?.includes(l.id) ? 2 : 0
    if (n) l.trup = Math.max(1, l.trup - 1)
    const d = dosah(s, l, n), k = d.get(klic(t.kam)) ?? d.get(klic(l))!
    let c = cesta(d, k.b)
    while (c.length > 1 && obsazeno.has(klic(c[c.length - 1]))) c = c.slice(0, -1)
    const konec = c[c.length - 1], kk = d.get(klic(konec))!
    const smer = lzeNatocit(l, kk, t.smer, n) ? t.smer : kk.smer
    if (c.length > 1 || smer !== l.smer) u.push({ e: 'pohyb', lod: l.id, cesta: c, smer })
    Object.assign(l, konec, { smer })
    obsazeno.add(klic(l))
  }
  for (const l of vse) {
    if (l.odvaly > 0 && dela(l, 'odval') && !l.stanice) { l.odvaly--; l.odvalena = true; u.push({ e: 'postoj', lod: l.id, co: 'odval' }) }
    if (dela(l, 'clona')) { l.clona = true; u.push({ e: 'postoj', lod: l.id, co: 'clona' }) }
  }
  const rany = new Map<number, Partial<Record<Bok, number>>>()
  const zran = (c: BLod, bok: Bok, n: number): void => {
    if (n <= 0) return
    const r = rany.get(c.id) ?? {}
    r[bok] = (r[bok] ?? 0) + n
    rany.set(c.id, r)
  }
  const uctuj = (): void => {
    for (const [id, r] of rany) {
      const c = lodId(s, id)!
      if (c.stav !== 'boj') continue
      c.trup -= Object.values(r).reduce((a, b) => a + b, 0)
      if (c.trup <= 0) { c.trup = 0; c.stav = 'znicena'; u.push({ e: 'konec', lod: c.id, jak: 'znicena' }); continue }
      const mez = Math.max(3, Math.ceil(c.trupMax * 0.2))
      const pridej = (p: 'sachty' | 'pohon' | 'senzory'): void => { if (!c.poruchy.includes(p) && !(c.stanice && p === 'pohon')) { c.poruchy.push(p); u.push({ e: 'porucha', lod: c.id, co: p }) } }
      if ((r.prid ?? 0) >= mez) pridej('senzory')
      if ((r.zad ?? 0) >= mez) pridej('pohon')
      if ((r.levy ?? 0) + (r.pravy ?? 0) >= mez) pridej('sachty')
    }
    rany.clear()
  }

  // 2. energetické zbraně obou stran naráz
  for (const l of vse) for (const a of akce(l)) {
    if (a.a !== 'energie' || l.odvalena) continue
    const c = lodId(s, a.cil)
    if (!c || c.stav !== 'boj') continue
    const r = ranaEnergie(s, l, c)
    u.push({ e: 'energie', od: l.id, cil: c.id, n: r.n, ...(r.proc ? { proc: r.proc } : {}) })
    zran(c, r.bok, r.n)
  }
  uctuj()

  // 3. dopad salv
  const o = new Obrana(s)
  const ruseni = new Map<number, number>()
  const navnady = new Map<number, number>()
  for (const l of zive(s)) for (const a of akce(l)) {
    if (a.a === 'rusit') {
      const c = lodId(s, a.koho)
      if (c && c.stav === 'boj' && daleko(l, c) <= DOSAH_RUSENI && !l.odvalena) { ruseni.set(c.id, (ruseni.get(c.id) ?? 0) + 1); u.push({ e: 'postoj', lod: l.id, co: 'rusit', n: c.id }) }
    }
    if (a.a === 'navnada' && l.navnady > 0) { l.navnady--; navnady.set(l.id, 1); u.push({ e: 'postoj', lod: l.id, co: 'navnada' }) }
  }
  // erupce hvězdy: co je v letu, shoří; salvy odpálené až teď přežijí
  if (s.boure?.includes(s.kolo)) {
    u.push({ e: 'erupce' })
    for (const v of s.salvy) u.push({ e: 'dopad', salva: v.id, cil: v.cil, doletelo: 0, sestreleno: 0, ztraceno: v.n, zasahy: 0, stit: 0, poskozeni: 0, bok: 'levy', proc: 'erupce' })
    s.salvy = []
  }
  for (const v of s.salvy) v.zbyva--
  const ted = s.salvy.filter(v => v.zbyva <= 0).sort((a, b) => b.n - a.n || a.id - b.id)
  s.salvy = s.salvy.filter(v => v.zbyva > 0)
  for (const v of ted) {
    const c = lodId(s, v.cil)
    if (!c || c.stav !== 'boj') { u.push({ e: 'dopad', salva: v.id, cil: v.cil, doletelo: 0, sestreleno: 0, ztraceno: v.n, zasahy: 0, stit: 0, poskozeni: 0, bok: 'levy', proc: 'pryc' }); continue }
    // návnada i rušení berou největší salvu, které by jinak nic nebránilo
    let n = v.n
    const jinak = daleko(v.od, c) <= DOLET && !skryta(s, v.od, c) && prekazkaRaket(s, v.od, c) !== 'planeta' && klin(c, v.od) !== 'kryje'
    if (jinak && (navnady.get(c.id) ?? 0) > 0) {
      navnady.set(c.id, 0)
      u.push({ e: 'dopad', salva: v.id, cil: c.id, doletelo: 0, sestreleno: 0, ztraceno: v.n, zasahy: 0, stit: 0, poskozeni: 0, bok: bokK(c, v.od), proc: 'navnada' })
      continue
    }
    if (jinak && (ruseni.get(c.id) ?? 0) > 0) { ruseni.set(c.id, ruseni.get(c.id)! - 1); n = Math.floor(n / 2) }
    const d = dopad(s, v, c, o, n)
    u.push({ e: 'dopad', salva: v.id, cil: c.id, ...d, ztraceno: d.ztraceno + v.n - n })
    zran(c, d.bok, d.poskozeni)
  }
  uctuj()

  // mechanik: loď, na kterou v kole nic nepadlo, si zalátá díl trupu
  for (const l of zive(s)) if (umi(l, 'mechanik') && l.trup < l.trupMax && l.trup === lodId(s0, l.id)?.trup) { l.trup++; u.push({ e: 'postoj', lod: l.id, co: 'oprava', n: 1 }) }

  // 4. výzvy, opravy, odlet a nové salvy
  for (const l of vse) for (const a of akce(l)) {
    if (l.stav !== 'boj') continue
    if (a.a === 'vyzva') {
      const c = lodId(s, a.cil)
      if (c && vzdaSe(s, l, c)) { c.stav = 'zajata'; u.push({ e: 'konec', lod: c.id, jak: 'zajata' }) }
    } else if (a.a === 'oprava' && l.opravy > 0) {
      l.opravy--
      l.poruchy.shift()
      const n = Math.min(l.trupMax - l.trup, Math.ceil(l.trupMax * 0.2))
      l.trup += n
      u.push({ e: 'postoj', lod: l.id, co: 'oprava', n })
    } else if (a.a === 'odlet' && naOkraji(s, l) && !l.stanice && (!jenZaNepritele(s, l) || zaNepritelem(s, l))) {
      l.stav = 'odletela'
      u.push({ e: 'konec', lod: l.id, jak: 'odletela' })
    } else if ((a.a === 'salva' || a.a === 'plosiny') && !l.odvalena) {
      const c = lodId(s, a.cil)
      if (!c || c.stav !== 'boj' || daleko(l, c) > DOLET || skryta(s, l, c) || (a.a === 'salva' ? l.munice : l.plosiny) < 1) continue
      if (a.a === 'salva') l.munice--
      else l.plosiny--
      const n = raketNa(l, c) + (a.a === 'plosiny' ? l.salva : 0), v: Salva = { id: s.dalsiId++, strana: l.strana, strelec: l.id, cil: c.id, od: { q: l.q, r: l.r, l: l.l }, n, zbyva: letKol(l, c) }
      s.salvy.push(v)
      u.push({ e: 'odpal', salva: v.id, od: l.id, cil: c.id, n, zbyva: v.zbyva })
    }
  }

  // 5. náklad, oběžná dráha, zálohy a posily
  for (const l of zive(s)) {
    const i = s.bedny.findIndex(b => stejne(b, l))
    if (i < 0) continue
    if (l.strana === 'my') { s.sebrano += s.bedny[i].n; u.push({ e: 'bedna', lod: l.id, n: s.bedny[i].n }) }
    s.bedny.splice(i, 1)
  }
  const tam = (k: Str): number => zive(s, k).filter(l => !l.civil && naOrbite(s, l)).length
  for (const k of ['my', 'oni'] as const) {
    if (tam(k) && !tam(druha(k))) { s.orbita[k]++; u.push({ e: 'orbita', strana: k, n: s.orbita[k] }) }
  }
  for (const p of s.posily.filter(a => a.kolo === s.kolo)) s.zaloha = [...s.zaloha, ...p.lode]
  s.posily = s.posily.filter(a => a.kolo > s.kolo)
  s.kolo++
  nasad(s, u)
  s.vysledek = rozhodni(s)
  return { s, u }
}

/** lodě ze zálohy nastupují na okraj své strany, dokud je v boji méně než NARAZ */
export function nasad(s: Bitva, u?: Udalost[]): void {
  for (const k of ['my', 'oni'] as const) {
    while (zive(s, k).filter(l => !l.stanice && !l.civil).length < NARAZ) {
      const i = s.zaloha.findIndex(l => l.strana === k)
      if (i < 0) break
      const l = { ...s.zaloha[i] }
      s.zaloha = s.zaloha.filter((_, j) => j !== i)
      const x = k === 'my' ? -1 : 1, volna: Bod[] = []
      for (let r = -s.polomer; r <= s.polomer; r++) {
        const q = x > 0 ? Math.min(s.polomer, s.polomer - r) : Math.max(-s.polomer, -s.polomer - r)
        const b = { q, r, l: 0 }
        if (naDesce(s, b) && !teren(s, b) && !zive(s).some(a => stejne(a, b))) volna.push(b)
      }
      volna.sort((a, b) => Math.abs(a.r + a.q / 2) - Math.abs(b.r + b.q / 2))
      Object.assign(l, volna[0], { smer: k === 'my' ? 0 : 3 })
      s.lode.push(l)
      u?.push({ e: 'posila', lod: l.id })
    }
  }
}

/** kolik trupu strana ztratila (vyřazené lodě celé) */
export const ztrata = (s: Bitva, k: Str): number => s.lode.filter(l => l.strana === k)
  .reduce((n, l) => n + (l.stav === 'boj' || l.stav === 'odletela' ? Math.max(0, l.trup0 - l.trup) : l.trup0), 0)

/** co straně zbývá k boji: trup a salvy lodí, které ještě stojí */
export const zbyvaSily = (s: Bitva, k: Str): number => [...zive(s, k), ...s.zaloha.filter(l => l.strana === k)].filter(l => !l.civil).reduce((n, l) => n + l.trup + salvaLodi(l), 0)

function rozhodni(s: Bitva): Bitva['vysledek'] {
  const boj = (k: Str): BLod[] => zive(s, k).filter(l => !l.civil)
  if (s.ukol.druh === 'ochrana') {
    const l = lodId(s, s.ukol.lod)
    if (l && l.stav !== 'boj' && l.stav !== 'odletela') return { vitez: druha(l.strana), jak: 'ukol' }
    if (l && (l.stav === 'odletela' || s.kolo > s.ukol.kol)) return { vitez: l.strana, jak: 'ukol' }
  }
  if (s.ukol.druh === 'zajeti') {
    const st = lodId(s, s.ukol.lod)?.stav
    if (st === 'zajata') return { vitez: 'my', jak: 'ukol' }
    if (st === 'znicena' || st === 'odletela') return { vitez: 'oni', jak: 'ukol' }
  }
  if (s.ukol.druh === 'prulom') {
    if (s.ukol.lod !== undefined) {
      const st = lodId(s, s.ukol.lod)?.stav
      if (st === 'odletela') return { vitez: 'my', jak: 'ukol' }
      if (st !== 'boj') return { vitez: 'oni', jak: 'ukol' }
      // cesta volná: nikdo nezbyl a nikdo už nepřiletí
      if (!boj('oni').length && !s.zaloha.some(l => l.strana === 'oni') && !s.posily.some(p => p.lode.some(l => l.strana === 'oni'))) return { vitez: 'my', jak: 'zniceni' }
      return s.kolo > s.kol ? { vitez: 'oni', jak: 'cas' } : null
    }
    const u = s.ukol, pryc = s.lode.filter(l => l.strana === 'my' && l.stav === 'odletela').length
    if (pryc >= u.kolik) return { vitez: 'my', jak: 'ukol' }
    if (pryc + boj('my').length + s.zaloha.filter(l => l.strana === 'my').length < u.kolik) return { vitez: 'oni', jak: 'ukol' }
  }
  const my = boj('my').length + s.zaloha.filter(l => l.strana === 'my').length, oni = boj('oni').length + s.zaloha.filter(l => l.strana === 'oni').length + s.posily.reduce((n, p) => n + p.lode.filter(l => l.strana === 'oni').length, 0)
  if (!my || !oni) {
    const vitez = my ? 'my' : oni ? 'oni' : druha(s.utocnik)
    return { vitez, jak: s.lode.some(l => l.strana !== vitez && l.stav === 'odletela') ? 'odlet' : 'zniceni' }
  }
  if (s.ukol.druh === 'boj') for (const k of ['my', 'oni'] as const) if (s.orbita[k] >= ORBITA_VYHRA) return { vitez: k, jak: 'orbita' }
  if (s.kolo > s.kol) {
    if (s.ukol.druh === 'zajeti' || s.ukol.druh === 'prulom') return { vitez: 'oni', jak: 'cas' }
    // po posledním kole ustupuje, kdo je na tom hůř; při podobných ztrátách útočník
    const u = s.utocnik, o = druha(u)
    // proti drtivé přesile se obránce neudrží jen tím, že uhýbá
    const drti = zbyvaSily(s, u) >= 2.2 * zbyvaSily(s, o)
    return { vitez: drti || (ztrata(s, o) > 1.5 * ztrata(s, u) && ztrata(s, o) > 3) ? u : o, jak: 'cas' }
  }
  return null
}

// ---------- posádka ----------

/** přesměrování letící salvy na jiný cíl; dolet se počítá od místa odpalu */
export function presmeruj(s: Bitva, salva: number, cil: number): string | null {
  const v = s.salvy.find(a => a.id === salva), c = lodId(s, cil)
  if (!v || v.strana !== 'my' || !c || c.strana !== 'oni' || c.stav !== 'boj') return 'cil'
  if (s.velitele.tactical < 1) return 'velitel'
  if (daleko(v.od, c) > DOLET) return 'daleko'
  if (skryta(s, v.od, c)) return 'mlha'
  s.velitele.tactical--
  v.cil = cil
  return null
}
export const VELITELE: Record<Velitel, number> = { xo: 1, tactical: 2, engineer: 2, comms: 1 }

/** vidíme záměr lodi? stačí jedna naše loď se senzory v dosahu */
export const vidimeZamer = (s: Bitva, l: BLod): boolean => zive(s, 'my').some(a => daleko(a, l) <= senzoryLodi(a) && !skryta(s, a, l))
export const klicPole = klic2
