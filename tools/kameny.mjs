/**
 * Asteroidy ze skenů kamenů Poly Haven (CC0): public/modely/asteroid-{0,1,2}-{0,1}.glb.
 *   node tools/kameny.mjs <složka se skeny: jméno/jméno.gltf>
 */
import { NodeIO } from '@gltf-transform/core'
import { MeshoptSimplifier as S } from 'meshoptimizer'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zapisGlb } from './glb.mjs'
import { zastin } from './stavebnice.mjs'

await S.ready
const VEN = join(dirname(fileURLToPath(import.meta.url)), '../public/modely'), cesta = join(VEN, 'index.json'), index = JSON.parse(readFileSync(cesta, 'utf8'))
const KAMENY = [['moon_rock_05', [1, 1, 1]], ['moon_rock_03', [1, 1.25, 1]], ['namaqualand_boulder_04', [1, 0.9, 1.15]]]
for (const [i, [jm, tah]] of KAMENY.entries()) {
  const doc = await new NodeIO().read(join(process.argv[2], jm, jm + '.gltf')), pos = [], idx = [], mapa = new Map()
  for (const uzel of doc.getRoot().listNodes()) for (const pr of uzel.getMesh()?.listPrimitives() ?? []) {
    const p = pr.getAttribute('POSITION'), W = uzel.getWorldMatrix(), v = [], nove = []
    for (let k = 0; k < p.getCount(); k++) { p.getElement(k, v); const q = [0, 1, 2].map(a => (W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]) * tah[a]), key = q.map(x => Math.round(x * 1e5)).join(); if (!mapa.has(key)) { mapa.set(key, pos.length / 3); pos.push(...q) } nove.push(mapa.get(key)) }
    const I = pr.getIndices(); for (let k = 0; k < I.getCount(); k++) idx.push(nove[I.getScalar(k)])
  }
  const mn = [9, 9, 9], mx = [-9, -9, -9]; pos.forEach((x, k) => { mn[k % 3] = Math.min(mn[k % 3], x); mx[k % 3] = Math.max(mx[k % 3], x) })
  const roz = Math.max(...mx.map((x, k) => x - mn[k])), P = Float32Array.from(pos, (x, k) => (x - (mn[k % 3] + mx[k % 3]) / 2) / roz)
  const v = []
  for (const [u, cil] of [3000, 200].entries()) {
    const I = [...S.simplify(Uint32Array.from(idx), P, 3, cil * 3, 1, ['Prune'])[0]], N = new Float32Array(P.length), g = { P: [], N: [], C: [], D: [], I: [] }, nove = new Map()
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], e = [0, 1, 2].map(k => P[b + k] - P[a + k]), f = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k] }
    for (const q of I) { if (!nove.has(q)) { nove.set(q, g.P.length / 3); const d = Math.hypot(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { g.P.push(P[q * 3 + k]); g.N.push(N[q * 3 + k] / d) } g.C.push(0.14, 0.13, 0.12, 0); g.D.push(0, 1, 0, 0) } g.I.push(nove.get(q)) }
    zastin(g, { paprsku: 128, dosah: 0.4 })
    const w = await zapisGlb(VEN, `asteroid-${i}-${u}`, [[`asteroid-${i}`, g]]); v.push(`${w.troj} tr ${w.kb.toFixed(0)} kB`)
  }
  index[`asteroid-${i}`] = { delka: 1, lod: [0, 1].map(u => `asteroid-${i}-${u}.glb`) }; console.log(jm, v.join(' | '))
}
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
