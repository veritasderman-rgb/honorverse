/** Zbraně svazu, dostřely, let a hrozby. Čisté a rychlé funkce: volá je výpočet kola, soupeř, plánovací vrstva i UI. */
import {
  DOHLED, FORMACE, HLADINY_DATA, LODI_VE_SVAZU, PALBA, RYCHLY_CIL, TRIDY, UCINNOST_ZBRANI, VYSKA_HLADINY, VYZBROJ, type DataVyzbroje,
} from './data'
import { delka, dosahLetu, letiPruletem, orizniKam, urciSmer } from './geometrie'
import type { Formace, Hladina, Rozkaz, Smer, StavBitvy, Svaz, Trida, Vec3, Zbran } from './typy'

/** Výzbroj svazu; neznámé nebo chybějící id = výchozí pro třídu. */
export function vyzbrojSvazu(s: Pick<Svaz, 'trida' | 'vyzbroj'>): DataVyzbroje {
  const v = VYZBROJ[s.trida]
  return (s.vyzbroj && v.find((x) => x.id === s.vyzbroj)) || v[0]
}
/** Kolik salv nebo náloží zbývá; Infinity = bez omezení, 0 = nemá nebo došlo. */
export function zbyvaZasoby(s: Pick<Svaz, 'trida' | 'vyzbroj' | 'zasoba'>, zbran: Zbran): number {
  const z = vyzbrojSvazu(s).zbrane.find((x) => x.zbran === zbran)
  return z ? z.zasoba === undefined ? Infinity : s.zasoba?.[zbran] ?? z.zasoba : 0
}
export const majiMiny = (s: Pick<Svaz, 'trida' | 'vyzbroj' | 'zasoba'>) => zbyvaZasoby(s, 'miny') > 0

/** Skutečná zbraň svazu po všech úpravách. */
export interface ZbranPlna {
  zbran: Zbran; hlavni: boolean
  /** poškození jedné lodi za sekundu proti cíli s účinností 1 */ sila: number
  /** dostřel v prostoru na cíl ve střední nebo horní hladině; 0 u min */ dosah: number
  /** celá výseč ve stupních, 360 = dokola */ uhel: number
  /** zbývá a plný stav; null = bez omezení */ zasoba: number | null; plno: number | null
}
/** Hladina podle výšky: za letu mezi hladinami platí ta bližší. */
export const hladinaVyska = (y: number): Hladina => (y > VYSKA_HLADINY / 2 ? 1 : y < -VYSKA_HLADINY / 2 ? -1 : 0)
/** Dostřel jedné zbraně z dané hladiny. */
export function dostrelZbrane(trida: Trida, zbran: Zbran, nasobek: number, hladina: Hladina): number {
  return TRIDY[trida].dosah * nasobek * (zbran === 'paprsek' || zbran === 'tezke' ? HLADINY_DATA[hladina].dostrel : 1)
}
export function zbrane(s: Pick<Svaz, 'trida' | 'vyzbroj' | 'zasoba' | 'hladina'>, hladina: Hladina = s.hladina): ZbranPlna[] {
  return vyzbrojSvazu(s).zbrane.map((z, i) => ({
    zbran: z.zbran, hlavni: i === 0, sila: TRIDY[s.trida].sila * z.sila, dosah: z.zbran === 'miny' ? 0 : dostrelZbrane(s.trida, z.zbran, z.dosah, hladina),
    uhel: z.zbran === 'miny' || z.dokola ? 360 : PALBA[z.zbran].uhel, zasoba: z.zasoba === undefined ? null : zbyvaZasoby(s, z.zbran), plno: z.zasoba ?? null,
  }))
}
/** Dostřel zbraně na cíl v dané hladině: dolů se střílí hůř. */
export const dostrelNa = (z: Pick<ZbranPlna, 'dosah'>, hladinaCile: Hladina) => z.dosah * HLADINY_DATA[hladinaCile].naMe
/** Vodorovný poloměr dostřelu do jiné hladiny; 0 = tam nedosáhne. */
export const vodorovne = (dosah: number, rozdilHladin: number) => Math.sqrt(Math.max(0, dosah * dosah - (rozdilHladin * VYSKA_HLADINY) ** 2))

const POPIS_DOSTRELU: Record<Zbran, string> = {
  paprsek: 'Paprsky dostřelí sem', tezke: 'Děla dostřelí sem', torpedo: 'Torpéda doletí sem', flak: 'Flak pokryje tohle', delo: 'Kanóny dostřelí sem', miny: 'Sem položí miny',
}
export interface Dostrel {
  zbran: Zbran; hlavni: boolean; /** poloměr na cíle ve stejné hladině */ dosah: number; /** celá výseč ve stupních kolem čela, 360 = dokola */ uhel: number; popis: string
  /** poloměr na plánu pro cíle v každé hladině, 0 = tam nedosáhne */ vHladine: Record<Hladina, number>; /** má čím pálit */ nabito: boolean; stred: Vec3; celo: Vec3
}
/** Výseče dostřelu z místa a hladiny, kam svaz teprve doletí. Hlavní zbraň je první. */
export function dostrely(s: Pick<Svaz, 'trida' | 'vyzbroj' | 'zasoba'>, poloha: Vec3 | { x: number; z: number }, hladina: Hladina, celo: Vec3): Dostrel[] {
  const stred: Vec3 = Array.isArray(poloha) ? [poloha[0], hladina * VYSKA_HLADINY, poloha[2]] : [poloha.x, hladina * VYSKA_HLADINY, poloha.z]
  return zbrane({ ...s, hladina }).filter((z) => z.dosah > 0).map((z) => {
    const na = (h: Hladina) => vodorovne(dostrelNa(z, h), hladina - h)
    return { zbran: z.zbran, hlavni: z.hlavni, dosah: na(hladina), uhel: z.uhel, popis: POPIS_DOSTRELU[z.zbran], nabito: z.zasoba !== 0, stred, celo, vHladine: { [-1]: na(-1), 0: na(0), 1: na(1) } as Record<Hladina, number> }
  })
}

export interface Dolet {
  /** střed kruhu na plánu: u průletu posunutý setrvačností */ stred: { x: number; z: number }
  /** poloměr v každé hladině; 0 = tam v tomto kole nedoletí */ polomer: Record<Hladina, number>
  /** hladina, kterou má rozkaz (jinak současná) */ hladina: Hladina
  /** kde podle rozkazu opravdu skončí */ konec: { x: number; z: number; hladina: Hladina }
  /** letí tak rychle, že těžká děla z poloviny minou */ rychly: boolean
}
/** Kam svaz v tomto kole doletí. Rozkaz může chybět (nepřítel): počítá se s dnešní formací bez zásahů. */
export function kamDoleti(s: Svaz, r?: Pick<Rozkaz, 'kam' | 'formace' | 'zasah' | 'kousek'> | null): Dolet {
  const formace = r?.formace ?? s.formace, zasah = r?.zasah ?? null, prulet = !!r && letiPruletem(s, r)
  const d = (h: Hladina) => dosahLetu(s, formace, zasah, h, prulet)
  const stred = { x: s.poloha[0] + (s.unasi?.[0] ?? 0), z: s.poloha[2] + (s.unasi?.[1] ?? 0) }
  const konec = r?.kam ? orizniKam(s, r.kam, formace, zasah, prulet) : { ...stred, hladina: s.hladina }
  return { stred, polomer: { [-1]: d(-1), 0: d(0), 1: d(1) } as Record<Hladina, number>, hladina: konec.hladina, konec, rychly: jeRychly(delka(konec.x - s.poloha[0], konec.z - s.poloha[2], (konec.hladina - s.hladina) * VYSKA_HLADINY)) }
}
export const jeRychly = (draha: number) => draha > RYCHLY_CIL.let

/** Na jakou dálku svaz určí kontakt. */
export function dohled(s: Pick<Svaz, 'trida' | 'vyzbroj' | 'hladina'>, hladina: Hladina = s.hladina): number {
  return DOHLED[s.trida] * (vyzbrojSvazu(s).rozhled ?? 1) * HLADINY_DATA[hladina].rozhled
}

export interface Hrozba { svaz: string; /** null = neurčený kontakt, nevíme čím */ zbran: Zbran | null; /** odkud dnes stojí */ smer: Smer; /** o kolik dál dosáhne, než potřebuje */ rezerva: number; /** dostřelí i bez letu */ hned: boolean }
/**
 * Kdo svaz může v příštím kole trefit a čím, když nepřítel poletí co nejblíž. `kde` = místo, kde svaz bude (jinak kde je).
 * U neurčeného kontaktu se počítá s běžným dostřelem 420 a letem 330.
 */
export function hrozby(stav: StavBitvy, s: Svaz, kde?: { x: number; z: number; hladina: Hladina } | null): Hrozba[] {
  const hl = kde?.hladina ?? s.hladina, p: Vec3 = kde ? [kde.x, hl * VYSKA_HLADINY, kde.z] : s.poloha, ven: Hrozba[] = [], naMe = HLADINY_DATA[hl].naMe
  for (const c of stav.svazy) {
    if (c.strana === s.strana || c.stav !== 'boj' || c.prilet > stav.kolo) continue
    const vod = delka(p[0] - c.poloha[0] - (c.unasi?.[0] ?? 0), p[2] - c.poloha[2] - (c.unasi?.[1] ?? 0)), znam = c.urceny !== false
    let nej: Hrozba | null = null
    for (const h of [-1, 0, 1] as Hladina[]) {
      const leti = znam ? dosahLetu(c, c.formace, null, h) : 330 * (1 - 0.35 * Math.abs(h - c.hladina)), dy = Math.abs(h - hl) * VYSKA_HLADINY
      if (leti <= 0 && h !== c.hladina) continue
      const d = delka(Math.max(0, vod - leti), dy), primo = delka(vod, dy)
      for (const z of znam ? zbrane(c, h) : [{ zbran: null, dosah: 420, zasoba: null }]) {
        const r = z.dosah * naMe - d
        if (z.dosah <= 0 || z.zasoba === 0 || r < 0 || (nej && nej.rezerva >= r)) continue
        nej = { svaz: c.id, zbran: z.zbran, smer: urciSmer({ poloha: p, celo: s.celo }, c.poloha), rezerva: r, hned: h === c.hladina && z.dosah * naMe >= primo }
      }
    }
    if (nej) ven.push(nej)
  }
  return ven.sort((a, b) => b.rezerva - a.rezerva)
}

/** Běžná formace třídy; s ní počítá porovnání tříd. */
const BEZNA: Record<Trida, Formace> = { stihaci: 'kuzel', fregaty: 'koule', torpedovci: 'rozptyl', krizniky: 'stena', bitevni: 'stena', transporty: 'rozptyl' }
/** Jaký díl plného svazu třídy `c` rozbije plný svaz za kolo v běžných formacích čelem k sobě. */
function tempoBoje(a: Pick<Svaz, 'trida' | 'vyzbroj'>, c: Trida): number {
  const fa = FORMACE[BEZNA[a.trida]].palba, fc = FORMACE[BEZNA[c]].dostava
  let v = 0
  for (const z of vyzbrojSvazu(a).zbrane) {
    if (z.zbran === 'miny') continue
    const torp = z.zbran === 'torpedo', zaKolo = torp ? PALBA.torpedo.doba * Math.min(1, (z.zasoba ?? 4) / 4) : 16 * Math.min(1, 0.55 + 0.45 * TRIDY[a.trida].dosah * z.dosah / TRIDY[c].dosah)
    v += TRIDY[a.trida].sila * z.sila * zaKolo * UCINNOST_ZBRANI[z.zbran][c] * (torp ? Math.max(0.9, fa.celo) * Math.max(...Object.values(fc)) * 0.75 : fa.celo * fc.celo) * (z.zbran === 'tezke' && TRIDY[c].let > 280 ? 0.7 : 1)
  }
  return v * LODI_VE_SVAZU[a.trida] / (LODI_VE_SVAZU[c] * TRIDY[c].trup)
}
export interface Proti { trida: Trida; /** poměr rozdaných a utržených ran, 1 = vyrovnané */ pomer: number }
/** Všechny bojové třídy seřazené od nejsnazšího soupeře (soupeř má výchozí výzbroj). */
export function proti(s: Pick<Svaz, 'trida' | 'vyzbroj'>): Proti[] {
  return (Object.keys(TRIDY) as Trida[]).filter((t) => t !== 'transporty').map((trida) => ({ trida, pomer: Math.round(100 * Math.sqrt(tempoBoje(s, trida) / Math.max(1e-3, tempoBoje({ trida }, s.trida)))) / 100 })).sort((a, b) => b.pomer - a.pomer)
}
export const silneProti = (s: Pick<Svaz, 'trida' | 'vyzbroj'>): Proti[] => proti(s).filter((x) => x.pomer >= 1.1)
export const slabeProti = (s: Pick<Svaz, 'trida' | 'vyzbroj'>): Proti[] => proti(s).filter((x) => x.pomer <= 0.9).reverse()
