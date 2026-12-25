/**
 * Ohlášené útoky: soupeři dávají rozkazy na konci kola, takže hráč ještě před
 * dopadem vidí, kdo na jeho soustavu letí, a může srovnat síly. Čte jen to, co
 * je hráči na dohled. Nic nemění.
 */
import { silaLodi, silaPevnosti } from './boj'
import { nepratele, trasa, uroven, vidi } from './pravidla'
import type { Lod, StavPomezi, Strana } from './typy'

export interface Hrozba {
  kde: number
  strana: Strana
  jejich: number
  nase: number
  vyhled: 'ubranis' | 'vyrovnane' | 'neubranis'
}

export function utoky(s: StavPomezi): Hrozba[] {
  const vid = vidi(s, 'hrac'), out = new Map<string, Hrozba>()
  /** kde loď skončí po tomhle kole */
  const pristi = (l: Lod): number => (l.cil === null ? l.kde : trasa(s, l.strana, l.kde, l.cil)[0] ?? l.kde)
  for (const l of s.lode) {
    if (l.strana === 'hrac' || l.strana === 'nikdo' || l.cil === null || !vid.has(l.kde) || !nepratele(s, 'hrac', l.strana)) continue
    const kde = pristi(l)
    if (kde === l.kde || s.soustavy[kde].vlastnik !== 'hrac') continue
    const k = `${kde} ${l.strana}`, h = out.get(k) ?? { kde, strana: l.strana, jejich: 0, nase: 0, vyhled: 'ubranis' }
    h.jejich += silaLodi(s, l)
    out.set(k, h)
  }
  for (const h of out.values()) {
    h.nase = s.lode.filter(l => l.strana === 'hrac' && pristi(l) === h.kde).reduce((n, l) => n + silaLodi(s, l), 0)
      + silaPevnosti(uroven(s.soustavy[h.kde], 'pevnost'))
    const p = h.nase / Math.max(1e-6, h.jejich)
    h.vyhled = p >= 1.2 ? 'ubranis' : p >= 0.8 ? 'vyrovnane' : 'neubranis'
  }
  // nejhorší napřed
  return [...out.values()].sort((a, b) => a.nase / a.jejich - b.nase / b.jejich)
}
