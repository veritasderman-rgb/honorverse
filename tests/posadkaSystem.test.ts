/**
 * Systém posádky: uložený stav, podmínky scén, zranění, bonusy do boje.
 * Spouštět: npx vitest run tests/posadkaSystem.test.ts
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { CHARACTERS } from '../src/data/characters'
import { SCENARIOS } from '../src/data/missions'
import {
  CREW_SCENES, OUTCOME_CHOICES, type CrewId, type MissionOutcomeChoice, type MissionScenes, type Scene,
} from '../src/data/posadka'
import { sim } from '../src/sim/engine'
import type { Scenario, ShipState, SimState } from '../src/sim/types'
import { applyVeterancy, recordMissionResult } from '../src/ui/fleetlog'
import {
  applyChoice, CREW_IDS, emptyCrew, loadCrew, markSeen, nextMission, parseCrew, recordWin,
  resetCrew, saveCrew, woundedByDamage, type CrewState,
} from '../src/ui/posadka/stav'
import { kontext, lineIndexes, matches, pickScene, type Kontext } from '../src/ui/posadka/vyber'
import { crewLogText } from '../src/ui/posadka/podpis'
import { applyCrew, crewBonus } from '../src/ui/posadka/vliv'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
    removeItem: (k: string) => { store.delete(k) },
    clear: () => store.clear(),
    key: () => null, length: 0,
  } as Storage
})

const ship = (over: Partial<ShipState> = {}): ShipState => ({
  id: 1, side: 'player', doctrine: 'player', classId: 'ca-bastion', name: 'ANS Bastion',
  hull: 300, destroyed: false, surrendered: false, ...over,
} as ShipState)

const ctx = (over: Partial<Kontext> = {}): Kontext => ({
  missionId: 'mission06', flags: {}, ships: [], volby: {}, wounded: [], ...over,
})

const sub = (over: Record<string, number> = {}) => ({
  impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1, tubesStbd: 1,
  energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1, ...over,
})

const win = (s: CrewState, mission: string, hull = 1, over: Record<string, number> = {}): CrewState =>
  recordWin(s, { ctx: ctx({ missionId: mission, outcome: 'win' }), hull, subsystems: sub(over) })

const veterans = (n: number): CrewState => {
  let s = emptyCrew()
  for (let i = 0; i < n; i++) s = win(s, `test${i}`)
  return s
}

describe('uložený stav posádky', () => {
  it('bez záznamu (stará uložená hra) je stav výchozí', () => {
    store.set('wob-fleet', '{"ships":{},"lost":[],"kills":3}')
    expect(loadCrew()).toEqual(emptyCrew())
  })

  it.each(['', 'nesmysl{', 'null', '[]', '{"v":2,"seen":["x"]}', '{"members":{}}'])(
    'poškozený nebo cizí záznam %j dá výchozí stav', raw => {
      expect(parseCrew(raw)).toEqual(emptyCrew())
    })

  it('poškozená pole se nahradí výchozími, platná zůstanou', () => {
    const s = parseCrew(JSON.stringify({
      v: 1, members: { xo: { trust: 99, missions: 'x', woundedFor: 7 }, comms: null },
      volby: { m06: 'jdi', zle: 3 }, seen: ['a', 'a', 5], history: [{ mission: 'mission06' }],
    }))
    expect(s.members.xo).toEqual({ trust: 5, missions: [], woundedFor: null })
    expect(s.volby).toEqual({ m06: 'jdi' })
    expect(s.seen).toEqual(['a'])
    expect(s.history).toEqual([])
  })

  it('uložení, načtení a restart kariéry', () => {
    const s = applyChoice(emptyCrew(), 'mission06', 'jdi')
    saveCrew(s)
    expect(loadCrew()).toEqual(s)
    resetCrew()
    expect(loadCrew()).toEqual(emptyCrew())
  })

  it('přečtená scéna je v seen i v historii jen jednou', () => {
    const e = { mission: 'mission06', outcome: 'win' as const, sceneId: 'm06-dok', lines: [0, 1] }
    const s = markSeen(markSeen(emptyCrew(), e), e)
    expect(s.seen).toEqual(['m06-dok'])
    expect(s.history).toEqual([e])
  })
})

describe('podmínky scén a replik', () => {
  it('všechna pole When', () => {
    const c = ctx({
      outcome: 'win', flags: { a: true },
      ships: [ship({ hull: 60 }), ship({ id: 2, side: 'enemy', destroyed: true }),
        ship({ id: 3, side: 'enemy', surrendered: true }), ship({ id: 4, destroyed: true, doctrine: 'hold' as never })],
      volby: { m06: 'jdi' }, wounded: ['engineer'],
    })
    expect(matches(undefined, c)).toBe(true)
    expect(matches({ outcome: 'win', flag: 'a', notFlag: 'b' }, c)).toBe(true)
    expect(matches({ outcome: 'lose' }, c)).toBe(false)
    expect(matches({ flag: 'b' }, c)).toBe(false)
    expect(matches({ notFlag: 'a' }, c)).toBe(false)
    expect(matches({ destroyed: 2, notDestroyed: 1, surrendered: 3 }, c)).toBe(true)
    expect(matches({ destroyed: 1 }, c)).toBe(false)
    expect(matches({ notDestroyed: 2 }, c)).toBe(false)
    expect(matches({ surrendered: 2 }, c)).toBe(false)
    expect(matches({ ownLossesMin: 1 }, c)).toBe(true)
    expect(matches({ ownLossesMin: 2 }, c)).toBe(false)
    expect(matches({ hullBelow: 0.25 }, c)).toBe(true)
    expect(matches({ hullBelow: 0.1 }, c)).toBe(false)
    expect(matches({ choice: 'm06:jdi', notChoice: 'm06:nikdo' }, c)).toBe(true)
    expect(matches({ choice: 'm06:nikdo' }, c)).toBe(false)
    expect(matches({ notChoice: 'm06:jdi' }, c)).toBe(false)
    expect(matches({ wounded: 'engineer', notWounded: 'xo' }, c)).toBe(true)
    expect(matches({ wounded: 'xo' }, c)).toBe(false)
    expect(matches({ notWounded: 'engineer' }, c)).toBe(false)
    // všechna vyplněná pole musí platit zároveň
    expect(matches({ flag: 'a', outcome: 'lose' }, c)).toBe(false)
  })

  it('hraje první platná scéna a neplatné repliky vypadnou', () => {
    const after = CREW_SCENES.mission06.after
    expect(pickScene(after, ctx({ outcome: 'lose' }))?.id).toBe('m06-porazka')
    const c = ctx({ outcome: 'win', volby: { m06: 'jdi' }, flags: { 'trap-sprung': true } })
    const scene = pickScene(after, c)!
    expect(scene.id).toBe('m06-dok')
    const text = lineIndexes(scene, c).map(i => scene.lines[i].text.cs).join(' ')
    expect(text).toContain('Měl jsem zakřičet')
    expect(text).toContain('(interkomem)')
    expect(text).not.toContain('Říkal jsem jim')
  })
})

describe('volby a důvěra', () => {
  it('volba změní důvěru a zraní na příští misi', () => {
    const s = applyChoice(emptyCrew(), 'mission06', 'jdi')
    expect(s.members.engineer).toMatchObject({ trust: 1, woundedFor: 'mission07' })
    expect(s.members.xo.trust).toBe(-1)
  })

  it('opakovaná volba se nesčítá a ruší i zranění', () => {
    let s = applyChoice(applyChoice(emptyCrew(), 'mission06', 'jdi'), 'mission06', 'jdi')
    expect(s.members.engineer.trust).toBe(1)
    s = applyChoice(s, 'mission06', 'nikdo')
    expect(s.members.engineer).toMatchObject({ trust: -1, woundedFor: null })
    expect(s.members.xo.trust).toBe(1)
    expect(s.volby).toEqual({ m06: 'nikdo' })
  })

  it('důvěra zůstane v mezích −5…5 a po změně volby nepluje', () => {
    const option = (id: string, n: number) => ({ id, text: { cs: id, en: id }, note: { cs: id, en: id }, trust: { xo: n } })
    const scenes: Record<string, MissionScenes> = {}
    for (let i = 0; i < 4; i++) {
      scenes[`m${i}`] = { choice: { id: `v${i}`, options: [option('a', 2), option('b', -2)] }, after: [] }
    }
    const data = { scenes, outcomes: {} }
    let s = emptyCrew()
    for (let i = 0; i < 4; i++) s = applyChoice(s, `m${i}`, 'a', [], data)
    expect(s.members.xo.trust).toBe(5)
    s = applyChoice(s, 'm0', 'b', [], data)
    expect(s.members.xo.trust).toBe(4) // −2 + 2 + 2 + 2
  })

  it('rozhodnutí uvnitř mise: po výhře první platné, i s důvěrou', () => {
    const outcomes: Record<string, MissionOutcomeChoice[]> = {
      mission02: [{ id: 'm02', options: [
        { id: 'ne', when: { flag: 'jiny' }, trust: { xo: -2 } },
        { id: 'ano', when: { flag: 'zachraneno' }, trust: { comms: 2 } },
        { id: 'zbytek', when: {} },
      ] }],
    }
    const info = { ctx: ctx({ missionId: 'mission02', outcome: 'win', flags: { zachraneno: true } }), hull: 1 }
    const data = { scenes: {}, outcomes }
    const s = recordWin(recordWin(emptyCrew(), info, data), info, data)
    expect(s.volby).toEqual({ m02: 'ano' })
    expect(s.members.comms.trust).toBe(2)
    expect(s.members.xo.trust).toBe(0)
  })
})

describe('zkušenost, zranění a zástup', () => {
  it('příští mise jde po hlavní linii; po boční operaci první nevyčištěná', () => {
    expect(nextMission('mission06')).toBe('mission07')
    expect(nextMission('mission11')).toBe('mission12')
    expect(nextMission('mission30')).toBeNull()
    expect(nextMission('side01', ['mission00', 'mission01'])).toBe('mission02')
  })

  it('každá vyhraná mise se počítá jednou', () => {
    const s = win(win(emptyCrew(), 'mission01'), 'mission01')
    for (const id of CREW_IDS) expect(s.members[id].missions).toEqual(['mission01'])
  })

  it('zraněný chybí (bez zkušenosti a bonusu) a po vyhrané misi se uzdraví', () => {
    let s = applyChoice(veterans(6), 'mission06', 'jdi')
    expect(crewBonus(s, 'mission06')).toEqual({ repair: 1.1, lock: 0.04 })
    expect(crewBonus(s, 'mission07')).toEqual({ repair: 1, lock: 0.04 })
    expect(kontext('mission07', s).wounded).toEqual(['engineer'])
    s = win(s, 'mission06') // výhra v šestce zranění pro sedmičku neruší
    expect(s.members.engineer.woundedFor).toBe('mission07')
    s = win(s, 'mission07')
    expect(s.members.engineer.woundedFor).toBeNull()
    expect(s.members.engineer.missions).not.toContain('mission07')
    expect(s.members.xo.missions).toContain('mission07')
  })

  it.each<[CrewId, Record<string, number>]>([
    ['engineer', { impellerAft: 0.2 }], ['tactical', { tubesPort: 0, energyStbd: 0 }],
    ['comms', { sensors: 0.3 }], ['xo', { pdlc: 0, cm: 0 }],
  ])('trup pod 25 %% zraní podle poškození: %s', (who, over) => {
    expect(woundedByDamage(sub(over))).toBe(who)
    const s = win(emptyCrew(), 'mission01', 0.2, over)
    expect(CREW_IDS.filter(id => s.members[id].woundedFor === 'mission02')).toEqual([who])
  })

  it('od 25 % trupu se nikdo nezraní', () => {
    const s = win(emptyCrew(), 'mission01', 0.25, { impellerAft: 0 })
    expect(CREW_IDS.every(id => s.members[id].woundedFor === null)).toBe(true)
  })
})

describe('vliv na boj', () => {
  const sc = SCENARIOS.mission06

  it('start bez záznamu nechá scénář beze změny', () => {
    expect(applyCrew(sc, loadCrew())).toEqual(sc)
  })

  it('flagy, poškození z volby a originál beze změny', () => {
    const before = structuredClone(sc)
    const jdi = applyCrew(sc, applyChoice(emptyCrew(), 'mission06', 'jdi'))
    expect(jdi.flags).toMatchObject({ 'choice:m06:jdi': true })
    expect(jdi.ships[0].subsystems).toEqual({ ...sc.ships[0].subsystems, impellerAft: 0.45 })
    const nikdo = applyCrew(sc, applyChoice(emptyCrew(), 'mission06', 'nikdo'))
    expect(nikdo.ships[0].subsystems).toEqual(sc.ships[0].subsystems)
    expect(sc).toEqual(before)
    const next = applyCrew(SCENARIOS.mission07, applyChoice(emptyCrew(), 'mission06', 'jdi'))
    expect(next.flags).toMatchObject({ 'crew:wounded:engineer': true, 'choice:m06:jdi': true })
    expect(next.ships[0].subsystems).toEqual(SCENARIOS.mission07.ships[0].subsystems)
  })

  it('dva stupně bonusu jen pro lodě hráče', () => {
    expect(crewBonus(veterans(2), 'x')).toEqual({ repair: 1, lock: 0 })
    expect(crewBonus(veterans(3), 'x')).toEqual({ repair: 1.05, lock: 0.02 })
    const out = applyCrew(sc, veterans(6))
    expect(out.ships[0].buffs).toEqual({ lockBonus: 0.04, lockUntil: 1e12, repairBonus: 1.1, repairUntil: 1e12 })
    for (const s of out.ships.filter(s => s.side !== 'player')) expect(s.buffs).toBeUndefined()
  })

  it('sehraná posádka od pěti vítězství nastaví flag', () => {
    expect(applyCrew(sc, veterans(4)).flags?.['crew:veterans']).toBeUndefined()
    expect(applyCrew(sc, veterans(5)).flags?.['crew:veterans']).toBe(true)
  })

  it('hlášení posádky se v logu podepíše jménem bez funkční předpony', () => {
    expect(crewLogText('engineer', 'Inženýr: impeler znovu online', false))
      .toBe('Tomáš „Chief“ Havel: impeler znovu online')
    expect(crewLogText('tactical', 'Tactical officer: target locked', true)).toBe('Dana Reyes: target locked')
    expect(crewLogText('engineer', 'Engineer: ring back', true, { 'crew:wounded:engineer': true }))
      .toBe('Nora Lindqvist: ring back')
    expect(crewLogText('station', 'Stanice: hlásím', false)).toBeNull()
  })

  it('bonusy se sčítají s veteránstvím flotily', () => {
    for (let i = 0; i < 5; i++) {
      recordMissionResult({ ships: [ship()] } as unknown as SimState)
    }
    const out = applyCrew(applyVeterancy(sc), veterans(6))
    expect(out.ships[0].buffs!.lockBonus).toBeCloseTo(0.14)
    expect(out.ships[0].buffs!.repairBonus).toBeCloseTo(1.4 * 1.1)
    expect(out.ships[0].buffs!.lockUntil).toBe(1e12)
    expect(out.ships[0].buffs!.repairUntil).toBe(1e12)
  })

  it('průběh bitvy bez bonusů je shodný (liší se jen flagy)', () => {
    const run = (scenario: Scenario): SimState => {
      const s = sim.create(structuredClone(scenario))
      for (let i = 0; i < 600; i++) sim.tick(s, 1)
      return s
    }
    const crew = applyChoice(emptyCrew(), 'mission06', 'nikdo')
    const a = run(sc)
    const b = run(applyCrew(sc, crew))
    expect(b.flags['choice:m06:nikdo']).toBe(true)
    delete b.flags['choice:m06:nikdo']
    expect(b).toEqual(a)
  })
})

describe('data scén', () => {
  const scenes = Object.entries(CREW_SCENES).flatMap(([mission, d]) =>
    [...(d.before ? [d.before] : []), ...d.after].map(s => [mission, s] as [string, Scene]))

  it('id scén jsou jedinečná', () => {
    const ids = scenes.map(([, s]) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(scenes)('%s: mluvčí existují a texty jsou v obou jazycích', (_m, scene) => {
    for (const lang of ['cs', 'en'] as const) expect(scene.place[lang]).toBeTruthy()
    for (const l of scene.lines) {
      expect(CHARACTERS[l.who], l.who).toBeTruthy()
      expect(l.text.cs && l.text.en, l.text.cs).toBeTruthy()
    }
  })

  it('po výhře zazní 4–9 replik ve všech větvích', () => {
    for (const [mission, d] of Object.entries(CREW_SCENES)) {
      for (const surrendered of [false, true]) {
        for (const trap of [false, true]) {
          for (const option of d.choice?.options.map(o => o.id) ?? ['']) {
            const c = ctx({
              missionId: mission, outcome: 'win', flags: trap ? { 'trap-sprung': true } : {},
              ships: [ship(), ship({ id: 2, side: 'enemy', surrendered, destroyed: !surrendered })],
              volby: d.choice ? { [d.choice.id]: option } : {},
            })
            const scene = pickScene(d.after, c)
            if (!scene) continue
            const n = lineIndexes(scene, c).length
            expect(n, `${scene.id} ${option}`).toBeGreaterThanOrEqual(4)
            expect(n, `${scene.id} ${option}`).toBeLessThanOrEqual(9)
          }
        }
      }
    }
  })
})

describe('rozhodnutí padlá uvnitř misí', () => {
  it('každá možnost má český i anglický text bez dlouhé pomlčky', () => {
    for (const volby of Object.values(OUTCOME_CHOICES)) {
      for (const o of volby.flatMap(ch => ch.options)) {
        expect(o.text?.cs, o.id).toBeTruthy()
        expect(o.text?.en, o.id).toBeTruthy()
        expect(`${o.text?.cs}${o.text?.en}`).not.toContain('—')
      }
    }
  })
})
