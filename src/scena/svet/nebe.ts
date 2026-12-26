/**
 * Obloha bitvy v generovaném systému: kde stojí hlavní těleso, odkud svítí hvězda, kde visí měsíce, jakou barvu má světlo a prach.
 * Jen čísla ze zadání (NebeBitvy), nic se tu nekreslí ani nenahrává; malování světů je v cizi.ts.
 */
import * as T from 'three'
import type { Misto, NebeBitvy } from '../../jadro/typy'
import { nahoda } from '../../jadro/nahoda'
import { smerSlunceZ, type Zadani } from './planeta'

const cislo = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
/** největší a nejmenší úhlový poloměr podle druhu: obr je obr, osamělý měsíc zůstává malý */
const VELIKOST: Record<NebeBitvy['druh'], [number, number]> = { plynny: [31, 54], ledovy: [27, 50], poustni: [27, 50], oceansky: [28, 51], lavovy: [27, 49], mrtvy: [19, 46], pas: [40, 40] }

/** Postavení planety a slunce. Barvu povrchu, natočení a jas doplní cizi.ts podle skutečné palety. */
export function zadaniNebe(n: NebeBitvy): Zadani {
  const r = nahoda(cislo('postaveni:' + n.id)), k = Math.min(1, Math.max(0, n.blizko)), [a, b] = VELIKOST[n.druh], uhel = Math.round((a + (b - a) * Math.sqrt(k)) * 10) / 10
  // mírně vlevo: výchozí plánování míří na azimut −54°, film mezi −25° a +31°, tady planetu vidí oba
  const strana = -1, az = 20 + (uhel - 23) * 0.4 + (r() - 0.5) * 14, vyska = -(uhel * 0.47 + 19.5)
  // na začátku bitvy je pod námi den, slunce klesá až během ní (denNoc v scena/index.ts)
  const nad = n.druh === 'pas' ? 34 : (n.druh === 'lavovy' ? 86 : 99) - uhel, bok = -strana * (34 + r() * 14)
  return { druh: 4, c: [strana * az, vyska], uhel, s: [nad, bok], sirka: 0, delka: 0, azSlunce: 62 + r() * 58, sila: 5, barva: SVETLO[n.slunce?.druh ?? 'zlute'].barva, albedo: n.druh === 'pas' ? [0.05, 0.045, 0.04] : [0.4, 0.38, 0.35] }
}
/** barva světla na lodích i na planetě (stejná jako na mapě, jen o kus blíž bílé, aby šly poznat barvy stran), síla vůči Slunci, velikost kotouče */
const SVETLO = {
  zlute: { barva: 0xfff0da, sila: 1, kotouc: 1 }, bile: { barva: 0xd6e4ff, sila: 1.1, kotouc: 0.8 },
  cerveny: { barva: 0xffcaa6, sila: 0.8, kotouc: 1.5, zare: 0xff8a4a }, dvojhvezda: { barva: 0xffe2c0, sila: 1.05, kotouc: 1.05 },
}
export interface PrachBitvy { barva: [number, number, number]; cary: number; hust: number }
/** Co ke skutečnému Tema přidává cizí systém. */
export interface TemaNebe {
  barvaSlunce: number; silaSlunce: number; kotouc: number; /** barva kotouče a jeho záře, sytější než světlo */ zare: number
  /** průvodce dvojhvězdy: barva, o kolik stupňů a kam vedle hlavní hvězdy */ druhe: { barva: number; uhel: number; bok: number; kotouc: number } | null
  nebe: [number, number, number]; jasNebe: number
  mesice: { id: string; velikost: number; smer: T.Vector3 }[]
  /** semínko a síla mlhoviny; slabá v dálce je jen v některých systémech */ mlhovina: { id: string; sila: number } | null
  prach: PrachBitvy
  /** podle kterého skutečného místa se chovají drobnosti: zrnka prachu, tíže, hudba okolí */ vzor: Misto
}
const VZOR: Record<NebeBitvy['druh'], Misto> = { plynny: 'jupiter', ledovy: 'zeme', poustni: 'mars', oceansky: 'zeme', lavovy: 'mars', mrtvy: 'zeme', pas: 'jupiter' }
const PRACH: Record<NebeBitvy['druh'], PrachBitvy> = {
  plynny: { barva: [0.86, 0.80, 0.70], cary: 0.014, hust: 0.34 }, ledovy: { barva: [0.78, 0.86, 0.94], cary: 0.013, hust: 0.34 }, poustni: { barva: [0.86, 0.72, 0.56], cary: 0.018, hust: 0.34 },
  oceansky: { barva: [0.76, 0.79, 0.82], cary: 0.010, hust: 0.32 }, lavovy: { barva: [0.70, 0.56, 0.48], cary: 0.022, hust: 0.36 }, mrtvy: { barva: [0.76, 0.75, 0.74], cary: 0.008, hust: 0.32 }, pas: { barva: [0.80, 0.70, 0.58], cary: 0.030, hust: 0.40 },
}
export function temaNebe(n: NebeBitvy, z: Zadani): TemaNebe {
  const system = n.id.split('-')[0], r = nahoda(cislo('obloha:' + system)), h = SVETLO[n.slunce?.druh ?? 'zlute'], strana = Math.sign(z.c[0]) || 1
  const nebe: [number, number, number] = [r() * 6.28, r() * 6.28, r() * 6.28], jasNebe = 0.7 + r() * 0.5, slaba = r() < 0.4 ? 0.10 + r() * 0.10 : 0
  // měsíce visí nad okrajem planety na opačné straně než slunce, aby se s ním nepotkaly
  const mesice = (n.mesice ?? []).slice(0, 2).map((m, i) => ({ id: m.id, velikost: m.velikost * (i ? 0.7 : 1), smer: smerSlunceZ(z, 9 + m.velikost + i * 13 + r() * 5, strana * (i ? -4 - r() * 8 : 16 + r() * 12)) }))
  return {
    barvaSlunce: h.barva, zare: 'zare' in h ? h.zare : h.barva, silaSlunce: h.sila, kotouc: h.kotouc * (0.8 + 0.7 * (n.slunce?.velikost ?? 0.3)),
    druhe: n.slunce?.druh === 'dvojhvezda' ? { barva: 0xff7a44, uhel: 5.5 + r() * 3, bok: r() * 6.28, kotouc: 0.9 } : null,
    nebe, jasNebe: n.mlhovina ? 0.55 : jasNebe, mesice,
    mlhovina: n.mlhovina ? { id: n.mlhovina, sila: 1 } : slaba ? { id: `dalka-${system}`, sila: slaba } : null,
    prach: n.mlhovina ? { ...PRACH[n.druh], cary: 0.034, hust: 0.42 } : PRACH[n.druh], vzor: VZOR[n.druh],
  }
}
