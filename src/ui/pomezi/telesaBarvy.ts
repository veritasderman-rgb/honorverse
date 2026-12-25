/** Barvy hvězd a planet sektoru; bez three.js, ať je smí číst i ploché obrazovky. */
import type { Soustava } from '../../pomezi/typy'
import { hash } from './geometrie'

export const HVEZDY = ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6', '#ff9a78', '#dfe8ff']

export const barvaHvezdy = (seed: number, id: number): string => HVEZDY[Math.floor(hash(`${seed}h${id}`) * HVEZDY.length)]
export const barvaPlanety = (x: Pick<Soustava, 'zivot' | 'plyn'>): { barva: string; plyn: boolean } => {
  const plyn = x.zivot === 0 && x.plyn === 3
  return { plyn, barva: plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][x.zivot] }
}
