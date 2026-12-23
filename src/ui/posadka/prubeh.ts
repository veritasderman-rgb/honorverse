/**
 * Napojení posádky na průběh kampaně: rozhovor a volba před misí,
 * zápis výsledku a rozhovor po ní.
 */
import { CREW_SCENES } from '../../data/posadka'
import type { SimState } from '../../sim/types'
import { t } from '../i18n'
import { showChoice, showTalk, type UiDeps } from './rozhovor'
import { applyChoice, loadCrew, markSeen, recordWin, saveCrew } from './stav'
import { kontext, lineIndexes, matches, pickScene, playerShip, hullFraction } from './vyber'

/** před startem mise: scéna (jen nepřečtená) a volba; pak `start` */
export function beforeMission(
  ui: UiDeps, missionId: string, cleared: readonly string[], start: () => void,
): void {
  const data = CREW_SCENES[missionId]
  const crew = loadCrew()
  const ctx = kontext(missionId, crew)
  const scene = data?.before && matches(data.before.when, ctx) ? data.before : null
  const choose = (optionId?: string): void => {
    if (optionId) saveCrew(applyChoice(loadCrew(), missionId, optionId, cleared))
    start()
  }
  if (scene && !crew.seen.includes(scene.id)) {
    const lines = lineIndexes(scene, ctx)
    showTalk(ui, {
      scene, lines, choice: data.choice, doneLabel: t('crew.toBattle'),
      onDone: optionId => {
        saveCrew(markSeen(loadCrew(), { mission: missionId, outcome: 'before', sceneId: scene.id, lines }))
        choose(optionId)
      },
    })
  } else if (data?.choice) {
    showChoice(ui, data.choice, crew.volby[data.choice.id], choose)
  } else {
    start()
  }
}

export interface AfterScene {
  /** ještě nečtená — má se pustit sama */
  unread: boolean
  open: () => void
}

/**
 * Zapíše výsledek kampaňové mise a vrátí scénu po ní (nebo null).
 * Volat jednou po skončení mise.
 */
export function afterMission(
  ui: UiDeps, state: SimState, missionId: string, cleared: readonly string[],
): AfterScene | null {
  const before = loadCrew()
  // zranění platná pro dohranou misi se čtou PŘED uzdravením
  const ctx = kontext(missionId, before, state)
  let crew = before
  if (state.outcome === 'win') {
    const own = playerShip(state.ships)
    crew = recordWin(before, {
      ctx, cleared,
      hull: own ? hullFraction(own) : 1,
      subsystems: own?.subsystems,
    })
    saveCrew(crew)
  }
  const full = { ...ctx, volby: crew.volby }
  const scene = pickScene(CREW_SCENES[missionId]?.after ?? [], full)
  if (!scene) return null
  const lines = lineIndexes(scene, full)
  const outcome = state.outcome === 'win' ? 'win' : 'lose'
  return {
    unread: !crew.seen.includes(scene.id),
    open: () => showTalk(ui, {
      scene, lines, doneLabel: t('crew.toResult'),
      onDone: () => saveCrew(markSeen(loadCrew(), { mission: missionId, outcome, sceneId: scene.id, lines })),
    }),
  }
}
