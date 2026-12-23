/**
 * Bojová kamera — kvalita podle změřené doby snímku. ČISTÝ modul.
 * Nejdřív se ubírá rozlišení, pak záře, až nakonec se záběr vzdá.
 */
export interface Stupen { rozliseni: number; zare: boolean }

export const STUPNE: readonly Stupen[] = [
  { rozliseni: 1.75, zare: true },
  { rozliseni: 1.25, zare: true },
  { rozliseni: 1, zare: true },
  { rozliseni: 0.8, zare: false },
  { rozliseni: 0.6, zare: false },
]

/** snímek delší než tohle = ubrat (ms) */
const POMALU = 26
/** ani nejnižší stupeň nestačí → záběr končí a v této hře se už nespustí (ms) */
export const NEUNOSNE = 70

export class Kvalita {
  private prumer = 0
  private vzorku = 0

  constructor(public stupen: number) {}

  /** doba posledního snímku → 'stejne' | 'zmena' (stupeň klesl) | 'vzdat' */
  zmer(ms: number): 'stejne' | 'zmena' | 'vzdat' {
    // první snímky po změně nepočítat: překládají se shadery, alokují textury
    if (++this.vzorku <= 2) return 'stejne'
    this.prumer = this.prumer === 0 ? ms : this.prumer * 0.8 + ms * 0.2
    if (this.vzorku < 8 || this.prumer <= POMALU) return 'stejne'
    const posledni = this.stupen >= STUPNE.length - 1
    if (posledni) return this.prumer > NEUNOSNE ? 'vzdat' : 'stejne'
    // hodně pomalý snímek přeskočí stupeň rovnou, záběr je krátký
    this.stupen = Math.min(STUPNE.length - 1, this.stupen + (this.prumer > 2 * POMALU ? 2 : 1))
    this.vzorku = 0
    this.prumer = 0
    return 'zmena'
  }
}
