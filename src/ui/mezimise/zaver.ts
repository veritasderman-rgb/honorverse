/** Závěr tažení: co bylo s lidmi dál, podle rozhodnutí hráče. Otevírá se po misi 30 a z mapy. */
import './mezimise.css'
import { CHARACTERS } from '../../data/characters'
import { CAMPAIGN_NODES } from '../../data/campaign'
import { fmtNum, getLang, t, tf } from '../i18n'
import { nactiSkore } from '../mapa/skore'
import { loadCrew } from '../posadka/stav'
import type { UiDeps } from '../posadka/rozhovor'

export const POSLEDNI_MISE = 'mission30'

/** dvojice [postava nebo klíč nadpisu, klíč textu]; co hráč nerozhodl, se vynechá nebo má mírnější větev */
export function osudy(volby: Record<string, string>): [string, string][] {
  const o: [string, string][] = [
    ['xo', 'zaver.xo'],
    ['engineer', 'zaver.engineer'],
    ['lindqvist', 'zaver.lindqvist'],
    ['tactical', volby.m18 === 'rozbit' ? 'zaver.tactical.rozbit' : 'zaver.tactical.udrzen'],
    ['comms', 'zaver.comms'],
    ['soames', 'zaver.soames'],
    volby.m08 === 'ztratil' ? ['morag', 'zaver.morag'] : ['claymore', 'zaver.claymore'],
    volby.m10a === 'mrtev' ? ['ortizova', 'zaver.ortizova'] : ['rival', 'zaver.rival'],
  ]
  if (volby.m28) o.push(['zaver.kolonie', volby.m28 === 'vsichni' ? 'zaver.kolonie.vsichni' : 'zaver.kolonie.castecne'])
  if (volby.m29) o.push(['queipo', volby.m29 === 'znicen' ? 'zaver.queipo.znicen' : 'zaver.queipo.kapitulace'])
  return o
}

const jmeno = (id: string): string => {
  const ch = CHARACTERS[id]
  return ch ? (getLang() === 'en' ? ch.nameEn ?? ch.name : ch.name) : t(id)
}

export function ukazZaver({ overlay, onTap }: UiDeps, splnene: readonly string[], zpet: () => void): void {
  const hlavni = CAMPAIGN_NODES.filter(n => !n.optional)
  const skore = Object.values(nactiSkore()).reduce((a, b) => a + b, 0)
  const el = overlay(
    `<h2>${t('zaver.titul')}</h2><div class="zaver-osudy">`
    + osudy(loadCrew().volby).map(([kdo, text]) => `<p><b>${jmeno(kdo)}</b> ${t(text)}</p>`).join('')
    + `</div><p class="zaver-konec">${t('zaver.konec')}</p>`
    + `<div class="dim">${tf('zaver.souhrn', {
      n: hlavni.filter(n => splnene.includes(n.id)).length, c: hlavni.length, s: fmtNum(skore),
    })}</div>`
    + `<div class="zaver-lista"><button id="btn-zaver-zpet" class="active">${t('zaver.zpet')}</button></div>`,
  )
  el.classList.add('zaver')
  onTap(el.querySelector('#btn-zaver-zpet'), () => { el.remove(); zpet() })
}
