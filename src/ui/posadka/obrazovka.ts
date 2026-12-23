/**
 * Obrazovka posádky (z menu): čtyři lidé a jejich stav, co jsme spolu zažili
 * a — jakmile ho kapitán potkal — stálý protivník.
 */
import './posadka.css'
import { missionTitle } from '../../data/briefings'
import { CAMPAIGN_NODES } from '../../data/campaign'
import { CHARACTERS } from '../../data/characters'
import { SCENARIOS } from '../../data/missions'
import { CREW_SCENES, OUTCOME_CHOICES, type CrewId, type Scene } from '../../data/posadka'
import { getLang, t, tf } from '../i18n'
import { avatarHtml, esc } from '../panels'
import { showTalk, type UiDeps } from './rozhovor'
import { CREW_IDS, loadCrew, type CrewState } from './stav'
import { BONUS_STEPS, LOCK_ADD, REPAIR_MULT } from './vliv'

const title = (id: string): string => missionTitle(id, SCENARIOS[id]?.title ?? id)

const expWord = (n: number): string =>
  t(n === 0 ? 'crew.exp0' : n < BONUS_STEPS[0] ? 'crew.exp1' : n < BONUS_STEPS[1] ? 'crew.exp2' : 'crew.exp3')

const trustWord = (n: number): string =>
  t(n <= -3 ? 'crew.trust0' : n < 0 ? 'crew.trust1' : n === 0 ? 'crew.trust2' : n < 3 ? 'crew.trust3' : 'crew.trust4')

/** co plyne ze stavu pro boj — bez přikrášlování */
function effect(id: CrewId, crew: CrewState): string {
  const m = crew.members[id]
  if (id !== 'engineer' && id !== 'tactical') return t('crew.noBonus')
  const n = m.missions.length
  const level = n >= BONUS_STEPS[1] ? 2 : n >= BONUS_STEPS[0] ? 1 : 0
  const pct = (l: number): number =>
    Math.round((id === 'engineer' ? REPAIR_MULT[l] - 1 : LOCK_ADD[l]) * 100)
  const key = id === 'engineer' ? 'crew.fxRepair' : 'crew.fxLock'
  if (m.woundedFor) return t('crew.fxWounded')
  if (level === 0) return tf('crew.fxLater', { n: BONUS_STEPS[0], fx: tf(key, { p: pct(1) }) })
  return tf(key, { p: pct(level) })
}

const avatarBig = (who: string): string => `<div class="crew-ava">${avatarHtml(who)}</div>`

function card(who: string, extra: string): string {
  const ch = CHARACTERS[who]
  const lang = getLang()
  return `<div class="crew-card">${avatarBig(who)}<div class="crew-body">`
    + `<div class="talk-name">${esc(ch.name)} <span>· ${esc(t(ch.roleKey))}</span></div>`
    + `<div class="crew-bio">${esc(ch.bio[lang])}</div>${extra}</div></div>`
}

function memberCard(id: CrewId, crew: CrewState): string {
  const m = crew.members[id]
  const wounded = m.woundedFor
    ? `<div class="crew-row bad">${esc(tf('crew.wounded', { m: title(m.woundedFor) }))}</div>` : ''
  return card(id,
    `<div class="crew-row"><b>${t('crew.exp')}:</b> ${esc(expWord(m.missions.length))} (${m.missions.length})</div>`
    + `<div class="crew-row"><b>${t('crew.trust')}:</b> ${esc(trustWord(m.trust))}</div>`
    + wounded
    + `<div class="crew-row crew-fx"><b>${t('crew.inBattle')}:</b> ${esc(effect(id, crew))}</div>`)
}

const sceneById = (mission: string, id: string): Scene | undefined => {
  const d = CREW_SCENES[mission]
  return d ? [...(d.before ? [d.before] : []), ...d.after].find(s => s.id === id) : undefined
}

/** co se v misi stalo podle rozhodnutí padlých v ní */
export const stalose = (mission: string, volby: Record<string, string>): { cs: string; en: string }[] =>
  (OUTCOME_CHOICES[mission] ?? []).flatMap(ch => {
    const text = ch.options.find(o => o.id === volby[ch.id])?.text
    return text ? [text] : []
  })

/** přečtené scény a rozhodnutí po misích v pořadí kampaně */
function memories(crew: CrewState): string {
  const lang = getLang()
  const blocks = CAMPAIGN_NODES.map(n => {
    const choice = CREW_SCENES[n.id]?.choice
    const picked = choice?.options.find(o => o.id === crew.volby[choice.id])
    const entries = crew.history.filter(h => h.mission === n.id && sceneById(n.id, h.sceneId))
      .sort((a, b) => Number(a.outcome !== 'before') - Number(b.outcome !== 'before'))
    const udalosti = stalose(n.id, crew.volby)
    if (!picked && entries.length === 0 && udalosti.length === 0) return ''
    return `<div class="crew-mem"><div class="crew-mem-title">${esc(title(n.id))}</div>`
      + (picked ? `<div class="crew-row">${t('crew.decided')}: <i>${esc(picked.text[lang])}</i></div>` : '')
      + udalosti.map(u => `<div class="crew-row">${esc(u[lang])}</div>`).join('')
      + entries.map(h =>
        `<button class="crew-reread" data-mission="${esc(n.id)}" data-scene="${esc(h.sceneId)}">`
        + `${t(`crew.when.${h.outcome}`)} · ${esc(sceneById(n.id, h.sceneId)!.place[lang])}</button>`).join('')
      + `</div>`
  }).join('')
  return blocks || `<div class="dim">${esc(t('crew.noMemories'))}</div>`
}

export function showCrewScreen(ui: UiDeps, cleared: readonly string[], onBack: () => void): void {
  const crew = loadCrew()
  const rival = cleared.includes('mission06')
    ? `<div class="score-total crew-head">${t('crew.rival')}</div>${card('rival', '')}` : ''
  const el = ui.overlay(
    `<h2>${t('crew.title')}</h2>`
    + `<div class="crew-grid">${CREW_IDS.map(id => memberCard(id, crew)).join('')}</div>`
    + rival
    + `<div class="score-total crew-head">${t('crew.memories')}</div>${memories(crew)}`
    + `<div class="crew-foot"><button id="crew-back">${t('prep.back')}</button></div>`,
  )
  el.classList.add('crew')
  ui.onTap(el.querySelector('#crew-back'), () => { el.remove(); onBack() })
  // click (ne pointerup): prst při rolování seznamu nesmí scénu otevřít
  el.querySelectorAll<HTMLElement>('.crew-reread').forEach(b => b.addEventListener('click', () => {
    const { mission, scene: sceneId } = b.dataset
    const entry = crew.history.find(h => h.mission === mission && h.sceneId === sceneId)
    const scene = entry && sceneById(entry.mission, entry.sceneId)
    if (!entry || !scene) return
    showTalk(ui, {
      scene, lines: entry.lines, revealed: true, doneLabel: t('clscard.close'),
      onDone: () => { /* zpět na obrazovku posádky */ },
    })
  }))
}
