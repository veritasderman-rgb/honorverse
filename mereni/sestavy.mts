/**
 * Sestavy flotily proti sobě: tabulka osm krát osm (docs/ZBRANE.md, čísla v src/jadro/sestavy.ts). Spuštění:
 *   npx esbuild mereni/sestavy.mts --bundle --platform=node --format=esm --outfile=/tmp/sestavy.mjs && nice node /tmp/sestavy.mjs [bitev na dvojici] [první seed] [velikost] [soubor.jsonl] [dvojice stitxklin,…]
 * Každá bitva se hned připíše do souboru, takže se měření dá přerušit; tabulka se skládá ze všeho, co v souboru je.
 * Obě strany vede tentýž velitel: první dvě kola letí v sestavě, pak si vybírá mezi volným plánem štábu a rozkazy, které sestavu drží.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { novaBitva, provedKolo, rozestav, coVidi, PORADI_SESTAV, rozestavPodle, rozkazySestavy, drziSestavu, DRZENI } from '../src/jadro'
import { spocti } from '../src/jadro/kolo'
import type { Postoj, Rozkaz, StavBitvy, Strana, Svaz, Velikost } from '../src/jadro/typy'
import { promysli } from '../src/souper'
import { hodnota, vzdal } from '../src/souper/sila'
import { domnenky } from '../src/souper/taktika'

const [n0, od0, vel0, soubor = '/tmp/sestavy.jsonl', dvojice] = process.argv.slice(2)
const N = Number(n0) || 24, OD = Number(od0) || 9000, velikost = (vel0 || 'bitva') as Velikost
const stat = { kol: 0, drzi: 0 }
const boj = (s: StavBitvy, k: Strana) => s.svazy.filter((x) => x.strana === k && x.stav === 'boj' && x.prilet <= s.kolo)
const teziste = (a: Svaz[]) => [a.reduce((q, x) => q + x.poloha[0], 0) / (a.length || 1), a.reduce((q, x) => q + x.poloha[2], 0) / (a.length || 1)]

function velitel(skutecny: StavBitvy, strana: Strana): Rozkaz[] {
  const s = coVidi(skutecny, strana), id = s.sestavy![strana]!, moji = boj(s, strana), cizi = boj(s, strana === 'hrac' ? 'souper' : 'hrac'), v = moji.find((x) => x.vlajkova), t = teziste(cizi)
  const drzet = (dil: number, postoj: Postoj) => {
    const dx = t[0] - v!.poloha[0], dz = t[1] - v!.poloha[2], l = Math.hypot(dx, dz) || 1
    return rozkazySestavy(s, strana, id, dil ? { x: v!.poloha[0] + dx / l * dil, z: v!.poloha[2] + dz / l * dil } : null).map((r) => ({ ...r, postoj }))
  }
  if (v && s.kolo <= 2 && moji.every((a) => cizi.every((b) => vzdal(a, b) > 700))) return drzet(400, 'drzet')
  let nej = promysli(skutecny, strana, { usili: { pokusu: 14, zasahy: true, chyby: 0, styly: true }, povaha: 'utocny' })
  if (!v) return nej
  const model = domnenky(s, strana), oh = (x: Rozkaz[]) => hodnota(spocti(s, [...x, ...model], { zaznam: false, odhad: true }).po, strana, s.kolo >= s.maxKol)
  let nv = oh(nej)
  for (const p of [drzet(300, 'utok'), drzet(120, 'utok'), drzet(0, 'utok'), drzet(0, 'drzet'), drzet(-200, 'drzet'), drzet(-200, 'ustup')]) { const h = oh(p); if (h > nv) { nv = h; nej = p } }
  return nej
}
function hraj(seed: number, a: string, b: string): number {
  let s = novaBitva({ velikost, obtiznost: 'stredni', seed })
  s = { ...rozestav(s, [...rozestavPodle(s, 'hrac', a), ...rozestavPodle(s, 'souper', b)]), sestavy: { hrac: a, souper: b } }
  while (!s.konec) { for (const k of ['hrac', 'souper'] as Strana[]) { stat.kol++; if (drziSestavu(s, k) >= DRZENI.od) stat.drzi++ } s = provedKolo(s, [...velitel(s, 'hrac'), ...velitel(s, 'souper')]).po }
  return s.konec.vitez === 'hrac' ? 1 : s.konec.vitez === 'souper' ? 0 : 0.5
}
const pary = dvojice ? dvojice.split(',').map((x) => x.split('x')) : PORADI_SESTAV.flatMap((a, i) => PORADI_SESTAV.slice(i + 1).map((b) => [a, b]))
for (let i = 0; i < N; i++) for (const [a, b] of pary) {
  // sousední bitvy mají stejný seed a prohozené strany
  const obr = i % 2 === 1, v = hraj(OD + (i >> 1), obr ? b : a, obr ? a : b)
  appendFileSync(soubor, JSON.stringify({ a, b, v: obr ? 1 - v : v }) + '\n')
}
const t = new Map<string, [number, number]>(), pridej = (a: string, b: string, v: number) => { const q = t.get(a + b) ?? [0, 0]; t.set(a + b, [q[0] + v, q[1] + 1]) }
if (existsSync(soubor)) for (const r of readFileSync(soubor, 'utf8').trim().split('\n').map((x) => JSON.parse(x) as { a: string; b: string; v: number })) { pridej(r.a, r.b, r.v); pridej(r.b, r.a, 1 - r.v) }
console.log(`Výhry řádku proti sloupci v %. Sestava držela ${Math.round(100 * stat.drzi / Math.max(1, stat.kol))} % kol.\n\n| | ${PORADI_SESTAV.join(' | ')} | průměr |\n|---|${PORADI_SESTAV.map(() => '---|').join('')}---|`)
for (const a of PORADI_SESTAV) { const v = PORADI_SESTAV.map((b) => t.get(a + b)).map((q) => (q ? 100 * q[0] / q[1] : null)), z = v.filter((x) => x !== null); console.log(`| ${a} | ${v.map((x) => (x === null ? '·' : Math.round(x))).join(' | ')} | ${z.length ? Math.round(z.reduce((x, y) => x + y, 0) / z.length) : '·'} |`) }
