/** Rychlá přepona a porovnání vzdálenosti musí dávat totéž co Math.hypot. */
import { describe, expect, it } from 'vitest'
import { rand } from '../src/sim/rng'
import { hypot2, within } from '../src/sim/vec'

describe('vec', () => {
  it('hypot2 je bit po bitu Math.hypot', () => {
    const rng = { s: 7 } as unknown as Parameters<typeof rand>[0]
    const cislo = (): number => (rand(rng) - 0.5) * 10 ** (rand(rng) * 14 - 4)
    let rozdily = 0
    for (let i = 0; i < 100_000; i++) {
      const x = cislo(), y = cislo()
      if (!Object.is(hypot2(x, y), Math.hypot(x, y))) rozdily++
    }
    expect(rozdily).toBe(0)
    for (const [x, y] of [[0, 0], [-0, 0], [Infinity, NaN], [NaN, 1], [1e308, 1e308], [5e-324, 0]]) {
      expect(hypot2(x, y)).toBe(Math.hypot(x, y))
    }
  })
  it('within je ostré porovnání vzdálenosti', () => {
    const o = { x: 0, y: 0 }
    expect(within(o, { x: 3, y: 4 }, 5)).toBe(false)
    expect(within(o, { x: 3, y: 4 }, 5.001)).toBe(true)
    expect(within(o, { x: -6, y: 0 }, 5)).toBe(false)
  })
})
