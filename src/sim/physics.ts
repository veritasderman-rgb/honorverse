/**
 * Fyzika lodí: autopilot (nav plán), otáčení, akcelerace impelerem,
 * integrace pohybu. Jednotky: km, s, km/s, km/s². Úhly rad.
 */
import type { ShipState, SimState, Vec2 } from './types'
import { EMERGENCY_THROTTLE_MAX, G, INTERCEPT_PASS_SPEED, NALET_DRZENI, SHIP_MAX_SPEED, SIM_DT, THRUSTER_G, TURN_RATE } from './constants'
import { add, angleDiff, angleOf, clampLen, dot, fromDir, len, norm, pitchOf, scale, sub, zOf } from './vec'
import { SHIP_CLASSES } from '../data/defs'
import { interceptSolution } from './intercept'
import { formationLeader, formationSlotPos } from './formation'

/** tolerance odchylky headingu, při které loď smí zrychlovat (rad) */
const ACCEL_HEADING_TOLERANCE = 0.3
/** práh „dorazili jsme“: vzdálenost od cíle kurzu (km) */
const ARRIVE_DIST = 100
/** práh „dorazili jsme“ pro arriveAtRest: zbytková rychlost (km/s) */
const ARRIVE_SPEED = 1
/** station-keeping: tlumení přibližovací rychlosti (< 1 ⇒ konverguje bez kmitů) */
const FORMATION_DAMPING = 0.7
/** station-keeping: pod tuto odchylku od žádané rychlosti loď jen koastuje (km/s) */
const FORMATION_VEL_TOLERANCE = 2
/**
 * station-keeping: proporcionální zóna u slotu — žádaná přibližovací rychlost
 * max. d/60 s (√-profil je u nuly příliš strmý → limitní kmity ±40 km/s)
 */
const FORMATION_APPROACH_TIME = 60

/** rozkazový výkon: 0–120 % (nad 100 % nouzový výkon — riziko řeší crew.ts) */
const clampThrottle = (x: number): number =>
  Math.min(EMERGENCY_THROTTLE_MAX, Math.max(0, x))

/** nálet: s touhle částí převýšení už se letí normálně na bod nad cílem */
const NALET_TOLERANCE = 0.1
/** nejrychlejší klesání při náletu (km/s): rychlý míjivý střet by loď stáhl pod cíl */
const NALET_KLESANI = 1500

/** žádaný směr přídě: kurz v rovině a stoupání */
export interface Smer { heading: number; pitch: number }
const smer = (v: Vec2): Smer => ({ heading: angleOf(v), pitch: pitchOf(v) })
/** svislá rychlost, kterou už nemá cenu rušit (km/s) */
const SVISLA_RYCHLOST = 20
/** při skoro svislém letu nemá kurz v rovině smysl, loď si nechá dosavadní */
const SVISLE = 1.45

/** normalizace úhlu do (−π, π] */
const normAngle = (a: number): number => angleDiff(a, 0)

/**
 * Plánovací akcelerace: max třídy × throttle × efektivita impelerů.
 * Nezohledňuje wedgeOn — plán má smysl i před zapnutím klínu.
 */
function planningAccel(ship: ShipState): number {
  const def = SHIP_CLASSES[ship.classId]
  if (!def) return 0
  const impellers = (ship.subsystems.impellerFwd + ship.subsystems.impellerAft) / 2
  return def.maxAccelG * G * clampThrottle(ship.throttle) * impellers
}

/**
 * Station-keeping formace: žádaný heading pro držení slotu vůči leaderovi.
 * Žádaná rychlost = leaderova + přibližovací složka √(2·a·d)·tlumení směrem
 * na slot (brachystochrona s tlumením — konverguje bez trvalých kmitů);
 * loď akceleruje ve směru rozdílu rychlostí. Null = v slotu / bez leadera.
 */
export function formationHeading(state: SimState, ship: ShipState): number | null {
  return formationDir(state, ship)?.heading ?? null
}

function formationDir(state: SimState, ship: ShipState): Smer | null {
  const f = ship.formation
  if (!f) return null
  const leader = formationLeader(state, ship)
  if (!leader) return null
  const a = planningAccel(ship)
  if (a <= 0) return null
  const slot = formationSlotPos(leader, f.kind, f.slot)
  const e = sub(slot, ship.pos)
  const d = len(e)
  const approach = Math.min(
    Math.sqrt(2 * a * d) * FORMATION_DAMPING, d / FORMATION_APPROACH_TIME, SHIP_MAX_SPEED)
  const vDes = d > 0 ? add(leader.vel, scale(e, approach / d)) : { ...leader.vel }
  const dv = sub(vDes, ship.vel)
  if (len(dv) < FORMATION_VEL_TOLERANCE) return null // slot drží — koast
  return smer(dv)
}

/**
 * Kurz s výškou: kdy začít brzdit stoupání (klesání), aby loď zadanou výšku
 * nepřestřelila a nechala se v ní nést dál. 0 = není třeba, jinak směr tahu.
 */
function srovnani(ship: ShipState, nav: { dest: Vec2; then?: Vec2[] }, accel: number): -1 | 0 | 1 {
  const vz = zOf(ship.vel)
  if (Math.abs(vz) < SVISLA_RYCHLOST) return 0
  const zbyva = zOf(nav.dest) - zOf(ship.pos)
  const nahoru = Math.sign(vz)
  // trasa stoupá dál stejným směrem: bodem se jen prolétá
  if (nav.then?.[0] && (zOf(nav.then[0]) - zOf(nav.dest)) * nahoru > 0) return 0
  const draha = (vz * vz) / (2 * accel * Math.SQRT1_2) + Math.abs(vz) * (Math.PI / 2 / TURN_RATE)
  return zbyva * nahoru <= draha && zbyva * nahoru > -draha ? (-nahoru as -1 | 1) : 0
}

/**
 * Žádaný heading dle nav plánu. Null = žádný plán / cíl neexistuje /
 * kurz dokončen — loď nemanévruje.
 */
export function desiredHeading(ship: ShipState, state: SimState): number | null {
  return desiredDir(ship, state)?.heading ?? null
}

/** totéž i se stoupáním */
export function desiredDir(ship: ShipState, state: SimState): Smer | null {
  const nav = ship.nav
  if (!nav) return null
  const accel = planningAccel(ship)

  if (nav.kind === 'intercept') {
    // každý tick přepočet na skutečnou pozici cíle
    const target = state.ships.find((s) => s.id === nav.targetId && !s.destroyed)
    if (!target) {
      // cíl náletu padl: zbylé stoupání zruš, jinak loď odpluje nad bojiště
      const vz = zOf(ship.vel)
      return nav.dz && accel > 0 && ship.wedgeOn && Math.abs(vz) > SVISLA_RYCHLOST
        ? { heading: ship.heading, pitch: -Math.sign(vz) * Math.PI / 2 } : null
    }
    // GUVERNÉR DOJEZDU: bojový intercept nemá cílem proletět kolem cíle
    // tisíci km/s — jakmile by nebrzděný dolet překročil průletovou rychlost,
    // otoč se a brzdi VŮČI CÍLI (kilt k nepříteli — kanonická decelerace).
    // Brzdí se ale až kdy je to nutné (brzdná dráha ≥ zbytek), ne od půlky
    // letu jako dřív — loď už necouvá hned po rozkazu.
    // drží úhel, ne pevnou výšku: blízko cíle by ho pevné převýšení dovedlo rovnou nad klín
    let dz = 0, klesani = 0
    if (nav.dz) {
      const rx = target.pos.x - ship.pos.x, ry = target.pos.y - ship.pos.y, vod = Math.hypot(rx, ry)
      const strop = Math.tan(NALET_DRZENI) * vod
      dz = Math.sign(nav.dz) * Math.min(Math.abs(nav.dz), strop)
      // výška, na kterou se míří, s přibližováním klesá: srovnává se i svislá rychlost
      if (strop < 1.6 * Math.abs(nav.dz) && vod > 0) {
const vzdal = (rx * (target.vel.x - ship.vel.x) + ry * (target.vel.y - ship.vel.y)) / vod
        klesani = Math.sign(nav.dz) * Math.max(-NALET_KLESANI, Math.min(0, Math.tan(NALET_DRZENI) * vzdal))
      }
    }
    if (nav.dz && accel > 0) {
      // nejdřív výška: brzdění a dolet řeší autopilot v rovině, stoupání dostane
      // svůj díl tahu vždycky, jinak by se loď blízko cíle nad něj nikdy nedostala
      const zbyva = zOf(target.pos) + dz - zOf(ship.pos)
      const vz = zOf(ship.vel) - zOf(target.vel) - klesani
      if (Math.abs(zbyva) > NALET_TOLERANCE * Math.abs(nav.dz)) {
        const draha = zbyva - (vz * Math.abs(vz)) / (2 * accel * Math.SQRT1_2)
        const { dz: _, ...rovinne } = nav
        const vRovine = (v: Vec2): Vec2 => ({ x: v.x, y: v.y })
        const smerR = desiredDir(
          { ...ship, pos: vRovine(ship.pos), vel: vRovine(ship.vel), throttle: ship.throttle * Math.SQRT1_2, nav: rovinne },
          { ships: [{ ...target, pos: vRovine(target.pos), vel: vRovine(target.vel) }] } as SimState)
        return { heading: smerR?.heading ?? ship.heading, pitch: Math.sign(draha) * Math.PI / 4 }
      }
    }
    // nálet shora/zdola míří na bod nad (pod) cílem
    const aim = nav.dz ? add(target.pos, { x: 0, y: 0, z: dz }) : target.pos
    const rel = sub(aim, ship.pos)
    const d = len(rel)
    if (d > 0 && accel > 0) {
      const relVel = sub(ship.vel, target.vel)
      const closing = dot(relVel, norm(rel))
      // rezerva na otočku: nejhorší flip 180° trvá π/TURN_RATE (~21 s) a loď
      // se během něj nebrzděně blíží — start brzdění o tu dráhu dřív
      const dEff = Math.max(0, d - closing * (Math.PI / TURN_RATE))
      if (closing > INTERCEPT_PASS_SPEED
        && (closing * closing - INTERCEPT_PASS_SPEED * INTERCEPT_PASS_SPEED) / (2 * accel) >= dEff) {
        return smer(scale(relVel, -1))
      }
    }
    const sol = interceptSolution(ship.pos, ship.vel, accel, aim, target.vel)
    if (sol) return sol
    // bez řešení do 24 h: aspoň mířit na cíl
    return d > 0 ? smer(rel) : null
  }

  // --- kurz na pevný bod ---
  const toDest = sub(nav.dest, ship.pos)
  const d = len(toDest)
  const speed = len(ship.vel)
  // dorazili (u arriveAtRest až po vybrzdění); práh roste s rychlostí —
  // průletová loď by jinak 100km okno minula o celé ticky a kroužila kolem
  const arriveD = Math.max(ARRIVE_DIST, speed * SIM_DT * 3)
  const svisle = accel > 0 && ship.wedgeOn && !nav.arriveAtRest ? srovnani(ship, nav, accel) : 0
  if (svisle !== 0) {
    // výšku je čas dorovnat; v rovině se letí dál k bodu kurzu
    const u = d >= arriveD ? angleOf(toDest) : ship.heading
    return { heading: u, pitch: svisle * (d >= arriveD ? Math.PI / 4 : Math.PI / 2) }
  }
  if (d < arriveD && (!nav.arriveAtRest || speed < ARRIVE_SPEED)) return null

  // Bez klínu (trysky): intercept solver je pro poměr malá akcelerace ×
  // velká rychlost špatně podmíněný — místo něj navádění na předpokládaný
  // bod průletu: burn kolmo na predikovanou odchylku (korekce driftu).
  if (!ship.wedgeOn && speed > 1) {
    const tGo = d / speed
    const predictedMiss = sub(nav.dest, add(ship.pos, scale(ship.vel, tGo)))
    if (len(predictedMiss) < ARRIVE_DIST) return null // trefíme se — koast
    return smer(predictedMiss)
  }

  if (nav.arriveAtRest && accel > 0) {
    // brachystochrona, 2. půlka: brzdná dráha ≥ zbytek → otočit a brzdit
    const closing = d > 0 ? dot(ship.vel, norm(toDest)) : speed
    if (closing > 0 && (closing * closing) / (2 * accel) >= d) {
      return smer(scale(ship.vel, -1))
    }
  }
  // zrychlovací fáze / průlet: intercept nehybného bodu (kompenzuje boční drift)
  const sol = interceptSolution(ship.pos, ship.vel, accel, nav.dest, { x: 0, y: 0 })
  if (sol) return sol
  return d > 0 ? smer(toDest) : null
}

/**
 * Predikce trajektorie lodi dle aktuálního nav plánu, tahu a stavu impelerů:
 * „duchová" kopie lodi se prožene stejnou fyzikou jako sim (otáčení
 * TURN_RATE, akcelerace, setrvačnost), ostatní lodě se extrapolují
 * balisticky (cíl interceptu se hýbe). Čistá funkce — nic nemutuje,
 * nečerpá RNG. Vrací body dráhy po kroku `step` s; UI z nich kreslí
 * skutečnou KŘIVKU manévru (delší rychlost ⇒ širší oblouk).
 */
export function predictPath(
  state: SimState, ship: ShipState, duration = 1200, step = 4,
): Vec2[] {
  const ghost: ShipState = {
    ...ship,
    pos: { ...ship.pos }, vel: { ...ship.vel },
    subsystems: { ...ship.subsystems },
    // hluboká kopie nav: trasa (then[]) se při predikci konzumuje — duch
    // nesmí ukusovat waypointy skutečné lodi
    nav: ship.nav ? (JSON.parse(JSON.stringify(ship.nav)) as ShipState['nav']) : null,
    formation: null, // predikce sleduje nav plán, ne station-keeping
  }
  const ghostState = {
    ...state,
    ships: state.ships.map(s =>
      s.id === ship.id ? ghost : { ...s, pos: { ...s.pos }, vel: { ...s.vel } }),
  } as SimState
  const pts: Vec2[] = []
  const n = Math.ceil(duration / step)
  for (let i = 0; i < n; i++) {
    for (const s of ghostState.ships) {
      if (s === ghost || s.destroyed) continue
      s.pos = add(s.pos, scale(s.vel, step)) // ostatní balisticky
    }
    updateShipPhysics(ghostState, ghost, step)
    pts.push({ ...ghost.pos })
  }
  return pts
}

/**
 * Kompletní fyzikální krok lodi: autopilot → otáčení → akcelerace →
 * semi-implicitní Euler. Odvalená loď (rolledTo ≠ null) nemanévruje —
 * kryje se klínem, drží kurz a jen driftuje.
 */
export function updateShipPhysics(state: SimState, ship: ShipState, dt: number): void {
  if (ship.destroyed) return

  // (5) odvalená loď: žádné otáčení ani akcelerace, jen drift
  if (ship.rolledTo !== null) {
    ship.pos = add(ship.pos, scale(ship.vel, dt))
    return
  }

  // (0) trasa: po průletu waypointu se kurz posune na další bod fronty;
  // práh průletu roste s rychlostí (rychlá loď bod „mine" o celé ticky)
  const nav = ship.nav
  if (nav?.kind === 'course' && nav.then && nav.then.length > 0) {
    const dArr = Math.max(ARRIVE_DIST, len(ship.vel) * dt * 3)
    if (len(sub(nav.dest, ship.pos)) < dArr) {
      nav.dest = nav.then.shift() as ShipState['pos']
    }
  }

  // (1) autopilot — loď ve formaci s živým leaderem drží slot (ignoruje
  // vlastní nav), jinak žádaný směr dle nav plánu
  const inFormation = !!ship.formation && formationLeader(state, ship) !== null
  const want = inFormation ? formationDir(state, ship) : desiredDir(ship, state)

  // (2) otáčení k žádanému headingu rychlostí TURN_RATE
  if (want !== null) {
    const maxTurn = TURN_RATE * dt
    if (Math.abs(want.pitch) > SVISLE) want.heading = ship.heading
    const diff = angleDiff(want.heading, ship.heading)
    ship.heading =
      Math.abs(diff) <= maxTurn ? want.heading : normAngle(ship.heading + Math.sign(diff) * maxTurn)
    const p0 = ship.pitch ?? 0
    if (want.pitch !== p0) {
      const dp = want.pitch - p0
      const p = Math.abs(dp) <= maxTurn ? want.pitch : p0 + Math.sign(dp) * maxTurn
      if (p === 0) delete ship.pitch
      else ship.pitch = p
    }
  }

  // (3) akcelerace po ose heading — s klínem plný impeler, bez klínu jen
  // manévrovací trysky (~THRUSTER_G — korekce driftu, ne boj); heading musí
  // být v toleranci od žádaného směru (loď nezrychluje bokem)
  let a = ship.wedgeOn
    ? planningAccel(ship)
    : THRUSTER_G * G * clampThrottle(ship.throttle)
  if (want === null || Math.abs(angleDiff(want.heading, ship.heading)) > ACCEL_HEADING_TOLERANCE
    || Math.abs(want.pitch - (ship.pitch ?? 0)) > ACCEL_HEADING_TOLERANCE) {
    a = 0
  }

  // (4) semi-implicitní Euler + tvrdý rychlostní strop (částicové clony)
  if (a > 0) {
    ship.vel = add(ship.vel, scale(fromDir(ship.heading, ship.pitch ?? 0), a * dt))
  }
  ship.vel = clampLen(ship.vel, SHIP_MAX_SPEED)
  ship.pos = add(ship.pos, scale(ship.vel, dt))
}
