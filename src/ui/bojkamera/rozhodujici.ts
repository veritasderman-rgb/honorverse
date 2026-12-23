/**
 * Rozhodující okamžik — během mise si pamatuje jediného nejsilnějšího kandidáta
 * k přehrání na obrazovce výsledku. ČISTÝ modul.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { SalvaEnergie } from './energie'
import type { Flotila } from './flotila'
import { jeNaZaber, jeUdalostNaZaber } from './pravidla'
import { kolik, type VysledekSalvy } from './salvy'
import type { Skok } from './skok'
import type { UdalostLodi } from './udalosti'

export type Kandidat =
  | { typ: 'salva'; salva: VysledekSalvy }
  | { typ: 'udalost'; udalost: UdalostLodi }
  | { typ: 'energie'; energie: SalvaEnergie }
  | { typ: 'flotila'; flotila: Flotila }
  | { typ: 'skok'; skok: Skok }

/** třídy lodí, které záběr potřebuje zblízka */
export function tridyKandidata(k: Kandidat): string[] {
  switch (k.typ) {
    case 'salva': return [k.salva.strelec.trida, k.salva.cil.trida]
    case 'energie': return [k.energie.strelec.trida, k.energie.cil.trida]
    case 'udalost': return [k.udalost.lod.trida]
    case 'skok': return [k.skok.lod.trida, ...(k.skok.doprovod ? [k.skok.doprovod.trida] : [])]
    case 'flotila': return []
  }
}

/** velikost lodi 0–1 podle trupu třídy: dreadnought váží víc než torpédoborec */
const vaha = (trida: string): number => Math.min(1, (SHIP_CLASSES[trida]?.hullPoints ?? 0) / 900)

/** síla okamžiku; 0 = nestojí za přehrání */
export function sila(k: Kandidat): number {
  if (k.typ === 'udalost') {
    const u = k.udalost
    if (!jeUdalostNaZaber(u) || u.druh === 'tezkyZasah') return 0
    // vlastní ztráta rozhoduje víc než cizí, kapitulace je tichý konec
    if (u.druh === 'kapitulace') return 60 + 20 * vaha(u.lod.trida)
    return (u.lod.strana === 'player' ? 110 : 100) + 40 * vaha(u.lod.trida)
  }
  // celkový záběr je úvod bitvy, ne její rozhodnutí
  if (k.typ === 'flotila') return 0
  // útěk za hyperlimit je sám o sobě výsledek, ale zničení a kapitulace váží víc
  if (k.typ === 'skok') return 58
  if (k.typ === 'energie') {
    const e = k.energie
    if (!jeNaZaber(e.strelec.trida, e.cil.trida) || (e.strelec.strana !== 'player' && e.cil.strana !== 'player')) return 0
    return Math.min(50, 20 + 5 * e.zbrani) + 5 * vaha(e.cil.trida)
  }
  const v = k.salva
  const zasahu = kolik(v, 'zasah')
  if (zasahu === 0 || !jeNaZaber(v.strelec.trida, v.cil.trida)) return 0
  if (v.strelec.strana !== 'player' && v.cil.strana !== 'player') return 0
  return Math.min(55, 6 * zasahu) + 5 * vaha(v.cil.trida)
}

/** silnější z obou; při shodě ten pozdější, bývá blíž rozhodnutí */
export function silnejsi(dosud: Kandidat | null, novy: Kandidat): Kandidat | null {
  const n = sila(novy)
  if (n <= 0) return dosud
  return !dosud || n >= sila(dosud) ? novy : dosud
}
