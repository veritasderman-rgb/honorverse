/** Zkrácený zápis triggerů pro mise dějství III (12–16). */
import type { Scenario, Speaker, TriggerAction, TriggerCondition } from '../../sim/types'

export type Trigger = Scenario['triggers'][0]
export type Lod = Scenario['ships'][0]

export const flag = (f: string): TriggerCondition => ({ kind: 'flag', flag: f })
export const neni = (f: string): TriggerCondition => ({ kind: 'flagNot', flag: f })
export const cas = (t: number): TriggerCondition => ({ kind: 'time', t })
export const bliz = (shipA: number, shipB: number, distance: number): TriggerCondition =>
  ({ kind: 'distanceBelow', shipA, shipB, distance })
export const dal = (shipA: number, shipB: number, distance: number): TriggerCondition =>
  ({ kind: 'distanceAbove', shipA, shipB, distance })
export const znicena = (shipId: number): TriggerCondition => ({ kind: 'shipDestroyed', shipId })
export const nastav = (f: string): TriggerAction => ({ kind: 'setFlag', flag: f })

/** trigger, který vystřelí jednou */
export const kdyz = (id: string, conditions: TriggerCondition[], ...actions: TriggerAction[]): Trigger =>
  ({ id, once: true, conditions, actions })

/** loď je ze hry: zničená, nebo kapitulovala → flag out-<id> */
export const vyrazen = (id: number): Trigger[] => [
  kdyz(`trg-out-dead-${id}`, [znicena(id)], nastav(`out-${id}`)),
  kdyz(`trg-out-sur-${id}`, [{ kind: 'shipSurrendered', shipId: id }], nastav(`out-${id}`)),
]

/**
 * Texty mise: každý se zapisuje rovnou česky i anglicky, `texty` pak nese
 * anglické znění pro balík. `rec` = rozhovor na můstku, který nezpomalí čas.
 */
export function zapisnik() {
  const texty: Record<string, string> = {}
  const x = (cs: string, en: string): string => { texty[cs] = en; return cs }
  const rekne = (speaker: Speaker, cs: string, en: string): TriggerAction =>
    ({ kind: 'comm', speaker, text: x(cs, en) })
  const rec = (id: string, conditions: TriggerCondition[], ...repliky: [Speaker, string, string][]): Trigger =>
    kdyz(id, conditions, ...repliky.map(([kdo, cs, en]) => ({ ...rekne(kdo, cs, en), calm: true })))
  const zprava = (cs: string, en: string): TriggerAction => ({ kind: 'message', text: x(cs, en) })
  const vyhra = (cs: string, en: string): TriggerAction => ({ kind: 'winMission', text: x(cs, en) })
  const prohra = (cs: string, en: string): TriggerAction => ({ kind: 'loseMission', text: x(cs, en) })
  return { texty, x, rekne, rec, zprava, vyhra, prohra }
}
