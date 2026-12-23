/**
 * Nahrávky, které přestaly platit: porovná dnešní texty se snímkem toho, co
 * bylo opravdu namluveno (tests/fixtures/vo-nahrano.json), a vygeneruje
 *   src/data/voSilent.ts   — co hra nesmí pustit (text už nesedí / chybí),
 *   docs/VO_ZASTARALE.md   — seznam k přetočení s počtem znaků.
 * Spouštět po každé změně namluvených textů (po gen-volines-en):
 *   npx tsx scripts/vo-zastarale.mts
 * Po novém nahrání přepiš snímek:  npx tsx scripts/vo-zastarale.mts --nahrano
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { currentTexts, silentKeys, type VoTexts } from './vo-texty.ts'

const FIXTURE = 'tests/fixtures/vo-nahrano.json'
const now = currentTexts()
if (process.argv.includes('--nahrano')) {
  writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n')
}
const recorded = JSON.parse(readFileSync(FIXTURE, 'utf8')) as VoTexts
const { lines, story } = silentKeys(now, recorded)

writeFileSync('src/data/voSilent.ts', `/**
 * Nahrávky, které hra NEPOUŠTÍ: text se od namluvení změnil, nebo hlas ještě
 * neexistuje. VYGENEROVÁNO (scripts/vo-zastarale.mts), needitovat ručně;
 * úplnost hlídá tests/voSilent.test.ts.
 */
export const VO_SILENT: ReadonlySet<string> = new Set([
${[...lines, ...story].map(k => `  '${k}',`).join('\n')}
])
`)

const len = (keys: string[], src: VoTexts['lines'], lang: 'cs' | 'en'): number =>
  keys.reduce((n, k) => n + src[k][lang].length, 0)
const cs = len(lines, now.lines, 'cs') + len(story, now.story, 'cs')
const en = len(lines, now.lines, 'en') + len(story, now.story, 'en')
const row = (k: string, src: VoTexts['lines'], old: VoTexts['lines']): string =>
  `| \`${k}\` | ${old[k] ? 'text se změnil' : 'nová replika'} | ${src[k].cs.length} | ${src[k].en.length} |`
writeFileSync('docs/VO_ZASTARALE.md', `# Zastaralé a chybějící nahrávky

Vygenerováno: \`npx tsx scripts/vo-zastarale.mts\`. Hra tyhle nahrávky nepouští
(\`src/data/voSilent.ts\`), text se zobrazuje dál.

K namluvení je ${lines.length} hlášek a ${story.length} příběhových textů: ${cs} znaků česky,
${en} anglicky, dohromady ${cs + en}. Cena v kreditech závisí na modelu; při sazbě
1 kredit za znak je to ${cs + en} kreditů za jeden pokus.

| Nahrávka | Důvod | Znaků cs | Znaků en |
| --- | --- | --- | --- |
${lines.map(k => row(k, now.lines, recorded.lines)).join('\n')}
${story.map(k => row(k, now.story, recorded.story)).join('\n')}
`)
console.log(`zastaralé/chybějící: ${lines.length} hlášek, ${story.length} příběhových; ${cs + en} znaků`)
