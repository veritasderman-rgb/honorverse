/** Kamera mapy: krouží kolem bodu a plynule se přiblíží od celé soustavy až k jedné flotile. */
import * as T from 'three'

interface Pohled { cil: T.Vector3; vzdal: number; az: number; sklon: number }
const MIN = 26, MAX = 3200, MEZ = 1050
export class KameraMapy {
  sirka = 1; vyska = 1
  /** plocha, kterou zakrývá rozhraní, v px */
  okraje = { nahore: 52, dole: 180 }
  readonly chci: Pohled = { cil: new T.Vector3(), vzdal: 2000, az: 0.35, sklon: 0.62 }
  readonly je: Pohled = { cil: new T.Vector3(), vzdal: 2000, az: 0.35, sklon: 0.62 }
  /** drží se tohoto bodu, dokud hráč kamerou neposune */
  sleduj: (() => T.Vector3 | null) | null = null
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
  otoc(dx: number, dy: number) { this.tempo = 14; const k = 3.4 / Math.max(500, Math.min(this.sirka, this.vyska) * 1.1); this.chci.az -= dx * k; this.chci.sklon += dy * k; this.omez() }
  natoc(u: number) { this.tempo = 14; this.chci.az += u }
  posun(dx: number, dy: number) {
    this.tempo = 14; this.sleduj = null; const c = this.chci, m = (2 * c.vzdal * this.tg) / this.vyska, s = Math.max(0.3, Math.sin(c.sklon)); this.osy(c)
    c.cil.addScaledVector(this.r, -dx * m); c.cil.x -= (Math.sin(c.az) * dy * m) / s; c.cil.z -= (Math.cos(c.az) * dy * m) / s; this.omez()
  }
  /** Přiblíží k bodu obrazu. */
  pribliz(krat: number, x: number, y: number) {
    this.tempo = 11; const c = this.chci, n = T.MathUtils.clamp(c.vzdal * krat, MIN, MAX), f = n / c.vzdal; this.osy(c)
    if (!this.sleduj) { const nx = (x / this.sirka) * 2 - 1, ny = 1 - (y / this.vyska) * 2 - this.sy; P.copy(c.cil).addScaledVector(this.r, nx * this.tg * (this.sirka / this.vyska) * c.vzdal).addScaledVector(this.u, ny * this.tg * c.vzdal); c.cil.sub(P).multiplyScalar(f).add(P) }
    c.vzdal = n; this.omez()
  }
  /** Nejmenší záběr, do kterého se vejdou koule. */
  zaramuj(koule: { p: T.Vector3; r: number }[], az = this.chci.az, sklon = this.chci.sklon): Partial<Pohled> {
    if (!koule.length) return {}
    this.osy({ ...this.chci, az, sklon }); const { r, u, d } = this, ty = this.tg, tx = (ty * this.sirka) / this.vyska, vy = 1 - (this.okraje.nahore + this.okraje.dole + 24) / this.vyska, vx = 0.9
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z1 = -1e9, zs = 0
    for (const k of koule) { const x = k.p.dot(r), y = k.p.dot(u), z = k.p.dot(d); x0 = Math.min(x0, x - k.r); x1 = Math.max(x1, x + k.r); y0 = Math.min(y0, y - k.r); y1 = Math.max(y1, y + k.r); z1 = Math.max(z1, z); zs += z / koule.length }
    const cil = new T.Vector3().addScaledVector(r, (x0 + x1) / 2).addScaledVector(u, (y0 + y1) / 2).addScaledVector(d, zs)
    return { cil, az, sklon, vzdal: Math.max((x1 - x0) / 2 / tx / vx, (y1 - y0) / 2 / ty / Math.max(0.35, vy)) + (z1 - zs) * 0.7 }
  }
  /** px na jednotku scény ve vzdálenosti 1 */
  get meritko() { return this.vyska / (2 * this.tg) }
}
const P = new T.Vector3()
