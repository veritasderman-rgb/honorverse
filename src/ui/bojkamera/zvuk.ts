/**
 * Bojová kamera — zvuk záběru. Všechno se syntetizuje z oscilátorů a šumu, nic
 * se nestahuje. Plán (zvukPlan.ts) běží podle hodin záběru: `krok(t)` spustí,
 * co má zaznít v nejbližších okamžicích, takže zpomalený obraz zvuku neuteče.
 * Patří do líného balíku se scénou.
 */
import type { Kandidat } from './rozhodujici'
import { zvukyZaberu, type Zvuk } from './zvukPlan'

/** o kolik napřed se zvuk naplánuje (s) — víc než jeden pomalý snímek */
const PREDSTIH = 0.12
/** hlasitost záběru pod hláškou posádky */
const POD_HLASKOU = 0.32
/** kompresor WebAudia si hlasitost sám dorovnává, tohle ji vrací na úroveň ostatních efektů hry */
const PO_KOMPRESI = 0.5

export class ZvukZaberu {
  private vstup: GainNode
  private konecny: GainNode
  private komp: DynamicsCompressorNode
  private zdroje = new Set<AudioScheduledSourceNode>()
  private dalsi = 0
  private umlceno = false

  /** `cil` je sběrnice efektů hry: hlasitost i ztlumení platí samy */
  constructor(private ctx: BaseAudioContext, cil: AudioNode, private sum: AudioBuffer, private plan: readonly Zvuk[]) {
    this.vstup = ctx.createGain()
    this.vstup.gain.value = 0.85
    // místo pro hlas: ubrat pásmo, ve kterém leží srozumitelnost řeči
    const eq = ctx.createBiquadFilter()
    eq.type = 'peaking'
    eq.frequency.value = 2100
    eq.Q.value = 0.7
    eq.gain.value = -7
    this.komp = ctx.createDynamicsCompressor()
    this.komp.threshold.value = -16
    this.komp.ratio.value = 6
    this.komp.attack.value = 0.004
    this.komp.release.value = 0.18
    this.konecny = ctx.createGain()
    const uroven = ctx.createGain()
    uroven.gain.value = PO_KOMPRESI
    this.vstup.connect(eq).connect(this.komp).connect(uroven).connect(this.konecny).connect(cil)
  }

  /** hodiny záběru jsou na `t`; naplánuje, co přijde vzápětí */
  krok(t: number): void {
    if (this.umlceno) return
    while (this.dalsi < this.plan.length && this.plan[this.dalsi].t <= t + PREDSTIH) {
      const z = this.plan[this.dalsi++]
      // co už minulo (záběr se zasekl), nemá smysl dohánět
      if (z.t < t - 0.25) continue
      this.zahraj(z, this.ctx.currentTime + Math.max(0, z.t - t))
    }
  }

  /** ztlumí záběr, dokud mluví posádka */
  hlaska(s: number): void {
    if (this.umlceno) return
    const g = this.konecny.gain
    const ted = this.ctx.currentTime
    g.cancelScheduledValues(ted)
    g.setTargetAtTime(POD_HLASKOU, ted, 0.05)
    g.setTargetAtTime(1, ted + s, 0.3)
  }

  /** přeskočeno nebo dohráno: ticho hned (30 ms, ať to nelupne) */
  konec(): void {
    if (this.umlceno) return
    this.umlceno = true
    const ted = this.ctx.currentTime
    const g = this.konecny.gain
    g.cancelScheduledValues(ted)
    g.setTargetAtTime(0, ted, 0.008)
    for (const s of this.zdroje) { try { s.stop(ted + 0.05) } catch { /* už dohrál */ } }
    this.zdroje.clear()
    setTimeout(() => { this.konecny.disconnect() }, 120)
  }

  // ---- stavebnice ----

  private vystup(z: Zvuk): GainNode {
    const g = this.ctx.createGain()
    g.gain.value = z.sila
    if (z.pan) {
      const p = this.ctx.createStereoPanner()
      p.pan.value = Math.max(-0.8, Math.min(0.8, z.pan))
      g.connect(p).connect(this.vstup)
    } else g.connect(this.vstup)
    return g
  }

  private hlidej(s: AudioScheduledSourceNode, od: number, do_: number): void {
    this.zdroje.add(s)
    s.onended = () => { this.zdroje.delete(s) }
    s.start(od)
    s.stop(do_)
  }

  /** obálka: náběh, držení, exponenciální dozvuk */
  private obalka(t: number, spicka: number, nabeh: number, drzi: number, dozvuk: number): GainNode {
    const g = this.ctx.createGain()
    // dno 50 dB pod špičkou: hlubší by z dozvuku udělalo cvaknutí
    const dno = spicka * 0.003
    g.gain.setValueAtTime(dno, t)
    g.gain.exponentialRampToValueAtTime(spicka, t + nabeh)
    if (drzi > 0) g.gain.setValueAtTime(spicka, t + nabeh + drzi)
    g.gain.exponentialRampToValueAtTime(dno, t + nabeh + drzi + dozvuk)
    g.gain.linearRampToValueAtTime(0, t + nabeh + drzi + dozvuk + 0.02)
    return g
  }

  private ton(
    ven: AudioNode, t: number, typ: OscillatorType, f0: number, f1: number,
    spicka: number, nabeh: number, drzi: number, dozvuk: number,
  ): OscillatorNode {
    const o = this.ctx.createOscillator()
    o.type = typ
    const celkem = nabeh + drzi + dozvuk
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f1, t + celkem)
    o.connect(this.obalka(t, spicka, nabeh, drzi, dozvuk)).connect(ven)
    this.hlidej(o, t, t + celkem + 0.03)
    return o
  }

  private hluk(
    ven: AudioNode, t: number, typ: BiquadFilterType, f0: number, f1: number, q: number,
    spicka: number, nabeh: number, drzi: number, dozvuk: number,
  ): void {
    const s = this.ctx.createBufferSource()
    s.buffer = this.sum
    s.loop = true
    s.playbackRate.value = 0.8 + ((t * 7.3) % 1) * 0.4
    const f = this.ctx.createBiquadFilter()
    f.type = typ
    f.Q.value = q
    const celkem = nabeh + drzi + dozvuk
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(f1, t + celkem)
    s.connect(f).connect(this.obalka(t, spicka, nabeh, drzi, dozvuk)).connect(ven)
    this.hlidej(s, t, t + celkem + 0.03)
  }

  private zahraj(z: Zvuk, t: number): void {
    const v = this.vystup(z)
    const d = z.delka ?? 1
    switch (z.druh) {
      case 'sum': // hučení lodi: pod prahem pozornosti, drží záběr pohromadě
        this.ton(v, t, 'sine', 41, 38, 0.32, 0.25, Math.max(0.05, d - 0.6), 0.5)
        this.ton(v, t, 'triangle', 82.6, 77, 0.1, 0.3, Math.max(0.05, d - 0.6), 0.5)
        this.hluk(v, t, 'lowpass', 190, 150, 0.6, 0.16, 0.3, Math.max(0.05, d - 0.6), 0.5)
        break
      case 'odpal': // hromadný akcelerátor: rána do trupu a za ní pohon
        this.ton(v, t, 'sine', 118, 31, 0.9, 0.004, 0.02, 0.32)
        this.hluk(v, t, 'lowpass', 1500, 180, 0.7, 0.5, 0.004, 0.01, 0.2)
        this.hluk(v, t + 0.05, 'bandpass', 420, 2600, 0.9, 0.24, 0.09, 0.04, 0.5)
        break
      case 'prulet': // pohony se přeženou kolem kamery
        this.hluk(v, t, 'bandpass', 380, 1250, 0.8, 0.4, d * 0.4, d * 0.1, d * 0.5)
        this.ton(v, t, 'sawtooth', 96, 58, 0.09, d * 0.35, d * 0.1, d * 0.55)
        this.hluk(v, t, 'lowpass', 240, 110, 0.6, 0.5, d * 0.45, 0.05, d * 0.5)
        break
      case 'protiraketa':
        this.hluk(v, t, 'bandpass', 900, 3400, 1.6, 0.5, 0.02, 0.03, 0.42)
        break
      case 'bodova': // tři krátké pulzy jako věžičky v obraze
        for (const k of [0, 0.11, 0.2]) this.ton(v, t + k, 'sawtooth', 1500, 420, 0.22, 0.003, 0.012, 0.07)
        break
      case 'hlavice': // detonace a z ní svazek rentgenových laserů
        this.hluk(v, t, 'lowpass', 3800, 240, 0.5, 0.7, 0.003, 0.03, 0.4)
        this.ton(v, t, 'sawtooth', 2100, 190, 0.2, 0.004, 0.02, 0.3)
        this.ton(v, t, 'sine', 90, 36, 0.6, 0.004, 0.03, 0.4)
        break
      case 'stit': // boční štít zapraská a zazvoní
        this.ton(v, t, 'sine', 640, 410, 0.26, 0.004, 0.03, 0.5)
        this.ton(v, t, 'sine', 957, 602, 0.15, 0.004, 0.02, 0.4)
        this.hluk(v, t, 'highpass', 2600, 1400, 0.8, 0.16, 0.003, 0.03, 0.22)
        break
      case 'trup': // tupá rána do pancíře a skřípnutí plechu
        this.ton(v, t, 'sine', 74, 29, 1, 0.004, 0.04, 0.55)
        this.hluk(v, t, 'lowpass', 900, 95, 0.8, 0.8, 0.004, 0.04, 0.6)
        for (const [f, a] of [[233, 0.2], [391, 0.13], [587, 0.08]] as const) this.hluk(v, t + 0.01, 'bandpass', f, f * 0.93, 24, a * 6, 0.005, 0.02, 0.6)
        break
      case 'vybuch':
        this.hluk(v, t, 'lowpass', 1300, 85, 0.6, 0.85, 0.006, 0.04, 0.75)
        this.ton(v, t, 'sine', 66, 27, 0.7, 0.006, 0.03, 0.5)
        break
      case 'lom': // trup povolí: sténání nosníků, pak dlouhá hluboká rána
        this.ton(v, t, 'sine', 58, 19, 1, 0.006, 0.25, 2)
        this.hluk(v, t, 'lowpass', 2400, 55, 0.5, 1, 0.005, 0.16, 2.2)
        this.hluk(v, t + 0.05, 'bandpass', 310, 120, 18, 2.4, 0.05, 0.3, 1.5)
        this.hluk(v, t + 0.22, 'bandpass', 540, 170, 26, 1.8, 0.08, 0.25, 1.4)
        break
      case 'umlceni': // klín zhasíná: tón klesne a zbude ticho
        this.ton(v, t, 'triangle', 220, 34, 0.42, 0.02, d * 0.2, d * 0.8)
        this.ton(v, t, 'sine', 110, 22, 0.5, 0.02, d * 0.3, d * 0.7)
        break
      case 'majak':
        this.ton(v, t, 'sine', 740, 738, 0.2, 0.02, 0.1, 0.35)
        break
      case 'nabijeni':
        this.ton(v, t, 'triangle', 130, 520, 0.24, d * 0.8, 0.02, 0.15)
        this.ton(v, t, 'sine', 65, 260, 0.34, d * 0.85, 0.02, 0.12)
        break
      case 'paprsek': // graser: syčivý svazek na hlubokém základě
        this.ton(v, t, 'sawtooth', 168, 141, 0.2, 0.008, Math.max(0.02, d - 0.25), 0.22)
        this.ton(v, t, 'sine', 84, 62, 0.55, 0.008, Math.max(0.02, d - 0.3), 0.28)
        this.hluk(v, t, 'bandpass', 3000, 1700, 1.4, 0.22, 0.006, Math.max(0.02, d - 0.25), 0.2)
        break
      case 'plosina': // odjištění víka
        this.ton(v, t, 'square', 92, 58, 0.16, 0.003, 0.02, 0.1)
        this.hluk(v, t + 0.03, 'bandpass', 720, 480, 3, 0.4, 0.01, 0.1, 0.16)
        break
      case 'nabeh': // prostor se napíná
        this.ton(v, t, 'sine', 48, 196, 0.5, d * 0.9, 0.02, d * 0.08)
        this.ton(v, t, 'triangle', 97, 588, 0.12, d * 0.92, 0.01, d * 0.07)
        this.hluk(v, t, 'bandpass', 200, 2400, 1.1, 0.3, d * 0.93, 0.01, d * 0.06)
        break
      case 'skok': // podtlak, rána a dlouhý dozvuk prázdna
        this.ton(v, t, 'sine', 128, 21, 1, 0.005, 0.12, 1.5)
        this.hluk(v, t, 'lowpass', 5200, 70, 0.5, 0.9, 0.004, 0.06, 1.7)
        this.ton(v, t + 0.04, 'sine', 392, 262, 0.13, 0.05, 0.2, 1.8)
        this.ton(v, t + 0.04, 'sine', 588, 393, 0.07, 0.05, 0.2, 1.5)
        break
    }
  }
}

/** zvuk daného záběru na výstupu hry */
export const ozvucZaber = (v: { ctx: BaseAudioContext; vystup: AudioNode; sum: AudioBuffer }, k: Kandidat, stropLodi?: number): ZvukZaberu =>
  new ZvukZaberu(v.ctx, v.vystup, v.sum, zvukyZaberu(k, stropLodi))

/** celý záběr do vyrovnávací paměti (ukázka a video) */
export async function nahrajZvuk(plan: readonly Zvuk[], delka: number, takt = 48_000): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(delka * takt), takt)
  const sum = ctx.createBuffer(1, takt, takt)
  const d = sum.getChannelData(0)
  let s = 7
  for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; d[i] = s / 2147483648 }
  const z = new ZvukZaberu(ctx, ctx.destination, sum, plan)
  for (let t = 0; t < delka; t += PREDSTIH) {
    if (t === 0) z.krok(0)
    else void ctx.suspend(t).then(() => { z.krok(t); return ctx.resume() })
  }
  return ctx.startRendering()
}
