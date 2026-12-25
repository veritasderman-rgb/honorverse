import { describe, expect, it } from 'vitest'
import { provedKolo, novaMise, zkontrolujZadani } from '../src/jadro'
import { POCATECNI } from '../src/pribeh/postavy'
import { cekajiCluny, predpoved, vytvorSystem, TYPY, RUCNI, vychody, kdyMeUvidi, SVETLO } from '../src/system'
import { kdeBylo, svetloZ, vZakrytu, zapisStopu } from '../src/system/svetlo'
import { delka, vzdal } from '../src/system/vektor'
import type { StavPlavby, Stopa } from '../src/system/vnitrek'
import type { StavSystemu, Stret } from '../src/system/typy'
import type { SvazTazeni } from '../src/tazeni/typy'

const flotila = (): SvazTazeni[] => POCATECNI.map((x, i) => ({ id: x.id, jmeno: x.jmeno, trida: x.trida, lodi: x.lodi, maxLodi: x.lodi, velitel: x.velitel ?? null, zkusenost: x.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
const S = vytvorSystem()
const novy = (sablona = 'gen:obr', seed = 1, obtiznost: 'lehka' | 'stredni' | 'tezka' = 'stredni') => S.novy({ seed, obtiznost, sablona, flotila: flotila() })
const bezSoupere = (s: StavSystemu): StavSystemu => ({ ...s, uskupeni: s.uskupeni.filter((u) => u.strana === 'hrac'), kontakty: { hrac: [], souper: [] }, miny: [] })
const VSE = [...Object.keys(RUCNI), ...Object.keys(TYPY).map((t) => `gen:${t}`)]

describe('pohyb', () => {
  it('bez rozkazu letí rovně a zadarmo', () => {
    const s = bezSoupere(novy()), z = S.hodina(s), a = s.uskupeni[0], b = z.po.uskupeni[0]
    for (let i = 0; i < 3; i++) expect(b.poloha[i]).toBeCloseTo(a.poloha[i] + a.rychlost[i], 6)
    expect(b.palivo).toBe(a.palivo)
    expect(z.drahy.h1).toHaveLength(25)
  })
  it('předpověď sedí s tím, co se stane', () => {
    let s = bezSoupere(novy())
    const cil = vychody(s)[0], r = { typ: 'majak' as const, teleso: cil.id }, p = S.predpoved(s, 'h1', r)
    s = S.rozkaz(s, 'h1', r)
    const h = [S.hodina(s)]
    h.push(S.hodina(h[0].po)); h.push(S.hodina(h[1].po))
    expect(p.draha).toHaveLength(73)
    expect(vzdal(p.draha[72], h[2].po.uskupeni[0].poloha)).toBeLessThan(0.01)
    let k = h[2].po, n = 3
    while (!k.konec && n < 40) { k = S.hodina(k).po; n++ }
    expect(k.konec?.vysledek).toBe('prosli')
    expect(Math.abs(n - p.prilet!)).toBeLessThanOrEqual(1)
  })
  it('zrychlí jen o tolik, co dovolí nejpomalejší svaz, a kdo ho odpojí, je rychlejší', () => {
    const s = bezSoupere(novy()), kam = [20, 0, -20] as [number, number, number]
    const cely = S.predpoved(s, 'h1', { typ: 'let', kam, rychlost: 7 })
    const d = S.rozdel(s, 'h1', ['basta'])!
    expect(d.uskupeni).toHaveLength(2)
    expect(S.predpoved(d, 'h1', { typ: 'let', kam, rychlost: 7 }).dosah.polomer).toBeGreaterThan(cely.dosah.polomer * 1.05)
    expect(S.spoj(d, 'h1', 'h2')!.uskupeni[0].svazy).toHaveLength(5)
  })
  it('nemění vstupní stav a je deterministický', () => {
    const s = novy('saturn', 5), pred = JSON.stringify(s), a = S.hodina(s), b = S.hodina(JSON.parse(pred))
    expect(JSON.stringify(s)).toBe(pred)
    expect(JSON.stringify(a.po)).toBe(JSON.stringify(b.po))
  })
})
describe('světlo', () => {
  it('obraz je starý právě o cestu světla', () => {
    const st: Record<string, Stopa> = {}
    for (let i = 0; i <= 48; i++) zapisStopu(st, 'x', i / 24, [30 + i / 6, 0, 0], [4, 0, 0], 0)
    const o = svetloZ(st.x, [0, 0, 0], 2)
    expect((2 - o.t) * SVETLO).toBeCloseTo(vzdal(o.p, [0, 0, 0]), 2)
    expect(kdeBylo(st.x, 1.02).p[0]).toBeCloseTo(30 + 4 * 1.02, 2)
  })
  it('těleso zakrývá', () => {
    const t = [{ id: 'p', druh: 'planeta' as const, jmeno: 'P', poloha: [0, 0, 0] as [number, number, number], polomer: 2 }]
    expect(vZakrytu([-10, 0, 0], [10, 0, 0], t)).not.toBeNull()
    expect(vZakrytu([-10, 0, 0], [10, 0, 6], t)).toBeNull()
  })
  it('kontakt ukazuje minulost a nejistota po ztrátě roste', () => {
    let s = novy('gen:prazdny', 3)
    const k = s.kontakty.hrac.find((x) => !x.ztraceny)!, u = s.uskupeni.find((x) => x.id === k.id)!
    expect(k.stari).toBeCloseTo(vzdal(k.videno, s.uskupeni[0].poloha) / SVETLO, 2)
    expect(kdyMeUvidi(s, 'h1').length).toBe(s.kontakty.hrac.length)
    void u
    // kontakt zmizí z dohledu
    s = structuredClone(s)
    ;(s as StavPlavby).vnitrek.dohled = 0.01
    const a = S.hodina(s).po, b = a.stret ? a : S.hodina(a).po, ka = a.kontakty.hrac.find((x) => x.id === k.id)!, kb = b.kontakty.hrac.find((x) => x.id === k.id)!
    expect(ka.ztraceny).toBe(true)
    expect(kb.nejistota).toBeGreaterThanOrEqual(ka.nejistota)
  })
})
describe('systémy', () => {
  for (const id of VSE) it(`${id}: platí`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = novy(id, seed)
      expect(new Set(s.telesa.map((t) => t.id)).size).toBe(s.telesa.length)
      expect(vychody(s).length).toBeGreaterThan(0)
      const v = s.telesa.filter((t) => t.druh === 'slunce' || t.druh === 'planeta')
      for (const t of s.telesa) {
        expect(Math.abs(t.poloha[0])).toBeLessThanOrEqual(32); expect(Math.abs(t.poloha[1])).toBeLessThanOrEqual(8); expect(Math.abs(t.poloha[2])).toBeLessThanOrEqual(32)
        if (t.druh !== 'pas') for (const x of v) if (x !== t) expect(vzdal(x.poloha, t.poloha)).toBeGreaterThan(x.polomer + t.polomer)
      }
      expect(s.uskupeni.filter((u) => u.strana === 'souper').length).toBeGreaterThanOrEqual(2)
      const ids = s.uskupeni.flatMap((u) => u.svazy.map((x) => x.id))
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})
const st0 = (s: StavSystemu): Stret => ({ id: 'b9', hrac: 'h1', souper: 's-ragna', poloha: s.uskupeni[0].poloha, druh: 'souboj', rychlost: 1, uhel: 'celne', prekvapeny: null, teleso: null, miny: [] })
describe('střety', () => {
  const st = (s: StavSystemu, o: Partial<Stret>): Stret => ({ id: 'b9', hrac: 'h1', souper: s.uskupeni.find((u) => u.strana === 'souper')!.id, poloha: s.uskupeni[0].poloha, druh: 'souboj', rychlost: 1, uhel: 'celne', prekvapeny: null, teleso: null, miny: [], ...o })
  it('každá podoba dá platné zadání', () => {
    for (const id of VSE) {
      const s = novy(id, 2)
      for (const uhel of ['celne', 'zboku', 'zezadu', 'shora', 'zdola'] as const) for (const druh of ['souboj', 'prulet', 'prepadeni'] as const) for (const prekvapeny of [null, 'hrac', 'souper'] as const) {
        const z = S.zadaniStretu(s, st(s, { uhel, druh, prekvapeny, teleso: s.telesa[1].id, miny: s.miny.map((m) => m.id) }))
        expect(zkontrolujZadani(z)).toEqual([])
      }
    }
  })
  it('ztráty z bitvy zůstanou na mapě', () => {
    const s0 = novy('saturn', 4), x = st(s0, {}), s = { ...s0, stret: x }
    let b = novaMise(S.zadaniStretu(s, x))
    while (!b.konec) b = provedKolo(b, []).po
    for (const q of b.svazy) q.lode.fill(0, 0, Math.ceil(q.lode.length / 2))
    const po = S.vysledekStretu(s, x, b)
    expect(po.stret).toBeNull()
    for (const u of po.uskupeni) if (u.id === x.hrac || u.id === x.souper) {
      const pred = s0.uskupeni.find((q) => q.id === u.id)!
      expect(u.svazy.reduce((a, q) => a + q.lodi, 0)).toBeLessThan(pred.svazy.reduce((a, q) => a + q.lodi, 0) * 0.55)
      expect(u.svazy.filter((q) => q.vlajkova).length).toBe(pred.svazy.filter((q) => q.vlajkova).length)
      expect(u.rozhazene).toBe(1)
      expect(u.naboje).toBeLessThan(pred.naboje)
    }
    expect(delka(po.uskupeni[0].rychlost)).toBeLessThan(8)
  })
})
describe('průlet na přání a předpověď', () => {
  const s0 = () => { let s = novy('gen:obr', 3); for (let i = 0; i < 4; i++) s = S.hodina(s).po; return s }
  it('nebrzdí: přílet dřív, rychleji a jako průlet; předpověď se shoduje s tím, co se stane', () => {
    const s = s0()
    let shod = 0
    for (const k of s.kontakty.hrac.filter((x) => !x.ztraceny)) {
      const klid = predpoved(s, 'h1', { typ: 'stret', cil: k.id }), rychle = predpoved(s, 'h1', { typ: 'stret', cil: k.id, prulet: true })
      if (!klid.setkani || !rychle.setkani) continue
      expect(rychle.setkani.hodin).toBeLessThanOrEqual(klid.setkani.hodin); expect(rychle.setkani.rychlost).toBeGreaterThan(klid.setkani.rychlost)
      expect(rychle.setkani.druh).toBe('prulet'); expect(rychle.vynese).not.toBeNull(); expect(klid.vynese).toBeNull()
      shod++
    }
    expect(shod).toBeGreaterThan(0)
  })
  it('průlet je vždycky dřív než souboj: trefí se napoprvé a nevrací se', () => {
    let kolik = 0
    for (const sablona of ['gen:obr', 'gen:prazdny', 'gen:dvojhvezda']) for (let seed = 1; seed <= 5; seed++) {
      const s = novy(sablona, seed)
      for (const k of s.kontakty.hrac) {
        const a = predpoved(s, 'h1', { typ: 'stret', cil: k.id }).setkani, b = predpoved(s, 'h1', { typ: 'stret', cil: k.id, prulet: true }).setkani
        if (a) { kolik++; expect(b!.hodin).toBeLessThanOrEqual(a.hodin + 0.05) }
      }
    }
    expect(kolik).toBeGreaterThan(8)
  })
  it('ví o lhůtě, o hlavních silách a o sběračích', () => {
    const s = s0(), m = vychody(s)[0], r = { typ: 'majak' as const, teleso: m.id }
    expect(predpoved(s, 'h1', r).poLhute).toBe(false)
    expect(predpoved({ ...s, lhuta: s.hodina + 2 }, 'h1', r).poLhute).toBe(true)
    const stoji = { ...s, lhuta: s.hodina + 1, uskupeni: s.uskupeni.map((u) => (u.strana === 'hrac' ? { ...u, palivo: 5, rychlost: [0, 0, 0] as [number, number, number] } : u)) }, p = predpoved(stoji, 'h1', null)
    expect(p.dostihnou).toBeGreaterThan(1); expect(p.palivoZa).toEqual([9, 13, 17]); expect(p.sberace).toBe(12)
    expect(predpoved(s, 'h1', r).dostihnou).toBeNull()
  })
  it('kdo se na strážce rozletí, nikdy ho nemine beze slova, ani podruhé', () => {
    for (let seed = 1; seed <= 4; seed++) for (const prulet of [true, false]) {
      let s = novy('gen:dvojhvezda', seed)
      const c = s.uskupeni.find((u) => u.strana === 'souper')!, h = s.uskupeni[0]
      s = { ...s, miny: [], uskupeni: [{ ...h, poloha: [c.poloha[0] - 9, c.poloha[1], c.poloha[2]], rychlost: [6, 0, 0.3], palivo: 100 }, { ...c, rychlost: [0, 0, 0] }], kontakty: { hrac: [], souper: [] } }
      const v = (s as StavPlavby).vnitrek
      ;(s as StavPlavby).vnitrek = { ...v, stopy: {}, klid: seed > 2 ? { [`h1|${c.id}`]: 99 } : {} }
      let bylo = false
      for (let i = 0; i < 6 && !bylo; i++) { s = S.rozkaz(s, 'h1', s.kontakty.hrac.length ? { typ: 'stret', cil: c.id, prulet } : { typ: 'let', kam: c.poloha, rychlost: 6 }); s = S.hodina(s).po; bylo = !!s.stret; if (bylo && prulet) expect(s.stret!.druh).toBe('prulet') }
      expect(bylo).toBe(true)
    }
  })
})
describe('čluny', () => {
  it('kdo po střetu hodinu počká, získá část lodí zpátky; kdo odletí, přijde o ně', () => {
    const plne = novy('saturn', 4), x = st0(plne), s = { ...plne, stret: x }
    const b = novaMise(S.zadaniStretu(s, x))
    for (const q of b.svazy) q.lode.fill(0, 0, q.strana === 'hrac' ? Math.ceil(q.lode.length / 2) : q.lode.length)
    b.konec = { vitez: 'hrac', duvod: 'cile', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } }
    const po = S.vysledekStretu(s, x, b), lodi = (z: StavSystemu) => z.uskupeni[0].svazy.reduce((a, q) => a + q.lodi, 0), n = cekajiCluny(po, 'h1')
    expect(n).toBeGreaterThan(5)
    expect(lodi(S.hodina(po).po)).toBe(lodi(po) + n)
    expect(lodi(S.hodina(S.rozkaz(po, 'h1', { typ: 'let', kam: [0, 5, 20] })).po)).toBe(lodi(po))
  })
})
describe('po střetu', () => {
  it('rozkaz na poraženého soupeře zanikne', () => {
    const s = novy('saturn', 3, 'stredni'), cil = s.uskupeni.find((u) => u.strana === 'souper')!.id
    s.uskupeni[0].rozkaz = { typ: 'stret', cil }
    const x: Stret = { id: 'b9', hrac: 'h1', souper: cil, poloha: s.uskupeni[0].poloha, druh: 'souboj', rychlost: 1, uhel: 'celne', prekvapeny: null, teleso: null, miny: [] }
    const b = novaMise(S.zadaniStretu(s, x)); b.konec = { vitez: 'hrac', duvod: 'cile', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } }
    expect(S.vysledekStretu(s, x, b).uskupeni.find((u) => u.id === 'h1')!.rozkaz).toBeNull()
  })
})
describe('výkon', () => {
  it('hodina se vejde do 60 ms procesoru (na běžném stroji kolem 4 ms)', () => {
    let s = novy('gen:uzel', 7, 'tezka')
    S.hodina(s)
    const t0 = process.cpuUsage().user
    let n = 0
    for (; n < 10; n++) { const z = S.hodina(s).po; if (z.konec || z.stret) break; s = z }
    const ms = (process.cpuUsage().user - t0) / 1000 / Math.max(1, n)
    console.log(`hodina ${ms.toFixed(1)} ms, stav ${(JSON.stringify(s).length / 1024).toFixed(0)} kB`)
    expect(ms).toBeLessThan(60)
  })
})
