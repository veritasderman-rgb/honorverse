/** Rozhodování o zvucích bez AudioContextu: slučování, limit hlasů, hlasitost, hudba podle průběhu. */
import type { StavBitvy, Udalost } from '../jadro/typy'

export type Druh =
  | 'paprsek' | 'delo' | 'flak' | 'torpedo' | 'zasahTorpeda' | 'podelna'
  | 'vybuchMaly' | 'vybuchVelky' | 'smrt' | 'zlom' | 'posily' | 'stanice'
  | 'klikVyber' | 'klikRozkaz' | 'klikChyba' | 'klikProvest'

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

/** Co zazní na jednu událost záznamu. za = zpoždění v reálných sekundách. */
export function zvukyUdalosti(u: Udalost, bitva: StavBitvy, rychlost: number): Povel[] {
  const svaz = (id: string) => bitva.svazy.find((s) => s.id === id)
  switch (u.typ) {
    case 'palba': {
      const sila = hlasitostSalvy(u.pocet, u.zasah)
      if (u.zbran !== 'torpedo') return [{ druh: u.zbran, za: 0, sila }]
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
    case 'sekce': return [{ druh: 'vybuchVelky', za: 0, sila: 1 }]
    case 'stanice': return [{ druh: 'stanice', za: 0, sila: 1 }]
    case 'posily': return [{ druh: 'posily', za: 0, sila: 1 }]
    case 'kousek': return [{ druh: 'posily', za: 0, sila: 1 }]
    case 'odlet': return [{ druh: 'stanice', za: 0, sila: 0.7 }]
    case 'zasah': return [{ druh: 'klikRozkaz', za: 0, sila: 0.8 }]
  }
}

export type Stopa = 'menu' | 'plan-1' | 'plan-2' | 'boj-1' | 'boj-2' | 'boj-3' | 'vitezstvi' | 'porazka'
export type Uroven = 0 | 1 | 2

/** Plánovací skladby se střídají po třech kolech. */
export const stopaPlanu = (kolo: number): Stopa => (Math.floor((Math.max(1, kolo) - 1) / 3) % 2 ? 'plan-2' : 'plan-1')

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
