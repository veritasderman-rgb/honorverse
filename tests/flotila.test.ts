import { describe, expect, it } from 'vitest'
import {
  doplnLode, kandidatiVeterana, lodeSvazu, lodeVBitve, novyPostup, poBitve, pridejVeterana, rys, RYSY, rysySvazu, srovnejLode, upravFlotilu, zachranLode, zalozLode, zapisVypravu, zkontrolujLode, zkontrolujPostup, ODMENY, type Lod,
} from '../src/flotila'
import { novaMise, provedKolo } from '../src/jadro'
import type { StavBitvy, ZaznamKola } from '../src/jadro/typy'
import { naplanuj, poradit } from '../src/souper'
import { vytvorSystem } from '../src/system'
import { KORIST, novaVyprava, opravVypravu, poStretu, vratZeClunu, zkontrolujVypravu, zvolCestu, type StavVypravy } from '../src/system/pruloma'
import { poberCluny } from '../src/system'
import type { Stret } from '../src/system/typy'
import { VYPRAVY } from '../src/system/vypravy'
import { hodnota } from '../src/tazeni'

const R = vytvorSystem()
const vyprava = (i = 0, seed = 5): StavVypravy => novaVyprava(VYPRAVY[i], { seed, obtiznost: 'stredni' })
const kde = { misto: 'Novina', seed: 9 }
/** Střet hráče s prvním soupeřem odehraný jádrem; `upravit` smí zasáhnout do konečného stavu. */
function stret(v: StavVypravy, druh: Stret['druh'] = 'souboj'): { v: StavVypravy; st: Stret; zaznamy: ZaznamKola[]; bitva: StavBitvy } {
  const s = v.faze === 'cesta' ? zvolCestu(v, v.nabidka[0].id) : v, m = s.stavSystemu!
  const st: Stret = { id: 'b9', hrac: 'h1', souper: m.uskupeni.find((u) => u.strana === 'souper')!.id, poloha: [0, 0, 0], druh, rychlost: druh === 'prulet' ? 7 : 1, uhel: 'celne', prekvapeny: null, teleso: null, miny: [] }
  const x = { ...s, stavSystemu: { ...m, stret: st } }, zaznamy: ZaznamKola[] = []
  let b = novaMise(R.zadaniStretu(x.stavSystemu, st))
  while (!b.konec) { const z = provedKolo(b, [...poradit(b, []), ...naplanuj(b, 'souper')]); zaznamy.push(z); b = z.po }
  return { v: x, st, zaznamy, bitva: b }
}

describe('jmenovité lodě', () => {
  it('flotila jich má 12 až 28, jména i kapitáni se neopakují a stejný seed dá totéž', () => {
    for (let i = 0; i < VYPRAVY.length; i++) for (let seed = 1; seed < 6; seed++) {
      const l = vyprava(i, seed).lode!
      expect(l.length).toBeGreaterThanOrEqual(12); expect(l.length).toBeLessThanOrEqual(28)
      expect(new Set(l.map((x) => x.jmeno)).size).toBe(l.length); expect(new Set(l.map((x) => x.kapitan)).size).toBe(l.length)
      expect(l.filter((x) => x.vlajkova)).toHaveLength(1); expect(l.find((x) => x.vlajkova)!.index).toBe(0)
      expect(l).toEqual(vyprava(i, seed).lode)
    }
  })
  it('v bitvě má každá svoje místo v Svaz.lode[]', () => {
    const { v, zaznamy } = stret(vyprava()), l = lodeVBitve(v.lode!, zaznamy[0].pred)
    for (const s of zaznamy[0].pred.svazy.filter((x) => x.strana === 'hrac')) {
      const mista = l.filter((x) => x.svaz === s.id).map((x) => x.index)
      expect(new Set(mista).size).toBe(mista.length)
      for (const i of mista) expect(i).toBeLessThan(s.lode.length)
    }
  })
  it('po bitvě sedí s tím, co se stalo: padlé padly, živé žijí, zničené se nerozmnoží', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const { v, zaznamy, bitva } = stret(vyprava(0, seed)), pred = lodeVBitve(v.lode!, zaznamy[0].pred), { lode, zpravy } = poBitve(v.lode!, zaznamy, kde)
      for (const l of pred) {
        const zije = bitva.svazy.find((s) => s.id === l.svaz)!.lode[l.index] > 0, po = lode.find((x) => x.id === l.id)!
        expect(po.stav).toBe(zije ? 'slouzi' : 'padla')
        expect(po.bitev).toBe(1)
        if (!zije) { expect(po.konec!.veta.length).toBeGreaterThan(3); expect(po.konec!.veta).not.toMatch(/[{}]/); expect(zpravy.some((z) => z.typ === 'padla' && z.lod === l.id)).toBe(true) }
        for (const j of po.jizvy) expect(j.kde).toBeTruthy()
      }
      const celkem = zaznamy.reduce((a, z) => a + Object.entries(z.bilance).reduce((b, [id, x]) => b + (z.pred.svazy.find((s) => s.id === id)?.strana === 'hrac' ? x.znicil : 0), 0), 0)
      expect(lode.reduce((a, l) => a + l.znicila, 0)).toBeLessThanOrEqual(Math.ceil(celkem) + 5)
      expect(lode.reduce((a, l) => a + l.znicila, 0)).toBeGreaterThan(0)
      expect(poBitve(v.lode!, zaznamy, kde)).toEqual({ lode, zpravy })
    }
  })
  it('jména mizí až po bezejmenných a nová loď zdědí jméno i půl rysu', () => {
    const svaz = [{ id: 'a', trida: 'krizniky' as const, lodi: 10, vlajkova: false }], l = zalozLode(svaz, 3)
    expect(srovnejLode(l, [{ ...svaz[0], lodi: 3 }], kde).zpravy).toHaveLength(0)
    const po = srovnejLode(l.map((x, i) => (i === 2 ? { ...x, rysy: ['lovkyne'] } : x)), [{ ...svaz[0], lodi: 2 }], kde)
    expect(po.zpravy).toHaveLength(1)
    const padla = po.lode.find((x) => x.stav === 'padla')!, nove = doplnLode(po.lode, svaz, 8), dedic = nove.find((x) => x.po === padla.id)!
    expect(dedic.jmeno).toBe(padla.jmeno); expect(dedic.kapitan).not.toBe(padla.kapitan); expect(dedic.rysy).toEqual(['lovkyne:pul'])
    expect(rysySvazu(nove, 'a')).toEqual(['rys:lovkyne:pul'])
    // jméno se dědí jen jednou
    expect(doplnLode(nove, svaz, 8)).toEqual(nove)
    expect(srovnejLode(l, [], kde).lode).toHaveLength(0)
    expect(srovnejLode(l, [], kde, false).lode.every((x) => x.stav === 'padla')).toBe(true)
  })
  it('každý rys má jméno, skutek a větu s číslem', () => {
    expect(RYSY.length).toBeGreaterThanOrEqual(8)
    for (const id of RYSY) { const r = rys(id)!; expect(r.jmeno).not.toBe(id); expect(r.zaCo).toBeTruthy(); expect(r.ucinek).toMatch(/\d %/) }
    expect(rys('lovkyne:pul')!.pul).toBe(true); expect(rys('nesmysl')).toBeNull()
  })
})
describe('výprava', () => {
  it('po střetu si lodě pamatují a čluny vrátí i jméno', () => {
    const { v, st, zaznamy, bitva } = stret(vyprava(0, 2))
    // ztráty najisto: půlka každého svazu i s jmenovitými
    const po = R.vysledekStretu(v.stavSystemu!, st, bitva), n = poStretu(v, po, 5, { zaznamy, stret: st })
    expect(n.stretu).toBe(1); expect(n.posledniStret).toBeTruthy()
    const nasi = n.stavSystemu!.uskupeni.find((u) => u.id === 'h1')!.svazy
    for (const s of nasi) expect(lodeSvazu(n.lode!, s.id).length).toBeLessThanOrEqual(s.lodi)
    const z = n.posledniStret!.zachranitelne, zpet = vratZeClunu({ ...n, stavSystemu: poberCluny(n.stavSystemu!, 'h1', true) })
    for (const id of z) expect(zpet.lode!.find((l) => l.id === id)!.stav).toBe('slouzi')
    expect(vratZeClunu(zpet).lode).toEqual(zpet.lode)
  })
  it('za rozbité uskupení je čas, palivo a ocel, podruhé nic', () => {
    const { v, st, zaznamy, bitva } = stret(vyprava(0, 2))
    for (const s of bitva.svazy) if (s.strana === 'souper') s.lode.fill(0)
    bitva.konec = { ...bitva.konec!, vitez: 'hrac' }
    const po = R.vysledekStretu(v.stavSystemu!, st, bitva), n = poStretu(v, po, 5, { zaznamy, stret: st }), k = n.posledniStret!.korist!
    expect(k.ocel).toBeGreaterThan(0); expect(k.hodin).toBeGreaterThanOrEqual(KORIST.hodin); expect(n.porazeno).toBe(1)
    expect(n.stavSystemu!.lhuta).toBe(po.lhuta + k.hodin)
    expect(n.stavSystemu!.uskupeni[0].palivo).toBeGreaterThan(po.uskupeni[0].palivo)
    expect(poStretu(n, n.stavSystemu!, 0, { stret: st }).posledniStret!.korist).toBeNull()
  })
  it('rysy lodí se dostanou do bitvy', () => {
    let v = vyprava()
    v = { ...v, lode: v.lode!.map((l) => (l.svaz === 'kovarna' && l.vlajkova ? { ...l, rysy: ['sama', 'lovkyne'] } : l)) }
    const s = stret(v)
    expect(s.zaznamy[0].pred.svazy.find((x) => x.id === 'kovarna')!.vylepseni).toEqual(expect.arrayContaining(['rys:sama', 'rys:lovkyne']))
  })
  it('staré uložení bez lodí se doplní a nové projde beze změny', () => {
    const v = zvolCestu(vyprava(), vyprava().nabidka[0].id), { lode, ...stare } = v
    expect(zkontrolujVypravu(JSON.parse(JSON.stringify(stare)))!.lode).toHaveLength(lode!.length)
    expect(zkontrolujVypravu(JSON.parse(JSON.stringify(v)))!.lode).toEqual(lode)
    expect(zkontrolujLode('x')).toBeNull(); expect(zkontrolujLode([null, { id: 1 }])).toEqual([])
  })
  it('oprava v dílně přivede nové jméno', () => {
    const v = vyprava(), f = v.flotila.map((x) => (x.id === 'jezci' ? { ...x, lodi: 1 } : x))
    const s = { ...v, ocel: 500, flotila: f, lode: srovnejLode(v.lode!, f, kde).lode }
    expect(lodeSvazu(s.lode, 'jezci')).toHaveLength(1)
    const po = opravVypravu(s, 'jezci', 10)!
    expect(lodeSvazu(po.lode!, 'jezci')).toHaveLength(3); expect(po.lode!.some((l) => l.po)).toBe(true)
  })
})
describe('postup', () => {
  it('po návratu odemyká, píše síň a pošle veterána do další výpravy', () => {
    const v = vyprava(), lode = v.lode!.map((l, i): Lod => (i === 5 ? { ...l, bitev: 3, znicila: 9, rysy: ['lovkyne'] } : i === 7 ? { ...l, stav: 'padla', konec: { kde: 'Novina', kolo: 3, kdo: 'Old Debt', veta: 'Nic.' } } : l))
    const { postup, odemceno } = zapisVypravu(novyPostup(), { ...v, lode, vysledek: 'doma', stretu: 5 }, { datum: '2026-12-25' })
    expect(odemceno).toEqual(expect.arrayContaining(['veteran', 'minova'])); expect(postup.padle).toHaveLength(1); expect(postup.veteran!.id).toBe(lode[5].id)
    const dalsi = novaVyprava(VYPRAVY[0], { seed: 77, obtiznost: 'stredni', postup, volby: { veteran: true } })
    const s = dalsi.lode!.filter((l) => l.jmeno === lode[5].jmeno)
    expect(s).toHaveLength(1); expect(s[0].rysy).toEqual(['lovkyne'])
    expect(zkontrolujPostup(JSON.parse(JSON.stringify(postup)))).toEqual(postup); expect(zkontrolujPostup({ verze: 9 })).toEqual(novyPostup())
    expect(kandidatiVeterana({ ...v, vysledek: 'zniceni' })).toHaveLength(0)
    expect(pridejVeterana(dalsi.lode!, { ...lode[5], trida: 'transporty' })).toBeNull()
  })
  it('odemčené flotily nejsou silnější a neodemčené nejde vzít', () => {
    for (const v of VYPRAVY) for (const o of ODMENY.filter((x) => x.druh === 'flotila')) {
      const a = hodnota(v.flotila), b = hodnota(upravFlotilu(v.flotila, o.id))
      expect(Math.abs(b / a - 1)).toBeLessThan(0.06)
    }
    expect(novaVyprava(VYPRAVY[0], { seed: 1, obtiznost: 'stredni', volby: { flotila: 'tezka' } }).flotila).toEqual(vyprava(0, 1).flotila)
  })
})
