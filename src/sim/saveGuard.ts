/**
 * Lehká strukturální validace uloženého SimState před obnovou mise.
 * Není to úplné schéma — hlídá jen přítomnost a typy polí, bez kterých by
 * worker/engine po obnově spadl (save ze starší verze s jiným tvarem).
 */
import { SHIP_CLASSES } from '../data/defs'
import { SCENARIOS } from '../data/missions'

/** Verze formátu savu; při změně tvaru SimState/MissionSave ji zvyšte. */
export const SAVE_VERSION = 1

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isVec = (x: unknown): boolean => isObj(x) && isNum(x.x) && isNum(x.y)
const SIDES = ['player', 'enemy', 'neutral']

function validShip(s: unknown): boolean {
  if (!isObj(s)) return false
  return isNum(s.id) && SIDES.includes(s.side as string)
    && typeof s.classId === 'string' && s.classId in SHIP_CLASSES
    && isVec(s.pos) && isVec(s.vel) && isNum(s.heading) && isNum(s.hull)
    && (s.nav === null || (isObj(s.nav) && typeof s.nav.kind === 'string'))
    && isObj(s.subsystems) && typeof s.destroyed === 'boolean'
}

function validMissile(m: unknown): boolean {
  return isObj(m) && isNum(m.id) && isVec(m.pos) && isVec(m.vel) && isNum(m.targetId)
}

/** true, pokud `state` má tvar, který worker po obnově unese */
export function isValidSimState(state: unknown): boolean {
  if (!isObj(state)) return false
  if (!isNum(state.t) || !isNum(state.nextId)) return false
  if (!isObj(state.rng) || !isNum(state.rng.s)) return false
  if (typeof state.scenarioId !== 'string' || !(state.scenarioId in SCENARIOS)) return false
  if (state.outcome !== 'running' && state.outcome !== 'win' && state.outcome !== 'lose') return false
  if (!Array.isArray(state.ships) || !state.ships.every(validShip)) return false
  if (!Array.isArray(state.missiles) || !state.missiles.every(validMissile)) return false
  if (!Array.isArray(state.events) || !Array.isArray(state.pendingComms)) return false
  if (!Array.isArray(state.objectives)) return false
  if (!isObj(state.flags)) return false
  const c = state.contacts
  if (!isObj(c) || !SIDES.every(k => Array.isArray(c[k]))) return false
  if (state.firedTriggers !== undefined && !Array.isArray(state.firedTriggers)) return false
  return true
}

/** true, pokud celý uložený objekt (verze + mise + stav) je obnovitelný */
export function isValidMissionSave(save: unknown): boolean {
  return isObj(save) && save.v === SAVE_VERSION
    && typeof save.missionId === 'string' && isNum(save.t)
    && isValidSimState(save.state)
}
