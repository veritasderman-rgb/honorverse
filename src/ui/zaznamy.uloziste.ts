/** Záznamy hráče v prohlížeči: medaile, nejlepší výsledky, denní bitvy, konce tažení. Nic odsud nesmí shodit hru. */
import { bodyBitvy, datumPraha, predchoziDen, prubeh } from '../hra/denni'
import type { Hra, HraStav } from '../hra/hra'
import { prirustek, vyhodnotBitvu, vyhodnotTazeni, type OBitve, type Postup } from '../hra/medaile'
import type { Obtiznost, Velikost } from '../jadro/typy'
import type { StavTazeni } from '../tazeni/typy'
import { rizeni } from './data'

export const KLIC = 'velkoadmiral-zaznamy'

export interface DenniZaznam { stav: 'rozehrana' | 'hotova'; body: number; vitez: 'hrac' | 'souper' | 'nikdo'; kol: number; prubeh: string }
export interface Nejlepsi { body: number; kol: number; datum: string }
export interface Zaznamy {
  verze: 1
  bitvy: number; vyhry: number; zniceno: number; torpeda: number; denniVyhry: number; nejSerie: number
  nej: Partial<Record<`${Velikost}|${Obtiznost}`, Nejlepsi>>
  denni: Record<string, DenniZaznam>
  medaile: Record<string, string>
  konce: Record<string, string>
}
export const prazdne = (): Zaznamy => ({ verze: 1, bitvy: 0, vyhry: 0, zniceno: 0, torpeda: 0, denniVyhry: 0, nejSerie: 0, nej: {}, denni: {}, medaile: {}, konce: {} })

type Obj = Record<string, unknown>
const obj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const cislo = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0)
const text = (x: unknown) => (typeof x === 'string' ? x : '')
const mapa = <T>(x: unknown, f: (v: unknown) => T | null): Record<string, T> => {
  const ven: Record<string, T> = {}
  if (obj(x)) for (const [k, v] of Object.entries(x)) { const y = f(v); if (y !== null) ven[k] = y }
  return ven
}

export function zkontroluj(x: unknown): Zaznamy {
  if (!obj(x) || x.verze !== 1) return prazdne()
  return {
    verze: 1, bitvy: cislo(x.bitvy), vyhry: cislo(x.vyhry), zniceno: cislo(x.zniceno), torpeda: cislo(x.torpeda), denniVyhry: cislo(x.denniVyhry), nejSerie: cislo(x.nejSerie),
    nej: mapa(x.nej, (v) => (obj(v) ? { body: cislo(v.body), kol: cislo(v.kol), datum: text(v.datum) } : null)),
    denni: mapa(x.denni, (v) => (obj(v) ? {
      stav: v.stav === 'hotova' ? 'hotova' : 'rozehrana', body: cislo(v.body),
      vitez: v.vitez === 'hrac' || v.vitez === 'souper' ? v.vitez : 'nikdo', kol: cislo(v.kol), prubeh: text(v.prubeh),
    } : null)),
    medaile: mapa(x.medaile, (v) => text(v) || null),
    konce: mapa(x.konce, (v) => text(v) || null),
  }
}

/** Kopie v paměti pro soukromé okno, kde zápis selže. */
let pamet: string | null = null
export function nacti(): Zaznamy {
  let t = pamet
  if (t === null) try { t = globalThis.localStorage?.getItem(KLIC) ?? null } catch { /* zakázané úložiště */ }
  try { return t ? zkontroluj(JSON.parse(t)) : prazdne() } catch { return prazdne() }
}
function uloz(z: Zaznamy) {
  // denních záznamů stačí rok a kus
  const dny = Object.keys(z.denni).sort()
  for (const d of dny.slice(0, Math.max(0, dny.length - 400))) delete z.denni[d]
  const t = JSON.stringify(z)
  try { globalThis.localStorage!.setItem(KLIC, t); pamet = null } catch { pamet = t /* plno nebo soukromé okno */ }
}

/** Počet po sobě jdoucích dní s dohranou denní bitvou, končící dnes nebo včera. */
export function serie(z: Zaznamy, dnes = datumPraha()): number {
  const je = (d: string) => z.denni[d]?.stav === 'hotova'
  let d = je(dnes) ? dnes : predchoziDen(dnes), n = 0
  while (je(d)) { n++; d = predchoziDen(d) }
  return n
}
export const postup = (z: Zaznamy, dnes?: string): Postup => ({ bitvy: z.bitvy, zniceno: z.zniceno, torpeda: z.torpeda, denniVyhry: z.denniVyhry, serie: Math.max(z.nejSerie, serie(z, dnes)) })

/** První odehrané kolo denní bitvy spotřebuje dnešní pokus. Vrací true, když je tahle bitva ta započtená. */
export function zahajDenni(datum: string): boolean {
  const z = nacti()
  if (z.denni[datum]) return false
  z.denni[datum] = { stav: 'rozehrana', body: 0, vitez: 'nikdo', kol: 0, prubeh: '' }
  uloz(z)
  return true
}

function udel(z: Zaznamy, ids: string[], dnes: string): string[] {
  const nove = ids.filter((id) => !z.medaile[id])
  for (const id of nove) z.medaile[id] = dnes
  return nove
}

export interface Vysledek { body: number; medaile: string[]; rekord: boolean; oficialni: boolean }

export function zapisBitvu(o: OBitve, druh: 'rychla' | 'denni' | 'mise', denni: { datum: string; oficialni: boolean } | null, dnes = datumPraha()): Vysledek {
  const z = nacti(), b = o.bitva, k = b.konec!
  const body = bodyBitvy(b).celkem
  let rekord = false
  // vzdaná bitva bez jediného kola se do součtů nepočítá
  if (o.historie.length) {
    z.bitvy++
    if (k.vitez === 'hrac') z.vyhry++
    const p = prirustek(o)
    z.zniceno += p.zniceno; z.torpeda += p.torpeda
  }
  if (druh === 'rychla' && body > 0) {
    const klic = `${b.velikost}|${b.obtiznost}` as const
    if (body > (z.nej[klic]?.body ?? 0)) { rekord = !!z.nej[klic]; z.nej[klic] = { body, kol: b.kolo, datum: dnes } }
  }
  if (druh === 'denni' && denni?.oficialni) {
    z.denni[denni.datum] = { stav: 'hotova', body, vitez: k.vitez, kol: b.kolo, prubeh: prubeh(o.historie) }
    if (k.vitez === 'hrac') z.denniVyhry++
    z.nejSerie = Math.max(z.nejSerie, serie(z, denni.datum))
  }
  const medaile = udel(z, vyhodnotBitvu(o, postup(z, dnes)), dnes)
  uloz(z)
  return { body, medaile, rekord, oficialni: !!denni?.oficialni }
}

export function zapisTazeni(t: StavTazeni, dnes = datumPraha()): string[] {
  if (!t.konec) return []
  const z = nacti(), konec = rizeni.konec(t)
  if (konec) z.konce[konec.id] ??= dnes
  const nove = udel(z, vyhodnotTazeni(t), dnes)
  uloz(z)
  return nove
}

/** Co se má po bitvě ukázat. */
export const hlaseni: { vysledek: Vysledek | null; medaile: string[] } = { vysledek: null, medaile: [] }

/** Sleduje hru a zapisuje. Připojit dřív než obrazovky, ať mají výsledek po ruce. */
export function sledujZaznamy(hra: Hra): () => void {
  const hotove = new WeakSet<object>()
  let denni: { datum: string; oficialni: boolean } | null = null, beh: HraStav['denni'] = null
  let tazeniZapsano = ''
  return hra.odber((s) => {
    if (s.denni !== beh) { beh = s.denni; denni = beh ? { datum: beh.datum, oficialni: false } : null }
    if (denni && !denni.oficialni && s.faze === 'prehravani' && s.historie.length === 1 && !hotove.has(s.historie[0]!)) {
      hotove.add(s.historie[0]!)
      denni.oficialni = zahajDenni(denni.datum)
    }
    if (s.faze === 'planovani' || s.faze === 'menu' || s.faze === 'nahravani') { hlaseni.vysledek = null; hlaseni.medaile = [] }
    // dohraný souboj na dálku jde otevřít znovu: počítá se jen ten, jehož poslední kolo hráč právě viděl
    const videno = !s.dalka.souboj || (!!s.zaznam && s.historie.length > 0)
    if ((s.faze === 'konec' || s.faze === 'zprava') && s.bitva?.konec && videno && !hotove.has(s.bitva)) {
      hotove.add(s.bitva)
      const v = zapisBitvu({ bitva: s.bitva, historie: s.historie }, s.tazeni || s.dalka.souboj ? 'mise' : s.denni ? 'denni' : 'rychla', s.tazeni ? null : denni)
      hlaseni.vysledek = v; hlaseni.medaile = v.medaile
    }
    if (s.faze === 'epilog' && s.tazeni?.konec) {
      const klic = `${s.tazeni.seed}|${s.tazeni.konec}`
      if (klic !== tazeniZapsano) { tazeniZapsano = klic; hlaseni.medaile = zapisTazeni(s.tazeni) }
    }
  })
}
