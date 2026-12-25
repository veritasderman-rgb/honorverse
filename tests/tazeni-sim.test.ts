/** Celé tažení na skutečném příběhu se skutečnými bitvami. Víc běhů a výpis: SIM=8 npx vitest run tests/tazeni-sim --disableConsoleIntercept */
import { describe, expect, it } from 'vitest'
import { PRIBEH } from '../src/pribeh'
import { cenaOpravy, hodnota, vytvorTazeni } from '../src/tazeni'
import { novaMise, provedKolo, vychoziRozkaz, vBoji, zkontrolujZadani } from '../src/jadro'
import { VYLEPSENI } from '../src/jadro/data'
import { nahoda } from '../src/jadro/nahoda'
import { naplanuj } from '../src/souper'
import type { Rozkaz, StavBitvy } from '../src/jadro/typy'
import type { Rozhodnuti, StavTazeni } from '../src/tazeni/typy'

const BEHU = Number(process.env.SIM ?? 0)
const r = vytvorTazeni(PRIBEH)

/** Soupeřova taktika za hráče cíle mise moc neřeší: kdo má někam doletět, letí tam; na stanici a sekce se posílá přímo. */
function sCili(b: StavBitvy, rozkazy: Rozkaz[]): Rozkaz[] {
  for (const { stav, cil: c } of b.mise?.cile ?? []) {
    if (stav !== 'bezi') continue
    if (c.druh === 'dovest') return rozkazy.map((q) => c.svazy.includes(q.svaz) ? { ...q, kam: { x: c.kam.x, z: c.kam.z, hladina: c.kam.hladina }, postoj: 'drzet', kryje: null } : q)
    const st = b.stanice.poloha
    if (c.druh === 'obsadit' || c.druh === 'udrzet') return rozkazy.map((q, i) => i % 3 === 2 ? q : { ...q, kam: { x: st[0] + (i - 2) * 50, z: st[2] + 90, hladina: 0 }, kryje: null, postoj: 'drzet' })
    if (c.druh === 'sekce') {
      const s = b.stanice.sekce.find((x) => c.sekce.includes(x.id) && x.trup > 0)
      if (s) return rozkazy.map((q, i) => i % 3 === 2 ? q : { ...q, cil: s.id, kam: { x: s.poloha[0] + (i - 2) * 60, z: s.poloha[2] + 230, hladina: 0 }, kryje: null, postoj: 'utok' })
    }
  }
  return rozkazy
}

function odehraj(b: StavBitvy, pasivni: boolean): StavBitvy {
  while (!b.konec) {
    const hrac = pasivni ? b.svazy.filter((x) => x.strana === 'hrac' && vBoji(x, b.kolo)).map((x) => vychoziRozkaz(b, x.id)) : sCili(b, naplanuj(b, 'hrac'))
    b = provedKolo(b, [...hrac, ...naplanuj(b, 'souper')]).po
    expect(b.kolo).toBeLessThanOrEqual(40)
  }
  return b
}

function projdi(seed: number, styl: 'opravy' | 'vylepseni' | 'nic', pasivni: boolean) {
  const rnd = nahoda(seed + 99)
  let s: StavTazeni = r.nove({ obtiznost: (['lehka', 'stredni', 'tezka'] as const)[seed % 3], osloveni: seed % 2 ? 'Admirálko' : 'Admirále', seed })
  const radky: string[] = [], chyby = new Set<string>()
  const vol = (x: Rozhodnuti | undefined) => {
    const v = r.volby(s, x)
    if (v.length) s = r.rozhodni(s, x!, v[Math.floor(rnd() * v.length)].id)
  }
  let pokusu = 0
  for (let m = r.mise(s); m; m = r.mise(s)) {
    expect(++pokusu).toBeLessThan(60)
    vol(m.pred)
    // loděnice: utrácí se, dokud je za co
    if (styl === 'opravy') for (const x of [...s.flotila].sort((a, b) => a.lodi / a.maxLodi - b.lodi / b.maxLodi)) {
      for (let n = x.maxLodi - x.lodi; n > 0; n--) { const t = r.oprav(s, x.id, n); if (t) { s = t; break } }
    }
    if (styl === 'vylepseni') for (const x of s.flotila) for (const v of Object.keys(VYLEPSENI)) s = r.vylepsi(s, x.id, v) ?? s
    const vybrane = [...s.flotila].sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova) || hodnota([b]) - hodnota([a])).slice(0, m.mist).map((x) => x.id)
    const chybi = s.flotila.reduce((a, x) => a + cenaOpravy(x), 0), sklad = s.ocel
    const z = r.zadani(s, vybrane)
    for (const c of zkontrolujZadani(z)) chyby.add(`${m.id}: ${c}`)
    const bit = odehraj(novaMise(z), pasivni)
    const { stav, zprava } = r.uzavri(s, bit, vybrane, bit.kolo)
    s = stav
    expect(s.flotila.filter((x) => x.vlajkova)).toHaveLength(1)
    for (const x of s.flotila) { expect(x.lodi).toBeGreaterThan(0); expect(x.lodi).toBeLessThanOrEqual(x.maxLodi) }
    const cile = bit.mise!.cile.map((c) => `${c.hlavni ? '*' : ''}${c.id}:${c.stav}(${Math.round(c.postup * 100)})`).join(' ')
    radky.push(`${m.id.padEnd(12)} ${zprava.vyhra ? 'V' : 'P'} ${bit.konec!.duvod} kol ${bit.kolo} | ${cile} | před: chybělo ${chybi}, sklad ${sklad} | ocel +${zprava.ocel} = ${s.ocel}, doplnit vše ${s.flotila.reduce((a, x) => a + cenaOpravy(x), 0)}, hodnota ${hodnota(s.flotila)}/${hodnota(PRIBEH.pocatecni)}, padlí ${s.padli.length}`)
    if (zprava.vyhra || m.prohraPokracuje) { r.repliky(s, zprava.vyhra ? m.poVyhre : m.poProhre); vol(m.po) }
    else if (pokusu > 3) { radky.push('mise bez pokračování prohraná opakovaně, konec pokusu'); return { radky, s, chyby, dohrano: false } }
  }
  const k = r.konec(s)
  expect(k).not.toBeNull()
  radky.push(`konec: ${k!.id}`)
  return { radky, s, chyby, dohrano: true }
}

describe('simulace tažení na skutečném příběhu', () => {
  it('projde bez pádu, zadání jsou v pořádku a skončí', () => {
    const styly = ['opravy', 'vylepseni', 'nic'] as const, chyby = new Set<string>()
    for (let i = 0; i < (BEHU || 2); i++) {
      const styl = styly[i % 3], pasivni = i % 4 === 3
      const v = projdi(1000 + i * 7, styl, pasivni)
      for (const c of v.chyby) chyby.add(c)
      if (BEHU) console.log(`--- běh ${i} ${v.s.obtiznost} ${styl}${pasivni ? ' pasivní' : ''}\n${v.radky.join('\n')}`)
    }
    expect([...chyby]).toEqual([])
  }, 600_000)
})
