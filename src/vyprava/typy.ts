/**
 * Výprava: archa Kolébka s pár tisíci lidmi letí domů přes neznámé soustavy.
 * Flotila putuje z bitvy do bitvy, nic se samo neobnoví. Čistá data (JSON),
 * náhoda jen ze `rng`, bez DOM.
 */
import type { Kapitan, Modul } from '../pomezi/typy'

export type Obt = 0 | 1 | 2
export type IdStartu = 'hlidka' | 'hradba' | 'veterani' | 'dilna'
export type DruhUzlu = 'start' | 'boj' | 'blokada' | 'obrana' | 'tezba' | 'signal' | 'mlhovina' | 'pristav' | 'brana'
export interface Uzel {
  id: number
  /** kolikátý skok */
  sloupec: number
  radek: number
  druh: DruhUzlu
  dal: number[]
  jmeno: string
  /** vzhled soustavy */
  zivot: number
  plyn: boolean
  seed: number
  /** kolik směn se tu ještě dá těžit */
  zasoba: number
  hotovo?: boolean
}
export interface VLod { id: number; trida: string; jmeno: string; /** díly trupu */ trup: number; bitvy: number; moduly: Modul[]; kapitan: Kapitan }
export interface Zapis { den: number; klic: string; v?: Record<string, string | number>; ton?: 'dobre' | 'zle' }
export type Odmena = 'vraky' | 'nadrze' | 'trosecnici' | 'mapy' | 'dily' | 'zkusenost'
export type Suroviny = 'ruda' | 'palivo' | 'lide'
export interface StavVypravy {
  v: 1
  seed: number
  rng: number
  obt: Obt
  den: number
  dalsiId: number
  uzly: Uzel[]
  kde: number
  ruda: number
  palivo: number
  /** volní lidé na arše: z nich jsou posádky nových lodí */
  lide: number
  /** o kolik skoků jsou stíhači pozadu */
  naskok: number
  /** trup Kolébky v dílech */
  archa: number
  /** s čím se vyplouvalo */
  start: IdStartu
  /** body, které má tahle cesta překonat (výzva odkazem), a den, když je to výprava dne */
  vyzva?: number
  den0?: string
  lode: VLod[]
  volni: Kapitan[]
  /** co slíbila nebo rozhodla posádka a později se vrátí */
  stopy: string[]
  bylo: string[]
  udalost: string | null
  /** bitva čeká na rozhodnutí */
  bitva: { druh: 'boj' | 'blokada' | 'obrana' | 'brana' | 'stihaci' } | null
  /** zajaté lodě čekají na rozhodnutí */
  korist: VLod[]
  padli: string[]
  /** po výhře si flotila z bojiště odnese jednu ze tří věcí */
  vyber?: Odmena[]
  /** kapitán Arriaga, který nám letí v patách: jedna loď, jedna paměť na celou cestu */
  lovec: { stav: 'zije' | 'padl' | 'zajat' | 'dluzi'; trup: number; setkani: number; minule: 'nic' | 'porazen' | 'vyhral' }
  denik: Zapis[]
  statistika: { bitev: number; vyher: number; velel: number; zajato: number; zachranenych: number }
  konec: { vyhra: boolean; jak: 'domov' | 'archa' | 'sami' | 'zavreno' } | null
}
