/** Orbitální kamera plánování: cíl, vzdálenost, azimut (0 = zezadu za hráčem) a sklon. Cíl leží uprostřed volné části obrazu. */
import * as T from 'three'

export interface Okraje { nahore: number; dole: number; bok: number }
/** fov: z boku a shora se kreslí úzkým objektivem, hladiny pak leží přesně nad sebou. */
export interface Pohled { cil: T.Vector3; vzdal: number; az: number; sklon: number; fov: number }
export const UZKY = 18
const MIN_SKLON = -0.6, MAX_SKLON = 1.555, MIN_SIRE = 45, MAX_SIRE = 2100, MEZ = 900

export class Rizeni {
  sirka = 1; vyska = 1
  okraje: Okraje = { nahore: 60, dole: 190, bok: 16 }
  readonly chci: Pohled = { cil: new T.Vector3(), vzdal: 1600, az: 0.3, sklon: 0.6, fov: 45 }
  readonly je: Pohled = { cil: new T.Vector3(), vzdal: 1600, az: 0.3, sklon: 0.6, fov: 45 }
  private tempo = 14
  private d = new T.Vector3(); private r = new T.Vector3(); private u = new T.Vector3()
  readonly zaklad: number
  constructor(readonly kamera: T.PerspectiveCamera) { this.zaklad = this.chci.fov = this.je.fov = kamera.fov }

  private get pomer() { return this.sirka / this.vyska }
  /** svislý střed volné plochy v NDC */
  private get sy() { return (this.okraje.dole - this.okraje.nahore) / this.vyska }
  private osy(az: number, sklon: number) {
    this.d.set(Math.sin(az) * Math.cos(sklon), Math.sin(sklon), Math.cos(az) * Math.cos(sklon))
    this.r.set(Math.cos(az), 0, -Math.sin(az))
    this.u.crossVectors(this.d, this.r)
  }
  aplikuj() {
    const p = this.je
    this.osy(p.az, p.sklon)
    const k = this.kamera
    if (Math.abs(k.fov - p.fov) > 1e-4) { k.fov = p.fov; k.updateProjectionMatrix() }
    k.position.copy(p.cil).addScaledVector(this.d, p.vzdal).addScaledVector(this.u, -this.sy * p.vzdal * tg(p.fov))
    k.up.set(0, 1, 0)
    k.quaternion.setFromRotationMatrix(MAT.makeBasis(this.r, this.u, this.d))
    k.updateMatrixWorld()
  }
  /** vrací true, dokud se kamera hýbe */
  snimek(dt: number): boolean {
    const a = this.je, c = this.chci, q = 1 - Math.exp(-Math.min(dt, 0.1) * this.tempo)
    const zbyva = a.cil.distanceTo(c.cil) / a.vzdal + Math.abs(a.vzdal - c.vzdal) / a.vzdal + Math.abs(a.az - c.az) + Math.abs(a.sklon - c.sklon) + Math.abs(a.fov - c.fov) * 0.02
    if (zbyva < 0.0004) { a.cil.copy(c.cil); a.vzdal = c.vzdal; a.az = c.az; a.sklon = c.sklon; a.fov = c.fov } else {
      // vzdálenost se vede přes výšku záběru, takže změna objektivu nehoupe obrazem
      const sire = a.vzdal * tg(a.fov) * Math.pow((c.vzdal * tg(c.fov)) / (a.vzdal * tg(a.fov)), q)
      a.fov += (c.fov - a.fov) * q; a.vzdal = sire / tg(a.fov)
      a.cil.lerp(c.cil, q); a.az += (c.az - a.az) * q; a.sklon += (c.sklon - a.sklon) * q
    }
    this.aplikuj()
    return zbyva >= 0.0004
  }
  private omez() {
    const c = this.chci
    c.sklon = T.MathUtils.clamp(c.sklon, MIN_SKLON, MAX_SKLON); c.vzdal = T.MathUtils.clamp(c.vzdal, MIN_SIRE / tg(c.fov), MAX_SIRE / tg(c.fov))
    c.cil.x = T.MathUtils.clamp(c.cil.x, -MEZ, MEZ); c.cil.z = T.MathUtils.clamp(c.cil.z, -MEZ, MEZ); c.cil.y = T.MathUtils.clamp(c.cil.y, -320, 320)
  }
  leti(p: Partial<Pohled>, hned = false) {
    const c = this.chci
    if (p.cil) c.cil.copy(p.cil)
    c.vzdal = p.vzdal ?? c.vzdal; c.sklon = p.sklon ?? c.sklon; c.fov = p.fov ?? c.fov
    if (p.az !== undefined) c.az = p.az
    // nejkratší cestou dokola
    this.je.az += Math.round((c.az - this.je.az) / (2 * Math.PI)) * 2 * Math.PI
    this.omez(); this.tempo = 4.2
    if (hned) { this.je.cil.copy(c.cil); this.je.vzdal = c.vzdal; this.je.az = c.az; this.je.sklon = c.sklon; this.je.fov = c.fov; this.aplikuj() }
  }
  /** pomalé dolétávání při sledování boje */
  klidne() { this.tempo = 1.1 }
  otoc(dx: number, dy: number) {
    this.tempo = 16
    const k = 3.6 / Math.max(500, Math.min(this.sirka, this.vyska) * 1.1)
    const c = this.chci
    c.az -= dx * k; c.sklon += dy * k
    if (c.fov !== this.zaklad && c.sklon > 0.14 && c.sklon < 1.4) { c.vzdal *= tg(c.fov) / tg(this.zaklad); c.fov = this.zaklad }
    this.omez()
  }
  natoc(uhel: number) { this.tempo = 16; this.chci.az += uhel }
  /** Posun po rovině: bod pod prstem zůstane zhruba pod prstem. */
  posun(dx: number, dy: number) {
    this.tempo = 16
    const c = this.chci, m = (2 * c.vzdal * tg(c.fov)) / this.vyska
    this.osy(c.az, c.sklon)
    c.cil.addScaledVector(this.r, -dx * m)
    const s = Math.sin(c.sklon)
    if (Math.abs(s) > 0.3) { c.cil.x -= Math.sin(c.az) * dy * m / s; c.cil.z -= Math.cos(c.az) * dy * m / s } else c.cil.addScaledVector(this.u, dy * m)
    this.omez()
  }
  /** Přiblíží k bodu obrazu (px). */
  priblizK(krat: number, x: number, y: number) {
    this.tempo = 16
    const c = this.chci, ty = tg(c.fov), nova = T.MathUtils.clamp(c.vzdal * krat, MIN_SIRE / ty, MAX_SIRE / ty), f = nova / c.vzdal
    this.osy(c.az, c.sklon)
    const nx = (x / this.sirka) * 2 - 1, ny = 1 - (y / this.vyska) * 2 - this.sy
    P.copy(c.cil).addScaledVector(this.r, nx * ty * this.pomer * c.vzdal).addScaledVector(this.u, ny * ty * c.vzdal)
    c.cil.sub(P).multiplyScalar(f).add(P); c.vzdal = nova; this.omez()
  }
  /** Nejmenší vzdálenost, při které se koule (x,y,z,r) vejdou do volné plochy. */
  zaramuj(koule: { p: T.Vector3; r: number }[], az: number, sklon: number, fov = this.zaklad): Pohled {
    this.osy(az, sklon)
    const { r, u, d } = this, ty = tg(fov), tx = ty * this.pomer, w = this.sirka, h = this.vyska, o = this.okraje
    const L = -1 + (2 * o.bok) / w, R = -L, D = -1 + (2 * o.dole) / h, H = 1 - (2 * o.nahore) / h
    const b = koule.map((k) => ({ x: k.p.dot(r), y: k.p.dot(u), z: k.p.dot(d), r: k.r }))
    if (!b.length) return { cil: new T.Vector3(), vzdal: 1600, az, sklon, fov }
    const zkus = (cz: number) => {
      let xl = -Infinity, xh = Infinity, yl = -Infinity, yh = Infinity
      for (const q of b) {
        const v = cz - q.z; if (v < q.r + 20) return null
        xl = Math.max(xl, q.x + q.r - R * tx * v); xh = Math.min(xh, q.x - q.r - L * tx * v)
        yl = Math.max(yl, q.y + q.r - H * ty * v); yh = Math.min(yh, q.y - q.r - D * ty * v)
      }
      return xl <= xh && yl <= yh ? [(xl + xh) / 2, (yl + yh) / 2] : null
    }
    let a = Math.max(...b.map((q) => q.z + q.r)), c = a + 40000
    for (let i = 0; i < 40; i++) { const s = (a + c) / 2; if (zkus(s)) c = s; else a = s }
    const [cx, cy] = zkus(c) ?? [0, 0]
    const zc = b.reduce((s, q) => s + q.z, 0) / b.length, vzdal = c - zc
    const cil = new T.Vector3().addScaledVector(r, cx).addScaledVector(u, cy + this.sy * vzdal * ty).addScaledVector(d, zc)
    return { cil, vzdal, az, sklon, fov }
  }
  /** Převezme kameru po filmu: odečte pohled z její skutečné polohy, ať přechod naváže. */
  prevezmi() {
    const k = this.kamera, p = this.je
    k.updateMatrixWorld()
    k.matrixWorld.extractBasis(this.r, this.u, this.d)
    p.fov = k.fov
    p.sklon = Math.asin(T.MathUtils.clamp(this.d.y, -1, 1))
    p.az = Math.atan2(this.d.x, this.d.z)
    p.vzdal = T.MathUtils.clamp(this.d.y > 0.08 ? k.position.y / this.d.y : k.position.length(), 200, 3000)
    p.cil.copy(k.position).addScaledVector(this.d, -p.vzdal).addScaledVector(this.u, this.sy * p.vzdal * tg(p.fov))
    this.leti({})
  }
}
const tg = (fov: number) => Math.tan((fov * Math.PI) / 360)
const MAT = new T.Matrix4(), P = new T.Vector3()
