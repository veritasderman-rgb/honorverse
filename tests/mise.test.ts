import { describe, expect, test } from 'vitest'
import { TRIDY, VYSKA_HLADINY, novaMise, odhad, provedKolo, zkontrolujZadani, type Rozkaz, type StavBitvy, type ZadaniMise } from '../src/jadro'
import { cil, hraj, mise, naZivu, roz, sv, zadani } from './mise-pomoc'

const sv_ = (s: StavBitvy, id: string) => s.svazy.find((v) => v.id === id)!
/** Rozbitý svaz: po prvním kole nemá čím bojovat. */
const trosky = (s: StavBitvy, id: string, nech = 0) => { sv_(s, id).lode.fill(0, nech) }

describe('založení mise', () => {
  test('převezme lodě, velitele, zkušenost, vylepšení, pole a stanici', () => {
    const z = zadani({
      hrac: [sv('nasi', 'krizniky', 17, -80, 420, { velitel: 'varga', kousek: 'zed', zkusenost: 2, vylepseni: ['pancir'], hladina: 1, moralka: 70, formace: 'koule' }), { jmeno: 'Bez id', trida: 'fregaty', lodi: 9, poloha: [0, 300], hladina: 0 }],
      pole: [{ poloha: [100, -50], hladina: -1, polomer: 90 }], stanice: { rezim: 'pevnost', drzi: 'souper' },
    }), pred = JSON.stringify(z), s = novaMise(z)
    expect(JSON.stringify(z)).toBe(pred)
    expect(sv_(s, 'nasi')).toMatchObject({ velitel: 'varga', kousek: 'zed', zkusenost: 2, vylepseni: ['pancir'], moralka: 70, formace: 'koule', hladina: 1, poloha: [-80, VYSKA_HLADINY, 420] })
    expect(sv_(s, 'nasi').lode.length).toBe(17)
    expect(new Set(s.svazy.map((v) => v.id)).size).toBe(4)
    expect(s.pole[0]).toMatchObject({ poloha: [100, -VYSKA_HLADINY, -50], polomer: 90 })
    expect(s.stanice).toMatchObject({ rezim: 'pevnost', drzi: 'souper', obsazeni: -100 })
    expect(s.stanice.sekce.map((x) => x.id)).toEqual(['jadro', 'stit', 'reaktor-1', 'reaktor-2', 'baterie-1', 'baterie-2', 'baterie-3', 'baterie-4', 'dok-1', 'dok-2'])
    expect(mise().stanice.sekce).toEqual([])
    expect(mise({ stanice: { rezim: 'sporna', drzi: 'hrac' } }).stanice.obsazeni).toBe(100)
  })
  test('kontrola zadání najde chyby', () => {
    expect(zkontrolujZadani(zadani())).toEqual([])
    const ch = zkontrolujZadani(zadani({ cile: [{ id: 'a', text: '', hlavni: false, cil: { druh: 'znicit', svazy: ['nikdo'] } }, { id: 'b', text: '', hlavni: false, cil: { druh: 'obsadit' } }], zvraty: [{ id: 'z', kdy: { cil: 'x' }, akce: [{ typ: 'zkaza', svaz: 'duch', podil: 1 }] }] }))
    expect(ch.length).toBe(5)
  })
  test('bez stanice se nic neobsazuje', () => {
    const s = mise({ hrac: [sv('nasi', 'krizniky', 30, 0, 60, { vlajkova: true })] })
    expect(hraj(s, 3).at(-1)!.po.stanice).toMatchObject({ drzi: null, obsazeni: 0 })
  })
})

describe('cíle', () => {
  const jen = (c: ZadaniMise['cile'][0]['cil'], hlavni = true) => [{ id: 'c', text: '', hlavni, cil: c }]
  test('prezit: konec kola N je výhra, postup roste', () => {
    const z = hraj(mise(), 9)
    expect(z.length).toBe(3)
    expect(z.map((x) => cil(x.po, 'c').postup)).toEqual([1 / 3, 2 / 3, 1])
    expect(z[2].po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile' })
  })
  test('prezit se svazy, i soupeřovými: zničený svaz znamená prohru', () => {
    for (const id of ['druzi', 'cizi']) {
      const s = mise({ cile: jen({ druh: 'prezit', kol: 3, svazy: [id] }) })
      expect(hraj(s, 9).at(-1)!.po.konec).toMatchObject({ vitez: 'hrac' })
      trosky(s, id)
      const k = hraj(s, 9)
      expect(k.length).toBe(1); expect(k[0].po.konec).toMatchObject({ vitez: 'souper', duvod: 'cile' }); expect(cil(k[0].po, 'c').stav).toBe('nesplnen')
    }
    // zahnaný svaz soupeře přežil
    const s = mise({ cile: jen({ druh: 'prezit', kol: 3, svazy: ['cizi'] }) })
    sv_(s, 'cizi').stav = 'utek'
    expect(hraj(s, 9).at(-1)!.po.konec).toMatchObject({ vitez: 'hrac' })
  })
  test('znicit: vyjmenované, vlajková i vše', () => {
    for (const [co, kdo] of [[['cizi'], ['cizi']], ['vlajkova', ['cizi2']], ['vse', ['cizi', 'cizi2']]] as const) {
      const s = mise({ cile: jen({ druh: 'znicit', svazy: co as 'vse' }) })
      expect(hraj(s, 1)[0].po.konec).toBeNull()
      for (const id of kdo) trosky(s, id)
      expect(hraj(s, 1)[0].po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile' })
    }
    const nic = hraj(mise({ maxKol: 2, cile: jen({ druh: 'znicit', svazy: 'vse' }) }), 9)
    expect(nic.length).toBe(2); expect(nic[1].po.konec).toMatchObject({ vitez: 'souper', duvod: 'cile' })
  })
  test('pád soupeřovy vlajkové bitvu s jiným cílem nekončí, pád hráčovy ano', () => {
    const s = mise({ cile: jen({ druh: 'prezit', kol: 5 }) })
    sv_(s, 'cizi2').stav = 'utek'
    expect(hraj(s, 1)[0].po.konec).toBeNull()
    const h = mise({ cile: jen({ druh: 'prezit', kol: 5 }) })
    trosky(h, 'nasi')
    expect(hraj(h, 1)[0].po.konec).toMatchObject({ vitez: 'souper', duvod: 'vlajkova' })
  })
  test('soupeř na ústupu unikne a znicit už nejde', () => {
    const s = mise({ zamer: 'ustup', cile: jen({ druh: 'znicit', svazy: ['cizi'] }) })
    const z = hraj(s, 5, (b) => [roz(b, 'cizi', { kam: { x: 0, z: -720, hladina: 0 } })])
    expect(z.length).toBe(2)
    expect(z[1].udalosti.some((u) => u.typ === 'odlet' && u.svaz === 'cizi')).toBe(true)
    expect(z[1].po.konec).toMatchObject({ vitez: 'souper' })
  })
  test('obsadit a udrzet: kola se sčítají', () => {
    const o = { hrac: [sv('nasi', 'krizniky', 30, 0, 150, { vlajkova: true })], stanice: { rezim: 'sporna', drzi: null } as const, maxKol: 7 }
    const a = hraj(mise({ ...o, cile: jen({ druh: 'obsadit' }) }), 9)
    expect(a.at(-1)!.po.stanice.drzi).toBe('hrac'); expect(a.at(-1)!.po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile' })
    const b = hraj(mise({ ...o, cile: jen({ druh: 'udrzet', kol: 3 }) }), 9)
    expect(b.length).toBe(a.length + 2); expect(b.at(-1)!.po.konec!.vitez).toBe('hrac')
    // zbývá míň kol, než je potřeba: prohra hned, ne až na konci
    const c = hraj(mise({ stanice: { rezim: 'sporna', drzi: null }, maxKol: 7, cile: jen({ druh: 'udrzet', kol: 5 }) }), 9)
    expect(c.length).toBe(3); expect(c.at(-1)!.po.konec!.vitez).toBe('souper')
  })
  const konvoj = (o: Partial<ZadaniMise> = {}) => mise({
    hrac: [sv('nasi', 'krizniky', 20, 300, 400, { vlajkova: true }), sv('t1', 'transporty', 10, 0, 500), sv('t2', 'transporty', 10, 80, 500)], maxKol: 6,
    cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'dovest', svazy: ['t1', 't2'], kam: { x: 0, z: 200, hladina: 0, polomer: 120 }, lodi: 10 } }], ...o,
  })
  test('dovest: svaz v kruhu odletí, není to ztráta, čeká se na druhý', () => {
    const jed = (kdo: string[]) => (b: StavBitvy) => kdo.map((id) => roz(b, id, { kam: { x: 0, z: 150, hladina: 0 } }))
    const z = hraj(konvoj(), 9, jed(['t1', 't2'])), po = z.at(-1)!.po
    expect(z.flatMap((x) => x.udalosti.filter((u) => u.typ === 'odlet')).length).toBe(2)
    expect(sv_(po, 't1')).toMatchObject({ odletel: true, stav: 'pryc' }); expect(naZivu(po, 't1')).toBe(10)
    expect(po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile', ztraty: { hrac: 0 }, body: { souper: 0 } })
    const jeden = hraj(konvoj(), 9, jed(['t1']))
    expect(jeden.length).toBe(6); expect(jeden.at(-1)!.po.konec!.vitez).toBe('hrac')
  })
  test('dovest: málo zbylých lodí je prohra, rozprášený doprovod ne', () => {
    const s = konvoj(); trosky(s, 't1'); trosky(s, 't2', 9)
    expect(hraj(s, 1)[0].po.konec).toMatchObject({ vitez: 'souper', duvod: 'cile' })
    const d = konvoj({ hrac: [sv('nasi', 'krizniky', 20, 300, 400), sv('t1', 'transporty', 10, 0, 500), sv('t2', 'transporty', 10, 80, 500)] })
    trosky(d, 'nasi')
    expect(hraj(d, 1)[0].po.konec).toBeNull()
  })
  test('dovest platí i pro spořádaný ústup bojových svazů', () => {
    const s = mise({ maxKol: 5, cile: jen({ druh: 'dovest', svazy: ['nasi', 'druzi'], kam: { x: 0, z: 680, hladina: 0, polomer: 200 }, lodi: 40 }) })
    const z = hraj(s, 9, (b) => ['nasi', 'druzi'].map((id) => roz(b, id, { kam: { x: 0, z: 680, hladina: 0 }, postoj: 'ustup' })))
    expect(z.at(-1)!.po.konec).toMatchObject({ vitez: 'hrac', ztraty: { hrac: 0 } }); expect(z.length).toBeLessThan(4)
  })
  test('transporty nestřílejí a soupeř po nich jde i bez rozkazu', () => {
    expect(TRIDY.transporty.sila).toBe(0)
    const s = mise({ hrac: [sv('t1', 'transporty', 10, 0, 150), sv('nasi', 'krizniky', 10, 600, 600, { vlajkova: true })], souper: [sv('cizi', 'krizniky', 25, 0, -100)] })
    const z = provedKolo(s, [])
    expect(z.udalosti.some((u) => u.typ === 'palba' && u.od === 't1')).toBe(false)
    const palby = z.udalosti.flatMap((u) => (u.typ === 'palba' && u.od === 'cizi' ? [u.na] : []))
    expect(palby.length).toBeGreaterThan(5); expect(new Set(palby)).toEqual(new Set(['t1']))
    expect(sv_(z.po, 't1').lode.reduce((a, l) => a + 1 - l, 0)).toBeGreaterThan(2)
    expect(odhad(s, [], []).t1).toMatchObject({ znicim: [0, 0], vDosahu: false })
  })
  test('vedlejší cíle se vyhodnotí na konci a výhru nedrží', () => {
    const z = hraj(mise({ cile: [...zadani().cile, { id: 'v1', text: '', hlavni: false, cil: { druh: 'ztraty', nejvys: 3 } }, { id: 'v2', text: '', hlavni: false, cil: { druh: 'znicit', svazy: 'vlajkova' } }, { id: 'v3', text: '', hlavni: false, cil: { druh: 'prezit', kol: 8, svazy: ['druzi'] } }] }), 9)
    expect(z.length).toBe(3); expect(cil(z[1].po, 'v1').stav).toBe('bezi')
    expect(['v1', 'v2', 'v3'].map((x) => cil(z[2].po, x).stav)).toEqual(['splnen', 'nesplnen', 'splnen'])
  })
  test('hlavní ztraty: překročení je prohra', () => {
    const s = mise({ cile: [...zadani().cile, { id: 'z', text: '', hlavni: true, cil: { druh: 'ztraty', nejvys: 3 } }] })
    expect(hraj(s, 9).at(-1)!.po.konec!.vitez).toBe('hrac')
    trosky(s, 'druzi', 16)
    expect(hraj(s, 1)[0].po.konec).toMatchObject({ vitez: 'souper', duvod: 'cile' })
  })
  test('rozprášený soupeř splní prezit hned, ale čeká se na jeho zálohy z prilet i ze zvratu', () => {
    const s = mise({ cile: jen({ druh: 'prezit', kol: 7 }) })
    trosky(s, 'cizi'); trosky(s, 'cizi2')
    expect(hraj(s, 1)[0].po.konec).toMatchObject({ vitez: 'hrac' })
    const p = mise({ cile: jen({ druh: 'prezit', kol: 7 }), souper: [sv('cizi', 'fregaty', 5, 0, -500), sv('zaloha', 'krizniky', 20, 0, -600, { prilet: 3 })] })
    trosky(p, 'cizi')
    const z = hraj(p, 4)
    expect(z.length).toBe(4); expect(z[1].po.konec).toBeNull()
    expect(z[1].snimky.at(-1)!.svazy.zaloha).toBeUndefined(); expect(z[2].snimky[0].svazy.zaloha.zivych).toBe(20)
    const q = mise({ cile: jen({ druh: 'prezit', kol: 7 }), zvraty: [{ id: 'vlna', kdy: { kolo: 5 }, akce: [{ typ: 'posily', strana: 'souper', svaz: sv('vlna', 'krizniky', 20, 0, -600) }] }] })
    trosky(q, 'cizi'); trosky(q, 'cizi2')
    const k = hraj(q, 2)
    // soupeř nemá čím bojovat: vlna z 5. kola přiletí hned
    expect(k[0].zvraty!.map((x) => x.id)).toEqual(['vlna']); expect(k[0].po.konec).toBeNull(); expect(sv_(k[0].po, 'vlna').prilet).toBe(2)
    expect(k[1].snimky[0].svazy.vlna.zivych).toBe(20)
  })
})

describe('zvraty', () => {
  const zv = (kdy: ZadaniMise['zvraty'][0]['kdy'], ...akce: ZadaniMise['zvraty'][0]['akce']) => [{ id: 'z', kdy, akce }]
  test('každý nastane jednou a je v záznamu', () => {
    const z = hraj(mise({ cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 6 } }], zvraty: zv({ kolo: 2 }, { typ: 'rec', kdo: 'varga', text: 'Hrnek.' }, { typ: 'moralka', strana: 'hrac', o: -30 }) }), 5)
    expect(z.map((x) => x.zvraty?.length ?? 0)).toEqual([0, 1, 0, 0, 0])
    expect(z[1].po.mise!.hotove).toEqual(['z']); expect(z[1].pred.mise!.hotove).toEqual([])
    expect(sv_(z[1].po, 'nasi').moralka).toBeLessThan(sv_(z[0].po, 'nasi').moralka - 15)
  })
  test('smrt vlajkové: velení přejde, bitva jede, lodě padnou v záznamu', () => {
    const s = mise({ cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 4 } }, { id: 'v', text: '', hlavni: false, cil: { druh: 'ztraty', nejvys: 0 } }], zvraty: zv({ kolo: 2 }, { typ: 'zkaza', svaz: 'nasi', podil: 1 }) })
    const z = hraj(s, 9), k = z[1]
    expect(k.po.konec).toBeNull()
    expect(sv_(k.po, 'nasi')).toMatchObject({ stav: 'pryc', vlajkova: false }); expect(sv_(k.po, 'druzi').vlajkova).toBe(true)
    expect(k.udalosti.filter((u) => u.typ === 'ztrata' && u.svaz === 'nasi').length).toBe(30)
    expect(k.udalosti.some((u) => u.typ === 'vlajkova' && u.svaz === 'nasi')).toBe(true)
    expect(k.snimky.at(-1)!.svazy.nasi).toMatchObject({ zivych: 0, stav: 'pryc' }); expect(k.bilance.nasi.ztratil).toBe(30)
    for (let i = 1; i < k.udalosti.length; i++) expect(k.udalosti[i].t).toBeGreaterThanOrEqual(k.udalosti[i - 1].t)
    expect(z.at(-1)!.po.konec!.vitez).toBe('hrac'); expect(cil(z.at(-1)!.po, 'v').stav).toBe('splnen')
    // admirál padne dřív, než chtěl scénář: zvrat nastane hned, prohra ne
    const d = mise({ cile: s.mise!.cile.slice(0, 1), zvraty: s.mise!.zvraty })
    trosky(d, 'nasi')
    const y = hraj(d, 1)[0]
    expect(y.zvraty!.length).toBe(1); expect(y.po.konec).toBeNull(); expect(sv_(y.po, 'druzi').vlajkova).toBe(true)
  })
  test('částečná zkáza nechá vlajkovou loď', () => {
    const z = hraj(mise({ zvraty: zv({ kolo: 1 }, { typ: 'zkaza', svaz: 'nasi', podil: 0.5 }) }), 1)[0]
    expect(naZivu(z.po, 'nasi')).toBe(15); expect(sv_(z.po, 'nasi').lode[0]).toBe(1); expect(sv_(z.po, 'nasi').vlajkova).toBe(true)
  })
  test('posily, přeběhnutí a nový cíl', () => {
    const s = mise({
      cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 2 } }],
      zvraty: [
        { id: 'a', kdy: { kolo: 1 }, akce: [{ typ: 'posily', strana: 'hrac', svaz: sv('krahe', 'krizniky', 12, -600, 0) }, { typ: 'prebeh', svaz: 'druzi', ke: 'souper' }] },
        { id: 'b', kdy: { cil: 'c' }, akce: [{ typ: 'cil', cil: { id: 'd', text: '', hlavni: true, cil: { druh: 'prezit', kol: 10 } } }] },
      ],
    })
    const z = hraj(s, 3)
    expect(sv_(z[0].po, 'krahe')).toMatchObject({ prilet: 2, strana: 'hrac', celo: [1, 0, -0] }); expect(z[0].udalosti.some((u) => u.typ === 'posily' && u.svaz === 'krahe')).toBe(true)
    expect(sv_(z[0].po, 'druzi').strana).toBe('souper')
    expect(z[1].rozkazy.map((r) => r.svaz)).toEqual(expect.arrayContaining(['krahe', 'druzi']))
    expect(z[1].po.konec).toBeNull(); expect(cil(z[1].po, 'd').stav).toBe('bezi'); expect(z[1].po.maxKol).toBe(10)
    // rozkaz pálit na přeběhlíka platí, na vlastního ne
    expect(provedKolo(z[0].po, [roz(z[0].po, 'nasi', { cil: 'druzi' })]).rozkazy.find((r) => r.svaz === 'nasi')!.cil).toBe('druzi')
  })
  test('podmínky pryc, ztratyHrace, stanice a předčasný konec', () => {
    const p = mise({ zvraty: zv({ pryc: 'cizi' }, { typ: 'konec', vitez: 'hrac' }) })
    expect(hraj(p, 1)[0].po.konec).toBeNull(); trosky(p, 'cizi')
    expect(hraj(p, 1)[0].po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile' })
    const n = mise({ zvraty: zv({ ztratyHrace: 0.3 }, { typ: 'konec', vitez: 'souper' }) })
    expect(hraj(n, 1)[0].po.konec).toBeNull(); trosky(n, 'druzi', 5)
    expect(hraj(n, 1)[0].po.konec).toMatchObject({ vitez: 'souper' })
    const s = mise({ stanice: { rezim: 'sporna', drzi: 'hrac' }, zvraty: zv({ stanice: 'hrac' }, { typ: 'moralka', strana: 'souper', o: -10 }) })
    expect(hraj(s, 1)[0].zvraty!.length).toBe(1)
  })
})

test('mise je deterministická a nemění vstup', () => {
  const s = mise({ zvraty: [{ id: 'z', kdy: { kolo: 1 }, akce: [{ typ: 'zkaza', svaz: 'cizi', podil: 0.4 }, { typ: 'prebeh', svaz: 'druzi', ke: 'souper' }] }] }), pred = JSON.stringify(s)
  const jed = (b: StavBitvy): Rozkaz[] => b.svazy.map((v) => roz(b, v.id, { kam: { x: 0, z: 0, hladina: 0 }, postoj: 'utok' }))
  expect(JSON.stringify(hraj(s, 8, jed))).toBe(JSON.stringify(hraj(s, 8, jed)))
  expect(JSON.stringify(s)).toBe(pred)
})
