/** Žebříček: validace zápisu a načtených dat, shoda s SQL migrací, 429, vykreslení. */
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { fetchOverall, fetchTop, submitScore, type ScoreEntry } from '../src/ui/leaderboard'
import {
  MAX_OBJECTIVES, checkNickname, isValidEntry, maxScore, parseLeaderRows,
} from '../src/ui/leaderboardRules'
import { leaderTable } from '../src/ui/leaderboardView'

const SQL = readFileSync(
  new URL('../supabase/migrations/20261223180000_zebricek_denni_bitva.sql', import.meta.url), 'utf8')

const entry: ScoreEntry = {
  mission_id: 'mission01', nickname: 'Honor Č.', email: null, consent: false,
  score: 3000, time_s: 7000, losses: 0, launched: 40, hits: 6,
}
const respond = (status: number, body: string | null = null) => {
  const f = vi.fn(async () => new Response(body, { status }))
  vi.stubGlobal('fetch', f)
  return f
}
afterEach(() => vi.unstubAllGlobals())

describe('pravidla odpovídají hře a databázi', () => {
  it('počty cílů sedí na scénáře včetně cílů přidaných za běhu', () => {
    const counts = Object.fromEntries(Object.values(SCENARIOS).map(sc => {
      const ids = new Set(sc.objectives.map(o => o.id))
      for (const tr of sc.triggers) {
        for (const a of tr.actions) if (a.kind === 'addObjective') ids.add(a.objectiveId!)
      }
      return [sc.id, ids.size]
    }))
    expect(MAX_OBJECTIVES).toEqual(counts)
  })

  it('SQL migrace má stejné mise a stropy skóre jako hra', () => {
    const sql = Object.fromEntries([...SQL.matchAll(/^\s+\('(\w+)', (\d+)\)/gm)].map(m => [m[1], Number(m[2])]))
    expect(sql).toEqual(Object.fromEntries(Object.keys(SCENARIOS).map(id => [id, maxScore(id)])))
  })
})

describe('isValidEntry', () => {
  it('přijme běžný zápis i skóre přesně na stropu', () => {
    expect(isValidEntry(entry)).toBe(true)
    expect(isValidEntry({ ...entry, score: maxScore('mission01') })).toBe(true)
    expect(isValidEntry({ ...entry, email: 'a@b.cz', consent: true })).toBe(true)
  })

  it.each([
    ['skóre nad stropem', { score: 3601 }],
    ['nulové skóre', { score: 0 }],
    ['desetinné skóre', { score: 10.5 }],
    ['skóre jako text', { score: '3000' }],
    ['NaN', { score: NaN }],
    ['neznámá mise', { mission_id: 'mission99' }],
    ['skirmish', { mission_id: 'skirmish' }],
    ['klíč prototypu', { mission_id: 'constructor' }],
    ['nulový čas', { time_s: 0 }],
    ['záporné ztráty', { losses: -1 }],
    ['víc zásahů než odpalů', { hits: 41 }],
    ['e-mail bez souhlasu', { email: 'a@b.cz' }],
    ['neplatný e-mail', { email: 'ab.cz', consent: true }],
    ['HTML v přezdívce', { nickname: '<b>x</b>' }],
    ['neznámé pole', { created_at: '2000-01-01' }],
  ])('odmítne: %s', (_n, patch) => {
    expect(isValidEntry({ ...entry, ...patch })).toBe(false)
  })
})

describe('checkNickname', () => {
  it('pustí diakritiku, apostrof, cizí písma i emoji', () => {
    for (const n of ['Žluťoučký kůň', "O'Brien", 'Анна', '山田', 'Kapitán 🚀']) expect(checkNickname(n)).toBeNull()
  })
  it('hlídá délku ve znacích', () => {
    for (const n of ['x', '🚀', 'x'.repeat(25), ' ab']) expect(checkNickname(n)).toBe('length')
    expect(checkNickname('🚀'.repeat(24))).toBeNull()
  })
  it('odmítne metaznaky HTML, řídicí a neviditelné znaky', () => {
    for (const n of ['a<b', 'a&b', 'a"b', 'a\nb', 'a\u202eb', 'a\u200bb']) expect(checkNickname(n)).toBe('chars')
  })
})

describe('síťová vrstva', () => {
  it('rozliší uloženo / limit / odmítnuto / chybu', async () => {
    for (const [status, out] of [[201, 'ok'], [429, 'limit'], [400, 'invalid'], [500, 'failed']] as const) {
      respond(status)
      expect(await submitScore(entry)).toBe(out)
    }
    vi.stubGlobal('fetch', async () => { throw new Error('offline') })
    expect(await submitScore(entry)).toBe('failed')
  })

  it('neplatný zápis se vůbec neodešle', async () => {
    const f = respond(201)
    expect(await submitScore({ ...entry, score: 999_999 })).toBe('invalid')
    expect(f).not.toHaveBeenCalled()
  })

  it('poškozená odpověď = null, ne pád', async () => {
    respond(200, 'nejsem json')
    expect(await fetchTop('mission01')).toBeNull()
    respond(200, '{"message":"x"}')
    expect(await fetchOverall()).toBeNull()
  })

  it('řádky se špatnými typy zahodí, dlouhou přezdívku zkrátí', () => {
    const ok = { nickname: 'x'.repeat(100), score: 5, time_s: 1, losses: 0, created_at: '' }
    const rows = parseLeaderRows([ok, { ...ok, score: '<img>' }, null, { ...ok, nickname: 7 }])
    expect(rows).toHaveLength(1)
    expect(rows![0].nickname).toHaveLength(24)
  })
})

describe('leaderTable', () => {
  it('data vkládá jen jako text', () => {
    interface El { tag: string; className: string; textContent: string; children: El[]; appendChild(c: El): void }
    const doc = {
      createElement(tag: string): El {
        const el: El = { tag, className: '', textContent: '', children: [], appendChild(c) { el.children.push(c) } }
        Object.defineProperty(el, 'innerHTML', { set() { throw new Error('innerHTML') } })
        return el
      },
    }
    const evil = '<img src=x onerror=alert(1)>'
    const table = leaderTable(['#'], [[evil, 7]], doc as unknown as Document) as unknown as El
    expect(table.children[1].children.map(c => [c.tag, c.textContent])).toEqual([['td', evil], ['td', '7']])
  })
})
