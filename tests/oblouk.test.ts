/**
 * Mise 12–30: úplnost balíků (texty, scény, uzly, následky voleb).
 * Spouštět: npx vitest run tests/oblouk.test.ts
 */
import { describe, expect, it } from 'vitest'
import { CAMPAIGN_NODES } from '../src/data/campaign'
import { OBLOUK } from '../src/data/oblouk'

const MLUVI: [string, string[]][] = [
  ['Halvorsen', ['xo']], ['Havel nebo Lindqvistová', ['engineer', 'lindqvist']],
  ['Reyes', ['tactical']], ['Okafor', ['comms']],
]

describe('balíky misí 12–30', () => {
  it('id jdou po sobě a každá mise navazuje na předchozí', () => {
    OBLOUK.forEach((b, i) => {
      expect(b.scenario.id).toBe(`mission${12 + i}`)
      expect(b.uzel.requires).toBe(`mission${11 + i}`)
    })
    expect(new Set(CAMPAIGN_NODES.map(n => `${n.x}:${n.y}`)).size).toBe(CAMPAIGN_NODES.length)
  })

  for (const b of OBLOUK) {
    const { scenario: s } = b
    const akce = s.triggers.flatMap(t => t.actions)
    describe(`${s.id} ${s.title}`, () => {
      it('každý text má angličtinu a v boji nejvýš dvě věty', () => {
        const texty = [...akce.map(a => a.text), ...s.ships.map(l => l.desc)].filter((x): x is string => !!x)
        for (const x of texty) {
          expect(b.texty[x], x).toBeTruthy()
          expect(b.texty[x]).not.toBe(x)
          expect(x + b.texty[x], x).not.toContain('—')
        }
        for (const a of akce.filter(a => a.kind === 'comm')) {
          const vet = a.text!.replace(/…/g, ',').split(/[.!?]+["“”]?(?:\s|$)/).filter(Boolean).length
          expect(vet, a.text).toBeLessThanOrEqual(2)
        }
        for (const c of s.objectives) expect(b.en.objectives[c.id], c.id).toBeTruthy()
      })

      it('jádro posádky mluví aspoň dvakrát, Soames aspoň jednou', () => {
        const kdo = akce.filter(a => a.kind === 'comm').map(a => a.speaker as string)
        for (const [jmeno, ids] of MLUVI) {
          expect(kdo.filter(k => ids.includes(k)).length, jmeno).toBeGreaterThanOrEqual(2)
        }
        expect(kdo).toContain('soames')
      })

      it('volby se ozvou v pozdějších misích', () => {
        const volby = [b.scenes.choice, ...(b.outcomes ?? [])].filter(v => !!v)
        const pozdeji = JSON.stringify(OBLOUK.filter(x => x.scenario.id > s.id).map(x => [x.scenario.triggers, x.scenes]))
        for (const v of volby) {
          if (OBLOUK.at(-1)?.scenario.id === 'mission30') expect(pozdeji, v.id).toContain(`${v.id}:`)
        }
      })
    })
  }
})
