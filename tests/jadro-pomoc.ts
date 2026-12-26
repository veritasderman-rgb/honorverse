/** Pomůcky testů a měření jádra: ručně postavené situace. */
import { VYSKA_HLADINY, novaBitva, pocetLodi, vychoziRozkaz, type Formace, type Hladina, type Rozkaz, type StavBitvy, type Svaz, type Trida, type Velikost } from '../src/jadro'

export interface Kus { id: string; trida: Trida; x: number; z: number; h?: Hladina; formace?: Formace; celo?: [number, number, number]; dil?: number; vlajkova?: boolean; moralka?: number }
/** Bitva s vlastním rozestavením, bez asteroidů. id začíná h/s podle strany. */
export function situace(kusy: Kus[], o: { velikost?: Velikost; seed?: number } = {}): StavBitvy {
  const s = novaBitva({ velikost: o.velikost ?? 'bitva', obtiznost: 'stredni', seed: o.seed ?? 1 })
  s.pole = []; s.kolo = 2 // v prvním kole se ještě nepálí
  s.svazy = kusy.map((k): Svaz => {
    const strana = k.id[0] === 'h' ? 'hrac' : 'souper'
    return {
      id: k.id, strana, jmeno: k.id, trida: k.trida, vlajkova: !!k.vlajkova, lode: new Array(Math.round(pocetLodi(k.trida, s.velikost) * (k.dil ?? 1))).fill(1),
      poloha: [k.x, (k.h ?? 0) * VYSKA_HLADINY, k.z], hladina: k.h ?? 0, celo: k.celo ?? [0, 0, strana === 'hrac' ? -1 : 1],
      formace: k.formace ?? 'stena', moralka: k.moralka ?? 90, stav: 'boj', prilet: 0,
    }
  })
  return s
}
export const rozkaz = (stav: StavBitvy, id: string, r: Partial<Rozkaz> = {}): Rozkaz => ({ ...vychoziRozkaz(stav, id), ...r })
export const zivych = (s: StavBitvy, id: string) => s.svazy.find((v) => v.id === id)!.lode.filter((l) => l > 0).length
export const svaz = (s: StavBitvy, id: string) => s.svazy.find((v) => v.id === id)!
