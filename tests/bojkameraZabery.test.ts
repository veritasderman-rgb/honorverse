/**
 * Bojová kamera — energetická palba, plošiny, skok, velká bitva a zvukový plán.
 * Čisté moduly bez three.js a bez WebAudio.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { buildSkirmish } from '../src/data/skirmish'
import { SIM_DT } from '../src/sim/constants'
import { sim } from '../src/sim/engine'
import type { SimEvent, SimState } from '../src/sim/types'
import { DELKA, FLOTILA, PLOSINY_PREDEHRA, SKOK, ZNICENI } from '../src/ui/bojkamera/casovani'
import { SberacEnergie, strelecEnergie, type SalvaEnergie } from '../src/ui/bojkamera/energie'
import { jeVelka, sestava, SledovacFlotily, STROP_LODI, VELKA_SALVA, vyberLode } from '../src/ui/bojkamera/flotila'
import { titulekKandidata } from '../src/ui/bojkamera/popis'
import { BEZ_POSKOZENI } from '../src/ui/bojkamera/poskozeni'
import { Rezie, ROZESTUP_MIMORADNE_MS, ROZESTUP_MS, uzVidel, zapamatujVidene } from '../src/ui/bojkamera/pravidla'
import { sila, silnejsi, tridyKandidata, type Kandidat } from '../src/ui/bojkamera/rozhodujici'
import { portret, type VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { chystaSeSkok, skokNaKonci } from '../src/ui/bojkamera/skok'
import { SberacUdalosti } from '../src/ui/bojkamera/udalosti'
import { MAX_ZVUKU, uprav, zvukyZaberu } from '../src/ui/bojkamera/zvukPlan'
import { setLang } from '../src/ui/i18n'

const uda = (o: Partial<SimEvent>): SimEvent => ({ t: 0, kind: 'message', text: '', ...o })
const souboj = (km: number): SimState => {
  const s = sim.create(buildSkirmish({ player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: km, seed: 7 }))
  s.events = []
  return s
}
const lod = (id: number, trida: string, strana: 'player' | 'enemy') =>
  ({ id, trida, strana, jmeno: `L${id}`, kurz: 0, klin: true, odval: null })
const energie = (o: Partial<SalvaEnergie> = {}): SalvaEnergie => ({
  strelec: lod(1, 'ca-bastion', 'player'), cil: lod(2, 'ca-burgos', 'enemy'),
  smer: 0, dalka: 240_000, bok: 'levobok', zbrani: 4, znicen: false, cilPred: BEZ_POSKOZENI, ...o,
})
const salva = (o: Partial<VysledekSalvy> = {}): VysledekSalvy => ({
  salvoId: 5, strelec: lod(1, 'ca-bastion', 'player'), cil: lod(2, 'ca-burgos', 'enemy'),
  smer: 0, prilet: 0, dalka: 1e6, bok: 'levobok', raket: 3, osudy: ['cm', 'pdlc', 'zasah'], znicen: false, ...o,
})

describe('energetická palba', () => {
  it('skutečná salva ze simulace: střelec, počet zbraní a stav cíle před ranou', () => {
    const s = souboj(200_000)
    const [my, oni] = s.ships
    const sb = new SberacEnergie()
    sb.zpracuj([], s)
    sim.applyOrder(s, { kind: 'fireEnergy', shipId: my.id, targetId: oni.id })
    const u = s.events.filter(e => e.kind === 'energyHit')
    expect(u).toHaveLength(1)
    const [e] = sb.zpracuj(s.events, s)
    expect([e.strelec.id, e.cil.id, e.zbrani]).toEqual([my.id, oni.id, 4])
    expect(e.cilPred.trup).toBe(1)
    expect(e.cil.poskozeni!.trup).toBeLessThan(1)
    expect(e.dalka).toBeLessThan(500_000)
  })

  it('bez jména v hlášení rozhodne nejčerstvěji vybitá baterie; bez vodítka nikdo', () => {
    const s = souboj(200_000)
    const u = uda({ kind: 'energyHit', shipId: s.ships[1].id })
    expect(strelecEnergie(u, s)).toBeNull()
    s.ships[0].energyCooldown = 20
    expect(strelecEnergie(u, s)?.id).toBe(s.ships[0].id)
  })

  it('loď dorazená svazkem má u zničení střelce i příznak, že nešlo o rakety', () => {
    const s = souboj(200_000)
    const [my, oni] = s.ships
    my.energyCooldown = 20
    oni.destroyed = true
    const [u] = new SberacUdalosti().zpracuj([
      uda({ kind: 'energyHit', shipId: oni.id }), uda({ kind: 'shipDestroyed', shipId: oni.id }),
    ], s)
    expect(u).toMatchObject({ druh: 'zniceni', energie: true, raket: 0 })
    expect(u.kdo?.id).toBe(my.id)
  })
})

describe('režie nových záběrů', () => {
  it('energetická salva poprvé po rozestupu, znovu až po dlouhém; cizí souboj nikdy', () => {
    const r = new Rezie()
    r.spusteno('prvniSalva', 0)
    expect(r.zvazEnergii(energie(), 1, ROZESTUP_MS - 1)).toBeNull()
    expect(r.zvazEnergii(energie(), 1, ROZESTUP_MS)).toBe('energie')
    r.spusteno('energie', ROZESTUP_MS)
    expect(r.zvazEnergii(energie(), 1, ROZESTUP_MS * 2 + 1)).toBeNull()
    expect(r.zvazEnergii(energie(), 1, ROZESTUP_MS + ROZESTUP_MIMORADNE_MS)).toBe('energie')
    expect(new Rezie().zvazEnergii(energie(), 77, 0)).toBeNull()
  })

  it('první salva z plošin má záběr i poté, co běžnou salvu hráč už viděl', () => {
    const r = new Rezie()
    r.spusteno('prvniSalva', 0)
    expect(r.zvaz(salva({ plosiny: true }), 1, ROZESTUP_MS)).toBe('plosiny')
    r.spusteno('plosiny', ROZESTUP_MS)
    expect(r.zvaz(salva({ plosiny: true }), 1, ROZESTUP_MS * 2 + 1)).toBeNull()
    // vychytaná salva: naše plošiny ano, cizí ne
    const nic = salva({ plosiny: true, osudy: ['cm', 'cm', 'pdlc'] })
    expect(new Rezie().zvaz(nic, 1, 0)).toBe('plosiny')
    expect(new Rezie().zvaz(nic, 2, 0)).toBeNull()
  })

  it('flotila jednou za bitvu a drží rozestup', () => {
    const r = new Rezie()
    r.spusteno('prvniSalva', 0)
    expect(r.zvazFlotilu(ROZESTUP_MS - 1)).toBeNull()
    expect(r.zvazFlotilu(ROZESTUP_MS)).toBe('flotila')
    r.spusteno('flotila', ROZESTUP_MS)
    expect(r.zvazFlotilu(1e9)).toBeNull()
    // uťatý na začátku dostane druhou šanci, ale zase až po rozestupu
    r.odvolano('flotila')
    expect(r.zvazFlotilu(ROZESTUP_MS * 2 - 1)).toBeNull()
    expect(r.zvazFlotilu(ROZESTUP_MS * 2)).toBe('flotila')
  })

  describe('při opakování téže mise', () => {
    beforeEach(() => {
      const m = new Map<string, string>()
      vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } })
    })
    afterEach(() => { vi.unstubAllGlobals() })
    it('se skok ani flotila nespustí znovu; volná bitva se nepamatuje', () => {
      expect(uzVidel('skok', 'mission06')).toBe(false)
      zapamatujVidene('skok', 'mission06')
      zapamatujVidene('flotila', 'skirmish')
      expect(uzVidel('skok', 'mission06')).toBe(true)
      expect(uzVidel('flotila', 'mission06')).toBe(false)
      expect(uzVidel('flotila', 'skirmish')).toBe(false)
    })
    it('poškozený záznam nic nerozbije', () => {
      localStorage.setItem('wob-bojkamera-videno-v1', '{"x":')
      expect(uzVidel('skok', 'mission06')).toBe(false)
      zapamatujVidene('skok', 'mission06')
      expect(uzVidel('skok', 'mission06')).toBe(true)
    })
  })
})

describe('skok do hyperprostoru', () => {
  const uBoje = (id: string, a: number, b: number): SimState => {
    const s = sim.create(SCENARIOS[id])
    const [x, y] = [a, b].map(i => s.ships.find(l => l.id === i)!)
    x.pos = { x: y.pos.x - 1_000_000, y: y.pos.y }
    return s
  }
  const tik = (s: SimState): void => { for (let i = 0; i < 40 && s.outcome === 'running'; i++) sim.tick(s, SIM_DT) }

  it('mise 6 končí skokem Bastionu; předem se ví, co stáhnout', () => {
    const s = uBoje('mission06', 1, 5)
    expect(chystaSeSkok(SCENARIOS.mission06, s)?.lod.trida).toBe('ca-bastion')
    expect(skokNaKonci(SCENARIOS.mission06, s)).toBeNull()
    tik(s)
    expect(s.outcome).toBe('win')
    expect(skokNaKonci(SCENARIOS.mission06, s)?.lod).toMatchObject({ id: 1, trida: 'ca-bastion' })
  })

  it('výhra bez překročení hyperlimitu ani prohra skok nemají', () => {
    const s = sim.create(SCENARIOS.mission08)
    s.outcome = 'win'
    expect(skokNaKonci(SCENARIOS.mission08, s)).toBeNull()
    const p = uBoje('mission06', 1, 5)
    p.outcome = 'lose'
    expect(skokNaKonci(SCENARIOS.mission06, p)).toBeNull()
    expect(skokNaKonci(undefined, s)).toBeNull()
  })

  it('jen mise, které opravdu končí za čárou', () => {
    const maji = Object.values(SCENARIOS).filter(sc => /^(mission(0|10|11)|side)/.test(sc.id) && sc.hyperlimit && sc.triggers.some(t =>
      t.actions.some(a => a.kind === 'winMission') && t.conditions.some(c => c.kind === 'distanceBelow'))).map(sc => sc.id)
    expect(maji.sort()).toEqual(['mission04', 'mission06', 'mission07', 'mission10', 'side01'])
  })
})

describe('celkový záběr bitvy', () => {
  const bitva = (): SimState => {
    const s = sim.create(buildSkirmish({
      player: { 'dn-vladar': 1, 'ca-bastion': 2, 'cl-sokol': 2 }, enemy: { 'dn-ural': 1, 'ca-burgos': 3, 'dd-cadiz': 2 }, rangeKm: 2_000_000, seed: 3,
    }))
    for (let i = 0; i < 60; i++) sim.tick(s, SIM_DT)
    s.events = []
    return s
  }
  const odpal = (s: SimState, count: number, t = s.t): SimEvent =>
    uda({ kind: 'launch', side: 'player', shipId: s.ships[0].id, count, t })

  it('první velká salva ano, drobná ani dvě daleko od sebe ne', () => {
    const s = bitva()
    expect(jeVelka(sestava(s))).toBe(true)
    expect(new SledovacFlotily().zpracuj([odpal(s, VELKA_SALVA - 1)], s)).toBeNull()
    const f = new SledovacFlotily()
    expect(f.zpracuj([odpal(s, 10)], s)).toBeNull()
    expect(f.zpracuj([odpal(s, 10)], { ...s, t: s.t + 60 })).toBeNull()
    const v = new SledovacFlotily().zpracuj([odpal(s, 14), odpal(s, 8)], s)!
    expect([v.nase.length, v.jejich.length, v.raket]).toEqual([5, 6, 22])
    expect(v.nase[0].trida).toBe('dn-vladar')
  })

  it('souboj dvou lodí celkový záběr nemá a neviděný protivník se neprozradí', () => {
    const s = souboj(1_500_000)
    expect(new SledovacFlotily().zpracuj([odpal(s, 40)], s)).toBeNull()
    const b = bitva()
    b.contacts.player = b.contacts.player.slice(0, 2)
    expect(sestava(b).jejich.length).toBeLessThanOrEqual(2)
  })

  it('výběr se vejde pod strop a nechá obě strany', () => {
    const s = bitva()
    const f = { ...sestava(s), raket: 20 }
    const v = vyberLode(f, 8)
    expect(v.nase.length + v.jejich.length).toBeLessThanOrEqual(8)
    expect(Math.min(v.nase.length, v.jejich.length)).toBeGreaterThanOrEqual(3)
    const nas = Array.from({ length: 20 }, (_, i) => portret({ ...s.ships[0], id: i }))
    const w = vyberLode({ nase: nas, jejich: nas, raket: 1 }, STROP_LODI.telefon)
    expect([w.nase.length, w.jejich.length]).toEqual([5, 5])
  })
})

describe('rozhodující okamžik', () => {
  const skok: Kandidat = { typ: 'skok', skok: { lod: lod(1, 'ca-bastion', 'player'), doprovod: null } }
  it('skok přebije salvu, zničení přebije skok, flotila se nenabízí', () => {
    const s: Kandidat = { typ: 'salva', salva: salva() }
    expect(silnejsi(s, skok)).toBe(skok)
    expect(silnejsi(skok, s)).toBe(skok)
    expect(sila({ typ: 'flotila', flotila: { nase: [], jejich: [], raket: 0 } })).toBe(0)
    expect(sila({ typ: 'energie', energie: energie() })).toBeGreaterThan(0)
    expect(tridyKandidata(skok)).toEqual(['ca-bastion'])
  })
  it('titulky mají obě řeči a žádný klíč nezůstane nepřeložený', () => {
    const k: Kandidat[] = [
      { typ: 'salva', salva: salva({ plosiny: true }) }, { typ: 'energie', energie: energie() }, skok,
      { typ: 'flotila', flotila: { nase: [lod(1, 'ca-bastion', 'player')], jejich: [], raket: 22 } },
    ]
    for (const j of ['cs', 'en'] as const) {
      setLang(j)
      for (const x of k) expect(Object.values(titulekKandidata(x)).join(' ')).not.toMatch(/kamera\.|\{/)
    }
    setLang('cs')
    expect(titulekKandidata(k[1]).raket).toBe('energetická salva · 4 zbraně')
  })
})

describe('zvukový plán', () => {
  const vsechny: [Kandidat, number][] = [
    [{ typ: 'salva', salva: salva() }, DELKA],
    [{ typ: 'salva', salva: salva({ plosiny: true, raket: 48, osudy: Array.from({ length: 48 }, (_, i) => (['cm', 'zasah', 'pdlc'] as const)[i % 3]) }) }, DELKA + PLOSINY_PREDEHRA],
    [{ typ: 'energie', energie: energie() }, 5.6],
    [{ typ: 'skok', skok: { lod: lod(1, 'ca-bastion', 'player'), doprovod: null } }, SKOK.delka],
    [{ typ: 'flotila', flotila: { nase: [lod(1, 'ca-bastion', 'player'), lod(3, 'cl-sokol', 'player')], jejich: [lod(2, 'ca-burgos', 'enemy')], raket: 22 } }, FLOTILA.delka],
    ...(['zniceni', 'kapitulace', 'tezkyZasah'] as const).map((druh): [Kandidat, number] => [
      { typ: 'udalost', udalost: { druh, lod: lod(2, 'ca-burgos', 'enemy'), kdo: null, smer: null, raket: 0, zasahu: 0, pred: BEZ_POSKOZENI } }, 5.8,
    ]),
  ]
  it('každý záběr zní, vejde se do své délky, je seřazený a pod stropem', () => {
    for (const [k, delka] of vsechny) {
      const z = zvukyZaberu(k)
      expect(z.length).toBeGreaterThan(1)
      expect(z.length).toBeLessThanOrEqual(MAX_ZVUKU)
      z.forEach((x, i) => {
        expect(x.t).toBeGreaterThanOrEqual(0)
        expect(x.t).toBeLessThan(delka)
        expect(x.sila).toBeGreaterThan(0)
        expect(x.sila).toBeLessThanOrEqual(1)
        if (i > 0) expect(x.t).toBeGreaterThanOrEqual(z[i - 1].t)
      })
    }
  })
  it('zvuk sedí na obraz: lom ve chvíli rozlomení, zásah až po detonaci', () => {
    const zn = zvukyZaberu(vsechny.find(([k]) => k.typ === 'udalost')![0])
    expect(zn.find(x => x.druh === 'lom')!.t).toBe(ZNICENI.lom)
    const s = zvukyZaberu(vsechny[0][0])
    expect(s.find(x => x.druh === 'trup')!.t).toBeGreaterThan(s.find(x => x.druh === 'hlavice')!.t)
    expect(s.filter(x => x.druh === 'odpal')).toHaveLength(3)
  })
  it('souběhy téhož zvuku splynou', () => {
    const z = uprav([{ t: 1, druh: 'odpal', sila: 0.4 }, { t: 1.02, druh: 'odpal', sila: 0.4 }, { t: 1.02, druh: 'trup', sila: 0.4 }, { t: 1.2, druh: 'odpal', sila: 0.4 }])
    expect(z.map(x => x.druh)).toEqual(['odpal', 'trup', 'odpal'])
    expect(z[0].sila).toBeCloseTo(0.5)
  })
})
