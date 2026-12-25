import { describe, expect, it } from 'vitest'
import { provedKolo, VYZBROJ, type StavBitvy } from '../src/jadro'
import { bezTextu, otisk } from '../src/souboj/otisk'
import { cista, prehrajKolo, proHrace, spoctiKolo, spojRozestaveni, stabPresuny, zalozStav, zmeskani } from '../src/souboj/pravidla'
import { zrcadlo, zrcadloRozkazu, zrcadloZaznamu } from '../src/souboj/zrcadlo'
import { vpred } from './souboj-pomoc'

const nova = (seed = 5, tajne = 777, velikost: 'sarvatka' | 'bitva' = 'bitva') => { const s = zalozStav({ velikost, misto: 'mars' }, seed, tajne); return spojRozestaveni(s, { a: stabPresuny(s, 'a'), b: stabPresuny(s, 'b') }) }
const obaVpred = (s: StavBitvy) => ({ a: { rozkazy: vpred(s) }, b: { rozkazy: vpred(proHrace(s, 'b')) } })

describe('zrcadlo', () => {
  it('dvojí otočení vrátí stav, rozkazy i záznam', () => {
    let s = nova()
    s.miny = [{ id: 'm1', strana: 'hrac', poloha: [10, 200, -30], polomer: 95, sila: 1, odhalene: false }]; s.sestavy = { hrac: 'stit' }
    for (let i = 0; i < 6 && !s.konec; i++) {
      const k = spoctiKolo(s, obaVpred(s))
      expect(cista(zrcadlo(zrcadlo(k.pred)))).toEqual(k.pred)
      expect(k.rozkazy.map(zrcadloRozkazu).map(zrcadloRozkazu)).toEqual(k.rozkazy)
      expect(cista(zrcadloZaznamu(zrcadloZaznamu(k.zaznam)))).toEqual(cista(k.zaznam))
      s = k.po
    }
    const o = zrcadlo(s)
    expect(o.svazy.filter((x) => x.strana === 'hrac').every((x) => x.id[0] === 'h')).toBe(true)
    expect(o.stanice.sekce.find((x) => x.id === 'st-baterie1')!.poloha[0]).toBe(75)
  })
  it('kolo na zrcadle vyjde zrcadlově, dokud se nerozejde náhoda; proto se počítá jen v základním pohledu', () => {
    const k = spoctiKolo(nova(), obaVpred(nova())), z = zrcadloZaznamu(k.zaznam), jinak = cista(provedKolo(cista(zrcadlo(k.pred)), k.rozkazy.map(zrcadloRozkazu)))
    expect(jinak.udalosti).toEqual(cista(z.udalosti))
    jinak.po.svazy.forEach((v, i) => v.poloha.forEach((x, j) => expect(x).toBeCloseTo(z.po.svazy[i].poloha[j], 3)))
  })
  it('znovu spočítané kolo je bit po bitu stejné i po cestě přes JSON s jiným pořadím klíčů', () => {
    let s = nova(9, 12)
    for (let i = 0; i < 5 && !s.konec; i++) {
      const k = spoctiKolo(s, obaVpred(s)), obracene = JSON.parse(JSON.stringify(k.pred), (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v)) as StavBitvy
      expect(prehrajKolo(obracene, k.rozkazy).otisk).toBe(k.otisk)
      s = k.po
    }
  })
})

describe('pravidla souboje', () => {
  it('flotily jsou rovné a pole zrcadlové, z čísla svazu se třída soupeře nepozná', () => {
    let ruzne = 0
    for (let t = 1; t <= 12; t++) {
      const s = zalozStav({ velikost: 'bitva', misto: 'zeme' }, 3, t), a = s.svazy.filter((x) => x.strana === 'hrac'), b = zrcadlo(s).svazy.filter((x) => x.strana === 'hrac')
      const popis = (v: typeof a) => v.map((x) => [x.trida, x.lode.length, x.kousek ?? '', x.vlajkova, ...x.poloha].join()).sort()
      expect(popis(a)).toEqual(popis(b))
      expect(zrcadlo(s).stanice.sekce.map((x) => x.poloha)).toEqual(s.stanice.sekce.map((x) => x.poloha))
      expect(zrcadlo(s).pole.map((x) => x.poloha.join()).sort()).toEqual(s.pole.map((x) => x.poloha.join()).sort())
      ruzne += a.filter((x) => b.find((y) => y.id === x.id)!.trida !== x.trida).length
    }
    expect(ruzne).toBeGreaterThan(30)
  })
  it('jedna strana nepohne svazy druhé, ani když je pošle', () => {
    const s = zalozStav({ velikost: 'sarvatka', misto: 'zeme' }, 3, 4), pred = s.svazy.find((x) => x.id === 's1')!
    const po = spojRozestaveni(s, { a: { presuny: [{ svaz: 's1', x: 0, z: -500, hladina: 1 }] }, b: { presuny: [] } })
    expect(po.svazy.find((x) => x.id === 's1')).toEqual(pred)
    const k = spoctiKolo(po, { a: { rozkazy: [{ ...vpred(proHrace(po, 'b'))[0], svaz: 's1' }] }, b: { rozkazy: [] } })
    expect(k.rozkazy).toEqual([])
  })
  it('dvě zmeškaná kola za sebou prohrávají, jedno odehrané počítadlo vynuluje', () => {
    const o = {}
    expect(zmeskani({ a: 0, b: 0 }, { a: null, b: o })).toEqual({ zmeskal: { a: 1, b: 0 }, vitez: null })
    expect(zmeskani({ a: 1, b: 0 }, { a: null, b: o }).vitez).toBe('b')
    expect(zmeskani({ a: 1, b: 1 }, { a: null, b: null }).vitez).toBe('0')
    expect(zmeskani({ a: 1, b: 1 }, { a: o, b: null })).toEqual({ zmeskal: { a: 0, b: 2 }, vitez: 'a' })
  })
  it('verze pravidel hlídá čísla, ne texty', () => {
    const v = (x: unknown) => otisk(bezTextu(x)), jine = structuredClone(VYZBROJ)
    jine.stihaci[0].popis = 'Jiný text'
    expect(v(jine)).toBe(v(VYZBROJ))
    jine.stihaci[0].zbrane[0].sila += 0.01
    expect(v(jine)).not.toBe(v(VYZBROJ))
  })
})
