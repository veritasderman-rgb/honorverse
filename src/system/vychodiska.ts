/** Pronásledovatel nás dožene dřív, než doletíme: kdy na to upozornit a co se s tím dá dělat. Počítá jen z toho, co hráč ví. */
import { RYCHLOST } from './cisla'
import { predpoved, type Predpoved } from './predpoved'
import type { RozkazPlavby, StavSystemu } from './typy'
import { vzdal } from './vektor'
import type { StavPlavby } from './vnitrek'

export interface Vychodisko {
  id: 'pridat' | 'schovat' | 'bit'
  rozkaz: RozkazPlavby; predpoved: Predpoved
  /** pridat: stihneme to dřív než oni · schovat: ztratí nás z očí a k Majáku pak doletíme ve lhůtě · bit: dá se s nimi setkat */ vyjde: boolean
  /** do cíle doletíme až po příchodu hlavních sil */ poLhute: boolean
  /** co stojí celý plán až k Majáku; null = Maják v něm není nebo k němu nedoletíme */ celkem: { palivo: number; hodin: number } | null
  /** schovat: za kolik hodin nás pustí a kolik paliva do té doby spálíme */ ukryt?: { palivo: number; hodin: number }
  /** těleso, za které se schováme */ teleso?: string
}
const honicVeStavu = (s: StavSystemu) => { const h = (s as StavPlavby).vnitrek?.honic; return h && !h.vzdal && s.uskupeni.some((u) => u.id === h.id) ? h : null }
/** Přelet v tažení příchodem hlavních sil končí; v Průlomu se dá letět i potom. */
export const lhutaJeKonec = (s: StavSystemu): boolean => !!(s as StavPlavby).vnitrek?.honic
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
  const ve = (p: Predpoved) => p.prilet !== null && p.dostihnou === null && !p.poLhute, cena = (p: Predpoved) => (p.prilet === null ? null : { palivo: p.palivo, hodin: p.prilet })
  if (cil) { const rozkaz: RozkazPlavby = { typ: 'majak', teleso: cil, rychlost: RYCHLOST.max * 0.97 }, p = predpoved(s, uskupeni, rozkaz); ven.push({ id: 'pridat', rozkaz, predpoved: p, vyjde: ve(p), poLhute: p.poLhute, celkem: cena(p) }) }
  const kryt = s.telesa.filter((t) => t.druh === 'planeta').sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
  if (kryt) {
    // úkryt nestačí: potom se ještě letí k Majáku a hlavní síly nečekají
    const rozkaz: RozkazPlavby = { typ: 'zakryt', teleso: kryt.id }, p = predpoved(s, uskupeni, rozkaz), plan = cil ? predpoved(s, uskupeni, rozkaz, { typ: 'majak', teleso: cil }) : null
    ven.push({ id: 'schovat', rozkaz, predpoved: p, vyjde: plan ? !!plan.ztrati && ve(plan) : p.dostihnou === null, poLhute: !!plan?.poLhute, celkem: plan && cena(plan), teleso: kryt.id, ...(plan?.ztrati && { ukryt: plan.ztrati }) })
  }
  if (s.kontakty[u.strana].some((k) => k.id === h.id)) { const rozkaz: RozkazPlavby = { typ: 'stret', cil: h.id }, p = predpoved(s, uskupeni, rozkaz); ven.push({ id: 'bit', rozkaz, predpoved: p, vyjde: p.setkani !== null, poLhute: false, celkem: null }) }
  return ven
}
