/**
 * Bojové plány: jeden povel pro celou flotilu místo desítky jednotlivých rozkazů.
 * Čistý modul: z plánu udělá obyčejné rozkazy, které by hráč mohl naklikat sám.
 */
import { SHIP_CLASSES } from '../data/defs'
import { HRANA_UHEL } from '../sim/constants'
import type { Order, ShipState, SimState, Vec2 } from '../sim/types'
import { add, dist, norm, scale, sub, vec3, zOf } from '../sim/vec'
import { nabizetVysku, naletKm } from './plot3d/vyska'

export const PLANY = ['utok', 'kleste', 'odstup', 'obrana', 'ustup'] as const
export type Plan = typeof PLANY[number]
export const jePlan = (x: string): x is Plan => (PLANY as readonly string[]).includes(x)

/** první mise učí jednotlivé rozkazy, plány přijdou s výškou v misi 4 */
export const nabizetPlany = (s: SimState): boolean => nabizetVysku(s) && s.contacts.player.some(c => s.ships.find(l => l.id === c.shipId)?.side === 'enemy')

/** vzdálenost, ze které už rakety doletí a energetické zbraně ještě ne (km) */
export const ODSTUP = 4_500_000

/** na tuhle dálku útok a kleště vypouštějí plošiny (km) */
export const UDER = 6_500_000

const poloha = (c: { pos: Vec2; vel: Vec2; age: number }): Vec2 => add(c.pos, scale(c.vel, c.age))

/** cíl plánu: vybraný nepřítel, jinak nejbližší ozbrojený, jinak nejbližší */
export function cilPlanu(s: SimState, lode: readonly ShipState[], vybrany: number | null): number | null {
  const od = lode[0]
  if (!od) return null
  const zivi = s.contacts.player.filter(c => {
    const l = s.ships.find(x => x.id === c.shipId)
    return l?.side === 'enemy' && !l.destroyed && !l.surrendered && !c.memory
  })
  if (vybrany !== null && zivi.some(c => c.shipId === vybrany)) return vybrany
  const ozbrojeni = zivi.filter(c => (SHIP_CLASSES[c.classGuess]?.tubesPerBroadside ?? 1) > 0)
  return [...(ozbrojeni.length ? ozbrojeni : zivi)]
    .sort((a, b) => dist(poloha(a), od.pos) - dist(poloha(b), od.pos))[0]?.shipId ?? null
}

/** kolik lodí je na který plán potřeba */
export const jdePlan = (p: Plan, lodi: number, cil: number | null, vyska: boolean): boolean =>
  lodi > 0 && cil !== null && (p !== 'kleste' || (lodi > 1 && vyska))

/**
 * Rozkazy plánu. Vlajková loď je první v `lode`.
 * - utok: všichni na cíl, soustředěná palba
 * - kleste: první v rovině, ostatní střídavě shora a zdola
 * - odstup: na dálku raket, bokem k cíli, silné štíty
 * - obrana: pomalu, štíty naplno, návnady, palba na nejbližšího
 * - ustup: od cíle plným tahem
 */
export function rozkazyPlanu(p: Plan, s: SimState, lode: readonly ShipState[], cil: number): Order[] {
  const c = s.contacts.player.find(x => x.shipId === cil)
  if (!c) return []
  const kde = poloha(c), out: Order[] = []
  const palba = (l: ShipState, mode: 'auto' | 'nearest'): void => {
    const salvoSize = SHIP_CLASSES[l.classId]?.tubesPerBroadside ?? 0
    if (salvoSize > 0) out.push({ kind: 'setFireControl', shipId: l.id, fc: { mode, targetId: mode === 'auto' ? cil : null, salvoSize, driveMode: 'auto' } })
  }
  const navnada = (l: ShipState): void => { if (l.decoys > 0 && !l.decoyActive) out.push({ kind: 'deployDecoy', shipId: l.id }) }
  lode.forEach((l, i) => {
    const tah = (throttle: number): void => { if (Math.abs(l.throttle - throttle) > 0.001) out.push({ kind: 'setThrottle', shipId: l.id, throttle }) }
    if (l.formation) out.push({ kind: 'clearFormation', shipId: l.id })
    if (p !== 'obrana' && l.straz) out.push({ kind: 'setStraz', shipId: l.id, on: false })
    if (l.rolledTo !== null && !l.straz && p !== 'ustup') out.push({ kind: 'roll', shipId: l.id, towards: null })
    if (p === 'utok' || p === 'kleste') {
      const dz = p === 'kleste' && i > 0 ? (i % 2 ? 1 : -1) * naletKm(l.pos, kde) : 0
      out.push(dz ? { kind: 'intercept', shipId: l.id, targetId: cil, dz } : { kind: 'intercept', shipId: l.id, targetId: cil })
      const naDostrel = dist(l.pos, kde) < UDER
      if (p === 'utok') {
        // zblízka ubrat, ať bočním štítům zbude výkon, a nabídnout raketám nepřítele návnady
        tah(naDostrel ? 0.4 : 0.8)
        if (naDostrel) navnada(l)
      } else tah(0.8)
      palba(l, 'auto')
      // křídla kleští pouštějí plošiny, až když jejich salva obejde hranu štítu
      const obejde = dz === 0 || Math.abs(zOf(l.pos) - zOf(kde)) > Math.tan(HRANA_UHEL) * Math.hypot(l.pos.x - kde.x, l.pos.y - kde.y)
      if (l.pods > 0 && naDostrel && obejde) out.push({ kind: 'launchPods', shipId: l.id, targetId: cil })
      return
    }
    // směr od cíle; lodě vedle sebe, ať nepluje jedna druhé v zádi
    const od = sub(l.pos, kde), smer = od.x === 0 && od.y === 0 ? { x: 1, y: 0 } : norm({ x: od.x, y: od.y })
    const bok = { x: -smer.y, y: smer.x }
    if (p === 'odstup') {
      const b = add(kde, add(scale(smer, ODSTUP * 0.85), scale(bok, ODSTUP * 0.55 + i * 200_000)))
      out.push({ kind: 'setCourse', shipId: l.id, dest: vec3(b.x, b.y, zOf(l.pos)), arriveAtRest: false })
      tah(0.6)
      palba(l, 'auto')
    } else if (p === 'obrana') {
      if (!l.straz) out.push({ kind: 'setStraz', shipId: l.id, on: true })
      tah(0.4)
      navnada(l)
      palba(l, 'nearest')
    } else {
      const b = add(l.pos, add(scale(smer, 60_000_000), scale(bok, i * 300_000)))
      out.push({ kind: 'setCourse', shipId: l.id, dest: vec3(b.x, b.y, zOf(l.pos)), arriveAtRest: false })
      tah(1)
      navnada(l)
      palba(l, 'nearest')
    }
  })
  return out
}

export interface BeziciPlan { p: Plan; cil: number; t: number; /** lodě, kterým se plán zadal, v pořadí rolí */ lode?: readonly number[] }

/** lodě běžícího plánu, které ještě poslouchají; výběr na obrazovce na ně nemá vliv */
export const lodeBeziciho = (plan: BeziciPlan, ovladatelne: readonly ShipState[]): ShipState[] =>
  plan.lode ? plan.lode.flatMap(id => ovladatelne.find(l => l.id === id) ?? []) : [...ovladatelne]

/** má se plán zadat znovu? cíl padl → další cíl; odstup se srovnává, protože se nepřítel hýbe */
export function dalsiCil(plan: BeziciPlan, s: SimState, lode: readonly ShipState[]): number | null {
  if (s.t - plan.t < 20) return null
  const c = s.ships.find(x => x.id === plan.cil), zije = c && !c.destroyed && !c.surrendered
  if (zije) {
    if (plan.p === 'odstup') return s.t - plan.t > 240 ? plan.cil : null
    // plošiny čekaly na dostřel
    const vidime = s.contacts.player?.some(k => k.shipId === plan.cil && k.memory !== true)
    return (plan.p === 'utok' || plan.p === 'kleste') && vidime && lode.some(l => l.pods > 0 && dist(l.pos, c.pos) < UDER * 0.95) ? plan.cil : null
  }
  return cilPlanu(s, lode, null)
}
