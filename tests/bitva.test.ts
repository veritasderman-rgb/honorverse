/** Tahová bitva: pravidla, předvídatelnost a hlavně to, že na veliteli záleží víc než na velikosti flotily. */
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HODNOTY, KOL, ODVALY } from '../src/bitva/data'
import { bokK, mezi, vzdal } from '../src/bitva/hex'
import { bitvaOperace, hvezdy, OPERACE } from '../src/bitva/operace'
import { dosah, lodId, lzeAkce, nasad, postavLod, presmeruj, proved, vzdaSe, zive, ztrata } from '../src/bitva/pravidla'
import { dohraj } from '../src/bitva/rychle'
import { naplanuj, STYL } from '../src/bitva/souper'
import { postavBitvu } from '../src/bitva/svet'
import type { Bitva, BLod, Tahy } from '../src/bitva/typy'
import { casovani } from '../src/ui/bitva/casovani'
import { TEXTY as TB } from '../src/ui/texty/bitva'
import { TEXTY as OP } from '../src/ui/texty/operace'

const pole = (lode: BLod[], o: Partial<Bitva> = {}): Bitva => {
  const s = postavBitvu({ seed: 1, my: [], oni: [], utocnik: 'my', teren: [], stred: { q: 0, r: 0 } })
  return { ...s, lode, ...o }
}
const L = (id: number, strana: 'my' | 'oni', trida: string, q: number, r: number, l = 0, smer = 0, o: Partial<BLod> = {}): BLod => postavLod(id, strana, trida, `L${id}`, { q, r, l }, smer, o)
const stoj = (l: BLod, akce: Tahy[number]['akce'] = { a: 'nic' }, smer = l.smer): Tahy[number] => ({ kam: { q: l.q, r: l.r, l: l.l }, smer, akce })

describe('Tahová bitva: pravidla', () => {
  it('mlha: přes ni se nezaměří dál než na dvě pole a letící salva cíl ztratí', () => {
    const a = L(1, 'my', 'ca-bastion', -4, 0), c = L(2, 'oni', 'dd-cadiz', 0, 0, 0, 3)
    const s = pole([a, c]), m = { ...s, teren: [{ q: 0, r: 0, t: 'mlha' as const }] }
    const palba = stoj(a, { a: 'salva', cil: 2 })
    expect(lzeAkce(s, a, palba)).toBeNull()
    expect(lzeAkce(m, a, palba)).toBe('mlha')
    // ani zevnitř ven
    expect(lzeAkce(m, c, stoj(c, { a: 'salva', cil: 1 }))).toBe('mlha')
    const blizko = { ...a, q: -2 }
    expect(lzeAkce(m, blizko, stoj(blizko, { a: 'salva', cil: 2 }))).toBeNull()
    const leti = proved(s, { 1: palba }).s
    const d = proved({ ...leti, teren: m.teren }, {}).u.find(e => e.e === 'dopad')
    expect(d).toMatchObject({ proc: 'mlha', poskozeni: 0 })
  })
  it('erupce spálí, co letí, a salva z téhož kola přežije', () => {
    const a = L(1, 'my', 'ca-bastion', -3, 0), c = L(2, 'oni', 'ca-burgos', 0, 0, 0, 3)
    const s = { ...pole([a, c]), boure: [2] }, palba = { 1: stoj(a, { a: 'salva', cil: 2 }) }
    const k1 = proved(s, palba).s
    expect(k1.salvy).toHaveLength(1)
    const k2 = proved(k1, palba)
    expect(k2.u.filter(e => e.e === 'dopad')).toEqual([expect.objectContaining({ proc: 'erupce', poskozeni: 0 })])
    expect(k2.s.salvy).toHaveLength(1)
    expect(proved(k2.s, {}).u.some(e => e.e === 'dopad' && !e.proc)).toBe(true)
  })
  it('provedení nemění vstup a vyjde pokaždé stejně', () => {
    const s = postavBitvu({ seed: 7, my: [{ id: 1, trida: 'ca-bastion', jmeno: 'A' }], oni: [{ id: 2, trida: 'ca-burgos', jmeno: 'B' }], utocnik: 'my' }), otisk = JSON.stringify(s)
    const t = { ...naplanuj(s, 'oni', STYL.bezny), ...naplanuj(s, 'my', STYL.kapitani) }
    expect(proved(s, t)).toEqual(proved(s, t))
    expect(JSON.stringify(s)).toBe(otisk)
  })
  it('zblízka letí rakety jedno kolo, zdálky dvě', () => {
    for (const [d, kol] of [[3, 1], [7, 2]] as const) {
      const a = L(1, 'my', 'ca-bastion', -3, 0, 0, 1), b = L(2, 'oni', 'ca-burgos', -3 + d, 0, 0, 1)
      expect(proved(pole([a, b]), { 1: stoj(a, { a: 'salva', cil: 2 }) }).s.salvy[0].zbyva).toBe(kol)
    }
  })
  it('bok pálí plnou salvu, příď polovinu; příď dostává dvojnásob a nemá štít', () => {
    const c = L(2, 'oni', 'cl-sevilla', 1, 0, 0, 1)
    const n = (smer: number): number => { const a = L(1, 'my', 'ca-bastion', -2, 0, 0, smer); return proved(pole([a, c]), { 1: stoj(a, { a: 'salva', cil: 2 }) }).s.salvy[0].n }
    expect(n(1)).toBe(HODNOTY['ca-bastion'].salva)
    expect(n(0)).toBe(Math.ceil(HODNOTY['ca-bastion'].salva / 2))
    const rana = (smer: number): number => { const z = L(2, 'oni', 'ca-burgos', 1, 0, 0, smer), s = pole([L(1, 'my', 'dd-vichr', -2, 0), z], { salvy: [{ id: 1, strana: 'my', strelec: 1, cil: 2, od: { q: -2, r: 0, l: 0 }, n: 8, zbyva: 1 }] }); return HODNOTY['ca-burgos'].trupMax - lodId(proved(s, {}).s, 2)!.trup }
    expect(bokK(L(2, 'oni', 'ca-burgos', 1, 0, 0, 3), { q: -2, r: 0 })).toBe('prid')
    expect(rana(1)).toBe(8 - 3 - 2)
    expect(rana(3)).toBe((8 - 3) * 2)
  })
  it('odvalená loď je z vlastní výšky nedotknutelná, shora ne, a vydrží jen tři odvalení', () => {
    const cil = L(2, 'oni', 'ca-burgos', 1, 0, 0, 1)
    const po = (l: number): number => lodId(proved(pole([L(1, 'my', 'dd-vichr', -2, 0, l), cil], { salvy: [{ id: 1, strana: 'my', strelec: 1, cil: 2, od: { q: -2, r: 0, l }, n: 9, zbyva: 1 }] }), { 2: stoj(cil, { a: 'odval' }) }).s, 2)!.trup
    expect(po(0)).toBe(cil.trupMax)
    expect(po(1)).toBe(cil.trupMax - 6)
    let s = pole([L(1, 'my', 'dd-vichr', -5, 0), cil])
    for (let i = 0; i < ODVALY; i++) s = proved(s, { 2: stoj(cil, { a: 'odval' }) }).s
    expect(lzeAkce(s, lodId(s, 2)!, stoj(cil, { a: 'odval' }))).toBe('odval')
  })
  it('obrana sestřelí za kolo jen svůj počet, dvě salvy naráz projdou víc než po jedné', () => {
    const c = L(2, 'oni', 'ca-burgos', 1, 0, 0, 1), salva = (id: number, zbyva: number) => ({ id, strana: 'my' as const, strelec: 1, cil: 2, od: { q: -2, r: 0, l: 0 }, n: 5, zbyva })
    const naraz = proved(pole([L(1, 'my', 'dd-vichr', -2, 0), c], { salvy: [salva(1, 1), salva(2, 1)] }), {}).s
    const zvlast = proved(proved(pole([L(1, 'my', 'dd-vichr', -2, 0), c], { salvy: [salva(1, 1), salva(2, 2)] }), {}).s, {}).s
    expect(lodId(naraz, 2)!.trup).toBeLessThan(lodId(zvlast, 2)!.trup)
  })
  it('měsíc zastaví ránu zblízka, zdálky ho rakety obletí', () => {
    const t = [{ q: 0, r: 0, t: 'planeta' as const }]
    const po = (d: number): number => { const c = L(2, 'oni', 'dd-cadiz', d, 0, 0, 1); return lodId(proved(pole([L(1, 'my', 'dd-vichr', -1, 0), c], { teren: t, salvy: [{ id: 1, strana: 'my', strelec: 1, cil: 2, od: { q: -1, r: 0, l: 0 }, n: 5, zbyva: 1 }] }), {}).s, 2)!.trup }
    expect(po(2)).toBe(HODNOTY['dd-cadiz'].trupMax)
    expect(po(5)).toBeLessThan(HODNOTY['dd-cadiz'].trupMax)
  })
  it('schopnosti kapitánů mění pravidla', () => {
    const a = L(1, 'my', 'ca-bastion', -2, 0, 0, 0, { perky: ['strelec'] }), c = L(2, 'oni', 'ca-burgos', 1, 0, 0, 1)
    expect(proved(pole([a, c]), { 1: stoj(a, { a: 'salva', cil: 2 }) }).s.salvy[0].n).toBe(Math.ceil(HODNOTY['ca-bastion'].salva * 0.8))
    const m = L(1, 'my', 'dd-vichr', -5, 0, 0, 0, { perky: ['mechanik'], trup: 3 })
    expect(lodId(proved(pole([m, L(2, 'oni', 'dd-cadiz', 5, 0)]), {}).s, 1)!.trup).toBe(4)
    const slaba = L(2, 'oni', 'cl-sevilla', 1, 0, 0, 1, { trup: 5 }), s = pole([L(1, 'my', 'dd-vichr', -1, 0), slaba, L(3, 'my', 'dd-vichr', -1, 1)])
    expect(vzdaSe(s, s.lode[0], slaba)).toBe(false)
    expect(vzdaSe(s, { ...s.lode[0], vysadek: true }, slaba)).toBe(true)
  })
  it('přesměrování stojí zásah taktické důstojnice a jen na nepřítele v doletu', () => {
    const s = pole([L(1, 'my', 'dd-vichr', -2, 0), L(2, 'oni', 'dd-cadiz', 1, 0), L(3, 'oni', 'dd-cadiz', 2, 1)], { salvy: [{ id: 9, strana: 'my', strelec: 1, cil: 2, od: { q: -2, r: 0, l: 0 }, n: 5, zbyva: 1 }] }), n = s.velitele.tactical
    expect(presmeruj(s, 9, 1)).toBe('cil')
    expect(presmeruj(s, 9, 3)).toBeNull()
    expect([s.salvy[0].cil, s.velitele.tactical]).toEqual([3, n - 1])
  })
  it('průlom platí jen přes okraj za nepřítelem', () => {
    const a = L(1, 'my', 'dd-vichr', -6, 0), s = pole([a, L(2, 'oni', 'dd-cadiz', 0, 3)], { ukol: { druh: 'prulom', kolik: 1 } })
    expect(lzeAkce(s, a, stoj(a, { a: 'odlet' }))).toBe('okraj2')
    const b = { ...a, q: 6 }
    expect(proved({ ...s, lode: [b, s.lode[1]] }, { 1: stoj(b, { a: 'odlet' }) }).s.vysledek).toEqual({ vitez: 'my', jak: 'ukol' })
  })
  it('nikdo nevyletí z desky, do měsíce ani na pole druhé lodi a bitva vždy skončí', () => {
    for (let i = 0; i < 12; i++) {
      let s = postavBitvu({ seed: i * 101, my: [{ id: 1, trida: 'ca-bastion', jmeno: 'A' }, { id: 2, trida: 'dd-vichr', jmeno: 'B' }], oni: [{ id: 3, trida: 'cl-sevilla', jmeno: 'C' }, { id: 4, trida: 'dd-cadiz', jmeno: 'D' }], utocnik: 'oni', asteroidy: true, posily: [{ kolo: 2, strana: 'oni', lode: [{ id: 5, trida: 'dd-cadiz', jmeno: 'E' }] }] })
      let k = 0
      for (; !s.vysledek && k < 20; k++) {
        const r = proved(s, { ...naplanuj(s, 'oni', STYL.tvrdy), ...naplanuj(s, 'my', STYL.kapitani) }), c = casovani(r.u)
        expect(c.delka).toBeGreaterThan(0)
        expect(c.delka).toBeLessThan(25)
        s = r.s
        const z = zive(s)
        for (const l of z) { expect(vzdal(l, { q: 0, r: 0 })).toBeLessThanOrEqual(s.polomer); expect(s.teren.some(t => t.t === 'planeta' && t.q === l.q && t.r === l.r)).toBe(false); expect(l.trup).toBeGreaterThan(0) }
        expect(new Set(z.map(l => `${l.q}|${l.r}|${l.l}`)).size).toBe(z.length)
      }
      expect(s.vysledek).toBeTruthy()
      expect(k).toBeLessThanOrEqual(KOL)
    }
  })
  it('záloha nastoupí, až je místo', () => {
    const s = postavBitvu({ seed: 3, my: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, trida: 'dd-vichr', jmeno: `${i}` })), oni: [{ id: 50, trida: 'dd-cadiz', jmeno: 'X' }], utocnik: 'my' })
    expect([zive(s, 'my').length, s.zaloha.length]).toEqual([5, 2])
    s.lode[0].stav = 'znicena'
    nasad(s)
    expect([zive(s, 'my').length, s.zaloha.length]).toEqual([5, 1])
  })
  it('přímka mezi poli nemá konce a dosah ctí měsíc', () => {
    expect(mezi({ q: -2, r: 0 }, { q: 2, r: 0 }).length).toBe(3)
    const a = L(1, 'my', 'dd-vichr', -1, 0)
    expect([...dosah(pole([a], { teren: [{ q: 0, r: 0, t: 'planeta' }] }), a).values()].some(k => k.b.q === 0 && k.b.r === 0)).toBe(false)
  })
  it('poškození z minula se nepočítá jako ztráta v téhle bitvě', () => {
    expect(ztrata(pole([L(1, 'my', 'ca-bastion', 0, 0, 0, 0, { trup: 6 })]), 'my')).toBe(0)
  })
})

describe('Tahová bitva: na veliteli záleží', () => {
  const Z = (t: string[], od: number) => t.map((trida, i) => ({ trida, jmeno: trida, id: od + i }))
  const vyher = (hrac: Parameters<typeof dohraj>[1], vidi: boolean, my: string[], oni: string[], n = 10): number => Array.from({ length: n }, (_, i) =>
    dohraj(postavBitvu({ seed: 500 + i * 37, my: Z(my, 1), oni: Z(oni, 50), utocnik: i % 2 ? 'my' : 'oni', asteroidy: i % 3 === 0 }), hrac, STYL.bezny, vidi)).filter(s => s.vysledek!.vitez === 'my').length
  it('poslat lodě proti sobě nestačí ani se stejnou silou', () => {
    expect(vyher('naivni', false, ['ca-bastion', 'dd-vichr'], ['ca-burgos', 'dd-cadiz'])).toBeLessThanOrEqual(3)
  }, 60_000)
  it('kdo čte záměry nepřítele, se stejnou silou vyhraje aspoň půlku a proti přesile má šanci', () => {
    expect(vyher({ um: 1, sum: 0 }, true, ['ca-bastion', 'dd-vichr'], ['ca-burgos', 'dd-cadiz'])).toBeGreaterThanOrEqual(5)
    expect(vyher({ um: 1, sum: 0 }, true, ['cl-sokol', 'dd-vichr'], ['cl-sevilla', 'dd-cadiz', 'dd-cadiz'])).toBeGreaterThanOrEqual(2)
  }, 60_000)
})

describe('Operace', () => {
  it('žádnou nevyhraje, kdo jen pošle lodě dopředu, a každou jde vyhrát', () => {
    for (const o of OPERACE) {
      expect(hvezdy(o, dohraj(bitvaOperace(o), 'naivni', o.styl)), o.id).toBe(0)
      const vyhra = [0, 0.2, 0.4, 0.8, 0.6, 1].some((sum, i) => hvezdy(o, dohraj({ ...bitvaOperace(o), seed: o.bitva.seed + i * 1000 }, { um: i % 2 ? 0.9 : 1, sum }, o.styl, true)) > 0)
      expect(vyhra, `${o.id} musí jít vyhrát`).toBe(true)
    }
  }, 120_000)
  it('mají texty v obou jazycích, rady i obrázek', () => {
    for (const o of OPERACE) {
      for (const k of ['t', 'u', 'b', 'v', 'p', ...Array.from({ length: o.rad }, (_, i) => `r${i + 1}`)]) expect(OP[`op.${o.id}.${k}`], `${o.id}.${k}`).toBeTruthy()
      expect(existsSync(`public/img/operace/${o.id}.jpg`)).toBe(true)
    }
    for (const [k, v] of [...Object.entries(TB), ...Object.entries(OP)]) { expect(v.cs, k).toBeTruthy(); expect(v.en, k).toBeTruthy() }
  })
})
