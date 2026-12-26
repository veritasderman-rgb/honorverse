/** Společné nástroje příběhu: zápis scén a skládání bitev. Čisté funkce. */
import { LODI_VE_SVAZU } from '../jadro/data'
import type { AkceZvratu, Cil, Formace, Hladina, Kousek, Obtiznost, SestavaSvazu, Trida, ZadaniMise, Zvrat } from '../jadro/typy'
import type { KdyzPriznak, Replika, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { POSTAVY } from './postavy'

/* ---- Scény ---- */
export const je = (...p: string[]): KdyzPriznak => ({ je: p })
export const neni = (...p: string[]): KdyzPriznak => ({ neni: p })
export const kdyz = (a: string[], b: string[]): KdyzPriznak => ({ je: a, neni: b })
type Radek = [kdo: string, text: string, kdyz?: KdyzPriznak]
/** Zapíše scénu; vnořené pole je blok řádků (viz nebo, kdyzNeni). */
export const scena = (...r: (Radek | Replika[])[]): Replika[] =>
  r.flatMap((x) => (typeof x[0] === 'string' ? [{ kdo: x[0], text: x[1] as string, ...(x[2] ? { kdyz: x[2] as KdyzPriznak } : {}) }] : (x as Replika[])))
const spoj = (a: KdyzPriznak | undefined, b: KdyzPriznak): KdyzPriznak => ({ ...a, je: [...(a?.je ?? []), ...(b.je ?? [])], neni: [...(a?.neni ?? []), ...(b.neni ?? [])] })
/** Řádky, které dávají smysl jen s živým a přítomným hrdinou. */
export const sHrdinou = (kdo: string, ...r: Radek[]): Replika[] => scena(...r).map((x) => ({ ...x, kdyz: spoj(x.kdyz, neni(`padl_${kdo}`, `odesel_${kdo}`)) }))
/** Totéž, když hrdina padl. */
export const bezHrdiny = (kdo: string, ...r: Radek[]): Replika[] => scena(...r).map((x) => ({ ...x, kdyz: spoj(x.kdyz, je(`padl_${kdo}`)) }))
/** Řekne to hrdina; když padl, řekne totéž (nebo `jinak`) za něj náčelnice štábu. */
export const nebo = (kdo: string, text: string, jinak = text): Replika[] => [...sHrdinou(kdo, [kdo, text]), ...bezHrdiny(kdo, ['varga', jinak])]
export const kdyzVse = (k: KdyzPriznak, r: Replika[]): Replika[] => r.map((x) => ({ ...x, kdyz: spoj(x.kdyz, k) }))

/* ---- Stav ---- */
export const ma = (s: StavTazeni, p: string) => !!s.priznaky[p]
/** Kdo po vzpouře odletěl v dobrém, vrací se v bitvě nad Evropou. Rook se nevrací. */
export const VRACI_SE = ['reyes', 'haas', 'roth', 'dorn']
/** Je hrdina naživu a s námi? */
export const zije = (s: StavTazeni, kdo: string) =>
  !s.priznaky[`padl_${kdo}`] && (!s.priznaky[`odesel_${kdo}`] || (ma(s, 'vzpouraVolna') && VRACI_SE.includes(kdo) && s.historie.some((h) => h.id === 'evropa')))
/** Nepřítomní mlčí. `poNavratu` = scéna až po bitvě nad Evropou. */
export const jenPritomni = (r: Replika[], poNavratu = false): Replika[] => r.flatMap((x) => {
  const o = `odesel_${x.kdo}`
  if (!['sip', 'rook', ...VRACI_SE].includes(x.kdo) || x.kdyz?.je?.includes(o) || x.kdyz?.neni?.includes(o)) return [x]
  const tady = { ...x, kdyz: spoj(x.kdyz, neni(o)) }
  return poNavratu && VRACI_SE.includes(x.kdo) ? [tady, { ...x, kdyz: spoj(x.kdyz, je(o, 'vzpouraVolna')) }] : [tady]
})

/* ---- Bitvy ---- */
type Lodstvo = Pick<SestavaSvazu, 'trida' | 'lodi' | 'zkusenost' | 'vylepseni'>[]
/** Síla v plných svazech: plný svaz kterékoli třídy = 1. */
export const sila = (x: Lodstvo) => x.reduce((a, s) => a + (s.trida === 'transporty' ? 0 : (s.lodi / LODI_VE_SVAZU[s.trida]) * (1 + 0.04 * (s.zkusenost ?? 0)) * (1 + 0.06 * (s.vylepseni?.length ?? 0))), 0)
const OBTIZNOST: Record<Obtiznost, number> = { lehka: 0.8, stredni: 1, tezka: 1.18 }
/**
 * Kolik má mít soupeř. Hlavně podle toho, co hráč opravdu veze, zčásti podle toho, co by v té době měl mít:
 * ztráty se tedy cítí, ale oslabená flotila není předem mrtvá.
 */
export function silaSoupere(s: StavTazeni, nasi: Lodstvo, ceka: number, pomer: number): number {
  const mam = Math.max(ceka * 0.45, Math.min(ceka * 1.7, sila(nasi)))
  // slabší flotila ztrácí na síle víc než na počtu, proto se jí ještě kousek uleví
  return (mam * 0.87 + ceka * 0.13) * Math.min(1, mam / ceka) ** 0.3 * pomer * OBTIZNOST[s.obtiznost]
}
export interface Nepritel {
  id: string; jmeno: string; trida: Trida; /** podíl na celkové síle soupeře */ dil: number
  kde: [x: number, hladina: Hladina, z: number]; prilet?: number; formace?: Formace
  velitel?: string; vlajkova?: boolean; zkusenost?: 0 | 1 | 2 | 3; moralka?: number; vylepseni?: string[]; vyzbroj?: string; znamy?: boolean; vlastni?: boolean
}
const NEJMIN: Record<Trida, number> = { stihaci: 10, fregaty: 6, torpedovci: 5, krizniky: 5, bitevni: 2, transporty: 3 }
export function soupere(celkem: number, n: Nepritel[]): SestavaSvazu[] {
  const suma = n.reduce((a, x) => a + x.dil, 0)
  return n.map((x) => svaz(x.id, x.jmeno, x.trida, Math.max(NEJMIN[x.trida], Math.round((x.dil / suma) * celkem * LODI_VE_SVAZU[x.trida])), x.kde, x))
}
export function svaz(id: string, jmeno: string, trida: Trida, lodi: number, kde: [number, Hladina, number], o: Partial<Nepritel> = {}): SestavaSvazu {
  const kousek: Kousek | undefined = o.velitel ? POSTAVY[o.velitel]?.kousek : undefined
  return {
    id, jmeno, trida, lodi, poloha: [kde[0], kde[2]], hladina: kde[1],
    ...(o.formace && { formace: o.formace }), ...(o.velitel && { velitel: o.velitel }), ...(kousek && { kousek }), ...(o.vlajkova && { vlajkova: true }),
    ...(o.prilet && { prilet: o.prilet }), ...(o.moralka !== undefined && { moralka: o.moralka }), ...(o.zkusenost !== undefined && { zkusenost: o.zkusenost }), ...(o.vylepseni && { vylepseni: o.vylepseni }), ...(o.vyzbroj && { vyzbroj: o.vyzbroj }), ...(o.znamy && { znamy: true }), ...(o.vlastni && { vlastni: true }),
  }
}

/** Místa v řadě hráče kolem středu: x, hladina, z (kladné z = dozadu). */
const RADA: Record<Trida, [number, Hladina, number][]> = {
  krizniky: [[-120, 0, 0], [120, 0, 0], [0, 1, 40], [0, -1, 40]],
  bitevni: [[0, 0, 130], [-190, 0, 140], [190, 0, 140]],
  fregaty: [[0, 0, 0], [230, 0, 90], [-230, 0, 90]],
  torpedovci: [[180, -1, 90], [-180, -1, 90], [0, 1, 150]],
  stihaci: [[-340, 1, 10], [340, 0, 10], [340, 1, 90], [-340, -1, 90]],
  transporty: [[0, 0, 230], [130, 0, 230]],
}
/** Postaví vybrané svazy do řady. stred = [x, z], sirka = násobek rozestupu do stran, vlajka = jak hluboko za řadou stojí admirál. */
export function rada(vybrane: SvazTazeni[], stred: [number, number], sirka = 1, vlajka = 90): SestavaSvazu[] {
  const kolikate: Partial<Record<Trida, number>> = {}
  return vybrane.map((v) => {
    const p = kolikate[v.trida] ?? 0
    kolikate[v.trida] = p + 1
    const mista = RADA[v.trida], [x, h, z] = v.vlajkova && v.trida === 'krizniky' ? [-60, 0 as Hladina, vlajka] : mista[p % mista.length]
    const navic = Math.floor(p / mista.length) * 80
    const mez = (c: number) => Math.round(Math.max(-700, Math.min(700, c)))
    const kousek = v.velitel ? POSTAVY[v.velitel]?.kousek : undefined
    return {
      id: v.id, jmeno: v.jmeno, trida: v.trida, lodi: v.lodi, poloha: [mez(stred[0] + x * sirka + navic), mez(stred[1] + z + navic * 0.5)] as [number, number], hladina: h,
      zkusenost: v.zkusenost, vylepseni: v.vylepseni, ...(v.vyzbroj && { vyzbroj: v.vyzbroj }), ...(v.velitel && { velitel: v.velitel }), ...(kousek && { kousek }), ...(v.vlajkova && { vlajkova: true }),
    }
  })
}
export const pocet = (x: { lodi: number }[]) => x.reduce((a, s) => a + s.lodi, 0)
/** „1 loď, 3 lodě, 12 lodí“ do vět úkolů */
export const nLodi = (n: number) => `${n} ${n === 1 ? 'loď' : n > 1 && n < 5 ? 'lodě' : 'lodí'}`

/** Řeči do bitvy: mrtví a nepřítomní se vynechají, oslovení se doplní. Druhý text je náhrada za padlého. */
export function reci(s: StavTazeni, ...r: ([kdo: string, text: string] | false | undefined)[]): AkceZvratu[] {
  return r.filter((x): x is [string, string] => !!x && zije(s, x[0])).map(([kdo, text]) => ({ typ: 'rec', kdo, text: text.replace(/\{osloveni\}/g, s.osloveni) }))
}
export const zvrat = (id: string, kdy: Zvrat['kdy'], ...akce: (AkceZvratu[] | AkceZvratu | false | undefined)[]): Zvrat => ({ id, kdy, akce: akce.filter((a): a is AkceZvratu[] | AkceZvratu => !!a).flat() })
export const hlavni = (id: string, text: string, cil: Cil['cil']): Cil => ({ id, text, hlavni: true, cil })
export const vedlejsi = (id: string, text: string, cil: Cil['cil']): Cil => ({ id, text, hlavni: false, cil })
/** Doplní společná pole a vyhodí prázdné zvraty. */
export function bitva(s: StavTazeni, z: Omit<ZadaniMise, 'obtiznost' | 'seed' | 'zvraty'> & { zvraty: (Zvrat | false)[] }): ZadaniMise {
  let h = s.seed | 0
  for (const c of z.id) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0
  return { ...z, obtiznost: s.obtiznost, seed: Math.abs(h + s.historie.length), zvraty: z.zvraty.filter((x): x is Zvrat => !!x && x.akce.length > 0) }
}
