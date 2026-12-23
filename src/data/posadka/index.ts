/** Scény a volby posádky podle id mise. */
import { sceny01 } from './sceny01'
import { sceny06 } from './sceny06'
import type { MissionOutcomeChoice, MissionScenes } from './typy'

export * from './typy'

export const CREW_SCENES: Record<string, MissionScenes> = {
  mission01: sceny01,
  mission06: sceny06,
}

/** rozhodnutí, která padnou uvnitř mise a posádka si je pamatuje */
export const OUTCOME_CHOICES: Record<string, MissionOutcomeChoice> = {}
