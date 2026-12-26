/** Rozhodování o zvucích bez AudioContextu: slučování, limit hlasů, hlasitost, hudba podle průběhu. */
import type { Hladina, Kousek, Misto, StavBitvy, Trida, Udalost, Zbran } from '../jadro/typy'
import type { StavSystemu, UdalostPlavby } from '../system/typy'
import type { Faze } from '../hra/hra'
import type { Efekt, Kde, Nalada } from './smlouva'

export type Druh =
  | 'paprsek' | 'delo' | 'flak' | 'torpedo' | 'zasahTorpeda' | 'podelna'
  | 'tezke' | 'tezkeNaraz' | 'torpedoLet' | 'sestrel'
  | 'minaPolozit' | 'minaPipani' | 'minaVybuch' | 'minaOdstrel'
  | 'kontaktDole' | 'kontaktStred' | 'kontaktNahore' | 'urceni' | 'prozrazeni'
  | 'kontaktNovy' | 'kontaktZtracen' | 'doplneni' | 'majak'
  | 'vybuchMaly' | 'vybuchVelky' | 'smrt' | 'zlom' | 'posily' | 'stanice'
  | 'klikVyber' | 'klikRozkaz' | 'klikChyba' | 'klikProvest'
  | `k-${Kousek}`
  | Exclude<Efekt, 'posily'>

export interface Pravidlo {
  zisk: number      // základní hlasitost
  okno: number      // s; stejný zvuk uvnitř okna se sloučí
  hlasu: number     // nejvíc současně
  priorita: number  // vyšší vytlačí nižší
  redit: number     // jak moc se okno roztahuje při 2×/4× (exponent rychlosti)
}
export const PRAVIDLA: Record<Druh, Pravidlo> = {
  // zbraně: okno je širší než dřív, ať je mezi salvami mezera a neslijí se v šum
  flak:         { zisk: 0.8, okno: 0.55, hlasu: 2, priorita: 2, redit: 1 },
  delo:         { zisk: 0.75, okno: 0.38, hlasu: 2, priorita: 2, redit: 1 },
  paprsek:      { zisk: 0.5, okno: 0.2,  hlasu: 3, priorita: 3, redit: 0.8 },
  tezke:        { zisk: 0.6, okno: 0.55, hlasu: 3, priorita: 3, redit: 0.8 },
  tezkeNaraz:   { zisk: 0.46, okno: 0.4,  hlasu: 2, priorita: 4, redit: 0.8 },
  torpedo:      { zisk: 0.55, okno: 0.5,  hlasu: 2, priorita: 3, redit: 0.8 },
  torpedoLet:   { zisk: 0.14, okno: 0.7,  hlasu: 2, priorita: 3, redit: 0.6 },
  sestrel:      { zisk: 0.32, okno: 0.4,  hlasu: 2, priorita: 3, redit: 0.8 },
  minaPolozit:  { zisk: 0.45, okno: 0.3,  hlasu: 2, priorita: 6, redit: 0.3 },
  minaPipani:   { zisk: 0.16, okno: 0.6,  hlasu: 1, priorita: 6, redit: 0 },
  minaVybuch:   { zisk: 0.66, okno: 0.3,  hlasu: 2, priorita: 7, redit: 0.4 },
  minaOdstrel:  { zisk: 0.45, okno: 0.3,  hlasu: 2, priorita: 6, redit: 0.3 },
  kontaktDole:  { zisk: 0.24, okno: 0.2,  hlasu: 2, priorita: 8, redit: 0 },
  kontaktStred: { zisk: 0.22, okno: 0.2,  hlasu: 2, priorita: 8, redit: 0 },
  kontaktNahore:{ zisk: 0.18, okno: 0.2,  hlasu: 2, priorita: 8, redit: 0 },
  urceni:       { zisk: 0.36, okno: 0.3,  hlasu: 2, priorita: 8, redit: 0 },
  prozrazeni:   { zisk: 0.36, okno: 0.6,  hlasu: 1, priorita: 9, redit: 0 },
  zvednout:     { zisk: 0.34, okno: 0.06, hlasu: 2, priorita: 10, redit: 0 },
  polozit:      { zisk: 0.45, okno: 0.06, hlasu: 2, priorita: 10, redit: 0 },
  vyzbroj:      { zisk: 0.45, okno: 0.15, hlasu: 1, priorita: 10, redit: 0 },
  sestava:      { zisk: 0.45, okno: 0.3,  hlasu: 1, priorita: 10, redit: 0 },
  zazeh:        { zisk: 0.55, okno: 0.5,  hlasu: 2, priorita: 8, redit: 0 },
  tise:         { zisk: 0.45, okno: 0.5,  hlasu: 1, priorita: 8, redit: 0 },
  vlnaSvetla:   { zisk: 0.24, okno: 1.5,  hlasu: 1, priorita: 6, redit: 0 },
  hodina:       { zisk: 0.26, okno: 0.3,  hlasu: 1, priorita: 6, redit: 0 },
  stretVystraha:{ zisk: 0.45, okno: 1.5,  hlasu: 1, priorita: 10, redit: 0 },
  rychlyPrulet: { zisk: 0.62, okno: 2,    hlasu: 1, priorita: 9, redit: 0 },
  kontaktNovy:  { zisk: 0.34, okno: 0.25, hlasu: 2, priorita: 8, redit: 0 },
  kontaktZtracen:{ zisk: 0.30, okno: 0.4, hlasu: 1, priorita: 8, redit: 0 },
  doplneni:     { zisk: 0.42, okno: 1,    hlasu: 1, priorita: 8, redit: 0 },
  majak:        { zisk: 0.60, okno: 2,    hlasu: 1, priorita: 9, redit: 0 },
  vybuchMaly:   { zisk: 0.26, okno: 0.2, hlasu: 3, priorita: 4, redit: 0.8 },
  zasahTorpeda: { zisk: 0.55, okno: 0.18, hlasu: 3, priorita: 5, redit: 0.7 },
  podelna:      { zisk: 0.55, okno: 0.6,  hlasu: 2, priorita: 5, redit: 0.7 },
  vybuchVelky:  { zisk: 0.62, okno: 0.3,  hlasu: 3, priorita: 6, redit: 0.6 },
  stanice:      { zisk: 0.45, okno: 2,    hlasu: 1, priorita: 7, redit: 0 },
  posily:       { zisk: 0.55, okno: 2,    hlasu: 1, priorita: 7, redit: 0 },
  smrt:         { zisk: 0.90, okno: 0.9,  hlasu: 2, priorita: 8, redit: 0.4 },
  zlom:         { zisk: 0.70, okno: 1.5,  hlasu: 1, priorita: 9, redit: 0 },
  klikVyber:    { zisk: 0.35, okno: 0.04, hlasu: 2, priorita: 10, redit: 0 },
  klikRozkaz:   { zisk: 0.40, okno: 0.04, hlasu: 2, priorita: 10, redit: 0 },
  klikChyba:    { zisk: 0.40, okno: 0.15, hlasu: 1, priorita: 10, redit: 0 },
  klikProvest:  { zisk: 0.60, okno: 0.3,  hlasu: 1, priorita: 10, redit: 0 },
  // kousky velitelů: jednou za bitvu, mají být poznat
  'k-prulet':   { zisk: 0.45, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-zed':      { zisk: 0.55, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-salva':    { zisk: 0.60, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-navnada':  { zisk: 0.50, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-oprava':   { zisk: 0.50, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-ruseni':   { zisk: 0.42, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-lov':      { zisk: 0.55, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  'k-slib':     { zisk: 0.55, okno: 1,    hlasu: 1, priorita: 9, redit: 0 },
  odlet:        { zisk: 0.42, okno: 0.8,  hlasu: 2, priorita: 7, redit: 0.3 },
  stitZap:      { zisk: 0.45, okno: 2,    hlasu: 1, priorita: 8, redit: 0 },
  stitPad:      { zisk: 0.60, okno: 2,    hlasu: 1, priorita: 9, redit: 0 },
  sekce:        { zisk: 0.62, okno: 0.6,  hlasu: 2, priorita: 8, redit: 0.3 },
  jadro:        { zisk: 0.95, okno: 3,    hlasu: 1, priorita: 10, redit: 0 },
  prebeh:       { zisk: 0.55, okno: 2,    hlasu: 1, priorita: 9, redit: 0 },
  cilSplnen:    { zisk: 0.45, okno: 1,    hlasu: 1, priorita: 10, redit: 0 },
  cilNesplnen:  { zisk: 0.45, okno: 1,    hlasu: 1, priorita: 10, redit: 0 },
  povyseni:     { zisk: 0.45, okno: 0.8,  hlasu: 1, priorita: 10, redit: 0 },
  nakup:        { zisk: 0.45, okno: 0.1,  hlasu: 2, priorita: 10, redit: 0 },
  psani:        { zisk: 0.09, okno: 0.045, hlasu: 2, priorita: 0, redit: 0 },
  radio:        { zisk: 0.40, okno: 0.35, hlasu: 1, priorita: 10, redit: 0 },
  radioSouper:  { zisk: 0.40, okno: 0.35, hlasu: 1, priorita: 10, redit: 0 },
}
export const MAX_HLASU = 14
/** Palebné zvuky mají vlastní strop, jinak by ve velké bitvě zaplnily všechny hlasy. */
export const PALEBNE: Druh[] = ['paprsek', 'delo', 'flak', 'tezke', 'tezkeNaraz', 'torpedo', 'torpedoLet', 'sestrel', 'zasahTorpeda']
export const MAX_PALEBNYCH = 8

export interface Hlas { id: number; druh: Druh; od: number; do: number; zisk: number }
export type Rozhodnuti =
  | { typ: 'novy'; hlas: Hlas; ukradni: number | null }
  | { typ: 'zesil'; id: number; zisk: number }
  | null

/** Hlasitost salvy podle počtu střílejících lodí a podílu zásahů (0.4..1). */
export function hlasitostSalvy(pocet = 30, zasah = 1): number {
  const p = Math.min(1, Math.log10(1 + Math.max(0, pocet)) / Math.log10(100))
  return (0.4 + 0.6 * p) * (0.75 + 0.25 * Math.min(1, Math.max(0, zasah)))
}

export class Slucovac {
  hlasy: Hlas[] = []
  private dalsi = 1
  /** kdy naposled začal který druh: okno platí, i když už ten zvuk dozněl */
  private naposled = new Map<Druh, number>()

  /** kdy = čas začátku v s (hodiny AudioContextu), sila 0..1, delka zvuku v s */
  zadej(druh: Druh, kdy: number, ted: number, delka: number, sila = 1, rychlost = 1): Rozhodnuti {
    const p = PRAVIDLA[druh]
    this.hlasy = this.hlasy.filter((h) => h.do > ted)
    const zisk = p.zisk * sila
    const okno = p.okno * Math.pow(Math.max(1, rychlost), p.redit)
    const blizky = this.hlasy.find((h) => h.druh === druh && Math.abs(kdy - h.od) < okno)
    if (blizky) {
      // hustší palba je trochu hlasitější, ale nikdy víc než +40 % nad základ
      const novy = Math.min(p.zisk * 1.4, Math.hypot(blizky.zisk, zisk * 0.5))
      if (novy <= blizky.zisk * 1.03) return null
      blizky.zisk = novy
      return { typ: 'zesil', id: blizky.id, zisk: novy }
    }
    const minule = this.naposled.get(druh)
    if (minule !== undefined && Math.abs(kdy - minule) < okno) return null
    const soubezne = this.hlasy.filter((h) => h.od < kdy + delka && h.do > kdy)
    let obet: Hlas | undefined
    const stejne = soubezne.filter((h) => h.druh === druh)
    if (stejne.length >= p.hlasu) obet = stejne.sort((a, b) => a.od - b.od)[0]
    else if (PALEBNE.includes(druh) && soubezne.filter((h) => PALEBNE.includes(h.druh)).length >= MAX_PALEBNYCH) {
      // ustoupí ta nejtišší zbraň, ne nejstarší: rozhodující zůstane slyšet
      obet = soubezne.filter((h) => PALEBNE.includes(h.druh) && h.zisk < zisk).sort((a, b) => a.zisk - b.zisk)[0]
      if (!obet) return null
    }
    else if (soubezne.length >= MAX_HLASU) {
      obet = soubezne.filter((h) => PRAVIDLA[h.druh].priorita < p.priorita)
        .sort((a, b) => PRAVIDLA[a.druh].priorita - PRAVIDLA[b.druh].priorita || a.od - b.od)[0]
      if (!obet) return null
    }
    if (obet) this.hlasy = this.hlasy.filter((h) => h !== obet)
    const hlas: Hlas = { id: this.dalsi++, druh, od: kdy, do: kdy + delka, zisk }
    this.hlasy.push(hlas)
    this.naposled.set(druh, kdy)
    return { typ: 'novy', hlas, ukradni: obet?.id ?? null }
  }

  vymaz() { this.hlasy = []; this.naposled.clear() }
}

export interface Povel { druh: Druh; za: number; sila: number; /** s; zvuk se v té době utne (let torpéda) */ trvani?: number }

/** Síla jedné lodi podle třídy střelce, nahrubo jako v pravidlech. */
const SILA: Record<Trida, number> = { stihaci: 1.85, fregaty: 1.6, torpedovci: 5.5, krizniky: 1.6, bitevni: 5.7, transporty: 0 }
/** Kolik váží jedna salva v rozhodování, která zbraň teď bitvu rozhoduje. */
export function vahaSalvy(u: Extract<Udalost, { typ: 'palba' }>, bitva: StavBitvy): number {
  const trida = bitva.svazy.find((s) => s.id === u.od)?.trida
  const dosly = u.pocet > 0 ? 1 - Math.min(1, u.sestreleno / u.pocet) : 0
  return u.pocet * u.zasah * dosly * (trida ? SILA[trida] : 1.6)
}
/** O kolik přidat rozhodující zbrani: tiché a vyšší zbraně potřebují víc, aby je nepřehlušily rány. */
const DURAZ: Record<Zbran, number> = { tezke: 1.15, torpedo: 1.3, paprsek: 1.4, flak: 1.6, delo: 1.6, miny: 1.3 }
/** Sleduje poslední 4 s boje: rozhodující zbraň zůstane naplno, ostatní ustoupí. */
export class Rozhodujici {
  private salvy: { t: number; z: Zbran; v: number }[] = []
  vymaz() { this.salvy = [] }
  /** vrátí násobek hlasitosti pro tuhle salvu: rozhodující zbraň nahoru, blízká za ní 0.7, ostatní jen kulisa 0.38 */
  salva(u: Extract<Udalost, { typ: 'palba' }>, bitva: StavBitvy): number {
    this.salvy.push({ t: u.t, z: u.zbran, v: vahaSalvy(u, bitva) })
    this.salvy = this.salvy.filter((s) => s.t > u.t - 4)
    const soucty = this.soucty(), nej = Math.max(...soucty.values())
    if (soucty.size < 2 || nej <= 0) return 1
    const dil = (soucty.get(u.zbran) ?? 0) / nej
    return dil >= 0.999 ? DURAZ[u.zbran] : dil > 0.5 ? 0.7 : 0.38
  }
  private soucty() {
    const m = new Map<Zbran, number>()
    for (const s of this.salvy) m.set(s.z, (m.get(s.z) ?? 0) + s.v)
    return m
  }
  get zbran(): Zbran | null { return [...this.soucty()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }
}

/**
 * Kdy (v sekundách přehrávání, 0..20) se flotily při průletu minou: nejmenší vzdálenost těžišť
 * při stálém unášení. null, když se v kole nemíjejí.
 */
export function casMinuti(b: StavBitvy, delka = 20): number | null {
  const stred = (strana: string) => {
    const s = b.svazy.filter((x) => x.strana === strana && x.stav === 'boj' && x.unasi)
    if (!s.length) return null
    const p = [0, 0, 0, 0]
    for (const x of s) { p[0] += x.poloha[0]; p[1] += x.poloha[2]; p[2] += x.unasi![0]; p[3] += x.unasi![1] }
    return p.map((v) => v / s.length)
  }
  const a = stred('hrac'), c = stred('souper')
  if (!a || !c) return null
  const [x, z, vx, vz] = a.map((v, i) => v - c[i]!) as [number, number, number, number]
  const vv = vx * vx + vz * vz
  if (vv < 1) return null
  const k = -(x * vx + z * vz) / vv
  return k > 0 && k < 1 ? k * delka : null
}

/** Úprava zvuku podle místa vůči kameře. */
export interface Prostor { zisk: number; vysky: number; pan: number; za: number; ladeni: number }
/** Velké rány: z dálky dorazí později a hlouběji. */
const DUNI: Druh[] = ['vybuchVelky', 'smrt', 'zasahTorpeda', 'podelna', 'sekce', 'jadro', 'tezke', 'tezkeNaraz', 'minaVybuch']
export function prostor(druh: Druh, kde: Kde, rychlost = 1): Prostor {
  const d = Math.min(1, Math.max(0, kde.dalka)), pan = Math.min(1, Math.max(-1, kde.pan))
  const duni = DUNI.includes(druh) ? Math.max(0, d - 0.35) / 0.65 : 0
  return {
    zisk: 1 - 0.4 * d,
    vysky: 9000 * Math.pow(0.07, d), // 9 kHz zblízka, ~630 Hz z druhého konce bojiště
    pan: pan * 0.75,
    za: (duni * 0.7) / Math.max(1, rychlost),
    ladeni: 1 - 0.28 * duni,
  }
}

/**
 * Vzdálenost a směr od kamery. oko = poloha kamery, vpravo = její osa x (první sloupec matrixWorld),
 * blizko/daleko = vzdálenosti, které znamenají 0 a 1.
 */
export function kdeOdKamery(bod: readonly number[], oko: readonly number[], vpravo: readonly number[], blizko = 250, daleko = 1800): Kde {
  const v = [bod[0] - oko[0], bod[1] - oko[1], bod[2] - oko[2]]
  const r = Math.hypot(v[0], v[1], v[2])
  const pan = r > 1e-6 ? (v[0] * vpravo[0] + v[1] * vpravo[1] + v[2] * vpravo[2]) / r / (Math.hypot(vpravo[0], vpravo[1], vpravo[2]) || 1) : 0
  return { dalka: Math.min(1, Math.max(0, (r - blizko) / (daleko - blizko))), pan }
}

/** Události, kvůli kterým hudba na chvíli ustoupí. */
export function dulezita(u: Udalost): boolean {
  return u.typ === 'vlajkova' || u.typ === 'zlom' || u.typ === 'kousek' || u.typ === 'posily' || u.typ === 'sekce' || (u.typ === 'miny' && u.co === 'vybuch')
}

export interface Zmena { efekt: Druh; za: number }
/** Co se během kola změnilo a záznam to jako událost nehlásí: cíle mise a přeběhnutí. */
export function zmenyKola(pred: StavBitvy, po: StavBitvy): Zmena[] {
  const ven: Zmena[] = []
  if (po.svazy.some((s) => { const m = pred.svazy.find((x) => x.id === s.id); return m && m.strana !== s.strana })) ven.push({ efekt: 'prebeh', za: 0 })
  const drive = new Map(pred.mise?.cile.map((c) => [c.id, c.stav]))
  const nove = (po.mise?.cile ?? []).filter((c) => c.stav !== 'bezi' && drive.get(c.id) !== c.stav)
  if (nove.some((c) => c.stav === 'splnen')) ven.push({ efekt: 'cilSplnen', za: ven.length * 1.4 })
  if (nove.some((c) => c.stav === 'nesplnen')) ven.push({ efekt: 'cilNesplnen', za: ven.length * 1.4 })
  return ven
}

/** Stojí na bojišti pevnost s funkčním štítem? Na začátku bitvy se ozve jeho zapnutí. */
export const maStit = (b: StavBitvy) => b.stanice?.rezim === 'pevnost' && b.stanice.sekce.some((s) => s.druh === 'stit' && s.trup > 0)

/** Co zazní na jednu událost záznamu. za = zpoždění v reálných sekundách. */
export function zvukyUdalosti(u: Udalost, bitva: StavBitvy, rychlost: number): Povel[] {
  const svaz = (id: string) => bitva.svazy.find((s) => s.id === id)
  switch (u.typ) {
    case 'palba': {
      const sila = hlasitostSalvy(u.pocet, u.zasah), r = Math.max(1, rychlost)
      // miny se ozvou vlastní událostí 'miny', tady jen doplněk scény
      if (u.zbran === 'miny') return []
      if (u.zbran === 'tezke') {
        const ven: Povel[] = [{ druh: 'tezke', za: 0, sila }]
        if (u.zasah > 0) ven.push({ druh: 'tezkeNaraz', za: letGranatu(u, bitva, r), sila })
        return ven
      }
      if (u.zbran !== 'torpedo') return [{ druh: u.zbran, za: 0, sila }]
      const doba = u.let / r
      const ven: Povel[] = [{ druh: 'torpedo', za: 0, sila }]
      if (doba > 0.7) ven.push({ druh: 'torpedoLet', za: 0.3, sila, trvani: doba - 0.3 })
      if (u.sestreleno > 0) ven.push({ druh: 'sestrel', za: doba * 0.7, sila: hlasitostSalvy(u.sestreleno, 1) })
      if (u.zasah > 0 && u.sestreleno < u.pocet) ven.push({ druh: 'zasahTorpeda', za: doba, sila })
      return ven
    }
    case 'ztrata': {
      const s = svaz(u.svaz)
      if (s?.trida === 'bitevni') return [{ druh: 'smrt', za: 0, sila: 1 }]
      if (s?.trida === 'krizniky') return [{ druh: 'vybuchVelky', za: 0, sila: 0.8 }]
      return [{ druh: 'vybuchMaly', za: 0, sila: s?.trida === 'stihaci' ? 0.55 : 0.9 }]
    }
    case 'podelna': return [{ druh: 'podelna', za: 0, sila: 1 }]
    case 'vlajkova': return [{ druh: 'smrt', za: 0, sila: 1.1 }, { druh: 'zlom', za: 0.8 / Math.max(1, rychlost), sila: 1 }]
    case 'zlom': return [{ druh: 'zlom', za: 0, sila: 1 }]
    case 'sekce': {
      const c = bitva.stanice?.sekce.find((s) => s.id === u.sekce)
      if (c?.druh === 'jadro') return [{ druh: 'jadro', za: 0, sila: 1 }]
      if (c?.druh === 'stit') return [{ druh: 'sekce', za: 0, sila: 0.8 }, { druh: 'stitPad', za: 0.25 / Math.max(1, rychlost), sila: 1 }]
      return [{ druh: 'sekce', za: 0, sila: 1 }]
    }
    case 'stanice': return [{ druh: 'stanice', za: 0, sila: 1 }]
    case 'posily': return [{ druh: 'posily', za: 0, sila: 1 }]
    case 'kousek': return [{ druh: `k-${u.kousek}`, za: 0, sila: 1 }]
    case 'odlet': return [{ druh: 'odlet', za: 0, sila: 0.9 }]
    case 'zasah': return [{ druh: 'klikRozkaz', za: 0, sila: 0.8 }]
    case 'miny': return u.co === 'vybuch' ? [{ druh: 'minaVybuch', za: 0, sila: 1 }] : u.co === 'zniceno' ? [{ druh: 'minaOdstrel', za: 0, sila: 1 }]
      : [{ druh: 'minaPolozit', za: 0, sila: 1 }, { druh: 'minaPipani', za: 0.7 / Math.max(1, rychlost), sila: 1 }]
    // určili jsme my jejich, nebo oni nás
    case 'urcen': return [{ druh: svaz(u.svaz)?.strana === 'hrac' ? 'prozrazeni' : 'urceni', za: 0, sila: 1 }]
  }
}

/** Doba letu těžkého granátu v reálných sekundách; stejný odhad, jako ho kreslí scéna. */
export function letGranatu(u: Extract<Udalost, { typ: 'palba' }>, bitva: StavBitvy, rychlost = 1): number {
  const a = bitva.svazy.find((s) => s.id === u.od)?.poloha, b = bitva.svazy.find((s) => s.id === u.na)?.poloha
  const d = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 400
  return Math.max(0.55, (Math.max(0.4, d / 330) * (0.5 + 0.5 * rychlost)) / rychlost)
}

const PING: Record<Hladina, Druh> = { [-1]: 'kontaktDole', 0: 'kontaktStred', 1: 'kontaktNahore' }
export const pingHladiny = (h: Hladina): Druh => PING[h]
/** Na začátku plánování se ozvou neurčené kontakty: nejvýš tři, po jednom. */
export function pingyKontaktu(b: StavBitvy): Povel[] {
  const hladiny = b.svazy.filter((s) => s.strana === 'souper' && s.urceny === false && s.stav === 'boj' && s.prilet <= b.kolo).map((s) => s.hladina)
  return [...new Set(hladiny)].sort((x, y) => x - y).slice(0, 3).map((h, i) => ({ druh: PING[h], za: 0.5 + i * 0.75, sila: 1 }))
}

/** Zvuky jedné události z mapy systému. 'zprava' jde vysílačkou, tu řeší index. */
export function zvukyPlavby(u: UdalostPlavby, s: StavSystemu): Povel[] {
  switch (u.typ) {
    case 'kontakt': return [{ druh: 'kontaktNovy', za: 0, sila: u.novy ? 1 : 0.7 }]
    case 'ztracen': return [{ druh: 'kontaktZtracen', za: 0, sila: 1 }]
    case 'stret': return u.stret.druh === 'prulet'
      ? [{ druh: 'stretVystraha', za: 0, sila: 1 }, { druh: 'rychlyPrulet', za: 0.9, sila: 1 }]
      : [{ druh: 'stretVystraha', za: 0, sila: 1 }]
    case 'miny': return s.uskupeni.find((x) => x.id === u.uskupeni)?.strana === 'souper' ? [] : [{ druh: 'minaVybuch', za: 0, sila: 1 }]
    case 'doplneno': return [{ druh: 'doplneni', za: 0, sila: 1 }]
    case 'prosel': return [{ druh: 'majak', za: 0, sila: 1 }]
    case 'zprava': return []
  }
}

export type StavPlavbyHudby = 'klid' | 'napeti' | 'lov'
/** Hudba mapy: nikdo v dohledu = klid, kontakt = napětí, někdo blízko = pronásledování (s hysterezí, ať neskáče). */
export function naladaPlavby(s: StavSystemu, minula: StavPlavbyHudby = 'klid'): StavPlavbyHudby {
  const nasi = s.uskupeni.filter((u) => u.strana === 'hrac')
  const zive = s.kontakty.hrac.filter((k) => !k.ztraceny)
  if (!zive.length) return 'klid'
  const nej = Math.min(...zive.flatMap((k) => nasi.map((u) => Math.hypot(
    k.videno[0] + k.rychlost[0] * k.stari - u.poloha[0], k.videno[1] + k.rychlost[1] * k.stari - u.poloha[1], k.videno[2] + k.rychlost[2] * k.stari - u.poloha[2]))))
  return nej < (minula === 'lov' ? 13 : 9) ? 'lov' : 'napeti'
}
export const STOPY_PLAVBY: Record<StavPlavbyHudby, Stopa> = { klid: 'plavba-klid', napeti: 'plavba-napeti', lov: 'plavba-lov' }

export type Stopa = 'plavba-klid' | 'plavba-napeti' | 'plavba-lov' | 'menu' | 'plan-1' | 'plan-2' | 'boj-1' | 'boj-2' | 'boj-3' | 'vitezstvi' | 'porazka' | Nalada
export type Uroven = 0 | 1 | 2

/** Každý svět má při plánování vlastní barvu. */
const PLAN: Record<Misto, Stopa> = { saturn: 'plan-1', jupiter: 'plan-2', mars: 'napeti', zeme: 'nadeje' }
export const stopaPlanu = (misto?: Misto): Stopa => (misto && PLAN[misto]) || 'plan-1'

/** Hudba podle fáze. vyhra = jak dopadla poslední bitva (undefined: žádná). null = nechat, co hraje. */
export function hudbaFaze(f: Exclude<Faze, 'prehravani'>, o: { bitva?: StavBitvy | null; vyhra?: boolean; nalada?: Nalada }): Stopa | null {
  switch (f) {
    case 'menu': return 'menu'
    case 'nahravani':
    // mapě systému vybírá hudbu system()
    case 'plavba': return null
    case 'vyprava': return o.nalada ?? (o.vyhra === false ? 'smutek' : 'nadeje')
    case 'dalka': return o.bitva ? stopaPlanu(o.bitva.misto) : null
    case 'rozestaveni':
    case 'planovani': return stopaPlanu(o.bitva?.misto)
    case 'shrnuti': return o.bitva?.konec ? (o.bitva.konec.vitez === 'hrac' ? 'vitezstvi' : 'porazka') : stopaPlanu(o.bitva?.misto)
    case 'konec': return o.bitva?.konec?.vitez === 'hrac' ? 'vitezstvi' : 'porazka'
    case 'rozhovor': return o.nalada ?? (o.vyhra === false ? 'smutek' : 'klid')
    case 'mapa': return o.nalada ?? 'nadeje'
    case 'brifink': return o.nalada ?? 'napeti'
    case 'lodenice': return o.nalada ?? 'klid'
    case 'zprava':
    case 'epilog': return o.nalada ?? (o.vyhra === false ? 'smutek' : 'nadeje')
  }
}

/** Intenzita boje na začátku kola. */
export function urovenKola(b: StavBitvy): Uroven {
  const vlajkaTrpi = b.svazy.some((s) => s.vlajkova && s.lode.filter((l) => l > 0).length < s.lode.length * 0.6)
  const zlomenych = b.svazy.filter((s) => s.stav !== 'boj').length
  if (vlajkaTrpi || zlomenych >= 2) return 2
  return b.kolo <= 2 && zlomenych === 0 ? 0 : 1
}

/** Během kola intenzita jen roste: zlom, vlajková loď, hustota událostí za poslední 4 s. */
export class Intenzita {
  private casy: number[] = []
  uroven: Uroven = 0
  zacni(u: Uroven) { this.uroven = u; this.casy = [] }
  udalost(u: Udalost, bitva: StavBitvy): Uroven {
    this.casy.push(u.t)
    this.casy = this.casy.filter((t) => t > u.t - 4)
    const vlajkova = (id: string) => !!bitva.svazy.find((s) => s.id === id)?.vlajkova
    let n: Uroven = this.uroven
    if (u.typ === 'vlajkova' || u.typ === 'zlom' || (u.typ === 'ztrata' && vlajkova(u.svaz))) n = 2
    else if (this.casy.length >= 25 && n < 1) n = 1
    else if (this.casy.length >= 90) n = 2
    this.uroven = n
    return n
  }
}
