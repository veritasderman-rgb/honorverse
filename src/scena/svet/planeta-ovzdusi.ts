/**
 * Ovzduší podle fyziky rozptylu (Rayleigh, Mie, ozon). Předem se počítají tři malé tabulky: propustnost slunečního světla,
 * opakovaný rozptyl (Hillaire 2020) a osvětlení povrchu oblohou. Poloměr planety = 1.
 */
import * as T from 'three'

export interface Ovzdusi {
  /** rozptyl na molekulách a na prachu, pohlcení (ozon, prach); na poloměr planety */
  molekuly: [number, number, number]; prach: [number, number, number]; pohlceni: [number, number, number]
  hMolekul: number; hPrachu: number; hPohlceni: number; sirkaPohlceni: number
  strop: number; g: number
}
export const SLUNCE_OD = -0.32, SLUNCE_DO = 0.45

export function propustnost(o: Ovzdusi): T.DataTexture {
  const w = 256, h = 32, d = new Uint16Array(w * h * 4), kroku = 48
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) ** 2 * o.strop, r = 1 + v
    for (let x = 0; x < w; x++) {
      const mu = SLUNCE_OD + ((x + 0.5) / w) * (SLUNCE_DO - SLUNCE_OD), b = r * mu, c = r * r - (1 + o.strop) ** 2, konec = -b + Math.sqrt(Math.max(0, b * b - c))
      const dotyk = Math.sqrt(Math.max(0, r * r - b * b))
      // slunce má průměr, přechod do stínu proto není ostrý
      const vidi = mu >= 0 ? 1 : T.MathUtils.smoothstep(dotyk, 1 - 0.0016, 1 + 0.0006)
      let a = 0, p = 0, q = 0
      for (let i = 0; i < kroku; i++) {
        const t = ((i + 0.5) / kroku) * konec, vy = Math.max(0, Math.sqrt(r * r + t * t + 2 * b * t) - 1), ds = konec / kroku
        a += Math.exp(-vy / o.hMolekul) * ds; p += Math.exp(-vy / o.hPrachu) * ds; q += Math.max(0, 1 - Math.abs(vy - o.hPohlceni) / o.sirkaPohlceni) * ds
      }
      for (let k = 0; k < 3; k++) d[(y * w + x) * 4 + k] = T.DataUtils.toHalfFloat(vidi * Math.exp(-(a * o.molekuly[k] + p * o.prach[k] * 1.1 + q * o.pohlceni[k])))
      d[(y * w + x) * 4 + 3] = T.DataUtils.toHalfFloat(1)
    }
  }
  return tabulka(d, w, h)
}
function tabulka(d: Uint16Array, w: number, h: number): T.DataTexture {
  const t = new T.DataTexture(d as Uint16Array<ArrayBuffer>, w, h, T.RGBAFormat, T.HalfFloatType)
  t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true
  return t
}

/**
 * nasobny: světlo, které se v ovzduší rozptýlilo víc než jednou (sklon slunce × výška), na jednotku rozptylu.
 * obloha: řádek 0 = osvětlení vodorovné země oblohou, řádek 1 = totéž ve výšce mraků; slunce mimo ovzduší má 1.
 */
export function rozptyl(o: Ovzdusi, prop: T.DataTexture, jemne = true): { nasobny: T.DataTexture; obloha: T.DataTexture } {
  const ROZPTYL_V = jemne ? 32 : 16, ROZPTYL_H = jemne ? 16 : 8, OBLOHA_V = jemne ? 64 : 32
  const pd = prop.image.data as unknown as Uint16Array, pw = 256, ph = 32, tab = new Float32Array(pw * ph * 3)
  for (let i = 0; i < pw * ph; i++) for (let k = 0; k < 3; k++) tab[i * 3 + k] = T.DataUtils.fromHalfFloat(pd[i * 4 + k])
  const S = [0, 0, 0], ds = [0, 0, 0], de = [0, 0, 0]
  const slunce = (v: number, mu: number) => {
    const x = Math.max(0, Math.min(pw - 1.001, ((mu - SLUNCE_OD) / (SLUNCE_DO - SLUNCE_OD)) * pw - 0.5)), y = Math.min(ph - 1, Math.max(0, Math.round(Math.sqrt(Math.min(1, v / o.strop)) * ph - 0.5))), i = x | 0, f = x - i, a = (y * pw + i) * 3
    for (let k = 0; k < 3; k++) S[k] = tab[a + k] * (1 - f) + tab[a + 3 + k] * f
  }
  const prostredi = (v: number) => { const a = Math.exp(-v / o.hMolekul), p = Math.exp(-v / o.hPrachu), q = Math.max(0, 1 - Math.abs(v - o.hPohlceni) / o.sirkaPohlceni); for (let k = 0; k < 3; k++) { ds[k] = o.molekuly[k] * a + o.prach[k] * p; de[k] = o.molekuly[k] * a + o.prach[k] * 1.1 * p + o.pohlceni[k] * q } }
  /** paprsek z výšky v směrem c (kosinus k zenitu), slunce sl; volá f(úsek, propustnost, výška, sklon slunce) */
  const paprsek = (v: number, c: number, sinc: number, slx: number, sly: number, kroku: number, f: (dl: number, P: number[], h: number, mu: number, zemP: boolean) => void) => {
    const r = 1 + v, b = r * c, dz = b * b - r * r + 1, zem = c < 0 && dz > 0, L = zem ? -b - Math.sqrt(dz) : -b + Math.sqrt(b * b - r * r + (1 + o.strop) ** 2), P = [1, 1, 1], dl = L / kroku
    for (let i = 0; i < kroku; i++) {
      const t = (i + 0.5) * dl, y = r + c * t, x = sinc * t, R = Math.hypot(x, y), h = Math.max(0, R - 1); prostredi(h); f(dl, P, h, (x * slx + y * sly) / R, false)
      for (let k = 0; k < 3; k++) P[k] *= Math.exp(-de[k] * dl)
    }
    if (zem) f(0, P, 0, ((sinc * L) * slx + (r + c * L) * sly), true)
  }
  const nas = new Float32Array(ROZPTYL_V * ROZPTYL_H * 3), dN = new Uint16Array(ROZPTYL_V * ROZPTYL_H * 4)
  for (let y = 0; y < ROZPTYL_H; y++) for (let x = 0; x < ROZPTYL_V; x++) {
    const v = ((y + 0.5) / ROZPTYL_H) ** 2 * o.strop, mu = SLUNCE_OD + ((x + 0.5) / ROZPTYL_V) * (1 - SLUNCE_OD), sx = Math.sqrt(1 - mu * mu), L = [0, 0, 0], F = [0, 0, 0]; let n = 0
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const c = -1 + ((i + 0.5) / 8) * 2, s = Math.sqrt(1 - c * c), az = ((j + 0.5) / 4) * Math.PI; n++
      paprsek(v, c, s, sx * Math.cos(az), mu, 12, (dl, P, h, m, zem) => {
        slunce(h, m)
        if (zem) { for (let k = 0; k < 3; k++) L[k] += (P[k] * S[k] * Math.max(0, m) * 0.3) / Math.PI; return }
        for (let k = 0; k < 3; k++) { L[k] += (P[k] * ds[k] * dl * S[k]) / (4 * Math.PI); F[k] += P[k] * ds[k] * dl }
      })
    }
    for (let k = 0; k < 3; k++) { const q = L[k] / n / Math.max(0.05, 1 - F[k] / n); nas[(y * ROZPTYL_V + x) * 3 + k] = q; dN[(y * ROZPTYL_V + x) * 4 + k] = T.DataUtils.toHalfFloat(q) }
  }
  const zNas = (h: number, mu: number, k: number) => { const x = Math.max(0, Math.min(ROZPTYL_V - 1, Math.round(((mu - SLUNCE_OD) / (1 - SLUNCE_OD)) * ROZPTYL_V - 0.5))), y = Math.max(0, Math.min(ROZPTYL_H - 1, Math.round(Math.sqrt(Math.min(1, h / o.strop)) * ROZPTYL_H - 0.5))); return nas[(y * ROZPTYL_V + x) * 3 + k] }
  const dO = new Uint16Array(OBLOHA_V * 2 * 4)
  for (let y = 0; y < 2; y++) for (let x = 0; x < OBLOHA_V; x++) {
    const mu = SLUNCE_OD + ((x + 0.5) / OBLOHA_V) * (1 - SLUNCE_OD), sx = Math.sqrt(1 - mu * mu), E = [0, 0, 0]
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const c = Math.sqrt((i + 0.5) / 5), s = Math.sqrt(1 - c * c), az = ((j + 0.5) / 5) * Math.PI, lx = sx * Math.cos(az), co = s * lx + c * mu, g = o.g
      const fM = 0.0596831 * (1 + co * co), fP = ((0.1193662 * (1 - g * g)) / (2 + g * g)) * (1 + co * co) / Math.pow(1 + g * g - 2 * g * co, 1.5)
      paprsek(y ? 0.0016 : 0, c, s, lx, mu, 10, (dl, P, h, m, zem) => { if (zem) return; slunce(h, m); const a = Math.exp(-h / o.hMolekul), p = Math.exp(-h / o.hPrachu); for (let k = 0; k < 3; k++) E[k] += (P[k] * dl * (S[k] * (o.molekuly[k] * a * fM + o.prach[k] * p * fP) + (o.molekuly[k] * a + o.prach[k] * p) * zNas(h, m, k)) * Math.PI) / 25 })
    }
    for (let k = 0; k < 3; k++) dO[(y * OBLOHA_V + x) * 4 + k] = T.DataUtils.toHalfFloat(E[k])
  }
  return { nasobny: tabulka(dN, ROZPTYL_V, ROZPTYL_H), obloha: tabulka(dO, OBLOHA_V, 2) }
}

// skutečné hodnoty z metrů, vrstva nafouknutá K-krát (svislá tloušťka vzduchu zůstává), aby byl okraj na obrazovce čitelný
export const vzduch = (R: number, K: number, m: number[], p: number[], o: number[], h: [number, number, number, number], strop: number, g: number): Ovzdusi => {
  const f = (a: number[]) => a.map((x) => (x * 1e-6 * R) / K) as [number, number, number], v = (x: number) => (x / R) * K
  return { molekuly: f(m), prach: f(p), pohlceni: f(o), hMolekul: v(h[0]), hPrachu: v(h[1]), hPohlceni: v(h[2]), sirkaPohlceni: v(h[3]), strop: v(strop), g }
}
// ozon je zprůměrovaný přes celé barevné pásmo; hodnoty pro jedinou vlnovou délku by u rozhraní kreslily fialové mraky
export const VZDUCH_ZEME = vzduch(6.371e6, 1.35, [5.8, 13.56, 33.1], [4, 4, 4], [0.33, 0.85, 0.06], [8000, 1200, 25000, 15000], 72000, 0.78)
/** Mars: řídký vzduch, jemný prach. Modrou propouští dopředu, zbytek nebe barví do okrova. */
export const VZDUCH_MARS = vzduch(3.39e6, 1.25, [0.12, 0.28, 0.62], [2.7, 2.35, 1.95], [0.12, 0.45, 0.95], [11000, 8500, 12000, 16000], 60000, 0.66)
