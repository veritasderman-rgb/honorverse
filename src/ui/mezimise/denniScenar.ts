/** Scénář denní bitvy: volná bitva složená z data, s vlastním id a zadáním. */
import type { Scenario } from '../../sim/types'
import { buildSkirmish, type DenniBitva } from '../../data/skirmish'
import { getLang } from '../i18n'

export const idDenni = (datum: string): string => `daily-${datum}`
export const jeDenni = (id: string): boolean => id.startsWith('daily-')
/** bitva o soustavu v Dobývání Pomezí */
export const jePomezi = (id: string): boolean => id.startsWith('pomezi-')
/** bitva mimo kampaň: nezapisuje se do ní a neukládá se rozehraná */
export const jeVolnaBitva = (id: string): boolean => id === 'skirmish' || jeDenni(id) || jePomezi(id)

export function denniScenar(b: DenniBitva): Scenario {
  const sc = buildSkirmish(b.cfg)
  const en = getLang() === 'en'
  return {
    ...sc,
    ships: sc.ships.map(s => (s.side === 'enemy' && b.povahy ? { ...s, personality: b.povahy.nepritel } : s)),
    id: idDenni(b.datum),
    title: en ? `Daily battle ${b.datum}` : `Denní bitva ${b.datum}`,
    briefing: en
      ? 'One battle a day, the same for every captain. Destroy the enemy fleet.'
      : 'Jedna bitva denně, pro všechny kapitány stejná. Znič nepřátelskou flotilu.',
  }
}
