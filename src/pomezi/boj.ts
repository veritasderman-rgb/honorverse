/** Síla lodí v Dobývání Pomezí a rychlé vyřešení bitev, u kterých hráč není. */
import { shipPower } from '../data/balance'
import { SHIP_CLASSES } from '../data/defs'
import { BEZ_VELITELE } from './data'
import type { Bitva, Lod, StavPomezi, VysledekBitvy } from './typy'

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
