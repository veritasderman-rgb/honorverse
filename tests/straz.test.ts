import { describe, expect, it } from 'vitest'
import { buildSkirmish } from '../src/data/skirmish'
import { SIM_DT } from '../src/sim/constants'
import { sim } from '../src/sim/engine'
import { STRAZ } from '../src/sim/straz'
import type { SimState } from '../src/sim/types'

const bitva = (): SimState => sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 2 }, rangeKm: 6e6, seed: 3, povaha: 'aggressive' }))

describe('stráž na klíně', () => {
  it('před velkou salvou se loď odvalí, pak se vrátí', () => {
    const s = bitva(), l = s.ships.find(x => x.side === 'player')!
    sim.applyOrder(s, { kind: 'setStraz', shipId: l.id, on: true })
    let zmen = 0, minule = false
    for (let i = 0; i < 6000 && s.outcome === 'running'; i++) {
      sim.tick(s, SIM_DT)
      const ted = l.rolledTo !== null
      if (ted && !minule) expect(s.missiles.filter(m => m.targetId === l.id).length).toBeGreaterThanOrEqual(STRAZ.raket)
      if (ted !== minule) zmen++
      minule = ted
    }
    expect(zmen).toBeGreaterThan(2)
  })
  it('bez rozkazu se loď sama neodvalí a vlastní odval stráž zruší', () => {
    const s = bitva(), l = s.ships.find(x => x.side === 'player')!
    for (let i = 0; i < 3000 && s.outcome === 'running'; i++) { sim.tick(s, SIM_DT); expect(l.rolledTo).toBeNull() }
    sim.applyOrder(s, { kind: 'setStraz', shipId: l.id, on: true })
    sim.applyOrder(s, { kind: 'roll', shipId: l.id, towards: null })
    expect(l.straz).toBeUndefined()
  })
})
