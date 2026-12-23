/**
 * Obsah scén posádky: každá mise má rozhovor po vítězství i porážce,
 * ve všech větvích 4–8 replik, a volby mají slyšitelný následek.
 * Spouštět: npx vitest run tests/posadkaSceny.test.ts
 */
import { describe, expect, it } from 'vitest'
import { CREW_SCENES, OUTCOME_CHOICES, type Scene, type When } from '../src/data/posadka'
import { SCENARIOS } from '../src/data/missions'
import type { ShipState } from '../src/sim/types'
import { lineIndexes, pickScene, type Kontext } from '../src/ui/posadka/vyber'

const MISSIONS = Array.from({ length: 11 }, (_, i) => `mission${String(i + 1).padStart(2, '0')}`)
const whens = (id: string): When[] => (CREW_SCENES[id].after)
  .flatMap(s => [s.when, ...s.lines.map(l => l.when)]).filter((w): w is When => !!w)

/** všechny kombinace okolností, na které se scény mise ptají */
function contexts(id: string, outcome: 'win' | 'lose'): Kontext[] {
  const ws = whens(id)
  const flags = [...new Set(ws.flatMap(w => [w.flag, w.notFlag]).filter((f): f is string => !!f))]
  const ships = [...new Set(ws.flatMap(w => [w.destroyed, w.notDestroyed, w.surrendered]))]
    .filter((n): n is number => n !== undefined)
  const volby = [...new Set(ws.flatMap(w => [w.choice, w.notChoice]).filter((c): c is string => !!c))]
  let out: Kontext[] = [{ missionId: id, outcome, flags: {}, ships: [], volby: {}, wounded: [] }]
  // konce finále se navzájem vylučují
  const endings = flags.filter(f => f.startsWith('ending-'))
  for (const f of flags.filter(f => !endings.includes(f))) {
    out = out.flatMap(c => [c, { ...c, flags: { ...c.flags, [f]: true } }])
  }
  if (endings.length) out = out.flatMap(c => endings.map(f => ({ ...c, flags: { ...c.flags, [f]: true } })))
  for (const n of ships) {
    const spec = SCENARIOS[id].ships.find(s => s.id === n) ?? SCENARIOS[id].ships[n - 1]
    const mk = (o: Partial<ShipState>) => ({ id: n, side: spec?.side ?? 'enemy', destroyed: false, surrendered: false, ...o } as ShipState)
    const states = [mk({}), mk({ destroyed: true }), mk({ surrendered: true })]
    out = out.flatMap(c => states.map(s => ({ ...c, ships: [...c.ships, s] })))
  }
  for (const v of volby) {
    const [k, o] = v.split(':')
    out = out.flatMap(c => [c, { ...c, volby: { ...c.volby, [k]: o } }])
  }
  if (ws.some(w => w.wounded || w.notWounded)) out = out.flatMap(c => [c, { ...c, wounded: ['engineer' as const] }])
  return out
}

describe('rozhovory posádky', () => {
  it.each(MISSIONS)('%s: po vítězství 4–8 replik v každé větvi', id => {
    for (const c of contexts(id, 'win')) {
      const scene = pickScene(CREW_SCENES[id].after, c)
      expect(scene, JSON.stringify(c)).not.toBeNull()
      const n = lineIndexes(scene!, c).length
      expect(n, `${scene!.id} ${JSON.stringify(c)}`).toBeGreaterThanOrEqual(4)
      expect(n, `${scene!.id} ${JSON.stringify(c)}`).toBeLessThanOrEqual(8)
    }
  })

  it.each(MISSIONS)('%s: po porážce se někdo ozve', id => {
    for (const c of contexts(id, 'lose')) {
      const scene = pickScene(CREW_SCENES[id].after, c)
      expect(scene && lineIndexes(scene, c).length).toBeGreaterThan(0)
    }
  })

  it('každá druhá mise má rozhodnutí, které je v dalších textech slyšet', () => {
    const source = JSON.stringify([CREW_SCENES, Object.values(SCENARIOS).map(s => s.triggers)])
    for (const id of ['mission02', 'mission04', 'mission06', 'mission08', 'mission10']) {
      const choice = CREW_SCENES[id].choice ?? OUTCOME_CHOICES[id]
      expect(choice, id).toBeDefined()
      expect(source, id).toContain(`${choice.id}:`)
    }
  })

  it('texty mají obě mutace a id scén se neopakují', () => {
    const scenes = Object.values(CREW_SCENES).flatMap(m => [m.before, ...m.after]).filter((s): s is Scene => !!s)
    expect(new Set(scenes.map(s => s.id)).size).toBe(scenes.length)
    for (const s of scenes) {
      for (const l of s.lines) {
        expect(l.text.cs.length).toBeGreaterThan(0)
        expect(l.text.en.length).toBeGreaterThan(0)
        expect(l.text.en).not.toBe(l.text.cs)
        expect(l.text.cs + l.text.en).not.toContain('—')
      }
    }
  })
})
