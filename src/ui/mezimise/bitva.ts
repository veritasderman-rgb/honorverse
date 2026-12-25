/** Běh volné a denní bitvy: výzva, její sledování a řádky na výsledku. */
import './mezimise.css'
import type { Scenario, SimState } from '../../sim/types'
import { buildSkirmish, datumUTC, type DenniBitva, type SkirmishConfig } from '../../data/skirmish'
import { t, tf, fmtDec } from '../i18n'
import { fmtTime } from '../panels'
import { nactiHistorii, serie, ulozHistorii, zapis } from './denniStav'
import { idDenni } from './denniScenar'
import {
  casovyLimit, NASOBIC, presila, pripravVyzvu, sleduj, splnena, VYZVY, type SledovaniVyzvy, type Vyzva,
} from './vyzvy'

interface Bezici {
  id: string
  vyzva: SledovaniVyzvy | null
  /** jen denní bitva se započítaným pokusem */
  datum: string | null
}
let cekajici: Bezici | null = null
let bezici: Bezici | null = null

const sledovani = (vyzva: Vyzva | null, rangeKm: number): SledovaniVyzvy | null =>
  vyzva ? { vyzva, limit: casovyLimit(rangeKm), porusena: false } : null

/** denní bitva: zapamatuje výzvu a pokus, vrátí scénář ke spuštění */
export function novaBitva(
  sc: Scenario, s: { bitva: DenniBitva; vyzva: Vyzva | null; zapocitany: boolean },
): Scenario {
  cekajici = {
    id: idDenni(s.bitva.datum), vyzva: sledovani(s.vyzva, s.bitva.cfg.rangeKm),
    datum: s.zapocitany ? s.bitva.datum : null,
  }
  return pripravVyzvu(sc, s.vyzva)
}

/** tatáž bitva znovu: výzva se počítá od začátku, započítaný pokus už ne */
export function odvetaBitvy(): void {
  cekajici = bezici && { ...bezici, datum: null, vyzva: bezici.vyzva && { vyzva: bezici.vyzva.vyzva, limit: bezici.vyzva.limit, porusena: false } }
}

/** onReady: přiřadí čekající výzvu právě spuštěnému scénáři */
export function bitvaBezi(id: string): void {
  bezici = cekajici?.id === id ? cekajici : null
  cekajici = null
}

export function sledujBitvu(state: SimState): void {
  if (bezici?.vyzva && state.outcome === 'running') sleduj(bezici.vyzva, state)
}

export interface KonecBitvy { skore: number; zapocitany: boolean; html: string }

export function bitvaSkoncila(state: SimState, skore: number): KonecBitvy {
  const v = bezici?.vyzva ?? null
  const ok = !!v && splnena(v, state)
  const celkem = ok ? Math.round(skore * NASOBIC[v!.vyzva]) : skore
  const radky: string[] = []
  if (v) {
    radky.push(ok
      ? `<div class="ok">${tf('mezimise.vyzva.splnena', { v: t(`mezimise.vyzva.${v.vyzva}`), n: fmtDec(NASOBIC[v.vyzva], 2) })}</div>`
      : `<div class="bad">${tf('mezimise.vyzva.nesplnena', { v: t(`mezimise.vyzva.${v.vyzva}`) })}</div>`)
  }
  const zapocitany = !!bezici?.datum
  if (bezici && state.scenarioId.startsWith('daily-')) {
    if (zapocitany) {
      const h = zapis(nactiHistorii(), bezici.datum!, {
        win: state.outcome === 'win', score: celkem, t: state.t, vyzva: ok,
        losses: state.ships.filter(s => s.side === 'player' && s.destroyed).length,
      })
      ulozHistorii(h)
      radky.push(`<div class="amber">${tf('mezimise.denni.zapocitan', { n: serie(h, datumUTC(new Date())) })}</div>`)
    } else radky.push(`<div class="dim">${t('mezimise.denni.zkusebni')}</div>`)
  }
  return { skore: celkem, zapocitany, html: radky.join('') }
}

/** volba výzvy ve stavbě volné bitvy */
export function vyzvyVolneBitvy(el: HTMLElement, rangeKm: () => number) {
  let vybrana: Vyzva | null = null
  const kresli = (): void => {
    el.innerHTML = `<div class="mz-radek"><span>${t('mezimise.vyzva.titul')}:</span> `
      + [null, ...VYZVY].map(v =>
        `<button class="${v === vybrana ? 'active' : ''}" data-vyzva="${v ?? ''}" aria-pressed="${v === vybrana}">${t(`mezimise.vyzva.${v ?? 'zadna'}`)}</button>`).join('')
      + `</div>`
      + (vybrana
        ? `<div class="dim">${tf(`mezimise.vyzva.${vybrana}Popis`, { cas: fmtTime(casovyLimit(rangeKm())) })} (×${fmtDec(NASOBIC[vybrana], 2)})</div>` : '')
  }
  el.addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('[data-vyzva]')
    if (!b) return
    vybrana = (b.dataset.vyzva || null) as Vyzva | null
    kresli()
  })
  // limit „do času" závisí na zvolené vzdálenosti
  el.parentElement?.addEventListener('click', ev => {
    if ((ev.target as Element).closest('[data-km]')) queueMicrotask(kresli)
  })
  kresli()
  return {
    start(cfg: SkirmishConfig): Scenario {
      const c = vybrana === 'presila' ? presila(cfg) : cfg
      const sc = buildSkirmish(c)
      cekajici = { id: sc.id, vyzva: sledovani(vybrana, c.rangeKm), datum: null }
      return pripravVyzvu(sc, vybrana)
    },
  }
}
