import { describe, expect, test } from 'vitest'
import { ZASAHY } from '../src/jadro/data'
import { dosahLetu, novaBitva, provedKolo, vychoziRozkaz } from '../src/jadro'
import { vBoji } from '../src/jadro/kolo'
import type { Obtiznost, Rozkaz, StavBitvy, Strana, Velikost } from '../src/jadro/typy'
import { naplanuj, poradit, rozestavSoupere, zamery } from '../src/souper'

const VELIKOSTI: Velikost[] = ['sarvatka', 'bitva', 'velkobitva', 'armagedon']
const OBTIZNOSTI: Obtiznost[] = ['lehka', 'stredni', 'tezka']
const zijici = (s: StavBitvy, strana: Strana) => s.svazy.filter((x) => x.strana === strana && vBoji(x, s.kolo))

function platne(s: StavBitvy, strana: Strana, plan: Rozkaz[]) {
  const moji = zijici(s, strana)
  expect(plan.map((r) => r.svaz).sort()).toEqual(moji.map((x) => x.id).sort())
  expect(plan.reduce((a, r) => a + (r.zasah ? ZASAHY[r.zasah].cena : 0), 0)).toBeLessThanOrEqual(s.veleni[strana])
  for (const r of plan) {
    const x = moji.find((y) => y.id === r.svaz)!
    if (r.kam) {
      expect([-1, 0, 1]).toContain(r.kam.hladina)
      expect(Math.hypot(r.kam.x - x.poloha[0], r.kam.z - x.poloha[2])).toBeLessThanOrEqual(dosahLetu(x, r.formace, r.zasah, r.kam.hladina) + 0.01)
    }
    if (r.cil) expect(s.svazy.find((y) => y.id === r.cil)?.strana ?? 'stanice').not.toBe(strana)
    if (r.postoj === 'kryt') { expect(moji.some((y) => y.id === r.kryje)).toBe(true); expect(r.kryje).not.toBe(r.svaz) }
  }
}

describe('soupeř', () => {
  test('rozkazy jsou platné po celou bitvu, obě strany, všechny velikosti a obtížnosti', () => {
    for (const velikost of VELIKOSTI) for (const obtiznost of OBTIZNOSTI) {
      let s = novaBitva({ velikost, obtiznost, seed: 41 })
      while (!s.konec) {
        const a = naplanuj(s, 'hrac'), b = naplanuj(s, 'souper')
        platne(s, 'hrac', a); platne(s, 'souper', b)
        s = provedKolo(s, [...a, ...b]).po
      }
    }
  }, 120_000)

  test('stejný stav dá stejný plán a stav nezmění', () => {
    const s = novaBitva({ velikost: 'bitva', obtiznost: 'tezka', seed: 8 }), pred = JSON.stringify(s)
    expect(naplanuj(s, 'souper')).toEqual(naplanuj(s, 'souper'))
    expect(JSON.stringify(s)).toBe(pred)
  })

  test('různé seedy vedou k různým rozestavením a plánům', () => {
    const plany = new Set([1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify(naplanuj(rozestavSoupere(novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed })), 'souper').map((r) => [r.formace, r.postoj, r.kam?.hladina, r.miny]))))
    expect(plany.size).toBeGreaterThan(3)
  })

  test('naplánuje největší bitvu dost rychle', () => {
    const s = novaBitva({ velikost: 'armagedon', obtiznost: 'tezka', seed: 3 })
    naplanuj(s, 'souper')
    const casy = [0, 1, 2, 3, 4].map(() => { const t = performance.now(); naplanuj(s, 'souper'); return performance.now() - t })
    // cíl je 150 ms; rezerva je na vytížený stroj
    expect(Math.min(...casy)).toBeLessThan(400)
  })

  test('s jedním svazem i bez nepřítele nespadne', () => {
    const s = novaBitva({ velikost: 'sarvatka', obtiznost: 'tezka', seed: 5 })
    const sam = { ...s, svazy: s.svazy.filter((x) => x.strana === 'hrac' || x.id === 's1') }
    platne(sam, 'souper', naplanuj(sam, 'souper'))
    const nikdo = { ...s, svazy: s.svazy.filter((x) => x.strana === 'souper') }
    platne(nikdo, 'souper', naplanuj(nikdo, 'souper'))
    expect(naplanuj(nikdo, 'hrac')).toEqual([])
  })
})

describe('záměry', () => {
  test('lehká ukáže vše, střední schová 1–2 svazy, těžká asi třetinu; neurčené kontakty víc', () => {
    for (const velikost of VELIKOSTI) for (const obtiznost of OBTIZNOSTI) {
      const mlha = novaBitva({ velikost, obtiznost, seed: 12 }), s = { ...mlha, svazy: mlha.svazy.map((x) => ({ ...x, urceny: true })) }, plan = naplanuj(s, 'souper'), z = zamery(s, plan)
      expect(zamery(mlha, plan).filter((x) => !x.znamy).length).toBeGreaterThanOrEqual(z.filter((x) => !x.znamy).length)
      expect(z.length).toBe(plan.length)
      const tajne = z.filter((x) => !x.znamy)
      for (const x of z) expect(x.rozkaz).toEqual(x.znamy ? plan.find((r) => r.svaz === x.svaz) : null)
      if (obtiznost === 'lehka') expect(tajne.length).toBe(0)
      if (obtiznost === 'stredni') { expect(tajne.length).toBeGreaterThanOrEqual(1); expect(tajne.length).toBeLessThanOrEqual(2) }
      if (obtiznost === 'tezka') expect(tajne.length).toBe(Math.round(plan.length / 3))
      expect(zamery(s, plan)).toEqual(z)
    }
  })
})

describe('štáb', () => {
  test('respektuje hotové rozkazy a doplní ostatní', () => {
    const s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 21 })
    const muj: Rozkaz = { ...vychoziRozkaz(s, 'h2'), formace: 'koule', zasah: 'vzpruha' }
    const plan = poradit(s, [muj])
    platne(s, 'hrac', plan)
    expect(plan.find((r) => r.svaz === 'h2')).toEqual(muj)
  })
  test('všechno hotové nechá být', () => {
    const s = novaBitva({ velikost: 'sarvatka', obtiznost: 'stredni', seed: 2 })
    const vse = zijici(s, 'hrac').map((x) => vychoziRozkaz(s, x.id))
    expect(poradit(s, vse)).toEqual(vse)
  })
})
