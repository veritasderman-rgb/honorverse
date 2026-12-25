import { describe, expect, it } from 'vitest'
import type { Obtiznost } from '../src/jadro/typy'
import { PRIBEH } from '../src/pribeh'
import { dostizeni, vychodiska, vychody, zacaliNasDohanet, type StavPlavby, type Vychodisko } from '../src/system'
import type { StavSystemu } from '../src/system/typy'
import { vytvorTazeni } from '../src/tazeni'
import { konecPreletu, LHUTA, PRELETY, SYSTEM as R, zacniPrelet } from '../src/tazeni/plavba'
import type { StavTazeni } from '../src/tazeni/typy'

const T = vytvorTazeni(PRIBEH)
/** Přelet, ve kterém hráč jen zamíří k východu a při zastavení zvolí `co` (null = nic nedělá). */
function let_(mise: string, obtiznost: Obtiznost, co: Vychodisko['id'] | null, bez: string[] = []) {
  const t0 = T.nove({ obtiznost, osloveni: 'Admirále', seed: 3 }), t: StavTazeni = zacniPrelet({ ...t0, flotila: t0.flotila.filter((x) => !bez.includes(x.id)) }, mise)
  let s = t.plavba!.system!, zastaveni: number | null = null, volba: Vychodisko | undefined, vychodisek: Vychodisko[] = [], stret: number | null = null
  const ven = vychody(s).at(-1)!, prilet = R.predpoved(s, 'h1', { typ: 'majak', teleso: ven.id }).prilet!, k = { typ: 'majak' as const, teleso: ven.id }
  s = R.rozkaz(s, 'h1', k)
  while (!s.konec && s.hodina < LHUTA) {
    const pred: StavSystemu = s, z = R.hodina(s)
    s = z.po
    if (s.stret) { stret = z.udalosti.find((u) => u.typ === 'stret')!.t; break }
    if (zastaveni === null && zacaliNasDohanet(pred, s)) { zastaveni = s.hodina; vychodisek = vychodiska(s, 'h1'); volba = vychodisek.find((x) => x.id === co); if (volba) s = R.rozkaz(s, 'h1', volba.rozkaz) }
    // úkryt: jakmile to vzdají, pokračuje se k východu
    if (volba?.id === 'schovat' && (s as StavPlavby).vnitrek.honic!.vzdal) s = R.rozkaz(s, 'h1', k)
  }
  return { s, t: { ...t, plavba: { ...t.plavba!, system: s } }, zastaveni, vychodisek, stret, prilet }
}
describe('přelety tažení', () => {
  for (const mise of Object.keys(PRELETY)) {
    for (const obtiznost of ['lehka', 'stredni', 'tezka'] as const) it(`${mise}, ${obtiznost}: přímý let se zastaví a bez rozhodnutí nás doženou před cílem`, () => {
      const a = let_(mise, obtiznost, null)
      expect(a.zastaveni).not.toBeNull(); expect(a.zastaveni!).toBeLessThan(5)
      expect(a.stret).not.toBeNull()
      expect(a.prilet - a.stret!).toBeGreaterThan(0.3); expect(a.prilet - a.stret!).toBeLessThan(2)
      expect(a.vychodisek.map((x) => x.id)).toEqual(['pridat', 'schovat', 'bit'])
    })
    it(`${mise}: dá se to zvládnout bez bitvy, každá cesta něco stojí`, () => {
      for (const obtiznost of ['lehka', 'stredni', 'tezka'] as const) for (const bez of [[], ['basta'], ['krtci', 'jestrabi']]) {
        const rychle = let_(mise, obtiznost, 'pridat', bez), tise = let_(mise, obtiznost, 'schovat', bez), popis = `${obtiznost} bez ${bez}`
        expect(rychle.stret, `přidat ${popis}`).toBeNull(); expect(rychle.s.konec?.vysledek, popis).toBe('prosli')
        expect(tise.stret, `schovat ${popis}`).toBeNull(); expect(tise.s.konec?.vysledek, popis).toBe('prosli')
        expect(tise.s.hodina).toBeGreaterThan(rychle.s.hodina)
        // kdo žene, doletí nalačno; kdo se schová, přijde o náskok, ale palivo má
        expect(konecPreletu(rychle.t)!.repliky.some((x) => x.kdo === 'haas'), popis).toBe(true)
        expect(rychle.vychodisek.find((x) => x.id === 'pridat')!.vyjde, popis).toBe(true); expect(tise.vychodisek.find((x) => x.id === 'schovat')!.vyjde, popis).toBe(true)
      }
    })
    it(`${mise}: kdo se chce bít, potká je`, () => {
      const a = let_(mise, 'stredni', 'bit')
      expect(a.stret).not.toBeNull(); expect(a.stret!).toBeLessThan(let_(mise, 'stredni', null).stret!)
    })
  }
  it('bez pronásledovatele se nic nehlásí', () => {
    const t = zacniPrelet(T.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 }), 'majak').plavba!.system as StavPlavby
    expect(dostizeni({ ...t, vnitrek: { ...t.vnitrek, honic: undefined } } as StavSystemu)).toBeNull()
  })
})
