/** Zvuk tahové bitvy: krátké syntetické efekty na sběrnici efektů hry. Nic se nestahuje. */
import { AudioManager } from '../audio'
import type { Casy } from './casovani'

export class ZvukBitvy {
  private ton(f0: number, f1: number, d: number, g: number, typ: OscillatorType = 'sine', za = 0): void {
    const v = AudioManager.vystupZaberu()
    if (!v) return
    const o = v.ctx.createOscillator(), a = v.ctx.createGain(), t = v.ctx.currentTime + za
    o.type = typ
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d)
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(g, t + 0.008)
    a.gain.exponentialRampToValueAtTime(0.0005, t + d)
    o.connect(a).connect(v.vystup)
    o.start(t); o.stop(t + d + 0.05)
  }
  private sum(f0: number, f1: number, d: number, g: number, q = 0.8, za = 0): void {
    const v = AudioManager.vystupZaberu()
    if (!v) return
    const o = v.ctx.createBufferSource(), f = v.ctx.createBiquadFilter(), a = v.ctx.createGain(), t = v.ctx.currentTime + za
    o.buffer = v.sum; o.loop = true
    f.type = 'bandpass'; f.Q.value = q
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(f1, t + d)
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(g, t + 0.01)
    a.gain.exponentialRampToValueAtTime(0.0005, t + d)
    o.connect(f).connect(a).connect(v.vystup)
    o.start(t, Math.random()); o.stop(t + d + 0.05)
  }
  /** 0 = přesun, 1 = potvrzení, 2 = nejde to */
  ui(k: 0 | 1 | 2): void {
    if (k === 0) this.ton(520, 610, 0.07, 0.05, 'triangle')
    else if (k === 1) { this.ton(660, 660, 0.06, 0.06, 'triangle'); this.ton(990, 990, 0.09, 0.05, 'triangle', 0.06) } else this.ton(190, 140, 0.16, 0.07, 'square')
  }
  /** skok hyperprostorem */
  skok(): void { this.sum(80, 2400, 1.1, 0.3, 0.6); this.ton(55, 440, 1.0, 0.12, 'sawtooth'); this.sum(1800, 60, 1.6, 0.34, 0.4, 1.0); this.ton(180, 34, 1.5, 0.3, 'sine', 1.0) }
  /** loď je v tomhle plánu odepsaná */
  poplach(): void { for (let i = 0; i < 3; i++) { this.ton(392, 588, 0.42, 0.09, 'square', i * 0.52); this.ton(196, 294, 0.42, 0.06, 'sawtooth', i * 0.52) } }
  konec(vyhra: boolean): void {
    (vyhra ? [261.6, 329.6, 392, 523.3] : [220, 207.7, 174.6, 130.8]).forEach((f, i) => { this.ton(f, f, 1.4, 0.07, 'triangle', i * 0.16); this.ton(f / 2, f / 2, 1.6, 0.05, 'sawtooth', i * 0.16) })
  }
  /** co zaznělo mezi dvěma snímky přehrávky */
  useku(c: Casy, od: number, k: number): void {
    const ted = (t: number): boolean => t >= od && t < k
    if (c.pohyb[1] > 0.5 && ted(0.02)) { this.sum(90, 260, 1.5, 0.16, 0.5); this.ton(48, 74, 1.5, 0.1, 'sawtooth') }
    for (const { e, t } of c.energie) if (ted(t) && e.e === 'energie') { this.ton(1700, 240, 0.55, 0.07, 'sawtooth'); this.ton(70, 40, 0.7, 0.2); if (e.n) this.sum(700, 90, 0.9, 0.3, 0.5, 0.12) }
    for (const { e, t0, t1 } of c.salvy.values()) {
      if (e.sestreleno && ted(t0 + 0.6)) for (let i = 0; i < Math.min(5, e.sestreleno); i++) this.sum(2600, 900, 0.09, 0.09, 1.6, i * 0.07)
      if (!ted(t1)) continue
      if (e.poskozeni) { this.sum(900, 60, 1.1, 0.24 + Math.min(0.3, e.poskozeni * 0.05), 0.4); this.ton(95, 32, 0.8, 0.28) } else if (e.proc === 'klin') { this.ton(340, 1250, 0.4, 0.06, 'triangle'); this.sum(3000, 700, 0.35, 0.08, 2) } else this.sum(1500, 500, 0.3, 0.07, 1)
    }
    if (c.erupce !== undefined && ted(c.erupce)) { this.sum(60, 1400, 1.8, 0.5, 0.35); this.sum(3200, 300, 1.4, 0.16, 0.8, 0.15); this.ton(44, 28, 2.2, 0.34) }
    for (const { t } of c.odpaly) if (ted(t)) { this.sum(260, 1800, 0.5, 0.2, 0.7); this.ton(120, 60, 0.3, 0.14) }
    for (const x of c.konce.values()) if (ted(x.t)) { if (x.jak === 'znicena') { this.sum(500, 35, 2.8, 0.6, 0.3); this.ton(62, 22, 2.4, 0.42) } else this.ton(440, 880, 0.6, 0.08, 'triangle') }
  }
}
