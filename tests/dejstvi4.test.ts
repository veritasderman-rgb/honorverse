/**
 * Dějství IV (mise 17–23): hratelnost. Automatický kapitán každou misi vyhraje
 * na třech seedech, nečinný hráč ne; volby a větve se ukládají správně.
 * Spouštět: npx vitest run tests/dejstvi4.test.ts
 */
import { describe, expect, it } from 'vitest'
import { DEJSTVI4 } from '../src/data/oblouk/dejstvi4'
import { odehraj } from './dejstvi4.kapitan'
import { TAKTIKY } from './dejstvi4.taktiky'

for (const b of DEJSTVI4) {
  const cislo = b.scenario.id.slice(-2)
  // druhé řešení se u misí s volbou hraje v opačné větvi, ať jsou ověřené obě
  const flagy: Record<string, boolean> = cislo === '20' ? { 'choice:m20:posvem': true }
    : cislo === '23' ? { 'choice:m23:varovat': true } : {}
  describe(`${b.scenario.id} ${b.scenario.title}`, () => {
    const taktiky = Object.entries(TAKTIKY[cislo])

    it('má aspoň dvě použitelná řešení a první vyhraje na třech seedech', () => {
      expect(taktiky.length).toBeGreaterThanOrEqual(2)
      for (const seed of [b.scenario.seed, 1, 2]) {
        const v = odehraj(b.scenario, seed, taktiky[0][1])
        expect(v.outcome, `seed ${seed} t=${v.t} ztráty ${v.ztraty.join(', ')}`).toBe('win')
        expect(v.t).toBeGreaterThan(1_800)
      }
      const druha = odehraj(b.scenario, b.scenario.seed, taktiky[1][1], flagy)
      expect(druha.outcome, `${taktiky[1][0]} t=${druha.t}`).toBe('win')
    }, 240_000)

    it('nečinný hráč nevyhraje', () => {
      expect(odehraj(b.scenario, b.scenario.seed).outcome).not.toBe('win')
    }, 120_000)
  })
}
