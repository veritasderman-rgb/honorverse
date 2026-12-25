/**
 * Bojová stanice ze stavebnice: public/modely/stanice-{0,1}.glb a záznam v index.json.
 *   node tools/stanice.mjs [--kam složka]
 * Každá sekce je samostatný uzel. Počátek je v jádře, vodorovný průměr 1. Doky na ±X, reaktory na ±Z dole.
 */
import * as T from 'three'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zapisGlb } from './glb.mjs'
import { Stavba, latka, mat4, mich, rozdel, zastin } from './stavebnice.mjs'

const ik = process.argv.indexOf('--kam'), VEN = ik > 0 ? process.argv[ik + 1] : join(dirname(fileURLToPath(import.meta.url)), '../public/modely')
const L = {
  trup: latka([0.225, 0.23, 0.235]), trup2: latka([0.13, 0.135, 0.145]), tma: latka([0.06, 0.063, 0.07], { k: 0.35 }), kov: latka([0.15, 0.15, 0.155], { k: 1 }), spara: latka([0.022, 0.024, 0.028]),
  znak: latka([0.40, 0.40, 0.40], { m: 1 }), zluta: latka([0.42, 0.27, 0.05]), okna: latka([1, 0.74, 0.42], { s: 0.6 }), oknaDalka: latka([0.95, 0.68, 0.38], { s: 0.25 }), svetlo: latka([1, 0.09, 0.04], { s: 0.7 }), hala: latka([1, 0.86, 0.66], { s: 0.55 }),
  zhav: latka([0.55, 0.2, 0.07], { s: 0.4, t: 1 }), motor: latka([1, 0.52, 0.16], { s: 0.9, t: 1 }), motorStred: latka([1, 0.85, 0.6], { s: 1, t: 1 }), jadro: latka([0.45, 0.92, 1], { s: 1, t: 1 }), uzel: latka([0.4, 0.85, 1], { s: 0.55, m: 0 }),
}
const PI2 = Math.PI * 2, bod = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
/** Otočení tak, aby místní +x mířilo pod úhlem a. */
const kolem = (a, p = [0, 0, 0]) => new T.Matrix4().makeRotationY(-a).multiply(new T.Matrix4().makeTranslation(...p))

/** Opláštěné těleso kolem svislé osy: profil [[r, y, styl?], …] zdola nahoru. */
function sloup(S, profil, n, o = {}) {
  const f = o.uhel ?? 0; if (S.u) n = o.n1 ?? Math.max(5, Math.min(n, 8))
  for (let k = 0; k < profil.length - 1; k++) {
    const [r0, y0, st = {}] = profil[k], [r1, y1] = profil[k + 1]
    for (let i = 0; i < n; i++) {
      if (o.jen && !o.jen(i, k)) continue
      const a0 = f + i / n * PI2, a1 = f + (i + 1) / n * PI2
      const q = [bod(Math.max(r0, 1e-4), a1, y0), bod(Math.max(r0, 1e-4), a0, y0), bod(Math.max(r1, 1e-4), a0, y1), bod(Math.max(r1, 1e-4), a1, y1)]
      if (st.l?.s || st.hladke) S.plocha(q, st.l ?? L.trup); else S.platy(...q, { zvys: 0.3, poklop: 0.06, plat: 0.028, ok: 0.75, zdvih: 0.0016, hloubka: 0.004, ...o.styl, ...st })
    }
  }
}
/** Opancéřovaný kvádr s okny na bocích; střed p, rozměry r, y nahoru. */
function budova(S, p, r, o = {}) {
  const [a, h, b] = r.map(x => x / 2), z = o.zuz ?? 0.94, B = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [p[0] + i * a, p[1] - h, p[2] + j * b]), H = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [p[0] + i * a * z, p[1] + h, p[2] + j * b * z])
  const st = { zvys: 0.3, poklop: 0.06, plat: o.plat ?? 0.03, ok: 0.7, zdvih: 0.0014, hloubka: 0.003, l: o.l, krupky: 0.05 }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; S.platy(B[i], B[j], H[j], H[i], { ...st, okna: o.okna ?? 0.6, radku: 3, m: o.m?.includes(i) ? 1 : 0 }) }
  S.platy(H[0], H[1], H[2], H[3], { ...st, krupky: 0.12 }); if (o.dno) S.platy(B[3], B[2], B[1], B[0], st)
}
const svetylko = (S, p, v = 0.003, l = L.svetlo) => { if (!S.u) S.kvadr(p, [v, v, v], l) }

function jadro(S) {
  sloup(S, [[0.050, -0.085, { l: L.jadro }], [0.050, 0.085]], 16, { n1: 8 })
  const kr = S.u ? [-0.045, 0.0, 0.045] : [-0.066, -0.044, -0.022, 0, 0.022, 0.044, 0.066]
  for (const y of kr) sloup(S, [[0.054, y - 0.005, { hladke: 1, l: L.kov }], [0.064, y - 0.004, { hladke: 1, l: L.trup2 }], [0.064, y + 0.004, { hladke: 1, l: L.kov }], [0.054, y + 0.005]], 16, { n1: 8 })
  for (let i = 0; i < (S.u ? 6 : 12); i++) S.v(kolem((i + 0.5) / (S.u ? 6 : 12) * PI2), () => { S.kvadr([0.067, 0, 0], [0.007, 0.165, 0.009], L.trup2, { dno: true }); if (!S.u) for (const y of kr) S.kvadr([0.0715, y, 0], [0.004, 0.006, 0.013], L.kov) })
}

function zaklad(S) {
  const J = !S.u
  // dva límce kolem jádra: široké stupňovité kotouče
  sloup(S, [[0.05, 0.078], [0.150, 0.082, { l: L.trup2 }], [0.168, 0.092, { okna: 0.9, radku: 3 }], [0.168, 0.110, { m: 0 }], [0.158, 0.116, { krupky: 0.25, plat: 0.027 }], [0.118, 0.120, { okna: 0.9 }], [0.112, 0.140, { krupky: 0.2 }], [0.078, 0.144]], 24, { n1: 10 })
  sloup(S, [[0.066, -0.140, { l: L.trup2, krupky: 0.2 }], [0.110, -0.134, { okna: 0.8, l: L.trup2 }], [0.118, -0.112, { krupky: 0.2 }], [0.142, -0.106, { okna: 0.9, radku: 3 }], [0.142, -0.088, {}], [0.130, -0.082, {}], [0.05, -0.078]], 24, { n1: 10 })
  for (let i = 0; i < (J ? 12 : 6); i++) S.v(kolem((i + 0.5) / (J ? 12 : 6) * PI2), () => { S.kvadr([0.170, 0.1, 0], [0.012, 0.028, 0.012], L.trup2, { dno: true, sraz: 0.15 }); svetylko(S, [0.177, 0.104, 0], 0.003, i % 3 ? L.uzel : L.svetlo); S.nosnik([0.115, -0.084, 0], [0.132, 0.082, 0], 0.009, L.trup2); if (J) S.nosnik([0.115, -0.084, 0.004], [0.128, 0.082, 0.02], 0.0035, L.kov, { hran: 3 }) })
  // velitelská věž: ustupující patra
  let y = 0.140
  for (const [r0, r1, h, n, ok] of [[0.078, 0.070, 0.028, 16, 1], [0.060, 0.054, 0.034, 12, 1], [0.074, 0.078, 0.010, 16, 0.9], [0.050, 0.042, 0.040, 12, 1], [0.036, 0.034, 0.030, 10, 1], [0.052, 0.056, 0.012, 14, 1], [0.030, 0.022, 0.050, 8, 0.9], [0.030, 0.026, 0.014, 8, 1], [0.014, 0.010, 0.030, 8, 0.5]]) {
    sloup(S, [[Math.min(r0, r1) * 0.5, y, { hladke: 1, l: L.trup2 }], [r0, y + 0.0005, { okna: ok * 0.85, radku: 3, plat: 0.027 }], [r1, y + h, { krupky: 0.25, plat: 0.027 }], [r1 * 0.45, y + h + 0.002]], n, { n1: 6 }); y += h
  }
  const vrch = y
  if (J) for (const [yy, r, n] of [[0.170, 0.074, 16], [0.205, 0.060, 12], [0.256, 0.047, 10], [0.299, 0.056, 14]]) for (let i = 0; i < n; i++) S.v(kolem((i + 0.5) / n * PI2, [r, yy, 0]), () => { S.nosnik([0, 0, 0], [0, 0.005, 0], 0.0008, L.kov, { hran: 3 }); if (S.sance(0.3)) S.kvadr([-0.004, 0.002, 0], [0.005, 0.006, 0.005], L.trup2) })
  S.antena([0, vrch, 0], 0.075, { t: 0.0026, ramena: [0.25, 0.4, 0.55, 0.7, 0.85] })
  for (const [a, v] of [[0.6, 0.05], [2.4, 0.04], [4.4, 0.055]]) S.v(kolem(a, [0.012, vrch - 0.032, 0]), () => S.antena([0, 0, 0], v, { t: 0.0014 }))
  for (const [a, yy, r, v] of [[0.3, 0.262, 0.044, 0.011], [2.2, 0.215, 0.064, 0.014], [3.9, 0.312, 0.045, 0.010], [5.2, 0.152, 0.092, 0.018], [1.2, 0.152, 0.092, 0.012]]) S.v(kolem(a, [r, yy, 0]), () => { S.nosnik([0, -0.008, 0], [0, 0.004, 0], 0.003, L.kov); S.talir([0.004, 0.012, 0], v, [0, -Math.PI / 2, 0]) })
  // kýl dolů
  y = -0.140
  for (const [r0, r1, h, n, ok] of [[0.066, 0.058, 0.036, 12, 0.9], [0.044, 0.040, 0.030, 10, 0.9], [0.058, 0.054, 0.014, 12, 0.9], [0.036, 0.030, 0.050, 8, 0.8], [0.040, 0.036, 0.012, 10, 0.7], [0.024, 0.018, 0.060, 8, 0.6], [0.024, 0.020, 0.012, 8, 0], [0.010, 0.003, 0.060, 6, 0]]) { sloup(S, [[r1 * 0.4, y - h - 0.001, { hladke: 1, l: L.trup2 }], [r1, y - h, { okna: ok * 0.85, radku: 3, plat: 0.027, l: L.trup }], [r0, y, { hladke: 1, l: L.trup2 }], [r0 * 0.5, y + 0.001]], n, { n1: 6 }); y -= h }
  for (let i = 0; i < 3; i++) S.v(kolem(i / 3 * PI2 + 0.5), () => { const q = [[0.05, -0.150, 0], [0.125, -0.178, 0], [0.075, -0.300, 0], [0.024, -0.350, 0]], t = 0.0035, a = q.map(p => [p[0], p[1], t]), b = q.map(p => [p[0], p[1], -t]); S.platy(a[3], a[2], a[1], a[0], { plat: 0.022, zdvih: 0.001, hloubka: 0.002 }); S.platy(b[0], b[1], b[2], b[3], { plat: 0.022, zdvih: 0.001, hloubka: 0.002 }); for (let k = 0; k < 3; k++) S.plocha([a[k], a[k + 1], b[k + 1], b[k]], L.trup2); svetylko(S, [0.126, -0.178, 0], 0.005) })
  // hlavní ramena k dokům: opláštěné mosty; k bateriím příhrady; k reaktorům šikmé vzpěry
  for (const a of [0, Math.PI]) S.v(kolem(a), () => {
    for (const s of [1, -1]) { budova(S, [0.255, s * 0.050, 0], [0.205, 0.024, 0.044], { dno: true, okna: 0.9, zuz: 0.96, plat: 0.027 }); if (J) for (const z of [-0.014, -0.006, 0.006, 0.014]) S.nosnik([0.16, s * 0.050 + 0.0145, z], [0.355, s * 0.050 + 0.0145, z], 0.003, z > 0.01 ? L.zluta : L.kov, { hran: 5 }) }
    for (const z of [-0.026, 0.026]) S.prihrada([0.13, 0, z], [0.35, 0, z], 0.030, L.trup2, { t: 0.004 })
    for (let k = 0; k < (J ? 7 : 3); k++) { const x = 0.165 + k * (J ? 0.03 : 0.08); S.kvadr([x, 0, 0], [0.006, 0.076, 0.050], L.trup2, { dno: true }) }
    if (J) S.v(mat4([0.25, 0.063, 0]), () => S.technika(0.16, 0.03, 18, 0.007))
  })
  for (let k = 0; k < 4; k++) S.v(kolem(Math.PI / 4 + k * Math.PI / 2), () => {
    for (const z of [-0.020, 0.020]) { S.prihrada([0.145, 0.085, z], [0.375, 0.016, z], 0.020, L.trup2, { t: 0.0034 }); S.prihrada([0.125, -0.092, z], [0.375, -0.016, z], 0.020, L.trup2, { t: 0.0034 }) }
    if (J) { for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, x = mich(0.15, 0.37, t), h = mich(0.082, 0.016, t); S.nosnik([x, h, 0.02], [x, h, -0.02], 0.003, L.kov, { hran: 3 }); S.nosnik([x, -h, 0.02], [x + 0.03, h - 0.01, -0.02], 0.0026, L.kov, { hran: 3 }) } S.nosnik([0.15, 0.088, 0], [0.37, 0.022, 0], 0.005, L.kov, { hran: 6 }) }
    budova(S, [0.255, 0.052, 0], [0.050, 0.030, 0.034], { dno: true, okna: 1 })
  })
  for (const a of [Math.PI / 2, -Math.PI / 2]) S.v(kolem(a), () => { S.prihrada([0.11, -0.095, 0], [0.24, -0.095, 0], 0.036, L.trup2, { t: 0.006 }); S.prihrada([0.052, -0.250, 0], [0.235, -0.250, 0], 0.020, L.trup2, { t: 0.0036 }); S.prihrada([0.245, -0.085, 0], [0.385, -0.012, 0], 0.022, L.trup2, { t: 0.004 }); if (J) for (const z of [-0.012, 0, 0.012]) S.nosnik([0.12, -0.114, z], [0.235, -0.114, z], 0.005, z ? L.kov : L.zluta, { hran: 6 }) })
  // obytný věnec: 32 bloků, u doků a baterií přerušený
  const N = S.u ? 16 : 28, R = 0.392
  for (let i = 0; i < N; i++) {
    const a0 = (i + 0.04) / N * PI2, a1 = (i + 0.96) / N * PI2, am = (a0 + a1) / 2, dok = Math.abs(Math.cos(am)) > 0.93; if (dok) continue
    const h = J ? [0.022, 0.026, 0.020, 0.030][(i * 7 + (i >> 2)) % 4] : 0.024, p = [[R - 0.024, -h * 0.8], [R + 0.016, -h * 0.8], [R + 0.024, -h * 0.3], [R + 0.024, h * 0.45], [R + 0.012, h], [R - 0.024, h], [R - 0.024, -h * 0.8]]
    for (let k = 0; k < 6; k++) { const [r0, y0] = p[k], [r1, y1] = p[k + 1], q = [bod(r0, a1, y0), bod(r0, a0, y0), bod(r1, a0, y1), bod(r1, a1, y1)]; S.platy(...q, { zvys: 0.3, poklop: 0.06, plat: 0.027, ok: 0.7, zdvih: 0.0014, hloubka: 0.003, okna: [0, 0.2, 0.9, 0.6, 0, 0.6][k], radku: 4, krupky: k === 4 ? 0.2 : 0.05, m: k === 2 && i % 8 === 2 ? 1 : 0, l: k === 0 ? L.trup2 : L.trup }) }
    for (const [a, zn] of [[a0, 1], [a1, 0]]) { const q = p.slice(0, 6).map(([r, y]) => bod(r, a, y)); S.plocha(zn ? q.reverse() : q, L.trup2) }
    if (J) {
      for (let k = 0; k < 4; k++) { const y = mich(-h * 0.6, h * 0.7, k / 3); S.nosnik(bod(R - 0.012 + (k % 2) * 0.022, a1 - 0.012, y), bod(R - 0.012 + (k % 2) * 0.022, a1 + 0.025, y), 0.0045, L.kov, { hran: 5 }) }
      S.v(kolem(am, [R - 0.006, h + 0.001, 0]), () => { S.technika(0.030, 0.055, 7, 0.009); if (i % 4 === 1) S.antena([0.006, 0, 0.012], 0.034, { t: 0.0012 }) }); if (i % 2) svetylko(S, bod(R + 0.0245, am, h * 0.1), 0.0026, L.uzel)
      if (i % 3 === 0) S.v(kolem(am, [R - 0.004, -h * 0.8, 0]).multiply(mat4([0, 0, 0], [Math.PI, 0, 0])), () => S.technika(0.03, 0.05, 6, 0.010))
    }
  }
  if (J) for (const y of [-0.028, 0.0]) for (let i = 0; i < 56; i++) { const a = i / 56 * PI2, b = (i + 1) / 56 * PI2; if (Math.abs(Math.cos((a + b) / 2)) > 0.93) continue; S.nosnik(bod(R - 0.030, a, y), bod(R - 0.030, b, y), 0.0035, L.kov, { hran: 4 }) }
  for (const a of [Math.PI / 2, -Math.PI / 2]) S.v(kolem(a), () => { budova(S, [0.385, 0.0, 0], [0.070, 0.066, 0.11], { dno: true, okna: 1, zuz: 0.85 }); budova(S, [0.380, 0.046, 0], [0.040, 0.026, 0.060], { okna: 1, m: [0] }); S.antena([0.38, 0.059, 0.012], 0.05); S.talir([0.385, 0.07, -0.016], 0.012, [0.4, -1.2, 0]) })
  if (J) for (let i = 0; i < 30; i++) { const a = S.r() * PI2, r = S.mezi(0.125, 0.152); S.v(kolem(a, [r, 0.117, 0]), () => S.sance(0.4) ? S.nosnik([0, 0, 0], [0, S.mezi(0.012, 0.034), 0], 0.0014, L.kov, { hran: 3 }) : S.kvadr([0, 0.004, 0], [S.mezi(0.006, 0.016), S.mezi(0.006, 0.014), S.mezi(0.006, 0.016)], S.sance(0.5) ? L.trup2 : L.kov)) }
}

function stit(S) {
  const J = !S.u
  sloup(S, [[0.040, 0.268, { hladke: 1, l: L.trup2 }], [0.064, 0.272, { l: L.trup2, krupky: 0.3 }], [0.064, 0.284, { l: L.uzel }], [0.066, 0.287, { l: L.trup2 }], [0.060, 0.298], [0.040, 0.300]], 18, { n1: 8 })
  for (let i = 0; i < 6; i++) S.v(kolem(i / 6 * PI2), () => {
    const x0 = 0.062, x1 = 0.215, x2 = 0.262, y = x => 0.284 - (x - 0.06) * 0.14, w = x => x < x1 ? mich(0.020, 0.066, (x - x0) / (x1 - x0)) : mich(0.066, 0.016, (x - x1) / (x2 - x1)), t = 0.007, r = [x0, 0.115, 0.165, x1, x2]
    for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
      const [a, b] = [r[k], r[k + 1]], A = (x, z, h) => [x, y(x) + h, z], o = { zvys: 0.3, poklop: 0.06, plat: 0.026, zdvih: 0.0014, hloubka: 0.002, okna: 0, krupky: 0.06, m: k === 2 ? 1 : 0 }, q = [A(a, 0, t), A(b, 0, t), A(b, s * w(b), t * 0.55), A(a, s * w(a), t * 0.55)], d = [A(a, 0, -t), A(b, 0, -t), A(b, s * w(b), -t * 0.4), A(a, s * w(a), -t * 0.4)]
      S.platy(...(s < 0 ? q : [q[3], q[2], q[1], q[0]]), o); S.platy(...(s > 0 ? d : [d[3], d[2], d[1], d[0]]), { ...o, m: 0, l: L.trup2 })
      const h = [q[3], q[2], d[2], d[3]]; S.plocha(s < 0 ? h.reverse() : h, L.kov)
    }
    if (J) for (const s of [1, -1]) { S.nosnik([0.075, y(0.075) + 0.009, s * 0.010], [0.20, y(0.2) + 0.008, s * 0.046], 0.003, L.uzel, { hran: 4 }); S.nosnik([0.20, y(0.2) + 0.008, s * 0.046], [0.245, y(0.245) + 0.008, s * 0.012], 0.003, L.uzel, { hran: 4 }); for (let k = 0; k < 6; k++) { const x = 0.085 + k * 0.024; S.kvadr([x, y(x) + 0.009, 0], [0.005, 0.007, w(x) * 1.5], L.trup2, { zuz: [0.6, 0.9] }) } }
    S.prihrada([0.048, 0.225, 0], [0.19, y(0.19) - 0.008, 0], 0.012, L.kov, { t: 0.0024 })
    S.nosnik([0.250, y(0.25), 0], [0.262, y(0.25) + 0.085, 0], 0.010, L.trup2, { t1: 0.005, hran: 6 })
    S.v(mat4([0.2625, y(0.25) + 0.092, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, 0], J ? [[-0.012, 0, L.uzel], [-0.008, 0.007, L.uzel], [0.004, 0.0085, L.kov], [0.006, 0.0105, L.kov], [0.010, 0.0105, L.kov], [0.012, 0.004]] : [[-0.012, 0, L.uzel], [0, 0.009, L.uzel], [0.01, 0]], 12, L.uzel))
    if (J) for (const s of [1, -1]) S.v(mat4([0.14, y(0.14) + 0.007, s * 0.024], [0, 0, -0.14]), () => S.technika(0.05, 0.02, 6, 0.006))
  })
}

/** Malý nákladní stroj v doku (délka 1). */
function naklad(S) {
  S.kvadr([0, 0, 0.02], [0.05, 0.05, 0.86], L.trup2, { dno: true }); S.kvadr([0, 0.02, -0.44], [0.13, 0.12, 0.12], L.trup, { dno: true, zuz: 0.8, sraz: 0.15 }); S.kvadr([0, 0, 0.42], [0.20, 0.15, 0.15], L.trup, { dno: true, sraz: 0.15 })
  for (const [x, y] of [[0.06, 0.03], [-0.06, 0.03], [0, -0.05]]) S.otocne([x, y, 0.48], [[0, 0.03], [0.06, 0.038], [0.06, 0.03, L.spara], [0.03, 0]], 10, L.kov)
  const b = [L.trup, L.zluta, L.trup2, L.znak, latka([0.25, 0.12, 0.07]), latka([0.10, 0.17, 0.2])]
  for (let i = 0; i < 6; i++) for (const [x, y] of [[0.07, 0.045], [-0.07, 0.045], [0.07, -0.045], [-0.07, -0.045]]) if (S.sance(0.9)) S.kvadr([x, y, -0.3 + i * 0.115], [0.082, 0.078, 0.104], b[(S.r() * 6) | 0], { dno: true })
}
function dok(S, i) {
  const J = !S.u, a = i ? Math.PI : 0, H = 0.074, B = 0.140, x0 = 0.335, x1 = 0.482
  S.v(kolem(a), () => {
    // podlaha, strop, zadní stěna: silné desky otevřené ven
    const deska = (y, h, o = {}) => { budova(S, [(x0 + x1) / 2 + (o.dx ?? 0), y, 0], [x1 - x0 + (o.dl ?? 0), h, B * 2], { dno: true, okna: 0.8, zuz: 1, plat: 0.024 }) }
    deska(-H, 0.020, { dx: 0.006, dl: 0.012 }); deska(H, 0.020)
    budova(S, [x0 + 0.010, 0, 0], [0.026, H * 2 - 0.018, B * 2], { okna: 0.25, zuz: 1, dno: true })
    if (J) for (const z of [-0.092, 0, 0.092]) for (const y of [-0.02, 0.03]) S.kvadr([x0 + 0.0245, y, z], [0.003, 0.026, 0.052], y < 0 ? L.tma : L.hala)
    // sloupy a svislá žebra
    const zz = J ? [-0.138, -0.092, -0.046, 0.0, 0.046, 0.092, 0.138] : [-0.138, 0, 0.138]
    for (const z of zz) { const kraj = Math.abs(z) > 0.13; S.kvadr([mich(x0, x1, kraj ? 0.5 : 0.16), 0, z], [kraj ? x1 - x0 - 0.004 : 0.034, H * 2 - 0.018, 0.008], kraj ? L.trup : L.trup2, { dno: true }); if (J) { S.kvadr([(x0 + x1) / 2, H - 0.013, z], [x1 - x0 - 0.01, 0.008, 0.006], L.kov, { dno: true }); S.kvadr([(x0 + x1) / 2, -H - 0.014, z], [x1 - x0, 0.012, 0.010], L.trup2, { dno: true }) } }
    if (J) for (const s of [1, -1]) { for (let k = 0; k < 5; k++) S.kvadr([x0 + 0.035 + k * 0.024, 0, s * (B + 0.001)], [0.007, H * 1.7, 0.010], L.trup2, { dno: true }); S.kvadr([(x0 + x1) / 2, 0.026, s * (B + 0.004)], [0.10, 0.030, 0.003], L.znak, { dno: true }); S.kvadr([(x0 + x1) / 2, -0.03, s * (B + 0.004)], [0.09, 0.018, 0.003], L.tma, { dno: true }) }
    // zářivky, žluté hrany, naváděcí světla
    if (J) { for (const z of [-0.115, -0.069, -0.023, 0.023, 0.069, 0.115]) for (const x of [0.385, 0.42, 0.455]) S.kvadr([x, H - 0.0115, z], [0.020, 0.002, 0.004], L.hala, { dno: true })
      for (let k = 0; k < 28; k++) { const z = mich(-B, B, (k + 0.5) / 28); S.kvadr([x1 + 0.0125, -H + 0.002, z], [0.002, 0.007, 0.0052], k % 2 ? L.zluta : L.tma); S.kvadr([x1 + 0.0005, H, z], [0.002, 0.007, 0.0052], k % 2 ? L.zluta : L.tma) }
      for (let k = 0; k < 9; k++) svetylko(S, [x1 + 0.010, -H + 0.0115, mich(-B, B, (k + 0.5) / 9)], 0.0024, L.uzel) } else { S.kvadr([0.42, H - 0.0115, 0], [0.09, 0.002, 0.22], { ...L.hala, s: 0.2 }, { dno: true }) }
    // loď v doku a jeřáby nad ní
    const s = i ? 0.17 : 0.2
    S.v(mat4([0.425, -0.012, 0.0], [0, i ? 0.06 : -0.04, 0], s), () => naklad(S))
    if (i && J) S.v(mat4([0.455, -0.045, 0.02], [0, 0.4, 0], 0.07), () => naklad(S))
    for (const z of J ? [-0.07, 0.055] : [0]) { S.prihrada([0.372, H - 0.024, z], [0.478, H - 0.024, z], 0.012, L.zluta, { t: 0.0022 }); if (J) { const x = 0.41 + S.r() * 0.04; S.kvadr([x, H - 0.034, z], [0.014, 0.010, 0.012], L.trup2, { dno: true }); S.nosnik([x, H - 0.036, z], [x, H - 0.064, z], 0.0012, L.kov, { hran: 3 }); S.nosnik([x + 0.004, H - 0.036, z], [x + 0.004, H - 0.064, z], 0.0012, L.kov, { hran: 3 }); S.kvadr([x + 0.002, H - 0.066, z], [0.009, 0.005, 0.005], L.zluta, { dno: true }) } }
    if (J) for (const z of [-0.115, -0.03, 0.05, 0.115]) { S.prihrada([0.37, -H + 0.011, z], [0.37, -0.012, z], 0.009, L.zluta, { t: 0.0018 }); S.prihrada([0.37, -0.012, z], [0.402, -0.012, z], 0.007, L.zluta, { t: 0.0016 }) }
    // vysunutá přístavní ramena a velké jeřáby na střeše
    for (const z of [-0.125, 0.125]) { S.prihrada([x1 - 0.01, H + 0.004, z], [x1 + 0.012, H + 0.004, z], 0.014, L.kov); svetylko(S, [x1 + 0.014, H + 0.012, z], 0.004) }
    budova(S, [0.405, H + 0.024, -0.03], [0.080, 0.028, 0.13], { okna: 1 }); budova(S, [0.395, H + 0.048, -0.045], [0.045, 0.022, 0.060], { okna: 1, m: [0] }); budova(S, [0.392, H + 0.066, -0.05], [0.055, 0.010, 0.040], { okna: 1, dno: true })
    S.antena([0.39, H + 0.071, -0.05], 0.045); S.talir([0.42, H + 0.066, -0.015], 0.010, [0.4, -0.9, 0])
    S.v(mat4([0.43, H + 0.010, 0.085]), () => { S.v(mat4([0, 0, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -0.012], [[0, 0], [0, 0.012], [0.012, 0.014]], 12, L.trup2)); S.prihrada([0, 0.01, 0], [0, 0.062, 0], 0.010, L.zluta, { t: 0.002 }); S.prihrada([-0.030, 0.062, 0], [0.066, 0.062, 0], 0.008, L.zluta, { t: 0.0018 }); S.kvadr([-0.030, 0.056, 0], [0.012, 0.014, 0.012], L.trup2, { dno: true }); if (J) { S.nosnik([0, 0.082, 0], [0.06, 0.064, 0], 0.0012, L.kov, { hran: 3 }); S.nosnik([0, 0.082, 0], [-0.03, 0.064, 0], 0.0012, L.kov, { hran: 3 }); S.nosnik([0, 0.06, 0], [0, 0.082, 0], 0.003, L.zluta); S.nosnik([0.055, 0.06, 0], [0.055, 0.02, 0], 0.001, L.kov, { hran: 3 }); S.kvadr([0.055, 0.016, 0], [0.018, 0.012, 0.012], L.znak, { dno: true }) } })
    if (J) { S.v(mat4([0.42, H + 0.0105, 0.05]), () => S.technika(0.10, 0.08, 14, 0.010)); S.v(mat4([0.41, -H - 0.010, 0], [Math.PI, 0, 0]), () => S.technika(0.11, 0.24, 30, 0.014)) }
  })
}

function baterie(S, k) {
  const J = !S.u
  S.v(kolem(Math.PI / 4 + k * Math.PI / 2, [0.414, 0, 0]), () => {
    sloup(S, [[0.030, -0.036, { l: L.trup2 }], [0.050, -0.034, { l: L.trup2, krupky: 0.15 }], [0.066, -0.016, { okna: 1, radku: 4 }], [0.066, 0.012, { m: 1 }], [0.062, 0.020, {}], [0.054, 0.028, { krupky: 0.1 }], [0.020, 0.030]], 12, { n1: 6, uhel: Math.PI / 12 })
    if (J) for (let i = 0; i < 12; i++) S.v(kolem(i / 12 * PI2), () => { S.kvadr([0.0655, -0.002, 0], [0.007, 0.034, 0.007], L.trup2, { dno: true, sraz: 0.15 }) })
    const VB = (y, zn, fn) => S.v(mat4([0, y, 0], [zn < 0 ? Math.PI : 0, 0, 0]).multiply(new T.Matrix4().makeRotationY(-Math.PI / 2)), fn)
    VB(0.029, 1, () => S.vez([0, 0, 0], 0.031, { hl: 3, dl: 2.1, kal: 0.13, m: 1 })); VB(-0.034, -1, () => S.vez([0, 0, 0], 0.026, { hl: 3, dl: 2.0, kal: 0.13 }))
    for (const s of [1, -1]) S.v(mat4([0.010, 0.0, s * 0.066]), () => { S.kvadr([0, -0.004, 0], [0.040, 0.026, 0.030], L.trup2, { dno: true, sraz: 0.12 }); S.v(mat4([0, 0.009, 0.0], [0, -Math.PI / 2, 0]), () => S.vez([0, 0, 0], 0.0135, { hl: 2, dl: 2.2, kal: 0.13 })) })
    if (J) { for (const s of [1, -1]) for (const x of [-0.044, 0.036]) S.vezicka([x, 0.024, s * 0.034], 0.0055, { oto: -Math.PI / 2 }); S.v(mat4([-0.045, 0.028, 0]), () => S.technika(0.02, 0.06, 10, 0.009)); S.antena([-0.05, 0.028, 0.02], 0.04, { t: 0.0014 }) }
    budova(S, [-0.052, 0.036, 0], [0.024, 0.020, 0.040], { okna: 1 })
  })
}

function reaktor(S, j) {
  const J = !S.u
  S.v(kolem(j ? -Math.PI / 2 : Math.PI / 2, [0.250, -0.172, 0]), () => {
    const zl = { l: L.motor }, ob = { l: L.trup2, krupky: 0.1 }
    sloup(S, [[0.026, -0.120, { hladke: 1, l: L.kov }], [0.040, -0.116, ob], [0.048, -0.092, {}], [0.066, -0.066, { m: 1 }], [0.066, -0.056, {}], [0.060, -0.050, {}], [0.058, -0.043, zl], [0.058, -0.033, {}], [0.060, -0.030, {}], [0.060, -0.017, {}], [0.058, -0.014, zl], [0.058, -0.004, {}], [0.060, -0.001, {}], [0.060, 0.012, {}], [0.058, 0.015, zl], [0.058, 0.025, {}], [0.060, 0.028, {}], [0.060, 0.044, { okna: 0.8 }], [0.066, 0.050, {}], [0.066, 0.060, { krupky: 0.15 }], [0.044, 0.080, ob], [0.030, 0.084, ob], [0.026, 0.104, {}], [0.012, 0.106]].filter((_, i) => J || ![4, 8, 9, 13, 14, 18, 22].includes(i)), 20, { n1: 8 })
    S.v(mat4([0, -0.118, 0], [Math.PI / 2, 0, 0]), () => S.tryska([0, 0, 0], 0.026, { d: 0.7, stran: 20, lamel: 10 }))
    const n = J ? 10 : 5
    for (let i = 0; i < n; i++) S.v(kolem((i + 0.5) / n * PI2), () => {
      S.kvadr([0.066, -0.004, 0], [0.016, 0.106, 0.008], L.trup2, { dno: true, sraz: 0.12 })
      if (J) { for (let q = 0; q < 8; q++) S.kvadr([0.076, -0.046 + q * 0.012, 0], [0.014, 0.0028, 0.016], L.kov, { dno: true }); S.nosnik([0.072, 0.045, 0.008], [0.046, 0.082, 0.004], 0.004, L.kov, { hran: 5 }); S.nosnik([0.072, -0.054, 0.008], [0.050, -0.090, 0.004], 0.004, L.kov, { hran: 5 }) }
    })
    if (J) { for (let i = 0; i < 20; i++) S.v(kolem(i / 20 * PI2, [0.060, 0.064, 0]).multiply(mat4([0, 0, 0], [0, 0, -0.7])), () => S.technika(0.014, 0.014, 2, 0.008)); for (let i = 0; i < 3; i++) S.v(kolem(i * 2.1, [0.07, 0.056, 0]), () => S.antena([0, 0, 0], 0.03, { t: 0.0012 })) }
    // velké zářiče do stran
    for (const s of [1, -1]) S.v(mat4([0.012, -0.004, s * 0.074]), () => { S.prihrada([0, 0, -0.012 * s], [0, 0, 0.022 * s], 0.012, L.kov); if (J) { S.kvadr([0, 0, s * 0.050], [0.004, 0.092, 0.056], L.kov, { dno: true }); for (let q = 0; q < 9; q++) S.kvadr([0, -0.040 + q * 0.010, s * 0.050], [0.012, 0.0024, 0.056], L.tma, { dno: true }) } else S.kvadr([0, 0, s * 0.050], [0.008, 0.092, 0.056], L.kov, { dno: true }) })
  })
}

const SEKCE = [['jadro', jadro], ['zaklad', zaklad], ['stit', stit], ['dok-1', S => dok(S, 0)], ['dok-2', S => dok(S, 1)], ...[0, 1, 2, 3].map(k => [`baterie-${k + 1}`, S => baterie(S, k)]), ['reaktor-1', S => reaktor(S, 0)], ['reaktor-2', S => reaktor(S, 1)]]
let meritko = 0; const sekce = {}
for (const u of [0, 1]) {
  const dily = SEKCE.map(([j, fn], i) => { const S = new Stavba(u, L, 991 + i * 37); fn(S); return [j, S] })
  if (!u) { for (const [, S] of dily) for (let i = 0; i < S.P.length; i += 3) meritko = Math.max(meritko, Math.hypot(S.P[i], S.P[i + 2])); meritko = 0.5 / meritko }
  const vse = { P: [], I: [] }
  for (const [, S] of dily) { for (let i = 0; i < S.P.length; i++) S.P[i] *= meritko; rozdel(S, u ? 0.2 : 0.11); const z = vse.P.length / 3; for (const x of S.P) vse.P.push(x); for (const x of S.I) vse.I.push(x + z) }
  for (const [, S] of dily) zastin(S, { paprsku: u ? 96 : 64, dosah: 0.11, proti: vse })
  const v = await zapisGlb(VEN, `stanice-${u}`, dily); console.log(`stanice-${u}: ${v.troj} tr ${v.kb.toFixed(0)} kB`, dily.map(([j, S]) => `${j} ${S.I.length / 3}`).join(', '))
  if (u) continue
  for (const [j, S] of dily) { const mn = [9, 9, 9], mx = [-9, -9, -9]; S.P.forEach((x, i) => { mn[i % 3] = Math.min(mn[i % 3], x); mx[i % 3] = Math.max(mx[i % 3], x) }); const z = x => Math.round(x * 1000) / 1000 || 0; sekce[j] = { poloha: mn.map((m, k) => z((m + mx[k]) / 2)), rozmer: mn.map((m, k) => z(mx[k] - m)) } }
}
const cesta = join(VEN, 'index.json'), index = existsSync(cesta) ? JSON.parse(readFileSync(cesta, 'utf8')) : {}
index.stanice = { delka: 1, lod: ['stanice-0.glb', 'stanice-1.glb'], sekce }
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
console.log(JSON.stringify(sekce))
