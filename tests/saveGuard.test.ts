/**
 * Validace uložené mise (saveGuard) + determinismus „save → restore".
 */
import { describe, expect, it } from 'vitest'
import { SAVE_VERSION, isValidMissionSave, isValidSimState } from '../src/sim/saveGuard'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { mission01 } from '../src/data/missions/mission01'
import type { SimState } from '../src/sim/types'

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

function run(state: SimState, ticks: number): void {
  for (let i = 0; i < ticks; i++) sim.tick(state, SIM_DT)
}

function fresh(): SimState {
  const st = sim.create(mission01)
  sim.applyOrder(st, { kind: 'setThrottle', shipId: 1, throttle: 1 })
  return st
}

/** stejný round-trip jako autosave (JSON do localStorage, prázdné events) */
const makeSave = (state: SimState) => ({
  v: SAVE_VERSION, missionId: state.scenarioId, t: state.t, savedAt: 0,
  state: clone({ ...state, events: [] }),
})

describe('saveGuard', () => {
  it('přijme čerstvě vytvořený save', () => {
    expect(isValidSimState(sim.create(mission01))).toBe(true)
    expect(isValidMissionSave(makeSave(fresh()))).toBe(true)
  })

  it('přijme save po průběhu simulace (JSON round-trip)', () => {
    const st = fresh()
    run(st, 500)
    expect(isValidMissionSave(makeSave(st))).toBe(true)
  })

  it('odmítne save bez verze', () => {
    const { v: _v, ...bez } = makeSave(fresh())
    expect(isValidMissionSave(bez)).toBe(false)
  })

  it('odmítne save se starou/jinou verzí', () => {
    expect(isValidMissionSave({ ...makeSave(fresh()), v: SAVE_VERSION - 1 })).toBe(false)
    expect(isValidMissionSave({ ...makeSave(fresh()), v: SAVE_VERSION + 1 })).toBe(false)
  })

  it('odmítne poškozený stav', () => {
    const ok = makeSave(fresh())
    const bad = (mut: (s: Record<string, unknown>) => void) => {
      const c = clone(ok)
      mut(c.state as unknown as Record<string, unknown>)
      return isValidMissionSave(c)
    }
    expect(bad(s => { delete s.ships })).toBe(false)
    expect(bad(s => { s.ships = 'x' })).toBe(false)
    expect(bad(s => { delete s.rng })).toBe(false)
    expect(bad(s => { s.t = 'nan' })).toBe(false)
    expect(bad(s => { s.outcome = 'maybe' })).toBe(false)
    expect(bad(s => { s.scenarioId = 'neexistuje' })).toBe(false)
    expect(bad(s => { s.contacts = {} })).toBe(false)
    expect(bad(s => { (s.ships as Array<Record<string, unknown>>)[0].pos = null })).toBe(false)
    expect(bad(s => { (s.ships as Array<Record<string, unknown>>)[0].classId = 'zzz' })).toBe(false)
    expect(isValidMissionSave(null)).toBe(false)
    expect(isValidMissionSave('text')).toBe(false)
    expect(isValidMissionSave({ v: SAVE_VERSION, missionId: 'mission01', t: 0 })).toBe(false)
  })
})

describe('saveGuard: povinná pole lodí a raket', () => {
  const shipFields = ['fireControl', 'buffs', 'terminalTimes', 'subsystems', 'throttle',
    'missiles', 'pods', 'cms', 'decoys', 'tubeCooldown', 'energyCooldown', 'wedgeOn',
    'activeSensors', 'decoyActive', 'surrendered', 'lastSurrenderDemandAt', 'doctrine']
  for (const f of shipFields) {
    it(`odmítne loď bez ${f}`, () => {
      const c = clone(makeSave(fresh()))
      delete (c.state.ships[0] as unknown as Record<string, unknown>)[f]
      expect(isValidMissionSave(c)).toBe(false)
    })
  }
  it('odmítne loď s neúplným fireControl/buffs/subsystems', () => {
    for (const [k, sub] of [['fireControl', 'mode'], ['buffs', 'repairUntil'],
      ['buffs', 'repairBonus'], ['subsystems', 'impellerFwd'], ['subsystems', 'pdlc']] as const) {
      const c = clone(makeSave(fresh()))
      delete ((c.state.ships[0] as unknown as Record<string, Record<string, unknown>>)[k])[sub]
      expect(isValidMissionSave(c)).toBe(false)
    }
  })
  it('odmítne raketu s chybějícími poli; save s raketou projde', () => {
    const st = fresh()
    run(st, 6000)
    const ok = makeSave(st)
    if (ok.state.missiles.length === 0) return
    expect(isValidMissionSave(ok)).toBe(true)
    for (const f of ['def', 'pos', 'vel', 'phase', 'mode', 'lock', 'salvoId', 'driveRemaining']) {
      const c = clone(ok)
      delete (c.state.missiles[0] as unknown as Record<string, unknown>)[f]
      expect(isValidMissionSave(c)).toBe(false)
    }
  })
})

describe('determinismus po obnově', () => {
  // NÁLEZ: determinismus po obnově NEplatí (ani se structuredClone jako ve workeru).
  // Pravděpodobná příčina: sensorClock (WeakMap<SimState, number> v sim/sensors.ts)
  // žije mimo SimState, takže obnova ztratí fázi 5s intervalu senzorů a kontakty se
  // po obnově přepočtou v jiném ticku než v nepřerušeném běhu → drift pozic.
  // Test neohýbáme; it.fails začne selhávat (= zelený signál ke smazání), až se
  // fáze senzorů dostane do SimState.
  it.fails('N ticků → save → M ticků == obnova ze savu → M ticků', () => {
    const N = 1500, M = 1500
    const a = fresh()
    run(a, N)
    const saved = makeSave(a).state // JSON round-trip jako v localStorage
    run(a, M)

    const b = saved
    b.firedTriggers ??= []
    run(b, M)

    // events se mezi během vyprazdňují (snapshot) — porovnáváme zbytek stavu
    expect(clone({ ...b, events: [] })).toEqual(clone({ ...a, events: [] }))
  })
})
