import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { sim } from '../src/sim/engine'

describe('energetická palba na neutrální loď (mise 30)', () => {
  const priprav = (vzdalenost: number) => {
    const s = sim.create(SCENARIOS.mission30)
    const my = s.ships.find(x => x.side === 'player')!
    const cil = s.ships.find(x => x.inspect && x.side === 'neutral')!
    cil.pos = { x: my.pos.x, y: my.pos.y + vzdalenost }
    sim.applyOrder(s, { kind: 'fireEnergy', shipId: my.id, targetId: cil.id })
    return s
  }
  it('mimo dosah se nevystřelí a mise běží dál', () => {
    const s = priprav(5_000_000)
    expect(s.outcome).toBe('running')
    expect(s.flags['fired-on-neutral']).toBeUndefined()
  })
  it('skutečný výstřel misi prohraje', () => {
    expect(priprav(100_000).outcome).toBe('lose')
  })
})
