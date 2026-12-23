/**
 * Bojová kamera — časový plán záběru: kdy která raketa vyletí a kdy a jak skončí.
 * ČISTÝ modul. Celá salva se vejde do šesti sekund, pořadí událostí odpovídá
 * skutečnosti (odpal → protirakety a rušení → bodová obrana → klín → detonace).
 */
import type { Osud } from './salvy'

/** délka záběru (s) */
export const DELKA = 5.8
/** střihy: odpal z boku | let a obrana | zásahy */
export const STRIHY = [0, 1.7, 3.35] as const
/** okamžik, kdy by k cíli dorazila raketa, kterou nikdo nezastaví */
export const DOLET = 4.1

export interface PlanRakety {
  /** pořadí šachty na boku */
  sachta: number
  osud: Osud
  odpal: number
  konec: number
}

/** okna, ve kterých se jednotlivé osudy odehrají (s) */
const OKNA: Record<Osud, [number, number]> = {
  cm: [2.05, 3.2], svedena: [2.3, 3.2], navnada: [2.9, 3.3],
  pdlc: [3.5, 4.0], klin: [3.95, 4.15], zasah: [3.95, 4.5], mimo: [3.9, 4.4],
}

export function planSalvy(osudy: readonly Osud[], seed: number): PlanRakety[] {
  const n = osudy.length
  // která raketa co potká: zamíchat, ať nepadá řada šachet popořadě
  const poradi = osudy.map((_, i) => i)
  let s = seed >>> 0
  for (let i = n - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0
    const j = Math.floor((s / 4294967296) * (i + 1))
    ;[poradi[i], poradi[j]] = [poradi[j], poradi[i]]
  }
  const celkem: Partial<Record<Osud, number>> = {}
  for (const o of osudy) celkem[o] = (celkem[o] ?? 0) + 1
  const bylo: Partial<Record<Osud, number>> = {}
  const krok = Math.min(0.09, 0.7 / Math.max(1, n))
  return osudy.map((osud, i) => {
    const k = bylo[osud] = (bylo[osud] ?? 0) + 1
    const [od, do_] = OKNA[osud]
    const sachta = poradi[i]
    return {
      sachta, osud, odpal: 0.3 + sachta * krok,
      konec: od + (do_ - od) * (k - 0.5) / celkem[osud]!,
    }
  })
}

/** uražený podíl dráhy 0–1: vyhození ze šachty, pak zrychlující pohon */
export function podilDrahy(t: number, odpal: number, dolet: number): number {
  if (t <= odpal) return 0
  const u = Math.min(1, (t - odpal) / (dolet - odpal))
  const vyhoz = Math.min(1, u / 0.07)
  return 0.05 * (1 - (1 - vyhoz) ** 2) + 0.95 * u ** 1.8
}
