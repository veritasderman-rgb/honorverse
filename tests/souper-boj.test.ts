import { describe, expect, test } from 'vitest'
import { coVidi, novaBitva, PASMO, provedKolo, VYZBROJ } from '../src/jadro'
import type { Rozkaz, StavBitvy } from '../src/jadro/typy'
import { naplanuj, poradit, rozestavSoupere } from '../src/souper'

const bitva = (seed: number, velikost: 'sarvatka' | 'bitva' = 'bitva') => rozestavSoupere(novaBitva({ velikost, obtiznost: 'stredni', seed }))
const oba = (s: StavBitvy): Rozkaz[] => [...poradit(s, []), ...naplanuj(s, 'souper')]
const dal = (s: StavBitvy, kol: number) => { for (let i = 0; i < kol && !s.konec; i++) s = provedKolo(s, oba(s)).po; return s }

describe('rozestavení soupeře', () => {
  test('stojí ve svém pásmu, má platnou výzbroj, hráče se nedotkne a pokaždé vyjde stejně', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const pred = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed }), s = rozestavSoupere(pred)
      expect(rozestavSoupere(pred)).toEqual(s)
      expect(s.svazy.filter((x) => x.strana === 'hrac')).toEqual(pred.svazy.filter((x) => x.strana === 'hrac'))
      for (const x of s.svazy.filter((y) => y.strana === 'souper')) {
        expect(-x.poloha[2]).toBeGreaterThanOrEqual(PASMO.od); expect(-x.poloha[2]).toBeLessThanOrEqual(PASMO.do); expect(Math.abs(x.poloha[0])).toBeLessThanOrEqual(PASMO.x)
        expect(VYZBROJ[x.trida].some((v) => v.id === x.vyzbroj)).toBe(true)
      }
    }
  })
  test('volí různé sestavy i výzbroj', () => {
    const v = Array.from({ length: 16 }, (_, i) => bitva(i + 1))
    expect(new Set(v.map((s) => s.sestavy!.souper)).size).toBeGreaterThan(3)
    expect(new Set(v.map((s) => s.svazy.find((x) => x.strana === 'souper' && x.trida === 'krizniky')!.vyzbroj)).size).toBe(3)
  })
})
describe('soupeř hraje jen s tím, co vidí', () => {
  test('třída, výzbroj a počet lodí neurčeného svazu ani skryté miny plán nezmění', () => {
    const s = dal(bitva(4), 1)
    const hrac = s.svazy.find((x) => x.strana === 'hrac' && x.trida === 'krizniky')!
    const a: StavBitvy = { ...s, svazy: s.svazy.map((x) => (x.strana === 'hrac' ? { ...x, urceny: false } : x)), miny: [] }
    const b: StavBitvy = { ...a, svazy: a.svazy.map((x) => (x.id === hrac.id ? { ...x, vyzbroj: 'delova', moralka: 40, jmeno: 'Jiný' } : x)), miny: [{ id: 'm9', strana: 'hrac', poloha: [0, 0, -300], polomer: 95, sila: 1, odhalene: false }] }
    expect(naplanuj(b, 'souper')).toEqual(naplanuj(a, 'souper'))
    expect(coVidi(b, 'souper').miny).toEqual([])
  })
})
describe('přiblížení', () => {
  test('stíhači do 2. kola určí většinu nepřátel', () => {
    let urceno = 0, vse = 0
    for (let seed = 1; seed <= 6; seed++) for (const x of dal(bitva(seed), 2).svazy) if (x.strana === 'hrac') { vse++; if (x.urceny !== false) urceno++ }
    expect(urceno / vse).toBeGreaterThan(0.6)
  }, 30_000)
  test('minonoši položí pole a vlastní svazy v něm nekončí', () => {
    let poli = 0, vlastni = 0
    for (let seed = 1; seed <= 10; seed++) { let s = bitva(seed); for (let k = 0; k < 4 && !s.konec; k++) { const z = provedKolo(s, oba(s)); poli += z.udalosti.filter((u) => u.typ === 'miny' && u.co === 'polozeno').length; for (const u of z.udalosti) if (u.typ === 'miny' && u.co === 'vybuch') { const m = s.miny?.find((x) => x.id === u.pole); if (m && s.svazy.find((x) => x.id === u.svaz)!.strana === m.strana) vlastni++ } s = z.po } }
    expect(poli).toBeGreaterThan(5); expect(vlastni).toBeLessThan(poli)
  }, 60_000)
  test('bitva spěje k rozhodnutí: na čas skončí málokterá', () => {
    let cas = 0
    for (let seed = 1; seed <= 12; seed++) if (dal(bitva(seed, 'sarvatka'), 20).konec!.duvod === 'cas') cas++
    expect(cas).toBeLessThanOrEqual(3)
  }, 90_000)
})
