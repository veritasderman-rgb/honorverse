/** Bojová kamera — povrch lodí: pancéřové desky se kreslí při načtení, nic se nestahuje. */
import * as T from 'three'
import type { Zar } from './pravidla'
import { sPoskozenim, type Uniformy } from './povrch'

export type Styl = 'avalon' | 'imperium'

/** kolik jednotek lodi pokryje jedna dlaždice textury */
const DLAZDICE = 11
/** násobek UV v glb (tools/blender/lode.py, UV_KROK) */
const UV_KROK = 1024

export function nahoda(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function platno(n: number, vypln: string): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  c.width = c.height = n
  const x = c.getContext('2d')!
  x.fillStyle = vypln
  x.fillRect(0, 0, n, n)
  return x
}

/** výšková mapa → normálová (dlaždice navazuje i přes okraj) */
function normaly(vyska: CanvasRenderingContext2D, n: number, sila: number): HTMLCanvasElement {
  const v = vyska.getImageData(0, 0, n, n).data
  const cil = platno(n, '#000')
  const o = cil.createImageData(n, n)
  const h = (x: number, y: number): number => v[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * sila
      const dy = (h(x, y + 1) - h(x, y - 1)) * sila
      const m = 1 / Math.hypot(dx, dy, 1)
      const i = (y * n + x) * 4
      o.data[i] = (dx * m * 0.5 + 0.5) * 255
      o.data[i + 1] = (dy * m * 0.5 + 0.5) * 255
      o.data[i + 2] = (m * 0.5 + 0.5) * 255
      o.data[i + 3] = 255
    }
  }
  cil.putImageData(o, 0, 0)
  return cil.canvas
}

/** Avalon: dlouhé pravidelné desky. Impérium: záplaty, tlusté sváry a rez. */
function desky(styl: Styl, n: number): { barva: T.Texture; normala: T.Texture; drsnost: T.Texture } {
  const cisty = styl === 'avalon'
  const r = nahoda(cisty ? 4 : 9)
  const k = n / 1024
  const B = platno(n, '#e6e6e6')
  const V = platno(n, '#808080')
  const D = platno(n, cisty ? '#006c00' : '#009400')
  const pruhy = cisty ? [32, 64, 64, 96] : [28, 44, 60, 84, 100]
  for (let y = 0; y < 1024;) {
    const vy = Math.min(pruhy[Math.floor(r() * pruhy.length)], 1024 - y)
    for (let x = 0; x < 1024;) {
      const s = Math.min(cisty ? 96 + Math.floor(r() * 3) * 64 : 40 + Math.floor(r() * 150), 1024 - x)
      const ton = (r() - 0.5) * (cisty ? 0.16 : 0.42)
      B.fillStyle = ton > 0 ? `rgba(255,255,255,${ton})` : `rgba(0,0,0,${-ton})`
      B.fillRect(x * k, y * k, s * k, vy * k)
      const h = 128 + Math.floor((r() - 0.5) * (cisty ? 24 : 80))
      V.fillStyle = `rgb(${h},${h},${h})`
      V.fillRect(x * k, y * k, s * k, vy * k)
      const dr = Math.floor((cisty ? 92 : 128) + r() * 46)
      D.fillStyle = `rgb(0,${dr},0)`
      D.fillRect(x * k, y * k, s * k, vy * k)
      B.strokeStyle = cisty ? 'rgba(10,18,24,.5)' : 'rgba(12,8,4,.7)'
      V.strokeStyle = cisty ? '#3a3a3a' : '#1c1c1c'
      B.lineWidth = V.lineWidth = (cisty ? 1.3 : 3) * k
      B.strokeRect(x * k, y * k, s * k, vy * k)
      V.strokeRect(x * k, y * k, s * k, vy * k)
      // servisní poklopy a mřížky
      if (r() < (cisty ? 0.16 : 0.26) && s > 60 && vy > 40) {
        const [px, py, ps, pv] = [x + 10 + r() * (s - 50), y + 9, 22 + r() * 14, vy - 18]
        V.fillStyle = r() < 0.5 ? '#606060' : '#a8a8a8'
        V.fillRect(px * k, py * k, ps * k, pv * k)
        B.fillStyle = 'rgba(0,0,0,.24)'
        B.fillRect(px * k, py * k, ps * k, pv * k)
        if (r() < 0.5) {
          V.fillStyle = '#303030'
          for (let i = 4; i < pv - 3; i += 6) V.fillRect((px + 2) * k, (py + i) * k, (ps - 4) * k, 2.4 * k)
        }
      }
      // nýty jen u Impéria: hrubá dílna
      if (!cisty && vy > 50) {
        V.fillStyle = '#d0d0d0'
        for (let i = 8; i < s - 4; i += 14) V.fillRect((x + i) * k, (y + 5) * k, 3 * k, 3 * k)
      }
      x += s
    }
    y += vy
  }
  // stékající špína (Impérium rezavá, Avalon jen lehké šmouhy podél letu)
  for (let i = 0; i < (cisty ? 60 : 190); i++) {
    const [x, y, d] = [r() * 1024, r() * 1024, 40 + r() * (cisty ? 160 : 90)]
    const g = cisty
      ? B.createLinearGradient(x * k, 0, (x + d) * k, 0)
      : B.createLinearGradient(0, y * k, 0, (y + d) * k)
    g.addColorStop(0, cisty ? 'rgba(20,30,36,.16)' : r() < 0.5 ? 'rgba(96,38,14,.42)' : 'rgba(14,10,6,.4)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    B.fillStyle = g
    if (cisty) B.fillRect(x * k, y * k, d * k, (2 + r() * 5) * k)
    else B.fillRect(x * k, y * k, (3 + r() * 9) * k, d * k)
  }
  const tex = (c: HTMLCanvasElement, srgb = false): T.Texture => {
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.setScalar(1 / (UV_KROK * DLAZDICE))
    t.anisotropy = 8
    if (srgb) t.colorSpace = T.SRGBColorSpace
    return t
  }
  return {
    barva: tex(B.canvas, true),
    normala: tex(normaly(V, n, cisty ? 2.2 : 3.4), false),
    drsnost: tex(D.canvas),
  }
}

type Sada = ReturnType<typeof desky>
/** textury jsou společné všem lodím jednoho stylu (a jednoho vykreslovače) */
export class Povrchy {
  private sady = new Map<Styl, Sada>()
  constructor(private telefon: boolean) {}
  sada(styl: Styl): Sada {
    let s = this.sady.get(styl)
    if (!s) this.sady.set(styl, s = desky(styl, this.telefon ? 512 : 1024))
    return s
  }
  zlikviduj(): void {
    for (const s of this.sady.values()) for (const t of Object.values(s)) t.dispose()
    this.sady.clear()
  }
}

/** světla podle strany: okna, uzly, pohon, šachty (barva a jas) */
const SVETLA: Record<Zar, Record<'okna' | 'uzly' | 'pohon' | 'sachta', [number, number]>> = {
  avalon: { okna: [0xffe6bd, 2.1], uzly: [0x86d4ff, 2.6], pohon: [0x8fdcff, 5], sachta: [0x7dffc6, 2.6] },
  imperium: { okna: [0xffc27a, 1.7], uzly: [0xffa468, 2.6], pohon: [0xffb27a, 5], sachta: [0xff5a34, 2.6] },
  civil: { okna: [0xffd9a6, 1.9], uzly: [0xf2e6c4, 2.2], pohon: [0xffe2b8, 4.4], sachta: [0xffd070, 2.2] },
}

export interface Vzhled {
  styl: Styl
  /** nátěr nad texturou; chybí = základ stylu */
  nater?: number
}

/** materiály jedné lodi podle jmen v glb; trup dostane i vrstvu poškození */
export function materialyLodi(v: Vzhled, zar: Zar, povrchy: Povrchy, u: Uniformy): Record<string, T.Material> {
  const { barva, normala, drsnost } = povrchy.sada(v.styl)
  const cisty = v.styl === 'avalon'
  const svit = (c: number, k: number): T.MeshBasicMaterial =>
    new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })
  const s = SVETLA[zar]
  // avalonský trup v rukou protivníka: tentýž plech, jen zašlý
  const zakladni = cisty ? (zar === 'avalon' ? 0x9aa7b4 : 0x968d80) : 0xcac0b2
  return {
    trup: sPoskozenim(new T.MeshStandardMaterial({
      color: v.nater ?? zakladni,
      map: barva, normalMap: normala, roughnessMap: drsnost, vertexColors: true,
      metalness: cisty ? 0.5 : 0.42, roughness: 1, envMapIntensity: 0.9,
      normalScale: new T.Vector2(0.8, 0.8),
    }), u, 'pevny'),
    tma: sPoskozenim(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.42 }), u, 'pevny'),
    okna: sPoskozenim(svit(...s.okna), u, 'okna'),
    uzly: sPoskozenim(svit(...s.uzly), u, 'stav'),
    pohon: sPoskozenim(svit(...s.pohon), u, 'pohon'),
    svetla: sPoskozenim(svit(0xff4a30, 3), u, 'pohon'),
    sachta: sPoskozenim(svit(...s.sachta), u, 'stav'),
  }
}
