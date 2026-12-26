/**
 * Maják: stará stanice průchodu. Věž s lucernou stojí uprostřed přerušeného kruhu z osmi těžkých hranolových pilířů.
 *   node tools/majak.mjs [--kam složka] [--rychle]
 * Uzly: 'brana' (vše mimo světla) a 'lucerna' (svítící čočka a hranoly v pilířích; hra je rozsvěcí a zhasíná, pod nimi zůstává tmavé sklo).
 * Průchod vede podél osy z, lucerna je v počátku, největší rozměr 1.
 */
import * as T from 'three'
import { latka, mat4, mich } from './stavebnice.mjs'
import { L as LS, PI2, kolem, sloup, budova, svetylko, zapisStanici, hranol, obd } from './stanice-dily.mjs'

const L = { ...LS, trup: latka([0.235, 0.215, 0.185]), trup2: latka([0.135, 0.122, 0.108]), rez: latka([0.21, 0.105, 0.052]), svetla: latka([0.33, 0.325, 0.31]), sklo: latka([0.035, 0.05, 0.055], { k: 1 }), cocka: latka([1, 0.80, 0.48], { s: 1 }), hranolS: latka([1, 0.72, 0.36], { s: 0.9 }) }
const N = 8, KROK = 296 / (N - 1) * Math.PI / 180, uhel = i => -58 * Math.PI / 180 + i * KROK
/** Osy pilíře i: x ven od středu, y po obvodu, z do hloubky. */
const pilir = (S, i, fn) => S.v(new T.Matrix4().makeRotationZ(uhel(i)), fn)
const DELKY = [0.92, 1.05, 0.90, 1.16, 1.02, 0.94, 1.10, 0.88]      // každý pilíř jinak dlouhý ven

function brana(S) {
  const J = !S.u
  for (let i = 0; i < N; i++) pilir(S, i, () => {
    const vnj = 0.352 + 0.13 * DELKY[i], vni = 0.325, rozbity = i === 5
    // hlavní těleso: dole úzké, uprostřed širší, vršek zkosený
    const ob = (r, t, z) => obd([r, 0, 0], [0, t, 0], [0, 0, z])
    const st = (zn, ok) => k => ({ l: zn ? L.trup : L.trup2, okna: k < 4 ? ok : 0, radku: 5, m: 0, plat: 0.034 })
    hranol(S, ob(vni, 0.026, 0.040), ob(0.362, 0.058, 0.066), st(0, 0)); hranol(S, ob(0.362, 0.066, 0.072), ob(0.372, 0.068, 0.074), k => ({ l: L.trup, m: k % 2 ? 1 : 0.6, plat: 0.03, krupky: 0 }))
    const h = vnj - 0.372, r1 = 0.372 + h * 0.62
    if (rozbity) { // stržené opláštění: kostra, zbytek plátů a slepé potrubí
      hranol(S, ob(0.372, 0.058, 0.062), ob(0.394, 0.056, 0.060), st(1, 0.1))
      for (const a of [1, -1]) for (const b of [1, -1]) S.prihrada([0.394, a * 0.042, b * 0.046], [vnj - 0.03, a * 0.034, b * 0.040], 0.015, L.rez, { t: 0.0028 })
      if (J) { for (let k = 0; k < 3; k++) { const x = 0.41 + k * 0.022; for (const b of [1, -1]) S.nosnik([x, -0.045, b * 0.046], [x, 0.045, b * 0.046], 0.005, L.rez); for (const a of [1, -1]) S.nosnik([x, a * 0.042, -0.046], [x, a * 0.042, 0.046], 0.005, L.rez) } for (const [y, z, d] of [[0.012, 0.01, 0.09], [-0.014, -0.012, 0.075], [0.0, 0.022, 0.06]]) S.nosnik([0.39, y, z], [0.39 + d, y + 0.006, z], 0.010, L.kov, { hran: 7, viko: true }); S.v(mat4([0.396, 0, 0], [0, 0, -Math.PI / 2]), () => S.technika(0.08, 0.09, 20, 0.018)) }
      hranol(S, obd([0.44, 0.045, 0], [0.03, -0.002, 0], [0, 0, 0.036]), obd([0.44, 0.049, 0], [0.03, -0.002, 0], [0, 0, 0.036]), () => ({ l: L.trup, plat: 0.03 }))
    } else {
      hranol(S, ob(0.372, 0.058, 0.062), ob(r1, 0.052, 0.056), st(1, 0.55)); hranol(S, ob(r1, 0.044, 0.048), ob(vnj - 0.016, 0.040, 0.044), st(0, 0.35)); hranol(S, ob(vnj - 0.016, 0.050, 0.052), ob(vnj, 0.034, 0.036), k => ({ l: L.trup, plat: 0.03, krupky: k === 4 ? 0.2 : 0.03 }))
      if (J) {
        S.v(mat4([vnj, 0, 0], [0, 0, -Math.PI / 2]), () => { S.technika(0.05, 0.06, 9, 0.016); S.antena([i % 2 ? 0.01 : -0.012, 0, 0.012], 0.05 + 0.02 * (i % 3), { t: 0.0022 }); if (i % 3 === 0) S.talir([-0.01, 0.014, -0.014], 0.013, [0.5, 1.2, 0]) })
        for (const s of [1, -1]) { for (let k = 0; k < 4; k++) S.kvadr([mich(0.385, r1 - 0.012, k / 3), s * 0.0565, 0], [0.005, 0.007, 0.10], L.trup2, { dno: true }); for (let k = 0; k < 3; k++) S.nosnik([0.374, s * (0.030 + k * 0.007), s * 0.066], [r1, s * (0.026 + k * 0.007), s * 0.060], 0.0045, k === 1 ? L.rez : L.kov, { hran: 6 }) }
        // záplaty a rez
        for (let k = 0; k < 4; k++) { const s = S.sance(0.5) ? 1 : -1, x = S.mezi(0.385, r1 - 0.012), y = S.mezi(-0.035, 0.035); S.kvadr([x, y, s * 0.0615], [S.mezi(0.012, 0.024), S.mezi(0.012, 0.03), 0.004], S.sance(0.45) ? L.rez : S.sance(0.5) ? L.svetla : L.trup2, { dno: true }) }
      }
    }
    // tmavé sklo hranolu směrem k lucerně a rám kolem
    if (S.u < 2) { S.kvadr([vni - 0.004, 0, 0], [0.018, 0.022, 0.056], L.sklo, { dno: true }); for (const z of [-0.034, 0.034]) S.kvadr([vni - 0.004, 0, z], [0.026, 0.040, 0.007], L.trup2, { dno: true }); if (J) for (const y of [-0.016, 0.016]) S.kvadr([vni - 0.004, y, 0], [0.024, 0.006, 0.066], L.kov, { dno: true }) }
    if (J) for (const z of [1, -1]) svetylko(S, [vnj - 0.008, 0.052, z * 0.05], 0.005)
  })
  // spojky mezi pilíři: dvojice příhrad, opláštěná chodba a kabely; jedna chodba přerušená
  for (let i = 0; i < N - 1; i++) S.v(new T.Matrix4().makeRotationZ(uhel(i) + KROK / 2), () => {
    const R = 0.398, d = R * Math.sin(KROK / 2) - 0.050, x = R * Math.cos(KROK / 2)
    for (const z of [-0.036, 0.036]) S.prihrada([x, -d - 0.006, z], [x, d + 0.006, z], 0.026, L.trup2, { t: 0.0042 })
    if (i === 4) { for (const s of [1, -1]) hranol(S, obd([x + 0.004, s * (d + 0.006), 0], [0.013, 0, 0], [0, 0, 0.014]), obd([x + 0.004, s * 0.055, 0], [0.013, 0, 0], [0, 0, 0.014]), () => ({ l: L.trup, plat: 0.026 })) }
    else hranol(S, obd([x + 0.004, -d - 0.008, 0], [0.014, 0, 0], [0, 0, 0.016]), obd([x + 0.004, d + 0.008, 0], [0.014, 0, 0], [0, 0, 0.016]), k => ({ l: L.trup, plat: 0.026, okna: 0.7, radku: 2 }))
    if (J) { for (const [xx, z] of [[x - 0.020, 0.012], [x - 0.022, -0.004], [x - 0.018, -0.018]]) S.nosnik([xx, -d - 0.01, z], [xx, d + 0.01, z], 0.0052, z > 0 ? L.rez : L.kov, { hran: 6 }); S.nosnik([x + 0.022, -d, 0.036], [x + 0.022, d, -0.036], 0.004, L.kov, { hran: 4 }); S.nosnik([x + 0.022, -d, -0.036], [x + 0.022, d, 0.036], 0.004, L.kov, { hran: 4 }); for (let k = -1; k < 2; k++) S.kvadr([x, k * d * 0.6, 0], [0.034, 0.008, 0.094], L.trup2, { dno: true }) }
  })
  // věž: patka s molem, dřík s pruhy strany, ochoz, strážnice, střecha
  const V = (p, n, o) => sloup(S, p, n, { n1: 8, ...o })
  V([[0.050, -0.520, { l: L.trup2 }], [0.092, -0.505, { l: L.trup2, krupky: 0.2 }], [0.118, -0.470, { okna: 0.9, radku: 4 }], [0.118, -0.440, { l: L.trup2 }], [0.100, -0.430, { okna: 0.8, radku: 3 }], [0.092, -0.398, { krupky: 0.25 }], [0.060, -0.392]], 16)
  V([[0.062, -0.394, { okna: 0.25 }], [0.054, -0.340, { m: 1, krupky: 0 }], [0.050, -0.300, { okna: 0.3 }], [0.045, -0.250, { m: 1, krupky: 0 }], [0.0415, -0.205, { okna: 0.3 }], [0.037, -0.150, { l: L.trup2 }], [0.036, -0.098]], 12)
  V([[0.034, -0.110, { l: L.trup2 }], [0.066, -0.092, { l: L.trup2 }], [0.070, -0.088, {}], [0.070, -0.080, {}], [0.050, -0.078, { okna: 1, radku: 1 }], [0.048, -0.064, {}], [0.03, -0.062]], 16)
  V([[0.030, 0.062, { l: L.trup2 }], [0.056, 0.064, {}], [0.057, 0.072, { l: L.rez, plat: 0.02 }], [0.040, 0.094, { l: L.rez, plat: 0.02 }], [0.016, 0.108, {}], [0.014, 0.122, {}], [0.004, 0.130]], 16)
  S.antena([0, 0.128, 0], 0.075, { t: 0.0028, ramena: [0.4, 0.6, 0.8] })
  const M = J ? 12 : 6
  for (let i = 0; i < M; i++) S.v(kolem((i + 0.5) / M * PI2), () => { S.nosnik([0.049, -0.064, 0], [0.049, 0.064, 0], J ? 0.0042 : 0.007, L.kov, { hran: 4 }); if (J) for (const y of [-0.022, 0.022]) S.nosnik([0.049, y, 0], [0.049 * Math.cos(PI2 / M), y, 0.049 * Math.sin(PI2 / M)], 0.0026, L.kov, { hran: 3 }) })
  if (J) {
    for (let i = 0; i < 28; i++) S.v(kolem(i / 28 * PI2, [0.068, -0.080, 0]), () => { S.nosnik([0, 0, 0], [0, 0.011, 0], 0.0012, L.kov, { hran: 3 }); S.nosnik([0, 0.011, 0], [0.068 * Math.cos(PI2 / 28) - 0.068, 0.011, 0.068 * Math.sin(PI2 / 28)], 0.0011, L.kov, { hran: 3 }) })
    for (let i = 0; i < 8; i++) S.v(kolem((i + 0.5) / 8 * PI2), () => { S.nosnik([0.120, -0.455, 0], [0.060, -0.36, 0], 0.007, L.trup2); S.kvadr([0.119, -0.455, 0], [0.012, 0.050, 0.014], L.trup2, { dno: true, sraz: 0.12 }); if (i % 2) S.nosnik([0.0585, -0.39, 0.012], [0.038, -0.11, 0.008], 0.0045, i % 4 === 1 ? L.rez : L.kov, { hran: 5 }) })
    for (let i = 0; i < 14; i++) S.v(kolem(S.r() * PI2, [S.mezi(0.066, 0.088), -0.396, 0]), () => S.technika(0.018, 0.02, 2, 0.016))
    for (let i = 0; i < 7; i++) S.v(kolem(i / 7 * PI2 + 0.3, [mich(0.060, 0.043, i / 7), mich(-0.38, -0.22, i / 7), 0]), () => S.kvadr([0, 0, 0], [0.004, S.mezi(0.012, 0.024), S.mezi(0.01, 0.018)], S.sance(0.5) ? L.rez : L.svetla, { dno: true }))
  }
  // mola pro čluny: tři nestejná ramena z patky
  for (const [a, d] of [[Math.PI / 2, 0.23], [-Math.PI / 2, 0.17], [Math.PI / 2 + 2.3, 0.15]]) S.v(kolem(a, [0, -0.455, 0]), () => { budova(S, [0.112 + d / 2, 0, 0], [d, 0.018, 0.030], { dno: true, okna: 0.8, zuz: 1 }); S.prihrada([0.10, -0.022, 0], [0.10 + d * 0.9, -0.012, 0], 0.014, L.trup2, { t: 0.0026 }); if (J) for (let k = 0; k < 3; k++) { S.kvadr([0.15 + d * 0.26 * k, 0, 0], [0.012, 0.026, 0.044], L.trup2, { dno: true }); svetylko(S, [0.15 + d * 0.26 * k, 0.014, 0.022], 0.003, L.hala) } S.kvadr([0.112 + d, 0, 0], [0.014, 0.034, 0.05], L.trup, { dno: true, sraz: 0.15 }) })
  // vzpěry od patky ke krajním pilířům a lana od střechy
  for (const i of [0, N - 1]) { const a = uhel(i), p = [Math.cos(a) * 0.395, Math.sin(a) * 0.395]; for (const z of [-0.030, 0.030]) S.prihrada([Math.sign(p[0]) * 0.10, -0.455, z], [p[0], p[1] - 0.03, z], 0.024, L.trup2, { t: 0.004 }); S.nosnik([Math.sign(p[0]) * 0.10, -0.455, 0], [p[0], p[1] - 0.03, 0], 0.014, L.trup, { hran: 6 }) }
  for (const i of [2, 5]) { const a = uhel(i); for (const z of [-0.02, 0.02]) S.nosnik([Math.cos(a) * 0.02, 0.115, z * 0.4], [Math.cos(a) * 0.325, Math.sin(a) * 0.325, z], S.u ? 0.004 : 0.0024, L.kov, { hran: 3 }) }
  // tmavé jádro čočky, zůstane, i když lucerna zhasne
  sloup(S, [[0.004, -0.050, { hladke: 1, l: L.sklo }], [0.026, -0.044, { hladke: 1, l: L.sklo }], [0.032, 0, { hladke: 1, l: L.sklo }], [0.026, 0.044, { hladke: 1, l: L.sklo }], [0.004, 0.050]], 14, { n1: 8 })
}

function lucerna(S) {
  // skládaná čočka: hranolové prstence, uprostřed silnější
  const n = S.u ? 3 : 9, g = { hladke: 1, l: L.cocka }
  for (let k = 0; k < n; k++) { const y = (k - (n - 1) / 2) * 0.108 / n, h = 0.040 / n, r = 0.040 - Math.abs(y) * 0.22; sloup(S, [[r * 0.86, y - h, g], [r, y - h * 0.2, g], [r, y + h * 0.2, g], [r * 0.86, y + h]], 18, { n1: 8 }) }
  // hranoly v pilířích, odkud světlo jde dál
  for (let i = 0; i < N; i++) if (i !== 5) pilir(S, i, () => { const r = 0.3105; if (S.u) return S.kvadr([r, 0, 0], [0.004, 0.018, 0.050], L.hranolS, { dno: true }); for (let k = 0; k < 5; k++) S.kvadr([r, 0, (k - 2) * 0.0108], [0.005, 0.019, 0.0082], L.hranolS, { dno: true, zuz: 0.8 }) })
}
console.log(JSON.stringify(await zapisStanici('majak', [['brana', brana], ['lucerna', lucerna]], { norm: 'vse', dosah: 0.1, zrno: 4177, paleta: L })))
