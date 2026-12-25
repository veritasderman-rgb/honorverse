/** Ocenění bojiště pro plánovač: kolik má která strana v ruce a jak dobře stojí na příští kolo. */
import { DALKA, DELKA_KOLA, FORMACE, TEMPO, TRIDY, UCINNOST } from '../jadro/data'
import { smerVOsach } from '../jadro/geometrie'
import { sectiVysledek } from '../jadro/kolo'
import type { StavBitvy, Strana, Svaz } from '../jadro/typy'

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
export const VAHY = { vlajka: 2600, moralka: 0.55, postaveni: 0.45, stanice: 0.06, drzeni: 0.03 }
/** Hodnota stavu pro stranu: kladná = vede. Jednotka je zhruba bod trupu. */
export function hodnota(po: StavBitvy, strana: Strana, posledni: boolean, w: typeof VAHY = VAHY): number {
  const h: Record<Strana, number> = { hrac: 0, souper: 0 }
  const boj: { s: Svaz; n: number }[] = []
  let meritko = 0
  for (const s of po.svazy) {
    if (s.prilet > po.kolo) continue
    const c = cena(s), plno = s.lode.length * c
    meritko += plno
    const zije = s.stav === 'boj', n = s.stav === 'pryc' ? 0 : zdravi(s)
    h[s.strana] += n * c * (zije ? 0.45 + 0.55 * Math.min(1, s.moralka / 75) : 0.12)
    if (s.vlajkova) h[s.strana] += zije && n > 0 ? w.vlajka * Math.min(1, n / s.lode.length + 0.15) * (0.3 + 0.7 * Math.min(1, s.moralka / 55)) : -w.vlajka
    if (zije && n > 0) boj.push({ s, n })
  }
  // postavení na příští kolo: každý svaz pálí na cíl, kterému ublíží nejvíc
  for (const a of boj) {
    let nej = 0
    for (const b of boj) if (b.s.strana !== a.s.strana) {
      const t = Math.min(tlak(a.s, a.n, b.s), b.n * TRIDY[b.s.trida].trup) * (b.s.vlajkova ? 1.5 : 1)
      if (t > nej) nej = t
    }
    h[a.s.strana] += nej * w.postaveni
  }
  const st = po.stanice.obsazeni * 0.01 * meritko * w.stanice + (po.stanice.drzi === 'hrac' ? 1 : po.stanice.drzi === 'souper' ? -1 : 0) * meritko * w.drzeni
  h.hrac += st
  let v = h[strana] - h[druha(strana)]
  if (posledni) { const b = sectiVysledek(po).body; v += (b[strana] - b[druha(strana)]) * 30 + Math.sign(b[strana] - b[druha(strana)]) * 2000 }
  return v
}
