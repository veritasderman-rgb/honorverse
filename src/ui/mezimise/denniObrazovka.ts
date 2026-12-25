/** Obrazovka denní bitvy: dnešní složení, výzva, pokusy a místní historie. */
import './mezimise.css'
import { datumUTC, denniBitva, type DenniBitva } from '../../data/skirmish'
import { SHIP_CLASSES } from '../../data/defs'
import { shipClassName } from '../../data/shipsEn'
import { t, tf } from '../i18n'
import { fmtTime } from '../panels'
import type { UiDeps } from '../posadka/rozhovor'
import { lzeZapocitany, nactiHistorii, serie, ulozHistorii, zahaj, type Vysledek } from './denniStav'
import { casovyLimit, vyzvaDne, type Vyzva } from './vyzvy'

export interface StartDenni { bitva: DenniBitva; vyzva: Vyzva | null; zapocitany: boolean }

export const radekVysledku = (v: Vysledek | null): string => v
  ? tf('mezimise.denni.radek', {
    win: t(v.win ? 'outcome.win' : 'outcome.lose'), score: v.score, cas: fmtTime(v.t), losses: v.losses,
  })
  : t('mezimise.denni.prerusen')

const flotila = (counts: Record<string, number>): string =>
  Object.entries(counts).filter(([, n]) => n > 0)
    .map(([id, n]) => `<div>${n}× ${t(`hull.${SHIP_CLASSES[id].hullCode}`)} <span class="dim">${shipClassName(SHIP_CLASSES[id])}</span></div>`)
    .join('')

export function ukazDenni(ui: UiDeps, start: (s: StartDenni) => void, zpet: () => void): void {
  const dnes = datumUTC(new Date())
  const bitva = denniBitva(dnes)
  const h = nactiHistorii()
  const vyzva = vyzvaDne(bitva.vyzvaCislo)
  const volny = lzeZapocitany(h, dnes)
  let prijata = false
  const historie = Object.entries(h.dny).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7)
    .map(([d, x]) => `<div class="row"><span>${d}</span><span>${radekVysledku(x.vysledek)}</span></div>`).join('')
  const el = ui.overlay(
    `<h2>${t('mezimise.denni.titul')}</h2>`
    + `<div class="brief">${tf('mezimise.denni.uvod', { datum: dnes })}</div>`
    + `<div class="denni-lode"><div><h4>${t('mezimise.denni.tvoje')}</h4>${flotila(bitva.cfg.player)}</div>`
    + `<div><h4>${t('mezimise.denni.nepritel')}</h4>${flotila(bitva.cfg.enemy)}${bitva.povahy ? `<div class="amber">${t(`manevry.velitel.${bitva.povahy.nepritel}`)}</div>` : ''}</div></div>`
    + (bitva.planu ? `<div class="brief">${tf(bitva.planu === 1 ? 'mezimise.denni.plan1' : 'mezimise.denni.planN', { n: bitva.planu })}</div>` : '')
    + `<div class="mz-radek"><button id="dn-vyzva" aria-pressed="false">□ ${tf('mezimise.denni.prijmout', { v: t(`mezimise.vyzva.${vyzva}`) })}</button></div>`
    + `<div class="dim">${tf(`mezimise.vyzva.${vyzva}Popis`, { cas: fmtTime(casovyLimit(bitva.cfg.rangeKm)) })}</div>`
    + `<div class="mz-radek dole">`
    + (volny ? `<button id="dn-boj">${t('mezimise.denni.boj')}</button>` : '')
    + `<button id="dn-zkusit">${t('mezimise.denni.zkusit')}</button>`
    + `<button id="dn-zpet">${t('prep.back')}</button></div>`
    + (h.dny[dnes] ? `<div class="amber">${tf('mezimise.denni.dnes', { v: radekVysledku(h.dny[dnes].vysledek) })}</div>` : '')
    + `<div class="dim">${tf('mezimise.denni.serie', { n: serie(h, dnes) })}</div>`
    + (historie ? `<div class="score-block denni-historie"><div class="score-total">${t('mezimise.denni.historie')}</div>${historie}</div>` : ''),
  )
  const prepinac = el.querySelector<HTMLButtonElement>('#dn-vyzva')!
  prepinac.addEventListener('click', () => {
    prijata = !prijata
    prepinac.classList.toggle('active', prijata)
    prepinac.setAttribute('aria-pressed', String(prijata))
    prepinac.textContent = `${prijata ? '■' : '□'} ${tf('mezimise.denni.prijmout', { v: t(`mezimise.vyzva.${vyzva}`) })}`
  })
  const jdi = (chciZapocitany: boolean): void => {
    const z = zahaj(nactiHistorii(), dnes, chciZapocitany)
    ulozHistorii(z.h)
    el.remove()
    start({ bitva, vyzva: prijata ? vyzva : null, zapocitany: z.zapocitany })
  }
  el.querySelector('#dn-boj')?.addEventListener('click', () => jdi(true))
  el.querySelector('#dn-zkusit')!.addEventListener('click', () => jdi(false))
  el.querySelector('#dn-zpet')!.addEventListener('click', () => { el.remove(); zpet() })
}
