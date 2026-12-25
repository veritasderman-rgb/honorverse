/** Štítky v DOM: přichycené k bodu ve scéně, při shluku se odsouvají, vodicí čárka ukazuje zpět na svaz. */
import * as T from 'three'

export interface Stitek {
  klic: string
  html: string
  trida: string
  bod: T.Vector3
  /** poloměr objektu ve scéně, štítek se drží za ním */
  polomer: number
  dulezitost: number
  svaz?: string
  /** drobný popisek přímo na bodu; když se nevejde, zmizí */
  drobny?: boolean
  /** kterou volbu místa zkusit první (index do VOLBY) */
  prvni?: number
}
interface Zivy { s: Stitek; el: HTMLElement; html: string; trida: string; w: number; h: number; x: number; y: number; ma: boolean; volba: number; videt: boolean; ax: number; ay: number; tx: number; ty: number }
export interface Vyrez { x0: number; y0: number; x1: number; y1: number }

const STYL = `
.vp{position:absolute;inset:0;overflow:hidden;pointer-events:none;font:600 12px/1.25 'VA Fira',system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#eaf4ff;user-select:none;-webkit-user-select:none}
.vp svg.vp-v{position:absolute;inset:0;width:100%;height:100%}
.vp-v path{fill:none;stroke-width:1.2;stroke-opacity:.85}
.vp-s{position:absolute;left:0;top:0;white-space:nowrap;will-change:transform;visibility:hidden}
.vp-sv{display:flex;align-items:center;gap:5px;padding:3px 7px 3px 6px;background:rgba(5,11,20,.8);border-left:2px solid var(--b);border-radius:2px;font-variant-numeric:tabular-nums}
.vp-sv svg{width:14px;height:14px;fill:var(--b);flex:none}
.vp-sv svg.f{width:13px;height:13px;fill:#b9cad9}
.vp-hrac{--b:#49b0ff}.vp-souper{--b:#ff5638}
.vp-souper.vp-sv{font-size:11px;font-weight:500;gap:4px;padding:1px 5px 1px 4px}
.vp-souper.vp-sv svg{width:12px;height:12px}.vp-souper.vp-sv svg.f{width:11px;height:11px}
.vp-souper.vp-sv .ot{width:13px;height:13px;font-size:10px}
.vp-sv.vyb{background:rgba(38,27,4,.9);border-left-color:#ffc857;box-shadow:0 0 0 1px rgba(255,200,87,.55)}
.vp-sv.cil{box-shadow:0 0 0 1px #ffc857}
.vp-sv.utek{opacity:.6}
.vp-sv .hv{color:#ffc857;font-size:13px;line-height:1}
.vp-sv .hl{color:#9fd0f5;font-size:10px;line-height:1}
.vp-sv .ot{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#ffc857;color:#1a1204;font-weight:800;font-size:11px}
.vp-c{padding:2px 6px;border-radius:2px;background:rgba(5,11,20,.82);font-size:12px;text-align:center}
.vp-dobre{color:#7ff0a8}.vp-zle{color:#ff9480}.vp-nic{color:#b9cad9}.vp-zlato{color:#ffd787}
.vp-t{font-size:11px;font-weight:500;color:#8fb3d1;text-shadow:0 0 4px #02060c,0 0 2px #02060c}
.vp-t.vp-zle{color:#ff9f8c;font-weight:700}
.vp-t.vyb{color:#ffd787;font-weight:700}
`

export class Stitky {
  readonly koren = document.createElement('div')
  private styl = document.createElement('style')
  private mapa = new Map<string, Zivy>()
  private poradi: Zivy[] = []
  private cary: SVGPathElement[] = []
  private dcary = ['', '']
  constructor(rodic: HTMLElement) {
    this.styl.textContent = STYL; document.head.append(this.styl)
    this.koren.className = 'vp'; this.koren.setAttribute('aria-hidden', 'true')
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'vp-v')
    for (const b of ['#49b0ff', '#ff5638']) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'path'); c.setAttribute('stroke', b); svg.append(c); this.cary.push(c) }
    this.koren.append(svg); rodic.append(this.koren)
  }
  nastav(seznam: Stitek[]) {
    const jsou = new Set<string>(), merit: Zivy[] = []
    for (const s of seznam) {
      jsou.add(s.klic)
      let z = this.mapa.get(s.klic)
      if (!z) {
        const el = document.createElement('div')
        z = { s, el, html: '', trida: '', w: 0, h: 0, x: 0, y: 0, ma: false, volba: 0, videt: false, ax: 0, ay: 0, tx: 0, ty: 0 }
        this.mapa.set(s.klic, z); this.koren.append(el)
      }
      z.s = s
      if (z.html !== s.html || z.trida !== s.trida) { z.el.className = 'vp-s ' + s.trida; z.el.innerHTML = s.html; z.html = s.html; z.trida = s.trida; merit.push(z) }
    }
    for (const [k, z] of this.mapa) if (!jsou.has(k)) { z.el.remove(); this.mapa.delete(k) }
    for (const z of merit) { z.w = z.el.offsetWidth; z.h = z.el.offsetHeight }
    this.poradi = [...this.mapa.values()].sort((a, b) => b.s.dulezitost - a.s.dulezitost)
  }
  snimek(kamera: T.PerspectiveCamera, w: number, h: number, v: Vyrez, dt: number) {
    const mer = h / (2 * Math.tan((kamera.fov * Math.PI) / 360)), hotove: Zivy[] = [], q = 1 - Math.exp(-dt * 18)
    const d = ['', '']
    for (const z of this.poradi) {
      B.copy(z.s.bod).applyMatrix4(kamera.matrixWorldInverse)
      const hloubka = -B.z
      let videt = hloubka > 5
      if (videt) {
        B.applyMatrix4(kamera.projectionMatrix)
        z.ax = (B.x * 0.5 + 0.5) * w; z.ay = (0.5 - B.y * 0.5) * h
        videt = z.ax > -30 && z.ax < w + 30 && z.ay > -30 && z.ay < v.y1 + 40
      }
      if (videt) {
        const r = Math.min((z.s.polomer * mer) / hloubka, 150) + 5
        const nej = this.umisti(z, r, v, hotove)
        if (nej < 0) videt = false
      }
      if (videt !== z.videt) { z.videt = videt; z.el.style.visibility = videt ? 'visible' : 'hidden'; if (!videt) z.ma = false }
      if (!videt) continue
      hotove.push(z)
      // plynule se posouvá jen odstup od svazu, ne štítek sám, jinak by se při otáčení opožďoval
      const ox = z.tx - z.ax, oy = z.ty - z.ay
      if (!z.ma) { z.x = ox; z.y = oy; z.ma = true } else { z.x += (ox - z.x) * q; z.y += (oy - z.y) * q }
      const x = z.ax + z.x, y = z.ay + z.y
      z.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      if (z.s.svaz && !z.s.drobny) {
        const bx = T.MathUtils.clamp(z.ax, x, x + z.w), by = T.MathUtils.clamp(z.ay, y, y + z.h)
        if (Math.hypot(bx - z.ax, by - z.ay) > 7) d[z.trida.includes('souper') ? 1 : 0] += `M${bx.toFixed(1)} ${by.toFixed(1)}L${z.ax.toFixed(1)} ${z.ay.toFixed(1)}`
      }
    }
    d.forEach((x, i) => { if (x !== this.dcary[i]) { this.dcary[i] = x; this.cary[i].setAttribute('d', x) } })
  }
  /** Vybere volné místo kolem bodu. Minulá volba má přednost, ať štítky neposkakují. */
  private umisti(z: Zivy, r: number, v: Vyrez, hotove: Zivy[]): number {
    let nej = -1, nejCena = Infinity
    const poc = z.s.drobny ? 5 : VOLBY.length
    for (let k = -1; k < poc; k++) {
      const i = k < 0 ? z.volba : k
      if (i >= poc) continue
      const [vx, vy, dal, bokem = 0] = VOLBY[i], rr = z.s.drobny ? 6 + dal * 14 : r + dal * (z.h + G + 1)
      let x = z.ax + vx * (rr + z.w / 2 + bokem * (z.w + G + 1)) - z.w / 2, y = z.ay + vy * (rr + z.h / 2) - z.h / 2
      if (z.s.drobny && i === 0) { x = z.ax - z.w / 2; y = z.ay - z.h / 2 }
      const cx = T.MathUtils.clamp(x, v.x0, Math.max(v.x0, v.x1 - z.w)), cy = T.MathUtils.clamp(y, v.y0, Math.max(v.y0, v.y1 - z.h))
      let cena = (i === (z.s.prvni ?? 0) ? 0 : i * 6 + 6) + (Math.abs(cx - x) + Math.abs(cy - y)) * 0.6 + (k < 0 && z.ma ? -9 : 0), kryje = false
      for (const o of hotove) {
        const px = Math.min(cx + z.w + G, o.tx + o.w) - Math.max(cx - G, o.tx), py = Math.min(cy + z.h + G, o.ty + o.h) - Math.max(cy - G, o.ty)
        if (px > 0 && py > 0) { cena += 200 + px * py; kryje = true }
      }
      if (kryje && z.s.drobny) continue
      if (cena < nejCena) { nejCena = cena; nej = i; z.tx = cx; z.ty = cy }
      if (cena <= 0) break
    }
    if (nej >= 0) z.volba = nej
    return nej
  }
  /** Štítek svazu pod bodem obrazu. */
  podBodem(x: number, y: number, vule: number): string | null {
    for (const z of this.poradi) if (z.videt && z.s.svaz && !z.s.drobny && x > z.ax + z.x - vule && x < z.ax + z.x + z.w + vule && y > z.ay + z.y - vule && y < z.ay + z.y + z.h + vule) return z.s.svaz
    return null
  }
  ukaz(ano: boolean) { this.koren.style.display = ano ? '' : 'none' }
  znicit() { this.koren.remove(); this.styl.remove(); this.mapa.clear() }
}
const B = new T.Vector3()
/** nejmenší mezera mezi štítky v px */
const G = 6
/** směr x, y, kolikáté patro a o kolik šířek dál do strany */
const VOLBY: [number, number, number, number?][] = [
  [0, -1, 0], [0, 1, 0], [1, -0.4, 0], [-1, -0.4, 0], [0.7, -1, 0], [-0.7, -1, 0], [0.7, 1, 0], [-0.7, 1, 0],
  [0, -1, 1], [0, 1, 1], [1, -1, 1], [-1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, -1, 2], [0, 1, 2], [1, -1, 2], [-1, -1, 2], [0, -1, 3], [0, -1, 4], [1, -1, 3], [-1, -1, 3],
  [1, 0, 0, 1], [-1, 0, 0, 1], [1, -1, 0, 1], [-1, -1, 0, 1], [1, 1, 0, 1], [-1, 1, 0, 1], [1, 0, 0, 2], [-1, 0, 0, 2], [1, -1, 1, 1], [-1, -1, 1, 1],
]
