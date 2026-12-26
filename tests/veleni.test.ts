import { describe, expect, it } from 'vitest'
import { BOJISTE, novaBitva, odhad, provedKolo, srovnejRozkazy, vychoziRozkaz, type Hladina, type Rozkaz, type StavBitvy, type Trida, type Velikost } from '../src/jadro'
import { coVidi } from '../src/jadro/videni'
import { drziSestavu } from '../src/jadro/sestavy'
import { naplanuj, rozestavSoupere, volbaRozestaveni, zamery } from '../src/souper'
import { rozestav } from '../src/jadro/rozestaveni'
import { doplnKridla, kolDoletu, navrhniNavic, navrhniPoCastech, navrhniZamysly, odhadKridel, platnyZamysl, prelozit, rozdelKridla, smeryObchvatu, stredKridla, type Kridlo, type Zamysly } from '../src/veleni'
import { rozkaz, situace, svaz } from './jadro-pomoc'

const VELIKOSTI: Velikost[] = ['sarvatka', 'bitva', 'velkobitva', 'armagedon']
function bitva(velikost: Velikost = 'bitva', seed = 11): StavBitvy {
  const s = rozestavSoupere(novaBitva({ velikost, obtiznost: 'stredni', seed })), v = volbaRozestaveni(s, 'hrac')
  return { ...rozestav(s, v.presuny), sestavy: { ...s.sestavy, hrac: v.sestava } }
}
/** Bitva rozehraná do střetu, obě strany velí záměrem. */
const MEZI = new Map<string, { s: StavBitvy; k: Kridlo[] }>()
function rozehrana(kol = 4, velikost: Velikost = 'bitva', seed = 11): { s: StavBitvy; k: Kridlo[] } {
  const klic = `${kol}/${velikost}/${seed}`, uz = MEZI.get(klic)
  if (uz) return uz
  let s = bitva(velikost, seed)
  const h = rozdelKridla(s, 'hrac'), c = rozdelKridla(s, 'souper')
  for (let i = 0; i < kol && !s.konec; i++) s = provedKolo(s, [...prelozit(s, 'hrac', h, navrhniZamysly(s, 'hrac', h, 3)), ...prelozit(s, 'souper', c, navrhniZamysly(s, 'souper', c, 3))]).po
  MEZI.set(klic, { s, k: h })
  return { s, k: h }
}
const podle = (r: Rozkaz[], id: string) => r.find((x) => x.svaz === id)!
const vod = (a: { x: number; z: number }, b: readonly number[]) => Math.hypot(a.x - b[0], a.z - b[2])
const LINIE_UDER = (): StavBitvy => ({ ...situace([
  { id: 'h1', trida: 'bitevni', x: 0, z: 380, vlajkova: true }, { id: 'h2', trida: 'krizniky', x: 180, z: 330 }, { id: 'h3', trida: 'torpedovci', x: 260, z: 380 }, { id: 'h4', trida: 'stihaci', x: 380, z: 330 }, { id: 'h5', trida: 'fregaty', x: -200, z: 380 },
  { id: 's1', trida: 'krizniky', x: 0, z: -80 }, { id: 's2', trida: 'bitevni', x: 200, z: -160, vlajkova: true }, { id: 's3', trida: 'fregaty', x: -220, z: -100, formace: 'koule' },
]), kolo: 4 })

describe('křídla', () => {
  it('každý bojový svaz je právě v jednom, velká flotila má tři, malá dvě, transporty žádné', () => {
    for (const v of VELIKOSTI) {
      const s = bitva(v), k = rozdelKridla(s, 'hrac')
      expect(k.map((x) => x.id)).toEqual(['linie', 'uder', 'clona'])
      expect(k.flatMap((x) => x.svazy).sort()).toEqual(s.svazy.filter((x) => x.strana === 'hrac').map((x) => x.id).sort())
      for (const x of k) expect(x.svazy.length).toBeGreaterThan(0)
    }
    const skladby: [Trida[], number][] = [[['krizniky'], 1], [['krizniky', 'stihaci'], 2], [['krizniky', 'krizniky', 'krizniky', 'krizniky'], 2], [['fregaty', 'fregaty', 'fregaty', 'fregaty', 'fregaty'], 3], [['stihaci', 'stihaci', 'stihaci', 'stihaci', 'stihaci', 'transporty'], 3], [['bitevni', 'krizniky', 'transporty', 'fregaty'], 2]]
    for (const [t, n] of skladby) {
      const s = situace(t.map((trida, i) => ({ id: `h${i + 1}`, trida, x: i * 150, z: 400 }))), k = rozdelKridla(s, 'hrac')
      expect(k, t.join()).toHaveLength(n)
      expect(k.flatMap((x) => x.svazy)).toHaveLength(t.filter((x) => x !== 'transporty').length)
    }
    expect(rozdelKridla(situace([{ id: 'h1', trida: 'transporty', x: 0, z: 0 }]), 'hrac')).toEqual([])
  })
  it('padlí vypadnou, posily přibudou a ostatní zůstanou, kde jsou', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac')
    expect(doplnKridla(s, 'hrac', k)).toBe(k)
    const po = { ...s, svazy: [...s.svazy.map((x) => (x.id === 'h5' ? { ...x, stav: 'pryc' as const } : x)), { ...svaz(s, 'h3'), id: 'h9' }] }, n = doplnKridla(po, 'hrac', k)
    expect(n.map((x) => x.id)).toEqual(['linie', 'uder']); expect(n[1].svazy).toEqual([...k[1].svazy, 'h9']); expect(n[0].svazy).toEqual(k[0].svazy)
    expect(stredKridla(po, k[2])).toBeNull(); expect(stredKridla(s, k[0])!.x).toBeCloseTo(90)
  })
})

describe('překlad záměrů', () => {
  it('udeřit: na dostřel cíle, s ním jako cílem, a z vlastní hladiny', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac'), r = prelozit(s, 'hrac', k, { linie: { typ: 'uder', cil: 's1' }, uder: { typ: 'uder', cil: 's2' } })
    for (const id of ['h1', 'h2']) { expect(podle(r, id).cil).toBe('s1'); expect(podle(r, id).kam?.hladina ?? 0).toBe(0) }
    for (const id of ['h3', 'h4']) expect(podle(r, id).cil).toBe('s2')
    expect(vod(podle(r, 'h3').kam ?? { x: 260, z: 380 }, svaz(s, 's2').poloha)).toBeLessThan(400)
  })
  it('obejít shora a zdola mění hladinu; kdo by odtud nedostřelil, jde do boku', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac')
    for (const [odkud, h] of [['shora', 1], ['zdola', -1]] as ['shora' | 'zdola', Hladina][]) {
      const r = prelozit(s, 'hrac', k, { uder: { typ: 'obejit', cil: 's1', odkud } })
      expect(podle(r, 'h3').kam!.hladina).toBe(h); expect(podle(r, 'h4').kam!.hladina).toBe(0)
    }
    expect(smeryObchvatu(s, 's1')).toEqual(['shora', 'zdola', 'zboku'])
    expect(smeryObchvatu({ ...s, svazy: s.svazy.map((x) => ({ ...x, hladina: 1 as Hladina })) }, 's1')).toEqual(['zdola', 'zboku'])
  })
  it('přesun: první dvě kola letí křídlo pohromadě tempem nejpomalejšího, od třetího každý naplno', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac'), c = stredKridla(s, k[0])!, z: Zamysly = { linie: { typ: 'drzet', kam: { x: c.x, z: c.z - 400, hladina: 0 } } }
    const o = (kolo: number) => { const r = prelozit({ ...s, kolo }, 'hrac', k, z); return ['h1', 'h2'].map((id) => svaz(s, id).poloha[2] - podle(r, id).kam!.z) }
    const [a, b] = o(2), [d, e] = o(3)
    expect(a).toBeCloseTo(b, 1); expect(a).toBeGreaterThan(150)
    expect(d).toBeCloseTo(a, 1); expect(e).toBeGreaterThan(d + 60)
    const r = prelozit(s, 'hrac', k, z)
    for (const id of ['h3', 'h4', 'h5']) expect(podle(r, id)).toMatchObject({ kam: null, postoj: 'drzet' })
  })
  it('krýt: clona jde k svazu nejblíž nepříteli a ohrožené vlajkové, stáhnout: letí se od nepřítele', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac'), r = prelozit(s, 'hrac', k, { clona: { typ: 'kryt', koho: 'linie' }, linie: { typ: 'stahnout' }, uder: { typ: 'stahnout' } })
    expect(podle(r, 'h5')).toMatchObject({ postoj: 'kryt', kryje: 'h1' })
    const daleko = { ...s, svazy: s.svazy.map((x) => (x.id === 'h1' ? { ...x, poloha: [0, 0, 760] as [number, number, number] } : x)) }
    expect(podle(prelozit(daleko, 'hrac', k, { clona: { typ: 'kryt', koho: 'linie' } }), 'h5').kryje).toBe('h2')
    for (const id of ['h1', 'h2', 'h3', 'h4']) { expect(podle(r, id).postoj).toBe('ustup'); expect(podle(r, id).kam!.z).toBeGreaterThan(svaz(s, id).poloha[2]) }
    expect(podle(prelozit(s, 'hrac', k, { clona: { typ: 'kryt', koho: 'clona' } }), 'h5')).toMatchObject({ postoj: 'drzet', kam: null })
  })
  it('zámeček projde beze změny a zásah velení prodlouží let', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac'), z: Zamysly = { uder: { typ: 'uder', cil: 's2' }, linie: { typ: 'drzet', kam: { x: 90, z: -400, hladina: 0 } } }, zamek = rozkaz(s, 'h3', { kam: { x: 600, z: 600, hladina: 1 }, formace: 'koule' })
    expect(podle(prelozit(s, 'hrac', k, z, [zamek]), 'h3')).toBe(zamek)
    const bez = podle(prelozit(s, 'hrac', k, { ...z, linie: { typ: 'uder', cil: 's1' } }), 'h1'), s2 = prelozit(s, 'hrac', k, z, [], { zasahy: { h1: 'plnyTah', h2: 'plnyTah' } })
    expect(bez.zasah).toBeNull(); expect(podle(s2, 'h1').zasah).toBe('plnyTah')
    expect(svaz(s, 'h1').poloha[2] - podle(s2, 'h1').kam!.z).toBeGreaterThan(200)
  })
  it('záměr na padlý cíl se přesměruje a transport letí dál sám', () => {
    const s0 = LINIE_UDER(), s = { ...s0, svazy: s0.svazy.map((x) => (x.id === 's1' ? { ...x, stav: 'pryc' as const, lode: x.lode.map(() => 0) } : x)) }, k = rozdelKridla(s, 'hrac')
    const z = platnyZamysl(s, 'hrac', k, 'linie', { typ: 'uder', cil: 's1' })
    expect(z).toMatchObject({ typ: 'uder' }); expect(['s2', 's3']).toContain((z as { cil: string }).cil)
    expect(podle(prelozit(s, 'hrac', k, { linie: { typ: 'uder', cil: 's1' } }), 'h1').cil).toBe((z as { cil: string }).cil)
  })
})

describe('nové povely', () => {
  it('na cíl v jiné hladině se rovnou stoupá, když se z vlastní ještě nedostřelí', () => {
    const s0 = LINIE_UDER(), s = { ...s0, svazy: s0.svazy.map((x) => (x.id === 's1' ? { ...x, hladina: 1 as Hladina, poloha: [0, 200, -420] as [number, number, number] } : x)) }, k = rozdelKridla(s, 'hrac')
    expect(podle(prelozit(s, 'hrac', k, { linie: { typ: 'uder', cil: 's1' } }), 'h2').kam!.hladina).toBe(1)
  })
  it('po vzbouřeném vlastním svazu se nikdy nepálí a nikdo ho nenabídne', () => {
    const s0 = LINIE_UDER(), s = { ...s0, svazy: s0.svazy.map((x) => (x.id === 's1' ? { ...x, vlastni: true } : x)) }, k = rozdelKridla(s, 'hrac')
    for (const typ of ['uder', 'obejit'] as const) for (const r of prelozit(s, 'hrac', k, { linie: { typ, cil: 's1', odkud: 'zboku' }, uder: { typ, cil: 's1', odkud: 'shora' }, clona: { typ, cil: 's1', odkud: 'zdola' } })) expect(r.cil).not.toBe('s1')
    expect(platnyZamysl(s, 'hrac', k, 'linie', { typ: 'uder', cil: 's1' })).not.toMatchObject({ cil: 's1' })
    expect(smeryObchvatu(s, 's1')).toEqual([])
    for (const z of Object.values(navrhniZamysly(s, 'hrac', k, 10))) expect((z as { cil?: string }).cil).not.toBe('s1')
    const sam = { ...s, svazy: s.svazy.filter((x) => x.strana === 'hrac' || x.id === 's1') }
    expect(platnyZamysl(sam, 'hrac', k, 'linie', { typ: 'uder', cil: 's1' })).toEqual({ typ: 'drzet', kam: null })
  })
  it('transporty čekají, schovají se nebo letí, a clona je umí krýt', () => {
    const s: StavBitvy = { ...LINIE_UDER(), pole: [{ id: 'a1', poloha: [-250, 0, 520], polomer: 110 }] }, t = (id: string, x: number) => ({ ...svaz(s, 'h5'), id, trida: 'transporty' as const, lode: new Array(12).fill(1), poloha: [x, 0, 500] as [number, number, number] })
    s.svazy = [...s.svazy, t('h8', 40), t('h9', 120)]
    const k = rozdelKridla(s, 'hrac'), kde = (navic: Parameters<typeof prelozit>[5]) => prelozit(s, 'hrac', k, { clona: { typ: 'kryt', koho: 'transporty' } }, [], navic)
    expect(podle(kde({ transporty: 'pockat' }), 'h8')).toMatchObject({ kam: null, formace: 'koule', postoj: 'drzet' })
    const [a, b] = ['h8', 'h9'].map((id) => podle(kde({ transporty: 'schovat' }), id).kam!)
    expect(a.x).toBeLessThan(40); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(40)
    expect(podle(kde({}), 'h5')).toMatchObject({ postoj: 'kryt', kryje: expect.stringMatching(/h[89]/) })
    expect(kde({ transporty: 'pruchod' })).toHaveLength(7)
    expect(platnyZamysl(LINIE_UDER(), 'hrac', k, 'clona', { typ: 'kryt', koho: 'transporty' })).toEqual({ typ: 'drzet', kam: null })
  })
  it('kolDoletu: na dostřel hned, zdálky později, přesun podle posledního', () => {
    const s = LINIE_UDER(), k = rozdelKridla(s, 'hrac'), kol = (z: Zamysly) => kolDoletu(s, k[0], prelozit(s, 'hrac', k, z), z.linie!)
    expect(kol({ linie: { typ: 'uder', cil: 's1' } })).toBe(1); expect(kol({ linie: { typ: 'drzet', kam: null } })).toBe(1)
    expect(kol({ linie: { typ: 'drzet', kam: { x: 90, z: -600, hladina: 0 } } })).toBeGreaterThan(3)
  })
  it('v Armagedonu se Linie s útočným záměrem bije od 3. kola', () => {
    let pali = 0, vse = 0
    for (const seed of [31, 32]) {
      let s = bitva('armagedon', seed)
      const k = rozdelKridla(s, 'hrac'), z: Zamysly = { linie: { typ: 'uder', cil: 's1' }, uder: { typ: 'uder', cil: 's1' }, clona: { typ: 'kryt', koho: 'linie' } }
      for (let i = 0; i < 4; i++) {
        const q = provedKolo(s, [...prelozit(s, 'hrac', k, z), ...naplanuj({ ...s, obtiznost: 'lehka' }, 'souper')])
        if (s.kolo >= 3) for (const x of s.svazy) if (k[0].svazy.includes(x.id) && x.stav === 'boj') { vse++; if (q.udalosti.some((u) => u.typ === 'palba' && u.od === x.id)) pali++ }
        s = q.po
      }
    }
    expect(pali / vse).toBeGreaterThan(0.75)
  }, 30000)
})

describe('vlastnosti', () => {
  it('rozkazy jsou platné, úplné, opakovatelné a změna jednoho křídla nehne ostatními', () => {
    for (const v of VELIKOSTI) for (const kol of [0, 4]) {
      const { s, k } = rozehrana(kol, v, 21)
      if (s.konec) continue
      const cil = s.svazy.find((x) => x.strana === 'souper' && x.stav === 'boj')!.id, z = navrhniZamysly(s, 'hrac', k, 8), r = prelozit(s, 'hrac', k, z), zive = s.svazy.filter((x) => x.strana === 'hrac' && x.stav === 'boj' && x.prilet <= s.kolo)
      expect(r.map((x) => x.svaz)).toEqual(zive.map((x) => x.id))
      expect(prelozit(structuredClone(s), 'hrac', k, z)).toEqual(r)
      // jádro na nich nemá co opravovat
      const hotove = new Map(srovnejRozkazy(s, r).map((x) => [x.svaz, x]))
      for (const x of r) { const h = hotove.get(x.svaz)!; expect(h.postoj).toBe(x.postoj); expect(h.cil).toBe(x.cil); if (x.kam) { expect(vod(x.kam, [h.kam!.x, 0, h.kam!.z])).toBeLessThan(1); expect(Math.abs(x.kam.x)).toBeLessThanOrEqual(BOJISTE) } }
      for (const q of k) for (const n of [{ typ: 'stahnout' }, { typ: 'uder', cil }, { typ: 'obejit', cil, odkud: 'zboku' }, { typ: 'drzet', kam: null }] as const) {
        const r2 = prelozit(s, 'hrac', k, { ...z, [q.id]: n })
        for (const x of r) if (!q.svazy.includes(x.svaz) && k.some((y) => y.svazy.includes(x.svaz))) expect(podle(r2, x.svaz)).toEqual(x)
      }
    }
  })
  it('malý posun prstu pohne svazy jen o málo', () => {
    const { s, k } = rozehrana(3), c = stredKridla(s, k[0])!
    let pred: Rozkaz[] | null = null
    for (let i = 0; i < 20; i++) {
      const r = prelozit(s, 'hrac', k, { linie: { typ: 'drzet', kam: { x: c.x + i * 4, z: c.z - 60, hladina: c.hladina } } })
      if (pred) for (const id of k[0].svazy) { const a = podle(pred, id)?.kam, b = podle(r, id)?.kam; if (a && b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(25) }
      pred = r
    }
  })
  it('počítá jen z toho, co strana vidí', () => {
    const { s, k } = rozehrana(1), tajne = { ...s, svazy: s.svazy.map((x) => (x.strana === 'souper' ? { ...x, urceny: false } : x)) }
    // prohozená třída podobně velkých lodí a výzbroj neurčeného kontaktu nesmí nic změnit
    const jine = { ...tajne, svazy: tajne.svazy.map((x) => (x.strana === 'souper' ? { ...x, vyzbroj: undefined, moralka: 12, kousek: 'zed' as const, trida: x.trida === 'torpedovci' ? 'fregaty' as const : x.trida } : x)), sestavy: { ...tajne.sestavy, souper: 'klin' } }
    const cil = s.svazy.find((x) => x.strana === 'souper')!.id, z: Zamysly = { linie: { typ: 'uder', cil }, uder: { typ: 'obejit', cil, odkud: 'zboku' } }
    expect(prelozit(jine, 'hrac', k, z)).toEqual(prelozit(tajne, 'hrac', k, z))
    expect(navrhniZamysly(jine, 'hrac', k, 5)).toEqual(navrhniZamysly(tajne, 'hrac', k, 5))
    expect(prelozit(coVidi(tajne, 'hrac'), 'hrac', k, z)).toEqual(prelozit(tajne, 'hrac', k, z))
  })
  it('při pochodu podle štábu sestava drží', () => {
    let s = bitva()
    const k = rozdelKridla(s, 'hrac')
    s = provedKolo(s, [...prelozit(s, 'hrac', k, navrhniZamysly(s, 'hrac', k)), ...s.svazy.filter((x) => x.strana === 'souper').map((x) => vychoziRozkaz(s, x.id))]).po
    expect(drziSestavu(s, 'hrac')).toBeGreaterThan(0.85)
  })
  it('překlad je dost rychlý na tažení prstem', () => {
    const { s, k } = rozehrana(4, 'velkobitva'), z = navrhniZamysly(s, 'hrac', k, 4), casy: number[] = []
    for (let i = 0; i < 40; i++) { const t = performance.now(); prelozit({ ...s }, 'hrac', k, z); casy.push(performance.now() - t) }
    // nejrychlejší z mnoha: na vytíženém stroji měří medián cizí práci
    expect(Math.min(...casy)).toBeLessThan(30)
  })
})

describe('štáb a odhad', () => {
  it('návrh po částech je stejný a zásahy nepřekročí body velení', async () => {
    const { s, k } = rozehrana(4), z = navrhniZamysly(s, 'hrac', k, 10)
    expect(await navrhniPoCastech(s, 'hrac', k, 10)).toEqual(z)
    const n = navrhniNavic(s, 'hrac', k, z), r = prelozit(s, 'hrac', k, z, [], n)
    expect(srovnejRozkazy(s, r).slice(0, r.length).map((x) => x.zasah)).toEqual(r.map((x) => x.zasah))
  })
  it('odhad křídel je součet odhadů svazů', () => {
    const { s, k } = rozehrana(4), r = prelozit(s, 'hrac', k, navrhniZamysly(s, 'hrac', k, 6)), zam = zamery(s, s.svazy.filter((x) => x.strana === 'souper').map((x) => vychoziRozkaz(s, x.id)))
    const o = odhad(s, r, zam), q = odhadKridel(s, k, r, zam)
    expect(q).toEqual(odhadKridel(s, k, r, zam, o)); expect(q.map((x) => x.kridlo)).toEqual(k.map((x) => x.id))
    k.forEach((x, i) => expect(q[i].ztratim[1]).toBe(x.svazy.reduce((a, id) => a + (o[id]?.ztratim[1] ?? 0), 0)))
    for (const x of q) if (x.hrozba) expect(svaz(s, x.hrozba).strana).toBe('souper')
  })
})
