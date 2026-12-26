/** Přísné ověření všeho, co přijde zvenku. Neznámé pole, cizí svaz nebo nesmyslné číslo = chyba 400; dál jde jen nově složený objekt. */
import { FORMACE, MISTA, VELIKOSTI, VYZBROJ, ZASAHY } from '../jadro/data'
import type { Rozestaveni } from '../jadro/rozestaveni'
import { SESTAVY } from '../jadro/sestavy'
import type { Formace, Hladina, Misto, Postoj, Rozkaz, StavBitvy, Vec3, Velikost, Zasah } from '../jadro/typy'
import { LHUTY, VETY, type Lhuta, type NastaveniSouboje, type Odevzdane } from './typy'

export class Chyba extends Error {
  constructor(readonly stav: number, readonly kod: string, text: string) { super(text) }
}
const spatne = (co: string): never => { throw new Chyba(400, 'vstup', `Neplatný údaj: ${co}.`) }
type Zaznam = Record<string, unknown>

/** Obyčejný objekt jen s povolenými klíči. */
export function objekt(x: unknown, co: string, povinne: string[], volitelne: string[] = []): Zaznam {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return spatne(co)
  for (const k of Object.keys(x)) if (!povinne.includes(k) && !volitelne.includes(k)) spatne(co)
  for (const k of povinne) if (!Object.hasOwn(x, k)) spatne(`${co}, chybí ${k}`)
  return x as Zaznam
}
const zRady = <T extends string | number>(x: unknown, rada: readonly T[], co: string): T => (rada.includes(x as T) ? x as T : spatne(co))
const klic = <T extends string>(x: unknown, o: Record<T, unknown>, co: string): T => (typeof x === 'string' && Object.hasOwn(o, x) ? x as T : spatne(co))
/** Bojiště má ±880, víc než dvojnásobek už není překlep. NaN a nekonečno v JSON přijdou jako null. */
const cislo = (x: unknown, mez: number, co: string): number => (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= mez ? x : spatne(co))
const hladina = (x: unknown) => zRady(x, [-1, 0, 1] as const, 'hladina') as Hladina
const anoNe = (x: unknown, co: string): boolean => (typeof x === 'boolean' ? x : spatne(co))
function pole(x: unknown, nejvys: number, co: string): unknown[] { return Array.isArray(x) && x.length <= nejvys ? x : spatne(co) }

export const jeId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9]{10,16}$/.test(x)
export const id = (x: unknown): string => (jeId(x) ? x : spatne('souboj'))
export function jmeno(x: unknown): string {
  if (typeof x !== 'string' || x.length > 80) return spatne('jméno')
  const j = x.normalize('NFC').trim().replace(/ +/g, ' '), n = [...j].length
  if (n < 2 || n > 20) throw new Chyba(400, 'jmeno', 'Jméno musí mít 2 až 20 znaků.')
  if (!/^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(j) || !/[\p{L}\p{N}]/u.test(j)) throw new Chyba(400, 'jmeno', 'Ve jméně smí být jen písmena, číslice, mezera, tečka, pomlčka a apostrof.')
  return j
}
export function nastaveni(x: unknown): NastaveniSouboje {
  const o = objekt(x, 'nastavení', ['velikost', 'misto', 'lhuta'])
  return { velikost: klic<Velikost>(o.velikost, VELIKOSTI, 'velikost'), misto: klic<Misto>(o.misto, MISTA, 'místo'), lhuta: zRady<Lhuta>(o.lhuta, LHUTY, 'lhůta') }
}
export const kolo = (x: unknown): number => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 99 ? x : spatne('kolo'))

export const veta = (x: unknown): number => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < VETY.length ? x : spatne('věta'))

/** Vlastní sestavy hráče jsou jen v jeho prohlížeči a bonus nemají, na serveru z nich zůstane id. */
const sestava = (x: unknown) => (typeof x === 'string' && (Object.hasOwn(SESTAVY, x) || /^vlastni-[1-9]$/.test(x)) ? x : spatne('sestava'))

/** `stav` = stav očima hráče: vlastní svazy mají stranu 'hrac'. */
export function presuny(x: unknown, stav: StavBitvy): Rozestaveni[] {
  const videne = new Set<string>()
  return pole(x, 40, 'rozestavení').map((y) => {
    const o = objekt(y, 'přesun', ['svaz', 'x', 'z', 'hladina'], ['formace', 'vyzbroj', 'celo']), s = stav.svazy.find((v) => v.id === o.svaz && v.strana === 'hrac') ?? spatne('svaz')
    if (videne.has(s.id)) spatne('svaz je dvakrát'); videne.add(s.id)
    const p: Rozestaveni = { svaz: s.id, x: cislo(o.x, 2000, 'místo svazu'), z: cislo(o.z, 2000, 'místo svazu'), hladina: hladina(o.hladina) }
    if (o.formace !== undefined) p.formace = klic<Formace>(o.formace, FORMACE, 'formace')
    if (o.vyzbroj !== undefined) p.vyzbroj = zRady(o.vyzbroj as string, VYZBROJ[s.trida].map((v) => v.id), 'výzbroj')
    if (o.celo !== undefined) {
      const c = pole(o.celo, 3, 'natočení').map((v) => cislo(v, 1.01, 'natočení')), l = Math.hypot(...c)
      if (c.length !== 3 || l < 0.5) spatne('natočení')
      p.celo = c.map((v) => v / l || 0) as Vec3
    }
    return p
  })
}
const POSTOJE: Postoj[] = ['utok', 'drzet', 'kryt', 'ustup']
export function rozkazy(x: unknown, stav: StavBitvy): Rozkaz[] {
  const videne = new Set<string>(), ma = (i: unknown, strana: string) => stav.svazy.some((s) => s.id === i && s.strana === strana)
  return pole(x, 40, 'rozkazy').map((y) => {
    const o = objekt(y, 'rozkaz', ['svaz', 'kam', 'formace', 'postoj', 'cil', 'kryje', 'zasah'], ['miny', 'kousek'])
    if (!ma(o.svaz, 'hrac')) spatne('svaz')
    if (videne.has(o.svaz as string)) spatne('svaz je dvakrát'); videne.add(o.svaz as string)
    if (o.cil !== null && !ma(o.cil, 'souper') && !stav.stanice.sekce.some((s) => s.id === o.cil)) spatne('cíl')
    if (o.kryje !== null && !ma(o.kryje, 'hrac')) spatne('koho krýt')
    const kam = o.kam === null ? null : objekt(o.kam, 'kam letět', ['x', 'z', 'hladina'])
    const r: Rozkaz = {
      svaz: o.svaz as string, kam: kam && { x: cislo(kam.x, 2000, 'kam letět'), z: cislo(kam.z, 2000, 'kam letět'), hladina: hladina(kam.hladina) },
      formace: klic<Formace>(o.formace, FORMACE, 'formace'), postoj: zRady(o.postoj, POSTOJE, 'postoj'), cil: o.cil as string | null, kryje: o.kryje as string | null,
      zasah: o.zasah === null ? null : klic<Zasah>(o.zasah, ZASAHY, 'zásah'),
    }
    if (o.miny !== undefined) r.miny = anoNe(o.miny, 'miny')
    if (o.kousek !== undefined) r.kousek = anoNe(o.kousek, 'kousek')
    return r
  })
}
/** Obsah odevzdání: na kolo 0 přesuny, jinak rozkazy. `stav` = pohled hráče. */
export function odevzdane(o: Zaznam, k: number, stav: StavBitvy): Odevzdane {
  if ((k === 0) !== (o.presuny !== undefined) || (k === 0) === (o.rozkazy !== undefined)) spatne(k ? 'rozkazy' : 'rozestavení')
  return { ...(k ? { rozkazy: rozkazy(o.rozkazy, stav) } : { presuny: presuny(o.presuny, stav) }), ...(o.sestava === undefined ? {} : { sestava: sestava(o.sestava) }) }
}
