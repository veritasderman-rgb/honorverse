/**
 * Trasy k misím: data, následky pro začátek mise a hlavně to, že žádná trasa
 * misi nerozbije. Běžně se dohraje výběr misí citlivých na polohu, úplně
 * všechno (asi 10 minut) zapne proměnná prostředí:
 *   DLOUHE=1 npx vitest run tests/trasy.test.ts
 */
import { describe, expect, it } from 'vitest'
import { CAMPAIGN_NODES } from '../src/data/campaign'
import { SHIP_CLASSES } from '../src/data/defs'
import { SCENARIOS } from '../src/data/missions'
import { applyTrasa, dojdeKeStretu, najdiTrasu, TRASY, trasyMise } from '../src/data/trasy'
import { ZPRAVODAJSTVI } from '../src/data/zpravodajstvi'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { isValidSimState } from '../src/sim/saveGuard'
import { setLang } from '../src/ui/i18n'
import { krivkaTrasy, nasledky } from '../src/ui/mapa/logistika'
import { kapitan } from './trasy.kapitani'

const DLOUHE = !!process.env.DLOUHE
const vse = Object.entries(TRASY).flatMap(([mise, ts]) => ts.map((t, i) => ({ mise, t, i })))
const navic = vse.filter(x => x.i > 0)

describe('trasy: data', () => {
  it('výuka na výběr nemá, každá další mise ano', () => {
    for (const id of ['mission00', 'mission01', 'mission02', 'mission03']) expect(trasyMise(id)).toEqual([])
    for (const n of CAMPAIGN_NODES) {
      if (/mission0[0-3]/.test(n.id)) continue
      expect(trasyMise(n.id).length, n.id).toBeGreaterThanOrEqual(2)
      expect(trasyMise(n.id).length, n.id).toBeLessThanOrEqual(3)
    }
  })

  it('výchozí je zdarma a beze změny, ostatní něco stojí nebo riskují', () => {
    for (const { mise, t, i } of vse) {
      const kde = `${mise} ${t.id}`
      expect(new Set(trasyMise(mise).map(x => x.id)).size).toBe(trasyMise(mise).length)
      for (const x of [t.nazev, t.popis]) { expect(x.cs.length, kde).toBeGreaterThan(3); expect(x.en.length, kde).toBeGreaterThan(3) }
      if (i === 0) { expect([t.dny, t.dily, t.zmena], kde).toEqual([0, 0, undefined]); continue }
      expect(t.zmena, kde).toBeDefined()
      expect(t.dny + t.dily > 0 || !!t.zmena!.stret, kde).toBe(true)
      // na každou trasu stačí nejmenší příděl doku
      expect(t.dny, kde).toBeLessThanOrEqual(2)
      expect(t.dily, kde).toBeLessThanOrEqual(3)
    }
  })

  it('následky jsou předem napsané v obou jazycích, s číslem', () => {
    for (const l of ['cs', 'en'] as const) {
      setLang(l)
      for (const { mise, t } of navic) {
        const n = nasledky(t)
        expect(n.length, `${mise} ${t.id}`).toBeGreaterThan(0)
        for (const x of n) { expect(x, `${mise} ${t.id}`).toMatch(/\d/); expect(x).not.toMatch(/tazeni\.|\{/) }
      }
    }
    setLang('cs')
  })

  it('průzkum ukáže jen nepřátele, kteří jsou v misi od začátku', () => {
    for (const { mise, t } of navic) {
      for (const id of t.zmena?.znami ?? []) {
        const l = sim.create(SCENARIOS[mise]).ships.find(s => s.id === id)
        expect(l?.side, `${mise} ${id}`).toBe('enemy')
        expect(l?.mine, `${mise} ${id}`).toBeUndefined()
      }
    }
    // tankery z mise 20 si své tajemství nechají
    expect(TRASY.mission20.flatMap(t => t.zmena?.znami ?? [])).not.toContain(8)
  })

  it('zpravodajství má každá mise', () => {
    for (const n of CAMPAIGN_NODES) for (const l of ['cs', 'en'] as const) expect(ZPRAVODAJSTVI[n.id]?.[l]?.length, n.id).toBeGreaterThan(10)
  })
})

describe('trasy: začátek mise', () => {
  it('výchozí trasa vrací tentýž scénář', () => {
    for (const [mise, sc] of Object.entries(SCENARIOS)) {
      expect(applyTrasa(sc, najdiTrasu(mise, null))).toBe(sc)
      expect(applyTrasa(sc, najdiTrasu(mise, 'neznámá'))).toBe(sc)
    }
  })

  it('jiná trasa mění jen vlastní lodě a flagy, originál zůstane', () => {
    for (const { mise, t } of navic) {
      const sc = SCENARIOS[mise], pred = JSON.stringify(sc)
      const out = applyTrasa(sc, t, true)
      expect(JSON.stringify(sc)).toBe(pred)
      const cizi = (s: typeof sc) => s.ships.filter(x => x.side !== 'player' || SHIP_CLASSES[x.classId].maxAccelG <= 0)
      expect(cizi(out), mise).toEqual(cizi(sc))
      expect(out.objectives).toEqual(sc.objectives)
      if (mise !== 'mission20') expect(out.triggers, mise).toEqual(sc.triggers)
      expect(JSON.stringify(out), `${mise} ${t.id}`).not.toBe(pred)
      expect(isValidSimState(JSON.parse(JSON.stringify(sim.create(out)))), `${mise} ${t.id}`).toBe(true)
    }
  })

  it('příchod shora zvedne celý svaz i s lodí navíc, natočení otočí i rychlost', () => {
    const sc = structuredClone(SCENARIOS.mission10)
    sc.ships.push({ ...sc.ships[3], id: -1, name: 'ANS Jiskra' })
    const st = sim.create(applyTrasa(sc, najdiTrasu('mission10', 'shora')))
    expect(st.ships.filter(s => s.side === 'player').map(s => s.pos.z)).toEqual([10e6, 10e6, 10e6, 10e6, 10e6])
    expect(st.ships.filter(s => s.side !== 'player').every(s => s.pos.z === undefined)).toBe(true)
    const a = sim.create(SCENARIOS.mission23).ships[0], b = sim.create(applyTrasa(SCENARIOS.mission23, najdiTrasu('mission23', 'jih'))).ships[0]
    expect(Math.hypot(b.pos.x, b.pos.y)).toBeCloseTo(Math.hypot(a.pos.x, a.pos.y), 0)
    expect(Math.atan2(b.vel.y, b.vel.x) * 180 / Math.PI).toBeCloseTo(25)
    // eskadra mise 20 vzniká až triggerem a letí s ostatními
    const x = (t: string | null) => {
      const s = sim.create(applyTrasa(SCENARIOS.mission20, najdiTrasu('mission20', t)))
      sim.tick(s, SIM_DT)
      return s.ships.filter(l => l.id >= 9201 && l.id <= 9204).map(l => Math.round(l.pos.x / 1e5))
    }
    expect(x('zdi')).toEqual(x(null).map(n => n - 25))
  })

  it('průzkum pozná třídu, jakmile je loď na senzorech', () => {
    const trida = (t: string | null) => sim.create(applyTrasa(SCENARIOS.mission08, najdiTrasu('mission08', t)))
      .contacts.player.find(c => c.shipId === 3)?.classGuess
    expect(trida(null)).toBe('neznámá')
    expect(trida('hlidka')).toBe('ca-burgos')
  })

  it('střet cestou ubere trup a rakety, je předem daný postupem a někdy nenastane', () => {
    const t = najdiTrasu('mission10', 'trosky')!
    const [a, b] = [false, true].map(s => sim.create(applyTrasa(SCENARIOS.mission10, t, s)).ships[0])
    expect(b.hull / a.hull).toBeCloseTo(1 - t.zmena!.stret!.trup)
    expect(b.missiles).toBeLessThan(a.missiles)
    const v = Array.from({ length: 40 }, (_, i) => dojdeKeStretu('mission10', t, i))
    expect(v).toEqual(Array.from({ length: 40 }, (_, i) => dojdeKeStretu('mission10', t, i)))
    expect(new Set(v).size).toBe(2)
    expect(dojdeKeStretu('mission10', najdiTrasu('mission10', 'shora'), 1)).toBe(false)
  })

  it('křivky jedné mise se na mapě liší a začínají i končí v soustavách', () => {
    for (const mise of Object.keys(TRASY)) {
      const k = trasyMise(mise).map((t, i) => krivkaTrasy([0, 0, 0], [40, 5, 30], t, i))
      for (const b of k) {
        expect(b[0]).toEqual([0, 0, 0])
        for (const o of [0, 1, 2] as const) expect(b[b.length - 1][o]).toBeCloseTo([40, 5, 30][o])
      }
      for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
        expect(Math.hypot(...([0, 1, 2] as const).map(o => k[i][13][o] - k[j][13][o])), mise).toBeGreaterThan(15)
      }
    }
  })
})

describe('trasy: mise jde dohrát', () => {
  /** stealth, útěk, miny, držení místa, konvoj; zbytek jen s DLOUHE */
  const VZDY = ['mission04', 'mission06', 'mission13', 'mission15', 'mission24', 'mission26', 'mission30', 'side01']
  const hrat = navic.filter(x => DLOUHE || VZDY.includes(x.mise))
  it.each(hrat.map(x => [x.mise, x.t.id] as const))('%s po trase %s kapitán vyhraje', (mise, id) => {
    const sc = applyTrasa(SCENARIOS[mise], najdiTrasu(mise, id), true)
    // stačí jeden ze tří seedů: ověřuje se průchodnost, ne obtížnost
    const vysledky: string[] = []
    for (const seed of [1, 2, 3]) {
      vysledky.push(kapitan(mise, id)(sc, seed).outcome)
      if (vysledky.includes('win')) break
    }
    expect(vysledky).toContain('win')
  }, 240_000)

  it('každá trasa se rozběhne a stav zůstane zdravý', () => {
    for (const { mise, t } of navic) {
      const st = sim.create(applyTrasa(SCENARIOS[mise], t, true))
      while (st.t < 120 && st.outcome === 'running') sim.tick(st, SIM_DT)
      expect(st.outcome, `${mise} ${t.id}`).toBe('running')
      expect(isValidSimState(JSON.parse(JSON.stringify(st))), `${mise} ${t.id}`).toBe(true)
    }
  }, 120_000)
})
