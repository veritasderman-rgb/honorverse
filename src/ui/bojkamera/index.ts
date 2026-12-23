/**
 * Bojová kamera — napojení na hru. Poslouchá události a snapshoty jako ostatní
 * HUD vrstvy, rozhodování je v čistých modulech (salvy, pravidla), obraz ve
 * scena.ts, který se spolu s three.js stahuje až při první salvě, jež se hodí.
 *
 * Záběr kreslí jen do vrstvy nad taktickou mapou, POD panely: rozkazy, komunikace
 * i toasty zůstávají vidět a fungují. Po dobu záběru běží čas nejvýš 1×, aby se
 * za pět sekund obrazu neodehrálo pět minut boje; simulace sama o kameře neví.
 */
import type { SimEvent, SimState } from '../../sim/types'
import type { UiState } from '../panels'
import { t } from '../i18n'
import { Kvalita, NEUNOSNE } from './kvalita'
import { titulek } from './popis'
import { jeNaZaber, jeZapnuto, MODELY, Rezie, utinaZaber, type Duvod } from './pravidla'
import { SberacSalv, type VysledekSalvy } from './salvy'
import type { Obdelnik, Zaber3D } from './scena'

/** '1' zapnuto, '0' vypnuto, jinak výchozí podle nastavení pohybu v systému */
const KLIC = 'wob-bojkamera'
/** ověřování bez grafické karty: '1' pustí i softwarové vykreslování a nic nevzdává */
const KLIC_VYNUTIT = 'wob-bojkamera-vynutit'
/** čas, kdy se v titulku objeví výsledek (s) */
const VYSLEDEK_OD = 4.3

const cti = (k: string): string | null => {
  try { return localStorage.getItem(k) } catch { return null }
}

const STYL = `#bojkamera{position:absolute;inset:0;z-index:4;display:none;background:#020306;cursor:pointer}
#bojkamera.on{display:block;animation:bkIn .18s ease-out}
@keyframes bkIn{from{opacity:0}}
#bojkamera canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#bojkamera .bk-titul{position:absolute;text-align:center;pointer-events:none;text-shadow:0 0 3px #000,0 1px 8px #000,0 0 18px #000;font-size:13px;line-height:1.45;color:#eaffea}
#bojkamera .bk-titul b{display:block;color:#d8b34f;font-size:15px;letter-spacing:1px}
#bojkamera .bk-titul small{display:block;font-size:11px;color:#b7dcb8}
#bojkamera .bk-konec{position:absolute;min-height:34px;padding:4px 14px;background:#05080ad0}
body.phone #bojkamera .bk-konec,body.tablet #bojkamera .bk-konec{min-height:44px}
body.phone #bojkamera .bk-titul b{font-size:13px}`

export class BojovaKamera {
  /** ověřování: snímky řídí test přes renderuj(t), smyčka neběží */
  rucne = false
  /** barevný nádech soustavy mise (Scenario.ambient) */
  nadech: string | undefined
  private zapnuto: boolean
  private readonly klid = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  private readonly vynutit = cti(KLIC_VYNUTIT) === '1'
  private sberac = new SberacSalv()
  private rezie = new Rezie()
  private udalosti: SimEvent[] = []
  private mise = ''
  private cas = 0
  private ui: UiState | null = null

  private obal: HTMLElement | null = null
  private platno!: HTMLCanvasElement
  private popisek!: HTMLElement
  private preskocit!: HTMLButtonElement
  private zaber: Zaber3D | null = null
  private priprava: Promise<void> | null = null
  private telefon = false
  /** zařízení to nezvládá nebo se něco nenačetlo → hra běží dál bez kamery */
  private nejde = false

  private bezi: VysledekSalvy | null = null
  private t = 0
  private delka = 0
  private kvalita = new Kvalita(1)
  private vratitKompresi: number | null = null

  constructor(private kontejner: HTMLElement, private setKomprese: (f: number) => void) {
    this.zapnuto = jeZapnuto(cti(KLIC), this.klid)
    this.pridejPrepinac()
    // ruční volba času během záběru platí — po něm nic nevracíme
    window.addEventListener('keydown', e => {
      if (!this.bezi) return
      if (e.key === 'Escape') this.konec(true)
      else if ([' ', '+', '=', '-', '_'].includes(e.key)) this.vratitKompresi = null
    }, true)
    // pointerdown, ne click: panely tlačítko překreslí hned při stisku a click už na něj nedojde
    document.addEventListener('pointerdown', e => {
      if (this.bezi && (e.target as Element).closest?.('[data-comp]')) this.vratitKompresi = null
    }, true)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.konec(true) })
    window.addEventListener('resize', () => { if (this.bezi) this.rozvrzeni() })
  }

  addEvents(udalosti: SimEvent[]): void {
    this.udalosti.push(...udalosti)
    if (this.bezi && udalosti.some(utinaZaber)) this.konec(false)
  }

  update(stav: SimState, ui: UiState): void {
    this.ui = ui
    if (stav.scenarioId !== this.mise || stav.t < this.cas) {
      // nová mise nebo návrat k uložené
      this.konec(false)
      this.mise = stav.scenarioId
      this.sberac = new SberacSalv()
      this.rezie = new Rezie()
    }
    this.cas = stav.t
    if (stav.outcome !== 'running') this.konec(false)
    if (this.udalosti.length === 0 && stav.missiles.length === 0) return
    const udalosti = this.udalosti
    this.udalosti = []
    const hotove = this.sberac.zpracuj(udalosti, stav)
    if (!this.zapnuto || this.nejde || stav.outcome !== 'running') return
    if (!this.zaber && udalosti.some(u => u.kind === 'launch')) this.mozna(stav)
    if (hotove.length === 0 || this.bezi || udalosti.some(utinaZaber) || this.obsazeno()) return
    const ted = performance.now()
    for (const v of hotove) {
      const duvod = this.rezie.zvaz(v, ui.ownShipId, ted)
      if (duvod && this.zaber) { this.spust(v, duvod); return }
    }
  }

  /** hráč zrovna něco vybírá nebo čte — obraz mu do toho nesmí skočit */
  private obsazeno(): boolean {
    return document.hidden || !!this.ui?.courseMode || !!this.ui?.selectMode
      || this.ui?.compression === 0 || document.querySelector('.overlay, #tutorial-layer.tut-dim') != null
  }

  /** letí salva, která by mohla dát záběr → stáhnout modely, než doletí */
  private mozna(stav: SimState): void {
    const trida = new Map(stav.ships.map(s => [s.id, s.classId]))
    const vlastni = this.ui?.ownShipId
    const hodi = stav.missiles.some(m => {
      const s = m.shooterId ?? -1
      return (s === vlastni || m.targetId === vlastni)
        && jeNaZaber(trida.get(s) ?? '', trida.get(m.targetId) ?? '')
    })
    if (hodi) this.priprava ??= this.priprav().catch(() => { this.vzdat() })
  }

  private async priprav(): Promise<void> {
    if (!this.maGrafiku()) { this.nejde = true; return }
    this.telefon = document.body.classList.contains('phone') || Math.min(innerWidth, innerHeight) < 500
    this.postavVrstvu()
    const { Zaber3D, DELKA } = await import('./scena')
    const z = new Zaber3D(this.platno, { telefon: this.telefon, klid: this.klid, zaklad: import.meta.env.BASE_URL })
    await z.priprav(Object.values(MODELY))
    const c = this.kontejner.getBoundingClientRect()
    const ms = z.zkusRychlost(MODELY['ca-bastion'], Math.round(c.width), Math.round(c.height))
    if (ms > NEUNOSNE && !this.vynutit) { this.vzdat(); z.zlikviduj(); return }
    this.delka = DELKA
    this.kvalita = new Kvalita(this.telefon ? 2 : 0)
    this.zaber = z
  }

  /** WebGL 2 s opravdovou grafikou; softwarové vykreslování by hru jen brzdilo */
  private maGrafiku(): boolean {
    const pamet = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    if (!this.vynutit && pamet !== undefined && pamet <= 2) return false
    const gl = document.createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: !this.vynutit })
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl != null
  }

  private postavVrstvu(): void {
    const styl = document.createElement('style')
    styl.textContent = STYL
    document.head.appendChild(styl)
    const o = document.createElement('div')
    o.id = 'bojkamera'
    this.platno = document.createElement('canvas')
    this.popisek = document.createElement('div')
    this.popisek.className = 'bk-titul'
    this.popisek.setAttribute('role', 'status')
    this.preskocit = document.createElement('button')
    this.preskocit.className = 'bk-konec'
    o.append(this.platno, this.popisek, this.preskocit)
    o.addEventListener('click', () => this.konec(true))
    this.platno.addEventListener('webglcontextlost', () => { this.vzdat() })
    this.kontejner.appendChild(o)
    this.obal = o
  }

  private vzdat(): void {
    this.nejde = true
    this.konec(true)
    try { this.zaber?.zlikviduj() } catch { /* kontext už neexistuje */ }
    this.zaber = null
    this.obal?.remove()
    this.obal = null
  }

  private spust(v: VysledekSalvy, duvod: Duvod): void {
    const z = this.zaber!
    try {
      this.obal!.classList.add('on')
      this.rozvrzeni()
      z.nastav(v, MODELY, this.nadech)
      this.bezi = v
      this.t = 0
      this.renderuj(0)
    } catch { this.vzdat(); return }
    this.rezie.spusteno(duvod, performance.now())
    const k = this.ui?.compression ?? 1
    this.vratitKompresi = k > 1 ? k : null
    // mimo právě běžící překreslení panelů
    if (k > 1) queueMicrotask(() => { if (this.bezi === v) this.setKomprese(1) })
    if (!this.rucne) this.smycka(v)
  }

  private smycka(v: VysledekSalvy): void {
    let minule = performance.now()
    const krok = (ted: number): void => {
      if (this.bezi !== v || !this.zaber) return
      const dt = ted - minule
      minule = ted
      this.t += Math.min(0.12, dt / 1000)
      if (this.t >= this.delka) { this.konec(true); return }
      const q = this.vynutit ? 'stejne' : this.kvalita.zmer(dt)
      if (q === 'vzdat') { this.vzdat(); return }
      if (q === 'zmena') this.zaber.kvalita(this.kvalita.stupen)
      try { this.renderuj(this.t) } catch { this.vzdat(); return }
      requestAnimationFrame(krok)
    }
    requestAnimationFrame(krok)
  }

  /** nakreslí záběr v čase t (s) i s titulkem */
  renderuj(cas: number): void {
    if (!this.zaber || !this.bezi) return
    this.zaber.renderuj(cas)
    const x = titulek(this.bezi)
    const hotovo = cas >= VYSLEDEK_OD
    const klic = `${this.bezi.salvoId}|${hotovo}|${x.raket}`
    if (this.popisek.dataset.klic === klic) return
    this.popisek.dataset.klic = klic
    const [b, s, m] = ['b', 'span', 'small'].map(e => document.createElement(e))
    b.textContent = x.kdo
    s.textContent = hotovo ? `${x.raket} · ${x.proslo}` : x.raket
    m.textContent = hotovo ? x.obrana : ''
    this.popisek.replaceChildren(b, s, m)
    this.preskocit.textContent = t('kamera.preskocit')
  }

  /** `vratit` = obnovit kompresi času; po důležité události zůstává 1× */
  private konec(vratit: boolean): void {
    if (!this.bezi) return
    this.bezi = null
    this.obal?.classList.remove('on')
    const k = this.vratitKompresi
    this.vratitKompresi = null
    if (vratit && k !== null && this.ui?.compression === 1) queueMicrotask(() => this.setKomprese(k))
  }

  /** kompozice patří do volné plochy mezi panely, obraz pokračuje i pod nimi */
  private rozvrzeni(): void {
    const c = this.kontejner.getBoundingClientRect()
    const volno = volnaPlocha(c, id => document.getElementById(id)?.getBoundingClientRect() ?? null)
    this.zaber!.velikost(Math.round(c.width), Math.round(c.height), volno)
    Object.assign(this.popisek.style, { left: `${volno.x + 50}px`, width: `${volno.w - 100}px`, top: `${volno.y + 8}px` })
    Object.assign(this.preskocit.style, { right: `${c.width - volno.x - volno.w + 8}px`, bottom: `${c.height - volno.y - volno.h + 8}px` })
  }

  private pridejPrepinac(): void {
    const misto = document.querySelector('.tb-audio')
    if (!misto) return
    const b = document.createElement('button')
    b.className = 'tb-kamera'
    b.textContent = '🎬'
    b.title = t('tb.kameraTip')
    const stav = (): void => {
      b.classList.toggle('active', this.zapnuto)
      b.setAttribute('aria-pressed', String(this.zapnuto))
    }
    stav()
    b.addEventListener('click', () => {
      this.zapnuto = !this.zapnuto
      try { localStorage.setItem(KLIC, this.zapnuto ? '1' : '0') } catch { /* noop */ }
      if (!this.zapnuto) this.konec(true)
      stav()
    })
    misto.insertBefore(b, misto.children[1] ?? null)
  }
}

type Okraje = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width' | 'height'>

/** obdélník, který panely nezakrývají (souřadnice kontejneru) */
export function volnaPlocha(c: Okraje, prvek: (id: string) => Okraje | null): Obdelnik {
  // skrytý nebo zasunutý šuplík nic nezabírá
  const vidim = (id: string): Okraje | null => {
    const r = prvek(id)
    return r && r.width > 0 && r.height > 0 && r.right > c.left + 8 && r.left < c.right - 8 ? r : null
  }
  const vlevo = Math.max(c.left, vidim('hud-tl')?.right ?? c.left, vidim('mobile-hud')?.right ?? c.left)
  const vpravo = Math.min(c.right, vidim('hud-tr')?.left ?? c.right, vidim('mobile-contacts')?.left ?? c.right)
  const nahore = Math.max(c.top, vidim('topbar')?.bottom ?? c.top)
  const dole = Math.min(c.bottom, vidim('hud-bottom')?.top ?? c.bottom)
  // na úzkém displeji s otevřenými šuplíky by nezbylo nic: pak celá šířka
  const uzke = vpravo - vlevo < 200
  return {
    x: uzke ? 0 : vlevo - c.left, y: nahore - c.top,
    w: uzke ? c.width : vpravo - vlevo, h: Math.max(160, dole - nahore),
  }
}
