/** Dobývání Pomezí: mapa, pravidla, soupeři, převod bitvy do simulace a zpět a hlavně to, že na hráči záleží. */
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { ID_PEVNOSTI, lzeOdejit, rozhodniBitvu, sanceBezVelitele, scenarBitvy, vysledekZeSimu, ZAKLAD } from '../src/pomezi/boj'
import { BUDOVY, JMENA_SOUSTAV, LODE, TRIDY } from '../src/pomezi/data'
import * as P from '../src/pomezi/pravidla'
import { nahoda, novaHra, novaLod, skoky } from '../src/pomezi/svet'
import type { Bitva, StavPomezi } from '../src/pomezi/typy'
import { UDALOSTI, zvol } from '../src/pomezi/udalosti'
import { SHIP_CLASSES } from '../src/data/defs'
import { buildSkirmish } from '../src/data/skirmish'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { TEXTY } from '../src/ui/texty/pomezi'
import { platny } from '../src/ui/pomezi/ulozeni'
import { BOTI, odehrajHru } from './pomezi.boti'

const TX = { titul: 'T', uvod: 'U', ukol: 'K', vyhra: 'V', prohra: 'P', pat: 'X' }
const PLAN = { vzdalenost: 1_500_000, vyzbroj: 'balanced', postoj: 'utocny' } as const

/** čistá hra bez stráží, hráč a Dorada proti sobě v soustavě hráčova souseda */
function stret(ja: string[], oni: string[], pevnost = 0): { s: StavPomezi; b: Bitva } {
  const s = novaHra(5)
  s.lode = []
  const kde = P.vlastni(s, 'hrac')[0].sousedi[0]
  const a = ja.map(t => novaLod(s, 'hrac', t, kde).id), e = oni.map(t => novaLod(s, 'dorada', t, kde).id)
  if (pevnost) { s.soustavy[kde].vlastnik = 'dorada'; s.soustavy[kde].budovy.pevnost = pevnost }
  const b: Bitva = { kde, utocnik: 'hrac', obrance: 'dorada', utoci: a, brani: e, pevnost }
  s.faze = 'hrac-letu'
  s.bitva = b
  return { s, b }
}

describe('Pomezí: mapa', () => {
  it('je souvislá, domovy nesousedí a mají stejný začátek', () => {
    for (let i = 0; i < 40; i++) {
      for (const v of ['mala', 'velka'] as const) {
        const s = novaHra(i * 991, 'stredni', v)
        expect(skoky(s.soustavy, 0).every(Number.isFinite)).toBe(true)
        for (const x of s.soustavy) for (const j of x.sousedi) expect(s.soustavy[j].sousedi).toContain(x.id)
        const doma = s.soustavy.filter(x => x.domov)
        expect(doma.length).toBe(s.frakce.length)
        for (const d of doma) {
          expect(d.sousedi.some(j => s.soustavy[j].domov)).toBe(false)
          expect([d.ruda, d.plyn, d.zivot, d.mista]).toEqual([2, 2, 3, 5])
        }
        expect(new Set(s.soustavy.map(x => x.jmeno)).size).toBe(s.soustavy.length)
        expect(new Set(s.lode.map(l => l.jmeno)).size).toBe(s.lode.length)
      }
    }
    expect(new Set(JMENA_SOUSTAV).size).toBe(JMENA_SOUSTAV.length)
  })
  it('stejný seed a stejné tahy dají stejnou hru', () => {
    const hra = (): string => JSON.stringify(odehrajHru(novaHra(77), BOTI.rozumny))
    expect(hra()).toBe(hra())
  })
})

describe('Pomezí: na hráči záleží', () => {
  const seedy = Array.from({ length: 14 }, (_, i) => 1000 + i * 77)
  const vyher = (bot: keyof typeof BOTI, o: 'lehka' | 'stredni' | 'tezka'): number =>
    seedy.filter(x => odehrajHru(novaHra(x, o), BOTI[bot]).konec!.vyhra).length
  it('nečinný ani ten, kdo jen staví doma, nevyhraje ani proti chudším soupeřům', () => {
    expect(vyher('necinny', 'lehka')).toBe(0)
    expect(vyher('stavitel', 'lehka')).toBe(0)
  })
  it('rozumný velitel proti rovnocenným většinou vyhraje a proti bohatším má šanci', () => {
    expect(vyher('rozumny', 'stredni')).toBeGreaterThanOrEqual(8)
    const t = vyher('rozumny', 'tezka')
    expect(t).toBeGreaterThanOrEqual(3)
  })
})

describe('Pomezí: pravidla', () => {
  it('stav zůstane v mezích po celou hru', () => {
    for (const x of [3, 14, 15]) {
      const s = novaHra(x, 'tezka', 'velka')
      const tah = BOTI.rozumny.tah
      odehrajHru(s, { ustupuje: true, tah: a => {
        for (const f of a.frakce) for (const k of ['ruda', 'palivo', 'lide', 'vyzkum'] as const) expect(f[k], `${f.strana} ${k}`).toBeGreaterThanOrEqual(0)
        for (const l of a.lode) { expect(l.trup).toBeGreaterThan(0); expect(l.trup).toBeLessThanOrEqual(1); expect(l.zasoby).toBeGreaterThanOrEqual(0) }
        expect(platny(JSON.parse(JSON.stringify(a)))).toBe(true)
        tah(a)
      } })
    }
  })
  it('stavba stojí rudu i lidi, bez nich ji pravidla odmítnou', () => {
    const s = novaHra(1), d = P.vlastni(s, 'hrac')[0], f = P.frakce(s, 'hrac')
    const volno = P.volniLide(s, 'hrac')
    expect(P.zadejStavbu(s, 'hrac', d.id, 'laborator')).toBeNull()
    expect(P.volniLide(s, 'hrac')).toBe(volno - 5)
    expect(P.zadejStavbu(s, 'hrac', d.id, 'dul')).toBe('stavi')
    expect(P.zadejLod(s, 'hrac', d.id, 'dn-vladar')).toBe('lodenice')
    f.ruda = 0
    expect(P.zadejLod(s, 'hrac', d.id, 'dd-vichr')).toBe('ruda')
  })
  it('příměří zastaví střety a zavře cesty', () => {
    const s = novaHra(1)
    P.frakce(s, 'hrac').ruda = 500
    expect(P.uzavriMir(s, 'dorada')).toBeNull()
    expect(P.nepratele(s, 'hrac', 'dorada')).toBe(false)
    const d = s.soustavy.find(x => x.domov === 'dorada')!
    expect(P.trasa(s, 'hrac', P.vlastni(s, 'hrac')[0].id, d.id)).toEqual([])
    s.kolo += 7
    expect(P.nepratele(s, 'hrac', 'dorada')).toBe(true)
  })
  it('ústup před bojem zachrání lodě za cenu trupu', () => {
    const { s } = stret(['dd-vichr'], ['ca-burgos'])
    expect(P.ustupPredBojem(s)).toBeNull()
    const l = s.lode.find(a => a.strana === 'hrac')!
    expect(l.trup).toBeCloseTo(0.88)
    expect(s.bitva).toBeNull()
  })
  it('každá volba každé události jde provést a má texty v obou jazycích', () => {
    for (const u of UDALOSTI) {
      expect(TEXTY[`pomezi.ud.${u.id}.t`]).toBeTruthy()
      for (const v of u.volby) {
        const s = novaHra(2)
        Object.assign(P.frakce(s, 'hrac'), { ruda: 200, palivo: 200, lide: 60 })
        s.udalost = u.id
        expect(zvol(s, v.id)).toBe(true)
        expect(s.udalost).toBeNull()
        for (const k of ['', '.dopad']) { const x = TEXTY[`pomezi.ud.${u.id}.${v.id}${k}`]; expect(x?.cs && x.en).toBeTruthy() }
      }
      expect(u.volby.some(v => !v.lze), `${u.id}: aspoň jedna volba musí jít vždy`).toBe(true)
    }
  })
})

describe('Pomezí: skutečná bitva', () => {
  it('nese do simulace stav lodí a vrátí ho zpět', () => {
    const { s, b } = stret(['ca-bastion', 'dd-vichr'], ['dd-cadiz'], 1)
    s.lode[0].trup = 0.5
    s.lode[1].zasoby = 0.5
    const sc = scenarBitvy(s, b, PLAN, TX)
    const st = sim.create(sc)
    const bastion = st.ships.find(l => l.id === ZAKLAD + b.utoci[0])!
    expect(bastion.hull).toBe(SHIP_CLASSES['ca-bastion'].hullPoints / 2)
    expect(st.ships.find(l => l.id === ID_PEVNOSTI)?.side).toBe('enemy')
    for (let i = 0; i < 20_000 && st.outcome === 'running'; i++) { sim.tick(st, SIM_DT); st.events.length = 0 }
    expect(st.outcome).not.toBe('running')
    const v = vysledekZeSimu(s, b, st)
    expect(Object.keys(v.lode).length).toBe(3)
    P.provedBitvu(s, v, true)
    P.pokracuj(s)
    expect(s.statistika.velenych).toBe(1)
  })
  it('kapitulace bitvu dohraje a loď je kořist (i ve volné bitvě)', () => {
    const { s, b } = stret(['ca-bastion'], ['dd-cadiz'])
    P.frakce(s, 'hrac').lide = 60
    const st = sim.create(scenarBitvy(s, b, PLAN, TX))
    st.ships.find(l => l.side === 'enemy')!.surrendered = true
    sim.tick(st, SIM_DT)
    expect(st.outcome).toBe('win')
    const v = vysledekZeSimu(s, b, st)
    expect(v.lode[b.brani[0]].konec).toBe('zajata')
    P.provedBitvu(s, v, true)
    expect(s.korist.length).toBe(1)
    expect(P.rozhodniKorist(s, s.korist[0].id, 'posadka')).toBeNull()
    expect(s.lode.some(l => l.strana === 'hrac' && l.trida === 'dd-cadiz')).toBe(true)

    const volna = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'dd-cadiz': 1 }, rangeKm: 6_000_000, seed: 1 }))
    volna.ships.find(l => l.side === 'enemy')!.surrendered = true
    sim.tick(volna, SIM_DT)
    expect(volna.outcome).toBe('win')
  })
  it('odejít jde, jen když je nepřítel daleko', () => {
    const { s, b } = stret(['dd-vichr'], ['dd-cadiz'])
    const st = sim.create(scenarBitvy(s, b, PLAN, TX))
    expect(lzeOdejit(st)).toBe(false)
    st.ships.find(l => l.side === 'player')!.pos.x -= 20_000_000
    expect(lzeOdejit(st)).toBe(true)
    expect(vysledekZeSimu(s, b, st, true).vitez).toBe('obrance')
  })
  it('odhad šance nemění náhodu hry a roste se silou', () => {
    const slaby = stret(['dd-vichr'], ['ca-burgos']), silny = stret(['bc-praporec'], ['dd-cadiz'])
    const rng = slaby.s.rng
    expect(sanceBezVelitele(slaby.s, slaby.b)).toBeLessThan(0.1)
    expect(slaby.s.rng).toBe(rng)
    expect(sanceBezVelitele(silny.s, silny.b)).toBeGreaterThan(0.9)
    const v = rozhodniBitvu(silny.s, silny.b, () => nahoda(silny.s))
    expect(v.vitez).toBe('utocnik')
  })
})

describe('Pomezí: podklady', () => {
  it('každá loď má cenu, každá budova obrázek a oba modely', () => {
    for (const t of Object.values(TRIDY).flat()) expect(LODE[t] && SHIP_CLASSES[t]).toBeTruthy()
    for (const b of BUDOVY) {
      expect(existsSync(`public/img/pomezi/karta-${b}.jpg`)).toBe(true)
      for (const k of ['', '-mala']) expect(existsSync(`public/models/${b}${k}.glb`)).toBe(true)
      expect(TEXTY[`pomezi.budova.${b}`]).toBeTruthy()
    }
  })
  it('texty mají češtinu i angličtinu', () => {
    for (const [k, v] of Object.entries(TEXTY)) { expect(v.cs, k).toBeTruthy(); expect(v.en, k).toBeTruthy() }
  })
})
