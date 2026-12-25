import { describe, expect, it } from 'vitest'
import { POCATECNI } from '../src/pribeh/postavy'
import { vychody, vytvorSystem } from '../src/system'
import { novaVyprava, opravVypravu, poStretu, poSystemu, skore, stavCesty, zkontrolujVypravu, zmenVSystemu, zvolCestu, type StavVypravy } from '../src/system/pruloma'
import { premyslej } from '../src/system/souper'
import type { StavPlavby } from '../src/system/vnitrek'
import type { Vyprava } from '../src/system/vypravy'

const S = vytvorSystem()
const V = { id: 'zadnivoj', flotila: POCATECNI, palivo: 70, naboje: 80 } as unknown as Vyprava
const nova = (seed = 1) => novaVyprava(V, { seed, obtiznost: 'stredni' })
/** Projde systém bez soupeře k danému východu. */
function prolet(s: StavVypravy, kudy: number): StavVypravy {
  let m = { ...s.stavSystemu!, uskupeni: s.stavSystemu!.uskupeni.filter((u) => u.strana === 'hrac'), miny: [], lhuta: 99 }
  for (const t of m.telesa) if (t.druh === 'majak') t.drzi = null
  m = S.rozkaz(m, 'h1', { typ: 'majak', teleso: vychody(m)[kudy].id }) as typeof m
  while (!m.konec) m = S.hodina(m).po as typeof m
  return { ...s, stavSystemu: m }
}
describe('Průlom', () => {
  it('třemi systémy domů; Maják určuje, kam se letí dál', () => {
    for (let seed = 1; seed <= 5; seed++) {
      let s = nova(seed)
      expect(s.nabidka).toHaveLength(2)
      const typy: string[] = []
      for (let i = 0; i < 3; i++) {
        s = zvolCestu(s, s.nabidka[0].id)
        expect(s.faze).toBe('system')
        typy.push(s.typ)
        const cil = vychody(s.stavSystemu!)[i % 2]
        s = JSON.parse(JSON.stringify(s))
        s = poSystemu(prolet(s, i % 2))
        expect(zkontrolujVypravu(JSON.parse(JSON.stringify(s)))).not.toBeNull()
        if (i < 2) { expect(s.nabidka.map((c) => c.typ)).toEqual([cil.vede]); expect(s.system).toBe(i + 2) }
      }
      expect(new Set(typy).size).toBe(3)
      expect(s.vysledek).toBe('doma')
      expect(s.flotila).toHaveLength(POCATECNI.length)
      const k = skore(s)
      expect(k.celkem).toBe(k.radky.reduce((a, r) => a + r.body, 0))
      expect(k.celkem).toBeGreaterThan(900)
    }
  })
  it('událost u tělesa se propíše na mapu', () => {
    const s = zvolCestu(nova(), nova().nabidka[0].id), lhuta = s.stavSystemu!.lhuta
    const po = zmenVSystemu(s, 'h1', (x) => ({ ...x, palivo: x.palivo - 10, zdrzeni: x.zdrzeni + 2, flotila: x.flotila.filter((f) => f.id !== 'krtci').map((f) => (f.id === 'jezci' ? { ...f, lodi: f.lodi - 3 } : f)) }))
    const u = po.stavSystemu!.uskupeni.find((x) => x.id === 'h1')!
    expect(u.palivo).toBeCloseTo(60, 5)
    expect(po.stavSystemu!.lhuta).toBe(lhuta - 2)
    expect(u.svazy.some((x) => x.id === 'krtci')).toBe(false)
    expect(u.svazy.find((x) => x.id === 'jezci')!.lodi).toBe(23)
    expect(stavCesty(po).flotila).toHaveLength(4)
    expect(s.stavSystemu!.uskupeni[0].svazy).toHaveLength(5)
  })
  it('ztráty systému sečtou miny, boj i události a odečtou vylovené', () => {
    const uber = (s: StavVypravy, svaz: string, o: number): StavVypravy => { const m = structuredClone(s.stavSystemu!); m.uskupeni.find((u) => u.id === 'h1')!.svazy.find((x) => x.id === svaz)!.lodi -= o; return { ...s, stavSystemu: m } }
    const zadna = (s: StavVypravy) => zmenVSystemu(s, 'h1', (x) => ({ ...x, moralka: x.moralka - 1 }))
    let s = zvolCestu(nova(), nova().nabidka[0].id)
    s = uber(s, 'jezci', 5) // miny
    s = zadna(s) // rozhodnutí o člunech nebo událost: flotila se přepíše skutečným stavem
    const po = structuredClone(uber(s, 'jezci', 4).stavSystemu!) // boj
    s = poStretu(s, po, 3)
    s = uber(s, 'jezci', -1) // jedna vylovená
    s = zadna(s)
    s = zmenVSystemu(s, 'h1', (x) => ({ ...x, flotila: x.flotila.map((f) => (f.id === 'krtci' ? { ...f, lodi: f.lodi - 1 } : f)) })) // událost
    s = zmenVSystemu(s, 'h1', (x) => ({ ...x, flotila: [...x.flotila, { ...x.flotila[1], id: 'posila', lodi: 2, maxLodi: 2, vlajkova: false }] })) // posila ztráty nezakryje
    s = poSystemu(prolet(JSON.parse(JSON.stringify(s)), 0))
    expect(s.useky[0].vychod).not.toBeNull()
    expect(s.useky[0].ztraty).toBe(9)
  })
  it('dílna mezi systémy bere ocel podle tažení', () => {
    const s = { ...nova(), ocel: 20 }
    s.flotila[0].lodi -= 10
    const po = opravVypravu(s, 'kovarna', 5)!
    expect(po.ocel).toBe(0); expect(po.flotila[0].lodi).toBe(21)
    expect(opravVypravu(s, 'kovarna', 6)).toBeNull()
  })
  it('poškozený zápis hru neshodí', () => {
    for (const x of [null, 1, {}, { verze: 1 }, { ...nova(), flotila: 3 }, { ...nova(), faze: 'system', stavSystemu: null }]) expect(zkontrolujVypravu(x)).toBeNull()
  })
})
describe('poctivý soupeř', () => {
  it('rozhoduje jen z kontaktů: skutečná poloha hráče jeho rozkazy nezmění', () => {
    const s = S.novy({ seed: 3, obtiznost: 'tezka', sablona: 'gen:obr', flotila: novaVyprava(V, { seed: 1, obtiznost: 'tezka' }).flotila }) as StavPlavby
    const a = S.hodina(s).po as StavPlavby, b = structuredClone(a)
    const u = b.uskupeni.find((x) => x.strana === 'hrac')!
    u.poloha = [20, 3, 20]; u.rychlost = [0, 0, 5]
    expect(premyslej(b, 'souper', b.vnitrek.mysl).rozkazy).toEqual(premyslej(a, 'souper', a.vnitrek.mysl).rozkazy)
  })
})
