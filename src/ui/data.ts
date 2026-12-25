/** Příběh a čtecí funkce tažení pro obrazovky. */
import { PRIBEH as P, rizeni as R } from '../hra/rizeni'
import type { Postava, Pribeh, RizeniTazeni, StavTazeni, SvazTazeni } from '../tazeni/typy'
import type { MisePribehu } from '../tazeni/typy'
import type { StavCile } from '../jadro/typy'

export const PRIBEH: Pribeh = P
export const rizeni: RizeniTazeni = R

/** Číslo se neodtrhne od slova před ním ani za ním a krátká předložka nezůstane na konci řádku. */
export const nedelit = (text: string) => text.replace(/(^|[\s(„])([kszvouai]|ze|za|ve|do|po|na) (?=\S)/gi, '$1$2\u00a0').replace(/(\d) (?=[a-záčďéěíňóřšťúůýž])/gi, '$1\u00a0')
export const osloveni = (text: string, t: StavTazeni | null) => nedelit(text.split('{osloveni}').join(t?.osloveni ?? 'Admirále'))

/** Postava podle id nebo jména; neznámý velitel dostane jen jméno a monogram. */
export function postava(id: string): Postava {
  return PRIBEH.postavy[id] ?? Object.values(PRIBEH.postavy ?? {}).find(p => p.jmeno === id)
    ?? { id, jmeno: id.charAt(0).toUpperCase() + id.slice(1), funkce: '', strana: 'nasi', portret: null, povaha: '' }
}

export const monogram = (jmeno: string) => jmeno.split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase()

/** Cíle mise dřív, než bitva začne. */
export function cileMise(m: MisePribehu, t: StavTazeni, vybrane: SvazTazeni[]): Pick<StavCile, 'id' | 'text' | 'hlavni'>[] {
  try { return m.zadani(t, vybrane).cile } catch { return [] }
}

/** Zadání chystané mise s vybranými svazy, pro plánek v brífinku. */
export function zadaniMise(t: StavTazeni, vybrane: string[]) {
  try { return rizeni.zadani(t, vybrane) } catch { return null }
}
