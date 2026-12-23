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

describe('mise 26 — Přeběhlík', () => {
  it('dírou v minách: výhra a rozhodnutí „věřil"', () => {
    for (const seed of SEEDY(26)) {
      const r = odehraj(mise(26).scenario, seed, K.kapitan26dira())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.veril).toBe(true)
      expect(r.texty.join('\n')).toContain('kazí mi výkres')
    }
  }, 120_000)
  it('obchvatem: výhra a rozhodnutí „nevěřil"', () => {
    for (const seed of SEEDY(26)) {
      const r = odehraj(mise(26).scenario, seed, K.kapitan26obchvat())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.neveril).toBe(true)
    }
  }, 120_000)
  it('po Arriagově smrti přeběhne Ortizová a on se neozve', () => {
    const r = odehraj(mise(26).scenario, 1, K.kapitan26dira(), { flags: { 'choice:m10a:mrtev': true } })
    expect(r.outcome).toBe('win')
    expect(r.texty.filter(x => x.includes('ortizova:')).length).toBeGreaterThanOrEqual(4)
    expect(r.texty.some(x => x.includes('rival:'))).toBe(false)
  }, 60_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(26).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})
