import { describe, expect, it } from 'vitest'
import { CHARACTERS } from '../src/data/characters'
import { osudy } from '../src/ui/mezimise/zaver'
import { TEXTY } from '../src/ui/texty/zaver'

describe('závěr tažení', () => {
  const vetve = [{}, { m18: 'rozbit', m08: 'ztratil', m10a: 'mrtev', m28: 'castecne', m29: 'znicen' },
    { m18: 'udrzen', m08: 'kryl', m10a: 'zije', m28: 'vsichni', m29: 'kapitulace' }]
  it('každý osud má jméno i text v obou jazycích', () => {
    for (const v of vetve) {
      for (const [kdo, text] of osudy(v as Record<string, string>)) {
        expect(CHARACTERS[kdo] ?? TEXTY[kdo], kdo).toBeDefined()
        expect(TEXTY[text]?.cs, text).toBeTruthy()
        expect(TEXTY[text]?.en, text).toBeTruthy()
      }
    }
  })
  it('mrtví a živí se nepletou', () => {
    const klice = (v: Record<string, string>) => osudy(v).map(x => x[0])
    expect(klice({ m08: 'ztratil', m10a: 'mrtev' })).toEqual(expect.arrayContaining(['morag', 'ortizova']))
    expect(klice({ m08: 'ztratil', m10a: 'mrtev' })).not.toContain('claymore')
    expect(klice({})).toEqual(expect.arrayContaining(['claymore', 'rival']))
  })
})
