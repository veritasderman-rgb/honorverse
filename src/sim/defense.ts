/**
 * Vrstvená obrana (GAME_DESIGN.md kap. 5), pořadí vrstev:
 *   1. ECM/decoye  2. protirakety (CM)  3. PDLC  4. klín/aspekt  5. detonace
 * Vrstvy 1–2 běží průběžně (updateDefenses), 3–5 v terminální fázi
 * (resolveTerminal). CM jsou abstraktní: intercept se vyhodnotí okamžitě
 * při odpalu — deterministické, žádné letící objekty navíc.
 */
import { L } from './lang'
import type { MissileState, ShipState, SimState, Vec2 } from './types'
import {
  ACTIVE_GUIDANCE_ECM_FACTOR, C, CM_COOLDOWN, CM_INTERCEPT_RANGE, CM_PK,
  CM_REACTION_TIME, CM_SHOTS_PER_MISSILE,
  CONTROL_RANGE, DECOY_SEDUCE_BASE, DISPERSED_ECM_BONUS, G,
  LOCK_FLOOR, LOCK_FLOOR_BALLISTIC, LOCK_FLOOR_GUIDED,
  LOCK_LOST, PDLC_JAMMER_FACTOR, PDLC_MIN_READINESS, PDLC_PK,
  PDLC_ROLLED_FACTOR, PDLC_SATURATION, PDLC_TRACK_TIME, HRANA_UHEL, NAKLON_VULE, ROOF_HALF_ANGLE,
  SATURATION_WINDOW, THROAT_HALF_ANGLE, WALL_CM_PK_FACTOR, WALL_TERMINAL_LOCK_MALUS,
} from './constants'
import { MISSILES, SHIP_CLASSES } from '../data/defs'
import { add, angleDiff, angleOf, dist, dot, fromAngle, fromDir, len, norm, scale, sub, within, zOf } from './vec'
import { rand } from './rng'
import { applyBeamDamage, type Aspect } from './damage'
import { inDispersedFormation, wallDiscipline } from './formation'
import { voiceEnemyHit } from './voice'

/**
 * Dno eroze zámku rakety („posádky se ECM propálí"):
 *   LOCK_FLOOR_GUIDED (0.4) s aktivním řídicím spojem (řízená salva, střelec
 *       žije, v CONTROL_RANGE, střelec svítí aktivními senzory),
 *   LOCK_FLOOR (0.3) s funkčním vlastním seekerem (fáze boost/terminal),
 *   LOCK_FLOOR_BALLISTIC (0.25) balistický dojezd — seeker degradovaný,
 *       ale živý: raketa DOLETÍ s mizerným zámkem (životnost stříhá
 *       MISSILE_MAX_FLIGHT v updateMissiles).
 * Dno erozi jen zastavuje — zámek už pod dnem se nikdy NEzvedá.
 */
export function lockFloor(state: SimState, m: MissileState, ships?: ShipMap): number {
  if (m.shooterId !== undefined && m.autonomous !== true) {
    const shooter = liveShip(state, m.shooterId, ships)
    if (shooter && shooter.activeSensors && within(shooter.pos, m.pos, CONTROL_RANGE)) {
      return LOCK_FLOOR_GUIDED
    }
  }
  if (m.phase === 'boost' || m.phase === 'terminal') return LOCK_FLOOR
  return LOCK_FLOOR_BALLISTIC
}

/** lodě podle id pro jeden průchod raketami (tisíce raket × desítky lodí) */
export type ShipMap = ReadonlyMap<number, ShipState>
export const shipMap = (state: SimState): ShipMap => new Map(state.ships.map(s => [s.id, s]))
function liveShip(state: SimState, id: number, ships?: ShipMap): ShipState | undefined {
  if (!ships) return state.ships.find(s => s.id === id && !s.destroyed)
  const s = ships.get(id)
  return s && !s.destroyed ? s : undefined
}

/** aplikuje erozi zámku se dnem: neklesne pod floor, ale ani se k němu nezvedá */
export function erodeLock(state: SimState, m: MissileState, amount: number, ships?: ShipMap): void {
  const floor = Math.min(m.lock, lockFloor(state, m, ships))
  m.lock = Math.max(m.lock - amount, floor)
}

/**
 * Odhad času do dopadu rakety na cíl: poháněná fáze se ZBÝVAJÍCÍM časem
 * pohonu, pak balistický dojezd. Infinity = balisticky nedoletí.
 * (Lokální kopie fyziky z weapons.missileFlightTime — přímý import by
 * vytvořil kruhovou závislost weapons ↔ defense.)
 */
export function missileTimeToImpact(m: MissileState, targetPos: Vec2, targetVel: Vec2): number {
  const def = MISSILES[m.def]
  const d = dist(m.pos, targetPos)
  if (d <= 0) return 0
  const dir = norm(sub(targetPos, m.pos))
  const closing = dot(sub(m.vel, targetVel), dir)
  const a = def.accelG[m.mode] * G
  const T = m.phase === 'boost' ? m.driveRemaining : 0
  const disc = closing * closing + 2 * a * d
  const tPow = a > 0 ? (-closing + Math.sqrt(disc)) / a : Infinity
  if (tPow <= T) return tPow
  const dBurn = closing * T + 0.5 * a * T * T
  const vBurn = closing + a * T
  if (vBurn <= 0) return Infinity
  return T + (d - dBurn) / vBurn
}

/**
 * Připravenost bodové obrany na salvu podle DOBY LETU salvy: plné palebné
 * řešení až po PDLC_TRACK_TIME s (výpočty, roztočení věží). Salva odpálená
 * zblízka (krátký let) potká PDLC nepřipravenou — efektivní clustery
 * ×readiness, dno PDLC_MIN_READINESS. Druhá půlka honorverse pravidla
 * „odpal zblízka je vražedný" (první je interceptní budget CM).
 */
export function pdlcReadiness(flightTime: number): number {
  return Math.min(1, Math.max(PDLC_MIN_READINESS, flightTime / PDLC_TRACK_TIME))
}

type Svet = Pick<SimState, 'ships'>

/** na tenhle dosah se loď bez rozkazu natáčí k nejbližšímu soupeři, km */
const CELEM_DOSAH = 10_000_000
/**
 * Komu loď čelí: na koho nalétává, jinak na koho míří její AUTO, jinak nejbližší
 * soupeř v dosahu. Boční štít umí natočit jen k jednomu.
 */
function celiKomu(svet: Svet, ship: ShipState): ShipState | null {
  const id = ship.nav?.kind === 'intercept' ? ship.nav.targetId : ship.fireControl?.targetId ?? null
  const cil = id === null ? undefined : svet.ships.find(s => s.id === id && !s.destroyed)
  if (cil) return cil
  let best: ShipState | null = null, nej = CELEM_DOSAH
  for (const s of svet.ships) {
    if (s.destroyed || s.surrendered || s.doctrine === 'buoy' || s.side === 'neutral' || s.side === ship.side) continue
    const d = dist(s.pos, ship.pos)
    if (d < nej) { nej = d; best = s }
  }
  return best
}

/**
 * Směr „nahoru" z paluby. Základ je kolmice k přídi ve svislé rovině kurzu; když by
 * tak soupeř, kterému loď čelí, zůstal mimo rovinu štítů, nakloní se kolem své osy
 * jen o tolik, aby na něj mířila bokem. V rovině je to vždy přesně svisle.
 */
export function paluba(svet: Svet, ship: ShipState): Vec2 {
  const n0 = fromDir(ship.heading, (ship.pitch ?? 0) + Math.PI / 2)
  const cil = celiKomu(svet, ship)
  if (!cil || (zOf(cil.pos) === zOf(ship.pos) && !ship.pitch)) return n0
  const f = fromDir(ship.heading, ship.pitch ?? 0), d = norm(sub(cil.pos, ship.pos))
  const dp = sub(d, scale(f, dot(d, f)))
  const s = len(dp), k = Math.sin(NAKLON_VULE)
  if (s <= k) return n0
  const e1 = scale(dp, 1 / s), c = dot(n0, e1)
  if (Math.abs(c) <= k / s) return n0
  const zbytek = sub(n0, scale(e1, c)), z = len(zbytek)
  // kolmice k přídi i k soupeři, když n0 míří přímo na něj
  const e2 = z > 1e-6 ? scale(zbytek, 1 / z)
    : norm({ x: f.y * zOf(e1) - zOf(f) * e1.y, y: zOf(f) * e1.x - f.x * zOf(e1), z: f.x * e1.y - f.y * e1.x })
  const c2 = Math.sign(c) * k / s
  return add(scale(e1, c2), scale(e2, Math.sqrt(1 - c2 * c2)))
}

/** o kolik je bod mimo rovinu štítů (rad, bez znaménka); v rovinné bitvě nula */
export function mimoStity(svet: Svet, ship: ShipState, p: Vec2): number {
  if (!vProstoru(ship, p)) {
    const cil = celiKomu(svet, ship)
    if (!cil || zOf(cil.pos) === zOf(ship.pos)) return 0
  }
  return Math.asin(Math.min(1, Math.abs(dot(norm(sub(p, ship.pos)), paluba(svet, ship)))))
}

/** leží bod mimo rovinu lodi, nebo loď stoupá? jinak platí rovinný výpočet */
const vProstoru = (s: ShipState, p: Vec2): boolean => zOf(s.pos) !== zOf(p) || (s.pitch ?? 0) !== 0

/**
 * Klín kryje loď shora i zdola: míří spojnice s bodem do kužele kolem kolmice
 * na palubu (ROOF_HALF_ANGLE)? Odvalená loď má klín natočený do strany, svrchu
 * a zespodu jí proto naopak zůstávají obnažené boky. V rovině vždy false.
 */
export function roofBlocks(svet: Svet, ship: ShipState, p: Vec2): boolean {
  if (ship.rolledTo !== null || !ship.wedgeOn || (ship.wedgeSpinUp ?? 0) > 0) return false
  return mimoStity(svet, ship, p) > Math.PI / 2 - ROOF_HALF_ANGLE
}

/**
 * Jde útok z bodu p přes hranu bočního štítu? Loď čelí jen jednomu soupeři; druhý
 * útočník z jiné výšky štít obejde (kleště). V rovině vždy false.
 */
export function presHranu(svet: Svet, ship: ShipState, p: Vec2): boolean {
  if (ship.rolledTo !== null || !ship.wedgeOn) return false
  const u = mimoStity(svet, ship, p)
  return u > HRANA_UHEL && u <= Math.PI / 2 - ROOF_HALF_ANGLE
}

/** kryje odvalenou loď klín proti útoku z bodu p? */
export function rollBlocks(ship: ShipState, p: Vec2): boolean {
  if (ship.rolledTo === null) return false
  const d = sub(p, ship.pos)
  if (!vProstoru(ship, p)) return Math.abs(angleDiff(angleOf(d), ship.rolledTo)) < 1.2
  return dot(norm(d), fromAngle(ship.rolledTo)) > Math.cos(1.2)
}

/** Aspekt cíle při útoku z pozice fromPos (hrdlo ±0.5 rad, záď ±0.35 rad). */
export function attackAspect(target: ShipState, fromPos: Vec2): Aspect {
  if (vProstoru(target, fromPos)) {
    const d = norm(sub(fromPos, target.pos))
    const vpred = Math.acos(Math.max(-1, Math.min(1, dot(d, fromDir(target.heading, target.pitch ?? 0)))))
    if (vpred < THROAT_HALF_ANGLE) return 'throat'
    if (vpred > Math.PI - 0.35) return 'kilt'
    return dot(d, fromAngle(target.heading + Math.PI / 2)) >= 0 ? 'port' : 'stbd'
  }
  const rel = angleDiff(angleOf(sub(fromPos, target.pos)), target.heading)
  if (Math.abs(rel) < THROAT_HALF_ANGLE) return 'throat'
  if (Math.abs(rel) > Math.PI - 0.35) return 'kilt'
  return rel > 0 ? 'port' : 'stbd' // y nahoru: kladný úhel od přídě = levobok
}

/**
 * Vypuštění tažené návnady: aktivní, DOKUD ji svedená raketa nezničí
 * (jedna návnada ≈ jedna pohlcená raketa). Zásoba se odečítá až zničením;
 * po ztrátě lze hned vypustit další — žádný cooldown.
 */
export function deployDecoy(state: SimState, ship: ShipState): void {
  if (ship.destroyed || ship.surrendered) return
  const say = (text: string, voId?: string): void => {
    if (ship.doctrine !== 'player') return
    state.events.push({
      t: state.t, kind: 'message', shipId: ship.id, side: ship.side,
      speaker: 'tactical', text, voId,
    })
  }
  if (ship.decoys <= 0) {
    say('Zásobník návnad prázdný!', 'sys-decoyout')
    return
  }
  if (ship.decoyActive) {
    say('Návnada už je za lodí.', 'sys-decoyup')
    return
  }
  ship.decoyActive = true
  // nová návnada = nový pokus o svedení i pro rakety, které už testem prošly
  for (const m of state.missiles) {
    if (m.targetId === ship.id && m.decoyChecked === true) m.decoyChecked = false
  }
  say(L(`Návnada vypuštěna — táhne se za lodí (zásoba ${ship.decoys}).`, `Decoy deployed — streaming astern (${ship.decoys} in stock).`))
}

/** Průběžné vrstvy obrany: ECM/decoye a odpaly protiraket. */
export function updateDefenses(state: SimState, dt: number): void {
  // --- vrstva 1: ECM/decoye — eroze zámku poblíž cíle ---
  const ships = shipMap(state)
  for (const m of state.missiles) {
    if (m.phase === 'dead') continue
    const target = ships.get(m.targetId)
    if (!target || target.destroyed) continue
    const tDef = SHIP_CLASSES[target.classId]

    // tažená návnada: raketa v CM pásmu s aktivní návnadou cíle projde
    // JEDNÍM testem svedení — P = DECOY_SEDUCE_BASE · (0.5 + ecm třídy)
    // · (1 − lock/2); kvalitní elektronika a slabý zámek svádějí líp.
    // Svedená raketa se odkloní NA návnadu a ZNIČÍ ji (decoys--).
    if (target.decoyActive && m.decoyChecked !== true
      && within(m.pos, target.pos, CM_INTERCEPT_RANGE)) {
      m.decoyChecked = true
      const p = DECOY_SEDUCE_BASE * (0.5 + tDef.ecm)
        * (1 - Math.min(1, Math.max(0, m.lock)) / 2)
      if (rand(state.rng) < p) {
        m.phase = 'dead'
        target.decoys = Math.max(0, target.decoys - 1)
        target.decoyActive = false
        state.events.push({
          t: state.t, kind: 'missileMiss', side: m.side, shipId: target.id,
          cause: 'decoy', salvoId: m.salvoId, pos: { ...m.pos },
          text: L(`${target.name}: raketa svedena — návnada zničena`, `${target.name}: missile decoyed — decoy destroyed`),
        })
        continue
      }
    }

    if (within(m.pos, target.pos, tDef.activeSensorRange)) {
      // aktivní vedení: střelec s aktivními senzory a cílem v jejich dosahu
      // drží track — ECM eroduje zámek řízené salvy pomaleji (×0.6)
      let ecmFactor = 1
      if (m.shooterId !== undefined && m.autonomous !== true) {
        const shooter = liveShip(state, m.shooterId, ships)
        const sDef = shooter ? SHIP_CLASSES[shooter.classId] : undefined
        if (shooter && sDef && shooter.activeSensors
          && within(shooter.pos, target.pos, sDef.activeSensorRange)) {
          ecmFactor = ACTIVE_GUIDANCE_ECM_FACTOR
        }
      }
      // eroze se dnem: řízené/naváděné rakety ECM nikdy nevymaže úplně;
      // člen rozptýlené formace: +DISPERSED_ECM_BONUS efektivního ECM
      const ecmEff = tDef.ecm * target.subsystems.ecm
        + (inDispersedFormation(state, target) ? DISPERSED_ECM_BONUS : 0)
      erodeLock(state, m, ecmEff * 0.01 * ecmFactor * dt, ships)
      if (m.lock < LOCK_LOST) {
        m.phase = 'dead'
        state.events.push({
          t: state.t, kind: 'missileMiss', side: m.side, shipId: target.id,
          cause: 'ecm', salvoId: m.salvoId, pos: { ...m.pos },
          text: L('raketa svedena ECM/decoyi — ztráta zámku', 'missile seduced by ECM/decoys — lock lost'),
        })
      }
    }
  }

  // --- vrstva 2: protirakety (kapitulovaná loď se nebrání — složila zbraně) ---
  // OBLASTNÍ OBRANA: loď zachytává i rakety mířící na SPŘÁTELENÉ lodě, pokud
  // raketa proletí její interceptní obálkou — eskorta tak kryje konvoj
  // „protiraketovým deštníkem" (vlastní obrana má vždy přednost).
  //
  // INTERCEPTNÍ BUDGET (reakční čas obrany): impelerový pohon rakety je
  // vidět gravitačně OKAMŽITĚ (FTL detekce klínů) — reakční hodiny obrany
  // běží od odpalu. Při prvním spatření salvy se JEDNOU spočte, kolik
  // interceptních pokusů obrana stihne: floor(čas do dopadu /
  // CM_REACTION_TIME), strop CM_SHOTS_PER_MISSILE. Salva odpálená zblízka
  // (< ~2,5 mil. km) nechá obraně čas jen na jeden pokus, extrémně zblízka
  // na žádný — boj zblízka bolí přirozeně, ne skriptem.
  for (const m of state.missiles) {
    if (m.phase === 'dead' || m.cmBudget !== undefined) continue
    const target = liveShip(state, m.targetId, ships)
    if (!target) continue
    const tti = missileTimeToImpact(m, target.pos, target.vel)
    m.cmBudget = Number.isFinite(tti)
      ? Math.max(0, Math.min(CM_SHOTS_PER_MISSILE, Math.floor(tti / CM_REACTION_TIME)))
      : CM_SHOTS_PER_MISSILE
  }
  // hrozby roztříděné předem podle strany cíle: loď prochází jen ty, které
  // ohrožují ji nebo spojence (pořadí raket zůstává)
  const bySide = new Map<string, MissileState[]>()
  for (const m of state.missiles) {
    if (m.phase === 'dead') continue
    const side = ships.get(m.targetId)?.side
    if (side === undefined) continue
    const list = bySide.get(side)
    if (list) list.push(m)
    else bySide.set(side, [m])
  }
  for (const ship of state.ships) {
    if (ship.destroyed || ship.surrendered || ship.cms <= 0) continue
    const def = SHIP_CLASSES[ship.classId]
    const rate = (def.cmLaunchers * ship.subsystems.cm) / CM_COOLDOWN // odpalů/s
    if (rate <= 0) continue

    // příchozí hrozby v interceptní obálce: nejdřív vlastní, pak chráněnci;
    // uvnitř skupiny nejbližší první (determinismus: tiebreak id).
    // Interceptní budget: raketa s vyčerpanými pokusy (cmBudget dle reakčního
    // času, strop „dva výstřely na cíl") se už neostřeluje — musí ji řešit
    // PDLC/klín (bez stropu byla obrana matematicky neprůstřelná).
    const incoming = (bySide.get(ship.side) ?? [])
      .filter(m => m.phase !== 'dead' && m.side !== ship.side
        && (m.cmShots ?? 0) < Math.min(m.cmBudget ?? CM_SHOTS_PER_MISSILE, CM_SHOTS_PER_MISSILE)
        && within(m.pos, ship.pos, CM_INTERCEPT_RANGE))
      .map(m => ({ m, d: dist(m.pos, ship.pos), self: m.targetId === ship.id ? 0 : 1 }))
      .sort((a, b) => a.self - b.self || a.d - b.d || a.m.id - b.m.id)
    if (incoming.length === 0) continue

    // budget odpalů za tick: celočíselná část + stochastické zaokrouhlení
    // (nahrazuje cooldown per loď — ShipState nemá kde nést CM cooldown)
    const budget = rate * dt
    let n = Math.floor(budget)
    if (rand(state.rng) < budget - n) n++
    n = Math.min(n, ship.cms, incoming.length)

    // stěna: disciplinovaná palebná síť — Pk protiraket ×WALL_CM_PK_FACTOR
    const cmPk = Math.min(1, CM_PK * (wallDiscipline(state, ship) ? WALL_CM_PK_FACTOR : 1))
    for (let i = 0; i < n; i++) {
      ship.cms--
      const threat = incoming[i].m
      threat.cmShots = (threat.cmShots ?? 0) + 1
      if (rand(state.rng) < cmPk) {
        threat.phase = 'dead'
        state.events.push({
          // side = strana RAKETY (statistika), shipId = bránící se loď
          t: state.t, kind: 'missileKilled', shipId: ship.id, side: threat.side,
          cause: 'cm', salvoId: threat.salvoId, pos: { ...threat.pos },
          text: L(`${ship.name}: protiraketa zničila útočnou raketu`, `${ship.name}: counter-missile killed an incoming missile`),
        })
      }
    }
  }

  // úklid mrtvých raket
  if (state.missiles.some(m => m.phase === 'dead')) {
    state.missiles = state.missiles.filter(m => m.phase !== 'dead')
  }
}

/**
 * Terminální fáze: PDLC → klín/aspekt → detonace laserové hlavice.
 * Raketa je po vyhodnocení vždy spotřebovaná (phase 'dead').
 */
export function resolveTerminal(state: SimState, missile: MissileState, target: ShipState): void {
  const mDef = MISSILES[missile.def]
  const tDef = SHIP_CLASSES[target.classId]
  missile.phase = 'dead'

  // --- vrstva 3: PDLC — okno střelby se zavírá s rychlostí přiblížení ---
  // saturace: n-tá raketa v okně SATURATION_WINDOW s na týž cíl přetěžuje
  // clustery — Pk klesá faktorem 1/(1 + PDLC_SATURATION·(n−1))
  target.terminalTimes = target.terminalTimes.filter(t => t > state.t - SATURATION_WINDOW)
  target.terminalTimes.push(state.t)
  const nWindow = target.terminalTimes.length
  // eskortní rušička salvy oslepuje bodovou obranu: Pk ×0.75
  const jammerFactor = missile.jammerEscort === true ? PDLC_JAMMER_FACTOR : 1
  const pdlcPk = (PDLC_PK * jammerFactor) / (1 + PDLC_SATURATION * (nWindow - 1))
  const vClose = len(sub(missile.vel, target.vel))
  const cFrac = vClose / C
  // rychlá raketa okno zavírá, ale dálkový let dal obraně čas na predikci
  // dráhy (floor 0.55, dřív 1/3) — dálkové salvy nesmí těžit z rychlosti
  // víc, než ztrácejí reakčním časem (škola vzdálenosti)
  const window = cFrac <= 0.1 ? 1 : cFrac >= 0.5 ? 0.55 : 1 - ((cFrac - 0.1) / 0.4) * 0.45
  // odvalená loď: klín cloní i části vlastních clusterů (×0.6)
  const rolledFactor = target.rolledTo !== null ? PDLC_ROLLED_FACTOR : 1
  // reakční čas obrany: salva s krátkým letem (odpal zblízka) potká PDLC
  // nepřipravenou (bez launchedAt — testy/legacy — plná připravenost)
  const readiness = missile.launchedAt !== undefined
    ? pdlcReadiness(state.t - missile.launchedAt)
    : 1
  const clusters = Math.floor(
    tDef.pdlcClusters * target.subsystems.pdlc * window * rolledFactor * readiness)
  for (let i = 0; i < clusters; i++) {
    if (rand(state.rng) < pdlcPk) {
      state.events.push({
        // side = strana RAKETY (statistika), shipId = bránící se loď
        t: state.t, kind: 'missileKilled', shipId: target.id, side: missile.side,
        cause: 'pdlc', salvoId: missile.salvoId, pos: { ...missile.pos },
        text: L(`${target.name}: bodová obrana sestřelila raketu`, `${target.name}: point defense shot down a missile`),
      })
      return
    }
  }

  // --- vrstva 4: interponovaný klín ---
  if (rollBlocks(target, missile.pos) || roofBlocks(state, target, missile.pos)) {
    if (rand(state.rng) < 0.7) {
      state.events.push({
        t: state.t, kind: 'missileKilled', shipId: target.id, side: missile.side,
        cause: 'wedge', salvoId: missile.salvoId, pos: { ...missile.pos },
        text: L(`${target.name}: raketa se roztříštila o klín`, `${target.name}: missile shattered on the wedge`),
      })
      return
    }
    missile.lock *= 0.4 // nouzový oblet — mizerné řešení pro detonaci
  }

  // --- vrstva 5: detonace laserové hlavice ve standoff vzdálenosti ---
  // stěna: koordinované ECM palebné sítě — příchozí raketa ztrácí kus zámku
  if (wallDiscipline(state, target)) {
    missile.lock = Math.max(0, missile.lock - WALL_TERMINAL_LOCK_MALUS)
  }
  const aspect = attackAspect(target, missile.pos), hrana = presHranu(state, target, missile.pos)
  let hits = 0
  for (let i = 0; i < mDef.laserRods; i++) {
    if (rand(state.rng) < missile.lock) hits++
  }
  if (hits <= 0) {
    state.events.push({
      t: state.t, kind: 'missileMiss', side: missile.side, shipId: target.id,
      cause: 'dud', salvoId: missile.salvoId, pos: { ...missile.pos },
      text: L('laserová hlavice detonovala mimo — žádný zásah', 'laser head detonated wide — no hit'),
    })
    return
  }
  state.events.push({
    // side = strana RAKETY (statistika i SFX), shipId = zasažená loď
    t: state.t, kind: 'missileHit', shipId: target.id, side: missile.side, salvoId: missile.salvoId,
    pos: { ...target.pos }, aspect,
    // zásah do lodi hráče je důležitá událost (UI auto-zpomalení)
    slowdown: target.side === 'player',
    text: L(`${target.name}: zásah laserovou hlavicí (${hits}× paprsek, ${aspect})`, `${target.name}: laser-head hit (${hits}× beam, ${aspect})`),
  })
  // hláska taktického: pozorovaný zásah nepřítele (jednou na cíl)
  if (missile.side === 'player') voiceEnemyHit(state, target)
  for (let i = 0; i < hits; i++) {
    applyBeamDamage(state, target, mDef.rodDamage, aspect, hrana)
  }
}
