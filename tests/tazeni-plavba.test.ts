import { describe, expect, it } from 'vitest'
import { vytvorKampan, type Propojeni } from '../src/hra/kampan'
import type { HraStav } from '../src/hra/hra'
import { novaMise } from '../src/jadro'
import type { StavBitvy } from '../src/jadro/typy'
import { PRIBEH } from '../src/pribeh'
import { vychody } from '../src/system'
import { vytvorTazeni } from '../src/tazeni'
import { PRELETY, SYSTEM, bitvaPreletu, cekaPrelet, dopadNaMisi, konecPreletu, stabProplavi, zacniPrelet } from '../src/tazeni/plavba'
import type { StavTazeni } from '../src/tazeni/typy'
import { zkontroluj } from '../src/tazeni/uloziste'

const R = vytvorTazeni(PRIBEH)
const nove = (seed = 3) => R.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed })
/** tažení těsně před danou misí */
const pred = (mise: string): StavTazeni => ({ ...nove(), priznaky: { [`_dalsi:${mise}`]: true } })
const lodi = (s: StavTazeni) => s.flotila.reduce((a, x) => a + x.lodi, 0)

function leti(s: StavTazeni) {
  let m = s.plavba!.system!
  m = SYSTEM.rozkaz(m, 'h1', { typ: 'majak', teleso: vychody(m)[0]!.id })
  for (let i = 0; i < m.lhuta + 2; i++) {
    s = { ...s, plavba: { ...s.plavba!, system: m } }
    if (m.stret || konecPreletu(s)) break
    m = SYSTEM.hodina(m).po
  }
  return { ...s, plavba: { ...s.plavba!, system: m } }
}
function sBitvou(s: StavTazeni, vyhra: boolean) {
  const m = s.plavba!.system!, c = m.uskupeni.find((u) => u.strana === 'souper')!, h = m.uskupeni.find((u) => u.id === 'h1')!
  const st = { id: 'b9', hrac: 'h1', souper: c.id, poloha: h.poloha, druh: 'souboj' as const, rychlost: 1, uhel: 'celne' as const, prekvapeny: null, teleso: null, miny: [] }
  s = { ...s, plavba: { ...s.plavba!, system: { ...m, stret: st } } }
  const b: StavBitvy = novaMise(SYSTEM.zadaniStretu(s.plavba!.system!, st))
  for (const q of b.svazy) if (q.strana === 'hrac') q.lode.fill(0, 0, Math.ceil(q.lode.length / 2))
  b.konec = { vitez: vyhra ? 'hrac' : 'souper', duvod: 'cile', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } }
  return { s, b }
}

describe('přelet v tažení', () => {
  it('nabízí se před misemi, které v příběhu jsou, a jen jednou', () => {
    for (const id of Object.keys(PRELETY)) {
      expect(PRIBEH.mise.some((m) => m.id === id)).toBe(true)
      expect(cekaPrelet(pred(id), id)).toBe(true)
      expect(cekaPrelet(stabProplavi(pred(id), id).stav, id)).toBe(false)
    }
    expect(cekaPrelet(nove(), 'zvoneni')).toBe(false)
  })

  it('přímý let k Majáku stojí 6 až 10 tahů, nebo do té doby přijde jediný střet', () => {
    for (const id of Object.keys(PRELETY)) {
      const s = leti(zacniPrelet(pred(id), id)), m = s.plavba!.system!
      expect(m.uskupeni.filter((u) => u.strana === 'souper').length).toBeLessThanOrEqual(1)
      if (!m.stret) { expect(m.konec?.vysledek).toBe('prosli'); expect(m.hodina).toBeGreaterThanOrEqual(6); expect(m.hodina).toBeLessThanOrEqual(10) }
    }
  })

  it('kdo nikam neletí, toho po lhůtě doženou a přelet skončí', () => {
    let s = zacniPrelet(pred('majak'), 'majak')
    const m = s.plavba!.system!
    s = { ...s, plavba: { ...s.plavba!, system: { ...m, hodina: m.lhuta } } }
    const v = konecPreletu(s)!
    expect(v.stav.moralka).toBeLessThan(0)
    expect(v.stav.plavba!.system).toBeNull()
  })

  it('bitva přelet ukončí, ztráty zůstanou ve flotile a náboje se nedoplní', () => {
    const { s, b } = sBitvou(zacniPrelet(pred('majak'), 'majak'), true)
    const v = bitvaPreletu(s, b)!
    expect(v.stav.plavba!.system).toBeNull()
    expect(lodi(v.stav)).toBeLessThan(lodi(s))
    // čluny se vrátí hned a jen jednou: ztráta je menší než v bitvě, ale není nulová
    const padlo = b.svazy.filter((x) => x.strana === 'hrac').reduce((a, x) => a + x.lode.filter((l) => l <= 0).length, 0)
    expect(lodi(s) - lodi(v.stav)).toBeLessThan(padlo)
    expect(v.repliky.some((r) => r.text.startsWith('Posbírali jsme čluny'))).toBe(true)
    expect(v.stav.flotila.filter((x) => x.vlajkova)).toHaveLength(1)
    expect(Object.keys(v.stav.priznaky).filter((k) => k.startsWith('_dalsi:'))).toEqual(['_dalsi:majak'])
  })

  it('dopad jde jen do mise, před kterou se letělo', () => {
    const s = stabProplavi(pred('majak'), 'majak').stav
    const z = R.zadani(s, s.flotila.map((x) => x.id))
    expect(dopadNaMisi(s, 'majak', z).hrac.every((x) => x.zasoba === 0.85)).toBe(true)
    expect(dopadNaMisi(s, 'tanker', z)).toBe(z)
    expect(dopadNaMisi(nove(), 'majak', z)).toBe(z)
  })

  it('uložená hra: rozehraná mapa přežije, staré uložení bez přeletu funguje', () => {
    const s = zacniPrelet(pred('kanon'), 'kanon')
    const z = zkontroluj(JSON.parse(JSON.stringify(s)))!
    expect(z.plavba).toEqual(s.plavba)
    expect(SYSTEM.hodina(z.plavba!.system!).po.hodina).toBe(1)
    expect(zkontroluj(JSON.parse(JSON.stringify(nove())))!.plavba).toBeUndefined()
    expect(zkontroluj({ ...s, plavba: { mise: 'kanon', system: { verze: 1 } } })!.plavba!.system).toBeNull()
  })
})

describe('přelet v průběhu tažení', () => {
  function hra(ulozene: StavTazeni) {
    let s = { faze: 'menu', tazeni: null, ulozene, rozhovor: null, vybrane: [], zprava: null, bitva: null } as unknown as HraStav
    let mapa: Parameters<NonNullable<Propojeni['mapaPreletu']>>[0] = null
    const bitvy: boolean[] = []
    const k = vytvorKampan(PRIBEH, R, {
      stav: () => s, zmen: (n) => { s = { ...s, ...n } }, zahraj: async (_z, r) => { bitvy.push(!!r) }, zaber() {}, uloz() {}, klik() {}, zvukFaze() {},
      mapaPreletu(v) { mapa = v; if (v) s = { ...s, faze: 'plavba', rozhovor: null } },
    })
    return { k, a: k.akce, bitvy, get s() { return s }, get mapa() { return mapa } }
  }
  const naPrelet = (h: ReturnType<typeof hra>) => { h.a.pokracovat(); h.a.naBrifink() }

  it('Štáb to proplaví a jde se rovnou k misi', () => {
    const h = hra(pred('majak'))
    naPrelet(h)
    expect(h.s.rozhovor?.volby.map((v) => v.id)).toEqual(['sami', 'stab'])
    h.a.rozhodni('stab'); h.a.dal()
    for (let i = 0; i < 6 && h.s.faze === 'rozhovor' && !h.s.rozhovor?.rozhodnuti; i++) h.a.dal()
    expect(['brifink', 'rozhovor']).toContain(h.s.faze)
    expect(h.s.tazeni!.plavba!.system).toBeNull()
  })

  it('mapa, odchod do menu, návrat, střet a rozestavení', () => {
    const h = hra(pred('majak'))
    naPrelet(h); h.a.rozhodni('sami')
    expect(h.s.faze).toBe('plavba')
    h.mapa!.prehrano(SYSTEM.hodina(h.mapa!.system))
    expect(h.s.tazeni!.plavba!.system!.hodina).toBe(1)
    h.k.odejit()
    const g = hra(h.s.tazeni!)
    naPrelet(g); g.a.rozhodni('sami')
    expect(g.mapa!.system.hodina).toBe(1)
    const { s } = sBitvou(g.s.tazeni!, true), m = s.plavba!.system!
    g.mapa!.uloz(m); g.mapa!.doBoje(m.stret!)
    expect(g.s.rozhovor?.volby.map((v) => v.id)).toEqual(['rozestavit', 'boj', 'zpet'])
    g.a.rozhodni('rozestavit')
    expect(g.bitvy).toEqual([true])
    const b = sBitvou(g.s.tazeni!, true)
    b.b.mise = novaMise(SYSTEM.zadaniStretu(m, m.stret!)).mise
    g.k.poBitve(b.b)
    expect(g.s.faze).toBe('rozhovor')
    expect(g.s.tazeni!.plavba!.system).toBeNull()
    expect(g.s.tazeni!.historie).toHaveLength(0)
  })
})
