/** Ovzduší: propustnost slunečního světla spočítaná předem do malé tabulky (výška × sklon slunce). Poloměr planety = 1. */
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
  const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.HalfFloatType)
  t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true
  return t
}

// skutečné hodnoty z metrů, vrstva nafouknutá K-krát (svislá tloušťka vzduchu zůstává), aby byl okraj na obrazovce čitelný
const vzduch = (R: number, K: number, m: number[], p: number[], o: number[], h: [number, number, number, number], strop: number, g: number): Ovzdusi => {
  const f = (a: number[]) => a.map((x) => (x * 1e-6 * R) / K) as [number, number, number], v = (x: number) => (x / R) * K
  return { molekuly: f(m), prach: f(p), pohlceni: f(o), hMolekul: v(h[0]), hPrachu: v(h[1]), hPohlceni: v(h[2]), sirkaPohlceni: v(h[3]), strop: v(strop), g }
}
export const VZDUCH_ZEME = vzduch(6.371e6, 1.45, [5.8, 13.56, 33.1], [4, 4, 4], [0.65, 1.88, 0.085], [8000, 1200, 25000, 15000], 72000, 0.78)
/** Mars: řídký vzduch, jemný prach. Modrou propouští dopředu, zbytek nebe barví do okrova. */
export const VZDUCH_MARS = vzduch(3.39e6, 1.25, [0.12, 0.28, 0.62], [4.6, 3.9, 3.1], [0.3, 1.0, 1.9], [11000, 8500, 12000, 16000], 60000, 0.66)
