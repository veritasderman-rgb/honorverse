/**
 * Vliv posádky na boj — jen jako VSTUP scénáře (simulace se nemění):
 * flagy pro triggery, poškození lodi podle volby a malé bonusy zkušenosti.
 */
import { upravScenar } from '../../data/oblouk/varianty'
import { CREW_SCENES, type CrewId } from '../../data/posadka'
import type { Scenario, ShipBuffs, Subsystems } from '../../sim/types'
import { CREW_IDS, type CrewState } from './stav'

/** „prakticky permanentní" — stejně jako veteránství flotily */
const FOREVER = 1e12
/** vyhrané mise potřebné pro první a druhý stupeň bonusu */
export const BONUS_STEPS = [3, 6] as const

const step = (missions: number): 0 | 1 | 2 =>
  missions >= BONUS_STEPS[1] ? 2 : missions >= BONUS_STEPS[0] ? 1 : 0

/** od tolika společných vítězství se vybírá sada hlášek sehrané posádky */
export const VETERANS_AT = 5

export const REPAIR_MULT = [1, 1.05, 1.1] as const
export const LOCK_ADD = [0, 0.02, 0.04] as const

/** bonusy pro misi; zraněný žádný nedává. Spojař a první důstojnice čísla nemají. */
export function crewBonus(crew: CrewState, missionId: string): { repair: number; lock: number } {
  const of = (id: CrewId): 0 | 1 | 2 =>
    crew.members[id].woundedFor === missionId ? 0 : step(crew.members[id].missions.length)
  return { repair: REPAIR_MULT[of('engineer')], lock: LOCK_ADD[of('tactical')] }
}

const fullSubsystems = (): Subsystems => ({
  impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1,
  tubesPort: 1, tubesStbd: 1, energyPort: 1, energyStbd: 1,
  pdlc: 1, cm: 1, sensors: 1, ecm: 1,
})

/** vrátí KLON scénáře s posádkou; originál nemění */
export function applyCrew(scenario: Scenario, crew: CrewState): Scenario {
  const clone = structuredClone(scenario)
  const flags: Record<string, boolean> = { ...clone.flags }
  for (const [choice, option] of Object.entries(crew.volby)) flags[`choice:${choice}:${option}`] = true
  for (const id of CREW_IDS) {
    if (crew.members[id].woundedFor === clone.id) flags[`crew:wounded:${id}`] = true
  }
  if (CREW_IDS.some(id => crew.members[id].missions.length >= VETERANS_AT)) flags['crew:veterans'] = true
  if (Object.keys(flags).length > 0) clone.flags = flags
  upravScenar(clone, flags)

  const choice = CREW_SCENES[clone.id]?.choice
  const damage = choice?.options.find(o => o.id === crew.volby[choice.id])?.subsystems
  const first = clone.ships[0]
  if (damage && first) first.subsystems = { ...(first.subsystems ?? fullSubsystems()), ...damage }

  const { repair, lock } = crewBonus(crew, clone.id)
  if (repair === 1 && lock === 0) return clone
  for (const spec of clone.ships) {
    if (spec.side !== 'player') continue
    const b: ShipBuffs = spec.buffs
      ? { ...spec.buffs }
      : { lockBonus: 0, lockUntil: 0, repairBonus: 1, repairUntil: 0 }
    // neaktivní buff (until 0) se nepočítá; platný se sčítá a zůstává trvalý
    if (lock > 0) {
      b.lockBonus = (b.lockUntil > 0 ? b.lockBonus : 0) + lock
      b.lockUntil = FOREVER
    }
    if (repair > 1) {
      b.repairBonus = (b.repairUntil > 0 ? b.repairBonus : 1) * repair
      b.repairUntil = FOREVER
    }
    spec.buffs = b
  }
  return clone
}
