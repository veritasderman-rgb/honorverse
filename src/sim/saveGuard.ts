/**
 * Lehká strukturální validace uloženého SimState před obnovou mise.
 * Není to úplné schéma — hlídá jen přítomnost a typy polí, bez kterých by
 * worker/engine po obnově spadl (save ze starší verze s jiným tvarem).
 */
import { MISSILES, SHIP_CLASSES } from '../data/defs'
import { SCENARIOS } from '../data/missions'

/** Verze formátu savu; při změně tvaru SimState/MissionSave ji zvyšte. */
export const SAVE_VERSION = 1

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isVec = (x: unknown): boolean => isObj(x) && isNum(x.x) && isNum(x.y)
  && (x.z === undefined || isNum(x.z))
const SIDES = ['player', 'enemy', 'neutral']

function validShip(s: unknown): boolean {
  if (!isObj(s)) return false
  return isNum(s.id) && SIDES.includes(s.side as string)
    && typeof s.classId === 'string' && s.classId in SHIP_CLASSES
    && isVec(s.pos) && isVec(s.vel) && isNum(s.heading) && isNum(s.hull)
    && (s.nav === null || (isObj(s.nav) && typeof s.nav.kind === 'string'))
    && validSubsystems(s.subsystems) && typeof s.destroyed === 'boolean'
    && isNum(s.throttle) && isNum(s.missiles) && isNum(s.pods) && isNum(s.cms)
    && isNum(s.decoys) && isNum(s.tubeCooldown) && isNum(s.energyCooldown)
    && typeof s.wedgeOn === 'boolean' && typeof s.activeSensors === 'boolean'
    && typeof s.decoyActive === 'boolean' && typeof s.surrendered === 'boolean'
    && isNum(s.lastSurrenderDemandAt) && typeof s.doctrine === 'string'
    && validFireControl(s.fireControl) && validBuffs(s.buffs)
    && Array.isArray(s.terminalTimes) && validShipExtras(s)
}

const optional = (x: unknown, ok: (v: unknown) => boolean): boolean => x === undefined || ok(x)

/** volitelná pole scénářových mechanik (starší savy je nemají) */
const validShipExtras = (s: Record<string, unknown>): boolean =>
  optional(s.missileQuality, isNum) && optional(s.pitch, isNum) && optional(s.wedgeSpinUp, isNum)
  && optional(s.echo, e => isObj(e) && typeof e.classId === 'string' && e.classId in SHIP_CLASSES)
  && optional(s.mine, m => isObj(m) && isNum(m.range) && isNum(m.missiles))
  && optional(s.inspect, i => isObj(i) && (i.reply === 'comply' || i.reply === 'run'))
  && optional(s.personality, p => ['cautious', 'aggressive', 'spammer', 'cunning'].includes(p as string))

const validArrival = (a: unknown): boolean =>
  isObj(a) && isNum(a.at) && Array.isArray(a.ships) && a.ships.every(s =>
    isObj(s) && typeof s.classId === 'string' && s.classId in SHIP_CLASSES
    && SIDES.includes(s.side as string) && isVec(s.pos) && isVec(s.vel))

const validHold = (h: unknown): boolean =>
  isObj(h) && isVec(h.center) && isNum(h.radius) && isNum(h.need) && isNum(h.elapsed) && isNum(h.lastT)

const SUBSYS_KEYS = ['impellerFwd', 'impellerAft', 'sidewallPort', 'sidewallStbd',
  'tubesPort', 'tubesStbd', 'energyPort', 'energyStbd', 'pdlc', 'cm', 'sensors', 'ecm']
const FC_MODES = ['hold', 'auto', 'nearest', 'biggest', 'spread']

const validSubsystems = (x: unknown): boolean =>
  isObj(x) && SUBSYS_KEYS.every(k => isNum(x[k]))
const validFireControl = (x: unknown): boolean =>
  isObj(x) && FC_MODES.includes(x.mode as string)
  && (x.targetId === null || isNum(x.targetId)) && isNum(x.salvoSize)
  && (isNum(x.driveMode) || typeof x.driveMode === 'string') && typeof x.engaged === 'boolean'
const validBuffs = (x: unknown): boolean =>
  isObj(x) && isNum(x.lockBonus) && isNum(x.lockUntil)
  && isNum(x.repairBonus) && isNum(x.repairUntil)

function validMissile(m: unknown): boolean {
  return isObj(m) && isNum(m.id) && SIDES.includes(m.side as string)
    && typeof m.def === 'string' && m.def in MISSILES
    && isVec(m.pos) && isVec(m.vel) && isNum(m.targetId)
    && (isNum(m.mode) || typeof m.mode === 'string') && typeof m.phase === 'string'
    && isNum(m.driveRemaining) && isNum(m.lock) && isNum(m.salvoId)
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
  if (!optional(state.triggers, a => Array.isArray(a) && a.every(t =>
    isObj(t) && typeof t.id === 'string' && Array.isArray(t.conditions) && Array.isArray(t.actions)))) return false
  if (!optional(state.pendingArrivals, a => Array.isArray(a) && a.every(validArrival))) return false
  if (!optional(state.rules, isObj)) return false
  if (!optional(state.cover, c => Array.isArray(c)
    && c.every(f => isObj(f) && isVec(f.center) && isNum(f.radius)))) return false
  if (!optional(state.holds, h => isObj(h) && Object.values(h).every(validHold))) return false
  return true
}

/** true, pokud celý uložený objekt (verze + mise + stav) je obnovitelný */
export function isValidMissionSave(save: unknown): boolean {
  return isObj(save) && save.v === SAVE_VERSION
    && typeof save.missionId === 'string' && isNum(save.t)
    && isValidSimState(save.state)
}
