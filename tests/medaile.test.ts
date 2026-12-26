import { beforeEach, describe, expect, it } from 'vitest'
import { denniBitva } from '../src/hra/denni'
import { MEDAILE, vyhodnotBitvu, vyhodnotTazeni, type OBitve, type Postup } from '../src/hra/medaile'
import { novaBitva } from '../src/jadro'
import type { StavBitvy, Udalost, Vysledek, ZaznamKola } from '../src/jadro/typy'
import type { StavTazeni } from '../src/tazeni/typy'
import { KLIC, nacti, serie, zahajDenni, zapisBitvu, zapisTazeni, zkontroluj, prazdne } from '../src/ui/zaznamy.uloziste'

const nula: Postup = { bitvy: 0, zniceno: 0, torpeda: 0, serie: 0, denniVyhry: 0 }
const vysledek = (vitez: Vysledek['vitez'], duvod: Vysledek['duvod'] = 'rozprasen'): Vysledek => ({ vitez, duvod, ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } })
const zaklad = () => novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 5 })
function kolo(pred: StavBitvy, o: Partial<ZaznamKola> = {}): ZaznamKola {
  return { kolo: 1, delka: 20, pred, po: structuredClone(pred), rozkazy: [], snimky: [], udalosti: [], bilance: {}, ...o }
}
function bitva(vitez: Vysledek['vitez'] = 'hrac', uprav?: (b: StavBitvy) => void, historie?: (b: StavBitvy) => ZaznamKola[]): OBitve {
  const b = zaklad()
  uprav?.(b)
  b.konec = vysledek(vitez)
  return { bitva: b, historie: historie ? historie(b) : [kolo(zaklad())] }
}
const ma = (o: OBitve, id: string, p = nula) => vyhodnotBitvu(o, p).includes(id)

describe('medaile', () => {
  it('je jich 24, tři tajné, bez opakování', () => {
    expect(MEDAILE).toHaveLength(24)
    expect(MEDAILE.filter((m) => m.tajna)).toHaveLength(3)
    expect(new Set(MEDAILE.map((m) => m.id)).size).toBe(24)
    expect(new Set(MEDAILE.map((m) => m.jmeno)).size).toBe(24)
    for (const m of MEDAILE) expect(!!m.cil).toBe(!!m.z)
  })
  it('neskončená bitva nedá nic a porážka nedá medaile za výhru', () => {
    expect(vyhodnotBitvu({ bitva: zaklad(), historie: [] }, nula)).toEqual([])
    expect(vyhodnotBitvu(bitva('souper'), nula)).toEqual([])
  })
  it('ztráty bitevních lodí a flotily', () => {
    expect(ma(bitva(), 'trupy')).toBe(true)
    expect(ma(bitva(), 'doma')).toBe(true)
    const o = bitva('hrac', (b) => { b.svazy.find((s) => s.strana === 'hrac' && s.trida === 'bitevni')!.lode[1] = 0 })
    expect(ma(o, 'trupy')).toBe(false)
    expect(ma(bitva('hrac', (b) => { for (const s of b.svazy) if (s.strana === 'hrac') s.lode.fill(0, 0, Math.ceil(s.lode.length / 2)) }), 'doma')).toBe(false)
  })
  it('slabší flotila, poslední svaz, kolo výhry', () => {
    expect(ma(bitva(), 'david')).toBe(false)
    const slaba = bitva('hrac', undefined, () => { const b = zaklad(); for (const s of b.svazy) if (s.strana === 'hrac') s.lode.length = Math.ceil(s.lode.length * 0.7); return [kolo(b)] })
    expect(ma(slaba, 'david')).toBe(true)
    expect(ma(bitva(), 'jediny')).toBe(false)
    expect(ma(bitva('hrac', (b) => { b.svazy.filter((s) => s.strana === 'hrac').slice(1).forEach((s) => { s.stav = 'pryc' }) }), 'jediny')).toBe(true)
    expect(ma(bitva('hrac', (b) => { b.kolo = 6 }), 'obed')).toBe(true)
    expect(ma(bitva('hrac', (b) => { b.kolo = 7 }), 'obed')).toBe(false)
  })
  it('zlom jedinou podélnou palbou chce morálku před zásahem a rychlý zlom', () => {
    const s = (moralka: number, za: number) => bitva('hrac', undefined, (b) => [kolo(b, {
      snimky: [{ t: 0, obsazeni: 0, svazy: { s1: { poloha: [0, 0, 0], celo: [0, 0, 1], prechod: 1, zivych: 5, moralka, stav: 'boj' } } }],
      udalosti: [{ typ: 'podelna', t: 3, od: 'h1', na: 's1', smer: 'bok' }, { typ: 'zlom', t: 3 + za, svaz: 's1' }],
    })])
    expect(ma(s(40, 1.5), 'rana')).toBe(true)
    expect(ma(s(10, 1.5), 'rana')).toBe(false)
    expect(ma(s(40, 4), 'rana')).toBe(false)
  })
  it('zásahy shora, obrat, stanice a zásahy velení', () => {
    const shora = (n: number) => bitva('hrac', undefined, (b) => [kolo(b, { udalosti: Array.from({ length: n }, (_, i): Udalost => ({ typ: 'podelna', t: i, od: 'h1', na: 's1', smer: 'shora' })) })])
    expect(ma(shora(8), 'strop')).toBe(true)
    expect(ma(shora(7), 'strop')).toBe(false)
    const zle = bitva('hrac', undefined, (b) => { const po = structuredClone(b); for (const s of po.svazy) if (s.strana === 'hrac') s.lode.fill(0, 0, Math.ceil(s.lode.length * 0.3)); return [kolo(zaklad(), { po })] })
    expect(ma(zle, 'obrat')).toBe(true)
    const drzim = (n: number) => bitva('hrac', undefined, (b) => Array.from({ length: n }, () => { const po = structuredClone(b); po.stanice.drzi = 'hrac'; return kolo(b, { po }) }))
    expect(ma(drzim(4), 'najem')).toBe(true)
    expect(ma(drzim(3), 'najem')).toBe(false)
    expect(ma(bitva(), 'kapsy')).toBe(true)
    expect(ma(bitva('hrac', undefined, (b) => [kolo(b, { rozkazy: [{ svaz: 'h1', kam: null, formace: 'stena', postoj: 'drzet', cil: null, kryje: null, zasah: 'vzpruha' }] })]), 'kapsy')).toBe(false)
  })
  it('číselné a tajné', () => {
    expect(ma(bitva('souper'), 'srot', { ...nula, zniceno: 2000 })).toBe(true)
    expect(ma(bitva('souper'), 'tyden', { ...nula, serie: 6 })).toBe(false)
    expect(ma(bitva('nikdo'), 'remiza')).toBe(true)
    const b = zaklad(); b.konec = vysledek('souper', 'vzdal')
    expect(vyhodnotBitvu({ bitva: b, historie: [] }, nula)).toEqual(['obedpauza'])
  })
  it('tažení: dokončení a bez padlého velitele', () => {
    const t = { konec: 'navrat', padli: [{ jmeno: 'Sentry', velitel: null, mise: 'm1' }] } as unknown as StavTazeni
    expect(vyhodnotTazeni(t)).toEqual(['domu', 'cely'])
    expect(vyhodnotTazeni({ ...t, padli: [{ jmeno: 'Sentry', velitel: 'sip', mise: 'm1' }] })).toEqual(['domu'])
    expect(vyhodnotTazeni({ ...t, konec: null })).toEqual([])
  })
})

describe('záznamy', () => {
  const sklad = new Map<string, string>()
  beforeEach(() => {
    sklad.clear()
    globalThis.localStorage = { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => { sklad.set(k, v) }, removeItem: (k: string) => { sklad.delete(k) } } as Storage
  })
  it('poškozený nebo cizí zápis se tváří prázdně', () => {
    for (const x of ['nesmysl', '{"verze":9}', '[]', 'null']) { sklad.set(KLIC, x); expect(nacti()).toEqual(prazdne()) }
    expect(zkontroluj({ verze: 1, bitvy: 'x', denni: { a: 5 }, medaile: { prvni: 3 } })).toEqual(prazdne())
  })
  it('denní pokus je jeden a série počítá dohrané dny', () => {
    const den = (d: string, oficialni: boolean) => {
      const b = denniBitva(d); b.konec = vysledek('hrac')
      return zapisBitvu({ bitva: b, historie: [kolo(denniBitva(d))] }, 'denni', { datum: d, oficialni }, d)
    }
    expect(zahajDenni('2026-12-01')).toBe(true)
    expect(zahajDenni('2026-12-01')).toBe(false)
    expect(serie(nacti(), '2026-12-01')).toBe(0)
    den('2026-12-01', true)
    const body = nacti().denni['2026-12-01']!.body
    den('2026-12-01', false) // trénink nic nepřepíše
    expect(nacti().denni['2026-12-01']!.body).toBe(body)
    expect(nacti().denniVyhry).toBe(1)
    den('2026-12-02', true); den('2026-12-03', true)
    expect(serie(nacti(), '2026-12-04')).toBe(3)
    expect(serie(nacti(), '2026-12-05')).toBe(0)
    expect(nacti().nejSerie).toBe(3)
  })
  it('rychlá bitva zapíše rekord a medaili jen jednou', () => {
    const o = bitva()
    const a = zapisBitvu(o, 'rychla', null, '2026-12-01')
    expect(a.medaile).toContain('prvni')
    expect(a.rekord).toBe(false)
    expect(zapisBitvu(o, 'rychla', null, '2026-12-02').medaile).not.toContain('prvni')
    expect(nacti().bitvy).toBe(2)
    expect(nacti().nej['bitva|stredni']!.body).toBe(a.body)
  })
  it('dokončené tažení se uloží i s medailí', () => {
    const t = { konec: 'navrat', padli: [], priznaky: {} } as unknown as StavTazeni
    expect(zapisTazeni(t)).toEqual(['domu', 'cely'])
    expect(Object.keys(nacti().konce)).toHaveLength(1)
  })
  it('bez úložiště hra nespadne a drží se v paměti', () => {
    globalThis.localStorage = { getItem: () => { throw new Error('ne') }, setItem: () => { throw new Error('ne') } } as unknown as Storage
    expect(() => zapisBitvu(bitva(), 'rychla', null)).not.toThrow()
    expect(nacti().bitvy).toBe(1)
  })
})
