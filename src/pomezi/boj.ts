/**
 * Boj módu Dobývání Pomezí: síla lodí, rychlé vyřešení a převod do skutečné
 * taktické bitvy (scénář pro simulaci) a zpět. Čísla lodí ve scénáři jsou
 * ZAKLAD + id lodi ve strategickém stavu.
 */
import { shipPower } from '../data/balance'
import { LOADOUTS, type LoadoutId } from '../data/loadout'
import { SHIP_CLASSES } from '../data/defs'
import { aplikujPostoj, type Postoj } from '../sim/postoj'
import type { Personality, Scenario, SimState } from '../sim/types'
import { BEZ_VELITELE } from './data'
import type { Bitva, Lod, StavPomezi, Strana, VysledekBitvy } from './typy'

export const ZAKLAD = 100
export const ID_PEVNOSTI = 90
/** nerozhodnutý boj končí po čtyřech hodinách */
export const KONEC_BITVY = 14_400
export const VZDALENOSTI = [1_500_000, 6_000_000, 12_000_000] as const

const tech = (s: StavPomezi, k: string, t: 'rakety' | 'obrana'): number =>
  s.frakce.find(f => f.strana === k)?.tech[t] ?? 0
/** zkušená posádka: až +12 % */
export const zkusenost = (l: Pick<Lod, 'bitvy'>): number => 1 + 0.04 * Math.min(3, l.bitvy)

export function silaLodi(s: StavPomezi, l: Lod): number {
  const zaklad = shipPower({ classId: l.trida, side: 'enemy', doctrine: 'hunter' })
  const kvalita = SHIP_CLASSES[l.trida].missileQuality ?? 1
  return zaklad * kvalita * (0.35 + 0.65 * l.trup) * (0.5 + 0.5 * l.zasoby)
    * (1 + 0.06 * tech(s, l.strana, 'rakety') + 0.06 * tech(s, l.strana, 'obrana')) * zkusenost(l)
}
export const silaPevnosti = (uroven: number): number => uroven * 18

const strana = (s: StavPomezi, ids: readonly number[]): Lod[] => s.lode.filter(l => ids.includes(l.id))
export function silyBitvy(s: StavPomezi, b: Bitva): { utocnik: number; obrance: number } {
  const soucet = (ids: readonly number[]): number => strana(s, ids).reduce((n, l) => n + silaLodi(s, l), 0)
  return { utocnik: soucet(b.utoci), obrance: soucet(b.brani) + silaPevnosti(b.pevnost) }
}

/** rychlé vyřešení: síly s náhodou, ztráty vítěze podle toho, jak těsné to bylo */
export function rozhodniBitvu(s: StavPomezi, b: Bitva, r: () => number): VysledekBitvy {
  const sily = silyBitvy(s, b)
  const kus = (k: string): number => (k === 'hrac' ? BEZ_VELITELE : 1) * (0.78 + 0.44 * r())
  const A = sily.utocnik * kus(b.utocnik), B = sily.obrance * kus(b.obrance)
  const vyhralUtok = A > B
  const tesnost = Math.min(A, B) / Math.max(A, B, 0.01)
  const lode: VysledekBitvy['lode'] = {}
  for (const l of strana(s, [...b.utoci, ...b.brani])) {
    const vyhral = b.utoci.includes(l.id) === vyhralUtok
    const rana = vyhral ? tesnost ** 1.6 * (0.25 + 0.85 * r()) : 0.45 + 0.95 * r()
    const trup = l.trup - rana
    lode[l.id] = {
      trup: Math.max(0, trup), zasoby: Math.max(0, l.zasoby - 0.15 - 0.3 * tesnost * r()),
      ...(trup <= 0 ? { konec: !vyhral && r() < 0.15 ? 'zajata' as const : 'znicena' as const } : {}),
    }
  }
  return { vitez: vyhralUtok ? 'utocnik' : 'obrance', lode, pevnostZnicena: vyhralUtok && b.pevnost > 0 }
}

/** odhad šance bez velitele; nesahá na náhodu hry */
export function sanceBezVelitele(s: StavPomezi, b: Bitva): number {
  const x = { a: (s.seed ^ (s.kolo * 7919) ^ b.kde) >>> 0 }
  const r = (): number => { x.a = (Math.imul(x.a, 1664525) + 1013904223) >>> 0; return x.a / 4294967296 }
  const N = 300
  let n = 0
  for (let i = 0; i < N; i++) if ((rozhodniBitvu(s, b, r).vitez === 'utocnik') === (b.utocnik === 'hrac')) n++
  return n / N
}

// ---------- skutečná bitva ----------

export interface PlanBitvy { vzdalenost: number; vyzbroj: LoadoutId; postoj: Postoj }
const POVAHA: Record<Strana | 'nikdo', Personality[]> = {
  dorada: ['aggressive', 'spammer'], korzari: ['cunning', 'aggressive'], liga: ['cunning', 'cautious'], nikdo: ['aggressive'], hrac: ['aggressive'],
}

export function scenarBitvy(
  s: StavPomezi, b: Bitva, plan: PlanBitvy, texty: { titul: string; uvod: string; ukol: string; vyhra: string; prohra: string; pat: string },
): Scenario {
  const x = s.soustavy[b.kde]
  const utocim = b.utocnik === 'hrac'
  const vyzbroj = LOADOUTS.find(l => l.id === plan.vyzbroj)!
  const rada = (ids: readonly number[], hrac: boolean): Scenario['ships'] => {
    const lode = strana(s, ids).sort((p, q) => q.trida.localeCompare(p.trida))
    return lode.map((l, i) => {
      const d = SHIP_CLASSES[l.trida]
      const v = hrac ? vyzbroj : LOADOUTS[1]
      const obr = 1 + 0.15 * tech(s, l.strana, 'obrana')
      const povahy = POVAHA[l.strana]
      return {
        id: ZAKLAD + l.id, classId: l.trida, name: l.jmeno, side: hrac ? 'player' : 'enemy',
        pos: { x: (hrac ? -1 : 1) * plan.vzdalenost / 2, y: (i - (lode.length - 1) / 2) * 240_000 }, vel: { x: 0, y: 0 },
        heading: hrac ? 0 : Math.PI, doctrine: hrac ? 'player' : 'hunter', activeSensors: true, wedgeOn: true, throttle: 0.6,
        hull: Math.max(1, Math.round(d.hullPoints * l.trup)),
        missiles: Math.round(d.magazineMissiles * l.zasoby * v.missiles),
        cms: Math.round(d.magazineCMs * (0.3 + 0.7 * l.zasoby) * v.cms * obr),
        decoys: Math.round(d.decoyCount * v.decoys * obr),
        pods: hrac && v.pods !== 'none' ? Math.round((d.podCapacity ?? 0) * (v.pods === 'full' ? 1 : 0.5) * l.zasoby) : 0,
        missileQuality: (d.missileQuality ?? 1) * (1 + 0.05 * tech(s, l.strana, 'rakety')) * (1 + (zkusenost(l) - 1) / 2),
        ...(hrac ? {} : { personality: povahy[l.id % povahy.length] }),
      }
    })
  }
  const lode = [...rada(utocim ? b.utoci : b.brani, true), ...rada(utocim ? b.brani : b.utoci, false)]
  const oni = lode.filter(l => l.side === 'enemy').length
  const nasi = lode.length - oni
  if (b.pevnost) {
    const d = SHIP_CLASSES['station-zeta'], k = 0.3 * b.pevnost
    lode.push({
      id: ID_PEVNOSTI, classId: 'station-zeta', name: x.jmeno, side: utocim ? 'enemy' : 'player',
      // pevnost stojí za svými loděmi, útočník si vybírá, kdy na ni dosáhne
      pos: { x: (utocim ? 1 : -1) * (plan.vzdalenost / 2 + 900_000), y: 0 }, vel: { x: 0, y: 0 },
      heading: 0, doctrine: utocim ? 'hunter' : 'player', activeSensors: true,
      hull: Math.round(d.hullPoints * k), missiles: Math.round(d.magazineMissiles * k), cms: Math.round(d.magazineCMs * k), decoys: 2,
      desc: x.jmeno,
    })
  }
  const pocet = { player: nasi + (b.pevnost && !utocim ? 1 : 0), enemy: oni + (b.pevnost && utocim ? 1 : 0) }
  return aplikujPostoj({
    id: `pomezi-${x.id}`, title: texty.titul, briefing: texty.uvod, seed: (s.seed ^ (s.kolo * 7919) ^ (x.id * 104729)) >>> 0,
    rules: { crossingT: true, asteroidCover: true },
    decor: x.asteroidy ? [{
      kind: 'asteroids', radius: Math.max(900_000, plan.vzdalenost * 0.22), count: 60, seed: x.id * 31 + 7,
      center: { x: 0, y: (x.id & 1 ? 1 : -1) * Math.max(1_600_000, plan.vzdalenost * 0.35) },
    }] : undefined,
    ambient: '#101c28',
    ships: lode,
    objectives: [{ id: 'boj', text: texty.ukol, state: 'open' }],
    triggers: [
      {
        id: 'vyhra', once: true, conditions: [{ kind: 'shipsOutCount', side: 'enemy', count: pocet.enemy }],
        actions: [{ kind: 'objectiveComplete', objectiveId: 'boj' }, { kind: 'winMission', text: texty.vyhra }],
      },
      {
        id: 'prohra', once: true, conditions: [{ kind: 'shipsOutCount', side: 'player', count: pocet.player }],
        actions: [{ kind: 'loseMission', text: texty.prohra }],
      },
      {
        id: 'pat', once: true, conditions: [{ kind: 'time', t: KONEC_BITVY }],
        actions: [{ kind: 'setFlag', flag: 'pat' }, { kind: 'loseMission', text: texty.pat }],
      },
    ],
  }, plan.postoj)
}

/** ústup z rozehrané bitvy: nikdo nepřítele nemá blíž než 9 mil. km a nic na nás neletí */
export const USTUP_KM = 9_000_000
export function lzeOdejit(st: SimState): boolean {
  const moje = st.ships.filter(l => l.side === 'player' && !l.destroyed && !l.surrendered && l.id !== ID_PEVNOSTI)
  const oni = st.ships.filter(l => l.side === 'enemy' && !l.destroyed && !l.surrendered)
  return moje.length > 0 && !st.missiles.some(m => m.side === 'enemy' && m.phase !== 'dead')
    && moje.every(a => oni.every(b => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y) > USTUP_KM))
}

/** výsledek dohrané (nebo opuštěné) bitvy zpět do strategie */
export function vysledekZeSimu(s: StavPomezi, b: Bitva, st: SimState, odchod = false): VysledekBitvy {
  const utocim = b.utocnik === 'hrac'
  const pat = st.flags.pat === true
  const lode: VysledekBitvy['lode'] = {}
  for (const l of strana(s, [...b.utoci, ...b.brani])) {
    const z = st.ships.find(a => a.id === ZAKLAD + l.id)
    if (!z) continue
    const d = SHIP_CLASSES[l.trida]
    lode[l.id] = {
      trup: z.destroyed ? 0 : Math.max(0.05, z.hull / d.hullPoints),
      zasoby: Math.min(l.zasoby, z.missiles / d.magazineMissiles),
      ...(z.destroyed ? { konec: 'znicena' as const } : z.surrendered ? { konec: 'zajata' as const } : {}),
    }
  }
  const p = st.ships.find(a => a.id === ID_PEVNOSTI)
  const vyhral = st.outcome === 'win'
  return {
    vitez: pat && !odchod ? 'pat' : (vyhral === utocim ? 'utocnik' : 'obrance'),
    lode, pevnostZnicena: !!p && (p.destroyed || p.surrendered || (odchod && !utocim)),
  }
}
