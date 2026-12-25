/** Společné díly stanic (stanice.mjs, stanice2.mjs, majak.mjs): látky, opláštěné sloupy a budovy, zápis glb po sekcích. Svislá osa je y. */
import * as T from 'three'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zapisGlb } from './glb.mjs'
import { Stavba, latka, mat4, rozdel, zastin } from './stavebnice.mjs'

const ik = process.argv.indexOf('--kam'), VEN = ik > 0 ? process.argv[ik + 1] : join(dirname(fileURLToPath(import.meta.url)), '../public/modely')
export const L = {
  trup: latka([0.225, 0.23, 0.235]), trup2: latka([0.13, 0.135, 0.145]), tma: latka([0.06, 0.063, 0.07], { k: 0.35 }), kov: latka([0.15, 0.15, 0.155], { k: 1 }), spara: latka([0.022, 0.024, 0.028]),
  znak: latka([0.40, 0.40, 0.40], { m: 1 }), zluta: latka([0.42, 0.27, 0.05]), okna: latka([1, 0.74, 0.42], { s: 0.6 }), oknaDalka: latka([0.95, 0.68, 0.38], { s: 0.25 }), svetlo: latka([1, 0.09, 0.04], { s: 0.7 }), hala: latka([1, 0.86, 0.66], { s: 0.55 }),
  zhav: latka([0.55, 0.2, 0.07], { s: 0.4, t: 1 }), motor: latka([1, 0.52, 0.16], { s: 0.9, t: 1 }), motorStred: latka([1, 0.85, 0.6], { s: 1, t: 1 }), jadro: latka([0.45, 0.92, 1], { s: 1, t: 1 }), uzel: latka([0.4, 0.85, 1], { s: 0.55, m: 0 }),
}
export const PI2 = Math.PI * 2, bod = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
/** Otočení tak, aby místní +x mířilo pod úhlem a. */
export const kolem = (a, p = [0, 0, 0]) => new T.Matrix4().makeRotationY(-a).multiply(new T.Matrix4().makeTranslation(...p))

/** Opláštěné těleso kolem svislé osy: profil [[r, y, styl?], …] zdola nahoru. */
export function sloup(S, profil, n, o = {}) {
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
export function budova(S, p, r, o = {}) {
  const [a, h, b] = r.map(x => x / 2), z = o.zuz ?? 0.94, B = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [p[0] + i * a, p[1] - h, p[2] + j * b]), H = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [p[0] + i * a * z, p[1] + h, p[2] + j * b * z])
  const st = { zvys: 0.3, poklop: 0.06, plat: o.plat ?? S.platB ?? 0.03, ok: 0.7, zdvih: 0.0014, hloubka: 0.003, l: o.l, krupky: 0.05 }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; S.platy(B[i], B[j], H[j], H[i], { ...st, okna: o.okna ?? 0.6, radku: 3, m: o.m?.includes(i) ? 1 : 0 }) }
  S.platy(H[0], H[1], H[2], H[3], { ...st, krupky: 0.12 }); if (o.dno) S.platy(B[3], B[2], B[1], B[0], st)
}
export const svetylko = (S, p, v = 0.003, l = L.svetlo) => { if (!S.u) S.kvadr(p, [v, v, v], l) }

/** Malý nákladní stroj v doku (délka 1). */
export function naklad(S) {
  S.kvadr([0, 0, 0.02], [0.05, 0.05, 0.86], L.trup2, { dno: true }); S.kvadr([0, 0.02, -0.44], [0.13, 0.12, 0.12], L.trup, { dno: true, zuz: 0.8, sraz: 0.15 }); S.kvadr([0, 0, 0.42], [0.20, 0.15, 0.15], L.trup, { dno: true, sraz: 0.15 })
  for (const [x, y] of [[0.06, 0.03], [-0.06, 0.03], [0, -0.05]]) S.otocne([x, y, 0.48], [[0, 0.03], [0.06, 0.038], [0.06, 0.03, L.spara], [0.03, 0]], 10, L.kov)
  const b = [L.trup, L.zluta, L.trup2, L.znak, latka([0.25, 0.12, 0.07]), latka([0.10, 0.17, 0.2])]
  for (let i = 0; i < 6; i++) for (const [x, y] of [[0.07, 0.045], [-0.07, 0.045], [0.07, -0.045], [-0.07, -0.045]]) if (S.sance(0.9)) S.kvadr([x, y, -0.3 + i * 0.115], [0.082, 0.078, 0.104], b[(S.r() * 6) | 0], { dno: true })
}

/**
 * Postaví a zapíše model po uzlech. sekce = [[jméno, fn(S)], …]; o: norm 'xz' (vodorovný průměr 1) | 'vse' (největší rozměr 1), dosah zastínění, prumer do index.json, zrno.
 * Měřítko určí LOD0 a platí pro všechny úrovně, počátek zůstává.
 */
export async function zapisStanici(jmeno, SEKCE, o = {}) {
  let meritko = 0; const sekce = {}, lod = [0, 1], paleta = o.paleta ?? L
  for (const u of lod) {
    const dily = SEKCE.map(([j, fn], i) => { const S = new Stavba(u, paleta, (o.zrno ?? 991) + i * 37); fn(S); return [j, S] })
    if (!u) {
      const mn = [9, 9, 9], mx = [-9, -9, -9]
      for (const [, S] of dily) for (let i = 0; i < S.P.length; i += 3) { meritko = Math.max(meritko, Math.hypot(S.P[i], S.P[i + 2])); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], S.P[i + k]); mx[k] = Math.max(mx[k], S.P[i + k]) } }
      meritko = o.norm === 'vse' ? 1 / Math.max(...mn.map((m, k) => mx[k] - m)) : 0.5 / meritko
    }
    const vse = { P: [], I: [] }
    for (const [, S] of dily) { for (let i = 0; i < S.P.length; i++) S.P[i] *= meritko; rozdel(S, u ? 0.2 : 0.11); const z = vse.P.length / 3; for (const x of S.P) vse.P.push(x); for (const x of S.I) vse.I.push(x + z) }
    for (const [, S] of dily) zastin(S, { paprsku: process.argv.includes('--rychle') ? 16 : u ? 96 : 64, dosah: o.dosah ?? 0.11, proti: vse })
    const v = await zapisGlb(VEN, `${jmeno}-${u}`, dily); console.log(`${jmeno}-${u}: ${v.troj} tr ${v.kb.toFixed(0)} kB`, dily.map(([j, S]) => `${j} ${S.I.length / 3}`).join(', '))
    if (u) continue
    for (const [j, S] of dily) { const mn = [9, 9, 9], mx = [-9, -9, -9]; S.P.forEach((x, i) => { mn[i % 3] = Math.min(mn[i % 3], x); mx[i % 3] = Math.max(mx[i % 3], x) }); const z = x => Math.round(x * 1000) / 1000 || 0; sekce[j] = { poloha: mn.map((m, k) => z((m + mx[k]) / 2)), rozmer: mn.map((m, k) => z(mx[k] - m)) } }
  }
  const cesta = join(VEN, 'index.json'), index = existsSync(cesta) ? JSON.parse(readFileSync(cesta, 'utf8')) : {}
  index[jmeno] = { delka: 1, lod: lod.map(u => `${jmeno}-${u}.glb`), ...(o.prumer ? { prumer: typeof o.prumer === 'function' ? o.prumer(meritko) : o.prumer } : {}), sekce }
  writeFileSync(cesta, JSON.stringify(index, null, 1) + '\n')
  return sekce
}

/** Opancéřovaný šestistěn z osmi bodů: a = spodní obvod, b = horní obvod (oba proti směru hodin při pohledu shora +y… směr si opraví sám). st(i): volby stěny 0–3, 4 vršek, 5 spodek; null = vynechat */
export function hranol(S, a, b, st = () => ({})) {
  const V = p => new T.Vector3(...p), c = [...a, ...b].reduce((s, p) => s.add(V(p)), V([0, 0, 0])).divideScalar(8)
  const st0 = { zvys: 0.35, poklop: 0.1, plat: S.platB ?? 0.03, ok: 0.75, zdvih: 0.0018, hloubka: 0.003, krupky: 0.05 }
  const pl = (q, i) => { const o = st(i); if (!o) return; const [A, B, C] = q.map(V), n = B.clone().sub(A).cross(V(q[3]).sub(A)), s = q.reduce((x, p) => x.add(V(p)), V([0, 0, 0])).divideScalar(4).sub(c); void C; S.platy(...(n.dot(s) < 0 ? [q[3], q[2], q[1], q[0]] : q), { ...st0, ...o }) }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; pl([a[i], a[j], b[j], b[i]], i) }
  pl(b, 4); pl(a, 5)
}
/** Obdélník v rovině dané osami: střed p, poloviny u, v. */
export const obd = (p, u, v) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => p.map((x, k) => x + i * u[k] + j * v[k]))

/** Hranol nad vypuklým půdorysem [[x, z], …] mezi výškami y0 a y1; o: zuz vršku, st(i) volby stěny i, vrch, dno (volby nebo null). */
export function deska(S, pud, y0, y1, o = {}) {
  const n = pud.length, c = pud.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), z = o.zuz ?? 1
  let pl = 0; for (let i = 0; i < n; i++) { const a = pud[i], b = pud[(i + 1) % n]; pl += a[0] * b[1] - a[1] * b[0] } if (pl > 0) pud = [...pud].reverse()      // proti směru při pohledu shora
  const A = pud.map(p => [p[0], y0, p[1]]), B = pud.map(p => [c[0] + (p[0] - c[0]) * z, y1, c[1] + (p[1] - c[1]) * z])
  const st0 = { zvys: 0.3, poklop: 0.08, plat: o.plat ?? S.platB ?? 0.036, ok: 0.72, zdvih: 0.0015, hloubka: 0.003, krupky: 0.05 }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, s = o.st?.(i) ?? {}; if (s) S.platy(A[i], A[j], B[j], B[i], { ...st0, okna: 0.6, radku: 3, ...s }) }
  const vic = (q, st) => { for (let i = 1; i < n - 1; i += 2) { const p = i + 2 < n ? [q[0], q[i], q[i + 1], q[i + 2]] : [q[0], q[i], q[i + 1], q[0].map((x, k) => (x + q[i + 1][k]) / 2)]; S.platy(...p, { ...st0, krupky: 0.12, ...st }) } }
  if (o.vrch !== null) vic(B, o.vrch ?? {}); if (o.dno) vic([...A].reverse(), o.dno)
}
/** Půdorys: čtverec se sraženými rohy. */
export const osmi = (a, b, k) => [[a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k], [-a + k, -b], [a - k, -b], [a, -b + k]]
