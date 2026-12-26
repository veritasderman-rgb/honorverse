/** Zbraně očima plánovače: dostřely, účinnost a hrubý odhad ran. Rychlé, volá se tisíckrát za plán. */
import { DELKA_KOLA, DOKOLA, FORMACE, HLADINY_DATA, PALBA, TEMPO, TRIDY, UCINNOST_ZBRANI, VYZBROJ } from '../jadro/data'
import { smerVOsach } from '../jadro/geometrie'
import type { Hladina, Smer, Svaz, Trida, Zbran } from '../jadro/typy'

export interface W { zbran: Exclude<Zbran, 'miny'>; /** síla lodi za sekundu */ sila: number; dosah: number; vyska: boolean; dokola: boolean; blizko: number; nejmin: number; ucinnost: Record<Trida, number>; plno: number | null }
const MEZI = new Map<string, W[]>()
export function zbraneSvazu(s: Pick<Svaz, 'trida' | 'vyzbroj'>): W[] {
  const klic = s.trida + '/' + (s.vyzbroj ?? '')
  let v = MEZI.get(klic)
  if (!v) {
    const d = TRIDY[s.trida]
    v = (VYZBROJ[s.trida].find((x) => x.id === s.vyzbroj) ?? VYZBROJ[s.trida][0]).zbrane.flatMap((z): W[] => z.zbran === 'miny' || !d.sila ? [] : [{
      zbran: z.zbran, sila: d.sila * z.sila, dosah: d.dosah * z.dosah, vyska: z.zbran === 'paprsek' || z.zbran === 'tezke', dokola: !!z.dokola, blizko: PALBA[z.zbran].blizko, nejmin: PALBA[z.zbran].nejmin,
      ucinnost: UCINNOST_ZBRANI[z.zbran], plno: z.zasoba ?? null,
    }])
    MEZI.set(klic, v)
  }
  return v
}
type SeZasobou = Pick<Svaz, 'trida' | 'vyzbroj' | 'zasoba'>
export const salv = (s: SeZasobou, w: W) => (w.plno === null ? Infinity : s.zasoba?.[w.zbran] ?? w.plno)
/** Dostřel hlavní zbraně, pro kterou má svaz ještě munici. Na tuhle dálku chce být. */
export function dosah(s: SeZasobou): number {
  const v = zbraneSvazu(s)
  for (const w of v) if (salv(s, w) > 0) return w.dosah
  return v.length ? 150 : 0
}
/** Kam až svaz vůbec dostřelí. */
export const nejdal = (s: SeZasobou) => zbraneSvazu(s).reduce((a, w) => (salv(s, w) > 0 ? Math.max(a, w.dosah) : a), 0)
/** Účinnost celé výzbroje na třídu cíle (dřívější tabulka tříd). Torpéda pálí jednou za kolo, proto se ředí. */
export function ucinnost(s: SeZasobou, c: Trida): number {
  let v = 0
  for (const w of zbraneSvazu(s)) if (salv(s, w) > 0) v += w.sila / TRIDY[s.trida].sila * w.ucinnost[c]
  return v
}
const SMERY: Smer[] = ['celo', 'bok', 'zad', 'shora', 'zdola']
const NEJSLABSI = Object.fromEntries(Object.entries(FORMACE).map(([k, f]) => [k, Math.max(...SMERY.map((s) => f.dostava[s]))])) as Record<Svaz['formace'], number>

/** Kolik trupu by svaz a za kolo ubral svazu b z místa, kde teď stojí. `na` = kolik lodí pálí. */
export function tlak(a: Svaz, na: number, b: Svaz): number {
  const dx = b.poloha[0] - a.poloha[0], dy = b.poloha[1] - a.poloha[1], dz = b.poloha[2] - a.poloha[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), dolet = TRIDY[a.trida].let * 0.8
  let smer: Smer | null = null, dostava = 0, v = 0
  for (const w of zbraneSvazu(a)) {
    if (salv(a, w) <= 0) continue
    const dos = w.dosah * (w.vyska ? HLADINY_DATA[a.hladina].dostrel : 1) * HLADINY_DATA[b.hladina as Hladina].naMe
    if (d > dos + dolet) continue
    if (!smer) { smer = smerVOsach(a.celo[0], a.celo[1], a.celo[2], dx, dy, dz); dostava = FORMACE[b.formace].dostava[smerVOsach(b.celo[0], b.celo[1], b.celo[2], -dx, -dy, -dz)] }
    const q = d / dos, dal = q > 1 ? w.nejmin * (1 - (d - dos) / dolet) : q <= w.blizko ? 1 : 1 - (1 - w.nejmin) * (q - w.blizko) / (1 - w.blizko)
    if (w.zbran === 'torpedo') { v += w.sila * PALBA.torpedo.doba * w.ucinnost[b.trida] * dal * 0.55 * NEJSLABSI[b.formace]; continue }
    // svaz se za kolo dotočí, takže se jeho čelo počítá jen zpola; děla mimo výseč nejdřív musí otočit celou loď
    const f = FORMACE[a.formace].palba, palba = w.zbran === 'tezke' ? f.celo * (smer === 'celo' ? 1 : smer === 'zad' ? 0.35 : 0.6) : 0.5 * Math.max(f[smer], w.dokola ? f.celo * DOKOLA : 0) + 0.5 * f.celo
    v += w.sila * DELKA_KOLA * w.ucinnost[b.trida] * dal * palba * dostava
  }
  return v * na * TEMPO
}
