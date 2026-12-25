import { describe, expect, test } from 'vitest'
import {
  BOJISTE, HLADINY_DATA, MINY, PASMO, RYCHLY_CIL, VELIKOSTI, VYSKA_HLADINY, VYZBROJ, coVidi, dostrely, hrozby, kamDoleti, majiMiny, novaBitva, novaMise, odhad, provedKolo, rozestav, sectiVysledek, silneProti,
  slabeProti, stabRozestavi, zbrane, zkontrolujZadani, type Rozkaz, type StavBitvy, type Svaz, type Trida, type Velikost, type Zbran,
} from '../src/jadro'
import { rozkaz, situace, svaz, zivych } from './jadro-pomoc'
import { hraj, sv, zadani } from './mise-pomoc'

const stranou = [{ id: 'h9', trida: 'stihaci' as const, x: -700, z: 700 }, { id: 's9', trida: 'stihaci' as const, x: 700, z: -700 }]
const ztr = (s: StavBitvy, id: string) => svaz(s, id).lode.reduce((a, l) => a + 1 - l, 0)
const s_ = (s: StavBitvy, id: string, o: Partial<Svaz>) => { Object.assign(svaz(s, id), o); return s }
const palby = (z: ReturnType<typeof provedKolo>, od: string) => z.udalosti.flatMap((u) => (u.typ === 'palba' && u.od === od ? [u] : []))
const TR = (Object.keys(VYZBROJ) as Trida[]).filter((t) => t !== 'transporty')

describe('výzbroj', () => {
  test('tři na třídu, každá jiná, a mix je v palbě vidět', () => {
    for (const t of TR) { expect(VYZBROJ[t].length).toBe(3); expect(new Set(VYZBROJ[t].map((v) => v.id)).size).toBe(3) }
    const s = s_(situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou]), 'h1', { vyzbroj: 'smisena' })
    expect(new Set(palby(provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' })]), 'h1').map((u) => u.zbran))).toEqual(new Set(['paprsek', 'torpedo']))
  })
  test('těžká děla pálí jen dopředu, baterie dokola', () => {
    const pali = (vyzbroj: string) => { const s = s_(situace([{ id: 'h1', trida: 'bitevni', x: 500, z: 0, celo: [0, 0, 1] }, { id: 's1', trida: 'krizniky', x: 500, z: -250 }, { id: 's2', trida: 'fregaty', x: 500, z: 480 }, ...stranou]), 'h1', { vyzbroj }); return palby(provedKolo(s, [rozkaz(s, 'h1', { cil: 's2' })]), 'h1') }
    expect(pali('ostrelovaci').filter((u) => u.zbran === 'tezke' && u.na === 's1').length).toBe(0)
    expect(pali('baterie').some((u) => u.na === 's1')).toBe(true)
  })
  test('po svazu, který letí víc než 200, projde polovina ran z děl', () => {
    const s = situace([{ id: 'h1', trida: 'bitevni', x: 500, z: 300 }, { id: 's1', trida: 'fregaty', x: 500, z: -100 }, ...stranou])
    const po = (x: number) => ztr(provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's1', { kam: { x: 500 + x, z: -100, hladina: 0 } })]).po, 's1')
    expect(po(RYCHLY_CIL.let + 40)).toBeLessThan(po(RYCHLY_CIL.let - 40) * 0.7)
  })
  test('torpéda: jedna salva za kolo, dojdou, míří na slabinu a stanice je dobije', () => {
    let s = situace([{ id: 'h1', trida: 'torpedovci', x: 500, z: 250, dil: 0.2 }, { id: 's1', trida: 'bitevni', x: 500, z: 0 }, ...stranou])
    const salvy: number[] = []
    for (let k = 0; k < 6; k++) { s = s_(s, 's1', { lode: new Array(8).fill(1), moralka: 90, stav: 'boj' }); s_(s, 'h1', { lode: new Array(7).fill(1), moralka: 90, stav: 'boj' }); const z = provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' })]); const u = palby(z, 'h1'); salvy.push(u.length); if (u.length) expect(u[0].smer).toBe('shora'); s = z.po }
    expect(salvy).toEqual([1, 1, 1, 1, 0, 0]); expect(svaz(s, 'h1').zasoba).toEqual({ torpedo: 0 })
    const u = situace([{ id: 'h1', trida: 'torpedovci', x: 0, z: 150 }, { id: 's1', trida: 'fregaty', x: 700, z: -500 }, ...stranou])
    u.stanice.drzi = 'hrac'; u.stanice.obsazeni = 100; svaz(u, 'h1').zasoba = { torpedo: 1 }
    expect(svaz(provedKolo(u, []).po, 'h1').zasoba).toEqual({ torpedo: 2 })
  })
  test('hustý flak sestřelí těžká torpéda spíš než rojová', () => {
    const dil = (vyzbroj: string) => { const s = s_(situace([{ id: 'h1', trida: 'torpedovci', x: 500, z: 300 }, { id: 's1', trida: 'bitevni', x: 500, z: 0 }, { id: 's2', trida: 'fregaty', x: 500, z: 90, formace: 'koule' }, ...stranou]), 'h1', { vyzbroj }), u = palby(provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's2', { postoj: 'kryt', kryje: 's1' })]), 'h1')[0]; return u.sestreleno / u.pocet }
    expect(dil('tezka')).toBeGreaterThan(0.5); expect(dil('rojova')).toBeLessThan(dil('tezka') - 0.15)
  })
  test('silný a slabý proti sedí s popisem tříd', () => {
    const silny = (trida: Trida, vyzbroj?: string) => silneProti({ trida, vyzbroj }).map((x) => x.trida), slaby = (trida: Trida, vyzbroj?: string) => slabeProti({ trida, vyzbroj }).map((x) => x.trida)
    expect(silny('stihaci')).toContain('torpedovci'); expect(slaby('stihaci')).toContain('fregaty')
    expect(silny('fregaty')).toContain('stihaci'); expect(slaby('fregaty')).toContain('bitevni')
    expect(silny('torpedovci')).toContain('bitevni'); expect(slaby('torpedovci')).toContain('stihaci')
    expect(silny('bitevni', 'pevnostni')).toContain('stihaci'); expect(slaby('bitevni')).toContain('torpedovci')
  })
})

describe('miny', () => {
  const pole = (o = {}) => { const s = situace([{ id: 'h1', trida: 'fregaty', x: 500, z: 300 }, { id: 's1', trida: 'krizniky', x: 500, z: -100 }, ...stranou]); s_(s, 'h1', { vyzbroj: 'minonosna', ...o }); return s }
  test('položí se na konci letu, ožijí příští kolo a ubírají zásobu', () => {
    const s = pole(), z = provedKolo(s, [rozkaz(s, 'h1', { miny: true, kam: { x: 500, z: 200, hladina: 0 } })])
    expect(z.udalosti.filter((u) => u.typ === 'miny').map((u) => u.typ === 'miny' && u.co)).toEqual(['polozeno'])
    expect(z.po.miny!.length).toBe(1); expect(z.po.miny![0].poloha[2]).toBeCloseTo(200, 0); expect(svaz(z.po, 'h1').zasoba!.miny).toBe(1); expect(majiMiny(svaz(z.po, 'h1'))).toBe(true)
    expect(provedKolo(s, [rozkaz(s, 's1', { miny: true })]).rozkazy.find((r) => r.svaz === 's1')!.miny).toBeUndefined()
  })
  test('zraní i vlastní, jiná hladina je mimo, a kdo v poli začal, má čas odletět', () => {
    const miny = [{ id: 'm1', strana: 'hrac' as const, poloha: [-400, 0, 0] as [number, number, number], polomer: MINY.polomer, sila: 1, odhalene: false }]
    const po = (z0: number, h: 0 | 1, kam: number | null) => { const s = situace([{ id: 'h1', trida: 'krizniky', x: -400, z: z0, h }, { id: 's1', trida: 'fregaty', x: 600, z: -600 }, ...stranou]); s.miny = structuredClone(miny); const z = provedKolo(s, [rozkaz(s, 'h1', { kam: kam === null ? null : { x: -400, z: kam, hladina: h } })]); return { ztraty: ztr(z.po, 'h1'), sila: z.po.miny![0]?.sila ?? 0 } }
    const vletel = po(200, 0, 0); expect(vletel.ztraty).toBeGreaterThan(3); expect(vletel.sila).toBeLessThan(1)
    expect(po(200, 1, 0).ztraty).toBe(0); expect(po(0, 0, null).ztraty).toBeGreaterThan(3)
    expect(po(60, 0, 260).ztraty).toBe(0)
  })
  test('flak a stíhači cizí pole odklidí, křižníky ne', () => {
    const sila = (trida: Trida) => { const s = situace([{ id: 's1', trida, x: -400, z: 130 }, { id: 'h1', trida: 'fregaty', x: 600, z: 600 }, ...stranou]); s.miny = [{ id: 'm1', strana: 'hrac', poloha: [-400, 0, 0], polomer: MINY.polomer, sila: 1, odhalene: true }]; const z = provedKolo(s, []); return z.po.miny![0]?.sila ?? 0 }
    expect(sila('fregaty')).toBeLessThan(0.05); expect(sila('stihaci')).toBeLessThan(0.05); expect(sila('krizniky')).toBe(1)
  })
})

describe('průzkum a hladiny', () => {
  const dal = (h: 0 | 1 | -1, trida: Trida, vyzbroj?: string, d = 600) => { const s = situace([{ id: 'h1', trida, x: 500, z: 300 }, { id: 's1', trida: 'krizniky', x: 500, z: 300 - d, h }, { id: 'h9', trida: 'krizniky', x: -800, z: 800 }]); s_(s, 's1', { urceny: false }); s_(s, 'h1', { vyzbroj }); return provedKolo(s, []) }
  test('kontakt určí ten, kdo má dohled; nahoře je vidět odkudkoli; výstřel prozradí', () => {
    expect(svaz(dal(0, 'krizniky').po, 's1').urceny).toBe(false); expect(svaz(dal(0, 'stihaci').po, 's1').urceny).toBe(true)
    expect(svaz(dal(0, 'stihaci', 'pruzkumna', 850).po, 's1').urceny).toBe(true); expect(svaz(dal(1, 'krizniky').po, 's1').urceny).toBe(true)
    expect(dal(0, 'stihaci').udalosti.filter((u) => u.typ === 'urcen')).toEqual([{ typ: 'urcen', t: 0, svaz: 's1', kdo: 'h1' }])
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 300 }, { id: 's1', trida: 'bitevni', x: 500, z: -250 }, ...stranou]); s_(s, 's1', { urceny: false })
    expect(svaz(provedKolo(s, []).po, 's1').urceny).toBe(true)
  })
  test('coVidi neprozradí třídu, výzbroj ani skryté miny a odhad taky ne', () => {
    const b = (trida: Trida, vyzbroj: string) => { const s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 4 }); for (const x of s.svazy) if (x.strana === 'souper' && x.trida === 'fregaty') Object.assign(x, { trida, vyzbroj }); s.miny = [{ id: 'm1', strana: 'souper', poloha: [0, 0, 300], polomer: 95, sila: 1, odhalene: false }]; return s }
    const a = b('fregaty', 'clona'), c = b('torpedovci', 'zadni-voj'), va = coVidi(a, 'hrac')
    expect(JSON.stringify(coVidi(c, 'hrac'))).toBe(JSON.stringify(va)); expect(va.miny).toEqual([])
    expect(Object.keys(va.kontakty).length).toBe(7); expect(va.svazy.filter((x) => x.strana === 'hrac')).toEqual(a.svazy.filter((x) => x.strana === 'hrac'))
    expect(odhad(a, [], [])).toEqual(odhad(c, [], []))
    expect(coVidi(a, 'souper').miny!.length).toBe(1)
  })
  test('hladiny dělají, co říká tabulka', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 0 }]), v = svaz(s, 'h1'), nahore = { ...v, hladina: 1 as const, poloha: [0, VYSKA_HLADINY, 0] as [number, number, number] }
    expect(zbrane(nahore)[0].dosah / zbrane(v)[0].dosah).toBeCloseTo(HLADINY_DATA[1].dostrel)
    expect(kamDoleti(v).polomer[0] / kamDoleti(nahore).polomer[1]).toBeCloseTo(HLADINY_DATA[0].let)
    const pali = (h: 0 | -1) => { const q = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 385, h }, { id: 's1', trida: 'krizniky', x: 500, z: 0, h }, ...stranou]); return palby(provedKolo(q, [rozkaz(q, 'h1', { cil: 's1' })]), 'h1').length }
    expect(pali(0)).toBeGreaterThan(5); expect(pali(-1)).toBe(0)
  })
  test('dostrely a kamDoleti sedí s tím, co se v kole stane', () => {
    for (const t of TR) for (const v of VYZBROJ[t]) {
      const q = (d: number) => { const s = s_(situace([{ id: 'h1', trida: t, x: 500, z: d - 500 }, { id: 's1', trida: 'bitevni', x: 500, z: -500 }, { id: 'h9', trida: 'krizniky', x: -800, z: 800 }]), 'h1', { vyzbroj: v.id }); return { s, z: provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's1', { postoj: 'drzet' })]) } }
      const d = Math.max(...dostrely(svaz(q(300).s, 'h1'), [0, 0, 0], 0, [0, 0, -1]).map((x) => x.dosah))
      expect(palby(q(d + 12).z, 'h1').length, v.id).toBe(0); expect(palby(q(d - 12).z, 'h1').length, v.id).toBeGreaterThan(0)
    }
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 600 }, ...stranou]), r: Rozkaz = rozkaz(s, 'h1', { kam: { x: 0, z: -900, hladina: 0 }, formace: 'kuzel' }), k = kamDoleti(svaz(s, 'h1'), r)
    expect(Math.abs(svaz(provedKolo(s, [r]).po, 'h1').poloha[2] - k.konec.z)).toBeLessThan(3)
  })
  test('hrozby: kdo a čím mě příští kolo trefí', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 400 }, { id: 's1', trida: 'bitevni', x: 0, z: -100 }, { id: 's2', trida: 'stihaci', x: 0, z: -700 }, { id: 's3', trida: 'fregaty', x: 800, z: -800 }])
    const h = hrozby(s, svaz(s, 'h1')); expect(h.map((x) => x.svaz)).toEqual(['s1']); expect(h[0]).toMatchObject({ zbran: 'tezke', smer: 'celo', hned: true })
    s_(s, 's1', { urceny: false }); expect(hrozby(s, svaz(s, 'h1'))[0].zbran).toBeNull()
  })
})

describe('rozestavení a začátek', () => {
  test('pásmo, výzbroj a zásoby; mise se nepřesouvá', () => {
    const s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 2 })
    for (const v of s.svazy) { const z = v.strana === 'hrac' ? v.poloha[2] : -v.poloha[2]; expect(z).toBeGreaterThanOrEqual(PASMO.od); expect(z).toBeLessThanOrEqual(PASMO.do); expect(v.urceny).toBe(false) }
    const p = rozestav(s, [{ svaz: 'h2', x: 9999, z: 0, hladina: 1, vyzbroj: 'delova', formace: 'koule' }, { svaz: 's2', x: 0, z: 0, hladina: 0 }, { svaz: 'h3', x: 0, z: 700, hladina: 0, vyzbroj: 'clona' }, { svaz: 'nikdo', x: 0, z: 0, hladina: 0 }])
    expect(svaz(p, 'h2')).toMatchObject({ poloha: [PASMO.x, VYSKA_HLADINY, PASMO.od], hladina: 1, vyzbroj: 'delova', formace: 'koule' }); expect(svaz(p, 's2').poloha[2]).toBe(-PASMO.od); expect(svaz(p, 'h3').vyzbroj).toBeUndefined()
    const m = novaMise(zadani()), q = rozestav(m, [{ svaz: 'nasi', x: 100, z: 700, hladina: 1, vyzbroj: 'smisena' }]); expect(svaz(q, 'nasi').poloha).toEqual(svaz(m, 'nasi').poloha); expect(svaz(q, 'nasi').vyzbroj).toBe('smisena')
    expect(stabRozestavi(s, 'souper').length).toBe(7); expect(rozestav({ ...s, kolo: 2 }, stabRozestavi(s, 'hrac')).svazy).toEqual(s.svazy)
  })
  test('když obě strany letí vpřed, ve 2. kole pálí jen děla, torpéda, stíhači a flak na ně', () => {
    for (const velikost of Object.keys(VELIKOSTI) as Velikost[]) for (let seed = 1; seed <= 3; seed++) {
      let s = novaBitva({ velikost, obtiznost: 'stredni', seed }); s = rozestav(s, [...stabRozestavi(s, 'hrac'), ...stabRozestavi(s, 'souper')])
      const jed = (b: StavBitvy) => b.svazy.map((v) => rozkaz(b, v.id, { kam: { x: v.poloha[0], z: 0, hladina: v.hladina } }))
      const a = provedKolo(s, jed(s)), b = provedKolo(a.po, jed(a.po)), pred = (z: typeof a) => { let m = 1e9; for (const x of z.po.svazy) for (const y of z.po.svazy) if (x.strana === 'hrac' && y.strana === 'souper' && x.trida !== 'stihaci' && y.trida !== 'stihaci') m = Math.min(m, Math.hypot(...x.poloha.map((q, i) => q - y.poloha[i]))); return m }
      expect(a.udalosti.some((u) => u.typ === 'palba')).toBe(false); expect(pred(a)).toBeGreaterThan(600)
      const linie = new Set<Zbran>(b.udalosti.flatMap((u) => (u.typ === 'palba' && u.t < 10 && !u.od.startsWith('st-') && !['stihaci'].includes(svaz(s, u.na)?.trida) ? [u.zbran] : [])))
      linie.delete('tezke'); linie.delete('torpedo'); linie.delete('delo'); expect([...linie], `${velikost} ${seed}`).toEqual([])
    }
  })
  test('strany jsou rovné i v Armagedonu: otočená bitva dopadne v průměru stejně', () => {
    let rozdil = 0
    for (let seed = 1; seed <= 10; seed++) {
      let s = novaBitva({ velikost: 'armagedon', obtiznost: 'stredni', seed })
      for (let k = 0; k < 6 && !s.konec; k++) s = provedKolo(s, s.svazy.filter((v) => v.stav === 'boj').map((v) => rozkaz(s, v.id, { kam: { x: v.poloha[0] * 0.8, z: v.poloha[2] * 0.4, hladina: v.hladina }, postoj: 'utok' }))).po
      const b = sectiVysledek(s).body; rozdil += (b.hrac - b.souper) / (b.hrac + b.souper) / 10
    }
    console.log('armagedon, výhoda strany hráče', (100 * rozdil).toFixed(1), '%'); expect(Math.abs(rozdil)).toBeLessThan(0.08)
  })
})

describe('průlet', () => {
  const z = (o = {}) => zadani({ hrac: [sv('nasi', 'krizniky', 30, 0, 600, { vlajkova: true, vyzbroj: 'smisena', zasoba: 0.34 })], souper: [sv('cizi', 'krizniky', 30, 60, -600)], maxKol: 4, prulet: { rychlost: 1 }, cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 4 } }], ...o })
  test('flotily se minou, kruh doletu se posune, na konci odletí a není to ztráta', () => {
    expect(zkontrolujZadani(z())).toEqual([])
    const s = novaMise(z()), k = hraj(s, 9), po = k.at(-1)!.po
    expect(svaz(s, 'nasi').zasoba).toEqual({ torpedo: 1 }); expect(kamDoleti(svaz(s, 'nasi')).stred.z).toBeLessThan(400)
    expect(k.length).toBe(4); expect(k[2].po.svazy[0].poloha[2]).toBeLessThan(k[2].po.svazy[1].poloha[2])
    expect(po.konec).toMatchObject({ vitez: 'hrac' }); expect(po.svazy.filter((v) => zivych(po, v.id) > 0).every((v) => v.odletel)).toBe(true); expect(Math.abs(po.svazy[0].poloha[2])).toBeLessThanOrEqual(BOJISTE)
  })
  test('zaskočený v prvním kole nepálí, miny ze zadání platí, sestava rozestaví', () => {
    const s = novaMise(z({ prulet: undefined, hrac: [sv('nasi', 'krizniky', 30, 0, 150, { vlajkova: true })], souper: [sv('cizi', 'krizniky', 30, 0, -100)], prekvapeny: 'hrac', miny: [{ strana: 'souper', poloha: [300, 0], hladina: 0, polomer: 95, sila: 0.8 }] }))
    const k = hraj(s, 2); expect(palby(k[0], 'nasi').length).toBe(0); expect(palby(k[0], 'cizi').length).toBeGreaterThan(5); expect(palby(k[1], 'nasi').length).toBeGreaterThan(5)
    expect(s.miny).toMatchObject([{ strana: 'souper', sila: 0.8, odhalene: false }])
    const sestava = novaMise(z({ hrac: [sv('nasi', 'krizniky', 30, 0, 600, { vlajkova: true }), sv('f', 'fregaty', 20, 0, 600), sv('t', 'torpedovci', 20, 0, 600)], sestavy: { hrac: 'stit' } }))
    expect(sestava.sestavy).toEqual({ hrac: 'stit' }); expect(new Set(sestava.svazy.slice(0, 3).map((v) => v.poloha.join())).size).toBe(3)
  })
})
