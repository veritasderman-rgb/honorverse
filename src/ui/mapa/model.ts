/**
 * Hvězdná mapa — co se má nakreslit. ČISTÝ modul: ze seznamu uzlů a postupu
 * udělá soustavy s hloubkou, dějství, trasy a frontu. Snese libovolný počet
 * uzlů i díry v řetězu (mise, která ještě neexistuje).
 */
import {
  DEJSTVI, STRANA_UZLU, VYSKA_UZLU, type CampaignNode, type Strana,
} from '../../data/campaign'
import type { Bod } from './kamera'

/** ted = sem se má letět dál; otevrene = dostupné, ale ne na řadě */
export type Stav = 'hotovo' | 'ted' | 'otevrene' | 'zamcene'

export interface Soustava {
  id: string
  /** číslo mise; boční operace ho nemá */
  cislo: number | null
  stav: Stav
  /** pořadí dějství v DEJSTVI */
  dejstvi: number
  strana: Strana
  bocni: boolean
  requires?: string
  p: Bod
}

export interface Trasa {
  z: Soustava
  do: Soustava
  stav: Stav
}

/** trasa, kterou si hráč k misi může vybrat */
export interface NabidnutaTrasa {
  id: string
  body: Bod[]
  vybrana: boolean
  dejstvi: number
}

export interface ModelMapy {
  soustavy: Soustava[]
  trasy: Trasa[]
  /** soustava, kam se má letět dál (null = všechno splněno) */
  ted: Soustava | null
  /** indexy dějství, která mají aspoň jednu soustavu */
  dejstvi: number[]
  /** hotové a všechny mise hlavní linie */
  hotovo: number
  celkem: number
}

/** číslo hlavní mise z id (mission07 → 7); boční operace null */
export function cisloMise(id: string): number | null {
  const m = /^mission(\d+)$/.exec(id)
  return m ? Number(m[1]) : null
}

function dejstviUzlu(n: CampaignNode, podle: Map<string, CampaignNode>, hloubka = 0): number {
  const c = cisloMise(n.id)
  if (c !== null) {
    const i = DEJSTVI.findIndex(d => c >= d.od && c <= d.do)
    return i < 0 ? DEJSTVI.length - 1 : i
  }
  const z = n.requires ? podle.get(n.requires) : undefined
  return z && hloubka < 40 ? dejstviUzlu(z, podle, hloubka + 1) : 0
}

/** id → 0..1, stálé mezi spuštěními */
export function podil(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  return ((h ^ (h >>> 13)) >>> 0) % 10007 / 10007
}

/** souřadnice mapy → svět */
export const doSveta = (x: number, y: number, vyska: number): Bod => [x - 500, vyska, (y - 300) * 1.12]

export function postavModel(
  uzly: readonly CampaignNode[], hotove: ReadonlySet<string>, dostupna: (n: CampaignNode) => boolean,
): ModelMapy {
  const podle = new Map(uzly.map(n => [n.id, n]))
  const volne = uzly.filter(n => !hotove.has(n.id) && dostupna(n))
  // boční operace nikdy nepředběhne hlavní linii. Na řadě je první volná mise
  // ZA nejdál splněnou: starý postup bez akademie (mise 0) nesmí hráče po
  // misi 11 poslat zpátky na výcvik
  const nejdal = Math.max(-1, ...[...hotove].map(id => cisloMise(id) ?? -1))
  const hlavniVolne = volne.filter(n => !n.optional)
  const ted = hlavniVolne.find(n => (cisloMise(n.id) ?? Infinity) > nejdal) ?? hlavniVolne[0] ?? volne[0]
  const soustavy = uzly.map((n): Soustava => {
    const dejstvi = dejstviUzlu(n, podle)
    const vyska = VYSKA_UZLU[n.id] ?? DEJSTVI[dejstvi].vyska + (podil(n.id) - 0.5) * 44
    return {
      id: n.id, cislo: cisloMise(n.id), dejstvi,
      stav: hotove.has(n.id) ? 'hotovo' : n === ted ? 'ted' : dostupna(n) ? 'otevrene' : 'zamcene',
      strana: STRANA_UZLU[n.id] ?? 'pomezi',
      bocni: n.optional === true, requires: n.requires,
      p: doSveta(n.x, n.y, vyska),
    }
  })
  const s = new Map(soustavy.map(x => [x.id, x]))
  const trasy: Trasa[] = []
  for (const x of soustavy) {
    const z = x.requires ? s.get(x.requires) : undefined
    if (z) trasy.push({ z, do: x, stav: x.stav })
  }
  const hlavni = soustavy.filter(x => !x.bocni)
  return {
    soustavy, trasy,
    ted: ted ? s.get(ted.id)! : null,
    dejstvi: DEJSTVI.map((_, i) => i).filter(i => soustavy.some(x => x.dejstvi === i)),
    hotovo: hlavni.filter(x => x.stav === 'hotovo').length,
    celkem: hlavni.length,
  }
}

/** komu soustava patří teď: dobyté soustavy druhé války přecházejí pod Avalon */
export const vlastnik = (s: Soustava): Strana =>
  s.strana === 'dorada' && s.stav === 'hotovo' && s.dejstvi >= 2 ? 'avalon' : s.strana

/** body mírně prohnuté trasy mezi dvěma soustavami (n úseků) */
export function krivka(a: Bod, b: Bod, n = 20): Bod[] {
  const dx = b[0] - a[0], dz = b[2] - a[2]
  // prohnutí do strany a trochu nahoru, ať má koridor objem
  const s: Bod = [(a[0] + b[0]) / 2 - dz * 0.1, (a[1] + b[1]) / 2 + Math.hypot(dx, dz) * 0.09, (a[2] + b[2]) / 2 + dx * 0.1]
  return Array.from({ length: n + 1 }, (_, i): Bod => {
    const u = i / n, v = 1 - u
    const k = (o: 0 | 1 | 2): number => v * v * a[o] + 2 * u * v * s[o] + u * u * b[o]
    return [k(0), k(1), k(2)]
  })
}

/** fronta: oblouk napříč trasou těsně před soustavou, kam se letí */
export function fronta(m: ModelMapy, n = 24): Bod[] {
  const t = m.trasy.find(x => x.do === m.ted)
  if (!t || !m.ted || m.ted.bocni) return []
  const c = krivka(t.z.p, t.do.p, 20)
  const s = c[11], e = c[14]
  const delka = Math.hypot(e[0] - s[0], e[2] - s[2]) || 1
  const fx = (e[0] - s[0]) / delka, fz = (e[2] - s[2]) / delka
  const R = 105
  return Array.from({ length: n + 1 }, (_, i): Bod => {
    const a = (i / n - 0.5) * 1.9
    const vpred = (Math.cos(a) - 1) * R, bok = Math.sin(a) * R
    return [s[0] + fx * vpred - fz * bok, s[1], s[2] + fz * vpred + fx * bok]
  })
}

/** těžiště strany v dějství, sem patří její jméno */
export function oblasti(m: ModelMapy, dejstvi: number | null): { strana: Strana; p: Bod }[] {
  const vysl: { strana: Strana; p: Bod }[] = []
  for (const strana of ['avalon', 'pomezi', 'kaledon', 'dorada'] as const) {
    const zde = m.soustavy.filter(s => s.strana === strana && (dejstvi === null || s.dejstvi === dejstvi))
    if (zde.length === 0) continue
    // největší shluk: soustava s nejvíc sousedy téže strany a její okolí
    const okoli = (s: Soustava): Soustava[] => zde.filter(o => Math.hypot(o.p[0] - s.p[0], o.p[2] - s.p[2]) < 260)
    const shluk = zde.map(okoli).reduce((a, b) => (b.length > a.length ? b : a))
    const k = (o: 0 | 1 | 2): number => shluk.reduce((a, s) => a + s.p[o], 0) / shluk.length
    vysl.push({ strana, p: [k(0), k(1) - 14, k(2)] })
  }
  return vysl
}
