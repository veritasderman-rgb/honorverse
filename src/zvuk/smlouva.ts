import type { StavBitvy, Udalost } from '../jadro/typy'
import type { Faze } from '../hra/hra'
/** Implementuje src/zvuk/index.ts → vytvorZvuk(). Nic nehraje před prvním dotykem (pravidla prohlížečů). */
export interface Zvuk {
  faze(f: Faze, bitva: StavBitvy | null): void   // hudba podle fáze a průběhu
  udalost(u: Udalost, bitva: StavBitvy, rychlost: number): void
  klik(druh: 'vyber' | 'rozkaz' | 'chyba' | 'provest'): void
  hlasitost(h: { hudba: number; efekty: number; ticho: boolean }): void
}
