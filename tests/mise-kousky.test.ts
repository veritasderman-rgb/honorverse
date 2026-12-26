import { describe, expect, test } from 'vitest'
import { KOUSKY, UCINKY, VYLEPSENI, dosahLetu, letiPruletem, novaMise, odhad, odkrytiSekce, provedKolo, type Kousek, type Rozkaz, type StavBitvy, type Svaz } from '../src/jadro'
import { rozkaz, situace, svaz, zivych } from './jadro-pomoc'
import { cil, hraj, mise, roz, sv, zadani } from './mise-pomoc'

const trup = (s: StavBitvy, id: string) => svaz(s, id).lode.reduce((a, l) => a + l, 0)
const stranou = [{ id: 'h9', trida: 'stihaci' as const, x: -700, z: 700 }, { id: 's9', trida: 'stihaci' as const, x: 700, z: -700 }]
/** Zahraje kolo dvakrát, s kouskem a bez něj. */
function dvakrat(s: StavBitvy, id: string, kousek: Kousek, r: Rozkaz[]) {
  svaz(s, id).kousek = kousek; svaz(s, id).velitel = 'x'
  const s1 = provedKolo(s, r.map((x) => (x.svaz === id ? { ...x, kousek: true } : x))), bez = provedKolo(s, r.map((x) => ({ ...x, kousek: false })))
  expect(s1.udalosti.filter((u) => u.typ === 'kousek')).toEqual([{ typ: 'kousek', t: 0, svaz: id, kousek }])
  expect(svaz(s1.po, id).kousekPouzit).toBe(true); expect(svaz(bez.po, id).kousekPouzit).toBeFalsy()
  return { s: s1, bez }
}

describe('kousky', () => {
  test('jen jednou za bitvu a jen kdo ho má', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200 }, { id: 'h2', trida: 'krizniky', x: 300, z: 200 }, ...stranou])
    svaz(s, 'h1').kousek = 'zed'
    const z = provedKolo(s, [rozkaz(s, 'h1', { kousek: true }), rozkaz(s, 'h2', { kousek: true })])
    expect(z.rozkazy.filter((r) => r.kousek).map((r) => r.svaz)).toEqual(['h1'])
    expect(provedKolo(z.po, [rozkaz(z.po, 'h1', { kousek: true })]).rozkazy.some((r) => r.kousek)).toBe(false)
    expect(z.po.veleni.hrac).toBe(3)
  })
  test('Průlet: dvojnásobný let skrz nepřítele a palba', () => {
    const s = situace([{ id: 'h1', trida: 'stihaci', x: 500, z: 300, formace: 'kuzel' }, { id: 's1', trida: 'torpedovci', x: 500, z: 0 }, ...stranou])
    svaz(s, 'h1').kousek = 'prulet'
    const r = rozkaz(s, 'h1', { kam: { x: 500, z: -500, hladina: 0 }, postoj: 'utok', cil: 's1', kousek: true })
    expect(letiPruletem(svaz(s, 'h1'), r)).toBe(true)
    expect(dosahLetu(svaz(s, 'h1'), 'kuzel', null, 0, true)).toBeCloseTo(2 * dosahLetu(svaz(s, 'h1'), 'kuzel', null, 0))
    const { s: a, bez } = dvakrat(s, 'h1', 'prulet', [r])
    expect(svaz(a.po, 'h1').poloha[2]).toBeLessThan(-480)
    expect(Math.abs(svaz(a.po, 'h1').poloha[0] - 500)).toBeLessThan(5)   // nic ho neodtlačilo
    expect(svaz(bez.po, 'h1').poloha[2]).toBeGreaterThan(-300)
    expect(a.udalosti.some((u) => u.typ === 'palba' && u.od === 'h1')).toBe(true)
  })
  test('Zeď: rána shora do stěny ztratí sílu', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 0 }, { id: 's1', trida: 'krizniky', x: 500, z: -100, h: 1, formace: 'rozptyl' }, ...stranou])
    const { s: a, bez } = dvakrat(s, 'h1', 'zed', [rozkaz(s, 's1', { cil: 'h1' }), rozkaz(s, 'h1')])
    expect(30 - trup(a.po, 'h1')).toBeLessThan((30 - trup(bez.po, 'h1')) * 0.45)
    expect(a.udalosti.some((u) => u.typ === 'podelna')).toBe(false); expect(bez.udalosti.some((u) => u.typ === 'podelna')).toBe(true)
  })
  test('Jedna rána: torpédovci dají v kole citelně víc', () => {
    const s = situace([{ id: 'h1', trida: 'torpedovci', x: 500, z: 250, dil: 0.4 }, { id: 's1', trida: 'bitevni', x: 500, z: 0 }, ...stranou])
    const { s: a, bez } = dvakrat(s, 'h1', 'salva', [rozkaz(s, 'h1', { cil: 's1' })])
    expect(8 - trup(a.po, 's1')).toBeGreaterThan((8 - trup(bez.po, 's1')) * 1.25)
  })
  test('Návnada: sousedovi se uleví a ztráty dohromady klesnou', () => {
    const s = situace([{ id: 'h1', trida: 'fregaty', x: 420, z: 250, formace: 'koule' }, { id: 'h2', trida: 'torpedovci', x: 560, z: 250 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
    svaz(s, 'h2').zasoba = { torpedo: 0 } // jinak salva střelce smete dřív, než začne pálit
    const { s: a, bez } = dvakrat(s, 'h1', 'navnada', [rozkaz(s, 's1', { cil: 'h2' }), rozkaz(s, 'h1')])
    expect(a.bilance.h2.ztratil).toBe(0); expect(bez.bilance.h2.ztratil).toBeGreaterThan(5)
    expect(a.bilance.h1.ztratil).toBeLessThan(bez.bilance.h2.ztratil)
  })
  test('Za letu: opraví trupy a vrátí lodě', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 500 }, { id: 'h2', trida: 'krizniky', x: 350, z: 500 }, ...stranou])
    svaz(s, 'h1').lode.fill(0, 0, 10).fill(0.4, 10, 20); svaz(s, 'h2').lode.fill(0.4, 0, 10)
    const { s: a } = dvakrat(s, 'h1', 'oprava', [rozkaz(s, 'h1')])
    expect(zivych(a.po, 'h1')).toBe(25); expect(svaz(a.po, 'h1').lode[12]).toBeCloseTo(0.9); expect(svaz(a.po, 'h2').lode[3]).toBeCloseTo(0.65)
    expect(a.snimky[0].svazy.h1.zivych).toBe(25)
  })
  test('Ticho v éteru: nepřátelé poblízku dají polovinu, vzdálení ne', () => {
    for (const [x, dil] of [[430, 0.6], [-600, 1.01]] as const) {
      const s = situace([{ id: 'h1', trida: 'fregaty', x, z: 250, formace: 'koule' }, { id: 'h2', trida: 'krizniky', x: 560, z: 250 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
      const { s: a, bez } = dvakrat(s, 'h1', 'ruseni', [rozkaz(s, 's1', { cil: 'h2' }), rozkaz(s, 'h1')]), z = (q: StavBitvy) => 30 - trup(q, 'h2')
      expect(z(a.po)).toBeLessThanOrEqual(z(bez.po) * dil)
      if (dil > 1) expect(z(a.po)).toBeCloseTo(z(bez.po))
    }
  })
  test('Lov: zlomený svaz neuteče a dostane dvojnásob, zdravý ne', () => {
    const s = situace([{ id: 'h1', trida: 'stihaci', x: 500, z: 100, formace: 'kuzel' }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
    svaz(s, 's1').stav = 'utek'
    const { s: a, bez } = dvakrat(s, 'h1', 'lov', [rozkaz(s, 'h1', { cil: 's1' })])
    expect(a.bilance.s1.ztratil).toBeGreaterThan(bez.bilance.s1.ztratil * 1.6)
    expect(svaz(a.po, 's1').poloha[2]).toBeGreaterThan(svaz(bez.po, 's1').poloha[2] + 50)
  })
  test('Slib: +20 morálky celé flotile', () => {
    const s = situace([{ id: 'h1', trida: 'bitevni', x: 500, z: 500, moralka: 40 }, { id: 'h2', trida: 'krizniky', x: -500, z: 500, moralka: 30 }, ...stranou])
    const { s: a, bez } = dvakrat(s, 'h1', 'slib', [rozkaz(s, 'h1')])
    for (const id of ['h1', 'h2']) expect(svaz(a.po, id).moralka).toBeCloseTo(svaz(bez.po, id).moralka + 20)
    expect(svaz(a.po, 's9').moralka).toBeCloseTo(svaz(bez.po, 's9').moralka)
  })
  test('odhad kousek vidí', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 0 }, { id: 's1', trida: 'krizniky', x: 500, z: -100, h: 1, formace: 'rozptyl' }, ...stranou])
    svaz(s, 'h1').kousek = 'zed'
    const o = (kousek: boolean) => odhad(s, [rozkaz(s, 'h1', { kousek })], [{ svaz: 's1', znamy: true, rozkaz: rozkaz(s, 's1', { cil: 'h1' }) }]).h1
    expect(o(true).ztratim[1]).toBeLessThan(o(false).ztratim[0]); expect(o(true).moralkaPo).toBeGreaterThan(o(false).moralkaPo)
  })
  test('popisy sedí s čísly', () => {
    expect(KOUSKY.zed.popis).toContain('o pětinu'); expect(UCINKY.zed).toBe(0.8)
    expect(KOUSKY.slib.popis).toContain(`+${UCINKY.slib}`); expect(KOUSKY.salva.popis).toContain('pět sekund'); expect(UCINKY.salvaDoba).toBe(5)
    expect(KOUSKY.ruseni.popis).toContain('na polovinu'); expect(UCINKY.ruseni).toBe(0.5); expect(UCINKY.navnada).toBe(0.5); expect(UCINKY.lov).toBe(2); expect(UCINKY.salva).toBe(2)
    expect(KOUSKY.oprava.popis).toContain('šestou'); expect(UCINKY.opravaLodi).toBe(6)
    expect(VYLEPSENI.pancir.popis).toContain('15 %'); expect(UCINKY.pancir).toBe(1.15); expect(VYLEPSENI.motory.popis).toContain('15 %'); expect(UCINKY.motoryLet).toBe(1.15)
    expect(VYLEPSENI.zamerovace.popis).toContain('12 %'); expect(UCINKY.zamerovace).toBe(1.12); expect(UCINKY.clony).toBe(0.75); expect(UCINKY.hlasnice).toBe(0.8); expect(UCINKY.torpeda).toBeCloseTo(4 / 3)
  })
})

describe('zkušenost a vylepšení', () => {
  /** Křižníky proti sobě; druhý parametr upraví obránce. */
  const souboj = (uprav: Partial<Svaz>, h: 0 | 1 = 0) => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 250 }, { id: 's1', trida: 'krizniky', x: 500, z: h ? 150 : 0, h, formace: h ? 'rozptyl' : 'stena' }, ...stranou])
    Object.assign(svaz(s, 'h1'), uprav)
    const p = provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's1', { cil: 'h1' })]).po
    return { moje: 30 - trup(p, 'h1'), cizi: 30 - trup(p, 's1'), moralka: 90 - svaz(p, 'h1').moralka }
  }
  const nic = souboj({}), shora = souboj({}, 1)
  test('zkušenost zvedá palbu a drží morálku, po malých krocích', () => {
    let min = nic
    for (const zkusenost of [1, 2, 3] as const) { const v = souboj({ zkusenost }); expect(v.cizi).toBeGreaterThan(min.cizi); expect(v.moralka).toBeLessThan(min.moralka); min = v }
    expect(min.cizi / nic.cizi).toBeGreaterThan(1.05); expect(min.cizi / nic.cizi).toBeLessThan(1.2)
  })
  test('každé vylepšení dělá, co slibuje', () => {
    expect(souboj({ vylepseni: ['pancir'] }).moje / nic.moje).toBeCloseTo(1 / 1.15, 1)
    expect(souboj({ vylepseni: ['zamerovace'] }).cizi / nic.cizi).toBeCloseTo(1.12, 1)
    expect(souboj({ vylepseni: ['hlasnice'] }).moralka / nic.moralka).toBeLessThan(0.9)
    expect(souboj({ vylepseni: ['clony'] }, 1).moje / shora.moje).toBeCloseTo(0.75, 1); expect(souboj({ vylepseni: ['clony'] }).moje).toBeCloseTo(nic.moje, 5)
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 250 }, ...stranou]), v = svaz(s, 'h1')
    expect(dosahLetu({ ...v, vylepseni: ['motory'] }, 'stena', null, 0) / dosahLetu(v, 'stena', null, 0)).toBeCloseTo(1.15)
  })
  test('rychlá torpéda doletí dřív a víc jich v kole dopadne', () => {
    const s = situace([{ id: 'h1', trida: 'torpedovci', x: 500, z: 380 }, { id: 's1', trida: 'bitevni', x: 500, z: 0 }, ...stranou])
    const let_ = (v: string[]) => { Object.assign(svaz(s, 'h1'), { vylepseni: v }); const u = provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' })]).udalosti.find((x) => x.typ === 'palba' && x.zbran === 'torpedo'); return u?.typ === 'palba' ? u.let : 0 }
    expect(let_([]) / let_(['torpeda'])).toBeCloseTo(4 / 3, 1)
  })
})

describe('pevnost', () => {
  const pevnost = (hrac = [sv('nasi', 'krizniky', 30, 0, 400, { vlajkova: true })], o = {}) => mise({ hrac, souper: [], stanice: { rezim: 'pevnost', drzi: 'souper' }, maxKol: 12, cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'sekce', sekce: ['jadro'] } }], ...o })
  const sek = (s: StavBitvy, id: string) => s.stanice.sekce.find((x) => x.id === id)!
  test('odkrytí: štít shora, reaktory zdola, baterie ze svého boku', () => {
    const s = pevnost(), o = (id: string, ...p: [number, number, number]) => odkrytiSekce(sek(s, id), [0, 0, 0], p)
    expect(o('stit', 0, 200, 200)).toBe(1); expect(o('stit', 0, 0, 300)).toBeLessThan(0.5); expect(o('stit', 0, -200, 200)).toBe(0.25)
    expect(o('reaktor-1', 100, -200, 100)).toBe(1); expect(o('reaktor-1', 0, 200, 100)).toBe(0.25)
    expect(o('baterie-3', 0, 0, 400)).toBe(1); expect(o('baterie-3', 0, 0, -400)).toBe(0.25)
    expect(o('jadro', 0, 200, 100)).toBe(1); expect(o('jadro', 0, 0, 300)).toBe(0.6)
  })
  test('štít drží jádro, dokud běží generátor a reaktory', () => {
    const ubral = (zhasni: string[]) => { const s = pevnost(); for (const id of zhasni) sek(s, id).trup = 0; return sek(s, 'jadro').max - sek(provedKolo(s, [roz(s, 'nasi', { cil: 'jadro' })]).po, 'jadro').trup }
    const plny = ubral([]), pul = ubral(['reaktor-1'])
    expect(plny).toBeGreaterThan(0); expect(pul / plny).toBeCloseTo(5.5, 0)
    expect(ubral(['reaktor-1', 'reaktor-2']) / plny).toBeCloseTo(10, 0); expect(ubral(['stit']) / plny).toBeCloseTo(10, 0)
  })
  test('baterie pálí jen na svůj bok a do jiné hladiny zpola', () => {
    const s = pevnost(), kdo = (b: StavBitvy) => new Set(provedKolo(b, []).udalosti.flatMap((u) => (u.typ === 'palba' && u.od.startsWith('baterie') ? [u.od] : [])))
    expect(kdo(s)).toEqual(new Set(['baterie-3']))
    const ztr = (hladina: 0 | 1) => { const b = pevnost([sv('nasi', 'krizniky', 30, 0, 300, { vlajkova: true, hladina, formace: 'koule' })]); return 30 - trup(provedKolo(b, []).po, 'nasi') }
    expect(ztr(1)).toBeLessThan(ztr(0) * 0.65)
  })
  test('živé doky posílají posily, mrtvé ne', () => {
    const daleko = [sv('nasi', 'krizniky', 30, 700, 700, { vlajkova: true })], prileti = (s: StavBitvy) => hraj(s, 6).at(-1)!.po.svazy.filter((v) => v.strana === 'souper').length
    const s = pevnost(daleko)
    expect(prileti(s)).toBe(4)
    sek(s, 'dok-1').trup = 0; expect(prileti(s)).toBe(2)
    sek(s, 'dok-2').trup = 0; expect(prileti(s)).toBe(0)
  })
  test('odhad řekne ubraný trup a rozkaz bez cíle si sekci najde sám', () => {
    const s = pevnost([sv('nasi', 'krizniky', 30, 0, 350, { vlajkova: true })]), o = odhad(s, [roz(s, 'nasi', { cil: 'baterie-3' })], []).nasi
    const ubral = sek(s, 'baterie-3').max - sek(provedKolo(s, [roz(s, 'nasi', { cil: 'baterie-3' })]).po, 'baterie-3').trup
    expect(o.zasahnu!.na).toBe('baterie-3'); expect(ubral).toBeGreaterThan(o.znicim[0]); expect(ubral).toBeLessThan(o.znicim[1])
    expect(odhad(s, [], []).nasi.zasahnu!.na).toBe('baterie-3')
  })
  test('pád jádra zhasne celou pevnost a splní cíl; svaz do ní nevletí', () => {
    const s = pevnost([sv('nasi', 'krizniky', 30, 0, 300, { vlajkova: true })])
    sek(s, 'jadro').trup = 5; sek(s, 'stit').trup = 0
    const z = provedKolo(s, [roz(s, 'nasi', { cil: 'jadro', kam: { x: 0, z: 0, hladina: 0 } })])
    expect(z.udalosti.filter((u) => u.typ === 'sekce').length).toBe(9); expect(z.po.stanice.sekce.every((x) => x.trup === 0)).toBe(true)
    expect(z.po.konec).toMatchObject({ vitez: 'hrac', duvod: 'cile' }); expect(cil(z.po, 'c').postup).toBe(1)
    expect(Math.hypot(svaz(z.po, 'nasi').poloha[0], svaz(z.po, 'nasi').poloha[2])).toBeGreaterThan(150)
  })
  test('obsadit jde až bez štítu a baterií; po zničení jádra vůbec', () => {
    const cile = [{ id: 'c', text: '', hlavni: true, cil: { druh: 'obsadit' as const } }], s = pevnost([sv('nasi', 'krizniky', 30, 0, 300, { vlajkova: true })], { cile })
    const jed = (b: StavBitvy) => [roz(b, 'nasi', { kam: { x: 0, z: 100, hladina: 0 }, cil: 'dok-1' })]
    expect(hraj(s, 4, jed).at(-1)!.po.stanice.obsazeni).toBe(-100)
    for (const x of s.stanice.sekce) if (x.druh === 'stit' || x.druh === 'baterie') x.trup = 0
    expect(hraj(s, 8, jed).at(-1)!.po.konec).toMatchObject({ vitez: 'hrac' })
    sek(s, 'jadro').trup = 0
    expect(hraj(s, 1)[0].po.konec).toMatchObject({ vitez: 'souper' })
  })
  test('hráčova pevnost pálí za hráče', () => {
    const s = novaMise(zadani({ stanice: { rezim: 'pevnost', drzi: 'hrac' }, souper: [sv('cizi', 'krizniky', 30, 0, -400)] }))
    const z = provedKolo(s, [roz(s, 'cizi', { cil: 'baterie-4' })])
    expect(z.udalosti.some((u) => u.typ === 'palba' && u.od === 'baterie-4' && u.na === 'cizi')).toBe(true)
    expect(z.po.stanice.sekce.find((x) => x.id === 'baterie-4')!.trup).toBeLessThan(420)
  })
})
