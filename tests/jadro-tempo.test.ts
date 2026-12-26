import { describe, expect, it } from 'vitest'
import { odhad, odstupKryti, polomerSvazu, provedKolo } from '../src/jadro'
import { rozkaz, situace, svaz } from './jadro-pomoc'

describe('velké svazy v Armagedonu', () => {
  const s = situace([
    { id: 'h1', trida: 'bitevni', x: 0, z: 500, vlajkova: true }, { id: 'h2', trida: 'fregaty', x: 150, z: 500, formace: 'koule' }, { id: 'h3', trida: 'torpedovci', x: 60, z: 720, formace: 'rozptyl' },
    { id: 's1', trida: 'krizniky', x: 0, z: -700, vlajkova: true },
  ], { velikost: 'armagedon' })
  /** kam bitevní svaz doletí, když mu nikdo nepřekáží */
  const sama = svaz(provedKolo({ ...s, svazy: s.svazy.filter((x) => x.id === 'h1' || x.id === 's1') }, [rozkaz(s, 'h1', { kam: { x: 0, z: 310, hladina: 0 }, formace: 'kuzel' })]).po, 'h1').poloha[2]
  it('kdo jen míjí jiného cestou, doletí, kam měl', () => {
    const r = [rozkaz(s, 'h1', { kam: { x: 0, z: 310, hladina: 0 }, formace: 'kuzel' }), rozkaz(s, 'h3', { kam: { x: -220, z: 480, hladina: 0 }, formace: 'kuzel' })]
    expect(svaz(provedKolo(s, r).po, 'h1').poloha[2]).toBeLessThan(sama + 15)
  })
  it('ochránce krytého netlačí zpátky a krytí na větší odstup platí', () => {
    const r = [rozkaz(s, 'h1', { kam: { x: 0, z: 310, hladina: 0 }, formace: 'kuzel' }), rozkaz(s, 'h2', { postoj: 'kryt', kryje: 'h1', formace: 'rozptyl' })], po = provedKolo(s, r).po
    expect(svaz(po, 'h1').poloha[2]).toBeLessThan(sama + 15)
    expect(svaz(po, 'h2').poloha[2]).toBeLessThan(svaz(po, 'h1').poloha[2])
    expect(odstupKryti(117, 80)).toBeGreaterThan((117 + 80) * 0.85)
    expect(odstupKryti(polomerSvazu('krizniky', 18), polomerSvazu('fregaty', 22))).toBeLessThanOrEqual(136)
  })
})
describe('dolní mez odhadu', () => {
  it('na kraji dostřelu a u neznámého záměru neslibuje nic, zblízka na známý cíl ano', () => {
    const na = (z: number, znamy: boolean) => { const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 200 }, { id: 's1', trida: 'krizniky', x: 0, z }]); return odhad(s, [rozkaz(s, 'h1', { postoj: 'utok' })], [{ svaz: 's1', znamy, rozkaz: rozkaz(s, 's1') }]).h1.znicim }
    expect(na(-190, true)[0]).toBe(0); expect(na(-190, true)[1]).toBeGreaterThan(0)
    expect(na(0, false)[0]).toBe(0); expect(na(0, true)[0]).toBeGreaterThan(0)
  })
})
