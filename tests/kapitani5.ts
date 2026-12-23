/** Jednoduší kapitáni jednotlivých misí dějství V (používá tests/dejstvi5.test.ts). */
import { sim } from '../src/sim/engine'
import type { SimState } from '../src/sim/types'
import {
  kurz, lod, moje, navnady, nejblizsi, nepratele, nestrilej, opravy, pal, plosiny, senzory, stena, tah, vzdal, zije,
} from './kapitan5'

type Velitel = (st: SimState) => void

/** 24: rovnou k měsíci, stráže řeší cestou, naložit a pryč */
export const kapitan24 = (): Velitel => {
  let start = false, domu = false
  return st => {
    if (!start) {
      start = true
      senzory(st, [1, 2, 3])
      opravy(st, [1, 2, 3], 'drive')
      kurz(st, 1, 0, 300_000); kurz(st, 2, 0, -300_000); kurz(st, 3, 0, 0)
    }
    if (st.flags.nalozeno && !domu) {
      domu = true
      tah(st, [1, 2, 3], 1)
      for (const id of [1, 2, 3]) kurz(st, id, -40_000_000, 0, false)
    }
    navnady(st)
    const cil = nejblizsi(st, lod(st, 1), 6_000_000)
    if (cil) {
      pal(st, [1, 2, 3], cil.id)
      if (vzdal(cil, lod(st, 1)) < 3_500_000) plosiny(st, [1, 2, 3], cil.id)
    }
  }
}

/** 24 jinak: Praporec s Bouří předletí a stráže rozbije, Aurora čeká vzadu */
export const kapitan24b = (): Velitel => {
  let start = false, aurora = false, domu = false
  return st => {
    if (!start) {
      start = true
      senzory(st, [1, 3]); opravy(st, [1, 3], 'defense'); tah(st, [2], 0.6)
      kurz(st, 1, -3_000_000, 0); kurz(st, 3, -3_300_000, 200_000); kurz(st, 2, -6_000_000, 0)
    }
    navnady(st)
    const cil = nejblizsi(st, lod(st, 1), 5_000_000)
    if (cil) { pal(st, [1, 3], cil.id); if (vzdal(cil, lod(st, 1)) < 3_000_000) plosiny(st, [1, 3], cil.id) }
    if (!aurora && [6, 7, 8].every(id => !zije(st, id))) {
      aurora = true
      tah(st, [1, 2, 3], 0.9); opravy(st, [1, 3], 'drive')
      kurz(st, 1, 0, 200_000); kurz(st, 2, 0, -200_000)
    }
    if (st.flags.nalozeno && !domu) {
      domu = true
      for (const id of [1, 2, 3]) kurz(st, id, -40_000_000, 0, false)
    }
  }
}

/** 25: pomalu k němu, plné štíty, plošiny až zblízka, energie dodělá zbytek */
export const kapitan25 = (o = { tah: 0.6, plosiny: 1_800_000, dobit: true }): Velitel => {
  let start = false
  return st => {
    const v = lod(st, 1), c = lod(st, 2)
    if (!start) {
      start = true
      senzory(st, [1]); opravy(st, [1], 'defense'); tah(st, [1], o.tah)
      sim.applyOrder(st, { kind: 'intercept', shipId: 1, targetId: 2 })
    }
    navnady(st)
    if (st.flags.zlom && !o.dobit) { nestrilej(st, [1]); return }
    if (vzdal(v, c) < 8_500_000) pal(st, [1], 2)
    if (vzdal(v, c) < o.plosiny) plosiny(st, [1], 2)
  }
}
/** 25 jinak: jen zdálky, Caudillo nechat ujet */
export const kapitan25b = (): Velitel => kapitan25({ tah: 0.4, plosiny: 4_000_000, dobit: false })

/** 26: obě lodě po stejné trase plným tahem; pálí se až zblízka, miny předem */
const kapitan26 = (trasa: [number, number][]): Velitel => {
  let start = false
  return st => {
    if (!st.flags.kryjeme) return
    if (!start) {
      start = true
      senzory(st, [1, 2]); tah(st, [1], 0.9); tah(st, [2], 1); opravy(st, [1], 'defense'); opravy(st, [2], 'drive')
      for (const id of [1, 2]) {
        trasa.forEach(([x, y], i) => sim.applyOrder(st, {
          kind: 'setCourse', shipId: id, dest: { x: x * 1e6, y: y * 1e6 }, arriveAtRest: false, append: i > 0,
        }))
      }
    }
    navnady(st)
    const mina = st.contacts.player.map(c => lod(st, c.shipId)).find(s => s.mine && !s.destroyed
      && [1, 2].some(id => vzdal(lod(st, id), s) < 5_500_000 && Math.abs(lod(st, id).pos.y - s.pos.y) < 1_500_000))
    for (const id of [1, 2]) {
      const cil = mina ?? nejblizsi(st, lod(st, id), id === 1 ? 9_000_000 : 4_500_000)
      if (cil) { pal(st, [id], cil.id); if (!mina && vzdal(lod(st, id), cil) < 4_000_000) plosiny(st, [id], cil.id) }
    }
  }
}
export const kapitan26dira = (): Velitel => kapitan26([[-15, 2], [-40, 5]])
export const kapitan26obchvat = (): Velitel => kapitan26([[-14, -13], [-37, 5]])

/** 27: usadit stěnu, pálit pod 7 mil. km na jeden cíl (DN napřed), pak čelem ke druhému sledu */
const DN27 = [26, 27, 28, 9301, 9302]
export const kapitan27 = (zaloha: number[] = []): Velitel => {
  let start = false, plosinyPryc = false, zalohaVen = false
  const stenaIds = Array.from({ length: 25 }, (_, i) => i + 1).filter(i => !zaloha.includes(i))
  return st => {
    const ja = lod(st, 1)
    if (!start) {
      start = true
      const vsichni = [...stenaIds, ...zaloha]
      tah(st, vsichni, 0.6); opravy(st, vsichni, 'defense')
      stena(st, 1, stenaIds.slice(1))
      kurz(st, 1, 4_000_000, 0)
      if (zaloha.length) { stena(st, zaloha[0], zaloha.slice(1)); kurz(st, zaloha[0], -6_000_000, 0) }
    }
    navnady(st)
    const vyber = (k: typeof ja, dosah: number) =>
      nejblizsi(st, k, dosah, e => DN27.includes(e.id)) ?? nejblizsi(st, k, dosah)
    const cil = vyber(ja, 7_000_000)
    if (cil) {
      const prvni = stenaIds.map(i => lod(st, i)).find(x => !x.destroyed)!
      const drzi = st.ships.find(x => x.id === prvni.fireControl.targetId && !x.destroyed && !x.surrendered)
      if (!drzi || prvni.fireControl.mode !== 'auto') pal(st, stenaIds, cil.id)
      if (!plosinyPryc) { plosinyPryc = true; stenaIds.forEach((id, i) => plosiny(st, [id], [26, 27, 28][i % 3])) }
    } else if (nepratele(st).length) {
      const dalsi = nejblizsi(st, ja)
      if (dalsi && vzdal(dalsi, ja) < 60_000_000 && !nepratele(st).some(e => vzdal(e, ja) < 12_000_000)) {
        sim.applyOrder(st, { kind: 'intercept', shipId: 1, targetId: dalsi.id })
      }
    }
    if (zaloha.length) {
      const z0 = zaloha.map(i => lod(st, i)).find(x => !x.destroyed)
      if (z0) {
        if (st.flags['druhy-sled'] && !zalohaVen) { zalohaVen = true }
        const c = vyber(z0, 7_000_000)
        if (c) { pal(st, zaloha, c.id); if (vzdal(z0, c) < 5_000_000) plosiny(st, zaloha, c.id) }
      }
    }
  }
}
/** 27 jinak: čtyři bitevní křižníky, dva CA a tři CL čekají stranou na druhý sled */
export const kapitan27zaloha = (): Velitel => kapitan27([5, 6, 7, 8, 12, 13, 16, 17, 18])

/** 28: celá eskadra po řadě (Rosalía, Toro, Minas), Sokol cestou kryje Esperanzu */
export const kapitan28 = (esperanza = true): Velitel => {
  let start = false
  const kam = new Map<number, number>()
  const jdi = (st: SimState, id: number, cil: number): void => {
    if (kam.get(id) === cil || !zije(st, id)) return
    kam.set(id, cil); sim.applyOrder(st, { kind: 'intercept', shipId: id, targetId: cil })
  }
  return st => {
    if (!start) { start = true; tah(st, [1, 2, 3], 0.9); tah(st, [4, 5], 1) }
    navnady(st)
    const cile = [9, 10, 11].filter(id => zije(st, id))
    const lovec = st.ships.some(x => x.id === 9402) && zije(st, 9402)
    for (const id of [1, 2, 3, 4, 5]) {
      if (!zije(st, id)) continue
      const cil = esperanza && (id === 5 || id === 3) && lovec ? 9402 : cile[0]
      if (cil) jdi(st, id, cil)
      const n = nejblizsi(st, lod(st, id), 7_000_000)
      if (n) { pal(st, [id], n.id); if (vzdal(n, lod(st, id)) < 3_000_000) plosiny(st, [id], n.id) }
    }
  }
}
/** 28 zčásti: celá eskadra jen za bombardéry, jedna kolonie se nestihne */
export const kapitan28bez = (): Velitel => kapitan28(false)
/** 28 jinak: rozdělit se hned a stáhnout bombardéry na sebe */
export const kapitan28rozdelit = (): Velitel => {
  let start = false
  const skupiny: [number[], number][] = [[[1, 4], 9], [[2, 5], 10], [[3], 9]]
  return st => {
    if (!start) { start = true; tah(st, [1, 2, 3, 4, 5], 0.9) }
    navnady(st)
    const lovec = st.ships.some(x => x.id === 9402) && zije(st, 9402)
    for (const [ids, prvni] of skupiny) {
      const cil = ids[0] === 3 && lovec ? 9402 : [prvni, 9, 10, 11].find(b => zije(st, b))
      for (const id of ids) {
        if (!zije(st, id)) continue
        const nav = lod(st, id).nav
        if (cil && !(nav?.kind === 'intercept' && nav.targetId === cil)) sim.applyOrder(st, { kind: 'intercept', shipId: id, targetId: cil })
        const n = nejblizsi(st, lod(st, id), 7_000_000)
        if (n) { pal(st, [id], n.id); if (vzdal(n, lod(st, id)) < 3_000_000) plosiny(st, [id], n.id) }
      }
    }
  }
}

/** 29: stěna, miny z dálky, pak nejbližší hrozba; nakonec rozhodnutí o Invictu */
export const kapitan29 = (prijmout = true): Velitel => {
  const svaz = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  let start = false, vpred = false, cilId = 0
  return st => {
    const ja = lod(st, 1)
    if (!start) {
      start = true
      senzory(st, svaz); tah(st, svaz, 0.6); opravy(st, svaz, 'defense'); stena(st, 1, svaz.slice(1))
      kurz(st, 1, -17_500_000, 0)
    }
    navnady(st)
    if (st.flags.nabidka) {
      nestrilej(st, svaz)
      const inv = lod(st, 9601)
      if (ja.nav?.kind !== 'intercept') sim.applyOrder(st, { kind: 'intercept', shipId: 1, targetId: 9601 })
      if (prijmout) sim.applyOrder(st, { kind: 'demandSurrender', shipId: 1, targetId: 9601 })
      else if (vzdal(ja, inv) < 7_000_000) { cilId = 9601; pal(st, svaz, 9601) }
      return
    }
    // miny v dosahu senzorů odstřeluje předsunutá lehká loď
    const minaPred = st.contacts.player.map(c => lod(st, c.shipId)).filter(s => s.mine && !s.destroyed)
      .sort((a, b) => vzdal(a, ja) - vzdal(b, ja))[0]
    if (minaPred && vzdal(minaPred, ja) < 6_000_000) { pal(st, svaz, minaPred.id); cilId = 0; return }
    if (!vpred && st.t > 1_500) { vpred = true; kurz(st, 1, -7_000_000, 0) }
    const pevnosti = [12, 13].filter(id => zije(st, id))
    const n = nejblizsi(st, ja, 8_000_000, e => ![12, 13].includes(e.id) && e.doctrine !== 'freighter')
      ?? nejblizsi(st, ja, 8_000_000, e => [12, 13].includes(e.id))
    if (n && !zije(st, cilId)) { cilId = n.id }
    if (cilId && zije(st, cilId)) {
      pal(st, svaz, cilId)
      if (vzdal(ja, lod(st, cilId)) < 5_000_000 && cilId !== 12 && cilId !== 13) plosiny(st, svaz, cilId)
    }
    const lodeSteny = nepratele(st).filter(e => ![12, 13].includes(e.id) && e.doctrine !== 'freighter')
    if (vpred && lodeSteny.length === 0) {
      const dal = pevnosti[0] ?? [14, 15].find(id => zije(st, id)) ?? nepratele(st)[0]?.id
      if (dal && !(ja.nav?.kind === 'intercept' && ja.nav.targetId === dal)) sim.applyOrder(st, { kind: 'intercept', shipId: 1, targetId: dal })
    }
  }
}
export const kapitan29znicit = (): Velitel => kapitan29(false)

/** 30: objet lodě po řadě; `vyzvat` = napřed je zastavit výzvou */
export const kapitan30 = (vyzvat = true): Velitel => {
  let cil = 0
  return st => {
    const dalsi = [2, 3, 4].find((_, i) => !st.flags[['k-carmarthen', 'k-powys', 'k-cygnus'][i]])
    if (!dalsi) return
    if (dalsi !== cil) { cil = dalsi; sim.applyOrder(st, { kind: 'intercept', shipId: 1, targetId: dalsi }) }
    if (vyzvat && !st.flags[`halted:${dalsi}`]) sim.applyOrder(st, { kind: 'demandSurrender', shipId: 1, targetId: dalsi })
  }
}
export const kapitan30bezVyzvy = (): Velitel => kapitan30(false)
