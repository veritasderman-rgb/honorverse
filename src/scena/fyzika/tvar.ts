/**
 * Tvar tělesa jako mřížka vzdáleností (SDF) z trojúhelníků modelu: trosky se odrážejí od skutečného trupu a prolétnou
 * mezerou mezi prstencem a jádrem stanice, místo aby narazily do obalového kvádru.
 */
export class Tvar {
  readonly nx: number; readonly ny: number; readonly nz: number
  /** roh mřížky a krok v osách modelu */
  readonly x0: number; readonly y0: number; readonly z0: number; readonly h: number
  readonly d: Float32Array
  /** poloměr obalové koule kolem počátku modelu a kolem středu `stred` */
  readonly polomer: number; readonly stred: [number, number, number]
  constructor(p: ArrayLike<number>, ix: ArrayLike<number> | null, dilku = 28) {
    let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9
    for (let i = 0; i < p.length; i += 3) { ax = Math.min(ax, p[i]); bx = Math.max(bx, p[i]); ay = Math.min(ay, p[i + 1]); by = Math.max(by, p[i + 1]); az = Math.min(az, p[i + 2]); bz = Math.max(bz, p[i + 2]) }
    const h = (this.h = Math.max(bx - ax, by - ay, bz - az, 1e-6) / dilku), kraj = 3
    this.stred = [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2]; this.polomer = Math.hypot(bx - ax, by - ay, bz - az) / 2
    this.x0 = ax - kraj * h; this.y0 = ay - kraj * h; this.z0 = az - kraj * h
    const nx = (this.nx = Math.ceil((bx - ax) / h) + kraj * 2 + 1), ny = (this.ny = Math.ceil((by - ay) / h) + kraj * 2 + 1), nz = (this.nz = Math.ceil((bz - az) / h) + kraj * 2 + 1)
    const n = nx * ny * nz, d = (this.d = new Float32Array(n).fill(1e6)), m = ix ? ix.length : p.length / 3
    // povrch: trojúhelníky navzorkované po půl kroku
    for (let t = 0; t < m; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const k = Math.min(160, Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / (h * 0.7))))
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i / k, v = j / k, X = (p[a] + ux * u + vx * v - this.x0) / h, Y = (p[a + 1] + uy * u + vy * v - this.y0) / h, Z = (p[a + 2] + uz * u + vz * v - this.z0) / h
        d[(Math.round(Z) * ny + Math.round(Y)) * nx + Math.round(X)] = 0
      }
    }
    // co se nedá obejít zvenku, je uvnitř
    const venku = new Uint8Array(n), fr = new Int32Array(n); let q = 0, r = 1; venku[0] = 1; fr[0] = 0
    const zk = (j: number) => { if (!venku[j] && d[j] > 0) { venku[j] = 1; fr[r++] = j } }
    while (q < r) {
      const i = fr[q++], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0
      if (x > 0) zk(i - 1); if (x < nx - 1) zk(i + 1); if (y > 0) zk(i - nx); if (y < ny - 1) zk(i + nx); if (z > 0) zk(i - nx * ny); if (z < nz - 1) zk(i + nx * ny)
    }
    // vzdálenost dvěma průchody (chamfer); okraj mřížky je vždy prázdný, takže se sousedi nemusí hlídat
    const P = nx * ny, O = [1, nx, P, nx + 1, nx - 1, P + 1, P - 1, P + nx, P - nx], W = [1, 1, 1, 1.414, 1.414, 1.414, 1.414, 1.414, 1.414], O3 = [P + nx + 1, P + nx - 1, P - nx + 1, P - nx - 1]
    for (const s of [1, -1]) for (let kz = 1; kz < nz - 1; kz++) for (let ky = 1; ky < ny - 1; ky++) for (let kx = 1; kx < nx - 1; kx++) {
      const x = s > 0 ? kx : nx - 1 - kx, y = s > 0 ? ky : ny - 1 - ky, z = s > 0 ? kz : nz - 1 - kz, i = (z * ny + y) * nx + x; let v = d[i]; if (v === 0) continue
      for (let k = 0; k < 9; k++) { const q = d[i - s * O[k]] + W[k]; if (q < v) v = q }
      for (let k = 0; k < 4; k++) { const q = d[i - s * O3[k]] + 1.732; if (q < v) v = q }
      d[i] = v
    }
    for (let i = 0; i < n; i++) d[i] = (venku[i] ? Math.min(d[i], 1e4) - 0.5 : -d[i] - 0.5) * h
  }
  /** Vzdálenost bodu od povrchu (záporná uvnitř) v délkách modelu; normála do N. Mimo mřížku vrací velké číslo. */
  vzdalenost(x: number, y: number, z: number, N: { x: number; y: number; z: number }): number {
    const { h, nx, ny, nz, d } = this, X = (x - this.x0) / h, Y = (y - this.y0) / h, Z = (z - this.z0) / h
    if (!(X >= 0 && Y >= 0 && Z >= 0 && X < nx - 1 && Y < ny - 1 && Z < nz - 1)) return 1e3
    const i = X | 0, j = Y | 0, k = Z | 0, u = X - i, v = Y - j, w = Z - k, o = (k * ny + j) * nx + i, P = nx * ny
    const a = d[o], b = d[o + 1], c = d[o + nx], e = d[o + nx + 1], f = d[o + P], g = d[o + P + 1], l = d[o + P + nx], m = d[o + P + nx + 1]
    const s00 = a + (b - a) * u, s10 = c + (e - c) * u, s01 = f + (g - f) * u, s11 = l + (m - l) * u, r0 = s00 + (s10 - s00) * v, r1 = s01 + (s11 - s01) * v
    let gx = ((b - a) * (1 - v) + (e - c) * v) * (1 - w) + ((g - f) * (1 - v) + (m - l) * v) * w, gy = (s10 - s00) * (1 - w) + (s11 - s01) * w, gz = r1 - r0
    const q = Math.hypot(gx, gy, gz)
    if (q < 1e-9) { gx = x - this.stred[0]; gy = y - this.stred[1]; gz = z - this.stred[2] }
    const q2 = q < 1e-9 ? Math.hypot(gx, gy, gz) || 1 : q; N.x = gx / q2; N.y = gy / q2; N.z = gz / q2
    return r0 + (r1 - r0) * w
  }
}
