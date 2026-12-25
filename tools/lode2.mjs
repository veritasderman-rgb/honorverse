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
