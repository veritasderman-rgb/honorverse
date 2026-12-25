import { describe, expect, it } from 'vitest'
import { coVidi, kontakt, odhad, vychoziRozkaz, type StavBitvy, type Svaz, type ZaznamKola } from '../src/jadro'
import { pohledRozestaveni, pohledStavu, pohledZaznamu } from '../src/souboj/pohled'
import { cista, proHrace, spoctiKolo, spojRozestaveni, stabPresuny, zalozStav, type Kdo } from '../src/souboj/pravidla'
import { zrcadloZaznamu } from '../src/souboj/zrcadlo'
import { shrnuti, souhrnBitvy, zajimavosti } from '../src/ui/pomoc'
import { vyhled } from '../src/ui/kolo'
import { vpred } from './souboj-pomoc'

const SMI = new Set(['id', 'strana', 'jmeno', 'trida', 'vlajkova', 'lode', 'poloha', 'hladina', 'celo', 'formace', 'moralka', 'stav', 'prilet', 'urceny', 'odletel'])
const TAJNE = 987654321
/** Celá bitva, kde každý velitel a jméno svazu nese značku, kterou jde v odpovědi najít. Minonosné fregaty kladou miny. */
function bitva(seed: number) {
  let s = zalozStav({ velikost: 'bitva', misto: 'mars' }, seed, TAJNE + seed)
  s = spojRozestaveni(s, { a: stabPresuny(s, 'a'), b: stabPresuny(s, 'b') })
  for (const x of s.svazy) { x.jmeno = `JMENO-${x.id}-`; x.velitel = `VELITEL-${x.id}-`; x.kousek ??= 'zed'; if (x.trida === 'fregaty') x.vyzbroj = 'minonosna' }
  s.sestavy = { hrac: 'stit', souper: 'kladivo' }
  const kola: ZaznamKola[] = []
  while (!s.konec) {
    const r = (k: Kdo) => { const v = proHrace(s, k); return { rozkazy: vpred(v).map((x) => ({ ...x, ...(s.kolo % 3 === 1 ? { miny: true } : {}), ...(s.kolo > 2 && k === 'b' ? { kousek: true } : {}) })) } }
    const k = spoctiKolo(s, { a: r('a'), b: r('b') })
    kola.push(k.zaznam); s = k.po
  }
  return kola
}
const BITVY = [1, 2, 3].map(bitva)
const pohledy = (z: ZaznamKola) => (['a', 'b'] as const).map((k) => (k === 'a' ? z : zrcadloZaznamu(z)))
const neznamy = (s: Svaz) => s.strana === 'souper' && s.urceny === false

function over(text: string, plny: StavBitvy) {
  expect(text).not.toContain(String(plny.seed))
  for (const s of plny.svazy.filter(neznamy)) { expect(text).not.toContain(s.jmeno); expect(text).not.toContain(s.velitel!) }
  expect(text).not.toContain('"souper":"')   // sestava soupeře
}
describe('pohled hráče', () => {
  it('ve stavu není nic, co hráč neví, a miny soupeře jen odhalené', () => {
    let neurcenych = 0, skrytych = 0
    for (const z of BITVY.flat()) for (const p of pohledy(z)) for (const st of [p.pred, p.po]) {
      const v = pohledStavu(st, 5), text = JSON.stringify(v)
      over(text, st)
      for (const s of v.svazy.filter(neznamy)) { neurcenych++; expect(Object.keys(s).filter((k) => !SMI.has(k))).toEqual([]) }
      const skryte = (st.miny ?? []).filter((m) => m.strana === 'souper' && !m.odhalene)
      skrytych += skryte.length
      for (const m of skryte) { expect(v.miny!.some((x) => x.id === m.id)).toBe(false); expect(text).not.toContain(`"${m.id}"`) }
    }
    expect(neurcenych).toBeGreaterThan(50); expect(skrytych).toBeGreaterThan(3)
  })
  it('v záznamu kola je o neurčených svazech jen kontakt a skryté pole v něm nejde najít', () => {
    let tajnych = 0, skrytych = 0
    for (const z of BITVY.flat()) for (const p of pohledy(z)) {
      const v = cista(pohledZaznamu(p, 5)), text = JSON.stringify(v), tajne = p.po.svazy.filter(neznamy)
      over(text, p.po)
      for (const s of tajne) {
        tajnych++
        for (const st of [v.pred, v.po]) { const x = st.svazy.find((y) => y.id === s.id); if (x) expect(Object.keys(x).filter((k) => !SMI.has(k))).toEqual([]) }
        expect(v.rozkazy.some((r) => r.svaz === s.id)).toBe(false); expect(v.bilance[s.id]).toBeUndefined()
        expect(v.udalosti.some((u) => ['ztrata', 'kousek', 'zasah'].includes(u.typ) && (u as { svaz: string }).svaz === s.id)).toBe(false)
        expect(new Set(v.snimky.map((f) => f.svazy[s.id]?.zivych)).size).toBe(1)
      }
      for (const m of (p.po.miny ?? []).filter((x) => x.strana === 'souper' && !x.odhalene)) {
        skrytych++
        expect(text).not.toContain(`"${m.id}"`)
        const kdo = p.udalosti.find((u) => u.typ === 'miny' && u.co === 'polozeno' && u.pole === m.id)
        if (kdo?.typ === 'miny') expect(v.rozkazy.find((r) => r.svaz === kdo.svaz)?.miny).toBeUndefined()
      }
    }
    expect(tajnych).toBeGreaterThan(20); expect(skrytych).toBeGreaterThan(3)
  })
  it('v rozestavení soupeř ve stavu vůbec není', () => {
    const s = zalozStav({ velikost: 'bitva', misto: 'mars' }, 1, TAJNE)
    for (const k of ['a', 'b'] as const) { const v = pohledRozestaveni(proHrace(s, k), 1); expect(v.svazy).toHaveLength(7); expect(v.svazy.every((x) => x.strana === 'hrac')).toBe(true); expect(v.svazy[0].vlajkova).toBe(true) }
  })
  it('UI nad zúženým stavem vidí totéž co coVidi nad úplným', () => {
    for (const z of BITVY.flat()) for (const p of pohledy(z)) {
      const v = cista(pohledStavu(p.po, p.po.seed)), poradi = new Map(v.svazy.map((s, i) => [s.id, i]))
      const uplny = cista(coVidi({ ...p.po, svazy: p.po.svazy.slice().sort((a, b) => poradi.get(a.id)! - poradi.get(b.id)!) }, 'hrac')), zuzeny = cista(coVidi(v, 'hrac'))
      expect(zuzeny.kontakty).toEqual(uplny.kontakty)
      const bezPoctu = (s: Svaz) => (neznamy(s) ? { ...s, lode: 0 } : s)
      expect({ ...zuzeny, svazy: zuzeny.svazy.map(bezPoctu) }).toEqual({ ...uplny, svazy: uplny.svazy.map(bezPoctu) })
      for (const s of v.svazy.filter(neznamy)) expect(kontakt(s).lodi).toEqual(uplny.kontakty[s.id].lodi)
      if (p.po.konec) continue
      // odhad vychází ze stejných kontaktů, smí se lišit jen o zástupný počet lodí
      const moje = v.svazy.filter((s) => s.strana === 'hrac' && s.stav === 'boj' && s.prilet <= v.kolo).map((s) => vychoziRozkaz(v, s.id))
      expect(Object.keys(odhad(v, moje, [])).sort()).toEqual(Object.keys(odhad(p.po, moje, [])).sort())
    }
  })
  it('shrnutí kola a souhrn bitvy v UI fungují i ze zúženého záznamu', () => {
    for (const b of BITVY) for (const i of [0, 1]) {
      const plne = b.map((z) => pohledy(z)[i]), uzke = plne.map((z) => cista(pohledZaznamu(z, 5)))
      uzke.forEach((z, k) => {
        const jm = (x: { s: Svaz }[]) => x.map((y) => y.s.id).sort()
        expect(jm(vyhled(z).urceni)).toEqual(jm(vyhled(plne[k]).urceni)); expect(vyhled(z).nezname).toBe(vyhled(plne[k]).nezname)
        // stejné pořadí svazů, ať o shodném počtu zničených nerozhoduje náhoda
        const poradi = z.po.svazy.map((s) => s.id), serazeny = { ...plne[k], po: { ...plne[k].po, svazy: plne[k].po.svazy.slice().sort((a, b) => poradi.indexOf(a.id) - poradi.indexOf(b.id)) } }
        if (plne[k].po.svazy.every((s) => !neznamy(s))) expect(shrnuti(z)).toEqual(shrnuti(serazeny)); else expect(shrnuti(z).length).toBeGreaterThan(0)
      })
      expect(souhrnBitvy(uzke.at(-1)!.po, uzke).nejZnicil).toBe(souhrnBitvy(plne.at(-1)!.po, plne).nejZnicil)
      expect(() => zajimavosti(uzke.at(-1)!.po, uzke)).not.toThrow()
    }
  })
})
