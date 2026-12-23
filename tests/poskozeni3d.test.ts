/**
 * 3D lodě — poškození na modelu, události kamery, rozhodující okamžik, jizvy
 * a loď do hangáru. Čisté moduly bez three.js.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SHIP_CLASSES } from '../src/data/defs'
import { SCENARIOS } from '../src/data/missions'
import { buildSkirmish } from '../src/data/skirmish'
import { effectiveTubes } from '../src/sim/damage'
import { sim } from '../src/sim/engine'
import type { ShipState, SimEvent, SimState, Subsystems } from '../src/sim/types'
import { jizvyLodi, ulozJizvy } from '../src/ui/bojkamera/jizvy'
import { lodMise, stavZeScenare, stranaTridy } from '../src/ui/bojkamera/lodMise'
import { titulekUdalosti } from '../src/ui/bojkamera/popis'
import { BEZ_POSKOZENI, horsi, jePoskozena, poskozeniZeStavu } from '../src/ui/bojkamera/poskozeni'
import {
  hlasiKapitulaci, MODELY, podlePrednosti, Rezie, ROZESTUP_MS, ROZESTUP_UDALOSTI_MS, zarStrany,
} from '../src/ui/bojkamera/pravidla'
import { MAX_RAN_TELEFON, rozmistiKratery, zivaMista, type MistaLodi } from '../src/ui/bojkamera/rany'
import { sila, silnejsi, type Kandidat } from '../src/ui/bojkamera/rozhodujici'
import { portret, type VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { SberacUdalosti, type UdalostLodi } from '../src/ui/bojkamera/udalosti'
import { setLang } from '../src/ui/i18n'

const CELE: Subsystems = {
  impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1, tubesStbd: 1,
  energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1,
}
const stav = (o: Partial<Subsystems> = {}, trup = 1) =>
  poskozeniZeStavu({ classId: 'ca-bastion', hull: 300 * trup, subsystems: { ...CELE, ...o } })
const MISTA: MistaLodi = {
  sachtyL: Array.from({ length: 8 }, (_, i) => [6 - i * 1.7, 0, -3] as const),
  sachtyP: Array.from({ length: 8 }, (_, i) => [6 - i * 1.7, 0, 3] as const),
  uzly: Array.from({ length: 32 }, (_, i) => [i < 16 ? 10 : -10, Math.sin(i), Math.cos(i)] as const),
  polodelka: 15, polosirka: 4.6,
}
const souboj = (): SimState => {
  const s = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: 1_500_000, seed: 7 }))
  s.events = []
  return s
}
const uda = (o: Partial<SimEvent>): SimEvent => ({ t: 0, kind: 'message', text: '', ...o })

describe('poskozeniZeStavu', () => {
  it('celá loď nemá nic, zničená všechno', () => {
    expect(stav()).toEqual(BEZ_POSKOZENI)
    expect(jePoskozena(stav())).toBe(false)
    const nic = Object.fromEntries(Object.keys(CELE).map(k => [k, 0])) as unknown as Subsystems
    expect(stav(nic, 0)).toEqual({
      trup: 0, uzlyPrid: 0, uzlyZad: 0, sachtyL: 0, sachtyP: 0, energieL: 0, energieP: 0,
      bokL: 1, bokP: 1, okna: 0, klin: 0,
    })
  })

  it('každý prstenec zvlášť a klín podle obou', () => {
    expect(stav({ impellerAft: 0.35 })).toMatchObject({ uzlyPrid: 1, uzlyZad: 0.35, klin: 0.675 })
    expect(stav({ impellerFwd: 0 })).toMatchObject({ uzlyPrid: 0, uzlyZad: 1, klin: 0.5 })
    expect(poskozeniZeStavu({ classId: 'ca-bastion', hull: 300, subsystems: CELE, wedgeOn: false }).klin).toBe(0)
  })

  it('škody jsou na boku, který je schytal; ztracený trup jde za nimi', () => {
    const l = stav({ sidewallPort: 0.2, tubesPort: 0.5 }, 0.7)
    expect(l.bokL).toBeGreaterThan(0.4)
    expect(l.bokP).toBe(0)
    const p = stav({ sidewallStbd: 0.2, tubesStbd: 0.5 }, 0.7)
    expect([p.bokL, p.bokP]).toEqual([l.bokP, l.bokL])
    // bez vodítka se trup rozdělí napůl
    expect(stav({}, 0.6).bokL).toBeCloseTo(stav({}, 0.6).bokP)
  })

  it('okna drží do 60 % trupu, pak tmavnou až do konce', () => {
    expect(stav({}, 0.65).okna).toBe(1)
    expect(stav({}, 0.35).okna).toBeGreaterThan(0.3)
    expect(stav({}, 0.35).okna).toBeLessThan(0.7)
    expect(stav({}, 0.05).okna).toBe(0)
  })

  it('nesmyslná čísla nevyjdou z rozsahu', () => {
    const x = stav({ impellerFwd: NaN, sidewallPort: -3, tubesPort: 7 }, -0.2)
    for (const v of Object.values(x)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1) }
  })

  it('horší ze dvou stavů bere maximum škod', () => {
    expect(horsi(stav({ impellerAft: 0.4 }), stav({ sidewallPort: 0 })))
      .toMatchObject({ uzlyZad: 0.4, bokL: stav({ sidewallPort: 0 }).bokL, trup: 1 })
  })
})

describe('rozmístění ran', () => {
  it('živých šachet je tolik, kolik jich opravdu střílí', () => {
    for (const p of [0, 0.12, 0.49, 0.5, 0.88, 1]) {
      const s = { classId: 'ca-bastion', subsystems: { ...CELE, tubesPort: p, tubesStbd: 0 } } as ShipState
      expect(zivaMista(8, p, 5).filter(Boolean)).toHaveLength(effectiveTubes(s))
    }
  })

  it('další ztráta jen ubírá, nic neobživne', () => {
    let minule = zivaMista(16, 1, 9)
    for (let p = 1; p >= 0; p -= 0.1) {
      const ted = zivaMista(16, p, 9)
      ted.forEach((z, i) => { if (z) expect(minule[i]).toBe(true) })
      minule = ted
    }
  })

  it('celá loď je bez ran; díry leží na správném boku a přibývají na svých místech', () => {
    expect(rozmistiKratery(stav(), MISTA, 3)).toEqual([])
    const malo = rozmistiKratery(stav({ sidewallPort: 0.3 }, 0.85), MISTA, 3).filter(r => r.druh === 'dira')
    const vic = rozmistiKratery(stav({ sidewallPort: 0, tubesPort: 0.2 }, 0.4), MISTA, 3).filter(r => r.druh === 'dira')
    expect(malo.length).toBeGreaterThan(0)
    expect(vic.length).toBeGreaterThan(malo.length)
    for (const r of [...malo, ...vic]) expect(r.p[2]).toBeLessThan(0) // levobok = −z
    for (const r of malo) expect(vic.some(v => v.p[0] === r.p[0] && v.p[1] === r.p[1])).toBe(true)
  })

  it('mrtvá šachta je ožehlá, zhaslý prstenec spálený, zacelené stopy jsou záplaty', () => {
    const r = rozmistiKratery(stav({ tubesStbd: 0.5, impellerAft: 0.2 }), MISTA, 3)
    expect(r.filter(x => x.druh === 'ozeh' && x.p[2] === 3)).toHaveLength(4)
    expect(r.some(x => x.druh === 'ozeh' && x.p[0] === -10)).toBe(true)
    const j = rozmistiKratery(stav({ tubesStbd: 0.5 }, 0.6), MISTA, 3, true)
    expect(j.length).toBeGreaterThan(0)
    expect(j.every(x => x.druh === 'zaplata')).toBe(true)
  })

  it('počet ran drží strop i u vraku', () => {
    const vrak = stav({ sidewallPort: 0, sidewallStbd: 0, tubesPort: 0, tubesStbd: 0, impellerFwd: 0, impellerAft: 0 }, 0.05)
    expect(rozmistiKratery(vrak, MISTA, 1, false, MAX_RAN_TELEFON)).toHaveLength(MAX_RAN_TELEFON)
  })
})

describe('události kamery', () => {
  const zasah = (s: SimState, cil: number, salvoId = 4): SimEvent[] => [
    uda({ kind: 'launch', shipId: s.ships[0].id, count: 8, salvoId }),
    uda({ kind: 'missileHit', shipId: cil, salvoId }), uda({ kind: 'missileHit', shipId: cil, salvoId }),
  ]

  it('zničení nese, kdo loď dorazil, kolik raket prošlo a stav před ranou', () => {
    const s = souboj()
    const oni = s.ships[1]
    const sb = new SberacUdalosti()
    sb.zpracuj([], s)
    oni.hull = -5
    oni.destroyed = true
    const [u, ...dal] = sb.zpracuj([...zasah(s, oni.id), uda({ kind: 'shipDestroyed', shipId: oni.id })], s)
    expect(dal).toEqual([])
    expect(u).toMatchObject({ druh: 'zniceni', raket: 8, zasahu: 2, pred: { trup: 1 } })
    expect([u.lod.id, u.kdo?.id]).toEqual([oni.id, s.ships[0].id])
    expect(u.lod.poskozeni?.trup).toBe(0)
  })

  it('po energetickém zásahu se střelec nehádá', () => {
    const s = souboj()
    const oni = s.ships[1]
    oni.destroyed = true
    const [u] = new SberacUdalosti().zpracuj([
      ...zasah(s, oni.id), uda({ kind: 'energyHit', shipId: oni.id }), uda({ kind: 'shipDestroyed', shipId: oni.id }),
    ], s)
    expect(u).toMatchObject({ kdo: null, smer: null, raket: 0 })
  })

  it('kapitulace se ohlásí jednou; loď vzdaná už v uložené hře není novinka', () => {
    const s = souboj()
    const sb = new SberacUdalosti()
    sb.zpracuj([], s)
    s.ships[1].surrendered = true
    expect(sb.zpracuj([], s).map(u => u.druh)).toEqual(['kapitulace'])
    expect(sb.zpracuj([], s)).toEqual([])
    expect(new SberacUdalosti().zpracuj([], s)).toEqual([])
  })

  it('těžký zásah: velká ztráta v krátkém okně ano, pomalé kapání ne', () => {
    const s = souboj()
    const my = s.ships[0]
    const sb = new SberacUdalosti()
    sb.zpracuj([], s)
    my.hull -= 30
    expect(sb.zpracuj([], s)).toEqual([])
    my.hull -= 30
    s.t += 5
    expect(sb.zpracuj([], s).map(u => [u.druh, u.pred.trup])).toEqual([['tezkyZasah', 1]])
    for (let i = 0; i < 6; i++) {
      s.t += 60
      my.hull -= 20
      expect(sb.zpracuj([], s)).toEqual([])
    }
  })

  const udalost = (druh: UdalostLodi['druh'], o: Partial<UdalostLodi> = {}): UdalostLodi => {
    const s = souboj()
    return {
      druh, lod: portret(s.ships[1]), kdo: portret(s.ships[0]), smer: 0, raket: 8, zasahu: 2, pred: { ...BEZ_POSKOZENI }, ...o,
    }
  }

  it('zničení a kapitulace jdou před těžkým zásahem a drží rozestup', () => {
    const u = [udalost('tezkyZasah'), udalost('kapitulace'), udalost('zniceni')]
    expect(podlePrednosti(u).map(x => x.druh)).toEqual(['zniceni', 'kapitulace', 'tezkyZasah'])
    const r = new Rezie()
    expect(r.zvazUdalost(u[2], 1, 0)).toBe('zniceni')
    r.spusteno('zniceni', 0)
    expect(r.zvazUdalost(u[1], 1, ROZESTUP_MS - 1)).toBeNull()
    expect(r.zvazUdalost(u[1], 1, ROZESTUP_MS)).toBe('kapitulace')
    expect(r.zvazUdalost(u[2], 1, ROZESTUP_UDALOSTI_MS - 1)).toBeNull()
    expect(r.zvazUdalost(u[2], 1, ROZESTUP_UDALOSTI_MS)).toBe('zniceni')
  })

  it('cizí souboj, třída bez modelu a zásah jiné než vlastní lodi záběr nemají', () => {
    const r = new Rezie()
    const cizi = udalost('zniceni')
    expect(r.zvazUdalost({ ...cizi, kdo: { ...cizi.lod } }, 1, 0)).toBeNull()
    expect(r.zvazUdalost({ ...cizi, lod: { ...cizi.lod, trida: 'probe' } }, 1, 0)).toBeNull()
    const nase = udalost('tezkyZasah', { lod: { ...cizi.kdo!, id: 1 }, kdo: cizi.lod })
    expect(r.zvazUdalost(nase, 1, 0)).toBe('tezkyZasah')
    expect(r.zvazUdalost(nase, 2, 0)).toBeNull()
    expect(r.zvazUdalost(cizi, null, 0)).toBeNull()
  })

  it('kapitulace si vlastní hlášení neutne, cizí zprávu respektuje', () => {
    const k = udalost('kapitulace')
    expect(hlasiKapitulaci(uda({ kind: 'comm', shipId: k.lod.id }), [k])).toBe(true)
    expect(hlasiKapitulaci(uda({ kind: 'comm', shipId: 99 }), [k])).toBe(false)
    expect(hlasiKapitulaci(uda({ kind: 'comm', shipId: k.lod.id }), [udalost('zniceni')])).toBe(false)
  })

  it('titulky událostí', () => {
    setLang('cs')
    expect(titulekUdalosti(udalost('zniceni')).obrana).toBe('8 raket · prošly 2')
    expect(titulekUdalosti(udalost('zniceni', { kdo: null, zasahu: 0 }))).toMatchObject({ obrana: '' })
    expect(titulekUdalosti(udalost('kapitulace')).obrana).toBe('trup 100 %')
  })

  describe('rozhodující okamžik', () => {
    const salva = (zasahu: number, trida = 'ca-burgos'): Kandidat => {
      const u = udalost('zniceni')
      return {
        typ: 'salva',
        salva: {
          salvoId: 1, strelec: u.kdo!, cil: { ...u.lod, trida }, smer: 0, prilet: 0, dalka: 1, bok: 'levobok', raket: 8,
          osudy: Array.from({ length: 8 }, (_, i) => (i < zasahu ? 'zasah' : 'cm')), znicen: false,
        } as VysledekSalvy,
      }
    }
    const zn = (o: Partial<UdalostLodi> = {}): Kandidat => ({ typ: 'udalost', udalost: udalost('zniceni', o) })

    it('zničení přebije kapitulaci i salvu, větší loď menší', () => {
      const poradi = [salva(1), salva(8), { typ: 'udalost', udalost: udalost('kapitulace') } as Kandidat, zn()]
      const s = poradi.map(sila)
      expect([...s].sort((a, b) => a - b)).toEqual(s)
      const dn = zn({ lod: { ...udalost('zniceni').lod, trida: 'dn-ural' } })
      expect(sila(dn)).toBeGreaterThan(sila(zn()))
    })
    it('salva bez zásahu, neznámá třída a těžký zásah kandidáta nedají', () => {
      expect(silnejsi(null, salva(0))).toBeNull()
      expect(silnejsi(null, salva(3, 'probe'))).toBeNull()
      expect(silnejsi(null, { typ: 'udalost', udalost: udalost('tezkyZasah') })).toBeNull()
    })
    it('slabší okamžik silnějšího nepřepíše', () => {
      const z = zn()
      expect(silnejsi(z, salva(8))).toBe(z)
      expect(silnejsi(salva(8), z)).toBe(z)
    })
  })

  it('sběr událostí simulaci nemění', () => {
    const jed = (sbirat: boolean): string => {
      const s = souboj()
      const sb = new SberacUdalosti()
      for (let i = 0; i < 400; i++) { sim.tick(s, 0.5); if (sbirat) sb.zpracuj(s.events, s); s.events = [] }
      return JSON.stringify(s)
    }
    expect(jed(true)).toBe(jed(false))
  })
})

describe('strany a hangár', () => {
  it('barva světel jde ze strany: pirát na avalonském Vichru svítí nepřátelsky', () => {
    const s = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: 1e6, seed: 1 }))
    const pirat = { ...s.ships[1], classId: 'dd-vichr' }
    expect(zarStrany(portret(pirat).strana)).toBe('imperium')
    expect([zarStrany('player'), zarStrany('neutral')]).toEqual(['avalon', 'civil'])
  })

  it('každá mise má loď do hangáru s modelem a scénář se tím nemění', () => {
    for (const [id, sc] of Object.entries(SCENARIOS)) {
      const pred = JSON.stringify(sc)
      const l = lodMise(sc)
      expect(l, id).not.toBeNull()
      expect(MODELY[l!.classId], id).toBeDefined()
      poskozeniZeStavu(stavZeScenare(l!))
      expect(JSON.stringify(sc)).toBe(pred)
    }
  })

  it('mise 6: Bastion v hangáru je tak rozbitý, jak do mise vstupuje', () => {
    const l = lodMise(SCENARIOS.mission06)!
    const p = poskozeniZeStavu(stavZeScenare(l))
    expect(l.name).toBe('ANS Bastion')
    expect(p).toMatchObject({ trup: 0.6, uzlyPrid: 1, uzlyZad: 0.35, sachtyL: 0.5, sachtyP: 1 })
    const s = sim.create(SCENARIOS.mission06).ships.find(x => x.name === l.name)!
    expect(poskozeniZeStavu(s)).toEqual(p)
  })

  it('strana třídy na kartě', () => {
    expect(['dn-vladar', 'dn-ural', 'cl-korzar', 'merch-freighter', 'merch-qship', 'station-zeta'].map(stranaTridy))
      .toEqual(['player', 'enemy', 'enemy', 'neutral', 'enemy', 'neutral'])
  })
})

describe('jizvy', () => {
  const pamet = new Map<string, string>()
  beforeEach(() => {
    pamet.clear()
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => pamet.get(k) ?? null, setItem: (k: string, v: string) => { pamet.set(k, v) } } })
  })
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage })

  const poMisi = (o: Partial<ShipState> = {}): SimState => {
    const s = souboj()
    Object.assign(s.ships[0], { name: 'ANS Bastion', hull: 120 }, o)
    s.ships[0].subsystems.sidewallPort = 0.2
    return s
  }

  it('přeživší vlastní loď si stopy odnese, nepřítel ne', () => {
    const s = poMisi()
    s.ships[1].hull = 10
    ulozJizvy(s)
    expect(jizvyLodi('ANS Bastion', 'ca-bastion')).toMatchObject({ trup: 0.4 })
    expect(jizvyLodi(s.ships[1].name, 'ca-burgos')).toBeNull()
    expect(jizvyLodi('ANS Bastion', 'bc-praporec')).toBeNull()
  })
  it('čistá mise jizvy smaže, zničená loď je nemá', () => {
    ulozJizvy(poMisi())
    ulozJizvy(poMisi({ destroyed: true, hull: -1 }))
    expect(jizvyLodi('ANS Bastion', 'ca-bastion')).toBeNull()
    ulozJizvy(poMisi())
    const cista = souboj()
    cista.ships[0].name = 'ANS Bastion'
    ulozJizvy(cista)
    expect(jizvyLodi('ANS Bastion', 'ca-bastion')).toBeNull()
  })
  it('poškozené úložiště nevadí', () => {
    for (const x of ['{', 'null', '[]', '{"ANS Bastion":{"trida":"ca-bastion","stav":{"trup":"x"}}}', '{"ANS Bastion":5}']) {
      pamet.set('wob-jizvy', x)
      expect(jizvyLodi('ANS Bastion', 'ca-bastion')).toBeNull()
    }
    delete (globalThis as { localStorage?: unknown }).localStorage
    expect(() => { ulozJizvy(poMisi()) }).not.toThrow()
  })
  it('bojové hodnoty zůstávají: ukládá se jen obrázek', () => {
    const s = poMisi()
    const pred = JSON.stringify(s)
    ulozJizvy(s)
    expect(JSON.stringify(s)).toBe(pred)
    expect(SHIP_CLASSES['ca-bastion'].hullPoints).toBe(300)
  })
})
