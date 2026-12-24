/**
 * Prohlídka soustavy: obrazovka nad mapou. Panel s tím, co o místě víme, je
 * tu hned; 3D pohled se dotáhne na pozadí a bez WebGL prostě chybí.
 */
import { SCENARIOS } from '../../data/missions'
import { SHIP_CLASSES } from '../../data/defs'
import { shipClassName } from '../../data/shipsEn'
import { ZPRAVODAJSTVI } from '../../data/zpravodajstvi'
import { maGrafiku } from '../bojkamera/grafika'
import { Kvalita, NEUNOSNE, STUPNE } from '../bojkamera/kvalita'
import { mistoMise, type Misto } from '../bojkamera/mista'
import { getLang, t, tf } from '../i18n'
import { esc } from '../panels'
import type { Soustava3D } from './soustava3d'
import { nactiTrosky, type Vrak } from './trosky'

export interface Navsteva {
  id: string
  nazev: string
  hotovo: boolean
  /** zapnutá 3D mapa (vypnutá platí i tady) */
  chce3D: boolean
}

/** co v soustavě je, slovy; totéž, co ukazuje 3D pohled */
export function popisMista(m: Misto): string[] {
  const planeta = (p: NonNullable<Misto['planeta']>): string =>
    t(`tazeni.teleso.${p.druh === 'plyn' && p.prstenec ? 'prstenec' : p.druh}`)
  return [
    t('tazeni.teleso.hvezda'),
    ...(m.planeta ? [planeta(m.planeta)] : []),
    ...(m.mesic ? [planeta(m.mesic)] : []),
    ...[...new Set((m.stavby ?? []).map(s => t(`tazeni.stavba.${s.model}`)))],
    ...(m.pole ?? []).map(p => t(`tazeni.pole.${p.druh}`)),
  ]
}

export const radekVraku = (v: Vrak): string => {
  const def = SHIP_CLASSES[v.trida]
  const jmeno = def ? shipClassName(def) : v.trida
  // „třída Burgos“ sama neřekne, co to bylo za loď
  const druh = def && /^(DD|CL|CA|BC|DN)$/.test(def.hullCode) && /^třída |[- ]class$/.test(jmeno) ? `${t(`hull.${def.hullCode}`).toLowerCase()}, ` : ''
  return `${v.pocet}× ${druh}${jmeno} (${t(`tazeni.strana.${v.strana}`)})`
}

export class Prohlidka {
  readonly el = document.createElement('section')
  private platno: HTMLCanvasElement | null = null
  private scena: Soustava3D | null = null
  private navsteva: Navsteva | null = null
  private raf = 0
  private cas = 0
  private minule = 0
  private prsty = new Map<number, { x: number; y: number }>()
  private rozpeti = 0
  private kvalita: Kvalita
  /** grafika to neutáhla: do konce návštěvy mapy zůstává jen panel */
  private vzdano = false
  private zruseno = false

  constructor(private telefon: boolean, private klid: boolean, private zpet: () => void) {
    this.kvalita = new Kvalita(telefon ? 1 : 0)
    this.el.className = 'hm-prohlidka'
    this.el.hidden = true
    this.el.setAttribute('role', 'dialog')
    this.el.setAttribute('aria-modal', 'true')
    this.el.tabIndex = -1
    this.ovladani()
  }

  get otevrena(): boolean { return this.navsteva !== null }

  otevri(n: Navsteva): void {
    this.navsteva = n
    const sc = SCENARIOS[n.id]
    const misto = mistoMise(n.id, sc?.ambient, sc?.decor)
    const vraky = n.hotovo ? nactiTrosky()[n.id] : undefined
    const intel = ZPRAVODAJSTVI[n.id]
    const nadpis = (k: string): string => `<h3>${t(k)}</h3>`
    this.el.setAttribute('aria-label', tf('tazeni.prohlidka.aria', { m: n.nazev }))
    this.el.querySelector('.hm-p-ui')?.remove()
    this.el.insertAdjacentHTML('beforeend',
      `<div class="hm-p-ui"><button type="button" class="hm-p-zpet">${esc(t('tazeni.prohlidka.zpet'))}</button>`
      + `<p class="hm-p-stav" role="status">${n.chce3D && !this.vzdano ? t('tazeni.prohlidka.nacitam') : t('tazeni.prohlidka.bez3d')}</p>`
      + `<aside class="hm-p-panel"><h2>${esc(n.nazev)}</h2>`
      + nadpis('tazeni.prohlidka.misto') + `<p>${esc(popisMista(misto).join(', '))}</p>`
      + (intel ? nadpis(n.hotovo ? 'tazeni.prohlidka.bylo' : 'tazeni.prohlidka.nepritel') + `<p>${esc(intel[getLang()])}</p>` : '')
      + (n.hotovo ? nadpis('tazeni.prohlidka.trosky')
        + (vraky?.length ? `<ul>${vraky.map(v => `<li>${esc(radekVraku(v))}</li>`).join('')}</ul>`
          : `<p>${t(vraky ? 'tazeni.prohlidka.bezTrosek' : 'tazeni.prohlidka.nevime')}</p>`) : '')
      + `</aside></div>`)
    this.el.hidden = false
    this.el.classList.remove('hotovo')
    requestAnimationFrame(() => this.el.classList.add('videt'))
    this.el.querySelector<HTMLElement>('.hm-p-zpet')!.focus({ preventScroll: true })
    if (n.chce3D && !this.vzdano) void this.rozjed(n, misto, vraky ?? [])
  }

  private stav(klic: string): void {
    const e = this.el.querySelector('.hm-p-stav')
    if (e) e.textContent = klic ? t(klic) : ''
  }

  private async rozjed(n: Navsteva, misto: Misto, vraky: readonly Vrak[]): Promise<void> {
    if (!maGrafiku()) { this.stav('tazeni.prohlidka.bez3d'); return }
    try {
      if (!this.scena) {
        const { Soustava3D } = await import('./soustava3d')
        if (this.zruseno || this.navsteva !== n) return
        const platno = document.createElement('canvas')
        platno.setAttribute('aria-hidden', 'true')
        platno.addEventListener('webglcontextlost', () => { if (!this.zruseno) this.vzdej() })
        this.el.prepend(platno)
        this.platno = platno
        this.scena = new Soustava3D(platno, import.meta.env.BASE_URL, this.telefon, this.klid)
      }
      const s = this.scena
      this.zmer()
      if (!await s.postav(misto, vraky) || this.zruseno || this.navsteva !== n) return
      // první snímek platí za nahrání do grafiky, měří se až druhý
      s.snimek(0, 0, false)
      const od = performance.now()
      s.snimek(0, 0, false)
      const gl = s.plocha
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      if (performance.now() - od > NEUNOSNE && !maGrafiku.vynutit()) { this.vzdej(); return }
      this.stav('tazeni.prohlidka.rada')
      this.el.classList.add('hotovo')
      this.cas = 0
      this.minule = performance.now()
      cancelAnimationFrame(this.raf)
      this.raf = requestAnimationFrame(x => this.krok(x))
    } catch { if (!this.zruseno) this.vzdej() }
  }

  private vzdej(): void {
    this.vzdano = true
    cancelAnimationFrame(this.raf)
    this.el.classList.remove('hotovo')
    const { scena, platno } = this
    this.scena = null
    this.platno = null
    scena?.zlikviduj()
    platno?.remove()
    this.stav('tazeni.prohlidka.bez3d')
  }

  private krok(ted: number): void {
    if (!this.navsteva || !this.scena) return
    this.raf = requestAnimationFrame(x => this.krok(x))
    const ms = ted - this.minule
    if (ms < 30 || document.hidden) return
    this.minule = ted
    const dt = Math.min(0.1, ms / 1000)
    this.cas += dt
    if (!maGrafiku.vynutit()) {
      const z = this.kvalita.zmer(ms - 16)
      if (z === 'vzdat') { this.vzdej(); return }
      if (z === 'zmena') this.zmer()
    }
    try { this.scena.snimek(this.cas, dt, this.prsty.size > 0) } catch { this.vzdej() }
  }

  /** volná plocha je to, co nezakrývá panel (vpravo, na výšku dole) */
  zmer(): void {
    if (!this.scena || !this.navsteva) return
    const w = this.el.clientWidth, h = this.el.clientHeight
    const p = this.el.querySelector('.hm-p-panel')!.getBoundingClientRect()
    const dole = p.width > w * 0.7
    this.scena.velikost(w, h, dole ? { x: 0, y: 0, w, h: Math.max(120, p.top) } : { x: 0, y: 0, w: Math.max(200, p.left), h }, Math.min(this.kvalita.stupen, STUPNE.length - 1))
  }

  zavri(): void {
    if (!this.navsteva) return
    this.navsteva = null
    this.prsty.clear()
    cancelAnimationFrame(this.raf)
    this.el.classList.remove('videt', 'hotovo')
    setTimeout(() => { if (!this.navsteva) this.el.hidden = true }, this.klid ? 0 : 320)
    this.zpet()
  }

  /** klávesy; vrací true, když ji prohlídka spotřebovala */
  klavesa(e: KeyboardEvent): void {
    if (e.key === 'Escape') { this.zavri(); return }
    const o = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]
    if (o) { e.preventDefault(); this.scena?.otoc(o[0], o[1], false) }
    if (e.key === '+' || e.key === '=') this.scena?.priblizit(1.15)
    if (e.key === '-') this.scena?.priblizit(1 / 1.15)
  }

  private ovladani(): void {
    const { el, prsty } = this
    el.addEventListener('click', e => { if ((e.target as Element).closest('.hm-p-zpet')) this.zavri() })
    const mimo = (e: Event): boolean => (e.target as Element).closest('.hm-p-panel, .hm-p-zpet') !== null
    const rozpeti = (): number => {
      const [a, b] = [...prsty.values()]
      return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }
    el.addEventListener('pointerdown', e => {
      if (mimo(e) || e.button !== 0) return
      prsty.set(e.pointerId, { x: e.clientX, y: e.clientY })
      this.rozpeti = rozpeti()
      el.setPointerCapture(e.pointerId)
    })
    el.addEventListener('pointermove', e => {
      const q = prsty.get(e.pointerId)
      if (!q) return
      this.scena?.otoc((e.clientX - q.x) / prsty.size, (e.clientY - q.y) / prsty.size)
      q.x = e.clientX; q.y = e.clientY
      const r = rozpeti()
      if (r > 0 && this.rozpeti > 0) this.scena?.priblizit(r / this.rozpeti)
      this.rozpeti = r
    })
    const pust = (e: PointerEvent): void => { prsty.delete(e.pointerId); this.rozpeti = rozpeti(); this.scena?.pust() }
    el.addEventListener('pointerup', pust)
    el.addEventListener('pointercancel', pust)
    el.addEventListener('wheel', e => {
      if (mimo(e)) return
      e.preventDefault()
      this.scena?.priblizit(Math.exp(-e.deltaY * 0.0012))
    }, { passive: false })
  }

  zlikviduj(): void {
    this.zruseno = true
    this.navsteva = null
    cancelAnimationFrame(this.raf)
    this.scena?.zlikviduj()
    this.scena = null
    this.el.remove()
  }
}
