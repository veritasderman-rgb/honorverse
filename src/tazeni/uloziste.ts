/** Uložené tažení v prohlížeči. Nic odsud nesmí shodit hru: poškozený zápis se tváří, že neexistuje. */
import { TRIDY, VYLEPSENI, VYZBROJ } from '../jadro/data'
import { noveJmenoPadleho, prejmenujSvazy } from './jmena'
import type { StavTazeni, SvazTazeni } from './typy'

export const KLIC = 'velkoadmiral-tazeni-1'

type Sklad = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
/** V soukromém okně může už samotný přístup k localStorage vyhodit chybu. */
const sklad = (): Sklad | null => { try { return globalThis.localStorage ?? null } catch { return null } }

/** null = smazat */
export function uloz(s: StavTazeni | null): void {
  try {
    if (s) sklad()?.setItem(KLIC, JSON.stringify(s))
    else sklad()?.removeItem(KLIC)
  } catch { /* plno nebo soukromé okno */ }
}
export function smaz(): void { uloz(null) }
export function nacti(): StavTazeni | null {
  try {
    const t = sklad()?.getItem(KLIC)
    return t ? zkontroluj(JSON.parse(t)) : null
  } catch { return null }
}

type Obj = Record<string, unknown>
const obj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const cislo = (x: unknown, jinak: number) => (typeof x === 'number' && Number.isFinite(x) ? x : jinak)
const text = (x: unknown) => (typeof x === 'string' ? x : '')
const pole = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])

function svaz(x: unknown): SvazTazeni | null {
  if (!obj(x) || !text(x.id) || !Object.hasOwn(TRIDY, text(x.trida))) return null
  const lodi = Math.floor(cislo(x.lodi, 0))
  if (lodi <= 0) return null
  return {
    id: text(x.id), jmeno: text(x.jmeno) || text(x.id), trida: x.trida as SvazTazeni['trida'], lodi, maxLodi: Math.max(lodi, Math.floor(cislo(x.maxLodi, lodi))),
    velitel: text(x.velitel) || null, zkusenost: Math.max(0, Math.min(3, Math.floor(cislo(x.zkusenost, 0)))) as SvazTazeni['zkusenost'], praxe: Math.max(0, cislo(x.praxe, 0)),
    vylepseni: pole(x.vylepseni).filter((v): v is string => typeof v === 'string' && Object.hasOwn(VYLEPSENI, v)), vlajkova: x.vlajkova === true,
    ...(VYZBROJ[x.trida as SvazTazeni['trida']].some((v) => v.id === x.vyzbroj) && { vyzbroj: text(x.vyzbroj) }),
  }
}

/** Zkontroluje a doplní zápis. null = nedá se použít. Neznámé mise řeší řízení tažení. */
export function zkontroluj(zapis: unknown): StavTazeni | null {
  const x = prejmenujSvazy(zapis)
  if (!obj(x) || x.verze !== 1) return null
  const videne = new Set<string>()
  // dva svazy se stejným id by shodily začátek mise
  const flotila = pole(x.flotila).map(svaz).filter((s): s is SvazTazeni => !!s && !videne.has(s.id) && !!videne.add(s.id))
  if (!flotila.length && !text(x.konec)) return null
  const vlajka = Math.max(0, flotila.findIndex((s) => s.vlajkova))
  flotila.forEach((s, i) => { s.vlajkova = i === vlajka })
  const priznaky: StavTazeni['priznaky'] = {}
  if (obj(x.priznaky)) for (const [k, v] of Object.entries(x.priznaky)) if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) priznaky[k] = v
  return {
    verze: 1, seed: cislo(x.seed, 1),
    obtiznost: x.obtiznost === 'lehka' || x.obtiznost === 'tezka' ? x.obtiznost : 'stredni',
    osloveni: x.osloveni === 'Admirálko' ? 'Admirálko' : 'Admirále',
    dalsi: Math.max(0, Math.floor(cislo(x.dalsi, 0))), flotila,
    padli: pole(x.padli).filter(obj).map((p) => ({ jmeno: noveJmenoPadleho(text(p.jmeno)), velitel: text(p.velitel) || null, mise: text(p.mise) })),
    ocel: Math.max(0, cislo(x.ocel, 0)), moralka: cislo(x.moralka, 0), priznaky,
    historie: pole(x.historie).filter(obj).filter((h) => text(h.id)).map((h) => ({
      id: text(h.id), vyhra: h.vyhra === true, kol: cislo(h.kol, 0), ztraty: cislo(h.ztraty, 0), zniceno: cislo(h.zniceno, 0),
      vedlejsi: pole(h.vedlejsi).filter((v): v is string => typeof v === 'string'),
    })),
    konec: text(x.konec) || null,
    ...plavba(x.plavba),
  }
}
/** Rozbitá mapa se zahodí, přelet se pak nabídne znovu. */
function plavba(x: unknown): Pick<StavTazeni, 'plavba'> {
  if (!obj(x) || !text(x.mise)) return {}
  const m = x.system
  const system = obj(m) && m.verze === 1 && text(m.id) && Array.isArray(m.uskupeni) && Array.isArray(m.telesa) && obj(m.vnitrek) && obj(m.kontakty) ? (m as unknown as NonNullable<StavTazeni['plavba']>['system']) : null
  const zasoba = cislo(x.zasoba, -1)
  return { plavba: { mise: text(x.mise), system, ...(zasoba >= 0 && { zasoba: Math.min(1, zasoba) }), ...(x.prekvapeny === true && { prekvapeny: true }) } }
}
