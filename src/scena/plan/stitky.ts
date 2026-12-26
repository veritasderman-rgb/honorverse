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
  /** úspornější podoba, když se plná nevejde */
  kratky?: string
  /** mimo obraz se nepřestane kreslit, přichytí se na kraj */
  drz?: boolean
  /** drobný popisek přímo na bodu; když se nevejde, zmizí */
  drobny?: boolean
  /** štítek křídla: smí dál od bodu, vyhne se i lodím a k bodu vede čárka */
  daleko?: boolean
  /** kterou volbu místa zkusit první (index do VOLBY) */
  prvni?: number
}
interface Zivy { s: Stitek; el: HTMLElement; html: string; kr: string; trida: string; w: number; h: number; plna: number; uzka: number; zkracen: boolean; mimo: string; x: number; y: number; ma: boolean; volba: number; videt: boolean; ax: number; ay: number; tx: number; ty: number }
export interface Vyrez { x0: number; y0: number; x1: number; y1: number }

const STYL = `
.vp{position:absolute;inset:0;overflow:hidden;pointer-events:none;font:600 12px/1.25 'VA Fira',system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#eaf4ff;user-select:none;-webkit-user-select:none}
.vp svg.vp-v{position:absolute;inset:0;width:100%;height:100%}
.vp-v path{fill:none;stroke-width:1.2;stroke-opacity:.45}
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
@media (prefers-reduced-motion:no-preference){.vp-sv svg.kou.ted{animation:vp-kou 1s ease-in-out infinite alternate}@keyframes vp-kou{to{filter:drop-shadow(0 0 7px var(--k)) brightness(1.4)}}}
.vp-sv svg.kou{fill:var(--k);width:12px;height:12px}.vp-sv svg.kou.pry{fill:none;stroke:var(--k);stroke-width:1.5;opacity:.45}.vp-sv svg.kou.ted{width:15px;height:15px;filter:drop-shadow(0 0 4px var(--k))}
.vp-sv[data-mimo]{opacity:.82}.vp-sv[data-mimo]::before,.vp-sv[data-mimo]::after{color:var(--b);font-size:10px;line-height:1}
.vp-sv[data-mimo=l]::before{content:'◀'}.vp-sv[data-mimo=p]::after{content:'▶'}.vp-sv[data-mimo=n]::before{content:'▲'}.vp-sv[data-mimo=d]::before{content:'▼'}
.vp-k{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;border-left:2px solid #ff5638;padding:2px 6px 2px 5px}.vp-k.vyb{box-shadow:0 0 0 1px #ffc857;border-left-color:#ffc857}.vp-k .cil{color:#ffc857;font-size:10px;font-weight:400}
.vp-k .pr{display:block;width:34px;height:4px;background:rgba(255,255,255,.18);border-radius:1px;overflow:hidden}.vp-k .pr u{display:block;height:100%;background:#ff8a5c}
.vp-sv.tlum{opacity:.5;font-size:11px;padding:1px 4px;gap:3px;background:rgba(5,11,20,.55)}
.vp-plocha{font-size:14px;font-weight:700;letter-spacing:.01em;text-align:center;text-shadow:0 0 6px #02060c,0 0 3px #02060c,0 1px 2px #02060c}
.vp-plocha small{display:block;font-size:12px;font-weight:500;color:#d5e1ec}
.vp-zelena{color:#7ff0a8}.vp-modra{color:#8ccaff}.vp-zlata{color:#ffd787}.vp-cerv{color:#ff9f8c}
.vp-vlastni{--b:#ffc857}.vp-sv svg.zn{fill:#49b0ff}.vp-sv .ns{color:#ffc857;font-weight:700}
.vp-kr{font-size:14px;font-weight:800;gap:7px;padding:5px 10px 5px 8px;border-left-width:4px;background:rgba(5,14,28,.9)}.vp-kr span+span{color:#b9d8f5;font-weight:600}.vp-kr.vyb{box-shadow:0 0 0 2px #ffc857}
.vp-patro{padding:3px 9px;border-left:3px solid #3f5a84;background:rgba(5,11,20,.78);font-size:12.5px;font-weight:500;color:#c6d5e4}.vp-patro b{font-weight:800;margin-right:6px;color:#eaf4ff}
.vp-patro small{display:block;max-width:230px;white-space:normal;font-size:12px;line-height:1.3}
.vp-patro.vyb{border-left-color:#ffc857;background:rgba(38,27,4,.9)}.vp-patro.vyb b{color:#ffd787}
.vp-sv .cl{display:inline-flex;align-items:center;gap:3px}.vp-sv.skup{gap:9px}.vp-sv .hro{color:#ff9480;font-weight:700;margin-left:-3px}
.vp-sv .zas{color:#7ff0a8;font-weight:800}.vp-sv.dostrel{box-shadow:0 0 0 1px #7ff0a8}
.vp-sv svg.ohr{width:15px;height:15px;fill:#ff9480}.vp-sv.ohrozeny{box-shadow:0 0 0 1px #ff5638}
.vp-uzel{display:flex;gap:6px}.vp-uzel i{font-style:normal;font-variant-numeric:tabular-nums}
.vp i.lep,.vp .lep{color:#7ff0a8}.vp i.hor,.vp .hor{color:#ff9480}.vp i.nic,.vp .nic{color:#93a7ba;font-weight:500}
.vp-listek{position:absolute;left:0;top:0;z-index:3;visibility:hidden;padding:6px 10px 7px;background:rgba(6,12,22,.95);border:1px solid #3c5178;border-radius:4px;font-size:13px;line-height:1.4;white-space:nowrap;font-variant-numeric:tabular-nums}
.vp-listek p{margin:0 0 2px;color:#ffd787}.vp-listek div{display:flex;align-items:baseline;gap:6px;font-weight:500}.vp-listek span{min-width:48px;color:#b9cad9}.vp-listek s{color:#93a7ba;text-decoration:none}.vp-listek em{font-style:normal;color:#93a7ba}.vp-listek b{font-size:16px;font-weight:800}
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
  private lis = document.createElement('div'); private lisHtml = ''
  /** Plochy rozhraní nad scénou (data-prekazka), kam štítky nesmí. */
  private prekazky: { tx: number; ty: number; w: number; h: number }[] = []; private kdyPrekazky = 0; private spodek = Infinity
  constructor(rodic: HTMLElement) {
    this.styl.textContent = STYL; document.head.append(this.styl)
    this.koren.className = 'vp'; this.koren.setAttribute('aria-hidden', 'true')
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'vp-v')
    for (const b of ['#49b0ff', '#ff5638']) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'path'); c.setAttribute('stroke', b); svg.append(c); this.cary.push(c) }
    this.lis.className = 'vp-listek'
    this.koren.append(svg, this.lis); rodic.append(this.koren)
  }
  /** svazy, přes které se štítky křídel nelepí */
  lode: { bod: T.Vector3; polomer: number }[] = []
  private lodeNaObraze: { x: number; y: number; r: number }[] = []
  nastav(seznam: Stitek[]) {
    const jsou = new Set<string>(), merit: Zivy[] = []
    for (const s of seznam) {
      jsou.add(s.klic)
      let z = this.mapa.get(s.klic)
      if (!z) {
        const el = document.createElement('div')
        z = { s, el, html: '', kr: '', trida: '', w: 0, h: 0, plna: 0, uzka: 0, zkracen: false, mimo: '', x: 0, y: 0, ma: false, volba: 0, videt: false, ax: 0, ay: 0, tx: 0, ty: 0 }
        this.mapa.set(s.klic, z); this.koren.append(el)
      }
      z.s = s
      if (z.html !== s.html || z.trida !== s.trida || z.kr !== (s.kratky ?? '')) { z.el.className = 'vp-s ' + s.trida; z.html = s.html; z.kr = s.kratky ?? ''; z.trida = s.trida; merit.push(z) }
    }
    for (const [k, z] of this.mapa) if (!jsou.has(k)) { z.el.remove(); this.mapa.delete(k) }
    // obě podoby se změří naráz, ať se rozvržení nepočítá pro každý štítek zvlášť
    for (const z of merit) if (z.kr) z.el.innerHTML = z.kr
    for (const z of merit) if (z.kr) z.uzka = z.el.offsetWidth
    for (const z of merit) z.el.innerHTML = z.html
    for (const z of merit) { z.plna = z.el.offsetWidth; z.h = z.el.offsetHeight }
    for (const z of merit) { if (!z.kr) z.zkracen = false; if (z.zkracen) z.el.innerHTML = z.kr; z.w = z.zkracen ? z.uzka : z.plna }
    this.poradi = [...this.mapa.values()].sort((a, b) => b.s.dulezitost - a.s.dulezitost)
  }
  /** Lístek u kurzoru; nad prstem, u myši vpravo dole, vždy celý ve volné ploše. */
  listek(l: { html: string; x: number; y: number; dotyk: boolean; vyrez: Vyrez } | null) {
    if (!l) { if (this.lisHtml) { this.lisHtml = ''; this.lis.style.visibility = 'hidden' } return }
    if (l.html !== this.lisHtml) { this.lisHtml = l.html; this.lis.innerHTML = l.html; this.lis.style.visibility = 'visible' }
    const w = this.lis.offsetWidth, h = this.lis.offsetHeight, v = { ...l.vyrez, y1: Math.min(l.vyrez.y1, this.spodek) }
    let x = l.dotyk ? l.x - w / 2 : l.x + 20, y = l.dotyk ? l.y - h - 56 : l.y + 18
    if (!l.dotyk && x + w > v.x1) x = l.x - w - 16
    if (!l.dotyk && y + h > v.y1) y = l.y - h - 14
    if (l.dotyk && y < v.y0) { y = Math.max(v.y0, l.y - h / 2); x = l.x > (v.x0 + v.x1) / 2 ? l.x - w - 50 : l.x + 50 }
    x = Math.max(v.x0, Math.min(v.x1 - w, x)); y = Math.max(v.y0, Math.min(v.y1 - h, y))
    this.lis.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
  }
  /** Štítek podle začátku klíče pod bodem. */
  klicPod(x: number, y: number, zacatek: string, vule: number): string | null {
    for (const z of this.poradi) if (z.videt && z.s.klic.startsWith(zacatek) && x > z.ax + z.x - vule && x < z.ax + z.x + z.w + vule && y > z.ay + z.y - vule && y < z.ay + z.y + z.h + vule) return z.s.klic
    return null
  }
  private zmerPrekazky() {
    const t = performance.now(); if (t < this.kdyPrekazky) return
    this.kdyPrekazky = t + 250
    const k = this.koren.getBoundingClientRect(); this.prekazky = []
    const l = document.querySelector('[data-spodek]'); this.spodek = l ? l.getBoundingClientRect().top - k.top - 4 : Infinity
    for (const e of document.querySelectorAll('[data-prekazka]')) { const r = e.getBoundingClientRect(); if (r.width && r.height) this.prekazky.push({ tx: r.left - k.left, ty: r.top - k.top, w: r.width, h: r.height }) }
  }
  /** Přepíše jen polohy, texty zůstanou. */
  sleduj(f: (svaz: string, bod: T.Vector3) => void) { for (const z of this.poradi) if (z.s.svaz) f(z.s.svaz, z.s.bod) }
  snimek(kamera: T.PerspectiveCamera, w: number, h: number, v: Vyrez, dt: number, kraj = true) {
    const mer = h / (2 * Math.tan((kamera.fov * Math.PI) / 360)), hotove: Zivy[] = [], q = 1 - Math.exp(-dt * 18)
    const d = ['', '']
    this.zmerPrekazky()
    if (this.spodek < v.y1) v = { ...v, y1: Math.max(v.y0 + 40, this.spodek) }
    this.lodeNaObraze = this.lode.flatMap((l) => {
      B.copy(l.bod).applyMatrix4(kamera.matrixWorldInverse); const hl = -B.z; if (hl < 5) return []
      return [{ x: w / 2 + B.x * mer / hl, y: h / 2 - B.y * mer / hl, r: Math.min(90, l.polomer * mer / hl) + 6 }]
    })
    for (const z of this.poradi) {
      B.copy(z.s.bod).applyMatrix4(kamera.matrixWorldInverse)
      const hloubka = -B.z
      let videt = hloubka > 5, mimo = ''
      if (z.s.svaz || z.s.drz) {
        // svaz mimo obraz se drží na kraji a šipkou ukazuje, kam se otočit
        const f = 1 / Math.max(5, Math.abs(hloubka)), k = mer * f; let x = w / 2 + B.x * k, y = h / 2 - B.y * k
        if (hloubka <= 5) { const l = Math.max(1, Math.hypot(B.x, B.y)); x = w / 2 + (B.x / l) * 9 * w; y = h / 2 - (B.y / l) * 9 * h }
        z.ax = x; z.ay = y
        mimo = x < v.x0 - 12 ? 'l' : x > v.x1 + 12 ? 'p' : y < v.y0 - 24 ? 'n' : y > v.y1 + 30 ? 'd' : ''
        if (mimo) { z.ax = T.MathUtils.clamp(x, v.x0, v.x1); z.ay = T.MathUtils.clamp(y, v.y0, v.y1) }
        videt = kraj || !mimo
        if (!z.s.svaz) mimo = ''
      } else if (videt) {
        B.applyMatrix4(kamera.projectionMatrix)
        z.ax = (B.x * 0.5 + 0.5) * w; z.ay = (0.5 - B.y * 0.5) * h
        videt = z.ax > -30 && z.ax < w + 30 && z.ay > -30 && z.ay < v.y1 + 40
      }
      if (videt) {
        const r = mimo ? 4 : Math.min((z.s.polomer * mer) / hloubka, 150) + 5
        // nejdřív plný štítek, když se tísní, tak zkrácený, a když ani ten ne, schová se (lodě jsou vidět dál)
        z.w = z.plna; let cena = z.s.daleko ? this.umistiDaleko(z, r, v, hotove) : this.umisti(z, r, v, hotove), zkratit = false
        if (z.kr && cena >= (z.zkracen ? 150 : 200)) { z.w = z.uzka; cena = this.umisti(z, r, v, hotove); zkratit = true }
        if (zkratit !== z.zkracen) { z.zkracen = zkratit; z.el.innerHTML = zkratit ? z.kr : z.html }
        // vedlejší štítek radši zmizí, než aby kryl jiný; lodě jsou vidět dál a jméno ukáže najetí
        if (cena === Infinity || (cena >= 200 && z.s.dulezitost < 50) || (cena >= 200 + z.w * z.h * 0.25 && z.s.dulezitost < 80)) videt = false
        if (mimo !== z.mimo) { z.mimo = mimo; if (mimo) z.el.dataset.mimo = mimo; else delete z.el.dataset.mimo }
      }
      if (videt !== z.videt) { z.videt = videt; z.el.style.visibility = videt ? 'visible' : 'hidden'; if (!videt) z.ma = false }
      if (!videt) continue
      hotove.push(z)
      // plynule se posouvá jen odstup od svazu, ne štítek sám, jinak by se při otáčení opožďoval
      const ox = z.tx - z.ax, oy = z.ty - z.ay
      if (!z.ma) { z.x = ox; z.y = oy; z.ma = true } else { z.x += (ox - z.x) * q; z.y += (oy - z.y) * q }
      const x = z.ax + z.x, y = z.ay + z.y
      z.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      if ((z.s.svaz || z.s.daleko) && !z.s.drobny && !mimo && !z.trida.includes('tlum')) {
        const bx = T.MathUtils.clamp(z.ax, x, x + z.w), by = T.MathUtils.clamp(z.ay, y, y + z.h)
        if (Math.hypot(bx - z.ax, by - z.ay) > 7) d[z.trida.includes('souper') ? 1 : 0] += `M${bx.toFixed(1)} ${by.toFixed(1)}L${z.ax.toFixed(1)} ${z.ay.toFixed(1)}`
      }
    }
    d.forEach((x, i) => { if (x !== this.dcary[i]) { this.dcary[i] = x; this.cary[i].setAttribute('d', x) } })
  }
  /** Vybere volné místo kolem bodu a vrátí jeho cenu (200 a víc = kryje se s jiným). Minulá volba má přednost, ať štítky neposkakují. */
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
      for (const s of [this.prekazky, hotove]) for (const o of s) {
        const px = Math.min(cx + z.w + G, o.tx + o.w) - Math.max(cx - G, o.tx), py = Math.min(cy + z.h + G, o.ty + o.h) - Math.max(cy - G, o.ty)
        if (px > 0 && py > 0) { cena += 200 + px * py; kryje = true }
      }
      if (kryje && z.s.drobny) continue
      if (cena < nejCena) { nejCena = cena; nej = i; z.tx = cx; z.ty = cy }
      if (cena <= 0) break
    }
    if (nej >= 0) z.volba = nej
    return nejCena
  }
  /** Štítek křídla: nejbližší místo kolem, kde nekryje lodě, jiný štítek ani lištu. Místo drží, dokud není jiné znatelně lepší. */
  private umistiDaleko(z: Zivy, r: number, v: Vyrez, hotove: Zivy[]): number {
    let nej = 0, nejCena = Infinity
    for (let k = -1; k < SMERU * DALKY.length; k++) {
      const i = k < 0 ? Math.min(z.volba, SMERU * DALKY.length - 1) : k, u = (i % SMERU) / SMERU * Math.PI * 2, d = DALKY[Math.floor(i / SMERU)], sx = Math.sin(u), sy = -Math.cos(u)
      const x = z.ax + sx * (r + d + z.w / 2) - z.w / 2, y = z.ay + sy * (r + d + z.h / 2) - z.h / 2
      const cx = T.MathUtils.clamp(x, v.x0, Math.max(v.x0, v.x1 - z.w)), cy = T.MathUtils.clamp(y, v.y0, Math.max(v.y0, v.y1 - z.h))
      let cena = d * 0.7 + (Math.abs(cx - x) + Math.abs(cy - y)) * 2 - (k < 0 && z.ma ? 25 : 0) + (i % SMERU) * 0.1
      for (const s of [this.prekazky, hotove]) for (const o of s) if (Math.min(cx + z.w + G, o.tx + o.w) > Math.max(cx - G, o.tx) && Math.min(cy + z.h + G, o.ty + o.h) > Math.max(cy - G, o.ty)) cena += 400
      for (const l of this.lodeNaObraze) { const dx = l.x - T.MathUtils.clamp(l.x, cx, cx + z.w), dy = l.y - T.MathUtils.clamp(l.y, cy, cy + z.h), p = l.r - Math.hypot(dx, dy); if (p > 0) cena += 40 + p * 2 }
      if (cena < nejCena) { nejCena = cena; nej = i; z.tx = cx; z.ty = cy }
    }
    z.volba = nej
    return 0
  }
  /** Štítek svazu pod bodem obrazu. */
  podBodem(x: number, y: number, vule: number, ber?: (svaz: string) => boolean): string | null {
    for (const z of this.poradi) if (z.videt && (!ber || ber(z.s.svaz ?? '')) && z.s.svaz && !z.s.drobny && x > z.ax + z.x - vule && x < z.ax + z.x + z.w + vule && y > z.ay + z.y - vule && y < z.ay + z.y + z.h + vule) return z.s.svaz
    return null
  }
  /** Viditelné štítky na obrazovce. */
  obdelniky() { return this.poradi.flatMap((z) => (z.videt ? [{ x0: z.ax + z.x, y0: z.ay + z.y, x1: z.ax + z.x + z.w, y1: z.ay + z.y + z.h }] : [])) }
  ukaz(ano: boolean) { this.koren.style.display = ano ? '' : 'none' }
  znicit() { this.koren.remove(); this.styl.remove(); this.mapa.clear() }
}
const B = new T.Vector3()
/** nejmenší mezera mezi štítky v px */
const G = 6
/** směr x, y, kolikáté patro a o kolik šířek dál do strany */
const SMERU = 16, DALKY = [4, 30, 60, 95, 135, 180, 230]
const VOLBY: [number, number, number, number?][] = [
  [0, -1, 0], [0, 1, 0], [1, -0.4, 0], [-1, -0.4, 0], [0.7, -1, 0], [-0.7, -1, 0], [0.7, 1, 0], [-0.7, 1, 0],
  [0, -1, 1], [0, 1, 1], [1, -1, 1], [-1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, -1, 2], [0, 1, 2], [1, -1, 2], [-1, -1, 2], [0, -1, 3], [0, -1, 4], [1, -1, 3], [-1, -1, 3],
  [1, 0, 0, 1], [-1, 0, 0, 1], [1, -1, 0, 1], [-1, -1, 0, 1], [1, 1, 0, 1], [-1, 1, 0, 1], [1, 0, 0, 2], [-1, 0, 0, 2], [1, -1, 1, 1], [-1, -1, 1, 1],
]
