/** Čísla lodí v tahové bitvě. Avalon: obrana a senzory. Dorada: širší salvy. Piráti: rychlé a křehké. */
import type { BLod } from './typy'

export type Hodnoty = Pick<BLod, 'trupMax' | 'salva' | 'po' | 'stit' | 'energie' | 'pohyb' | 'senzory' | 'munice' | 'navnady' | 'plosiny'>
const h = (trupMax: number, salva: number, po: number, stit: number, energie: number, pohyb: number, senzory: number, munice: number, navnady: number, plosiny: number): Hodnoty =>
  ({ trupMax, salva, po, stit, energie, pohyb, senzory, munice, navnady, plosiny })

export const HODNOTY: Record<string, Hodnoty> = {
  'dd-vichr': h(7, 5, 2, 1, 3, 4, 6, 6, 1, 1),
  'cl-sokol': h(10, 7, 3, 1, 4, 4, 6, 6, 1, 1),
  'ca-bastion': h(14, 11, 4, 2, 6, 3, 5, 7, 1, 1),
  'bc-praporec': h(18, 14, 5, 2, 8, 3, 5, 7, 2, 1),
  'dn-vladar': h(26, 19, 7, 3, 11, 2, 5, 8, 2, 2),
  'dd-cadiz': h(7, 6, 1, 1, 3, 4, 5, 6, 1, 0),
  'cl-sevilla': h(10, 8, 2, 1, 4, 4, 5, 6, 1, 0),
  'ca-burgos': h(14, 13, 3, 2, 6, 3, 4, 7, 1, 1),
  'bc-aragon': h(18, 17, 4, 2, 8, 3, 4, 7, 1, 1),
  'dn-ural': h(25, 23, 5, 3, 11, 2, 4, 8, 1, 1),
  'dd-korzar': h(5, 4, 1, 0, 3, 5, 4, 4, 0, 0),
  'cl-korzar': h(8, 6, 1, 1, 4, 4, 4, 5, 1, 0),
  'station-zeta': h(16, 7, 5, 2, 6, 0, 7, 9, 1, 0),
  // archa z Výpravy: velká, pomalá, brání se, ale nebojuje
  kolebka: h(34, 4, 5, 2, 0, 1, 7, 9, 2, 0),
  'merch-freighter': h(9, 0, 1, 0, 0, 2, 2, 0, 0, 0),
}

export const POLOMER = 6
/** kolik lodí strany bojuje naráz, zbytek čeká v záloze */
export const NARAZ = 5
/** dolet raket a hranice, za kterou letí dvě kola */
export const DOLET = 9
export const DVE_KOLA = 5
export const DOSAH_ENERGIE = 2
export const DOSAH_RUSENI = 3
export const DOSAH_VYZVY = 4
/** přes mlhu nikdo nezaměří dál, ani dovnitř, ani ven */
export const DOHLED_V_MLZE = 2
/** oběžná dráha: do dvou polí od středu planety */
export const ORBITA = 2
export const ORBITA_VYHRA = 3
export const KOL = 9
/** odvalení na loď a bitvu */
export const ODVALY = 3
