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
import { SCENARIOS } from '../../data/missions'
import { ENERGY_MAX_RANGE } from '../../sim/constants'
import { AudioManager } from '../audio'
import { t } from '../i18n'
import { PLOSINY_PREDEHRA, SKOK } from './casovani'
import { jeTelefon, maGrafiku } from './grafika'
import { Kvalita, NEUNOSNE } from './kvalita'
import { SberacEnergie } from './energie'
import { jeVelka, sestava, SledovacFlotily, STROP_LODI, vyberLode, type Flotila } from './flotila'
import { titulekKandidata, type Titulek } from './popis'
import {
  hlasiKapitulaci, jeNaZaber, jeZapnuto, MODELY, podlePrednosti, Rezie, utinaZaber, uzVidel, zapamatujVidene, type Duvod,
} from './pravidla'
import { silnejsi, tridyKandidata, type Kandidat } from './rozhodujici'
import { SberacSalv } from './salvy'
import type { Obdelnik, Zaber3D } from './scena'
import { chystaSeSkok, skokNaKonci, type Skok } from './skok'
import { SberacUdalosti } from './udalosti'
import type { ozvucZaber, ZvukZaberu } from './zvuk'

/** '1' zapnuto, '0' vypnuto, jinak výchozí podle nastavení pohybu v systému */
const KLIC = 'wob-bojkamera'
/** čas, kdy se v titulku objeví výsledek (s) */
const VYSLEDEK_OD = {
  salva: 4.3, plosiny: 4.3 + PLOSINY_PREDEHRA, zniceni: 2.9, kapitulace: 2.1, tezkyZasah: 0.8,
  energie: 3.8, flotila: 0.9, skok: SKOK.skok + 0.3,
} as const
const vysledekOd = (k: Kandidat): number =>
  VYSLEDEK_OD[k.typ === 'udalost' ? k.udalost.druh : k.typ === 'salva' && k.salva.plosiny ? 'plosiny' : k.typ]
/** kolik celkového záběru musí proběhnout, aby platil za viděný (s) */
const FLOTILA_VIDENO = 1.5
/** jak dlouho asi trvá hláška posádky (s): záběr pod ní ztichne */
const delkaHlasky = (text: string): number => Math.min(9, 1.2 + text.length * 0.062)

const cti = (k: string): string | null => {
  try { return localStorage.getItem(k) } catch { return null }
}

const STYL = `#bojkamera{position:absolute;inset:0;z-index:4;display:none;background:#020306;cursor:pointer}
#bojkamera.on{display:block;animation:bkIn .18s ease-out}
@keyframes bkIn{from{opacity:0}}
#bojkamera.prehravka{position:fixed;z-index:40}
#bojkamera canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#bojkamera .bk-titul{position:absolute;text-align:center;pointer-events:none;text-shadow:0 0 3px #000,0 1px 8px #000,0 0 18px #000;font-size:13px;line-height:1.45;color:#eaffea}
#bojkamera .bk-titul b{display:block;color:#d8b34f;font-size:15px;letter-spacing:1px}
#bojkamera .bk-titul small{display:block;font-size:11px;color:#b7dcb8}
#bojkamera .bk-konec{position:absolute;min-height:34px;padding:4px 14px;background:#05080ad0}
body.phone #bojkamera .bk-konec,body.tablet #bojkamera .bk-konec{min-height:44px}
body.phone #bojkamera .bk-titul b{font-size:13px}
.bk-okamzik{margin:12px 0 4px}
.bk-okamzik span{display:block;margin-top:4px;color:#b7dcb8}`

export class BojovaKamera {
  /** ověřování: snímky řídí test přes renderuj(t), smyčka neběží */
  rucne = false
  /** barevný nádech soustavy mise (Scenario.ambient) */
  nadech: string | undefined
  private zapnuto: boolean
  private readonly klid = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  private readonly vynutit = maGrafiku.vynutit()
  private sberac = new SberacSalv()
  private sberacUdalosti = new SberacUdalosti()
  private sberacEnergie = new SberacEnergie()
  private flotila = new SledovacFlotily()
  /** mise skončila skokem za hyperlimit; pustí se nad obrazovkou výsledku */
  private skok: Skok | null = null
  private zvuk: ZvukZaberu | null = null
  private ozvucZaber: typeof ozvucZaber | null = null
  /** nejsilnější okamžik mise — nabízí se k přehrání až na obrazovce výsledku */
  private okamzik: Kandidat | null = null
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
  private stahuji = new Set<string>()
  private dalsiPohled = 0
  private telefon = false
  /** zařízení to nezvládá nebo se něco nenačetlo → hra běží dál bez kamery */
  private nejde = false

  private bezi: Kandidat | null = null
  /** běží přehrávka z obrazovky výsledku, ne záběr ve hře */
  private prehravka = false
  /** přehrávka se spustila sama (skok), hráč si ji nevyžádal */
  private uvod = false
  private titulek: Titulek = { kdo: '', raket: '', proslo: '', obrana: '' }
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
      // přehrávka leží nad výsledkem: klávesa ji zavře a dál nepropadne
      if (this.prehravka && ['Escape', 'Enter', ' '].includes(e.key)) {
        e.stopImmediatePropagation()
        e.preventDefault()
        this.konec(true)
      } else if (e.key === 'Escape') this.konec(true)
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
    if (this.bezi && !this.prehravka && udalosti.some(utinaZaber)) this.konec(false)
    for (const u of udalosti) if (u.speaker || u.voId) this.zvuk?.hlaska(delkaHlasky(u.text))
  }

  update(stav: SimState, ui: UiState): void {
    this.ui = ui
    if (stav.scenarioId !== this.mise || stav.t < this.cas) {
      // nová mise nebo návrat k uložené
      this.konec(false)
      this.mise = stav.scenarioId
      this.sberac = new SberacSalv()
      this.sberacUdalosti = new SberacUdalosti()
      this.sberacEnergie = new SberacEnergie()
      this.flotila = new SledovacFlotily()
      this.skok = null
      this.rezie = new Rezie()
      this.okamzik = null
      this.dalsiPohled = 0
    }
    this.cas = stav.t
    if (stav.outcome !== 'running' && !this.prehravka) {
      this.konec(false)
      this.skok ??= skokNaKonci(SCENARIOS[stav.scenarioId], stav)
    }
    const udalosti = this.udalosti
    this.udalosti = []
    const nove = podlePrednosti(this.sberacUdalosti.zpracuj(udalosti, stav))
    const hotove = udalosti.length === 0 && stav.missiles.length === 0 ? [] : this.sberac.zpracuj(udalosti, stav)
    const paprsky = this.sberacEnergie.zpracuj(udalosti, stav)
    const bitva = this.flotila.zpracuj(udalosti, stav)
    // kandidát se pamatuje i s vypnutou kamerou: přehraje se jen na přání
    for (const salva of hotove) this.okamzik = silnejsi(this.okamzik, { typ: 'salva', salva })
    for (const energie of paprsky) this.okamzik = silnejsi(this.okamzik, { typ: 'energie', energie })
    for (const udalost of nove) this.okamzik = silnejsi(this.okamzik, { typ: 'udalost', udalost })
    if (this.skok) this.okamzik = silnejsi(this.okamzik, { typ: 'skok', skok: this.skok })
    if (!this.zapnuto || this.nejde || stav.outcome !== 'running') return
    if (udalosti.some(u => u.kind === 'launch')) this.mozna(stav, udalosti)
    this.predem(stav)
    if ((hotove.length === 0 && nove.length === 0 && paprsky.length === 0 && !bitva) || this.bezi || this.obsazeno()) return
    if (udalosti.some(u => utinaZaber(u) && !hlasiKapitulaci(u, nove))) return
    const ted = performance.now()
    const zkus = (k: Kandidat, duvod: Duvod | null): boolean => {
      if (!duvod || !this.pripraveno(k)) return false
      this.spust(k, duvod)
      return true
    }
    for (const udalost of nove) if (zkus({ typ: 'udalost', udalost }, this.rezie.zvazUdalost(udalost, ui.ownShipId, ted))) return
    if (bitva && !uzVidel('flotila', this.mise) && zkus({ typ: 'flotila', flotila: bitva }, this.rezie.zvazFlotilu(ted))) return
    for (const energie of paprsky) if (zkus({ typ: 'energie', energie }, this.rezie.zvazEnergii(energie, ui.ownShipId, ted))) return
    for (const salva of hotove) if (zkus({ typ: 'salva', salva }, this.rezie.zvaz(salva, ui.ownShipId, ted))) return
  }

  private pripraveno(k: Kandidat): boolean {
    const z = this.zaber
    if (!z || !z.maMisto) return false
    if (k.typ === 'flotila') return z.maFlotilu(modelyFlotily(k.flotila))
    return z.maModely(tridyKandidata(k).map(x => MODELY[x])) && (k.typ !== 'salva' || !k.salva.plosiny || z.maPlosiny)
  }

  private stahniJednou(klic: string, prace: () => Promise<void>): void {
    if (this.stahuji.has(klic)) return
    this.stahuji.add(klic)
    void prace().catch(() => { this.vzdat() }).finally(() => { this.stahuji.delete(klic) })
  }

  /** modely pro záběry, které se dají čekat: velká bitva, energetický dosah, hyperlimit */
  private predem(stav: SimState): void {
    if (stav.t < this.dalsiPohled) return
    this.dalsiPohled = stav.t + 4
    const vlastni = stav.ships.find(s => s.id === this.ui?.ownShipId)
    const sk = chystaSeSkok(SCENARIOS[stav.scenarioId], stav)
    if (sk && !uzVidel('skok', this.mise)) this.pripravTridy(tridyKandidata({ typ: 'skok', skok: sk }))
    if (vlastni) {
      const blizko = stav.ships.find(s => s.side === 'enemy' && !s.destroyed && !s.surrendered && jeNaZaber(vlastni.classId, s.classId)
        && Math.hypot(s.pos.x - vlastni.pos.x, s.pos.y - vlastni.pos.y) < ENERGY_MAX_RANGE * 2)
      if (blizko) this.pripravTridy([vlastni.classId, blizko.classId])
    }
    if (uzVidel('flotila', this.mise)) return
    const f = sestava(stav)
    if (!jeVelka(f)) return
    const m = modelyFlotily({ ...f, raket: 0 })
    if (this.zaber?.maFlotilu(m)) return
    this.stahniJednou('flotila', async () => {
      await (this.priprava ??= this.priprav(m[0]))
      await Promise.all([this.zaber?.pripravFlotilu(m), this.pripravMisto()])
    })
  }

  private pripravTridy(tridy: string[]): void {
    const modely = tridy.map(x => MODELY[x])
    if (!this.zaber?.maModely(modely)) this.stahniJednou(modely.join(), () => this.pripravModely(modely))
  }

  /** hráč zrovna něco vybírá nebo čte — obraz mu do toho nesmí skočit */
  private obsazeno(): boolean {
    return document.hidden || !!this.ui?.courseMode || !!this.ui?.selectMode
      || this.ui?.compression === 0 || document.querySelector('.overlay, #tutorial-layer.tut-dim') != null
  }

  /** letí salva, která by mohla dát záběr → stáhnout modely, než doletí */
  private mozna(stav: SimState, udalosti: readonly SimEvent[]): void {
    const trida = new Map(stav.ships.map(s => [s.id, s.classId]))
    const vlastni = this.ui?.ownShipId
    for (const m of stav.missiles) {
      const s = m.shooterId ?? -1
      if (s !== vlastni && m.targetId !== vlastni) continue
      const dvojice = [trida.get(s) ?? '', trida.get(m.targetId) ?? '']
      if (!jeNaZaber(dvojice[0], dvojice[1])) continue
      this.pripravTridy(dvojice)
    }
    if (udalosti.some(u => u.kind === 'launch' && u.slowdown && (u.shipId === vlastni || u.side === 'enemy')) && !this.zaber?.maPlosiny) {
      this.stahniJednou('plosiny', async () => {
        await (this.priprava ??= this.priprav(MODELY[trida.get(vlastni ?? -1) ?? ''] ?? 'bastion'))
        await this.zaber?.pripravPlosiny()
      })
    }
  }

  /** postaví scénu (jednou) a stáhne modely; po nezdaru zůstane `nejde` */
  private async pripravModely(modely: string[]): Promise<void> {
    await (this.priprava ??= this.priprav(modely[0]))
    // místo se mění jen s misí; stahuje se souběžně s loděmi
    await Promise.all([this.zaber?.priprav(modely), this.pripravMisto()])
  }

  private async priprav(model: string): Promise<void> {
    if (!maGrafiku()) { this.nejde = true; return }
    this.telefon = jeTelefon()
    this.postavVrstvu()
    const { Zaber3D, ozvucZaber } = await import('./scena')
    this.ozvucZaber = ozvucZaber
    const z = new Zaber3D(this.platno, { telefon: this.telefon, klid: this.klid, zaklad: import.meta.env.BASE_URL })
    // místo mise první: jinak by se napřed pekla výchozí planeta, kterou nikdo neuvidí
    await z.pripravMisi(this.mise, this.nadech, SCENARIOS[this.mise]?.decor)
    await z.priprav([model])
    const c = this.kontejner.getBoundingClientRect()
    const ms = z.zkusRychlost(model, Math.round(c.width), Math.round(c.height))
    if (ms > NEUNOSNE && !this.vynutit) { this.vzdat(); z.zlikviduj(); return }
    this.kvalita = new Kvalita(this.telefon ? 2 : 0)
    this.zaber = z
  }

  /** místo právě hrané mise; samo se pozná, jestli se od minula změnilo */
  private pripravMisto(): Promise<void> | undefined {
    return this.zaber?.pripravMisi(this.mise, this.nadech, SCENARIOS[this.mise]?.decor)
  }

  private postavStyl(): void {
    if (document.getElementById('bojkamera-styl')) return
    const styl = document.createElement('style')
    styl.id = 'bojkamera-styl'
    styl.textContent = STYL
    document.head.appendChild(styl)
  }

  private postavVrstvu(): void {
    this.postavStyl()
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
    this.platno.addEventListener('webglcontextlost', () => { if (this.zaber) this.vzdat() })
    this.kontejner.appendChild(o)
    this.obal = o
  }

  private vzdat(): void {
    this.konec(true)
    this.nejde = true
    const z = this.zaber
    this.zaber = null
    try { z?.zlikviduj() } catch { /* kontext už neexistuje */ }
    this.obal?.remove()
    this.obal = null
  }

  private nastavZaber(k: Kandidat): void {
    const z = this.zaber!
    z.nastavKandidata(k)
    this.delka = z.delka
    this.bezi = k
    this.t = 0
    this.titulek = titulekKandidata(k)
    delete this.popisek.dataset.klic
  }

  private spust(k: Kandidat, duvod: Duvod): void {
    try {
      this.obal!.classList.add('on')
      document.body.classList.add('bk-bezi')
      this.rozvrzeni()
      this.nastavZaber(k)
      this.renderuj(0)
    } catch { this.vzdat(); return }
    this.rezie.spusteno(duvod, performance.now())
    const f = this.ui?.compression ?? 1
    this.vratitKompresi = f > 1 ? f : null
    // mimo právě běžící překreslení panelů
    if (f > 1) queueMicrotask(() => { if (this.bezi === k) this.setKomprese(1) })
    if (!this.rucne) this.smycka(k)
  }

  /**
   * Obrazovka výsledku: tlačítko s nejdůležitějším okamžikem mise. Když žádný
   * není nebo ho zařízení neukáže, nepřibude nic.
   */
  nabidniOkamzik(pred: Element | null): void {
    this.pustSkok()
    const k = this.okamzik
    if (!k || !pred || this.nejde || !maGrafiku()) return
    const x = titulekKandidata(k)
    this.postavStyl()
    const box = document.createElement('div')
    box.className = 'bk-okamzik'
    const b = document.createElement('button')
    b.textContent = `▶ ${t('kamera.rozhodujici')}`
    const s = document.createElement('span')
    s.textContent = [x.kdo, x.raket, k.typ === 'udalost' && (k.udalost.zasahu > 0 || k.udalost.energie) ? x.obrana : x.proslo].filter(Boolean).join(' · ')
    box.append(b, s)
    b.addEventListener('click', () => {
      if (b.disabled) return
      b.disabled = true
      b.textContent = t('kamera.nacitam')
      void this.prehraj(k).then(ok => {
        b.disabled = !ok
        b.textContent = ok ? `▶ ${t('kamera.rozhodujici')}` : t('kamera.nelze')
      })
    })
    pred.before(box)
  }

  /** mise skončila skokem: loď zmizí dřív, než se ukáže výsledek. Jen poprvé a jen když je z čeho. */
  private pustSkok(): void {
    const skok = this.skok
    if (!skok || !this.zapnuto || this.nejde || document.hidden || uzVidel('skok', this.mise)) return
    const k: Kandidat = { typ: 'skok', skok }
    // čekat na stažení by znamenalo skočit hráči do čtení výsledku
    if (!this.pripraveno(k)) return
    zapamatujVidene('skok', this.mise)
    this.uvod = true
    void this.prehraj(k)
  }

  /** přehraje okamžik přes celou obrazovku; false = nepovedlo se */
  private async prehraj(k: Kandidat): Promise<boolean> {
    try {
      await this.pripravModely(tridyKandidata(k).map(x => MODELY[x]))
      if (k.typ === 'salva' && k.salva.plosiny) await this.zaber?.pripravPlosiny()
      if (!this.zaber) return false
      this.prehravka = true
      document.body.appendChild(this.obal!)
      this.obal!.classList.add('on', 'prehravka')
      this.rozvrzeni()
      this.nastavZaber(k)
      this.renderuj(0)
      if (!this.rucne) this.smycka(k)
      return true
    } catch { this.vzdat(); return false }
  }

  private ozvuc(k: Kandidat): void {
    this.zvuk?.konec()
    this.zvuk = null
    const v = AudioManager.vystupZaberu()
    if (!v || !this.ozvucZaber) return
    this.zvuk = this.ozvucZaber(v, k, this.zaber?.stropLodi)
    this.zvuk.krok(0)
    AudioManager.behemZaberu(true)
  }

  private smycka(k: Kandidat): void {
    this.ozvuc(k)
    let minule = performance.now()
    const krok = (ted: number): void => {
      if (this.bezi !== k || !this.zaber) return
      // první snímek nese čas ještě před vykreslením úvodního obrazu
      const dt = Math.max(0, ted - minule)
      minule = ted
      this.t += Math.min(0.12, dt / 1000)
      this.zvuk?.krok(this.t)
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
    const x = this.titulek
    const hotovo = cas >= vysledekOd(this.bezi)
    if (this.popisek.dataset.klic === String(hotovo)) return
    this.popisek.dataset.klic = String(hotovo)
    const [b, s, m] = ['b', 'span', 'small'].map(e => document.createElement(e))
    b.textContent = x.kdo
    s.textContent = hotovo ? `${x.raket} · ${x.proslo}` : x.raket
    m.textContent = hotovo ? x.obrana : ''
    this.popisek.replaceChildren(b, s, m)
    this.preskocit.textContent = t(this.prehravka && !this.uvod ? 'kamera.zavrit' : 'kamera.preskocit')
  }

  /** `vratit` = obnovit kompresi času; po důležité události zůstává 1× */
  private konec(vratit: boolean): void {
    if (!this.bezi) return
    if (this.bezi.typ === 'flotila') {
      // uťatý hned na začátku se nepočítá: při další velké salvě dostane druhou šanci
      if (vratit || this.t >= FLOTILA_VIDENO) zapamatujVidene('flotila', this.mise)
      else this.rezie.odvolano('flotila')
    }
    this.bezi = null
    this.obal?.classList.remove('on', 'prehravka')
    document.body.classList.remove('bk-bezi')
    if (this.zvuk) {
      this.zvuk.konec()
      this.zvuk = null
      AudioManager.behemZaberu(false)
    }
    if (this.prehravka) {
      this.prehravka = false
      this.uvod = false
      this.vratitKompresi = null
      if (this.obal) this.kontejner.appendChild(this.obal)
      return
    }
    const k = this.vratitKompresi
    this.vratitKompresi = null
    if (vratit && k !== null && this.ui?.compression === 1) queueMicrotask(() => this.setKomprese(k))
  }

  /** kompozice patří do volné plochy mezi panely, obraz pokračuje i pod nimi */
  private rozvrzeni(): void {
    const c = (this.prehravka ? document.documentElement : this.kontejner).getBoundingClientRect()
    // přehrávka leží nad vším, panely pod ní nic nezabírají
    const volno = volnaPlocha(c, id => (this.prehravka ? null : document.getElementById(id)?.getBoundingClientRect() ?? null))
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

/** modely, které celkový záběr potřebuje (s největším stropem, ať se nestahuje dvakrát) */
const modelyFlotily = (f: Flotila): string[] => {
  const v = vyberLode(f, STROP_LODI.pocitac)
  return [...new Set([...v.nase, ...v.jejich].map(l => MODELY[l.trida]))]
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
