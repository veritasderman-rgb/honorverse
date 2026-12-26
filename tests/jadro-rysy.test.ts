import { describe, expect, it } from 'vitest'
import { dosahLetu, provedKolo, ucinekRysu, type StavBitvy } from '../src/jadro'
import { spocti } from '../src/jadro/kolo'
import { MEZ_RYSU, UCINKY_RYSU } from '../src/jadro/data'
import { UCINKY as VETY, rys } from '../src/flotila/rysy'
import { rozkaz, situace, svaz } from './jadro-pomoc'

const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 160 }, { id: 's1', trida: 'krizniky', x: 0, z: -130 }])
const s2 = (id: string, vylepseni: string[], z: StavBitvy = s): StavBitvy => ({ ...z, svazy: z.svazy.map((x) => (x.id === id ? { ...x, vylepseni } : x)) })
const rany = (z: StavBitvy) => {
  // matice jsou díly lodí, počet padlých by skákal po celých
  const v = spocti(z, [], { zaznam: false, odhad: true }), a = v.ids.indexOf('h1'), b = v.ids.indexOf('s1'), N = v.pocet, soucet = (na: number, od: number) => [0, 1, 2, 3, 4].reduce((q, k) => q + v.matice[(na * N + od) * 5 + k], 0)
  return { dam: soucet(b, a), ztratim: soucet(a, b), moralka: svaz(v.po, 'h1').moralka }
}

describe('rysy lodí', () => {
  it('jádro umí všechny, čísla sedí s větami a žádné nepřekročí mez', () => {
    expect(Object.keys(UCINKY_RYSU).sort()).toEqual(Object.keys(VETY).sort())
    for (const [id, u] of Object.entries(UCINKY_RYSU)) {
      const veta = `${rys(id)!.ucinek} ${rys(id)!.stin ?? ''}`, cisla = [...veta.matchAll(/o (\d+) %/g)].map((x) => Number(x[1])).sort((a, b) => a - b)
      expect(Object.values(u).map((x) => Math.round(Math.abs(x - 1) * 100)).sort((a, b) => a - b), id).toEqual(cisla)
      for (const x of Object.values(u)) expect(Math.abs(x - 1)).toBeLessThanOrEqual(MEZ_RYSU + 1e-9)
    }
  })
  it('zděděný platí napůl, víc rysů dohromady jen do 8 %, neznámý nedělá nic', () => {
    expect(ucinekRysu(['rys:lovkyne:pul']).palba).toBeCloseTo(1.03); expect(ucinekRysu(['rys:lovkyne:pul']).moralka).toBeCloseTo(1.02)
    expect(ucinekRysu(['rys:lovkyne', 'rys:srazilavlajku', 'rys:sestry']).palba).toBeCloseTo(1.08)
    expect(ucinekRysu(['rys:sama', 'rys:sestry']).moralka).toBeCloseTo(0.92)
    for (const x of [undefined, [], ['motory'], ['rys:nic'], ['rys:constructor'], ['rys:']]) expect(Object.values(ucinekRysu(x))).toEqual(new Array(7).fill(1))
  })
  it('bez rysů a s neznámým rysem je kolo do posledního bitu stejné', () => {
    expect(JSON.stringify(provedKolo(s2('h1', ['rys:nic']), []).udalosti)).toBe(JSON.stringify(provedKolo(s, []).udalosti))
    expect(rany(s2('h1', ['rys:nic']))).toEqual(rany(s))
  })
  it('každý rys pohne tím, co slibuje, a jen o málo', () => {
    const zaklad = rany(s)
    expect(rany(s2('h1', ['rys:srazilavlajku'])).dam).toBeGreaterThan(zaklad.dam); expect(rany(s2('h1', ['rys:srazilavlajku'])).dam).toBeLessThan(zaklad.dam * 1.12)
    expect(rany(s2('h1', ['rys:stitkonvoje'])).ztratim).toBeLessThan(zaklad.ztratim); expect(rany(s2('h1', ['rys:stitkonvoje'])).ztratim).toBeGreaterThan(zaklad.ztratim * 0.88)
    expect(rany(s2('h1', ['rys:sama'])).moralka).toBeGreaterThan(zaklad.moralka)
    const let_ = (v: string[]) => dosahLetu({ ...svaz(s, 'h1'), vylepseni: v }, 'stena', null, 0)
    expect(let_(['rys:proklouzla']) / let_([])).toBeCloseTo(1.06); expect(let_(['rys:pohrbena']) / let_([])).toBeCloseTo(0.97)
    // slabá strana: palba do boku stěny; čelně tentýž rys nepomáhá
    const zboku = { ...s, svazy: s.svazy.map((x) => (x.id === 'h1' ? { ...x, celo: [1, 0, 0] as [number, number, number] } : x)) }, drzi = [rozkaz(s, 'h1')]
    const ztrata = (z: StavBitvy) => { const v = spocti(z, drzi, { zaznam: false, odhad: true }), a = v.ids.indexOf('h1'); return [...v.matice].slice(a * v.pocet * 5, (a + 1) * v.pocet * 5).reduce((x, y) => x + y, 0) }
    expect(ztrata(s2('h1', ['rys:pohrbena'], zboku))).toBeLessThan(ztrata(zboku))
    expect(ztrata(s2('h1', ['rys:pohrbena']))).toBeCloseTo(ztrata(s), 6)
  })
})
