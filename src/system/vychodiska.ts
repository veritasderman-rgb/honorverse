/** Pronásledovatel nás dožene dřív, než doletíme: kdy na to upozornit a co se s tím dá dělat. Počítá jen z toho, co hráč ví. */
import { RYCHLOST } from './cisla'
import { predpoved, type Predpoved } from './predpoved'
import type { RozkazPlavby, StavSystemu } from './typy'
import { vzdal } from './vektor'
import type { StavPlavby } from './vnitrek'

export interface Vychodisko {
  id: 'pridat' | 'schovat' | 'bit'
  rozkaz: RozkazPlavby; predpoved: Predpoved
  /** pridat: stihneme to dřív než oni · schovat: ztratí nás z očí · bit: dá se s nimi setkat */ vyjde: boolean
  /** těleso, za které se schováme */ teleso?: string
}
const honicVeStavu = (s: StavSystemu) => { const h = (s as StavPlavby).vnitrek?.honic; return h && !h.vzdal && s.uskupeni.some((u) => u.id === h.id) ? h : null }
/** Za kolik hodin nás při dnešních rozkazech dostihnou; null = nikdo nás nehoní, nebo nedohoní. */
export function dostizeni(s: StavSystemu): { uskupeni: string; hodin: number } | null {
  if (!honicVeStavu(s) || s.stret || s.konec) return null
  const z = s.uskupeni.filter((u) => u.strana === 'hrac').flatMap((u) => { const d = predpoved(s, u.id, u.rozkaz).dostihnou; return d === null ? [] : [{ uskupeni: u.id, hodin: d }] })
  return z.sort((a, b) => a.hodin - b.hodin)[0] ?? null
}
/** Má se let hodinu za hodinou zastavit? Ano, když předpověď poprvé ukáže, že nás doženou. */
export const zacaliNasDohanet = (pred: StavSystemu, po: StavSystemu): boolean => !!dostizeni(po) && !dostizeni(pred)

/** Tři způsoby, jak z toho ven. Rozkaz stačí vydat, o ničem jiném se nerozhoduje. */
export function vychodiska(s: StavSystemu, uskupeni: string): Vychodisko[] {
  const u = s.uskupeni.find((x) => x.id === uskupeni), h = honicVeStavu(s)
  if (!u || !h) return []
  const ven: Vychodisko[] = [], r = u.rozkaz, vstup = (s as StavPlavby).vnitrek.vstup
  const cil = r?.typ === 'majak' ? r.teleso : s.telesa.filter((t) => t.druh === 'majak' && t.vede && t.id !== vstup).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]?.id
  const pridej = (id: Vychodisko['id'], rozkaz: RozkazPlavby, vyjde: (p: Predpoved) => boolean, teleso?: string) => { const p = predpoved(s, uskupeni, rozkaz); ven.push({ id, rozkaz, predpoved: p, vyjde: vyjde(p), ...(teleso ? { teleso } : {}) }) }
  if (cil) pridej('pridat', { typ: 'majak', teleso: cil, rychlost: RYCHLOST.max * 0.97 } as RozkazPlavby, (p) => p.prilet !== null && p.dostihnou === null)
  const kryt = s.telesa.filter((t) => t.druh === 'planeta').sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
  if (kryt) pridej('schovat', { typ: 'zakryt', teleso: kryt.id }, (p) => p.dostihnou === null, kryt.id)
  if (s.kontakty[u.strana].some((k) => k.id === h.id)) pridej('bit', { typ: 'stret', cil: h.id }, (p) => p.setkani !== null)
  return ven
}
