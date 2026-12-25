/** Bojiště ze seedu: planeta uprostřed, asteroidy, plující náklad a rozestavení stran. */
import { KOL, NARAZ, POLOMER } from './data'
import { SMERY, stejne, vzdal } from './hex'
import { nasad, postavLod, VELITELE } from './pravidla'
import type { Bitva, BLod, Bod, Pole, Povaha, Str, Teren, Ukol } from './typy'

export function nahoda(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export interface Zadani { trida: string; jmeno: string; id: number; o?: Partial<BLod>; povaha?: Povaha }
export interface VolbyBitvy {
  seed: number
  my: Zadani[]
  oni: Zadani[]
  utocnik: Str
  /** pevnost obránce: díl plného trupu, 0 = není */
  pevnost?: number
  asteroidy?: boolean
  /** mlhovina na dvou místech desky */
  mlha?: boolean
  /** kola, ve kterých vyšlehne hvězda */
  boure?: number[]
  /** nastupuje se blízko, středně, nebo z dálky */
  odstup?: 0 | 1 | 2
  posily?: { kolo: number; strana: Str; lode: Zadani[] }[]
  ukol?: Ukol
  kol?: number
  bedny?: number
  /** ručně postavené bojiště */
  teren?: Pole[]
  stred?: { q: number; r: number }
  pozice?: Record<number, Bod & { smer?: number }>
}
export const ID_STANICE = 9000

export function postavBitvu(v: VolbyBitvy): Bitva {
  const r = nahoda(v.seed), teren: { q: number; r: number; t: Teren }[] = [...(v.teren ?? [])]
  const stred = v.stred ?? { q: Math.floor(r() * 3) - 1, r: Math.floor(r() * 3) - 1 }
  const x = [3, 4, 5][v.odstup ?? 2]
  const start = (k: Str, i: number, n: number): Bod => {
    const y = Math.round((i - (n - 1) / 2) * 1.7), q = Math.round((k === 'my' ? -x : x) - y / 2)
    return { q, r: y, l: 0 }
  }
  const obsaz = (b: { q: number; r: number }): boolean => teren.some(t => t.q === b.q && t.r === b.r)
  const chranene = (b: { q: number; r: number }): boolean => Math.abs(b.q + b.r / 2) >= x - 0.6 && Math.abs(b.r) <= 4
  // měsíce kryjí palbu zblízka, ale stojí mimo oběžnou dráhu: krýt se a držet ji naráz nejde
  for (let i = 0, n = 1 + Math.floor(r() * 2); !v.teren && i < 40 && n > 0; i++) {
    const b = { q: Math.floor(r() * 9) - 4, r: Math.floor(r() * 9) - 4 }
    if (vzdal(b, stred) !== 3 || obsaz(b) || chranene(b) || vzdal(b, { q: 0, r: 0 }) >= POLOMER || teren.some(t => vzdal(t, b) < 3)) continue
    teren.push({ ...b, t: 'planeta' })
    n--
  }
  const kusu = v.teren ? 0 : v.asteroidy ? 3 : 1
  for (let i = 0; i < kusu; i++) {
    let b = { q: Math.floor(r() * 9) - 4, r: Math.floor(r() * 9) - 4 }
    for (let j = 0; j < 4; j++) {
      if (vzdal(b, { q: 0, r: 0 }) < POLOMER && !obsaz(b) && !chranene(b) && vzdal(b, stred) > 2) teren.push({ ...b, t: 'asteroidy' })
      const [q, w] = SMERY[Math.floor(r() * 6)]
      b = { q: b.q + q, r: b.r + w }
    }
  }
  for (let i = 0, n = v.mlha ? 2 : 0; i < 40 && n > 0; i++) {
    const b = { q: Math.floor(r() * 9) - 4, r: Math.floor(r() * 9) - 4 }
    if (vzdal(b, { q: 0, r: 0 }) > 4 || chranene(b) || teren.some(t => t.t === 'mlha' && vzdal(t, b) < 4)) continue
    for (const p of [b, ...SMERY.map(([q, w]) => ({ q: b.q + q, r: b.r + w }))]) if (vzdal(p, { q: 0, r: 0 }) <= POLOMER && !obsaz(p) && (p === b || r() < 0.72)) teren.push({ ...p, t: 'mlha' })
    n--
  }
  const s: Bitva = {
    v: 1, kolo: 1, kol: v.kol ?? KOL, utocnik: v.utocnik, polomer: POLOMER, stred, teren, lode: [], zaloha: [], salvy: [], dalsiId: 1,
    orbita: { my: 0, oni: 0 }, bedny: [], sebrano: 0, velitele: { ...VELITELE }, plan: {}, ukol: v.ukol ?? { druh: 'boj' }, vysledek: null, seed: v.seed, posily: [], ...(v.boure ? { boure: v.boure } : {}),
  }
  for (const k of ['my', 'oni'] as const) {
    const rada = v[k], vpredu = rada.slice(0, NARAZ)
    vpredu.forEach((z, i) => {
      let b = start(k, i, vpredu.length)
      const zkus = [b, ...SMERY.map(([q, w]) => ({ q: b.q + q, r: b.r + w, l: 0 }))]
      b = zkus.find(c => vzdal(c, { q: 0, r: 0 }) <= POLOMER && !obsaz(c) && !s.lode.some(l => stejne(l, c))) ?? b
      s.lode.push(postavLod(z.id, k, z.trida, z.jmeno, b, k === 'my' ? 0 : 3, { ...z.o, ...(z.povaha ? { povaha: z.povaha } : {}) }))
    })
    for (const z of rada.slice(NARAZ)) s.zaloha.push(postavLod(z.id, k, z.trida, z.jmeno, { q: 0, r: 0, l: 0 }, 0, { ...z.o, ...(z.povaha ? { povaha: z.povaha } : {}) }))
  }
  for (const l of s.lode) if (v.pozice?.[l.id]) Object.assign(l, v.pozice[l.id])
  if (v.pevnost) {
    const k: Str = v.utocnik === 'my' ? 'oni' : 'my', znam = k === 'my' ? -1 : 1
    // pevnost stojí na oběžné dráze na straně obránce
    const c = Array.from({ length: 169 }, (_, i) => ({ q: (i % 13) - 6, r: Math.floor(i / 13) - 6, l: 0 }))
      .filter(b => vzdal(b, stred) === 2 && !obsaz(b) && !s.lode.some(l => stejne(l, b)))
      .sort((a, b) => znam * ((b.q + b.r / 2) - (a.q + a.r / 2)) || Math.abs(a.r) - Math.abs(b.r))[0]
    const o = postavLod(ID_STANICE, k, 'station-zeta', '', c, k === 'my' ? 0 : 3)
    const m = v.pevnost
    Object.assign(o, { trup: Math.round(o.trup * m), trup0: Math.round(o.trup * m), trupMax: Math.round(o.trupMax * m), salva: Math.round(o.salva * m), po: Math.round(o.po * m), energie: Math.round(o.energie * m) })
    s.lode.push(o)
  }
  for (const p of v.posily ?? []) {
    s.posily.push({ kolo: p.kolo, lode: p.lode.map(z => postavLod(z.id, p.strana, z.trida, z.jmeno, { q: 0, r: 0, l: 0 }, 0, { ...z.o, ...(z.povaha ? { povaha: z.povaha } : {}) })) })
  }
  for (let i = 0, j = 0; i < (v.bedny ?? 0) && j < 60; j++) {
    const b = { q: Math.floor(r() * 11) - 5, r: Math.floor(r() * 11) - 5, l: Math.floor(r() * 3) - 1 }
    if (vzdal(b, { q: 0, r: 0 }) >= POLOMER || obsaz(b) || chranene(b)) continue
    s.bedny.push({ ...b, n: 10 + Math.floor(r() * 3) * 5 })
    i++
  }
  nasad(s)
  return s
}
