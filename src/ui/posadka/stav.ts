/**
 * Stav posádky: důvěra, zkušenost, zranění, volby a přečtené scény.
 * Čisté funkce (vracejí nový stav) + tenká vrstva nad localStorage
 * (klíč 'wob-posadka'). Chybějící či poškozený záznam = výchozí stav.
 */
import { CAMPAIGN_NODES } from '../../data/campaign'
import {
  CREW_SCENES, OUTCOME_CHOICES, type CrewId, type MissionOutcomeChoice, type MissionScenes,
} from '../../data/posadka'
import type { Subsystems } from '../../sim/types'
import { matches, type Kontext } from './vyber'

const KEY = 'wob-posadka'

export const CREW_IDS: readonly CrewId[] = ['xo', 'engineer', 'tactical', 'comms']
export const TRUST_LIMIT = 5
/** pod tímto zlomkem trupu si vyhraná mise vyžádá lehké zranění */
export const HULL_WOUND = 0.25

export interface CrewMember {
  trust: number
  /** vyhrané mise, které s kapitánem odlétal (každá jednou) */
  missions: string[]
  /** id mise, ve které je zraněný */
  woundedFor: string | null
}

export interface HistoryEntry {
  mission: string
  /** 'before' = rozhovor před misí */
  outcome: 'win' | 'lose' | 'before'
  sceneId: string
  /** pořadí replik, které tehdy zazněly (při dalším čtení se ukážou tytéž) */
  lines: number[]
}

export interface CrewState {
  v: 1
  members: Record<CrewId, CrewMember>
  volby: Record<string, string>
  seen: string[]
  history: HistoryEntry[]
}

/** data, proti kterým se volby vyhodnocují (testy si smějí dát vlastní) */
export interface CrewData {
  scenes: Record<string, MissionScenes>
  outcomes: Record<string, MissionOutcomeChoice[]>
}
const DATA: CrewData = { scenes: CREW_SCENES, outcomes: OUTCOME_CHOICES }

const member = (): CrewMember => ({ trust: 0, missions: [], woundedFor: null })

export const emptyCrew = (): CrewState => ({
  v: 1,
  members: { xo: member(), engineer: member(), tactical: member(), comms: member() },
  volby: {}, seen: [], history: [],
})

const clampTrust = (n: number): number =>
  Math.max(-TRUST_LIMIT, Math.min(TRUST_LIMIT, Math.round(n)))

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const strings = (x: unknown): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : []

export function parseCrew(raw: string | null): CrewState {
  const out = emptyCrew()
  if (!raw) return out
  try {
    const p: unknown = JSON.parse(raw)
    if (!isObj(p) || p.v !== 1) return out
    const members = isObj(p.members) ? p.members : {}
    for (const id of CREW_IDS) {
      const m = members[id]
      if (!isObj(m)) continue
      out.members[id] = {
        trust: typeof m.trust === 'number' && Number.isFinite(m.trust) ? clampTrust(m.trust) : 0,
        missions: strings(m.missions),
        woundedFor: typeof m.woundedFor === 'string' ? m.woundedFor : null,
      }
    }
    if (isObj(p.volby)) {
      for (const [k, v] of Object.entries(p.volby)) if (typeof v === 'string') out.volby[k] = v
    }
    out.seen = strings(p.seen)
    if (Array.isArray(p.history)) {
      out.history = p.history.filter((h): h is HistoryEntry => isObj(h)
        && typeof h.mission === 'string' && typeof h.sceneId === 'string'
        && (h.outcome === 'win' || h.outcome === 'lose' || h.outcome === 'before')
        && Array.isArray(h.lines) && h.lines.every(n => Number.isInteger(n)))
    }
    return out
  } catch { return emptyCrew() }
}

export function loadCrew(): CrewState {
  try { return parseCrew(localStorage.getItem(KEY)) } catch { return emptyCrew() }
}
export function saveCrew(s: CrewState): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* noop */ }
}
export function resetCrew(): void {
  try { localStorage.removeItem(KEY) } catch { /* noop */ }
}

const mainLine = (): string[] => CAMPAIGN_NODES.filter(n => !n.optional).map(n => n.id)

/** kampaňová mise po dané; po boční operaci první nevyčištěná z hlavní linie */
export function nextMission(id: string, cleared: readonly string[] = []): string | null {
  const line = mainLine()
  const i = line.indexOf(id)
  if (i >= 0) return line[i + 1] ?? null
  return line.find(m => !cleared.includes(m)) ?? null
}

/** důvěra = součet všech platných voleb, takže přepsaná volba se nesčítá */
function trustFrom(volby: Record<string, string>, data: CrewData): Record<CrewId, number> {
  const sum: Record<CrewId, number> = { xo: 0, engineer: 0, tactical: 0, comms: 0 }
  const choices = [
    ...Object.values(data.scenes).flatMap(s => (s.choice ? [s.choice] : [])),
    ...Object.values(data.outcomes).flat(),
  ]
  for (const ch of choices) {
    const opt = ch.options.find(o => o.id === volby[ch.id])
    for (const id of CREW_IDS) sum[id] += opt?.trust?.[id] ?? 0
  }
  for (const id of CREW_IDS) sum[id] = clampTrust(sum[id])
  return sum
}

function retrust(s: CrewState, data: CrewData): void {
  const trust = trustFrom(s.volby, data)
  for (const id of CREW_IDS) s.members[id].trust = trust[id]
}

/** volba v rozhovoru před misí; předchozí volba téže věci se tím ruší */
export function applyChoice(
  state: CrewState, missionId: string, optionId: string,
  cleared: readonly string[] = [], data: CrewData = DATA,
): CrewState {
  const choice = data.scenes[missionId]?.choice
  const opt = choice?.options.find(o => o.id === optionId)
  if (!choice || !opt) return state
  const s = structuredClone(state)
  const next = nextMission(missionId, cleared)
  const prev = choice.options.find(o => o.id === s.volby[choice.id])
  if (prev?.wounds && s.members[prev.wounds].woundedFor === next) {
    s.members[prev.wounds].woundedFor = null
  }
  s.volby[choice.id] = opt.id
  if (opt.wounds && next) s.members[opt.wounds].woundedFor = next
  retrust(s, data)
  return s
}

/** koho zraní zničená loď: skupina subsystémů s nejnižším průměrem */
export function woundedByDamage(sub: Subsystems): CrewId {
  const groups: [CrewId, number[]][] = [
    ['engineer', [sub.impellerFwd, sub.impellerAft]],
    ['tactical', [sub.tubesPort, sub.tubesStbd, sub.energyPort, sub.energyStbd]],
    ['comms', [sub.sensors, sub.ecm]],
    ['xo', [sub.sidewallPort, sub.sidewallStbd, sub.pdlc, sub.cm]],
  ]
  let best: CrewId = 'engineer'
  let low = Infinity
  for (const [id, vals] of groups) {
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length
    if (avg < low) { low = avg; best = id }
  }
  return best
}

export interface WinInfo {
  /** kontext právě dohrané mise (pro rozhodnutí padlá v ní) */
  ctx: Kontext
  /** trup a subsystémy hráčovy lodi na konci */
  hull: number
  subsystems?: Subsystems
  cleared?: readonly string[]
}

/** vyhraná kampaňová mise: zkušenost, uzdravení, nové zranění, rozhodnutí */
export function recordWin(state: CrewState, info: WinInfo, data: CrewData = DATA): CrewState {
  const s = structuredClone(state)
  const { missionId } = info.ctx
  const line = mainLine()
  for (const id of CREW_IDS) {
    const m = s.members[id]
    if (m.woundedFor !== missionId && !m.missions.includes(missionId)) m.missions.push(missionId)
    if (m.woundedFor === null) continue
    // uzdraví se po své misi (nebo po kterékoli pozdější z hlavní linie)
    const wound = line.indexOf(m.woundedFor)
    if (m.woundedFor === missionId || (wound >= 0 && line.indexOf(missionId) >= wound)) m.woundedFor = null
  }
  const next = nextMission(missionId, [...(info.cleared ?? []), missionId])
  if (next && info.subsystems && info.hull < HULL_WOUND) {
    s.members[woundedByDamage(info.subsystems)].woundedFor = next
  }
  const made = (data.outcomes[missionId] ?? []).flatMap(ch => {
    const opt = ch.options.find(o => matches(o.when, info.ctx))
    return opt ? [[ch.id, opt.id] as const] : []
  })
  for (const [id, option] of made) s.volby[id] = option
  if (made.length > 0) retrust(s, data)
  return s
}

/** scéna přečtená (nebo přeskočená): do seen a do historie bez duplicit */
export function markSeen(state: CrewState, entry: HistoryEntry): CrewState {
  const s = structuredClone(state)
  if (!s.seen.includes(entry.sceneId)) s.seen.push(entry.sceneId)
  const i = s.history.findIndex(h => h.mission === entry.mission && h.sceneId === entry.sceneId)
  if (i >= 0) s.history[i] = entry
  else s.history.push(entry)
  return s
}

/** volno v doku: zraněný se uzdraví dřív */
export function uzdrav(state: CrewState, id: CrewId): CrewState {
  const s = structuredClone(state)
  s.members[id].woundedFor = null
  return s
}
