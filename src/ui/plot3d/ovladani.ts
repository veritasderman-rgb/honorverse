/**
 * 3D mapa bitvy — tlačítka pohledu, posuvník výšky kurzu a tip na šikmý pohled.
 * Funguje i bez WebGL, náklon je jen výpočet.
 */
import './plot3d.css'
import type { SimState } from '../../sim/types'
import { dist } from '../../sim/vec'
import { t } from '../i18n'
import type { TacticalPlot } from '../plot'
import { fmtVyska, mimoRovinu, nabizetVysku, naPosuvnik, vyskaVeHre, zPosuvniku } from './vyska'

const KLIC_TIP = 'wob-tip-3d'
/** kdo si sám přepnul na pohled shora, dostane příště zase pohled shora */
const KLIC_POHLED = 'wob-bitva-pohled'

export class OvladaniPohledu {
  private pohledy: HTMLElement
  private vyska: HTMLElement
  private tip: HTMLElement
  private stav: SimState | null = null
  private jazyk = ''
  private tipHotov = false
  private chceShora = false
  /** bitva, ve které se už kamera sama naklonila (jednou, dál rozhoduje hráč) */
  private naklonena = ''
  private minulyCas = 0

  constructor(root: HTMLElement, private plot: TacticalPlot) {
    try { this.tipHotov = localStorage.getItem(KLIC_TIP) === '1'; this.chceShora = localStorage.getItem(KLIC_POHLED) === 'shora' } catch { /* noop */ }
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
      if (co === 'shora') { plot.pohledShora(); this.zapamatuj(true) }
      else if (co === 'ramuj') plot.vyramuj()
      else { plot.pohledSikmo(); this.zapamatuj(false) }
    })
    stisk(this.tip, co => { this.zavriTip(); if (co === 'ne') { plot.pohledShora(); this.zapamatuj(true) } })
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
    this.naklon(s)
    this.prekresli()
    if (this.tipHotov || s.outcome !== 'running' || document.querySelector('.overlay')) return
    if (!this.plot.jeShora && this.tip.hidden && vyskaVeHre(s)) this.tip.hidden = false
  }

  /** bitva, kde se létá i ve výšce, se otevře ve 3D; jednou, pak rozhoduje hráč */
  private naklon(s: SimState): void {
    if (s.t < this.minulyCas) this.naklonena = ''
    this.minulyCas = s.t
    if (this.naklonena === s.scenarioId || s.outcome !== 'running' || !vyskaVeHre(s)) return
    this.naklonena = s.scenarioId
    if (this.chceShora || !this.plot.jeShora) return
    this.plot.pohledSikmo()
    // záběr rovnou na obě flotily, ne na prázdno kolem nich
    const my = s.ships.find(l => l.id === this.plot.followId)
    const cil = my && s.contacts.player.filter(c => s.ships.find(l => l.id === c.shipId)?.side === 'enemy' && !c.memory)
      .sort((a, b) => dist(b.pos, my.pos) - dist(a.pos, my.pos))[0]
    if (cil) this.plot.vyramuj(cil.shipId)
  }

  private zapamatuj(shora: boolean): void {
    this.chceShora = shora
    try { localStorage.setItem(KLIC_POHLED, shora ? 'shora' : 'sikmo') } catch { /* noop */ }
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
