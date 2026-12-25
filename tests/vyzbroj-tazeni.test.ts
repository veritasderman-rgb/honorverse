/** Výzbroj volená na poradě: drží v uložení, dojede do bitvy, staré uložení funguje dál. */
import { describe, expect, it } from 'vitest'
import { novaMise } from '../src/jadro'
import { VYZBROJ } from '../src/jadro/data'
import { vyzbrojSvazu } from '../src/jadro/vyzbroj'
import { PRIBEH, rizeni } from '../src/hra/rizeni'
import { poziceMise } from '../src/hra/nahled'
import { zkontroluj } from '../src/tazeni/uloziste'

const nove = () => rizeni.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 })
describe('výzbroj v tažení', () => {
  it('zvolí se zadarmo a jen taková, jakou třída má', () => {
    const s = nove(), x = s.flotila[0], id = VYZBROJ[x.trida][1].id, n = rizeni.vyzbroj(s, x.id, id)!
    expect(n.ocel).toBe(s.ocel); expect(n.flotila[0].vyzbroj).toBe(id); expect(s.flotila[0].vyzbroj).toBeUndefined()
    expect(rizeni.vyzbroj(s, x.id, 'nesmysl')).toBeNull(); expect(rizeni.vyzbroj(s, 'nikdo', id)).toBeNull()
  })
  it('přežije uložení, neznámou zahodí a staré uložení bez výzbroje načte', () => {
    const s = nove(), x = s.flotila[0], n = rizeni.vyzbroj(s, x.id, VYZBROJ[x.trida][2].id)!
    expect(zkontroluj(JSON.parse(JSON.stringify(n)))!.flotila[0].vyzbroj).toBe(VYZBROJ[x.trida][2].id)
    expect(zkontroluj(JSON.parse(JSON.stringify(s)))!.flotila[0].vyzbroj).toBeUndefined()
    expect(zkontroluj({ ...n, flotila: [{ ...n.flotila[0], vyzbroj: 'cizi' }] })!.flotila[0].vyzbroj).toBeUndefined()
  })
  it('dojede do bitvy ve všech misích a po misi zůstane', () => {
    for (const m of PRIBEH.mise) {
      let s = poziceMise(m.id)
      if (rizeni.mise(s)?.id !== m.id) continue
      for (const x of s.flotila) s = rizeni.vyzbroj(s, x.id, VYZBROJ[x.trida].at(-1)!.id) ?? s
      const vyb = [...s.flotila].sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova)).slice(0, m.mist), b = novaMise(rizeni.zadani(s, vyb.map((x) => x.id)))
      for (const x of vyb) { const v = b.svazy.find((q) => q.id === x.id); expect(v, m.id + ' ' + x.id).toBeTruthy(); expect(vyzbrojSvazu(v!).id, m.id + ' ' + x.id).toBe(x.vyzbroj) }
      b.konec = { vitez: 'hrac', duvod: 'cile' } as typeof b.konec
      const po = rizeni.uzavri(s, b, vyb.map((x) => x.id), 5).stav
      for (const x of po.flotila) { const pred = s.flotila.find((q) => q.id === x.id); if (pred) expect(x.vyzbroj).toBe(pred.vyzbroj) }
    }
  })
})
