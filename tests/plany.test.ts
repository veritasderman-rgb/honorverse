import { describe, expect, it } from 'vitest'
import { buildSkirmish } from '../src/data/skirmish'
import { SIM_DT } from '../src/sim/constants'
import { sim } from '../src/sim/engine'
import type { SimState } from '../src/sim/types'
import { HRANE, prehraj, serad, shrn } from '../src/ui/coKdyby'
import { cilPlanu, dalsiCil, lodeBeziciho, jdePlan, nabizetPlany, PLANY, rozkazyPlanu } from '../src/ui/plany'
import { TEXTY } from '../src/ui/texty/plany'

const cfg = { player: { 'ca-bastion': 1, 'dd-vichr': 2 }, enemy: { 'ca-burgos': 1, 'cl-sevilla': 1 }, rangeKm: 6e6, seed: 11 }
const bitva = (): SimState => {
  const s = sim.create(buildSkirmish(cfg))
  for (let i = 0; i < 40; i++) sim.tick(s, SIM_DT)
  return s
}
const nase = (s: SimState): SimState['ships'] => s.ships.filter(l => l.side === 'player')

describe('bojové plány', () => {
  it('každý plán má texty a vydá rozkazy všem lodím', () => {
    const s = bitva(), l = nase(s), cil = cilPlanu(s, l, null)!
    for (const p of PLANY) {
      for (const k of ['', 'kr.', 'tip.']) expect(TEXTY[`plan.${k}${p}`], k + p).toBeTruthy()
      const r = rozkazyPlanu(p, s, l, cil)
      for (const x of l) expect(r.some(o => 'shipId' in o && o.shipId === x.id), `${p} ${x.name}`).toBe(true)
    }
  })
  it('kleště: vlajková loď v rovině, ostatní střídavě shora a zdola', () => {
    const s = bitva(), l = nase(s)
    const dz = rozkazyPlanu('kleste', s, l, cilPlanu(s, l, null)!).flatMap(o => (o.kind === 'intercept' ? [Math.sign(o.dz ?? 0)] : []))
    expect(dz).toEqual([0, 1, -1])
    expect(jdePlan('kleste', 1, 5, true)).toBe(false)
    expect(jdePlan('utok', 1, 5, true)).toBe(true)
    expect(jdePlan('utok', 3, null, true)).toBe(false)
  })
  it('padlý cíl plán předá dalšímu, živý ho nemění', () => {
    const s = bitva(), l = nase(s), cil = cilPlanu(s, l, null)!
    const plan = { p: 'utok', cil, t: 0 } as const
    s.t = 100
    expect(dalsiCil(plan, s, l), 'plošiny čekají na dostřel').toBe(cil)
    for (const x of l) x.pods = 0
    expect(dalsiCil(plan, s, l)).toBeNull()
    s.ships.find(x => x.id === cil)!.destroyed = true
    const novy = dalsiCil(plan, s, l)
    expect(novy).not.toBeNull()
    expect(novy).not.toBe(cil)
  })
  it('běžící plán drží lodě, kterým byl zadán, i jejich pořadí', () => {
    const s = bitva(), l = nase(s), ids = [l[2].id, l[0].id]
    const plan = { p: 'odstup', cil: cilPlanu(s, l, null)!, t: 0, lode: ids } as const
    expect(lodeBeziciho(plan, l).map(x => x.id)).toEqual(ids)
    expect(lodeBeziciho(plan, l.filter(x => x.id !== ids[0])).map(x => x.id)).toEqual([ids[1]])
  })
  it('v prvních misích se nenabízejí', () => {
    const s = bitva()
    expect(nabizetPlany(s)).toBe(true)
    s.scenarioId = 'mission02'
    for (const l of s.ships) delete l.pos.z
    for (const c of s.contacts.player) delete c.pos.z
    expect(nabizetPlany(s)).toBe(false)
  })
  it('přehrání je opakovatelné, plány se liší a jde zastavit', async () => {
    const sc = buildSkirmish(cfg), jed = async (): Promise<boolean> => true
    const v = []
    for (const p of HRANE) v.push((await prehraj(sc, p, jed))!)
    expect(await prehraj(sc, 'utok', jed)).toEqual(v[0])
    expect(new Set(v.map(x => x.trup.toFixed(3))).size).toBeGreaterThan(2)
    const s = serad(v)
    expect(Number(s[0].vyhra)).toBeGreaterThanOrEqual(Number(s[3].vyhra))
    expect(await prehraj(sc, 'utok', async () => false)).toBeNull()
    expect(shrn('utok', sim.create(sc)).lodi).toBe(3)
  })
})
