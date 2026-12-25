/**
 * Tuhá tělesa: trosky a díly lodí. Volný let je přesný vzorec (setrvačnost, slabé tlumení plynem z boje, tíha planety),
 * takže klidná tělesa nic nestojí: jejich dráhu počítá grafika a procesor je jen občas zkontroluje. Těleso, které se blíží
 * k něčemu pevnému, se probudí a počítá se krok po kroku: moment hybnosti s tenzorem setrvačnosti kvádru, nárazy impulzem
 * v místě dotyku, odraz a Coulombovo tření.
 */
import { chladne } from './teplota'
import type { Tvar } from './tvar'

/** tlumení letu (1/s): řídký plyn a prach boje; díky němu trosky neodletí z bojiště */
export const TLUM = 0.10
/** rychlost chladnutí úlomku velikosti 1; menší chladnou rychleji */
export const CHLAD = 0.05
export const VOLNO = 0, SPI = 1, BDI = 2
export const ULOMEK = 0, VRAK = 1

/** Co stojí nebo letí a tělesa se od toho odrážejí. Pole `K` má 4 čísla na kus: střed a poloměr obalu. */
export interface Prekazky {
  n: number; K: Float32Array
  detail(i: number, ven: Prekazka): void
}
export class Prekazka {
  x = 0; y = 0; z = 0; qx = 0; qy = 0; qz = 0; qw = 1; vx = 0; vy = 0; vz = 0
  /** převrácená hmotnost; 0 = nepohne se */
  im = 0
  /** koule nebo tobolka podél osy z s poloviční délkou `pul`; když je tvar, platí tvar krát měřítko */
  r = 1; pul = 0; tvar: Tvar | null = null; m = 1
  /** čí to je, pro zpětné volání */
  druh = 0; index = 0
}
export interface Naraz { x: number; y: number; z: number; nx: number; ny: number; nz: number; /** rychlost sevření po normále a klouzání */ v: number; s: number; /** impulz */ J: number; teleso: number; druhe: number; p: Prekazka | null }

const BUNEK = 8192
const N = { x: 0, y: 0, z: 0 }

export class Telesa {
  readonly P: Float32Array; readonly V: Float32Array; readonly Q: Float32Array; readonly L: Float32Array; readonly W: Float32Array
  /** převrácené hlavní momenty, poloviční rozměry, obalový poloměr, převrácená hmotnost */
  readonly I: Float32Array; readonly H: Float32Array; readonly R: Float32Array; readonly M: Float32Array
  /** čas, ke kterému platí stav; teplota v tom čase */
  readonly t0: Float64Array; readonly K: Float32Array
  readonly stav: Uint8Array; readonly druh: Uint8Array; private klid: Float32Array
  /** od kdy se těleso smí srážet: kusy téhož výbuchu se mají nejdřív rozletět */
  readonly od: Float64Array
  /** index v kreslení, který patří majiteli */
  readonly kam: Int32Array
  /** zapsat znovu do grafiky */
  readonly zmena: Uint8Array
  readonly bdi: Int32Array; nBdi = 0; nejvyseBdi: number
  /** tíha (zrychlení k planetě) */
  tize: [number, number, number] = [0, 0, 0]
  onNaraz: ((n: Naraz) => void) | null = null
  zije = 0
  private kde: Int32Array
  private hlava = new Int32Array(BUNEK); private dalsi: Int32Array; private kdo: Int32Array; private nMriz = 0; private seznam = new Int32Array(256)
  private bunka = 44
  private tik = 0
  private p = new Prekazka(); private naraz: Naraz = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, v: 0, s: 0, J: 0, teleso: 0, druhe: -1, p: null }
  constructor(readonly kapacita: number, bdelych: number) {
    const f = (k: number) => new Float32Array(kapacita * k)
    this.P = f(3); this.V = f(3); this.Q = f(4); this.L = f(3); this.W = f(3); this.I = f(3); this.H = f(3); this.R = f(1); this.M = f(1); this.K = f(1); this.klid = f(1)
    this.t0 = new Float64Array(kapacita); this.od = new Float64Array(kapacita); this.stav = new Uint8Array(kapacita); this.druh = new Uint8Array(kapacita); this.zmena = new Uint8Array(kapacita); this.kam = new Int32Array(kapacita); this.kde = new Int32Array(kapacita).fill(-1)
    this.bdi = new Int32Array(bdelych); this.nejvyseBdi = bdelych
    this.dalsi = new Int32Array(24000); this.kdo = new Int32Array(24000)
  }
  smaz() { this.stav.fill(0); this.nBdi = 0; this.kde.fill(-1); this.zije = 0 }

  /** Nové těleso na místě i. Hustota 1; hx, hy, hz poloviční rozměry. */
  poloz(i: number, druh: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, qx: number, qy: number, qz: number, qw: number, wx: number, wy: number, wz: number, hx: number, hy: number, hz: number, t: number, teplota: number, hustota = 1) {
    if (this.stav[i]) this.odeber(i)
    const a = i * 3, b = i * 4, m = 8 * hx * hy * hz * hustota
    this.P[a] = x; this.P[a + 1] = y; this.P[a + 2] = z; this.V[a] = vx; this.V[a + 1] = vy; this.V[a + 2] = vz
    this.Q[b] = qx; this.Q[b + 1] = qy; this.Q[b + 2] = qz; this.Q[b + 3] = qw
    this.H[a] = hx; this.H[a + 1] = hy; this.H[a + 2] = hz; this.R[i] = Math.hypot(hx, hy, hz); this.M[i] = 1 / m
    const j = m / 3; this.I[a] = 1 / (j * (hy * hy + hz * hz)); this.I[a + 1] = 1 / (j * (hx * hx + hz * hz)); this.I[a + 2] = 1 / (j * (hx * hx + hy * hy))
    this.W[a] = wx; this.W[a + 1] = wy; this.W[a + 2] = wz; this.momentZ(i)
    this.t0[i] = t; this.od[i] = t; this.K[i] = teplota; this.stav[i] = SPI; this.druh[i] = druh; this.zmena[i] = 1; this.klid[i] = 0; this.zije++
    this.vzbud(i)
  }
  odeber(i: number) { if (!this.stav[i]) return; if (this.stav[i] === BDI) this.uspi(i); this.stav[i] = VOLNO; this.zmena[i] = 1; this.zije-- }
  vzbud(i: number): boolean {
    if (this.stav[i] === BDI) return true
    if (this.stav[i] !== SPI || this.nBdi >= this.nejvyseBdi) return false
    this.stav[i] = BDI; this.kde[i] = this.nBdi; this.bdi[this.nBdi++] = i; this.klid[i] = 0; return true
  }
  private uspi(i: number) { const k = this.kde[i], j = this.bdi[--this.nBdi]; this.bdi[k] = j; this.kde[j] = k; this.kde[i] = -1; this.stav[i] = SPI; this.zmena[i] = 1 }

  /** W ← R I⁻¹ Rᵀ L */
  private uhlova(i: number) {
    const a = i * 3, b = i * 4, { Q, L, I, W } = this, x = -Q[b], y = -Q[b + 1], z = -Q[b + 2], w = Q[b + 3], lx = L[a], ly = L[a + 1], lz = L[a + 2]
    let tx = 2 * (y * lz - z * ly), ty = 2 * (z * lx - x * lz), tz = 2 * (x * ly - y * lx)
    const ox = (lx + w * tx + y * tz - z * ty) * I[a], oy = (ly + w * ty + z * tx - x * tz) * I[a + 1], oz = (lz + w * tz + x * ty - y * tx) * I[a + 2]
    tx = 2 * (-y * oz + z * oy); ty = 2 * (-z * ox + x * oz); tz = 2 * (-x * oy + y * ox)
    W[a] = ox + w * tx - y * tz + z * ty; W[a + 1] = oy + w * ty - z * tx + x * tz; W[a + 2] = oz + w * tz - x * ty + y * tx
  }
  /** L ← R I Rᵀ W */
  private momentZ(i: number) {
    const a = i * 3, b = i * 4, { Q, L, I, W } = this, x = -Q[b], y = -Q[b + 1], z = -Q[b + 2], w = Q[b + 3], lx = W[a], ly = W[a + 1], lz = W[a + 2]
    let tx = 2 * (y * lz - z * ly), ty = 2 * (z * lx - x * lz), tz = 2 * (x * ly - y * lx)
    const ox = (lx + w * tx + y * tz - z * ty) / I[a], oy = (ly + w * ty + z * tx - x * tz) / I[a + 1], oz = (lz + w * tz + x * ty - y * tx) / I[a + 2]
    tx = 2 * (-y * oz + z * oy); ty = 2 * (-z * ox + x * oz); tz = 2 * (-x * oy + y * ox)
    L[a] = ox + w * tx - y * tz + z * ty; L[a + 1] = oy + w * ty - z * tx + x * tz; L[a + 2] = oz + w * tz - x * ty + y * tx
  }
  private otoc(i: number, h: number) {
    const a = i * 3, b = i * 4, { Q, W } = this, wl = Math.hypot(W[a], W[a + 1], W[a + 2]); if (wl < 1e-6) return
    const s = Math.sin(wl * h * 0.5) / wl, c = Math.cos(wl * h * 0.5), x = W[a] * s, y = W[a + 1] * s, z = W[a + 2] * s, X = Q[b], Y = Q[b + 1], Z = Q[b + 2], w = Q[b + 3]
    const nx = c * X + x * w + y * Z - z * Y, ny = c * Y + y * w + z * X - x * Z, nz = c * Z + z * w + x * Y - y * X, nw = c * w - x * X - y * Y - z * Z, l = 1 / Math.hypot(nx, ny, nz, nw)
    Q[b] = nx * l; Q[b + 1] = ny * l; Q[b + 2] = nz * l; Q[b + 3] = nw * l
  }
  chladnuti(i: number) { return CHLAD / Math.max(0.15, Math.min(6, this.H[i * 3 + 1] * 3)) }
  /** Posune stav tělesa do času t volným letem. */
  dotahni(i: number, t: number) {
    const h = t - this.t0[i]; if (Math.abs(h) < 1e-7) return
    const a = i * 3, e = Math.exp(-TLUM * h), k = (1 - e) / TLUM, { P, V, tize } = this
    for (let c = 0; c < 3; c++) { const u = tize[c] / TLUM, d = V[a + c] - u; P[a + c] += d * k + u * h; V[a + c] = u + d * e }
    if (this.stav[i] === BDI) { // střední bod: úhlová rychlost se s natočením mění, jinak by převracení přidávalo energii
      const b = i * 4, { Q } = this, x = Q[b], y = Q[b + 1], z = Q[b + 2], w = Q[b + 3]
      this.otoc(i, h / 2); this.uhlova(i); Q[b] = x; Q[b + 1] = y; Q[b + 2] = z; Q[b + 3] = w; this.otoc(i, h); this.uhlova(i)
    } else this.otoc(i, h)
    this.K[i] = chladne(this.K[i], h, this.chladnuti(i)); this.t0[i] = t
  }
  /** Poloha v čase t beze změny stavu. */
  poloha(i: number, t: number, ven: { x: number; y: number; z: number }) {
    const h = t - this.t0[i], a = i * 3, k = (1 - Math.exp(-TLUM * h)) / TLUM, { P, V, tize } = this
    ven.x = P[a] + (V[a] - tize[0] / TLUM) * k + tize[0] / TLUM * h; ven.y = P[a + 1] + (V[a + 1] - tize[1] / TLUM) * k + tize[1] / TLUM * h; ven.z = P[a + 2] + (V[a + 2] - tize[2] / TLUM) * k + tize[2] / TLUM * h
  }
  /** Impulz (jednotky hmotnost × rychlost) v bodě světa. Stav musí platit pro současný čas. */
  impulz(i: number, jx: number, jy: number, jz: number, bx: number, by: number, bz: number) {
    const a = i * 3, m = this.M[i], { P, V, L } = this, rx = bx - P[a], ry = by - P[a + 1], rz = bz - P[a + 2]
    V[a] += jx * m; V[a + 1] += jy * m; V[a + 2] += jz * m
    L[a] += ry * jz - rz * jy; L[a + 1] += rz * jx - rx * jz; L[a + 2] += rx * jy - ry * jx
    this.uhlova(i); this.zmena[i] = 1
  }

  // ---- mřížka sousedů ----
  private vloz(kdo: number, x: number, y: number, z: number, r: number) {
    const b = this.bunka, x0 = Math.floor((x - r) / b), x1 = Math.floor((x + r) / b), y0 = Math.floor((y - r) / b), y1 = Math.floor((y + r) / b), z0 = Math.floor((z - r) / b), z1 = Math.floor((z + r) / b)
    for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      if (this.nMriz >= this.kdo.length) return
      const o = klic(i, j, k), n = this.nMriz++; this.kdo[n] = kdo; this.dalsi[n] = this.hlava[o]; this.hlava[o] = n
    }
  }
  private nPrek = 0; private mrizZe = -1
  private postavMriz(pr: Prekazky) {
    this.hlava.fill(-1); this.nMriz = 0; const K = pr.K
    for (let i = 0; i < pr.n; i++) if (K[i * 4 + 3] > 0) this.vloz(i, K[i * 4], K[i * 4 + 1], K[i * 4 + 2], K[i * 4 + 3])
    this.nPrek = this.nMriz
  }
  /** Prostor kolem bodu: naplní `seznam`, každý jen jednou. */
  private okoli(x: number, y: number, z: number, r: number): number {
    const b = this.bunka, x0 = Math.floor((x - r) / b), x1 = Math.floor((x + r) / b), y0 = Math.floor((y - r) / b), y1 = Math.floor((y + r) / b), z0 = Math.floor((z - r) / b), z1 = Math.floor((z + r) / b)
    let n = 0; const S = this.seznam
    for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++)
      for (let e = this.hlava[klic(i, j, k)]; e >= 0; e = this.dalsi[e]) { const w = this.kdo[e]; let uz = false; for (let q = 0; q < n; q++) if (S[q] === w) { uz = true; break } if (!uz && n < S.length) S[n++] = w }
    return n
  }

  /** Jeden krok délky h končící v čase t. Překážky platí pro čas t. */
  krok(h: number, t: number, pr: Prekazky) {
    this.tik++
    if (!this.zije) return
    const nova = this.tik % 3 === 0 || this.mrizZe !== pr.n; if (nova) { this.postavMriz(pr); this.mrizZe = pr.n }
    // spáče stačí obejít jednou za osm kroků
    { const faze = this.tik & 7, v = N; for (let i = faze; i < this.kapacita; i += 8) if (this.stav[i] === SPI && this.nBdi < this.nejvyseBdi) { this.poloha(i, t, v); if (this.blizko(v.x, v.y, v.z, this.R[i] + 5, pr)) { this.dotahni(i, t); this.vzbud(i) } } }
    // bdělá tělesa do mřížky (po překážkách, které zůstávají tři kroky)
    const { P, V, W, R, bdi } = this
    if (!nova) { // odstraní bdělá z minulého kroku: jsou na konci řetězů u hlavy
      for (let o = 0; o < BUNEK; o++) { let e = this.hlava[o]; while (e >= this.nPrek) e = this.dalsi[e]; this.hlava[o] = e }
      this.nMriz = this.nPrek
    }
    for (let k = 0; k < this.nBdi; k++) { const i = bdi[k]; this.dotahni(i, t); this.zmena[i] = 1; this.vloz(-1 - i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], R[i]) }
    for (let k = this.nBdi - 1; k >= 0; k--) {
      const i = bdi[k], a = i * 3, x = P[a], y = P[a + 1], z = P[a + 2], r = R[i]
      if (t < this.od[i]) continue
      const n = this.okoli(x, y, z, r); let nekdo = false
      for (let s = 0; s < n; s++) {
        const w = this.seznam[s]
        if (w < 0) {
          const j = -1 - w; if (j <= i || t < this.od[j]) continue
          const b = j * 3, dx = P[b] - x, dy = P[b + 1] - y, dz = P[b + 2] - z, rr = r + R[j]; if (dx * dx + dy * dy + dz * dz < rr * rr) this.dvojice(i, j)
        } else {
          const K = pr.K, o = w * 4, dx = K[o] - x, dy = K[o + 1] - y, dz = K[o + 2] - z, rr = r + K[o + 3] + 3, q = dx * dx + dy * dy + dz * dz
          if (q < rr * rr) { nekdo = true; pr.detail(w, this.p); this.sPrekazkou(i, this.p, h) }
        }
      }
      // daleko od všeho pevného: spát a letět dál volně
      this.klid[i] = nekdo ? 0 : this.klid[i] + h
      if (this.klid[i] > 1.3) this.uspi(i)
      const wl = Math.hypot(W[a], W[a + 1], W[a + 2]); if (wl > 9) { const c = 9 / wl; W[a] *= c; W[a + 1] *= c; W[a + 2] *= c; this.momentZ(i) }
      const vl = Math.hypot(V[a], V[a + 1], V[a + 2]); if (vl > 160) { const c = 160 / vl; V[a] *= c; V[a + 1] *= c; V[a + 2] *= c }
    }
  }
  private blizko(x: number, y: number, z: number, r: number, pr: Prekazky): boolean {
    const n = this.okoli(x, y, z, r), K = pr.K
    for (let s = 0; s < n; s++) { const w = this.seznam[s]; if (w < 0) continue; const o = w * 4, dx = K[o] - x, dy = K[o + 1] - y, dz = K[o + 2] - z, q = r + K[o + 3]; if (dx * dx + dy * dy + dz * dz < q * q) return true }
    return false
  }

  /** Nejhlubší dotyk tělesa s překážkou: u velkých kusů zkouší rohy kvádru, u malých stačí koule. */
  private sPrekazkou(i: number, p: Prekazka, h: number) {
    const a = i * 3, b = i * 4, { P, H, Q } = this, maly = this.R[i] < 0.8, bodu = maly ? 1 : 9
    let nej = 0, bx = 0, by = 0, bz = 0, nx = 0, ny = 0, nz = 0
    for (let k = 0; k < bodu; k++) {
      let x = P[a], y = P[a + 1], z = P[a + 2], r = maly ? this.R[i] * 0.6 : Math.min(H[a], H[a + 1], H[a + 2]) * 0.5
      if (k > 0) {
        const lx = (k & 1 ? 1 : -1) * H[a] * 0.8, ly = ((k >> 1) & 1 ? 1 : -1) * H[a + 1] * 0.8, lz = ((k >> 2) & 1 ? 1 : -1) * H[a + 2] * 0.85, X = Q[b], Y = Q[b + 1], Z = Q[b + 2], w = Q[b + 3]
        const tx = 2 * (Y * lz - Z * ly), ty = 2 * (Z * lx - X * lz), tz = 2 * (X * ly - Y * lx)
        x += lx + w * tx + Y * tz - Z * ty; y += ly + w * ty + Z * tx - X * tz; z += lz + w * tz + X * ty - Y * tx; r *= 0.4
      }
      const d = this.odstup(p, x, y, z) - r
      if (d < nej) { nej = d; bx = x - N.x * r; by = y - N.y * r; bz = z - N.z * r; nx = N.x; ny = N.y; nz = N.z }
    }
    if (nej < 0) this.dotyk(i, -1, p, bx, by, bz, nx, ny, nz, -nej)
  }
  /** Vzdálenost bodu světa od povrchu překážky, normála ven do N. */
  private odstup(p: Prekazka, x: number, y: number, z: number): number {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, X = -p.qx, Y = -p.qy, Z = -p.qz, w = p.qw
    let tx = 2 * (Y * dz - Z * dy), ty = 2 * (Z * dx - X * dz), tz = 2 * (X * dy - Y * dx)
    const lx = dx + w * tx + Y * tz - Z * ty, ly = dy + w * ty + Z * tx - X * tz, lz = dz + w * tz + X * ty - Y * tx
    let d: number
    if (p.tvar) d = p.tvar.vzdalenost(lx / p.m, ly / p.m, lz / p.m, N) * p.m
    else { const c = Math.max(-p.pul, Math.min(p.pul, lz)), q = Math.hypot(lx, ly, lz - c) || 1e-6; d = q - p.r; N.x = lx / q; N.y = ly / q; N.z = (lz - c) / q }
    if (d > 900) return d
    const ax = N.x, ay = N.y, az = N.z
    tx = 2 * (p.qy * az - p.qz * ay); ty = 2 * (p.qz * ax - p.qx * az); tz = 2 * (p.qx * ay - p.qy * ax)
    N.x = ax + w * tx + p.qy * tz - p.qz * ty; N.y = ay + w * ty + p.qz * tx - p.qx * tz; N.z = az + w * tz + p.qx * ty - p.qy * tx
    return d
  }
  /** Dvě tělesa: každé jako tři koule podél nejdelší osy. */
  private dvojice(i: number, j: number) {
    let nej = 0, bx = 0, by = 0, bz = 0, nx = 0, ny = 0, nz = 0
    const A = this.koule(i, KA), B = this.koule(j, KB)
    for (let u = 0; u < A; u++) for (let v = 0; v < B; v++) {
      const p = u * 4, q = v * 4, dx = KA[p] - KB[q], dy = KA[p + 1] - KB[q + 1], dz = KA[p + 2] - KB[q + 2], l = Math.hypot(dx, dy, dz) || 1e-6, d = l - KA[p + 3] - KB[q + 3]
      if (d < nej) { nej = d; nx = dx / l; ny = dy / l; nz = dz / l; bx = KB[q] + nx * KB[q + 3]; by = KB[q + 1] + ny * KB[q + 3]; bz = KB[q + 2] + nz * KB[q + 3] }
    }
    if (nej < 0) this.dotyk(i, j, null, bx, by, bz, nx, ny, nz, -nej)
  }
  private koule(i: number, K: Float32Array): number {
    const a = i * 3, b = i * 4, { H, P, Q } = this, hx = H[a], hy = H[a + 1], hz = H[a + 2], o = hx >= hy && hx >= hz ? 0 : hy >= hz ? 1 : 2, m = H[a + o], r = (hx + hy + hz - m) * 0.5, k = Math.max(0, m - r)
    if (k < r * 0.3) { K[0] = P[a]; K[1] = P[a + 1]; K[2] = P[a + 2]; K[3] = Math.max(r, (m + r) * 0.5); return 1 }
    const lx = o === 0 ? k : 0, ly = o === 1 ? k : 0, lz = o === 2 ? k : 0, X = Q[b], Y = Q[b + 1], Z = Q[b + 2], w = Q[b + 3], tx = 2 * (Y * lz - Z * ly), ty = 2 * (Z * lx - X * lz), tz = 2 * (X * ly - Y * lx)
    const sx = lx + w * tx + Y * tz - Z * ty, sy = ly + w * ty + Z * tx - X * tz, sz = lz + w * tz + X * ty - Y * tx
    for (let s = -1, q = 0; s <= 1; s++, q += 4) { K[q] = P[a] + sx * s; K[q + 1] = P[a + 1] + sy * s; K[q + 2] = P[a + 2] + sz * s; K[q + 3] = r }
    return 3
  }

  /** Náraz: impulz po normále s odrazem, tření v rovině, rozestoupení. Normála míří k tělesu i. */
  private dotyk(i: number, j: number, p: Prekazka | null, bx: number, by: number, bz: number, nx: number, ny: number, nz: number, hloub: number) {
    const { P, V, W, M } = this, a = i * 3, rx = bx - P[a], ry = by - P[a + 1], rz = bz - P[a + 2]
    let vx = V[a] + W[a + 1] * rz - W[a + 2] * ry, vy = V[a + 1] + W[a + 2] * rx - W[a] * rz, vz = V[a + 2] + W[a] * ry - W[a + 1] * rx, sx = 0, sy = 0, sz = 0, im2 = 0
    if (j >= 0) { const b = j * 3; sx = bx - P[b]; sy = by - P[b + 1]; sz = bz - P[b + 2]; vx -= V[b] + W[b + 1] * sz - W[b + 2] * sy; vy -= V[b + 1] + W[b + 2] * sx - W[b] * sz; vz -= V[b + 2] + W[b] * sy - W[b + 1] * sx; im2 = M[j] }
    else if (p) { vx -= p.vx; vy -= p.vy; vz -= p.vz; im2 = p.im }
    // rozestoupení podle hmotností
    const po = Math.min(hloub, 1.5) * 0.7 / (M[i] + im2); P[a] += nx * po * M[i]; P[a + 1] += ny * po * M[i]; P[a + 2] += nz * po * M[i]
    if (j >= 0) { const b = j * 3; P[b] -= nx * po * im2; P[b + 1] -= ny * po * im2; P[b + 2] -= nz * po * im2 }
    const vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) return
    const k = M[i] + im2 + this.odpor(i, rx, ry, rz, nx, ny, nz) + (j >= 0 ? this.odpor(j, sx, sy, sz, nx, ny, nz) : 0)
    const odraz = vn < -1 ? 0.32 : 0, J = -(1 + odraz) * vn / k
    let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; const vt = Math.hypot(tx, ty, tz)
    let Jx = nx * J, Jy = ny * J, Jz = nz * J
    if (vt > 1e-4) {
      tx /= vt; ty /= vt; tz /= vt
      const kt = M[i] + im2 + this.odpor(i, rx, ry, rz, tx, ty, tz) + (j >= 0 ? this.odpor(j, sx, sy, sz, tx, ty, tz) : 0), Jt = Math.min(0.42 * J, vt / kt); Jx -= tx * Jt; Jy -= ty * Jt; Jz -= tz * Jt
    }
    this.impulz(i, Jx, Jy, Jz, bx, by, bz); if (j >= 0) this.impulz(j, -Jx, -Jy, -Jz, bx, by, bz)
    if (this.onNaraz && -vn > 0.8) { const o = this.naraz; o.x = bx; o.y = by; o.z = bz; o.nx = nx; o.ny = ny; o.nz = nz; o.v = -vn; o.s = vt; o.J = J; o.teleso = i; o.druhe = j; o.p = p; this.onNaraz(o) }
  }
  /** n·((I⁻¹(r×n))×r) */
  private odpor(i: number, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
    const a = i * 3, b = i * 4, { Q, I } = this, cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, X = -Q[b], Y = -Q[b + 1], Z = -Q[b + 2], w = Q[b + 3]
    const tx = 2 * (Y * cz - Z * cy), ty = 2 * (Z * cx - X * cz), tz = 2 * (X * cy - Y * cx), ox = cx + w * tx + Y * tz - Z * ty, oy = cy + w * ty + Z * tx - X * tz, oz = cz + w * tz + X * ty - Y * tx
    return ox * ox * I[a] + oy * oy * I[a + 1] + oz * oz * I[a + 2]
  }

  /** Otisk celého stavu vztažený k času t; vrátí se přes `vrat`. */
  otisk(t: number) {
    for (let i = 0; i < this.kapacita; i++) if (this.stav[i]) this.dotahni(i, t)
    const k = [this.P, this.V, this.Q, this.L, this.W, this.I, this.H, this.R, this.M, this.K, this.stav, this.druh, this.kam].map((x) => x.slice()); return { k, zije: this.zije }
  }
  vrat(o: ReturnType<Telesa['otisk']>, t: number) {
    [this.P, this.V, this.Q, this.L, this.W, this.I, this.H, this.R, this.M, this.K, this.stav, this.druh, this.kam].forEach((x, i) => (x as Float32Array).set(o.k[i] as Float32Array))
    this.zije = o.zije; this.t0.fill(t); this.od.fill(t); this.klid.fill(0); this.zmena.fill(1); this.nBdi = 0; this.kde.fill(-1)
    for (let i = 0; i < this.kapacita; i++) if (this.stav[i] === BDI) this.stav[i] = SPI
  }
}
const KA = new Float32Array(12), KB = new Float32Array(12)
function klic(i: number, j: number, k: number) { return ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 0) % BUNEK }
