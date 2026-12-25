/** Čísla módu Dobývání Pomezí na jednom místě: ceny, výnosy, technologie. */
import type { Budova, Majitel, Obtiznost, Strana, Tech, Velikost } from './typy'

export const KOL_CELKEM = 40
/** podíl soustav, který znamená okamžitou výhru */
export const PODIL_VYHRY = 0.6

export interface CenaLodi { ruda: number; palivo: number; lide: number; kola: number; lodenice: number; vaha: number }
export const LODE: Record<string, CenaLodi> = {
  'dd-vichr': { ruda: 40, palivo: 10, lide: 8, kola: 1, lodenice: 1, vaha: 1 },
  'cl-sokol': { ruda: 80, palivo: 20, lide: 13, kola: 2, lodenice: 1, vaha: 2 },
  'ca-bastion': { ruda: 140, palivo: 35, lide: 20, kola: 2, lodenice: 2, vaha: 3.5 },
  'bc-praporec': { ruda: 210, palivo: 55, lide: 28, kola: 3, lodenice: 3, vaha: 5 },
  'dn-vladar': { ruda: 340, palivo: 90, lide: 42, kola: 4, lodenice: 3, vaha: 8 },
  'dd-cadiz': { ruda: 40, palivo: 10, lide: 8, kola: 1, lodenice: 1, vaha: 1 },
  'cl-sevilla': { ruda: 80, palivo: 20, lide: 13, kola: 2, lodenice: 1, vaha: 2 },
  'ca-burgos': { ruda: 140, palivo: 35, lide: 20, kola: 2, lodenice: 2, vaha: 3.5 },
  'bc-aragon': { ruda: 210, palivo: 55, lide: 28, kola: 3, lodenice: 3, vaha: 5 },
  'dn-ural': { ruda: 340, palivo: 90, lide: 42, kola: 4, lodenice: 3, vaha: 8 },
  'dd-korzar': { ruda: 24, palivo: 7, lide: 5, kola: 1, lodenice: 1, vaha: 0.6 },
  'cl-korzar': { ruda: 52, palivo: 14, lide: 9, kola: 1, lodenice: 1, vaha: 1.3 },
}
const AVALON = ['dd-vichr', 'cl-sokol', 'ca-bastion', 'bc-praporec', 'dn-vladar']
export const TRIDY: Record<Strana, string[]> = {
  hrac: AVALON,
  liga: AVALON.slice(0, 4),
  dorada: ['dd-cadiz', 'cl-sevilla', 'ca-burgos', 'bc-aragon', 'dn-ural'],
  korzari: ['dd-korzar', 'cl-korzar', 'ca-burgos'],
}

export const BUDOVY: Budova[] = ['dul', 'rafinerie', 'habitat', 'laborator', 'lodenice', 'pevnost']
export const CENA_BUDOVY: Record<Budova, number[]> = {
  dul: [30, 60, 100], rafinerie: [30, 60, 100], habitat: [40, 75, 120],
  laborator: [45, 90, 140], lodenice: [60, 120, 200], pevnost: [70, 130],
}
/** obsluha na jednu úroveň */
export const OBSLUHA: Record<Budova, number> = {
  dul: 4, rafinerie: 3, habitat: 1, laborator: 5, lodenice: 4, pevnost: 5,
}
/** správa jedné soustavy mimo domovskou */
export const SPRAVA = 3
export const CENA_OSADY = 35

/** násobek výnosu podle vydatnosti 1–3 */
export const VYDATNOST = [0, 0.7, 1, 1.5]
export const VYNOS = { dul: 9, rafinerie: 7, laborator: 4, zakladRuda: 3, zakladPalivo: 2 }
export const PROVOZ_PALIVO = 0.6

export const TECHY: Tech[] = ['rakety', 'obrana', 'pohon', 'tezba', 'pruzkum']
export const CENA_TECHU = [20, 45, 80]

/** příjmy soupeřů */
export const NASKOK: Record<Obtiznost, number> = { lehka: 0.75, stredni: 1.08, tezka: 1.8 }
export const POCET_SOUSTAV: Record<Velikost, number> = { mala: 12, velka: 18 }
export const SOUPERI: Record<Velikost, Strana[]> = { mala: ['dorada', 'korzari'], velka: ['dorada', 'korzari', 'liga'] }

export const JMENA_SOUSTAV = [
  'Kotva', 'Lomnice', 'Tichý brod', 'Vernera', 'Popelka', 'Astorga', 'Zlatý klín', 'Merenda', 'Hvozd', 'Kalvárie',
  'Osamělá', 'Sedlo', 'Ribera', 'Stříbrná', 'Morana', 'Dolní práh', 'Hasičova', 'Ostrava Nova', 'Kopí', 'Rozcestí',
  'Mlýnice', 'Santa Clara', 'Havraní', 'Větrník',
]
export const JMENA_LODI: Record<Majitel, string[]> = {
  hrac: ['Naděje', 'Trpělivost', 'Pevná', 'Rorýs', 'Kormorán', 'Lomcovák', 'Jitřenka', 'Vytrvalá', 'Ledňáček', 'Hradba', 'Odvaha', 'Bludička', 'Rarášek', 'Slavnost', 'Poctivá', 'Severka'],
  liga: ['Volnost', 'Dohoda', 'Sázka', 'Podíl', 'Rabat', 'Dividenda', 'Smlouva', 'Protekce', 'Úrok', 'Zástava'],
  dorada: ['Toledo', 'Córdoba', 'Granada', 'Castilla', 'Navarra', 'León', 'Murcia', 'Salamanca', 'Zaragoza', 'Almería', 'Huelva', 'Jaén'],
  korzari: ['Křivák', 'Rezavá', 'Bez pardonu', 'Hyena', 'Šidlo', 'Pohrobek', 'Zubatá', 'Dlužník', 'Kudla', 'Mrchožrout', 'Hadr', 'Sirotek'],
  nikdo: ['Závora', 'Hlídač', 'Mýtný', 'Pes', 'Vrátný', 'Starousedlík'],
}
export const PREDPONA: Record<Majitel, string> = { hrac: 'ANS ', liga: 'LVK ', dorada: 'IDS ', korzari: '', nikdo: '' }
/** součinitel síly při rychlém vyřešení: bez velitele kapitáni hrají na jistotu */
export const BEZ_VELITELE = 0.9
