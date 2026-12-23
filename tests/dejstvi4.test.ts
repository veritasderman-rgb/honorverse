/**
 * Dějství IV (mise 17–23): hratelnost. Automatický kapitán každou misi vyhraje,
 * nečinný hráč ne; volby a větve se ukládají správně.
 * Běžně se hraje jen seed mise (ať sada i CI doběhnou rychle), další dva seedy
 * přidá proměnná prostředí DLOUHE=1. Po ladění mise pusťte dlouhou variantu:
 *   npx vitest run tests/dejstvi4.test.ts
 *   DLOUHE=1 npx vitest run tests/dejstvi4.test.ts
 */
import { describe, expect, it } from 'vitest'
import { DEJSTVI4 } from '../src/data/oblouk/dejstvi4'
import { odehraj, type Vysledek } from './dejstvi4.kapitan'
import { TAKTIKY } from './dejstvi4.taktiky'

// bitva se hraje jednou, i když se na ni ptá víc testů
const hotove = new Map<string, Vysledek>()
function bitva(id: string, seed: number, taktika: string, flags: Record<string, boolean> = {}): Vysledek {
  const klic = JSON.stringify([id, seed, taktika, flags])
  let v = hotove.get(klic)
  if (!v) {
    const { scenario } = DEJSTVI4.find(b => b.scenario.id === id)!
    hotove.set(klic, v = odehraj(scenario, seed, TAKTIKY[id.slice(-2)][taktika], flags))
  }
  return v
}
const DLOUHE = !!process.env.DLOUHE

for (const b of DEJSTVI4) {
  const cislo = b.scenario.id.slice(-2)
  // druhé řešení se u misí s volbou hraje v opačné větvi, ať jsou ověřené obě
  const flagy: Record<string, boolean> = cislo === '20' ? { 'choice:m20:posvem': true }
    : cislo === '23' ? { 'choice:m23:varovat': true } : {}
  describe(`${b.scenario.id} ${b.scenario.title}`, () => {
    const taktiky = Object.entries(TAKTIKY[cislo])

    it('má aspoň dvě použitelná řešení, obě vyhrají', () => {
      expect(taktiky.length).toBeGreaterThanOrEqual(2)
      for (const seed of DLOUHE ? [b.scenario.seed, 1, 2] : [b.scenario.seed]) {
        const v = bitva(b.scenario.id, seed, taktiky[0][0])
        expect(v.outcome, `seed ${seed} t=${v.t} ztráty ${v.ztraty.join(', ')}`).toBe('win')
        expect(v.t).toBeGreaterThan(1_800)
      }
      const druha = bitva(b.scenario.id, b.scenario.seed, taktiky[1][0], flagy)
      expect(druha.outcome, `${taktiky[1][0]} t=${druha.t}`).toBe('win')
    }, 240_000)

    it('nečinný hráč nevyhraje', () => {
      expect(odehraj(b.scenario, b.scenario.seed).outcome).not.toBe('win')
    }, 120_000)
  })
}

describe('dějství IV: rozhodnutí a zvraty', () => {
  const mise = (n: number) => DEJSTVI4.find(b => b.scenario.id === `mission${n}`)!.scenario
  const hraj = (n: number, taktika: string, flags = {}) =>
    bitva(`mission${n}`, mise(n).seed, taktika, flags).state.flags

  it('mise 17: rozdělená eskadra zachrání trajekt, držení stanice ne', () => {
    expect(hraj(17, 'rozdělit')['trajekt-ztracen']).toBeUndefined()
    expect(hraj(17, 'držet')['trajekt-ztracen']).toBe(true)
  }, 120_000)

  it('mise 20: volba mění, kdo lodím velí na začátku', () => {
    const doktriny = (flags = {}) => odehraj(mise(20), 1, () => {}, flags, 5).state.ships
      .filter(s => s.id >= 9201 && s.id <= 9204).map(s => [s.doctrine, s.formation?.kind])
    expect(doktriny()).toEqual(Array(4).fill(['player', 'wall']))
    expect(doktriny({ 'choice:m20:posvem': true })).toEqual(Array(4).fill(['hunter', undefined]))
  })

  it('mise 21: Stálice splní zadní voj a Queipo zastaví palbu', () => {
    const f = hraj(21, 'zadní voj')
    expect(f['voj-splnen']).toBe(true)
    expect(f.klid).toBe(true)
  }, 120_000)

  it('mise 22: předčasný signál přivolá celou smečku, včasný ne', () => {
    expect(hraj(22, 'brzy').smecka).toBe(true)
    const f = hraj(22, 'počkat u relé')
    expect(f.hluboko).toBe(true)
    expect(f.smecka).toBeUndefined()
  }, 120_000)

  it('mise 23: posily přiletí jen po varování', () => {
    expect(hraj(23, 'jedna vlna')['posily-tu']).toBeUndefined()
    expect(hraj(23, 'jedna vlna', { 'choice:m23:varovat': true })['posily-tu']).toBe(true)
  }, 120_000)
})
