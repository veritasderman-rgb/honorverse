/**
 * Poškození na 3D modelu — z čísel simulace na to, co má být vidět. ČISTÝ modul.
 *
 * `poskozeniZeStavu` překládá subsystémy a trup na podíly: kolik uzlů svítí,
 * kolik šachet žije, jak rozbitý je který bok. Na model je posadí rany.ts.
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
