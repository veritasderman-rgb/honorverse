/**
 * Dějství V (mise 24–30): každou misi vyhraje jednoduchý kapitán na třech
 * seedech, nečinný hráč ne; volby a větve příběhu se opravdu ozvou.
 * Spouštět: npx vitest run tests/dejstvi5.test.ts
 */
import { describe, expect, it } from 'vitest'
import { DEJSTVI5 } from '../src/data/oblouk/dejstvi5'
import { odehraj, necinny } from './kapitan5'
import * as K from './kapitani5'

const mise = (n: number) => DEJSTVI5.find(b => b.scenario.id === `mission${n}`)!
const SEEDY = (n: number): number[] => [mise(n).scenario.seed, 1, 2]

describe('mise 24 — Záchrana Hermes II', () => {
  it.each([['rovnou k měsíci', K.kapitan24], ['napřed stráže', K.kapitan24b]])('%s: výhra na třech seedech', (_, k) => {
    for (const seed of SEEDY(24)) {
      const r = odehraj(mise(24).scenario, seed, k())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.nalozeno).toBe(true)
    }
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(24).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})

describe('mise 25 — Souboj admirálů', () => {
  it('zblízka a do konce: Caudillo je vrak, ale Queipo ujde', () => {
    for (const seed of SEEDY(25)) {
      const r = odehraj(mise(25).scenario, seed, K.kapitan25())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.zlom).toBe(true)
      expect(r.st.flags['caudillo-vrak']).toBe(true)
    }
  }, 120_000)
  it('zdálky a nechat ho jít: Caudillo odletí', () => {
    for (const seed of SEEDY(25)) {
      const r = odehraj(mise(25).scenario, seed, K.kapitan25b())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags['caudillo-ujel']).toBe(true)
    }
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(25).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})

describe('mise 26 — Přeběhlík', () => {
  it('dírou v minách: výhra a rozhodnutí „věřil"', () => {
    for (const seed of SEEDY(26)) {
      const r = odehraj(mise(26).scenario, seed, K.kapitan26dira())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.veril).toBe(true)
      expect(r.texty.join('\n')).toContain('kazí mi výkres')
    }
  }, 120_000)
  it('obchvatem: výhra a rozhodnutí „nevěřil"', () => {
    for (const seed of SEEDY(26)) {
      const r = odehraj(mise(26).scenario, seed, K.kapitan26obchvat())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.neveril).toBe(true)
    }
  }, 120_000)
  it('po Arriagově smrti přeběhne Ortizová a on se neozve', () => {
    const r = odehraj(mise(26).scenario, 1, K.kapitan26dira(), { flags: { 'choice:m10a:mrtev': true } })
    expect(r.outcome).toBe('win')
    expect(r.texty.filter(x => x.includes('ortizova:')).length).toBeGreaterThanOrEqual(4)
    expect(r.texty.some(x => x.includes('rival:'))).toBe(false)
  }, 60_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(26).scenario, 1, necinny).outcome).toBe('lose')
  }, 60_000)
})

describe('mise 27 — Dlouhá noc', () => {
  it('25 na 25 a druhý sled za zády', () => {
    const sc = mise(27).scenario
    expect(sc.ships.filter(s => s.side === 'player')).toHaveLength(25)
    const posily = sc.triggers.flatMap(x => x.actions).filter(a => a.kind === 'hyperArrival')
    expect(posily).toHaveLength(2) // dvě délky výstrahy, tytéž lodě
    for (const a of posily) expect(sc.ships.filter(s => s.side === 'enemy').length + a.ships!.length).toBe(25)
    const cas = sc.triggers.filter(x => x.actions.some(a => a.kind === 'hyperArrival'))
      .map(x => x.conditions[0].t! + x.actions[0].delay!)
    expect(new Set(cas).size).toBe(1)
  })
  it.each([['celá stěna', () => K.kapitan27()], ['záloha na druhý sled', K.kapitan27zaloha]])('%s: výhra na třech seedech', (_, k) => {
    for (const seed of SEEDY(27)) expect(odehraj(mise(27).scenario, seed, k()).outcome, `${seed}`).toBe('win')
  }, 300_000)
  it('kdo věřil přeběhlíkovi, má výstrahu o dvacet minut dřív', () => {
    const kdy = (flags: Record<string, boolean>): number => {
      const r = odehraj(mise(27).scenario, 1, necinny, { flags, limit: 2_500 })
      return Number(r.texty.find(x => x.includes('hyperskok za'))!.split(' ')[0])
    }
    expect(kdy({ 'choice:m26:neveril': true }) - kdy({ 'choice:m26:veril': true })).toBe(1_200)
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(27).scenario, 1, necinny).outcome).toBe('lose')
  }, 120_000)
})

describe('mise 28 — Spálená země', () => {
  it.each([['po řadě', () => K.kapitan28()], ['rozdělit eskadru', K.kapitan28rozdelit]])('%s: všechny kolonie i Esperanza', (_, k) => {
    for (const seed of SEEDY(28)) {
      const r = odehraj(mise(28).scenario, seed, k())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags.vsichni, `${seed}`).toBe(true)
    }
  }, 180_000)
  it('kdo se zdrží, vyhraje jen zčásti', () => {
    const r = odehraj(mise(28).scenario, 1, K.kapitan28bez())
    expect(r.outcome).toBe('win')
    expect(r.st.flags.ztrata).toBe(true)
    expect(r.st.flags.vsichni).toBeUndefined()
  }, 60_000)
  it('nečinný hráč přijde o dvě kolonie a prohraje', () => {
    const r = odehraj(mise(28).scenario, 1, necinny)
    expect(r.outcome).toBe('lose')
    expect(r.st.flags.pozde).toBe(true)
  }, 60_000)
})

describe('mise 29 — Dorada', () => {
  it('konec „kapitulace": Invicto na výzvu vždycky přijme', () => {
    for (const seed of SEEDY(29)) {
      const r = odehraj(mise(29).scenario, seed, K.kapitan29())
      expect(r.outcome, `${seed}`).toBe('win')
      expect(r.st.flags['ending-kapitulace']).toBe(true)
    }
  }, 300_000)
  it('konec „zničen"', () => {
    const r = odehraj(mise(29).scenario, 1, K.kapitan29znicit())
    expect(r.outcome).toBe('win')
    expect(r.st.flags['ending-znicen']).toBe(true)
  }, 120_000)
  it('dřívější volby: míň min a lodě z Rosalíe nestřílejí', () => {
    const miny = (flags: Record<string, boolean>): number =>
      odehraj(mise(29).scenario, 1, necinny, { flags, limit: 5 }).st.ships.filter(s => s.mine).length
    expect(miny({ 'choice:m26:veril': true })).toBe(3)
    expect(miny({ 'choice:m26:neveril': true })).toBe(8)
    const r = odehraj(mise(29).scenario, 1, K.kapitan29(), { flags: { 'choice:m28:vsichni': true } })
    expect(r.outcome).toBe('win')
    expect(r.st.ships.filter(s => [22, 23].includes(s.id)).every(s => s.missiles > 0 && s.doctrine === 'freighter')).toBe(true)
  }, 120_000)
  it('nečinný hráč prohraje', () => {
    expect(odehraj(mise(29).scenario, 1, necinny).outcome).toBe('lose')
  }, 120_000)
})
