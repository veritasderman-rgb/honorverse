/**
 * Jizvy z minulé mise: poslední poškození vlastních lodí podle jména. ČISTÝ
 * modul nad localStorage. Je to jen obrázek do hangáru — do další mise loď
 * vstupuje opravená a bojové hodnoty odsud nikdo nečte.
 */
import type { SimState } from '../../sim/types'
import { BEZ_POSKOZENI, horsi, jePoskozena, poskozeniZeStavu, type Poskozeni } from './poskozeni'

const KLIC = 'wob-jizvy'
/** víc lodí hráč nikdy nemá; pojistka proti nafouknutému úložišti */
const NEJVIC = 24

interface Zaznam { trida: string; stav: Poskozeni }
type Jizvy = Record<string, Zaznam>

function nacti(): Jizvy {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KLIC) ?? '{}')
    return x && typeof x === 'object' && !Array.isArray(x) ? x as Jizvy : {}
  } catch { return {} }
}

/** poškozený záznam (ruční zásah, stará verze) se bere jako žádné jizvy */
function platny(z: Zaznam | undefined): z is Zaznam {
  const s = z?.stav as unknown as Record<string, unknown> | undefined
  return !!s && Object.keys(BEZ_POSKOZENI).every(k => typeof s[k] === 'number' && Number.isFinite(s[k]))
}

/** po misi: přeživší vlastní lodě si odnesou stopy, zničené z deníku zmizí */
export function ulozJizvy(stav: Pick<SimState, 'ships'>): void {
  const j = nacti()
  for (const s of stav.ships) {
    if (s.side !== 'player') continue
    delete j[s.name]
    const p = { ...poskozeniZeStavu(s), klin: 1 }
    if (!s.destroyed && jePoskozena(p)) j[s.name] = { trida: s.classId, stav: p }
  }
  const zbyva = Object.entries(j).slice(-NEJVIC)
  try { localStorage.setItem(KLIC, JSON.stringify(Object.fromEntries(zbyva))) } catch { /* plné úložiště */ }
}

/** stopy lodi téhož jména a třídy, nebo null */
export function jizvyLodi(jmeno: string, trida: string): Poskozeni | null {
  const z = nacti()[jmeno]
  return platny(z) && z.trida === trida ? horsi(z.stav, BEZ_POSKOZENI) : null
}
