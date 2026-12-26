/**
 * Rozřezané bitevní lodě pro rozpad: public/modely/<loď>-dil-N.glb a záznamy v index.json.
 *   node tools/dily.mjs [--kam složka] [--rychle]
 * Díly zůstávají v osách a měřítku celé lodi (ve chvíli rozpadu do sebe přesně zapadají); střed dílu pro otáčení je v index.json v poli stred.
 * Skořápka je z LOD1, v řezech jsou paluby, příčky, trubky a žhavé hrany (COLOR_0.a > 0). Motory a většina oken jsou zhaslé.
 */
import * as T from 'three'
import * as LODE from './lode.mjs'
import { Stavba, latka, mich, normuj, rozdel, zastin } from './stavebnice.mjs'
import { zapisGlb } from './glb.mjs'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ik = process.argv.indexOf('--kam'), VEN = ik > 0 ? process.argv[ik + 1] : join(dirname(fileURLToPath(import.meta.url)), '../public/modely')
const PLAN = { vladar: { strana: 'hrac', rezy: [-0.150, 0.000, 0.150, 0.318] }, aragon: { strana: 'souper', rezy: [-0.272, -0.090, 0.078, 0.312] } }
const ZAR = latka([1, 0.42, 0.10], { s: 0.95 }), ZAR3 = latka([0.95, 0.24, 0.045], { s: 0.85 }), ZAR2 = latka([0.55, 0.075, 0.015], { s: 0.6 }), SVETLO = latka([1, 0.76, 0.44], { s: 0.55 })
/** Celky, které se neřežou (věže, antény, trysky): připadnou dílu, ve kterém stojí jejich patka. */
let celky = null
for (const k of ['vez', 'vezicka', 'kasemat', 'talir', 'antena', 'tryska', 'prihrada', 'technika']) { const puv = Stavba.prototype[k]; Stavba.prototype[k] = function (...a) { if (!celky || this.vCelku) return puv.apply(this, a); this.vCelku = true; const z = this.I.length; puv.apply(this, a); this.vCelku = false; if (this.I.length > z) celky.push([z, this.I.length]) } }
/** Lomová plocha řezu k: posun z podle místa v průřezu. */
const lom = (x, y, k) => 0.016 * Math.sin(x * 43 + k * 2.1) + 0.013 * Math.sin(y * 71 + k * 4.3) + 0.007 * Math.sin((x - y) * 173 + k)

/** Uřízne z g část po jedné straně lomové plochy; vrací nové pole a hrany řezu. zn = 1 nechá z větší. */
function urizni(g, c, k, zn) {
  const o = { P: [], N: [], C: [], D: [], I: [] }, hrany = [], d = i => zn * (g.P[i * 3 + 2] - c - lom(g.P[i * 3], g.P[i * 3 + 1], k))
  const bod = (a, b, t) => { const v = {}; for (const [q, n] of [['P', 3], ['N', 3], ['C', 4], ['D', 4]]) v[q] = [...Array(n).keys()].map(j => mich(g[q][a * n + j], g[q][b * n + j], t)); return v }
  const pridej = v => { for (const q of ['P', 'N', 'C', 'D']) o[q].push(...v[q]); return o.P.length / 3 - 1 }
  for (let t = 0; t < g.I.length; t += 3) {
    const q = [g.I[t], g.I[t + 1], g.I[t + 2]], e = q.map(d); if (e.every(x => x <= 0)) continue
    const m = [], h = []
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (e[i] > 0) m.push(bod(q[i], q[i], 0)); if (e[i] > 0 !== e[j] > 0) { const b = bod(q[i], q[j], e[i] / (e[i] - e[j])); m.push(b); h.push(b) } }
    const ix = m.map(pridej); for (let i = 1; i < ix.length - 1; i++) o.I.push(ix[0], ix[i], ix[i + 1])
    if (h.length === 2) hrany.push([h[0], h[1], e.filter(x => x > 0).length])
  }
  return { g: o, hrany }
}
/** Rozsah x trupu ve výšce y a místě z (nejkrajnější průsečíky). */
function sirka(g, z, y) {
  let a = 9, b = -9
  for (let t = 0; t < g.I.length; t += 3) {
    const v = [0, 1, 2].map(i => { const j = g.I[t + i] * 3; return [g.P[j], g.P[j + 1], g.P[j + 2]] }), s = []
    for (let i = 0; i < 3; i++) { const p = v[i], q = v[(i + 1) % 3]; if (p[2] > z !== q[2] > z) { const f = (z - p[2]) / (q[2] - p[2]); s.push([mich(p[0], q[0], f), mich(p[1], q[1], f)]) } }
    if (s.length === 2 && s[0][1] > y !== s[1][1] > y) { const x = mich(s[0][0], s[1][0], (y - s[0][1]) / (s[1][1] - s[0][1])); a = Math.min(a, x); b = Math.max(b, x) }
  }
  return a < b ? [a, b] : null
}

/** Vnitřek u řezu: paluby, příčky, zadní stěna. sm = směr ven z dílu (±1). trup = hladký obrys (LOD2). */
function vnitrek(S, trup, c, k, sm) {
  const L = S.L, hl = 0.050, uvnitr = c - sm * hl, KRYT = latka(L.trup2.c.map(x => x * 0.8)), PODL = latka(L.trup2.c.map(x => x * 1.35)), kz = z => c + lom(0, 0, k) * 0 + z * sm
  // výšky palub: od dna po vršek průřezu
  let y0 = 9, y1 = -9; for (let y = -0.12; y < 0.2; y += 0.004) { const w = sirka(trup, c - sm * 0.012, y); if (w && w[1] - w[0] > 0.05) { y0 = Math.min(y0, y); y1 = Math.max(y1, y) } }
  const n = Math.max(4, Math.round((y1 - y0) / 0.021)), rad = [...Array(n + 1).keys()].map(i => { const y = mich(y0 + 0.004, y1 - 0.004, i / n), w = sirka(trup, uvnitr, y) ?? sirka(trup, c, y), v = sirka(trup, c, y) ?? w; if (!w || !v) return null; const a = Math.max(w[0], v[0]), b = Math.min(w[1], v[1]), u = (b - a) * 0.03 + 0.003; return b - a > 0.03 ? { y, a: a + u, b: b - u } : null }).filter(Boolean)
  const ven = (A, B, C, D, l, t) => S.plocha(sm > 0 ? [A, B, C, D] : [D, C, B, A], l, t)            // čelní stěna k řezu
  for (let i = 0; i < rad.length; i++) {
    const p = rad[i], q = rad[i + 1]
    // zadní stěna oddílu s dveřmi, světly a technikou
    if (q) {
      ven([p.a, p.y, uvnitr], [p.b, p.y, uvnitr], [q.b, q.y, uvnitr], [q.a, q.y, uvnitr], KRYT, S.mezi(0.6, 1))
      const h = q.y - p.y, m = Math.max(3, Math.round((p.b - p.a) / 0.045))
      for (let j = 0; j < m; j++) { const x = mich(Math.max(p.a, q.a), Math.min(p.b, q.b), (j + S.mezi(0.25, 0.75)) / m), w = S.mezi(0.006, 0.016), t = S.r(); if (t < 0.3) ven([x - 0.005, p.y + h * 0.55, uvnitr + sm * 0.001], [x + 0.005, p.y + h * 0.55, uvnitr + sm * 0.001], [x + 0.005, p.y + h * 0.72, uvnitr + sm * 0.001], [x - 0.005, p.y + h * 0.72, uvnitr + sm * 0.001], t < 0.17 ? SVETLO : L.tma); else S.kvadr([x, p.y + h * 0.4, uvnitr + sm * 0.008], [w, h * S.mezi(0.4, 0.8), 0.018], t < 0.6 ? L.kov : L.trup2, {}) }
      // svislé příčky mezi palubami
      const pr = Math.max(2, Math.round((p.b - p.a) / 0.07)); for (let j = 1; j < pr; j++) { const x = mich(Math.max(p.a, q.a), Math.min(p.b, q.b), (j + S.mezi(-0.25, 0.25)) / pr), d = S.mezi(-0.012, 0.004) + lom(x, p.y, k) * sm; S.kvadr([x, p.y + h / 2, kz((d - hl) / 2)], [0.0026, h, hl + d], L.trup2, {}); ven([x - 0.0014, p.y, kz(d + 0.0004)], [x + 0.0014, p.y, kz(d + 0.0004)], [x + 0.0014, p.y + h, kz(d + 0.0004)], [x - 0.0014, p.y + h, kz(d + 0.0004)], S.sance(0.4) ? ZAR3 : ZAR2) }
    }
    // paluba po prknech různě utržených
    const w = p.b - p.a, m = Math.max(3, Math.round(w / 0.026)); let x0 = p.a
    for (let j = 0; j < m; j++) {
      const x1 = j === m - 1 ? p.b : mich(p.a, p.b, (j + 1 + S.mezi(-0.25, 0.25)) / m), xm = (x0 + x1) / 2, d = lom(xm, p.y, k) * sm + S.mezi(-0.016, 0.007), t = 0.0030, sk = S.mezi(-0.004, 0.004), zA = kz(d + sk), zB = kz(d - sk), y = p.y
      S.plocha(sm > 0 ? [[x0, y + t, zA], [x1, y + t, zB], [x1, y + t, uvnitr], [x0, y + t, uvnitr]] : [[x0, y + t, uvnitr], [x1, y + t, uvnitr], [x1, y + t, zB], [x0, y + t, zA]], PODL, S.mezi(0.8, 1.1)); S.plocha(sm > 0 ? [[x0, y, uvnitr], [x1, y, uvnitr], [x1, y, zB], [x0, y, zA]] : [[x0, y, zA], [x1, y, zB], [x1, y, uvnitr], [x0, y, uvnitr]], KRYT)
      ven([x0, y, zA], [x1, y, zB], [x1, y + t, zB], [x0, y + t, zA], S.sance(0.25) ? ZAR : S.sance(0.5) ? ZAR3 : ZAR2)
      if (S.sance(0.4)) { const s = S.mezi(0.004, 0.009); S.plocha(sm > 0 ? [[x0, y + t + 4e-4, zA], [x1, y + t + 4e-4, zB], [x1, y + t + 4e-4, zB - sm * s], [x0, y + t + 4e-4, zA - sm * s]] : [[x0, y + t + 4e-4, zA - sm * s], [x1, y + t + 4e-4, zB - sm * s], [x1, y + t + 4e-4, zB], [x0, y + t + 4e-4, zA]], ZAR2) }
      if (q && S.sance(0.35)) S.kvadr([xm, y + 0.006, kz(d - S.mezi(0.012, 0.03))], [Math.min(0.014, (x1 - x0) * 0.7), S.mezi(0.005, 0.012), 0.012], S.sance(0.5) ? L.kov : L.trup2, {})
      x0 = x1
    }
  }
  // trčící trubky a nosníky
  for (let i = 0; i < 16; i++) { const p = rad[(S.r() * (rad.length - 1)) | 0], x = S.mezi(p.a + 0.006, p.b - 0.006), y = p.y + S.mezi(0.005, 0.017), d = lom(x, y, k) * sm + S.mezi(0.0, 0.030), r = S.mezi(0.002, 0.0048); S.nosnik([x, y, kz(-hl)], [x + S.mezi(-0.006, 0.006), y + S.mezi(-0.006, 0.006), kz(d)], r, S.sance(0.5) ? L.kov : L.trup2, { hran: 4, viko: true }); if (S.sance(0.4)) S.kvadr([x, y, kz(d)], [r * 1.5, r * 1.5, 0.004], ZAR, { dno: true }) }
}

const cesta = join(VEN, 'index.json'), index = existsSync(cesta) ? JSON.parse(readFileSync(cesta, 'utf8')) : {}
for (const [jm, { strana, rezy }] of Object.entries(PLAN)) {
  const postav = u => { const S = new Stavba(u, LODE.PALETA[strana], 7919 + jm.length * 31); LODE[jm](S); return S }
  const prevod = normuj(postav(0)), cela = (celky = [], postav(1)), kusy = celky, hruba = (celky = null, postav(2)); normuj(cela, prevod); normuj(hruba, prevod); const skupiny = kusy.map(([a, b]) => { const I = cela.I.slice(a, b), q = I.slice(0, 12), t = [0, 1, 2].map(k => q.reduce((s, i) => s + cela.P[i * 3 + k], 0) / q.length); return { I, t } }); { let z = 0; const I = []; for (const [a, b] of kusy) { for (let i = z; i < a; i++) I.push(cela.I[i]); z = b } for (let i = z; i < cela.I.length; i++) I.push(cela.I[i]); cela.I = I }
  for (let i = 0; i < cela.P.length / 3; i++) if (cela.C[i * 4 + 3] > 0) { const mot = cela.D[i * 4 + 3] > 0, zh = mot || Math.sin(Math.round(cela.P[i * 3 + 2] * 40) * 12.9) > -0.3; if (zh) { for (let q = 0; q < 3; q++) cela.C[i * 4 + q] *= mot ? 0.05 : 0.06; cela.C[i * 4 + 3] = 0 } cela.D[i * 4 + 3] = 0 }
  rozdel(cela, 0.055); const vypis = []
  for (let n = 0; n <= rezy.length; n++) {
    const S = new Stavba(1, LODE.PALETA[strana], 501 + n * 77 + jm.length); let g = { P: cela.P, N: cela.N, C: cela.C, D: cela.D, I: cela.I }; const strany = []
    if (n > 0) { const r = urizni(g, rezy[n - 1], n - 1, 1); g = r.g; strany.push([n - 1, -1, r.hrany]) }
    if (n < rezy.length) { const r = urizni(g, rezy[n], n, -1); g = r.g; strany.push([n, 1, r.hrany]) }
    for (const s of skupiny) { const v = k => rezy[k] + lom(s.t[0], s.t[1], k); if (n > 0 && s.t[2] <= v(n - 1) || n < rezy.length && s.t[2] > v(n)) continue; const m = new Map(); for (const i of s.I) { if (!m.has(i)) { m.set(i, g.P.length / 3); for (const [q, d] of [['P', 3], ['N', 3], ['C', 4], ['D', 4]]) for (let j = 0; j < d; j++) g[q].push(cela[q][i * d + j]) } g.I.push(m.get(i)) } }
    // saze u řezu a vnitřní strana skořápky
    const dz = i => Math.min(...strany.map(([k, sm]) => Math.max(0, sm * (rezy[k] + lom(g.P[i * 3], g.P[i * 3 + 1], k) - g.P[i * 3 + 2]))))
    const D = [...Array(g.P.length / 3).keys()].map(dz)
    for (let i = 0; i < D.length; i++) { const f = mich(0.30, 1, Math.min(1, D[i] / 0.035)); for (let q = 0; q < 3; q++) g.C[i * 4 + q] *= f; g.D[i * 4] *= Math.min(1, D[i] / 0.02) }
    const z = S.P.length / 3; for (const q of ['P', 'N', 'C', 'D']) for (const x of g[q]) S[q].push(x); for (const x of g.I) S.I.push(x + z)
    const os = [0, 0.012]
    for (let t = 0; t < g.I.length; t += 3) { const q = [g.I[t], g.I[t + 1], g.I[t + 2]]; if (q.some(i => D[i] > 0.050)) continue; const nx = g.N[q[0] * 3], ny = g.N[q[0] * 3 + 1], cx = g.P[q[0] * 3] - os[0], cy = g.P[q[0] * 3 + 1] - os[1]; if (nx * cx + ny * cy <= 0) continue; const b = S.P.length / 3; for (const i of [q[2], q[1], q[0]]) { const x = g.P[i * 3], y = g.P[i * 3 + 1], l = Math.hypot(x - os[0], y - os[1]) || 1, s = 0.0045 / l; S.P.push(x - (x - os[0]) * s, y - (y - os[1]) * s, g.P[i * 3 + 2]); S.N.push(-g.N[i * 3], -g.N[i * 3 + 1], -g.N[i * 3 + 2]); S.C.push(...S.L.trup2.c.map(v => v * 0.6), 0); S.D.push(0, 1, 0.3, 0) } S.I.push(b, b + 1, b + 2) }
    // žhavý lem na hraně pláště
    for (const [k, sm, hr] of strany) {
      for (const [a, b] of hr) {
        const [A, B] = [a.P, b.P], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 1e-4) continue
        const nx = a.N[0], ny = a.N[1]; if (nx * (A[0] - os[0]) + ny * (A[1] - os[1]) <= 0.02 || Math.abs(a.N[2]) > 0.9) continue
        const nl = Math.hypot(nx, ny) || 1, t = 0.0052, dov = p => [p[0] - nx / nl * t, p[1] - ny / nl * t, p[2] + sm * 0.0004], q = [[...A], [...B], dov(B), dov(A)], nn = (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0])
        const f = Math.sin(A[0] * 61 + k) + Math.sin(A[1] * 83 + k * 2) + Math.sin((A[0] + A[1]) * 37); S.plocha(nn * sm > 0 ? q : q.reverse(), f > 0.7 ? ZAR : f > -0.2 ? ZAR3 : f > -1.1 ? ZAR2 : latka([0.05, 0.03, 0.025]))
      }
      vnitrek(S, hruba, rezy[k], k, sm)
    }
    zastin(S, { paprsku: process.argv.includes('--rychle') ? 16 : 96, dosah: 0.10 })
    const w = await zapisGlb(VEN, `${jm}-dil-${n}`, [[`${jm}-dil-${n}`, S]]), mn = [9, 9, 9], mx = [-9, -9, -9]; S.P.forEach((x, i) => { mn[i % 3] = Math.min(mn[i % 3], x); mx[i % 3] = Math.max(mx[i % 3], x) }); const zk = x => Math.round(x * 1000) / 1000
    index[`${jm}-dil-${n}`] = { delka: 1, lod: [`${jm}-dil-${n}.glb`], stred: mn.map((m, i) => zk((m + mx[i]) / 2)), rozmer: mn.map((m, i) => zk(mx[i] - m)) }; vypis.push(`${n}: ${w.troj} tr ${w.kb.toFixed(0)} kB`)
  }
  if (index[jm]) index[jm].dily = rezy.length + 1
  console.log(jm, vypis.join(' | '))
}
writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
void T
