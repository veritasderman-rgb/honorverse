/**
 * Poškození na 3D modelu — z čísel simulace na to, co má být vidět. ČISTÝ modul.
 *
 * `poskozeniZeStavu` překládá subsystémy a trup na podíly (kolik uzlů svítí,
 * kolik šachet žije, jak rozbitý je který bok), `rozmistiKratery` je posadí na
 * konkrétní místa modelu. Obojí je určené jen stavem a id lodi, takže tatáž loď
 * má díry pořád na stejném místě a s dalším zásahem jen přibývají.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { Subsystems } from '../../sim/types'

export interface Poskozeni {
  /** zbývající trup 0–1 */
  trup: number
  /** podíl svítících impelerových uzlů */
  uzlyPrid: number
  uzlyZad: number
  /** podíl funkčních šachet a energetických zbraní na levoboku / pravoboku */
  sachtyL: number
  sachtyP: number
  energieL: number
  energieP: number
  /** jak rozbitý je bok: 0 = celý, 1 = roztrhaný po celé délce */
  bokL: number
  bokP: number
  /** podíl svítících oken */
  okna: number
  /** síla klínu 0–1 (0 = zhasl) */
  klin: number
}

export interface StavLodi {
  classId: string
  hull: number
  subsystems: Subsystems
  wedgeOn?: boolean
}

export const BEZ_POSKOZENI: Readonly<Poskozeni> = {
  trup: 1, uzlyPrid: 1, uzlyZad: 1, sachtyL: 1, sachtyP: 1, energieL: 1, energieP: 1,
  bokL: 0, bokP: 0, okna: 1, klin: 1,
}

const mez = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)

export function poskozeniZeStavu(s: StavLodi): Poskozeni {
  const y = s.subsystems
  const trup = mez(s.hull / (SHIP_CLASSES[s.classId]?.hullPoints ?? 1))
  // co bok ztratil: štít, šachty, energetické zbraně
  const ztrata = (stit: number, sachty: number, energie: number): number =>
    mez((1 - mez(stit)) * 0.5 + (1 - mez(sachty)) * 0.35 + (1 - mez(energie)) * 0.15)
  const l = ztrata(y.sidewallPort, y.tubesPort, y.energyPort)
  const p = ztrata(y.sidewallStbd, y.tubesStbd, y.energyStbd)
  // ztracený trup patří hlavně boku, který to schytal; bez vodítka půl na půl
  const podilL = l + p > 0.02 ? l / (l + p) : 0.5
  const chybi = 1 - trup
  return {
    trup,
    uzlyPrid: mez(y.impellerFwd), uzlyZad: mez(y.impellerAft),
    sachtyL: mez(y.tubesPort), sachtyP: mez(y.tubesStbd),
    energieL: mez(y.energyPort), energieP: mez(y.energyStbd),
    bokL: mez(l * 0.6 + chybi * podilL * 1.3), bokP: mez(p * 0.6 + chybi * (1 - podilL) * 1.3),
    // do 60 % trupu drží rozvody všechna okna, pak tmavne paluba po palubě
    okna: mez((trup - 0.08) / 0.52),
    klin: s.wedgeOn === false ? 0 : mez((y.impellerFwd + y.impellerAft) / 2),
  }
}

/** je na modelu vůbec co ukazovat? */
export const jePoskozena = (p: Poskozeni): boolean =>
  p.trup < 0.995 || p.bokL > 0.01 || p.bokP > 0.01 || p.uzlyPrid < 1 || p.uzlyZad < 1

/** nejhorší z obou stavů — jizvy z minula a čerstvé rány se nesčítají */
export function horsi(a: Poskozeni, b: Poskozeni): Poskozeni {
  const k = Object.keys(BEZ_POSKOZENI) as (keyof Poskozeni)[]
  return Object.fromEntries(k.map(x => [
    x, x === 'bokL' || x === 'bokP' ? Math.max(a[x], b[x]) : Math.min(a[x], b[x]),
  ])) as unknown as Poskozeni
}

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
  const zivych = Math.floor(n * mez(podil) + 1e-6)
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
