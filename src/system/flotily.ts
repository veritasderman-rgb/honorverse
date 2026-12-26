/** Skládá uskupení soupeře. Velikost se řídí tím, co hráč opravdu veze. */
import { LODI_VE_SVAZU } from '../jadro/data'
import type { Nahoda } from '../jadro/nahoda'
import type { Trida, Vec3 } from '../jadro/typy'
import { sila } from '../pribeh/pomoc'
import type { SvazTazeni } from '../tazeni/typy'
import { NABOJE, PALIVO } from './cisla'
import type { Uskupeni } from './typy'

export { sila }
export type Slozeni = 'lovci' | 'linie' | 'hlidka' | 'pevnost' | 'svetlo'
const SLOZENI: Record<Slozeni, [Trida, number][]> = {
  lovci: [['krizniky', 0.4], ['stihaci', 0.35], ['torpedovci', 0.25]],
  linie: [['krizniky', 0.4], ['bitevni', 0.35], ['fregaty', 0.25]],
  hlidka: [['fregaty', 0.5], ['krizniky', 0.5]],
  pevnost: [['bitevni', 0.5], ['fregaty', 0.25], ['torpedovci', 0.25]],
  svetlo: [['fregaty', 1]],
}
/** id ze SESTAVY */
export const SESTAVA_PRO: Record<Slozeni, string> = { lovci: 'klin', linie: 'stit', hlidka: 'schodiste', pevnost: 'kladivo', svetlo: 'stit' }
const JMENA: Record<'prstenec' | 'rada', Record<Trida, string[]>> = {
  prstenec: {
    krizniky: ['Retribution', 'Bondsman', 'Pledge', 'Claimant', 'Reckoning', 'Hammerfall'], stihaci: ['Levy', 'Deadline', 'Delivery', 'Demand'], torpedovci: ['Forfeit', 'Penalty', 'Collection', 'Shortfall'],
    fregaty: ['Tithe', 'Reserve', 'Guarantor', 'Bond'], bitevni: ['Old Debt', 'Foreclosure', 'Obligation', 'Vendetta'], transporty: ['Tenancy', 'Stores'],
  },
  rada: {
    krizniky: ['Ordinance', 'Clause', 'Resolution', 'Bylaw'], stihaci: ['Inspection', 'Patrol', 'Spot Check'], torpedovci: ['Exemption', 'Appeal', 'Injunction'],
    fregaty: ['Overseer', 'Annex', 'Mandate', 'Transcript'], bitevni: ['Good Order', 'Bureau', 'Registry'], transporty: ['Archive', 'Card Index'],
  },
}
const NEJMIN: Record<Trida, number> = { stihaci: 10, fregaty: 6, torpedovci: 5, krizniky: 5, bitevni: 2, transporty: 3 }

export function svazySoupere(id: string, slozeni: Slozeni, celkem: number, kdo: 'prstenec' | 'rada', zkusenost: 0 | 1 | 2 | 3, obsazena: Set<string>, r: Nahoda): SvazTazeni[] {
  const vyber = SLOZENI[slozeni].filter(([, d], i) => i === 0 || d * celkem > 0.14), suma = vyber.reduce((a, [, d]) => a + d, 0)
  const casti = vyber.flatMap(([t, d]): [Trida, number][] => { const x = (d / suma) * celkem; return x > 1.25 ? [[t, x / 2], [t, x / 2]] : [[t, x]] })
  return casti.map(([trida, d], i) => {
    const lodi = Math.max(NEJMIN[trida], Math.round(d * LODI_VE_SVAZU[trida])), jmena = JMENA[kdo][trida], od = Math.floor(r() * jmena.length)
    let jmeno = ''
    for (let k = 0; !jmeno; k++) { const j = jmena[(od + k) % jmena.length] + (k < jmena.length ? '' : ` ${'I'.repeat(1 + Math.floor(k / jmena.length))}`); if (!obsazena.has(j)) jmeno = j }
    obsazena.add(jmeno)
    return { id: `${id}-${i + 1}`, jmeno, trida, lodi, maxLodi: lodi, velitel: null, zkusenost, praxe: 0, vylepseni: [], vlajkova: false }
  })
}
export function noveUskupeni(o: Pick<Uskupeni, 'id' | 'strana' | 'jmeno' | 'svazy' | 'poloha'> & Partial<Uskupeni>): Uskupeni {
  return { rychlost: [0, 0, 0] as Vec3, palivo: PALIVO.max, maxPalivo: PALIVO.max, naboje: NABOJE.max, maxNaboje: NABOJE.max, sestava: 'stit', rozkaz: null, tise: false, rozhazene: 0, ...o }
}
