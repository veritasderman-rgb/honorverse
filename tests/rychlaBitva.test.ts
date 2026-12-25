import { describe, expect, it } from 'vitest'
import { FLOTILY, rychlaBitva } from '../src/bitva/nahodna'
import { dohraj } from '../src/bitva/rychle'
import { STYL } from '../src/bitva/souper'
import { postavBitvu } from '../src/bitva/svet'
import { rozdil, souhrn } from '../src/ui/bitva/rychlaBitva'

const vyhra = (seed: number, vel: number, f: number, velitel: boolean): boolean =>
  dohraj(postavBitvu(rychlaBitva(seed, vel, f)), velitel ? { um: 1, sum: 0 } : STYL.kapitani, STYL.bezny, velitel).vysledek!.vitez === 'my'

describe('rychlá bitva', () => {
  it('na výběru flotily záleží a žádná volba nevyhrává vždycky', () => {
    for (const vel of [1, 2]) {
      const v = Array.from({ length: 12 }, (_, i) => FLOTILY[vel].map((_, f) => vyhra(1000 + i * 13, vel, f, false)))
      expect(v.filter(r => r.some(x => x) && !r.every(x => x)).length, `velikost ${vel}`).toBeGreaterThanOrEqual(4)
      for (let f = 0; f < 3; f++) expect(v.filter(r => r[f]).length, `flotila ${f}`).toBeLessThan(12)
    }
  })
  it('stejné číslo dá stejného nepřítele bez ohledu na vybranou flotilu', () => {
    expect(rychlaBitva(77, 1, 0).oni).toEqual(rychlaBitva(77, 1, 2).oni)
    expect(rychlaBitva(77, 1, 0).my).not.toEqual(rychlaBitva(77, 1, 2).my)
  })
  it('srovnání s kapitány', () => {
    const a = souhrn(dohraj(postavBitvu(rychlaBitva(5, 1, 1))))
    expect(a.nasich).toBe(FLOTILY[1][1].length)
    const s = { vyhra: true, ztraty: 0, nasich: 2, vyrazeno: 2, jejich: 2 }
    expect(rozdil(s, { ...s, vyhra: false })).toBe('plus')
    expect(rozdil({ ...s, vyhra: false }, s)).toBe('minus')
    expect(rozdil(s, { ...s, ztraty: 1 })).toBe('lip')
    expect(rozdil(s, s)).toBe('stejne')
  })
})
