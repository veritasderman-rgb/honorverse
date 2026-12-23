/**
 * Bojová kamera — zvukový plán záběru: co a kdy má zaznít. ČISTÝ modul, časy
 * bere z téhož časového plánu jako obraz. Přehrává ho zvuk.ts.
 */
import {
  DELKA, ENERGIE, FLOTILA, KAPITULACE, odpalLodi, oknoPaprsku, planSalvy, PLOSINY_PREDEHRA, SKOK, STRIHY, TEZKY, ZNICENI,
} from './casovani'
import { vyberLode } from './flotila'
import type { Kandidat } from './rozhodujici'

export type DruhZvuku =
  | 'sum' | 'odpal' | 'prulet' | 'protiraketa' | 'bodova' | 'hlavice' | 'stit' | 'trup'
  | 'vybuch' | 'lom' | 'umlceni' | 'majak' | 'nabijeni' | 'paprsek' | 'plosina' | 'nabeh' | 'skok'

export interface Zvuk {
  t: number
  druh: DruhZvuku
  /** hlasitost 0–1 */
  sila: number
  /** délka u táhlých zvuků (s) */
  delka?: number
  /** strana −1 vlevo, 1 vpravo */
  pan?: number
}

/** tytéž zvuky blíž u sebe splynou v jeden (s) */
const SPLYNOU = 0.05
/** víc zdrojů naráz telefon neutáhne a stejně by to byl jen hluk */
export const MAX_ZVUKU = 48

/** seřadí, slije souběhy téhož druhu a ubere nejslabší nad strop */
export function uprav(z: readonly Zvuk[]): Zvuk[] {
  const ven: Zvuk[] = []
  const posledni = new Map<DruhZvuku, Zvuk>()
  for (const x of [...z].sort((a, b) => a.t - b.t)) {
    const pred = posledni.get(x.druh)
    if (pred && x.t - pred.t < SPLYNOU) pred.sila = Math.min(1, pred.sila + x.sila * 0.25)
    else {
      const novy = { ...x }
      ven.push(novy)
      posledni.set(x.druh, novy)
    }
  }
  if (ven.length <= MAX_ZVUKU) return ven
  const prah = ven.map(x => x.sila).sort((a, b) => b - a)[MAX_ZVUKU - 1]
  return ven.filter(x => x.sila >= prah).slice(0, MAX_ZVUKU)
}

/** zásah: nejdřív zapraská štít, hned po něm trup */
const zasah = (t: number, sila: number, pan = 0): Zvuk[] => [
  { t, druh: 'hlavice', sila: 0.7 * sila, pan: -0.3 + pan },
  { t: t + 0.03, druh: 'stit', sila: 0.6 * sila, pan },
  { t: t + 0.09, druh: 'trup', sila, pan },
]

export function zvukyZaberu(k: Kandidat, strop = 26): Zvuk[] {
  const z: Zvuk[] = []
  switch (k.typ) {
    case 'salva': {
      const v = k.salva
      const o = v.plosiny ? PLOSINY_PREDEHRA : 0
      z.push({ t: 0, druh: 'sum', sila: 0.5, delka: STRIHY[1] + o })
      if (v.plosiny) z.push({ t: 0.35, druh: 'plosina', sila: 0.7 }, { t: 0.75, druh: 'plosina', sila: 0.5 })
      // plný bok má vždy stejnou celkovou hlasitost, ať jde o tři rakety nebo čtyřicet
      const h = Math.min(0.9, 2.2 / Math.sqrt(Math.max(4, v.raket)))
      for (const x of planSalvy(v.osudy, v.salvoId)) {
        z.push({ t: o + x.odpal, druh: 'odpal', sila: h, pan: x.sachta / Math.max(1, v.raket - 1) - 0.5 })
        const t = o + x.konec
        if (x.osud === 'cm') z.push({ t: t - 0.95, druh: 'protiraketa', sila: 0.35, pan: 0.4 }, { t, druh: 'vybuch', sila: 0.35, pan: 0.2 })
        else if (x.osud === 'pdlc') z.push({ t: t - 0.2, druh: 'bodova', sila: 0.5, pan: 0.3 }, { t, druh: 'vybuch', sila: 0.4 })
        else if (x.osud === 'klin' || x.osud === 'navnada') z.push({ t, druh: 'vybuch', sila: 0.45 })
        else if (x.osud === 'mimo') z.push({ t, druh: 'hlavice', sila: 0.5, pan: -0.4 })
        else if (x.osud === 'zasah') z.push(...zasah(t, 0.8, 0.15))
      }
      // u cíle hučí jeho loď: po zásazích nezbude mrtvé ticho
      z.push({ t: o + STRIHY[2] - 0.2, druh: 'sum', sila: 0.4, delka: DELKA - STRIHY[2] })
      z.push({ t: o + STRIHY[1] - 0.15, druh: 'prulet', sila: 0.8, delka: STRIHY[2] - STRIHY[1] + 0.3 })
      break
    }
    case 'udalost': {
      const u = k.udalost
      if (u.druh === 'kapitulace') {
        z.push({ t: 0, druh: 'sum', sila: 0.7, delka: KAPITULACE.klinDo + 0.2 })
        z.push({ t: KAPITULACE.klinOd, druh: 'umlceni', sila: 0.8, delka: 1.6 })
        for (const t of [KAPITULACE.svetla, KAPITULACE.svetla + 1.2]) z.push({ t, druh: 'majak', sila: 0.35 })
        break
      }
      const c = u.druh === 'zniceni' ? ZNICENI : TEZKY
      const rana = (t: number, pan: number): Zvuk[] => u.energie
        ? [{ t, druh: 'paprsek', sila: 0.6, delka: 0.5, pan }, { t: t + 0.05, druh: 'trup', sila: 0.8, pan }] : zasah(t, 0.9, pan)
      z.push({ t: 0, druh: 'sum', sila: 0.6, delka: 1.4 })
      c.hlavice.forEach((t, i) => { z.push(...rana(t, (i - 1) * 0.3)) })
      c.vybuchy.forEach((t, i) => { z.push({ t, druh: 'vybuch', sila: 0.45 + 0.05 * i, pan: ((i * 5) % 6) / 5 - 0.5 }) })
      if (u.druh === 'zniceni') z.push({ t: ZNICENI.klinOd, druh: 'umlceni', sila: 0.6, delka: 0.7 }, { t: ZNICENI.lom, druh: 'lom', sila: 1 })
      break
    }
    case 'energie': {
      z.push({ t: 0, druh: 'sum', sila: 0.5, delka: ENERGIE.delka - 1 }, { t: 0.25, druh: 'nabijeni', sila: 0.6, delka: ENERGIE.paprsek - 0.25 })
      const n = Math.min(8, k.energie.zbrani)
      for (let i = 0; i < n; i++) {
        const [od, do_] = oknoPaprsku(i)
        z.push({ t: od, druh: 'paprsek', sila: 0.75 / Math.sqrt(n), delka: do_ - od, pan: n > 1 ? i / (n - 1) - 0.5 : 0 })
      }
      z.push({ t: ENERGIE.strihy[2] + 0.05, druh: 'stit', sila: 0.7 })
      for (const [i, t] of [0.12, 0.4, 0.72, 1.1, 1.55].entries()) z.push({ t: ENERGIE.strihy[2] + t, druh: i % 2 ? 'vybuch' : 'trup', sila: 0.8 - i * 0.08, pan: 0.3 - i * 0.15 })
      break
    }
    case 'skok':
      z.push(
        { t: 0, druh: 'sum', sila: 0.8, delka: SKOK.skok },
        { t: SKOK.nabeh, druh: 'nabeh', sila: 0.8, delka: SKOK.skok - SKOK.nabeh },
        { t: SKOK.skok, druh: 'skok', sila: 1 },
      )
      break
    case 'flotila': {
      const { nase, jejich } = vyberLode(k.flotila, strop)
      z.push({ t: 0, druh: 'sum', sila: 0.9, delka: FLOTILA.strihy[2] })
      nase.forEach((_, i) => { z.push({ t: odpalLodi(i, nase.length), druh: 'odpal', sila: 0.55, pan: i / Math.max(1, nase.length - 1) - 0.5 }) })
      z.push({ t: FLOTILA.strihy[1] - 0.1, druh: 'prulet', sila: 0.9, delka: FLOTILA.strihy[2] - FLOTILA.strihy[1] + 0.4 })
      jejich.forEach((_, i) => {
        const t = FLOTILA.dopad + (i * 0.37) % 1.3
        z.push({ t: t - 0.3, druh: 'bodova', sila: 0.3, pan: ((i * 7) % 5) / 4 - 0.5 }, { t, druh: i % 3 ? 'vybuch' : 'hlavice', sila: 0.5, pan: ((i * 3) % 5) / 4 - 0.5 })
      })
      break
    }
  }
  return uprav(z)
}
