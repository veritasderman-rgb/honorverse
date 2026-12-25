/** SMLOUVA plavby systémem (docs/SYSTEM.md). Mění ji jen hlavní vlákno. Jednotka délky = světelná minuta, tah = hodina. */
import type { Misto, Obtiznost, Strana, StavBitvy, Vec3, ZadaniMise } from '../jadro/typy'
import type { SvazTazeni } from '../tazeni/typy'

export type DruhTelesa = 'slunce' | 'planeta' | 'mesic' | 'pas' | 'stanice' | 'majak' | 'vrak'
export interface Teleso {
  id: string; druh: DruhTelesa; jmeno: string; poloha: Vec3; polomer: number
  /** co tu jde nabrat; ubývá */ zasoby?: { palivo?: number; naboje?: number; ocel?: number }
  drzi?: Strana | null
  /** Majáky: kam vede, 'domu' = cíl */ vede?: string
  /** příběhová mise nebo událost, která se tu spustí */ udalost?: string
}
export type RozkazPlavby =
  | { typ: 'let'; kam: Vec3; rychlost?: number }
  /** prulet = nebrzdit: proletět kolem na dostřel, krátká přestřelka a pryč */
  | { typ: 'stret'; cil: string; prulet?: boolean }
  | { typ: 'vyhnout'; koho: string }
  | { typ: 'zakryt'; teleso: string }
  | { typ: 'tise' }
  | { typ: 'doplnit'; teleso: string }
  | { typ: 'miny' }
  | { typ: 'majak'; teleso: string; /** kolik nejvýš letět; bez ní jako dosud */ rychlost?: number }
export interface Uskupeni {
  id: string; strana: Strana; jmeno: string
  svazy: SvazTazeni[]
  poloha: Vec3; /** světelných minut za hodinu */ rychlost: Vec3
  palivo: number; maxPalivo: number; naboje: number; maxNaboje: number
  /** id ze SESTAVY nebo vlastní */ sestava: string
  rozkaz: RozkazPlavby | null
  /** motory vypnuté: vidět jen zblízka */ tise: boolean
  /** hodin, než se po střetu seřadí */ rozhazene: number
}
/** Co jedna strana ví o cizím uskupení: poslední světlo, které k ní došlo. */
export interface Kontakt { id: string; videno: Vec3; rychlost: Vec3; /** kolik hodin je zpráva stará */ stari: number; /** odhad počtu lodí, null = neznámo */ lodi: [number, number] | null; /** poloměr, ve kterém teď může být */ nejistota: number; ztraceny: boolean }
export interface PoleMinSystemu { id: string; strana: Strana; poloha: Vec3; polomer: number; sila: number; odhalene: boolean }
export interface Stret {
  id: string; hrac: string; souper: string; poloha: Vec3
  druh: 'prulet' | 'souboj' | 'prepadeni'
  /** vzájemná rychlost, sv. min. za hodinu */ rychlost: number
  /** odkud hráč přilétá vůči soupeři */ uhel: 'celne' | 'zboku' | 'zezadu' | 'shora' | 'zdola'
  prekvapeny: Strana | null
  teleso: string | null; miny: string[]
}
export type UdalostPlavby =
  | { typ: 'kontakt'; t: number; id: string; novy: boolean }
  | { typ: 'ztracen'; t: number; id: string }
  | { typ: 'stret'; t: number; stret: Stret }
  | { typ: 'miny'; t: number; uskupeni: string; ztraty: number }
  | { typ: 'doplneno'; t: number; uskupeni: string; teleso: string }
  | { typ: 'prosel'; t: number; uskupeni: string; majak: string }
  | { typ: 'zprava'; t: number; kdo: string; text: string }
export interface StavSystemu {
  verze: 1; seed: number; obtiznost: Obtiznost; id: string; jmeno: string; misto: Misto
  hodina: number; /** po ní dorazí hlavní síly */ lhuta: number
  telesa: Teleso[]; uskupeni: Uskupeni[]; miny: PoleMinSystemu[]
  kontakty: Record<Strana, Kontakt[]>
  /** střet, který čeká na odehrání; do té doby se netáhne */ stret: Stret | null
  proslo: string[]
  /** světlo na cestě a úvahy soupeře; ukládá se, UI ho nečte a nikdy neukazuje */
  vnitrek?: unknown
  konec: null | { vysledek: 'prosli' | 'zniceni' | 'odrizli'; proslo: string[] }
}
export interface ZaznamHodiny {
  pred: StavSystemu; po: StavSystemu
  /** polohy uskupení po krocích 1/24 hodiny; soupeř je tu skutečný, scéna smí kreslit jen kontakty */
  drahy: Record<string, Vec3[]>
  kontakty: Kontakt[][]
  udalosti: UdalostPlavby[]
}
export interface PredpovedPlavby { draha: Vec3[]; /** kam se ještě dá za hodinu dostat: střed a poloměr */ dosah: { stred: Vec3; polomer: number }; palivo: number; prilet: number | null; /** kdy a kde se potká s cílem, podle toho, co víme */ setkani: { hodin: number; poloha: Vec3; rychlost: number; druh: Stret['druh'] } | null; /** jen u skutečné předpovědi z jádra: */ poLhute?: boolean; dostihnou?: number | null; palivoZa?: number[]; sberace?: number; vynese?: Vec3 | null }

/** Implementuje src/system/index.ts */
export interface RizeniSystemu {
  novy(o: { seed: number; obtiznost: Obtiznost; sablona: string; flotila: SvazTazeni[]; palivo?: number; naboje?: number }): StavSystemu
  rozkaz(s: StavSystemu, uskupeni: string, r: RozkazPlavby | null): StavSystemu
  predpoved(s: StavSystemu, uskupeni: string, r: RozkazPlavby | null): PredpovedPlavby
  rozdel(s: StavSystemu, uskupeni: string, svazy: string[]): StavSystemu | null
  spoj(s: StavSystemu, a: string, b: string): StavSystemu | null
  sestava(s: StavSystemu, uskupeni: string, sestava: string): StavSystemu
  hodina(s: StavSystemu): ZaznamHodiny
  zadaniStretu(s: StavSystemu, stret: Stret): ZadaniMise
  /** hráč smí nabídnutý průlet odmítnout, když to dráha dovolí */
  vyhnoutStretu(s: StavSystemu, stret: Stret): StavSystemu | null
  vysledekStretu(s: StavSystemu, stret: Stret, bitva: StavBitvy): StavSystemu
}
