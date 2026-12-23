/** Pruh převahy nad mapou — nenápadný, klikání propouští. */
import './mezimise.css'
import type { SimState } from '../../sim/types'
import { t } from '../i18n'
import { prevaha } from './prevaha'

export class PrevahaPruh {
  private el: HTMLElement
  private naposled = ''

  constructor(root: HTMLElement) {
    this.el = document.createElement('div')
    this.el.id = 'prevaha'
    this.el.hidden = true
    this.el.setAttribute('role', 'meter')
    this.el.setAttribute('aria-valuemin', '0')
    this.el.setAttribute('aria-valuemax', '100')
    root.appendChild(this.el)
  }

  update(state: SimState): void {
    const p = state.outcome === 'running' ? prevaha(state) : null
    this.el.hidden = !p
    if (!p) return
    const pct = Math.round(p.podil * 100)
    const klic = `${pct}|${p.neznamych}|${t('mezimise.prevaha.my')}`
    if (klic === this.naposled) return
    this.naposled = klic
    this.el.setAttribute('aria-label', t('mezimise.prevaha.popis'))
    this.el.setAttribute('aria-valuenow', String(pct))
    this.el.innerHTML = `<span>${t('mezimise.prevaha.my')}</span>`
      + `<span class="pv-pruh"><i style="width:${pct}%"></i></span>`
      + `<span class="pv-oni">${t('mezimise.prevaha.oni')}${p.neznamych > 0 ? ` +${p.neznamych}?` : ''}</span>`
  }
}
