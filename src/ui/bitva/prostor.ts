/** Deska v prostoru: převod polí na souřadnice. Čistý modul, sdílí ho 3D i 2D vrstva. */
import { plocha } from '../../bitva/hex'
import type { Bod as Pole } from '../../bitva/typy'
import type { Bod } from '../mapa/kamera'

export const ROZTEC = 27
/** výška jedné hladiny */
export const PATRO = 17
/** kde za pravým okrajem stojí otevřená brána */
export const BRANA_X = ROZTEC * 6 + 95
export const svet = (b: Pole): Bod => { const p = plocha(b); return [p.x * ROZTEC, b.l * PATRO, p.y * ROZTEC] }
/** natočení modelu (příď +X) do směru pole */
export const SMER_Y = (s: number): number => -s * Math.PI / 3
/** rohy pole pro obrys; `k` = velikost */
export const rohy = (b: Pole, k = 0.94): Bod[] => {
  const [x, y, z] = svet(b), r = ROZTEC / Math.sqrt(3) * k
  return Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r] as const })
}
