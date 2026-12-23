/**
 * Zkrácený zápis misí 24–30: text se píše rovnou v obou jazycích a angličtina
 * se sama zapíše do `texty` balíku.
 */
import type { Scenario, Speaker, Trigger, TriggerAction, TriggerCondition } from '../../sim/types'

export type Lod = Scenario['ships'][number]
type Podminka = TriggerCondition

export function slovnik() {
  const texty: Record<string, string> = {}
  const z = (cs: string, en: string): string => { texty[cs] = en; return cs }
  const rekni = (speaker: Speaker, cs: string, en: string, calm = true): TriggerAction =>
    ({ kind: 'comm', speaker, text: z(cs, en), ...(calm ? { calm: true } : {}) })
  return {
    texty,
    z,
    /** rozhovor posádky: nezpomalí čas */
    rekni,
    /** důležité hlášení: zpomalí čas */
    hlas: (speaker: Speaker, cs: string, en: string): TriggerAction => rekni(speaker, cs, en, false),
    zprava: (cs: string, en: string): TriggerAction => ({ kind: 'message', text: z(cs, en) }),
    vyhra: (cs: string, en: string): TriggerAction => ({ kind: 'winMission', text: z(cs, en) }),
    prohra: (cs: string, en: string): TriggerAction => ({ kind: 'loseMission', text: z(cs, en) }),
    novyCil: (objectiveId: string, cs: string, en: string): TriggerAction =>
      ({ kind: 'addObjective', objectiveId, text: z(cs, en) }),
  }
}

/** jednorázový trigger */
export const kdyz = (id: string, conditions: Podminka[], ...actions: TriggerAction[]): Trigger =>
  ({ id, once: true, conditions, actions })

export const cas = (t: number): Podminka => ({ kind: 'time', t })
export const flag = (f: string): Podminka => ({ kind: 'flag', flag: f })
export const bez = (f: string): Podminka => ({ kind: 'flagNot', flag: f })
export const znicena = (shipId: number): Podminka => ({ kind: 'shipDestroyed', shipId })
export const vzdala = (shipId: number): Podminka => ({ kind: 'shipSurrendered', shipId })
export const bliz = (shipA: number, shipB: number, distance: number): Podminka =>
  ({ kind: 'distanceBelow', shipA, shipB, distance })
export const dal = (shipA: number, shipB: number, distance: number): Podminka =>
  ({ kind: 'distanceAbove', shipA, shipB, distance })
export const trupPod = (shipId: number, fraction: number): Podminka => ({ kind: 'hullBelow', shipId, fraction })
export const ztraty = (side: 'player' | 'enemy', count: number): Podminka =>
  ({ kind: 'shipsDestroyedCount', side, count })

export const dej = (f: string): TriggerAction => ({ kind: 'setFlag', flag: f })
export const splneno = (objectiveId: string): TriggerAction => ({ kind: 'objectiveComplete', objectiveId })
export const nesplneno = (objectiveId: string): TriggerAction => ({ kind: 'objectiveFail', objectiveId })
export const doktrina = (shipId: number, doctrine: string): TriggerAction => ({ kind: 'setDoctrine', shipId, doctrine })
export const priletne = (ship: Lod): TriggerAction => ({ kind: 'spawnShip', ship })

/** Arriaga zahynul v misi 10; chybějící volba (stará hra) znamená, že žije */
export const MRTEV = 'choice:m10a:mrtev'
/** MacAllan v misi 8 padl a velí jeho sestra Morag; chybějící volba (stará hra) znamená, že žije (jako mise 20) */
export const PADL_EWAN = 'choice:m08:ztratil'

/** nehybný objekt mapy */
export const bod = (classId: string, name: string, x: number, y: number, desc: string, side: Lod['side'] = 'neutral'): Lod => ({
  classId, side, name, pos: { x, y }, vel: { x: 0, y: 0 }, doctrine: 'buoy', wedgeOn: false, throttle: 0, desc,
})
