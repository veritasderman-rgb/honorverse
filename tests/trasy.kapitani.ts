/** Kapitáni pro ověření tras: ke každé misi jeden, který ji umí vyhrát. Rozkazy jen přes applyOrder. */
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { SHIP_CLASSES } from '../src/data/defs'
import type { Scenario, SimState } from '../src/sim/types'
import { bojuj, hraj, kurz, videni, type Hra } from './dejstvi3.pomucky'
import { odehraj as odehraj4 } from './dejstvi4.kapitan'
import { TAKTIKY } from './dejstvi4.taktiky'
import { odehraj as odehraj5 } from './kapitan5'
import * as K from './kapitani5'

export interface Konec { outcome: string; t: number; st: SimState }
const zHry = (h: Hra): Konec => ({ outcome: h.st.outcome, t: Math.round(h.st.t), st: h.st })
const tah = (h: Hra, ids: number[], throttle: number): void => ids.forEach(shipId => h.order({ kind: 'setThrottle', shipId, throttle }))
const M = 1e6

/** každý na nejbližšího viděného */
const lovci = (ids: number[]) => (h: Hra): void => { for (const id of ids) bojuj(h, id, videni(h, id)[0]) }

/** 4: průlet koridorem 4–6 mil. km u každé hlídky, klín až za poslední */
const m04 = (h: Hra): void => {
  const f = h.st.flags, l = h.lod(1)!
  tah(h, [1], 1)
  if (!f['scouted-2']) return
  if (!f['scouted-3']) kurz(h, 1, 95 * M, -3 * M)
  else if (!f['scouted-4']) kurz(h, 1, 130 * M, 1 * M)
  else if (l.pos.x > 150 * M) { h.order({ kind: 'setWedge', shipId: 1, on: true }); kurz(h, 1, 258 * M, 0) }
}
/** 6: oblouk kolem léčky a pak k bóji */
const m06 = (): ((h: Hra) => void) => {
  let klesa = false
  return h => {
    const l = h.lod(1)!
    tah(h, [1], 1)
    if (l.vel.y > 3000) klesa = true
    kurz(h, 1, klesa ? 420 * M : 300 * M, klesa ? -20 * M : 60 * M)
    if (!l.decoyActive && l.decoys > 0 && h.st.missiles.some(m => m.targetId === 1)) h.order({ kind: 'deployDecoy', shipId: 1 })
  }
}
/** 7: vylákat plošiny, pobít obchodníky zdálky, odletět */
const m07 = (h: Hra): void => {
  const f = h.st.flags
  const zive = [2, 3, 4, 5].map(id => h.lod(id)!).filter(s => !s.destroyed)
  if (f['merch-3']) { h.order({ kind: 'holdFire', shipId: 1 }); tah(h, [1], 1); kurz(h, 1, 160 * M, 0, true); return }
  bojuj(h, 1, videni(h, 1).find(s => [6, 7, 8].includes(s.id) && h.d(1, s.id) < 9 * M) ?? zive.sort((a, b) => h.d(1, a.id) - h.d(1, b.id))[0], 8 * M)
}
/** drží se u bodu a pálí na nejbližšího */
const hlidka = (kde: [number, number], dostrel = 6.5 * M) => (h: Hra): void => {
  const l = h.lod(1)!, c = videni(h, 1)[0]
  h.order({ kind: 'setActiveSensors', shipId: 1, on: true })
  h.order({ kind: 'setRepairFocus', shipId: 1, focus: 'defense' })
  tah(h, [1], 0.5); kurz(h, 1, kde[0], kde[1], true)
  if (!l.decoyActive && l.decoys > 0 && h.st.missiles.some(m => m.targetId === 1 && m.phase !== 'dead')) h.order({ kind: 'deployDecoy', shipId: 1 })
  if (!c) return
  const d = h.d(1, c.id)
  h.order({ kind: 'setFireControl', shipId: 1, fc: { mode: d < dostrel ? 'auto' : 'hold', targetId: c.id, salvoSize: 8, driveMode: 'auto' } })
  if (l.pods > 0 && d < 3 * M) h.order({ kind: 'launchPods', shipId: 1, targetId: c.id })
  if (h.st.t - c.lastSurrenderDemandAt > 190 && d < 10 * M) h.order({ kind: 'demandSurrender', shipId: 1, targetId: c.id })
  if (videni(h, 1).every(x => x.missiles === 0)) h.order({ kind: 'intercept', shipId: 1, targetId: c.id })
}
/** 10: zástěnu vylákat a přijmout ji ve stěně, pak splnit rozkaz k ústupu */
const m10 = (): ((h: Hra) => void) => {
  const svaz = [1, 2, 3, 4]
  let drzi = 0
  return h => {
    const f = h.st.flags
    const v = videni(h, 1).filter(x => x.id !== 5)
    if (v.length === 0 && f['order-given']) {
      for (const id of svaz) h.order({ kind: 'holdFire', shipId: id })
      tah(h, [1], 1); kurz(h, 1, 155 * M, 0, true)
      return
    }
    // drží se jeden cíl, dokud žije: nejdřív křižníky, dreadnought dorazí později
    if (!v.some(x => x.id === drzi)) drzi = (v.find(x => x.id !== 10) ?? v[0])?.id ?? 0
    const cil = h.lod(drzi)
    for (const id of svaz) {
      const l = h.lod(id)!
      if (l.destroyed) continue
      h.order({ kind: 'setActiveSensors', shipId: id, on: true })
      h.order({ kind: 'setRepairFocus', shipId: id, focus: 'defense' })
      if (!l.decoyActive && l.decoys > 0 && h.st.missiles.some(m => m.targetId === id && m.phase !== 'dead')) h.order({ kind: 'deployDecoy', shipId: id })
      if (!cil) continue
      const d = h.d(1, drzi)
      if (l.fireControl.targetId !== drzi || (l.fireControl.mode === 'auto') !== d < 7 * M) {
        h.order({ kind: 'setFireControl', shipId: id, fc: { mode: d < 7 * M ? 'auto' : 'hold', targetId: drzi, salvoSize: 16, driveMode: 'auto' } })
      }
      if (l.pods > 0 && d < 5 * M) h.order({ kind: 'launchPods', shipId: id, targetId: drzi })
    }
    if (cil && cil.hull < 0.5 * SHIP_CLASSES[cil.classId].hullPoints && h.st.t - cil.lastSurrenderDemandAt > 190) h.order({ kind: 'demandSurrender', shipId: 1, targetId: drzi })
    const bojuje = f['patrol-alert'] === true
    tah(h, svaz, bojuje && v.some(x => h.d(1, x.id) < 15 * M) ? 0.6 : 1)
    const konec = bojuje && v.length > 0 && v.every(x => x.missiles === 0)
    for (const id of svaz) {
      const nav = h.lod(id)!.nav
      if (konec) h.order({ kind: 'intercept', shipId: id, targetId: v[0].id })
      else if (nav?.kind !== 'course' || nav.dest.x !== -25 * M) kurz(h, id, -25 * M, (id - 1) * 5e5, true)
    }
  }
}
/** 12: Aurora čeká stranou, nákladní lodě vylákají šalupy */
const m12 = (h: Hra): void => {
  const f = h.st.flags
  if (!f.navnada && !f.vtrhnuti) { kurz(h, 1, 6 * M, 0, true); return }
  for (const id of [2, 3]) kurz(h, id, f['kraken-tu'] ? 0 : -60 * M, f['kraken-tu'] ? 70 * M : 8 * M)
  bojuj(h, 1, videni(h, 1)[0])
}
/** 13: krátké pulzy, drift mezerou */
const m13 = (h: Hra): void => {
  const klin = (on: boolean): void => h.order({ kind: 'setWedge', shipId: 1, on })
  const l = h.lod(1)!
  if (h.st.flags.detected) { klin(true); tah(h, [1], 1); kurz(h, 1, 132 * M, 20 * M); return }
  const [x, y] = !h.st.flags.doruceno ? [60 * M, 10 * M] : l.pos.x < 99 * M ? [99 * M, 19.5 * M] : [132 * M, 20 * M]
  const T = (x - l.pos.x) / l.vel.x
  tah(h, [1], 1); kurz(h, 1, x, y)
  klin(T > 0 && Math.abs(y - l.pos.y - l.vel.y * T) > 150_000 && [2, 3, 4, 9001].every(id => h.d(1, id) > 13 * M) && Math.round(h.st.t / 10) % 4 !== 0)
}
/** 13 jinak: srovnat rychlost s Burrem a zůstat mu ve stínu */
const m13stin = (h: Hra): void => {
  const klin = (on: boolean): void => h.order({ kind: 'setWedge', shipId: 1, on })
  if (h.st.flags.detected) { klin(true); tah(h, [1], 1); kurz(h, 1, 132 * M, 20 * M); return }
  h.order({ kind: 'intercept', shipId: 1, targetId: 7 })
  if (h.d(1, 7) < 1.9 * M) { klin(true); tah(h, [1], 0.3); return }
  const a = h.lod(1)!.vel, b = h.lod(7)!.vel
  tah(h, [1], 1)
  klin(h.st.t % 60 < 30 && (Math.hypot(a.x - b.x, a.y - b.y) < 900 || h.st.t < 1200))
}
/** 14: po dvojicích kontroly, Kolchidu sevřít */
const m14 = (h: Hra): void => {
  const f = h.st.flags
  if (f['running:5'] && !f['hotovo-5']) { for (const id of [1, 2]) bojuj(h, id, h.lod(5), 8 * M); return }
  const k = (id: number, cil: number, volat = true): void => {
    h.order({ kind: 'setThrottle', shipId: id, throttle: 0.8 })
    h.order({ kind: 'intercept', shipId: id, targetId: cil })
    if (volat && h.d(id, cil) < 12 * M && !f[`halted:${cil}`] && h.lod(cil)!.side === 'neutral') h.order({ kind: 'demandSurrender', shipId: id, targetId: cil })
  }
  for (const id of [1, 2]) h.order({ kind: 'holdFire', shipId: id })
  if (!f['hotovo-4'] || !f['hotovo-3']) { k(1, f['hotovo-4'] ? 3 : 4); k(2, f['hotovo-3'] ? 4 : 3) }
  else if (!f['hotovo-5']) { k(1, 5, false); k(2, 5, false) }
  else for (const id of [1, 2]) k(id, 6)
}
/** 15: rovnou k úkrytu, co hoří, má přednost */
const m15 = (h: Hra): void => {
  const f = h.st.flags
  if (f.predano && !f['out-9001']) { bojuj(h, 1, h.lod(9001), 9 * M); return }
  if (f['echo:7'] && !f['out-7']) { bojuj(h, 1, h.lod(7)); return }
  tah(h, [1], 0.9); kurz(h, 1, 35.6 * M, -8.5 * M, true)
}
/** 16: krýt osadu, po první salvě soustředit palbu */
const m16 = (h: Hra): void => {
  const svaz = [1, 2, 3]
  if (!h.st.flags.valka) {
    for (const id of svaz) { tah(h, [id], 0.6); kurz(h, id, 1 * M, (id - 2) * 4e5, true); h.order({ kind: 'deployDecoy', shipId: id }) }
    return
  }
  const v = videni(h, 1)
  const cil = [7, 8, 5, 6].map(id => v.find(s => s.id === id)).find(Boolean) ?? v[0]
  for (const id of svaz) { bojuj(h, id, cil, 9 * M); if (cil && h.d(id, cil.id) < 5 * M) tah(h, [id], 0.4) }
}
const side02 = (h: Hra): void => {
  for (const id of [1, 2]) bojuj(h, id, videni(h, id).filter(s => s.id !== 3)[0] ?? h.lod(3))
}

/** 11: usadit stěnu a pálit zblízka na jeden cíl (doktrína z mission11.test.ts) */
function m11(sc: Scenario, seed: number): Konec {
  const stena = Array.from({ length: 20 }, (_, i) => i + 1)
  let start = false, palba = false, cil = 21
  return odehraj5(sc, seed, st => {
    if (!start) {
      start = true
      for (const shipId of stena) {
        sim.applyOrder(st, { kind: 'setThrottle', shipId, throttle: 0.6 })
        sim.applyOrder(st, { kind: 'setRepairFocus', shipId, focus: 'defense' })
        if (shipId > 1) sim.applyOrder(st, { kind: 'setFormation', shipId, leaderId: 1, slot: shipId - 1, formation: 'wall' })
      }
      sim.applyOrder(st, { kind: 'setCourse', shipId: 1, dest: { x: 12 * M, y: 0 }, arriveAtRest: true })
    }
    const l = st.ships[0]
    const zivi = st.ships.filter(x => x.side === 'enemy' && !x.destroyed && x.id !== 41)
    const pal = (): void => stena.forEach(shipId => sim.applyOrder(st, { kind: 'setFireControl', shipId, fc: { mode: 'auto', targetId: cil, salvoSize: 16, driveMode: 0 } }))
    if (!palba && zivi.some(x => Math.hypot(x.pos.x - l.pos.x, x.pos.y - l.pos.y) < 7 * M)) {
      palba = true; pal()
      stena.forEach((shipId, i) => sim.applyOrder(st, { kind: 'launchPods', shipId, targetId: 21 + i % 4 }))
    }
    if (!palba) return
    if (!zivi.some(x => x.id === cil)) { const n = zivi.find(x => x.id <= 24) ?? zivi[0]; if (n) { cil = n.id; pal() } }
    for (const s of st.ships) if (s.id <= 20 && !s.destroyed && !s.decoyActive && s.decoys > 0 && st.missiles.some(m => m.targetId === s.id)) sim.applyOrder(st, { kind: 'deployDecoy', shipId: s.id })
  }, { limit: 11_000 })
}

/** 9: stěna u stanice, palba na jeden cíl, zbytek dorazit zblízka */
const m09 = (h: Hra): void => {
  const svaz = [1, 2, 3, 4, 5]
  const v = videni(h, 6), cil = v[0]
  const mun = svaz.reduce((a, id) => a + (h.lod(id)!.destroyed ? 0 : h.lod(id)!.missiles), 0)
  const dorazit = cil && (mun === 0 || v.every(s => s.missiles === 0))
  for (const id of svaz) {
    const s = h.lod(id)!
    if (s.destroyed) continue
    h.order({ kind: 'setActiveSensors', shipId: id, on: true })
    if (!s.decoyActive && s.decoys > 0 && h.st.missiles.filter(m => m.targetId === id && m.phase !== 'dead').length >= 6) h.order({ kind: 'deployDecoy', shipId: id })
    tah(h, [id], 0.6)
    if (dorazit) h.order({ kind: 'intercept', shipId: id, targetId: cil.id })
    else kurz(h, id, 1.5 * M, (id - 3) * 4e5, true)
    h.order({ kind: 'setFireControl', shipId: id, fc: { mode: cil && h.d(id, cil.id) < 8 * M ? 'auto' : 'hold', targetId: cil?.id ?? null, salvoSize: 16, driveMode: 'auto' } })
    if (cil && s.pods > 0 && h.d(id, cil.id) < 5 * M) h.order({ kind: 'launchPods', shipId: id, targetId: cil.id })
  }
  for (const s of v) {
    if (h.st.t - s.lastSurrenderDemandAt > 190 && h.d(1, s.id) < 12 * M) h.order({ kind: 'demandSurrender', shipId: 1, targetId: s.id })
  }
}

const zHraj = (k: () => (h: Hra) => void, maxT = 90_000) =>
  (sc: Scenario, seed: number): Konec => zHry(hraj(sc, seed, k(), maxT))
const z4 = (n: string) => (sc: Scenario, seed: number): Konec => {
  const v = odehraj4(sc, seed, Object.values(TAKTIKY[n])[0])
  return { outcome: v.outcome, t: v.t, st: v.state }
}
const z5 = (k: () => (st: SimState) => void) => (sc: Scenario, seed: number): Konec => odehraj5(sc, seed, k())

export const KAPITANI: Record<string, (sc: Scenario, seed: number) => Konec> = {
  mission04: zHraj(() => m04, 130_000), mission05: zHraj(() => hlidka([0.4 * M, 0])), mission06: zHraj(m06, 13_000),
  mission07: zHraj(() => m07), mission08: zHraj(() => hlidka([0, 0], 5 * M)), mission09: zHraj(() => m09),
  mission10: zHraj(m10), mission11: m11, mission12: zHraj(() => m12), mission13: zHraj(() => m13), 'mission13:stin': zHraj(() => m13stin),
  mission14: zHraj(() => m14), mission15: zHraj(() => m15), mission16: zHraj(() => m16),
  ...Object.fromEntries(['17', '18', '19', '20', '21', '22', '23'].map(n => [`mission${n}`, z4(n)])),
  mission24: z5(K.kapitan24), mission25: z5(K.kapitan25), mission26: z5(K.kapitan26dira), mission27: z5(K.kapitan27),
  mission28: z5(K.kapitan28), mission29: z5(K.kapitan29), mission30: z5(K.kapitan30),
  side01: zHraj(() => h => { const v = videni(h, 2)[0]; if (v) bojuj(h, 1, v); else h.order({ kind: 'intercept', shipId: 1, targetId: 3 }) }),
  side02: zHraj(() => side02), side03: zHraj(() => lovci([1, 2])),
}
/** kapitán pro trasu: vlastní, když ji mise hraje jinak */
export const kapitan = (mise: string, trasa: string) => KAPITANI[`${mise}:${trasa}`] ?? KAPITANI[mise]

/** jen kousek mise bez rozkazů */
export const kousek = (sc: Scenario, t: number): SimState => {
  const st = sim.create(structuredClone(sc))
  while (st.t < t && st.outcome === 'running') sim.tick(st, SIM_DT)
  return st
}
