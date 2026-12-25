/**
 * Převod střetu z mapy sektoru do tahové bitvy a zpět. Bitva bez velitele je
 * tatáž bitva, jen ji vedou kapitáni, takže její výsledek hráč zná předem:
 * vidí, co by se stalo bez něj, a rozhoduje se, jestli převezme velení.
 */
import { HODNOTY, ODVALY } from '../bitva/data'
import { dohraj } from '../bitva/rychle'
import { STYL, type Styl } from '../bitva/souper'
import { ID_STANICE, postavBitvu, type Zadani } from '../bitva/svet'
import type { Bitva as Tahova, BLod, Povaha } from '../bitva/typy'
import { pouzijModuly } from './vyzbroj'
import type { Bitva, Lod, Majitel, StavPomezi, VysledekBitvy } from './typy'

export type Odstup = 0 | 1 | 2
const POVAHY: Record<Majitel, Povaha[]> = {
  dorada: ['palebna', 'utocna'], korzari: ['lstiva', 'utocna'], liga: ['opatrna', 'lstiva'], nikdo: ['utocna'], hrac: ['utocna'],
}
const tech = (s: StavPomezi, k: Majitel, t: 'rakety' | 'obrana'): number => s.frakce.find(f => f.strana === k)?.tech[t] ?? 0

/** čísla lodi v bitvě: stav trupu, zásoby, technologie strany a zkušenost posádky */
export function lodDoBoje(s: StavPomezi, l: Lod): Partial<BLod> {
  const h = HODNOTY[l.trida], r = tech(s, l.strana, 'rakety'), o = tech(s, l.strana, 'obrana'), z = Math.min(3, l.bitvy)
  const o2: Partial<BLod> & Pick<BLod, 'salva' | 'po' | 'stit' | 'energie' | 'pohyb' | 'senzory' | 'plosiny' | 'opravy'> = {
    trup: Math.max(1, Math.round(h.trupMax * l.trup)), munice: Math.round(h.munice * l.zasoby),
    salva: Math.round(h.salva * (1 + 0.09 * r + 0.03 * z)), po: h.po + (o >= 1 ? 1 : 0) + (o >= 3 ? 1 : 0), stit: h.stit + (o >= 2 ? 1 : 0),
    senzory: h.senzory + (z >= 2 ? 1 : 0), plosiny: l.zasoby >= 0.5 ? h.plosiny : 0,
    energie: h.energie, pohyb: h.pohyb, opravy: 1, ...(l.kapitan?.perky.length ? { perky: [...l.kapitan.perky], odvaly: ODVALY + (l.kapitan.perky.includes('kolibka') ? 3 : 0) } : {}),
  }
  pouzijModuly(o2 as BLod, l.moduly ?? [])
  return o2
}
const zadani = (s: StavPomezi, ids: readonly number[]): Zadani[] => s.lode.filter(l => ids.includes(l.id)).sort((a, b) => HODNOTY[b.trida].trupMax - HODNOTY[a.trida].trupMax)
  .map(l => ({ id: l.id, trida: l.trida, jmeno: l.jmeno, o: lodDoBoje(s, l), ...(l.strana === 'hrac' ? {} : { povaha: POVAHY[l.strana][l.id % POVAHY[l.strana].length] }) }))

export function stylSoupere(s: StavPomezi, b: Bitva): Styl {
  const k = b.utocnik === 'hrac' ? b.obrance : b.utocnik
  return k === 'nikdo' ? STYL.snadny : { lehka: STYL.snadny, stredni: STYL.bezny, tezka: STYL.tvrdy }[s.obtiznost]
}

/** posily dorazí po tomhle kole */
export const KOLO_POSIL = 3
export function tahovaBitva(s: StavPomezi, b: Bitva, odstup: Odstup = 2): Tahova {
  const x = s.soustavy[b.kde], utocim = b.utocnik === 'hrac', seed = (s.seed ^ (s.kolo * 7919) ^ (x.id * 104729)) >>> 0
  const t = postavBitvu({
    seed, my: zadani(s, utocim ? b.utoci : b.brani), oni: zadani(s, utocim ? b.brani : b.utoci), utocnik: utocim ? 'my' : 'oni',
    pevnost: b.pevnost ? 0.55 + 0.45 * b.pevnost : 0, asteroidy: x.asteroidy, odstup, bedny: x.asteroidy ? 2 : 1,
    posily: b.posily?.length ? [{ kolo: KOLO_POSIL, strana: utocim ? 'oni' : 'my', lode: zadani(s, b.posily) }] : [],
  })
  const st = t.lode.find(l => l.id === ID_STANICE)
  if (st) st.jmeno = x.jmeno
  return t
}

export function vysledekTahove(s: StavPomezi, b: Bitva, t: Tahova): VysledekBitvy {
  const utocim = b.utocnik === 'hrac', vyhral = t.vysledek?.vitez === 'my', lode: VysledekBitvy['lode'] = {}
  for (const l of s.lode.filter(a => b.utoci.includes(a.id) || b.brani.includes(a.id) || b.posily?.includes(a.id))) {
    const z = t.lode.find(a => a.id === l.id)
    // loď, která se ze zálohy do boje nedostala
    if (!z && b.posily?.includes(l.id)) continue
    if (!z) { lode[l.id] = { trup: l.trup, zasoby: l.zasoby }; continue }
    const h = HODNOTY[l.trida]
    lode[l.id] = {
      trup: z.stav === 'znicena' ? 0 : z.trup === Math.max(1, Math.round(h.trupMax * l.trup)) ? l.trup : Math.max(0.04, z.trup / z.trupMax), zasoby: Math.min(l.zasoby, z.munice / h.munice),
      ...(z.stav === 'znicena' ? { konec: 'znicena' as const } : z.stav === 'zajata' ? { konec: 'zajata' as const } : {}),
    }
  }
  const p = t.lode.find(l => l.id === ID_STANICE)
  return { vitez: vyhral === utocim ? 'utocnik' : 'obrance', lode, pevnostZnicena: !!p && (p.stav !== 'boj' || vyhral === utocim) }
}

/** jak bitva dopadne, když ji hráč nechá na kapitánech; přesně, ne odhadem */
export const bezVelitele = (s: StavPomezi, b: Bitva, odstup: Odstup = 2): Tahova => dohraj(tahovaBitva(s, b, odstup), STYL.kapitani, stylSoupere(s, b))
export const ztraceno = (t: Tahova, k: 'my' | 'oni'): number => t.lode.filter(l => l.strana === k && !l.stanice && (l.stav === 'znicena' || l.stav === 'zajata')).length
