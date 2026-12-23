/**
 * Stálá posádka: jména v textech, podpisy replik, hlas v přepsaných misích,
 * délka hlášení, převod starých uložených her.
 * Spouštět: npx vitest run tests/posadka.test.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHARACTERS, signature } from '../src/data/characters'
import { SCENARIOS } from '../src/data/missions'
import { VO_LINES_EN } from '../src/data/voLinesEn'
import { migrateFleet } from '../src/ui/fleetlog'

const ROOT = new URL('..', import.meta.url).pathname
const CREW = ['xo', 'engineer', 'tactical', 'comms'] as const
/** mise s novými dialogy; přibývají po schválení (STOP 1) */
const REWRITTEN = Array.from({ length: 11 }, (_, i) => `mission${String(i + 1).padStart(2, '0')}`)

const comms = (id: string) => SCENARIOS[id].triggers.flatMap(t => t.actions)
  .filter(a => a.kind === 'comm')

describe('jednotná jména', () => {
  it('v textech kampaně nezbyla stará posádka ani sloučené lodě', () => {
    const files = ['docs/POVIDKA_PROLOG.md', 'docs/VO_LINES.md', 'docs/VO_SCRIPT.md',
      'src/data/story.ts', 'src/data/briefings.ts', 'src/data/missionTextEn.ts',
      ...readdirSync(`${ROOT}/src/data/missions`)
        .filter(f => /^mission\d+\.ts$/.test(f)).map(f => `src/data/missions/${f}`)]
    for (const f of files) {
      const text = readFileSync(`${ROOT}/${f}`, 'utf8')
        // vedlejší mise 3 má vlastní bitevní křižník Vanguard
        .replace(/battlecruiser ANS Vanguard/g, '')
      expect(text.match(/Marchov|Vellov|\bHale\b|Resolute|Vanguard|McAllan/g), f).toBeNull()
    }
  })

  it('stálá postava se podepisuje jménem, ne jen funkcí', () => {
    for (const id of [...CREW, 'rival']) {
      expect(signature(id, 'Role')).toBe(`${CHARACTERS[id].name} · role`)
    }
    expect(signature('station', 'Stanice')).toBe('Stanice')
  })
})

describe('přepsané mise', () => {
  it.each(REWRITTEN)('%s: každý z jádra mluví aspoň dvakrát', id => {
    for (const who of CREW) {
      expect(comms(id).filter(a => a.speaker === who).length, who).toBeGreaterThanOrEqual(2)
    }
  })

  it.each(REWRITTEN)('%s: replika má nejvýš dvě věty, žádný podpis v textu a EN překlad', id => {
    for (const a of comms(id).filter(x => x.speaker !== 'station' && x.speaker !== 'skipper')) {
      const sentences = a.text!.replace(/…/g, ',').split(/[.!?]+(?:\s|$)/).filter(Boolean)
      expect(sentences.length, a.text).toBeLessThanOrEqual(2)
      expect(a.text).not.toMatch(/^(První důstojník|Inženýr|Spojař|Taktický)/)
      expect(VO_LINES_EN[a.vo!], a.vo).toBeTruthy()
    }
  })

  it('oslovení prozradí mluvčího: kapitáne / šéfe / pane, Reyes neoslovuje', () => {
    const says = (who: string): string => REWRITTEN
      .flatMap(id => comms(id)).filter(a => a.speaker === who).map(a => a.text).join(' ')
    expect(says('xo')).not.toMatch(/šéfe|pane\b/)
    expect(says('engineer')).not.toMatch(/kapitáne|pane\b/)
    expect(says('comms')).not.toMatch(/kapitáne|šéfe/)
    expect(says('tactical')).not.toMatch(/kapitáne|šéfe|pane\b/)
  })
})

describe('starý deník flotily', () => {
  it('bitvy z Resolute a Vanguardu přejdou na Bastion', () => {
    const log = migrateFleet({
      ships: {
        'ANS Bastion': { classId: 'ca-bastion', battles: 1 },
        'ANS Resolute': { classId: 'ca-bastion', battles: 2 },
        'ANS Aurora': { classId: 'cl-sokol', battles: 1 },
      },
      lost: [{ name: 'ANS Vanguard', classId: 'ca-bastion' }], kills: 7,
    })
    expect(log.ships['ANS Bastion'].battles).toBe(3)
    expect(log.ships['ANS Resolute']).toBeUndefined()
    expect(log.ships['ANS Aurora'].battles).toBe(1)
    expect(log.lost).toEqual([])
    expect(log.kills).toBe(7)
    expect(migrateFleet(log)).toEqual(log) // podruhé už nic nemění
  })

  it('Hradba z mise 9 se převede jednou, další bitvy v misi 11 jí zůstanou', () => {
    const hradba = { 'ANS Hradba': { classId: 'ca-bastion', battles: 2 } }
    const old = migrateFleet({ ships: hradba, lost: [], kills: 0 })
    expect(old.ships['ANS Bastion'].battles).toBe(2)
    expect(old.ships['ANS Hradba']).toBeUndefined()
    const later = migrateFleet({ ...old, ships: { ...old.ships, ...hradba } })
    expect(later.ships['ANS Hradba'].battles).toBe(2)
    expect(later.ships['ANS Bastion'].battles).toBe(2)
  })

  it('bitevní křižník Vanguard z vedlejší mise zůstává', () => {
    const log = migrateFleet({
      ships: { 'ANS Vanguard': { classId: 'bc-praporec', battles: 1 } }, lost: [], kills: 0,
    })
    expect(log.ships['ANS Vanguard'].battles).toBe(1)
  })
})
