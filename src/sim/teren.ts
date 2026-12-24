/**
 * Asteroidové pole (pravidlo mise 'asteroidCover'): kryje před senzory a trestá
 * plný tah. Bez state.cover vrací všude „čisto" a nečerpá PRNG.
 */
import { L } from './lang'
import type { Cover, DecorField, SimState, Vec2 } from './types'
import {
  ASTEROID_HIT_HULL, ASTEROID_HIT_RATE, ASTEROID_SAFE_SPEED, ASTEROID_SAFE_THROTTLE,
  COVER_BEHIND_ACTIVE, COVER_BEHIND_WEDGE, COVER_CLEAR_RANGE,
  COVER_INSIDE_ACTIVE, COVER_INSIDE_WEDGE,
} from './constants'
import { dist, len, vec3, zOf } from './vec'
import { rand } from './rng'

export function inField(fields: readonly DecorField[], p: Vec2): boolean {
  return fields.some(f => dist(f.center, p) < f.radius)
}

/** kryje pole cíl `to` před pozorovatelem v `from`? */
export function coverBetween(fields: readonly DecorField[], from: Vec2, to: Vec2): Cover | null {
  if (inField(fields, to)) return 'inside'
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dz = zOf(to) - zOf(from)
  const len2 = dx * dx + dy * dy + dz * dz
  for (const f of fields) {
    const k = len2 > 0
      ? Math.max(0, Math.min(1, ((f.center.x - from.x) * dx + (f.center.y - from.y) * dy
        + (zOf(f.center) - zOf(from)) * dz) / len2))
      : 0
    if (dist(f.center, vec3(from.x + dx * k, from.y + dy * k, zOf(from) + dz * k)) < f.radius) return 'behind'
  }
  return null
}

const CLEAR = { cover: null, wedge: 1, active: 1 } as const

/** násobiče dosahu detekce pro dvojici pozorovatel → cíl */
export function coverFactors(
  state: SimState, from: Vec2, to: Vec2,
): { cover: Cover | null; wedge: number; active: number } {
  if (!state.cover || dist(from, to) < COVER_CLEAR_RANGE) return CLEAR
  const cover = coverBetween(state.cover, from, to)
  if (cover === 'inside') return { cover, wedge: COVER_INSIDE_WEDGE, active: COVER_INSIDE_ACTIVE }
  if (cover === 'behind') return { cover, wedge: COVER_BEHIND_WEDGE, active: COVER_BEHIND_ACTIVE }
  return CLEAR
}

/** srážky s balvany: nad bezpečným tahem nebo rychlostí se poškodí prstenec či štít */
export function updateAsteroids(state: SimState, dt: number): void {
  if (!state.cover) return
  for (const ship of state.ships) {
    if (ship.destroyed || !inField(state.cover, ship.pos)) continue
    if (ship.doctrine === 'player' && state.flags[`said:field:${ship.id}`] !== true) {
      state.flags[`said:field:${ship.id}`] = true
      state.events.push({
        t: state.t, kind: 'message', shipId: ship.id, side: ship.side, speaker: 'engineer',
        text: L(`Jsme mezi balvany, ${ship.name} je krytá. Nad 60 % tahu to bude bolet.`,
          `We are among the rocks, ${ship.name} is hidden. Above 60 % thrust it will hurt.`),
      })
    }
    const push = ship.wedgeOn ? (ship.throttle - ASTEROID_SAFE_THROTTLE) / (1 - ASTEROID_SAFE_THROTTLE) : 0
    const speed = (len(ship.vel) - ASTEROID_SAFE_SPEED) / (2 * ASTEROID_SAFE_SPEED)
    const excess = Math.min(1.5, Math.max(0, push, speed))
    if (excess <= 0 || rand(state.rng) >= ASTEROID_HIT_RATE * excess * dt) continue
    const keys = ['impellerFwd', 'impellerAft', 'sidewallPort', 'sidewallStbd'] as const
    const key = keys[Math.floor(rand(state.rng) * keys.length)]
    ship.subsystems[key] = Math.max(0, ship.subsystems[key] - (0.08 + rand(state.rng) * 0.07))
    ship.hull = Math.max(1, ship.hull - ASTEROID_HIT_HULL) // balvan loď sám nezničí
    state.events.push({
      t: state.t, kind: 'subsystemHit', shipId: ship.id, side: ship.side, pos: { ...ship.pos },
      text: L(`${ship.name}: srážka s balvanem`, `${ship.name}: asteroid strike`),
    })
  }
}
