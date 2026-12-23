/**
 * Rány na modelu — z podílů v Poskozeni konkrétní díry a ožehy. ČISTÝ modul,
 * ale patří do líného balíku: potřebuje ho jen 3D. Rozmístění určuje stav a id
 * lodi, takže tatáž loď má díry pořád na stejném místě a s dalším zásahem jen
 * přibývají.
 */
import type { Poskozeni } from './poskozeni'

function nahoda(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >>> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}

/**
 * Která místa z `n` ještě žijí (true). Počet živých je zaokrouhlený dolů jako
 * u effectiveTubes v simu; pořadí umírání určuje `seed`, takže další ztráta
 * jen ubere a nic neobživne.
 */
export function zivaMista(n: number, podil: number, seed: number): boolean[] {
  const r = nahoda(seed + 17)
  const poradi = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[poradi[i], poradi[j]] = [poradi[j], poradi[i]]
  }
  const zivych = Math.floor(n * Math.min(1, Math.max(0, podil)) + 1e-6)
  const zije = new Array<boolean>(n).fill(false)
  for (const i of poradi.slice(0, zivych)) zije[i] = true
  return zije
}

export type Bod = readonly [number, number, number]

/** body modelu potřebné k rozmístění ran (souřadnice glb: x příď, y nahoru, levobok −z) */
export interface MistaLodi {
  sachtyL: readonly Bod[]
  sachtyP: readonly Bod[]
  uzly: readonly Bod[]
  /** poloviční rozměry trupu */
  polodelka: number
  polosirka: number
}

export type DruhRany = 'dira' | 'ozeh' | 'zaplata'
export interface Rana { p: Bod; r: number; druh: DruhRany }

/** nejvíc ran najednou: shader je prochází v každém bodu trupu */
export const MAX_RAN = 24
export const MAX_RAN_TELEFON = 14
const DER_NA_BOK = 6

/** střed boku v daném místě: nejbližší šachta dává skutečnou hloubku boku */
function naBoku(m: MistaLodi, levy: boolean, x: number, y: number): Bod {
  const s = levy ? m.sachtyL : m.sachtyP
  let z = (levy ? -1 : 1) * m.polosirka * 0.72
  let kus = Infinity
  for (const b of s) {
    if (Math.abs(b[0] - x) < kus) { kus = Math.abs(b[0] - x); z = b[2] * 0.96 }
  }
  return [x, y, z]
}

/** rány na modelu; `zacelene` = jizvy po opravě místo čerstvých děr */
export function rozmistiKratery(
  p: Poskozeni, m: MistaLodi, seed: number, zacelene = false, max = MAX_RAN,
): Rana[] {
  const k = m.polodelka / 15
  const diry: Rana[] = []
  const ozehy: Rana[] = []
  for (const levy of [true, false]) {
    const r = nahoda(seed * 2 + (levy ? 1 : 2))
    const bok = levy ? p.bokL : p.bokP
    const n = bok < 0.05 ? 0 : Math.max(1, Math.round(bok * DER_NA_BOK))
    // místa se losují vždycky všechna, ať přibývající rány nepřehází ty staré
    for (let i = 0; i < DER_NA_BOK; i++) {
      const x = (((i * 5 + 2) % DER_NA_BOK + 0.2 + r() * 0.6) / DER_NA_BOK - 0.5) * m.polodelka * 1.5
      const y = (r() - 0.45) * 1.9 * k
      const velikost = (0.6 + r() * 0.7) * k
      if (i < n) diry.push({ p: naBoku(m, levy, x, y), r: velikost * (0.75 + bok * 0.6), druh: zacelene ? 'zaplata' : 'dira' })
    }
    const s = levy ? m.sachtyL : m.sachtyP
    zivaMista(s.length, levy ? p.sachtyL : p.sachtyP, seed + (levy ? 100 : 200)).forEach((zije, i) => {
      if (!zije) ozehy.push({ p: s[i], r: 1.15 * Math.min(k, 1.3), druh: zacelene ? 'zaplata' : 'ozeh' })
    })
  }
  // zasažený prstenec: spálený největší shluk mrtvých uzlů, ne každý zvlášť
  for (const [prid, podil] of [[true, p.uzlyPrid], [false, p.uzlyZad]] as const) {
    if (podil > 0.6 || zacelene) continue
    const u = m.uzly.filter(b => (b[0] > 0) === prid)
    const mrtve = zivaMista(u.length, podil, seed + (prid ? 300 : 400))
    u.filter((_, i) => !mrtve[i]).slice(0, 3).forEach(b => ozehy.push({ p: b, r: 1.5 * k, druh: 'ozeh' }))
  }
  // nejdřív díry střídavě z obou boků, pak ožehy, dokud je místo
  const stridave = diry.map((d, i) => ({ d, i: i < diry.length / 2 ? i * 2 : (i - Math.ceil(diry.length / 2)) * 2 + 1 }))
    .sort((a, b) => a.i - b.i).map(x => x.d)
  return [...stridave, ...ozehy].slice(0, max)
}
