/** Trvalý postup hráče: odemyká se jen víc možností, nikdy větší čísla. */
import type { Obtiznost } from '../jadro/typy'
import { CENA_LODI } from '../tazeni/ekonomika'
import type { NovySvaz } from '../tazeni/typy'
import { zkontrolujLode } from './lode'
import { ODMENY_TEXTY } from './texty'
import type { Lod, Postup } from './typy'

export const MAX_PADLYCH = 60
/** Co potřebuje postup o výpravě vědět; StavVypravy to splňuje. */
export interface VypravaZaznam { vysledek: null | 'doma' | 'zniceni' | 'odrizli'; obtiznost: Obtiznost; stretu: number; porazeno?: number; pruletu?: number; lode?: Lod[] }
export interface Odmena { id: string; druh: 'flotila' | 'velitel' | 'veteran' | 'udalosti'; jmeno: string; zaCo: string; popis: string }
const PODMINKY: Record<string, { druh: Odmena['druh']; kdyz(v: VypravaZaznam, p: Postup): boolean }> = {
  veteran: { druh: 'veteran', kdyz: (v) => v.vysledek === 'doma' },
  lehka: { druh: 'flotila', kdyz: (v) => v.vysledek === 'doma' && v.stretu <= 2 },
  tezka: { druh: 'flotila', kdyz: (v) => (v.porazeno ?? 0) >= 3 },
  minova: { druh: 'flotila', kdyz: (v) => v.vysledek === 'doma' && v.obtiznost !== 'lehka' },
  tove: { druh: 'velitel', kdyz: (v) => (v.pruletu ?? 0) >= 4 },
  dorn: { druh: 'velitel', kdyz: (v) => v.vysledek === 'doma' && !!v.lode?.length && v.lode.every((l) => l.stav === 'slouzi') },
  hlasy: { druh: 'udalosti', kdyz: (_v, p) => p.vyprav >= 3 },
  dluhy: { druh: 'udalosti', kdyz: (v) => v.vysledek === 'doma' && v.obtiznost === 'tezka' },
}
/** Všechno, co jde odemknout, i s tím, za co. Jestli to hráč má, řekne postup.odemceno.includes(id). */
export const ODMENY: Odmena[] = Object.entries(PODMINKY).map(([id, { druh }]) => ({ id, druh, ...((ODMENY_TEXTY as Record<string, { jmeno: string; zaCo: string; popis: string }>)[id] ?? { jmeno: id, zaCo: '', popis: '' }) }))
/** Velitelé k odemčení a třída, které velí. */
export const VELITELE_NAVIC: Record<string, NovySvaz['trida']> = { tove: 'stihaci', dorn: 'fregaty' }

export const novyPostup = (): Postup => ({ verze: 1, odemceno: [], navratu: 0, vyprav: 0, padle: [], veteran: null })
/** Lodě, které se vrátily domů a smějí příště letět znovu; nejzasloužilejší první. */
export const kandidatiVeterana = (v: VypravaZaznam): Lod[] => (v.vysledek === 'doma' ? (v.lode ?? []).filter((l) => l.stav === 'slouzi' && l.bitev > 0).sort((a, b) => b.znicila - a.znicila || b.bitev - a.bitev || (a.id < b.id ? -1 : 1)) : [])

/** Zapíše dokončenou výpravu. `veteran` = id lodi, kterou si hráč vybral, jinak nejzasloužilejší; bez návratu zůstává dosavadní. */
export function zapisVypravu(postup: Postup, v: VypravaZaznam, o: { datum: string; veteran?: string }): { postup: Postup; odemceno: string[] } {
  if (!v.vysledek) return { postup, odemceno: [] }
  const doma = v.vysledek === 'doma', k = kandidatiVeterana(v)
  const p: Postup = {
    ...postup, vyprav: postup.vyprav + 1, navratu: postup.navratu + Number(doma), veteran: k.find((l) => l.id === o.veteran) ?? k[0] ?? postup.veteran,
    padle: [...(v.lode ?? []).filter((l) => l.stav === 'padla').map((l) => ({ jmeno: l.jmeno, trida: l.trida, kapitan: l.kapitan, veta: l.konec?.veta ?? '', datum: o.datum })).reverse(), ...postup.padle].slice(0, MAX_PADLYCH),
  }
  const odemceno = Object.keys(PODMINKY).filter((id) => !p.odemceno.includes(id) && PODMINKY[id].kdyz(v, p))
  return { postup: { ...p, odemceno: [...p.odemceno, ...odemceno] }, odemceno }
}

/** Jiná výchozí flotila stejné hodnoty: jeden svaz se vymění za jinou třídu. Vlajkový svaz a transporty zůstávají. */
export function upravFlotilu(flotila: NovySvaz[], druh: string): NovySvaz[] {
  const p = ({ lehka: [['bitevni', 'torpedovci'], 'stihaci'], tezka: [['stihaci', 'fregaty', 'torpedovci'], 'bitevni'], minova: [['stihaci', 'bitevni', 'fregaty'], 'torpedovci'] } as Record<string, [NovySvaz['trida'][], NovySvaz['trida']]>)[druh]
  const kde = p?.[0].map((t) => flotila.findIndex((s, i) => i > 0 && s.trida === t)).find((i) => i >= 0)
  if (!p || kde === undefined) return flotila
  return flotila.map((s, i) => (i === kde ? { ...s, trida: p[1], lodi: Math.max(2, Math.round((s.lodi * CENA_LODI[s.trida]) / CENA_LODI[p[1]])) } : s))
}

export function zkontrolujPostup(x: unknown): Postup {
  const p = x as Partial<Postup> | null, cislo = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0))
  if (typeof p !== 'object' || !p || p.verze !== 1) return novyPostup()
  return {
    verze: 1, navratu: cislo(p.navratu), vyprav: cislo(p.vyprav), odemceno: Array.isArray(p.odemceno) ? [...new Set(p.odemceno.filter((id) => Object.hasOwn(PODMINKY, id)))] : [],
    padle: Array.isArray(p.padle) ? p.padle.filter((l) => l && typeof l.jmeno === 'string').slice(0, MAX_PADLYCH) : [], veteran: (p.veteran && zkontrolujLode([p.veteran])?.[0]) || null,
  }
}
