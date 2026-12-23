/** Zápis misí dějství IV: text se píše rovnou v obou jazycích a angličtina se sbírá do slovníku balíku. */
import type { Speaker, Trigger, TriggerAction, TriggerCondition } from '../../sim/types'

type Kdy = number | TriggerCondition[]

const podminky = (kdy: Kdy): TriggerCondition[] =>
  typeof kdy === 'number' ? [{ kind: 'time', t: kdy }] : kdy

export const flag = (f: string): TriggerCondition => ({ kind: 'flag', flag: f })
export const bezFlagu = (f: string): TriggerCondition => ({ kind: 'flagNot', flag: f })
export const cas = (t: number): TriggerCondition => ({ kind: 'time', t })
export const bliz = (shipA: number, shipB: number, distance: number): TriggerCondition =>
  ({ kind: 'distanceBelow', shipA, shipB, distance })
export const znicena = (shipId: number): TriggerCondition => ({ kind: 'shipDestroyed', shipId })
export const nastav = (f: string): TriggerAction => ({ kind: 'setFlag', flag: f })
export const doktrina = (shipId: number, doctrine: string): TriggerAction =>
  ({ kind: 'setDoctrine', shipId, doctrine })
export const kdyz = (id: string, kdy: Kdy, ...actions: TriggerAction[]): Trigger =>
  ({ id, once: true, conditions: podminky(kdy), actions })

/** loď je vyřazená, když je zničená nebo kapitulovala: flag `mimo-<id>` */
export const mimo = (id: number): string => `mimo-${id}`
export const vyrazeni = (ids: readonly number[]): Trigger[] => ids.flatMap(id => [
  kdyz(`trg-znicen-${id}`, [znicena(id)], nastav(mimo(id))),
  kdyz(`trg-vzdal-${id}`, [{ kind: 'shipSurrendered', shipId: id }], nastav(mimo(id))),
])
export const vsichniMimo = (ids: readonly number[]): TriggerCondition[] => ids.map(id => flag(mimo(id)))

/** všechny k-tice (pro „ztraceny aspoň tři z šesti") */
export function kTice(ids: readonly number[], k: number): number[][] {
  if (k === 0) return [[]]
  return ids.flatMap((id, i) => kTice(ids.slice(i + 1), k - 1).map(z => [id, ...z]))
}

export interface Slovnik {
  texty: Record<string, string>
  /** zapíše dvojici a vrátí češtinu (tu nese scénář) */
  p(cs: string, en: string): string
  zprava(cs: string, en: string): TriggerAction
  /** přenos: zpomalí čas */
  volani(speaker: Speaker, cs: string, en: string): TriggerAction
  /** rozhovor posádky: čas běží dál */
  rec(speaker: Speaker, cs: string, en: string): TriggerAction
}

export function slovnik(): Slovnik {
  const texty: Record<string, string> = {}
  const p = (cs: string, en: string): string => { texty[cs] = en; return cs }
  return {
    texty, p,
    zprava: (cs, en) => ({ kind: 'message', text: p(cs, en) }),
    volani: (speaker, cs, en) => ({ kind: 'comm', speaker, text: p(cs, en) }),
    rec: (speaker, cs, en) => ({ kind: 'comm', speaker, calm: true, text: p(cs, en) }),
  }
}
