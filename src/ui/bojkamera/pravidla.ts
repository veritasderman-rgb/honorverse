/**
 * Bojová kamera — kdy záběr pustit a kdy ho utnout. ČISTÝ modul.
 *
 * Záběr je odměna, ne přerušení: první salva hráče, která zasáhla, první zásah
 * do vlastní lodi, a pak už jen mimořádné salvy s dlouhým odstupem.
 */
import type { SimEvent } from '../../sim/types'
import { kolik, type VysledekSalvy } from './salvy'

export type Duvod = 'prvniSalva' | 'prvniZasahDoNas' | 'mimoradna'

/** třídy, které mají 3D model; další loď = řádek tady a stavba v tools/blender/lode.py */
export const MODELY: Record<string, string> = {
  'ca-bastion': 'bastion',
  'ca-burgos': 'burgos',
}

/** nejmenší rozestup dvou záběrů (ms skutečného času) */
export const ROZESTUP_MS = 25_000
/** rozestup pro mimořádnou salvu — ta už není „poprvé" */
export const ROZESTUP_MIMORADNE_MS = 120_000
/** kolik zásahů dělá salvu mimořádnou (zničení cíle stačí samo) */
export const MIMORADNE_ZASAHU = 3

/** má pro obě lodě model a týká se lodi, které hráč velí? */
export function jeNaZaber(strelec: string, cil: string): boolean {
  return strelec in MODELY && cil in MODELY
}

export class Rezie {
  private hrano = new Set<Duvod>()
  private posledni = -Infinity

  /** důvod k záběru, nebo null. `ted` = skutečný čas v ms, `vlastniId` = loď hráče */
  zvaz(v: VysledekSalvy, vlastniId: number | null, ted: number): Duvod | null {
    if (vlastniId == null || !jeNaZaber(v.strelec.trida, v.cil.trida)) return null
    const odNas = v.strelec.id === vlastniId
    if (!odNas && v.cil.id !== vlastniId) return null
    const zasahu = kolik(v, 'zasah')
    if (zasahu === 0) return null
    const klid = ted - this.posledni
    if (klid < ROZESTUP_MS) return null
    const poprve: Duvod = odNas ? 'prvniSalva' : 'prvniZasahDoNas'
    if (!this.hrano.has(poprve)) return poprve
    return klid >= ROZESTUP_MIMORADNE_MS && (v.znicen || zasahu >= MIMORADNE_ZASAHU)
      ? 'mimoradna' : null
  }

  /** záběr opravdu začal (nespuštěný si „poprvé" nespotřebuje) */
  spusteno(d: Duvod, ted: number): void {
    this.hrano.add(d)
    this.posledni = ted
  }
}

/** událost, u které hráč musí vidět bojiště: komunikace, cíl mise, zpráva mise */
export function utinaZaber(u: SimEvent): boolean {
  return u.kind === 'comm' || u.kind === 'objective'
    || (u.kind === 'message' && u.slowdown === true && !u.speaker)
}

/** uložená volba ('1'/'0'/nic) + omezený pohyb → je kamera zapnutá? Výslovná volba vyhrává. */
export function jeZapnuto(ulozeno: string | null, omezenyPohyb: boolean): boolean {
  return ulozeno === '1' || (ulozeno !== '0' && !omezenyPohyb)
}
