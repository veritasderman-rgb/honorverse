/**
 * Povahy nepřátelských velitelů: úprava rozkazů bojové doktríny. Loď bez
 * `personality` sem vůbec nejde, takže se její chování nemění.
 */
import type { Contact, Order, ShipState, SimState } from './types'
import { add, dist, norm, scale, sub } from './vec'
import { SHIP_CLASSES } from '../data/defs'
import { CM_INTERCEPT_RANGE, SENSOR_UPDATE_INTERVAL } from './constants'

/** opatrný: couvá pod touto vzdáleností, zpět útočí až za druhou */
export const CAUTIOUS_STANDOFF = 4_000_000
const CAUTIOUS_RESUME = 5_000_000
const CAUTIOUS_HULL = 0.6
/** marnotratník: pálí i takhle daleko */
export const SPAMMER_RANGE = 14_000_000
/** lstivý: pod touto částí zásobníku šetří na krátkou vzdálenost */
export const CUNNING_RESERVE = 0.5
const CUNNING_CLOSE = 3_000_000
const CUNNING_EMCON = 4_000_000
const CUNNING_DECOY_SALVO = 3

export function applyPersonality(
  state: SimState, ship: ShipState, hostiles: Contact[], orders: Order[],
): Order[] {
  const def = SHIP_CLASSES[ship.classId]
  if (!ship.personality || !def) return orders
  let near: { c: Contact; d: number } | null = null
  for (const c of hostiles) {
    const d = dist(ship.pos, add(c.pos, scale(c.vel, c.age)))
    if (!near || d < near.d) near = { c, d }
  }
  if (!near) return orders
  let out = orders
  const throttle = (v: number): void => {
    out = out.filter(o => o.kind !== 'setThrottle')
    if (ship.throttle !== v) out.push({ kind: 'setThrottle', shipId: ship.id, throttle: v })
  }

  switch (ship.personality) {
    case 'cautious': {
      throttle(0.6) // silné boční štíty
      const retreating = ship.nav?.kind === 'course'
      if (near.d < (retreating ? CAUTIOUS_RESUME : CAUTIOUS_STANDOFF)
        || ship.hull < CAUTIOUS_HULL * def.hullPoints) {
        out = out.filter(o => o.kind !== 'intercept' && o.kind !== 'setCourse')
        if (!retreating) {
          const away = norm(sub(ship.pos, add(near.c.pos, scale(near.c.vel, near.c.age))))
          const dir = away.x === 0 && away.y === 0 ? { x: 1, y: 0 } : away
          out.push({ kind: 'setCourse', shipId: ship.id, dest: add(ship.pos, scale(dir, 100_000_000)), arriveAtRest: false })
        }
      }
      break
    }
    case 'aggressive':
      throttle(1) // hned a naplno
      if (!ship.activeSensors) out.push({ kind: 'setActiveSensors', shipId: ship.id, on: true })
      break
    case 'spammer':
      if (near.d < SPAMMER_RANGE && ship.tubeCooldown <= 0 && ship.missiles > 0
        && def.tubesPerBroadside > 0 && !out.some(o => o.kind === 'launchSalvo')) {
        out.push({
          kind: 'launchSalvo', shipId: ship.id, targetId: near.c.shipId,
          count: Math.min(def.tubesPerBroadside, ship.missiles), mode: 'auto',
        })
      }
      break
    case 'cunning': {
      if (ship.missiles < CUNNING_RESERVE * def.magazineMissiles && near.d > CUNNING_CLOSE) {
        out = out.filter(o => o.kind !== 'launchSalvo')
      }
      // drží ticho, dokud není blízko
      if (near.d > CUNNING_EMCON) {
        out = out.filter(o => !(o.kind === 'setActiveSensors' && o.on))
        if (ship.activeSensors) out.push({ kind: 'setActiveSensors', shipId: ship.id, on: false })
      }
      // salvy s rušičkou
      out = out.map(o => (o.kind === 'launchSalvo' && o.count >= 3 ? { ...o, escortJammer: true } : o))
      // návnada i na malou salvu
      if (ship.decoys > 0 && !ship.decoyActive && !out.some(o => o.kind === 'deployDecoy')) {
        const incoming = state.missiles.filter(m => m.phase !== 'dead' && m.side !== ship.side
          && m.targetId === ship.id && dist(m.pos, ship.pos) < 2 * CM_INTERCEPT_RANGE
          && (m.launchedAt === undefined || state.t - m.launchedAt >= SENSOR_UPDATE_INTERVAL))
        if (incoming.length >= CUNNING_DECOY_SALVO) out.push({ kind: 'deployDecoy', shipId: ship.id })
      }
      break
    }
  }
  return out
}
