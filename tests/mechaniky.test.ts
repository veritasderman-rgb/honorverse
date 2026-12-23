import { describe, expect, it } from 'vitest'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { isValidSimState } from '../src/sim/saveGuard'
import { SCENARIOS } from '../src/data/missions'
import { holdRows, holdStatus, ZONE_ONLY } from '../src/sim/mechaniky'
import type { HoldState, Scenario, SimEvent, SimState } from '../src/sim/types'

type Spec = Scenario['ships'][number]
const ship = (over: Partial<Spec> & Pick<Spec, 'side' | 'name'>): Spec => ({
  classId: 'ca-bastion', pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, ...over,
})
const scen = (ships: Spec[], triggers: Scenario['triggers'] = []): Scenario => ({
  id: 'mission01', title: 't', briefing: '', seed: 7, ships, objectives: [], triggers,
})
const run = (st: SimState, seconds: number): SimEvent[] => {
  const out: SimEvent[] = []
  for (let i = 0; i < seconds / SIM_DT; i++) {
    sim.tick(st, SIM_DT)
    out.push(...st.events.splice(0))
  }
  return out
}
const own = (over: Partial<Spec> = {}): Spec => ship({ side: 'player', name: 'ANS Test', ...over })

describe('vraky s falešnou odezvou', () => {
  const make = () => sim.create(scen([
    own(),
    ship({
      side: 'neutral', name: 'Trosky', pos: { x: 12_000_000, y: 0 }, doctrine: 'wreck',
      echo: { classId: 'ca-burgos' },
    }),
  ]))
  it('z dálky vypadá jako válečná loď, zblízka se prozradí', () => {
    const st = make()
    expect(st.ships[1].wedgeOn).toBe(false)
    expect(st.contacts.player[0]).toMatchObject({ shipId: 2, classGuess: 'ca-burgos', idQuality: 1 })
    expect(st.flags['echo:2']).toBeUndefined()
    st.ships[0].pos = { x: 11_000_000, y: 0 }
    const ev = run(st, 10)
    expect(st.flags['echo:2']).toBe(true)
    expect(st.contacts.player[0]).toMatchObject({ classGuess: 'ca-bastion', echo: 'revealed' })
    expect(ev.some(e => e.kind === 'contactClassified')).toBe(true)
    expect(isValidSimState(st)).toBe(true)
  })
})

describe('studený klín', () => {
  it('náběh trvá N sekund, rozkaz ho neurychlí a boční štíty nejsou', () => {
    const st = sim.create(scen([own({ wedgeSpinUp: 30 })]))
    sim.applyOrder(st, { kind: 'setWedge', shipId: 1, on: true })
    expect(st.ships[0].wedgeOn).toBe(false)
    run(st, 29)
    expect(st.ships[0].wedgeOn).toBe(false)
    run(st, 2)
    expect(st.ships[0].wedgeOn).toBe(true)
    expect(st.flags['wedge-ready:1']).toBe(true)
  })
})

describe('posily hyperskokem', () => {
  it('nejdřív výstraha, po prodlevě lodě a flag', () => {
    const st = sim.create(scen([own()], [{
      id: 'posily', once: true, conditions: [{ kind: 'time', t: 5 }],
      actions: [{
        kind: 'hyperArrival', delay: 20, flag: 'tu',
        ships: [ship({ side: 'enemy', name: 'IDS Posila', pos: { x: 3e7, y: 0 }, id: 9001 })],
      }],
    }]))
    const ev = run(st, 8)
    expect(ev.some(e => e.kind === 'message' && e.pos?.x === 3e7)).toBe(true)
    expect(st.ships).toHaveLength(1)
    expect(isValidSimState(st)).toBe(true)
    run(st, 20)
    expect(st.ships.map(s => s.id)).toEqual([1, 9001])
    expect(st.flags.tu).toBe(true)
  })
})

describe('miny', () => {
  const make = (x: number) => sim.create(scen([
    own({ pos: { x, y: 0 } }),
    ship({ classId: 'probe', side: 'enemy', name: 'Mina', mine: { range: 2e6, missiles: 12 }, doctrine: 'mine' }),
  ]))
  it('pasivy ji vidí až zblízka, aktivní senzory zdálky', () => {
    const st = make(3_000_000)
    expect(st.contacts.player).toHaveLength(0)
    sim.applyOrder(st, { kind: 'setActiveSensors', shipId: 1, on: true })
    run(st, 10)
    expect(st.contacts.player[0]).toMatchObject({ mine: true })
  })
  it('v dosahu odpálí jednou a zmizí, do ztrát se nepočítá', () => {
    const st = make(1_900_000)
    const ev = run(st, 2)
    expect(ev.filter(e => e.kind === 'launch').map(e => e.count)).toEqual([12])
    expect(st.ships[1].destroyed).toBe(true)
    expect(st.flags['mine-fired:2']).toBe(true)
    expect(ev.some(e => e.kind === 'shipDestroyed')).toBe(false)
  })
  it('jde odstřelit z dálky', () => {
    const st = make(3_500_000)
    sim.applyOrder(st, { kind: 'setActiveSensors', shipId: 1, on: true })
    run(st, 10)
    sim.applyOrder(st, { kind: 'launchSalvo', shipId: 1, targetId: 2, count: 8, mode: 'auto' })
    run(st, 200)
    expect(st.ships[1].destroyed).toBe(true)
    expect(st.flags['mine-fired:2']).toBeUndefined()
  })
})

describe('drž pozici', () => {
  const make = () => sim.create(scen(
    [own({ pos: { x: 5e6, y: 0 } })],
    [{
      id: 'vysadek', once: true,
      conditions: [{ kind: 'holdZone', shipId: 1, center: { x: 0, y: 0 }, distance: 1e6, t: 30 }],
      actions: [{ kind: 'setFlag', flag: 'hotovo' }],
    }],
  ))
  it('sčítá jen v kruhu, opuštění nuluje, UI vidí průběh', () => {
    const st = make()
    run(st, 40)
    expect(st.holds!['vysadek:0']).toMatchObject({ elapsed: 0, inside: false, need: 30 })
    st.ships[0].pos = { x: 0, y: 0 }
    run(st, 20)
    expect(st.holds!['vysadek:0'].elapsed).toBeGreaterThan(15)
    expect(isValidSimState(st)).toBe(true)
    st.ships[0].pos = { x: 5e6, y: 0 }
    run(st, 2)
    expect(st.holds!['vysadek:0'].elapsed).toBe(0)
    st.ships[0].pos = { x: 0, y: 0 }
    run(st, 40)
    expect(st.flags.hotovo).toBe(true)
  })
})

describe('kontrola neutrálů', () => {
  const make = (reply: 'comply' | 'run') => sim.create(scen([
    own(),
    ship({
      classId: 'merch-freighter', side: 'neutral', name: 'Kupec', pos: { x: 1.5e6, y: 0 },
      doctrine: 'freighter', inspect: { reply },
    }),
  ]))
  it('skutečný neutrál zastaví', () => {
    const st = make('comply')
    sim.applyOrder(st, { kind: 'demandSurrender', shipId: 1, targetId: 2 })
    run(st, 15)
    expect(st.flags['halted:2']).toBe(true)
    expect(st.ships[1].side).toBe('neutral')
  })
  it('běžec odmítne a stane se nepřítelem', () => {
    const st = make('run')
    sim.applyOrder(st, { kind: 'demandSurrender', shipId: 1, targetId: 2 })
    run(st, 15)
    expect(st.ships[1]).toMatchObject({ side: 'enemy', doctrine: 'hunter' })
    expect(st.flags['running:2']).toBe(true)
  })
  it('palba do skutečného neutrála = porážka', () => {
    const st = make('comply')
    sim.applyOrder(st, { kind: 'launchSalvo', shipId: 1, targetId: 2, count: 4, mode: 'auto' })
    run(st, 2)
    expect(st.outcome).toBe('lose')
    expect(st.flags['fired-on-neutral']).toBe(true)
  })
})

describe('spojenec s horší elektronikou', () => {
  it('vlastní missileQuality sníží zámek salvy', () => {
    const st = sim.create(scen([
      own(), own({ name: 'KS Claymore', missileQuality: 0.9, pos: { x: 0, y: 1e5 } }),
      ship({ side: 'enemy', name: 'IDS Cil', pos: { x: 3e6, y: 0 } }),
    ]))
    for (const id of [1, 2]) sim.applyOrder(st, { kind: 'launchSalvo', shipId: id, targetId: 3, count: 1, mode: 0 })
    const [a, b] = st.missiles
    expect(b.lock).toBeLessThan(a.lock)
  })
})

describe('staré stavy', () => {
  it('stav mise bez nových polí projde a nová pole v něm nevznikají', () => {
    const st = sim.create(SCENARIOS.mission01)
    run(st, 30)
    expect(isValidSimState(st)).toBe(true)
    for (const k of ['holds', 'pendingArrivals']) expect(k in st).toBe(false)
    for (const k of ['echo', 'mine', 'inspect', 'wedgeSpinUp', 'missileQuality']) {
      expect(st.ships.some(s => k in s)).toBe(false)
    }
  })
})

describe('průběh „drž pozici“ slovy', () => {
  const hold = (over: Partial<HoldState> = {}): HoldState => ({
    shipId: null, center: { x: 0, y: 0 }, radius: 900_000, need: 240, elapsed: 0, inside: false, lastT: 0,
    label: 'Kontrola', ...over,
  })
  const state = (holds: Record<string, HoldState>): SimState => ({
    holds, contacts: { player: [{ shipId: 4, idQuality: 2 }], enemy: [] },
    ships: [{ id: 4, name: 'Santa Rita', side: 'neutral', destroyed: false, pos: { x: 0, y: 0 } }],
  }) as unknown as SimState

  it('procenta a zbývající čas', () => {
    expect(holdStatus(hold({ elapsed: 60 }))).toBe('25 % · zbývá 3:00')
    expect(holdStatus(hold({ need: 45, elapsed: 18 }))).toBe('40 % · zbývá 27 s')
  })
  it('kruh bez odpočtu nic nepočítá', () => {
    expect(holdStatus(hold({ need: 1 }))).toBe('')
    expect(holdStatus(hold({ need: ZONE_ONLY }))).toBe('')
  })
  it('jediný kruh je v panelu i zvenku', () => {
    expect(holdRows(state({ 'a:0': hold() }))).toEqual([{ text: 'Kontrola · 0 % · zbývá 4:00 · mimo kruh', inside: false }])
  })
  it('z víc stejných kruhů jen rozběhnutý, se jménem lodi', () => {
    const rows = holdRows(state({
      'a:0': hold({ elapsed: 120, inside: true }),
      'b:0': hold({ center: { x: 9e6, y: 0 } }),
    }))
    expect(rows).toEqual([{ text: 'Kontrola Santa Rita · 50 % · zbývá 2:00', inside: true }])
  })
})
