/** Mise 16, Incident Almadén: čekání, krytí osady, první výstřel, volba přenosu. */
import { describe, expect, it } from 'vitest'
import { mise16 } from '../src/data/oblouk/mise16'
import { bojuj, hraj, kurz, SEEDY, videni, type Hra } from './dejstvi3.pomucky'

const sc = mise16.scenario
const SVAZ = [1, 2, 3]

/** čeká na 60 % tahu u osady (nebo mimo ni), po první salvě soustředí palbu podle pořadí */
const velitel = (kryt: boolean, poradi: number[]) => (h: Hra): void => {
  if (!h.st.flags.valka) {
    for (const id of SVAZ) {
      h.order({ kind: 'setThrottle', shipId: id, throttle: 0.6 })
      kurz(h, id, kryt ? 1e6 : -9e6, (id - 2) * 4e5, true)
      h.order({ kind: 'deployDecoy', shipId: id })
    }
    return
  }
  const v = videni(h, 1)
  const cil = poradi.map(id => v.find(s => s.id === id)).find(Boolean) ?? v[0]
  for (const id of SVAZ) {
    bojuj(h, id, cil, 9e6)
    if (cil && h.d(id, cil.id) < 5e6) h.order({ kind: 'setThrottle', shipId: id, throttle: 0.4 })
  }
}
const naCil = (h: Hra, id: number): number => h.st.missiles.filter(m => m.side === 'enemy' && m.targetId === id).length

describe('mise 16: Incident Almadén', () => {
  it.each(SEEDY)('mlčíme, kryjeme osadu a bereme je od nejmenšího (seed %i)', seed => {
    const h = hraj(sc, seed, velitel(true, [7, 8, 5, 6]), 40_000)
    expect(h.st.outcome).toBe('win')
    expect(h.st.objectives.map(o => o.state)).toEqual(['done', 'done', 'done'])
    // caudillo umírá uprostřed bitvy, Queipo to oznámí
    expect(h.comm.some(e => e.speaker === 'queipo' && e.text.includes('Salazar'))).toBe(true)
  })
  it.each(SEEDY)('jde to i s vlajkovou lodí jako prvním cílem (seed %i)', seed => {
    expect(hraj(sc, seed, velitel(true, [5, 6, 7, 8]), 40_000).st.outcome).toBe('win')
  })
  it.each(SEEDY)('s přenosem přiletí Zorro a vyhrát jde také (seed %i)', seed => {
    const h = hraj(sc, seed, velitel(true, [7, 8, 5, 6]), 40_000, ['choice:m16:vysilat'])
    expect(h.st.outcome).toBe('win')
    expect(h.lod(9001)?.name).toBe('IDS Zorro')
  })
  it('první salva: s přenosem slabší, bez krytí letí i na osadu', () => {
    const prvni = (kryt: boolean, f: string[]) => {
      let n: { praporec: number; osada: number } | null = null
      hraj(sc, 1, h => {
        velitel(kryt, [5])(h)
        if (h.st.flags.valka) n ??= { praporec: naCil(h, 1), osada: naCil(h, 4) }
      }, 9_100, f)
      return n!
    }
    const [mlci, vysila, nekryje] = [prvni(true, []), prvni(true, ['choice:m16:vysilat']), prvni(false, [])]
    expect(mlci.praporec).toBeGreaterThanOrEqual(vysila.praporec + 8)
    expect(mlci.osada).toBeLessThan(16)
    expect(nekryje.osada).toBeGreaterThanOrEqual(16)
  }, 30_000)
  it('kdo vystřelí první, prohrál', () => {
    const h = hraj(sc, 1, g => {
      if (g.st.t > 1_000) g.order({ kind: 'launchSalvo', shipId: 1, targetId: 5, count: 1, mode: 'auto' })
    }, 3_000)
    expect(h.st.outcome).toBe('lose')
    expect(h.st.flags['fired-on-neutral']).toBe(true)
  })
  it('automatická palba na nejbližšího cvičení nespustí', () => {
    const h = hraj(sc, 1, g => {
      for (const id of SVAZ) g.order({ kind: 'setFireControl', shipId: id, fc: { mode: 'nearest' } })
    }, 4_000)
    expect(h.st.flags['fired-on-neutral']).toBeUndefined()
  })
  it.each(SEEDY)('nečinný hráč o osadu nebo o loď přijde (seed %i)', seed => {
    expect(hraj(sc, seed, () => {}, 40_000).st.outcome).toBe('lose')
  })
})
