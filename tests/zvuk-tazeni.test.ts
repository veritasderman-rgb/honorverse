import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { PRAVIDLA, hudbaFaze, kdeOdKamery, prostor, stopaPlanu, zmenyKola, zvukyUdalosti, type Stopa } from '../src/zvuk/mix'
import { RECEPTY } from '../src/zvuk/synteza'
import { ziskMotoru } from '../src/zvuk/motory'
import type { Kousek, StavBitvy } from '../src/jadro/typy'
import type { Faze } from '../src/hra/hra'

const b = (o: object = {}) => ({ svazy: [], misto: 'mars', konec: null, stanice: { rezim: 'pevnost', sekce: [{ id: 'j', druh: 'jadro', trup: 1 }, { id: 's', druh: 'stit', trup: 1 }, { id: 'd', druh: 'dok', trup: 1 }] }, ...o }) as unknown as StavBitvy

describe('hudba tažení', () => {
  it('každá fáze má skladbu a soubor existuje', () => {
    const faze: Exclude<Faze, 'prehravani' | 'nahravani'>[] = ['rozhovor', 'mapa', 'brifink', 'lodenice', 'zprava', 'epilog', 'menu', 'planovani', 'shrnuti', 'konec']
    const stopy = new Set<Stopa>(['boj-1', 'boj-2', 'boj-3'])
    for (const f of faze) for (const vyhra of [true, false, undefined]) stopy.add(hudbaFaze(f, { bitva: b(), vyhra })!)
    for (const m of ['saturn', 'jupiter', 'mars', 'zeme'] as const) stopy.add(stopaPlanu(m))
    for (const s of stopy) expect(existsSync(`public/audio/hudba-${s}.mp3`), s).toBe(true)
  })
  it('každý svět plánuje jinou barvou', () => {
    expect(new Set((['saturn', 'jupiter', 'mars', 'zeme'] as const).map((m) => stopaPlanu(m))).size).toBe(4)
  })
  it('po prohře je smutek, na konci mise fanfára', () => {
    expect(hudbaFaze('rozhovor', { vyhra: false })).toBe('smutek')
    expect(hudbaFaze('zprava', { vyhra: true })).toBe('nadeje')
    expect(hudbaFaze('epilog', { nalada: 'klid' })).toBe('klid')
    expect(hudbaFaze('shrnuti', { bitva: b({ konec: { vitez: 'souper' } }) })).toBe('porazka')
  })
  it('public/audio: ani jedna sada (plná, telefonní -m) nepřeroste 20 MB', () => {
    // zařízení si bere jen jednu ze sad, takže se počítají zvlášť
    const sada = (telefon: boolean) => readdirSync('public/audio').filter((f) => f.endsWith('-m.mp3') === telefon).reduce((a, f) => a + statSync(`public/audio/${f}`).size, 0)
    for (const x of [false, true]) expect(sada(x)).toBeLessThan(20e6)
  })
})

describe('efekty a prostor', () => {
  it('každý zvuk má pravidlo i recept, každý kousek vlastní', () => {
    expect(Object.keys(RECEPTY).sort()).toEqual(Object.keys(PRAVIDLA).sort())
    for (const k of ['prulet', 'zed', 'salva', 'navnada', 'oprava', 'ruseni', 'lov', 'slib'] as Kousek[]) {
      expect(zvukyUdalosti({ typ: 'kousek', t: 0, svaz: 'h1', kousek: k }, b(), 1)[0].druh).toBe(`k-${k}`)
    }
  })
  it('jádro, štít a obyčejná sekce zní různě', () => {
    const z = (sekce: string) => zvukyUdalosti({ typ: 'sekce', t: 0, sekce }, b(), 1).map((p) => p.druh)
    expect([z('j'), z('s'), z('d')]).toEqual([['jadro'], ['sekce', 'stitPad'], ['sekce']])
  })
  it('z dálky tišeji, temněji a velká rána později a hlouběji', () => {
    const blizko = prostor('vybuchVelky', { dalka: 0, pan: -1 }), daleko = prostor('vybuchVelky', { dalka: 1, pan: 1 })
    expect(daleko.zisk).toBeLessThan(blizko.zisk)
    expect(daleko.vysky).toBeLessThan(blizko.vysky / 5)
    expect([blizko.za, blizko.ladeni]).toEqual([0, 1])
    expect(daleko.za).toBeGreaterThan(0.4)
    expect(daleko.ladeni).toBeLessThan(0.8)
    expect(blizko.pan).toBeLessThan(0); expect(daleko.pan).toBeGreaterThan(0)
    expect(prostor('paprsek', { dalka: 1, pan: 0 }).za).toBe(0)
  })
  it('kamera: vpravo je kladné, dálka 0..1', () => {
    expect(kdeOdKamery([100, 0, 0], [0, 0, 0], [1, 0, 0])).toEqual({ dalka: 0, pan: 1 })
    expect(kdeOdKamery([0, 0, -5000], [0, 0, 0], [1, 0, 0])).toEqual({ dalka: 1, pan: 0 })
  })
  it('cíle a přeběhnutí se poznají z rozdílu stavů', () => {
    const c = (stav: string) => ({ mise: { cile: [{ id: 'a', stav }] } })
    const pred = b({ ...c('bezi'), svazy: [{ id: 's1', strana: 'souper' }] })
    expect(zmenyKola(pred, b({ ...c('splnen'), svazy: [{ id: 's1', strana: 'hrac' }] })).map((z) => z.efekt)).toEqual(['prebeh', 'cilSplnen'])
    expect(zmenyKola(pred, pred)).toEqual([])
  })
  it('motory zblízka zesílí a zůstanou tiché', () => {
    expect(ziskMotoru(1)).toBeGreaterThan(ziskMotoru(0) * 3)
    expect(ziskMotoru(1)).toBeLessThan(0.2)
  })
})
