/** Rozhodování o zvucích bez AudioContextu: slučování, limit hlasů, hlasitost, hudba podle průběhu. */
import type { Kousek, Misto, StavBitvy, Udalost } from '../jadro/typy'
import type { Faze } from '../hra/hra'
import type { Efekt, Kde, Nalada } from './smlouva'

export type Druh =
  | 'paprsek' | 'delo' | 'flak' | 'torpedo' | 'zasahTorpeda' | 'podelna'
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
  flak:         { zisk: 0.30, okno: 0.22, hlasu: 2, priorita: 1, redit: 1 },
  delo:         { zisk: 0.36, okno: 0.16, hlasu: 3, priorita: 2, redit: 1 },
  paprsek:      { zisk: 0.40, okno: 0.14, hlasu: 4, priorita: 3, redit: 0.8 },
  torpedo:      { zisk: 0.34, okno: 0.35, hlasu: 2, priorita: 3, redit: 0.8 },
  vybuchMaly:   { zisk: 0.42, okno: 0.11, hlasu: 4, priorita: 4, redit: 0.8 },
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
    const soubezne = this.hlasy.filter((h) => h.od < kdy + delka && h.do > kdy)
    let obet: Hlas | undefined
    const stejne = soubezne.filter((h) => h.druh === druh)
    if (stejne.length >= p.hlasu) obet = stejne.sort((a, b) => a.od - b.od)[0]
    else if (soubezne.length >= MAX_HLASU) {
      obet = soubezne.filter((h) => PRAVIDLA[h.druh].priorita < p.priorita)
        .sort((a, b) => PRAVIDLA[a.druh].priorita - PRAVIDLA[b.druh].priorita || a.od - b.od)[0]
      if (!obet) return null
    }
    if (obet) this.hlasy = this.hlasy.filter((h) => h !== obet)
    const hlas: Hlas = { id: this.dalsi++, druh, od: kdy, do: kdy + delka, zisk }
    this.hlasy.push(hlas)
    return { typ: 'novy', hlas, ukradni: obet?.id ?? null }
  }

  vymaz() { this.hlasy = [] }
}

export interface Povel { druh: Druh; za: number; sila: number }

/** Úprava zvuku podle místa vůči kameře. */
export interface Prostor { zisk: number; vysky: number; pan: number; za: number; ladeni: number }
/** Velké rány: z dálky dorazí později a hlouběji. */
const DUNI: Druh[] = ['vybuchVelky', 'smrt', 'zasahTorpeda', 'podelna', 'sekce', 'jadro']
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
  return u.typ === 'vlajkova' || u.typ === 'zlom' || u.typ === 'kousek' || u.typ === 'posily' || u.typ === 'sekce'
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
      const sila = hlasitostSalvy(u.pocet, u.zasah)
      if (u.zbran === 'miny') return []
      if (u.zbran !== 'torpedo') return [{ druh: u.zbran === 'tezke' ? 'delo' : u.zbran, za: 0, sila }]
      const ven: Povel[] = [{ druh: 'torpedo', za: 0, sila }]
      if (u.zasah > 0 && u.sestreleno < u.pocet) ven.push({ druh: 'zasahTorpeda', za: u.let / Math.max(1, rychlost), sila })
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
    case 'miny': return u.co === 'vybuch' ? [{ druh: 'vybuchVelky', za: 0, sila: 0.7 }] : u.co === 'zniceno' ? [{ druh: 'vybuchMaly', za: 0, sila: 0.5 }] : []
    case 'urcen': return [{ druh: 'klikVyber', za: 0, sila: 0.6 }]
  }
}

export type Stopa = 'menu' | 'plan-1' | 'plan-2' | 'boj-1' | 'boj-2' | 'boj-3' | 'vitezstvi' | 'porazka' | Nalada
export type Uroven = 0 | 1 | 2

/** Každý svět má při plánování vlastní barvu. */
const PLAN: Record<Misto, Stopa> = { saturn: 'plan-1', jupiter: 'plan-2', mars: 'napeti', zeme: 'nadeje' }
export const stopaPlanu = (misto?: Misto): Stopa => (misto && PLAN[misto]) || 'plan-1'

/** Hudba podle fáze. vyhra = jak dopadla poslední bitva (undefined: žádná). null = nechat, co hraje. */
export function hudbaFaze(f: Exclude<Faze, 'prehravani'>, o: { bitva?: StavBitvy | null; vyhra?: boolean; nalada?: Nalada }): Stopa | null {
  switch (f) {
    case 'menu': return 'menu'
    case 'nahravani': return null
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
