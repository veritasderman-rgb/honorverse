/** Bitva očima hráče: neurčené svazy jsou jen kontakty. Všechno UI čte tohle, ne skutečný stav. */
import { coVidi, type VidenyStav } from '../jadro/videni'
import type { StavBitvy } from '../jadro/typy'

const pamet = new WeakMap<StavBitvy, VidenyStav>()
export function videno(b: StavBitvy): VidenyStav {
  let v = pamet.get(b)
  if (!v) { v = coVidi(b, 'hrac'); pamet.set(b, v); pamet.set(v, v) }
  return v
}
