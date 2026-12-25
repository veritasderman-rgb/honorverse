/**
 * Postaví lodě ze stavebnice a zapíše public/modely/*.glb a index.json (cizí záznamy nechá být).
 *
 *   node tools/modely.mjs [jména…] [--kam složka] [--rychle]
 *
 * COLOR_0: rgb barva lineárně, a svit. COLOR_1: r maska strany, g zastínění, b holý kov, a motor.
 */
import * as LODE1 from './lode.mjs'
import * as LODE2 from './lode2.mjs'
import { Stavba, zastin, rozdel, normuj } from './stavebnice.mjs'
import { zapisGlb } from './glb.mjs'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const LODE = { ...LODE1, ...LODE2 }
const arg = process.argv.slice(2), ik = arg.indexOf('--kam'), VEN = ik >= 0 ? arg.splice(ik, 2)[1] : join(dirname(fileURLToPath(import.meta.url)), '../public/modely')
const rychle = arg.includes('--rychle'), jmena = arg.filter(a => !a.startsWith('--'))
export const STRANA = { salupa: 'hrac', vichr: 'hrac', sokol: 'hrac', praporec: 'hrac', vladar: 'hrac', korzar: 'souper', cadiz: 'souper', sevilla: 'souper', burgos: 'souper', aragon: 'souper', transport: 'hrac', tanker: 'souper', 'vlajka-hrac': 'hrac', 'vlajka-souper': 'souper' }
mkdirSync(VEN, { recursive: true })
const cesta = join(VEN, 'index.json'), index = existsSync(cesta) ? JSON.parse(readFileSync(cesta, 'utf8')) : {}
for (const j of jmena.length ? jmena : Object.keys(STRANA)) {
  if (!LODE[j]) { console.log(j, 'chybí'); continue }
  let prevod = null; const v = [], t0 = Date.now()
  for (let u = 0; u < 4; u++) {
    const S = new Stavba(u, LODE.PALETA[STRANA[j]], 7919 + j.length * 31)
    LODE[j](S); prevod = normuj(S, prevod)
    if (u < 2) rozdel(S, u ? 0.16 : 0.09)
    zastin(S, { paprsku: rychle ? 16 : u ? 96 : 64, dosah: 0.15 })
    const w = await zapisGlb(VEN, `${j}-${u}`, [[j, S]]); v.push(`${w.troj} tr ${w.kb.toFixed(0)} kB`)
  }
  index[j] = { ...index[j], delka: 1, lod: [0, 1, 2, 3].map(i => `${j}-${i}.glb`) }
  console.log(j.padEnd(10), v.join(' | '), ((Date.now() - t0) / 1000).toFixed(1) + ' s')
}
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
