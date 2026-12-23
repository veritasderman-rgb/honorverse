import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { BASTION, upravScenar, upravText } from '../src/data/oblouk/varianty'
import { missionStory } from '../src/data/story'

describe('mise 15: Bastion místo Hradby', () => {
  const uprav = (flags?: Record<string, boolean>) => {
    const s = structuredClone(SCENARIOS.mission15)
    upravScenar(s, flags)
    return s
  }
  it('bez volby zůstává Hradba', () => {
    expect(uprav().ships[0].name).toBe('ANS Hradba')
    expect(uprav({ 'choice:m09b:padl': true }).briefing).toContain('ANS Hradba')
  })
  it('s přeživším Bastionem se přejmenuje loď, briefing i prolog', () => {
    const s = uprav({ [BASTION]: true })
    expect(s.ships[0].name).toBe('ANS Bastion')
    expect(s.briefing).not.toContain('Hradb')
    const prolog = upravText('mission15', missionStory('mission15')!.prolog, { [BASTION]: true })
    expect(prolog).toContain('Bastion')
    expect(prolog).not.toContain('Hradb')
  })
})
