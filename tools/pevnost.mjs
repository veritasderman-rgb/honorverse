/**
 * Pevnost loděnic nad Marsem: hvězdicová tvrz se čtyřmi bastiony na osách, kosočtverec hradeb, čtyři loděnice na úhlopříčkách.
 *   node tools/pevnost.mjs [--kam složka] [--rychle]
 * Uzly a jejich místa odpovídají jádru hry (src/jadro/nova.ts, pevnost()): baterie-1 +x, -2 −x, -3 +z, -4 −z ve 130, štít y 95, reaktory (±55, −85), doky (±95, 0, −95).
 * index.json: prumer = velikost ve scéně, při které tahle místa sedí.
 */
import * as T from 'three'
import { Stavba, latka, mat4, mich } from './stavebnice.mjs'
import * as LODE from './lode.mjs'
import { koule } from './lode2.mjs'
import { L as LS, PI2, kolem, sloup, budova, svetylko, zapisStanici, hranol, obd, deska, osmi } from './stanice-dily.mjs'

const L = { ...LS, trup: latka([0.245, 0.215, 0.19]), trup2: latka([0.135, 0.118, 0.105]), beton: latka([0.175, 0.16, 0.15]), oranz: latka([0.36, 0.13, 0.035]), zaklad: latka([0.27, 0.105, 0.05]), svar: latka([0.75, 0.9, 1], { s: 1 }) }
const V = 1 / 320, UH = [0, Math.PI, Math.PI / 2, -Math.PI / 2], DR = 95 * Math.SQRT2 * V, RB = 130 * V

/** Rozestavěná loď ze stejných návrhů jako flotila: od záď po řez hotový trup v základní barvě, před ním jen žebra a kýl. */
function rozestavena(S, jmeno, strana, hotovo, o = {}) {
  const A = new Stavba(S.u ? 2 : 1, LODE.PALETA[strana], 333); LODE[jmeno](A)
  const M = S.M, rez = 0.45 - hotovo, v = new T.Vector3(), n = new T.Vector3(), otoc = M.determinant() < 0
  const w = z => o.sirka ? o.sirka(z) : [0.095, 0.062]
  for (let t = 0; t < A.I.length; t += 3) {
    const q = [A.I[t], A.I[t + 1], A.I[t + 2]], z = (A.P[q[0] * 3 + 2] + A.P[q[1] * 3 + 2] + A.P[q[2] * 3 + 2]) / 3, y = (A.P[q[0] * 3 + 1] + A.P[q[1] * 3 + 1] + A.P[q[2] * 3 + 1]) / 3
    if (z < rez || (o.strop && y > o.strop && z < rez + 0.35)) continue
    const b = S.P.length / 3, holy = S.sm % 997 / 997; S.r()
    for (const i of otoc ? [...q].reverse() : q) {
      v.set(A.P[i * 3], A.P[i * 3 + 1], Math.max(A.P[i * 3 + 2], rez)).applyMatrix4(M); n.set(A.N[i * 3], A.N[i * 3 + 1], A.N[i * 3 + 2]).transformDirection(M)
      S.P.push(v.x, v.y, v.z); S.N.push(n.x, n.y, n.z)
      const sv = A.C[i * 4 + 3] > 0, j = (A.C[i * 4] + A.C[i * 4 + 1] + A.C[i * 4 + 2]) / 0.9, c = sv ? [0.05, 0.05, 0.055] : holy < 0.45 ? L.zaklad.c : [0.30, 0.29, 0.27]
      S.C.push(c[0] * (sv ? 1 : j), c[1] * (sv ? 1 : j), c[2] * (sv ? 1 : j), 0); S.D.push(0, 1, sv ? 0.3 : 0.15, 0)
    }
    S.I.push(b, b + 1, b + 2)
  }
  // žebra a kýl před řezem
  const od = -0.48, pocet = S.u ? 4 : Math.round((rez - od) / 0.05)
  for (let k = 0; k <= pocet; k++) {
    const z = mich(rez, od, k / pocet), [a, h] = w(z), q = [[a * 0.6, h], [a, h * 0.4], [a, -h * 0.5], [a * 0.5, -h], [-a * 0.5, -h], [-a, -h * 0.5], [-a, h * 0.4], [-a * 0.6, h]]
    for (let i = 0; i < 8; i++) if (k < pocet - 2 || i > 1 && i < 6) S.nosnik([...q[i], z], [...q[(i + 1) % 8], z], S.u ? 0.016 : 0.010, i % 3 ? L.zaklad : L.kov, { hran: S.u ? 3 : 4 })
  }
  for (const [x, y] of [[0, -0.92], [0.85, -0.45], [-0.85, -0.45], [0.95, 0.35], [-0.95, 0.35]]) { const [a, h] = w(rez), [c, d] = w(od); S.nosnik([x * a, y * h, rez + 0.02], [x * c, y * d, od], S.u ? 0.016 : y < -0.9 ? 0.020 : 0.009, L.zaklad, { hran: 4 }) }
  if (!S.u) { for (let k = 0; k < 3; k++) S.kvadr([0, w(0)[1] * (0.3 - k * 0.55), (rez + od) / 2 + 0.05], [w(0)[0] * 1.6, 0.006, (rez - od) * 0.72], L.trup2, { dno: true }); S.v(mat4([0, -w(0)[1] * 0.2, (rez + od) / 2]), () => S.technika(0.13, 0.34, 30, 0.05)) }
}
const SIRKA = { vladar: z => { const t = Math.min(1, (z + 0.5) / 0.35); return [0.05 + 0.085 * t, 0.028 + 0.036 * t] }, aragon: z => (z < -0.33 ? [0.135, 0.058] : [0.090, 0.060]), praporec: z => { const t = Math.min(1, (z + 0.5) / 0.3); return [0.012 + 0.040 * t, 0.045 + 0.028 * t] }, burgos: z => { const t = Math.min(1, (z + 0.5) / 0.16); return [0.036 + 0.018 * t, 0.028 + 0.018 * t] } }

function jadro(S) {
  const r = 0.056
  sloup(S, [-1, -0.72, -0.35, 0, 0.35, 0.72, 1].map(k => [Math.max(0.018, Math.sqrt(1 - k * k * 0.92) * r), k * r, { l: L.jadro }]), 18, { n1: 8 })
  for (const y of S.u ? [0] : [-0.030, 0, 0.030]) { const q = Math.sqrt(1 - (y / r) ** 2) * r + 0.004; sloup(S, [[q, y - 0.004, { hladke: 1, l: L.kov }], [q + 0.008, y - 0.003, { hladke: 1, l: L.trup2 }], [q + 0.008, y + 0.003, { hladke: 1, l: L.kov }], [q, y + 0.004]], 20, { n1: 8 }) }
  for (let i = 0; i < (S.u ? 4 : 8); i++) S.v(kolem((i + 0.5) / (S.u ? 4 : 8) * PI2), () => { S.nosnik([0.030, -0.060, 0], [0.066, -0.022, 0], 0.008, L.trup2); S.nosnik([0.066, -0.022, 0], [0.066, 0.022, 0], 0.008, L.trup2); S.nosnik([0.066, 0.022, 0], [0.030, 0.060, 0], 0.008, L.trup2) })
}

/** Jeřáb: sloup, rameno, lano s břemenem; hák k +x. */
function jerab(S, v, d, o = {}) {
  S.v(mat4([0, 0, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -0.008], [[0, 0], [0, 0.009], [0.008, 0.011]], 10, L.trup2))
  S.prihrada([0, 0.006, 0], [0, v, 0], 0.009, L.zluta, { t: 0.0018 }); S.prihrada([-d * 0.35, v, 0], [d, v, 0], 0.0075, L.zluta, { t: 0.0016 }); S.kvadr([-d * 0.35, v - 0.006, 0], [0.012, 0.013, 0.012], L.trup2, { dno: true })
  if (S.u) return; S.nosnik([0, v, 0], [0, v + 0.020, 0], 0.003, L.zluta); for (const x of [d * 0.9, -d * 0.3]) S.nosnik([0, v + 0.020, 0], [x, v + 0.003, 0], 0.0011, L.kov, { hran: 3 }); S.kvadr([0.008, v - 0.007, 0.004], [0.009, 0.009, 0.007], L.okna.s ? L.trup : L.trup, { dno: true })
  const x = d * (o.hak ?? 0.75), h = o.spust ?? v * 0.5; S.nosnik([x, v, 0], [x, v - h, 0], 0.0010, L.kov, { hran: 3 }); S.kvadr([x, v - h, 0], [0.016, 0.008, 0.012], S.sance(0.5) ? L.oranz : L.trup, { dno: true }); svetylko(S, [d, v + 0.006, 0], 0.003)
}

function zaklad(S) {
  S.krokP = 3; S.ridka = true; S.platB = 0.042; S.oknaK = 0.55
  const J = !S.u, P = (x, y, z, w, h, d, o = {}) => S.v(mat4([x, 0, z]), () => deska(S, osmi(w / 2, d / 2, Math.min(w, d) * (o.k ?? 0.16)), y, y + h, { zuz: o.zuz ?? 0.94, st: i => ({ okna: o.okna ?? 0.8, radku: 4, m: o.m?.includes(i) ? 1 : 0, l: o.l }), vrch: { krupky: 0.2, l: o.lv }, dno: o.dno ? { l: L.trup2 } : null }))
  // horní tvrz: stupňovité bloky, nahoře dvě nestejné věže
  P(0, 0.062, 0, 0.270, 0.034, 0.270, { zuz: 1.0, k: 0.28, l: L.beton, dno: 1, okna: 0.5 }); P(0, 0.096, 0, 0.250, 0.030, 0.250, { k: 0.28, okna: 0.9 }); P(0, 0.126, 0, 0.176, 0.030, 0.186, { k: 0.24, okna: 0.95 })
  P(0.030, 0.156, 0.026, 0.080, 0.050, 0.090, { okna: 1 }); P(0.032, 0.206, 0.028, 0.060, 0.026, 0.064, { okna: 1, m: [1, 5] }); P(-0.046, 0.156, -0.030, 0.056, 0.036, 0.070, { okna: 1, zuz: 0.9 }); P(-0.046, 0.192, -0.030, 0.066, 0.009, 0.080, { okna: 1, zuz: 1.02, dno: 1 }); P(0.034, 0.156, -0.052, 0.050, 0.022, 0.046, { okna: 0.8 }); P(-0.040, 0.156, 0.046, 0.054, 0.018, 0.050, { okna: 0.8 })
  // dolní tvrz: obrácená pyramida s úložišti
  P(0, -0.092, 0, 0.240, 0.030, 0.240, { k: 0.28, zuz: 1.06, okna: 0.7, l: L.beton, dno: 1 }); P(0, -0.128, 0, 0.170, 0.036, 0.170, { k: 0.26, zuz: 1.12, okna: 0.9, dno: 1 }); P(0, -0.176, 0, 0.100, 0.048, 0.110, { zuz: 1.2, okna: 0.9, dno: 1 }); P(0, -0.215, 0, 0.050, 0.040, 0.056, { zuz: 1.3, okna: 0.6, dno: 1 })
  S.v(mat4([0, 0, 0], [Math.PI, 0, 0]), () => S.antena([0, 0.215, 0], 0.075, { t: 0.0028, ramena: [0.3, 0.5, 0.7] }))
  // osm pilířů kolem jádra
  for (let i = 0; i < 8; i++) S.v(kolem((i + 0.5) / 8 * PI2), () => { S.kvadr([0.108, 0, 0], [0.020, 0.126, 0.026], L.trup2, { dno: true, sraz: 0.12 }); if (J) { for (const z of [-0.017, 0.017]) S.nosnik([0.104, -0.062, z], [0.104, 0.062, z], 0.004, L.kov, { hran: 6 }); S.kvadr([0.1185, 0, 0], [0.002, 0.10, 0.008], L.oranz, { dno: true }) } })
  // čtyři zdi k bastionům: opevněný hřbet s chodbou, kolejí a potrubím
  UH.forEach((a, k) => S.v(kolem(a), () => {
    const st = (o = {}) => i => ({ okna: i === 4 || i === 5 ? 0 : 0.85, radku: 4, l: i === 5 ? L.trup2 : L.trup, krupky: i === 4 ? 0.2 : 0.05, ...o })
    const ob = (x, y, h, w) => [[x, y - h, -w], [x, y - h, w], [x, y + h, w * 0.72], [x, y + h, -w * 0.72]]
    hranol(S, ob(0.118, 0, 0.050, 0.036), ob(0.362, 0, 0.026, 0.024), i => (i < 4 ? st()([5, 0, 4, 2][i]) : null))
    if (J) { for (const z of [-0.010, 0.010]) S.nosnik([0.13, 0.051, z], [0.36, 0.028, z], 0.0032, L.kov, { hran: 4 }); for (let i = 0; i < 9; i++) { const x = 0.14 + i * 0.025, h = mich(0.050, 0.026, (x - 0.118) / 0.244); for (const s of [1, -1]) S.v(mat4([x, 0, s * mich(0.033, 0.022, (x - 0.118) / 0.244)]), () => S.kvadr([0, 0, 0], [0.006, h * 1.9, 0.010], L.trup2, { dno: true })) }; for (const s of [1, -1]) S.nosnik([0.12, -0.034, s * 0.037], [0.36, -0.018, s * 0.026], 0.0055, s > 0 ? L.zluta : L.kov, { hran: 6 }); S.v(mat4([0.2 + (k % 2) * 0.08, 0.040, 0]), () => S.technika(0.05, 0.03, 8, 0.014)) }
    budova(S, [0.235, 0.050, 0], [0.045, 0.034, 0.034], { okna: 1, m: k < 2 ? [1] : [] }); S.antena([0.245, 0.067, 0.008], 0.045, { t: 0.0015 })
  }))
  // kosočtverec hradeb mezi bastiony: zděné bloky a mezi nimi příhrady
  for (let k = 0; k < 4; k++) S.v(kolem(Math.PI / 4 + k * Math.PI / 2), () => {
    const x = RB / Math.SQRT2, d = x - 0.050, zad = Math.sin(Math.PI / 4 + k * Math.PI / 2) < 0      // zad: strana doků
    for (const y of [-0.018, 0.018]) S.prihrada([x, y, -d], [x, y, d], 0.017, L.trup2, { t: 0.003 })
    for (const s of J ? [-0.72, -0.38, 0.38, 0.72] : [-0.55, 0.55]) budova(S, [x, 0, s * d], [0.046, 0.058, d * (J ? 0.24 : 0.5)], { okna: 0.95, dno: true, m: s > 0.7 ? [0] : [], l: s < 0 ? undefined : L.trup })
    budova(S, [x, 0.0, 0], [0.056, 0.074, 0.074], { okna: 0.95, dno: true }); budova(S, [x - 0.006, 0.046, 0], [0.034, 0.020, 0.050], { okna: 1 })
    if (J) { for (let i = 0; i < 3; i++) S.nosnik([x - 0.018 + i * 0.018, 0.034, -d], [x - 0.018 + i * 0.018, 0.034, d], 0.0035, i === 1 ? L.oranz : L.kov, { hran: 5 }); for (const s of [1, -1]) S.v(mat4([x + 0.008, 0.029, s * d * 0.55]), () => S.antena([0, 0, 0], 0.04, { t: 0.0014 })) }
    // spojka k tvrzi a k loděnici
    for (const y of [-0.03, 0.03]) S.prihrada([0.135, y, 0], [x - 0.02, y * 0.6, 0], 0.022, L.trup2, { t: 0.0036 })
    for (const z of [-0.026, 0.026]) S.prihrada([x + 0.02, 0, z], [zad ? DR - 0.05 : 0.335, 0, z], 0.018, L.trup2, { t: 0.0032 })
    if (!zad) lesni(S, k)
  })
  if (J) { for (let i = 0; i < 44; i++) { const a = S.r() * PI2, r = S.mezi(0.088, 0.112); S.v(kolem(a, [r, 0.126, 0]), () => S.technika(0.02, 0.02, 2, 0.013)) } S.antena([0.034, 0.232, 0.028], 0.062, { t: 0.0022 }); S.antena([-0.050, 0.201, -0.03], 0.05, { t: 0.0018 }); S.talir([-0.04, 0.206, -0.044], 0.012, [0.4, 2.2, 0]); S.talir([0.036, 0.182, -0.052], 0.015, [0.5, 3.4, 0]); for (const [x, z, a] of [[0.075, 0.075, -0.8], [-0.078, 0.07, 2.4]]) S.v(mat4([x, 0.126, z], [0, a, 0]), () => jerab(S, 0.052, 0.055)) }
}
/** Volné lešení vpředu (k hráči) s rozestavěným trupem; místní +x ven, trup podél z. */
function lesni(S, k) {
  const J = !S.u, x0 = 0.330, x1 = 0.440, d = 0.120, n = J ? 6 : 3, y = 0.056
  for (let i = 0; i < n; i++) { const z = mich(-d, d, i / (n - 1)); S.prihrada([x0, -y, z], [x0, y, z], 0.010, L.zluta, { t: 0.002 }); S.prihrada([x0, -y, z], [x1, -y, z], 0.010, L.zluta, { t: 0.002 }); if (i % 2 === k % 2) { S.prihrada([x0, y, z], [x1 - 0.02, y, z], 0.009, L.zluta, { t: 0.0018 }); if (J) { S.nosnik([x1 - 0.04, y, z], [x1 - 0.04, y - 0.022, z], 0.001, L.kov, { hran: 3 }); S.kvadr([x1 - 0.05, y + 0.006, z], [0.014, 0.008, 0.012], L.trup2, { dno: true }) } } if (J) svetylko(S, [x1, -y + 0.007, z], 0.004) }
  for (const [x, yy] of [[x0, -y], [x0, y], [x1, -y], [x0, 0]]) S.prihrada([x, yy, -d - 0.006], [x, yy, d + 0.006], 0.009, L.trup2, { t: 0.0018 })
  if (J) for (const yy of [-0.024, 0.022]) { S.kvadr([x0 + 0.010, yy, 0], [0.012, 0.0022, d * 2], L.trup2, { dno: true }); for (let i = 0; i < 9; i++) S.nosnik([x0 + 0.016, yy, mich(-d, d, i / 8)], [x0 + 0.016, yy + 0.008, mich(-d, d, i / 8)], 0.0008, L.kov, { hran: 3 }) }
  const [j, st, h] = k ? ['burgos', 'souper', 0.40] : ['aragon', 'souper', 0.34]
  S.v(mat4([0.388, -0.008, 0], [0, k ? 0 : Math.PI, 0], k ? 0.225 : 0.232), () => rozestavena(S, j, st, h, { sirka: SIRKA[j], strop: 0.09 }))
  if (J) { for (let i = 0; i < 5; i++) svetylko(S, [S.mezi(0.36, 0.415), S.mezi(-0.02, 0.018), S.mezi(-0.08, 0.05)], 0.0026, L.svar); S.v(mat4([x0 + 0.002, y + 0.004, 0.03], [0, 0.5, 0]), () => jerab(S, 0.040, 0.06, { spust: 0.05 })) }
  budova(S, [x0 - 0.012, y - 0.004, -0.05], [0.026, 0.024, 0.055], { okna: 1, dno: true })
}

function stit(S) {
  const J = !S.u, y0 = 95 * V
  // stožár a koruna: osm vzhůru rozevřených desek kolem svítícího prstence
  sloup(S, [[0.030, 0.150, { l: L.trup2 }], [0.024, y0 - 0.055, { okna: 0.4 }], [0.044, y0 - 0.040, { l: L.trup2 }], [0.050, y0 - 0.026, { okna: 0.9 }], [0.050, y0 - 0.012, { l: L.uzel }], [0.050, y0 - 0.004, {}], [0.044, y0 + 0.006, { l: L.trup2, krupky: 0.2 }], [0.018, y0 + 0.010]], 16, { n1: 8 })
  S.antena([0, y0 + 0.008, 0], 0.07, { t: 0.0026, ramena: [0.3, 0.5, 0.7] })
  for (let i = 0; i < 8; i++) S.v(kolem((i + 0.5) / 8 * PI2), () => {
    const body = [[0.052, y0 - 0.026, 0.016], [0.098, y0 - 0.020, 0.034], [0.142, y0 + 0.012, 0.050], [0.168, y0 + 0.062, 0.030]], t = 0.0045
    for (let k = 0; k < 3; k++) {
      const [a, b] = [body[k], body[k + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [-dy / l * t, dx / l * t], q = (p, z, s) => [p[0] + s * n[0], p[1] + s * n[1], z * p[2]], o = { zvys: 0.3, plat: 0.026, zdvih: 0.0013, hloubka: 0.002, krupky: 0.08, poklop: 0.1 }
      S.platy(q(a, -1, 1), q(a, 1, 1), q(b, 1, 1), q(b, -1, 1), { ...o, l: L.trup2, krupky: 0.25 }); S.platy(q(a, 1, -1), q(a, -1, -1), q(b, -1, -1), q(b, 1, -1), { ...o, m: k === 1 ? 1 : 0 })
      for (const s of [1, -1]) { const e = [q(a, s, -1), q(b, s, -1), q(b, s, 1), q(a, s, 1)]; S.plocha(s > 0 ? e : e.reverse(), L.kov) }
      if (k === 2) S.plocha([q(b, -1, 1), q(b, 1, 1), q(b, 1, -1), q(b, -1, -1)], L.uzel)
    }
    S.prihrada([0.030, y0 - 0.052, 0], [0.112, y0 - 0.014, 0], 0.012, L.kov, { t: 0.0024 })
    if (J) for (const z of [-1, 0, 1]) { S.nosnik([0.058, y0 - 0.019, z * 0.010], [0.138, y0 + 0.014, z * 0.034], 0.0026, L.uzel, { hran: 4 }) }
    if (J) S.v(mat4([0.152, y0 + 0.026, 0], [0, 0, 1.1]), () => S.kvadr([0, 0, 0], [0.012, 0.012, 0.04], L.trup2, { dno: true, sraz: 0.15 }))
  })
}

function dok(S, i) {
  S.krokP = 2.4; S.ridka = true; S.platB = 0.036; S.oknaK = 0.8
  const J = !S.u, a = i ? -3 * Math.PI / 4 : -Math.PI / 4, d = 0.132, H = 0.062
  S.v(kolem(a, [DR, 0, 0]), () => {
    // zadní dílny, silná podlaha a strop, sedm žeber ve tvaru C otevřených ven
    budova(S, [-0.048, 0, 0], [0.028, H * 2 + 0.010, d * 2], { okna: 0.9, zuz: 1, dno: true }); budova(S, [0.004, -H, 0], [0.086, 0.016, d * 2], { okna: 0.5, zuz: 1, dno: true, l: L.beton }); budova(S, [-0.018, H, 0], [0.044, 0.014, d * 2], { okna: 0.7, zuz: 1, dno: true })
    const n = J ? 7 : 3
    for (let k = 0; k < n; k++) { const z = mich(-d + 0.004, d - 0.004, k / (n - 1)), kraj = k === 0 || k === n - 1
      hranol(S, obd([0.046, -H - 0.006, z], [0.010, 0, 0], [0, 0, 0.005]), obd([0.050, -0.018, z], [0.006, 0, 0], [0, 0, 0.004]), q => ({ l: q % 2 ? L.oranz : L.trup, plat: 0.03 }))
      hranol(S, obd([-0.010, H - 0.002, z], [0.030, 0, 0], [0, 0, 0.005]), obd([-0.004, H + 0.018, z], [0.040, 0, 0], [0, 0, 0.004]), () => ({ l: kraj ? L.oranz : L.trup, plat: 0.03 }))
      if (J) { S.kvadr([-0.032, 0, z], [0.006, H * 2 - 0.016, 0.008], L.trup2, { dno: true }); svetylko(S, [0.052, -0.012, z], 0.0036, k % 2 ? L.svetlo : L.uzel); S.kvadr([0.010, H + 0.0055, z + 0.018], [0.040, 0.002, 0.005], L.hala, { dno: true }) } }
    if (J) { for (let k = 0; k < 14; k++) S.kvadr([0.0475, -H + 0.002, mich(-d, d, (k + 0.5) / 14)], [0.002, 0.012, d / 14], k % 2 ? L.zluta : L.tma, { dno: true }); for (let k = 0; k < 5; k++) S.kvadr([-0.0335, k % 2 ? 0.024 : -0.024, mich(-d * 0.85, d * 0.85, k / 4)], [0.002, 0.026, 0.034], k % 2 ? L.hala : L.tma, { dno: true }) }
    // rozestavěný trup na kýlových podporách
    const [j, st, h] = i ? ['praporec', 'hrac', 0.62] : ['aragon', 'souper', 0.52]
    S.v(mat4([0.010, -0.006, 0], [0, i ? Math.PI : 0, 0], 0.252), () => rozestavena(S, j, st, h, { sirka: SIRKA[j], strop: i ? 0.12 : 0.15 }))
    if (J) for (let k = 0; k < 6; k++) S.prihrada([0.010, -H + 0.006, mich(-0.09, 0.09, k / 5)], [0.010, -0.022, mich(-0.09, 0.09, k / 5)], 0.010, L.zluta, { t: 0.0018 })
    // portálový jeřáb a dva otočné na střeše
    const zj = i ? -0.03 : 0.045; for (const z of [zj - 0.012, zj + 0.012]) S.prihrada([-0.04, H - 0.016, z], [0.052, H - 0.016, z], 0.008, L.zluta, { t: 0.0017 }); if (J) { S.kvadr([0.012, H - 0.026, zj], [0.018, 0.012, 0.030], L.trup2, { dno: true }); for (const z of [-0.006, 0.006]) S.nosnik([0.012, H - 0.03, zj + z], [0.012, 0.022, zj + z], 0.001, L.kov, { hran: 3 }) }
    S.v(mat4([-0.030, H + 0.012, -0.075], [0, -0.3, 0]), () => jerab(S, 0.050, 0.075, { spust: 0.07 })); S.v(mat4([-0.030, H + 0.012, 0.085], [0, 0.6, 0]), () => jerab(S, 0.036, 0.055))
    budova(S, [-0.036, H + 0.022, 0.012], [0.032, 0.030, 0.058], { okna: 1, m: [0] }); budova(S, [-0.038, H + 0.044, 0.010], [0.040, 0.012, 0.036], { okna: 1, dno: true }); S.antena([-0.04, H + 0.05, 0.01], 0.04, { t: 0.0016 })
    if (J) { S.v(mat4([0.0, -H - 0.008, 0], [Math.PI, 0, 0]), () => S.technika(0.07, d * 1.9, 34, 0.018)); S.v(mat4([-0.062, 0, 0], [0, 0, Math.PI / 2]), () => S.technika(0.09, d * 1.8, 20, 0.010)); for (let k = 0; k < 6; k++) svetylko(S, [S.mezi(-0.012, 0.03), S.mezi(-0.015, 0.02), S.mezi(-0.10, 0.04)], 0.0026, L.svar) }
  })
}

function baterie(S, k) {
  const J = !S.u
  S.v(kolem(UH[k], [RB, 0, 0]), () => {
    // bastion: špice ven, dvě ramena, spodek užší
    const P = s => [[0.092 * s, 0], [0.040 * s, 0.062 * s], [-0.040 * s, 0.058 * s], [-0.056 * s, 0.026 * s], [-0.056 * s, -0.026 * s], [-0.040 * s, -0.058 * s], [0.040 * s, -0.062 * s]]
    deska(S, P(0.8), -0.040, -0.020, { zuz: 1.25, st: () => ({ okna: 0.4, l: L.trup2 }), dno: { l: L.trup2 }, vrch: null }); deska(S, P(1), -0.020, 0.012, { st: i => ({ okna: 1, radku: 4, m: 0 }), vrch: null }); deska(S, P(1), 0.012, 0.024, { zuz: 0.88, st: () => ({ okna: 0, m: 1, krupky: 0 }), vrch: { krupky: 0.08 } })
    const vez = (x, y, z, r, o, dol) => S.v(mat4([x, y, z], [dol ? Math.PI : 0, 0, 0]).multiply(new T.Matrix4().makeRotationY(-Math.PI / 2)), () => S.vez([0, 0, 0], r, o))
    vez(0.022, 0.0235, 0, 0.032, { hl: 3, dl: 2.2, kal: 0.13, hrube: 1, m: 1 }); vez(0.010, -0.040, 0, 0.026, { hl: 3, dl: 2.1, kal: 0.13, hrube: 1 }, 1)
    for (const s of [1, -1]) S.v(mat4([0.0, 0.024, s * 0.036], [0, s * 0.35, 0]), () => vez(0, 0, 0, 0.0135, { hl: 2, dl: 2.3, kal: 0.13, hrube: 1 }))
    budova(S, [-0.036, 0.040, 0], [0.026, 0.034, 0.038], { okna: 1 }); budova(S, [-0.036, 0.062, 0], [0.032, 0.010, 0.030], { okna: 1, dno: true })
    if (J) {
      S.antena([-0.036, 0.066, 0.006], 0.042, { t: 0.0016 }); S.talir([-0.036, 0.070, -0.010], 0.009, [0.3, -1.5, 0])
      for (const s of [1, -1]) { for (const x of [-0.026, 0.030]) S.vezicka([x, 0.0235, s * 0.048], 0.0052, { oto: -Math.PI / 2 }); for (let q = 0; q < 5; q++) S.kvadr([mich(-0.034, 0.034, q / 4), -0.004, s * 0.0605], [0.006, 0.030, 0.006], L.trup2, { dno: true, sraz: 0.12 }); S.v(mat4([-0.02, -0.041, s * 0.03], [Math.PI, 0, 0]), () => S.technika(0.03, 0.02, 6, 0.012)) }
      svetylko(S, [0.092, 0.0, 0], 0.005); S.v(mat4([-0.045, 0.024, 0]), () => S.technika(0.015, 0.08, 8, 0.008))
    }
  })
}

function reaktor(S, j) {
  const J = !S.u, s = j ? -1 : 1
  S.v(mat4([s * 55 * V, -85 * V, 0]), () => {
    // ležatý válec podél z s třemi svítícími pásy, na koncích chladiče
    const r = 0.050, zv = { l: L.motor }, p = [[-0.128, 0.020, L.kov], [-0.122, 0.034, L.trup2], [-0.104, 0.044, L.trup], [-0.086, r, L.trup], [-0.060, r, L.trup2], [-0.058, r * 0.94, L.motor], [-0.046, r * 0.94, L.trup2], [-0.044, r, L.trup], [-0.012, r, L.trup2], [-0.010, r * 0.94, L.motor], [0.010, r * 0.94, L.trup2], [0.012, r, L.trup], [0.044, r, L.trup2], [0.046, r * 0.94, L.motor], [0.058, r * 0.94, L.trup2], [0.060, r, L.trup], [0.086, r, L.trup], [0.104, 0.044, L.trup2], [0.122, 0.034, L.kov], [0.128, 0.020]]
    void zv; S.otocne([0, 0, 0], p, 24, L.trup, { hrany: true, nejmin: 8 })
    for (const z of [1, -1]) S.v(z > 0 ? mat4([0, 0, 0.122]) : mat4([0, 0, -0.122], [0, Math.PI, 0]), () => S.tryska([0, 0, 0], 0.021, { d: 0.9, stran: 16, lamel: 8 }))
    const n = J ? 12 : 4
    for (let i = 0; i < n; i++) S.v(new T.Matrix4().makeRotationZ((i + 0.5) / n * PI2), () => { S.kvadr([r + 0.004, 0, 0], [0.012, 0.007, 0.176], L.trup2, { dno: true, sraz: 0.12 }); if (J) { S.kvadr([r * 1.02, 0.013, 0.073], [0.003, 0.012, 0.018], L.trup, { dno: true }); S.kvadr([r * 1.02, 0.013, -0.073], [0.003, 0.012, 0.018], i % 3 ? L.trup2 : L.znak, { dno: true }) } })
    // závěsy k tvrzi
    for (const z of [-0.052, 0.052]) { S.prihrada([-s * 0.018, 0.045, z], [-s * 0.085, 0.146, z * 0.8], 0.018, L.trup2, { t: 0.0034 }); S.nosnik([0, 0.048, z], [-s * 0.050, 0.152, z * 0.8], 0.010, L.trup2) }
    if (J) for (const z of [-0.03, 0, 0.03]) S.nosnik([-s * 0.036, 0.034, z], [-s * 0.090, 0.140, z * 0.7], 0.006, z ? L.kov : L.zluta, { hran: 6 })
    // chladiče: tři dlouhé desky dolů a ven
    for (const f of [-0.5, 0.15, 0.8]) S.v(new T.Matrix4().makeRotationZ(-Math.PI / 2 + s * (f + 0.1)), () => { S.kvadr([0.106, 0, 0], [0.100, J ? 0.004 : 0.007, 0.140], L.kov, { dno: true }); if (J) { for (let q = 0; q < 11; q++) S.kvadr([0.106, 0, mich(-0.064, 0.064, q / 10)], [0.100, 0.010, 0.0026], L.tma, { dno: true }); for (const z of [-0.071, 0.071]) S.kvadr([0.106, 0, z], [0.106, 0.010, 0.005], L.trup2, { dno: true }); for (const z of [-0.04, 0.04]) S.nosnik([0.052, 0, z], [0.075, 0, z], 0.009, L.trup2) } })
    // kulové nádrže chladiva
    for (const z of J ? [-0.098, 0.098] : [0.098]) { koule(S, [s * 0.052, 0.034, z], 0.022, L.trup, { stran: 16 }); S.nosnik([s * 0.030, 0.02, z], [s * 0.045, 0.028, z], 0.008, L.kov) }
  })
}

const vysledek = await zapisStanici('pevnost', [['jadro', jadro], ['zaklad', zaklad], ['stit', stit], ['dok-1', S => dok(S, 0)], ['dok-2', S => dok(S, 1)], ...[0, 1, 2, 3].map(k => [`baterie-${k + 1}`, S => baterie(S, k)]), ['reaktor-1', S => reaktor(S, 0)], ['reaktor-2', S => reaktor(S, 1)]], { zrno: 2341, paleta: L, dosah: 0.09, prumer: m => Math.round(320 / m) })
console.log(JSON.stringify(vysledek))
