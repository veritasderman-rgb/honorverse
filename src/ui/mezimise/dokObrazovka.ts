/** Obrazovka DOK: přídel, volby a jejich následky. */
import './mezimise.css'
import { SHIP_CLASSES } from '../../data/defs'
import { SOLO } from '../../data/rewards'
import { shipClassName } from '../../data/shipsEn'
import { missionTitle } from '../../data/briefings'
import { SCENARIOS } from '../../data/missions'
import { t, tf } from '../i18n'
import { loadCrew } from '../posadka/stav'
import { CREW_IDS } from '../posadka/stav'
import type { UiDeps } from '../posadka/rozhovor'
import { nextMission } from '../posadka/stav'
import {
  cena, doSola, lzeVybrat, nactiDok, NIC, POSILA, potvrdDok, prepni, ulozDok, volbyProMisi, zbyva,
  type Dok, type MimoDok, type Volba,
} from './dok'
import { cenik, mimoDok, nactiTazeni } from './tazeni'

const e = (s: string): string =>
  s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** krátký název volby (dok i příprava mise) */
export function nazevVolby(v: Volba): string {
  if (v.startsWith('oprava:')) return tf('mezimise.dok.oprava', { lod: v.slice(7) })
  if (v.startsWith('volno:')) return tf('mezimise.dok.volno', { kdo: t(`speaker.${v.slice(6)}`) })
  return tf(`mezimise.dok.${v}`, { lod: POSILA.name })
}

function popisVolby(v: Volba): string {
  if (v.startsWith('oprava:')) return t('mezimise.dok.opravaPopis')
  if (v.startsWith('volno:')) return t('mezimise.dok.volnoPopis')
  if (v === 'posila') {
    const def = SHIP_CLASSES[POSILA.classId]
    return tf('mezimise.dok.posilaPopis', { trida: def ? shipClassName(def) : POSILA.classId })
  }
  return t(`mezimise.dok.${v}Popis`)
}

/** co z doku poletí do mise (řádek v přípravě); '' = nic */
export function shrnutiDoku(d: Dok | null, mise: string | null = null): string {
  if (!d) return ''
  return volbyProMisi(d.vybrano, mise).map(nazevVolby).join(' · ')
}

/** stojí za to dok otevřít? (zbývá na něco) */
export function dokNabizi(d: Dok | null, mise: string | null = null, m: MimoDok = d ? mimoDok(nactiTazeni(), d.po) : NIC): boolean {
  return !!d && volbyDoku(d, mise).some(v => lzeVybrat(d, v, m))
}

/** co z přídělu vzala mapa a proč jsou díly levnější nebo dražší; '' = hráč na mapu nesáhl */
function radekTazeni(d: Dok): string {
  const tz = nactiTazeni(), m = mimoDok(tz, d.po), c = cenik(tz, d.po)
  const r: string[] = []
  if (m.dny || m.dily) r.push(tf('tazeni.dok.ubrano', { dny: m.dny, dily: m.dily }))
  if (c.cenik && c.sklad) r.push(tf(c.cenik < 0 ? 'tazeni.dok.blizko' : 'tazeni.dok.daleko', { m: misto(c.sklad.kde!), n: c.skoku }))
  for (const p of tz.prepady) r.push(tf('tazeni.prepad', { m: misto(p.kde), n: p.dily }))
  return r.length ? `<div class="dok-tazeni">${r.map(x => `<div>${e(x)}</div>`).join('')}</div>` : ''
}
const misto = (id: string): string => missionTitle(id, SCENARIOS[id]?.title ?? id)

/** nabídka doku; před sólovou misí bez posily a plošin (už vybrané jdou vrátit) */
export function volbyDoku(d: Dok, mise: string | null): Volba[] {
  const crew = loadCrew()
  const po = d.po
  const volno = CREW_IDS
    .filter(id => d.vybrano.includes(`volno:${id}`)
      || (crew.members[id].woundedFor !== null && crew.members[id].woundedFor !== po))
    .map((id): Volba => `volno:${id}`)
  const vse: Volba[] = [
    ...d.poskozene.map((s): Volba => `oprava:${s.name}`),
    'rakety', 'obrana', 'plosiny', 'posila', ...volno,
  ]
  return mise && SOLO.has(mise) ? vse.filter(v => doSola(v) || d.vybrano.includes(v)) : vse
}

export function ukazDok(ui: UiDeps, zavreno: () => void, mise: string | null = null): void {
  let d = nactiDok()
  if (!d) { zavreno(); return }
  const el = ui.overlay('')
  el.classList.add('dok')
  const box = el.querySelector<HTMLElement>('.box')!
  const m = mimoDok(nactiTazeni(), d.po)

  const kresli = (): void => {
    const dok = d!
    const z = zbyva(dok, m)
    const pristi = mise ?? nextMission(dok.po, [])
    const solo = !!pristi && SOLO.has(pristi)
    const radky = volbyDoku(dok, pristi).map(v => {
      const vzato = dok.vybrano.includes(v)
      const hotovo = dok.hotovo.includes(v)
      const c = cena(v, dok.ztraty, m.cenik)
      const lod = v.startsWith('oprava:') ? dok.poskozene.find(s => s.name === v.slice(7)) : null
      return `<button class="dok-volba${vzato ? ' active' : ''}" data-v="${e(v)}" aria-pressed="${vzato}"`
        + `${hotovo || (!vzato && !lzeVybrat(dok, v, m)) ? ' disabled' : ''}>`
        + `<span class="dok-nazev">${vzato ? '■' : '□'} ${e(nazevVolby(v))}`
        + `${lod ? ` <span class="dim">(${tf('mezimise.dok.trup', { p: lod.trup })})</span>` : ''}</span>`
        + `<span class="dok-cena">${tf('mezimise.dok.cena', { dny: c.dny, dily: c.dily })}</span>`
        + `<span class="dok-popis">${e(popisVolby(v))}</span></button>`
    }).join('')
    box.innerHTML =
      `<h2>${t('mezimise.dok.titul')}</h2>`
      + `<div class="brief">${e(t('mezimise.dok.uvod'))}</div>`
      + `<div class="dok-zdroje" role="status">${t('mezimise.dok.dny')} <b>${z.dny}</b>/${dok.dny}`
      + ` · ${t('mezimise.dok.dily')} <b>${z.dily}</b>/${dok.dily}`
      + (dok.ztraty ? ` <span class="amber">· ${t('mezimise.dok.ztraty')}</span>` : '')
      + `</div>`
      + radekTazeni(dok)
      + (pristi && SCENARIOS[pristi]
        ? `<div class="dim">${tf('mezimise.dok.pristi', { m: e(missionTitle(pristi, SCENARIOS[pristi].title)) })}</div>` : '')
      + (solo ? `<div class="amber">${e(t('mezimise.dok.solo'))}</div>` : '')
      + `<div class="dok-volby">${radky}</div>`
      + `<button id="dok-ok">${t(dok.vybrano.length === 0 ? 'mezimise.dok.hned' : 'mezimise.dok.hotovo')}</button>`
  }

  box.addEventListener('click', ev => {
    const cil = (ev.target as Element).closest<HTMLElement>('[data-v],#dok-ok')
    if (!cil) return
    if (cil.id === 'dok-ok') {
      potvrdDok(d!)
      el.remove()
      zavreno()
      return
    }
    const v = cil.dataset.v as Volba
    d = prepni(d!, v, m)
    ulozDok(d)
    kresli()
    box.querySelector<HTMLElement>(`[data-v="${CSS.escape(v)}"]`)?.focus()
  })
  kresli()
}
