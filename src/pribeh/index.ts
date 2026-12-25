/** Příběh tažení „Dlouhý návrat“. Osnova a styl: docs/PRIBEH.md. */
import type { Pribeh } from '../tazeni/typy'
import { KONCE } from './konce'
import { POCATECNI, POSTAVY } from './postavy'
import { JUPITER } from './jupiter'
import { MARS } from './mars'
import { PROLOG, SATURN } from './saturn'

export const PRIBEH: Pribeh = {
  nazev: 'Dlouhý návrat', prolog: PROLOG, postavy: POSTAVY, pocatecni: POCATECNI,
  mise: [...SATURN, ...JUPITER, ...MARS],
  konce: KONCE,
}
