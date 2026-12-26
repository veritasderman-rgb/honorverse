/** SMLOUVA tažení. Mění ji jen hlavní vlákno. Příběh (src/pribeh) dodává data, tažení (src/tazeni) drží stav, UI ukazuje. */
import type { StavSystemu } from '../system/typy'
import type { Kousek, Misto, Obtiznost, StavBitvy, Trida, ZadaniMise } from '../jadro/typy'

export type IdPostavy = 'varga' | 'sip' | 'haas' | 'roth' | 'reyes' | 'rook' | 'brandl' | 'krahe' | string
export interface Postava {
  id: IdPostavy; jmeno: string; funkce: string; strana: 'nasi' | 'jejich' | 'sami'
  /** jméno souboru v public/img/lide bez přípony; null = jen monogram */
  portret: string | null
  /** jedna věta do karty velitele */
  povaha: string
  kousek?: Kousek
  /** krátké hlášky v boji podle události; vybírají se náhodně, hrdinové se neopakují */
  hlasky?: Partial<Record<'zasah' | 'uspech' | 'ztraty' | 'zlom' | 'kousek' | 'vitezstvi' | 'rozkaz', string[]>>
}
export type Priznaky = Record<string, boolean | number>
export interface KdyzPriznak { je?: string[]; neni?: string[]; /** nejmenší hodnota číselného příznaku */ aspon?: Record<string, number> }
export interface Replika { kdo: IdPostavy | 'vypravec'; text: string; kdyz?: KdyzPriznak }
export interface Volba {
  id: string; text: string
  /** co hráč předem ví o následku, krátce; null = neví nic */
  naznak: string | null
  kdyz?: KdyzPriznak
  nasledek: { priznaky?: Priznaky; ocel?: number; /** o kolik se změní morálka flotily pro další misi */ moralka?: number; svaz?: NovySvaz; ztrati?: string }
  odpoved: Replika[]
}
export interface Rozhodnuti { id: string; otazka: Replika[]; volby: Volba[]; kdyz?: KdyzPriznak }
export interface NovySvaz { id: string; jmeno: string; trida: Trida; lodi: number; velitel?: IdPostavy; zkusenost?: 0 | 1 | 2 | 3 }

export interface MisePribehu {
  id: string; cislo: number; kapitola: 'saturn' | 'jupiter' | 'mars' | 'zeme'; nazev: string; misto: Misto
  /** jedna věta na mapu */
  popisek: string
  /** scéna před bojem */
  uvod: Replika[]
  /** úkol v bodech, přesně a krátce; prázdný = porada vypíše hlavní cíle bitvy */
  ukol: string[]
  /** rada štábu, jedna věta */
  rada: string
  pred?: Rozhodnuti
  /** kolik svazů si hráč smí vzít */
  mist: number
  /** Postaví bitvu z flotily, kterou hráč vybral. Čistá funkce. */
  zadani(s: StavTazeni, vybrane: SvazTazeni[]): ZadaniMise
  poVyhre: Replika[]
  /** prohra příběh neukončí, kde to jde: posune ho jinam */
  poProhre: Replika[]
  prohraPokracuje: boolean
  po?: Rozhodnuti
  odmena: { ocel: number; svaz?: NovySvaz; priznaky?: Priznaky; /** za vedlejší cíle, podle id cíle */ zaCil?: Record<string, { ocel?: number; priznaky?: Priznaky }> }
  kdyz?: KdyzPriznak
}
export interface KonecPribehu { id: string; nazev: string; kdyz?: KdyzPriznak; text: Replika[]; /** dovětek: co se stalo s lidmi */ epilog: { kdo: IdPostavy; text: string; kdyz?: KdyzPriznak }[] }
export interface Pribeh { nazev: string; prolog: Replika[]; postavy: Record<string, Postava>; pocatecni: NovySvaz[]; mise: MisePribehu[]; konce: KonecPribehu[] }

export interface SvazTazeni { id: string; jmeno: string; trida: Trida; lodi: number; maxLodi: number; velitel: IdPostavy | null; zkusenost: 0 | 1 | 2 | 3; /** body k dalšímu stupni */ praxe: number; vylepseni: string[]; vlajkova: boolean; /** id z VYZBROJ[trida]; chybí = výchozí (i ve starých uloženích) */ vyzbroj?: string }
export interface ZaznamMise { id: string; vyhra: boolean; kol: number; ztraty: number; zniceno: number; vedlejsi: string[] }
export interface StavTazeni {
  verze: 1; seed: number; obtiznost: Obtiznost; osloveni: 'Admirále' | 'Admirálko'
  /** index v pribeh.mise; mise s nesplněným kdyz se přeskočí */
  dalsi: number
  flotila: SvazTazeni[]; padli: { jmeno: string; velitel: IdPostavy | null; mise: string }[]
  ocel: number; moralka: number; priznaky: Priznaky; historie: ZaznamMise[]
  konec: string | null
  /** přelet systémem před misí; ve starých uloženích chybí */
  plavba?: PlavbaTazeni
}
/** `system` je rozehraná mapa; null = přelet skončil a zbytek se propíše do mise `mise`. */
export interface PlavbaTazeni { mise: string; system: StavSystemu | null; /** nejvýš tolik nábojů ponesou svazy do mise (0..1) */ zasoba?: number; /** v 1. kole soupeř nestřílí */ prekvapeny?: boolean }
export interface ZpravaPoMisi { vyhra: boolean; ocel: number; zmeny: { svaz: string; pred: number; po: number; povyseni: boolean }[]; ztraceno: string[]; cile: { text: string; splnen: boolean; hlavni: boolean }[] }

/** Implementuje src/tazeni/index.ts (čisté funkce, bez DOM; ukládání zvlášť v uloziste.ts) */
export interface RizeniTazeni {
  nove(o: { obtiznost: Obtiznost; osloveni: StavTazeni['osloveni']; seed: number }): StavTazeni
  mise(s: StavTazeni): MisePribehu | null
  /** repliky, které podle příznaků zazní; {osloveni} v textu nahradí */
  repliky(s: StavTazeni, r: Replika[]): Replika[]
  volby(s: StavTazeni, r: Rozhodnuti | undefined): Volba[]
  rozhodni(s: StavTazeni, r: Rozhodnuti, volba: string): StavTazeni
  zadani(s: StavTazeni, vybrane: string[]): ZadaniMise
  uzavri(s: StavTazeni, bitva: StavBitvy, vybrane: string[], kol: number): { stav: StavTazeni; zprava: ZpravaPoMisi }
  /** opravy a nákupy; vrací null, když nejde (málo oceli, plný stav) */
  oprav(s: StavTazeni, svaz: string, lodi: number): StavTazeni | null
  cenaOpravy(svaz: SvazTazeni): number
  vylepsi(s: StavTazeni, svaz: string, vylepseni: string): StavTazeni | null
  /** přezbrojení na poradě, zadarmo; null = takovou výzbroj třída nemá */
  vyzbroj(s: StavTazeni, svaz: string, vyzbroj: string): StavTazeni | null
  konec(s: StavTazeni): KonecPribehu | null
}
