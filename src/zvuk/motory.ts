/** Motory flotily: tichý hluboký podklad při přehrávání kola, zblízka zesílí. Smyčka šumu a dva tóny. */

/** zisk podle blízkosti kamery 0..1 */
export const ziskMotoru = (blizkost: number) => 0.035 + 0.08 * Math.min(1, Math.max(0, blizkost)) ** 2

export class Motory {
  private zisk: GainNode
  private filtr: BiquadFilterNode
  private zdroje: AudioScheduledSourceNode[] = []
  private blizkost = 0.25

  constructor(private c: BaseAudioContext, private cil: AudioNode) {
    this.zisk = c.createGain()
    this.filtr = c.createBiquadFilter()
  }

  /** Běžící motory nerestartuje. */
  start(ted = this.c.currentTime) {
    if (this.zdroje.length) return
    const c = this.c
    this.zisk = c.createGain(); this.zisk.gain.value = 0
    this.filtr = c.createBiquadFilter()
    this.filtr.type = 'lowpass'; this.filtr.frequency.value = this.rez(); this.filtr.Q.value = 0.8
    this.filtr.connect(this.zisk); this.zisk.connect(this.cil)

    // hnědý šum, smyčka bez švu (konec se prolne se začátkem)
    const sr = c.sampleRate, n = sr * 4, presah = sr >> 2
    const surovy = new Float32Array(n + presah)
    let y = 0, x = 12345
    for (let i = 0; i < surovy.length; i++) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0
      y = y * 0.985 + (x / 2147483648 - 1) * 0.16
      surovy[i] = y
    }
    const buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0)
    d.set(surovy.subarray(0, n))
    for (let i = 0; i < presah; i++) { const k = i / presah; d[i] = surovy[i] * Math.sqrt(k) + surovy[n + i] * Math.sqrt(1 - k) }
    const sum = c.createBufferSource(); sum.buffer = buf; sum.loop = true
    sum.connect(this.filtr)
    this.zdroje = [sum]
    // dva rozladěné tóny dělají pomalé zázněje; vyšší harmonické jsou slyšet i na telefonu
    for (const [f, v] of [[41.2, 0.22], [41.9, 0.22], [82.6, 0.1], [123.6, 0.05]]) {
      const o = c.createOscillator(); o.frequency.value = f
      const g = c.createGain(); g.gain.value = v
      o.connect(g); g.connect(this.filtr)
      this.zdroje.push(o)
    }
    for (const z of this.zdroje) z.start(ted)
    this.zisk.gain.setTargetAtTime(ziskMotoru(this.blizkost), ted, 0.6)
  }

  private rez() { return 110 + 190 * this.blizkost }

  priblizit(blizkost: number, ted = this.c.currentTime) {
    const b = Math.min(1, Math.max(0, blizkost))
    if (Math.abs(b - this.blizkost) < 0.02) return
    this.blizkost = b
    if (!this.zdroje.length) return
    this.zisk.gain.setTargetAtTime(ziskMotoru(b), ted, 0.4)
    this.filtr.frequency.setTargetAtTime(this.rez(), ted, 0.4)
  }

  stop(ted = this.c.currentTime) {
    if (!this.zdroje.length) return
    this.zisk.gain.cancelScheduledValues(ted)
    this.zisk.gain.setTargetAtTime(0, ted, 0.3)
    for (const z of this.zdroje) z.stop(ted + 1.5)
    this.zdroje = []
  }
}
