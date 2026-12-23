/**
 * Bojová kamera — kdy záběr pustit a kdy ho utnout. ČISTÝ modul.
 *
 * Záběr je odměna, ne přerušení: první salva hráče, která zasáhla, první zásah
 * do vlastní lodi, a pak už jen mimořádné salvy s dlouhým odstupem. Zničení lodi
 * a kapitulace mají před salvou přednost, i ony ale drží rozestup.
 */
import type { Side, SimEvent } from '../../sim/types'
import { kolik, type VysledekSalvy } from './salvy'
import type { UdalostLodi } from './udalosti'

export type Duvod = 'prvniSalva' | 'prvniZasahDoNas' | 'mimoradna'
  | 'zniceni' | 'kapitulace' | 'tezkyZasah'

/** třídy, které mají 3D model; další loď = řádek tady a stavba v tools/blender/lode.py */
export const MODELY: Record<string, string> = {
  'dd-vichr': 'vichr', 'cl-sokol': 'sokol', 'ca-bastion': 'bastion',
  'bc-praporec': 'praporec', 'dn-vladar': 'vladar',
  'dd-cadiz': 'cadiz', 'cl-sevilla': 'sevilla', 'ca-burgos': 'burgos',
  'bc-aragon': 'aragon', 'dn-ural': 'toledo',
  'dd-korzar': 'salupa', 'cl-korzar': 'korzar',
  'merch-freighter': 'freighter', 'merch-runner': 'runner', 'merch-qship': 'qship',
  'station-zeta': 'stanice', 'disp-courier': 'kuryr',
}

/**
 * Nejvíc lodí v jednom záběru: střelec a cíl. Dvě zjednodušené lodě s klíny
 * střední telefon utáhne, s třetí už by se brala kvalita obrazu.
 */
export const MAX_LODI = 2

/** barva klínu, uzlů a stop: říká, čí loď je, ne kdo ji postavil (piráti létají i na Vichrech) */
export type Zar = 'avalon' | 'imperium' | 'civil'
export const zarStrany = (s: Side): Zar =>
  s === 'player' ? 'avalon' : s === 'enemy' ? 'imperium' : 'civil'

/** nejmenší rozestup dvou záběrů (ms skutečného času) */
export const ROZESTUP_MS = 25_000
/** rozestup pro mimořádnou salvu — ta už není „poprvé" */
export const ROZESTUP_MIMORADNE_MS = 120_000
/** další zničení nebo kapitulace v téže misi */
export const ROZESTUP_UDALOSTI_MS = 60_000
/** kolik zásahů dělá salvu mimořádnou (zničení cíle stačí samo) */
export const MIMORADNE_ZASAHU = 3

/** má pro obě lodě model a týká se lodi, které hráč velí? */
export function jeNaZaber(strelec: string, cil: string): boolean {
  return strelec in MODELY && cil in MODELY
}

/** událost patří na kameru: známe model a jde o loď hráče, nebo o loď, kterou hráč dorazil */
export function jeUdalostNaZaber(u: UdalostLodi): boolean {
  return u.lod.trida in MODELY && (u.lod.strana === 'player' || u.kdo?.strana === 'player')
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

  /** totéž pro zničení, kapitulaci a těžký zásah vlastní lodi */
  zvazUdalost(u: UdalostLodi, vlastniId: number | null, ted: number): Duvod | null {
    if (vlastniId == null) return null
    // kapitulaci si vynutila výzva hráče, i když poslední zásah nebyl jeho
    const nase = jeUdalostNaZaber(u) || (u.druh === 'kapitulace' && u.lod.trida in MODELY && u.lod.strana === 'enemy')
    if (!nase || (u.druh === 'tezkyZasah' && u.lod.id !== vlastniId)) return null
    const klid = ted - this.posledni
    const poprve = !this.hrano.has(u.druh)
    const dalsi = u.druh === 'tezkyZasah' ? ROZESTUP_MIMORADNE_MS : ROZESTUP_UDALOSTI_MS
    return klid >= (poprve ? ROZESTUP_MS : dalsi) ? u.druh : null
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

/** hlášení, kterým se kapitulace sama ohlásila — vlastní záběr si neutne */
export function hlasiKapitulaci(u: SimEvent, nove: readonly UdalostLodi[]): boolean {
  return (u.kind === 'comm' || u.kind === 'objective')
    && nove.some(x => x.druh === 'kapitulace' && x.lod.id === u.shipId)
}

/** v jedné dávce vyhrává zničení, pak kapitulace, pak těžký zásah */
const PORADI: Record<UdalostLodi['druh'], number> = { zniceni: 0, kapitulace: 1, tezkyZasah: 2 }
export const podlePrednosti = (u: readonly UdalostLodi[]): UdalostLodi[] =>
  [...u].sort((a, b) => PORADI[a.druh] - PORADI[b.druh])

/** uložená volba ('1'/'0'/nic) + omezený pohyb → je kamera zapnutá? Výslovná volba vyhrává. */
export function jeZapnuto(ulozeno: string | null, omezenyPohyb: boolean): boolean {
  return ulozeno === '1' || (ulozeno !== '0' && !omezenyPohyb)
}
