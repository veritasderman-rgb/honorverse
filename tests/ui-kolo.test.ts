/** Rozhodující chvíle kola, výhled jiných hladin a dřívější volby. */
import { describe, expect, it } from 'vitest'
import { novaBitva, odhad, provedKolo, vychoziRozkaz } from '../src/jadro'
import type { Rozkaz, StavBitvy, ZaznamKola } from '../src/jadro/typy'
import { coKdyby, jineHladiny, kdoTrefi } from '../src/scena/plan/predpoved'
import { naplanuj, zamery } from '../src/souper'
import { okamziky } from '../src/ui/kolo'
import { minuleVolby } from '../src/ui/volby'
import { PRIBEH, rizeni } from '../src/hra/rizeni'

function kola(velikost: 'sarvatka' | 'bitva', seed: number) {
  let b: StavBitvy = novaBitva({ velikost, obtiznost: 'stredni', seed }); const ven: ZaznamKola[] = []
  while (!b.konec && ven.length < 8) { const z = provedKolo(b, [...naplanuj(b, 'hrac'), ...naplanuj(b, 'souper')]); ven.push(z); b = z.po }
  return ven
}
describe('shrnutí kola', () => {
  it('vybere nejvýš tři chvíle, seřazené, uvnitř kola a s důvodem u ztrát', () => {
    const z = [...kola('sarvatka', 3), ...kola('bitva', 11)]
    let celkem = 0
    for (const k of z) {
      const c = okamziky(k); celkem += c.length
      expect(c.length).toBeLessThanOrEqual(3)
      c.forEach((x, i) => {
        expect(x.od).toBeGreaterThanOrEqual(0); expect(x.do).toBeLessThanOrEqual(k.delka); expect(x.do).toBeGreaterThanOrEqual(x.od)
        if (i) expect(x.od).toBeGreaterThanOrEqual(c[i - 1].od)
        expect(x.text).not.toMatch(/undefined|NaN/); expect(x.proc).not.toMatch(/undefined|NaN/)
      })
      const ztraty = Object.values(k.bilance).reduce((a, x) => a + x.ztratil, 0)
      if (ztraty > 25) expect(c.length).toBeGreaterThan(0)
    }
    expect(celkem).toBeGreaterThan(z.length)
  })
})
describe('co kdyby', () => {
  it('stejný rozkaz dá stejný odhad a kdo trefí sedí se ztrátami', () => {
    const b = kola('bitva', 5)[1].po, r: Record<string, Rozkaz> = {}
    for (const s of b.svazy) if (s.strana === 'hrac' && s.stav === 'boj' && s.prilet <= b.kolo) r[s.id] = vychoziRozkaz(b, s.id)
    const z = zamery(b, naplanuj(b, 'souper')), v = { stav: b, rozkazy: r, zamery: z, odhady: odhad(b, Object.values(r), z) }
    for (const id in r) {
      expect(coKdyby(v, id, {})).toEqual(v.odhady[id])
      const h = b.svazy.find((s) => s.id === id)!.hladina
      expect(jineHladiny(v, id).every((x) => x.hladina !== h)).toBe(true)
      const kdo = kdoTrefi(v, id)
      if (v.odhady[id].hrozba) expect(kdo.length).toBeGreaterThan(0)
      expect(kdo.every((u, i) => !i || u.lodi <= kdo[i - 1].lodi)).toBe(true)
    }
  })
})
describe('dřívější volby', () => {
  it('každé rozhodnutí se pozná podle příznaků', () => {
    let s = rizeni.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 1 })
    const m = PRIBEH.mise[0], v = rizeni.volby(s, m.po)
    expect(minuleVolby(s)).toEqual([])
    for (const x of v) {
      let n = rizeni.rozhodni(s, m.po!, x.id); n = { ...n, priznaky: { ...n.priznaky, [`_rozhodnuto-${m.po!.id}`]: true } }
      expect(minuleVolby(n).map((q) => q.volba.id)).toEqual([x.id])
    }
  })
})
