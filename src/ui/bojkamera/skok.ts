/**
 * Bojová kamera — skok do hyperprostoru na konci mise. ČISTÝ modul. Skáče se
 * jen tam, kde misi opravdu ukončilo překročení hyperlimitu: vítězný trigger
 * měří vzdálenost lodi hráče od bóje a scénář hyperlimit má.
 */
import type { Scenario, SimState, Trigger } from '../../sim/types'
import { MODELY } from './pravidla'
import { portret, type LodVZaberu } from './salvy'

export interface Skok {
  lod: LodVZaberu
  /** nejtěžší živá loď hráče nablízku; skočí s ní */
  doprovod: LodVZaberu | null
}

/** jak daleko od skákající lodi se loď ještě počítá za doprovod (km) */
const DOPROVOD_KM = 25_000_000
/** násobek vzdálenosti z triggeru, od kterého se stahují modely */
const PREDSTIH = 4

type Cast = Pick<Scenario, 'hyperlimit' | 'triggers'>

const usek = (t: Trigger): { lod: number; boj: number; km: number } | null => {
  if (!t.actions.some(a => a.kind === 'winMission')) return null
  const c = t.conditions.find(x => x.kind === 'distanceBelow')
  return c?.shipA != null && c.shipB != null && c.distance != null
    ? { lod: c.shipA, boj: c.shipB, km: c.distance } : null
}

function vzdalenost(stav: SimState, a: number, b: number): number {
  const [x, y] = [a, b].map(id => stav.ships.find(s => s.id === id))
  return x && y ? Math.hypot(x.pos.x - y.pos.x, x.pos.y - y.pos.y) : Infinity
}

function popis(stav: SimState, id: number): Skok | null {
  const s = stav.ships.find(x => x.id === id)
  if (!s || s.destroyed || s.side !== 'player' || !(s.classId in MODELY)) return null
  const blizko = stav.ships.filter(x => x.id !== id && x.side === 'player' && !x.destroyed && !x.surrendered
    && x.classId in MODELY && !/^(station|merch)-/.test(x.classId)
    && Math.hypot(x.pos.x - s.pos.x, x.pos.y - s.pos.y) < DOPROVOD_KM)
  const druha = blizko.sort((a, b) => b.hull - a.hull || a.id - b.id)[0]
  return { lod: portret(s), doprovod: druha ? portret(druha) : null }
}

/** mise právě skončila za hyperlimitem → kdo skočil, jinak null */
export function skokNaKonci(sc: Cast | undefined, stav: SimState): Skok | null {
  if (!sc?.hyperlimit || stav.outcome !== 'win') return null
  for (const t of sc.triggers) {
    const u = usek(t)
    if (u && stav.firedTriggers?.includes(t.id) && vzdalenost(stav, u.lod, u.boj) < u.km) return popis(stav, u.lod)
  }
  return null
}

/** loď se blíží k místu skoku → kdo asi skočí (kvůli stažení modelů předem) */
export function chystaSeSkok(sc: Cast | undefined, stav: SimState): Skok | null {
  if (!sc?.hyperlimit || stav.outcome !== 'running') return null
  for (const t of sc.triggers) {
    const u = usek(t)
    if (u && vzdalenost(stav, u.lod, u.boj) < u.km * PREDSTIH) return popis(stav, u.lod)
  }
  return null
}
