/**
 * Pravidla žebříčku — čistá validace zápisu i načtených dat.
 * Není to ochrana (klienta lze obejít): autoritou je databáze, stejná
 * pravidla vynucuje supabase/migrations/20261221120000_ochrana_zebricku.sql.
 * Shodu tabulky misí s SQL hlídá tests/leaderboard.test.ts.
 */
import { zOblouku } from '../data/oblouk'
import { CROSSING_POINTS_CAP } from '../sim/constants'
import { scoreMission } from '../sim/score'
import type { LeaderRow, OverallRow, ScoreEntry } from './leaderboard'

/** nejvyšší počet splnitelných cílů mise (včetně přidaných za běhu) */
export const MAX_OBJECTIVES: Record<string, number> = {
  mission00: 2, mission01: 2, mission02: 2, mission03: 2, mission04: 3, mission05: 2,
  mission06: 1, mission07: 2, mission08: 2, mission09: 2, mission10: 2, mission11: 3,
  side01: 2, side02: 2, side03: 1,
  ...zOblouku(b => b.skore.maxCilu),
}

/** nejvyšší násobič výzvy denní bitvy (ui/mezimise/vyzvy) */
export const DENNI_NASOBIC_MAX = 1.4

/** „daily-RRRR-MM-DD" se skutečným datem */
export function jeDenniId(id: string): boolean {
  const m = /^daily-(\d{4}-\d{2}-\d{2})$/.exec(id)
  if (!m) return false
  const d = new Date(`${m[1]}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(m[1])
}

/** strop skóre mise = bezchybný průběh podle scoreMission; null = neznámá mise */
export function maxScore(missionId: string): number | null {
  if (jeDenniId(missionId)) {
    return Math.round((CROSSING_POINTS_CAP + scoreMission({
      missionId, outcome: 'win', t: 1, objectivesDone: 1, ownLosses: 0, launched: 1, hits: 1,
    }).total) * DENNI_NASOBIC_MAX)
  }
  if (!Object.hasOwn(MAX_OBJECTIVES, missionId)) return null
  return scoreMission({
    missionId, outcome: 'win', t: 1, objectivesDone: MAX_OBJECTIVES[missionId],
    ownLosses: 0, launched: 1, hits: 1,
  }).total
}

export const NICK_MIN = 2
export const NICK_MAX = 24
export const MAX_TIME_S = 1_000_000
export const MAX_LOSSES = 100
export const MAX_LAUNCHED = 100_000

/** řídicí znaky, HTML metaznaky a neviditelné/směrové znaky Unicode */
const NICK_FORBIDDEN = /[\u0000-\u001f\u007f-\u009f<>&"`\\\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/

export type NickError = 'length' | 'chars'

/** délka se počítá ve znacích Unicode (jako char_length v Postgresu) */
export function checkNickname(nick: string): NickError | null {
  const n = [...nick].length
  if (n < NICK_MIN || n > NICK_MAX || nick !== nick.trim()) return 'length'
  return NICK_FORBIDDEN.test(nick) ? 'chars' : null
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)
}

const intIn = (v: unknown, min: number, max: number): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

const FIELDS = [
  'mission_id', 'nickname', 'email', 'consent', 'score', 'time_s', 'losses', 'launched', 'hits',
]

/** je zápis takový, jaký hra umí vytvořit? (neznámá pole = ne) */
export function isValidEntry(v: unknown): v is ScoreEntry {
  if (typeof v !== 'object' || v === null) return false
  if (Object.keys(v).some(k => !FIELDS.includes(k))) return false
  const e = v as Record<string, unknown>
  if (typeof e.mission_id !== 'string' || typeof e.nickname !== 'string') return false
  const max = maxScore(e.mission_id)
  return max !== null
    && checkNickname(e.nickname) === null
    && typeof e.consent === 'boolean'
    && (e.email === null || (typeof e.email === 'string' && e.consent && isValidEmail(e.email)))
    && intIn(e.score, 1, max)
    && intIn(e.time_s, 1, MAX_TIME_S)
    && intIn(e.losses, 0, MAX_LOSSES)
    && intIn(e.launched, 0, MAX_LAUNCHED)
    && intIn(e.hits, 0, e.launched as number)
}

// ---------- načtená data (starší zápisy pravidla výše splňovat nemusí) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const shownNick = (s: string): string => [...s].slice(0, NICK_MAX).join('')

/** null = odpověď není seznam; řádky se špatnými typy se zahodí */
export function parseLeaderRows(v: unknown): LeaderRow[] | null {
  if (!Array.isArray(v)) return null
  return v.flatMap(r => isObj(r) && typeof r.nickname === 'string'
    && isNum(r.score) && isNum(r.time_s) && isNum(r.losses)
    ? [{
      nickname: shownNick(r.nickname), score: r.score, time_s: r.time_s, losses: r.losses,
      created_at: typeof r.created_at === 'string' ? r.created_at : '',
    }]
    : [])
}

export function parseOverallRows(v: unknown): OverallRow[] | null {
  if (!Array.isArray(v)) return null
  return v.flatMap(r => isObj(r) && typeof r.nickname === 'string' && isNum(r.total) && isNum(r.missions)
    ? [{ nickname: shownNick(r.nickname), total: r.total, missions: r.missions }]
    : [])
}
