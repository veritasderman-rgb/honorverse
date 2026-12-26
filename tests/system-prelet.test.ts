import { describe, expect, it } from 'vitest'
import type { Obtiznost } from '../src/jadro/typy'
import { PRIBEH } from '../src/pribeh'
import { dostizeni, vychodiska, vychody, zacaliNasDohanet, type StavPlavby, type Vychodisko } from '../src/system'
import type { StavSystemu } from '../src/system/typy'
import { vytvorTazeni } from '../src/tazeni'
import { konecPreletu, PRELETY, SYSTEM as R, zacniPrelet } from '../src/tazeni/plavba'
import { vyhled } from '../src/ui/system.texty'
import type { StavTazeni } from '../src/tazeni/typy'

const T = vytvorTazeni(PRIBEH)
/** Přelet, ve kterém hráč jen zamíří k východu a při zastavení zvolí `co` (null = nic nedělá). */
function let_(mise: string, obtiznost: Obtiznost, co: Vychodisko['id'] | null, bez: string[] = []) {
  const t0 = T.nove({ obtiznost, osloveni: 'Admirále', seed: 3 }), t: StavTazeni = zacniPrelet({ ...t0, flotila: t0.flotila.filter((x) => !bez.includes(x.id)) }, mise)
  let s = t.plavba!.system!, zastaveni: number | null = null, volba: Vychodisko | undefined, vychodisek: Vychodisko[] = [], stret: number | null = null
  const ven = vychody(s).at(-1)!, prilet = R.predpoved(s, 'h1', { typ: 'majak', teleso: ven.id }).prilet!, k = { typ: 'majak' as const, teleso: ven.id }
  s = R.rozkaz(s, 'h1', k)
  while (!s.konec && s.hodina < s.lhuta) {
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
  /** Nerozhodný hráč: do prvního varování nedá žádný rozkaz, pak zvolí `co` a plán dotáhne do konce. */
  function pozdni(mise: string, obtiznost: Obtiznost, co: Vychodisko['id'], bez: string[] = []) {
    const t0 = T.nove({ obtiznost, osloveni: 'Admirále', seed: 3 })
    let s = zacniPrelet({ ...t0, flotila: t0.flotila.filter((x) => !bez.includes(x.id)) }, mise).plavba!.system!, volba: Vychodisko | undefined, honi = 0, od = 0, pal = 0, pustili = 0, naUkryt = 0, stret: number | null = null
    const k = { typ: 'majak' as const, teleso: vychody(s).at(-1)!.id }
    while (!s.konec && s.hodina < s.lhuta) {
      const pred: StavSystemu = s, z = R.hodina(s); s = z.po
      if (s.stret) { stret = z.udalosti.find((u) => u.typ === 'stret')!.t - od; break }
      if (!volba && zacaliNasDohanet(pred, s)) { honi = dostizeni(s)!.hodin; od = s.hodina; pal = s.uskupeni.find((u) => u.id === 'h1')!.palivo; volba = vychodiska(s, 'h1').find((x) => x.id === co)!; s = R.rozkaz(s, 'h1', volba.rozkaz) }
      if (co === 'schovat' && volba && !pustili && (s as StavPlavby).vnitrek.honic!.vzdal) { pustili = s.hodina - od; naUkryt = pal - s.uskupeni.find((u) => u.id === 'h1')!.palivo; s = R.rozkaz(s, 'h1', k) }
    }
    const u = s.uskupeni.find((x) => x.id === 'h1') ?? (s as StavPlavby).vnitrek.prosle![0]
    return { s, volba: volba!, honi, stret, pustili, naUkryt, palivo: pal - u.palivo, hodin: s.hodina - od }
  }
  const PRIPADY = Object.keys(PRELETY).flatMap((m) => [[], ['basta']].map((bez) => [m, bez] as const))
  it('cena úkrytu je za celou cestu až k Majáku a sedí se skutečností', () => {
    for (const [mise, bez] of PRIPADY) {
      const a = pozdni(mise, 'stredni', 'schovat', [...bez]), popis = `${mise} bez ${bez}`
      expect(a.volba.ukryt!.hodin, popis).toBe(a.pustili); expect(Math.abs(a.volba.ukryt!.palivo - a.naUkryt), popis).toBeLessThan(2)
      expect(Math.abs(a.volba.celkem!.palivo - a.palivo), popis).toBeLessThan(3); expect(Math.abs(Math.ceil(a.volba.celkem!.hodin) - a.hodin), popis).toBeLessThanOrEqual(1)
      expect(a.volba.celkem!.palivo).toBeGreaterThan(a.volba.ukryt!.palivo + 5)
    }
  })
  it('kdo jim letí naproti, potká je nejpozději, když by nás dostihli', () => {
    for (const [mise, bez] of PRIPADY) {
      const a = pozdni(mise, 'stredni', 'bit', [...bez]), popis = `${mise} bez ${bez}`, setkani = a.volba.predpoved.setkani!.hodin
      expect(setkani, popis).toBeLessThanOrEqual(a.honi + 0.1); expect(Math.abs(setkani - a.stret!), popis).toBeLessThan(0.4)
    }
  })
  it('„vyjde“ počítá s lhůtou celé cesty a úkryt je i po prvním varování průchozí', () => {
    for (const mise of Object.keys(PRELETY)) {
      const a = pozdni(mise, 'stredni', 'schovat')
      expect(a.volba.vyjde, mise).toBe(true); expect(a.s.konec?.vysledek, mise).toBe('prosli'); expect(a.s.hodina, mise).toBeLessThanOrEqual(a.s.lhuta)
    }
    // o dvě hodiny kratší lhůta: úkryt ji spálí a volba to musí vědět
    const s0 = zacniPrelet(T.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 }), 'majak').plavba!.system!
    const s = { ...R.hodina(R.hodina(s0).po).po, lhuta: 14 }, v = vychodiska(s, 'h1').find((x) => x.id === 'schovat')!
    expect(v.poLhute).toBe(true); expect(v.vyjde).toBe(false); expect(v.predpoved.dostihnou).toBeNull()
    expect(vyhled(v, 12)).toEqual({ text: 'Schovávání spálí lhůtu, hlavní síly dorazí za 12 h.', dobre: false })
  })
  it('bez pronásledovatele se nic nehlásí', () => {
    const t = zacniPrelet(T.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 }), 'majak').plavba!.system as StavPlavby
    expect(dostizeni({ ...t, vnitrek: { ...t.vnitrek, honic: undefined } } as StavSystemu)).toBeNull()
  })
})
