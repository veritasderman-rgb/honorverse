/**
 * Hvězdná mapa a hlavní menu. Nejdřív se ukáže použitelná plochá mapa, pak se
 * na pozadí stáhne three.js a scéna se plynule prolne do prostoru. Soustavy jsou
 * v obou podobách tatáž skutečná tlačítka nad obrazem, plátno je jen kulisa.
 */
import './mapa.css'
import { missionTitle } from '../../data/briefings'
import { BARVY_STRAN, BONUS_REWARD, CAMPAIGN_NODES, DEJSTVI, type CampaignNode } from '../../data/campaign'
import { SCENARIOS } from '../../data/missions'
import { trasyMise } from '../../data/trasy'
import { campaignIntro, missionStory } from '../../data/story'
import { jeTelefon, maGrafiku } from '../bojkamera/grafika'
import { Kvalita, NEUNOSNE, STUPNE } from '../bojkamera/kvalita'
import { fmtNum, t, tf } from '../i18n'
import { fetchOverall } from '../leaderboard'
import { leaderTable } from '../leaderboardView'
import { esc, fmtTime } from '../panels'
import { sceneFor } from '../scenes'
import {
  dojed, omez, posunPohled, priblizK, promitni, ramuj, SKLON, type Bod, type Platno, type Pohled,
} from './kamera'
import { Logistika, krivkaTrasy } from './logistika'
import { krivka, oblasti, postavModel, vlastnik, type ModelMapy, type NabidnutaTrasa, type Soustava } from './model'
import { Prohlidka } from './prohlidka'
import { rozmisti, type Umisteni, type Zadost } from './popisky'
import type { Mapa3D } from './scena3d'
import { nactiSkore } from './skore'
import { SvgMapa } from './svg'

export interface PolozkaMenu {
  /** id tlačítka v DOM */
  id: string
  text: string
  akce: () => void
  tip?: string
  /** místo řádku obrázková karta s krátkým popisem */
  karta?: { obr: string; popis: string }
}

export interface VolbyMenu {
  splnene: readonly string[]
  /** testovací odemčení všeho (jen vývoj) */
  vseOdemceno: boolean
  rozehrana: { missionId: string; t: number } | null
  /** samostatné režimy nad seznamem */
  rezimy: PolozkaMenu[]
  hrat: PolozkaMenu[]
  zaznamy: PolozkaMenu[]
  nastaveni: PolozkaMenu[]
  /** přehrávač namluveného úvodu do otevřeného příběhu */
  namluvenyUvod: () => HTMLElement
  zastavHlas: () => void
  /** hráč zvolil misi; mapa už je zavřená */
  vplout: (id: string) => void
}

export interface MapaOvladani { zavri: () => void }

const KLIC_3D = 'wob-mapa-3d-v1'
/** nejvyšší dějství, které už mapa ukázala jako aktuální */
const KLIC_DEJSTVI = 'wob-mapa-dejstvi-v1'
const chce3D = (): boolean => {
  try { return localStorage.getItem(KLIC_3D) !== '0' } catch { return true }
}

const nazevMise = (id: string): string =>
  missionTitle(id, SCENARIOS[id]?.title ?? (CAMPAIGN_NODES as (CampaignNode & { nazev?: string })[]).find(n => n.id === id)?.nazev ?? id)

/** první věty textu do zhruba `max` znaků; celý text čeká v přípravě mise */
export function uryvek(text: string, max = 230): string {
  const vety = text.split(/(?<=[.!?…][“"”']?)\s+/)
  let s = vety[0] ?? ''
  for (const v of vety.slice(1)) {
    if (s.length + v.length > max) break
    s += ` ${v}`
  }
  return s
}

const btn = (id: string, trida: string, text: string, extra = ''): string =>
  `<button type="button" id="${id}" class="${trida}" ${extra}>${text}</button>`

/** po tolika sekundách bez doteku mapa na telefonu usne (nekreslí vůbec) */
const USNE = 14
/** dojíždění kamery (1/s) */
const RYCHLOST = 4.2
/** jak dlouho flotila letí po trase (s) */
const PRELET = 2.4
/** kolikrát se musí přiblížit nad nejbližší pohled, aby se otevřela prohlídka soustavy */
const VSTUP = 1.7
/** přesun už hráč viděl (do konce návštěvy stránky): při návratu z přípravy se neopakuje */
const preletly = new Set<string>()

class Mapa {
  readonly el = document.createElement('div')
  private m: ModelMapy
  private uzly: readonly CampaignNode[]
  private svg: SvgMapa
  private tlacitka: HTMLButtonElement[]
  private popis: { el: HTMLElement; w: number; kratke: number }[] = []
  private jmenaOblasti: { el: HTMLElement; dejstvi: number | null; p: readonly [number, number, number]; w: number }[] = []
  private plocha!: HTMLElement
  private detail!: HTMLElement
  private platno!: HTMLCanvasElement

  private p: Platno = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 }
  private ted: Pohled = { x: 0, y: 0, z: 0, d: 900, yaw: 0, sklon: SKLON }
  private cil: Pohled = this.ted
  /** otevřené dějství; null = celý sektor */
  private dejstvi: number | null = 0
  private vyber: string
  private jas: number[] = DEJSTVI.map(() => 1)
  private umisteni = new Map<string, Umisteni>()

  private readonly klid = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  private readonly telefon = jeTelefon()
  private scena: Mapa3D | null = null
  private kvalita = new Kvalita(jeTelefon() ? 1 : 0)
  private raf = 0
  private minule = 0
  private cas = 0
  private naposled = performance.now()
  private popiskyV = 0
  private spinave = true
  private rychlost = RYCHLOST
  private readonly otevreno = performance.now()
  private zavreno = false
  private uklid: (() => void)[] = []

  private log: Logistika
  private prohlidka: Prohlidka
  private nabidka: NabidnutaTrasa[] = []
  /** flotila a sklady: značky nad obrazem */
  private znacky: { el: HTMLElement; p: Bod; dx: number; dy: number; dejstvi: number }[] = []
  private let: { body: Bod[]; t: number; hotovo: () => void } | null = null
  /** přiblížení nad mez: kolik ho hráč nasbíral */
  private tlak = 1

  constructor(private v: VolbyMenu) {
    const zkusebni = import.meta.env.DEV
      ? (window as unknown as { __wobMapaUzly?: CampaignNode[] }).__wobMapaUzly : undefined
    this.uzly = zkusebni ?? CAMPAIGN_NODES
    const hotove = new Set(v.splnene)
    this.m = postavModel(this.uzly, hotove, n =>
      v.vseOdemceno || hotove.has(n.id) || !n.requires || hotove.has(n.requires))
    const posledni = [...this.m.soustavy].reverse().find(s => !s.bocni)!
    this.vyber = v.rozehrana && this.najdi(v.rozehrana.missionId) ? v.rozehrana.missionId : (posledni.stav === 'hotovo' ? posledni : this.m.ted ?? posledni).id
    this.dejstvi = this.najdi(this.vyber)!.dejstvi
    const barvy = this.m.soustavy.map(s => {
      const sc = sceneFor(s.id, SCENARIOS[s.id]?.ambient)
      return { hvezda: sc.starHalo, planeta: sc.planet }
    })
    this.barvy = barvy.map(b => ({ hvezda: zesvetli(b.hvezda), planeta: b.planeta }))
    this.svg = new SvgMapa(this.m, this.barvy)
    this.el.id = 'mapa'
    this.el.className = 'hm'
    this.el.innerHTML = this.kostra()
    this.plocha = this.el.querySelector('.hm-plocha')!
    this.detail = this.el.querySelector('.hm-detail')!
    this.plocha.prepend(this.svg.el)
    this.log = new Logistika(v.splnene, () => this.poZmeneTazeni())
    this.prohlidka = new Prohlidka(this.telefon, this.klid, () => this.zProhlidky())
    this.el.append(this.prohlidka.el)
    this.tlacitka = this.m.soustavy.map(s => this.tlacitko(s))
    this.el.querySelector('.hm-uzly')!.append(...this.tlacitka)
    this.postavJmena()
    this.ovladani()
  }

  private barvy: { hvezda: string; planeta: string }[]

  private najdi(id: string): Soustava | undefined { return this.m.soustavy.find(s => s.id === id) }
  private get vybrana(): Soustava { return this.najdi(this.vyber)! }
  private nazev(s: Soustava): string {
    return SCENARIOS[s.id] ? nazevMise(s.id) : (this.uzly.find(n => n.id === s.id) as { nazev?: string }).nazev ?? s.id
  }

  // ---------- stavba DOM ----------

  private kostra(): string {
    const { v, m } = this
    const skupina = (nadpis: string, p: PolozkaMenu[]): string => p.length === 0 ? '' :
      `<section><h3>${t(nadpis)}</h3>${p.map(x => x.karta ? btn(x.id, 'hm-karta', `<i style="background-image:url('${esc(x.karta.obr)}')"></i><b>${esc(x.text)}</b><small>${esc(x.karta.popis)}</small>`) : btn(x.id, '', esc(x.text), x.tip ? `title="${esc(x.tip)}"` : '')).join('')}</section>`
    const vestavene = (id: string, klic: string): PolozkaMenu => ({ id, text: t(klic), akce: () => { /* napojí ovladani() */ } })
    const zaznamy = [vestavene('btn-zasoby', 'tazeni.zasoby'), vestavene('btn-story-toggle', 'mapa.pribeh'), ...v.zaznamy, vestavene('btn-hall-toggle', 'mapa.slava')]
    const nastaveni = [...v.nastaveni]
    nastaveni.push(vestavene('btn-mapa3d', chce3D() ? 'mapa.3dAno' : 'mapa.3dNe'))
    const prepinac = m.dejstvi.length < 2 ? '' : m.dejstvi.map(i => {
      const zamceno = !m.soustavy.some(s => s.dejstvi === i && s.stav !== 'zamcene')
      return `<button type="button" data-dejstvi="${i}" class="${zamceno ? 'zamceno' : ''}"><b>${DEJSTVI[i].cislo}</b>`
        + `<span>${t(`mapa.dejstvi.${DEJSTVI[i].id}`)}</span></button>`
    }).join('') + `<button type="button" data-dejstvi="vse"><b>${ikona('sektor')}</b><span>${t('mapa.sektor')}</span></button>`
    return `<div class="hm-plocha"><div class="hm-oblasti" aria-hidden="true"></div>`
      + `<div class="hm-znacky" aria-hidden="true"></div>`
      + `<div class="hm-uzly" role="group" aria-label="${esc(t('map.aria'))}"></div></div>`
      + `<button type="button" class="hm-preskoc" hidden>${esc(t('tazeni.preskocit'))}</button>`
      + `<nav class="hm-menu" id="hm-menu" aria-label="${esc(t('mapa.menuAria'))}">`
      + `<div class="hm-znacka"><b>WALL OF BATTLE</b><div class="hm-postup"><span>${tf('mapa.postup', { n: m.hotovo, c: m.celkem })}</span>`
      + `<i style="--k:${m.celkem ? m.hotovo / m.celkem : 0}"></i></div></div>`
      + `<div class="hm-polozky">`
      + (v.rozehrana ? btn('btn-rozehrana', 'hm-rozehrana', esc(tf('mapa.rozehrana', { m: nazevMise(v.rozehrana.missionId) }))) : '')
      + skupina('mapa.rezimy', v.rezimy) + skupina('mapa.hrat', v.hrat) + skupina('mapa.zaznamy', zaznamy) + skupina('mapa.nastaveni', nastaveni)
      + `</div></nav>`
      + `<header class="hm-horni"><button type="button" class="hm-otevri" aria-expanded="false" aria-controls="hm-menu">${ikona('menu')}<span>${t('mapa.menu')}</span></button>`
      + `<div class="hm-dejstvi" role="group" aria-label="${esc(t('mapa.dejstvi'))}">${prepinac}</div></header>`
      + `<aside class="hm-detail" aria-live="polite"></aside>`
      + `<div class="hm-zoom">`
      + btn('hm-plus', '', ikona('plus'), `aria-label="${esc(t('mapa.priblizit'))}"`)
      + btn('hm-minus', '', ikona('minus'), `aria-label="${esc(t('mapa.oddalit'))}"`)
      + btn('hm-zasoby', '', ikona('sklad'), `aria-label="${esc(t('tazeni.zasoby'))}" title="${esc(t('tazeni.zasoby'))}"`)
      + btn('hm-domu', '', ikona('cil'), `aria-label="${esc(t('mapa.naRadu'))}" title="${esc(t('mapa.naRadu'))}"`)
      + `</div>`
      + `<div class="hm-okno" hidden><div role="dialog" aria-modal="true" aria-labelledby="hm-okno-h"><header><h2 id="hm-okno-h"></h2>`
      + `<button type="button" class="hm-zavri" aria-label="${esc(t('mapa.zavrit'))}">${ikona('krizek')}</button></header><div class="hm-okno-telo"></div></div></div>`
  }

  private tlacitko(s: Soustava): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `hm-uzel ${s.stav}${s.bocni ? ' bocni' : ''}`
    b.dataset.uzel = s.id
    if (s.stav !== 'zamcene') b.dataset.mission = s.id
    b.style.setProperty('--strana', BARVY_STRAN[vlastnik(s)])
    const nazev = this.nazev(s)
    b.setAttribute('aria-label', [
      s.bocni ? t('mapa.bocni') : tf('mapa.mise', { n: s.cislo ?? '' }), nazev, t(`mapa.stav.${s.stav}`),
    ].join(', '))
    const znak = s.bocni ? ikona('bocni') : String(s.cislo ?? '')
    const fajfka = s.stav === 'hotovo' ? ikona('hotovo') : ''
    b.innerHTML = `<i class="hm-terc"></i><span class="hm-popis"><b>${znak}</b><span>${esc(nazev)}${fajfka}</span></span>`
    const sirka = (n: number): number => Math.ceil(n * (this.telefon ? 6.7 : 7.3))
    const cislo = s.bocni ? 14 : sirka(String(s.cislo ?? '').length)
    this.popis.push({ el: b.querySelector('.hm-popis')!, w: Math.max(cislo, 12) + sirka(nazev.length) + 18 + (fajfka ? 16 : 0), kratke: Math.max(cislo + 10, 22) })
    return b
  }

  private postavJmena(): void {
    const kam = this.el.querySelector('.hm-oblasti')!
    const sirka = this.telefon ? 10.5 : 15
    for (const d of [null, ...this.m.dejstvi]) {
      for (const o of oblasti(this.m, d)) {
        const el = document.createElement('span')
        el.textContent = t(`mapa.strana.${o.strana}`)
        el.style.color = BARVY_STRAN[o.strana]
        kam.append(el)
        this.jmenaOblasti.push({ el, dejstvi: d, p: o.p, w: el.textContent.length * sirka })
      }
    }
  }

  // ---------- detail soustavy ----------

  private kresliDetail(): void {
    const s = this.vybrana
    const { rozehrana } = this.v
    const uzel = this.uzly.find(n => n.id === s.id)!
    const pribeh = missionStory(s.id)
    const skore = nactiSkore()[s.id]
    const text = s.stav === 'hotovo' ? pribeh?.epilog : s.stav === 'zamcene' ? undefined : pribeh && uryvek(pribeh.prolog)
    const pozadavek = uzel.requires ? this.najdi(uzel.requires) : undefined
    const odmena = BONUS_REWARD[s.id]
    const pokracovat = rozehrana?.missionId === s.id
    this.detail.style.setProperty('--strana', BARVY_STRAN[vlastnik(s)])
    this.detail.innerHTML =
      `<div class="hm-d-hlava"><button type="button" data-krok="-1" aria-label="${esc(t('mapa.predchozi'))}">${ikona('zpet')}</button>`
      + `<span>${s.bocni ? t('mapa.bocni') : tf('mapa.mise', { n: s.cislo ?? '' })}<small>${t(`mapa.strana.${vlastnik(s)}`)}</small></span>`
      + `<button type="button" data-krok="1" aria-label="${esc(t('mapa.dalsi'))}">${ikona('dal')}</button></div>`
      + `<div class="hm-d-telo" tabindex="-1"><h2>${esc(this.nazev(s))}</h2>`
      + `<p class="hm-d-stav ${s.stav}">${s.stav === 'hotovo' ? ikona('hvezda') : ''}${t(`mapa.stav.${s.stav}`)}`
      + (s.stav === 'hotovo' && skore !== undefined ? `<b>${esc(tf('mapa.skore', { n: fmtNum(skore) }))}</b>` : '') + `</p>`
      + (odmena ? `<p class="hm-d-odmena">${esc(tf('mapa.odmena', { o: odmena.ship?.name ?? `+${odmena.pods} ${t('map.pods')}` }))}</p>` : '')
      + (s.stav === 'zamcene' ? '' : this.log.htmlTras(s.id))
      + (text ? `<h3>${t(s.stav === 'hotovo' ? 'mapa.coSeStalo' : 'mapa.ceka')}</h3><p class="hm-d-text">${esc(text)}</p>` : '')
      + (s.stav === 'zamcene' ? `<p class="hm-d-text">${esc(pozadavek ? tf('mapa.nejdriv', { m: this.nazev(pozadavek) }) : t('mapa.nedostupna'))}</p>` : '')
      + (!this.m.ted && s.stav === 'hotovo' ? `<p class="hm-d-text">${esc(t('mapa.vse'))}</p>` : '')
      + this.log.htmlSoustavy(s.id)
      + (s.stav === 'zamcene' ? '' : `<button type="button" class="hm-radek" id="hm-prohlidka">${ikona('oko')}${esc(t('tazeni.prohlidka'))}</button>`)
      + `</div>`
      + (s.stav === 'zamcene'
        ? (this.m.ted ? btn('hm-na-radu', 'hm-vedlejsi', esc(t('mapa.naRadu'))) : '')
        : btn('hm-vplout', `hm-vplout${s.stav === 'hotovo' && !pokracovat ? ' znovu' : ''}`, esc(pokracovat
          ? tf('mapa.pokracovat', { t: fmtTime(rozehrana!.t) }) : t(s.stav === 'hotovo' ? 'mapa.znovu' : 'mapa.vplout'))))
    this.kresliTazeni()
  }

  private vplout(): void {
    const s = this.vybrana
    if (s.stav === 'zamcene' || this.let) return
    const dal = (): void => { this.zavri(); this.v.vplout(s.id) }
    // rozehraná mise už na místě je; přesun se ukáže jednou a jde přeskočit
    const body = this.nabidka.find(n => n.vybrana)?.body ?? this.obvyklaCesta(s)
    const klic = `${this.log.flotila}|${s.id}|${this.log.trasa(s.id)?.id ?? ''}`
    if (this.klid || !body || this.v.rozehrana?.missionId === s.id || preletly.has(klic)) { dal(); return }
    preletly.add(klic)
    this.let = { body, t: 0, hotovo: dal }
    this.el.classList.add('leti')
    this.el.querySelector<HTMLElement>('.hm-preskoc')!.hidden = false
    this.dejstvi = this.dejstvi !== null && this.najdi(this.log.flotila)?.dejstvi !== s.dejstvi ? null : this.dejstvi
    this.oznac()
    this.rychlost = 2.2
    this.jed(ramuj([body[0], body[13], body[body.length - 1]], this.p))
  }

  private preskoc(): void {
    const l = this.let
    if (!l) return
    this.let = null
    l.hotovo()
  }

  // ---------- trasy, flotila a sklady ----------

  /** odkud se k soustavě letí: od flotily, a když už tam stojí, po trase mapy */
  private odkud(s: Soustava): Soustava | undefined {
    return this.najdi(this.log.flotila !== s.id ? this.log.flotila : s.requires ?? '')
  }
  private obvyklaCesta(s: Soustava): Bod[] | null {
    const od = this.odkud(s)
    return od ? krivka(od.p, s.p, 26) : null
  }

  /** překreslí trasy k vybrané soustavě a značky; volat po změně výběru i tažení */
  private kresliTazeni(): void {
    const s = this.vybrana
    const od = this.odkud(s)
    const ma = s.stav !== 'zamcene' && this.log.maVyber(s.id) && od
    const vybrana = this.log.trasa(s.id)
    this.nabidka = ma ? trasyMise(s.id).map((tr, i): NabidnutaTrasa => ({
      id: tr.id, body: krivkaTrasy(od.p, s.p, tr, i), vybrana: tr === vybrana, dejstvi: s.dejstvi,
    })).sort((a, b) => Number(a.vybrana) - Number(b.vybrana)) : []
    this.svg.nastavNabidku(s.id, this.nabidka)
    this.scena?.nastavNabidku(s.id, this.nabidka)
    const kam = this.el.querySelector('.hm-znacky')!
    kam.replaceChildren()
    this.znacky = []
    const znacka = (trida: string, ik: 'flotila' | 'sklad', x: Soustava | undefined, dx: number, dy: number, text: string): void => {
      if (!x) return
      const el = document.createElement('span')
      el.className = `hm-znak ${trida}`
      el.innerHTML = `${ikona(ik)}${text}`
      kam.append(el)
      this.znacky.push({ el, p: x.p, dx, dy, dejstvi: x.dejstvi })
    }
    this.log.tz.sklady.forEach((k, i) => { if (k.kde) znacka('sklad', 'sklad', this.najdi(k.kde), 18, -28, String(i + 1)) })
    znacka('flotila', 'flotila', this.najdi(this.log.flotila), -16, -28, '')
    this.probud()
  }

  private poZmeneTazeni(): void {
    const f = document.activeElement as HTMLElement | null
    const kde = f && this.detail.contains(f) ? f.dataset.trasa ?? null : null
    const posun = this.detail.querySelector('.hm-d-telo')?.scrollTop ?? 0
    this.kresliDetail()
    this.detail.querySelector('.hm-d-telo')!.scrollTop = posun
    if (kde) this.detail.querySelector<HTMLElement>(`[data-trasa="${this.log.trasa(this.vyber)?.id}"]`)?.focus({ preventScroll: true })
  }

  /** když jsou soustavy na obrazovce moc blízko, najede k nim, aby se trasy rozlišily */
  private ukazTrasy(): void {
    const [n] = this.nabidka
    if (!n) return
    const a = promitni(this.cil, this.p, n.body[0]), b = promitni(this.cil, this.p, n.body[n.body.length - 1])
    if (Math.hypot(a.x - b.x, a.y - b.y) > 190) return
    const v = ramuj(this.nabidka.flatMap(x => x.body), this.p)
    this.jed({ ...v, d: Math.max(230, v.d * 0.72) })
  }

  private otevriZasoby(): void { this.log.napojZasoby(this.okno('tazeni.zasoby')) }

  // ---------- prohlídka soustavy ----------

  private prohlidni(s: Soustava): void {
    if (s.stav === 'zamcene' || this.prohlidka.otevrena || this.let) return
    this.tlak = 1
    this.zavriMenu()
    this.zvol(s.id, true)
    // kamera vletí k hvězdě, pohled na soustavu se mezitím připraví
    this.rychlost = 5
    this.cil = { ...this.cil, x: s.p[0], y: s.p[1], z: s.p[2], d: 70 }
    if (this.klid) this.ted = this.cil
    this.probud()
    for (const x of this.el.children) if (x !== this.prohlidka.el) x.toggleAttribute('inert', true)
    this.el.classList.add('prohlizi')
    this.prohlidka.otevri({ id: s.id, nazev: this.nazev(s), hotovo: s.stav === 'hotovo', chce3D: chce3D() })
  }

  private zProhlidky(): void {
    if (this.zavreno) return
    this.el.classList.remove('prohlizi')
    for (const x of this.el.children) x.removeAttribute('inert')
    this.cil = omez({ ...this.cil, d: this.telefon ? 420 : 500 })
    this.probud()
    this.detail.querySelector<HTMLElement>('#hm-prohlidka')?.focus({ preventScroll: true })
  }

  /** přibližování nad nejbližší pohled otevře soustavu pod prstem (nebo tu vybranou) */
  private tlacDovnitr(k: number, x: number, y: number): void {
    if (k <= 1 || this.cil.d > 192) { this.tlak = 1; return }
    this.tlak *= k
    if (this.tlak < VSTUP) return
    this.tlak = 1
    const q = promitni(this.ted, this.p, this.vybrana.p)
    const s = this.podPrstem(x, y) ?? (Math.hypot(q.x - x, q.y - y) < 260 ? this.vybrana : null)
    if (s) this.prohlidni(s)
  }

  /** `blizko` = najet kamerou k soustavě (jinak jen zajistit, že je vidět) */
  private zvol(id: string, blizko: boolean): void {
    const s = this.najdi(id)
    if (!s) return
    const nove = this.vyber !== id
    this.vyber = id
    if (nove || !this.detail.firstChild) this.kresliDetail()
    if (this.dejstvi !== null && s.dejstvi !== this.dejstvi) this.otevriDejstvi(s.dejstvi, false)
    else this.oznac()
    if (blizko) {
      const v = { ...this.cil, y: s.p[1], d: Math.min(this.cil.d, this.telefon ? 480 : 560) }
      const q = promitni(v, this.p, s.p)
      const st = { x: (this.p.l + this.p.w - this.p.r) / 2, y: (this.p.t + this.p.h - this.p.b) / 2 }
      this.jed(posunPohled(v, this.p, st.x - q.x, st.y - q.y))
    } else this.ukaz(s)
  }

  /** posune kameru, jen když je soustava mimo volnou plochu */
  private ukaz(s: Soustava): void {
    const q = promitni(this.cil, this.p, s.p)
    const o = 50
    const dx = Math.max(this.p.l + o - q.x, 0) + Math.min(this.p.w - this.p.r - o - q.x, 0)
    const dy = Math.max(this.p.t + o - q.y, 0) + Math.min(this.p.h - this.p.b - o - q.y, 0)
    if (dx || dy) this.jed(posunPohled(this.cil, this.p, dx, dy))
  }

  // ---------- kamera a dějství ----------

  private jed(v: Pohled): void {
    this.cil = omez(v)
    if (this.klid) this.ted = this.cil
    this.probud()
  }

  private zaber(d: number | null): Pohled {
    const s = this.m.soustavy.filter(x => d === null || x.dejstvi === d)
    const hlavni = s.find(x => x.id === this.vyber) ?? s.find(x => x.stav === 'ted') ?? s[0]
    return ramuj(s.map(x => x.p), this.p, hlavni?.p, d === null ? 0 : this.telefon ? 40 : 28)
  }

  private otevriDejstvi(d: number | null, vybrat = true): void {
    this.dejstvi = d
    if (vybrat && d !== null && this.vybrana.dejstvi !== d) {
      const zde = this.m.soustavy.filter(s => s.dejstvi === d)
      this.vyber = (zde.find(s => s.stav === 'ted') ?? zde.find(s => s.stav === 'otevrene') ?? zde.find(s => !s.bocni) ?? zde[0]).id
      this.kresliDetail()
    }
    this.oznac()
    this.jed(this.zaber(d))
  }

  /** promítne výběr a dějství do tlačítek */
  private oznac(): void {
    this.m.soustavy.forEach((s, i) => {
      const b = this.tlacitka[i]
      const zde = this.dejstvi === null || s.dejstvi === this.dejstvi
      const vybrana = s.id === this.vyber
      b.classList.toggle('vybrana', vybrana)
      b.classList.toggle('jinde', !zde)
      b.setAttribute('aria-pressed', String(vybrana))
      b.tabIndex = vybrana ? 0 : -1
      if (zde) b.removeAttribute('aria-hidden')
      else b.setAttribute('aria-hidden', 'true')
    })
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-dejstvi]')) {
      const aktivni = b.dataset.dejstvi === String(this.dejstvi ?? 'vse')
      b.classList.toggle('aktivni', aktivni)
      b.setAttribute('aria-pressed', String(aktivni))
    }
    this.probud()
  }

  // ---------- ovládání ----------

  private ovladani(): void {
    const $ = <T extends HTMLElement>(s: string): T | null => this.el.querySelector<T>(s)
    const { v } = this
    for (const x of [...v.rezimy, ...v.hrat, ...v.zaznamy, ...v.nastaveni]) {
      $(`#${x.id}`)?.addEventListener('click', () => { this.zavriMenu(); x.akce() })
    }
    $('#btn-rozehrana')?.addEventListener('click', () => {
      this.zavriMenu()
      this.zvol(v.rozehrana!.missionId, true)
      this.vplout()
    })
    $('#btn-story-toggle')!.addEventListener('click', () => {
      const telo = this.okno('mapa.pribeh')
      telo.id = 'story-body'
      const p = document.createElement('div')
      p.className = 'hm-pribeh'
      p.textContent = campaignIntro()
      telo.append(v.namluvenyUvod(), p)
    })
    $('#btn-hall-toggle')!.addEventListener('click', () => {
      const telo = this.okno('mapa.slava')
      telo.id = 'hall-body'
      telo.innerHTML = `<span class="dim">${t('hall.loading')}</span>`
      void fetchOverall(10).then(rows => {
        if (telo.id !== 'hall-body') return // mezitím otevřeno něco jiného
        if (!rows || rows.length === 0) {
          telo.innerHTML = `<span class="dim">${rows ? t('hall.empty') : t('hall.offline')}</span>`
          return
        }
        telo.replaceChildren(leaderTable(
          ['#', t('hall.captain'), t('hall.points'), t('hall.missions')],
          rows.map((r, i) => [`${i + 1}.`, r.nickname, r.total, r.missions])))
      })
    })
    $('#btn-mapa3d')?.addEventListener('click', e => {
      const zap = !chce3D()
      try { localStorage.setItem(KLIC_3D, zap ? '1' : '0') } catch { /* noop */ }
      ;(e.currentTarget as HTMLElement).textContent = t(zap ? 'mapa.3dAno' : 'mapa.3dNe')
      if (zap) void this.rozjed3D()
      else this.vypni3D()
    })
    $('.hm-otevri')!.addEventListener('click', () => {
      const otevrene = this.el.classList.toggle('menu-otevrene')
      $('.hm-otevri')!.setAttribute('aria-expanded', String(otevrene))
    })
    $('.hm-zavri')!.addEventListener('click', () => this.zavriOkno())
    $('.hm-okno')!.addEventListener('click', e => { if (e.target === e.currentTarget) this.zavriOkno() })
    $('.hm-dejstvi')!.addEventListener('click', e => {
      const d = (e.target as Element).closest<HTMLElement>('[data-dejstvi]')?.dataset.dejstvi
      if (d !== undefined) this.otevriDejstvi(d === 'vse' ? null : Number(d))
    })
    $('#hm-plus')!.addEventListener('click', () => this.priblizStred(1.45))
    $('#hm-minus')!.addEventListener('click', () => this.priblizStred(1 / 1.45))
    $('#hm-domu')!.addEventListener('click', () => this.domu())
    for (const id of ['#btn-zasoby', '#hm-zasoby']) $(id)!.addEventListener('click', () => this.otevriZasoby())
    $('.hm-preskoc')!.addEventListener('click', () => this.preskoc())
    this.detail.addEventListener('keydown', e => this.klavesaTras(e))
    this.detail.addEventListener('click', e => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      if (b.dataset.trasa) { if (this.log.zvolTrasu(this.vyber, b.dataset.trasa)) this.ukazTrasy() }
      else if (b.dataset.sklad) this.log.presun(Number(b.dataset.sklad), this.vyber)
      else if (b.id === 'hm-prohlidka') this.prohlidni(this.vybrana)
      else if (b.id === 'hm-vplout') this.vplout()
      else if (b.id === 'hm-na-radu') this.domu()
      else if (b.dataset.krok) {
        this.krok(Number(b.dataset.krok))
        this.detail.querySelector<HTMLElement>(`[data-krok="${b.dataset.krok}"]`)?.focus()
      }
    })
    // doznívající klepnutí z předchozí obrazovky nesmí nic spustit (dotyk posílá click až po zavření)
    this.el.addEventListener('click', e => {
      if (e.detail !== 0 && performance.now() - this.otevreno < 400) { e.stopPropagation(); e.preventDefault() }
    }, true)
    this.ukazatel()
    // Klávesy mapy nesmí dojít k ovládání taktického displeje pod ní
    this.el.addEventListener('keydown', e => this.klavesa(e))
    const okno = (e: KeyboardEvent): void => {
      if (e.target === document.body && !document.querySelector('.overlay, #cine')) this.klavesa(e)
    }
    window.addEventListener('keydown', okno, true)
    const rozmer = (): void => { this.zmer(true) }
    window.addEventListener('resize', rozmer)
    const videt = (): void => { if (!document.hidden) this.probud() }
    document.addEventListener('visibilitychange', videt)
    this.uklid.push(
      () => window.removeEventListener('keydown', okno, true),
      () => window.removeEventListener('resize', rozmer),
      () => document.removeEventListener('visibilitychange', videt))
  }

  private domu(): void {
    const s = this.m.ted ?? this.vybrana
    this.vyber = s.id
    this.kresliDetail()
    this.otevriDejstvi(s.dejstvi, false)
  }

  /** sousední mise v pořadí kampaně */
  private krok(o: number): void {
    const i = this.m.soustavy.findIndex(s => s.id === this.vyber)
    const n = this.m.soustavy.length
    this.zvol(this.m.soustavy[(i + o + n) % n].id, false)
  }

  /** šipky uvnitř výběru trasy, jak se u přepínačů čeká */
  private klavesaTras(e: KeyboardEvent): void {
    const b = (e.target as Element).closest<HTMLElement>('[data-trasa]')
    const o = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!b || !o) return
    e.preventDefault()
    const vse = [...this.detail.querySelectorAll<HTMLElement>('[data-trasa]:not([aria-disabled])')]
    const n = vse[(vse.indexOf(b) + o + vse.length) % vse.length]
    n.focus()
    this.log.zvolTrasu(this.vyber, n.dataset.trasa!)
  }

  private klavesa(e: KeyboardEvent): void {
    e.stopPropagation()
    if (this.let) { if (e.key !== 'Tab') { e.preventDefault(); this.preskoc() } return }
    if (this.prohlidka.otevrena) { this.prohlidka.klavesa(e); return }
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const okno = this.el.querySelector<HTMLElement>('.hm-okno')!
    if (!okno.hidden) {
      if (e.key === 'Escape') this.zavriOkno()
      if (e.key === 'Tab') {
        // fokus zůstává v otevřeném okně
        const f = [...okno.querySelectorAll<HTMLElement>('button:not([disabled]), select:not([disabled]), audio[controls], a[href]')]
        const i = f.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus()
      }
      return
    }
    const naUzlu = (e.target as Element).closest?.('.hm-uzel') != null
    const jinde = !naUzlu && e.target !== document.body
    if (e.key === 'Escape') { this.zavriMenu(); return }
    if (e.key === '+' || e.key === '=') { this.priblizStred(1.45); return }
    if (e.key === '-') { this.priblizStred(1 / 1.45); return }
    // 1–3 vybírá trasu k vybrané misi
    const tr = trasyMise(this.vyber)[Number(e.key) - 1]
    if (tr && this.vybrana.stav !== 'zamcene') { if (this.log.zvolTrasu(this.vyber, tr.id)) this.ukazTrasy(); return }
    if (jinde) return
    const o = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (o) {
      e.preventDefault()
      this.krok(o)
      this.tlacitka[this.m.soustavy.findIndex(s => s.id === this.vyber)].focus({ preventScroll: true })
    } else if (e.key === 'Enter' && !naUzlu) this.vplout()
  }

  private priblizStred(k: number): void {
    const { p } = this
    this.tlacDovnitr(k, (p.l + p.w - p.r) / 2, (p.t + p.h - p.b) / 2)
    if (this.prohlidka.otevrena) return
    this.jed(priblizK(this.cil, p, k, (p.l + p.w - p.r) / 2, (p.t + p.h - p.b) / 2))
  }

  /** tažení, dva prsty, kolečko a klepnutí na nejbližší soustavu */
  private ukazatel(): void {
    const prsty = new Map<number, { x: number; y: number }>()
    let ujel = 0
    let klepnuto = 0
    let rozpeti = 0
    const { plocha } = this
    const stred = (): { x: number; y: number; r: number } => {
      const a = [...prsty.values()]
      const x = a.reduce((s, q) => s + q.x, 0) / a.length, y = a.reduce((s, q) => s + q.y, 0) / a.length
      return { x, y, r: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }
    }
    plocha.addEventListener('pointerdown', e => {
      if (e.button !== 0) return
      this.zavriMenu()
      if (prsty.size === 0) ujel = 0
      prsty.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (prsty.size > 1) ujel = 99
      rozpeti = stred().r
      plocha.setPointerCapture(e.pointerId)
      this.probud()
    })
    plocha.addEventListener('pointermove', e => {
      const q = prsty.get(e.pointerId)
      if (!q) return
      const pred = stred()
      ujel += Math.abs(e.clientX - q.x) + Math.abs(e.clientY - q.y)
      q.x = e.clientX; q.y = e.clientY
      if (ujel < 9) return
      const po = stred()
      let v = posunPohled(this.cil, this.p, po.x - pred.x, po.y - pred.y)
      if (prsty.size > 1 && rozpeti > 0) {
        this.tlacDovnitr(po.r / rozpeti, po.x, po.y)
        if (this.prohlidka.otevrena) { prsty.clear(); return }
        v = priblizK(v, this.p, po.r / rozpeti, po.x, po.y); rozpeti = po.r
      }
      this.cil = this.ted = omez(v)
      this.probud()
    })
    const pust = (e: PointerEvent): void => {
      const byl = prsty.delete(e.pointerId)
      rozpeti = prsty.size > 1 ? stred().r : 0
      if (!byl || e.type !== 'pointerup' || ujel >= 9 || prsty.size > 0) return
      const s = this.podPrstem(e.clientX, e.clientY)
      klepnuto = performance.now()
      if (s) { this.zvol(s.id, true); return }
      const tr = this.trasaPodPrstem(e.clientX, e.clientY, e.pointerType === 'mouse' ? 12 : 22)
      if (tr && this.log.zvolTrasu(this.vyber, tr)) this.ukazTrasy()
    }
    plocha.addEventListener('pointerup', pust)
    plocha.addEventListener('pointercancel', pust)
    plocha.addEventListener('dblclick', e => {
      if (this.podPrstem(e.clientX, e.clientY)?.id === this.vyber) this.vplout()
    })
    plocha.addEventListener('wheel', e => {
      e.preventDefault()
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))
      this.tlacDovnitr(k, e.clientX, e.clientY)
      if (this.prohlidka.otevrena) return
      this.cil = omez(priblizK(this.cil, this.p, k, e.clientX, e.clientY))
      if (this.klid) this.ted = this.cil
      this.probud()
    }, { passive: false })
    // klávesnice a čtečka spouštějí tlačítko bez ukazatele
    this.el.querySelector('.hm-uzly')!.addEventListener('click', e => {
      if (performance.now() - klepnuto < 600) return
      const id = (e.target as Element).closest<HTMLElement>('.hm-uzel')?.dataset.uzel
      if (!id) return
      this.zvol(id, true)
      this.detail.querySelector<HTMLElement>('#hm-vplout, #hm-na-radu')?.focus()
    })
  }

  /** nejbližší soustava; blízké dvojice se tak dělí uprostřed a nepřekážejí si */
  private podPrstem(x: number, y: number): Soustava | null {
    let nej: Soustava | null = null
    let kde = 1
    this.m.soustavy.forEach(s => {
      const q = promitni(this.pohled(), this.p, s.p)
      const zde = this.dejstvi === null || s.dejstvi === this.dejstvi
      const u = this.umisteni.get(s.id)
      const w = this.popis[this.m.soustavy.indexOf(s)]
      let d = Math.hypot(q.x - x, q.y - y) / (zde ? 34 : 20)
      // popisek patří k soustavě, klepnout se dá i na něj
      if (zde && u && x >= q.x + u.dx - 4 && y >= q.y + u.dy - 6 && y <= q.y + u.dy + 26
        && x <= q.x + u.dx + (u.tvar === 'cely' ? w.w : w.kratke) + 4) d = Math.min(d, 0.5)
      if (d < kde) { kde = d; nej = s }
    })
    return nej
  }

  /** nejbližší nabídnutá trasa; konce patří soustavám */
  private trasaPodPrstem(x: number, y: number, dosah: number): string | null {
    let nej: string | null = null
    for (const n of this.nabidka) {
      const b = n.body.slice(2, -2).map(q => promitni(this.pohled(), this.p, q))
      for (let i = 1; i < b.length; i++) {
        const [a, c] = [b[i - 1], b[i]]
        const dx = c.x - a.x, dy = c.y - a.y
        const u = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(a.x + u * dx - x, a.y + u * dy - y)
        if (d < dosah) { dosah = d; nej = n.id }
      }
    }
    return nej
  }

  private zavriMenu(): void {
    if (!this.el.classList.contains('menu-otevrene')) return
    this.el.classList.remove('menu-otevrene')
    this.el.querySelector('.hm-otevri')!.setAttribute('aria-expanded', 'false')
  }

  private zpetFokus: HTMLElement | null = null

  private okno(nadpis: string): HTMLElement {
    const o = this.el.querySelector<HTMLElement>('.hm-okno')!
    this.zpetFokus = document.activeElement as HTMLElement | null
    this.zavriMenu()
    o.querySelector('h2')!.textContent = t(nadpis)
    const telo = o.querySelector<HTMLElement>('.hm-okno-telo')!
    telo.replaceChildren()
    telo.scrollTop = 0
    o.hidden = false
    o.querySelector<HTMLElement>('.hm-zavri')!.focus()
    return telo
  }

  private zavriOkno(): void {
    this.el.querySelector<HTMLElement>('.hm-okno')!.hidden = true
    this.el.querySelector<HTMLElement>('.hm-okno-telo')!.removeAttribute('id')
    this.v.zastavHlas()
    if (this.zpetFokus?.isConnected && this.zpetFokus.offsetParent) this.zpetFokus.focus()
  }

  // ---------- kreslení ----------

  /** přeměří volnou plochu; `drzet` = zachovat, co hráč právě vidí */
  private zmer(drzet: boolean): void {
    const { width: w, height: h } = this.el.getBoundingClientRect()
    if (w < 2 || h < 2) return
    const prave = this.detail.getBoundingClientRect()
    const menu = this.el.querySelector('.hm-menu')!.getBoundingClientRect()
    const horni = this.el.querySelector('.hm-horni')!.getBoundingClientRect()
    const male = getComputedStyle(this.el.querySelector('.hm-otevri')!).display !== 'none'
    // na výšku leží detail pod mapou, jinak vedle ní
    const dole = prave.width > w * 0.8
    this.p = { w, h, l: male ? 0 : menu.right, r: dole ? 0 : w - prave.left, t: horni.bottom, b: dole ? h - prave.top : 0 }
    this.scena?.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
    this.prohlidka.zmer()
    if (drzet) { this.cil = this.ted = this.zaber(this.dejstvi) }
    this.probud()
  }

  otevri(): void {
    document.body.append(this.el)
    this.kresliDetail()
    this.oznac()
    this.zmer(false)
    this.cil = this.zaber(this.dejstvi)
    this.jas = DEJSTVI.map((_, i) => this.cilJas(i))
    // příletem se mapa nadechne; kdo nechce pohyb, vidí rovnou cíl
    this.ted = this.klid ? this.cil : { ...this.cil, d: this.cil.d * 1.16, yaw: -0.05, sklon: SKLON + 0.05 }
    const minule = this.minuleDejstvi()
    if (minule !== null && !this.klid) {
      // válka se od minula posunula: přelet z předchozího dějství
      this.ted = this.zaber(minule)
      this.jas = DEJSTVI.map((_, i) => (i === minule ? 1 : 0.13))
      this.rychlost = 1.5
    }
    this.snimek(0)
    this.probud()
    // three.js až po zobrazení použitelné mapy, a jen když na ní hráč zůstane
    const pozdeji = setTimeout(() => {
      // dotaz na grafiku něco stojí, počká proto taky
      this.el.querySelector<HTMLElement>('#btn-mapa3d')!.style.display = maGrafiku() ? '' : 'none'
      if (chce3D()) void this.rozjed3D()
    }, 500)
    this.uklid.push(() => clearTimeout(pozdeji))
  }

  /** dějství, ze kterého kampaň právě postoupila (jednou), jinak null */
  private minuleDejstvi(): number | null {
    const ted = this.m.ted?.dejstvi
    if (ted === undefined || ted !== this.dejstvi) return null
    try {
      const v = localStorage.getItem(KLIC_DEJSTVI)
      localStorage.setItem(KLIC_DEJSTVI, String(ted))
      return v !== null && Number(v) < ted && this.m.dejstvi.includes(Number(v)) ? Number(v) : null
    } catch { return null }
  }

  private cilJas(i: number): number { return this.dejstvi === null || i === this.dejstvi ? 1 : 0.13 }

  /** pohled s jemným dýcháním kamery (jen v 3D) */
  private pohled(): Pohled {
    if (!this.scena || this.klid) return this.ted
    return {
      ...this.ted, yaw: this.ted.yaw + Math.sin(this.cas * 0.11) * 0.045, sklon: this.ted.sklon + Math.sin(this.cas * 0.083 + 1) * 0.018,
    }
  }

  private probud(): void {
    this.naposled = performance.now()
    this.spinave = true
    if (!this.raf && !this.zavreno) { this.minule = performance.now(); this.raf = requestAnimationFrame(x => this.krokSmycky(x)) }
  }

  private krokSmycky(ted: number): void {
    this.raf = 0
    if (this.zavreno || document.hidden) return
    // pod otevřenou soustavou mapa nekreslí, jen dokončí nálet kamery
    if (this.prohlidka.otevrena && (!this.spinave || ted - this.naposled > 4000)) return
    const ms = ted - this.minule
    const bezcinnost = (ted - this.naposled) / 1000
    const vPohybu = this.spinave
    // nic se neděje: 30 snímků na počítači, 12 na telefonu, a ten po chvíli usne úplně
    const strop = vPohybu ? (this.telefon ? 30 : 14) : this.telefon ? 80 : 32
    if (ms < strop) { this.raf = requestAnimationFrame(x => this.krokSmycky(x)); return }
    this.minule = ted
    const dt = Math.min(0.1, ms / 1000)
    this.spinave = false
    if (!this.klid) this.cas += dt * (this.telefon ? Math.min(1, Math.max(0, (USNE - bezcinnost) / 3)) : 1)
    this.snimek(dt)
    if (this.scena && vPohybu && this.spinave && !maGrafiku.vynutit()) {
      const z = this.kvalita.zmer(ms - (this.telefon ? 16 : 0))
      if (z === 'vzdat') this.vypni3D()
      else if (z === 'zmena') this.scena.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
    }
    const zije = this.scena !== null && !this.klid && !(this.telefon && bezcinnost > USNE)
    if (this.spinave || zije) this.raf = requestAnimationFrame(x => this.krokSmycky(x))
  }

  private snimek(dt: number): void {
    const { v, jede } = dojed(this.ted, this.cil, this.klid ? 9 : dt, this.rychlost)
    if (!jede) this.rychlost = RYCHLOST
    this.ted = v
    let meni = jede
    this.jas = this.jas.map((j, i) => {
      const c = this.cilJas(i)
      const n = this.klid ? c : j + (c - j) * (1 - Math.exp(-dt * 3.5))
      if (Math.abs(n - c) > 0.01) { meni = true; return n }
      return c
    })
    if (this.let) {
      this.let.t = Math.min(1, this.let.t + dt / PRELET)
      meni = true
      if (this.let.t >= 1) { this.preskoc(); return }
    }
    if (meni) this.spinave = true
    const pohled = this.pohled()
    if (this.scena) this.scena.kresli(pohled, this.cas, this.jas, this.m.soustavy.findIndex(s => s.id === this.vyber))
    if (!this.scena || this.prolina) this.svg.kresli(pohled, this.p, this.jas)
    this.umisti(pohled)
  }

  private umisti(v: Pohled): void {
    const { p } = this
    const body = this.m.soustavy.map(s => promitni(v, p, s.p))
    body.forEach((q, i) => { this.tlacitka[i].style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)` })
    for (const o of this.jmenaOblasti) {
      const q = promitni(v, p, o.p)
      o.el.style.transform = `translate(${(q.x - o.w / 2).toFixed(1)}px,${(q.y - 14).toFixed(1)}px)`
    }
    for (const z of this.znacky) {
      let q = promitni(v, p, z.p), { dx, dy } = z
      if (this.let && z.el.classList.contains('flotila')) {
        // rozjezd a dojezd: smoothstep po křivce
        const u = this.let.t * this.let.t * (3 - 2 * this.let.t) * (this.let.body.length - 1)
        const i = Math.min(this.let.body.length - 2, Math.floor(u)), a = this.let.body[i], b = this.let.body[i + 1]
        const k = (o: 0 | 1 | 2): number => a[o] + (b[o] - a[o]) * (u - i)
        q = promitni(v, p, [k(0), k(1), k(2)])
        dx = dy = 0
      }
      const videt = q.m > 0 && (this.dejstvi === null || z.dejstvi === this.dejstvi || this.let !== null)
      z.el.style.transform = `translate(${(q.x + dx).toFixed(1)}px,${(q.y + dy).toFixed(1)}px)`
      z.el.style.opacity = videt ? '1' : '0'
    }
    // popisky stačí přerovnat párkrát za vteřinu a pak naposledy v klidu
    const ted = performance.now()
    if (this.spinave && ted - this.popiskyV < 160) return
    if (!this.spinave && this.scena && ted - this.popiskyV < 900 && ted - this.naposled > 1500) return
    this.popiskyV = ted
    const zadosti: Zadost[] = []
    this.m.soustavy.forEach((s, i) => {
      if (this.dejstvi !== null && s.dejstvi !== this.dejstvi) return
      const q = body[i]
      if (q.x < p.l - 20 || q.x > p.w - p.r + 20 || q.y < p.t - 20 || q.y > p.h - p.b + 20) return
      const vybrana = s.id === this.vyber
      const plny = this.dejstvi !== null || vybrana || s.stav === 'ted'
      zadosti.push({
        id: s.id, x: q.x, y: q.y, r: s.stav === 'ted' ? 19 : 14, h: 20,
        w: plny ? this.popis[i].w : 0,
        // na telefonu by se čísla v celém sektoru slila, stačí barvy a trasa
        kratke: plny || !this.telefon ? this.popis[i].kratke : 0,
        prednost: vybrana ? 5 : { ted: 4, otevrene: 3, hotovo: 2, zamcene: 1 }[s.stav],
      })
    })
    this.jmenaOblasti.forEach((o, i) => {
      if (o.dejstvi !== this.dejstvi) return
      const q = promitni(v, p, o.p)
      // jméno oblasti ustoupí všemu ostatnímu; r = jak daleko od těžiště smí
      zadosti.push({ id: `~${i}`, x: q.x, y: q.y, r: this.dejstvi === null ? 8 : 30, w: o.w, kratke: 0, h: this.telefon ? 18 : 26, prednost: 0 })
    })
    // popisky ustoupí i značkám flotily a skladů
    this.znacky.forEach((z, i) => {
      if (this.dejstvi !== null && z.dejstvi !== this.dejstvi) return
      const q = promitni(v, p, z.p)
      zadosti.push({ id: `z${i}`, x: q.x + z.dx, y: q.y + z.dy, r: 10, w: 0, kratke: 0, h: 0, prednost: 9 })
    })
    // tlačítko vlevo dole na telefonu
    if (this.telefon) zadosti.push({ id: '#', x: 30, y: p.h - p.b - 30, r: 28, w: 0, kratke: 0, h: 0, prednost: 9 })
    const meze = { l: p.l + 6, t: p.t + 4, r: p.w - p.r - 6, b: p.h - p.b - 4 }
    this.umisteni = rozmistiSJmeny(zadosti, meze, this.umisteni)
    this.m.soustavy.forEach((s, i) => {
      const u = this.umisteni.get(s.id)
      const e = this.popis[i].el
      e.className = `hm-popis ${u ? u.tvar : 'nic'}`
      if (u) e.style.transform = `translate(${u.dx.toFixed(1)}px,${u.dy.toFixed(1)}px)`
    })
    this.jmenaOblasti.forEach((o, i) => {
      const u = this.umisteni.get(`~${i}`)
      o.el.classList.toggle('videt', u !== undefined)
      if (u) { o.el.style.marginLeft = `${(u.dx + o.w / 2).toFixed(0)}px`; o.el.style.marginTop = `${(u.dy + 14).toFixed(0)}px` }
    })
  }

  // ---------- 3D ----------

  private prolina = false
  private stahuje = false

  private async rozjed3D(): Promise<void> {
    if (this.scena || this.stahuje || !maGrafiku()) return
    this.stahuje = true
    try {
      const { Mapa3D } = await import('./scena3d')
      if (this.zavreno || !chce3D()) return
      const platno = document.createElement('canvas')
      platno.setAttribute('aria-hidden', 'true')
      platno.className = 'hm-3d'
      this.svg.el.after(platno)
      this.platno = platno
      const s = new Mapa3D(platno, this.m, { telefon: this.telefon, barvy: this.barvy })
      try {
        s.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
        const kresli = (): void => s.kresli(this.ted, this.cas, this.jas, 0)
        // první snímek platí za nahrání do grafiky, měří se až druhý
        kresli(); s.dokresli()
        const od = performance.now()
        kresli(); s.dokresli()
        if (performance.now() - od > NEUNOSNE && !maGrafiku.vynutit()) throw new Error('pomalá grafika')
        s.nastavNabidku(this.vyber, this.nabidka)
      } catch (e) { s.zlikviduj(); platno.remove(); throw e }
      platno.addEventListener('webglcontextlost', () => { if (!this.zavreno) this.vypni3D() })
      this.scena = s
      this.prolina = true
      this.probud()
      requestAnimationFrame(() => this.el.classList.add('je3d'))
      setTimeout(() => { this.prolina = false }, 1000)
    } catch { /* zůstává plochá mapa */ } finally { this.stahuje = false }
  }

  private vypni3D(): void {
    const s = this.scena
    if (!s) return
    this.scena = null
    this.svg.kresli(this.ted, this.p, this.jas)
    this.el.classList.remove('je3d')
    const { platno } = this
    setTimeout(() => { s.zlikviduj(); platno.remove() }, this.klid ? 0 : 900)
    this.probud()
  }

  zavri(): void {
    if (this.zavreno) return
    this.zavreno = true
    cancelAnimationFrame(this.raf)
    for (const f of this.uklid) f()
    this.v.zastavHlas()
    this.scena?.zlikviduj()
    this.scena = null
    this.prohlidka.zlikviduj()
    this.el.remove()
  }
}

/** jméno oblasti nemá disk, kterému by se popisky měly vyhýbat: řeší se zvlášť */
function rozmistiSJmeny(z: Zadost[], meze: { l: number; t: number; r: number; b: number }, minule: Map<string, Umisteni>): Map<string, Umisteni> {
  const jmena = z.filter(x => x.id[0] === '~'), uzly = z.filter(x => x.id[0] !== '~')
  const vysl = rozmisti(uzly, meze, minule)
  // hotové popisky a soustavy jako překážky pro jména
  const prekazky: Zadost[] = uzly.flatMap(u => {
    const m = vysl.get(u.id)
    const disk = { ...u, id: `d${u.id}`, w: 0, kratke: 0 }
    if (!m) return [disk]
    const w = m.tvar === 'cely' ? u.w : u.kratke
    // popisek pokrytý řadou malých disků
    const n = Math.ceil(w / 20)
    return [disk, ...Array.from({ length: n }, (_, i): Zadost => ({
      id: `p${u.id}.${i}`, x: u.x + m.dx + (i + 0.5) * w / n, y: u.y + m.dy + 10, r: 11, w: 0, kratke: 0, h: 0, prednost: 9,
    }))]
  })
  const j = rozmisti([...prekazky, ...jmena.map(x => ({ ...x }))], meze, minule)
  for (const x of jmena) { const u = j.get(x.id); if (u) vysl.set(x.id, u) }
  return vysl
}

/** barva hvězdy z nálady mise: stejný odstín, ale svítí */
function zesvetli(b: string): string {
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return b
  c.fillStyle = b
  const [r, g, m] = [1, 3, 5].map(i => parseInt(String(c.fillStyle).slice(i, i + 2), 16))
  const nej = Math.max(r, g, m, 1)
  const k = (x: number): number => Math.round(Math.min(255, (x / nej) * 215 + 40))
  return `rgb(${k(r)},${k(g)},${k(m)})`
}

/** drobné čárové ikony, ať se menu nespoléhá na emoji písma v systému */
function ikona(jm: 'menu' | 'krizek' | 'plus' | 'minus' | 'cil' | 'sektor' | 'zpet' | 'dal' | 'hotovo' | 'bocni' | 'hvezda' | 'sklad' | 'flotila' | 'oko'): string {
  const d = {
    menu: 'M3 5h14M3 10h14M3 15h14', krizek: 'M5 5l10 10M15 5L5 15', plus: 'M10 4v12M4 10h12', minus: 'M4 10h12',
    cil: 'M10 2v4M10 14v4M2 10h4M14 10h4M10 6.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7',
    sektor: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4', zpet: 'M12.5 4l-6 6 6 6', dal: 'M7.5 4l6 6-6 6',
    sklad: 'M3 7l7-4 7 4v7l-7 4-7-4zM3 7l7 4 7-4M10 11v7', flotila: 'M10 2.5l4 8-4-1.8-4 1.8zM4.5 11l2.3 5-2.3-1-2.3 1zM15.5 11l2.3 5-2.3-1-2.3 1z',
    oko: 'M2 10c2-4 5-6 8-6s6 2 8 6c-2 4-5 6-8 6s-6-2-8-6zM10 7.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6',
    hotovo: 'M4 10.5l4 4 8-9', bocni: 'M10 3l7 7-7 7-7-7z',
    hvezda: 'M10 2.5l2.3 4.9 5.3.7-3.9 3.7 1 5.3-4.7-2.6-4.7 2.6 1-5.3L2.4 8.1l5.3-.7z',
  }[jm]
  return `<svg class="hm-ikona ${jm}" viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`
}

export function ukazMapu(v: VolbyMenu): MapaOvladani {
  const m = new Mapa(v)
  m.otevri()
  if (import.meta.env.DEV) Object.assign(window, { __mapa: m })
  return { zavri: () => m.zavri() }
}
