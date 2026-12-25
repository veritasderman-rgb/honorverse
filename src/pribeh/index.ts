/** Příběh tažení „Dlouhý návrat“. Osnova a styl: docs/PRIBEH.md. */
import type { MisePribehu, Pribeh, Rozhodnuti } from '../tazeni/typy'
import { JUPITER } from './jupiter'
import { KONCE } from './konce'
import { MARS } from './mars'
import { jenPritomni } from './pomoc'
import { POCATECNI, POSTAVY } from './postavy'
import { PROLOG, SATURN } from './saturn'
import { ZEME } from './zeme'

/** Kdo flotilu opustil, ve scénách nemluví, dokud se nevrátí. */
function sPritomnymi(m: MisePribehu): MisePribehu {
  const konec = m.id === 'slunovrat', po = konec || m.id === 'evropa'
  const rozhodnuti = (r: Rozhodnuti | undefined, navrat: boolean) => r && { ...r, otazka: jenPritomni(r.otazka, navrat), volby: r.volby.map((v) => ({ ...v, odpoved: jenPritomni(v.odpoved, navrat) })) }
  const pred = rozhodnuti(m.pred, konec), potom = rozhodnuti(m.po, po)
  return { ...m, uvod: jenPritomni(m.uvod, konec), poVyhre: jenPritomni(m.poVyhre, po), poProhre: jenPritomni(m.poProhre, po), ...(pred && { pred }), ...(potom && { po: potom }) }
}

export const PRIBEH: Pribeh = {
  nazev: 'Dlouhý návrat', prolog: PROLOG, postavy: POSTAVY, pocatecni: POCATECNI,
  mise: [...SATURN, ...JUPITER, ...MARS, ...ZEME].map(sPritomnymi),
  konce: KONCE,
}
