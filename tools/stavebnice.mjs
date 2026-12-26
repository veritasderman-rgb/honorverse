/**
 * Stavebnice lodí a stanic: trupy z řezů, plátování, věže, trysky, okna, zastínění.
 *
 * Osy jako ve hře: příď −z, nahoru +y. Každá plocha má vlastní vrcholy (ostré hrany).
 * Úroveň `u` 0–3 = LOD; stejný předpis se staví pokaždé znovu s menším množstvím detailu.
 */
import * as T from 'three'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

/** nádech barvy strany celého trupu na dálku */
const NADECH = [0, 0, 0.1, 0.22]
const V = (x, y, z) => new T.Vector3(x, y, z)
export const RAD = Math.PI / 180
export const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? V(s, s, s) : V(...s))
export const mich = (a, b, t) => a + (b - a) * t

/** materiál: c barva lineárně, s svit, m maska strany, k holý kov, t motor */
export const latka = (c, o = {}) => ({ c, s: 0, m: 0, k: 0, t: 0, ...o })

export class Stavba {
  constructor(u, paleta, seed = 1) {
    this.u = u; this.L = paleta; this.sm = seed
    this.P = []; this.N = []; this.C = []; this.D = []; this.I = []
    this.M = new T.Matrix4(); this.otoc = false
    this.dily = null
  }
  r() { this.sm = (this.sm * 16807) % 2147483647; return this.sm / 2147483647 }
  mezi(a, b) { return a + (b - a) * this.r() }
  sance(p) { return this.r() < p }

  /** Staví fn v posunutých osách. */
  v(m, fn) {
    const M = this.M, o = this.otoc
    this.M = M.clone().multiply(m); if (m.determinant() < 0) this.otoc = !o
    fn(); this.M = M; this.otoc = o
  }
  /** Postaví fn vpravo i zrcadlově vlevo (se stejnou náhodou). */
  zrcadlo(fn) {
    const s = this.sm; fn(1); const po = this.sm; this.sm = s
    this.v(new T.Matrix4().makeScale(-1, 1, 1), () => fn(-1)); this.sm = po
  }

  /** Vypuklý mnohoúhelník proti směru hodin při pohledu zvenku. norm = volitelné hladké normály. */
  plocha(body, l, ton = 1, norm = null) {
    const b = body.map(p => V(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]).applyMatrix4(this.M))
    let nn = norm && norm.map(p => V(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]).transformDirection(this.M))
    if (this.otoc) { b.reverse(); nn?.reverse() }
    const n = V(0, 0, 0)
    for (let i = 0; i < b.length; i++) { const p = b[i], q = b[(i + 1) % b.length]; n.x += (p.y - q.y) * (p.z + q.z); n.y += (p.z - q.z) * (p.x + q.x); n.z += (p.x - q.x) * (p.y + q.y) }
    const d = n.length(); if (d < 1e-10) return
    n.divideScalar(d)
    const z = this.P.length / 3, t = l.s > 0 ? 1 : ton
    b.forEach((p, i) => {
      const m = nn ? nn[i] : n
      this.P.push(p.x, p.y, p.z); this.N.push(m.x, m.y, m.z)
      this.C.push(l.c[0] * t, l.c[1] * t, l.c[2] * t, l.s); this.D.push(l.s > 0 ? 0 : Math.max(l.m, NADECH[this.u]), 1, l.k, l.t)
    })
    for (let i = 1; i < b.length - 1; i++) this.I.push(z, z + i, z + i + 1)
  }

  /** Hranol mezi dvěma obvody [x,y,z] (stejný směr, první vpředu −z / dole). vika: přední a zadní. */
  mezikruzi(a, b, l, ton = 1, o = {}) {
    const n = a.length
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.plocha([a[i], a[j], b[j], b[i]], l, ton * (o.stin ? o.stin(i) : 1)) }
    if (o.vikoA !== false) this.plocha([...a].reverse(), l, ton)
    if (o.vikoB !== false) this.plocha(b, l, ton)
  }

  /** Kvádr na středu p, rozměry r. o: zuz (vršek zúžený [x,z]), sraz (sražené hrany), dno */
  kvadr(p, r, l, o = {}) {
    const ton = o.ton ?? this.mezi(0.9, 1.1), [zx, zz] = typeof o.zuz === 'number' ? [o.zuz, o.zuz] : o.zuz ?? [1, 1]
    const [a, h, b] = [r[0] / 2, r[1] / 2, r[2] / 2], pz = o.posun ?? 0
    const ob = (fx, fz, y, k = 0, dz = 0) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [p[0] + x * (a * fx - k), p[1] + y, p[2] + z * (b * fz - k) + dz])
    const k = (o.sraz ?? 0) * Math.min(...r)
    if (k > 0 && this.u === 0) {
      const A = ob(1, 1, -h), B = ob(zx, zz, h - k, 0, pz), D = ob(zx, zz, h, k, pz)
      this.mezikruzi(A, B, l, ton, { vikoA: !!o.dno, vikoB: false }); this.mezikruzi(B, D, l, ton * 1.05, { vikoA: false })
    } else this.mezikruzi(ob(1, 1, -h), ob(zx, zz, h, 0, pz), l, ton, { vikoA: !!o.dno })
  }

  /** Rotační těleso podél osy z: profil [[z, r], …] zepředu dozadu; hladké normály po obvodu. */
  otocne(p, profil, stran, l, o = {}) {
    const n = Math.max(o.nejmin ?? 5, Math.round(stran / [1, 2, 2.6, 4][this.u])), sy = o.sy ?? 1, f = o.faze ?? 0.5
    const uh = [...Array(n + 1).keys()].map(i => (i + f) / n * Math.PI * 2)
    const bod = (z, r, a) => [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * sy, p[2] + z]
    for (let k = 0; k < profil.length - 1; k++) {
      const [z0, r0, l0] = profil[k], [z1, r1] = profil[k + 1], lk = l0 ?? l
      const d = Math.hypot(z1 - z0, r1 - r0) || 1, nz = -(r1 - r0) / d, nr = (z1 - z0) / d, ton = this.mezi(0.94, 1.06)
      for (let i = 0; i < n; i++) {
        const [a, b] = [uh[i], uh[i + 1]], q = [bod(z0, r0, b), bod(z0, r0, a), bod(z1, r1, a), bod(z1, r1, b)]
        const N = [b, a, a, b].map(x => [Math.cos(x) * nr, Math.sin(x) * nr, nz])
        if (r0 < 1e-6) this.plocha([q[0], q[2], q[3]].reverse(), lk, ton, o.hrany ? null : [N[0], N[2], N[3]].reverse())
        else if (r1 < 1e-6) this.plocha([q[0], q[1], q[2]].reverse(), lk, ton, o.hrany ? null : [N[0], N[1], N[2]].reverse())
        else this.plocha([...q].reverse(), lk, ton, o.hrany ? null : [...N].reverse())
      }
    }
  }

  /** Tenký nosník z bodu a do b. */
  nosnik(a, b, t, l, o = {}) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), n = o.hran ?? 4
    const x = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), w = x.clone().cross(d).normalize(), q = d.clone().cross(w)
    const ob = (p, t) => [...Array(n).keys()].map(i => { const a = (i + 0.5) / n * Math.PI * 2; return p.clone().addScaledVector(w, Math.cos(a) * t * 0.7).addScaledVector(q, Math.sin(a) * t * 0.7) })
    this.mezikruzi(ob(A, t), ob(B, o.t1 ?? t), l, o.ton ?? this.mezi(0.9, 1.1), { vikoA: !!o.viko })
  }

  /** Příhradový nosník z a do b (4 podélníky a šikmé vzpěry). */
  prihrada(a, b, s, l, o = {}) {
    if (this.u > 1) return this.nosnik(a, b, s * 0.9, l)
    const A = V(...a), B = V(...b), d = B.clone().sub(A), delka = d.length(); d.normalize()
    const x = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), w = x.clone().cross(d).normalize(), q = d.clone().cross(w), h = s / 2, t = o.t ?? s * 0.13
    const roh = (i, z) => A.clone().addScaledVector(d, z).addScaledVector(w, [h, h, -h, -h][i]).addScaledVector(q, [h, -h, -h, h][i]).toArray()
    for (let i = 0; i < 4; i++) this.nosnik(roh(i, 0), roh(i, delka), t, l)
    const n = Math.max(1, Math.round(delka / (s * (this.u ? (this.krokP ?? 1.6) * 2 : o.krok ?? this.krokP ?? 1.6))))
    for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, z0 = delka * k / n, z1 = delka * (k + 1) / n
      this.nosnik(roh(k % 2 ? i : j, z0), roh(k % 2 ? j : i, z1), t * 0.7, l, { hran: 3 })
      if (!this.u && (!(o.ridka ?? this.ridka) || k % 2)) this.nosnik(roh(i, z1), roh(j, z1), t * 0.7, l, { hran: 3 })
    }
  }

  /**
   * Opancéřovaná plocha a,b,c,d (proti směru hodin zvenku; a→b podél trupu, a→d napříč).
   * o: l látka, plat velikost plátu, zdvih, m maska, okna (hustota), krupky (podíl prohlubní s technikou), hladke
   */
  platy(a, b, c, d, o = {}) {
    const A = V(...a), B = V(...b), Cc = V(...c), Dd = V(...d), lz = o.m ? { ...(o.l ?? this.L.trup), m: o.m } : o.l ?? this.L.trup
    const P = (u, v) => A.clone().multiplyScalar((1 - u) * (1 - v)).addScaledVector(B, u * (1 - v)).addScaledVector(Cc, u * v).addScaledVector(Dd, (1 - u) * v)
    const su = Math.max(A.distanceTo(B), Dd.distanceTo(Cc)), sv = Math.max(A.distanceTo(Dd), B.distanceTo(Cc))
    if (su < 1e-5 || sv < 1e-5) return
    const n = P(1, 0.5).sub(P(0, 0.5)).cross(P(0.5, 1).sub(P(0.5, 0))).normalize()
    if (this.u >= 2 || o.hladke) return this.plocha([A, B, Cc, Dd], lz, o.ton ?? 1)
    const u1 = this.u === 1, cil = (o.plat ?? 0.04) * (u1 ? 2.7 : 1), pom = o.pomer ?? 1.7, zd = o.zdvih ?? 0.0022
    if (!u1) { const z = -(o.hloubka ?? 0.0055), e = 0.0; this.plocha([P(e, e), P(1 - e, e), P(1 - e, 1 - e), P(e, 1 - e)].map(p => p.addScaledVector(n, z)), lz, 0.5) }
    const zona = (o.ton ?? 1) * (this.sance(0.25) ? this.mezi(0.78, 0.9) : this.mezi(0.95, 1.04))
    const list = (u0, v0, u1_, v1_) => {
      const l = this.zaplaty && !o.m && this.sance(this.zaplaty.p) ? this.zaplaty.l[(this.r() * this.zaplaty.l.length) | 0] : lz      // vyměněné pláty
      const w = (u1_ - u0) * su, h = (v1_ - v0) * sv, B4 = (x0, y0, x1, y1, z) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P(x, y).addScaledVector(n, z))
      let ton = zona * this.mezi(0.95, 1.05); if (this.sance(0.07)) ton *= 0.8; else if (this.sance(0.05)) ton *= 1.1
      if (u1) return this.plocha(B4(u0, v0, u1_, v1_, 0), l, ton)
      const mala = Math.min(w, h), druh = this.r(), bok = (D, H, lp, t) => { for (let i = 0; i < 4; i++) this.plocha([D[i], D[(i + 1) % 4], H[(i + 1) % 4], H[i]], lp, t) }
      if (druh < (o.krupky ?? 0.05) && mala > 0.008) {      // prohlubeň s technikou: rámeček a v něm zařízení
        const D = B4(u0, v0, u1_, v1_, 0), H = B4(mich(u0, u1_, 0.06), mich(v0, v1_, 0.06), mich(u0, u1_, 0.94), mich(v0, v1_, 0.94), -zd * 1.6), nap = P(0.5, 0.6).sub(P(0.5, 0.5)).normalize()
        bok(D, H, this.L.trup2, 0.8); this.plocha(H, this.L.trup2, 0.6)
        this.v(new T.Matrix4().makeBasis(nap, n, nap.clone().cross(n)).setPosition(P((u0 + u1_) / 2, (v0 + v1_) / 2).addScaledVector(n, -zd * 1.6)), () => this.technika(h * 0.8, w * 0.8, Math.min(9, 2 + w * h * 9000), zd * 2.4))
        return
      }
      if (druh < (o.krupky ?? 0.05) + (o.zebra ?? 0.04) && mala > 0.008) {     // mřížka
        const pr = Math.max(3, Math.min(9, Math.round(w / 0.0042))), G = B4(u0, v0, u1_, v1_, 0); this.plocha(G, this.L.tma)
        for (let i = 0; i < pr; i++) { const q0 = mich(u0, u1_, (i + 0.1) / pr), q1 = mich(u0, u1_, (i + 0.55) / pr), y0 = mich(v0, v1_, 0.06), y1 = mich(v0, v1_, 0.94), D = B4(q0, y0, q1, y1, 0), H = B4(q0, y0, q1, y1, zd); this.plocha(H, this.L.trup2); this.plocha([D[3], D[0], H[0], H[3]], this.L.trup2, 0.7); this.plocha([D[1], D[2], H[2], H[1]], this.L.trup2, 0.7) }
        return
      }
      const zvys = this.sance(o.zvys ?? 0.42), z = zvys ? zd * this.mezi(0.5, 1.5) : 0, k = Math.min(z * 0.7, mala * 0.12), x0 = u0, x1 = u1_, y0 = v0, y1 = v1_
      const H = B4(x0 + k / su, y0 + k / sv, x1 - k / su, y1 - k / sv, z)
      this.plocha(H, l, ton)
      if (zvys) bok(B4(x0, y0, x1, y1, 0), H, l, ton * 0.9)
      if (o.okna && w > 0.012 * (o.ok ?? 1) && h > 0.0075 * (o.ok ?? 1) && this.sance(o.okna * (this.oknaK ?? 1))) this.okna(B4(x0, y0, x1, y1, z + 0.00035), w, h, n, o)
      else if (w * h > 0.0002 && this.sance(o.poklop ?? 0.12)) {     // servisní poklop
        const q = this.mezi(0.2, 0.7), s = this.mezi(0.12, 0.3), t = this.mezi(0.25, 0.6), e = this.mezi(0.12, 0.4)
        const E = B4(mich(x0, x1, q), mich(y0, y1, e), mich(x0, x1, q + s), mich(y0, y1, e + t * 0.6), z), F = B4(mich(x0, x1, q + 0.015), mich(y0, y1, e + 0.03), mich(x0, x1, q + s - 0.015), mich(y0, y1, e + t * 0.6 - 0.03), z + 0.001)
        const lp = this.sance(0.3) ? { ...this.L.trup2, m: l.m } : l
        this.plocha(F, lp, ton * this.mezi(0.75, 1.15)); for (let i = 0; i < 4; i++) this.plocha([E[i], E[(i + 1) % 4], F[(i + 1) % 4], F[i]], lp, ton * 0.85)
      }
    }
    const del = (u0, v0, a1, b1, hl) => {
      const w = (a1 - u0) * su, h = (b1 - v0) * sv
      if (hl > 9 || ((w <= cil * pom || w < 0.008) && h <= cil) || (hl > 2 && w <= cil * pom * 1.5 && h <= cil * 1.4 && this.sance(0.22))) return list(u0, v0, a1, b1)
      const t = this.sance(0.5) ? 0.5 : this.mezi(0.34, 0.66)
      if (w / pom > h) { const m = mich(u0, a1, t); del(u0, v0, m, b1, hl + 1); del(m, v0, a1, b1, hl + 1) }
      else { const m = mich(v0, b1, t); del(u0, v0, a1, m, hl + 1); del(u0, m, a1, b1, hl + 1) }
    }
    del(0, 0, 1, 1, 0)
  }

  /** Řádky okének na čtyřúhelníku q (a→b vodorovně). */
  okna(q, w, h, n, o = {}) {
    const me = o.ok ?? 1, ro = (o.roztecO ?? 0.0036) * me, rr = (o.roztecR ?? 0.0052) * me, sl = Math.floor(w * 0.86 / ro), ra = Math.max(1, Math.min(o.radku ?? 3, Math.floor(h * 0.8 / rr)))
    const P = (u, v) => q[0].clone().multiplyScalar((1 - u) * (1 - v)).addScaledVector(q[1], u * (1 - v)).addScaledVector(q[2], u * v).addScaledVector(q[3], (1 - u) * v)
    const a = 0.0011 * me / w, b = 0.0008 * me / h
    for (let r = 0; r < ra; r++) {
      const v = 0.5 + (r - (ra - 1) / 2) * rr / h; let sviti = this.sance(0.6)
      for (let i = 0; i < sl; i++) {
        if (this.sance(0.25)) sviti = !sviti
        if (!sviti) continue
        const u = 0.5 + (i - (sl - 1) / 2) * ro / w
        this.plocha([P(u - a, v - b), P(u + a, v - b), P(u + a, v + b), P(u - a, v + b)], this.L.okna)
      }
    }
  }
  /** Pás oken mezi body a, b (délka), výškou `v` a normálou n; na dálku souvislý slabý proužek. */
  pasOken(a, b, vys, radku, o = {}) {
    const A = V(...a), B = V(...b), n = V(...o.n), w = A.distanceTo(B), hore = n.clone().cross(B.clone().sub(A)).normalize().multiplyScalar(o.dolu ? -1 : 1)
    const q = [A, B, B, A].map((p, i) => p.clone().addScaledVector(hore, (i < 2 ? -0.5 : 0.5) * vys).addScaledVector(n, 0.0006))
    if (this.u === 0) return this.okna(q, w, vys, n, { radku, ...o })
    if (this.u > 1) return
    const k = Math.max(2, Math.round(w / 0.03))
    for (let i = 0; i < k; i++) if (this.sance(0.6)) {
      const f = (s, z) => q[z ? 3 : 0].clone().lerp(q[z ? 2 : 1], s), z0 = (i + 0.15) / k, z1 = (i + 0.8) / k, st = p => p.clone().addScaledVector(n, 0.001)
      const [e, g, h2, j] = [f(z0, 0), f(z1, 0), f(z1, 1), f(z0, 1)], my = (p, r) => p.clone().lerp(r, 0.4)
      this.plocha([my(e, j), my(g, h2), my(h2, g), my(j, e)].map(st), this.L.oknaDalka)
    }
  }

  /** Technika rozházená po ploše (y nahoru): krabice, trubky, válce. w podél x, d podél z. */
  technika(w, d, pocet, v = 0.006, o = {}) {
    if (this.u > 1) return
    if (this.u === 1) { if (w * d < 0.0012 || o.jen0) return; pocet = Math.min(3, pocet * 0.12); v *= 1.1 }
    const S = this
    for (let i = 0; i < pocet; i++) {
      const a = Math.min(w, S.mezi(0.003, 0.016) * (S.u ? 2.4 : 1)), b = Math.min(d, S.mezi(0.004, 0.026) * (S.u ? 2.4 : 1)), h = v * S.mezi(0.35, 1), x = S.mezi(-0.5, 0.5) * (w - a), z = S.mezi(-0.5, 0.5) * (d - b), t = S.r()
      const l = t < 0.2 ? S.L.tma : t < 0.5 ? S.L.kov : o.l ?? S.L.trup2
      if (t > 0.84 && !S.u) S.v(mat4([x, 0, z], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -h], [[0, 0], [0, a * 0.42], [h, a * 0.5]], 6, l))
      else if (t > 0.7 && !S.u) { const dl = Math.min(d, S.mezi(0.02, 0.07)), zz = S.mezi(-0.5, 0.5) * (d - dl); S.nosnik([x, h * 0.5, zz - dl / 2], [x, h * 0.5, zz + dl / 2], 0.0022, S.L.kov, { hran: 5, viko: true }) }
      else S.kvadr([x, h / 2, z], [a, h, b], l, { zuz: S.sance(0.4) ? 0.8 : 1 })
    }
  }

  /** Dělová věž: y nahoru, hlavně k −z. r poloměr, hl počet hlavní. */
  vez(p, r, o = {}) {
    const S = this, hl = o.hl ?? 2, dl = (o.dl ?? 2.1) * r, L = S.L, m = o.m ?? 0
    S.v(mat4(p, [0, o.oto ?? 0, 0]), () => {
      if (S.u > 1) { if (r > 0.0175 && S.u < 3) { S.kvadr([0, r * 0.5, 0], [r * 1.6, r, r * 2], m ? { ...L.trup, m: 0.5 } : L.trup2, { zuz: 0.7 }); S.kvadr([0, r * 0.65, -r * 0.9 - dl / 2], [r * 0.75, r * 0.22, dl], L.kov, {}) } return }
      S.v(mat4([0, 0, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -r * 0.26], S.u ? [[0, 0], [0, r], [r * 0.3, r * 1.08]] : [[0, 0], [0, r * 0.9], [r * 0.05, r * 0.96], [r * 0.13, r * 0.96], [r * 0.14, r * 1.12], [r * 0.3, r * 1.16]].slice(r < 0.0125 ? 4 : 0), r < 0.0125 ? 8 : 16, L.trup2))
      const hor = r * 0.86, y0 = r * 0.24, w = r * (o.sire ?? 0.74), hr = o.hrube
      // plášť věže: boční profil protažený do šířky
      const prof = hr ? [[-0.95, 0.12], [-0.95, 0.62], [-0.62, 0.86], [0.8, 0.86], [0.95, 0.5], [0.95, 0.12]] : [[-1.12, 0.1], [-0.98, 0.34], [-0.2, 0.78], [0.62, 0.86], [1.0, 0.56], [1.0, 0.1]]
      const zx = z => (hr ? 1 : z < 0 ? 1 - 0.34 * -z : 1), bod = (q, s) => [s * w * zx(q[0]) * (q[1] > 0.6 ? 0.76 : 1), y0 + q[1] * r * 0.9, q[0] * r]
      for (let i = 0; i < prof.length - 1; i++) S.plocha([bod(prof[i], 1), bod(prof[i], -1), bod(prof[i + 1], -1), bod(prof[i + 1], 1)], i === 2 && m ? { ...L.trup, m } : L.trup, S.mezi(0.92, 1.08))
      for (const s of [1, -1]) { const q = prof.map(x => bod(x, s)); S.plocha(s > 0 ? q : q.reverse(), L.trup, 0.95) }
      if (S.u > 1) return S.kvadr([0, y0 + r * 0.42, -r * 0.9 - dl / 2], [r * 0.7, r * 0.2, dl], L.kov, {})
      const rh = r * (o.kal ?? 0.12) * (S.u ? 1.25 : 1), y = y0 + r * 0.42
      for (let i = 0; i < hl; i++) {
        const x = (i - (hl - 1) / 2) * w * 1.7 / hl
        if (S.u) { S.nosnik([x, y, -r * 0.6], [x, y, -r * 0.9 - dl], rh * 1.3, L.kov, { t1: rh, hran: 4 }); continue }
        S.kvadr([x, y, -r * 0.98], [rh * 3.4, rh * 3.6, r * 0.5], L.tma, { dno: true })
        if (r < 0.0125) { S.otocne([x, y, -r * 0.9 - dl], [[0, 0, L.spara], [0, rh * 1.25], [dl * 0.16, rh * 1.25], [dl * 0.17, rh * 0.9], [dl, rh * 1.4]], 6, L.kov); continue }
        S.otocne([x, y, -r * 0.9 - dl], [[rh * 0.9, 0, L.spara], [0, rh * 0.62, L.spara], [0, rh * 1.25], [dl * 0.1, rh * 1.25], [dl * 0.12, rh * 0.85], [dl * 0.5, rh], [dl * 0.51, rh * 1.35], [dl, rh * 1.5]], 8, L.kov)
      }
      if (!S.u) {
        S.kvadr([w * 0.86, y0 + hor * 0.62, r * 0.45], [w * 0.4, r * 0.24, r * 0.42], L.trup2, { sraz: 0.15 }); S.kvadr([-w * 0.86, y0 + hor * 0.62, r * 0.45], [w * 0.4, r * 0.24, r * 0.42], L.trup2, { sraz: 0.15 })
        S.kvadr([w * 0.3, y0 + r * 0.82, r * 0.35], [r * 0.3, r * 0.16, r * 0.36], L.tma, { zuz: 0.7 }); S.nosnik([-w * 0.35, y0 + r * 0.7, r * 0.5], [-w * 0.35, y0 + r * 1.25, r * 0.5], r * 0.03, L.kov, { hran: 3 })
      }
    })
  }
  /** Kasemat na stěně (y ven): patka, kopule a hlaveň mířící ven. */
  kasemat(r) {
    const S = this, L = S.L
    S.kvadr([0, r * 0.35, 0], [r * 2.5, r * 0.9, r * 2.7], L.trup2, { sraz: 0.15, zuz: 0.9 })
    S.v(mat4([0, r * 0.8, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -r * 0.7], [[0, r * 0.45], [r * 0.3, r * 0.85], [r * 0.7, r]], 8, L.trup, { hrany: true }))
    S.nosnik([0, r * 1.3, -r * 0.3], [0, r * 3.4, -r * 0.55], r * 0.42, L.kov, { hran: 6, t1: r * 0.32 }); S.nosnik([0, r * 3.2, -r * 0.53], [0, r * 3.8, -r * 0.6], r * 0.5, L.kov, { hran: 6, viko: true })
  }
  /** Malá protiletadlová věžička. */
  vezicka(p, r, o = {}) {
    const S = this; if (S.u > 1) return
    S.v(mat4(p, [0, o.oto ?? 0, 0]), () => {
      if (S.u) return S.kvadr([0, r * 0.5, 0], [r * 1.6, r, r * 1.8], S.L.trup2, { zuz: 0.6 })
      S.v(mat4([0, 0, 0], [Math.PI / 2, 0, 0]), () => S.otocne([0, 0, -r * 1.05], [[0, 0], [0, r * 0.55], [r * 0.4, r * 0.86], [r * 1.05, r]], 7, S.L.trup2))
      for (const x of [-0.36, 0.36]) S.nosnik([x * r, r * 0.62, -r * 0.3], [x * r, r * 0.95, -r * 1.9], r * 0.17, S.L.kov, { hran: 4, viko: true })
    })
  }

  /** Tryska vystupující na záď (+z). r poloměr ústí. */
  tryska(p, r, o = {}) {
    const S = this, L = S.L, d = (o.d ?? 1.5) * r, n = o.stran ?? 24, sy = o.sy ?? 1
    if (S.u > 2) return S.otocne([p[0], p[1], p[2] + 0.018], [[0, r, L.motor], [0.012, r * 0.85, L.motor], [0.012, 0]], 4, L.motor, { nejmin: 4, sy, faze: 0.5 })
    if (S.u > 1) return S.otocne([p[0], p[1], p[2] + d * 0.3], [[0, r], [d * 0.7, r, L.motor], [d * 0.7, 0, L.motor]], S.u > 2 ? 16 : 16, L.tma, { nejmin: S.u > 2 ? 4 : 6, sy })
    if (S.u) return S.otocne(p, [[0, r * 0.9], [d * 0.5, r * 1.02], [d, r], [d, r * 0.88, L.zhav], [d * 0.83, r * 0.74, L.motor], [d * 0.8, 0]], n * 0.8, L.kov, { nejmin: S.u > 1 ? 6 : 10, sy })
    S.otocne(p, [[0, r * 0.94], [d * 0.18, r * 1.1], [d * 0.24, r * 1.1], [d * 0.28, r * 0.98], [d * 0.5, r * 1.04], [d * 0.53, r * 1.12], [d * 0.6, r * 1.12], [d * 0.64, r * 1.03], [d, r], [d, r * 0.91, L.tma], [d * 0.95, r * 0.87, L.zhav], [d * 0.8, r * 0.76, L.motor], [d * 0.76, r * 0.42, L.motorStred], [d * 0.75, 0]], Math.min(n, 20), L.kov, { sy })
    const z = o.lamel ?? 12                        // lamely kolem ústí
    for (let i = 0; i < z; i++) { const a = (i + 0.5) / z * Math.PI * 2; S.v(mat4([p[0], p[1], p[2]]).multiply(new T.Matrix4().makeScale(1, sy, 1)).multiply(new T.Matrix4().makeRotationZ(a)), () => S.kvadr([0, r * 1.06, d * 0.8], [r * 0.2, r * 0.12, d * 0.36], L.tma, { zuz: [0.7, 0.8] })) }
  }

  antena(p, v, o = {}) {
    const S = this, L = S.L, t = o.t ?? 0.0016; if (S.u > 1) return
    S.v(mat4(p, o.r ?? [0, 0, 0]), () => {
      S.nosnik([0, 0, 0], [0, v, 0], t, L.kov, { t1: t * 0.35, hran: 3 })
      if (S.u) return
      for (const k of o.ramena ?? [0.55, 0.75]) S.nosnik([-v * 0.13 * (1.4 - k), v * k, 0], [v * 0.13 * (1.4 - k), v * k, 0], t * 0.5, L.kov, { hran: 3 })
      if (o.svetlo !== false) S.kvadr([0, v, 0], [t * 1.5, t * 1.5, t * 1.5], L.svetlo)
    })
  }
  /** Parabola mířící podle osy −z místních os. */
  talir(p, r, rot = [0, 0, 0]) {
    const S = this; if (S.u > 1) return
    S.v(mat4(p, rot), () => {
      S.otocne([0, 0, -r * 0.5], [[r * 0.36, 0], [r * 0.12, r * 0.6], [0 - r * 0.05, r], [0, r * 1.02], [r * 0.22, r * 0.6], [r * 0.5, r * 0.12]].map(([z, q], i) => [z, q, i < 3 ? S.L.trup2 : S.L.tma]), 16, S.L.trup2)
      if (!S.u) S.nosnik([0, 0, -r * 0.2], [0, 0, -r * 0.95], r * 0.05, S.L.kov, { hran: 3 })
    })
  }
}

/** Trup z řezů: [{ z, p: [[x, y], …] }] – pravá půlka obrysu shora dolů (y klesá), zepředu dozadu. */
export class Trup {
  constructor(S, rezy, o = {}) {
    this.S = S; this.o = o
    // na dálku méně bodů obrysu (body[u]) i řezů (rez.u = nejvyšší LOD, kde řez zůstane)
    const b = S.u >= 2 && (o.body?.[S.u] ?? o.body?.[2]), n = rezy.length
    this.rezy = rezy.filter((r, i) => !i || i === n - 1 || (r.u ?? 2) >= S.u).map(r => (b ? { ...r, p: b.map(i => r.p[i]) } : r))
    this.puv = b || null
  }
  profil(z) {
    const r = this.rezy; if (z <= r[0].z) return r[0].p
    for (let i = 0; i < r.length - 1; i++) if (z <= r[i + 1].z) { const t = (z - r[i].z) / (r[i + 1].z - r[i].z || 1); return r[i].p.map((q, j) => [mich(q[0], r[i + 1].p[j][0], t), mich(q[1], r[i + 1].p[j][1], t)]) }
    return r[r.length - 1].p
  }
  vrch(z) { return this.profil(z)[0][1] }
  dno(z) { const p = this.profil(z); return p[p.length - 1][1] }
  /** Matice na plášti: z podél, plocha j (mezi body j a j+1), t 0–1 napříč. y = ven. */
  misto(z, j, t = 0.5, ven = 0) {
    const p = this.profil(z), q = this.profil(z + 0.004), b = f => [mich(f[j][0], f[j + 1][0], t), mich(f[j][1], f[j + 1][1], t)]
    const A = V(...b(p), z), podel = V(...b(q), z + 0.004).sub(A).normalize(), nap = V(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1], 0).normalize()
    const n = podel.clone().cross(nap).normalize(); if (n.x * (nap.y) - n.y * nap.x > 0) n.negate()
    const x = n.clone().cross(podel).normalize()
    return new T.Matrix4().makeBasis(x, n, podel).setPosition(A.addScaledVector(n, ven))
  }
  /** styl(j, i, z) → volby plátování plochy j (−1 = střed paluby, n−1 = střed dna) v úseku i, nebo null = vynechat */
  postav(strany = [1, -1]) {
    const S = this.S, styl = this.o.styl ?? (() => ({})), r = this.rezy, n = r[0].p.length, st = (j, i, z) => styl(this.puv && j >= 0 ? this.puv[j] : j, i, z)
    const pul = () => {
      for (let i = 0; i < r.length - 1; i++) {
        const [a, b] = [r[i], r[i + 1]]; const pas = (p0, p1, q0, q1, j) => { const o = st(j, i, (a.z + b.z) / 2); if (o) S.platy([...q1, b.z], [...p1, a.z], [...p0, a.z], [...q0, b.z], o) }
        const f = a.p[0], g = b.p[0], k = a.p[n - 1], h = b.p[n - 1]
        if (f[0] > 1e-5 || g[0] > 1e-5) pas([0, f[1]], f, [0, g[1]], g, -1)
        for (let j = 0; j < n - 1; j++) pas(a.p[j], a.p[j + 1], b.p[j], b.p[j + 1], j)
        if (k[0] > 1e-5 || h[0] > 1e-5) pas(k, [0, k[1]], h, [0, h[1]], n - 1)
      }
      for (const [rez, zad] of [[r[0], 0], [r[r.length - 1], 1]]) for (let j = 0; j < n - 1; j++) {
        const o = st(j, zad ? 'zad' : 'pred', rez.z); if (!o) continue
        const [p, q, z] = [rez.p[j], rez.p[j + 1], rez.z]
        if (zad) S.platy([0, q[1], z], [q[0], q[1], z], [p[0], p[1], z], [0, p[1], z], o)
        else S.platy([q[0], q[1], z], [0, q[1], z], [0, p[1], z], [p[0], p[1], z], o)
      }
    }
    if (this.o.nesymetricky) { pul(); S.v(new T.Matrix4().makeScale(-1, 1, 1), pul) } else S.zrcadlo(pul)
  }
  /** Žebro obepínající trup v místě z: šířka w, výška ven. od, po = body obrysu. */
  zebro(z, w, ven, l, o = {}) {
    const S = this.S, p = this.profil(z), n = p.length, od = o.od ?? 0, po = o.po ?? n - 1
    const nor = j => { const a = p[Math.max(0, j - 1)], b = p[Math.min(n - 1, j + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l] }
    const body = []
    for (let j = od; j <= po; j++) { const m = nor(j); let q = [p[j][0] + m[0] * ven, p[j][1] + m[1] * ven]; if (j === 0) q = [p[0][0], p[0][1] + ven]; if (j === n - 1) q = [p[j][0], p[j][1] - ven]; body.push([p[j], q]) }
    if (od === 0 && p[0][0] > 1e-5) body.unshift([[0, p[0][1]], [0, p[0][1] + ven]])
    if (po === n - 1 && p[n - 1][0] > 1e-5) body.push([[0, p[n - 1][1]], [0, p[n - 1][1] - ven]])
    const z0 = z - w / 2, z1 = z + w / 2, zk = Math.min(ven, w) * (o.zkos ?? 0.3)
    const pul = () => {
      for (let i = 0; i < body.length - 1; i++) {
        const [a, A] = body[i], [b, B] = body[i + 1], t = S.mezi(0.92, 1.08)
        S.plocha([[...B, z1 - zk], [...B, z0 + zk], [...A, z0 + zk], [...A, z1 - zk]], l, t)
        S.plocha([[...a, z0], [...A, z0 + zk], [...B, z0 + zk], [...b, z0]], l, t * 0.96); S.plocha([[...a, z1], [...b, z1], [...B, z1 - zk], [...A, z1 - zk]], l, t * 0.9)
      }
      for (const [k, s] of [[0, od > 0], [body.length - 1, po < n - 1]]) if (s) { const [a, A] = body[k], q = [[...a, z0], [...a, z1], [...A, z1 - zk], [...A, z0 + zk]]; S.plocha(k ? q : q.reverse(), l) }
    }
    if (o.strana) S.v(new T.Matrix4().makeScale(o.strana, 1, 1), pul); else S.zrcadlo(pul)
  }
}

/** Je-li k dispozici gcc, počítá zastínění ao.c (řádově rychleji), jinak stejný výpočet níž v JS. */
const rychleAO = (() => { try { const v = join(tmpdir(), 'velkoadmiral-ao'); execFileSync('gcc', ['-O3', '-march=native', '-ffast-math', '-pthread', join(dirname(fileURLToPath(import.meta.url)), 'ao.c'), '-o', v, '-lm'], { stdio: 'pipe' }); return v } catch { return null } })()

/** ---------------------------------------------------------------- zastínění paprsky proti BVH */
function bvh(P, I) {
  const n = I.length / 3, tri = new Uint32Array(n).map((_, i) => i), stred = new Float32Array(n * 3), MN = new Float32Array(n * 3), MX = new Float32Array(n * 3)
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = P[I[t * 3] * 3 + k], b = P[I[t * 3 + 1] * 3 + k], c = P[I[t * 3 + 2] * 3 + k]; MN[t * 3 + k] = Math.min(a, b, c); MX[t * 3 + k] = Math.max(a, b, c); stred[t * 3 + k] = (a + b + c) / 3 }
  const box = [], uz = []          // uz: [levý|začátek, počet]
  const stav = (od, po) => {
    const i = uz.length / 2; uz.push(0, 0); const mn = [9, 9, 9], mx = [-9, -9, -9], cn = [9, 9, 9], cx = [-9, -9, -9]
    for (let q = od; q < po; q++) for (let k = 0; k < 3; k++) { const t = tri[q] * 3 + k; mn[k] = Math.min(mn[k], MN[t]); mx[k] = Math.max(mx[k], MX[t]); cn[k] = Math.min(cn[k], stred[t]); cx[k] = Math.max(cx[k], stred[t]) }
    box.push(...mn, ...mx)
    const osa = [0, 1, 2].reduce((a, k) => (cx[k] - cn[k] > cx[a] - cn[a] ? k : a), 0)
    if (po - od <= 4 || cx[osa] - cn[osa] < 1e-7) { uz[i * 2] = od; uz[i * 2 + 1] = po - od; return i }
    const m = (cn[osa] + cx[osa]) / 2; let a = od, b = po - 1
    while (a <= b) { if (stred[tri[a] * 3 + osa] < m) a++; else { const x = tri[a]; tri[a] = tri[b]; tri[b] = x; b-- } }
    if (a === od || a === po) a = (od + po) >> 1
    stav(od, a); uz[i * 2] = stav(a, po); uz[i * 2 + 1] = 0; return i
  }
  stav(0, n)
  const T9 = new Float32Array(n * 9); tri.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) T9[i * 9 + v * 3 + k] = P[I[t * 3 + v] * 3 + k] })
  const B = new Float32Array(box), U = new Int32Array(uz), zas = new Int32Array(96)
  /** Vzdálenost k nejbližší překážce do `max` (jen jestli a jak daleko). */
  return (ox, oy, oz, dx, dy, dz, max) => {
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let sp = 0, nej = max; zas[sp++] = 0
    while (sp) {
      const i = zas[--sp], b = i * 6
      const x0 = (B[b] - ox) * ix, x1 = (B[b + 3] - ox) * ix, y0 = (B[b + 1] - oy) * iy, y1 = (B[b + 4] - oy) * iy, z0 = (B[b + 2] - oz) * iz, z1 = (B[b + 5] - oz) * iz
      const a = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), c = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), nej)
      if (a > c) continue
      const m = U[i * 2 + 1]
      if (!m) { zas[sp++] = i + 1; zas[sp++] = U[i * 2]; continue }
      for (let q = U[i * 2] * 9, e = q + m * 9; q < e; q += 9) {
        const ax = T9[q], ay = T9[q + 1], az = T9[q + 2], e1x = T9[q + 3] - ax, e1y = T9[q + 4] - ay, e1z = T9[q + 5] - az, e2x = T9[q + 6] - ax, e2y = T9[q + 7] - ay, e2z = T9[q + 8] - az
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz
        if (det > -1e-14 && det < 1e-14) continue
        const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = f * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) continue
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue
        const t = f * (e2x * qx + e2y * qy + e2z * qz); if (t > 1e-5 && t < nej) nej = t
      }
    }
    return nej
  }
}

/** Rozdělí velké plochy, aby zastínění mělo kam padnout. */
export function rozdel(g, max) {
  const { P, N, C, D } = g, I = []
  const pul = (a, b) => { const i = P.length / 3; for (let k = 0; k < 3; k++) { P.push((P[a * 3 + k] + P[b * 3 + k]) / 2); N.push((N[a * 3 + k] + N[b * 3 + k]) / 2) } for (let k = 0; k < 4; k++) { C.push((C[a * 4 + k] + C[b * 4 + k]) / 2); D.push((D[a * 4 + k] + D[b * 4 + k]) / 2) } return i }
  const mapa = new Map(), stred = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let i = mapa.get(k); if (i === undefined) mapa.set(k, i = pul(a, b)); return i }
  const d = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])
  const jdi = (a, b, c) => { const x = d(a, b), y = d(b, c), z = d(c, a), m = Math.max(x, y, z); if (m <= max || C[a * 4 + 3] > 0) return I.push(a, b, c); if (m === x) { const s = stred(a, b); jdi(a, s, c); jdi(s, b, c) } else if (m === y) { const s = stred(b, c); jdi(a, b, s); jdi(a, s, c) } else { const s = stred(c, a); jdi(a, b, s); jdi(s, b, c) } }
  for (let t = 0; t < g.I.length; t += 3) jdi(g.I[t], g.I[t + 1], g.I[t + 2])
  g.I = I; return g
}

/** Zapíše zastínění do D.g. proti = tvar, který stíní (jinak sám sebe). */
export function zastin(g, { paprsku = 64, dosah = 0.16, proti = g, sila = 1 } = {}) {
  const { P, N, D } = g, n = P.length / 3, S = new Float32Array(n * 3), W = new Uint8Array(n)
  for (let t = 0; t < g.I.length; t += 3) { const v = [g.I[t], g.I[t + 1], g.I[t + 2]]; for (const a of v) { if (W[a] > 250) continue; for (let k = 0; k < 3; k++) S[a * 3 + k] += (P[v[0] * 3 + k] + P[v[1] * 3 + k] + P[v[2] * 3 + k]) / 3; W[a]++ } }
  if (rychleAO) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) S[i * 3 + k] = W[i] ? S[i * 3 + k] / W[i] : P[i * 3 + k]
    const h = Buffer.alloc(24);[n, g.I.length / 3, proti.P.length / 3, proti.I.length / 3, paprsku].forEach((x, i) => h.writeInt32LE(x, i * 4)); h.writeFloatLE(dosah, 20)
    const b = A => Buffer.from(A.buffer), o = execFileSync(rychleAO, { input: Buffer.concat([h, b(Float32Array.from(P)), b(Float32Array.from(N)), b(S), b(Float32Array.from(proti.P)), b(Int32Array.from(proti.I))]), maxBuffer: 1 << 28 })
    for (let i = 0; i < n; i++) D[i * 4 + 1] = Math.pow(o.readFloatLE(i * 4), sila)
    return g
  }
  const hit = bvh(proti.P, proti.I), sm = [...Array(paprsku).keys()].map(i => { const r = Math.sqrt((i + 0.5) / paprsku), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)] })
  for (let i = 0; i < n; i++) {
    if (!W[i]) continue
    const j = i * 3, nx = N[j], ny = N[j + 1], nz = N[j + 2], q = 0.06, e = 4e-4
    const ox = mich(P[j], S[j] / W[i], q) + nx * e, oy = mich(P[j + 1], S[j + 1] / W[i], q) + ny * e, oz = mich(P[j + 2], S[j + 2] / W[i], q) + nz * e
    let tx, ty, tz; if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx } else { tx = 0; ty = -nz; tz = ny } const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx
    const f = ((i * 0.618034) % 1) * 6.2832, cf = Math.cos(f), sf = Math.sin(f)
    let s = 0
    for (const [a0, b0, c] of sm) { const a = a0 * cf - b0 * sf, b = a0 * sf + b0 * cf, t = hit(ox, oy, oz, tx * a + bx * b + nx * c, ty * a + by * b + ny * c, tz * a + bz * b + nz * c, dosah); s += t >= dosah ? 1 : Math.pow(t / dosah, 0.6) * 0.75 }
    D[i * 4 + 1] = Math.pow(s / paprsku, sila)
  }
  return g
}

/** Vycentruje a zvětší na délku 1 (podél z). Vrátí použitý převod. */
export function normuj(g, prevod = null) {
  const mn = [9, 9, 9], mx = [-9, -9, -9]; g.P.forEach((x, i) => { const k = i % 3; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x })
  const t = prevod ?? { c: mn.map((m, k) => (m + mx[k]) / 2), m: 1 / (mx[2] - mn[2]) }
  for (let i = 0; i < g.P.length; i++) g.P[i] = (g.P[i] - t.c[i % 3]) * t.m
  return t
}
