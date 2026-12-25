/** Povahy velitelů: jak kdo rád bojuje, co ho bolí a kdy sáhne po svém kousku. */
import { smichej } from '../jadro/nahoda'
import type { StavBitvy, Strana, Svaz } from '../jadro/typy'

export type Povaha = 'utocny' | 'opatrny' | 'obchvatny'
export interface Letora {
  styl: Povaha
  /** chuť do útoku: −1 raději počká, +1 žene dopředu */ utok: number
  /** jak moc váží vlastní ztráty (1 = jako cizí) */ setri: number
  /** jak moc jde po slabých a načatých (1 = běžně) */ slabe: number
  /** kolikrát větší zisk chce, než použije kousek */ trpelivost: number
  /** svaz, kterému zbývá menší díl lodí, stáhne */ stahuje: number
}
const POVAHY: Povaha[] = ['utocny', 'opatrny', 'obchvatny']
const OBECNE: Record<Povaha, Letora> = {
  utocny: { styl: 'utocny', utok: 0.8, setri: 0.95, slabe: 1, trpelivost: 0.8, stahuje: 0.15 },
  opatrny: { styl: 'opatrny', utok: -0.6, setri: 1.08, slabe: 1, trpelivost: 1.4, stahuje: 0.4 },
  obchvatny: { styl: 'obchvatny', utok: 0, setri: 1, slabe: 1.2, trpelivost: 1, stahuje: 0.25 },
}
/** Lidé z příběhu. Krahe počká, šetří posádky a raněné svazy posílá dozadu; Ragna žene a riskuje; Rook loupí slabé. */
const ZNAMI: Record<string, Letora> = {
  krahe: { styl: 'opatrny', utok: -0.5, setri: 1.2, slabe: 0.8, trpelivost: 1.6, stahuje: 0.5 },
  ragna: { styl: 'utocny', utok: 1.4, setri: 0.8, slabe: 1.6, trpelivost: 0.6, stahuje: 0 },
  rook: { styl: 'obchvatny', utok: 0.2, setri: 1.15, slabe: 2.2, trpelivost: 0.8, stahuje: 0.45 },
  moll: { styl: 'utocny', utok: 0.6, setri: 0.9, slabe: 1, trpelivost: 1.2, stahuje: 0.1 },
  tove: { styl: 'obchvatny', utok: 0.2, setri: 1.1, slabe: 1.3, trpelivost: 0.9, stahuje: 0.4 },
  varga: { styl: 'opatrny', utok: -0.2, setri: 1.1, slabe: 1, trpelivost: 1.3, stahuje: 0.4 },
  sip: { styl: 'obchvatny', utok: 0.9, setri: 0.95, slabe: 1.3, trpelivost: 0.7, stahuje: 0.2 },
  haas: { styl: 'opatrny', utok: -0.3, setri: 1.15, slabe: 0.9, trpelivost: 1, stahuje: 0.35 },
  roth: { styl: 'utocny', utok: 0.4, setri: 1, slabe: 1, trpelivost: 1.2, stahuje: 0.3 },
  reyes: { styl: 'obchvatny', utok: 0, setri: 1.05, slabe: 1, trpelivost: 1.1, stahuje: 0.35 },
}
const pismena = (x: string) => { let h = 7; for (const c of x) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h }

/** Povaha celé strany podle seedu; platí, když flotilu nevede nikdo známý. */
export const povaha = (seed: number, strana: Strana): Povaha => POVAHY[smichej(seed, strana === 'hrac' ? 311 : 733) % 3]
export const obecna = (p: Povaha): Letora => OBECNE[p]
/** Povaha jednoho svazu: velitel, jinak ten, kdo vede flotilu. */
export function letora(s: Pick<Svaz, 'velitel'>, flotily: Letora): Letora {
  return s.velitel ? ZNAMI[s.velitel] ?? OBECNE[POVAHY[smichej(pismena(s.velitel), 17) % 3]] : flotily
}
/** Kdo vede flotilu, určuje velitel vlajkové lodi. */
export function letoraFlotily(stav: StavBitvy, strana: Strana): Letora {
  const zaklad = OBECNE[povaha(stav.seed, strana)], v = stav.svazy.find((s) => s.strana === strana && s.vlajkova && s.stav === 'boj' && s.prilet <= stav.kolo)
  return v ? letora(v, zaklad) : zaklad
}
