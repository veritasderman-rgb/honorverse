/**
 * Události: každá dá hráči volbu se známou cenou. Dopad volby je v textu
 * tlačítka (pomezi.ud.<id>.<volba>.dopad), nic se neděje potají.
 */
import { LODE } from './data'
import { bilance, frakce, kapacitaLidi, volniLide, vlastni, zprava } from './pravidla'
import { nahoda, novaLod } from './svet'
import type { StavPomezi } from './typy'

export interface Volba { id: string; lze?: (s: StavPomezi) => boolean; dopad: (s: StavPomezi) => void }
export interface Udalost {
  id: string
  mluvci: 'xo' | 'engineer' | 'tactical' | 'comms'
  lze?: (s: StavPomezi) => boolean
  volby: Volba[]
}
const ja = (s: StavPomezi) => frakce(s, 'hrac')
const mam = (co: 'ruda' | 'palivo', n: number) => (s: StavPomezi): boolean => ja(s)[co] >= n
const domov = (s: StavPomezi) => vlastni(s, 'hrac').find(x => x.domov === 'hrac') ?? vlastni(s, 'hrac')[0]

export const UDALOSTI: Udalost[] = [
  {
    id: 'uprchlici', mluvci: 'comms', lze: s => ja(s).lide < kapacitaLidi(s, 'hrac') + 6,
    volby: [
      { id: 'prijmout', lze: mam('ruda', 25), dopad: s => { ja(s).ruda -= 25; ja(s).lide += 10 } },
      { id: 'zasoby', lze: mam('palivo', 10), dopad: s => { ja(s).palivo -= 10; ja(s).lide += 3 } },
      { id: 'odmitnout', dopad: () => { /* nic */ } },
    ],
  },
  {
    id: 'vrak', mluvci: 'engineer',
    volby: [
      { id: 'opravit', lze: s => mam('ruda', 45)(s) && volniLide(s, 'hrac') >= LODE['dd-korzar'].lide,
        dopad: s => { ja(s).ruda -= 45; novaLod(s, 'hrac', 'dd-korzar', domov(s).id, { trup: 0.5, zasoby: 0.4 }) } },
      { id: 'rozebrat', dopad: s => { ja(s).ruda += 35 } },
      { id: 'data', dopad: s => { ja(s).vyzkum += 12 } },
    ],
  },
  {
    id: 'stavka', mluvci: 'xo', lze: s => bilance(s, 'hrac').ruda > 18,
    volby: [
      { id: 'pridat', lze: mam('ruda', 30), dopad: s => { ja(s).ruda -= 30; ja(s).lide += 3 } },
      { id: 'volno', dopad: s => { ja(s).ruda = Math.max(0, ja(s).ruda - Math.round(bilance(s, 'hrac').ruda * 0.7)) } },
      { id: 'tvrde', dopad: s => { ja(s).lide = Math.max(4, ja(s).lide - 6) } },
    ],
  },
  {
    id: 'pasek', mluvci: 'comms',
    volby: [
      { id: 'koupit', lze: mam('ruda', 40), dopad: s => { ja(s).ruda -= 40; ja(s).palivo += 60 } },
      { id: 'prodat', lze: mam('palivo', 30), dopad: s => { ja(s).palivo -= 30; ja(s).ruda += 40 } },
      { id: 'zabavit', dopad: s => {
        ja(s).palivo += 30
        const m = s.mir.korzari
        if (m !== undefined) delete s.mir.korzari
        const f = s.frakce.find(a => a.strana === 'korzari' && !a.porazena)
        if (f) f.ruda += 40
      } },
    ],
  },
  {
    id: 'zavada', mluvci: 'engineer', lze: s => s.lode.some(l => l.strana === 'hrac'),
    volby: [
      { id: 'dok', lze: mam('ruda', 20), dopad: s => { ja(s).ruda -= 20 } },
      { id: 'letat', dopad: s => {
        const l = s.lode.filter(a => a.strana === 'hrac').sort((a, b) => LODE[b.trida].vaha - LODE[a.trida].vaha)[0]
        if (l) l.trup = Math.max(0.15, l.trup - 0.3)
      } },
    ],
  },
  {
    id: 'zeld', mluvci: 'tactical', lze: s => s.frakce.some(f => f.strana === 'dorada' && !f.porazena),
    volby: [
      { id: 'azyl', dopad: s => { ja(s).vyzkum += 20; delete s.mir.dorada } },
      { id: 'vratit', dopad: s => { s.mir.dorada = Math.max(s.mir.dorada ?? 0, s.kolo + 4) } },
    ],
  },
  {
    id: 'zila', mluvci: 'engineer', lze: s => vlastni(s, 'hrac').some(x => x.ruda < 3),
    volby: [
      { id: 'kutat', lze: mam('ruda', 30), dopad: s => {
        ja(s).ruda -= 30
        const x = vlastni(s, 'hrac').filter(a => a.ruda < 3).sort((a, b) => (b.budovy.dul ?? 0) - (a.budovy.dul ?? 0))[0]
        if (x) x.ruda++
      } },
      { id: 'povrch', dopad: s => { ja(s).ruda += 25 } },
    ],
  },
  {
    id: 'cviceni', mluvci: 'tactical', lze: s => s.lode.some(l => l.strana === 'hrac'),
    volby: [
      { id: 'ostre', lze: mam('palivo', 15), dopad: s => { ja(s).palivo -= 15; for (const l of s.lode) if (l.strana === 'hrac') l.bitvy++ } },
      { id: 'simulator', dopad: s => { ja(s).vyzkum += 6 } },
    ],
  },
]
export const udalostDle = (id: string): Udalost | undefined => UDALOSTI.find(u => u.id === id)

export function losujUdalost(s: StavPomezi): void {
  if (s.kolo < 3 || nahoda(s) > 0.34) return
  const c = UDALOSTI.filter(u => !s.bylyUdalosti.slice(-5).includes(u.id) && (u.lze?.(s) ?? true))
  if (c.length) s.udalost = c[Math.floor(nahoda(s) * c.length)].id
}
export function zvol(s: StavPomezi, volba: string): boolean {
  const u = s.udalost ? udalostDle(s.udalost) : undefined
  const v = u?.volby.find(a => a.id === volba)
  if (!u || !v || !(v.lze?.(s) ?? true)) return false
  v.dopad(s)
  zprava(s, `ud.${u.id}`, { v: { co: `@volba:${u.id}.${v.id}` } })
  s.bylyUdalosti.push(u.id)
  s.udalost = null
  return true
}
