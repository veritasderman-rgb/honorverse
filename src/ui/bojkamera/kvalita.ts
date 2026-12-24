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

/** kolik posledních snímků rozhoduje a kolik nejdelších z nich se nepočítá */
const OKNO = 10
const VYNECH = 2

export class Kvalita {
  private doby: number[] = []
  private vzorku = 0

  constructor(public stupen: number) {}

  /** doba posledního snímku → 'stejne' | 'zmena' (stupeň klesl) | 'vzdat' */
  zmer(ms: number): 'stejne' | 'zmena' | 'vzdat' {
    // první snímky po změně nepočítat: překládají se shadery, alokují textury
    if (++this.vzorku <= 2) return 'stejne'
    this.doby.push(ms)
    if (this.doby.length > OKNO) this.doby.shift()
    if (this.vzorku < 8) return 'stejne'
    // jednotlivé škubnutí (nahrání textury, okno na pozadí) není slabá grafika
    const bezne = [...this.doby].sort((a, b) => a - b).slice(0, -VYNECH)
    const prumer = bezne.reduce((a, b) => a + b, 0) / bezne.length
    if (prumer <= POMALU) return 'stejne'
    const posledni = this.stupen >= STUPNE.length - 1
    if (posledni) return prumer > NEUNOSNE ? 'vzdat' : 'stejne'
    // hodně pomalý snímek přeskočí stupeň rovnou, záběr je krátký
    this.stupen = Math.min(STUPNE.length - 1, this.stupen + (prumer > 2 * POMALU ? 2 : 1))
    this.vzorku = 0
    this.doby = []
    return 'zmena'
  }
}
