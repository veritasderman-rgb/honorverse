/**
 * Čtecí verze všech dialogů kampaně: docs/DIALOGY.md (generovaný soubor).
 * Spouštět: npx tsx scripts/gen-dialogy.mts
 */
import { writeFileSync } from 'node:fs'
import { CHARACTERS } from '../src/data/characters'
import { MISSION_TEXT_EN } from '../src/data/missionTextEn'
import { SCENARIOS } from '../src/data/missions'
import { CREW_SCENES, type Scene, type When } from '../src/data/posadka'
import { VO_LINES_EN } from '../src/data/voLinesEn'

const ROLE: Record<string, string> = {
  station: 'Stanice', 'enemy-captain': 'Nepřátelský kapitán', governor: 'Guvernérka', skipper: 'Kapitán lodi',
}
const name = (id: string): string => CHARACTERS[id]?.name ?? ROLE[id] ?? id
const cond = (w?: When): string => (w ? ` _(jen když: ${Object.entries(w).map(([k, v]) => `${k} ${v}`).join(', ')})_` : '')
const out = ['# Dialogy kampaně', '', 'Vygenerováno: `npx tsx scripts/gen-dialogy.mts`. Upravuj zdroj, ne tento soubor.', '']

const scene = (s: Scene, title: string): void => {
  out.push(`### ${title}: ${s.place.cs}${cond(s.when)}`, '')
  for (const l of s.lines) {
    out.push(`- **${name(l.who)}**${l.alone ? ' (mezi čtyřma očima)' : ''}${cond(l.when)}: ${l.text.cs}`, `  *${l.text.en}*`)
  }
  out.push('')
}

for (const [id, sc] of Object.entries(SCENARIOS)) {
  const lines = sc.triggers.flatMap(t => t.actions).filter(a => a.kind === 'comm' && a.text)
  if (!lines.length) continue
  out.push(`## ${sc.title}`, '')
  const data = CREW_SCENES[id]
  if (data?.before) scene(data.before, 'Před misí')
  for (const o of data?.choice?.options ?? []) out.push(`- Volba: ${o.text.cs} – ${o.note.cs}`)
  if (data?.choice) out.push('')
  out.push('### V boji', '')
  for (const a of lines) {
    const en = (a.vo ? VO_LINES_EN[a.vo] : undefined) ?? MISSION_TEXT_EN[a.text!] ?? ''
    out.push(`- **${name(a.speaker!)}**: ${a.text}`, `  *${en}*`)
  }
  out.push('')
  for (const s of data?.after ?? []) scene(s, 'Po misi')
}
writeFileSync('docs/DIALOGY.md', out.join('\n'))
