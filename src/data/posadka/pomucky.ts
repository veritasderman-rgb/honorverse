/** Zkrácený zápis replik scén. */
import type { Speaker } from '../../sim/types'
import type { Line, Text, When } from './typy'

export const t = (cs: string, en: string): Text => ({ cs, en })
export const r = (who: Speaker, cs: string, en: string, when?: When): Line =>
  ({ who, text: { cs, en }, ...(when ? { when } : {}) })
/** replika, při které už je kapitán s mluvčím sám */
export const sami = (who: Speaker, cs: string, en: string, when?: When): Line =>
  ({ ...r(who, cs, en, when), alone: true })
