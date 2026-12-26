import { describe, expect, test } from 'vitest'
import { novaBitva, provedKolo, vychoziRozkaz } from '../src/jadro'
import type { Rozkaz, StavBitvy } from '../src/jadro/typy'
import { naplanuj, naplanujPoCastech, poradit, zamery } from '../src/souper'
import { hraj, mise, sv } from './mise-pomoc'

const oba = (s: StavBitvy): Rozkaz[] => [...poradit(s, []), ...naplanuj(s, 'souper')]
const jen = (s: StavBitvy) => naplanuj(s, 'souper')
const po = (s: StavBitvy, id: string) => s.svazy.find((x) => x.id === id)!
const vzd = (s: StavBitvy, a: string, b: string) => Math.hypot(...po(s, a).poloha.map((v, i) => v - po(s, b).poloha[i]))

describe('štáb v misi', () => {
  const kam = { x: 0, z: -500, hladina: 0 as const, polomer: 130 }
  const doprovod = (seed: number) => mise({
    seed, maxKol: 10, zamer: 'lov', hrac: [sv('nasi', 'krizniky', 30, 0, 300, { vlajkova: true }), sv('stit', 'fregaty', 30, 100, 300), sv('lide', 'transporty', 10, 0, 450)],
    souper: [sv('lovci', 'stihaci', 25, 400, -200, { vlajkova: true })], cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'dovest', svazy: ['lide'], kam, lodi: 5 } }],
  })
  test('dovede transporty do průchodu proti slabšímu lovci', () => {
    const vyhry = [1, 2, 3, 4].filter((seed) => hraj(doprovod(seed), 10, oba).at(-1)!.po.konec!.vitez === 'hrac').length
    expect(vyhry).toBeGreaterThanOrEqual(3)
  })
  test('stáhne vlastní svazy, když mají odletět', () => {
    const s = mise({ maxKol: 7, zamer: 'utok', hrac: [sv('nasi', 'krizniky', 20, 0, 100, { vlajkova: true }), sv('druzi', 'fregaty', 20, 120, 100)], souper: [sv('cizi', 'krizniky', 50, 0, -400, { vlajkova: true })],
      cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'dovest', svazy: ['nasi', 'druzi'], kam: { x: 0, z: 620, hladina: 0, polomer: 150 }, lodi: 20 } }] })
    const k = hraj(s, 7, oba).at(-1)!.po
    expect(k.konec!.vitez).toBe('hrac'); expect(po(k, 'nasi').odletel).toBe(true)
  })
  test('do vzbouřených vlastních lidí nestřílí: za deset kol nepřijdou naší palbou o jedinou loď', () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = mise({ seed, maxKol: 10, zamer: 'obrana', hrac: [sv('nasi', 'krizniky', 26, 0, 280, { vlajkova: true }), sv('krtci', 'torpedovci', 20, 180, 370), sv('jezci', 'fregaty', 24, -180, 330), sv('letka', 'stihaci', 45, 320, 300)],
        souper: [sv('vzboureni', 'krizniky', 24, 40, -90, { vlastni: true, moralka: 65 }), sv('smena', 'fregaty', 20, 250, -150, { vlastni: true, moralka: 60 }), sv('dohled', 'bitevni', 6, 0, -470, { hladina: 1, vlajkova: true }), sv('eskorta', 'fregaty', 18, -120, -420, { hladina: 1 })],
        cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 10 } }, { id: 'd', text: '', hlavni: false, cil: { druh: 'znicit', svazy: ['dohled'] } }] })
      for (const z of hraj(s, 10, oba)) {
        const vlastni = new Set(z.pred.svazy.filter((x) => x.vlastni && x.strana === 'souper').map((x) => x.id))
        expect(z.rozkazy.filter((r) => z.pred.svazy.find((x) => x.id === r.svaz)!.strana === 'hrac' && r.cil && vlastni.has(r.cil))).toEqual([])
        expect(z.udalosti.filter((u) => u.typ === 'palba' && vlastni.has(u.na) && z.pred.svazy.find((x) => x.id === u.od)?.strana === 'hrac')).toEqual([])
        for (const id of vlastni) expect(z.bilance[id]?.ztratil ?? 0, `${id} seed ${seed} kolo ${z.kolo}`).toBe(0)
      }
    }
  }, 60_000)
  test('v pevnosti míří na sekce, které jsou na řadě', () => {
    const s = mise({ maxKol: 12, zamer: 'obrana', hrac: [sv('nasi', 'krizniky', 30, 0, 330, { vlajkova: true }), sv('krtci', 'torpedovci', 30, 150, 330)], souper: [], stanice: { rezim: 'pevnost', drzi: 'souper' },
      cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'sekce', sekce: ['reaktor-1', 'reaktor-2'] } }] })
    expect(poradit(s, []).some((r) => r.cil?.startsWith('reaktor'))).toBe(true)
    expect(hraj(s, 12, (x) => poradit(x, [])).at(-1)!.po.konec!.vitez).toBe('hrac')
  }, 20_000)
})

describe('záměry soupeře', () => {
  test('ústup: mizí domů, většina svazů unikne', () => {
    const s = mise({ maxKol: 10, zamer: 'ustup', souper: [sv('a', 'krizniky', 20, 0, -350), sv('b', 'fregaty', 20, 200, -350, { vlajkova: true })], cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'znicit', svazy: 'vse' } }] })
    const k = hraj(s, 10, jen).at(-1)!.po
    expect(k.svazy.filter((x) => x.strana === 'souper' && x.odletel).length).toBe(2)
  })
  test('obrana: nenechá se vylákat od stanice', () => {
    const s = mise({ maxKol: 6, zamer: 'obrana', stanice: { rezim: 'sporna', drzi: 'souper' }, hrac: [sv('nasi', 'stihaci', 20, 0, 700, { vlajkova: true })], souper: [sv('a', 'krizniky', 30, 0, -200, { vlajkova: true }), sv('b', 'fregaty', 20, 150, -150)], cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'obsadit' } }] })
    for (const z of hraj(s, 5, jen)) for (const id of ['a', 'b']) { const p = po(z.po, id).poloha; expect(Math.hypot(p[0], p[2])).toBeLessThan(400) }
  })
  test('lov: jde po transportech, i když je válečný svaz blíž', () => {
    const s = mise({ maxKol: 8, zamer: 'lov', hrac: [sv('nasi', 'krizniky', 12, -400, 300, { vlajkova: true }), sv('lide', 'transporty', 12, 300, 450)], souper: [sv('a', 'stihaci', 60, 0, -100, { vlajkova: true })],
      cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'dovest', svazy: ['lide'], kam: { x: 300, z: -600, hladina: 0, polomer: 120 }, lodi: 6 } }] })
    const z = hraj(s, 2, jen)
    expect(vzd(z.at(-1)!.po, 'a', 'lide')).toBeLessThan(vzd(s, 'a', 'lide') / 2)
  })
})

describe('kousky a povahy', () => {
  test('v prvním kole kousek nepoužije nikdo, během bitvy ano a každý jednou', () => {
    let pouzito = 0
    for (const seed of [3, 4, 5]) {
      let s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed }); const kdo = new Set<string>()
      while (!s.konec) {
        const r = [...naplanuj(s, 'hrac'), ...naplanuj(s, 'souper')]
        for (const x of r) if (x.kousek) { expect(s.kolo).toBeGreaterThan(1); expect(kdo.has(x.svaz)).toBe(false); expect(po(s, x.svaz).kousek).toBeTruthy(); kdo.add(x.svaz) }
        s = provedKolo(s, r).po
      }
      pouzito += kdo.size
    }
    expect(pouzito).toBeGreaterThan(3)
  }, 30_000)
  test('Ragna útočí víc než Krahe', () => {
    const utoku = (velitel: string) => { let n = 0; for (let seed = 1; seed <= 8; seed++) { const s = mise({ seed, souper: [sv('a', 'krizniky', 25, 0, -200, { vlajkova: true, velitel }), sv('b', 'krizniky', 25, 250, -200, { velitel }), sv('c', 'fregaty', 20, -250, -200, { velitel })], cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'znicit', svazy: 'vse' } }] }); n += naplanuj(s, 'souper').filter((r) => r.postoj === 'utok').length } return n }
    expect(utoku('ragna')).toBeGreaterThan(utoku('krahe'))
  })
  test('záměry ukazují pravdu i s kouskem a plán po částech je stejný', async () => {
    let s = novaBitva({ velikost: 'velkobitva', obtiznost: 'lehka', seed: 6 })
    for (let i = 0; i < 3; i++) s = provedKolo(s, [...s.svazy.filter((x) => x.strana === 'hrac').map((x) => vychoziRozkaz(s, x.id)), ...naplanuj(s, 'souper')]).po
    const plan = naplanuj(s, 'souper')
    for (const z of zamery(s, plan)) expect(z.rozkaz).toEqual(plan.find((r) => r.svaz === z.svaz))
    expect(await naplanujPoCastech(s, 'souper', 1)).toEqual(plan)
  })
})

describe('průlet', () => {
  const T = [['krizniky', 10, 0, 520], ['fregaty', 12, -170, 540], ['torpedovci', 12, 170, 580], ['stihaci', 26, 330, 520]] as const
  const flotila = (z: 1 | -1, k: number) => T.map(([t, n, x, y], i) => sv((z > 0 ? 'h' : 's') + i, t, Math.max(2, Math.round(n * k)), x * z, y * z, { vlajkova: i === 0 }))
  /** průměrný díl ztracených lodí obou stran */
  const prulet = (kolik: number) => {
    const v = { hrac: 0, souper: 0 }, celkem = { hrac: 0, souper: 0 }
    for (let seed = 1; seed <= 8; seed++) {
      const s = mise({ seed, maxKol: 4, zamer: 'utok', hrac: flotila(1, 1), souper: flotila(-1, kolik), prulet: { rychlost: 0.6 }, cile: [{ id: 'c', text: '', hlavni: true, cil: { druh: 'prezit', kol: 4 } }] })
      for (const x of hraj(s, 4, oba).at(-1)!.po.svazy) { celkem[x.strana] += x.lode.length; v[x.strana] += x.lode.filter((l) => l <= 0).length }
    }
    return { hrac: v.hrac / celkem.hrac, souper: v.souper / celkem.souper }
  }
  test('stejné flotily ztratí zhruba stejně, slabší soupeř víc, ale ani hráč neproletí zadarmo', () => {
    const rovne = prulet(1), slabsi = prulet(0.7)
    expect(rovne.souper / rovne.hrac).toBeLessThan(2); expect(rovne.hrac / rovne.souper).toBeLessThan(2)
    expect(slabsi.souper).toBeGreaterThan(slabsi.hrac); expect(slabsi.hrac).toBeGreaterThan(0.05)
  }, 60_000)
})
