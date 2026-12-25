/** Lodě tažení: transport, tanker a vlajkové lodě. Stejná pravidla jako lode.mjs (příď −z, délka zhruba 1, jeden předpis pro všechny LOD). */
import * as T from 'three'
import { latka, mat4, mich, Trup } from './stavebnice.mjs'
import { H8, E6, BODY8, BODY6, stylH, stylE, blok, prichytky, zeber, patra, potrubi, nadrz, chladic, paluba, naTrup } from './lode.mjs'

const PI2 = Math.PI * 2
const kolemZ = (a, p = [0, 0, 0]) => new T.Matrix4().makeRotationZ(a).multiply(new T.Matrix4().makeTranslation(...p))
/** Tlumené nátěry kontejnerů. */
const BEDNY = [[0.30, 0.115, 0.045], [0.075, 0.14, 0.19], [0.27, 0.275, 0.27], [0.25, 0.175, 0.06], [0.10, 0.155, 0.115], [0.16, 0.17, 0.185]].map(c => latka(c))

/** Příhrada, na LOD1 zjednodušená na dva podélníky a klikatou výplň. */
export function prih(S, a, b, s, l, o = {}) {
  if (S.u !== 1) return S.prihrada(a, b, s, l, o)
  const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), n = Math.max(2, Math.round(d.length() / s / 4)), w = Math.abs(d.y) > 0.9 * d.length() ? new T.Vector3(s * 0.45, 0, 0) : new T.Vector3(0, s * 0.45, 0), B = (t, z) => A.clone().addScaledVector(d, t).addScaledVector(w, z).toArray()
  for (const z of [1, -1]) S.nosnik(B(0, z), B(1, z), s * 0.26, l, { hran: 3 })
  for (let i = 0; i < n; i++) S.nosnik(B(i / n, i % 2 ? 1 : -1), B((i + 1) / n, i % 2 ? -1 : 1), s * 0.2, l, { hran: 3 })
}
/** Kontejner s výztuhami na bocích; osa podél z. */
export function kontejner(S, p, [w, h, d], l) {
  if (S.u > 1) return S.kvadr(p, [w, h, d], l, { dno: true })
  S.kvadr(p, [w * 0.95, h * 0.95, d * 0.98], l, { dno: true }); if (S.u) return
  const n = Math.max(4, Math.round(d / 0.015)), t = S.mezi(0.88, 1.0)
  for (let i = 0; i < n; i++) { const z = p[2] + ((i + 0.5) / n - 0.5) * d * 0.9; for (const s of [1, -1]) { S.v(mat4([p[0] + s * w * 0.475, p[1], z], [0, 0, -s * Math.PI / 2]), () => S.kvadr([0, w * 0.012, 0], [h * 0.84, w * 0.024, d / n * 0.45], l, { ton: t })); S.v(mat4([p[0], p[1] + s * h * 0.475, z], [s > 0 ? 0 : Math.PI, 0, 0]), () => S.kvadr([0, h * 0.012, 0], [w * 0.84, h * 0.024, d / n * 0.45], l, { ton: t })) } }
  for (const x of [1, -1]) for (const y of [1, -1]) S.kvadr([p[0] + x * w * 0.46, p[1] + y * h * 0.46, p[2]], [w * 0.09, h * 0.09, d], S.L.trup2, { dno: true })
  for (const s of [1, -1]) S.kvadr([p[0] + w * 0.12, p[1], p[2] + s * d * 0.495], [w * 0.06, h * 0.8, d * 0.02], S.L.kov, { dno: true })
}
/** Kulová nádrž z plátů: hladké normály, pláty se liší tónem, dva pásy a armatury. */
export function koule(S, p, r, l, o = {}) {
  const la = [12, 6, 4, 3][S.u], lo = Math.max(5, Math.round((o.stran ?? 24) / [1, 2.2, 3.4, 4.8][S.u]))
  const b = (i, j) => { const a = Math.PI * i / la, f = (j + (o.faze ?? 0)) / lo * PI2; return [Math.sin(a) * Math.cos(f), Math.sin(a) * Math.sin(f), -Math.cos(a)] }
  const ven = q => [p[0] + q[0] * r, p[1] + q[1] * r, p[2] + q[2] * r]
  for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) {
    const N = [b(i, j), b(i, j + 1), b(i + 1, j + 1), b(i + 1, j)], n = i === 0 ? [N[0], N[2], N[3]] : i === la - 1 ? [N[0], N[1], N[2]] : N
    const pas = o.pas && Math.abs(i + 0.5 - la / 2) < (S.u ? 0.6 : 1.1), t = S.u > 1 ? 1 : (S.sance(0.12) ? S.mezi(0.7, 0.85) : S.mezi(0.93, 1.05))
    S.plocha(n.map(ven), pas ? { ...l, m: [1, 0.8, 0.45, 0.4][S.u] } : l, t, n)
  }
}
/** Věnec kolem osy z: obrys [[r, z], …] po směru hodin, n dílů, mezera mezi nimi (0–1). */
export function venec(S, z0, obrys, n, o = {}) {
  const k = obrys.length
  for (let i = 0; i < n; i++) {
    if (o.jen && !o.jen(i)) continue
    const a0 = (i + (o.mez ?? 0) / 2 + (o.faze ?? 0)) / n * PI2, a1 = (i + 1 - (o.mez ?? 0) / 2 + (o.faze ?? 0)) / n * PI2, B = (q, a) => [Math.cos(a) * q[0], Math.sin(a) * q[0], z0 + q[1]]
    for (let j = 0; j < k; j++) { const p = obrys[j], q = obrys[(j + 1) % k], st = o.styl?.(j, i) ?? {}; S.platy(B(p, a0), B(p, a1), B(q, a1), B(q, a0), { plat: 0.03, zdvih: 0.0018, hloubka: 0.003, ...st }) }
    if ((o.mez ?? 0) > 0 && S.u < 3) { S.plocha(obrys.map(q => B(q, a0)).reverse(), S.L.trup2); S.plocha(obrys.map(q => B(q, a1)), S.L.trup2) }
  }
}

/* ================================================================== TRANSPORT */
/** Nákladní a evakuační loď: tupá bílá příď, dva obytné věnce, kontejnery na páteři. Žádná děla. */
export function transport(S) {
  const L = S.L, J = !S.u, B = { ...L.trup, c: [0.47, 0.475, 0.47] }
  // příď: vysoký tupý obytný blok s velkými okny
  const t = new Trup(S, [H8(-0.485, 0.046, 0.040, 0.034, { hl: 0.008, t: 0.007, d: 0.6 }), H8(-0.455, 0.068, 0.058, 0.050, { hl: 0.012, t: 0.009, d: 0.62, u: 1 }), H8(-0.345, 0.070, 0.060, 0.056, { hl: 0.012, t: 0.009, d: 0.62 }), H8(-0.300, 0.050, 0.044, 0.044, { hl: 0.01, t: 0.008, d: 0.6 })], { body: BODY8, styl: (j, i, z) => ({ ...stylH(S, [[-0.455, -0.345, [5, 6]]], { plat: 0.028, okna: 0.95 })(j, i, z), ...(j < 3 && j >= -1 ? { l: B } : {}) }) })
  t.postav()
  blok(S, -0.43, -0.315, 0.040, 0.056, 0.026, { dalka: 1, okna: 0.95, nabeh: 0.03, l: B, plat: 0.02 })
  if (S.u < 2) {
    for (const [y, w] of [[0.022, 0.040], [0.010, 0.042], [-0.012, 0.040]]) S.pasOken([w, y, -0.4865], [-w, y, -0.4865], 0.008, 1, { n: [0, 0, -1], ok: 1.3 })
    S.pasOken([0.028, 0.071, -0.421], [-0.028, 0.071, -0.421], 0.010, 1, { n: [0, 0.7, -0.7], ok: 1.5 })
    S.v(mat4([0, -0.004, -0.5]), () => S.otocne([0, 0, 0], J ? [[0.0015, 0, L.okna], [0.0015, 0.009, L.trup2], [0, 0.0105, L.kov], [0, 0.0165], [0.006, 0.019], [0.014, 0.020]] : [[0, 0], [0, 0.014], [0.014, 0.016]], 16, L.kov))
    S.antena([0.012, 0.082, -0.35], 0.055, { t: 0.0022 }); S.antena([-0.014, 0.082, -0.36], 0.035); S.talir([0, 0.090, -0.325], 0.017, [0.5, 0.5, 0]); paluba(S, t, -0.335, -0.305, 0.05, 8)
  }
  // páteř
  if (S.u < 3) S.otocne([0, 0, -0.31], [[0, 0.022], [0.62, 0.022]], 10, L.trup2, { nejmin: 4 }); else S.kvadr([0, 0, 0], [0.04, 0.04, 0.62], L.trup2, { dno: true })
  if (S.u < 2) for (const [a, z0, z1] of [[0, -0.30, 0.30]]) { void a; prih(S, [0, 0, z0], [0, 0, z1], 0.062, L.kov, { t: 0.005, krok: 1.1 }) }
  // obytné věnce: přední velký, zadní menší; bloky jako domy, mezi nimi průchody
  const vnc = (z, R, n, sir, vys, faze, znak) => {
    const N = S.u > 2 ? 5 : S.u > 1 ? 9 : n, ob = [[R - vys * 0.5, -sir * 0.5], [R + vys * 0.35, -sir * 0.5], [R + vys * 0.5, -sir * 0.32], [R + vys * 0.5, sir * 0.32], [R + vys * 0.35, sir * 0.5], [R - vys * 0.5, sir * 0.5]], o4 = [ob[0], [R + vys * 0.5, -sir * 0.5], [R + vys * 0.5, sir * 0.5], ob[5]]
    venec(S, z, S.u > 1 ? o4 : ob, N, { mez: S.u > 1 ? 0 : 0.10, faze, plat: 0.034, styl: (j, i) => S.u > 1 ? { l: j === 3 ? L.trup2 : B, m: j === 1 && znak(i * n / N) ? 0.8 : 0 } : { l: j === 5 ? L.trup2 : B, okna: j === 2 ? 0.75 : j === 0 || j === 4 ? 0.95 : 0, radku: j === 2 ? 4 : 3, m: j === 2 && znak(i) ? 1 : 0, krupky: j === 5 ? 0.12 : 0.04, plat: 0.038 } })
    if (S.u > 2) return R > 0.14 ? S.kvadr([0, 0, z], [R * 2, 0.022, 0.02], L.trup2, {}) : null
    if (S.u < 2) { S.otocne([0, 0, z], [[-0.006, R], [-0.006, R + vys * 0.3], [0.006, R + vys * 0.3], [0.006, R]].map(([a, r]) => [a, r]), J ? 48 : 24, L.kov); S.otocne([0, 0, z], [[0.006, R - vys * 0.3], [-0.006, R - vys * 0.3]], J ? 48 : 24, L.kov) }
    S.otocne([0, 0, z - sir * 0.42], J ? [[0, 0.03], [0, 0.042], [sir * 0.12, 0.046], [sir * 0.7, 0.046], [sir * 0.84, 0.042], [sir * 0.84, 0.03]] : [[0, 0], [0, 0.044], [sir * 0.84, 0.044], [sir * 0.84, 0]], 18, L.trup2)
    const pr = S.u > 1 ? 3 : 6; for (let i = 0; i < pr; i++) S.v(kolemZ((i + 0.5) / pr * PI2 + faze), () => {
      const r1 = R - vys * 0.45
      if (S.u > 1) return S.kvadr([(0.04 + r1) / 2, 0, z], [r1 - 0.04, 0.016, 0.016], L.trup2, { dno: true })
      S.nosnik([0.042, 0, z], [r1, 0, z], 0.018, L.trup, { hran: J ? 8 : 4 })
      if (J) { for (const s of [1, -1]) { S.nosnik([0.045, 0, z + s * 0.022], [r1, 0, z + s * 0.012], 0.0035, L.kov, { hran: 4 }); S.nosnik([0.043, s * 0.012, z], [r1, s * 0.03, z], 0.003, L.kov, { hran: 3 }) } for (let k = 1; k < 5; k++) S.kvadr([mich(0.045, r1, k / 5), 0, z], [0.004, 0.018, 0.018], L.trup2, { dno: true }); S.kvadr([r1 - 0.004, 0, z], [0.014, 0.034, 0.034], L.trup2, { dno: true, sraz: 0.15 }) }
    })
    if (J) for (let i = 0; i < n; i++) S.v(kolemZ((i + 0.5 + faze) / n * PI2, [R + vys * 0.5, 0, z]).multiply(mat4([0, 0, 0], [0, 0, -Math.PI / 2])), () => { if (i % 3 === 0) S.kvadr([0, 0.002, 0], [0.006, 0.004, 0.006], L.svetlo); else S.v(mat4([0, 0.0015, 0]), () => S.technika(0.022, 0.03, 3, 0.006)) })
  }
  vnc(-0.225, 0.158, 14, 0.062, 0.038, 0, i => i % 7 < 2); vnc(-0.118, 0.126, 12, 0.052, 0.034, 0.5, () => false)
  // náklad: rámy a kontejnery ze čtyř stran, pár míst prázdných
  const z0 = -0.055, z1 = 0.268, rad = S.u > 1 ? 1 : 5, dl = (z1 - z0) / rad
  for (let i = 0; i <= rad; i++) if (S.u < 2) { const z = z0 + dl * i; for (const s of [1, -1]) { S.kvadr([0, s * 0.079, z], [0.158, 0.007, 0.007], L.zluta ?? L.trup2, { dno: true }); S.kvadr([s * 0.079, 0, z], [0.007, 0.158, 0.007], L.trup2, { dno: true }); S.kvadr([0, s * 0.034, z], [0.21, 0.006, 0.006], L.trup2, { dno: true }); S.kvadr([s * 0.034, 0, z], [0.006, 0.21, 0.006], L.trup2, { dno: true }) } }
  for (let i = 0; i < rad; i++) for (let s = 0; s < 4; s++) S.v(kolemZ(s * Math.PI / 2), () => {
    if (S.u > 2 && s % 2) return
    if (S.u > 1) return S.kvadr([0, 0.071, (z0 + z1) / 2 + (s % 2 ? 0.02 : -0.01)], [s % 2 ? 0.066 : 0.136, 0.066, (z1 - z0) * (s % 2 ? 0.8 : 0.96)], BEDNY[s], {})
    const siroke = s % 2 === 0
    for (const x of siroke ? [-1, 0, 1] : [0]) for (const y of [0, 1]) { const c = BEDNY[(S.r() * 6) | 0]; if (y && !siroke) { if (S.sance(0.55)) kontejner(S, [0, 0.105, z0 + dl * (i + 0.5)], [0.05, 0.030, dl * 0.9], c); continue } if (S.sance(y ? 0.72 : 0.97)) kontejner(S, [x * 0.0475, 0.053 + y * 0.034, z0 + dl * (i + 0.5)], [0.0455, 0.0325, dl * 0.9], c) }
  })
  // záď: strojovna, tři trysky, svislé chladiče, záchranné moduly
  const e = new Trup(S, [H8(0.285, 0.060, 0.054, 0.054, { d: 0.6, hl: 0.01 }), H8(0.315, 0.088, 0.070, 0.070, { d: 0.6, u: 1 }), H8(0.400, 0.088, 0.070, 0.070, { d: 0.6 }), H8(0.430, 0.074, 0.060, 0.060, { d: 0.6, u: 1 })], { body: BODY8, styl: stylH(S, [[0.315, 0.40, [0, -1]]], { plat: 0.03 }) })
  e.postav()
  for (const [x, y, r] of [[0.046, 0.016, 0.036], [-0.046, 0.016, 0.036], [0, -0.038, 0.026]]) S.tryska([x, y, 0.415], r, { d: 2.3, lamel: 10 })
  S.zrcadlo(() => {
    if (S.u < 3) { S.v(mat4([0.088, 0, 0.352], [0, 0, -Math.PI / 2 + 0.35]), () => { S.kvadr([0, 0.012, 0], [0.016, 0.03, 0.05], L.trup2); if (S.u > 1) return S.kvadr([0, 0.070, 0], [0.006, 0.10, 0.10], L.kov, {}); S.kvadr([0, 0.074, 0], [0.004, 0.10, 0.104], L.kov, { dno: true }); if (J) { for (let i = 0; i < 9; i++) S.kvadr([0, 0.030 + i * 0.011, 0], [0.010, 0.0024, 0.104], L.tma, { dno: true }); for (const z of [-0.053, 0.053]) S.kvadr([0, 0.074, z], [0.010, 0.106, 0.005], L.trup2, { dno: true }) } }) }
    if (S.u < 2) for (let i = 0; i < (J ? 4 : 2); i++) S.v(mat4([0.052, -0.066, 0.31 + i * (J ? 0.026 : 0.05)], [0, 0, -2.5]), () => S.v(mat4([0, 0, 0], [-Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -0.024], [[0, 0], [0.004, 0.008], [0.012, 0.0105], [0.026, 0.011]], 10, B)))
  })
  if (S.u < 2) { S.antena([0.02, 0.070, 0.36], 0.05); S.v(mat4([0, 0.0715, 0.365]), () => S.technika(0.07, 0.06, 12)); for (const [x, y] of [[0.030, 0.030], [-0.030, 0.030], [0.030, -0.030]]) potrubi(S, [[x, y, -0.29], [x, y, 0.28]], 0.0045, L.kov) }
}

/* ================================================================== TANKER */
/** Zásobovací loď Prstence: řetěz kulových nádrží v kleci, kabina na kraji, jedna velká tryska a dvě malé. */
export function tanker(S) {
  const L = S.L, J = !S.u, N = latka([0.40, 0.33, 0.24]), N2 = latka([0.29, 0.20, 0.13])
  // příď: hranatý blok s kabinou vlevo
  const h = new Trup(S, [E6(-0.485, 0.062, 0.030, 0.040, { d: 0.86, y: -0.005 }), E6(-0.455, 0.084, 0.044, 0.052, { d: 0.86, u: 1 }), E6(-0.395, 0.086, 0.046, 0.054, { d: 0.84 }), E6(-0.370, 0.070, 0.038, 0.046, { d: 0.84, u: 1 })], { body: BODY6, nesymetricky: true, styl: stylE(S, [[-0.455, -0.395, [0, 1]]], { plat: 0.032 }) }); h.postav()
  const vr = patra(S, -0.040, 0.044, -0.425, [[0.070, 0.060, 0.020], [0.054, 0.046, 0.020], [0.074, 0.034, 0.011, -0.006, 1], [0.03, 0.026, 0.014]])
  if (S.u < 2) { S.antena([-0.045, vr, -0.42], 0.06, { t: 0.0028, ramena: [0.4, 0.6, 0.8] }); S.talir([-0.018, vr - 0.004, -0.405], 0.013, [0.3, -0.6, 0]); S.pasOken([-0.008, 0.0885, -0.4485], [-0.072, 0.0885, -0.4485], 0.007, 1, { n: [0, 0, -1], ok: 1.3 }); for (const x of [-0.03, 0.03]) S.otocne([x, -0.008, -0.495], J ? [[0.003, 0, L.okna], [0.002, 0.011, L.tma], [0, 0.0125], [0, 0.016], [0.014, 0.017]] : [[0, 0], [0, 0.015], [0.014, 0.017]], 12, L.kov) }
  // nádrže
  const K = [[-0.292, 0.074, N], [-0.118, 0.098, N2], [0.080, 0.098, N], [0.250, 0.070, N]]
  K.forEach(([z, r, l], i) => {
    koule(S, [0, 0, z], r, l, { pas: i === 1, faze: i * 0.3 })
    if (S.u < 2) { S.otocne([0, 0, z], [[-0.004, r * 0.99], [-0.004, r * 1.035], [0.004, r * 1.035], [0.004, r * 0.99]], J ? 40 : 14, L.kov, { hrany: true })
      if (J) { for (const s of [1, -1]) S.otocne([0, 0, z + s * r * 0.62 - 0.003], [[0, r * 0.76], [0, r * 0.805], [0.006, r * 0.805], [0.006, r * 0.76]], 32, L.trup2, { hrany: true }); for (let k = 0; k < 8; k++) S.v(kolemZ((k + 0.5) / 8 * PI2), () => { const q = 9; for (let m = 0; m < q; m++) { const a = mich(-1.15, 1.15, m / q), b = mich(-1.15, 1.15, (m + 1) / q); S.nosnik([Math.cos(a) * r * 1.008, 0, z + Math.sin(a) * r * 1.008], [Math.cos(b) * r * 1.008, 0, z + Math.sin(b) * r * 1.008], 0.0026, L.trup2, { hran: 3 }) } }); S.v(mat4([0.0, r * 1.0, z]), () => { S.kvadr([0, 0.002, 0], [0.030, 0.012, 0.034], L.trup2, { sraz: 0.1 }); S.v(mat4([0, 0.008, 0]), () => S.technika(0.026, 0.03, 6, 0.010)) }) } }
  })
  if (S.u < 3) for (const [z, d] of [[-0.378, 0.03], [-0.224, 0.02], [-0.026, 0.02], [0.170, 0.02], [0.308, 0.03]]) S.otocne([0, 0, z - d / 2], S.u > 1 ? [[0, 0.03], [d, 0.03]] : [[0, 0.03], [0, 0.044], [d * 0.3, 0.044], [d * 0.4, 0.036], [d * 0.6, 0.036], [d * 0.7, 0.044], [d, 0.044], [d, 0.03]], 14, L.trup2)
  // klec: čtyři nosníky (jeden tlustší s potrubím) a obruče mezi nádržemi
  const q = 0.079
  for (const [x, y] of [[q, q], [-q, q], [q, -q], [-q, -q]]) {
    if (S.u > 1) { S.nosnik([x, y, -0.375], [x, y, 0.33], S.u > 2 ? 0.016 : 0.014, L.trup2, { hran: 3 }); continue }
    prih(S, [x, y, -0.375], [x, y, 0.33], x < 0 && y > 0 ? 0.026 : 0.018, L.trup2, { t: J ? 0.0034 : 0.006, krok: 1.35 })
  }
  for (const z of [-0.352, -0.212, -0.020, 0.172, 0.312]) {
    if (S.u > 2) continue
    const R = 0.128, ob = [[R - 0.012, -0.007], [R + 0.004, -0.007], [R + 0.004, 0.007], [R - 0.012, 0.007]]
    venec(S, z, S.u > 1 ? [[R, -0.008], [R, 0.008]] : S.u ? [ob[3], ob[1], ob[2]] : ob, 8, { faze: 0.5, styl: j => ({ l: j === 1 ? L.trup : L.trup2, plat: 0.05, zebra: 0, krupky: 0 }) })
    if (J) for (let i = 0; i < 8; i++) S.v(kolemZ(i / 8 * PI2, [R + 0.002, 0, z]), () => { S.kvadr([0, 0, 0], [0.014, 0.022, 0.022], L.trup2, { dno: true, sraz: 0.12 }); if (i % 2) S.nosnik([-0.004, 0, 0], [-0.086, 0, 0], 0.005, L.kov, { hran: 4 }) })
    else if (S.u) for (let i = 0; i < 4; i++) S.v(kolemZ((i + 0.5) / 4 * PI2), () => S.nosnik([0.04, 0, z], [0.12, 0, z], 0.008, L.kov))
  }
  if (S.u < 2) {
    for (const x of [-0.016, 0.0, 0.016]) potrubi(S, [[x, 0.118, -0.375], [x, 0.118, -0.20], [x, 0.118, -0.02], [x, 0.118, 0.17], [x, 0.110, 0.33]], x ? 0.0052 : 0.008, x ? L.kov : L.trup2)
    potrubi(S, [[0.12, -0.03, -0.375], [0.128, -0.03, -0.02], [0.12, -0.03, 0.33]], 0.009); potrubi(S, [[-0.12, -0.045, -0.35], [-0.128, -0.045, 0.1], [-0.12, -0.045, 0.32]], 0.006)
    // čerpací rameno složené podél boku
    S.v(mat4([-0.142, 0.018, 0.17]), () => { S.kvadr([0, 0, 0], [0.026, 0.036, 0.036], L.trup2, { dno: true, sraz: 0.12 }); prih(S, [-0.006, 0, 0], [-0.012, 0.004, -0.30], 0.017, L.znak.m ? { ...L.trup, c: [0.42, 0.27, 0.06] } : L.kov, { t: 0.003 }); S.nosnik([-0.012, -0.012, -0.01], [-0.014, -0.006, -0.30], 0.007, L.kov, { hran: 6 }); S.otocne([-0.012, 0.0, -0.335], [[0, 0, L.spara], [0, 0.012], [0.02, 0.014], [0.036, 0.008]], 10, L.kov) })
  }
  // dvě malé nádrže jen vpravo, chladič dole
  if (S.u < 3) for (const z of [-0.12, 0.08]) { koule(S, [0.150, -0.052, z], 0.036, N2, { stran: 16 }); if (S.u < 2) { S.nosnik([0.09, -0.07, z], [0.13, -0.055, z], 0.012, L.trup2); if (J) S.otocne([0.150, -0.052, z - 0.003], [[0, 0.0355], [0, 0.038], [0.006, 0.038], [0.006, 0.0355]], 20, L.kov, { hrany: true }) } }
  if (S.u < 3) chladic(S, mat4([-0.02, -0.118, 0.215], [Math.PI, 0, 0.2]), 0.10, 0.11, 0.034, 12)
  // strojovna
  const e = new Trup(S, [E6(0.318, 0.074, 0.060, 0.062, { d: 0.84 }), E6(0.345, 0.092, 0.068, 0.074, { d: 0.84, u: 1 }), E6(0.415, 0.090, 0.066, 0.072, { d: 0.84 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [[0.345, 0.366, [0, 1, 3]]], { plat: 0.034 }) }); e.postav()
  if (S.u < 2) { S.v(mat4([0.02, 0.0675, 0.38]), () => S.technika(0.10, 0.05, 16, 0.014)); prih(S, [0.06, 0.066, 0.36], [0.06, 0.135, 0.37], 0.012, L.kov); S.antena([0.06, 0.135, 0.37], 0.05) }
  if (J) for (const z of [0.355, 0.385]) e.zebro(z, 0.010, 0.010, L.trup2)
  S.tryska([-0.022, 0.004, 0.405], 0.052, { d: 1.75, stran: 22, lamel: 10 }); for (const y of [0.034, -0.034]) S.tryska([0.062, y, 0.41], 0.022, { d: 2.4, stran: 16, lamel: 8 })
}

/* ================================================================== VLAJKOVÉ LODĚ */
/** Přivařené záplaty na plášti trupu: plát s okrajem, natočený, jiné barvy. */
function zaplaty(S, t, n, z0, z1, plochy, barvy) {
  if (S.u > 1) return; if (S.u) n = Math.round(n * 0.3)
  for (let i = 0; i < n; i++) naTrup(S, t, S.mezi(z0, z1), plochy[(S.r() * plochy.length) | 0], S.mezi(0.3, 0.7), () => S.v(mat4([0, 0, 0], [0, S.mezi(-0.12, 0.12), 0]), () => {
    const a = S.mezi(0.011, 0.026) * (S.u ? 1.5 : 1), b = S.mezi(0.014, 0.038) * (S.u ? 1.5 : 1), l = barvy[(S.r() * barvy.length) | 0]
    S.kvadr([0, 0.0026, 0], [a, 0.0052, b], l, { sraz: 0.12 }); if (S.u) return
    for (const s of [1, -1]) { S.kvadr([s * a * 0.5, 0.0028, 0], [0.0026, 0.0056, b * 1.04], S.L.tma, {}); S.kvadr([0, 0.0028, s * b * 0.5], [a * 1.04, 0.0056, 0.0026], S.L.tma, {}) }
  }))
}

/** Bašta: stará bitevní loď hráče. Můstek vysoko vpředu, pravý břit uražený a zavařený, přídavné pancíře na bocích, záplaty. */
function basta(S) {
  const L = S.L, J = !S.u, MIN = latka([0.215, 0.085, 0.040]), CIZI = latka([0.27, 0.235, 0.18]), SVET = latka([0.42, 0.43, 0.43]), RUST = latka([0.155, 0.085, 0.052]), BR = [MIN, CIZI, L.trup2, L.trup2, RUST]
  S.zaplaty = { p: S.u ? 0.09 : 0.07, l: [MIN, CIZI, SVET, L.trup2, L.trup2, SVET] }
  const t = new Trup(S, [
    H8(-0.335, 0.070, 0.036, 0.042, { hl: 0.012 }), H8(-0.27, 0.112, 0.056, 0.058), H8(-0.16, 0.140, 0.068, 0.072, { u: 1 }), H8(-0.03, 0.148, 0.072, 0.078, { u: 3 }), H8(0.005, 0.148, 0.072, 0.078, { u: 0 }), H8(0.16, 0.146, 0.070, 0.076),
    H8(0.215, 0.120, 0.064, 0.070, { u: 1 }), H8(0.285, 0.120, 0.064, 0.070), H8(0.33, 0.150, 0.072, 0.076), H8(0.425, 0.142, 0.066, 0.070),
  ], { body: BODY8, styl: stylH(S, [[-0.03, 0.005]], { plat: 0.038, okna: 0.45 }) }); t.postav()
  // levý břit celý, pravý uražený: pancéřová čepice a výdřeva z nosníků
  const brit = (x, z0, konec) => S.v(mat4([x, 0, 0]), () => { const w = konec ? 0.034 : 0.012, b = new Trup(S, [...(konec ? [H8(z0, w, 0.034, 0.038, { hl: 0.008, t: 0.008 })] : [H8(z0, 0.012, 0.012, 0.014, { hl: 0.003, t: 0.004 }), H8(-0.43, 0.026, 0.027, 0.030, { hl: 0.007, t: 0.007 }), H8(-0.40, 0.030, 0.031, 0.034, { hl: 0.008, t: 0.008, u: 1 })]), H8(-0.30, 0.042, 0.042, 0.046, { hl: 0.01 }), H8(-0.19, 0.046, 0.048, 0.052)], { body: BODY8, styl: stylH(S, konec ? [] : [[-0.431, -0.40]], { plat: 0.026, okna: 0.2 }) }); b.postav(['x']); if (S.u < 2) zaplaty(S, b, 3, -0.36, -0.22, [0, 1, 5], BR); return b })
  brit(-0.064, -0.5, false); brit(0.066, -0.385, true)
  S.v(mat4([0.066, -0.002, -0.392]), () => { S.kvadr([0, 0, 0], [0.076, 0.082, 0.020], MIN, { dno: true, sraz: 0.12 }); if (S.u > 1) return; S.kvadr([0, 0, -0.013], [0.052, 0.054, 0.010], L.trup2, { dno: true, sraz: 0.15 }); if (J) { for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { S.nosnik([x * 0.030, y * 0.032, -0.012], [x * 0.036, y * 0.036, 0.075], 0.007, L.kov, { hran: 4, viko: true }); S.kvadr([x * 0.022, y * 0.022, -0.019], [0.010, 0.010, 0.006], L.kov, { dno: true }) } for (let i = 0; i < 5; i++) S.nosnik([mich(-0.022, 0.024, i / 4), S.mezi(-0.02, 0.02), -0.016], [mich(-0.026, 0.028, i / 4), S.mezi(-0.024, 0.024), -0.016 - S.mezi(0.012, 0.040)], 0.0055, RUST, { hran: 3, viko: true }) } })
  // páteřní dělo mezi břity
  if (S.u < 2) S.otocne([0, 0.0, -0.455], S.u ? [[0, 0], [0, 0.017], [0.2, 0.022]] : [[0.05, 0, L.motorStred], [0.02, 0.009, L.spara], [0, 0.0135, L.tma], [0, 0.0195], [0.018, 0.0195], [0.021, 0.015], [0.06, 0.015], [0.063, 0.021], [0.078, 0.021], [0.082, 0.016], [0.12, 0.016, MIN], [0.140, 0.016, L.kov], [0.143, 0.0225], [0.21, 0.025]], 18, L.kov)
  // můstek v popředí: bašta z pater a široká prosklená strážnice s křídly
  blok(S, -0.245, 0.02, 0.082, 0.058, 0.030, { jen1: 1, okna: 0.6, nabeh: 0.045, plat: 0.034 })
  blok(S, -0.205, -0.02, 0.060, S.u > 1 ? 0.058 : 0.086, S.u > 1 ? 0.062 : 0.034, { dalka: 1, okna: 0.75, nabeh: 0.030 })
  blok(S, -0.185, -0.045, 0.042, 0.118, 0.034, { dalka: 1, okna: 0.85, nabeh: 0.018 })
  blok(S, -0.208, -0.070, 0.076, 0.150, 0.022, { okna: 0.95, nabeh: 0.022, zu: 0.94, plat: 0.026, pr: 0.55, m: (j, i) => i === 1 && j === -1 })
  blok(S, -0.165, -0.075, 0.032, 0.171, 0.022, { jen1: 1, okna: 0.9, nabeh: 0.014 })
  if (S.u < 2) {
    for (const [y, z, w, h] of [[0.1575, -0.2090, 0.062, 0.010], [0.128, -0.1885, 0.032, 0.006], [0.100, -0.206, 0.044, 0.006], [0.073, -0.246, 0.060, 0.006]]) S.pasOken([w, y, z], [-w, y, z], h, h > 0.008 ? 2 : 1, { n: [0, 0.2, -0.98], ok: h > 0.008 ? 1.25 : 1 })
    S.zrcadlo(z => { S.kvadr([0.070, 0.140, -0.13], [0.012, 0.022, 0.05], L.trup2, { zuz: 0.6 }); S.nosnik([0.046, 0.120, -0.13], [0.072, 0.150, -0.13], 0.008, L.trup2); S.antena([0.058, 0.172, -0.10], z > 0 ? 0.06 : 0.045); S.vezicka([0.066, 0.170, -0.15], 0.006) })
    S.antena([0, 0.193, -0.11], 0.075, { t: 0.0032, ramena: [0.35, 0.55, 0.75] }); S.talir([0.018, 0.200, -0.135], 0.013, [0.3, 0.2, 0]); S.talir([-0.02, 0.180, -0.062], 0.010, [0.4, 2.8, 0])
  }
  // zadní věž je po zásahu pahýl s provizorním stožárem
  blok(S, 0.215, 0.36, 0.050, 0.062, 0.034, { dalka: 1, okna: 0.6, nabeh: 0.03 }); blok(S, 0.245, 0.33, 0.030, 0.094, 0.018, { jen1: 1, okna: 0.4, nabeh: 0.012, l: RUST })
  if (S.u < 2) { prih(S, [0.0, 0.108, 0.285], [0.0, 0.190, 0.285], 0.014, L.kov, { t: 0.0026 }); S.antena([0, 0.19, 0.285], 0.045, { t: 0.0026 }); S.talir([0, 0.168, 0.274], 0.014, [0.2, 0, 0]); if (J) { S.v(mat4([0, 0.112, 0.31]), () => S.technika(0.05, 0.03, 9, 0.016)); for (const [x, z] of [[0.024, 0.262], [-0.022, 0.258], [0.026, 0.306], [-0.026, 0.318]]) S.nosnik([x, 0.108, z], [x * S.mezi(0.9, 1.3), 0.108 + S.mezi(0.012, 0.028), z], 0.004, RUST, { hran: 3, viko: true }); for (const s of [1, -1]) S.nosnik([0, 0.185, 0.285], [s * 0.048, 0.090, 0.33], 0.0014, L.kov, { hran: 3 }) } }
  // děla: jedna věž pod můstkem, tři za ním, dvě dole
  S.vez([0, t.vrch(-0.285) + 0.001, -0.285], 0.024, { hl: 3, m: 1 }); S.vez([0, t.vrch(0.07) + 0.001, 0.068], 0.028, { hl: 3, m: 1 }); S.vez([0, t.vrch(0.16) + 0.001, 0.160], 0.028, { hl: 3 }); S.vez([0, t.vrch(0.4) + 0.001, 0.402], 0.0165, { hl: 2, oto: Math.PI })
  S.zrcadlo(() => naTrup(S, t, 0.115, 0, 0.45, () => S.vez([0, 0.002, 0], 0.019, { hl: 2 })))
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, -t.dno(-0.14), -0.14], 0.025, { hl: 3 }); S.vez([0, -t.dno(0.05), 0.05], 0.025, { hl: 3 }) })
  // přídavné pancíře na vzpěrách: vlevo tři pláty, vpravo prostřední chybí a je vidět kostra
  for (const s of [1, -1]) S.v(new T.Matrix4().makeScale(s, 1, 1), () => {
    [[-0.215, -0.105], [-0.095, 0.045], [0.055, 0.185]].forEach(([a, b], i) => {
      const chybi = s > 0 && i === 1, x = 0.176, xi = i ? 0.146 : 0.125
      if (S.u < 2) for (const z of [mich(a, b, 0.2), mich(a, b, 0.8)]) for (const y of [0.030, -0.030]) S.nosnik([xi, y * 0.8, z], [x + (chybi ? 0 : -0.004), y, z], 0.010, chybi ? RUST : L.trup2)
      if (chybi) { if (S.u < 2) for (const y of [0.034, -0.034]) prih(S, [x, y, a], [x, y, b], 0.012, RUST, { t: 0.0026 }); if (J) { for (let k = 0; k < 4; k++) S.nosnik([x, -0.034, mich(a, b, (k + 0.5) / 4)], [x, 0.034, mich(a, b, (k + 0.5) / 4)], 0.006, RUST); S.kvadr([x + 0.003, -0.012, a + 0.026], [0.006, 0.044, 0.04], MIN, { dno: true }) } return }
      const k = 0.012, P = (y, z, dx = 0) => [x + dx, y, z], q = [P(-0.046, a), P(-0.046, b), P(0.040, b), P(0.040, a)], v = [P(-0.056, a + k * 0.5, -0.016), P(-0.056, b - k * 0.5, -0.016), P(0.050, b - k * 0.5, -0.016), P(0.050, a + k * 0.5, -0.016)]
      const l = s < 0 && i === 2 ? CIZI : L.trup, o = { l, plat: 0.040, zdvih: 0.003, krupky: 0.02, zebra: 0 }
      if (S.u > 2) { S.kvadr([x - 0.006, -0.004, (a + b) / 2], [0.016, 0.092, b - a], l, { dno: true }); return }
      const G = [q[1], q[0], q[3], q[2]]; S.platy(...G, { ...o, m: s < 0 && i === 0 || s > 0 && i === 2 ? 1 : 0 })
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; S.plocha([q[e], q[f], v[f], v[e]], L.trup2) } S.plocha(v, L.trup2)
      if (J) { for (let c = 0; c < 3; c++) S.kvadr([x + 0.003, S.mezi(-0.03, 0.026), S.mezi(a + 0.02, b - 0.02)], [0.0065, S.mezi(0.014, 0.03), S.mezi(0.016, 0.036)], BR[(S.r() * 5) | 0], { dno: true }) }
    })
  })
  // drobnosti: věžičky, záplaty, opravářské haraburdí na zádi
  if (S.u < 2) { S.zrcadlo(() => { prichytky(S, t, -0.25, 0.19, 1, 7, 0.25); prichytky(S, t, -0.22, 0.38, 6, 6, 0.4) }); for (const s of [1, -1]) S.v(new T.Matrix4().makeScale(s, 1, 1), () => zaplaty(S, t, s > 0 ? 12 : 7, -0.25, 0.41, [0, 0, 1, 5, 6], BR)) }
  if (J) { for (const [x, z, c] of [[0.072, 0.235, 0], [0.072, 0.262, 3], [-0.074, 0.242, 1]]) kontejner(S, [x, t.vrch(z) + 0.002, z], [0.024, 0.018, 0.024], BEDNY[c]); S.v(mat4([0.088, 0.052, 0.30], [0, 0.6, 0]), () => { S.prihrada([0, 0, 0], [0, 0.052, 0], 0.008, latka([0.42, 0.27, 0.05]), { t: 0.0017 }); S.prihrada([0, 0.052, 0.016], [0, 0.058, -0.062], 0.007, latka([0.42, 0.27, 0.05]), { t: 0.0015 }); S.nosnik([0, 0.055, -0.058], [0, 0.030, -0.058], 0.001, L.kov, { hran: 3 }) }); paluba(S, t, 0.36, 0.39, 0.11, 14) }
  // záď: čtyři vlastní trysky a jedna cizí
  S.tryska([-0.040, 0.022, 0.42], 0.027, { d: 2.4 }); S.tryska([0.040, 0.022, 0.42], 0.027, { d: 2.4 }); S.tryska([-0.102, -0.004, 0.42], 0.032, { d: 2.2 }); S.tryska([0.102, -0.004, 0.418], 0.034, { d: 1.9, lamel: 6, stran: 14 }); if (S.u < 3) S.tryska([0, -0.036, 0.42], 0.022, { d: 2.4 })
  zeber(S, [[-0.146, 0.014, 0.33], [-0.200, 0.075, 0.44], [-0.200, 0.075, 0.49], [-0.146, 0.010, 0.44]], 0.007, L.trup, 1); zeber(S, [[0.146, 0.014, 0.33], [0.146, 0.010, 0.44], [0.176, 0.044, 0.468], [0.180, 0.048, 0.415]], 0.008, MIN, 0)
  S.zrcadlo(() => zeber(S, [[0.146, -0.014, 0.33], [0.200, -0.075, 0.44], [0.200, -0.075, 0.49], [0.146, -0.010, 0.44]], 0.007, L.trup2, 0))
}

/** Penále: Kraheho vlajková loď. Trup se dvěma nestejnými předky a vlevo přivařený oblouk obytné stanice, ve kterém se svítí. */
function penale(S) {
  const L = S.L, J = !S.u, DUM = latka([0.42, 0.425, 0.42]), DUM2 = latka([0.25, 0.26, 0.27]), RUST = latka([0.22, 0.10, 0.045])
  const t = new Trup(S, [E6(-0.30, 0.078, 0.052, 0.062), E6(-0.10, 0.092, 0.062, 0.074, { u: 3 }), E6(0.05, 0.096, 0.064, 0.078, { u: 1 }), E6(0.22, 0.096, 0.064, 0.078), E6(0.30, 0.088, 0.060, 0.072, { u: 1 }), E6(0.36, 0.088, 0.060, 0.072)], { body: BODY6, nesymetricky: true, styl: stylE(S, [[0.22, 0.30]]) }); t.postav()
  // dva předky: vpravo dlouhý beran, vlevo kratší čelist s dělem
  S.v(mat4([0.046, 0.004, 0]), () => { const k = new Trup(S, [E6(-0.5, 0.030, 0.030, 0.050, { d: 0.8, k: 0.6 }), E6(-0.47, 0.048, 0.050, 0.066, { d: 0.84, u: 1 }), E6(-0.415, 0.056, 0.058, 0.072, { d: 0.84 }), E6(-0.385, 0.057, 0.059, 0.073, { d: 0.84, u: 1 }), E6(-0.24, 0.058, 0.060, 0.072, { d: 0.84 })], { body: BODY6, nesymetricky: true, styl: (j, i, z) => ({ ...stylE(S, [[-0.415, -0.385]], { plat: 0.036 })(j, i, z), ...(i === 'pred' ? { l: L.kov, krupky: 0, zebra: 0 } : {}) }) }); k.postav(); if (S.u < 2) for (const z of J ? [-0.45, -0.36, -0.325, -0.29] : [-0.35]) k.zebro(z, 0.014, 0.010, z < -0.4 ? L.kov : L.trup2, { zkos: 0.35 }); if (J) for (let i = 0; i < 4; i++) S.kvadr([0, 0.030 - i * 0.026, -0.502], [0.05 - i * 0.005, 0.009, 0.016], L.trup2, { dno: true, sraz: 0.12 }) })
  S.v(mat4([-0.066, -0.010, 0]), () => { const k = new Trup(S, [E6(-0.395, 0.034, 0.024, 0.030, { d: 0.86 }), E6(-0.37, 0.046, 0.036, 0.042, { d: 0.86, u: 1 }), E6(-0.24, 0.050, 0.042, 0.050, { d: 0.86 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [], { plat: 0.032 }) }); k.postav()
    if (S.u < 3) S.otocne([0, 0.004, -0.475], S.u ? [[0, 0], [0, 0.019], [0.12, 0.024]] : [[0.05, 0, L.motorStred], [0.045, 0.008, L.motor], [0.03, 0.014, L.spara], [0, 0.0165, L.tma], [0, 0.023], [0.014, 0.024], [0.017, 0.018], [0.05, 0.018], [0.053, 0.025], [0.068, 0.025], [0.071, 0.020], [0.1, 0.021]], 18, L.kov) })
  const zb = S.u > 1 ? [] : S.u ? [-0.20, -0.06, 0.08, 0.20] : [...Array(9).keys()].map(i => -0.225 + i * 0.062)
  zb.forEach((z, i) => t.zebro(z, i % 2 ? 0.012 : 0.018, i % 2 ? 0.010 : 0.016, i % 2 ? L.kov : L.trup2, { zkos: 0.35 }))
  if (S.u < 2) for (const [y, r] of [[0.012, 0.006], [-0.003, 0.0045], [-0.016, 0.006]]) potrubi(S, [[0.082, y, -0.28], [0.104, y, -0.08], [0.108, y, 0.2], [0.094, y, 0.36]], r)
  // obytný oblouk ze staré stanice: světlé bloky kolem levého boku, tři řady za sebou
  const R = 0.176, u0 = 118 * Math.PI / 180, u1 = 232 * Math.PI / 180, blk = S.u > 2 ? 2 : S.u > 1 ? 3 : 6, rad = S.u > 1 ? 1 : 3, z0 = -0.055, z1 = 0.145, B = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r * 0.92, z]
  for (let i = 0; i < blk; i++) for (let k = 0; k < rad; k++) {
    if (J && i === 5 && k === 0) continue                   // utržený roh
    const g = S.u > 1 ? 0 : 0.05, a0 = mich(u0, u1, (i + g) / blk), a1 = mich(u0, u1, (i + 1 - g) / blk), c = z0 + (z1 - z0) * (k + g * 0.7) / rad, d = z0 + (z1 - z0) * (k + 1 - g * 0.7) / rad, ri = R - 0.024, ro = R + (S.u > 1 ? 0.018 : [0.018, 0.024, 0.014][(i + k) % 3])
    const st = { plat: 0.028, zdvih: 0.0018, hloubka: 0.003, zvys: 0.3, krupky: 0.03, zebra: 0.02, l: DUM }
    S.platy(B(ro, a0, d), B(ro, a0, c), B(ro, a1, c), B(ro, a1, d), { ...st, okna: 0.95, radku: 4, ok: 0.95 }); S.platy(B(ri, a1, d), B(ri, a1, c), B(ri, a0, c), B(ri, a0, d), { ...st, l: DUM2 })
    S.platy(B(ro, a1, c), B(ro, a0, c), B(ri, a0, c), B(ri, a1, c), { ...st, okna: k ? 0 : 0.9, radku: 3 }); S.platy(B(ro, a0, d), B(ro, a1, d), B(ri, a1, d), B(ri, a0, d), { ...st, okna: k === rad - 1 ? 0.9 : 0, radku: 3 })
    S.plocha([B(ri, a0, c), B(ro, a0, c), B(ro, a0, d), B(ri, a0, d)], DUM2); S.plocha([B(ri, a1, d), B(ro, a1, d), B(ro, a1, c), B(ri, a1, c)], DUM2)
    if (J) S.v(kolemZ((a0 + a1) / 2, [ro * (1 - 0.08 * Math.sin((a0 + a1) / 2) ** 2), 0, (c + d) / 2]).multiply(mat4([0, 0, 0], [0, 0, -Math.PI / 2])), () => { S.technika(0.03, 0.04, 3, 0.007); if ((i + k) % 4 === 1) S.antena([0.008, 0, 0.01], 0.030, { t: 0.0014, svetlo: false }) })
  }
  // vzpěry, svary a chodby mezi obloukem a trupem
  if (S.u < 3) for (const [a, x, y] of [[126, -0.070, 0.060], [150, -0.094, 0.045], [180, -0.096, 0.0], [205, -0.092, -0.045], [226, -0.070, -0.072]]) for (const z of S.u > 1 ? [0.045] : [-0.035, 0.045, 0.125]) { const p = B(R - 0.02, a * Math.PI / 180, z); if (z === 0.045) S.nosnik([x, y, z], p, S.u > 1 ? 0.024 : 0.020, S.u ? DUM2 : L.trup2, { hran: J ? 8 : 4 }); else prih(S, [x, y, z], p, 0.016, RUST, { t: 0.0032 }) }
  if (J) for (let i = 0; i < 9; i++) { const a = mich(u0, u1, S.r()), s = S.sance(0.5); S.nosnik(B(R - 0.022, a, s ? z0 : z1), [Math.cos(a) * 0.09, Math.sin(a) * 0.07, (s ? z0 : z1) + S.mezi(-0.05, 0.05)], 0.0065, S.sance(0.6) ? RUST : L.kov, { hran: 4 }) }
  // balkon s jediným světlem
  if (J) S.v(kolemZ(Math.PI * 0.93, [R + 0.024, 0, 0.045]), () => { S.kvadr([0.005, 0, 0], [0.014, 0.003, 0.028], DUM2, { dno: true }); for (let i = 0; i < 5; i++) S.nosnik([0.0115, 0, -0.013 + i * 0.0065], [0.0115, -0.008, -0.013 + i * 0.0065], 0.0009, L.kov, { hran: 3 }); S.kvadr([0.006, -0.0035, 0.006], [0.0036, 0.0036, 0.0036], latka([1, 0.78, 0.4], { s: 1 }), { dno: true }) })
  // utržené konce oblouku: holé trubky a plechy
  if (J) for (const a of [u0, u1]) for (let i = 0; i < 9; i++) { const r = S.mezi(R - 0.02, R + 0.014), z = S.mezi(z0 + 0.01, z1 - 0.01), e = a === u0 ? -1 : 1, d = S.mezi(0.05, 0.16); S.nosnik(B(r, a - e * 0.02, z), B(r + S.mezi(-0.008, 0.012), a + e * d, z + S.mezi(-0.008, 0.008)), S.mezi(0.003, 0.007), S.sance(0.5) ? RUST : L.kov, { hran: 4, viko: true }) }
  // věž vpravo vzadu, malá pozorovatelna vlevo vpředu
  const vr = patra(S, 0.040, 0.060, 0.215, [[0.100, 0.17, 0.028], [0.078, 0.13, 0.026, 0.005], [0.088, 0.09, 0.009, -0.01, 1], [0.056, 0.085, 0.036, 0.01], [0.088, 0.050, 0.013, 0], [0.044, 0.060, 0.026, 0.01], [0.030, 0.034, 0.020, 0.01]])
  if (S.u < 2) patra(S, -0.040, 0.058, -0.03, [[0.060, 0.08, 0.020], [0.044, 0.05, 0.020], [0.052, 0.036, 0.008, -0.004, 1]])
  if (S.u < 2) { S.antena([0.040, vr, 0.225], 0.075, { t: 0.0036, ramena: [0.3, 0.5, 0.7] }); S.antena([0.062, vr - 0.02, 0.22], 0.045); S.talir([0.026, vr - 0.02, 0.18], 0.014, [0.2, 0.3, 0]); S.pasOken([0.083, 0.1655, 0.1895], [-0.003, 0.1655, 0.1895], 0.009, 1, { n: [0, 0, -1], dolu: 1, ok: 1.2 }); prih(S, [0.010, 0.120, 0.16], [-0.036, 0.100, 0.0], 0.012, L.kov, { t: 0.0024 }); S.antena([-0.05, 0.106, -0.03], 0.05) }
  // třicet osm čárek na pravém boku, po pěti
  if (S.u < 2) for (let i = 0; i < 38; i++) { const g = (i / 5) | 0, k = i % 5, z = -0.145 + g * 0.036; if (S.u && k) continue; if (S.u) { S.kvadr([0.0985, 0.030, z + 0.010], [0.004, 0.018, 0.02], L.znak, { dno: true }); continue } S.v(t.misto(z + (k < 4 ? k * 0.0052 : 0.0078), 1, 0.5, 0.0035), () => S.v(mat4([0, 0, 0], [0, k < 4 ? 0 : 0.95, 0]), () => S.kvadr([0, 0, 0], [k < 4 ? 0.020 : 0.026, 0.0022, 0.0024], L.znak, {}))) }
  // děla
  S.vez([0.046, 0.062, -0.335], 0.026, { hl: 2, hrube: 1, m: 1, kal: 0.17 }); S.vez([0.020, 0.064, -0.215], 0.029, { hl: 3, hrube: 1, kal: 0.13, m: 1 }); S.vez([0.030, 0.065, -0.105], 0.029, { hl: 3, hrube: 1, kal: 0.13 }); S.vez([-0.030, 0.062, 0.325], 0.019, { hl: 2, hrube: 1, oto: Math.PI })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([-0.02, 0.074, -0.20], 0.027, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([-0.03, 0.077, -0.03], 0.027, { hl: 2, hrube: 1, kal: 0.17 }) })
  if (!S.u) for (let i = 0; i < 6; i++) S.v(mat4([0.098, -0.034, -0.19 + i * 0.062], [0, 0, -Math.PI / 2]), () => S.kasemat(0.0088))
  if (S.u < 2) { prichytky(S, t, -0.24, 0.10, 0, 5, 0.75, 0.0068); S.zrcadlo(() => prichytky(S, t, -0.25, 0.30, 4, 5, 0.5, 0.0068)) }
  chladic(S, mat4([0.112, 0.022, 0.285], [0, 0, -1.3]), 0.085, 0.12, 0.030, 13)
  if (J) { S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.v(mat4([0, 0.0795, 0.15]), () => S.technika(0.12, 0.18, 34, 0.016))); paluba(S, t, 0.0, 0.10, 0.12, 24, 0.012) }
  // záď: jedna velká tryska vlevo, vpravo dvojice nad sebou, malá dole
  const e = new Trup(S, [E6(0.345, 0.104, 0.074, 0.084, { d: 0.86 }), E6(0.37, 0.120, 0.080, 0.090, { d: 0.86, u: 1 }), E6(0.425, 0.116, 0.078, 0.088, { d: 0.86 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [[0.345, 0.369, [0, 1, -1]]]) }); e.postav()
  S.tryska([-0.050, -0.004, 0.415], 0.056, { d: 1.5, stran: 22, lamel: 10 }); for (const y of [0.036, -0.044]) S.tryska([0.060, y, 0.418], 0.034, { d: 2.1, stran: 18, lamel: 8 }); if (S.u < 2) S.tryska([0.006, 0.050, 0.42], 0.015, { d: 2.4, stran: 14, lamel: 6 })
}
export { basta as 'vlajka-hrac', penale as 'vlajka-souper' }
