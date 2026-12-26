import { describe, expect, test } from 'vitest'
import {
  BOJISTE, DELKA_KOLA, FORMACE, KROK, TRIDY, VELIKOSTI, VELITELE, VYSKA_HLADINY, dosahLetu, novaBitva, odhad, orizniKam, polomerSvazu, provedKolo, urciSmer, vychoziRozkaz,
  type Rozkaz, type StavBitvy, type Vec3, type Velikost, type Zamer,
} from '../src/jadro'
import { rozkaz, situace, svaz, zivych } from './jadro-pomoc'

const nova = (velikost: Velikost = 'bitva', seed = 3) => novaBitva({ velikost, obtiznost: 'stredni', seed })
/** Obě strany letí ke středu a pálí. */
const vpred = (s: StavBitvy, strana?: string): Rozkaz[] => s.svazy.filter((v) => v.stav === 'boj' && (!strana || v.strana === strana))
  .map((v) => rozkaz(s, v.id, { kam: { x: v.poloha[0] * 0.8, z: v.poloha[2] * 0.35, hladina: v.hladina }, postoj: 'utok' }))
const ztraceno = (s: StavBitvy, id: string) => svaz(s, id).lode.reduce((a, l) => a + 1 - l, 0)
/** Daleké svazy, aby zkouška neskončila rozprášením. */
const stranou = [{ id: 'h9', trida: 'stihaci' as const, x: -700, z: 700 }, { id: 's9', trida: 'stihaci' as const, x: 700, z: -700 }]

describe('nová bitva', () => {
  test('sestavy, vlajková, jména a zrcadlo', () => {
    for (const velikost of Object.keys(VELIKOSTI) as Velikost[]) for (let seed = 1; seed < 12; seed++) {
      const s = nova(velikost, seed)
      const h = s.svazy.filter((v) => v.strana === 'hrac'), p = s.svazy.filter((v) => v.strana === 'souper')
      expect(h.length).toBe(VELIKOSTI[velikost].sestava.length)
      expect(h.filter((v) => v.vlajkova).map((v) => v.trida)).toEqual([velikost === 'sarvatka' ? 'krizniky' : 'bitevni'])
      expect(new Set(s.svazy.map((v) => v.jmeno)).size).toBe(s.svazy.length)
      h.forEach((v, i) => { expect(p[i].poloha[0]).toBeCloseTo(-v.poloha[0]); expect(p[i].poloha[1]).toBe(v.poloha[1]); expect(p[i].poloha[2]).toBeCloseTo(-v.poloha[2]); expect(v.poloha[2]).toBeGreaterThan(170) })
      expect([2, 4]).toContain(s.pole.length)
      for (const a of s.pole) expect(s.pole.some((b) => Math.abs(b.poloha[0] + a.poloha[0]) < 1e-6 && Math.abs(b.poloha[2] + a.poloha[2]) < 1e-6 && b.polomer === a.polomer)).toBe(true)
      for (const a of h) for (const b of h) if (a !== b && a.hladina === b.hladina) expect(Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[2] - b.poloha[2])).toBeGreaterThan(60)
    }
  })
  test('vlastní sestava', () => {
    const s = novaBitva({ velikost: 'bitva', obtiznost: 'lehka', seed: 1, sestava: ['stihaci', 'fregaty', 'fregaty', 'fregaty', 'fregaty', 'fregaty', 'fregaty'] })
    expect(new Set(s.svazy.map((v) => v.jmeno)).size).toBe(s.svazy.length)
    expect(s.svazy[1].vlajkova).toBe(true)
  })
})

describe('kolo', () => {
  test('je deterministické a nemění vstup', () => {
    const s = nova(), r = vpred(s), k1 = JSON.stringify(s), k2 = JSON.stringify(r)
    let a = s, b = s
    for (let i = 0; i < 4; i++) { a = provedKolo(a, vpred(a)).po; b = provedKolo(b, vpred(b)).po }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    odhad(s, r, [])
    expect(JSON.stringify(s)).toBe(k1); expect(JSON.stringify(r)).toBe(k2)
    const z = provedKolo(a, vpred(a)), pred = JSON.stringify(z.pred)
    provedKolo(z.po, vpred(z.po))
    expect(JSON.stringify(z.pred)).toBe(pred)
  })
  test('záznam sedí se stavem', () => {
    let s = nova()
    for (let i = 0; i < 6 && !s.konec; i++) {
      const z = provedKolo(s, vpred(s))
      expect(z.snimky.length).toBe(DELKA_KOLA / KROK + 1)
      expect(z.snimky[0].t).toBe(0); expect(z.snimky.at(-1)!.t).toBe(DELKA_KOLA)
      for (let j = 1; j < z.udalosti.length; j++) expect(z.udalosti[j].t).toBeGreaterThanOrEqual(z.udalosti[j - 1].t)
      const padlo = new Set<string>()
      for (const u of z.udalosti) if (u.typ === 'ztrata') { const k = u.svaz + u.lod; expect(padlo.has(k)).toBe(false); padlo.add(k); expect(svaz(z.po, u.svaz).lode[u.lod]).toBe(0) }
      for (const v of s.svazy) if (v.stav !== 'pryc') {
        const ztr = zivych(s, v.id) - zivych(z.po, v.id)
        expect(z.bilance[v.id].ztratil).toBe(ztr)
        expect([...padlo].filter((k) => k.startsWith(v.id)).length).toBe(ztr)
        expect(z.snimky.at(-1)!.svazy[v.id].zivych).toBe(zivych(z.po, v.id))
      }
      const hodnoty = JSON.stringify(z)
      expect(hodnoty).not.toContain('null,null,null'); expect(z.po.svazy.every((v) => v.poloha.every(Number.isFinite) && v.celo.every(Number.isFinite) && Math.abs(Math.hypot(...v.celo) - 1) < 1e-6)).toBe(true)
      s = z.po
    }
  })
  test('bez rozkazů se nic nestane a rozhodne čas', () => {
    let s = nova('sarvatka')
    while (!s.konec) s = provedKolo(s, []).po
    expect(s.konec.duvod).toBe('cas'); expect(s.konec.vitez).toBe('nikdo'); expect(s.kolo).toBe(s.maxKol)
  })
  test('body velení: co se nevejde, propadne', () => {
    const s = nova()
    const z = provedKolo(s, s.svazy.filter((v) => v.strana === 'hrac').slice(0, 3).map((v, i) => rozkaz(s, v.id, { zasah: i === 0 ? 'vzpruha' : 'soustredit' })))
    expect(z.rozkazy.filter((r) => r.zasah).length).toBe(2)
    expect(z.udalosti.filter((u) => u.typ === 'zasah').length).toBe(2)
    expect(z.po.veleni.hrac).toBe(3)
  })
})

describe('let', () => {
  test('doletí přesně na dosah, změna hladiny ho zkracuje', () => {
    for (const trida of ['stihaci', 'krizniky', 'bitevni'] as const) for (const hladina of [0, 1] as const) {
      const s = situace([{ id: 'h1', trida, x: -400, z: 600 }, ...stranou])
      const v = svaz(s, 'h1'), dosah = dosahLetu(v, 'stena', null, hladina)
      if (hladina) expect(dosah).toBeLessThan(dosahLetu(v, 'stena', null, 0))
      expect(dosah).toBeGreaterThan(50)
      const kam = orizniKam(v, { x: -400, z: -9999, hladina }, 'stena', null)
      expect(600 - kam.z).toBeCloseTo(dosah)
      const po = svaz(provedKolo(s, [rozkaz(s, 'h1', { kam: { x: -400, z: -9999, hladina } })]).po, 'h1')
      expect(Math.abs(po.poloha[2] - kam.z)).toBeLessThan(2)
      expect(po.poloha[1]).toBeCloseTo(hladina * VYSKA_HLADINY, 0); expect(po.hladina).toBe(hladina)
    }
  })
  test('plný tah letí dvakrát dál, ale nepálí', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 300 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
    expect(dosahLetu(svaz(s, 'h1'), 'kuzel', 'plnyTah', 0)).toBeCloseTo(2 * dosahLetu(svaz(s, 'h1'), 'kuzel', null, 0))
    const z = provedKolo(s, [rozkaz(s, 'h1', { zasah: 'plnyTah' })])
    expect(z.udalosti.some((u) => u.typ === 'palba' && u.od === 'h1')).toBe(false)
  })
  test('svazy se neprolínají a zůstanou na bojišti', () => {
    let s = nova('armagedon')
    for (let i = 0; i < 3; i++) s = provedKolo(s, s.svazy.map((v) => rozkaz(s, v.id, { kam: { x: 0, z: 0, hladina: 0 }, postoj: 'ustup' }))).po
    const z = s.svazy.filter((v) => v.stav === 'boj')
    for (const a of z) {
      expect(Math.abs(a.poloha[0])).toBeLessThanOrEqual(BOJISTE)
      for (const b of z) if (a !== b && Math.abs(a.poloha[1] - b.poloha[1]) < 40) {
        const min = polomerSvazu(a.trida, zivych(s, a.id)) + polomerSvazu(b.trida, zivych(s, b.id))
        expect(Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[2] - b.poloha[2])).toBeGreaterThan(min * 0.5)
      }
    }
  })
})

describe('směry', () => {
  const c = { poloha: [100, 0, 50] as Vec3, celo: [0, 0, -1] as Vec3 }
  test('urciSmer', () => {
    expect(urciSmer(c, [100, 0, -100])).toBe('celo')
    expect(urciSmer(c, [100, 0, 300])).toBe('zad')
    expect(urciSmer(c, [300, 0, 0])).toBe('bok'); expect(urciSmer(c, [-200, 0, 60])).toBe('bok')
    expect(urciSmer(c, [100, 200, -100])).toBe('shora'); expect(urciSmer(c, [150, -200, 50])).toBe('zdola')
    expect(urciSmer(c, [100, 200, -500])).toBe('celo') // z dálky je to pořád zepředu
    expect(urciSmer({ poloha: [0, 0, 0], celo: [1, 0, 0] }, [0, 0, 100])).toBe('bok')
    expect(urciSmer({ poloha: [0, 0, 0], celo: [0.6, 0, 0.8] }, [-60, 0, -80])).toBe('zad')
  })
  const utok = (h: 0 | 1 | -1, x: number, z: number) => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500 + x, z, h, formace: 'rozptyl', celo: [-x || 0, 0, -z || 0].map((v) => v / (Math.hypot(x, z) || 1)) as Vec3 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, { id: 'h2', trida: 'fregaty', x: 500, z: 380 }, ...stranou])
    return provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's1', { cil: 'h2' })])
  }
  test('stěna dostane shora, zdola a zezadu mnohem víc než zepředu', () => {
    const celo = ztraceno(utok(0, 0, 220).po, 's1')
    for (const [z, smer] of [[utok(1, 0, 100), 'shora'], [utok(-1, 0, 100), 'zdola'], [utok(0, 0, -220), 'zad']] as const) {
      expect(ztraceno(z.po, 's1')).toBeGreaterThan(celo * 1.5)
      expect(z.bilance.s1.zeSmeru[smer]).toBeGreaterThan(z.bilance.s1.zeSmeru.celo)
      expect(z.udalosti.some((u) => u.typ === 'podelna' && u.na === 's1' && u.smer === smer)).toBe(true)
    }
  })
  test('útok shora proti stěně se vyplatí i při opětované palbě', () => {
    const souboj = (h: 0 | 1, formace: 'stena' | 'rozptyl') => {
      const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 190, h, formace }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
      const p = provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' }), rozkaz(s, 's1', { cil: 'h1' })]).po
      return ztraceno(p, 's1') / ztraceno(p, 'h1')
    }
    expect(souboj(1, 'rozptyl')).toBeGreaterThan(2.5)
    expect(souboj(0, 'stena')).toBeLessThan(1.3)
  })
  test('padají lodě na zasažené straně', () => {
    const s = situace([{ id: 'h1', trida: 'fregaty', x: 500, z: 60, h: 1, formace: 'rozptyl' }, { id: 's1', trida: 'stihaci', x: 500, z: 0, formace: 'koule' }, ...stranou])
    const z = provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' })])
    const lode = z.udalosti.flatMap((u) => (u.typ === 'ztrata' && u.svaz === 's1' ? [u.lod] : []))
    expect(lode.length).toBeGreaterThan(3)
    // v kouli mají nízké indexy kladné y (nahoře)
    expect(lode.reduce((a, b) => a + b, 0) / lode.length).toBeLessThan(80 * 0.42)
  })
})

describe('boj', () => {
  test('kužel zblízka láme morálku', () => {
    const mor = (formace: 'kuzel' | 'rozptyl') => {
      const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 150, formace }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
      return svaz(provedKolo(s, [rozkaz(s, 'h1', { cil: 's1' })]).po, 's1').moralka
    }
    expect(mor('kuzel')).toBeLessThan(mor('rozptyl') - 15)
  })
  test('krytí: fregaty sestřelí torpéda a vezmou palbu na sebe', () => {
    const kolo = (kryje: boolean) => {
      const s = situace([{ id: 'h1', trida: 'bitevni', x: 500, z: 200 }, { id: 'h2', trida: 'fregaty', x: kryje ? 500 : -600, z: 90, formace: 'koule' }, { id: 's1', trida: 'torpedovci', x: 500, z: -150 }, ...stranou])
      return provedKolo(s, [rozkaz(s, 's1', { cil: 'h1' }), rozkaz(s, 'h2', kryje ? { postoj: 'kryt', kryje: 'h1' } : {})])
    }
    const s1 = kolo(true), s2 = kolo(false)
    expect(ztraceno(s1.po, 'h1')).toBeLessThan(ztraceno(s2.po, 'h1') * 0.7)
    const sestrel = (z: typeof s1) => { let a = 0, b = 0; for (const u of z.udalosti) if (u.typ === 'palba' && u.zbran === 'torpedo') { a += u.sestreleno; b += u.pocet } return a / b }
    expect(sestrel(s1)).toBeGreaterThan(sestrel(s2) * 1.5)
    const u = s2.udalosti.find((v) => v.typ === 'palba' && v.zbran === 'torpedo')
    expect(u && u.typ === 'palba' && u.let).toBeGreaterThan(2)
  })
  test('ústup, rozevření a asteroidy chrání', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 250 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
    const ztr = (r: Partial<Rozkaz>, st = s) => ztraceno(provedKolo(st, [rozkaz(st, 's1', { cil: 'h1' }), rozkaz(st, 'h1', r)]).po, 'h1')
    const zaklad = ztr({})
    expect(ztr({ postoj: 'ustup' })).toBeLessThan(zaklad * 0.7)
    expect(ztr({ zasah: 'rozevrit' })).toBeLessThan(zaklad * 0.6)
    expect(ztr({}, { ...s, pole: [{ id: 'a1', poloha: [500, 0, 250], polomer: 90 }] })).toBeLessThan(zaklad * 0.8)
  })
  test('zlom: svaz uteče a neposlouchá, vzpruha ho udrží', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 150, moralka: 12 }, { id: 's1', trida: 'krizniky', x: 500, z: 0, formace: 'kuzel' }, ...stranou])
    const z = provedKolo(s, [rozkaz(s, 'h1'), rozkaz(s, 's1', { cil: 'h1' })])
    expect(z.udalosti.some((u) => u.typ === 'zlom' && u.svaz === 'h1')).toBe(true)
    expect(svaz(z.po, 'h1').stav).toBe('utek')
    let p = z.po
    const zpet = provedKolo(p, [rozkaz(p, 'h1', { kam: { x: 500, z: -300, hladina: 0 } })])
    expect(svaz(zpet.po, 'h1').poloha[2]).toBeGreaterThan(svaz(p, 'h1').poloha[2])
    for (let i = 0; i < 6 && !p.konec; i++) p = provedKolo(p, []).po
    expect(svaz(p, 'h1').stav).toBe('pryc')
    expect(svaz(provedKolo(s, [rozkaz(s, 'h1', { zasah: 'vzpruha' }), rozkaz(s, 's1', { cil: 'h1' })]).po, 'h1').stav).toBe('boj')
  })
})

describe('stanice', () => {
  test('obsazení, baterie, opravy a posily', () => {
    let s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 150, formace: 'koule' }, { id: 's1', trida: 'fregaty', x: 300, z: -300 }, ...stranou])
    svaz(s, 'h1').lode[3] = 0.4
    const u: string[] = []
    for (let i = 0; i < 3; i++) { const z = provedKolo(s, [rozkaz(s, 's1', { kam: { x: 200, z: -160, hladina: 0 } })]); u.push(...z.udalosti.map((x) => (x.typ === 'palba' ? x.od : x.typ))); s = z.po }
    expect(s.stanice.drzi).toBe('hrac')
    expect(u).toContain('stanice'); expect(u.some((x) => x.startsWith('st-baterie'))).toBe(true)
    expect(u).toContain('posily')
    const nove = s.svazy.filter((v) => v.prilet > 0)
    expect(nove.length).toBe(1); expect(nove[0].strana).toBe('hrac')
    expect(provedKolo(s, [rozkaz(s, nove[0].id, { kam: { x: 0, z: 400, hladina: 0 } })]).rozkazy.some((r) => r.svaz === nove[0].id && r.kam)).toBe(true)
  })
  test('převaha soupeře v okruhu obsazení zastaví, sekce jde zničit', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 150 }, { id: 's1', trida: 'krizniky', x: 0, z: -150 }, ...stranou])
    expect(Math.abs(provedKolo(s, []).po.stanice.obsazeni)).toBeLessThan(35)
    const t = situace([{ id: 'h1', trida: 'bitevni', x: 0, z: 300 }, ...stranou])
    t.stanice.drzi = 'souper'; t.stanice.obsazeni = -100
    let p = t; const u: string[] = []
    for (let i = 0; i < 4 && !p.konec; i++) { const z = provedKolo(p, [rozkaz(p, 'h1', { cil: 'st-baterie1' })]); z.udalosti.forEach((x) => x.typ === 'sekce' && u.push(x.sekce)); p = z.po }
    expect(u).toEqual(['st-baterie1'])
  })
})

describe('konec', () => {
  test('pád vlajkové', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 400, z: 150 }, { id: 'h2', trida: 'krizniky', x: 600, z: 150 }, { id: 's1', trida: 'bitevni', x: 500, z: 0, vlajkova: true, dil: 0.3 }, ...stranou])
    let p = s; const typy = new Set<string>(); let posledni = -1
    for (let i = 0; i < 6 && !p.konec; i++) {
      const z = provedKolo(p, ['h1', 'h2'].map((id) => rozkaz(p, id, { cil: 's1', postoj: 'utok' })))
      z.udalosti.forEach((x) => { typy.add(x.typ); if (x.typ === 'ztrata' && x.svaz === 's1') posledni = x.lod }); p = z.po
    }
    expect(p.konec).toMatchObject({ vitez: 'hrac', duvod: 'vlajkova' })
    expect(typy.has('vlajkova') || typy.has('zlom')).toBe(true)
    if (typy.has('vlajkova')) expect(posledni).toBe(0)
  })
  test('rozprášení', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 100 }, { id: 's1', trida: 'stihaci', x: 500, z: 0, dil: 0.1 }])
    let p = s
    for (let i = 0; i < 6 && !p.konec; i++) p = provedKolo(p, []).po
    expect(p.konec).toMatchObject({ vitez: 'hrac', duvod: 'rozprasen' }); expect(p.konec!.body.hrac).toBeGreaterThan(0)
  })
  test('zrcadlová bitva je férová', () => {
    let rozdil = 0
    for (let seed = 1; seed <= 12; seed++) {
      let s = nova('bitva', seed)
      while (!s.konec) s = provedKolo(s, vpred(s)).po
      rozdil += (s.konec.body.hrac - s.konec.body.souper) / (s.konec.body.hrac + s.konec.body.souper)
    }
    expect(Math.abs(rozdil / 12)).toBeLessThan(0.08)
  })
})

describe('spád', () => {
  test('první kolo je přiblížení, ve druhém už mluví děla nebo torpéda, a stěna zasažená shora ztratí aspoň čtvrtinu', () => {
    for (const velikost of Object.keys(VELIKOSTI) as Velikost[]) {
      const s = nova(velikost, 7), z = provedKolo(s, vpred(s)), z2 = provedKolo(z.po, vpred(z.po)), ztr = (q: typeof z) => q.udalosti.filter((u) => u.typ === 'ztrata').length
      expect(z.udalosti.some((u) => u.typ === 'palba')).toBe(false); expect(ztr(z)).toBe(0)
      expect(z2.udalosti.some((u) => u.typ === 'palba')).toBe(true); expect(ztr(z2)).toBeGreaterThan(0)
      expect(ztr(z2)).toBeLessThan(0.15 * s.svazy.reduce((a, v) => a + v.lode.length, 0))
    }
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200, h: 1, formace: 'rozptyl' }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, ...stranou])
    expect(ztraceno(provedKolo(s, [rozkaz(s, 'h1', { cil: 's1', postoj: 'utok' })]).po, 's1') / 30).toBeGreaterThan(0.25)
  })
  test('zdecimovaná flotila se rozprchne', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 500 }, { id: 's1', trida: 'krizniky', x: -500, z: -500 }])
    svaz(s, 's1').lode.fill(0, 0, 24)
    expect(provedKolo(s, []).po.konec).toMatchObject({ vitez: 'hrac', duvod: 'rozprasen' })
  })
})

describe('odhad', () => {
  test('při známých záměrech sedí se skutečností', () => {
    let celkem = 0, trefa = 0, odchylka = 0, soucet = 0
    for (let seed = 1; seed <= 8; seed++) {
      let s = nova(seed % 2 ? 'bitva' : 'velkobitva', seed)
      while (!s.konec) {
        const h = vpred(s, 'hrac'), p = vpred(s, 'souper')
        const zamery: Zamer[] = p.map((r) => ({ svaz: r.svaz, znamy: true, rozkaz: r }))
        const o = odhad(s, h, zamery), z = provedKolo(s, [...h, ...p])
        for (const id in o) {
          const b = z.bilance[id]
          celkem += 2
          trefa += +(b.ztratil >= o[id].ztratim[0] && b.ztratil <= o[id].ztratim[1]) + +(b.znicil >= o[id].znicim[0] && b.znicil <= o[id].znicim[1])
          odchylka += Math.abs(b.ztratil - (o[id].ztratim[0] + o[id].ztratim[1]) / 2); soucet += b.ztratil
        }
        s = z.po
      }
    }
    console.log(`odhad: v rozmezí ${(100 * trefa / celkem).toFixed(0)} %, odchylka ztrát ${(100 * odchylka / soucet).toFixed(0)} %`)
    expect(trefa / celkem).toBeGreaterThan(0.9)
  })
  test('hlásí odkrytou stranu, zásah do slabiny a dosah', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 0 }, { id: 's1', trida: 'krizniky', x: 500, z: -100, h: 1, formace: 'rozptyl' }, { id: 'h2', trida: 'fregaty', x: -600, z: 600 }, ...stranou])
    const o = odhad(s, [], [{ svaz: 's1', znamy: true, rozkaz: rozkaz(s, 's1', { cil: 'h1' }) }, { svaz: 's9', znamy: true, rozkaz: vychoziRozkaz(s, 's9') }])
    expect(o.h1.hrozba).toEqual({ smer: 'shora', od: 's1' })
    expect(o.h1.zasahnu?.na).toBe('s1'); expect(o.h1.vDosahu).toBe(true)
    expect(o.h2).toMatchObject({ vDosahu: false, hrozba: null, zasahnu: null, ztratim: [0, 0] })
  })
  test('utajené záměry rozmezí rozšíří', () => {
    const s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200 }, { id: 's1', trida: 'krizniky', x: 500, z: 0 }, { id: 's2', trida: 'fregaty', x: 420, z: 20 }, ...stranou])
    const sirka = (znamy: boolean) => { const o = odhad(s, [], s.svazy.filter((v) => v.strana === 'souper').map((v) => ({ svaz: v.id, znamy, rozkaz: znamy ? rozkaz(s, v.id, { postoj: 'utok' }) : null }))).h1.ztratim; return o[1] - o[0] }
    expect(sirka(false)).toBeGreaterThan(sirka(true))
  })
  test('největší bitva do 5 ms', () => {
    let s = nova('armagedon')
    for (let k = 0; k < 2; k++) s = provedKolo(s, vpred(s)).po
    const r = vpred(s, 'hrac')
    for (let i = 0; i < 50; i++) odhad(s, r, [])
    // čas procesoru, ne hodin: na vytíženém stroji by se jinak měřila cizí práce
    const od = process.cpuUsage()
    for (let i = 0; i < 100; i++) odhad(s, r, [])
    const c = process.cpuUsage(od), ms = (c.user + c.system) / 1000 / 100
    console.log(`odhad armagedonu: ${ms.toFixed(2)} ms`)
    expect(ms).toBeLessThan(5)
  })
})

test('data: každá formace má v něčem navrch', () => {
  for (const f of Object.values(FORMACE)) expect(Object.values(FORMACE).some((g) => g !== f && f.palba.celo >= g.palba.celo && f.dostava.celo <= g.dostava.celo && f.dostava.shora <= g.dostava.shora && f.rychlost >= g.rychlost && f.drzi <= g.drzi && f.odboj >= g.odboj)).toBe(false)
  expect(TRIDY.stihaci.otaceni).toBeGreaterThan(TRIDY.bitevni.otaceni)
})

describe('velitelé ve volné bitvě', () => {
  test('obě strany mají stejné kousky na stejných svazech a každý své jméno', () => {
    for (const velikost of Object.keys(VELIKOSTI) as Velikost[]) {
      const kousky = new Set<string>()
      for (let seed = 1; seed < 15; seed++) {
        const s = nova(velikost, seed), h = s.svazy.filter((v) => v.strana === 'hrac'), p = s.svazy.filter((v) => v.strana === 'souper')
        expect(h.map((v) => [v.kousek, v.zkusenost])).toEqual(p.map((v) => [v.kousek, v.zkusenost]))
        const s1 = h.filter((v) => v.kousek), jmena = s.svazy.flatMap((v) => (v.velitel ? [v.velitel] : []))
        expect(s1.length).toBe(VELITELE.pocet[velikost]); expect(new Set(s1.map((v) => v.kousek)).size).toBe(s1.length)
        expect(jmena.length).toBe(2 * s1.length); expect(new Set(jmena).size).toBe(jmena.length); expect(jmena.every((j) => / /.test(j))).toBe(true)
        for (const v of s1) { expect(VELITELE.kousky[v.trida]).toContain(v.kousek); kousky.add(v.kousek!) }
      }
      expect(kousky.size).toBeGreaterThan(5)
    }
  })
  test('naložené transporty letí s Plným tahem jen o 40 % dál a kužel je nezrychlí', () => {
    const t = { trida: 'transporty' as const, poloha: [0, VYSKA_HLADINY, 0] as Vec3 }
    expect(dosahLetu(t, 'kuzel', 'plnyTah', 1)).toBeCloseTo(TRIDY.transporty.let * 1.4); expect(dosahLetu(t, 'kuzel', null, 1)).toBe(TRIDY.transporty.let)
  })
})

describe('kdy se vyplatí Ústup a Plný tah', () => {
  test('Ústup zachrání svaz na pokraji zlomu, držení ani rozevření ne', () => {
    const po = (r: Partial<Rozkaz>) => {
      let s = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200, moralka: 25 }, { id: 's1', trida: 'krizniky', x: 500, z: -60 }, { id: 's2', trida: 'bitevni', x: 340, z: -120 }, { id: 'h2', trida: 'krizniky', x: 250, z: 330 }, ...stranou])
      for (let k = 0; k < 2; k++) s = provedKolo(s, [rozkaz(s, 'h1', r), rozkaz(s, 'h2', { cil: 's1' }), rozkaz(s, 's1', { cil: 'h1' }), rozkaz(s, 's2', { cil: 'h1' })]).po
      return { stav: svaz(s, 'h1').stav, ztratil: ztraceno(s, 'h1') }
    }
    const ustup = po({ postoj: 'ustup' }), drzet = po({ postoj: 'drzet' }), rozevrit = po({ zasah: 'rozevrit' })
    expect(ustup.stav).toBe('boj'); expect(drzet.stav).not.toBe('boj'); expect(rozevrit.stav).not.toBe('boj')
    expect(ustup.ztratil).toBeLessThan(drzet.ztratil * 0.5)
  })
  test('Ústup vrací morálku a půlí zásahy jen tomu, kdo opravdu couvá', () => {
    const volny = situace([{ id: 'h1', trida: 'krizniky', x: 500, z: 200, moralka: 25 }, { id: 's1', trida: 'fregaty', x: 500, z: -400 }, ...stranou])
    const m = (r: Partial<Rozkaz>) => svaz(provedKolo(volny, [rozkaz(volny, 'h1', r)]).po, 'h1').moralka
    expect(m({ postoj: 'ustup' })).toBeGreaterThan(m({ postoj: 'drzet' }) + 12)
    // na kraji už není kam: svaz v koutě dostane stejně, jako by stál
    const kout = situace([{ id: 'h1', trida: 'krizniky', x: BOJISTE, z: BOJISTE }, { id: 's1', trida: 'krizniky', x: BOJISTE, z: BOJISTE - 250, celo: [0, 0, 1] }, ...stranou])
    const ztr = (r: Partial<Rozkaz>) => ztraceno(provedKolo(kout, [rozkaz(kout, 'h1', r), rozkaz(kout, 's1', { cil: 'h1' })]).po, 'h1')
    expect(ztr({ postoj: 'ustup', kam: { x: BOJISTE, z: BOJISTE, hladina: 0 } })).toBeGreaterThan(ztr({ postoj: 'drzet' }) * 0.8)
  })
  test('Plný tah dostane torpédovce přes palebné pole k bitevním lodím nejlevněji', () => {
    const utok = (prvni: Partial<Rozkaz>) => {
      let s = situace([{ id: 'h1', trida: 'torpedovci', x: 200, z: 640 }, { id: 's1', trida: 'bitevni', x: 200, z: -60 }, { id: 's2', trida: 'krizniky', x: 380, z: -100 }, ...stranou])
      const kam = { x: 200, z: -60, hladina: 1 as const }
      for (const r of [{ kam, ...prvni }, prvni.zasah === 'plnyTah' ? {} : { kam }] as Partial<Rozkaz>[]) s = provedKolo(s, [rozkaz(s, 'h1', { formace: 'rozptyl', cil: 's1', postoj: 'utok', ...r }), rozkaz(s, 's1', { cil: 'h1' }), rozkaz(s, 's2', { cil: 'h1' })]).po
      return { ubral: ztraceno(s, 's1'), ztratil: ztraceno(s, 'h1') }
    }
    const tah = utok({ zasah: 'plnyTah' }), let_ = utok({}), rozevrit = utok({ zasah: 'rozevrit' })
    expect(tah.ubral).toBeGreaterThan(4)
    for (const jinak of [let_, rozevrit]) { expect(tah.ztratil).toBeLessThan(jinak.ztratil * 0.75); expect(tah.ubral).toBeGreaterThan(jinak.ubral * 0.95) }
  })
})
