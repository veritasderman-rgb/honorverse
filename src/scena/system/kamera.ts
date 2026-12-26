/** Kamera mapy: krouží kolem bodu a plynule se přiblíží od celé soustavy až k jedné flotile. */
import * as T from 'three'

interface Pohled { cil: T.Vector3; vzdal: number; az: number; sklon: number }
const MIN = 26, MAX = 4200, MEZ = 1400
export class KameraMapy {
  sirka = 1; vyska = 1
  /** plocha, kterou zakrývá rozhraní, v px */
  okraje = { nahore: 52, dole: 180 }
  readonly chci: Pohled = { cil: new T.Vector3(), vzdal: 2000, az: 0.35, sklon: 0.62 }
  readonly je: Pohled = { cil: new T.Vector3(), vzdal: 2000, az: 0.35, sklon: 0.62 }
  /** drží se tohoto bodu, dokud hráč kamerou neposune */
  sleduj: (() => T.Vector3 | null) | null = null
  /** hráč pohnul kamerou sám; do konce hodiny se nechá být */ hrac = false
  private tempo = 6; private posledni = new T.Vector3(); private d = new T.Vector3(); private r = new T.Vector3(); private u = new T.Vector3(); private m = new T.Matrix4(); private dole = 180
  constructor(readonly kam: T.PerspectiveCamera) {}
  private get tg() { return Math.tan((this.kam.fov * Math.PI) / 360) }
  /** svislý střed volné plochy v NDC */
  private get sy() { return (this.dole - this.okraje.nahore) / this.vyska }
  private osy(p: Pohled) { const c = Math.cos(p.sklon); this.d.set(Math.sin(p.az) * c, Math.sin(p.sklon), Math.cos(p.az) * c); this.r.set(Math.cos(p.az), 0, -Math.sin(p.az)); this.u.crossVectors(this.d, this.r) }
  snimek(dt: number) {
    const a = this.je, c = this.chci, q = 1 - Math.exp(-Math.min(dt, 0.1) * this.tempo)
    const s = this.sleduj?.(); if (s) { c.cil.add(P.copy(s).sub(this.posledni)); a.cil.add(P); this.posledni.copy(s) }
    a.cil.lerp(c.cil, q); a.vzdal *= Math.pow(c.vzdal / a.vzdal, q); a.az += (c.az - a.az) * q; a.sklon += (c.sklon - a.sklon) * q
    this.dole += (this.okraje.dole - this.dole) * q
    this.osy(a); const k = this.kam
    k.position.copy(a.cil).addScaledVector(this.d, a.vzdal).addScaledVector(this.u, -this.sy * a.vzdal * this.tg)
    k.up.set(0, 1, 0); k.quaternion.setFromRotationMatrix(this.m.makeBasis(this.r, this.u, this.d))
    k.near = Math.max(0.4, a.vzdal * 0.012); k.far = a.vzdal * 3 + 6000; k.aspect = this.sirka / this.vyska; k.updateProjectionMatrix(); k.updateMatrixWorld()
  }
  private omez() { const c = this.chci; c.sklon = T.MathUtils.clamp(c.sklon, 0.05, 1.5); c.vzdal = T.MathUtils.clamp(c.vzdal, MIN, MAX); c.cil.x = T.MathUtils.clamp(c.cil.x, -MEZ, MEZ); c.cil.z = T.MathUtils.clamp(c.cil.z, -MEZ, MEZ); c.cil.y = T.MathUtils.clamp(c.cil.y, -300, 300) }
  leti(p: Partial<Pohled>, hned = false, sleduj: (() => T.Vector3 | null) | null = null) {
    const c = this.chci; if (p.cil) c.cil.copy(p.cil); c.vzdal = p.vzdal ?? c.vzdal; c.az = p.az ?? c.az; c.sklon = p.sklon ?? c.sklon
    this.je.az += Math.round((c.az - this.je.az) / 6.28319) * 6.28319; this.omez(); this.tempo = 3
    this.sleduj = sleduj; const s = sleduj?.(); if (s) this.posledni.copy(s)
    if (hned) { this.je.cil.copy(c.cil); this.je.vzdal = c.vzdal; this.je.az = c.az; this.je.sklon = c.sklon; this.dole = this.okraje.dole }
  }
  otoc(dx: number, dy: number) { this.hrac = true; this.tempo = 14; const k = 3.4 / Math.max(500, Math.min(this.sirka, this.vyska) * 1.1); this.chci.az -= dx * k; this.chci.sklon += dy * k; this.omez() }
  natoc(u: number) { this.hrac = true; this.tempo = 14; this.chci.az += u }
  posun(dx: number, dy: number) {
    this.hrac = true; this.tempo = 14; this.sleduj = null; const c = this.chci, m = (2 * c.vzdal * this.tg) / this.vyska, s = Math.max(0.3, Math.sin(c.sklon)); this.osy(c)
    c.cil.addScaledVector(this.r, -dx * m); c.cil.x -= (Math.sin(c.az) * dy * m) / s; c.cil.z -= (Math.cos(c.az) * dy * m) / s; this.omez()
  }
  /** Přiblíží k bodu obrazu. */
  pribliz(krat: number, x: number, y: number) {
    this.hrac = true; this.tempo = 11; const c = this.chci, n = T.MathUtils.clamp(c.vzdal * krat, MIN, MAX), f = n / c.vzdal; this.osy(c)
    if (!this.sleduj) { const nx = (x / this.sirka) * 2 - 1, ny = 1 - (y / this.vyska) * 2 - this.sy; P.copy(c.cil).addScaledVector(this.r, nx * this.tg * (this.sirka / this.vyska) * c.vzdal).addScaledVector(this.u, ny * this.tg * c.vzdal); c.cil.sub(P).multiplyScalar(f).add(P) }
    c.vzdal = n; this.omez()
  }
  /** Za letu: posune střed jen o tolik, aby body zůstaly ve vnitřních 60 % volné plochy. Když se tam nevejdou naráz, couvne. První bod má přednost. */
  drz(body: T.Vector3[], vpravo: number) {
    const c = this.chci, h = this.vyska, w = this.sirka, ty = this.tg, tx = (ty * w) / h; this.osy(c); if (!body.length) return
    const sx = -vpravo / w, sy = (this.okraje.dole - this.okraje.nahore) / h, px = 0.6 * (1 - vpravo / w), py = 0.6 * (1 - (this.okraje.dole + this.okraje.nahore) / h)
    const meze = () => { let xl = 1e9, xh = -1e9, yl = 1e9, yh = -1e9; for (const b of body) { P.copy(b).sub(c.cil); const v = Math.max(20, c.vzdal - P.dot(this.d)), x = P.dot(this.r) / (tx * v), y = (P.dot(this.u) + sy * c.vzdal * ty) / (ty * v); xl = Math.min(xl, x); xh = Math.max(xh, x); yl = Math.min(yl, y); yh = Math.max(yh, y) } return [xl, xh, yl, yh] }
    let [xl, xh, yl, yh] = meze(); const siri = Math.max((xh - xl) / (2 * px), (yh - yl) / (2 * py))
    if (siri > 1) { c.vzdal *= Math.min(siri, 3); this.omez(); [xl, xh, yl, yh] = meze() }
    const o = (l: number, k: number, s: number, p: number) => (l < s - p ? l - (s - p) : k > s + p ? k - (s + p) : 0), dx = o(xl, xh, sx, px), dy = o(yl, yh, sy, py)
    if (!dx && !dy && siri <= 1) return
    this.tempo = 3; c.cil.addScaledVector(this.r, dx * tx * c.vzdal).addScaledVector(this.u, dy * ty * c.vzdal); this.omez()
  }
  /** Nejmenší vzdálenost, ze které se koule vejdou do volné plochy, a střed, který ji vyplní. */
  zaramuj(koule: { p: T.Vector3; r: number }[], az = this.chci.az, sklon = this.chci.sklon, karta?: { vpravo: number; dole: number }): Partial<Pohled> & { vzdal: number } {
    this.osy({ ...this.chci, az, sklon }); const { r, u, d } = this, ty = this.tg, tx = (ty * this.sirka) / this.vyska, h = this.vyska, w = this.sirka
    const bok = Math.min(90, w * 0.1), m = Math.min(1, h / 700), L = -1 + (2 * bok) / w, R = 1 - (2 * (bok + (karta?.vpravo ?? 0))) / w, D = -1 + (2 * (Math.max(this.okraje.dole, karta?.dole ?? 0) + 34 * m)) / h, H = 1 - (2 * (this.okraje.nahore + 40 * m)) / h
    const b = koule.map((k) => ({ x: k.p.dot(r), y: k.p.dot(u), z: k.p.dot(d), r: k.r })); if (!b.length) return { vzdal: this.chci.vzdal }
    const zkus = (c: number): [number, number] | null => {
      let xl = -1e9, xh = 1e9, yl = -1e9, yh = 1e9
      for (const q of b) { const v = c - q.z; if (v < q.r + 20) return null; xl = Math.max(xl, q.x + q.r - R * tx * v); xh = Math.min(xh, q.x - q.r - L * tx * v); yl = Math.max(yl, q.y + q.r - H * ty * v); yh = Math.min(yh, q.y - q.r - D * ty * v) }
      return xl <= xh && yl <= yh ? [(xl + xh) / 2, (yl + yh) / 2] : null
    }
    let a = Math.max(...b.map((q) => q.z + q.r)), c = a + 12000
    for (let i = 0; i < 36; i++) { const s = (a + c) / 2; if (zkus(s)) c = s; else a = s }
    const [cx, cy] = zkus(c) ?? [0, 0], zc = b.reduce((s, q) => s + q.z, 0) / b.length, vzdal = c - zc, sy = (this.okraje.dole - this.okraje.nahore) / h
    return { cil: new T.Vector3().addScaledVector(r, cx).addScaledVector(u, cy + sy * vzdal * ty).addScaledVector(d, zc), vzdal, az, sklon }
  }
  /** px na jednotku scény ve vzdálenosti 1 */
  get meritko() { return this.vyska / (2 * this.tg) }
}
const P = new T.Vector3()
