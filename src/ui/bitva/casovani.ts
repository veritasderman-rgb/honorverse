/** Rozložení událostí kola v čase: pohyb → energie → dopady → odpaly. Čistý modul. */
import type { Udalost } from '../../bitva/typy'

type Dopad = Extract<Udalost, { e: 'dopad' }>
export interface Casy {
  delka: number
  pohyb: [number, number]
  odval: Set<number>
  energie: { e: Udalost; t: number }[]
  salvy: Map<number, { t0: number; t1: number; e: Dopad }>
  dopady: [number, number]
  postoje: { e: Udalost; t: number }[]
  odpaly: { e: Udalost; t: number }[]
  konce: Map<number, { t: number; jak: 'znicena' | 'zajata' | 'odletela' }>
  posila: number
  /** kdy vyšlehne hvězda */
  erupce?: number
  /** nejdůležitější okamžik pro kameru: kdy a u koho */
  vrchol: { t: number; lod: number; od: number | null; vaha: number; brana?: true } | null
}

export function casovani(u: readonly Udalost[], brana?: number): Casy {
  const c: Casy = {
    delka: 0, pohyb: [0, 0.2], odval: new Set(), energie: [], salvy: new Map(), dopady: [0, 0], postoje: [], odpaly: [], konce: new Map(), posila: 0, vrchol: null,
  }
  const vrchol = (t: number, lod: number, od: number | null, vaha: number): void => { if (vaha > (c.vrchol?.vaha ?? 2.5)) c.vrchol = { t, lod, od, vaha } }
  let t = 0
  if (u.some(e => e.e === 'pohyb')) { c.pohyb = [0, 1.7]; t = 1.5 }
  for (const e of u) if (e.e === 'postoj') { if (e.co === 'odval') c.odval.add(e.lod); else if (e.co === 'clona') c.postoje.push({ e, t }) }
  const en = u.filter(e => e.e === 'energie')
  en.forEach((e, i) => { const a = t + 0.25 + i * 0.4; c.energie.push({ e, t: a }); if (e.e === 'energie') vrchol(a, e.cil, e.od, e.n) })
  if (en.length) t += 0.25 + en.length * 0.4 + 0.7
  const konecEnergie = t
  for (const e of u) if (e.e === 'postoj' && (e.co === 'rusit' || e.co === 'navnada')) c.postoje.push({ e, t })
  const dop = u.filter((e): e is Dopad => e.e === 'dopad')
  const erupce = u.some(e => e.e === 'erupce')
  if (erupce) { c.erupce = t + 0.5; t += 0.3 }
  c.dopady = [t + 1.1, t]
  dop.forEach((e, i) => {
    // co spálí hvězda, zmizí naráz
    const t0 = t + (e.proc === 'erupce' ? 0 : i * 0.32), t1 = t0 + 1.1
    c.salvy.set(e.salva, { t0, t1, e })
    vrchol(t1, e.cil, null, e.poskozeni)
    c.dopady[1] = t1
  })
  if (dop.length) t += (dop.length - 1) * 0.32 + 1.1 + 0.9
  // konec lodi patří k poslední ráně, kterou dostala
  let poDopadech = false, odlet: number | null = null
  for (const e of u) {
    if (e.e === 'dopad') poDopadech = true
    if (e.e === 'konec') {
      const d = [...c.salvy.values()].filter(a => a.e.cil === e.lod && a.e.poskozeni).pop(), g = c.energie.filter(a => a.e.e === 'energie' && a.e.cil === e.lod && a.e.n).pop()
      const kdy = e.jak !== 'znicena' ? t : poDopadech && d ? d.t1 + 0.35 : g ? g.t + 0.6 : konecEnergie
      c.konce.set(e.lod, { t: e.jak === 'odletela' ? odlet = odlet ?? kdy : kdy, jak: e.jak })
      if (e.jak === 'znicena') { vrchol(kdy - 0.4, e.lod, null, 30); t = Math.max(t, kdy + 1.8) }
    }
    if (e.e === 'postoj' && e.co === 'oprava') c.postoje.push({ e, t })
  }
  if (odlet !== null) t = Math.max(t, odlet + 1.6)
  const od = u.filter(e => e.e === 'odpal')
  od.forEach((e, i) => c.odpaly.push({ e, t: t + i * 0.16 }))
  if (od.length) t += od.length * 0.16 + 1.2
  c.posila = t
  if (u.some(e => e.e === 'posila')) t += 1.3
  // průlet bránou je poslední obraz celé výpravy, dostane svůj čas
  if (brana !== undefined && odlet !== null && c.konce.get(brana)?.jak === 'odletela') { c.vrchol = { t: odlet, lod: brana, od: null, vaha: 99, brana: true }; t = Math.max(t, odlet + 4) }
  c.delka = Math.max(0.6, t)
  return c
}
