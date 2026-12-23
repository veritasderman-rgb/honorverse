/**
 * Scény posádky mimo boj: rozhovory před misí a po ní a volby kapitána.
 * Čistá data; texty jsou v scenyNN.ts, stav a vyhodnocení v ui/posadka.
 */
import type { Speaker, Subsystems } from '../../sim/types'

export type Text = { cs: string; en: string }
/** stálé jádro posádky — má stav (důvěra, zkušenost, zranění) */
export type CrewId = 'xo' | 'engineer' | 'tactical' | 'comms'

/** Podmínka scény nebo repliky; vyplněná pole platí všechna zároveň. */
export interface When {
  outcome?: 'win' | 'lose'
  /** flag ze state.flags právě dohrané mise (jen scény po misi) */
  flag?: string
  notFlag?: string
  /** loď daného id je zničená / kapitulovala */
  destroyed?: number
  notDestroyed?: number
  surrendered?: number
  /** ztracené vlastní lodě: aspoň tolik */
  ownLossesMin?: number
  /** ztracené vlastní lodě: nejvýš tolik (0 = beze ztrát) */
  ownLossesMax?: number
  /** trup hráčovy lodi na konci mise pod tímto zlomkem */
  hullBelow?: number
  /** dřívější rozhodnutí ve tvaru 'idVolby:idMožnosti' */
  choice?: string
  notChoice?: string
  /** člen jádra je při této misi zraněný (zastupuje ho někdo jiný) */
  wounded?: CrewId
  notWounded?: CrewId
}

export interface Line {
  who: Speaker
  text: Text
  when?: When
  /** kapitán zůstal s mluvčím sám (oddělovač ve scéně) */
  alone?: boolean
}

export interface Scene {
  id: string
  place: Text
  when?: When
  lines: Line[]
}

export interface ChoiceOption {
  id: string
  /** co kapitán řekne */
  text: Text
  /** co to udělá hned, jednou větou pod tlačítkem */
  note: Text
  /** změna důvěry −2…+2 */
  trust?: Partial<Record<CrewId, number>>
  /** zraní člena jádra na další misi */
  wounds?: CrewId
  /** úprava poškození hráčovy lodi (ships[0]) před startem — vstup scénáře */
  subsystems?: Partial<Subsystems>
}

export interface Choice {
  id: string
  options: ChoiceOption[]
}

export interface MissionScenes {
  /** před misí; volba se ukáže pod posledním řádkem */
  before?: Scene
  choice?: Choice
  /** po misi: hraje PRVNÍ scéna, jejíž podmínka platí */
  after: Scene[]
}

/**
 * Rozhodnutí padlá uvnitř mise: po výhře se uloží první, jehož flag platí
 * (stejný zápis 'idVolby:idMožnosti' jako u voleb v rozhovoru).
 */
export interface MissionOutcomeChoice {
  id: string
  options: {
    id: string
    /** co si o tom posádka pamatuje (obrazovka Posádka), jednou větou */
    text?: Text
    when: When
    trust?: Partial<Record<CrewId, number>>
  }[]
}
