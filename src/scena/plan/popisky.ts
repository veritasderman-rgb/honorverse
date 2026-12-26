/** Jména svazů při přehrávání: ve filmu jen aktéři záběru, při volné kameře všichni ve zkratce. */
import * as T from 'three'
import type { Flotila, SvazScena } from '../lode/flotila'
import { cisty, IK_TRIDY, svg } from './ikony'
import { Stitky, type Stitek } from './stitky'

export class Popisky {
  private st: Stitky; private zapnuto = false; private za = 0
  constructor(rodic: HTMLElement, private fl: Flotila) { this.st = new Stitky(rodic); this.st.ukaz(false) }
  private stitek(s: SvazScena, dulezity: boolean): Stitek {
    const h = (jm: boolean) => `${s.vlajkova ? '<span class="hv">★</span>' : ''}${svg(IK_TRIDY[s.trida])}${jm ? `<span>${cisty(s.jmeno)}</span>` : ''}<span>${s.zivych}</span>`
    return { klic: s.id, svaz: s.id, bod: s.poloha.clone(), polomer: Math.min(s.polomer, 150), dulezitost: dulezity ? 90 : s.vlajkova ? 60 : 40, trida: `vp-sv vp-${s.strana}${s.stav === 'utek' ? ' utek' : ''}`, html: h(true), kratky: h(false) }
  }
  /** akteri = koho popsat; null = všechny; prázdné = nikoho. */
  snimek(kam: T.PerspectiveCamera, w: number, h: number, dole: number, akteri: (SvazScena | null)[] | null, dt: number) {
    const chci = !akteri || akteri.length > 0
    if (chci !== this.zapnuto) { this.zapnuto = chci; this.st.ukaz(chci); this.za = 0 }
    if (!chci) return
    this.za -= dt
    if (this.za <= 0) {
      this.za = 0.12
      const z = this.fl.svazy.filter((s) => s.vid > 0.5 && s.zivych > 0 && (!akteri || akteri.includes(s)))
      this.st.nastav(z.map((s) => this.stitek(s, !!akteri)))
    }
    this.st.sleduj((id, v) => { const s = this.fl.podle.get(id); if (s) v.copy(s.poloha) })
    this.st.snimek(kam, w, h, { x0: 8, y0: 52, x1: w - 8, y1: h - dole }, dt, !akteri)
  }
  skryj() { if (this.zapnuto) { this.zapnuto = false; this.st.ukaz(false) } }
  znicit() { this.st.znicit() }
}
