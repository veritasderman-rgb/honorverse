/** Rozehrané Dobývání Pomezí v prohlížeči (jeden slot). Poškozený nebo starý save se zahodí. */
import { LODE } from '../../pomezi/data'
import type { StavPomezi } from '../../pomezi/typy'

const KLIC = 'wob-pomezi-v1'
const jeCislo = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x)

export function platny(x: unknown): x is StavPomezi {
  const s = x as StavPomezi
  return !!s && s.v === 1 && jeCislo(s.rng) && jeCislo(s.kolo) && Array.isArray(s.soustavy) && s.soustavy.length > 2
    && s.soustavy.every((a, i) => a.id === i && jeCislo(a.x) && jeCislo(a.y) && !!a.budovy
      && Array.isArray(a.sousedi) && a.sousedi.every(j => !!s.soustavy[j]))
    && Array.isArray(s.lode) && s.lode.every(l => l.trida in LODE && !!s.soustavy[l.kde] && jeCislo(l.trup) && jeCislo(l.zasoby))
    && Array.isArray(s.frakce) && s.frakce.some(f => f.strana === 'hrac') && s.frakce.every(f => jeCislo(f.ruda) && jeCislo(f.palivo) && jeCislo(f.lide) && !!f.tech)
    && Array.isArray(s.stavby) && Array.isArray(s.znam) && Array.isArray(s.zpravy) && Array.isArray(s.korist) && Array.isArray(s.historie)
    && Array.isArray(s.bylyUdalosti) && !!s.mir && !!s.statistika && ['tah', 'hrac-letu', 'souperi-letu', 'konec'].includes(s.faze)
}
export function nacti(): StavPomezi | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KLIC) ?? 'null')
    return platny(x) ? x : null
  } catch { return null }
}
export function uloz(s: StavPomezi): void { try { localStorage.setItem(KLIC, JSON.stringify(s)) } catch { /* plno */ } }
export function smaz(): void { try { localStorage.removeItem(KLIC) } catch { /* noop */ } }
