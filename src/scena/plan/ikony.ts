/** Ikony tříd, formací a kousků pro štítky. */
import type { Formace, Kousek, Trida } from '../../jadro/typy'
import { KOUSEK_BARVA, KOUSEK_IKONA } from '../znaky'

export const IK_TRIDY: Record<Trida, string> = {
  stihaci: 'M7 3l3 6-3-1.6L4 9zM17 3l3 6-3-1.6L14 9zM12 12l3.6 8-3.6-2-3.6 2z',
  fregaty: 'M12 2l4 9v9l-4-2.5L8 20v-9z',
  torpedovci: 'M9 3h6v12l-3 3-3-3zM4 8h2v10H4zM18 8h2v10h-2zM11 20h2v3h-2z',
  krizniky: 'M12 1l3 6v5l4 3v5h-4l-1 3h-4l-1-3H5v-5l4-3V7z',
  bitevni: 'M9 2h6l1 5 5 4v9l-4 2H7l-4-2v-9l5-4z',
  transporty: 'M7 4h10v4H7zM5 9h14v5H5zM7 15h10v5H7z',
}
const tecky = (b: number[][]) => b.map(([x, y]) => `M${x - 2} ${y}a2 2 0 104 0a2 2 0 10-4 0`).join('')
export const IK_FORMACE: Record<Formace, string> = {
  stena: tecky([[3, 9], [9, 9], [15, 9], [21, 9], [3, 15], [9, 15], [15, 15], [21, 15]]),
  kuzel: tecky([[12, 4], [9, 10], [15, 10], [6, 16], [12, 16], [18, 16], [3, 21], [21, 21]]),
  koule: tecky([[12, 3], [18.4, 5.6], [21, 12], [18.4, 18.4], [12, 21], [5.6, 18.4], [3, 12], [5.6, 5.6], [12, 12]]),
  rozptyl: tecky([[4, 4], [17, 3], [11, 9], [21, 12], [3, 14], [14, 16], [7, 21], [20, 21]]),
}
export const svg = (d: string, t = '') => `<svg class="${t}" viewBox="0 0 24 24"><path d="${d}"/></svg>`
export const cisty = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
/** Znak velitele: plný = kousek má v záloze, obrys = už ho použil, zářící = použije ho v tomto kole. */
export const znakKousku = (k: Kousek, pouzit: boolean, ted: boolean) => `<svg class="kou${pouzit ? ' pry' : ''}${ted ? ' ted' : ''}" viewBox="0 0 24 24" style="--k:#${KOUSEK_BARVA[k].toString(16).padStart(6, '0')}"><path d="${KOUSEK_IKONA[k]}"/></svg>`
