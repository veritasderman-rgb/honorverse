/** Hudba: dva přehrávače, mezi kterými se prolíná. Soubor se stahuje, až když je potřeba. */
import type { Stopa } from './mix'

interface Prehravac { el: HTMLAudioElement; zisk: GainNode; stopa: Stopa | null; pauza: number; odemceny: boolean }
const JEDNOU: Stopa[] = ['vitezstvi', 'porazka']

export class Hudba {
  readonly hlasitost: GainNode
  private p: Prehravac[]
  private aktivni = 0
  private pozice: Partial<Record<Stopa, number>> = {}
  private chci: Stopa | null = null
  private zapnuta = true

  constructor(private c: AudioContext, cil: AudioNode, private zaklad: string) {
    this.hlasitost = c.createGain()
    this.hlasitost.connect(cil)
    this.p = [0, 1].map(() => {
      const el = new Audio()
      el.preload = 'auto'
      const zisk = c.createGain()
      zisk.gain.value = 0
      c.createMediaElementSource(el).connect(zisk)
      zisk.connect(this.hlasitost)
      return { el, zisk, stopa: null, pauza: 0, odemceny: false }
    })
    // smyčka: před koncem prolnout do téže skladby od začátku
    setInterval(() => {
      const a = this.p[this.aktivni]
      if (!this.zapnuta || !a.stopa || a.el.paused || JEDNOU.includes(a.stopa)) return
      if (a.el.duration > 10 && a.el.currentTime > a.el.duration - 4) this.prejdi(a.stopa, 3.5, 0)
    }, 250)
  }

  /**
   * Volat přímo v obsluze dotyku: iOS pak dovolí přehrávačům hrát i později.
   * U dotyku platí jako gesto až zvednutí prstu, proto se to zkouší, dokud to nevyjde.
   */
  odemkni(prvni: Stopa) {
    for (const x of this.p) {
      if (x.stopa) {
        if (x === this.p[this.aktivni] && this.zapnuta && x.el.paused && !x.el.ended) void x.el.play().then(() => { x.odemceny = true }).catch(() => {})
        continue
      }
      if (x.odemceny) continue
      x.el.src = this.url(prvni)
      x.el.muted = true
      void x.el.play().then(() => { x.odemceny = true; x.el.muted = false; if (x.stopa === null) x.el.pause() }).catch(() => { x.el.muted = false })
    }
  }

  private url(s: Stopa) { return `${this.zaklad}audio/hudba-${s}.mp3` }

  hraj(stopa: Stopa, prolnuti = 2.5) {
    this.chci = stopa
    if (!this.zapnuta) return
    const a = this.p[this.aktivni]
    if (a.stopa === stopa) return
    this.prejdi(stopa, prolnuti, JEDNOU.includes(stopa) ? 0 : this.pozice[stopa] ?? 0)
  }

  private prejdi(stopa: Stopa, prolnuti: number, od: number) {
    const stary = this.p[this.aktivni]
    this.aktivni = 1 - this.aktivni
    const novy = this.p[this.aktivni]
    const t = this.c.currentTime
    if (stary.stopa) this.pozice[stary.stopa] = stary.el.currentTime
    this.rampa(stary.zisk, 0, t, prolnuti)
    clearTimeout(stary.pauza)
    stary.pauza = window.setTimeout(() => { stary.el.pause(); stary.stopa = null }, prolnuti * 1000 + 200)
    clearTimeout(novy.pauza)
    // skladba, která na druhém přehrávači ještě doznívá, se jen vrátí zpátky
    if (novy.stopa !== stopa || od === 0) {
      novy.stopa = stopa
      novy.el.src = this.url(stopa)
      if (od > 0) novy.el.currentTime = od
    }
    novy.el.muted = false
    this.rampa(novy.zisk, 1, t, prolnuti)
    void novy.el.play().catch(() => {})
  }

  private rampa(g: GainNode, kam: number, t: number, doba: number) {
    const ted = g.gain.value
    g.gain.cancelScheduledValues(0) // i rozběhnutou křivku, jinak by se nové překrývaly
    // sinusové prolnutí drží stejnou hlasitost i uprostřed
    const n = 24, k = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = Math.sin((i / (n - 1)) * Math.PI / 2)
      k[i] = kam > ted ? ted + (kam - ted) * x : kam + (ted - kam) * Math.cos((i / (n - 1)) * Math.PI / 2)
    }
    g.gain.setValueCurveAtTime(k, t, Math.max(0.05, doba))
  }

  /** Ztlumená hra nestahuje ani nepřehrává. */
  zapnout(ano: boolean) {
    if (ano === this.zapnuta) return
    this.zapnuta = ano
    const a = this.p[this.aktivni]
    if (!ano) for (const x of this.p) x.el.pause()
    else if (a.stopa && a.stopa === this.chci) void a.el.play().catch(() => {})
    else if (this.chci) this.hraj(this.chci, 1)
  }
}
