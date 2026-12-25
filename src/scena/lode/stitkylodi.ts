/** Štítky pojmenovaných lodí: zblízka, při najetí na svaz a ve filmu. Nejvýš šest naráz, nikdy přes sebe. */
import * as T from 'three'
import type { Flotila } from './flotila'
import type { Jmena, Zaznam } from './jmena'

const NEJVIC = 6
const STYL = `.sl-j{position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .25s;white-space:nowrap;text-align:center;font:600 12px/1.15 'VA Fira',system-ui,sans-serif;color:#e8f2fb;text-shadow:0 0 3px #000,0 1px 5px #000;will-change:transform}
.sl-j b{display:block;font:400 15px/1.1 'VA Anton','Arial Narrow',sans-serif;letter-spacing:.06em}.sl-j i{font-style:normal;opacity:.75;font-size:11px}.sl-j::after{content:'';display:block;width:1px;height:12px;margin:2px auto 0;background:currentColor;opacity:.55}
.sl-j.vl{color:#ffd57a}.sl-j.padla{color:#ff8a70}.sl-j.padla b{text-decoration:line-through;text-decoration-thickness:1px}`
const cisty = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export class StitkyLodi {
  private kde: HTMLElement; private styl = document.createElement('style'); private okna: { el: HTMLElement; id: string }[] = []
  /** svaz, na který hráč ukazuje */
  najety: string | null = null
  private padle = new Map<string, { t: number; p: T.Vector3 }>(); private p = new T.Vector3(); private zije = new Set<string>(); private svazy = new Set<string>()
  constructor(rodic: HTMLElement, private fl: Flotila, private jm: Jmena) {
    this.styl.textContent = STYL; this.kde = document.createElement('div'); this.kde.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3'; this.kde.setAttribute('aria-hidden', 'true'); rodic.append(this.styl, this.kde)
    for (let i = 0; i < NEJVIC; i++) { const el = document.createElement('div'); el.className = 'sl-j'; this.kde.append(el); this.okna.push({ el, id: '' }) }
  }
  /** film: hrdina = číslo lodi, na kterou se záběr dívá, svazy = aktéři; null = volná kamera. */
  snimek(kam: T.PerspectiveCamera, w: number, h: number, dole: number, film: { hrdina: number; svazy: Set<string> } | null, cas: number) {
    const { fl, jm } = this, naPx = h / (2 * Math.tan((kam.fov * Math.PI) / 360)), chci: { z: Zaznam; v: number; x: number; y: number; padla: boolean }[] = []
    for (const z of jm.zaznamy) {
      const s = fl.podle.get(z.svaz); if (!s || s.vid < 0.9) continue
      const ziva = fl.zivy[z.j] === 1; let padla = false
      if (ziva) { fl.poloha(z.j, this.p); this.zije.add(z.lod.id); this.padle.delete(z.lod.id) } else {
        // padlou loď jméno ještě chvíli doprovodí
        if (this.zije.delete(z.lod.id)) this.padle.set(z.lod.id, { t: cas, p: fl.poloha(z.j, new T.Vector3()) })
        const q = this.padle.get(z.lod.id); if (!q || cas - q.t > 3.5) continue
        const vr = fl.vraky.find((x) => x.svaz === s && x.lod === z.lod.index); this.p.copy(vr ? vr.p : q.p); padla = true
      }
      const vz = this.p.distanceTo(kam.position), px = (s.delka / Math.max(1, vz)) * naPx
      let v = Math.min(260, px) + (z.lod.vlajkova ? 40 : 0) + (padla ? 500 : 0)
      if (film) { if (z.j === film.hrdina) v += 1000; else if (film.svazy.has(z.svaz)) v += 200; else if (px < 60) continue; if (px < 22 && z.j !== film.hrdina) continue }
      else if (z.svaz === this.najety) v += 400; else if (px < 70 && !padla) continue
      this.p.y += s.delka * 0.2; this.p.project(kam); if (this.p.z > 1) continue
      const x = (this.p.x * 0.5 + 0.5) * w, y = (0.5 - this.p.y * 0.5) * h; if (x < 50 || x > w - 50 || y < 60 || y > h - dole) continue
      chci.push({ z, v, x, y, padla })
    }
    chci.sort((a, b) => b.v - a.v); const ven: typeof chci = []
    for (const c of chci) { if (ven.length >= NEJVIC) break; if (!ven.some((o) => Math.abs(o.x - c.x) < 118 && Math.abs(o.y - c.y) < 40)) ven.push(c) }
    // okno drží svou loď, aby se jména nepřehazovala
    for (const o of this.okna) if (o.id && !ven.some((c) => c.z.lod.id === o.id)) { o.el.style.opacity = '0'; o.id = '' }
    this.svazy.clear(); for (const c of ven) {
      this.svazy.add(c.z.svaz)
      const id = c.z.lod.id; let o = this.okna.find((x) => x.id === id)
      if (!o) { o = this.okna.find((x) => !x.id)!; o.id = id; o.el.innerHTML = `<b>${c.z.lod.vlajkova ? '★ ' : ''}${cisty(c.z.lod.jmeno)}</b><i>${cisty(c.z.lod.kapitan)}</i>`; o.el.style.opacity = '1' }
      const t = `sl-j${c.z.lod.vlajkova ? ' vl' : ''}${c.padla ? ' padla' : ''}`; if (o.el.className !== t) o.el.className = t
      o.el.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) translate(-50%,-100%)`
    }
  }
  /** Má svaz právě vidět jméno některé své lodi? Pak jeho vlastní štítek jen překáží. */
  maSvaz(id: string) { return this.svazy.has(id) }
  skryj() { this.svazy.clear(); for (const o of this.okna) if (o.id) { o.el.style.opacity = '0'; o.id = '' } }
  znicit() { this.kde.remove(); this.styl.remove() }
}
