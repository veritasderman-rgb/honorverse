/** Všechny efekty vznikají tady: graf ve OfflineAudioContextu → AudioBuffer. Žádné soubory. */
import type { Druh } from './mix'

type Ctx = OfflineAudioContext
interface Nastroje { c: Ctx; ven: AudioNode; nahoda: () => number; sum: AudioBuffer }
type Recept = { delka: number; spicka: number; variant: number; postav: (n: Nastroje) => void }

/** body obálky: [čas, hlasitost] */
function obalka(c: Ctx, body: [number, number][]) {
  const g = c.createGain()
  g.gain.setValueAtTime(body[0][1], body[0][0])
  for (const [t, v] of body.slice(1)) g.gain.linearRampToValueAtTime(v, t)
  return g
}
/** rychlý náběh, exponenciální doznění */
function uder(c: Ctx, t: number, sila: number, doznit: number, nabeh = 0.006) {
  const g = c.createGain()
  g.gain.setValueAtTime(0, 0)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(sila, t + nabeh)
  g.gain.exponentialRampToValueAtTime(0.001, t + nabeh + doznit)
  g.gain.setValueAtTime(0, t + nabeh + doznit)
  return g
}
function ton(c: Ctx, typ: OscillatorType, t: number, f0: number, f1: number, dobaF: number, konec: number, rozladit = 0) {
  const o = c.createOscillator()
  o.type = typ
  o.detune.value = rozladit
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(f1, t + dobaF)
  o.start(t); o.stop(konec)
  return o
}
function sum(n: Nastroje, t: number, konec: number) {
  const s = n.c.createBufferSource()
  s.buffer = n.sum; s.loop = true
  s.start(t, n.nahoda() * 1.5); s.stop(konec)
  return s
}
function filtr(c: Ctx, typ: BiquadFilterType, t: number, f0: number, f1: number, doba: number, q = 0.7) {
  const f = c.createBiquadFilter()
  f.type = typ; f.Q.value = q
  f.frequency.setValueAtTime(f0, t)
  f.frequency.exponentialRampToValueAtTime(f1, t + doba)
  return f
}
const retez = (...u: AudioNode[]) => { for (let i = 1; i < u.length; i++) u[i - 1].connect(u[i]) }

/** hutný úder: klesající sinus + ztmavující se šum */
function rana(n: Nastroje, t: number, o: { f0: number; f1: number; bas: number; sumF: number; sumK: number; sumS: number; doba: number }) {
  const { c, ven } = n, konec = t + o.doba + 0.05
  retez(ton(c, 'sine', t, o.f0, o.f1, o.doba * 0.7, konec), uder(c, t, o.bas, o.doba), ven)
  retez(sum(n, t, konec), filtr(c, 'lowpass', t, o.sumF, o.sumK, o.doba * 0.6), uder(c, t, o.sumS, o.doba * 0.85), ven)
}

export const RECEPTY: Record<Druh, Recept> = {
  paprsek: { delka: 0.75, spicka: 0.7, variant: 3, postav: (n) => {
    const { c, ven, nahoda } = n, f = 82 + nahoda() * 20
    const lp = filtr(c, 'lowpass', 0, 1500 + nahoda() * 500, 260, 0.65, 2.5)
    const e = obalka(c, [[0, 0], [0.035, 0.7], [0.25, 0.5], [0.72, 0]])
    for (const [k, d] of [[1, -9], [1, 11], [1.5, 4]]) ton(c, 'sawtooth', 0, f * k * 1.25, f * k, 0.3, 0.75, d).connect(lp)
    retez(lp, e, ven)
    retez(ton(c, 'sine', 0, f * 0.75, f * 0.55, 0.6, 0.75), obalka(c, [[0, 0], [0.03, 0.9], [0.72, 0]]), ven)
    retez(sum(n, 0, 0.75), filtr(c, 'bandpass', 0, 900, 350, 0.6), uder(c, 0, 0.35, 0.5, 0.02), ven)
  } },
  delo: { delka: 0.55, spicka: 0.75, variant: 3, postav: (n) => {
    const k = n.nahoda()
    rana(n, 0, { f0: 130 + k * 30, f1: 42, bas: 1, sumF: 1100 + k * 400, sumK: 140, sumS: 0.7, doba: 0.45 })
  } },
  flak: { delka: 0.6, spicka: 0.55, variant: 3, postav: (n) => {
    for (let i = 0, t = 0; i < 6; i++, t += 0.045 + n.nahoda() * 0.05) {
      rana(n, t, { f0: 150 + n.nahoda() * 60, f1: 70, bas: 0.45, sumF: 1800 + n.nahoda() * 900, sumK: 300, sumS: 0.7, doba: 0.09 })
    }
  } },
  torpedo: { delka: 1.2, spicka: 0.6, variant: 2, postav: (n) => {
    const { c, ven } = n, lp = c.createBiquadFilter()
    lp.type = 'lowpass'; lp.Q.value = 3
    lp.frequency.setValueAtTime(180, 0)
    lp.frequency.exponentialRampToValueAtTime(1100, 0.35)
    lp.frequency.exponentialRampToValueAtTime(260, 1.15)
    retez(sum(n, 0, 1.2), lp, obalka(c, [[0, 0], [0.08, 0.9], [0.4, 0.5], [1.18, 0]]), ven)
    retez(ton(c, 'triangle', 0, 55, 120, 0.9, 1.2), obalka(c, [[0, 0], [0.1, 0.6], [1.18, 0]]), ven)
    rana(n, 0, { f0: 90, f1: 40, bas: 0.7, sumF: 600, sumK: 150, sumS: 0.3, doba: 0.25 })
  } },
  zasahTorpeda: { delka: 1.3, spicka: 0.85, variant: 3, postav: (n) => {
    rana(n, 0, { f0: 110 + n.nahoda() * 30, f1: 30, bas: 1, sumF: 2600, sumK: 90, sumS: 0.9, doba: 1.1 })
    rana(n, 0.09 + n.nahoda() * 0.08, { f0: 70, f1: 32, bas: 0.5, sumF: 700, sumK: 80, sumS: 0.5, doba: 0.9 })
  } },
  podelna: { delka: 1.4, spicka: 0.85, variant: 2, postav: (n) => {
    const { c, ven } = n
    rana(n, 0, { f0: 100, f1: 34, bas: 1, sumF: 1800, sumK: 120, sumS: 0.8, doba: 0.8 })
    // skřípění trupu
    retez(ton(c, 'sawtooth', 0.08, 190, 62, 1.1, 1.35), filtr(c, 'bandpass', 0.08, 700, 240, 1.1, 5), obalka(c, [[0, 0], [0.12, 0], [0.3, 0.8], [1.35, 0]]), ven)
  } },
  vybuchMaly: { delka: 0.95, spicka: 0.75, variant: 4, postav: (n) => {
    const k = n.nahoda()
    rana(n, 0, { f0: 95 + k * 35, f1: 34, bas: 0.9, sumF: 1300 + k * 800, sumK: 100, sumS: 0.9, doba: 0.85 })
  } },
  vybuchVelky: { delka: 2.3, spicka: 0.9, variant: 3, postav: (n) => {
    rana(n, 0, { f0: 90, f1: 27, bas: 1, sumF: 2000, sumK: 80, sumS: 0.9, doba: 1.4 })
    rana(n, 0.16 + n.nahoda() * 0.15, { f0: 65, f1: 25, bas: 0.8, sumF: 900, sumK: 60, sumS: 0.8, doba: 1.9 })
  } },
  smrt: { delka: 4.6, spicka: 0.95, variant: 2, postav: (n) => {
    const { c, ven, nahoda } = n
    rana(n, 0, { f0: 100, f1: 30, bas: 0.8, sumF: 2400, sumK: 100, sumS: 0.8, doba: 1.0 })
    rana(n, 0.45 + nahoda() * 0.2, { f0: 80, f1: 28, bas: 0.8, sumF: 1500, sumK: 90, sumS: 0.7, doba: 1.1 })
    rana(n, 1.2 + nahoda() * 0.2, { f0: 70, f1: 22, bas: 1, sumF: 3000, sumK: 60, sumS: 1, doba: 3.0 })
    retez(sum(n, 0, 4.6), filtr(c, 'lowpass', 0, 320, 55, 4.4), obalka(c, [[0, 0], [0.3, 0.6], [1.3, 0.9], [4.55, 0]]), ven)
    retez(ton(c, 'sawtooth', 0.2, 74, 24, 3.8, 4.6), filtr(c, 'lowpass', 0.2, 420, 90, 3.8), obalka(c, [[0, 0], [0.2, 0], [1.4, 0.35], [4.5, 0]]), ven)
  } },
  zlom: { delka: 3.0, spicka: 0.75, variant: 1, postav: (n) => {
    const { c, ven } = n, lp = filtr(c, 'lowpass', 0, 750, 180, 2.8, 1.5)
    for (const [f, v] of [[55, 0], [58.27, 6], [82.4, -7], [110, 3]]) ton(c, 'sawtooth', 0, f, f * 0.89, 2.8, 3, v).connect(lp)
    retez(lp, obalka(c, [[0, 0], [0.25, 0.6], [1.2, 0.45], [2.95, 0]]), ven)
    rana(n, 0, { f0: 60, f1: 30, bas: 0.8, sumF: 300, sumK: 60, sumS: 0.4, doba: 1.6 })
  } },
  posily: { delka: 2.4, spicka: 0.65, variant: 1, postav: (n) => {
    const { c, ven } = n, lp = filtr(c, 'lowpass', 0, 220, 1400, 1.5, 1)
    for (const [f, d] of [[55, 0], [82.4, 4], [110, -5], [164.8, 3]]) ton(c, 'sawtooth', 0, f * 0.97, f, 0.6, 2.4, d).connect(lp)
    retez(lp, obalka(c, [[0, 0], [1.1, 0.5], [1.5, 0.55], [2.35, 0]]), ven)
    rana(n, 1.15, { f0: 80, f1: 40, bas: 0.8, sumF: 500, sumK: 90, sumS: 0.3, doba: 1.1 })
  } },
  stanice: { delka: 2.0, spicka: 0.6, variant: 1, postav: (n) => {
    const { c, ven } = n
    for (const [t, f] of [[0, 146.8], [0.28, 220]]) {
      for (const [k, v, d] of [[1, 0.6, 1.5], [2.01, 0.22, 0.9], [2.98, 0.08, 0.5], [0.5, 0.45, 1.6]]) {
        retez(ton(c, 'sine', t, f * k, f * k, 0.1, 2), uder(c, t, v, d, 0.012), ven)
      }
    }
  } },
  klikVyber: { delka: 0.1, spicka: 0.45, variant: 1, postav: (n) => {
    rana(n, 0, { f0: 330, f1: 180, bas: 0.9, sumF: 1800, sumK: 400, sumS: 0.25, doba: 0.07 })
  } },
  klikRozkaz: { delka: 0.18, spicka: 0.5, variant: 1, postav: (n) => {
    rana(n, 0, { f0: 220, f1: 150, bas: 0.9, sumF: 1400, sumK: 300, sumS: 0.25, doba: 0.07 })
    rana(n, 0.07, { f0: 330, f1: 220, bas: 0.7, sumF: 1800, sumK: 300, sumS: 0.15, doba: 0.09 })
  } },
  klikChyba: { delka: 0.3, spicka: 0.45, variant: 1, postav: (n) => {
    const { c, ven } = n
    for (const t of [0, 0.13]) retez(ton(c, 'square', t, 98, 92, 0.1, t + 0.13), filtr(c, 'lowpass', t, 520, 300, 0.1), uder(c, t, 0.8, 0.11), ven)
  } },
  klikProvest: { delka: 1.0, spicka: 0.7, variant: 1, postav: (n) => {
    const { c, ven } = n
    rana(n, 0, { f0: 120, f1: 40, bas: 1, sumF: 900, sumK: 100, sumS: 0.4, doba: 0.5 })
    const lp = filtr(c, 'lowpass', 0, 250, 1100, 0.45)
    for (const f of [73.4, 110, 146.8]) ton(c, 'sawtooth', 0, f, f, 0.1, 1).connect(lp)
    retez(lp, obalka(c, [[0, 0], [0.3, 0.4], [0.98, 0]]), ven)
  } },
}

export type Banka = Partial<Record<Druh, AudioBuffer[]>>

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const SR = 32000 // nad 14 kHz tu nic není; menší paměť a rychlejší render

async function vyrob(druh: Druh, varianta: number): Promise<AudioBuffer> {
  const r = RECEPTY[druh]
  const c = new OfflineAudioContext(1, Math.ceil(r.delka * SR), SR)
  const nahoda = mulberry(druh.length * 977 + druh.charCodeAt(0) * 31 + varianta * 7919)
  const sumBuf = c.createBuffer(1, SR * 2, SR)
  const d = sumBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = nahoda() * 2 - 1
  const ven = c.createGain()
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 24
  retez(ven, hp, c.destination)
  r.postav({ c, ven, nahoda, sum: sumBuf })
  const buf = await c.startRendering()
  // sjednocená špička a krátké doznění, ať nic nelupne
  const x = buf.getChannelData(0)
  let max = 1e-6
  for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i]))
  const k = r.spicka / max, doz = Math.floor(0.012 * SR)
  for (let i = 0; i < x.length; i++) x[i] *= k * Math.min(1, (x.length - 1 - i) / doz)
  return buf
}

/** Plní banku postupně; co je hotové, to se už dá hrát. Kliky jdou první. */
export async function vyrobBanku(banka: Banka = {}): Promise<Banka> {
  const druhy = (Object.keys(RECEPTY) as Druh[]).sort((a, b) => Number(b.startsWith('klik')) - Number(a.startsWith('klik')))
  for (const druh of druhy) {
    banka[druh] = await Promise.all(Array.from({ length: RECEPTY[druh].variant }, (_, i) => vyrob(druh, i)))
  }
  return banka
}
