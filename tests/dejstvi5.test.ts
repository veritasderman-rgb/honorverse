/**
 * Dějství V (mise 24–30): každou misi vyhraje jednoduchý kapitán na třech
 * seedech, nečinný hráč ne; volby a větve příběhu se opravdu ozvou.
 * Spouštět: npx vitest run tests/dejstvi5.test.ts
 */
import { describe, expect, it } from 'vitest'
import { DEJSTVI5 } from '../src/data/oblouk/dejstvi5'
import { odehraj, necinny } from './kapitan5'
import * as K from './kapitani5'

const mise = (n: number) => DEJSTVI5.find(b => b.scenario.id === `mission${n}`)!
const SEEDY = (n: number): number[] => [mise(n).scenario.seed, 1, 2]

describe('mise 24 — Záchrana Hermes II', () => {
  it.each([['rovnou k měsíci', K.kapitan24], ['napřed stráže', K.kapitan24b]])('%s: výhra na třech seedech', (_, k) => {
    for (const seed of SEEDY(24)) {
      const r = odehraj(mise(24).scenario, seed, k())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.nalozeno).toBe(true)
    }
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(24).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})

describe('mise 25 — Souboj admirálů', () => {
  it('zblízka a do konce: Caudillo je vrak, ale Queipo ujde', () => {
    for (const seed of SEEDY(25)) {
      const r = odehraj(mise(25).scenario, seed, K.kapitan25())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.zlom).toBe(true)
      expect(r.st.flags['caudillo-vrak']).toBe(true)
    }
  }, 120_000)
  it('zdálky a nechat ho jít: Caudillo odletí', () => {
    for (const seed of SEEDY(25)) {
      const r = odehraj(mise(25).scenario, seed, K.kapitan25b())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags['caudillo-ujel']).toBe(true)
    }
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(25).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})
