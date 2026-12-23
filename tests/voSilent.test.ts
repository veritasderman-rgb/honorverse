/**
 * Změněný text nesmí mluvit starou nahrávkou: VO_SILENT musí přesně
 * odpovídat rozdílu mezi dnešními texty a snímkem namluvených.
 * Spouštět: npx vitest run tests/voSilent.test.ts
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { VO_SILENT } from '../src/data/voSilent'
import { currentTexts, lineTexts, silentKeys, type VoTexts } from '../scripts/vo-texty'

const recorded = JSON.parse(readFileSync(
  new URL('./fixtures/vo-nahrano.json', import.meta.url), 'utf8')) as VoTexts

describe('zastaralé nahrávky', () => {
  it('hra umlčí právě ty nahrávky, jejichž text se změnil nebo chybí', () => {
    const { lines, story } = silentKeys(currentTexts(), recorded)
    expect([...VO_SILENT].sort(), 'spusť npx tsx scripts/vo-zastarale.mts')
      .toEqual([...lines, ...story].sort())
  })

  it('text ve scénáři je stejný jako text ve skriptu k namluvení', () => {
    const doc = lineTexts()
    for (const sc of Object.values(SCENARIOS)) {
      for (const a of sc.triggers.flatMap(t => t.actions)) {
        if (a.kind === 'comm' && a.vo) expect(doc[a.vo]?.cs, a.vo).toBe(a.text)
      }
    }
  })
})
