/**
 * Vygeneruje tabulku src/data/denniVyber.ts. Spouštět po větší změně pravidel boje:
 *   npx tsx scripts/denni-vyber.mts 370
 * Druhé číslo je den, od kterého začít (na dávky); třetí parametr „vypis“ tabulku jen vypíše.
 * Den po dni zkouší složení (pokus 0–35) a bere první, které vyhrají 1–2 ze čtyř
 * plánů a jehož nejlepší plán nebyl nejlepší předchozí den.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { slozDenni } from '../src/data/skirmish'
import { VYBER_OD } from '../src/data/denniVyber'
import { HRANE, prehraj, serad } from '../src/ui/coKdyby'
import { denniScenar } from '../src/ui/mezimise/denniScenar'

const dni = Number(process.argv[2] ?? 370), od = Number(process.argv[3] ?? 0), jed = async (): Promise<boolean> => true
const start = Date.parse(VYBER_OD)
const pocty: Record<string, number> = {}
let tab = '', minule: string[] = []
for (let d = od; d < od + dni; d++) {
  const datum = new Date(start + d * 86_400_000).toISOString().slice(0, 10)
  let zaloha: { p: number; n: number; plan: string } | null = null, vybran: typeof zaloha = null
  for (let p = 0; p < 36 && !vybran; p++) {
    const v = []
    for (const plan of HRANE) {
      v.push((await prehraj(denniScenar(slozDenni(datum, p, true)), plan, jed))!)
      const vyher = v.filter(x => x.vyhra).length
      if (vyher > 2 || (v.length === 3 && !vyher)) break
    }
    const n = v.filter(x => x.vyhra).length, plan = serad(v)[0].plan
    if (n < 1 || n > 2) continue
    zaloha ??= { p, n, plan }
    if (!minule.includes(plan)) vybran = { p, n, plan }
  }
  const z = vybran ?? zaloha ?? { p: 0, n: 0, plan: '-' }
  tab += z.p.toString(36) + z.n
  minule = [z.plan]
  pocty[`${z.plan} ${z.n}`] = (pocty[`${z.plan} ${z.n}`] ?? 0) + 1
  console.log(datum, z.plan, tab.slice(-2))
}
if (process.argv[4] === 'vypis') { console.log(pocty, tab); process.exit() }
const f = new URL('../src/data/denniVyber.ts', import.meta.url)
writeFileSync(f, readFileSync(f, 'utf8').replace(/export const VYBER = '.*'/, `export const VYBER = '${tab}'`))
console.log(pocty)
