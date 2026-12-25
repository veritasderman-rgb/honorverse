import { describe, expect, it } from 'vitest'
import { vytvorKampan } from '../src/hra/kampan'
import type { HraStav } from '../src/hra/hra'
import type { StavBitvy } from '../src/jadro/typy'
import type { MisePribehu, Pribeh, RizeniTazeni, StavTazeni } from '../src/tazeni/typy'

const mise = (id: string, n: Partial<MisePribehu> = {}): MisePribehu => ({
  id, cislo: 1, kapitola: 'saturn', nazev: id, misto: 'saturn', popisek: '', uvod: [{ kdo: 'varga', text: 'uvod' }], ukol: [], rada: '', mist: 1,
  zadani: () => ({}) as never, poVyhre: [{ kdo: 'varga', text: 'vyhra' }], poProhre: [], prohraPokracuje: true, odmena: { ocel: 0 }, ...n,
})
const volba = (id: string, ocel: number) => ({ id, text: id, naznak: null, nasledek: { ocel }, odpoved: [] })
const pribeh: Pribeh = {
  nazev: 'x', prolog: [{ kdo: 'vypravec', text: 'a' }], postavy: {}, pocatecni: [],
  mise: [mise('m1', { pred: { id: 'r1', otazka: [], volby: [volba('a', 5)] }, po: { id: 'r2', otazka: [], volby: [volba('b', 7)] } }), mise('m2')],
  konce: [{ id: 'k', nazev: 'Konec', text: [{ kdo: 'varga', text: 'konec' }], epilog: [] }],
}
const svaz = (id: string, vlajkova: boolean) => ({ id, jmeno: id, trida: 'kriniky', lodi: 5, maxLodi: 5, velitel: null, zkusenost: 0, praxe: 0, vylepseni: [], vlajkova }) as never
const rizeni = {
  nove: (o) => ({ verze: 1, ...o, dalsi: 0, flotila: [svaz('b', false), svaz('a', true)], padli: [], ocel: 0, moralka: 80, priznaky: {}, historie: [], konec: null }) as StavTazeni,
  mise: (s) => pribeh.mise[s.dalsi] ?? null, repliky: (_s, r) => r, volby: (_s, r) => r?.volby ?? [],
  rozhodni: (s, r, v) => ({ ...s, ocel: s.ocel + (r.volby.find((x) => x.id === v)!.nasledek.ocel ?? 0) }),
  zadani: () => ({}) as never,
  uzavri: (s, b) => ({ stav: { ...s, dalsi: s.dalsi + 1, historie: [...s.historie, { id: pribeh.mise[s.dalsi]!.id, vyhra: b.konec?.vitez === 'hrac', kol: 1, ztraty: 0, zniceno: 0, vedlejsi: [] }] }, zprava: { vyhra: true, ocel: 0, zmeny: [], ztraceno: [], cile: [] } }),
  oprav: () => null, cenaOpravy: () => 1, vylepsi: () => null, vyzbroj: () => null, konec: () => pribeh.konce[0]!,
} as RizeniTazeni

function hra(ulozene: StavTazeni | null = null) {
  let s = { faze: 'menu', tazeni: null, ulozene, rozhovor: null, vybrane: [], zprava: null, bitva: null } as unknown as HraStav
  const k = vytvorKampan(pribeh, rizeni, { stav: () => s, zmen: (n) => { s = { ...s, ...n } }, zahraj: async () => {}, zaber() {}, uloz() {}, klik() {}, zvukFaze() {} })
  return { k, a: k.akce, get s() { return s } }
}
const vyhra = { kolo: 3, konec: { vitez: 'hrac', duvod: 'cile' }, svazy: [] } as unknown as StavBitvy

describe('průběh tažení', () => {
  it('projde od prologu přes rozhodnutí a bitvy až k epilogu', async () => {
    const h = hra()
    h.a.noveTazeni({ obtiznost: 'stredni', osloveni: 'Admirále' })
    expect(h.s.rozhovor?.klic).toBe('prolog'); h.a.dal(); expect(h.s.faze).toBe('mapa')
    h.a.naBrifink(); h.a.dal(); expect(h.s.rozhovor?.rozhodnuti?.id).toBe('r1')
    h.a.dal(); expect(h.s.faze).toBe('rozhovor') // bez rozhodnutí se dál nejde
    h.a.rozhodni('a'); expect(h.s.faze).toBe('brifink'); expect(h.s.tazeni!.ocel).toBe(5); expect(h.s.vybrane).toEqual(['a'])
    await h.a.zacitMisi(); h.k.poBitve(vyhra); expect(h.s.faze).toBe('zprava')
    h.k.pokracujPoZprave(); h.a.dal(); expect(h.s.rozhovor?.rozhodnuti?.id).toBe('r2'); h.a.rozhodni('b'); expect(h.s.faze).toBe('mapa')
    h.a.naBrifink(); h.a.dal(); await h.a.zacitMisi(); h.k.poBitve(vyhra); h.k.pokracujPoZprave(); h.a.dal()
    expect(h.s.rozhovor?.klic).toBe('konec'); h.a.dal(); expect(h.s.faze).toBe('epilog')
  })
  it('po načtení se rozhodnutí neplatí dvakrát a nedokončené se dohraje', async () => {
    const h = hra()
    h.a.noveTazeni({ obtiznost: 'stredni', osloveni: 'Admirále' }); h.a.dal(); h.a.naBrifink(); h.a.dal(); h.a.rozhodni('a')
    const h2 = hra(h.s.ulozene); h2.a.pokracovat(); h2.a.naBrifink(); h2.a.dal()
    expect(h2.s.faze).toBe('brifink'); expect(h2.s.tazeni!.ocel).toBe(5)
    await h2.a.zacitMisi(); h2.k.poBitve(vyhra)
    const h3 = hra(h2.s.ulozene); h3.a.pokracovat(); expect(h3.s.rozhovor?.klic).toBe('poVyhre'); h3.a.dal(); expect(h3.s.rozhovor?.rozhodnuti?.id).toBe('r2')
  })
  it('zkusit znovu vrátí stav před misí', async () => {
    const h = hra()
    h.a.noveTazeni({ obtiznost: 'stredni', osloveni: 'Admirále' }); h.a.dal(); h.a.naBrifink(); h.a.dal(); h.a.rozhodni('a')
    await h.a.zacitMisi(); h.k.poBitve({ ...vyhra, konec: { vitez: 'souper', duvod: 'cile' } } as StavBitvy)
    h.a.znovuMisi(); expect(h.s.faze).toBe('brifink'); expect(h.s.tazeni!.dalsi).toBe(0); expect(h.s.tazeni!.historie).toHaveLength(0)
  })
})
