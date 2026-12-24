/**
 * Čím se dvě stejné lodě liší: moduly (kupují se v loděnici) a kapitán, který
 * se učí a sám ví, co umí. Kapitánské schopnosti mění pravidla, ne čísla.
 */
import type { BLod, Perk } from '../bitva/typy'
import { uroven } from './pravidla'
import type { Kapitan, Lod, Modul, StavPomezi } from './typy'

export const MODULY: Record<Modul, number> = { sachty: 45, protirakety: 35, stity: 45, laser: 35, pohon: 40, senzory: 20, plosiny: 25, dilna: 25, vysadek: 30 }
export const MISTA_MODULU: Record<string, number> = {
  'dd-vichr': 1, 'cl-sokol': 2, 'ca-bastion': 2, 'bc-praporec': 3, 'dn-vladar': 3, 'dd-cadiz': 1, 'cl-sevilla': 2, 'ca-burgos': 2, 'bc-aragon': 3, 'dn-ural': 3, 'dd-korzar': 1, 'cl-korzar': 2,
}
/** co modul udělá s čísly lodi */
export function pouzijModuly(l: BLod, m: readonly Modul[]): void {
  for (const x of m) {
    if (x === 'sachty') l.salva = Math.round(l.salva * 1.25) + (l.salva < 6 ? 1 : 0)
    else if (x === 'protirakety') l.po += 2
    else if (x === 'stity') l.stit += 1
    else if (x === 'laser') l.energie = Math.round(l.energie * 1.6)
    else if (x === 'pohon') l.pohyb += 1
    else if (x === 'senzory') l.senzory += 4
    else if (x === 'plosiny') l.plosiny += 1
    else if (x === 'dilna') l.opravy += 1
    else l.vysadek = true
  }
}
/** osazení a výměna modulu: jen ve vlastní soustavě s loděnicí */
export function osadModul(s: StavPomezi, id: number, m: Modul): string | null {
  const l = s.lode.find(a => a.id === id), f = s.frakce.find(a => a.strana === 'hrac')!
  if (!l || l.strana !== 'hrac') return 'lod'
  if (s.soustavy[l.kde].vlastnik !== 'hrac' || !uroven(s.soustavy[l.kde], 'lodenice')) return 'dok2'
  const je = l.moduly ?? []
  if (je.includes(m)) { l.moduly = je.filter(a => a !== m); return null }
  if (je.length >= MISTA_MODULU[l.trida]) return 'mistoLod'
  if (f.ruda < MODULY[m]) return 'ruda'
  f.ruda -= MODULY[m]
  l.moduly = [...je, m]
  return null
}

export const PERKY: Perk[] = ['otacka', 'kolibka', 'dravec', 'strelec', 'hlidka', 'mechanik']
const JMENA = ['Adamec', 'Benešová', 'Čermák', 'Dostál', 'Ehrlichová', 'Farkaš', 'Hrubá', 'Janda', 'Kalina', 'Lišková', 'Marek', 'Nohavica', 'Ondrová', 'Pešek', 'Rybářová', 'Skála', 'Tichá', 'Urban', 'Vlčková', 'Zeman', 'Bartoš', 'Kubová', 'Moravec', 'Součková']
/** za kolik bitev přijde další schopnost */
export const POVYSENI = [1, 3, 6]
export function novyKapitan(s: StavPomezi, nahoda: () => number): Kapitan {
  const maji = new Set([...s.lode.map(l => l.kapitan?.jmeno), ...(s.volni ?? []).map(k => k.jmeno)]), volna = JMENA.filter(j => !maji.has(j))
  const z = volna.length ? volna : JMENA
  return { jmeno: z[Math.floor(nahoda() * z.length)], perky: [], bitvy: 0 }
}
/** loď, jejíž kapitán čeká na povýšení, a dvě schopnosti na výběr (vždy stejné) */
export function cekaPovyseni(s: StavPomezi): { lod: Lod; nabidka: Perk[] } | null {
  for (const l of s.lode) {
    const k = l.kapitan
    if (l.strana !== 'hrac' || !k || k.perky.length >= POVYSENI.length || k.bitvy < POVYSENI[k.perky.length]) continue
    const z = PERKY.filter(p => !k.perky.includes(p)), i = (s.seed + l.id * 7 + k.perky.length * 13) % z.length
    return { lod: l, nabidka: [z[i], z[(i + 1 + (l.id % (z.length - 1))) % z.length]] }
  }
  return null
}
export function povys(s: StavPomezi, id: number, p: Perk): boolean {
  const c = cekaPovyseni(s)
  if (!c || c.lod.id !== id || !c.nabidka.includes(p)) return false
  c.lod.kapitan!.perky.push(p)
  return true
}
