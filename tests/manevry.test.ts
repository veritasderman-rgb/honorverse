import { describe, expect, it } from 'vitest'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { crossingState } from '../src/sim/manevry'
import { coverBetween } from '../src/sim/teren'
import { aplikujPostoj, POSTOJE } from '../src/sim/postoj'
import { crossingBonus } from '../src/sim/score'
import { collectAIOrders } from '../src/sim/ai'
import { isValidSimState } from '../src/sim/saveGuard'
import { CombatStatsTracker } from '../src/ui/combatStats'
import { TEXTY } from '../src/ui/texty/manevry'
import { SCENARIOS } from '../src/data/missions'
import type { Personality, Scenario, SimEvent, SimState } from '../src/sim/types'

type Spec = Scenario['ships'][number]
const ship = (over: Partial<Spec> & Pick<Spec, 'side' | 'name'>): Spec => ({
  classId: 'ca-bastion', pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, ...over,
})
const scen = (ships: Spec[], extra: Partial<Scenario> = {}): Scenario => ({
  id: 'mission01', title: 't', briefing: '', seed: 7, ships, objectives: [], triggers: [], ...extra,
})
const run = (st: SimState, seconds: number): SimEvent[] => {
  const out: SimEvent[] = []
  for (let i = 0; i < seconds / SIM_DT; i++) { sim.tick(st, SIM_DT); out.push(...st.events.splice(0)) }
  return out
}

describe('křižování T', () => {
  // vlastní loď na severu míří na východ, cíl pod ní míří vzhůru na ni
  const ships = (): Spec[] => [
    ship({ side: 'player', name: 'ANS A', pos: { x: 0, y: 3e6 }, heading: 0 }),
    ship({ side: 'enemy', name: 'IDS B', classId: 'ca-burgos', pos: { x: 0, y: 0 }, heading: Math.PI / 2, doctrine: 'freighter', activeSensors: false }),
  ]
  it('pozná, kdo komu křižuje; čelní střet nikdo', () => {
    const [a, b] = sim.create(scen(ships())).ships
    expect(crossingState(a, b)).toBe('we')
    expect(crossingState(b, a)).toBe('they')
    expect(crossingState({ pos: a.pos, heading: -Math.PI / 2 }, b)).toBeNull()
  })
  const lock = (rules?: Scenario['rules']) => {
    const st = sim.create(scen(ships(), { rules }))
    sim.applyOrder(st, { kind: 'launchSalvo', shipId: 1, targetId: 2, count: 1, mode: 0 })
    return st.missiles[0].lock
  }
  it('s pravidlem má salva do hrdla o kus lepší zámek', () => {
    expect(lock({ crossingT: true }) - lock()).toBeCloseTo(0.05)
  })
  it('hláška jen s pravidlem a jen jednou', () => {
    const on = sim.create(scen(ships(), { rules: { crossingT: true } }))
    expect(run(on, 20).filter(e => e.kind === 'message' && /Křižujeme/.test(e.text))).toHaveLength(1)
    const off = sim.create(scen(ships()))
    expect(run(off, 20).some(e => /Křižujeme/.test(e.text))).toBe(false)
  })
  it('statistika počítá hrdlo a záď pro obě strany', () => {
    const tr = new CombatStatsTracker()
    tr.count({ t: 0, kind: 'missileHit', text: '', side: 'player', aspect: 'throat' })
    tr.count({ t: 0, kind: 'missileHit', text: '', side: 'enemy', aspect: 'kilt' })
    tr.count({ t: 0, kind: 'energyHit', text: '', side: 'enemy', aspect: 'kilt' })
    expect(tr.report).toMatchObject({ ourThroat: 1, ourKilt: 1, incKilt: 1, incThroat: 0 })
    expect(crossingBonus(3)).toBe(60)
    expect(crossingBonus(1000)).toBe(400)
  })
})

describe('asteroidové pole', () => {
  const decor = [{ kind: 'asteroids' as const, center: { x: 10e6, y: 0 }, radius: 3e6 }]
  const make = (x: number, rules = true) => sim.create(scen([
    ship({ side: 'player', name: 'ANS A' }),
    ship({ side: 'enemy', name: 'IDS B', pos: { x, y: 0 }, doctrine: 'freighter' }),
  ], { decor, rules: rules ? { asteroidCover: true } : undefined }))
  it('geometrie: v poli, za polem, čisto', () => {
    expect(coverBetween(decor, { x: 0, y: 0 }, { x: 10e6, y: 0 })).toBe('inside')
    expect(coverBetween(decor, { x: 0, y: 0 }, { x: 20e6, y: 0 })).toBe('behind')
    expect(coverBetween(decor, { x: 0, y: 0 }, { x: 0, y: 20e6 })).toBeNull()
  })
  it('cíl v poli je vidět až zblízka, za polem je zastíněný', () => {
    expect(make(11e6).contacts.player).toHaveLength(0)
    expect(make(11e6, false).contacts.player).toHaveLength(1)
    expect(make(20e6).contacts.player[0]).toMatchObject({ cover: 'behind' })
    expect(make(20e6, false).contacts.player[0].cover).toBeUndefined()
  })
  it('plný tah v poli poškozuje, pomalá loď ne, pole ji nezničí', () => {
    const at = (throttle: number) => {
      const st = sim.create(scen([ship({ side: 'player', name: 'ANS A', pos: { x: 10e6, y: 0 }, throttle })],
        { decor, rules: { asteroidCover: true } }))
      const ev = run(st, 2000)
      expect(isValidSimState(st)).toBe(true)
      return ev.filter(e => e.kind === 'subsystemHit').length
    }
    expect(at(1)).toBeGreaterThan(0)
    expect(at(0.5)).toBe(0)
  })
})

describe('povahy velitelů', () => {
  const orders = (personality: Personality | undefined, d: number, over: Partial<Spec> = {}) => {
    const st = sim.create(scen([
      ship({ side: 'player', name: 'ANS A' }),
      ship({ side: 'enemy', name: 'IDS B', classId: 'ca-burgos', pos: { x: d, y: 0 }, doctrine: 'hunter', personality, ...over }),
    ]))
    return collectAIOrders(st)
  }
  const kinds = (o: ReturnType<typeof orders>) => o.map(x => x.kind)
  it('opatrný zblízka couvá s nižším tahem', () => {
    const o = orders('cautious', 2e6)
    expect(kinds(o)).toContain('setCourse')
    expect(kinds(o)).not.toContain('intercept')
    expect(o.find(x => x.kind === 'setThrottle')).toMatchObject({ throttle: 0.6 })
  })
  it('útočný jede naplno', () => {
    expect(orders('aggressive', 9e6).find(x => x.kind === 'setThrottle')).toMatchObject({ throttle: 1 })
  })
  it('marnotratník pálí i zdálky', () => {
    expect(kinds(orders(undefined, 13e6))).not.toContain('launchSalvo')
    expect(kinds(orders('spammer', 13e6))).toContain('launchSalvo')
  })
  it('lstivý šetří poslední půlku zásobníku', () => {
    expect(kinds(orders(undefined, 6e6, { missiles: 100 }))).toContain('launchSalvo')
    expect(kinds(orders('cunning', 6e6, { missiles: 100 }))).not.toContain('launchSalvo')
    expect(orders('cunning', 2e6).find(x => x.kind === 'launchSalvo')).toMatchObject({ escortJammer: true })
  })
})

describe('postoj flotily', () => {
  const base = SCENARIOS.mission01
  const mine = (s: Scenario) => s.ships.find(x => x.side === 'player')!
  it('výchozí je klon beze změny, originál se nemění', () => {
    const copy = JSON.stringify(base)
    for (const p of POSTOJE) {
      const out = aplikujPostoj(base, p)
      expect(out).not.toBe(base)
      if (p === 'vychozi') expect(out).toEqual(base)
      expect(isValidSimState(sim.create(out))).toBe(true)
    }
    expect(JSON.stringify(base)).toBe(copy)
  })
  it('postoje nastaví tah, senzory, klín a doktrínu jen hráčovým lodím', () => {
    expect(mine(aplikujPostoj(base, 'utocny'))).toMatchObject({ throttle: 1, activeSensors: true, fireControl: { mode: 'nearest' } })
    expect(mine(aplikujPostoj(base, 'obranny'))).toMatchObject({ throttle: 0.4, repairFocus: 'defense', fireControl: { mode: 'hold' } })
    expect(mine(aplikujPostoj(base, 'skryty'))).toMatchObject({ wedgeOn: false, activeSensors: false })
    const enemy = (s: Scenario) => s.ships.filter(x => x.side !== 'player')
    expect(enemy(aplikujPostoj(base, 'utocny'))).toEqual(enemy(base))
  })
  it('všechny klíče postojů mají texty bez pomlček', () => {
    for (const p of POSTOJE) {
      expect(TEXTY[`manevry.postoj.${p}`]).toBeDefined()
      expect(TEXTY[`manevry.postoj.${p}.popis`]).toBeDefined()
    }
    for (const v of Object.values(TEXTY)) expect(v.cs + v.en).not.toContain('—')
  })
})
