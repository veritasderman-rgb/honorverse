/**
 * Pravidla souboje na dálku. Čisté funkce bez databáze a bez hodin.
 * Základní pohled: vyzývatel (a) = 'hrac', vyzvaný (b) = 'souper'. V něm se ukládá stav a počítá každé kolo.
 */
import { provedKolo } from '../jadro/kolo'
import { nahoda, smichej } from '../jadro/nahoda'
import { novaBitva } from '../jadro/nova'
import { rozestav, stabRozestavi, type Rozestaveni } from '../jadro/rozestaveni'
import type { Rozkaz, StavBitvy, Strana, Svaz, Vysledek, ZaznamKola } from '../jadro/typy'
import { sectiVysledek } from '../jadro/vysledek'
import { promysli, STAB } from '../souper'
import { otisk } from './otisk'
import type { NastaveniSouboje, Odevzdane } from './typy'
import { zrcadlo, zrcadloRozestaveni, zrcadloRozkazu } from './zrcadlo'
export { otisk, verzePravidel } from './otisk'

export type Kdo = 'a' | 'b'
export const STRANA: Record<Kdo, Strana> = { a: 'hrac', b: 'souper' }
export const KDO: Record<Vysledek['vitez'], Kdo | '0'> = { hrac: 'a', souper: 'b', nikdo: '0' }
/** Tolik zmeškaných kol za sebou znamená prohru. */
export const ZMESKANI = 2

/** Stav, jaký se vrátí z databáze. Počítá se vždy z něj, jinak by se kolo po načtení mohlo lišit (třeba −0). */
export const cista = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/**
 * Nová bitva se dvěma rovnými flotilami. `seed` je veřejný (místa asteroidů, vzhled), `tajne` zná jen server:
 * řídí náhodu v kolech, štáb a čísla svazů, aby se z „h3 = fregaty“ nedalo poznat, kdo je s3.
 */
export function zalozStav(n: Pick<NastaveniSouboje, 'velikost' | 'misto'>, seed: number, tajne: number): StavBitvy {
  const b = novaBitva({ velikost: n.velikost, misto: n.misto, obtiznost: 'stredni', seed })
  const precisluj = (strana: Strana, sul: number): Svaz[] => {
    const r = nahoda(smichej(tajne, sul)), s = b.svazy.filter((x) => x.strana === strana)
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]] }
    return s.map((x, i) => ({ ...x, id: `${strana === 'hrac' ? 'h' : 's'}${i + 1}` }))
  }
  // reaktor stojí ve skirmishi blíž k jedné straně; tady musí být pole stejné pro oba
  const sekce = b.stanice.sekce.map((s) => (s.druh === 'reaktor' ? { ...s, poloha: [0, s.poloha[1], 0] as [number, number, number] } : s))
  return cista({ ...b, seed: tajne, svazy: [...precisluj('hrac', 71), ...precisluj('souper', 73)], stanice: { ...b.stanice, sekce } })
}

/** Stav očima hráče (jen otočený, ještě neořezaný, viz pohled.ts) a zpátky do základu. */
export const proHrace = (stav: StavBitvy, kdo: Kdo): StavBitvy => (kdo === 'a' ? stav : zrcadlo(stav))
const zakladPresuny = (p: Rozestaveni[], kdo: Kdo) => (kdo === 'a' ? p : p.map(zrcadloRozestaveni))
const zakladRozkazy = (r: Rozkaz[], kdo: Kdo) => (kdo === 'a' ? r : r.map(zrcadloRozkazu))
type Oba = Record<Kdo, Odevzdane | null>
const KDOVE: Kdo[] = ['a', 'b']

/** Sestava, do které flotila letí; dává malý bonus, dokud drží. */
function sestavy(stav: StavBitvy, o: Oba): StavBitvy {
  const s = { ...stav.sestavy }
  for (const k of KDOVE) { const x = o[k]?.sestava; if (x) s[STRANA[k]] = x }
  return Object.keys(s).length ? { ...stav, sestavy: s } : stav
}
/** Co odevzdá štáb za hráče, který nestihl lhůtu; z pohledu toho hráče, stejně jako by to poslal sám. */
export const stabPresuny = (stav: StavBitvy, kdo: Kdo): Odevzdane => ({ presuny: cista(zakladPresuny(stabRozestavi(stav, STRANA[kdo]), kdo)) })
export const stabRozkazy = (stav: StavBitvy, kdo: Kdo): Odevzdane => ({ rozkazy: cista(zakladRozkazy(promysli(stav, STRANA[kdo], STAB), kdo)) })

/** Postaví obě flotily. Každý smí hýbat jen svými svazy, ať poslal cokoli. */
export function spojRozestaveni(stav: StavBitvy, o: Record<Kdo, Odevzdane>): StavBitvy {
  const moje = (k: Kdo) => zakladPresuny(o[k].presuny ?? [], k).filter((p) => stav.svazy.some((s) => s.id === p.svaz && s.strana === STRANA[k]))
  return cista(rozestav(sestavy(stav, o), [...moje('a'), ...moje('b')]))
}

export interface SpocitaneKolo { pred: StavBitvy; rozkazy: Rozkaz[]; zaznam: ZaznamKola; po: StavBitvy; otisk: string }
export function spoctiKolo(stav: StavBitvy, o: Record<Kdo, Odevzdane>): SpocitaneKolo {
  const pred = cista(sestavy(stav, o))
  const moje = (k: Kdo) => zakladRozkazy(o[k].rozkazy ?? [], k).filter((r) => stav.svazy.some((s) => s.id === r.svaz && s.strana === STRANA[k]))
  return prehrajKolo(pred, cista([...moje('a'), ...moje('b')]))
}
/** Totéž kolo znovu z uloženého stavu a rozkazů. */
export function prehrajKolo(pred: StavBitvy, rozkazy: Rozkaz[]): SpocitaneKolo {
  const zaznam = provedKolo(pred, rozkazy), po = cista(zaznam.po)
  return { pred, rozkazy, zaznam: { ...zaznam, po }, po, otisk: otisk(po) }
}
/** Konec mimo bojiště: vzdání, zmeškané lhůty, změna pravidel. */
export function ukonci(stav: StavBitvy, vitez: Kdo | '0'): StavBitvy {
  return { ...stav, konec: { ...sectiVysledek(stav), vitez: vitez === '0' ? 'nikdo' : STRANA[vitez], duvod: 'vzdal' } }
}
/** Počítadlo zmeškaných kol a kdo kvůli němu prohrál. */
export function zmeskani(dosud: Record<Kdo, number>, o: Oba): { zmeskal: Record<Kdo, number>; vitez: Kdo | '0' | null } {
  const z = { a: o.a ? 0 : dosud.a + 1, b: o.b ? 0 : dosud.b + 1 }, a = z.a >= ZMESKANI, b = z.b >= ZMESKANI
  return { zmeskal: z, vitez: a && b ? '0' : a ? 'b' : b ? 'a' : null }
}
