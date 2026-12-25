/**
 * Co si plavba pamatuje navíc proti smlouvě: světlo na cestě, mysl soupeře, odložené střety.
 * Je součástí stavu (pole `vnitrek`), takže se ukládá s ním. UI a scéna ho nečtou.
 */
import type { Misto, Strana, Vec3 } from '../jadro/typy'
import type { Pamet } from './souper'
import type { RozkazPlavby, StavSystemu, Stret, Uskupeni } from './typy'

/** Posledních pár hodin pohybu: vzorek po 1/24 hodiny, 7 čísel (poloha, rychlost, tah; tah −1 = tiše). */
export interface Stopa { od: number; data: number[] }
export type Povaha = 'krahe' | 'ragna' | 'rada' | 'rook'
export interface Poslani {
  povaha: Povaha
  /** hlida = u Majáku nebo stanice, lovi = za hráčem, hlidkuje = obchůzka, navnada = svítí a láká, ustup = má dost */
  ukol: 'hlida' | 'lovi' | 'hlidkuje' | 'navnada' | 'ustup'
  /** těleso, které mu patří */ misto: string | null
  /** obchůzka */ trasa: Vec3[]; bod: number
  /** vyšlo najevo, že je to jen světlo */ odhalena?: boolean
  /** hodina, od které smí jednat (Rada čeká na razítko) */ razitko?: number
}
export interface Mysl { /** kam si myslí, že hráč míří: těleso → váha */ umysl: Record<string, number>; poslani: Record<string, Poslani>; polozilMiny: string[]; /** co si o hráči pamatuje; čte a píše jen souper.ts */ pamet?: Pamet }
export interface Vnitrek {
  stopy: Record<string, Stopa>
  /** `strana:id` → od kdy je cizí uskupení souvisle vidět */ videnoOd: Record<string, number>
  /** `hrac|souper` → do kdy se tihle dva po střetu míjejí */ klid: Record<string, number>
  fronta: Stret[]
  mysl: Mysl
  /** síla uskupení na začátku */ zaklad: Record<string, number>
  typ: string; dohled: number; ocel: number; citac: number
  /** kde hráč vletěl */ vstup: string
  padli: string[]
  hlavniSily: boolean
  /** pronásledovatel v přeletu tažení: do hodiny `od` se plíží potichu, pak jde po každém, koho vidí. Kdo mu zatočí z očí nebo koho přeletí, toho nechá být. Předpověď počítá, kdy nás dožene. */ honic?: { id: string; od: number; /** kolik hodin nás nevidí; HONIC_SLEPY a vzdá to */ slepy?: number; blizko?: boolean; vzdal?: boolean }
  /** svaz hráče → účinky rysů jeho lodí (id pro jádro) */ rysy?: Record<string, string[]>
  /** jak dlouho kdo nahazuje zavřený Maják */ nahazuje?: Record<string, number>
  /** po střetu čekají čluny: kdo tu hodinu zůstane bez motorů, sebere je */ cluny?: { uskupeni: string; do: number; svazy: Record<string, number> }[]
  /** uskupení, která už prošla, i s tím, co vezla; a kudy */ prosle?: Uskupeni[]; vychod?: string
  /** posun morálky hráče do bitev */ moralka: number
  misto: Misto
}
export type StavPlavby = StavSystemu & { vnitrek: Vnitrek }
/** id uskupení, které přiletí po lhůtě */
export const HLAVNI_SILY = 's-hlavni'
export const klicKlidu = (h: string, s: string) => `${h}|${s}`
export const druha: Record<Strana, Strana> = { hrac: 'souper', souper: 'hrac' }
export type Rozhodnuto = Record<string, RozkazPlavby | null>
/** Pracovní kopie stavu; vnitřek má vždycky. */
export function kopie(s: StavSystemu): StavPlavby {
  const k = structuredClone(s) as StavPlavby
  if (!k.vnitrek) throw new Error('Stav plavby nemá vnitřek: založte ho přes novy().')
  return k
}
