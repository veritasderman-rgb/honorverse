/**
 * Výběr denních bitev. Náhodné složení dávalo ve dvou dnech z pěti bitvu, kterou
 * nevyhrál žádný bojový plán, a jindy takovou, kterou vyhrály všechny. Skript
 * `scripts/denni-vyber.mts` proto pro každý den zkouší další složení, dokud bitvu
 * nevyhraje jen část plánů, a střídá, který z nich je nejlepší.
 * Dva znaky na den: pokus (základ 36) a počet vítězných plánů.
 */
export const VYBER_OD = '2026-12-26'
export const VYBER = '0252120242322172020152414231010221020272228181615262422201321212115211211261020162620242020102311162022121c25242210112129252415212620211b222514252322202a222524222022122111202710232'

const DEN = 86_400_000
export function vyberDne(datum: string, od = VYBER_OD, tab: string = VYBER): { pokus: number; planu: number } | null {
  const i = Math.round((Date.parse(datum) - Date.parse(od)) / DEN) * 2
  if (!(i >= 0) || i + 2 > tab.length) return null
  return { pokus: parseInt(tab[i], 36), planu: Number(tab[i + 1]) }
}
