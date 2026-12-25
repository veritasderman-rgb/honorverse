/**
 * 3D mapa bitvy: projekce, výška kurzu a rozkazy. Bez DOM.
 * Spouštět: npx vitest run tests/plot3d.test.ts
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildSkirmish } from '../src/data/skirmish'
import { sim } from '../src/sim/engine'
import { ROOF_HALF_ANGLE, SIM_DT } from '../src/sim/constants'
import { roofBlocks } from '../src/sim/defense'
import { add, scale, sub, zOf } from '../src/sim/vec'
import type { Order, ShipState, SimState, Vec2 } from '../src/sim/types'
import type { HudView } from '../src/ui/panels'
import type { SimBridge } from '../src/worker/bridge'
import type { TacticalPlot } from '../src/ui/plot'
import { UIController } from '../src/ui/input'
import { setLang } from '../src/ui/i18n'
import {
  dojed, kamera, naRovinu, natoc, NAKLON_MAX, posunStredu, promitni, SHORA, SIKMO, smerObrazu, usecka,
  vyskaNaRadku, zUlozeneho, type Pohled,
} from '../src/ui/plot3d/kamera'
import {
  dobaNaletu, fmtVyska, nabizetVysku, naletKm, naPosuvnik, obal, obvodKuzele, osyPaluby, rozkazyVysky, vyskaVeHre, zPosuvniku,
} from '../src/ui/plot3d/vyska'
import { Popisky, PREDNOST } from '../src/ui/plot3d/popisky'
import { wheelVyska } from '../src/ui/mobileWheel'

const W = 1280, H = 720
const stred = { x: 3.1e6, y: -4.7e6, z: 6e5 }
const POHLEDY: Pohled[] = [SIKMO, { yaw: 2.5, naklon: 0.4 }, { yaw: -1.2, naklon: NAKLON_MAX }, { yaw: 0.8, naklon: 0 }]

describe('kamera mapy', () => {
  it('pohled shora = dřívější plochá mapa na chlup', () => {
    const km = 20_000, k = kamera(stred, km, SHORA, W, H)
    for (const p of [{ x: 0, y: 0 }, { x: 5.55e6, y: 1.23e6 }, { x: -9e7, y: 3e6, z: 2e6 }]) {
      const q = promitni(k, p)
      expect(q.x).toBe(W / 2 + (p.x - stred.x) / km)
      expect(q.y).toBe(H / 2 - (p.y - stred.y) / km)
    }
    expect(naRovinu(k, 100, 650)).toEqual({ x: stred.x + (100 - W / 2) * km, y: stred.y - (650 - H / 2) * km })
    expect(posunStredu(k, 30, -12)).toEqual({ x: -30 * km, y: -12 * km })
  })

  it('obrazovka → rovina → obrazovka sedí v každém pohledu i výšce', () => {
    for (const p of POHLEDY) {
      const k = kamera(stred, 9_000, p, W, H)
      for (const z of [0, 6e5, -1.5e6]) {
        for (const [sx, sy] of [[640, 420], [200, 600], [1100, 500]]) {
          const b = naRovinu(k, sx, sy, z)
          expect(zOf(b)).toBe(z)
          const q = promitni(k, b)
          if (q.m === 0) continue
          expect(q.x).toBeCloseTo(sx, 3)
          expect(q.y).toBeCloseTo(sy, 3)
        }
      }
    }
  })

  it('v rovině se do bodu výška nezapisuje', () => {
    expect(naRovinu(kamera({ x: 0, y: 0 }, 9_000, SIKMO, W, H), 700, 400)).not.toHaveProperty('z')
  })

  it('paprsek nad obzor vrátí vzdálený, ale konečný bod', () => {
    const b = naRovinu(kamera({ x: 0, y: 0 }, 20_000, { yaw: 0, naklon: NAKLON_MAX }, W, H), 640, 1)
    expect(Number.isFinite(b.x + b.y)).toBe(true)
    expect(b.y).toBeGreaterThan(0)
  })

  it('tažení najde výšku, jejíž konec je pod kurzorem', () => {
    const k = kamera(stred, 9_000, SIKMO, W, H)
    const bod = naRovinu(k, 700, 430)
    for (const sy of [430, 300, 520]) {
      const z = vyskaNaRadku(k, bod, sy)
      expect(promitni(k, { ...bod, z }).y).toBeCloseTo(sy, 3)
    }
    expect(vyskaNaRadku(k, bod, 300)).toBeGreaterThan(1e5)
    expect(vyskaNaRadku(k, bod, 520)).toBeLessThan(-1e5)
  })

  it('úsečka za kameru se ořízne, celá za kamerou zmizí', () => {
    const k = kamera({ x: 0, y: 0 }, 1_000, SIKMO, W, H)
    const za = scale({ x: k.kHraci[0], y: k.kHraci[1], z: k.kHraci[2] }, 5 / k.k)
    expect(promitni(k, za).m).toBe(0)
    const u = usecka(k, { x: 0, y: 0 }, za)!
    expect(u[0].x).toBeCloseTo(W / 2)
    expect(u.every(p => p.m > 0 && Number.isFinite(p.x))).toBe(true)
    expect(usecka(k, za, scale(za, 2))).toBeNull()
  })

  it('směr na obrazovce odpovídá promítnutí a náklon zůstává v mezích', () => {
    expect(smerObrazu(kamera(stred, 1, SHORA, W, H), { x: 3, y: 4, z: 9 })).toEqual({ x: 3, y: 4 })
    expect(natoc(SHORA, 0, 500).naklon).toBe(0)
    expect(natoc(SHORA, 0, -5000).naklon).toBe(NAKLON_MAX)
  })

  it('pohled dojede přesně na cíl a podezřelé uložené hodnoty se zahodí', () => {
    let p: Pohled = SIKMO, jede = true
    for (let i = 0; i < 200 && jede; i++) ({ p, jede } = dojed(p, SHORA, 0.016))
    expect(p).toEqual(SHORA)
    expect(zUlozeneho('{"yaw":1,"naklon":0.5}')).toEqual({ yaw: 1, naklon: 0.5 })
    for (const s of [null, 'x', '{}', '{"yaw":1,"naklon":9}', '{"yaw":null,"naklon":0}']) expect(zUlozeneho(s)).toEqual(SHORA)
  })
})

const bitva = (cil: Vec2 = { x: 3e6, y: 0 }): SimState => {
  const s = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: 3e6, seed: 7 }))
  const [a, b] = s.ships
  Object.assign(a, { pos: { x: 0, y: 0 }, vel: { x: 500, y: 0 }, heading: 0 })
  Object.assign(b, { pos: cil, vel: { x: 0, y: 0 }, doctrine: 'buoy' })
  return s
}

describe('výška v popiscích', () => {
  beforeAll(() => setLang('cs'))
  it('šipka, jednotky a krátký tvar', () => {
    expect(fmtVyska(1_240_000)).toBe('▲ 1,2 M km')
    expect(fmtVyska(-40_000)).toMatch(/^▼ 40 /)
    expect(fmtVyska(-800_000, true)).toBe('▼0,8M')
    expect(fmtVyska(500)).toBe('0 km')
  })
  it('posuvník: nula je rovina, tam a zpět drží', () => {
    expect(zPosuvniku(0)).toBe(0)
    expect(Object.is(zPosuvniku(-1), -0)).toBe(false)
    for (const v of [-100, -40, 25, 80]) expect(Math.abs(naPosuvnik(zPosuvniku(v)) - v)).toBeLessThanOrEqual(1)
  })
  it('první mise výšku nenabízejí, dokud ji nepřinese bitva', () => {
    const s = bitva()
    expect(vyskaVeHre(s)).toBe(false)
    expect(nabizetVysku(s)).toBe(true)
    s.scenarioId = 'mission02'
    expect(nabizetVysku(s)).toBe(false)
    s.ships[0].pos = { x: 0, y: 0, z: 2e5 }
    expect(nabizetVysku(s)).toBe(true)
  })
})

describe('kužel klínu', () => {
  it('nakreslený okraj je přesně hranice, za kterou palba končí v klínu', () => {
    const l = bitva().ships[0]
    for (const pitch of [0, 0.6]) {
      if (pitch) l.pitch = pitch
      const osy = osyPaluby(l.heading, pitch)
      for (const strana of [1, -1]) {
        for (const p of obvodKuzele(l.pos, osy, ROOF_HALF_ANGLE, 1e6 * strana, 12)) {
          const osa = add(l.pos, scale(osy.osa, 1e6 * strana * Math.cos(ROOF_HALF_ANGLE)))
          expect(roofBlocks({ ships: [] }, l, add(osa, scale(sub(p, osa), 0.98)))).toBe(true)
          expect(roofBlocks({ ships: [] }, l, add(osa, scale(sub(p, osa), 1.02)))).toBe(false)
        }
      }
    }
  })
  it('obal obkrouží body', () => {
    const o = obal([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }, { x: 2, y: 2 }])
    expect(o).toHaveLength(4)
  })
})

describe('rychlé rozkazy k výšce', () => {
  const lod = (z: number, dalsi: Partial<ShipState> = {}): [SimState, ShipState] => {
    const s = bitva({ x: 9e7, y: 0 })
    Object.assign(s.ships[0], { pos: z ? { x: 0, y: 0, z } : { x: 0, y: 0 } }, dalsi)
    return [s, s.ships[0]]
  }

  it('nálet shora a zdola je intercept s dz', () => {
    const [, l] = lod(0)
    expect(rozkazyVysky('dzShora', l, 9, { x: 1, y: 1 })).toEqual([{ kind: 'intercept', shipId: l.id, targetId: 9, dz: 1e6 }])
    expect(rozkazyVysky('dzZdola', l, 9, { x: 1, y: 1 })).toEqual([{ kind: 'intercept', shipId: l.id, targetId: 9, dz: -1e6 }])
    expect(rozkazyVysky('dzShora', l, null, null)).toEqual([])
  })

  it('převýšení náletu roste se vzdáleností, od 1 do 4 milionů km', () => {
    const od = { x: 0, y: 0 }
    expect(naletKm(od, { x: 5e5, y: 0 })).toBe(1e6)
    expect(naletKm(od, { x: 3e6, y: 4e6, z: 9e5 })).toBe(2_660_000)
    expect(naletKm(od, { x: 5e7, y: 0 })).toBe(4e6)
  })

  it('odhad náletu: kdo už nahoře je, má hotovo; odhad nemění loď', () => {
    const [s, l] = lod(0)
    const c = s.ships[1]
    c.pos = { x: 4e6, y: 0 }
    const pred = JSON.stringify(l)
    const t = dobaNaletu(s, l, c, 2e6)
    expect(t === null || t > 60).toBe(true)
    expect(JSON.stringify(l)).toBe(pred)
    l.pos = { x: 0, y: 0, z: 2e6 }
    expect(dobaNaletu(s, l, c, 2e6)).toBe(0)
  })

  it('kdo už ve výšce je, nedostane nic', () => {
    const [, l] = lod(0)
    expect(rozkazyVysky('dzRovina', l, null, null)).toEqual([])
    expect(rozkazyVysky('dzSrovnat', l, 9, { x: 5e6, y: 0 })).toEqual([])
    expect(rozkazyVysky('dzSrovnat', l, 9, { x: 5e6, y: 0, z: 400 })).toEqual([])
  })

  it('návrat do roviny končí v rovině, bez z v rozkazu, a drží původní cíl kurzu', () => {
    const [, l] = lod(8e5, { nav: { kind: 'course', dest: { x: 4e7, y: 1e6, z: 8e5 }, arriveAtRest: false } })
    const r = rozkazyVysky('dzRovina', l, null, null) as Extract<Order, { kind: 'setCourse' }>[]
    expect(r[0].append).toBeUndefined()
    expect(r.slice(1).every(o => o.append === true)).toBe(true)
    expect(r[r.length - 1].dest).toEqual({ x: 4e7, y: 1e6 })
  })

  it('simulace: loď do výšky doletí a nepřestřelí ji', () => {
    for (const [z, cil, vz, heading] of [[1e6, 0, 0, 0], [-6e5, 0, 200, 1.5], [0, 9e5, 0, 0], [3e5, 0, 500, -1]]) {
      const [s, l] = lod(z, { heading, vel: vz ? { x: 1500, y: 100, z: vz } : { x: 1500, y: 100 } })
      const rozkazy = cil === 0 ? rozkazyVysky('dzRovina', l, null, null) : rozkazyVysky('dzSrovnat', l, 2, { x: 9e7, y: 0, z: cil })
      for (const o of rozkazy) sim.applyOrder(s, o)
      let nejvic = 0
      for (let i = 0; i < 7000; i++) {
        sim.tick(s, SIM_DT)
        // po dosažení výšky se od ní loď smí vzdálit jen o zlomek přeletu
        if (l.nav?.kind === 'course' && !l.nav.then?.length) nejvic = Math.max(nejvic, Math.abs(zOf(l.pos) - cil))
      }
      expect(l.nav).toMatchObject({ kind: 'course', then: [] })
      expect(nejvic).toBeLessThan(Math.abs(z - cil) * 0.12 + 60_000)
    }
  }, 30_000)

  it('kolo na telefonu: bez cíle jen rovina, a jen když je odkud', () => {
    const [, l] = lod(0)
    expect(wheelVyska(l, false).map(a => a.disabled)).toEqual([true, true, true, true])
    const [, m] = lod(5e5)
    expect(wheelVyska(m, true).map(a => a.disabled)).toEqual([false, false, false, false])
    expect(wheelVyska(null, true).every(a => a.disabled)).toBe(true)
  })
})

describe('rozkazy z ovládání', () => {
  const okno = globalThis as { window?: unknown }
  const pred = okno.window
  beforeAll(() => { okno.window = { addEventListener: () => { /* klávesy tu nejsou */ } } })
  afterAll(() => { okno.window = pred })

  const hra = (s: SimState): { c: UIController; plot: TacticalPlot; poslano: Order[]; kurz: unknown[] } => {
    const poslano: Order[] = [], kurz: unknown[] = []
    const plot = { setKurz: (...a: unknown[]) => { kurz.push(a) }, setSnapshot: () => {}, recenter: () => {} } as unknown as TacticalPlot
    const bridge = { sendOrder: (o: Order) => { poslano.push(o) }, setCompression: () => {} } as unknown as SimBridge
    const hud: HudView = { addEvents: () => {}, update: () => {} }
    const c = new UIController(bridge, plot, hud)
    c.handleSnapshot(s, 1)
    return { c, plot, poslano, kurz }
  }
  const rozkaz = (c: UIController, act: string): void => { c.handleAction({ kind: 'order', act }) }

  it('rovinná bitva posílá přesně totéž co dřív, bez z', () => {
    const { c, plot, poslano } = hra(bitva())
    rozkaz(c, 'course')
    plot.onPick!(null, { x: 5, y: 6 }, true, false)
    plot.onPick!(null, { x: 7, y: 8 }, false, false)
    expect(poslano).toEqual([
      { kind: 'setCourse', shipId: 1, dest: { x: 5, y: 6 }, arriveAtRest: false, append: false },
      { kind: 'setCourse', shipId: 1, dest: { x: 7, y: 8 }, arriveAtRest: false, append: true },
    ])
    expect(JSON.stringify(poslano)).not.toContain('"z"')
  })

  it('prostý klik drží výšku lodi, zadaná výška jde do rozkazu i do dalších bodů', () => {
    const s = bitva()
    s.ships[0].pos = { x: 0, y: 0, z: 3e5 }
    const { c, plot, poslano, kurz } = hra(s)
    rozkaz(c, 'course')
    plot.onPick!(null, { x: 5, y: 6, z: 3e5 }, false, false)
    expect(poslano.pop()).toMatchObject({ dest: { x: 5, y: 6, z: 3e5 } })
    rozkaz(c, 'course')
    plot.onPick!(null, { x: 5, y: 6, z: 9e5 }, true, true)
    expect(poslano.pop()).toMatchObject({ dest: { z: 9e5 }, append: false })
    expect(kurz[kurz.length - 1]).toEqual([true, 9e5])
    // výslovně zadaná rovina: z v rozkazu chybí, i když loď letí výš
    plot.onPick!(null, { x: 1, y: 2 }, false, true)
    expect(poslano.pop()).toMatchObject({ dest: { x: 1, y: 2 }, append: true })
  })

  it('nálet shora z panelu jde na vybraný cíl', () => {
    const s = bitva()
    s.contacts.player = [{
      shipId: 2, pos: { x: 3e6, y: 0 }, vel: { x: 0, y: 0 }, age: 0, idQuality: 2, classGuess: 'ca-burgos',
    } as SimState['contacts']['player'][number]]
    const { c, poslano } = hra(s)
    rozkaz(c, 'dzShora')
    expect(poslano).toHaveLength(0)
    c.handleAction({ kind: 'select', id: 2 })
    rozkaz(c, 'dzShora')
    expect(poslano).toEqual([{ kind: 'intercept', shipId: 1, targetId: 2, dz: naletKm({ x: 0, y: 0 }, { x: 3e6, y: 0 }) }])
  })
})

describe('popisky v náklonu', () => {
  const meze = { l: 0, t: 0, r: 400, b: 300 }
  const pridej = (p: Popisky, id: string, x: number, prednost: number, ...text: string[]): void =>
    p.pridej({ id, x, y: 150, r: 8, prednost }, ...text.map(t => ({ text: t, barva: '#fff' })))
  const kryje = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  const plochy = (p: Popisky, prekazky: { x: number; y: number; w: number; h: number }[] = []) =>
    p.rozmisti(meze, prekazky).map(u => ({
      id: u.p.id, n: u.radky.length, x: u.x, y: u.y, w: Math.max(...u.radky.map(q => q.text.length)) * 6, h: u.radky.length * 11.8,
    }))

  it('nepřekryjí se, nejdůležitější nechybí a přebytek se vynechá', () => {
    const p = new Popisky()
    for (let i = 0; i < 60; i++) pridej(p, `m${i}`, 180 + i % 40, PREDNOST.salva, '12 ▲0,8M')
    pridej(p, 'cil', 205, PREDNOST.cil, 'DD · 0 s', '▼ 900 tis. km')
    pridej(p, 'ja', 200, PREDNOST.lod, 'ANS Bastion [AKT]', '▲ 700 tis. km')
    const u = plochy(p)
    expect(u.map(x => x.id)).toEqual(expect.arrayContaining(['ja', 'cil']))
    expect(u.length).toBeLessThan(62)
    u.forEach((a, i) => u.slice(i + 1).forEach(b => expect(kryje(a, b), `${a.id} × ${b.id}`).toBe(false)))
  })

  it('nelezou přes posuvník ani mimo volnou plochu', () => {
    const p = new Popisky()
    pridej(p, 'ja', 200, PREDNOST.lod, 'ANS Bastion', '▲ 700 tis. km')
    pridej(p, 'venku', 500, PREDNOST.cil, 'mimo')
    const posuvnik = { x: 150, y: 160, w: 84, h: 130 }
    const u = plochy(p, [posuvnik])
    expect(u.map(x => x.id)).toEqual(['ja'])
    expect(kryje(u[0], posuvnik)).toBe(false)
  })
})
