import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { BDI, SPI, Telesa, TLUM, type Prekazka, type Prekazky } from '../src/scena/fyzika/telesa'
import { Tvar } from '../src/scena/fyzika/tvar'
import { chladne, teleso } from '../src/scena/fyzika/teplota'

const nic: Prekazky = { n: 0, K: new Float32Array(4), detail() {} }
const H = 1 / 30
const poloz = (e: Telesa, i: number, p: number[], v: number[], h: number[], w = [0, 0, 0]) => { e.poloz(i, 0, p[0], p[1], p[2], v[0], v[1], v[2], 0, 0, 0, 1, w[0], w[1], w[2], h[0], h[1], h[2], 0, 300); e.od[i] = -1 }
const hybnost = (e: Telesa, n: number) => { const p = [0, 0, 0], L = [0, 0, 0]; for (let i = 0; i < n; i++) { const m = 1 / e.M[i], P = e.P.subarray(i * 3, i * 3 + 3), V = e.V.subarray(i * 3, i * 3 + 3); for (let c = 0; c < 3; c++) { p[c] += m * V[c]; L[c] += e.L[i * 3 + c] + m * (P[(c + 1) % 3] * V[(c + 2) % 3] - P[(c + 2) % 3] * V[(c + 1) % 3]) } } return { p, L } }
/** Otočná energie ½ L·W. */
const energie = (e: Telesa, n: number) => { let E = 0; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) E += 0.5 * (e.V[i * 3 + c] ** 2 / e.M[i] + e.L[i * 3 + c] * e.W[i * 3 + c]) } return E }

describe('tuhá tělesa', () => {
  it('srážka mimo střed zachová hybnost, energie nepřibude a kusy se roztočí', () => {
    const e = new Telesa(2, 2); poloz(e, 0, [0, 0, 0], [0, 0, 0], [1, 1, 3]); poloz(e, 1, [-4, 0, 2.2], [9, 0, 0], [0.8, 0.8, 0.8])
    const a = hybnost(e, 2), Ea = energie(e, 2); let naraz = 0; e.onNaraz = () => { naraz++ }
    for (let k = 1; k < 25; k++) e.krok(H, k * H, nic)
    const b = hybnost(e, 2), u = Math.exp(-TLUM * 24 * H)
    expect(naraz).toBeGreaterThan(0)
    for (let c = 0; c < 3; c++) expect(b.p[c]).toBeCloseTo(a.p[c] * u, 2)
    expect(energie(e, 2)).toBeLessThan(Ea); expect(Math.abs(e.W[1])).toBeGreaterThan(0.2)
  })
  it('volné těleso drží moment hybnosti a kolem prostřední osy se převrací', () => {
    const e = new Telesa(1, 1); poloz(e, 0, [0, 0, 0], [0, 0, 0], [1, 0.4, 2], [2, 0.01, 0.01]); const L = [...e.L], E = energie(e, 1); let min = 1
    const v = new T.Vector3(), q = new T.Quaternion()
    for (let k = 1; k < 900; k++) { e.vzbud(0); e.krok(H, k * H, nic); q.fromArray(e.Q); min = Math.min(min, v.set(1, 0, 0).applyQuaternion(q).x) }
    for (let c = 0; c < 3; c++) expect(e.L[c]).toBeCloseTo(L[c], 3)
    expect(Math.abs(energie(e, 1) / E - 1)).toBeLessThan(0.08); expect(min).toBeLessThan(-0.5)
  })
  it('spící těleso doletí stejně daleko jako počítané po krocích', () => {
    const e = new Telesa(2, 1); e.tize = [0, -0.3, 0]; poloz(e, 0, [0, 0, 0], [5, 2, 0], [1, 1, 1]); poloz(e, 1, [0, 900, 0], [5, 2, 0], [1, 1, 1])
    expect([e.stav[0], e.stav[1]]).toEqual([BDI, SPI])
    for (let k = 1; k <= 150; k++) e.krok(H, k * H, nic)
    const a = new T.Vector3(), b = new T.Vector3(); e.poloha(0, 5, a); e.poloha(1, 5, b); expect(a.x).toBeCloseTo(b.x, 2); expect(a.y).toBeCloseTo(b.y - 900, 2)
  })
  it('odrazí se od skutečného tvaru trupu a mezerou v prstenci proletí', () => {
    const g = new T.TorusGeometry(0.4, 0.06, 10, 40), tvar = new Tvar(g.attributes.position.array, g.index!.array, 40)
    const p: Prekazky = { n: 1, K: new Float32Array([0, 0, 0, 25]), detail(_, v: Prekazka) { Object.assign(v, { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, im: 0, tvar, m: 50, druh: 3, index: 0 }) } }
    const e = new Telesa(2, 2); poloz(e, 0, [0, 0, 30], [0, 0, -20], [0.4, 0.4, 0.4]); poloz(e, 1, [20, 0, 30], [0, 0, -20], [0.4, 0.4, 0.4])
    for (let k = 1; k <= 90; k++) e.krok(H, k * H, p)
    const v = new T.Vector3(); e.poloha(0, 3, v); expect(v.z).toBeLessThan(-10); e.poloha(1, 3, v); expect(v.z).toBeGreaterThan(2)
  })
  it('návrat k otisku dá přesně stejný průběh', () => {
    const e = new Telesa(60, 60); let s = 5; const r = () => (s = (s * 48271) % 2147483647) / 2147483647 - 0.5
    for (let i = 0; i < 60; i++) poloz(e, i, [r() * 14, r() * 14, r() * 14], [r() * 20, r() * 20, r() * 20], [0.4 + Math.abs(r()), 0.5, 1.2], [r(), r(), r()])
    const o = e.otisk(0), beh = () => { e.vrat(o, 0); for (let i = 0; i < 60; i++) e.vzbud(i); for (let k = 1; k <= 60; k++) e.krok(H, k * H, nic); return [...e.P] }
    expect(beh()).toEqual(beh())
  })
})
describe('teplota', () => {
  it('chladnutí jde po částech stejně jako naráz a barva modrá s teplotou', () => {
    expect(chladne(chladne(3000, 2, 0.1), 3, 0.1)).toBeCloseTo(chladne(3000, 5, 0.1), 6)
    const a = teleso(1500, new T.Color()), b = teleso(9000, new T.Color()); expect(a.r).toBeGreaterThan(a.b * 20); expect(b.b).toBeGreaterThan(b.r)
  })
})
