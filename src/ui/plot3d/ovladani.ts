/**
 * 3D mapa bitvy — tlačítka pohledu, posuvník výšky kurzu a tip na šikmý pohled.
 * Funguje i bez WebGL, náklon je jen výpočet.
 */
import './plot3d.css'
import type { SimState } from '../../sim/types'
import { t } from '../i18n'
import type { TacticalPlot } from '../plot'
import { fmtVyska, mimoRovinu, nabizetVysku, naPosuvnik, vyskaVeHre, zPosuvniku } from './vyska'

const KLIC_TIP = 'wob-tip-naklon'

export class OvladaniPohledu {
  private pohledy: HTMLElement
  private vyska: HTMLElement
  private tip: HTMLElement
  private stav: SimState | null = null
  private jazyk = ''
  private tipHotov = false

  constructor(root: HTMLElement, private plot: TacticalPlot) {
    try { this.tipHotov = localStorage.getItem(KLIC_TIP) === '1' } catch { /* noop */ }
    const prvek = (id: string): HTMLElement => {
      const e = document.createElement('div')
      e.id = id
      root.appendChild(e)
      return e
    }
    this.pohledy = prvek('p3-pohled')
    this.vyska = prvek('p3-vyska')
    this.tip = prvek('p3-tip')
    // mimo bitvu není co natáčet
    this.pohledy.hidden = this.vyska.hidden = this.tip.hidden = true
    this.napis()

    const stisk = (e: HTMLElement, f: (co: string) => void): void => {
      e.addEventListener('click', u => {
        const b = (u.target as Element).closest<HTMLElement>('[data-p3]')
        if (b) f(b.dataset.p3!)
        // mezerník patří pauze, ne naposledy stisknutému tlačítku
        b?.blur()
      })
    }
    stisk(this.pohledy, co => {
      if (co === 'shora') plot.pohledShora()
      else if (co === 'ramuj') plot.vyramuj()
      else plot.pohledSikmo()
    })
    stisk(this.tip, co => { this.zavriTip(); if (co === 'ano') plot.pohledSikmo() })
    stisk(this.vyska, () => plot.setKurz(true))
    this.vyska.addEventListener('input', e => {
      plot.setKurz(true, zPosuvniku(Number((e.target as HTMLInputElement).value)))
    })
    plot.onPohled = () => this.prekresli()
    this.prekresli()
  }

  update(s: SimState): void {
    this.stav = s
    this.pohledy.hidden = false
    this.prekresli()
    if (this.tipHotov || s.outcome !== 'running' || document.querySelector('.overlay')) return
    // kdo si pohled naklonil sám, tip nepotřebuje
    if (!this.plot.jeShora) this.zavriTip()
    else if (this.tip.hidden && vyskaVeHre(s)) this.tip.hidden = false
  }

  private zavriTip(): void {
    this.tip.hidden = true
    this.tipHotov = true
    try { localStorage.setItem(KLIC_TIP, '1') } catch { /* noop */ }
  }

  private napis(): void {
    this.jazyk = t('plot3d.shora')
    const b = (co: string, text: string, tip = ''): string =>
      `<button type="button" data-p3="${co}"${tip ? ` title="${tip}" aria-label="${tip}"` : ''}>${text}</button>`
    this.pohledy.innerHTML = b('shora', t('plot3d.shora'), t('plot3d.shoraTip'))
      + b('sikmo', t('plot3d.sikmo'), t('plot3d.sikmoTip')) + b('ramuj', t('plot3d.ramuj'), t('plot3d.ramujTip'))
    this.tip.innerHTML = `<p>${t('plot3d.tip')}</p>${b('ano', t('plot3d.tipAno'))}${b('ne', t('plot3d.tipNe'))}`
    this.vyska.innerHTML = `<output></output>`
      + `<input type="range" min="-100" max="100" step="1" aria-label="${t('plot3d.vyskaKurzu')}">`
      + b('lod', t('plot3d.vyskaLodi'))
  }

  private prekresli(): void {
    if (this.jazyk !== t('plot3d.shora')) this.napis()
    const [shora, sikmo, ramuj] = this.pohledy.querySelectorAll('button')
    const nahore = this.plot.jeShora
    ramuj.disabled = !this.plot.maCil
    for (const [b, ano] of [[shora, nahore], [sikmo, !nahore]] as const) {
      b.classList.toggle('active', ano)
      b.setAttribute('aria-pressed', String(ano))
    }
    const s = this.stav
    const dotyk = document.body.classList.contains('phone') || document.body.classList.contains('tablet')
    // myší se výška táhne přímo v mapě, posuvník je pro prst a pro pohled shora
    const treba = !!s && (vyskaVeHre(s) ? dotyk || nahore : dotyk && (!nahore || nabizetVysku(s)))
    this.vyska.hidden = !this.plot.rezimKurzu || !treba
    if (this.vyska.hidden) return
    const z = this.plot.vyskaKurzu
    this.vyska.querySelector('output')!.textContent = mimoRovinu({ x: 0, y: 0, z }) ? fmtVyska(z) : t('plot3d.vRovine')
    const p = this.vyska.querySelector('input')!
    if (document.activeElement !== p || Number(p.value) !== naPosuvnik(z)) p.value = String(naPosuvnik(z))
  }
}
