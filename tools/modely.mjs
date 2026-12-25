/**
 * Modely pro hru z modelů staré hry: jedna geometrie, COLOR_0 (rgb barva, a svit), délka 1, příď na −z.
 *
 *   node tools/modely.mjs [složka se zdrojovými glb]   (zdroje jsou v archivní větvi claude/archiv-wall-of-battle)
 *
 * Zapíše public/modely/*.glb a index.json. Cizí záznamy v indexu (stanice z Blenderu) nechá být.
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { zapisGlb } from './glb.mjs'
import { MeshoptSimplifier as S, MeshoptDecoder } from 'meshoptimizer'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

await S.ready; await MeshoptDecoder.ready
const KOREN = join(dirname(fileURLToPath(import.meta.url)), '..')
const ZDROJ = process.argv[2] ?? join(KOREN, 'public/models')
if (!existsSync(join(ZDROJ, 'salupa.glb'))) throw new Error('Chybí zdrojové modely. Vytáhni je z archivu: git archive claude/archiv-wall-of-battle public/models | tar -x -C /tmp/zdroj, pak: node tools/modely.mjs /tmp/zdroj/public/models')
const VEN = join(KOREN, 'public/modely')
mkdirSync(VEN, { recursive: true })
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })

const LODE = { salupa: 'hrac', vichr: 'hrac', sokol: 'hrac', praporec: 'hrac', vladar: 'hrac', korzar: 'souper', cadiz: 'souper', sevilla: 'souper', burgos: 'souper', aragon: 'souper' }
const CILE = [13000, 2500, 350, 64]

// barvy lineárně; svit = alfa
const NATER = { hrac: [0.94, 1.0, 1.08], souper: [1.08, 0.99, 0.92] }
const MOTOR = { hrac: [0.35, 0.72, 1.0], souper: [1.0, 0.46, 0.14] }
const UZEL = { hrac: [0.3, 0.75, 1.0], souper: [1.0, 0.34, 0.18] }
const jas = c => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2]

/** Zdroj na pole čísel: polohy a normály ve světě (float), barva+svit a materiál na vrchol. */
async function nacti(soubor) {
  const doc = await io.read(join(ZDROJ, soubor))
  const P = [], N = [], C = [], M = [], I = []
  for (const uzel of doc.getRoot().listNodes()) {
    const mesh = uzel.getMesh(); if (!mesh) continue
    const W = uzel.getWorldMatrix()
    for (const prim of mesh.listPrimitives()) {
      const p = prim.getAttribute('POSITION'), n = prim.getAttribute('NORMAL'), c = prim.getAttribute('COLOR_0'), ind = prim.getIndices()
      const mat = prim.getMaterial()?.getName() ?? 'trup', z = P.length / 3, v = []
      for (let i = 0; i < p.getCount(); i++) {
        p.getElement(i, v)
        for (let a = 0; a < 3; a++) P.push(W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a])
        n.getElement(i, v)
        const t = [0, 1, 2].map(a => W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2]), d = Math.hypot(...t) || 1
        N.push(t[0] / d, t[1] / d, t[2] / d)
        if (c) { c.getElement(i, v); C.push(v[0], v[1], v[2], 0) } else C.push(0.1, 0.1, 0.1, 0)
        M.push(mat)
      }
      const pocet = ind ? ind.getCount() : p.getCount()
      for (let i = 0; i < pocet; i++) I.push(z + (ind ? ind.getScalar(i) : i))
    }
  }
  return { P, N, C, M, I }
}

/** Barvy podle materiálu, délka 1 po ose z, příď (ve zdroji +x) na −z, střed v počátku. */
function uprav(g, strana) {
  const { P, N, C, M } = g
  // otočení kolem y o +90°: (x, y, z) → (z, y, −x)
  for (const A of [P, N]) for (let i = 0; i < A.length; i += 3) { const x = A[i], z = A[i + 2]; A[i] = z; A[i + 2] = -x }
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]
  for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]) }
  const delka = mx[2] - mn[2]
  for (let i = 0; i < P.length; i++) P[i] = (P[i] - (mn[i % 3] + mx[i % 3]) / 2) / delka

  // nátěr trupu: srovnat na společný jas, ponechat stíny; strany se liší jen nádechem
  let s = 0, n = 0
  M.forEach((m, v) => { if (m === 'trup') { s += jas(C.slice(v * 4, v * 4 + 3)); n++ } })
  const k = 0.23 / (s / Math.max(1, n))
  M.forEach((m, v) => {
    const i = v * 4, puv = [C[i], C[i + 1], C[i + 2]]
    let c, a = 0
    if (m === 'trup') { const l = Math.min(0.55, jas(puv) * k); c = NATER[strana].map(t => t * l) }
    else if (m === 'tma') { const l = Math.min(0.12, jas(puv) * k * 0.9 + 0.012); c = NATER[strana].map(t => t * l) }
    else if (m === 'sachta') { c = [0.025, 0.025, 0.03] }
    else if (m === 'okna') { c = [1.0, 0.74, 0.4]; a = 0.6 }
    else if (m === 'svetla') { c = [1.0, 0.07, 0.04]; a = 0.7 }
    else if (m === 'pohon') { c = MOTOR[strana]; a = 1 }
    else if (m === 'uzly') { c = UZEL[strana]; a = 0.4 }
    else c = puv
    C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; C[i + 3] = a
  })
  return g
}

/** Svaří vrcholy se stejnou polohou a materiálem (normály stranou), barvy zprůměruje. */
function svar(g) {
  const mapa = new Map(), pos = [], col = [], poc = [], mat = [], idx = []
  const nove = g.M.map((m, v) => {
    const key = `${Math.round(g.P[v * 3] * 2e4)},${Math.round(g.P[v * 3 + 1] * 2e4)},${Math.round(g.P[v * 3 + 2] * 2e4)},${m}`
    let j = mapa.get(key)
    if (j === undefined) { j = poc.length; mapa.set(key, j); pos.push(g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2]); col.push(0, 0, 0, 0); poc.push(0); mat.push(m) }
    for (let a = 0; a < 4; a++) col[j * 4 + a] += g.C[v * 4 + a]
    poc[j]++
    return j
  })
  for (let i = 0; i < col.length; i++) col[i] /= poc[i >> 2]
  for (let t = 0; t < g.I.length; t += 3) {
    const [a, b, c] = [nove[g.I[t]], nove[g.I[t + 1]], nove[g.I[t + 2]]]
    if (a !== b && b !== c && a !== c) idx.push(a, b, c)
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), mat, idx: new Uint32Array(idx) }
}

/** Ploché normály s hranami: vrchol se rozdvojí, kde se stěny lámou víc než o `uhel`. */
function normaly(pos, col, idx, uhel = 36) {
  const mez = Math.cos(uhel * Math.PI / 180)
  const stena = [], skupiny = new Map(), P = [], N = [], C = [], I = []
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    const u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k])
    stena.push([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]])
  }
  // skupiny rohů na vrchol podle směru stěny
  const roh = new Array(idx.length)
  for (let r = 0; r < idx.length; r++) {
    const v = idx[r], n = stena[(r / 3) | 0], d = Math.hypot(...n) || 1e-12, j = n.map(x => x / d)
    let sk = skupiny.get(v); if (!sk) skupiny.set(v, sk = [])
    let g = sk.find(g => g.smer[0] * j[0] + g.smer[1] * j[1] + g.smer[2] * j[2] >= mez)
    if (!g) sk.push(g = { smer: j, soucet: [0, 0, 0], index: -1 })
    for (let k = 0; k < 3; k++) g.soucet[k] += n[k]
    roh[r] = g
  }
  for (let r = 0; r < idx.length; r++) {
    const g = roh[r], v = idx[r]
    if (g.index < 0) {
      g.index = P.length / 3
      const d = Math.hypot(...g.soucet) || 1
      P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(g.soucet[0] / d, g.soucet[1] / d, g.soucet[2] / d)
      C.push(col[v * 4], col[v * 4 + 1], col[v * 4 + 2], col[v * 4 + 3])
    }
    I.push(g.index)
  }
  return { P, N, C, I }
}

function zjednodus({ pos, col, idx }, cil) {
  if (idx.length / 3 <= cil) return idx
  const vahy = [0.02, 0.02, 0.02, 0.05]
  const run = (ind, chyba) => S.simplifyWithAttributes(ind, pos, 3, col, 4, vahy, null, cil * 3, chyba, ['Prune', 'Permissive'])[0]
  let v = idx
  for (const chyba of [0.003, 0.008, 0.02, 0.05, 0.12]) {
    v = run(idx, chyba)
    if (v.length / 3 <= cil * 1.08) return v
  }
  // zbytek dorazí hrubé slévání po mřížce
  let chyba = 0.01, s = v
  while (s.length / 3 > cil * 1.08 && chyba < 1) { s = S.simplifySloppy(v, pos, 3, null, cil * 3, chyba)[0]; chyba *= 1.5 }
  return s
}

/** Trysky jako shluky: střed, poloměry a zadní okraj (záď je +z). */
function trysky({ pos, mat, idx }) {
  const rodic = [...Array(pos.length / 3).keys()]
  const najdi = i => { while (rodic[i] !== i) i = rodic[i] = rodic[rodic[i]]; return i }
  for (let t = 0; t < idx.length; t += 3) {
    if (mat[idx[t]] !== 'pohon') continue
    rodic[najdi(idx[t + 1])] = najdi(idx[t]); rodic[najdi(idx[t + 2])] = najdi(idx[t])
  }
  const sh = new Map()
  idx.forEach(v => {
    if (mat[v] !== 'pohon') return
    const r = najdi(v); let s = sh.get(r); if (!s) sh.set(r, s = { mn: [9, 9, 9], mx: [-9, -9, -9] })
    for (let k = 0; k < 3; k++) { s.mn[k] = Math.min(s.mn[k], pos[v * 3 + k]); s.mx[k] = Math.max(s.mx[k], pos[v * 3 + k]) }
  })
  let t = [...sh.values()].map(s => ({ x: (s.mn[0] + s.mx[0]) / 2, y: (s.mn[1] + s.mx[1]) / 2, z: s.mx[2], rx: (s.mx[0] - s.mn[0]) / 2, ry: (s.mx[1] - s.mn[1]) / 2 }))
  const nej = Math.max(...t.map(s => s.rx * s.ry))
  t = t.filter(s => s.rx * s.ry > nej * 0.2 && s.z > 0).sort((a, b) => b.rx * b.ry - a.rx * a.ry)
  // soustředné kroužky téže trysky sloučit
  const ven = []
  for (const s of t) {
    const u = ven.find(u => Math.hypot(u.x - s.x, u.y - s.y) < Math.max(u.rx, u.ry))
    if (u) u.z = Math.max(u.z, s.z); else ven.push({ ...s })
  }
  return ven
}

/** Přilepí k hotové síti svítící kotouče trysek (nejvýš `max`, o `stran` hranách). */
function kotouce(g, t, strana, max, stran, zvetsit) {
  for (const s of t.slice(0, max)) {
    const z0 = g.P.length / 3
    for (let i = 0; i < stran; i++) {
      const u = (i + 0.5) / stran * Math.PI * 2
      g.P.push(s.x + Math.cos(u) * s.rx * zvetsit, s.y + Math.sin(u) * s.ry * zvetsit, s.z + 0.006); g.N.push(0, 0, 1); g.C.push(...MOTOR[strana], 1)
    }
    for (let i = 1; i < stran - 1; i++) g.I.push(z0, z0 + i, z0 + i + 1)
  }
  return g
}

/**
 * Model pro dálku: loď je složená z dílů (souvislých kusů sítě). Největší díly se
 * nahradí komolými hranoly přes jejich krajní body, drobnosti zmizí. Drží obrys i nástavby.
 */
function zDilu({ pos, col, mat, idx }, rozpocet) {
  const n = pos.length / 3, rodic = [...Array(n).keys()]
  const najdi = i => { while (rodic[i] !== i) i = rodic[i] = rodic[rodic[i]]; return i }
  const stejne = new Map()
  for (let v = 0; v < n; v++) {       // díly spojit přes polohu, ne přes materiál
    const k = `${Math.round(pos[v * 3] * 2e4)},${Math.round(pos[v * 3 + 1] * 2e4)},${Math.round(pos[v * 3 + 2] * 2e4)}`
    if (stejne.has(k)) rodic[najdi(v)] = najdi(stejne.get(k)); else stejne.set(k, v)
  }
  for (let t = 0; t < idx.length; t += 3) { rodic[najdi(idx[t + 1])] = najdi(idx[t]); rodic[najdi(idx[t + 2])] = najdi(idx[t]) }
  const dily = new Map()
  for (let v = 0; v < n; v++) {
    if (['pohon', 'svetla', 'okna', 'uzly', 'sachta'].includes(mat[v])) continue
    const r = najdi(v); let d = dily.get(r)
    if (!d) dily.set(r, d = { b: [], c: [0, 0, 0], mn: [9, 9, 9], mx: [-9, -9, -9] })
    d.b.push([pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]])
    for (let k = 0; k < 3; k++) { d.c[k] += col[v * 4 + k]; d.mn[k] = Math.min(d.mn[k], pos[v * 3 + k]); d.mx[k] = Math.max(d.mx[k], pos[v * 3 + k]) }
  }
  const vsechny = [...dily.values()]
  for (const d of vsechny) {
    const [x, y, z] = d.mx.map((m, k) => Math.max(0.006, m - d.mn[k]))
    d.vaha = x * y + y * z + x * z; d.obj = x * y * z
  }
  vsechny.sort((a, b) => b.vaha - a.vaha)
  const uvnitr = (d, u) => [0, 1, 2].every(k => d.mn[k] >= u.mn[k] - 0.012 && d.mx[k] <= u.mx[k] + 0.012)
  const g = { P: [], N: [], C: [], I: [] }, vzate = []
  const troj = (a, b, c, barva) => {
    const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k])
    const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn)
    if (l < 2e-7) return
    const z = g.P.length / 3, t = nn[1] / l > 0.5 ? 1.12 : nn[1] / l < -0.5 ? 0.78 : 1
    for (const p of [a, b, c]) { g.P.push(...p); g.N.push(nn[0] / l, nn[1] / l, nn[2] / l); g.C.push(barva[0] * t, barva[1] * t, barva[2] * t, 0) }
    g.I.push(z, z + 1, z + 2)
  }
  const maly = rozpocet < 100
  for (const d of vsechny) {
    if (vzate.some(u => uvnitr(d, u))) continue
    const delka = d.mx[2] - d.mn[2]
    const stran = maly ? 4 : d.vaha > 0.06 ? 8 : d.vaha > 0.02 ? 6 : 4
    const rezu = !maly && delka > 0.4 ? 4 : !maly && delka > 0.18 ? 3 : 2
    const cena = stran * 2 * (rezu - 1) + (stran - 2) * 2
    if (g.I.length / 3 + cena > rozpocet) { if (g.I.length / 3 + 12 > rozpocet) break; continue }
    const barva = d.c.map(x => x / d.b.length)
    const smery = [...Array(stran).keys()].map(i => { const u = (i + 0.5) / stran * Math.PI * 2; return [Math.cos(u), Math.sin(u)] })
    const prstence = [...Array(rezu).keys()].map(r => {
      const z = d.mn[2] + delka * r / (rezu - 1), sire = delka * (rezu === 2 ? 0.3 : 0.5 / (rezu - 1))
      let v = d.b.filter(b => Math.abs(b[2] - z) <= sire + 1e-6)
      if (v.length < 3) v = [...d.b].sort((p, q) => Math.abs(p[2] - z) - Math.abs(q[2] - z)).slice(0, 8)
      return smery.map(([x, y]) => {
        let nej = v[0], m = -1e9
        for (const b of v) { const h = b[0] * x + b[1] * y; if (h > m) { m = h; nej = b } }
        return [nej[0], nej[1], z]
      })
    })
    for (let r = 0; r < rezu - 1; r++) for (let i = 0; i < stran; i++) {
      const j = (i + 1) % stran
      troj(prstence[r][i], prstence[r][j], prstence[r + 1][j], barva)
      troj(prstence[r][i], prstence[r + 1][j], prstence[r + 1][i], barva)
    }
    for (let i = 1; i < stran - 1; i++) {
      troj(prstence[0][0], prstence[0][i + 1], prstence[0][i], barva)
      const p = prstence[rezu - 1]; troj(p[0], p[i], p[i + 1], barva.map(x => x * 0.6))
    }
    vzate.push(d)
  }
  // mezery mezi díly (buben za bubnem) propojit tenkým kýlem
  const [prid, zad] = [Math.min(...vsechny.map(d => d.mn[2])), Math.max(...vsechny.map(d => d.mx[2]))]
  const useky = [...vzate.map(d => [d.mn[2], d.mx[2]]), [prid, prid], [zad, zad]].sort((a, b) => a[0] - b[0])
  let kam = useky[0][1]
  for (const [od, po] of useky) {
    if (od - kam > 0.02) {
      const stred = z => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * 0.022, y * 0.022, z])
      const a = stred(kam), b = stred(od), barva = vzate[0].c.map(x => x / vzate[0].b.length * 0.8)
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; troj(a[i], a[j], b[j], barva); troj(a[i], b[j], b[i], barva) }
    }
    kam = Math.max(kam, po)
  }
  return g
}

const zapis = (jmeno, g) => zapisGlb(VEN, jmeno, [[jmeno, g]])

const cesta = join(VEN, 'index.json')
const index = existsSync(cesta) ? JSON.parse(readFileSync(cesta, 'utf8')) : {}
const radek = (j, v) => console.log(j.padEnd(12), v.map(x => `${x.troj} tr ${x.kb.toFixed(0)} kB`).join(' | '))

for (const [jmeno, strana] of Object.entries(LODE)) {
  const g = uprav(await nacti(jmeno + '.glb'), strana)
  const s = svar(g), t = trysky(s)
  const lod0 = g.I.length / 3 <= CILE[0] ? g : normaly(s.pos, s.col, zjednodus(s, CILE[0]))
  const lod1 = kotouce(normaly(s.pos, s.col, zjednodus(s, CILE[1] - 40)), t, strana, 6, 8, 0.8)
  const lod2 = kotouce(zDilu(s, 334), t, strana, 4, 6, 1.1)
  const lod3 = kotouce(zDilu(s, 52), t, strana, 2, 4, 1.3)
  const v = []
  for (const [i, l] of [lod0, lod1, lod2, lod3].entries()) v.push(await zapis(`${jmeno}-${i}`, l))
  radek(jmeno, v)
  index[jmeno] = { delka: 1, lod: [0, 1, 2, 3].map(i => `${jmeno}-${i}.glb`) }
}

// ---- kulisy: asteroidy (procedurální) a vraky
function nahoda(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647 }
function asteroid(seed) {
  const r = nahoda(seed), t = (1 + Math.sqrt(5)) / 2
  const pos = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1]
  let idx = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]
  const norm = i => { const d = Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); for (let k = 0; k < 3; k++) pos[i * 3 + k] /= d }
  for (let i = 0; i < 12; i++) norm(i)
  for (let d = 0; d < 2; d++) {
    const stred = new Map(), nove = []
    const mezi = (a, b) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`
      if (!stred.has(key)) { const i = pos.length / 3; for (let k = 0; k < 3; k++) pos.push((pos[a * 3 + k] + pos[b * 3 + k]) / 2); norm(i); stred.set(key, i) }
      return stred.get(key)
    }
    for (let f = 0; f < idx.length; f += 3) { const [a, b, c] = idx.slice(f, f + 3), x = mezi(a, b), y = mezi(b, c), z = mezi(c, a); nove.push(a, x, z, b, y, x, c, z, y, x, y, z) }
    idx = nove
  }
  // boule, krátery a protažení
  const bubliny = [...Array(11)].map(() => { const v = [r() - 0.5, r() - 0.5, r() - 0.5], d = Math.hypot(...v); return { s: v.map(x => x / d), a: (r() - 0.55) * 0.95, o: 4 + r() * 14 } })
  const tah = [1, 0.62 + r() * 0.3, 0.72 + r() * 0.4], col = []
  for (let i = 0; i < pos.length / 3; i++) {
    let m = 1 + (r() - 0.5) * 0.3
    for (const b of bubliny) m += b.a * Math.exp(-b.o * (1 - (pos[i * 3] * b.s[0] + pos[i * 3 + 1] * b.s[1] + pos[i * 3 + 2] * b.s[2])))
    for (let k = 0; k < 3; k++) pos[i * 3 + k] *= m * tah[k]
    const l = 0.09 * (0.55 + 0.9 * r()) * Math.max(0.5, m)
    col.push(l * 1.12, l, l * 0.86, 0)
  }
  const mn = [9, 9, 9], mx = [-9, -9, -9]
  pos.forEach((x, i) => { mn[i % 3] = Math.min(mn[i % 3], x); mx[i % 3] = Math.max(mx[i % 3], x) })
  const roz = Math.max(...mx.map((x, k) => x - mn[k]))
  const p = new Float32Array(pos.map((x, i) => (x - (mn[i % 3] + mx[i % 3]) / 2) / roz))
  const c = new Float32Array(col)
  return normaly(p, c, S.simplifyWithAttributes(new Uint32Array(idx), p, 3, c, 4, [0.05, 0.05, 0.05, 0], null, 600, 0.2, [])[0], 25)
}
for (let i = 0; i < 3; i++) {
  const j = `asteroid-${i}`
  radek(j, [await zapis(j, asteroid(1234 + i * 977))])
  index[j] = { delka: 1, lod: [j + '.glb'] }
}
for (const [i, zdroj] of ['vrak', 'vrak2'].entries()) {
  const j = `vrak-${i}`, g = uprav(await nacti(zdroj + '.glb'), 'hrac')
  for (let v = 0; v < g.C.length; v += 4) { const l = jas(g.C.slice(v, v + 3)) * 0.6; g.C[v] = l * 1.1; g.C[v + 1] = l; g.C[v + 2] = l * 0.92; g.C[v + 3] = 0 }
  const s = svar(g)
  radek(j, [await zapis(j, normaly(s.pos, s.col, zjednodus(s, 160), 25))])
  index[j] = { delka: 1, lod: [j + '.glb'] }
}
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
