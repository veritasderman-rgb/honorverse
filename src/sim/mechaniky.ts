/**
 * Scénářové mechaniky pro mise 12+ (docs/MECHANIKY_MISI.md): studený klín,
 * miny, posily hyperskokem, kontrola neutrálů. Bez příslušných polí ve
 * scénáři se nic z toho neděje a PRNG se nečerpá.
 */
import { L } from './lang'
import type { HoldState, ShipState, Side, SimState } from './types'
import { dist } from './vec'
import { spawnShip } from './scenario'
import { launchSalvo } from './weapons'

const hostileTo = (a: Side, b: Side): boolean =>
  (a === 'player' && b === 'enemy') || (a === 'enemy' && b === 'player')

/** studený klín: odpočet náběhu */
function updateWedges(state: SimState, dt: number): void {
  for (const ship of state.ships) {
    if (ship.destroyed || ship.wedgeSpinUp === undefined || ship.wedgeSpinUp <= 0) continue
    ship.wedgeSpinUp = Math.max(0, ship.wedgeSpinUp - dt)
    if (ship.wedgeSpinUp > 0) continue
    ship.wedgeOn = true
    state.flags[`wedge-ready:${ship.id}`] = true
    if (ship.doctrine === 'player') {
      state.events.push({
        t: state.t, kind: 'message', shipId: ship.id, side: ship.side, speaker: 'engineer',
        text: L(`${ship.name}: klín stojí, boční štíty drží.`, `${ship.name}: wedge is up, sidewalls holding.`),
      })
    }
  }
}

/** miny: nepřítel v dosahu = celá plošina najednou a konec miny */
function updateMines(state: SimState): void {
  for (const mine of state.ships) {
    if (mine.destroyed || !mine.mine) continue
    let target: ShipState | null = null
    let best = mine.mine.range
    for (const s of state.ships) {
      if (s.destroyed || s.surrendered || !hostileTo(mine.side, s.side)) continue
      const d = dist(mine.pos, s.pos)
      if (d <= best) { best = d; target = s }
    }
    if (!target) continue
    launchSalvo(state, mine, target.id, mine.mine.missiles, 'auto',
      { podLaunch: true, ignoreCooldown: true, autonomous: true })
    mine.destroyed = true // jednorázová; bez 'shipDestroyed', není to ztráta
    state.flags[`mine-fired:${mine.id}`] = true
    state.events.push({
      t: state.t, kind: 'message', shipId: target.id, side: mine.side, speaker: 'tactical', slowdown: true,
      pos: { ...mine.pos },
      text: L(`Mina! ${mine.mine.missiles} raket na ${target.name}.`,
        `Mine! ${mine.mine.missiles} missiles on ${target.name}.`),
    })
  }
}

/** posily, kterým doběhla prodleva */
function processArrivals(state: SimState): void {
  if (!state.pendingArrivals?.length) return
  const due = state.pendingArrivals.filter(a => a.at <= state.t)
  if (due.length === 0) return
  state.pendingArrivals = state.pendingArrivals.filter(a => a.at > state.t)
  for (const a of due) {
    for (const spec of a.ships) spawnShip(state, spec)
    if (a.flag) state.flags[a.flag] = true
    state.events.push({
      t: state.t, kind: 'message', slowdown: true, pos: { ...a.ships[0].pos },
      text: a.text ?? L('Posily vystoupily z hyperprostoru.', 'Reinforcements have dropped out of hyper.'),
    })
  }
}

/** běžec se prozradil: přechází k nepříteli */
function unmaskRunner(state: SimState, ship: ShipState): void {
  ship.side = 'enemy'
  ship.doctrine = ship.inspect?.doctrine ?? 'hunter'
  ship.wedgeOn = true
  state.flags[`running:${ship.id}`] = true
  if (ship.doctrine === 'runner') state.flags['runner-fleeing'] = true
}

/** odpověď na výzvu k zastavení (doručuje surrender.updatePendingComms) */
export function resolveChallenge(state: SimState, target: ShipState): void {
  const spec = target.inspect
  if (!spec) return
  const comply = spec.reply === 'comply'
  if (comply) {
    target.nav = null // dál jen setrvačností
    target.throttle = 0
    target.doctrine = 'freighter'
    state.flags[`halted:${target.id}`] = true
  } else {
    unmaskRunner(state, target)
  }
  const reply = spec.text
    ? L(spec.text.cs, spec.text.en)
    : comply
      ? L('Zastavujeme. Můžete přiletět na kontrolu.', 'Heaving to. Come and inspect us.')
      : L('Žádná kontrola. Uhněte.', 'No inspection. Stand clear.')
  state.events.push({
    t: state.t, kind: 'comm', speaker: comply ? 'merchant' : 'enemy-captain',
    shipId: target.id, side: target.side, slowdown: true,
    text: `${target.name}: ${L(`„${reply}“`, `“${reply}”`)}`,
  })
}

/**
 * Hráč vystřelil na loď s `inspect`, která je (zatím) neutrální: skutečný
 * neutrál = prohra mise, běžec se prozradí.
 */
export function noteFireOn(state: SimState, target: ShipState): void {
  const spec = target.inspect
  if (!spec || target.side !== 'neutral') return
  state.flags[`fired-on:${target.id}`] = true
  if (spec.reply === 'run') { unmaskRunner(state, target); return }
  state.flags['fired-on-neutral'] = true
  if (state.outcome !== 'running') return
  state.outcome = 'lose'
  state.events.push({
    t: state.t, kind: 'message', shipId: target.id, slowdown: true,
    text: spec.loseText
      ? L(spec.loseText.cs, spec.loseText.en)
      : L(`Stříleli jsme na neutrální loď ${target.name}. Mise selhala.`,
        `We fired on the neutral ship ${target.name}. Mission failed.`),
  })
}

/** rakety hráče ve vzduchu mířící na neutrály s `inspect` */
function watchNeutralFire(state: SimState): void {
  if (!state.ships.some(s => s.inspect && s.side === 'neutral')) return
  for (const m of state.missiles) {
    if (m.side !== 'player') continue
    const target = state.ships.find(s => s.id === m.targetId)
    if (target?.inspect && target.side === 'neutral') noteFireOn(state, target)
  }
}

/** krok scénářových mechanik (engine, před triggery) */
export function updateMechanics(state: SimState, dt: number): void {
  updateWedges(state, dt)
  updateMines(state)
  processArrivals(state)
  watchNeutralFire(state)
}

/** kruh bez odpočtu: `t` nad touhle mezí jen vyznačuje oblast, do 1 s jde o okamžitý dolet */
export const ZONE_ONLY = 1e8

const mmss = (s: number): string =>
  s < 120 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** průběh „drž pozici“ slovy; kruh bez odpočtu nic nepočítá */
export function holdStatus(h: HoldState): string {
  if (h.need <= 1 || h.need >= ZONE_ONLY) return ''
  const pct = Math.floor(Math.min(1, h.elapsed / h.need) * 100)
  const left = mmss(Math.max(0, Math.ceil(h.need - h.elapsed)))
  return `${pct} % · ${L(`zbývá ${left}`, `${left} left`)}`
}

/**
 * Řádky do panelu cílů. Víc kruhů se stejným popiskem (tři kontroly naráz)
 * ukáže jen ty rozběhnuté, každý se jménem lodi, kolem které se drží.
 */
export function holdRows(state: SimState): { text: string; inside: boolean }[] {
  const holds = Object.entries(state.holds ?? {})
  const same = (label: string | undefined): number => holds.filter(([, h]) => h.label === label).length
  return holds.flatMap(([, h]) => {
    const many = same(h.label) > 1
    if (many && !h.inside && h.elapsed === 0) return []
    // loď, kolem které se kruh drží, poznáme podle středu (stav ji jinak nenese)
    const anchor = many ? state.ships.find(s => s.id !== h.shipId && !s.destroyed && dist(s.pos, h.center) < 20_000) : undefined
    const contact = anchor && state.contacts.player.find(c => c.shipId === anchor.id)
    // neidentifikovanou loď nejmenujeme, jméno by hráč ještě neměl znát
    const name = anchor && (!contact || contact.idQuality >= 1 || anchor.side === 'player')
      ? anchor.name : anchor ? `#${anchor.id}` : ''
    const parts = [
      [h.label ?? L('Drž pozici', 'Hold position'), name].filter(Boolean).join(' '),
      holdStatus(h),
      h.inside ? '' : L('mimo kruh', 'outside the ring'),
    ]
    return [{ text: parts.filter(Boolean).join(' · '), inside: h.inside }]
  })
}
