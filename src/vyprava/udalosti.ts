/**
 * Rozhodnutí na můstku. Každé má dva hlasy posádky proti sobě a volby se známou
 * cenou; `stopa` se může po několika skocích vrátit. Texty: vy.u.<id>.
 */
import { HODNOTY } from '../bitva/data'
import { LODE } from '../pomezi/data'
import { MAX_LODI, nahoda, pridejLod, uzel, zapis, ztrataNaskoku } from './pravidla'
import type { StavVypravy } from './typy'

export type Dustojnik = 'xo' | 'tactical' | 'engineer' | 'comms'
export interface Dopad { ruda?: number; palivo?: number; lide?: number; naskok?: number; /** poškození všech lodí v dílech */ trup?: number; archa?: number; lod?: [string, number]; stopa?: string }
export interface VolbaU { id: string; d: Dopad; /** kromě ceny ještě něco musí platit */ lze?: (s: StavVypravy) => boolean }
export interface Rozhodnuti { id: string; hlasy: [Dustojnik, Dustojnik]; kdyz?: (s: StavVypravy) => boolean; volby: VolbaU[] }
const od = (n: number) => (s: StavVypravy): boolean => uzel(s).sloupec >= n
const ma = (x: string) => (s: StavVypravy): boolean => s.stopy.includes(x)

export const ROZHODNUTI: Rozhodnuti[] = [
  { id: 'uprchlici', hlasy: ['comms', 'xo'], volby: [{ id: 'vzit', d: { lide: 14, ruda: -20, stopa: 'vdek' } }, { id: 'palivo', d: { palivo: -4, stopa: 'vdek' } }, { id: 'dal', d: {} }] },
  { id: 'vrak', hlasy: ['engineer', 'tactical'], volby: [{ id: 'opravit', d: { ruda: -35, lide: -LODE['cl-korzar'].lide, lod: ['cl-korzar', 0.6] }, lze: s => s.lode.length < MAX_LODI }, { id: 'rozebrat', d: { ruda: 45, naskok: -1 } }, { id: 'pohrbit', d: { lide: 3 } }] },
  { id: 'majak', hlasy: ['engineer', 'xo'], volby: [{ id: 'jadro', d: { palivo: 10, stopa: 'zlodeji' } }, { id: 'odpoved', d: { palivo: -2, stopa: 'hlas' } }, { id: 'nechat', d: {} }] },
  { id: 'smutek', hlasy: ['xo', 'comms'], kdyz: s => s.padli.length > 0, volby: [{ id: 'den', d: { naskok: -1, lide: 6 } }, { id: 'let', d: { lide: -5 } }] },
  { id: 'zbeh', hlasy: ['tactical', 'comms'], kdyz: od(2), volby: [{ id: 'azyl', d: { naskok: 1, stopa: 'zbeh' } }, { id: 'lod', d: { lide: -LODE['dd-cadiz'].lide, lod: ['dd-cadiz', 0.5] }, lze: s => s.lode.length < MAX_LODI }, { id: 'pryc', d: {} }] },
  { id: 'nakaza', hlasy: ['engineer', 'xo'], volby: [{ id: 'filtry', d: { ruda: -28 } }, { id: 'prstenec', d: { lide: -7 } }, { id: 'pomoc', d: { palivo: -4, naskok: -1, lide: 2 } }] },
  { id: 'zrcadlo', hlasy: ['comms', 'engineer'], kdyz: od(3), volby: [{ id: 'skrz', d: { trup: 2, naskok: 2 } }, { id: 'kolem', d: { palivo: -4 } }] },
  { id: 'obchodnik', hlasy: ['comms', 'tactical'], volby: [{ id: 'palivo', d: { ruda: -30, palivo: 9 } }, { id: 'ruda', d: { palivo: -4, ruda: 34 } }, { id: 'nic', d: {} }] },
  { id: 'dite', hlasy: ['xo', 'engineer'], volby: [{ id: 'oslava', d: { ruda: -12, lide: 5 } }, { id: 'jmeno', d: { lide: 3 }, lze: s => s.padli.length > 0 }, { id: 'sluzba', d: {} }] },
  { id: 'boure', hlasy: ['engineer', 'tactical'], kdyz: od(2), volby: [{ id: 'stin', d: { naskok: -1 } }, { id: 'skrz', d: { trup: 1, archa: -3 } }] },
  { id: 'mytne', hlasy: ['tactical', 'comms'], volby: [{ id: 'zaplatit', d: { ruda: -38 } }, { id: 'blaf', d: { stopa: 'blaf' }, lze: s => s.lode.length >= 4 }, { id: 'utek', d: { palivo: -5, naskok: -1 } }] },
  { id: 'zahrada', hlasy: ['engineer', 'comms'], kdyz: od(3), volby: [{ id: 'sklidit', d: { lide: 8, naskok: -1 } }, { id: 'zustat', d: { lide: -10, stopa: 'osada', ruda: 25 } }, { id: 'dal', d: {} }] },
  { id: 'havarie', hlasy: ['comms', 'tactical'], kdyz: s => s.lovec.stav === 'zije' && s.lovec.setkani > 0 && od(4)(s), volby: [{ id: 'pomoci', d: { ruda: -25, palivo: -3, stopa: 'dluh' } }, { id: 'lide', d: { lide: 12, naskok: -1, stopa: 'zajatec' } }, { id: 'nechat', d: { naskok: 2 } }] },
  // jen když se vzdá v bitvě
  { id: 'zajatec', hlasy: ['tactical', 'xo'], kdyz: () => false, volby: [{ id: 'pustit', d: { stopa: 'dluh' } }, { id: 'lod', d: { lide: -LODE['ca-burgos'].lide, lod: ['ca-burgos', 0.4], stopa: 'zajatec' }, lze: s => s.lode.length < MAX_LODI }, { id: 'srot', d: { ruda: 60, stopa: 'zajatec' } }] },
  { id: 'vdecni', hlasy: ['comms', 'xo'], kdyz: s => ma('vdek')(s) && od(4)(s), volby: [{ id: 'spojenci', d: { stopa: 'spojenci' } }, { id: 'zasoby', d: { ruda: 45, palivo: 6 } }] },
  { id: 'klic', hlasy: ['tactical', 'xo'], kdyz: s => ma('zbeh')(s) && od(5)(s), volby: [{ id: 'verit', d: { palivo: -3, stopa: 'klic' } }, { id: 'never', d: { naskok: 1 } }] },
  { id: 'majitele', hlasy: ['xo', 'engineer'], kdyz: s => ma('zlodeji')(s) && od(4)(s), volby: [{ id: 'vratit', d: { palivo: -8, lide: 4 } }, { id: 'ujet', d: { trup: 2 } }] },
  { id: 'ozvena', hlasy: ['comms', 'engineer'], kdyz: s => ma('hlas')(s) && od(4)(s), volby: [{ id: 'mapa', d: { naskok: 2 } }, { id: 'srdce', d: { archa: 10 } }] },
]
export const rozhodnuti = (id: string | null): Rozhodnuti | undefined => ROZHODNUTI.find(r => r.id === id)

export function losuj(s: StavVypravy): void {
  const z = ROZHODNUTI.filter(r => !s.bylo.includes(r.id) && (r.kdyz?.(s) ?? true) && r.volby.some(v => lzeVolba(s, v)))
  // co se vrací kvůli dřívější volbě, má přednost
  const vraci = z.filter(r => ['vdecni', 'klic', 'majitele', 'ozvena', 'havarie'].includes(r.id)), k = vraci.length ? vraci : z
  s.udalost = k.length ? k[Math.floor(nahoda(s) * k.length)].id : null
}
export function lzeVolba(s: StavVypravy, v: VolbaU): boolean {
  return (v.lze?.(s) ?? true) && s.ruda + (v.d.ruda ?? 0) >= 0 && s.palivo + (v.d.palivo ?? 0) >= 0 && s.lide + (v.d.lide ?? 0) >= 0
}
export function zvol(s: StavVypravy, id: string): boolean {
  const r = rozhodnuti(s.udalost), v = r?.volby.find(a => a.id === id)
  if (!r || !v || !lzeVolba(s, v)) return false
  const d = v.d
  s.ruda += d.ruda ?? 0; s.palivo += d.palivo ?? 0; s.lide += d.lide ?? 0
  s.archa = Math.max(1, Math.min(HODNOTY.kolebka.trupMax, s.archa + (d.archa ?? 0)))
  if (d.trup) for (const l of s.lode) l.trup = Math.max(1, l.trup - d.trup)
  if (d.lod) pridejLod(s, d.lod[0], { trup: Math.round(HODNOTY[d.lod[0]].trupMax * d.lod[1]) })
  if (d.stopa) s.stopy.push(d.stopa)
  if (d.stopa === 'dluh') s.lovec.stav = 'dluzi'
  else if (d.stopa === 'zajatec') s.lovec.stav = 'zajat'
  s.bylo.push(r.id)
  s.udalost = null
  zapis(s, `u.${r.id}.${v.id}.log`)
  if (d.naskok) { if (d.naskok > 0) s.naskok += d.naskok; else ztrataNaskoku(s, -d.naskok) }
  return true
}
