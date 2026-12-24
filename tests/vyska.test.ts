import { describe, expect, it } from 'vitest'
import { buildSkirmish } from '../src/data/skirmish'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { attackAspect, roofBlocks } from '../src/sim/defense'
import { estimatePenetration } from '../src/sim/estimate'
import { coverBetween } from '../src/sim/teren'
import { fireEnergy } from '../src/sim/weapons'
import { dist } from '../src/sim/vec'
import type { SimState, Vec2 } from '../src/sim/types'

const souboj = (cil: Vec2): SimState => {
  const s = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: 3e6, seed: 7 }))
  const [a, b] = s.ships
  a.pos = { x: 0, y: 0 }; a.vel = { x: 0, y: 0 }; a.heading = 0
  b.pos = cil; b.vel = { x: 0, y: 0 }; b.heading = Math.PI / 2; b.doctrine = 'buoy'
  s.events = []
  return s
}
const bez = (s: SimState): string => JSON.stringify([s.ships.map(x => [x.pos, x.vel, x.pitch]), s.missiles])

describe('výška v bitvě', () => {
  it('rovinná bitva výšku nikdy nedostane', () => {
    const s = souboj({ x: 3e6, y: 0 })
    s.ships[1].doctrine = 'hunter'
    sim.applyOrder(s, { kind: 'intercept', shipId: s.ships[0].id, targetId: s.ships[1].id })
    for (let i = 0; i < 2000; i++) sim.tick(s, SIM_DT)
    expect(bez(s)).not.toContain('"z"')
    expect(s.ships[0].pitch).toBeUndefined()
  })

  it('kurz na bod ve výšce loď zvedne a dorovná', () => {
    const s = souboj({ x: 90e6, y: 0 })
    const dest = { x: 1e6, y: 0, z: 1.5e6 }
    sim.applyOrder(s, { kind: 'setCourse', shipId: s.ships[0].id, dest, arriveAtRest: true })
    let nej = Infinity
    for (let i = 0; i < 8000; i++) { sim.tick(s, SIM_DT); nej = Math.min(nej, dist(s.ships[0].pos, dest)) }
    expect(nej).toBeLessThan(5_000)
    expect(s.ships[0].pos.z).toBeGreaterThan(1.4e6)
  })

  it('svislý výstup nezruší kurz přídě a neskončí na NaN', () => {
    const s = souboj({ x: 90e6, y: 0 })
    s.ships[0].heading = 1
    sim.applyOrder(s, { kind: 'setCourse', shipId: s.ships[0].id, dest: { x: 0, y: 0, z: 2e6 }, arriveAtRest: false })
    for (let i = 0; i < 1000; i++) sim.tick(s, SIM_DT)
    expect(s.ships[0].heading).toBe(1)
    expect(s.ships[0].pos.z).toBeGreaterThan(1e4)
    expect(JSON.stringify(s)).not.toContain('null,"y"')
  })

  it('nálet shora drží rozkaz a míří nad cíl', () => {
    const s = souboj({ x: 4e6, y: 0 })
    sim.applyOrder(s, { kind: 'intercept', shipId: s.ships[0].id, targetId: s.ships[1].id, dz: 1e6 })
    expect(s.ships[0].nav).toMatchObject({ kind: 'intercept', dz: 1e6 })
    for (let i = 0; i < 1500; i++) sim.tick(s, SIM_DT)
    expect(s.ships[0].pos.z).toBeGreaterThan(1e4)
  })

  it('nálet nabere výšku i proti blízkému cíli, který letí proti nám', () => {
    const s = souboj({ x: 5e6, y: 0 })
    s.ships[1].vel = { x: -6300, y: 0 }
    sim.applyOrder(s, { kind: 'intercept', shipId: s.ships[0].id, targetId: s.ships[1].id, dz: Math.tan(0.5) * 5e6 })
    for (let i = 0; i < 900 / SIM_DT; i++) sim.tick(s, SIM_DT)
    expect(s.ships[0].pos.z).toBeGreaterThan(600_000)
  })

  it('po zničení cíle náletu loď přestane stoupat', () => {
    const s = souboj({ x: 20e6, y: 0 })
    sim.applyOrder(s, { kind: 'intercept', shipId: s.ships[0].id, targetId: s.ships[1].id, dz: 3e6 })
    for (let i = 0; i < 1200; i++) sim.tick(s, SIM_DT)
    expect(s.ships[0].vel.z).toBeGreaterThan(150)
    s.ships[0].nav = { kind: 'intercept', targetId: 999, dz: 3e6 } // zničení by ukončilo bitvu
    for (let i = 0; i < 4000; i++) sim.tick(s, SIM_DT)
    expect(Math.abs(s.ships[0].vel.z ?? 0)).toBeLessThan(25)
  })

  it('klín kryje shora i zdola, ale jen strmě', () => {
    const s = souboj({ x: 0, y: 0, z: 3e6 })
    expect(roofBlocks(s.ships[0], s.ships[1].pos)).toBe(true)
    expect(roofBlocks(s.ships[1], s.ships[0].pos)).toBe(true)
    expect(roofBlocks(s.ships[0], { x: 0, y: 3e6, z: 2e6 })).toBe(false)
    expect(roofBlocks(s.ships[0], { x: 0, y: 3e6 })).toBe(false)
  })

  it('odvalená loď je shora obnažená', () => {
    const s = souboj({ x: 0, y: 0, z: 3e6 })
    s.ships[0].rolledTo = 0
    expect(roofBlocks(s.ships[0], s.ships[1].pos)).toBe(false)
    expect(['port', 'stbd']).toContain(attackAspect(s.ships[0], s.ships[1].pos))
  })

  it('aspekt ve výšce navazuje na rovinný', () => {
    const s = souboj({ x: 3e6, y: 0 })
    for (const z of [1, 1e5]) {
      expect(attackAspect(s.ships[0], { x: 3e6, y: 0, z })).toBe('throat')
      expect(attackAspect(s.ships[0], { x: -3e6, y: 0, z })).toBe('kilt')
      expect(attackAspect(s.ships[0], { x: 0, y: 3e6, z })).toBe('port')
      expect(attackAspect(s.ships[0], { x: 0, y: -3e6, z })).toBe('stbd')
    }
  })

  it('energetická baterie na cíl nad palubou nevystřelí a odhad salvy s klínem počítá', () => {
    const s = souboj({ x: 0, y: 0, z: 2e5 })
    fireEnergy(s, s.ships[0], s.ships[1])
    expect(s.ships[0].energyCooldown).toBe(0)
    expect(s.events.some(e => e.kind === 'energyHit')).toBe(false)
    const strme = estimatePenetration(s, s.ships[0], s.ships[1], 8, 1).through
    s.ships[1].pos = { x: 0, y: 2e5 }
    expect(estimatePenetration(s, s.ships[0], s.ships[1], 8, 1).through).toBeGreaterThan(strme * 2)
  })

  it('AUTO palba nestřílí do klínu a po srovnání výšky začne', () => {
    const s = souboj({ x: 0, y: 1e5, z: 2e6 })
    const [a, b] = s.ships
    a.activeSensors = true
    sim.applyOrder(s, { kind: 'setFireControl', shipId: a.id, fc: { mode: 'auto', targetId: b.id, salvoSize: 8 } })
    for (let i = 0; i < 60; i++) sim.tick(s, SIM_DT)
    expect(s.missiles.filter(m => m.shooterId === a.id)).toHaveLength(0)
    b.pos = { x: 0, y: 2e6 }
    for (let i = 0; i < 60; i++) sim.tick(s, SIM_DT)
    expect(s.missiles.filter(m => m.shooterId === a.id).length).toBeGreaterThan(0)
  })

  it('pole asteroidů jde přeletět', () => {
    const pole = [{ kind: 'asteroids', center: { x: 0, y: 0 }, radius: 1e6 }] as never
    expect(coverBetween(pole, { x: -5e6, y: 0 }, { x: 5e6, y: 0 })).toBe('behind')
    expect(coverBetween(pole, { x: -5e6, y: 0, z: 3e6 }, { x: 5e6, y: 0, z: 3e6 })).toBeNull()
  })
})

describe('kurz s výškou', () => {
  it.each([[8e6, 0, 1e6], [20e6, 3000, 2e6], [30e6, 6000, -1.5e6], [15e6, 1000, 3e6]])(
    'výšku nepřestřelí a drží ji i za bodem kurzu (%d, %d, %d)', (x, v, z) => {
      const s = souboj({ x: 0, y: 400e6 })
      const l = s.ships[0]
      l.vel = { x: v, y: 0 }
      sim.applyOrder(s, { kind: 'setCourse', shipId: l.id, dest: { x, y: 0, z }, arriveAtRest: false })
      let nej = 0
      let proletel = -1
      for (let i = 0; i < 9000 && (proletel < 0 || i < proletel + 600); i++) {
        sim.tick(s, SIM_DT)
        nej = Math.max(nej, (l.pos.z ?? 0) * Math.sign(z))
        if (proletel < 0 && l.pos.x > x) proletel = i
      }
      expect(proletel).toBeGreaterThan(0)
      expect(nej).toBeLessThan(Math.abs(z) * 1.15)
      expect(Math.abs(l.vel.z ?? 0)).toBeLessThan(400) // bez srovnání 550–1640
      expect(Math.abs((l.pos.z ?? 0) - z)).toBeLessThan(Math.abs(z) * 0.2)
    })
})
