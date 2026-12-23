/** Texty k namluvení (hlášky z VO_LINES.md, příběh ze story.ts) — sdílí je skript a test. */
import { readFileSync } from 'node:fs'
import {
  CAMPAIGN_INTRO, CAMPAIGN_INTRO_EN, CINEMATIC_LINES, CINEMATIC_LINES_EN,
  DEFEAT_GENERIC, DEFEAT_GENERIC_EN, MISSION_STORY, MISSION_STORY_EN,
} from '../src/data/story'

type Pair = { cs: string; en: string }
export interface VoTexts { lines: Record<string, Pair>; story: Record<string, Pair> }

/** hlášky ze skriptu VO_LINES.md (nadpis s id, řádky CS a EN) */
export function lineTexts(): Record<string, Pair> {
  const out: Record<string, Pair> = {}
  const md = readFileSync(new URL('../docs/VO_LINES.md', import.meta.url), 'utf8')
  for (const m of md.matchAll(/^\*\*`([\w-]+)`.*\n- CS: (.+)\n- EN: (.+)$/gm)) {
    out[m[1]] = { cs: m[2].trim(), en: m[3].trim() }
  }
  return out
}

export function currentTexts(): VoTexts {
  const story: Record<string, Pair> = {
    'intro': { cs: CAMPAIGN_INTRO, en: CAMPAIGN_INTRO_EN },
    'cinematic': { cs: CINEMATIC_LINES.join(' '), en: CINEMATIC_LINES_EN.join(' ') },
    'defeat-generic': { cs: DEFEAT_GENERIC, en: DEFEAT_GENERIC_EN },
  }
  for (const [id, cs] of Object.entries(MISSION_STORY)) {
    const en = MISSION_STORY_EN[id]
    story[`${id}-prolog`] = { cs: cs.prolog, en: en.prolog }
    story[`${id}-epilog`] = { cs: cs.epilog, en: en.epilog }
    if (cs.epilogLose) story[`${id}-epiloglose`] = { cs: cs.epilogLose, en: en.epilogLose ?? '' }
    for (const [flag, text] of Object.entries(cs.epilogByFlag ?? {})) {
      story[`${id}-epilog-${flag}`] = { cs: text, en: en.epilogByFlag?.[flag] ?? '' }
    }
  }
  return { lines: lineTexts(), story }
}

/** klíče, jejichž dnešní text se liší od namluveného (nebo namluvený není) */
export function silentKeys(now: VoTexts, recorded: VoTexts): { lines: string[]; story: string[] } {
  const diff = (a: Record<string, Pair>, b: Record<string, Pair>): string[] =>
    Object.keys(a).filter(k => a[k].cs !== b[k]?.cs || a[k].en !== b[k]?.en)
  return { lines: diff(now.lines, recorded.lines), story: diff(now.story, recorded.story) }
}
