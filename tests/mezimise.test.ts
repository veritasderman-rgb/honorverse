/** Mezimisní dok, denní bitva, výzvy, ukazatel převahy a žebříček denní bitvy. */
import { denniScenar } from '../src/ui/mezimise/denniScenar'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SHIP_CLASSES } from '../src/data/defs'
import { SCENARIOS } from '../src/data/missions'
import {
  buildSkirmish, datumUTC, denniBitva, DENNI_MAX_LODI, DENNI_POMER, DENNI_POMER_VYBER, fleetTotal, hodnotaFlotily,
  SKIRMISH_CLASSES, SKIRMISH_CLASSES_ENEMY,
} from '../src/data/skirmish'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { SOLO } from '../src/data/rewards'
import { shrnutiDoku, volbyDoku } from '../src/ui/mezimise/dokObrazovka'
import { isValidSimState } from '../src/sim/saveGuard'
import type { SimState } from '../src/sim/types'
import { isValidEntry, maxScore } from '../src/ui/leaderboardRules'
import {
  applyDok, dokZeStavu, lzeVybrat, parseDok, POSILA, POSILA_ID, potvrdDok, prepni, pridel, zbyva,
  type Dok,
} from '../src/ui/mezimise/dok'
import { lzeZapocitany, parseHistorie, prazdna, serie, zahaj, zapis } from '../src/ui/mezimise/denniStav'
import { jeVolnaBitva } from '../src/ui/mezimise/denniScenar'
import { prevaha } from '../src/ui/mezimise/prevaha'
import { presila, pripravVyzvu, sleduj, splnena, vyzvaDne, VYZVY_DENNI } from '../src/ui/mezimise/vyzvy'
import { emptyCrew, loadCrew, saveCrew, uzdrav } from '../src/ui/posadka/stav'
import { jizvyLodi, ulozJizvy } from '../src/ui/bojkamera/jizvy'

beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, String(v)) },
    removeItem: (k: string) => { m.delete(k) },
  })
})

const dok = (over: Partial<Dok> = {}): Dok => ({
  v: 1, po: 'mission01', dny: 3, dily: 4, ztraty: false, poskozene: [], vybrano: [], hotovo: [], ...over,
})

describe('dok', () => {
  it('prohrávající nedostane méně', () => {
    expect(pridel({ vsechnyCile: false, ztraty: 2 })).toEqual({ dny: 2, dily: 3 })
    expect(pridel({ vsechnyCile: true, ztraty: 0 })).toEqual({ dny: 3, dily: 4 })
  })

  it('volby stojí zdroje a jdou vrátit', () => {
    let d = prepni(dok(), 'posila')
    expect(zbyva(d)).toEqual({ dny: 1, dily: 2 })
    expect(lzeVybrat(d, 'volno:xo')).toBe(false)
    d = prepni(d, 'rakety')
    expect(zbyva(d)).toEqual({ dny: 0, dily: 0 })
    expect(prepni(d, 'obrana')).toBe(d)
    expect(zbyva(prepni(d, 'posila'))).toEqual({ dny: 2, dily: 2 })
  })

  it('bez voleb se scénář nemění vůbec (vyplout hned = dnešní síla)', () => {
    for (const sc of Object.values(SCENARIOS)) {
      expect(applyDok(sc, null)).toBe(sc)
      expect(applyDok(sc, dok())).toBe(sc)
    }
  })

  it('volby jen přidávají a originál nemění', () => {
    const sc = SCENARIOS.mission03
    const pred = JSON.stringify(sc)
    const out = applyDok(sc, dok({ vybrano: ['rakety', 'obrana', 'plosiny', 'oprava:ANS Neznámá'] }))
    expect(JSON.stringify(sc)).toBe(pred)
    const a = sim.create(sc).ships.filter(s => s.side === 'player')
    const b = sim.create(out).ships.filter(s => s.side === 'player')
    b.forEach((s, i) => {
      expect(s.missiles).toBeGreaterThanOrEqual(a[i].missiles)
      expect(s.cms).toBeGreaterThanOrEqual(a[i].cms)
      expect(s.pods).toBeGreaterThanOrEqual(a[i].pods)
    })
    expect(b[0].missiles).toBeGreaterThan(a[0].missiles)
    // díly pro loď, která v misi neletí, dostane vlajková
    expect(b[0].buffs.repairBonus).toBeCloseTo(1.25)
  })

  it('posila neposune čísla ostatních lodí ani lodí vzniklých za běhu', () => {
    for (const sc of Object.values(SCENARIOS).filter(sc => !SOLO.has(sc.id))) {
      const bez = sim.create(sc)
      const s = sim.create(applyDok(sc, dok({ vybrano: ['posila'] })))
      expect(s.ships.find(x => x.name === POSILA.name)?.id).toBe(POSILA_ID)
      expect(s.nextId).toBe(bez.nextId)
      expect(s.ships.filter(x => x.id !== POSILA_ID).map(x => x.id)).toEqual(bez.ships.map(x => x.id))
    }
  })

  it('posila nezhorší podmínku porážky „ztratil jsi N lodí"', () => {
    const out = applyDok(SCENARIOS.mission02, dok({ vybrano: ['posila'] }))
    const prah = (sc: typeof out) => sc.triggers.flatMap(t => t.conditions)
      .find(c => c.kind === 'shipsDestroyedCount' && c.side === 'player')!.count!
    expect(prah(out)).toBe(prah(SCENARIOS.mission02) + 1)
  })

  it('do sólových misí nepřibude z doku loď ani plošina', () => {
    const d = dok({ vybrano: ['posila', 'plosiny'] })
    for (const id of SOLO) {
      expect(applyDok(SCENARIOS[id], d)).toBe(SCENARIOS[id])
      expect(shrnutiDoku(d, id)).toBe('')
      expect(volbyDoku(dok(), id)).not.toContain('posila')
      expect(volbyDoku(dok(), id)).not.toContain('plosiny')
      expect(volbyDoku(d, id)).toContain('posila') // už vybranou jde vrátit
    }
    const s = applyDok(SCENARIOS.mission13, dok({ vybrano: ['posila', 'rakety'] }))
    expect(s.ships).toHaveLength(SCENARIOS.mission13.ships.length)
  })

  it('po obnovení uložené mise platí práh porážky upravený posilou', () => {
    const vstup = applyDok(SCENARIOS.mission02, dok({ vybrano: ['posila'] }))
    const obnov = (s: SimState) => JSON.parse(JSON.stringify(s)) as SimState
    const st = obnov(sim.create(vstup))
    expect(isValidSimState(st)).toBe(true)
    // dvě ztracené lodě: s posilou se ještě hraje dál
    for (const x of st.ships.filter(x => x.side === 'player' && x.doctrine !== 'player').slice(0, 2)) x.destroyed = true
    sim.tick(st, SIM_DT)
    expect(st.outcome).toBe('running')
  })

  it('bez úprav se triggery do stavu neukládají a starý save jde dál hrát', () => {
    const st = sim.create(SCENARIOS.mission02)
    expect(st.triggers).toBeUndefined()
    const stary = JSON.parse(JSON.stringify(st)) as SimState
    expect(isValidSimState(stary)).toBe(true)
    sim.tick(stary, SIM_DT)
    expect(stary.outcome).toBe('running')
    expect(isValidSimState({ ...stary, triggers: [null] })).toBe(false)
  })

  it('potvrzení smaže jizvy opravené lodi a uzdraví člena posádky', () => {
    const s = sim.create(SCENARIOS.mission01)
    const lod = s.ships.find(x => x.side === 'player')!
    lod.hull *= 0.4
    ulozJizvy(s)
    const crew = emptyCrew()
    crew.members.xo.woundedFor = 'mission02'
    saveCrew(crew)
    s.outcome = 'win'
    const d = dokZeStavu(s, 'mission01')
    expect(d.poskozene.map(p => p.name)).toEqual([lod.name])
    const out = potvrdDok({ ...d, vybrano: [`oprava:${lod.name}`, 'volno:xo'] })
    expect(jizvyLodi(lod.name, lod.classId)).toBeNull()
    expect(loadCrew().members.xo.woundedFor).toBeNull()
    expect(prepni(out, 'volno:xo')).toBe(out) // hotovou volbu nejde vrátit
    expect(uzdrav(crew, 'xo').members.xo.woundedFor).toBeNull()
    expect(crew.members.xo.woundedFor).toBe('mission02')
  })

  it('poškozený záznam se ignoruje', () => {
    for (const raw of [null, 'x', '{}', '{"v":2}', 'null', '{"v":1,"po":"a","dny":"x","dily":1}']) {
      expect(parseDok(raw)).toBeNull()
    }
    expect(parseDok(JSON.stringify({ ...dok(), vybrano: ['nesmysl', 'rakety'] }))!.vybrano).toEqual(['rakety'])
  })
})

describe('denní bitva', () => {
  it('400 dní: deterministická, platná a s rozumnou přesilou', () => {
    for (let i = 0; i < 400; i++) {
      const datum = datumUTC(new Date(Date.UTC(2026, 0, 1) + i * 86_400_000))
      const b = denniBitva(datum)
      expect(denniBitva(datum)).toEqual(b)
      for (const [counts, tridy] of [[b.cfg.player, SKIRMISH_CLASSES], [b.cfg.enemy, SKIRMISH_CLASSES_ENEMY]] as const) {
        expect(fleetTotal(counts), datum).toBeGreaterThan(0)
        expect(fleetTotal(counts), datum).toBeLessThanOrEqual(DENNI_MAX_LODI)
        for (const id of Object.keys(counts)) expect(tridy as readonly string[]).toContain(id)
      }
      const pomer = hodnotaFlotily(b.cfg.enemy) / hodnotaFlotily(b.cfg.player)
      const meze = b.planu ? DENNI_POMER_VYBER : DENNI_POMER
      expect(pomer, datum).toBeGreaterThanOrEqual(meze.min)
      expect(pomer, datum).toBeLessThanOrEqual(meze.max)
      expect(buildSkirmish(b.cfg).ships.every(s => SHIP_CLASSES[s.classId])).toBe(true)
      expect(VYZVY_DENNI).toContain(vyzvaDne(b.vyzvaCislo))
    }
  })

  it('vybrané dny: tabulka sedí s pravidly boje, bitvu vyhraje jen část plánů', async () => {
    const { VYBER, VYBER_OD } = await import('../src/data/denniVyber')
    expect(VYBER).toMatch(/^([0-9a-z][12])+$/)
    const { HRANE, prehraj } = await import('../src/ui/coKdyby')
    for (const i of [0, 9]) {
      const b = denniBitva(datumUTC(new Date(Date.parse(VYBER_OD) + i * 86_400_000)))
      let vyher = 0
      for (const p of HRANE) if ((await prehraj(denniScenar(b), p, async () => true))!.vyhra) vyher++
      expect(vyher, `${b.datum}: po změně pravidel boje pusť scripts/denni-vyber.mts`).toBe(b.planu)
    }
  }, 60_000)

  it('nepřátelský velitel má povahu dne a scénář ji předá lodím', () => {
    const b = denniBitva('2026-12-23', ['cautious', 'cunning'])
    expect(['cautious', 'cunning']).toContain(b.povahy!.nepritel)
    const lode = denniScenar(b).ships
    expect(lode.filter(s => s.side === 'enemy').every(s => s.personality === b.povahy!.nepritel)).toBe(true)
    expect(lode.filter(s => s.side === 'player').every(s => !s.personality)).toBe(true)
  })

  it('jeden započítaný pokus, zkušební libovolně, série dní', () => {
    let h = prazdna()
    const a = zahaj(h, '2026-12-22', true)
    expect(a.zapocitany).toBe(true)
    h = zapis(a.h, '2026-12-22', { win: true, score: 100, t: 5, losses: 0, vyzva: false })
    expect(serie(h, '2026-12-23')).toBe(1)
    expect(lzeZapocitany(h, '2026-12-23')).toBe(true)
    const zk = zahaj(h, '2026-12-23', false) // zkouška nesebere započítaný pokus
    expect(lzeZapocitany(zk.h, '2026-12-23')).toBe(true)
    h = zahaj(zk.h, '2026-12-23', true).h
    expect(zahaj(h, '2026-12-23', true).zapocitany).toBe(false)
    expect(serie(h, '2026-12-23')).toBe(2)
    expect(serie(h, '2026-12-25')).toBe(0)
    expect(parseHistorie(JSON.stringify(h))).toEqual(h)
    expect(parseHistorie('{"v":1,"dny":{"x":1}}')).toEqual(prazdna())
  })

  it('volná a denní bitva nepatří do kampaně', () => {
    expect(jeVolnaBitva('skirmish')).toBe(true)
    expect(jeVolnaBitva('daily-2026-12-23')).toBe(true)
    expect(jeVolnaBitva('mission01')).toBe(false)
  })
})

describe('výzvy', () => {
  const cfg = denniBitva('2026-12-23').cfg

  it('přesila přidá nepříteli aspoň 30 % váhy', () => {
    expect(hodnotaFlotily(presila(cfg).enemy)).toBeGreaterThanOrEqual(hodnotaFlotily(cfg.enemy) * 1.3)
    expect(presila(cfg).player).toEqual(cfg.player)
  })

  it('pasivní: start potichu a zapnutí senzorů výzvu poruší', () => {
    const sc = pripravVyzvu(buildSkirmish(cfg), 'pasivni')
    const s = sim.create(sc)
    expect(s.ships.filter(x => x.side === 'player').every(x => !x.activeSensors)).toBe(true)
    const stav = { vyzva: 'pasivni' as const, limit: 0, porusena: false }
    sleduj(stav, s)
    s.outcome = 'win'
    expect(splnena(stav, s)).toBe(true)
    s.ships[0].activeSensors = true
    sleduj(stav, s)
    expect(splnena(stav, s)).toBe(false)
  })

  it('beze ztrát a do času', () => {
    const s = sim.create(buildSkirmish(cfg))
    s.outcome = 'win'
    s.t = 100
    expect(splnena({ vyzva: 'cas', limit: 100, porusena: false }, s)).toBe(true)
    expect(splnena({ vyzva: 'cas', limit: 99, porusena: false }, s)).toBe(false)
    expect(splnena({ vyzva: 'bezztrat', limit: 0, porusena: false }, s)).toBe(true)
    s.ships[0].destroyed = true
    expect(splnena({ vyzva: 'bezztrat', limit: 0, porusena: false }, s)).toBe(false)
  })
})

describe('odveta', () => {
  it('výzvu počítá od začátku, započítaný pokus už ne', async () => {
    const { bitvaBezi, bitvaSkoncila, novaBitva, odvetaBitvy, sledujBitvu } = await import('../src/ui/mezimise/bitva')
    const b = denniBitva('2026-12-23')
    const sc = novaBitva(denniScenar(b), { bitva: b, vyzva: 'pasivni', zapocitany: false })
    bitvaBezi(sc.id)
    const s = sim.create(sc)
    s.ships.find(x => x.side === 'player')!.activeSensors = true
    sledujBitvu(s)
    s.outcome = 'win'
    expect(bitvaSkoncila(s, 100).skore, 'porušená výzva').toBe(100)
    odvetaBitvy()
    bitvaBezi(sc.id)
    const s2 = sim.create(sc)
    sledujBitvu(s2)
    s2.outcome = 'win'
    const k = bitvaSkoncila(s2, 100)
    expect(k.skore, 'odveta výzvu splnila').toBeGreaterThan(100)
    expect(k.zapocitany).toBe(false)
  })
})

describe('převaha', () => {
  const stav = () => sim.create(buildSkirmish({
    player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: 1_500_000, seed: 1,
  }))

  it('bez kontaktů nic neříká a skryté lodě neprozradí', () => {
    const s = stav()
    s.contacts.player = []
    expect(prevaha(s)).toBeNull()
  })

  it('neznámá třída se nepočítá, jen se hlásí; pravda o lodi výsledek nemění', () => {
    const s = stav()
    const foe = s.ships.find(x => x.side === 'enemy')!
    const c = {
      shipId: foe.id, pos: foe.pos, vel: foe.vel, age: 0, idQuality: 0 as const,
      classGuess: 'neznámá', wedgeDetected: true,
    }
    s.contacts.player = [c]
    expect(prevaha(s)).toBeNull()
    s.contacts.player = [{ ...c, idQuality: 1, classGuess: 'ca-burgos' }]
    const pred = prevaha(s)!
    foe.hull = 1
    foe.missiles = 0
    expect(prevaha(s)).toEqual(pred) // poškození bez plné identifikace hráč nezná
    s.contacts.player = [{ ...c, idQuality: 2, classGuess: 'ca-burgos' }]
    expect(prevaha(s)!.podil).toBeGreaterThan(pred.podil)
  })
})

describe('žebříček denní bitvy', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20261223180000_zebricek_denni_bitva.sql', import.meta.url), 'utf8')

  it('strop sedí s migrací a id musí být datum', () => {
    expect(sql).toContain(`max_score := ${maxScore('daily-2026-12-23')};`)
    expect(maxScore('daily-2026-02-30')).toBeNull()
    expect(maxScore('daily-2026-1-1')).toBeNull()
    expect(isValidEntry({
      mission_id: 'daily-2026-12-23', nickname: 'Kapitán', email: null, consent: false,
      score: 3000, time_s: 100, losses: 0, launched: 10, hits: 2,
    })).toBe(true)
  })

  it('migrace drží stejné mise a stropy jako hra', () => {
    const rows = Object.fromEntries([...sql.matchAll(/^\s+\('(\w+)', (\d+)\)/gm)].map(m => [m[1], Number(m[2])]))
    expect(rows).toEqual(Object.fromEntries(Object.keys(SCENARIOS).map(id => [id, maxScore(id)])))
  })
})
