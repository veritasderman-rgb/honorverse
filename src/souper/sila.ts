/** Ocenění bojiště pro plánovač: kolik má která strana v ruce a jak dobře stojí na příští kolo. */
import { MINY, PALBA, POLE_BITVY, TEMPO, TEMPO_VELIKOST, TRIDY } from '../jadro/data'
import { sectiVysledek } from '../jadro/kolo'
import type { StavBitvy, Strana, Svaz } from '../jadro/typy'
import { salv, tlak, zbraneSvazu } from './zbrane'
export { tlak }
import { hodnotaCilu, odchod, unik, VAHA_CILE } from './cile'

export const druha = (s: Strana): Strana => (s === 'hrac' ? 'souper' : 'hrac')
export const zivych = (s: Svaz) => { let n = 0; for (const l of s.lode) if (l > 0) n++; return n }
export const vzdal = (a: { poloha: readonly number[] }, b: { poloha: readonly number[] }) => Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[1] - b.poloha[1], a.poloha[2] - b.poloha[2])

/** Zdraví svazu v lodích (načatá loď je díl lodi). */
const zdravi = (s: Svaz) => { let n = 0; for (const l of s.lode) n += l > 0 ? 0.3 + 0.7 * l : 0; return n }
/** Cena jedné lodi: výdrž a palebná síla dohromady. */
export const cena = (s: Svaz) => { const d = TRIDY[s.trida]; return d.trup + d.sila * 80 }

/** Váhy ocenění, vyladěné soubojem plánovače se sebou samým. */
export const VAHY = { /** pád vlajkové je prohra bitvy: díl celé síly, kolik z toho za ohrožení v příštím kole */ vlajka: 0.07, ohrozeni: 0.03, /** jak moc vadí svaz obětovaný bez užitku a jak moc stojí za to držet sestavu */ zly: 0.18, sestava: 0.045, moralka: 0.6, postaveni: 1, stanice: 0.1, drzeni: 0.06, /** hodnota nevystřelené salvy, určení kontaktu, minového pole v cestě a tlaku na rozhodnutí */ munice: 1.2, pruzkum: 0.02, miny: 0.3, spad: 0.3 }
/** Hodnota stavu pro stranu: kladná = vede. Jednotka je zhruba bod trupu. `setri` = kolikrát víc váží vlastní ztráty než cizí. */
export function hodnota(po: StavBitvy, strana: Strana, posledni: boolean, w: typeof VAHY = VAHY, setri = 1): number {
  const h: Record<Strana, number> = { hrac: 0, souper: 0 }
  const boj: { s: Svaz; n: number }[] = [], ustupuje = po.mise?.zamer === 'ustup', vlajky: Boj = []
  let meritko = 0
  for (const s of po.svazy) {
    if (s.prilet > po.kolo) continue
    const c = cena(s), plno = s.lode.length * c
    meritko += plno
    const pryc = po.mise && s.strana === 'hrac' ? odchod(po.mise, s) : null
    if (pryc !== null && s.stav !== 'utek') h.hrac += zdravi(s) * c * VAHA_CILE.odchod * pryc
    if (s.odletel) { h[s.strana] += zdravi(s) * c * (ustupuje && s.strana === 'souper' ? 1 + VAHA_CILE.unik : 1); continue }
    const zije = s.stav === 'boj', n = s.stav === 'pryc' ? 0 : zdravi(s)
    // vzbouření vlastní lidé: pro hráče je každá jejich loď ztráta, ne zisk; jejich palba se jako hrozba počítá dál
    if (s.vlastni && s.strana === 'souper' && strana === 'hrac') { h.hrac += n * c * 0.5; if (zije && n > 0) boj.push({ s, n }); continue }
    h[s.strana] += n * c * (zije ? 0.45 + 0.55 * Math.min(1, s.moralka / 75) : 0.12)
    if (ustupuje && zije && s.strana === 'souper') h.souper += n * c * VAHA_CILE.unik * unik(s)
    if (s.vlajkova) vlajky.push({ s, n: zije ? n : 0 })
    if (zije && n > 0) boj.push({ s, n })
  }
  for (const a of boj) for (const z of zbraneSvazu(a.s)) if (z.plno !== null) h[a.s.strana] += salv(a.s, z) * a.n * z.sila * PALBA.torpedo.doba * TEMPO * w.munice * Math.max(0, 1 - po.kolo / (po.maxKol * 0.8))
  for (const { s } of boj) if (s.strana !== strana && s.urceny !== false) h[strana] += s.lode.length * cena(s) * w.pruzkum
  if (po.miny?.length) h[strana] += pasti(po, strana, boj) * w.miny
  // postavení na příští kolo: každý svaz pálí na cíl, kterému ublíží nejvíc
  const tempo = po.mise ? 1 : TEMPO_VELIKOST[po.velikost]
  for (const a of boj) {
    let nej = 0
    for (const b of boj) if (b.s.strana !== a.s.strana && !(b.s.vlastni && a.s.strana === 'hrac')) {
      const t = Math.min(tempo * tlak(a.s, a.n, b.s), b.n * TRIDY[b.s.trida].trup) * (b.s.vlajkova ? 1.5 : 1)
      if (t > nej) nej = t
    }
    h[a.s.strana] += nej * w.postaveni
  }
  // v průletu není čas na nic jiného než na ztráty: soupeř si vlajku hlídá stejně jako ve volné bitvě
  if (!po.mise || (po.mise.prulet && strana === 'souper')) for (const { s, n } of vlajky) {
    h[s.strana] += meritko * w.vlajka * (n > 0 ? Math.min(1, n / s.lode.length + 0.15) * (0.3 + 0.7 * Math.min(1, s.moralka / 55)) : -1)
    if (n <= 0 || s.strana !== strana) continue
    let rana = 0
    for (const a of boj) if (a.s.strana !== strana) rana += tempo * tlak(a.s, a.n, s)
    h[strana] -= meritko * w.ohrozeni * Math.min(1.3, rana / (n * TRIDY[s.trida].trup))
  }
  const st = po.stanice.rezim === 'zadna' ? 0 : po.stanice.obsazeni * 0.01 * meritko * w.stanice + (po.stanice.drzi === 'hrac' ? 1 : po.stanice.drzi === 'souper' ? -1 : 0) * meritko * w.drzeni
  h.hrac += st
  let v = h[strana] * setri - h[druha(strana)]
  if (!po.mise && po.kolo > 3) v += spad(po, strana, boj) * meritko * w.spad * Math.min(1, po.kolo / po.maxKol)
  if (po.mise) v += hodnotaCilu(po, meritko) * (strana === 'hrac' ? 1 : -1)
  else if (posledni) { const b = sectiVysledek(po).body; v += (b[strana] - b[druha(strana)]) * 30 + Math.sign(b[strana] - b[druha(strana)]) * 2000 }
  return v
}

type Boj = { s: Svaz; n: number }[]
/** Čím dál víc v bitvě jde o to, být na dostřel; ke konci i o střed, za který jsou body. Jinak by si dvě opatrné flotily hrály na čas. */
function spad(po: StavBitvy, strana: Strana, boj: Boj): number {
  let ma = 0, vse = 0
  const konec = po.kolo >= po.maxKol - 2
  for (const a of boj) if (a.s.strana === strana && TRIDY[a.s.trida].sila > 0) {
    const t = TRIDY[a.s.trida], c = a.n * cena(a.s)
    let d = 1e9
    for (const b of boj) if (b.s.strana !== strana) d = Math.min(d, vzdal(a.s, b.s))
    const blizko = Math.max(0, Math.min(1, 1 - Math.max(0, d - t.dosah * 0.7) / (t.let * 2.5)))
    ma += c * (konec ? 0.5 * blizko + (Math.hypot(a.s.poloha[0], a.s.poloha[2]) < POLE_BITVY.polomer ? 0.5 : 0) : blizko); vse += c
  }
  return vse ? ma / vse : 0
}
/** Vlastní minová pole: kolik nejspíš udělají, když nepřítel poletí nejkratší cestou k nám. Pole pod vlastními svazy je ztráta. */
function pasti(po: StavBitvy, strana: Strana, boj: Boj): number {
  let v = 0
  for (const m of po.miny!) if (m.strana === strana) {
    const hl = Math.round(m.poloha[1] / 200)
    let nej = 0
    for (const { s: e } of boj) if (e.strana !== strana) {
      let f: Svaz | null = null, fd = 1e9
      for (const { s } of boj) if (s.strana === strana) { const d = vzdal(s, e); if (d < fd) { fd = d; f = s } }
      if (!f || (e.hladina !== hl && f.hladina !== hl)) continue
      const dx = f.poloha[0] - e.poloha[0], dz = f.poloha[2] - e.poloha[2], l2 = dx * dx + dz * dz || 1, let_ = TRIDY[e.trida].let * 1.3
      const u = Math.max(0, Math.min(1, let_ / Math.sqrt(l2), ((m.poloha[0] - e.poloha[0]) * dx + (m.poloha[2] - e.poloha[2]) * dz) / l2))
      const vedle = Math.hypot(m.poloha[0] - e.poloha[0] - dx * u, m.poloha[2] - e.poloha[2] - dz * u)
      const sance = Math.max(0, 1 - vedle / (m.polomer + 110)) * (e.hladina === f.hladina ? 1 : 0.5) * (m.odhalene ? 0.6 : 1)
      nej = Math.max(nej, sance * MINY.rana * 5 * cena(e) / TRIDY[e.trida].trup)
    }
    v += nej * m.sila
    for (const { s } of boj) if (s.strana === strana && s.hladina === hl && Math.hypot(s.poloha[0] - m.poloha[0], s.poloha[2] - m.poloha[2]) < m.polomer + 20) v -= MINY.rana * 1.5 * cena(s) / TRIDY[s.trida].trup
  }
  return v
}
