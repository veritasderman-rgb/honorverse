/** Čísla tažení na jednom místě: ceny, praxe, náhrady, pojistka proti slepé uličce. */
import type { Trida } from '../jadro/typy'

/** Ocel za jednu nahrazenou loď. Celá čísla, ať dílčí oprava sedí přesně. Plný svaz vyjde na 100 až 160. */
export const CENA_LODI: Record<Trida, number> = { stihaci: 2, fregaty: 3, torpedovci: 3, krizniky: 4, bitevni: 16, transporty: 3 }
export const MAX_VYLEPSENI = 2
/** Sklad na začátku: stačí na jedno vylepšení nebo pár lodí. */
export const POCATECNI_OCEL = 60
/** Po prohře (když příběh pokračuje) přijde tenhle díl odměny za misi. */
export const NAHRADA_PRI_PROHRE = 0.45
/** Ze zlomeného svazu, který utekl z bojiště, se tenhle díl přeživších nevrátí. */
export const OPOZDILCI = 0.15
/** Body praxe na další stupeň: z 0 na 1, z 1 na 2, z 2 na 3. Za misi je jich 2 až 8. */
/** Zničený vlajkový svaz se vrátí s tímhle dílem lodí. */
export const ZBYTEK_VLAJKOVEHO = 0.15
export const PRAXE_NA_STUPEN = [8, 14, 22]

export const POSILA = {
  /** flotila slabší než tenhle díl počáteční hodnoty dostane nováčky */
  prah: 0.55,
  /** pod tímhle dílem přijdou nováčci hned, bez ohledu na rozestup */
  nouze: 0.35,
  /** doplní se zhruba sem */
  cil: 0.65,
  /** nejméně tolik misí mezi dvěma posilami */
  rozestup: 2,
  /** tolik svazů má flotila vždycky */
  svazu: 3,
}

/** Velitelé, kteří v boji neumírají, pokud příběh nenastaví příznak `smrtelny_<id>`. */
export const NESMRTELNI = new Set(['varga', 'reyes', 'brandl', 'krahe'])
/** Šance, že velitel padne se svazem. */
export const SMRT_VELITELE = 0.4
