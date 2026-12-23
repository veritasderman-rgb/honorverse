/** Jednoduší kapitáni jednotlivých misí dějství V (používá tests/dejstvi5.test.ts). */
import { sim } from '../src/sim/engine'
import type { SimState } from '../src/sim/types'
import {
  kurz, lod, moje, navnady, nejblizsi, nepratele, nestrilej, opravy, pal, plosiny, senzory, stena, tah, vzdal, zije,
} from './kapitan5'

type Velitel = (st: SimState) => void

/** 24: rovnou k měsíci, stráže řeší cestou, naložit a pryč */
export const kapitan24 = (): Velitel => {
  let start = false, domu = false
  return st => {
    if (!start) {
      start = true
      senzory(st, [1, 2, 3])
      opravy(st, [1, 2, 3], 'drive')
      kurz(st, 1, 0, 300_000); kurz(st, 2, 0, -300_000); kurz(st, 3, 0, 0)
    }
    if (st.flags.nalozeno && !domu) {
      domu = true
      tah(st, [1, 2, 3], 1)
      for (const id of [1, 2, 3]) kurz(st, id, -40_000_000, 0, false)
    }
    navnady(st)
    const cil = nejblizsi(st, lod(st, 1), 6_000_000)
    if (cil) {
      pal(st, [1, 2, 3], cil.id)
      if (vzdal(cil, lod(st, 1)) < 3_500_000) plosiny(st, [1, 2, 3], cil.id)
    }
  }
}

/** 24 jinak: Praporec s Bouří předletí a stráže rozbije, Aurora čeká vzadu */
export const kapitan24b = (): Velitel => {
  let start = false, aurora = false, domu = false
  return st => {
    if (!start) {
      start = true
      senzory(st, [1, 3]); opravy(st, [1, 3], 'defense'); tah(st, [2], 0.6)
      kurz(st, 1, -3_000_000, 0); kurz(st, 3, -3_300_000, 200_000); kurz(st, 2, -6_000_000, 0)
    }
    navnady(st)
    const cil = nejblizsi(st, lod(st, 1), 5_000_000)
    if (cil) { pal(st, [1, 3], cil.id); if (vzdal(cil, lod(st, 1)) < 3_000_000) plosiny(st, [1, 3], cil.id) }
    if (!aurora && [6, 7, 8].every(id => !zije(st, id))) {
      aurora = true
      tah(st, [1, 2, 3], 0.9); opravy(st, [1, 3], 'drive')
      kurz(st, 1, 0, 200_000); kurz(st, 2, 0, -200_000)
    }
    if (st.flags.nalozeno && !domu) {
      domu = true
      for (const id of [1, 2, 3]) kurz(st, id, -40_000_000, 0, false)
    }
  }
}
void [moje, nepratele, nestrilej, stena, zije, sim]
