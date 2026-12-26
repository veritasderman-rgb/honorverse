import { describe, it, expect } from 'vitest'
import { Slucovac, MAX_HLASU, PRAVIDLA, hlasitostSalvy, zvukyUdalosti, Intenzita, urovenKola, stopaPlanu, type Druh } from '../src/zvuk/mix'
import type { StavBitvy, Svaz } from '../src/jadro/typy'

const svaz = (id: string, o: Partial<Svaz> = {}) => ({ id, trida: 'krizniky', vlajkova: false, lode: [1, 1, 1, 1], stav: 'boj', ...o }) as Svaz
const bitva = (svazy: Svaz[], kolo = 1) => ({ svazy, kolo }) as StavBitvy
const soubeznych = (s: Slucovac, t: number) => s.hlasy.filter((h) => h.od <= t && h.do > t).length

describe('slučování a limit hlasů', () => {
  it('stejný zvuk v okně se sloučí a jen zesílí, se stropem', () => {
    const s = new Slucovac()
    expect(s.zadej('paprsek', 0, 0, 1, 0.5)?.typ).toBe('novy')
    for (let i = 0; i < 50; i++) expect(s.zadej('paprsek', 0.01, 0, 1, 1)?.typ).not.toBe('novy')
    expect(s.hlasy.length).toBe(1)
    expect(s.hlasy[0].zisk).toBeLessThanOrEqual(PRAVIDLA.paprsek.zisk * 1.4 + 1e-9)
    expect(s.zadej('paprsek', 0.5, 0.5, 1)?.typ).toBe('novy')
  })
  it('nepřekročí limit na druh ani celkem', () => {
    const s = new Slucovac()
    const druhy = Object.keys(PRAVIDLA).filter((d) => !d.startsWith('klik')) as Druh[]
    for (let i = 0; i < 600; i++) {
      const d = druhy[i % druhy.length], t = i * 0.02
      s.zadej(d, t, t, 3)
      expect(soubeznych(s, t)).toBeLessThanOrEqual(MAX_HLASU)
      expect(s.hlasy.filter((h) => h.druh === d && h.do > t).length).toBeLessThanOrEqual(PRAVIDLA[d].hlasu)
    }
  })
  it('při plném počtu důležitý zvuk vytlačí slabší, slabý se zahodí', () => {
    const s = new Slucovac()
    // osm palebných (víc jich naráz být nesmí) a šest ostatních
    const napln: Druh[] = ['flak', 'flak', 'delo', 'delo', 'paprsek', 'paprsek', 'paprsek', 'tezke', 'vybuchMaly', 'vybuchMaly', 'vybuchMaly', 'vybuchVelky', 'vybuchVelky', 'posily']
    napln.forEach((d, i) => s.zadej(d, i * 0.6, 0, 30))
    expect(s.hlasy.length).toBe(MAX_HLASU)
    const r = s.zadej('smrt', 9, 0, 4)
    expect(r?.typ === 'novy' && r.ukradni !== null).toBe(true)
    expect(s.hlasy.filter((h) => h.druh === 'flak').length).toBe(1)
    s.zadej('zlom', 10, 0, 4)
    expect(s.hlasy.filter((h) => h.druh === 'flak').length).toBe(0)
    const plny = new Slucovac()
    napln.slice(2).concat('stanice', 'sekce').forEach((d, i) => plny.zadej(d, i * 0.6, 0, 30))
    expect(plny.hlasy.length).toBe(MAX_HLASU)
    expect(plny.zadej('flak', 11, 0, 0.5)).toBeNull()
  })
  it('při 4× se ředí', () => {
    const pocet = (rychlost: number) => {
      const s = new Slucovac()
      let n = 0
      for (let i = 0; i < 100; i++) if (s.zadej('delo', i * 0.05, i * 0.05, 0.5, 1, rychlost)?.typ === 'novy') n++
      return n
    }
    expect(pocet(4)).toBeLessThan(pocet(1) / 2)
  })
  it('hlasitost roste s počtem lodí i zásahy', () => {
    expect(hlasitostSalvy(80, 1)).toBeGreaterThan(hlasitostSalvy(5, 1))
    expect(hlasitostSalvy(30, 1)).toBeGreaterThan(hlasitostSalvy(30, 0))
    expect(hlasitostSalvy(1000, 1)).toBeLessThanOrEqual(1)
  })
})

describe('události a hudba', () => {
  const b = bitva([svaz('h1', { trida: 'bitevni' }), svaz('s1', { trida: 'stihaci' }), svaz('h2', { vlajkova: true })])
  it('torpédo má start a pozdější zásah, sestřelená salva zásah nemá', () => {
    const u = { typ: 'palba', t: 1, od: 's1', na: 'h1', zbran: 'torpedo', pocet: 20, zasah: 0.5, smer: 'bok', let: 4, sestreleno: 0 } as const
    expect(zvukyUdalosti(u, b, 2).map((p) => [p.druh, p.za])).toEqual([['torpedo', 0], ['torpedoLet', 0.3], ['zasahTorpeda', 2]])
    expect(zvukyUdalosti({ ...u, sestreleno: 20 }, b, 1).map((p) => p.druh)).not.toContain('zasahTorpeda')
  })
  it('smrt bitevní lodi zní jinak než stíhače', () => {
    expect(zvukyUdalosti({ typ: 'ztrata', t: 0, svaz: 'h1', lod: 0, smer: 'bok' }, b, 1)[0].druh).toBe('smrt')
    expect(zvukyUdalosti({ typ: 'ztrata', t: 0, svaz: 's1', lod: 0, smer: 'bok' }, b, 1)[0].druh).toBe('vybuchMaly')
  })
  it('intenzita roste hustotou, zlomem a vlajkovou lodí', () => {
    const i = new Intenzita()
    i.zacni(urovenKola(b))
    expect(i.uroven).toBe(0)
    for (let k = 0; k < 30; k++) i.udalost({ typ: 'posily', t: k * 0.1, svaz: 's1' }, b)
    expect(i.uroven).toBe(1)
    i.udalost({ typ: 'zlom', t: 5, svaz: 's1' }, b)
    expect(i.uroven).toBe(2)
    expect(urovenKola(bitva([svaz('h2', { vlajkova: true, lode: [1, 0, 0, 0] })]))).toBe(2)
  })
})
