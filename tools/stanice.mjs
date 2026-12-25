/**
 * Bojová stanice z Blenderu (tools/blender/va_stanice.py) na herní glb.
 *
 *   node tools/stanice.mjs <složka se stanice-zdroj-{0,1}.bin>
 *
 * Každá sekce je samostatný uzel. Počátek je v jádře, vodorovný průměr 1.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zapisGlb } from './glb.mjs'

const ZDROJ = process.argv[2]
if (!ZDROJ) throw new Error('Chybí složka se zdroji.')
const VEN = join(dirname(fileURLToPath(import.meta.url)), '../public/modely')

/** Formát: u32 délka hlavičky, JSON [[sekce, počet vrcholů]], pak f32 po 10 (poloha, normála, rgba). */
function nacti(cesta) {
  const b = readFileSync(cesta), h = b.readUInt32LE(0)
  let o = 4 + h
  return JSON.parse(b.subarray(4, 4 + h).toString()).map(([jmeno, n]) => {
    const f = new Float32Array(n * 10)
    for (let i = 0; i < f.length; i++) f[i] = b.readFloatLE(o + i * 4)
    o += f.length * 4
    return [jmeno, f]
  })
}

/** Sloučí shodné vrcholy. */
function svar(f, meritko) {
  const mapa = new Map(), g = { P: [], N: [], C: [], I: [] }
  for (let i = 0; i < f.length; i += 10) {
    const p = [0, 1, 2].map(k => f[i + k] * meritko), n = [f[i + 3], f[i + 4], f[i + 5]], c = [f[i + 6], f[i + 7], f[i + 8], f[i + 9]]
    const klic = `${p.map(x => Math.round(x * 32767))}|${n.map(x => Math.round(x * 127))}|${c.map(x => Math.round(x * 255))}`
    let j = mapa.get(klic)
    if (j === undefined) { j = g.P.length / 3; mapa.set(klic, j); g.P.push(...p); g.N.push(...n); g.C.push(...c) }
    g.I.push(j)
  }
  return g
}

const zdroje = [0, 1].map(l => nacti(join(ZDROJ, `stanice-zdroj-${l}.bin`)))
let r = 0
for (const [, f] of zdroje[0]) for (let i = 0; i < f.length; i += 10) r = Math.max(r, Math.hypot(f[i], f[i + 2]))
const meritko = 0.5 / r
const sekce = {}
for (const [lod, dily] of zdroje.entries()) {
  const g = dily.map(([j, f]) => [j, svar(f, meritko)])
  const v = await zapisGlb(VEN, `stanice-${lod}`, g)
  console.log(`stanice-${lod}: ${v.troj} tr ${v.kb.toFixed(0)} kB`)
  if (lod) continue
  for (const [j, d] of g) {
    const mn = [9, 9, 9], mx = [-9, -9, -9]
    d.P.forEach((x, i) => { mn[i % 3] = Math.min(mn[i % 3], x); mx[i % 3] = Math.max(mx[i % 3], x) })
    const zaokr = x => Math.round(x * 1000) / 1000 || 0
    sekce[j] = { poloha: mn.map((m, k) => zaokr((m + mx[k]) / 2)), rozmer: mn.map((m, k) => zaokr(mx[k] - m)) }
  }
}
const cesta = join(VEN, 'index.json')
const index = JSON.parse(readFileSync(cesta, 'utf8'))
index.stanice = { delka: 1, lod: ['stanice-0.glb', 'stanice-1.glb'], sekce }
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
console.log(JSON.stringify(sekce))
