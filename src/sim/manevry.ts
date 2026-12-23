/**
 * Křižování T: čisté dotazy na geometrii hrdla (pro mapu i testy) a hlášky
 * pod pravidlem mise 'crossingT'. Samotný účinek zásahu do hrdla (bez bočního
 * štítu, ×1,25) platí vždy — viz damage.ts.
 */
import { L } from './lang'
import type { ShipState, SimState, Vec2 } from './types'
import { CROSSING_CALL_RANGE } from './constants'
import { dist } from './vec'
import { attackAspect } from './defense'

type Hull = Pick<ShipState, 'pos' | 'heading'>

/**
 * 'we' = stojíme cíli před přídí a sami ho máme mimo vlastní hrdlo,
 * 'they' = totéž obráceně, null = ani jedno (i čelní střet).
 */
export function crossingState(own: Hull, foe: Hull): 'we' | 'they' | null {
  const we = attackAspect(foe as ShipState, own.pos as Vec2) === 'throat'
  const they = attackAspect(own as ShipState, foe.pos as Vec2) === 'throat'
  return we === they ? null : we ? 'we' : 'they'
}

/** hlášky o křižování (jednou na cíl a na vlastní loď) — jen s pravidlem mise */
export function updateCrossing(state: SimState): void {
  if (!state.rules?.crossingT) return
  for (const own of state.ships) {
    if (own.destroyed || own.doctrine !== 'player') continue
    for (const c of state.contacts[own.side] ?? []) {
      if (c.memory === true || c.idQuality < 1) continue
      const foe = state.ships.find(s => s.id === c.shipId)
      if (!foe || foe.destroyed || foe.surrendered || foe.side !== 'enemy') continue
      if (dist(own.pos, foe.pos) > CROSSING_CALL_RANGE) continue
      const who = crossingState(own, foe)
      if (who === null) continue
      const key = who === 'we' ? `said:cross-we:${foe.id}` : `said:cross-they:${own.id}`
      if (state.flags[key] === true) continue
      state.flags[key] = true
      state.events.push({
        t: state.t, kind: 'message', shipId: own.id, side: own.side, speaker: 'tactical',
        text: who === 'we'
          ? L(`Křižujeme ${foe.name} před přídí. Palte do hrdla!`,
            `We are crossing ${foe.name}'s bow. Fire down her throat!`)
          : L(`${foe.name} nám křižuje příď. Stočte se, jsme bez štítu!`,
            `${foe.name} is crossing our bow. Turn, we are open!`),
      })
    }
  }
}
