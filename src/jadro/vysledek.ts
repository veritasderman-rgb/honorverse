/** Součet bitvy: ztráty, body, vítěz podle bodů. */
import { STANICE, TRIDY } from './data'
import { trupFlotily } from './nova'
import type { StavBitvy, Strana, Vysledek } from './typy'

const druha: Record<Strana, Strana> = { hrac: 'souper', souper: 'hrac' }
/** Průběžné body a ztráty: trup zničených lodí, polovina za lodě, které utekly, a stanice. */
export function sectiVysledek(p: StavBitvy): Vysledek {
  const ztraty = { hrac: 0, souper: 0 }, celkem = { hrac: 0, souper: 0 }, body = { hrac: 0, souper: 0 }
  for (const s of p.svazy) {
    const znic = s.lode.reduce((a, l) => a + (l > 0 ? 0 : 1), 0)
    celkem[s.strana] += s.lode.length; ztraty[s.strana] += znic
    body[druha[s.strana]] += (znic + (s.stav === 'boj' || s.odletel ? 0 : (s.lode.length - znic) * 0.5)) * TRIDY[s.trida].trup / 10
  }
  if (p.stanice.drzi) body[p.stanice.drzi] += trupFlotily(p.svazy.filter((s) => s.prilet === 0)) / 2 * STANICE.body / 10
  body.hrac = Math.round(body.hrac); body.souper = Math.round(body.souper)
  const rozdil = body.hrac - body.souper
  return { vitez: rozdil > 0 ? 'hrac' : rozdil < 0 ? 'souper' : 'nikdo', duvod: 'cas', ztraty, celkem, body }
}
