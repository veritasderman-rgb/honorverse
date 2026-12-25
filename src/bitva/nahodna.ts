/** Rychlá bitva: náhodné bojiště a nepřítel, k němu výběr z několika stejně drahých flotil. */
import type { VolbyBitvy } from './svet'
import type { Perk, Povaha } from './typy'

/** flotily podle velikosti; v jedné řadě stojí zhruba stejně */
export const FLOTILY: readonly (readonly (readonly string[])[])[] = [
  [['cl-sokol'], ['dd-vichr', 'dd-vichr'], ['dd-vichr', 'dd-korzar']],
  [['ca-bastion', 'dd-vichr'], ['cl-sokol', 'cl-sokol'], ['cl-sokol', 'dd-vichr', 'dd-vichr']],
  [['bc-praporec', 'cl-sokol', 'dd-vichr', 'dd-vichr'], ['ca-bastion', 'ca-bastion', 'cl-sokol', 'dd-vichr'], ['ca-bastion', 'cl-sokol', 'dd-vichr', 'dd-vichr', 'dd-vichr']],
]
const ONI: Record<string, string> = { 'dd-vichr': 'dd-cadiz', 'cl-sokol': 'cl-sevilla', 'ca-bastion': 'ca-burgos', 'bc-praporec': 'bc-aragon', 'dd-korzar': 'dd-korzar' }
const JM = ['Naděje', 'Rorýs', 'Kormorán', 'Ledňáček', 'Bludička'], JO = ['Toledo', 'Granada', 'León', 'Murcia', 'Navarra'], PO: Povaha[] = ['palebna', 'utocna', 'lstiva', 'opatrna']

/** kdo letí sám, má zkušeného kapitána */
const ZKUSENY: Perk[] = ['strelec', 'otacka']

export type Bojiste = 'asteroidy' | 'mlha' | 'erupce' | 'cisto'
export const bojiste = (seed: number): Bojiste => (['asteroidy', 'mlha', 'erupce', 'cisto'] as const)[seed % 4]
/** flotila nepřítele se losuje zvlášť, aby nešlo jen vzít zrcadlo té jeho */
const jeho = (seed: number, vel: number): readonly string[] => FLOTILY[vel][Math.floor(seed / 7) % FLOTILY[vel].length]

export function rychlaBitva(seed: number, vel: number, flotila = seed % FLOTILY[vel].length): VolbyBitvy {
  const b = bojiste(seed)
  return {
    seed, utocnik: Math.floor(seed / 4) % 2 ? 'my' : 'oni', asteroidy: b === 'asteroidy', mlha: b === 'mlha', ...(b === 'erupce' ? { boure: [3, 6] } : {}), bedny: 0,
    my: FLOTILY[vel][flotila].map((trida, i, a) => ({ id: i + 1, trida, jmeno: JM[i], ...(a.length === 1 ? { o: { perky: ZKUSENY } } : {}) })),
    oni: jeho(seed, vel).map((trida, i) => ({ id: 50 + i, trida: ONI[trida], jmeno: JO[i], povaha: PO[(seed + i) % 4] })),
  }
}
