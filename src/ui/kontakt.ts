/**
 * Popis kontaktu pro hráče. Neutrální loď, kterou senzory plně určily (nebo je
 * v mapách), má v rozkazech i v rozhovorech jméno; tady ho hráč uvidí taky.
 * Nepřítel a falešná odezva zůstávají pod značkou trupu.
 */
import type { Contact, SimState } from '../sim/types'
import { SHIP_CLASSES } from '../data/defs'
import { getLang, t } from './i18n'

export const jmenoLode = (name: string): string =>
  getLang() === 'en' ? name.replace(/^Bóje /, 'Buoy ') : name

export function jmenoKontaktu(state: SimState, c: Contact): string | null {
  if (c.idQuality < 2 || c.mine) return null
  const lod = state.ships.find(s => s.id === c.shipId)
  if (!lod || lod.side !== 'neutral' || (lod.echo && c.echo !== 'revealed')) return null
  return jmenoLode(lod.name)
}

export const znackaKontaktu = (c: Contact): string =>
  c.idQuality === 0 ? t('common.unknown')
    : SHIP_CLASSES[c.classGuess]?.hullCode ?? (c.classGuess === 'neznámá' ? '???' : c.classGuess)

export const popisKontaktu = (state: SimState, c: Contact): string =>
  jmenoKontaktu(state, c) ?? `${znackaKontaktu(c)} #${c.shipId}`

/** třída, za kterou se kontakt vydává: ozbrojený „obchodník“ se do odhalení tváří jako nákladní loď */
export function tridaKontaktu(state: SimState, c: Contact): string {
  if (c.classGuess !== 'merch-qship') return c.classGuess
  return state.ships.find(s => s.id === c.shipId)?.side === 'neutral' ? 'merch-freighter' : c.classGuess
}
