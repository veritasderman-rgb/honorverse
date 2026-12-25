/** Sběrnice a přehrávání efektů. Funguje v AudioContextu i OfflineAudioContextu (měření). */
import { Slucovac, prostor, type Druh } from './mix'
import type { Kde } from './smlouva'
import type { Banka } from './synteza'

/** Poslední pojistka: do 0.6 lineárně, výš měkké koleno, nikdy přes 0.84 (−1,5 dBFS). */
export function omezovac(c: BaseAudioContext): WaveShaperNode {
  const n = 2049, k = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x)
    k[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.24 * Math.tanh((a - 0.6) / 0.24))
  }
  const w = c.createWaveShaper()
  w.curve = k
  return w
}

/** znějí vždy stejně: kvinta a oktáva musí ladit */
const TONY: Druh[] = ['k-slib', 'cilSplnen', 'cilNesplnen', 'povyseni', 'nakup', 'radio', 'radioSouper', 'stanice',
  'kontaktDole', 'kontaktStred', 'kontaktNahore', 'urceni', 'prozrazeni', 'minaPipani', 'kontaktNovy', 'kontaktZtracen', 'stretVystraha',
  'hodina', 'zvednout', 'polozit', 'vyzbroj', 'sestava', 'rychlyPrulet']

interface Bezici { zdroj: AudioBufferSourceNode; zisk: GainNode; od: number }

/** Vyrovnání sběrnice efektů (kompresor si sám přidává zisk). Naměřeno v OfflineAudioContextu. */
export const ZISK_SBERNICE = 0.82

export class Efekty {
  readonly hlasitost: GainNode
  private vstup: GainNode
  private slucovac = new Slucovac()
  private bezici = new Map<number, Bezici>()
  private posledni = new Map<Druh, number>()

  constructor(private c: BaseAudioContext, private banka: Banka, cil: AudioNode, private nahoda: () => number = Math.random) {
    this.vstup = c.createGain()
    const komp = c.createDynamicsCompressor()
    komp.threshold.value = -20; komp.knee.value = 10; komp.ratio.value = 5
    komp.attack.value = 0.004; komp.release.value = 0.22
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.5
    const trim = c.createGain(); trim.gain.value = ZISK_SBERNICE
    this.hlasitost = c.createGain()
    this.vstup.connect(komp); komp.connect(lp); lp.connect(trim); trim.connect(this.hlasitost); this.hlasitost.connect(cil)
  }

  hraj(druh: Druh, za = 0, sila = 1, rychlost = 1, ted = this.c.currentTime, kde?: Kde, trvani?: number) {
    const verze = this.banka[druh]
    if (!verze?.length) return
    let i = Math.floor(this.nahoda() * verze.length)
    if (verze.length > 1 && i === this.posledni.get(druh)) i = (i + 1) % verze.length
    this.posledni.set(druh, i)
    // tóny rozhraní a signály se nerozlaďují
    const ui = druh.startsWith('klik') || TONY.includes(druh)
    const m = kde && !ui ? prostor(druh, kde, rychlost) : null
    const ladeni = (ui ? 1 : 0.91 + this.nahoda() * 0.18) * (m?.ladeni ?? 1)
    const kdy = ted + za + (m?.za ?? 0) + (ui ? 0 : this.nahoda() * 0.035)
    const delka = Math.min(verze[i].duration / ladeni, trvani ?? Infinity)
    const r = this.slucovac.zadej(druh, kdy, ted, delka, sila * (ui ? 1 : (0.9 + this.nahoda() * 0.2) * Math.pow(Math.max(1, rychlost), -0.1)) * (m?.zisk ?? 1), rychlost)
    if (!r) return
    if (r.typ === 'zesil') {
      const b = this.bezici.get(r.id)
      b?.zisk.gain.setTargetAtTime(r.zisk, Math.max(ted, b.od), 0.03)
      return
    }
    if (r.ukradni !== null) this.utlum(r.ukradni, kdy)
    const zdroj = this.c.createBufferSource()
    zdroj.buffer = verze[i]
    zdroj.playbackRate.value = ladeni
    const zisk = this.c.createGain()
    zisk.gain.value = r.hlas.zisk
    zdroj.connect(zisk)
    let konec: AudioNode = zisk
    const retez: AudioNode[] = [zisk]
    if (m) {
      const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.vysky; lp.Q.value = 0.5
      konec.connect(lp); konec = lp; retez.push(lp)
      if (this.c.createStereoPanner) { // starší Safari stereo vynechá
        const p = this.c.createStereoPanner(); p.pan.value = m.pan
        konec.connect(p); konec = p; retez.push(p)
      }
    }
    // rychlý průlet přejede i stereem zleva doprava
    if (druh === 'rychlyPrulet' && this.c.createStereoPanner) {
      const p = this.c.createStereoPanner()
      p.pan.setValueAtTime(-0.9, kdy)
      p.pan.setValueAtTime(-0.9, kdy + delka * 0.3)
      p.pan.linearRampToValueAtTime(0.9, kdy + delka * 0.6)
      konec.connect(p); konec = p; retez.push(p)
    }
    konec.connect(this.vstup)
    zdroj.start(kdy)
    if (trvani !== undefined && trvani < verze[i].duration / ladeni) {
      // gain nechává Slucovac na pokoji: útlum na konci řeší zvláštní uzel
      const konecLetu = this.c.createGain()
      zdroj.disconnect(); zdroj.connect(konecLetu); konecLetu.connect(zisk); retez.push(konecLetu)
      konecLetu.gain.setValueAtTime(1, kdy + Math.max(0, delka - 0.08))
      konecLetu.gain.linearRampToValueAtTime(0, kdy + delka)
      zdroj.stop(kdy + delka)
    }
    const id = r.hlas.id
    this.bezici.set(id, { zdroj, zisk, od: kdy })
    zdroj.onended = () => { for (const u of retez) u.disconnect(); this.bezici.delete(id) }
  }

  private utlum(id: number, kdy: number) {
    const b = this.bezici.get(id)
    if (!b) return
    this.bezici.delete(id)
    const t = Math.max(kdy, b.od)
    b.zisk.gain.setTargetAtTime(0, t, 0.02)
    b.zdroj.stop(t + 0.1)
  }

  /** Konec přehrávání: naplánované zrušit, znějící nechat krátce dojet. */
  zastav() {
    const t = this.c.currentTime
    for (const b of this.bezici.values()) {
      if (b.od > t) b.zdroj.stop()
      else { b.zisk.gain.setTargetAtTime(0, t, 0.35); b.zdroj.stop(t + 1.5) }
    }
    this.bezici.clear()
    this.slucovac.vymaz()
  }
}
