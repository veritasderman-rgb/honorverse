import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import {
  MAX_PALEBNYCH, PALEBNE, PRAVIDLA, Rozhodujici, STOPY_PLAVBY, Slucovac, casMinuti, hudbaFaze, naladaPlavby, pingyKontaktu, zvukyPlavby, zvukyUdalosti, type Druh,
} from '../src/zvuk/mix'
import { RECEPTY } from '../src/zvuk/synteza'
import type { StavBitvy, Udalost, Zbran } from '../src/jadro/typy'
import type { StavSystemu } from '../src/system/typy'

const svaz = (id: string, strana: string, trida: string, o: object = {}) => ({ id, strana, trida, stav: 'boj', prilet: 0, hladina: 0, poloha: [0, 0, strana === 'hrac' ? 300 : -300], ...o })
const bitva = (svazy: object[]) => ({ svazy, kolo: 1 }) as unknown as StavBitvy
const b = bitva([svaz('h1', 'hrac', 'bitevni'), svaz('h2', 'hrac', 'stihaci'), svaz('s1', 'souper', 'torpedovci'), svaz('s2', 'souper', 'fregaty')])
const palba = (zbran: Zbran, o: object = {}) => ({ typ: 'palba', t: 1, od: 'h1', na: 's1', zbran, pocet: 20, zasah: 0.5, smer: 'celo', let: 0, sestreleno: 0, ...o }) as Extract<Udalost, { typ: 'palba' }>
const druhy = (u: Udalost, r = 1) => zvukyUdalosti(u, b, r).map((p) => p.druh)

describe('každá zbraň má vlastní zvuk', () => {
  it('pět zbraní, pět různých zvuků; miny mluví vlastní událostí', () => {
    const z = (['paprsek', 'tezke', 'torpedo', 'flak', 'delo'] as Zbran[]).map((x) => druhy(palba(x))[0])
    expect(z).toEqual(['paprsek', 'tezke', 'torpedo', 'flak', 'delo'])
    expect(druhy(palba('miny'))).toEqual([])
  })
  it('těžká děla: rána a teprve po letu náraz', () => {
    const [rana, naraz] = zvukyUdalosti(palba('tezke'), b, 1)
    expect([rana!.druh, naraz!.druh]).toEqual(['tezke', 'tezkeNaraz'])
    expect(naraz!.za).toBeGreaterThan(1)
    expect(druhy(palba('tezke', { zasah: 0 }))).toEqual(['tezke'])
  })
  it('torpédo: odpal, let utnutý dopadem, sestřelení a náraz', () => {
    const p = zvukyUdalosti(palba('torpedo', { let: 4, sestreleno: 5 }), b, 1)
    expect(p.map((x) => x.druh)).toEqual(['torpedo', 'torpedoLet', 'sestrel', 'zasahTorpeda'])
    expect(p[1]!.za + p[1]!.trvani!).toBeCloseTo(p[3]!.za)
  })
  it('miny: položení s pípáním, výbuch, odstřel; průzkum: určení a prozrazení', () => {
    const m = (co: string) => druhy({ typ: 'miny', t: 0, co, pole: 'm', svaz: 'h1', poloha: [0, 0, 0] } as Udalost)
    expect([m('polozeno'), m('vybuch'), m('zniceno')]).toEqual([['minaPolozit', 'minaPipani'], ['minaVybuch'], ['minaOdstrel']])
    expect(druhy({ typ: 'urcen', t: 0, svaz: 's1', kdo: 'h1' })).toEqual(['urceni'])
    expect(druhy({ typ: 'urcen', t: 0, svaz: 'h1', kdo: 's1' })).toEqual(['prozrazeni'])
  })
  it('neurčené kontakty pípnou podle hladiny, každá jednou', () => {
    const k = bitva([svaz('s1', 'souper', 'fregaty', { urceny: false, hladina: 1 }), svaz('s2', 'souper', 'fregaty', { urceny: false, hladina: -1 }), svaz('s3', 'souper', 'fregaty', { urceny: false, hladina: 1 }), svaz('s4', 'souper', 'fregaty')])
    expect(pingyKontaktu(k).map((p) => p.druh)).toEqual(['kontaktDole', 'kontaktNahore'])
  })
})

describe('mix velké bitvy', () => {
  it('rozhodující zbraň je naplno, ostatní ustoupí', () => {
    const r = new Rozhodujici()
    r.salva(palba('tezke', { pocet: 40 }), b)
    expect(r.salva(palba('delo', { od: 'h2', pocet: 10, t: 1.1 }), b)).toBeLessThan(0.5)
    expect(r.salva(palba('tezke', { pocet: 40, t: 1.2 }), b)).toBeGreaterThan(1)
    expect(r.zbran).toBe('tezke')
    // po pár vteřinách bez děl rozhoduje, co pálí teď
    expect(r.salva(palba('delo', { od: 'h2', t: 8 }), b)).toBe(1)
  })
  it('palebných zvuků naráz jen omezeně a vypadávají ty nejtišší', () => {
    const s = new Slucovac()
    for (let i = 0; i < 200; i++) s.zadej(PALEBNE[i % PALEBNE.length]!, i * 0.07, i * 0.07, 3, 0.4)
    const t = 199 * 0.07
    expect(s.hlasy.filter((h) => PALEBNE.includes(h.druh) && h.od <= t && h.do > t).length).toBeLessThanOrEqual(MAX_PALEBNYCH)
    const plny = new Slucovac()
    ;(['paprsek', 'paprsek', 'paprsek', 'delo', 'delo', 'flak', 'flak', 'sestrel'] as Druh[]).forEach((d, i) => plny.zadej(d, i * 0.6, 0, 30, 0.45))
    const r = plny.zadej('tezke', 6, 0, 2, 1.1)
    expect(r?.typ === 'novy' && r.ukradni !== null).toBe(true)
  })
})

const system = (kontakty: object[]) => ({ uskupeni: [{ id: 'h', strana: 'hrac', poloha: [0, 0, 0] }, { id: 's', strana: 'souper', poloha: [9, 0, 0] }], kontakty: { hrac: kontakty, souper: [] } }) as unknown as StavSystemu
const kontakt = (x: number, ztraceny = false) => ({ id: 's', videno: [x, 0, 0], rychlost: [0, 0, 0], stari: 0, ztraceny })

describe('mapa systému', () => {
  it('klid, napětí, pronásledování s hysterezí', () => {
    expect(naladaPlavby(system([]))).toBe('klid')
    expect(naladaPlavby(system([kontakt(5, true)]))).toBe('klid')
    expect(naladaPlavby(system([kontakt(20)]))).toBe('napeti')
    expect(naladaPlavby(system([kontakt(11)]), 'napeti')).toBe('napeti')
    expect(naladaPlavby(system([kontakt(11)]), 'lov')).toBe('lov')
  })
  it('skladby plavby existují a fáze boje se nemění', () => {
    for (const s of Object.values(STOPY_PLAVBY)) expect(existsSync(`public/audio/hudba-${s}.mp3`), s).toBe(true)
    expect(hudbaFaze('rozestaveni', {})).toBe('plan-1')
  })
  it('události plavby mají zvuk, průlet má Doppler, cizí miny neslyšíme', () => {
    const s = system([])
    const z = (u: object) => zvukyPlavby(u as never, s).map((p) => p.druh)
    expect(z({ typ: 'kontakt', novy: true })).toEqual(['kontaktNovy'])
    expect(z({ typ: 'stret', stret: { druh: 'prulet' } })).toEqual(['stretVystraha', 'rychlyPrulet'])
    expect(z({ typ: 'miny', uskupeni: 's' })).toEqual([])
    expect(z({ typ: 'miny', uskupeni: 'h' })).toEqual(['minaVybuch'])
    for (const d of ['zazeh', 'tise', 'vlnaSvetla', 'hodina', 'zvednout', 'polozit', 'vyzbroj', 'sestava'] as Druh[]) {
      expect(RECEPTY[d], d).toBeDefined(); expect(PRAVIDLA[d], d).toBeDefined()
    }
  })
  it('průlet v boji: čas minutí z unášení', () => {
    const p = bitva([svaz('h1', 'hrac', 'bitevni', { unasi: [0, -600] }), svaz('s1', 'souper', 'fregaty', { unasi: [0, 600] })])
    expect(casMinuti(p)).toBeCloseTo(10)
    expect(casMinuti(b)).toBeNull()
  })
})
