/**
 * Soupeři v Dobývání Pomezí. Hrají podle stejných pravidel jako hráč (jen
 * obtížnost jim mění příjmy) a vidí jen to, co mají na dohled. Rozkaz k letu
 * dávají na konci kola, takže ho hráč vidí a stihne odpovědět.
 */
import { silaLodi, silaPevnosti } from './boj'
import { BUDOVY, CENA_BUDOVY, CENA_OSADY, LODE, SPRAVA, TECHY, TRIDY } from './data'
import {
  bilance, frakce, lodeV, nepratele, osad, posli, trasa, uroven, vidi, vlastni, volniLide, vyzkoumej, zadejLod, zadejStavbu,
} from './pravidla'
import { nahoda, skoky } from './svet'
import type { Budova, Lod, StavPomezi, Strana } from './typy'

/** obrana soustavy, jak ji strana vidí */
function obrana(s: StavPomezi, k: Strana, i: number): number {
  const x = s.soustavy[i]
  return s.lode.filter(l => l.kde === i && nepratele(s, k, l.strana)).reduce((n, l) => n + silaLodi(s, l), 0)
    + (x.vlastnik && nepratele(s, k, x.vlastnik) ? silaPevnosti(uroven(x, 'pevnost')) : 0)
}

function hospodar(s: StavPomezi, k: Strana): void {
  const f = frakce(s, k)
  for (const t of TECHY) if (vyzkoumej(s, k, k === 'korzari' ? 'pohon' : t) === null) break
  const moje = vlastni(s, k).sort((a, b) => (b.domov === k ? 1 : 0) - (a.domov === k ? 1 : 0) || a.id - b.id)
  const b = bilance(s, k)
  const volno = volniLide(s, k)
  const rozpracovano = (co: Budova): boolean => s.stavby.some(t => t.strana === k && t.druh === 'budova' && t.budova === co)
  const zkus = (co: Budova, strop = 3): boolean => !rozpracovano(co) && [...moje]
    .sort((p, q) => (co === 'dul' ? q.ruda - p.ruda : co === 'rafinerie' ? q.plyn - p.plyn : 0) || uroven(p, co) - uroven(q, co))
    .some(x => uroven(x, co) < strop && CENA_BUDOVY[co][uroven(x, co)] !== undefined && zadejStavbu(s, k, x.id, co) === null)
  const domov = moje[0]
  if (!domov) return
  if (volno < 12) zkus('habitat')
  if (b.palivo < 5) zkus('rafinerie')
  if (b.ruda < 20 + s.kolo) zkus('dul')
  const lod = Math.max(...moje.map(x => uroven(x, 'lodenice')))
  if (lod < (s.kolo > 24 ? 3 : s.kolo > 10 ? 2 : 1)) zkus('lodenice')
  if (s.kolo > 12 && !uroven(domov, 'pevnost')) zadejStavbu(s, k, domov.id, 'pevnost')
  if (s.kolo > 7 && k !== 'korzari' && !moje.some(x => uroven(x, 'laborator'))) zkus('laborator', 1)
  // lodě: největší, na kterou je; ruda na osadu zůstává stranou
  const rezerva = moje.length < 4 ? CENA_OSADY : 0
  for (const x of moje) {
    for (const t of [...TRIDY[k]].reverse()) {
      if (f.ruda - LODE[t].ruda < rezerva || volniLide(s, k) - LODE[t].lide < (moje.length < 4 ? SPRAVA : 0)) continue
      if (zadejLod(s, k, x.id, t) === null) break
    }
  }
}

function velitel(s: StavPomezi, k: Strana): void {
  const videno = vidi(s, k)
  const moje = s.lode.filter(l => l.strana === k)
  if (!moje.length) return
  for (const kde of new Set(moje.map(l => l.kde))) if (!s.soustavy[kde].vlastnik) osad(s, k, kde)
  const domov = s.soustavy.find(x => x.domov === k)!
  const sila = (ls: readonly Lod[]): number => ls.reduce((n, l) => n + silaLodi(s, l), 0)
  const bojeschopna = (l: Lod): boolean => l.trup > 0.5 && l.zasoby > 0.35
  // poškozené domů, opravit
  const dilna = vlastni(s, k).filter(x => uroven(x, 'lodenice'))
  const volne: Lod[] = []
  for (const l of moje) {
    l.cil = null
    if (bojeschopna(l)) { volne.push(l); continue }
    const kam = dilna.map(x => ({ x, t: trasa(s, k, l.kde, x.id) })).filter(a => a.x.id === l.kde || a.t.length)
      .sort((p, q) => p.t.length - q.t.length)[0]
    if (kam && kam.x.id !== l.kde) posli(s, k, [l.id], kam.x.id)
  }
  // ohrožené vlastní soustavy: kdo je blízko a stačí na to, jde bránit
  const hrozby = vlastni(s, k).map(x => ({
    x, h: s.lode.filter(l => nepratele(s, k, l.strana) && l.strana !== 'nikdo' && videno.has(l.kde)
      && (l.cil === x.id || (l.kde !== x.id && x.sousedi.includes(l.kde)))).reduce((n, l) => n + silaLodi(s, l), 0),
  })).filter(a => a.h > 0).sort((p, q) => (q.x === domov ? 1 : 0) - (p.x === domov ? 1 : 0) || q.h - p.h)
  for (const { x, h } of hrozby) {
    let mam = silaPevnosti(uroven(x, 'pevnost'))
    for (const l of [...volne].sort((p, q) => trasa(s, k, p.kde, x.id).length - trasa(s, k, q.kde, x.id).length)) {
      if (mam > h * 1.1) break
      const t = trasa(s, k, l.kde, x.id)
      if (l.kde !== x.id && (!t.length || t.length > 2)) continue
      mam += silaLodi(s, l)
      if (l.kde !== x.id) posli(s, k, [l.id], x.id)
      volne.splice(volne.indexOf(l), 1)
    }
  }
  if (!volne.length) return
  // osadníci: slabší lodě berou prázdné soustavy
  const lide = volniLide(s, k) >= SPRAVA && frakce(s, k).ruda >= CENA_OSADY * 0.6
  const zabrane = new Set<number>()
  for (const l of [...volne].sort((a, b) => silaLodi(s, a) - silaLodi(s, b)).slice(0, 2)) {
    if (!lide) break
    const c = s.soustavy.filter(x => !x.vlastnik && videno.has(x.id) && !zabrane.has(x.id) && obrana(s, k, x.id) === 0)
      .map(x => ({ x, d: trasa(s, k, l.kde, x.id).length })).filter(a => a.d > 0 && a.d <= 3)
      .sort((p, q) => p.d - q.d || q.x.ruda + q.x.plyn - p.x.ruda - p.x.plyn)[0]
    if (!c) continue
    zabrane.add(c.x.id)
    posli(s, k, [l.id], c.x.id)
    volne.splice(volne.indexOf(l), 1)
  }
  if (!volne.length) return
  // úderný svaz: kde je nejvíc síly, tam se sbírá zbytek
  const kupy = [...new Set(volne.map(l => l.kde))].map(kde => ({ kde, lode: volne.filter(l => l.kde === kde) }))
    .sort((a, b) => sila(b.lode) - sila(a.lode))
  const svaz = kupy[0]
  const d = skoky(s.soustavy, svaz.kde)
  const odvaha = k === 'korzari' ? 1.15 : k === 'dorada' ? 1.3 : 1.5
  const cile = s.soustavy.filter(x => x.vlastnik !== k && videno.has(x.id) && (!x.vlastnik || nepratele(s, k, x.vlastnik)))
    .map(x => {
      const o = obrana(s, k, x.id)
      const cena = 3 + BUDOVY.reduce((n, b) => n + uroven(x, b), 0) + x.ruda + x.plyn
        + (x.vlastnik ? 3 : 0) + (k === 'korzari' ? 2 * uroven(x, 'dul') : 0)
      return { x, o, skore: cena / (1 + 0.6 * d[x.id]) * (0.85 + 0.3 * nahoda(s)) }
    })
    .filter(a => sila(svaz.lode) > a.o * odvaha && trasa(s, k, svaz.kde, a.x.id).length > 0)
    .sort((a, b) => b.skore - a.skore)
  // první kola jsou klidná: hráč se stihne usadit
  const cil = cile.find(a => a.x.vlastnik === null || s.kolo >= (s.obtiznost === 'tezka' ? 6 : 9))
  const zasoba = frakce(s, k).palivo > svaz.lode.reduce((n, l) => n + LODE[l.trida].vaha, 0) * 1.2
  if (cil && zasoba && (cil.x.vlastnik || lide)) posli(s, k, svaz.lode.map(l => l.id), cil.x.id)
  for (const kupa of kupy.slice(1)) posli(s, k, kupa.lode.map(l => l.id), svaz.kde)
}

export function naplanuj(s: StavPomezi, k: Strana): void {
  velitel(s, k)
  hospodar(s, k)
  // kdo stojí na neobsazené a má na osadu, bere ji hned
  for (const x of s.soustavy) if (!x.vlastnik && lodeV(s, x.id, k).length) osad(s, k, x.id)
}
