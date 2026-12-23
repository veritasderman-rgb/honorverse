/** Mise 13, Tichá pošta: pulzy v mezeře, stín zásobovačky, odhalení. */
import { describe, expect, it } from 'vitest'
import { mise13 } from '../src/data/oblouk/mise13'
import { hraj, kurz, SEEDY, type Hra } from './dejstvi3.pomucky'

const sc = mise13.scenario
const VEN = { x: 132e6, y: 20e6 }
const klin = (h: Hra, on: boolean): void => h.order({ kind: 'setWedge', shipId: 1, on })
const tah = (h: Hra, throttle: number): void => h.order({ kind: 'setThrottle', shipId: 1, throttle })

/** po odhalení už jen utíkat; vrací true, když utíká */
const uteka = (h: Hra): boolean => {
  if (!h.st.flags.detected) return false
  klin(h, true); tah(h, 1); kurz(h, 1, VEN.x, VEN.y)
  return true
}
/** 30 s klínu, 10 s ticha, a jen když je každá hlídka daleko */
const pulz = (h: Hra, x: number, y: number): void => {
  const l = h.lod(1)!
  const T = (x - l.pos.x) / l.vel.x
  const vedle = Math.abs(y - l.pos.y - l.vel.y * T) > 150_000
  tah(h, 1); kurz(h, 1, x, y)
  klin(h, T > 0 && vedle && [2, 3, 4, 9001].every(id => h.d(1, id) > 13e6) && Math.round(h.st.t / 10) % 4 !== 0)
}
const potichu = (y: number) => (h: Hra): void => {
  if (uteka(h)) return
  if (!h.st.flags.doruceno) pulz(h, 60e6, y)
  else if (h.lod(1)!.pos.x < 99e6) pulz(h, 99e6, 19.5e6)
  else pulz(h, VEN.x, VEN.y)
}
const veStinu = (h: Hra): void => {
  if (uteka(h)) return
  h.order({ kind: 'intercept', shipId: 1, targetId: 7 })
  if (h.d(1, 7) < 1.9e6) { klin(h, true); tah(h, 0.3); return }
  const a = h.lod(1)!.vel, b = h.lod(7)!.vel
  tah(h, 1)
  klin(h, h.st.t % 60 < 30 && (Math.hypot(a.x - b.x, a.y - b.y) < 900 || h.st.t < 1200))
}

describe('mise 13: Tichá pošta', () => {
  it.each(SEEDY)('s poštou: krátké pulzy, drift mezerou a neodhalen (seed %i)', seed => {
    const h = hraj(sc, seed, potichu(9.5e6), 90_000, ['choice:m13:posta'])
    expect(h.st.outcome).toBe('win')
    expect(h.st.objectives.every(o => o.state === 'done')).toBe(true)
    expect(h.comm.some(e => e.text.includes('Devět pytlů'))).toBe(true)
  })
  it.each(SEEDY)('nalehko stačí shoz z větší dálky (seed %i)', seed => {
    const h = hraj(sc, seed, potichu(10e6), 90_000)
    expect(h.st.outcome).toBe('win')
    expect(h.comm.some(e => e.text.includes('jestli nemáme náhodou i poštu'))).toBe(true)
  })
  it.each(SEEDY)('ve stínu zásobovačky projde i se zapnutým klínem (seed %i)', seed => {
    const h = hraj(sc, seed, veStinu, 90_000, ['choice:m13:posta'])
    expect(h.st.outcome).toBe('win')
    expect(h.st.flags.detected).toBeUndefined()
  })
  it('klín slyší až po 45 vteřinách v kuse, krátký pulz ne', () => {
    const drz = (on: (t: number) => boolean) => hraj(sc, 1, h => klin(h, on(h.st.t)), 200)
    expect(drz(t => t % 60 < 40).st.flags.detected).toBeUndefined()
    expect(drz(() => true).st.flags.detected).toBe(true)
  })
  it.each(SEEDY)('nečinný hráč narazí na hlídku (seed %i)', seed => {
    const h = hraj(sc, seed, () => {}, 90_000)
    expect(h.st.outcome).toBe('lose')
    expect(h.st.flags.detected).toBe(true)
  })
})
