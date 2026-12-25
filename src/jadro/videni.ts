/** Co strana opravdu ví: neurčené kontakty bez třídy a výzbroje, neodhalené miny vůbec. */
import type { Miny, StavBitvy, Strana, Svaz, Trida } from './typy'

export type VelikostKontaktu = 'maly' | 'stredni' | 'velky'
export interface Kontakt { svaz: string; /** podle délky lodí */ velikost: VelikostKontaktu; /** hrubý odhad počtu lodí */ lodi: [number, number] }
/** Stav očima jedné strany. U kontaktů je `trida` jen zástupná podle velikosti: neukazovat, jen s ní počítat. */
export type VidenyStav = StavBitvy & { kontakty: Record<string, Kontakt> }

const VELIKOST: Record<Trida, VelikostKontaktu> = { stihaci: 'maly', fregaty: 'maly', torpedovci: 'maly', krizniky: 'stredni', transporty: 'velky', bitevni: 'velky' }
const ZASTUPCE: Record<VelikostKontaktu, Trida> = { maly: 'fregaty', stredni: 'krizniky', velky: 'bitevni' }
export const JMENA_VELIKOSTI: Record<VelikostKontaktu, string> = { maly: 'Malé lodě', stredni: 'Středně velké lodě', velky: 'Velké lodě' }

/** Známe ten svaz? Vlastní vždycky, cizí až po určení. */
export const znama = (s: Pick<Svaz, 'strana' | 'urceny'>, strana: Strana) => s.strana === strana || s.urceny !== false
export function kontakt(s: Svaz): Kontakt {
  const n = s.lode.reduce((a, l) => a + (l > 0 ? 1 : 0), 0), krok = n > 60 ? 40 : n > 20 ? 20 : n > 8 ? 10 : 5, od = Math.floor(n / krok) * krok
  return { svaz: s.id, velikost: VELIKOST[s.trida], lodi: [Math.max(1, od), od + krok] }
}
export const vidiMiny = (m: Miny, strana: Strana) => m.strana === strana || m.odhalene

/** Stav bitvy tak, jak ho vidí strana. Vlastní svazy zůstávají stejné objekty. */
export function coVidi(stav: StavBitvy, strana: Strana): VidenyStav {
  const kontakty: Record<string, Kontakt> = {}
  let cislo = 0
  const svazy = stav.svazy.map((s): Svaz => {
    if (s.strana !== strana) cislo++
    if (znama(s, strana)) return s
    const k = kontakt(s)
    kontakty[s.id] = k
    return {
      id: s.id, strana: s.strana, jmeno: `Kontakt ${cislo}`, trida: ZASTUPCE[k.velikost], vlajkova: false, lode: new Array<number>(Math.round((k.lodi[0] + k.lodi[1]) / 2)).fill(1),
      poloha: s.poloha, hladina: s.hladina, celo: s.celo, formace: s.formace, moralka: 90, stav: s.stav, prilet: s.prilet, urceny: false, ...(s.unasi ? { unasi: s.unasi } : {}), ...(s.odletel ? { odletel: true } : {}),
    }
  })
  // jakou sestavu má druhá strana, se neví
  const sestavy = stav.sestavy ? { sestavy: { [strana]: stav.sestavy[strana] } } : {}
  return { ...stav, ...sestavy, svazy, kontakty, ...(stav.miny ? { miny: stav.miny.filter((m) => vidiMiny(m, strana)) } : {}) }
}
