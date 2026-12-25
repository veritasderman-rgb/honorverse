/** Ocenění bojiště pro plánovač: kolik má která strana v ruce a jak dobře stojí na příští kolo. */
import { DALKA, DELKA_KOLA, FORMACE, TEMPO, TEMPO_VELIKOST, TRIDY, UCINNOST } from '../jadro/data'
import { smerVOsach } from '../jadro/geometrie'
import { sectiVysledek } from '../jadro/kolo'
import type { StavBitvy, Strana, Svaz } from '../jadro/typy'
import { hodnotaCilu, odchod, unik, VAHA_CILE } from './cile'

export const druha = (s: Strana): Strana => (s === 'hrac' ? 'souper' : 'hrac')
export const zivych = (s: Svaz) => { let n = 0; for (const l of s.lode) if (l > 0) n++; return n }
export const vzdal = (a: { poloha: readonly number[] }, b: { poloha: readonly number[] }) => Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[1] - b.poloha[1], a.poloha[2] - b.poloha[2])

/** Zdraví svazu v lodích (načatá loď je díl lodi). */
const zdravi = (s: Svaz) => { let n = 0; for (const l of s.lode) n += l > 0 ? 0.3 + 0.7 * l : 0; return n }
/** Cena jedné lodi: výdrž a palebná síla dohromady. */
export const cena = (s: Svaz) => { const d = TRIDY[s.trida]; return d.trup + d.sila * 80 }

/** Kolik trupu by svaz a za kolo ubral svazu b z místa, kde teď stojí. */
export function tlak(a: Svaz, na: number, b: Svaz): number {
  const da = TRIDY[a.trida], dx = b.poloha[0] - a.poloha[0], dy = b.poloha[1] - a.poloha[1], dz = b.poloha[2] - a.poloha[2]
  const d = Math.hypot(dx, dy, dz)
  let dal: number
  if (d <= da.dosah) { const p = d / da.dosah; dal = p <= DALKA.blizko ? 1 : 1 - (1 - DALKA.nejmin) * (p - DALKA.blizko) / (1 - DALKA.blizko) }
  else { dal = DALKA.nejmin * Math.max(0, 1 - (d - da.dosah) / (da.let * 0.8)); if (dal <= 0) return 0 }
  // svaz se za kolo dotočí, takže se jeho čelo počítá jen zpola
  const palba = 0.5 * FORMACE[a.formace].palba[smerVOsach(a.celo[0], a.celo[1], a.celo[2], dx, dy, dz)] + 0.5 * FORMACE[a.formace].palba.celo
  const dostava = FORMACE[b.formace].dostava[smerVOsach(b.celo[0], b.celo[1], b.celo[2], -dx, -dy, -dz)]
  return na * da.sila * TEMPO * DELKA_KOLA * UCINNOST[a.trida][b.trida] * dal * palba * dostava
}

/** Váhy ocenění, vyladěné soubojem plánovače se sebou samým. */
export const VAHY = { vlajka: 2000, moralka: 0.6, postaveni: 1, stanice: 0.1, drzeni: 0.06 }
/** Hodnota stavu pro stranu: kladná = vede. Jednotka je zhruba bod trupu. `setri` = kolikrát víc váží vlastní ztráty než cizí. */
export function hodnota(po: StavBitvy, strana: Strana, posledni: boolean, w: typeof VAHY = VAHY, setri = 1): number {
  const h: Record<Strana, number> = { hrac: 0, souper: 0 }
  const boj: { s: Svaz; n: number }[] = [], ustupuje = po.mise?.zamer === 'ustup'
  let meritko = 0
  for (const s of po.svazy) {
    if (s.prilet > po.kolo) continue
    const c = cena(s), plno = s.lode.length * c
    meritko += plno
    const pryc = po.mise && s.strana === 'hrac' ? odchod(po.mise, s) : null
    if (pryc !== null && s.stav !== 'utek') h.hrac += zdravi(s) * c * VAHA_CILE.odchod * pryc
    if (s.odletel) { h[s.strana] += zdravi(s) * c * (ustupuje && s.strana === 'souper' ? 1 + VAHA_CILE.unik : 1); continue }
    const zije = s.stav === 'boj', n = s.stav === 'pryc' ? 0 : zdravi(s)
    h[s.strana] += n * c * (zije ? 0.45 + 0.55 * Math.min(1, s.moralka / 75) : 0.12)
    if (ustupuje && zije && s.strana === 'souper') h.souper += n * c * VAHA_CILE.unik * unik(s)
    if (s.vlajkova && !po.mise) h[s.strana] += zije && n > 0 ? w.vlajka * Math.min(1, n / s.lode.length + 0.15) * (0.3 + 0.7 * Math.min(1, s.moralka / 55)) : -w.vlajka
    if (zije && n > 0) boj.push({ s, n })
  }
  // postavení na příští kolo: každý svaz pálí na cíl, kterému ublíží nejvíc
  const tempo = po.mise ? 1 : TEMPO_VELIKOST[po.velikost]
  for (const a of boj) {
    let nej = 0
    for (const b of boj) if (b.s.strana !== a.s.strana) {
      const t = Math.min(tempo * tlak(a.s, a.n, b.s), b.n * TRIDY[b.s.trida].trup) * (b.s.vlajkova ? 1.5 : 1)
      if (t > nej) nej = t
    }
    h[a.s.strana] += nej * w.postaveni
  }
  const st = po.stanice.rezim === 'zadna' ? 0 : po.stanice.obsazeni * 0.01 * meritko * w.stanice + (po.stanice.drzi === 'hrac' ? 1 : po.stanice.drzi === 'souper' ? -1 : 0) * meritko * w.drzeni
  h.hrac += st
  let v = h[strana] * setri - h[druha(strana)]
  if (po.mise) v += hodnotaCilu(po, meritko) * (strana === 'hrac' ? 1 : -1)
  else if (posledni) { const b = sectiVysledek(po).body; v += (b[strana] - b[druha(strana)]) * 30 + Math.sign(b[strana] - b[druha(strana)]) * 2000 }
  return v
}
