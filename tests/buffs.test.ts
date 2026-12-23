/** Trvalý bonus přežije dočasnou událost v boji. Spouštět: npx vitest run tests/buffs.test.ts */
import { describe, expect, it } from 'vitest'
import { giveLock, giveRepair, lockBonusAt, repairBonusAt } from '../src/sim/buffs'

describe('bonusy lodi', () => {
  it('trvalý bonus platí i po vypršení dočasného, i když přijdou dva po sobě', () => {
    const b = { lockBonus: 0.04, lockUntil: 1e12, repairBonus: 1.1, repairUntil: 1e12 }
    giveLock(b, 0.2, 600); giveRepair(b, 4, 300)
    giveLock(b, 0.2, 700)
    expect(lockBonusAt(b, 650)).toBe(0.2)
    expect(lockBonusAt(b, 800)).toBe(0.04)
    expect(repairBonusAt(b, 100)).toBe(4)
    expect(repairBonusAt(b, 400)).toBe(1.1)
  })
  it('bez trvalého bonusu se po vypršení vrací základ', () => {
    const b = { lockBonus: 0, lockUntil: 0, repairBonus: 1, repairUntil: 0 }
    giveLock(b, 0.2, 600); giveRepair(b, 4, 300)
    expect([lockBonusAt(b, 600), repairBonusAt(b, 300)]).toEqual([0, 1])
  })
})
