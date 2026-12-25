/** Návrhy lodí. Každá funkce postaví loď do Stavby S; příď −z, délka zhruba 1, stejný předpis pro všechny LOD. */
import * as T from 'three'
import { latka, mat4, mich, Trup } from './stavebnice.mjs'

const SPOL = {
  okna: latka([1, 0.72, 0.38], { s: 0.6 }), oknaDalka: latka([0.95, 0.66, 0.36], { s: 0.28 }),
  svetlo: latka([1, 0.09, 0.04], { s: 0.7 }),
}
export const PALETA = {
  hrac: { ...SPOL, trup: latka([0.345, 0.37, 0.40]), trup2: latka([0.20, 0.215, 0.24]), tma: latka([0.062, 0.068, 0.08], { k: 0.35 }), kov: latka([0.20, 0.205, 0.215], { k: 1 }), spara: latka([0.022, 0.025, 0.03]),
    znak: latka([0.42, 0.43, 0.44], { m: 1 }), zhav: latka([0.16, 0.36, 0.62], { s: 0.45, t: 1 }), motor: latka([0.32, 0.68, 1], { s: 1, t: 1 }), motorStred: latka([0.8, 0.95, 1], { s: 1, t: 1 }) },
  souper: { ...SPOL, trup: latka([0.36, 0.305, 0.235]), trup2: latka([0.215, 0.175, 0.13]), tma: latka([0.07, 0.056, 0.046], { k: 0.35 }), kov: latka([0.22, 0.17, 0.125], { k: 1 }), spara: latka([0.026, 0.021, 0.017]),
    znak: latka([0.40, 0.36, 0.32], { m: 1 }), zhav: latka([0.6, 0.2, 0.06], { s: 0.45, t: 1 }), motor: latka([1, 0.42, 0.1], { s: 1, t: 1 }), motorStred: latka([1, 0.82, 0.5], { s: 1, t: 1 }) },
}

/* ------------------------------------------------------------------ společné díly */
/** Hráčův obrys: paluba, rameno, boční příkop, spodek. 8 bodů. */
const H8 = (z, w, h, b, o = {}) => {
  const { d = 0.5, r = 0.86, t = 0.011, hl = 0.016, k = 0.34, y = 0, c = 0.8 } = o
  return { z, u: o.u, p: [[w * d, y + h], [w * r, y + h * 0.6], [w, y + t], [w - hl, y + t * 0.7], [w - hl, y - t * 0.7], [w, y - t], [w * c, y - b * 0.62], [w * k, y - b]] }
}
const BODY8 = { 2: [0, 1, 2, 6, 7], 3: [0, 2, 7] }
/** Plátování hráče: světlý trup, tmavý příkop s technikou, pruhy podle z. */
const stylH = (S, pruhy = [], o = {}) => (j, i, z) => {
  if (j === 3 && !o.bezPrikopu) return { l: S.L.tma, plat: 0.022, krupky: 0.6, zebra: 0.12, zdvih: 0.003 }
  if (j === 2 || j === 4) return { l: S.L.trup2, hladke: S.u > 0 || true }
  const p = typeof i === 'number' && pruhy.find(([a, b, jj]) => z > a && z < b && (!jj || jj.includes(j)))
  return { plat: o.plat ?? 0.042, m: p ? 1 : 0, l: j >= 5 ? S.L.trup2 : S.L.trup, krupky: p ? 0 : 0.035, zebra: p ? 0 : 0.03, okna: j === 1 ? o.okna ?? 0.4 : 0, radku: 2 }
}
/** Nástavba: klín s kolmými boky, vpředu zkosený. */
function blok(S, z0, z1, w, y, h, o = {}) {
  if (S.u > 2 && !o.dalka) return; if (S.u > 1 && o.jen1) return
  if (S.u > 2) return S.kvadr([0, y + h / 2, (z0 + z1) / 2], [w * 1.9, h, z1 - z0], S.L.trup, { zuz: [0.7, 0.55], posun: (z1 - z0) * 0.12 })
  const wz = o.wz ?? w, n = o.nabeh ?? h * 0.9, zu = o.zu ?? 0.78, pr = o.pr ?? 0.25
  const rez = (z, w, v) => ({ z, p: [[w * zu, y + v], [w, y + v * 0.45], [w, y - (o.dolu ?? 0.004)]] })
  const t = new Trup(S, [rez(z0, w * 0.82, h * pr), rez(z0 + n, w, h), ...(o.stred ? [rez(o.stred, mich(w, wz, 0.5), h)] : []), rez(z1, wz, h * (o.zad ?? 1))], { styl: (j, i) => ({ l: o.l ?? S.L.trup, plat: o.plat ?? 0.030, okna: j === 1 || j === 0 ? o.okna ?? 0.35 : 0, krupky: 0.07, m: o.m?.(j, i) ? 1 : 0 }) })
  t.postav(); return t
}
/** Podlouhlá gondola podél z s obrysem z 6 bodů. */
const gondola = (S, rezy, styl) => { const t = new Trup(S, rezy.map(([z, w, h, y = 0, b = h, u]) => ({ z, u, p: [[w * 0.55, y + h], [w, y + h * 0.35], [w, y - b * 0.35], [w * 0.55, y - b]] })), { styl, body: { 3: [0, 3] } }); t.postav(); return t }
const naTrup = (S, t, z, j, tt, fn, ven = 0) => S.v(t.misto(z, j, tt, ven), fn)
/** Řada techniky po palubě mezi z0 a z1. */
function paluba(S, t, z0, z1, w, pocet, v = 0.007) { if (S.u > 1) return; const n = Math.max(1, Math.round((z1 - z0) / 0.07)); for (let i = 0; i < n; i++) { const z = mich(z0, z1, (i + 0.5) / n); S.v(mat4([0, t.vrch(z) + 0.0015, z]), () => S.technika(w, (z1 - z0) / n * 0.9, pocet / n, v)) } }
/** Šikmý znak strany na boku. */
const sipka = (S, q) => { if (S.u < 2) S.plocha(q, S.L.znak, 1) }
function prichytky(S, t, z0, z1, j, n, tt = 0.5, r = 0.006) { for (let i = 0; i < n; i++) naTrup(S, t, mich(z0, z1, n > 1 ? i / (n - 1) : 0.5), j, tt, () => S.vezicka([0, 0.001, 0], r)) }

/* ================================================================== HRÁČ: hranaté uhlazené klíny */

/** Bitevní loď: rozeklaná příď s páteřním dělem, široká ramena, vysoká věž. */
export function vladar(S) {
  const L = S.L
  const t = new Trup(S, [
    H8(-0.33, 0.052, 0.030, 0.036, { hl: 0.012 }), H8(-0.24, 0.098, 0.050, 0.052), H8(-0.10, 0.142, 0.064, 0.066, { u: 3 }), H8(-0.075, 0.146, 0.065, 0.067, { u: 0 }), H8(-0.035, 0.150, 0.067, 0.069, { u: 1 }), H8(0.08, 0.150, 0.069, 0.072),
    H8(0.17, 0.122, 0.066, 0.070), H8(0.27, 0.118, 0.064, 0.068), H8(0.33, 0.146, 0.070, 0.074), H8(0.43, 0.140, 0.066, 0.070),
  ], { body: BODY8, styl: stylH(S, [[-0.075, -0.035]]) })
  t.postav()
  // dva předsunuté břity a mezi nimi dělo
  S.zrcadlo(() => {
    S.v(mat4([0.050, 0, 0], [0, 0, 0]), () => {
      const b = new Trup(S, [H8(-0.5, 0.010, 0.010, 0.012, { hl: 0.003, t: 0.004 }), H8(-0.44, 0.020, 0.022, 0.024, { hl: 0.006, t: 0.006 }), H8(-0.415, 0.0235, 0.025, 0.028, { hl: 0.008, t: 0.008, u: 1 }), H8(-0.30, 0.036, 0.038, 0.041, { hl: 0.01 }), H8(-0.19, 0.040, 0.045, 0.048)], { body: BODY8, styl: stylH(S, [[-0.442, -0.41]], { plat: 0.024, okna: 0.2 }) }); b.postav(['x'])
      if (S.u < 2) { S.kvadr([0, 0, -0.503], [0.006, 0.006, 0.01], L.kov); prichytky(S, b, -0.36, -0.26, 0, 3) }
    })
  })
  if (S.u < 2) S.otocne([0, 0.002, -0.475], S.u ? [[0, 0], [0, 0.017], [0.22, 0.02]] : [[0.05, 0, L.motorStred], [0.02, 0.008, L.spara], [0, 0.0125, L.tma], [0, 0.018], [0.015, 0.018], [0.018, 0.0145], [0.05, 0.0145], [0.053, 0.019], [0.066, 0.019], [0.07, 0.015], [0.1, 0.015], [0.103, 0.020], [0.118, 0.020], [0.122, 0.0165], [0.16, 0.0165], [0.163, 0.022], [0.25, 0.024]], 18, L.kov)
  // hřbet: stupňovitá nástavba a věž
  const y = t.vrch(0.1)
  blok(S, -0.02, 0.40, 0.066, 0.066, 0.026, { jen1: 1, okna: 0.5, nabeh: 0.05, wz: 0.074, plat: 0.036 })
  blok(S, 0.09, 0.36, 0.047, S.u > 1 ? 0.066 : 0.090, S.u > 1 ? 0.054 : 0.030, { dalka: 1, okna: 0.6, nabeh: 0.04 })
  blok(S, 0.17, 0.33, 0.034, 0.118, S.u > 1 ? 0.062 : 0.030, { dalka: 1, okna: 0.7, nabeh: 0.03, m: (j, i) => i === 1 && j === 0 })
  blok(S, 0.205, 0.30, 0.024, 0.146, 0.034, { jen1: 1, okna: 0.8, nabeh: 0.022, wz: 0.02 })
  blok(S, 0.195, 0.275, 0.044, 0.176, 0.013, { okna: 0.9, nabeh: 0.02, zu: 0.9, plat: 0.02 })
  if (S.u < 2) {
    for (const [yy, z, w] of [[0.1825, 0.1975, 0.03], [0.159, 0.2105, 0.019], [0.128, 0.176, 0.025], [0.1, 0.099, 0.036]]) S.pasOken([w, yy, z], [-w, yy, z], 0.006, 1, { n: [0, 0.25, -0.97] })
    S.antena([0, 0.188, 0.24], 0.075, { t: 0.003 }); S.antena([0.026, 0.188, 0.252], 0.045); S.antena([-0.026, 0.188, 0.252], 0.05); S.talir([0, 0.196, 0.215], 0.011, [0.3, 0, 0])
    S.zrcadlo(() => { S.talir([0.03, 0.128, 0.33], 0.010, [0.4, -0.7, 0]); S.antena([0.05, 0.092, 0.37], 0.04) })
  }
  // hlavní věže
  const vz = [[-0.175, 0.023], [-0.095, 0.026]]
  for (const [z, r] of vz) S.vez([0, t.vrch(z), z], r, { hl: 3, m: 1 })
  S.vez([0, 0.092, 0.035], 0.024, { hl: 3 }); S.vez([0, t.vrch(0.42) + 0.001, 0.415], 0.0165, { hl: 2, oto: Math.PI })
  S.zrcadlo(() => { naTrup(S, t, 0.02, 0, 0.42, () => S.vez([0, 0.002, 0], 0.020, { hl: 2 })); naTrup(S, t, 0.095, 0, 0.42, () => S.vez([0, 0.002, 0], 0.020, { hl: 2 })) })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, -t.dno(-0.12), -0.12], 0.024, { hl: 3 }); S.vez([0, -t.dno(0.02), 0.02], 0.024, { hl: 3 }) })
  // boční sponzony s bateriemi a hangárem
  S.zrcadlo(() => {
    const s = new Trup(S, [{ z: 0.10, p: [[0.1, 0.02], [0.128, 0.012], [0.128, -0.016], [0.1, -0.028]] }, { z: 0.15, p: [[0.1, 0.030], [0.156, 0.018], [0.156, -0.024], [0.1, -0.038]] }, { z: 0.29, p: [[0.1, 0.030], [0.160, 0.018], [0.160, -0.024], [0.1, -0.038]] }, { z: 0.335, p: [[0.1, 0.030], [0.150, 0.018], [0.150, -0.024], [0.1, -0.038]] }], { styl: j => ({ plat: 0.028, okna: j === 1 ? 0.4 : 0, m: j === 1 && S.u > 0 ? 0 : 0 }) })
    const P = S.L; void P
    for (let i = 0; i < s.rezy.length - 1; i++) { const [a, b] = [s.rezy[i], s.rezy[i + 1]]; for (let j = 0; j < 3; j++) S.platy([...b.p[j + 1], b.z], [...a.p[j + 1], a.z], [...a.p[j], a.z], [...b.p[j], b.z], { plat: 0.036, m: i === 0 && j === 1 ? 1 : 0, krupky: 0.08 }) }
    for (const [k, zn] of [[0, 1], [s.rezy.length - 1, 0]]) { const r = s.rezy[k], q = r.p.map(p => [...p, r.z]); S.plocha(zn ? q.reverse() : q, L.trup2) }
    if (S.u < 2) for (let i = 0; i < 5; i++) S.v(mat4([0.160, -0.003, 0.165 + i * 0.027], [0, 0, -Math.PI / 2]), () => S.u ? S.kvadr([0, 0.004, 0], [0.012, 0.01, 0.012], L.kov) : S.kasemat(0.0085))
  })
  // raketové šachty na ramenou, drobné věžičky, technika
  if (S.u < 2) S.zrcadlo(() => {
    for (let a = 0; a < (S.u ? 1 : 6); a++) for (let b = 0; b < (S.u ? 1 : 2); b++) naTrup(S, t, -0.21 + a * 0.0145, 0, 0.35 + b * 0.32, () => S.u ? S.kvadr([0, 0.002, 0.035], [0.02, 0.003, 0.08], L.tma) : (S.kvadr([0, 0.0022, 0], [0.0125, 0.0045, 0.0125], L.trup2, { sraz: 0.12 }), S.kvadr([0, 0.0048, 0], [0.008, 0.0012, 0.008], L.znak)))
    prichytky(S, t, -0.13, 0.31, 1, 7, 0.25); prichytky(S, t, -0.18, 0.38, 6, 6, 0.4)
  })
  paluba(S, t, 0.335, 0.39, 0.11, 24); S.v(mat4([0, 0.093, 0.075]), () => S.technika(0.09, 0.05, 14))
  // záď: 4 velké trysky, 4 malé, stabilizátory
  S.zrcadlo(() => { S.tryska([0.036, 0.024, 0.425], 0.0245, { d: 2.6 }); S.tryska([0.098, 0.002, 0.425], 0.030, { d: 2.4 }); if (S.u < 3) S.tryska([0.036, -0.032, 0.425], 0.0205, { d: 2.4 }) 
    zeber(S, [[0.142, 0.014, 0.33], [0.142, 0.010, 0.44], [0.196, 0.070, 0.49], [0.196, 0.070, 0.44]], 0.007, L.trup, 1); zeber(S, [[0.142, -0.014, 0.33], [0.196, -0.070, 0.44], [0.196, -0.070, 0.49], [0.142, -0.010, 0.44]], 0.007, L.trup2, 0) })
}
/** Tlustá deska (ploutev) ze čtyř bodů obrysu, tloušťka t; m = maska konce. */
function zeber(S, q, t, l, m = 0, plat = 0.026) {
  if (S.u > 2) { const L = { ...l, m: m * 0.4 }; S.plocha(q, L); S.plocha([...q].reverse(), L); return }
  const A = q.map(p => new T.Vector3(...p)), n = A[1].clone().sub(A[0]).cross(A[3].clone().sub(A[0])).normalize().multiplyScalar(t / 2)
  const a = A.map(p => p.clone().add(n)), b = A.map(p => p.clone().sub(n)), arr = v => v.toArray(), o = { l, plat, zdvih: plat * 0.045, hloubka: 0.002, krupky: 0, zebra: plat > 0.05 ? 0.05 : 0, m: m ? 1 : 0 }
  if (m && S.u < 2) { const s = (x, i, j) => x[i].clone().lerp(x[j], 0.62); for (const [x, zn] of [[a, 1], [b, 0]]) { const p = [x[0], x[1], s(x, 1, 2), s(x, 0, 3)], r = [s(x, 0, 3), s(x, 1, 2), x[2], x[3]]; for (const [k, mm] of [[p, 0], [r, 1]]) { const kk = k.map(arr); S.platy(...(zn ? kk : kk.reverse()), { ...o, m: mm }) } } }
  else { S.platy(...a.map(arr), { ...o, m: m * 0.4 }); S.platy(...[...b].reverse().map(arr), { ...o, m: m * 0.4 }) }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; S.plocha([a[i], b[i], b[j], a[j]], S.u < 3 ? S.L.trup2 : l) }
}

/** Křižník: vysoká úzká sekera. Předek je svislé ostří se stupni věží, za odhaleným pasem těžká záď s plachtou velitelské věže a motory na ramenou. */
export function praporec(S) {
  const L = S.L, J = !S.u
  const t = new Trup(S, [
    H8(-0.5, 0.009, 0.030, 0.052, { hl: 0.003, t: 0.005, d: 0.7 }), H8(-0.455, 0.022, 0.042, 0.082, { hl: 0.006, t: 0.007, d: 0.7, u: 1 }), H8(-0.37, 0.037, 0.050, 0.092, { hl: 0.008, t: 0.009, d: 0.74 }), H8(-0.335, 0.041, 0.052, 0.092, { hl: 0.009, t: 0.009, d: 0.76, u: 1 }), H8(-0.12, 0.052, 0.062, 0.084, { d: 0.78, u: 3 }), H8(0.02, 0.052, 0.062, 0.080, { d: 0.78 }), H8(0.055, 0.036, 0.044, 0.054, { d: 0.74, hl: 0.01, t: 0.009, u: 1 }),
  ], { body: BODY8, styl: stylH(S, [[-0.37, -0.335]], { plat: 0.027, okna: 0.45 }) }); t.postav()
  const e = new Trup(S, [H8(0.135, 0.040, 0.046, 0.054, { d: 0.7, hl: 0.01, u: 1 }), H8(0.165, 0.066, 0.064, 0.076, { d: 0.7 }), H8(0.195, 0.069, 0.066, 0.078, { d: 0.7, u: 1 }), H8(0.36, 0.070, 0.064, 0.074, { d: 0.7, u: 3 }), H8(0.425, 0.054, 0.050, 0.058, { d: 0.7 })], { body: BODY8, styl: stylH(S, [[0.165, 0.195, [0, 1, 5, 6, -1]]], { plat: 0.028, okna: 0.5 }) }); e.postav()
  // pas: čtyři podélníky, potrubí, svislá žebra chladičů kolem svítících reaktorových oken
  if (S.u > 1) S.kvadr([0, 0, 0.10], [0.052, 0.070, 0.16], L.trup2, { dno: true })
  else {
    S.otocne([0, -0.004, 0.045], J ? [[0, 0.026], [0.012, 0.030], [0.016, 0.026, L.zhav], [0.026, 0.026, L.kov], [0.030, 0.030], [0.044, 0.030], [0.048, 0.026, L.zhav], [0.058, 0.026, L.kov], [0.062, 0.030], [0.076, 0.030], [0.080, 0.026]] : [[0, 0.028], [0.09, 0.028]], 18, L.kov, { hrany: true })
    for (const x of [-0.034, 0.034]) for (const y of [0.042, -0.054]) S.prihrada([x, y, 0.03], [x, y, 0.17], 0.014, L.trup2, { t: 0.0034, krok: 1.3 })
    if (J) { for (let i = 0; i < 7; i++) for (const s of [1, -1]) S.kvadr([s * 0.038, -0.006, 0.058 + i * 0.0135], [0.016, 0.070, 0.0032], L.kov, { dno: true }); for (const [x, y] of [[0.016, 0.034], [-0.016, 0.034], [0, 0.040], [0.012, -0.046], [-0.012, -0.046]]) S.nosnik([x, y, 0.03], [x, y, 0.17], 0.0062, x ? L.kov : L.trup2, { hran: 6 }) }
  }
  // stupně pro věže na hřbetě
  blok(S, -0.215, 0.030, 0.034, 0.058, 0.018, { jen1: 1, okna: 0.5, nabeh: 0.02, plat: 0.03 }); blok(S, -0.105, 0.026, 0.028, 0.076, 0.018, { jen1: 1, okna: 0.6, nabeh: 0.016, plat: 0.03 })
  S.vez([0, t.vrch(-0.31) + 0.001, -0.305], 0.0215, { hl: 2, m: 1 }); S.vez([0, 0.0765, -0.165], 0.0225, { hl: 2, m: 1 }); S.vez([0, 0.0945, -0.050], 0.0225, { hl: 2, m: 1 }); S.vez([0, e.vrch(0.39) + 0.001, 0.392], 0.0155, { hl: 2, oto: Math.PI })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, -t.dno(-0.27), -0.27], 0.0215, { hl: 2 }); S.vez([0, -t.dno(-0.11), -0.11], 0.0225, { hl: 2 }); if (S.u < 2) S.vez([0, -e.dno(0.25), 0.25], 0.019, { hl: 2 }) })
  // plachta: vysoká úzká věž s můstkem napříč
  blok(S, 0.175, 0.375, 0.038, S.u > 1 ? 0.056 : 0.062, 0.028, { jen1: 1, okna: 0.7, nabeh: 0.03 }); blok(S, 0.190, 0.350, 0.024, S.u > 1 ? 0.060 : 0.088, S.u > 1 ? 0.088 : 0.036, { dalka: 1, okna: 0.8, nabeh: 0.022 }); blok(S, 0.205, 0.330, 0.0175, 0.122, 0.034, { jen1: 1, okna: 0.9, nabeh: 0.016, m: (j, i) => i === 1 && j === 0 })
  blok(S, 0.196, 0.268, 0.050, 0.146, 0.013, { okna: 0.95, nabeh: 0.018, zu: 0.92, plat: 0.02 }); blok(S, 0.255, 0.355, 0.012, 0.154, 0.020, { jen1: 1, okna: 0.4, nabeh: 0.012 })
  if (S.u < 2) {
    for (const [y, z, w] of [[0.1525, 0.1975, 0.036], [0.135, 0.2085, 0.0125], [0.104, 0.194, 0.018], [0.075, 0.179, 0.028]]) S.pasOken([w, y, z], [-w, y, z], 0.006, 1, { n: [0, 0.25, -0.97] })
    S.antena([0, 0.173, 0.30], 0.07, { t: 0.0028 }); S.antena([0.036, 0.158, 0.235], 0.04); S.antena([-0.036, 0.158, 0.235], 0.034); S.talir([0, 0.168, 0.222], 0.012, [0.3, 0, 0]); S.talir([0, 0.118, 0.365], 0.013, [0.4, 2.9, 0])
  }
  // ramena s motorovými gondolami, boční baterie, svislicové šachty
  S.zrcadlo(() => {
    zeber(S, [[0.062, 0.010, 0.225], [0.062, 0.006, 0.385], [0.130, -0.004, 0.405], [0.130, -0.002, 0.275]], 0.018, L.trup, 0, 0.034)
    S.v(mat4([0.142, -0.004, 0]), () => {
      const g = new Trup(S, [[0.155, 0.007, 0.010, 1], [0.205, 0.022, 0.026, 2], [0.235, 0.025, 0.029, 1], [0.395, 0.027, 0.031, 2]].map(([z, w, h, u]) => ({ z, u, p: [[w * 0.55, h], [w, h * 0.45], [w, -h * 0.45], [w * 0.55, -h]] })), { body: { 3: [0, 3] }, styl: (j, i) => ({ plat: 0.026, m: i === 1 ? 1 : 0, l: j === 1 ? L.trup2 : L.trup, krupky: 0.06, zebra: j === 1 ? 0.3 : 0.05 }) }); g.postav()
      if (J) { for (const z of [0.29, 0.31, 0.33]) g.zebro(z, 0.008, 0.004, L.trup2); S.v(mat4([0, 0.030, 0.36]), () => S.technika(0.02, 0.05, 6, 0.006)) }
      S.tryska([0, 0, 0.385], 0.0255, { d: 2.5 })
    })
    zeber(S, [[0.152, 0.020, 0.30], [0.152, 0.016, 0.40], [0.182, 0.068, 0.455], [0.182, 0.068, 0.41]], 0.007, L.trup, 1)
    if (S.u < 3) S.v(mat4([0, 0, 0]), () => { gondolaBok(S, 0.050, 0.014, -0.135, 0.015) }); if (S.u < 2) S.v(mat4([0, -0.036, 0]), () => gondolaBok(S, 0.047, 0, -0.20, -0.05))
    if (S.u < 2) { prichytky(S, t, -0.40, -0.02, 1, 6, 0.4, 0.0055); prichytky(S, e, 0.20, 0.38, 6, 4, 0.4); prichytky(S, e, 0.21, 0.37, 1, 3, 0.4)
      for (let a = 0; a < (S.u ? 1 : 7); a++) naTrup(S, e, 0.205 + a * 0.014, 0, 0.45, () => S.u ? S.kvadr([0, 0.002, 0.045], [0.014, 0.003, 0.09], L.tma) : (S.kvadr([0, 0.002, 0], [0.015, 0.004, 0.0118], L.trup2, { sraz: 0.12 }), S.kvadr([0, 0.0044, 0], [0.0095, 0.001, 0.0078], L.znak))) }
  })
  // ostří: tmavý kovový břit po celé výšce přídě
  if (S.u < 2) { S.kvadr([0, -0.010, -0.502], [0.007, 0.074, 0.012], L.kov, { dno: true }); if (J) for (const y of [0.018, -0.006, -0.030]) S.kvadr([0, y, -0.488], [0.036, 0.0045, 0.05], L.trup2, { dno: true, zuz: 0.9 }) }
  if (J) { S.v(mat4([0, 0.0765, 0.005]), () => S.technika(0.04, 0.03, 6)); S.v(mat4([0, 0.091, 0.36]), () => S.technika(0.05, 0.03, 8, 0.012)); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.v(mat4([0, 0.076, 0.33]), () => S.technika(0.05, 0.08, 14, 0.010))) }
  S.tryska([0, 0.020, 0.42], 0.0235, { d: 2.4 }); if (S.u < 3) S.tryska([0, -0.030, 0.42], 0.0205, { d: 2.4 })
}
/** Boční hřeben s kasematy (volat v zrcadle). */
function gondolaBok(S, x, y, z0, z1) {
  const L = S.L, n = S.u ? 1 : Math.round((z1 - z0) / 0.034)
  S.v(mat4([x, y, (z0 + z1) / 2], [0, 0, -Math.PI / 2]), () => {
    S.kvadr([0, 0.006, 0], [0.026, 0.014, z1 - z0], L.trup2, { zuz: [0.7, 0.9], sraz: 0.1 })
    if (S.u < 2) for (let i = 0; i < n; i++) S.v(mat4([0, 0.010, ((i + 0.5) / n - 0.5) * (z1 - z0) * 0.86]), () => S.u ? null : S.kasemat(0.0075))
  })
}

/** Fregata: štíhlý trup mezi dvěma svislými pancéřovými deskami, plný malých věží. Shora „H“. */
export function vichr(S) {
  const L = S.L
  const t = new Trup(S, [H8(-0.5, 0.018, 0.014, 0.018, { hl: 0.006, t: 0.007 }), H8(-0.34, 0.056, 0.042, 0.046, { hl: 0.014, u: 1 }), H8(-0.16, 0.074, 0.056, 0.060, { u: 3 }), H8(0.10, 0.070, 0.058, 0.062), H8(0.24, 0.078, 0.060, 0.062, { u: 1 }), H8(0.40, 0.070, 0.052, 0.056)], { body: BODY8, styl: stylH(S, [], { plat: 0.038 }) })
  t.postav()
  blok(S, -0.02, 0.34, 0.044, 0.055, 0.030, { okna: 0.6, nabeh: 0.05, jen1: 1 }); blok(S, 0.08, 0.26, 0.032, S.u > 1 ? 0.056 : 0.083, S.u > 1 ? 0.06 : 0.030, { dalka: 1, okna: 0.8, nabeh: 0.03, wz: 0.026 }); blok(S, 0.07, 0.17, 0.046, 0.108, 0.016, { okna: 0.9, nabeh: 0.024, zu: 0.9 })
  if (S.u < 2) { S.pasOken([0.032, 0.1165, 0.073], [-0.032, 0.1165, 0.073], 0.009, 1, { n: [0, 0.25, -0.97], roztecO: 0.005 }); S.antena([0, 0.122, 0.14], 0.1, { t: 0.004 }); S.antena([0.026, 0.12, 0.15], 0.06); S.talir([0, 0.125, 0.225], 0.024, [0.5, 0.4, 0]) }
  // štítové desky na pylonech
  S.zrcadlo(() => {
    const X = 0.20
    for (const z of [-0.08, 0.20]) S.v(mat4([0.135, 0, z]), () => { S.kvadr([S.u > 1 ? -0.025 : 0, 0, 0], [S.u > 1 ? 0.10 : 0.15, 0.026, 0.075], L.trup2, { sraz: 0.15, dno: true }); if (!S.u) { S.v(mat4([0, 0.013, 0]), () => S.technika(0.11, 0.06, 10)); S.v(mat4([0, -0.013, 0], [Math.PI, 0, 0]), () => S.technika(0.11, 0.06, 8)) } })
    const d = new Trup(S, [[-0.30, 0.006, 0.030], [-0.20, 0.016, 0.085], [-0.165, 0.018, 0.092], [-0.13, 0.019, 0.098], [0.22, 0.019, 0.098], [0.36, 0.013, 0.060]].map(([z, w, h], i) => ({ z, u: [2, 2, 1, 1, 2, 2][i], p: [[w * 0.5, h], [w, h * 0.8], [w, h * 0.1], [w, -h * 0.55], [w * 0.5, -h * 0.75]] })), { body: { 2: [0, 1, 3, 4], 3: [0, 4] }, styl: (j, i) => ({ plat: 0.05, zdvih: 0.003, m: i === 2 || i === 'x' ? 1 : 0, krupky: 0.04 }) })
    S.v(mat4([X, 0.004, 0]), () => { d.postav(); if (S.u < 2) { for (const [z, y] of [[-0.10, 1], [0.02, 1], [0.14, 1]]) S.v(mat4([0, 0.098, z]), () => S.vezicka([0, 0, 0], 0.013)); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { for (const z of [-0.06, 0.12]) S.vezicka([0, 0.073, z], 0.013) }); S.antena([0, 0.095, 0.21], 0.07) } })
    S.tryska([X, 0.006, 0.345], 0.026, { d: 2.4 })
    if (S.u < 2) { prichytky(S, t, -0.26, 0.05, 1, 3, 0.3, 0.012); prichytky(S, t, -0.2, 0.3, 6, 4, 0.4, 0.012) }
  })
  for (const z of [-0.25, -0.12]) S.vez([0, t.vrch(z), z], 0.030, { hl: 4, dl: 1.5, kal: 0.09, m: 1 })
  S.vez([0, 0.086, 0.30], 0.024, { hl: 4, dl: 1.5, kal: 0.09, oto: Math.PI }); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, -t.dno(-0.1), -0.1], 0.029, { hl: 4, dl: 1.5, kal: 0.09 }); S.vez([0, -t.dno(0.15), 0.15], 0.029, { hl: 4, dl: 1.5, kal: 0.09 }) })
  S.tryska([0, 0.0, 0.39], 0.040, { d: 2.4 })
}

/** Torpédovec: ladička. Dvě dlouhé torpédové roury přesahují krátký trup. */
export function sokol(S) {
  const L = S.L
  const t = new Trup(S, [H8(-0.28, 0.022, 0.018, 0.020, { hl: 0.008, t: 0.008 }), H8(-0.12, 0.060, 0.046, 0.046, { hl: 0.014, u: 1 }), H8(0.02, 0.076, 0.056, 0.056, { u: 3 }), H8(0.06, 0.078, 0.057, 0.057, { u: 1 }), H8(0.24, 0.080, 0.058, 0.058), H8(0.38, 0.066, 0.048, 0.050)], { body: BODY8, styl: stylH(S, [[0.02, 0.06]], { plat: 0.036 }) })
  t.postav()
  blok(S, -0.03, 0.30, 0.036, 0.055, 0.034, { dalka: 1, okna: 0.7, nabeh: 0.07, wz: 0.042 }); if (S.u < 2) { S.pasOken([0.024, 0.079, 0.0], [-0.024, 0.079, 0.0], 0.008, 1, { n: [0, 0.8, -0.6], roztecO: 0.005 }); S.antena([0.02, 0.088, 0.2], 0.08, { t: 0.0035 }); S.talir([-0.012, 0.096, 0.25], 0.018, [0.5, 0.5, 0]) }
  S.zrcadlo(() => {
    // roura: opláštěné torpédomety s čtyřmi ústími
    S.v(mat4([0.128, -0.006, 0]), () => {
      const g = new Trup(S, [[-0.5, 0.036, 0.040], [-0.47, 0.043, 0.048], [-0.36, 0.043, 0.048], [-0.32, 0.043, 0.048], [-0.10, 0.044, 0.050], [0.12, 0.044, 0.050], [0.26, 0.026, 0.028]].map(([z, w, h], i) => ({ z, u: [2, 2, 0, 1, 2, 2, 2][i], p: [[w * 0.6, h], [w, h * 0.55], [w, -h * 0.55], [w * 0.6, -h]] })), { body: { 3: [0, 3] }, styl: (j, i) => ({ plat: 0.042, m: i === 2 ? 1 : 0, l: i === 'pred' ? L.tma : j > 1 ? L.trup2 : L.trup, krupky: i === 'pred' ? 0 : 0.08, zebra: i === 'pred' ? 0 : 0.08 }) })
      g.postav()
      if (S.u < 2) for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) S.otocne([x * 0.0165, y * 0.0195, -0.504], S.u ? [[0, 0], [0, 0.012], [0.006, 0.013]] : [[0.02, 0, L.svetlo], [0.02, 0.0035, L.tma], [0.028, 0.0125, L.spara], [0, 0.0128, L.kov], [0, 0.0155], [0.008, 0.016]], 14, S.u ? L.spara : L.kov)
      if (!S.u) { for (let i = 0; i < 6; i++) { g.zebro(-0.29 + i * 0.05, 0.010, 0.005, L.trup2) } S.v(mat4([0, 0.05, 0.03]), () => S.technika(0.04, 0.12, 14)) }
      else if (S.u === 1) for (let i = 0; i < 2; i++) g.zebro(-0.24 + i * 0.12, 0.016, 0.006, L.trup2)
    })
    for (const z of [0.0, 0.14]) S.kvadr([0.086, 0, z], [0.05, 0.03, 0.07], L.trup2, { dno: true })
    zeber(S, [[0.05, 0.045, 0.22], [0.05, 0.042, 0.36], [0.115, 0.135, 0.44], [0.115, 0.135, 0.37]], 0.010, L.trup, 1, 0.045)
    S.tryska([0.040, -0.002, 0.37], 0.034, { d: 2.6 })
    if (S.u < 2) { prichytky(S, t, -0.1, 0.1, 1, 2, 0.3, 0.012); prichytky(S, t, 0.0, 0.3, 6, 3, 0.4, 0.012) }
  })
  S.vez([0, t.vrch(-0.1) + 0.001, -0.095], 0.024, { hl: 2, m: 1 }); paluba(S, t, 0.31, 0.37, 0.07, 10)
}

/** Stíhač: tupý trup v uzavřeném křídle. Dolní pár křídel jde dozadu, horní dopředu, na koncích je spojují svislé desky. */
export function salupa(S) {
  const L = S.L, J = !S.u, st = (j, i, z) => ({ plat: 0.062, zdvih: 0.004, krupky: 0.05, l: j >= 2 ? L.trup2 : L.trup, m: typeof i === 'number' && z < -0.24 && z > -0.33 && j < 3 ? (S.u > 1 ? 0.3 : 1) : 0 })
  const G = (z, w, h, b, y = 0, u, d = 0.55) => ({ z, u, p: [[w * d, y + h], [w, y + h * 0.35], [w * 0.98, y - b * 0.35], [w * 0.6, y - b]] })
  const t = new Trup(S, [G(-0.47, 0.044, 0.018, 0.034, -0.016, 2, 0.75), G(-0.43, 0.066, 0.032, 0.046, -0.012, 1, 0.7), G(-0.32, 0.082, 0.056, 0.058, -0.004, 1), G(-0.25, 0.088, 0.066, 0.062, 0, 1), G(-0.05, 0.094, 0.074, 0.066, 0, 3), G(0.25, 0.092, 0.070, 0.064), G(0.385, 0.076, 0.056, 0.054)], { styl: st, body: { 3: [0, 1, 3] } }); t.postav()
  // kabina: lomené sklo v rámu, posazené hodně vpředu
  const k = latka([0.03, 0.055, 0.08], { k: 1 })
  if (S.u < 3) {
    const kb = new Trup(S, [{ z: -0.385, p: [[0.022, 0.036], [0.040, 0.030]] }, { z: -0.315, p: [[0.026, 0.092], [0.048, 0.050]] }, { z: -0.215, p: [[0.026, 0.104], [0.050, 0.064]] }, { z: -0.125, p: [[0.020, 0.088], [0.044, 0.068]] }], { styl: () => ({ l: k, hladke: 1 }) }); kb.postav()
    if (J) { const z4 = [[-0.385, 0.022, 0.036, 0.040, 0.030], [-0.315, 0.026, 0.092, 0.048, 0.050], [-0.265, 0.026, 0.098, 0.049, 0.057], [-0.215, 0.026, 0.104, 0.050, 0.064], [-0.125, 0.020, 0.088, 0.044, 0.068]]; for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const [z, a, b, c, d] = z4[i]; S.nosnik([s * a, b, z], [s * c, d, z], 0.0075, L.trup2); if (i) { const p = z4[i - 1]; S.nosnik([s * p[1], p[2], p[0]], [s * a, b, z], 0.0065, L.trup2); S.nosnik([s * p[3], p[4], p[0]], [s * c, d, z], 0.009, L.trup) } } for (const [z, a, b] of z4) S.nosnik([a, b, z], [-a, b, z], 0.0065, L.trup2) }
  }
  blok(S, -0.13, 0.30, 0.040, 0.066, 0.034, { okna: 0, nabeh: 0.08, plat: 0.05, dalka: 0 }); if (J) { t.zebro(0.02, 0.016, 0.008, L.trup2); t.zebro(0.29, 0.016, 0.008, L.trup2); S.v(mat4([0, 0.101, 0.13]), () => S.technika(0.045, 0.22, 14, 0.014)) }
  // sání po stranách kabiny
  S.zrcadlo(() => {
    if (S.u < 3) { S.kvadr([0.100, 0.006, -0.115], [0.040, 0.070, 0.13], L.trup, { dno: true, zuz: [0.8, 0.9], sraz: 0.15 }); if (S.u < 2) S.kvadr([0.101, 0.004, -0.1815], [0.028, 0.050, 0.006], L.spara, { dno: true }); if (J) for (let i = 0; i < 4; i++) S.kvadr([0.101, -0.014 + i * 0.012, -0.185], [0.030, 0.003, 0.012], L.kov, { dno: true }) }
    // uzavřené křídlo
    zeber(S, [[0.080, -0.034, -0.17], [0.080, -0.036, 0.07], [0.345, -0.080, 0.155], [0.345, -0.080, 0.020]], 0.020, L.trup, 0, 0.066)
    zeber(S, [[0.060, 0.064, 0.13], [0.060, 0.058, 0.33], [0.345, 0.098, 0.165], [0.345, 0.098, 0.035]], 0.017, L.trup, 0, 0.066)
    // koncová deska se znakem
    if (S.u > 2) { const q = [[0.348, -0.115, 0.03], [0.348, -0.115, 0.17], [0.348, 0.135, 0.22], [0.348, 0.135, 0.07]]; S.plocha(q, { ...L.trup, m: 0.7 }); S.plocha([...q].reverse(), { ...L.trup, m: 0.7 }) }
    else S.v(mat4([0.350, 0.008, 0]), () => { const d = new Trup(S, [[-0.075, 0.005, 0.040, 0.050, 2], [0.0, 0.0125, 0.104, 0.110, 2], [0.045, 0.014, 0.118, 0.120, 1], [0.165, 0.014, 0.128, 0.118, 2], [0.250, 0.006, 0.142, 0.070, 2]].map(([z, w, h, b, u]) => ({ z, u, p: [[w * 0.5, h], [w, h * 0.72], [w, -b * 0.72], [w * 0.5, -b]] })), { body: { 2: [0, 3] }, styl: (j, i) => ({ plat: 0.056, zdvih: 0.0035, krupky: 0.04, m: i === 2 ? 1 : 0, l: L.trup }) }); d.postav(); if (S.u < 2) { S.kvadr([0, 0.136, 0.17], [0.012, 0.010, 0.05], L.trup2, {}); S.kvadr([0.0, 0.143, 0.19], [0.006, 0.006, 0.010], L.svetlo) } if (J) for (const y of [0.05, -0.05]) S.kvadr([0.0145, y, 0.09], [0.006, 0.020, 0.10], L.trup2, { dno: true, sraz: 0.2 }) })
    // střely pod dolním křídlem a klapky
    if (S.u < 2) for (const x of [0.165, 0.250]) { const y = -0.048 - (x - 0.08) * 0.166; S.kvadr([x, y - 0.012, 0.03], [0.010, 0.022, 0.09], L.trup2, { dno: true }); S.otocne([x, y - 0.034, -0.10], J ? [[0, 0], [0.02, 0.010], [0.045, 0.0135], [0.050, 0.0135, L.znak], [0.075, 0.0135, L.trup2], [0.20, 0.0135], [0.215, 0.009, L.spara], [0.205, 0]] : [[0, 0], [0.04, 0.0135], [0.21, 0.0135], [0.21, 0]], 10, L.trup2); if (J) for (let i = 0; i < 4; i++) S.v(mat4([x, y - 0.034, 0.08]).multiply(new T.Matrix4().makeRotationZ(i * Math.PI / 2 + 0.78)), () => S.kvadr([0, 0.020, 0], [0.002, 0.018, 0.03], L.kov, { zuz: [1, 0.6] })) }
    if (J) for (const [x, y, z] of [[0.17, 0.082, 0.262], [0.26, 0.094, 0.215]]) S.v(mat4([x, y, z], [0, 0.55, 0.13]), () => S.kvadr([0, 0, 0], [0.075, 0.008, 0.028], L.trup2, { sraz: 0.12 }))
    // dvojkanón v bradě
    if (S.u < 3) S.otocne([0.040, -0.052, -0.5], S.u ? [[0, 0], [0, 0.009], [0.20, 0.013]] : [[0.02, 0, L.spara], [0, 0.0065, L.spara], [0, 0.0115], [0.035, 0.0115], [0.037, 0.0085], [0.09, 0.0085], [0.093, 0.013], [0.21, 0.015]], 10, L.kov)
    S.tryska([0.060, -0.012, 0.365], 0.030, { d: 2.5, lamel: 10 })
  })
  if (J) { S.kvadr([0, -0.052, -0.31], [0.11, 0.030, 0.13], L.trup2, { dno: true, sraz: 0.2 }); for (const x of [-0.03, 0.03]) S.kvadr([x, -0.018, -0.474], [0.018, 0.010, 0.012], L.okna, { dno: true }); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.v(mat4([0, 0.066, 0.12]), () => S.technika(0.08, 0.26, 18, 0.014))) }
  S.tryska([0, 0.040, 0.355], 0.040, { d: 2.4, lamel: 14 }); if (S.u < 2) { S.antena([0.02, 0.100, 0.24], 0.075, { t: 0.003 }); S.talir([-0.016, 0.110, 0.02], 0.014, [0.4, 0.4, 0]) }
}

/* ================================================================== SOUPEŘ: hrubé, žebrované, nesouměrné */
/** Hranatý obrys soupeře, 6 bodů. */
const E6 = (z, w, h, b, o = {}) => ({ z, u: o.u, p: [[w * (o.d ?? 0.78), (o.y ?? 0) + h], [w, (o.y ?? 0) + h * (o.r ?? 0.7)], [w * (o.pas ?? 1), (o.y ?? 0) + h * 0.12], [w * (o.pas ?? 1), (o.y ?? 0) - b * 0.2], [w * 0.94, (o.y ?? 0) - b * 0.68], [w * (o.k ?? 0.6), (o.y ?? 0) - b]] })
const BODY6 = { 2: [0, 1, 4, 5], 3: [0, 1, 5] }
const stylE = (S, pruhy = [], o = {}) => (j, i, z) => {
  const p = typeof i === 'number' && pruhy.find(([a, b, jj]) => z > a && z < b && (!jj || jj.includes(j)))
  return { plat: o.plat ?? 0.045, pomer: 1.2, m: p ? 1 : 0, l: j >= 4 || j === 2 ? S.L.trup2 : S.L.trup, zdvih: 0.0028, zvys: 0.5, krupky: p ? 0 : j === 2 ? 0.3 : 0.07, zebra: p ? 0 : j === 2 ? 0.12 : 0.05, okna: j === 1 || j === 3 ? o.okna ?? 0.35 : 0, radku: 2 }
}
/** Hranatá věž z pater, nesouměrně posazená. */
function patra(S, x, y, z, p, o = {}) {
  if (S.u > 1) { const w = Math.max(...p.map(q => q[0])), d = Math.max(...p.map(q => q[1])), h = p.reduce((a, q) => a + q[2], 0); S.kvadr([x, y + h / 2, z], [w * 0.85, h, d * 0.85], S.L.trup, { zuz: 0.75 }); return y + h }
  for (const [w, d, h, dz = 0, zu = 0.92] of p) {
    const c = [x, y + h / 2, z + dz], A = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [[c[0] + a * w / 2, y, c[2] + b * d / 2], [c[0] + a * w / 2 * zu, y + h, c[2] + b * d / 2 * zu]])
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; S.platy(A[i][0], A[j][0], A[j][1], A[i][1], { plat: o.plat ?? 0.027, okna: o.okna ?? 0.7, radku: 3, krupky: 0.05, zdvih: 0.0022, l: h < 0.012 ? S.L.trup2 : S.L.trup }) }
    S.platy(A[0][1], A[1][1], A[2][1], A[3][1], { plat: 0.03, krupky: 0.15, zdvih: 0.002 })
    y += h
  }
  return y
}
/** Svazek potrubí po trupu. */
const potrubi = (S, body, t, l) => { if (S.u > 1) return; for (let i = 0; i < body.length - 1; i++) S.nosnik(body[i], body[i + 1], S.u ? t * 1.6 : t, l ?? S.L.kov, { hran: S.u ? 3 : 7 }); if (!S.u) for (let i = 1; i < body.length - 1; i++) S.kvadr(body[i], [t * 1.9, t * 1.9, t * 1.9], S.L.tma, { dno: true }) }
const nadrz = (S, p, r, d, l) => S.otocne(p, S.u > 1 ? [[0, r * 0.7], [d, r * 0.7], [d, 0]] : [[0, 0], [r * 0.12, r * 0.5], [r * 0.45, r * 0.9], [r * 0.8, r], [d * 0.48, r], [d * 0.48, r * 1.05, S.L.kov], [d * 0.52, r * 1.05], [d * 0.52, r], [d - r * 0.8, r], [d - r * 0.45, r * 0.9], [d - r * 0.12, r * 0.5], [d, 0]], 16, l ?? S.L.trup2)
/** Chladicí žebra: řada tenkých desek. */
function chladic(S, m, w, d, h, n) { S.v(m, () => { if (S.u) return S.kvadr([0, h / 2, 0], [w, h, d], S.L.trup2, {}); S.kvadr([0, h * 0.12, 0], [w, h * 0.24, d], S.L.tma); for (let i = 0; i < n; i++) S.kvadr([0, h / 2, ((i + 0.5) / n - 0.5) * d], [w * 0.94, h, d / n * 0.35], S.L.kov, {}) }) }

/** Bitevní loď: kladivová příď s beranem, žebrovaný trup, dvě nestejné věže. */
export function aragon(S) {
  const L = S.L
  const t = new Trup(S, [E6(-0.36, 0.074, 0.050, 0.060), E6(-0.10, 0.092, 0.060, 0.072, { u: 3 }), E6(0.05, 0.096, 0.062, 0.076, { u: 1 }), E6(0.20, 0.096, 0.062, 0.076), E6(0.30, 0.086, 0.058, 0.070, { u: 1 }), E6(0.36, 0.086, 0.058, 0.070)], { body: BODY6, nesymetricky: true, styl: stylE(S) })
  t.postav()
  // kladivo
  const k = new Trup(S, [E6(-0.5, 0.118, 0.034, 0.044, { d: 0.9, k: 0.8, y: -0.006 }), E6(-0.475, 0.140, 0.052, 0.062, { d: 0.9, k: 0.8, y: -0.004, u: 1 }), E6(-0.43, 0.148, 0.062, 0.072, { d: 0.88, k: 0.8 }), E6(-0.40, 0.148, 0.063, 0.073, { d: 0.88, k: 0.8, u: 1 }), E6(-0.33, 0.140, 0.062, 0.072, { d: 0.86, k: 0.7 })], { body: BODY6, nesymetricky: true, styl: (j, i, z) => ({ ...stylE(S, [[-0.43, -0.40]])(j, i, z), ...(i === 'pred' ? { l: L.trup2, krupky: 0.25 } : {}) }) })
  k.postav()
  if (S.u < 2) for (const [x, y, r] of [[-0.075, -0.006, 0.026], [0.0, -0.006, 0.026], [0.075, -0.006, 0.026]]) S.otocne([x, y, -0.512], S.u ? [[0.004, 0, L.spara], [0, r], [0.02, r]] : [[0.05, 0, L.motorStred], [0.045, r * 0.4, L.motor], [0.03, r * 0.72, L.spara], [0, r * 0.8, L.tma], [0, r], [0.008, r * 1.06], [0.02, r * 1.06]], 18, L.kov)
  if (S.u < 2) for (let i = 0; i < 7; i++) { const x = (i / 6 - 0.5) * 0.25; S.kvadr([x, 0.040, -0.485], [0.010, 0.030, 0.05], L.trup2, { dno: true, zuz: [1, 0.6] }); S.kvadr([x, -0.056, -0.485], [0.010, 0.030, 0.05], L.trup2, { dno: true }) }
  // žebra a mezi nimi potrubí
  const zb = S.u > 1 ? [] : S.u ? [-0.27, -0.13, 0.01, 0.15, 0.29] : [...Array(10).keys()].map(i => -0.30 + i * 0.064)
  zb.forEach((z, i) => t.zebro(z, i % 2 ? 0.012 : 0.018, i % 2 ? 0.010 : 0.016, i % 2 ? L.kov : L.trup2, { zkos: 0.35 }))
  if (S.u < 2) { for (const [y, r] of [[0.012, 0.006], [-0.002, 0.0045], [-0.014, 0.006]]) for (const s of [1, -1]) potrubi(S, [[s * 0.080, y, -0.33], [s * 0.099, y, -0.10], [s * 0.104, y, 0.2], [s * 0.09, y, 0.36]], r) }
  // hlavní věž vlevo, menší vpravo vpředu
  const vr = patra(S, -0.034, 0.058, 0.185, [[0.105, 0.20, 0.026], [0.082, 0.15, 0.026, 0.005], [0.090, 0.10, 0.009, -0.01, 1], [0.060, 0.10, 0.034, 0.01], [0.050, 0.075, 0.030, 0.01], [0.084, 0.055, 0.014, 0], [0.034, 0.04, 0.022, 0.01]])
  const vm = patra(S, 0.050, 0.056, 0.015, [[0.066, 0.10, 0.022], [0.050, 0.07, 0.026], [0.060, 0.05, 0.008, -0.005, 1], [0.034, 0.04, 0.022]])
  if (S.u < 2) {
    S.antena([-0.034, vr, 0.195], 0.07, { t: 0.0034, ramena: [0.3, 0.5, 0.7] }); S.antena([-0.055, vr - 0.02, 0.18], 0.05); S.antena([-0.012, vr - 0.02, 0.18], 0.035); S.talir([-0.034, vr - 0.004, 0.155], 0.015, [0.2, 0, 0]); S.talir([0.05, vm + 0.012, 0.015], 0.012, [0.3, -0.8, 0]); S.antena([0.06, vm, 0.03], 0.045)
    S.prihrada([-0.010, 0.128, 0.13], [0.042, 0.108, 0.03], 0.012, L.kov); S.prihrada([0.074, 0.06, 0.09], [0.074, 0.13, 0.12], 0.012, L.kov)
    S.pasOken([-0.076, vr - 0.029, 0.1735], [0.008, vr - 0.029, 0.1735], 0.008, 1, { n: [0, 0, -1], dolu: 1 }); for (const y of [0.064, 0.074]) S.pasOken([0.074, y, -0.0345], [0.026, y, -0.0345], 0.006, 1, { n: [0, 0, -1] })
  }
  // nádrže vpravo vzadu, chladiče vlevo
  for (const [x, y, z] of [[0.052, 0.080, 0.13], [0.052, 0.080, 0.215]]) if (S.u < 2 || z > 0.2) nadrz(S, [x, y, z], 0.026, 0.078)
  if (S.u < 2) { for (const z of [0.14, 0.195, 0.23, 0.285]) S.kvadr([0.052, 0.062, z], [0.056, 0.024, 0.008], L.trup2); S.prihrada([0.084, 0.066, 0.12], [0.084, 0.066, 0.31], 0.010, L.kov) }
  chladic(S, mat4([-0.108, 0.03, 0.255], [0, 0, 1.25]), 0.075, 0.13, 0.03, 13)
  // děla: velké věže na kladivu a trupu, boční kasematy ve dvou řadách
  S.vez([0.0, 0.058, -0.385], 0.030, { hl: 2, hrube: 1, m: 1, kal: 0.17 }); S.vez([-0.03, 0.062, -0.235], 0.028, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([-0.03, 0.061, -0.13], 0.028, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([0.05, 0.060, -0.175], 0.019, { hl: 2, hrube: 1, kal: 0.15 }); S.vez([0.0, 0.058, 0.335], 0.02, { hl: 2, hrube: 1, oto: Math.PI })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, 0.072, -0.22], 0.027, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([0, 0.075, 0.03], 0.027, { hl: 2, hrube: 1, kal: 0.17 }) })
  if (!S.u) for (const s of [1, -1]) for (let i = 0; i < 7; i += 1) { const z = -0.268 + i * 0.064; if (s < 0 && z > 0.18) continue; S.v(mat4([s * 0.094, 0.026, z], [0, 0, -s * Math.PI / 2]), () => S.kasemat(0.0105)) }
  if (S.u < 2) S.zrcadlo(() => { prichytky(S, t, -0.24, 0.33, 0, 7, 0.75, 0.007); prichytky(S, t, -0.24, 0.33, 4, 7, 0.5, 0.007); for (const [x, z] of [[0.12, -0.44], [0.12, -0.36], [0.09, -0.36]]) S.vezicka([x, 0.056, z], 0.007) })
  paluba(S, t, -0.06, 0.06, 0.05, 20, 0.01); S.v(mat4([0, 0.060, 0.32]), () => S.technika(0.13, 0.05, 12, 0.012))
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.v(mat4([0, 0.076, 0.16]), () => { S.kvadr([0, 0.008, 0], [0.09, 0.016, 0.20], L.trup2, { zuz: 0.85 }); S.v(mat4([0, 0.016, 0]), () => S.technika(0.08, 0.18, 26, 0.014)) }) })
  // záď: strojovna
  const e = new Trup(S, [E6(0.345, 0.112, 0.074, 0.084, { d: 0.86 }), E6(0.372, 0.122, 0.082, 0.090, { d: 0.86, u: 1 }), E6(0.43, 0.120, 0.080, 0.088, { d: 0.86 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [[0.345, 0.372, [0, 1, -1]]]) }); e.postav()
  for (const [x, y, r] of S.u > 2 ? [[-0.05, 0.0, 0.05], [0.055, 0, 0.05]] : [[-0.070, 0.030, 0.036], [0.012, 0.030, 0.036], [0.084, 0.036, 0.024], [-0.070, -0.045, 0.030], [0.004, -0.045, 0.036], [0.080, -0.036, 0.034]]) S.tryska([x, y, 0.425], r, { d: 2.0, stran: 20, lamel: 8 })
  if (S.u < 2) { S.kvadr([-0.128, 0.0, 0.40], [0.016, 0.10, 0.10], L.trup2, { dno: true, zuz: 0.9 }); potrubi(S, [[0.03, 0.082, 0.35], [0.03, 0.094, 0.38], [0.03, 0.09, 0.44]], 0.008); potrubi(S, [[-0.04, 0.082, 0.35], [-0.04, 0.094, 0.38], [-0.04, 0.09, 0.44]], 0.008) }
}

/** Křižník: žebrovaný hranol, předsunutá spodní čelist, velín mimo osu. */
export function burgos(S) {
  const L = S.L
  const t = new Trup(S, [E6(-0.37, 0.040, 0.030, 0.034), E6(-0.33, 0.048, 0.040, 0.044, { u: 1 }), E6(-0.05, 0.056, 0.048, 0.050, { u: 3 }), E6(0.16, 0.056, 0.048, 0.050), E6(0.22, 0.048, 0.042, 0.044, { u: 1 }), E6(0.33, 0.048, 0.042, 0.044)], { body: BODY6, nesymetricky: true, styl: stylE(S, [], { plat: 0.024 }) })
  t.postav()
  // čelist
  const c = new Trup(S, [E6(-0.5, 0.034, 0.010, 0.018, { y: -0.036, d: 0.9 }), E6(-0.46, 0.056, 0.014, 0.026, { y: -0.036, d: 0.9 }), E6(-0.435, 0.060, 0.015, 0.028, { y: -0.036, d: 0.9, u: 1 }), E6(-0.30, 0.062, 0.016, 0.032, { y: -0.038, d: 0.9 }), E6(-0.18, 0.046, 0.014, 0.022, { y: -0.040, d: 0.9 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, styl: stylE(S, [[-0.46, -0.435]], { plat: 0.022 }) }); c.postav()
  if (S.u < 3) S.otocne([0, 0.002, -0.49], S.u ? [[0, 0], [0, 0.014], [0.14, 0.018]] : [[0.05, 0, L.motorStred], [0.03, 0.007, L.spara], [0, 0.0095, L.tma], [0, 0.016], [0.02, 0.016], [0.022, 0.012], [0.05, 0.012], [0.052, 0.017], [0.062, 0.017], [0.064, 0.013], [0.09, 0.013], [0.092, 0.018], [0.13, 0.020]], 14, L.kov)
  if (S.u < 2) S.zrcadlo(() => { for (let i = 0; i < 4; i++) S.kvadr([0.035, -0.012, -0.44 + i * 0.03], [0.008, 0.03, 0.008], L.trup2, { zuz: 0.6 }) })
  const zb = S.u > 1 ? [] : S.u ? [-0.28, -0.14, 0.0, 0.14] : [...Array(10).keys()].map(i => -0.30 + i * 0.052)
  zb.forEach((z, i) => t.zebro(z, i % 2 ? 0.010 : 0.016, i % 2 ? 0.007 : 0.012, i % 2 ? L.kov : L.trup2, { zkos: 0.35 }))
  for (const y of [0.004, -0.008]) for (const s of [1, -1]) potrubi(S, [[s * 0.044, y, -0.35], [s * 0.060, y, -0.05], [s * 0.060, y, 0.17], [s * 0.05, y, 0.33]], 0.0046)
  const vr = patra(S, -0.030, 0.044, 0.10, [[0.062, 0.16, 0.022], [0.046, 0.11, 0.024], [0.054, 0.07, 0.008, -0.01, 1], [0.034, 0.06, 0.030], [0.056, 0.04, 0.012, -0.004], [0.022, 0.026, 0.018]])
  if (S.u < 2) { S.antena([-0.03, vr, 0.10], 0.06, { t: 0.003, ramena: [0.3, 0.5, 0.7] }); S.antena([-0.044, vr - 0.018, 0.1], 0.04); S.talir([-0.03, 0.15, 0.135], 0.013, [0.3, 3.3, 0]); S.pasOken([-0.058, vr - 0.024, 0.0755], [-0.002, vr - 0.024, 0.0755], 0.007, 1, { n: [0, 0, -1], dolu: 1 }); S.prihrada([0.034, 0.05, -0.02], [0.034, 0.05, 0.20], 0.012, L.kov); S.prihrada([0.034, 0.05, 0.02], [0.034, 0.115, 0.05], 0.010, L.kov); S.antena([0.034, 0.115, 0.05], 0.03) }
  nadrz(S, [0.034, 0.062, 0.07], 0.018, 0.09)
  // křídlo chladičů jen vpravo
  if (S.u < 3) { S.kvadr([0.075, 0.012, 0.20], [0.05, 0.014, 0.05], L.trup2, { dno: true }); chladic(S, mat4([0.098, 0.012, 0.20], [0, 0, -1.35]), 0.10, 0.13, 0.024, 14) } else S.kvadr([0.108, 0.012, 0.20], [0.03, 0.10, 0.13], L.trup2)
  S.vez([0, 0.046, -0.265], 0.023, { hl: 2, hrube: 1, m: 1, kal: 0.17 }); S.vez([0, 0.049, -0.165], 0.023, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([0.012, 0.050, -0.065], 0.021, { hl: 2, hrube: 1, kal: 0.17 }); S.vez([0.0, 0.045, 0.275], 0.018, { hl: 2, hrube: 1, oto: Math.PI })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, 0.052, -0.06], 0.021, { hl: 2, hrube: 1 }); S.vez([0, 0.052, 0.07], 0.021, { hl: 2, hrube: 1 }) })
  if (!S.u) for (const s of [1, -1]) for (let i = 0; i < (s > 0 ? 6 : 8); i++) S.v(mat4([s * 0.057, 0.022, -0.274 + i * 0.052], [0, 0, -s * Math.PI / 2]), () => S.kasemat(0.0082))
  if (S.u < 2) S.zrcadlo(() => { prichytky(S, t, -0.27, 0.30, 0, 6, 0.75, 0.0065); prichytky(S, t, -0.27, 0.30, 4, 6, 0.5, 0.0065) })
  paluba(S, t, 0.2, 0.25, 0.07, 14, 0.01); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.v(mat4([0, 0.052, 0.2]), () => S.technika(0.06, 0.16, 30, 0.014)))
  const e = new Trup(S, [E6(0.315, 0.062, 0.054, 0.056, { d: 0.86 }), E6(0.34, 0.072, 0.060, 0.062, { d: 0.86, u: 1 }), E6(0.42, 0.070, 0.058, 0.060, { d: 0.86 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [[0.315, 0.34, [0, 1, -1]]]) }); e.postav()
  for (const [x, y, r] of S.u > 2 ? [[0, 0, 0.045]] : [[-0.034, 0.018, 0.0285], [0.034, 0.018, 0.0285], [0.0, -0.034, 0.0245], [-0.048, -0.034, 0.015], [0.048, -0.034, 0.015]]) S.tryska([x, y, 0.415], r, { d: 2.4, stran: 20, lamel: 8 })
}

/** Fregata: sud v kleci z obručí, tupá příď, protiletadlová věž mimo osu. */
export function cadiz(S) {
  const L = S.L
  const O = (z, w, h, u) => ({ z, u, p: [[w * 0.42, h], [w * 0.9, h * 0.55], [w, h * 0.05], [w * 0.92, -h * 0.5], [w * 0.45, -h]] })
  const t = new Trup(S, [O(-0.38, 0.080, 0.080), O(-0.34, 0.100, 0.100, 1), O(0.0, 0.112, 0.112, 3), O(0.26, 0.106, 0.106), O(0.34, 0.082, 0.082)], { body: { 2: [0, 1, 3, 4], 3: [0, 2, 4] }, nesymetricky: true, styl: (j, i) => ({ plat: 0.044, pomer: 1.2, zdvih: 0.004, krupky: 0.10, zebra: 0.06, okna: j === 1 ? 0.3 : 0, l: j > 2 ? L.trup2 : L.trup }) }); t.postav()
  // kladivo přídě
  const c = new Trup(S, [E6(-0.5, 0.110, 0.070, 0.080, { d: 0.8 }), E6(-0.46, 0.140, 0.092, 0.100, { d: 0.8 }), E6(-0.425, 0.142, 0.094, 0.102, { d: 0.8, u: 1 }), E6(-0.36, 0.128, 0.090, 0.098, { d: 0.8 })], { body: { 2: [0, 1, 4, 5], 3: [0, 5] }, nesymetricky: true, styl: stylE(S, [[-0.46, -0.425]], { plat: 0.042 }) }); c.postav()
  if (S.u < 2) for (const [x, y, r] of [[-0.05, 0.02, 0.026], [0.035, 0.026, 0.020], [0.05, -0.034, 0.026], [-0.03, -0.042, 0.018]]) S.otocne([x, y, -0.512], S.u ? [[0.004, 0, L.spara], [0, r], [0.02, r]] : [[0.02, 0, L.spara], [0.02, r * 0.7, L.spara], [0, r * 0.78, L.tma], [0, r], [0.012, r * 1.08], [0.02, r * 1.08]], 14, L.kov)
  // klec: obruče a podélníky
  const zb = S.u > 1 ? (S.u > 2 ? [] : [-0.18, 0.02, 0.22]) : S.u ? [-0.24, -0.10, 0.04, 0.18] : [-0.27, -0.18, -0.09, 0.0, 0.09, 0.18, 0.27]
  zb.forEach((z, i) => t.zebro(z, S.u > 1 ? 0.03 : 0.022, 0.042, i % 2 ? L.trup2 : L.trup, { zkos: 0.25 }))
  if (S.u < 2) for (const [x, y] of [[0.150, 0.005], [-0.150, 0.005], [0.138, -0.076], [-0.138, -0.076], [0.136, 0.084], [-0.136, 0.084]]) S.nosnik([x, y, -0.37], [x, y, 0.33], S.u ? 0.02 : 0.012, L.kov, { hran: S.u ? 3 : 6 })
  if (!S.u) for (const s of [1, -1]) potrubi(S, [[s * 0.114, 0.03, -0.35], [s * 0.120, 0.03, 0], [s * 0.114, 0.03, 0.26]], 0.010)
  const vr = patra(S, -0.040, 0.108, 0.10, [[0.10, 0.24, 0.036], [0.078, 0.15, 0.040, 0.01], [0.096, 0.10, 0.014, -0.01, 1], [0.05, 0.07, 0.036]], { plat: 0.034 })
  if (S.u < 2) { S.antena([-0.05, vr, 0.11], 0.10, { t: 0.0045, ramena: [0.4, 0.6, 0.8] }); S.antena([-0.02, vr, 0.12], 0.06); S.talir([0.0, vr - 0.02, 0.19], 0.030, [0.6, -0.5, 0]) }
  // protiletadlové čtyřčata
  const FL = { hl: 4, dl: 1.5, kal: 0.10, hrube: 1 }
  S.vez([0.02, 0.092, -0.40], 0.030, { ...FL, m: 1 }); S.vez([0.028, 0.114, -0.225], 0.030, FL); S.vez([-0.03, 0.114, -0.135], 0.030, FL); S.vez([0.050, 0.110, 0.05], 0.028, FL); S.vez([0.04, 0.108, 0.225], 0.030, { ...FL, oto: Math.PI })
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0.0, 0.112, -0.22], 0.030, FL); S.vez([0.0, 0.112, -0.045], 0.030, FL); S.vez([0.0, 0.110, 0.135], 0.030, FL) })
  if (!S.u) for (const s of [1, -1]) for (const z of [-0.225, -0.045, 0.135]) S.v(mat4([s * 0.114, 0.0, z], [0, 0, -s * Math.PI / 2]), () => { S.kvadr([0, 0.006, 0], [0.045, 0.014, 0.045], L.trup2, { sraz: 0.12 }); S.vezicka([0, 0.012, 0], 0.017) })
  S.kvadr([0.085, -0.02, 0.33], [0.10, 0.09, 0.14], L.trup2, { dno: true, zuz: 0.85 }); if (!S.u) S.v(mat4([0.085, 0.025, 0.33]), () => S.technika(0.07, 0.11, 14, 0.014))
  S.tryska([-0.034, 0.0, 0.33], 0.066, { d: 2.0, stran: 22, lamel: 10 }); S.tryska([0.088, -0.02, 0.40], 0.034, { d: 2.0, stran: 16, lamel: 8 })
}

/** Torpédovec: tenká páteř a na ní obří revolverový buben. */
export function sevilla(S) {
  const L = S.L
  const t = new Trup(S, [E6(-0.30, 0.040, 0.036, 0.040), E6(-0.05, 0.052, 0.044, 0.050, { u: 3 }), E6(0.20, 0.060, 0.050, 0.056), E6(0.24, 0.066, 0.056, 0.062, { u: 1 }), E6(0.40, 0.066, 0.056, 0.062)], { body: BODY6, nesymetricky: true, styl: stylE(S, [[0.20, 0.24]], { plat: 0.040 }) }); t.postav()
  const zb = S.u ? S.u > 1 ? [] : [0.0, 0.12] : [-0.02, 0.05, 0.12, 0.19]; zb.forEach((z, i) => t.zebro(z, 0.016, 0.012, i % 2 ? L.kov : L.trup2))
  // buben: osm komor kolem osy, mimo střed
  const cx = 0.012, cy = 0.088, R = 0.122, n = S.u ? 6 : 8
  S.v(mat4([cx, cy, 0]), () => {
    if (S.u > 1) return S.otocne([0, 0, -0.46], [[0, 0, L.tma], [0, R * 0.95], [0.10, R], [0.12, R, { ...L.znak }], [0.16, R], [0.44, R * 0.95], [0.44, 0]].filter((_, i) => S.u < 3 || ![2, 3, 4].includes(i)), 18, L.trup, { nejmin: S.u > 2 ? 5 : 8, hrany: true })
    S.otocne([0, 0, -0.46], [[0, 0, L.trup2], [0, 0.036, L.tma], [0.02, 0.046, L.trup2], [0.44, 0.046]], 16, L.trup2)
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, r = S.u ? 0.044 : 0.0345, x = Math.cos(a) * 0.082, y = Math.sin(a) * 0.082
      if (S.u) { S.otocne([x, y, -0.5], [[0.006, 0, L.spara], [0, r * 0.7, L.spara], [0, r, L.trup], [0.44, r, L.trup], [0.46, 0, L.trup2]], 14, L.trup); continue }
      S.otocne([x, y, -0.5], [[0.075, 0, L.svetlo], [0.09, r * 0.16, L.tma], [0.13, r * 0.6, L.spara], [0.02, r * 0.76, L.spara], [0, r * 0.8, L.kov], [0, r], [0.018, r * 1.08], [0.032, r * 1.08], [0.036, r * 0.98, L.trup], [0.10, r * 0.98, { ...L.znak }], [0.125, r * 0.98, L.trup], [0.30, r * 0.98, L.trup2], [0.44, r * 0.92, L.kov], [0.455, r * 0.5, L.kov], [0.46, 0]], 14, L.kov)
      for (const z of [0.2, 0.34]) S.v(mat4([x, y, -0.5 + z]).multiply(new T.Matrix4().makeRotationZ(a - Math.PI / 2)), () => S.kvadr([0, r * 1.03, 0], [r * 0.7, r * 0.14, 0.05], L.trup2, { sraz: 0.1 }))
    }
    for (const z of S.u ? [-0.30, -0.06] : [-0.355, -0.21, -0.06]) S.otocne([0, 0, z], [[0, R * 0.9], [0.002, R * 1.0], [0.018, R * 1.0], [0.02, R * 0.9]], S.u ? 16 : 32, L.kov, { hrany: true })
  })
  if (S.u < 3) for (const z of [-0.22, -0.06]) S.kvadr([cx * 0.5, 0.05, z], [0.075, 0.05, 0.05], L.trup2, { zuz: 0.8 })
  if (S.u < 2) { S.prihrada([-0.085, 0.02, -0.05], [-0.05, 0.02, 0.20], 0.022, L.kov); S.prihrada([0.10, 0.03, -0.05], [0.055, 0.02, 0.20], 0.022, L.kov); potrubi(S, [[0.045, 0.16, -0.05], [0.045, 0.13, 0.05], [0.03, 0.06, 0.14]], 0.011); potrubi(S, [[-0.03, 0.17, -0.05], [-0.03, 0.12, 0.06], [-0.03, 0.06, 0.13]], 0.011) }
  const vr = patra(S, -0.024, 0.050, 0.265, [[0.075, 0.15, 0.030], [0.058, 0.10, 0.032], [0.070, 0.06, 0.011, -0.01, 1], [0.036, 0.045, 0.024]], { plat: 0.028 })
  if (S.u < 2) { S.antena([-0.024, vr, 0.27], 0.09, { t: 0.0042, ramena: [0.4, 0.6, 0.8] }); S.antena([-0.04, vr - 0.02, 0.28], 0.05); S.talir([0.036, 0.09, 0.30], 0.022, [0.5, -2.4, 0]); S.zrcadlo(() => { prichytky(S, t, 0.0, 0.36, 4, 4, 0.5, 0.011) }) }
  if (!S.u) { S.v(mat4([0.03, 0.056, 0.35]), () => S.technika(0.05, 0.08, 12, 0.014)); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.v(mat4([0, 0.052, 0.08]), () => S.technika(0.07, 0.4, 44, 0.016))) }
  S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => S.vez([0, 0.046, -0.18], 0.024, { hl: 2, hrube: 1, m: 1 }))
  zeber(S, [[-0.060, -0.02, 0.27], [-0.060, -0.02, 0.40], [-0.150, -0.075, 0.45], [-0.150, -0.075, 0.36]], 0.014, L.trup, 1, 0.045)
  S.kvadr([0.098, -0.012, 0.33], [0.075, 0.075, 0.16], L.trup2, { dno: true, zuz: 0.85 }); if (!S.u) S.v(mat4([0.098, 0.0255, 0.33]), () => S.technika(0.05, 0.12, 12, 0.014))
  S.tryska([-0.0, 0.0, 0.39], 0.052, { d: 2.1, stran: 20, lamel: 8 }); S.tryska([0.098, -0.012, 0.40], 0.031, { d: 2.4, stran: 16, lamel: 8 })
}

/** Stíhač: tupý trup s jedním tlustým křídlem vlevo a kanónovou gondolou vpravo. */
export function korzar(S) {
  const L = S.L
  const t = new Trup(S, [E6(-0.42, 0.040, 0.036, 0.044), E6(-0.34, 0.072, 0.056, 0.066, { u: 1 }), E6(-0.05, 0.086, 0.078, 0.076, { u: 3 }), E6(0.22, 0.090, 0.078, 0.076), E6(0.36, 0.078, 0.066, 0.066)], { body: BODY6, nesymetricky: true, styl: (j, i, z) => ({ plat: 0.065, pomer: 1.2, zdvih: 0.006, krupky: j === 2 ? 0.3 : 0.12, zebra: 0.08, l: j > 3 ? L.trup2 : L.trup }) }); t.postav()
  const k = latka([0.10, 0.06, 0.035], { k: 1 })
  S.v(mat4([-0.012, 0.055, -0.24]), () => { S.otocne([0, 0, 0], [[0, 0], [0.01, 0.030], [0.10, 0.044], [0.20, 0.040], [0.23, 0.02]], 9, k, { hrany: true }); if (!S.u) for (const z of [0.05, 0.12]) S.otocne([0, 0, z], [[0, 0.038], [0.001, 0.048], [0.012, 0.050], [0.013, 0.038]], 18, L.trup2, { hrany: true }) })
  if (S.u < 2) for (const z of S.u ? [0.1] : [0.04, 0.12, 0.20, 0.28]) t.zebro(z, 0.022, 0.014, L.trup2)
  // křídlo vlevo
  const kr = [[-0.080, 0.012, -0.10], [-0.33, 0.055, -0.16], [-0.36, 0.060, 0.17], [-0.080, 0.012, 0.28]]
  zeber(S, [kr[0], kr[3], kr[2], kr[1]], 0.038, L.trup, 1, 0.075)
  if (S.u < 3) { S.v(mat4([-0.355, 0.060, 0]), () => { S.kvadr([0, 0, 0.0], [0.050, 0.075, 0.42], L.trup2, { dno: true, sraz: 0.12, zuz: 0.9 }); if (S.u < 2) for (const y of [-0.016, 0.016]) S.otocne([0, y, -0.40], S.u ? [[0, 0], [0, 0.010], [0.2, 0.012]] : [[0.02, 0, L.spara], [0, 0.0055, L.spara], [0, 0.011], [0.05, 0.011], [0.052, 0.0075], [0.2, 0.009]], 8, L.kov) }) }
  if (!S.u) { S.v(mat4([-0.2, 0.052, 0.04], [0, 0, -0.17]), () => S.technika(0.16, 0.18, 14, 0.016)); for (const f of [0.14, 0.2, 0.26]) S.otocne([-f, 0.0 + f * 0.17 - 0.032, -0.10], [[0, 0], [0.03, 0.014], [0.2, 0.014], [0.22, 0]], 8, L.znak) }
  // kanón vpravo
  S.kvadr([0.115, -0.018, 0.02], [0.09, 0.045, 0.16], L.trup2, { dno: true })
  S.otocne([0.168, -0.02, -0.5], S.u > 1 ? [[0, 0], [0, 0.026], [0.28, 0.034], [0.72, 0.052], [0.72, 0]] : [[0.05, 0, L.motorStred], [0.03, 0.012, L.spara], [0, 0.018, L.tma], [0, 0.030], [0.04, 0.030], [0.044, 0.021], [0.13, 0.021], [0.134, 0.030], [0.15, 0.030], [0.154, 0.022], [0.24, 0.022], [0.25, 0.046, L.trup], [0.30, 0.054, L.trup], [0.33, 0.054, { ...L.znak }], [0.37, 0.054, L.trup], [0.62, 0.054, L.trup2], [0.70, 0.040, L.trup2], [0.74, 0]], 18, L.kov, { hrany: S.u > 1 })
  if (!S.u) { S.v(mat4([0.168, 0.034, 0.0]), () => S.technika(0.04, 0.2, 10, 0.016)); potrubi(S, [[0.08, 0.05, -0.1], [0.13, 0.03, -0.04], [0.15, 0.028, 0.10]], 0.012); potrubi(S, [[0.06, 0.07, 0.10], [0.12, 0.06, 0.13], [0.16, 0.03, 0.16]], 0.010) }
  // kormidlo mimo osu, trysky
  zeber(S, [[0.034, 0.070, 0.16], [0.034, 0.066, 0.36], [0.052, 0.185, 0.44], [0.052, 0.185, 0.33]], 0.020, L.trup, 1, 0.06)
  if (S.u < 2) { S.antena([-0.04, 0.078, 0.16], 0.08, { t: 0.004 }); S.v(mat4([0, 0, 0], [0, 0, Math.PI]), () => { S.vez([0, 0.076, -0.1], 0.030, { hl: 2, hrube: 1 }); if (!S.u) S.v(mat4([0, 0.076, 0.14]), () => S.technika(0.10, 0.28, 24, 0.02)) }) }
  S.tryska([-0.030, 0.006, 0.35], 0.058, { d: 1.9, stran: 18, lamel: 8 }); S.tryska([0.062, -0.020, 0.36], 0.034, { d: 1.9, stran: 14, lamel: 6 })
}

export { SPOL, H8, E6, BODY8, BODY6, stylH, stylE, blok, gondola, gondolaBok, naTrup, paluba, prichytky, zeber, patra, potrubi, nadrz, chladic }
