/**
 * TacticalPlot — vektorový CIC displej (canvas 2D).
 * Svět: km, y nahoru, z = výška nad rovinou. Obrazovka: px, y dolů. Kamera
 * sleduje vybranou vlastní loď (followId) + pan tažením, log-zoom kolečkem,
 * natočení a náklon pravým tlačítkem nebo dvěma prsty (plot3d/kamera.ts).
 * Všechno jde přes worldToScreen; pohled přesně shora je dřívější plochá mapa.
 * Mezi snapshoty extrapoluje pozice vel·(reálný čas · komprese).
 */
import { volnaPlocha } from './bojkamera'
import { maGrafiku, jeTelefon } from './bojkamera/grafika'
import { MODELY, zarStrany } from './bojkamera/pravidla'
import { jmenoKontaktu, jmenoLode, tridaKontaktu } from './kontakt'
import { SHIP_CLASSES } from '../data/defs'
import { CM_INTERCEPT_RANGE, ENERGY_MAX_RANGE, ROOF_HALF_ANGLE, THROAT_HALF_ANGLE } from '../sim/constants'
import { crossingState } from '../sim/manevry'
import { inField } from '../sim/teren'
import { holdStatus } from '../sim/mechaniky'
import { predictPath } from '../sim/physics'
import { paluba } from '../sim/defense'
import { add, dist, fromAngle, fromDir, pitchOf, scale, sub, vec3, zOf } from '../sim/vec'
import {
  drawEffects, drawWrecks, ingestEvents, shipSilhouette,
  type Effect, type Wreck,
} from './fx'
import {
  enginePlume, HULL_GEOM, hullLights, hullShadow, setLightDir, shipBody,
  type HullPalette,
} from './hull3d'
import { lodNaMape, polodelka } from './mapaLode'
import { sceneFor, type SceneDef } from './scenes'
import { getLang, t, tf } from './i18n'
import { setSimLang } from '../sim/lang'
import { bodyStyleFor, drawBody } from './celestial'
import {
  dojed, jeShora, kamera, naRovinu, natoc, NAKLON_NULA, posunStredu, promitni, SHORA, SIKMO, smerObrazu,
  usecka, vyskaNaRadku, zUlozeneho, type Kamera, type Pohled, type Prumet,
} from './plot3d/kamera'
import {
  doKlinu, fmtVyska, kleste, mimoRovinu, obal, obvodKuzele, osyPaluby, osyPride, VYSKA_MAX, vyskaVeHre, zaokrouhli,
} from './plot3d/vyska'
import { Popisky, PREDNOST, type Prekazka } from './plot3d/popisky'
import type { LodNaPlose, VrstvaLodi } from './plot3d/vrstva'
import type {
  Contact, DecorField, Hyperlimit, MissileState, ShipState, SimState, Vec2,
} from '../sim/types'

const ZOOM_MIN = 50        // km/px
const ZOOM_MAX = 500_000   // km/px
const PICK_PX = 15
/** v náklonu jde přiblížit až k lodi */
const ZOOM_MIN_3D = 10
/** od téhle velikosti značek (hullScale) jsou lodě skutečné modely, u všech naráz */
const MODEL_OD = 2.1
/** menší náklon: tažením by se výška nastavovala moc hrubě */
const NAKLON_NA_VYSKU = 0.3
const KLIC_POHLED = 'wob-pohled'
const KLIC_SIKMY = 'wob-pohled-sikmo'

/**
 * Pinch-zoom (dotyk): nové měřítko z poměru vzdáleností prstů —
 * roztažení (d1 > d0) přibližuje (méně km/px). Čistá funkce (testy).
 */
export function pinchZoom(kmPerPx: number, d0: number, d1: number, min = ZOOM_MIN): number {
  if (d0 <= 0 || d1 <= 0) return kmPerPx
  return Math.min(ZOOM_MAX, Math.max(min, kmPerPx * (d0 / d1)))
}
/** přibližná obálka útočných raket (km) — viz GAME_DESIGN kap. 2 */
/** poháněné obálky z klidu: LO (46k g/180 s) a HI (92k g/60 s) */
const MISSILE_ENVELOPE_LO = 7_300_000
const MISSILE_ENVELOPE_HI = 1_600_000

const CLR = {
  bg: '#05080a',
  grid: '#0d1c10',
  gridLabel: '#31563a',
  own: '#58e06a',
  ownDim: '#2f8a3c',
  rolled: '#d8b34f',
  wedge: '#8fe08a',
  contactUnknown: '#e0c05a',
  contactHostile: '#e06c5a',
  /** kapitulovaná loď — šedobílá, s vlajkou ▽ */
  surrendered: '#cfd8d4',
  sensorRing: '#3f7f8f',
  missileOwn: '#9fe08a',
  missileFoe: '#ff705c',
  ring: '#2a5a2e',
  ringLabel: '#4a7a4e',
  sel: '#eaffea',
  label: '#6fae74',
  path: '#3a8a44',
  hyperlimit: '#d8b34f',
  nav: '#3f7f8f',
  navSel: '#7fd0e0',
}

/** zvětšení objemových trupů v HW režimu (čtou pak jako modely, ne ikonky) */
const HW_SCALE = 1.5

/** palety objemových trupů pro „Homeworld" režim (viz hull3d.ts) */
const HULL_PAL: Record<string, HullPalette> = {
  own: {
    light: '#b8e8c4', mid: '#3f6f5a', dark: '#0d2018', spec: '#eafff2',
    lights: '#8ff6ff', sun: '#ffc49a', window: '#bfeaff',
  },
  rolled: {
    light: '#ffe6a0', mid: '#9a7a3a', dark: '#241a06', spec: '#fff6d8',
    lights: '#ffd27a', sun: '#ffd9a0', window: '#ffe8bf',
  },
  hostile: {
    light: '#e8a68c', mid: '#7a4030', dark: '#1f0d08', spec: '#ffe2d6',
    lights: '#ff8a75', sun: '#ffd0a0', window: '#ffcf9a',
  },
  unknown: {
    light: '#e8cf94', mid: '#75632e', dark: '#211a08', spec: '#fff4cf',
    lights: '#ffe08a', sun: '#ffd9a0', window: '#ffe8bf',
  },
  surrendered: {
    light: '#eef2f0', mid: '#7a877f', dark: '#252d29', spec: '#ffffff',
    lights: '#cfd8d4', sun: '#ffd9c0', window: '#dfe8e4',
  },
}

/**
 * Telegraf záměru nepřátelské lodi (D2): přečte postoj z jejího stavu, ať
 * hráč vidí, co dělá, a jeho protikrok je „zasloužený". Priorita: rolování
 * (klín do dráhy) → chystaná salva → útěk → vysílání. null = nic zásadního.
 */
function telegraph(foe: ShipState): { text: string; warn: boolean } | null {
  if (foe.destroyed) return null
  if (foe.rolledTo !== null) return { text: t('plot.rolled'), warn: true }
  if (foe.pendingWave) return { text: t('plot.preparing'), warn: true }
  if (foe.doctrine === 'runner') return { text: t('plot.fleeing'), warn: false }
  if (foe.activeSensors) return { text: t('plot.radiating'), warn: false }
  return null
}

interface Pickable { id: number; x: number; y: number; r?: number }

/** stylizovaný poloměr planety (px) — velké těleso na světové pozici */
const PLANET_R = 58

const trimNum = (v: number): string => {
  const s = v.toFixed(1)
  return s.endsWith('.0') ? s.slice(0, -2) : s
}

const fmtDist = (km: number): string => {
  const a = Math.abs(km)
  if (a >= 1e6) return trimNum(km / 1e6) + 'M km'
  if (a >= 1e3) return trimNum(km / 1e3) + 'k km'
  return Math.round(km) + ' km'
}

export class TacticalPlot {
  readonly canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private state: SimState | null = null
  private snapAt = 0
  private compression = 0
  /** hyperlimit scénáře (nastavuje main.ts při onReady) */
  private hyperlimit: Hyperlimit | null = null
  private kmPerPx = 20_000
  /** posun kamery vůči sledované lodi (km) */
  private pan: Vec2 = { x: 0, y: 0 }
  /** loď, na které je střed (vybraná vlastní loď) */
  followId: number | null = null
  selectedId: number | null = null
  /** hromadný výběr vlastních lodí (dvojitý obrys; primární = followId silněji) */
  selectedShipIds: number[] = []
  /** zvýrazněná vlastní salva (id salvy) — nastavuje controller */
  selectedSalvoId: number | null = null
  /**
   * klik do plotu: nejbližší loď/kontakt do ~15 px (jinak null) + světová pozice;
   * `vyska` = výšku bodu hráč zadal, jinak je to jen výška vlastní lodi
   */
  onPick: ((id: number | null, world: Vec2, shift: boolean, vyska: boolean) => void) | null = null
  /** Shift-tažení: obdélníkový výběr — rohy ve světových souřadnicích; v náklonu rovnou lodě uvnitř rámu */
  onBoxSelect: ((a: Vec2, b: Vec2, ids?: number[]) => void) | null = null
  /** pohled nebo režim kurzu se změnil (tlačítka a posuvník) */
  onPohled: (() => void) | null = null

  private pickables: Pickable[] = []
  private raf = 0
  private drag: { x: number; y: number; moved: boolean } | null = null
  /** rozpracovaný obdélníkový výběr (Shift-tažení), screen souřadnice */
  private boxSel: { x0: number; y0: number; x1: number; y1: number } | null = null
  /** aktivní pointery (dotyk): id → poloha v canvas souřadnicích */
  private pointers = new Map<number, Vec2>()
  /** rozpracovaný pinch: vzdálenost prstů + střed + natočení spojnice (canvas souřadnice) */
  private pinch: { d: number; cx: number; cy: number; uhel: number } | null = null
  /** začátek gesta dvou prstů; co to je, se pozná až z pohybu */
  private gesto: { a: Vec2; b: Vec2; druh: 'nevim' | 'naklon' | 'posun' } | null = null
  /** tažení pravým tlačítkem = natáčení, prostředním = posun */
  private otaceni: { x: number; y: number } | null = null
  private posouvani: { x: number; y: number } | null = null

  // ---------- pohled a výška ----------
  private pohled: Pohled
  private cilPohledu: Pohled
  /** poslední šikmý pohled, ke kterému se vrací tlačítko */
  private sikmy: Pohled
  private kam!: Kamera
  private kreslenoV = 0
  /** kam kamera právě dojíždí po vyrámování; každé vlastní gesto to zruší */
  private zaber: { pan: Vec2; km: number } | null = null
  /** režim kurzu: výška, do které míří další klik; null = výška vlastní lodi */
  private kurz: { z: number | null } | null = null
  /** kurz tažením: bod v rovině už stojí, mění se výška */
  private kurzTah: { bod: Vec2; y0: number; z: number; zadano: boolean } | null = null
  private mys: Vec2 | null = null
  private vrstva: VrstvaLodi | 'stahuji' | null = null
  /** lodě, které v tomhle snímku nakreslila vrstva modelů */
  private modely = new Set<number>()
  /** v náklonu se popisky seberou a rozmístí až nakonec; shora se píšou rovnou */
  private popisky = new Popisky()
  private plochaPopisku: { meze: { l: number; t: number; r: number; b: number }; prekazky: Prekazka[]; v: number } | null = null
  /** po pinchi potlačit tap/klik (prst se zvedá, nemá vybírat loď) */
  private suppressTap = false
  /**
   * Režim hromadného výběru (mobil — náhrada Shiftu): tap = toggle výběru,
   * tažení = obdélníkový výběr. Přepíná tlačítko „Výběr" v liště rozkazů.
   */
  multiSelectMode = false

  /**
   * Vzhled plotu: 'hw' = objemové nasvícené trupy + mlhovina + přesvit
   * (Homeworld dojem), 'cic' = klasické tenké vektorové siluety.
   * Výchozí HW; persist v localStorage, přepínač v topbaru.
   */
  renderMode: 'hw' | 'cic' = 'hw'

  /** aktuální měřítko (km/px) — čtení pro testy/smoke */
  get zoom(): number {
    return this.kmPerPx
  }

  setRenderMode(mode: 'hw' | 'cic'): void {
    this.renderMode = mode
    try { localStorage.setItem('wob-gfx3d', mode === 'hw' ? '1' : '0') } catch { /* noop */ }
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas 2d nedostupný')
    this.ctx = ctx
    // vzhled z předvolby (výchozí HW/objemový)
    try { if (localStorage.getItem('wob-gfx3d') === '0') this.renderMode = 'cic' } catch { /* noop */ }
    const ulozeny = (k: string): string | null => { try { return localStorage.getItem(k) } catch { return null } }
    this.pohled = this.cilPohledu = zUlozeneho(ulozeny(KLIC_POHLED))
    this.sikmy = zUlozeneho(ulozeny(KLIC_SIKMY))
    if (jeShora(this.sikmy)) this.sikmy = { ...SIKMO }
    this.kameraTed()

    const canvasXY = (e: PointerEvent): Vec2 => {
      const r = canvas.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    // syntetické eventy (testy) a exotické prohlížeče: capture nesmí shodit handler
    const capture = (id: number): void => {
      try { canvas.setPointerCapture(id) } catch { /* neplatné pointerId — noop */ }
    }

    canvas.addEventListener('pointerdown', e => {
      const p = canvasXY(e)
      if (e.pointerType === 'mouse' && e.button !== 0) {
        if (e.button === 2) this.otaceni = { x: e.clientX, y: e.clientY }
        else if (e.button === 1) { this.posouvani = { x: e.clientX, y: e.clientY }; e.preventDefault() }
        capture(e.pointerId)
        return
      }
      this.pointers.set(e.pointerId, p)
      if (this.pointers.size === 2) {
        // druhý prst = pinch: zruš rozpracovaný pan/box, tap se po něm ruší
        const [a, b] = [...this.pointers.values()]
        this.pinch = {
          d: Math.hypot(b.x - a.x, b.y - a.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
          uhel: Math.atan2(b.y - a.y, b.x - a.x),
        }
        this.gesto = { a, b, druh: 'nevim' }
        this.kurzTah = null
        this.drag = null
        this.boxSel = null
        this.suppressTap = true
        capture(e.pointerId)
        return
      }
      // Shift-tažení / režim výběru = obdélníkový výběr; jinak pan
      if (e.shiftKey || this.multiSelectMode) {
        this.boxSel = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }
      }
      if (this.kurz && this.pohled.naklon >= NAKLON_NA_VYSKU && !this.multiSelectMode) {
        // v náklonu: stisk dá bod v rovině, tažení nahoru a dolů jeho výšku
        this.boxSel = null
        const z = this.vyskaKurzu
        this.kurzTah = { bod: naRovinu(this.kameraTed(), p.x, p.y, z), y0: p.y, z, zadano: false }
        this.onPohled?.()
      } else if (!this.boxSel) {
        this.drag = { x: e.clientX, y: e.clientY, moved: false }
      }
      capture(e.pointerId)
    })
    canvas.addEventListener('pointermove', e => {
      const p = canvasXY(e)
      this.mys = e.pointerType === 'mouse' ? p : null
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p)
      if (this.otaceni) {
        this.nastavPohled(natoc(this.pohled, e.clientX - this.otaceni.x, e.clientY - this.otaceni.y), true)
        this.otaceni = { x: e.clientX, y: e.clientY }
        return
      }
      if (this.posouvani) {
        this.posun(e.clientX - this.posouvani.x, e.clientY - this.posouvani.y)
        this.posouvani = { x: e.clientX, y: e.clientY }
        return
      }
      if (this.pinch && this.pointers.size >= 2) { this.dvaPrsty(); return }
      if (this.kurzTah) {
        const k = this.kurzTah
        if (!k.zadano && Math.abs(p.y - k.y0) < 7) return
        k.zadano = true
        k.z = zaokrouhli(Math.max(-VYSKA_MAX, Math.min(VYSKA_MAX, vyskaNaRadku(this.kameraTed(), k.bod, p.y))))
        return
      }
      if (this.boxSel) {
        const p = canvasXY(e)
        this.boxSel.x1 = p.x
        this.boxSel.y1 = p.y
        return
      }
      if (!this.drag) return
      const dx = e.clientX - this.drag.x
      const dy = e.clientY - this.drag.y
      if (!this.drag.moved && Math.hypot(dx, dy) < 4) return
      this.drag.moved = true
      this.posun(dx, dy)
      this.drag.x = e.clientX
      this.drag.y = e.clientY
    })
    const release = (e: PointerEvent): void => {
      if (this.otaceni || this.posouvani) {
        if (this.otaceni) this.dorovnejPohled()
        this.otaceni = this.posouvani = null
        return
      }
      this.pointers.delete(e.pointerId)
      if (this.pointers.size < 2) {
        if (this.gesto && this.gesto.druh !== 'nevim') this.dorovnejPohled()
        this.pinch = this.gesto = null
      }
      if (this.pointers.size === 0 && this.suppressTap) {
        // konec pinch gesta — poslední prst nahoře, tap se nekoná
        this.suppressTap = false
        this.drag = null
        this.boxSel = null
        return
      }
      if (this.suppressTap) return
      if (e.type !== 'pointerup') { this.drag = null; this.boxSel = null; this.kurzTah = null; return }
      const p = canvasXY(e)
      if (this.kurzTah) {
        const k = this.kurzTah
        this.kurzTah = null
        this.onPick?.(null, vec3(k.bod.x, k.bod.y, k.z), e.shiftKey, k.zadano || this.kurz?.z != null)
        return
      }
      if (this.boxSel) {
        const box = this.boxSel
        this.boxSel = null
        const movedBox = Math.hypot(box.x1 - box.x0, box.y1 - box.y0) >= 4
        if (movedBox) {
          this.onBoxSelect?.(
            this.screenToWorld(box.x0, box.y0), this.screenToWorld(box.x1, box.y1),
            jeShora(this.pohled) ? undefined : this.vRamu(box))
        } else {
          // Shift-klik / tap v režimu výběru bez tažení: toggle výběru lodi
          this.onPick?.(this.pick(p.x, p.y), this.bodKliku(p), true, this.kurz?.z != null)
        }
        return
      }
      const wasClick = this.drag !== null && !this.drag.moved
      this.drag = null
      if (!wasClick) return
      this.onPick?.(this.pick(p.x, p.y), this.bodKliku(p),
        e.shiftKey || this.multiSelectMode, this.kurz?.z != null)
    }
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)
    canvas.addEventListener('wheel', e => {
      e.preventDefault()
      const r = canvas.getBoundingClientRect()
      const sx = e.clientX - r.left
      const sy = e.clientY - r.top
      const f = Math.exp(e.deltaY * 0.0012)
      this.priblizK(sx, sy, Math.min(ZOOM_MAX, Math.max(this.zoomMin, this.kmPerPx * f)))
    }, { passive: false })
    canvas.addEventListener('dblclick', e => {
      const p = canvasXY(e as unknown as PointerEvent)
      // první klik cíl vybral, druhý ho vyrámuje; v režimu kurzu patří kliky trase
      if (!this.kurz && this.maCil && this.pick(p.x, p.y) === this.selectedId) this.vyramuj()
    })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    canvas.addEventListener('pointerleave', () => { this.mys = null })
  }

  // ---------- pohled ----------

  private get zoomMin(): number { return this.pohled.naklon > 0 ? ZOOM_MIN_3D : ZOOM_MIN }
  get jeShora(): boolean { return jeShora(this.cilPohledu) }

  /** gesto dvou prstů: sevření přibližuje, otočení natáčí, svislý tah naklání */
  private dvaPrsty(): void {
    const g = this.gesto!, pred = this.pinch!
    const [a, b] = [...this.pointers.values()]
    const d = Math.hypot(b.x - a.x, b.y - a.y) || pred.d
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2
    const uhel = Math.atan2(b.y - a.y, b.x - a.x)
    if (g.druh === 'nevim') {
      const ya = a.y - g.a.y, yb = b.y - g.b.y
      const d0 = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y)
      const dx = Math.abs(a.x - g.a.x + b.x - g.b.x) / 2
      if (Math.min(Math.abs(ya), Math.abs(yb)) > 7 && ya * yb > 0
        && Math.abs(ya + yb) / 2 > Math.max(Math.abs(d - d0), dx)) g.druh = 'naklon'
      const u0 = Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x)
      if (g.druh === 'nevim' && (Math.abs(d - d0) > 14 || dx > 12
        || (this.pohled.naklon > 0 && Math.abs(Math.sin(uhel - u0)) > 0.12))) g.druh = 'posun'
    }
    if (g.druh === 'naklon') this.nastavPohled(natoc(this.pohled, 0, cy - pred.cy), true)
    else {
      this.priblizK(cx, cy, pinchZoom(this.kmPerPx, pred.d, d, this.zoomMin))
      if (g.druh === 'posun') {
        this.posun(cx - pred.cx, cy - pred.cy)
        // shora se mapa sevřením natočit nesmí, sever zůstává nahoře
        const o = Math.atan2(Math.sin(uhel - pred.uhel), Math.cos(uhel - pred.uhel))
        if (this.pohled.naklon > 0) this.nastavPohled({ ...this.pohled, yaw: this.pohled.yaw + o }, true)
      }
    }
    this.pinch = { d, cx, cy, uhel }
  }

  /** přejde na pohled; `hned` = bez dojezdu (tažení) */
  nastavPohled(p: Pohled, hned = false): void {
    this.cilPohledu = p
    if (hned || matchMedia('(prefers-reduced-motion: reduce)').matches) this.pohled = p
    this.kameraTed()
    this.onPohled?.()
  }

  pohledShora(): void { this.zaber = null; this.nastavPohled({ ...SHORA }); this.ulozPohled() }
  pohledSikmo(): void { this.nastavPohled({ ...this.sikmy }); this.ulozPohled() }

  /** poloha vybraného kontaktu, jak ji hráč zná */
  private cilVyberu(id = this.selectedId): Vec2 | null {
    const c = this.state?.contacts.player.find(x => x.shipId === id)
    return c ? c.memory === true ? c.pos : this.exPos(c.pos, c.vel, c.age) : null
  }
  get maCil(): boolean { return this.cilVyberu() !== null }

  /** vlastní loď a cíl vedle sebe: kamera bokem ke spojnici, oba ve volné ploše mezi panely */
  vyramuj(id = this.selectedId): void {
    const cil = this.cilVyberu(id)
    const own = this.state?.ships.find(x => x.id === this.followId)
    if (!cil || !own) return
    const ja = this.exPos(own.pos, own.vel)
    const dx = cil.x - ja.x, dy = cil.y - ja.y
    let yaw = this.pohled.yaw
    if (Math.hypot(dx, dy) > 1) {
      const u = Math.atan2(dy, dx)
      // spojnice zleva doprava, nebo naopak: podle toho, kam je blíž
      yaw = Math.cos(u - yaw) >= 0 ? u : Math.atan2(-dy, -dx)
    }
    const p: Pohled = { yaw, naklon: 1.12 }
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    const v = volnaPlocha(this.canvas.getBoundingClientRect(), id => document.getElementById(id)?.getBoundingClientRect() ?? null)
    // okraj na značky a popisky, na telefonu ho moc není
    const ox = Math.min(90, v.w * 0.2), oy = Math.min(60, v.h * 0.22)
    let km = Math.max(ZOOM_MIN_3D, dist(cil, ja) / Math.max(60, v.w - 2 * ox))
    let stred = scale(add(ja, cil), 0.5)
    for (let i = 0; i < 24; i++) {
      const k = kamera(stred, km, p, w, h)
      const a = promitni(k, ja), b = promitni(k, cil)
      if (a.m === 0 || b.m === 0) { km *= 1.5; continue }
      stred = add(stred, posunStredu(k, v.x + v.w / 2 - (a.x + b.x) / 2, v.y + v.h / 2 - (a.y + b.y) / 2))
      const moc = Math.max(Math.abs(a.x - b.x) / Math.max(40, v.w - 2 * ox), Math.abs(a.y - b.y) / Math.max(40, v.h - 2 * oy))
      km = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN_3D, km * Math.max(0.6, Math.min(1.6, moc))))
    }
    this.zaber = { pan: sub(stred, ja), km }
    this.sikmy = p
    this.nastavPohled(p)
    this.ulozPohled()
  }

  /** dojíždí k vyrámovanému záběru */
  private jedKZaberu(dt: number): void {
    const z = this.zaber
    if (!z) return
    const u = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 7)
    this.pan = add(this.pan, scale(sub(z.pan, this.pan), u))
    this.kmPerPx *= (z.km / this.kmPerPx) ** u
    if (Math.abs(Math.log(z.km / this.kmPerPx)) < 0.004 && dist(z.pan, this.pan) < this.kmPerPx) {
      this.pan = z.pan
      this.kmPerPx = z.km
      this.zaber = null
    }
  }

  /** po tažení: skoro shora = přesně shora; výsledek se zapamatuje */
  private dorovnejPohled(): void {
    const p = this.pohled
    if (p.naklon < NAKLON_NULA) this.nastavPohled({ ...SHORA })
    else this.sikmy = { ...p }
    this.ulozPohled()
  }

  private ulozPohled(): void {
    try {
      localStorage.setItem(KLIC_POHLED, JSON.stringify(this.cilPohledu))
      localStorage.setItem(KLIC_SIKMY, JSON.stringify(this.sikmy))
    } catch { /* noop */ }
  }

  /** posun mapy o dx, dy pixelů */
  private posun(dx: number, dy: number): void {
    this.zaber = null
    this.pan = add(this.pan, posunStredu(this.kameraTed(), dx, dy))
  }

  /** přiblížení k bodu obrazovky; v náklonu se dá najet přímo na loď pod kurzorem */
  private priblizK(sx: number, sy: number, nove: number): void {
    const k = this.kameraTed()
    const r = nove / this.kmPerPx
    if (r === 1) return
    this.zaber = null
    const stred = this.camCenter()
    const cil = r < 1 && this.pohled.naklon > 0 ? this.pickBod(sx, sy) : null
    let o = sub(cil ?? naRovinu(k, sx, sy, zOf(stred)), stred)
    const mez = 2.5 * k.h * this.kmPerPx, d = Math.hypot(o.x, o.y)
    if (!cil && d > mez) o = scale(o, mez / d)
    this.pan = add(this.pan, scale(o, 1 - r))
    this.kmPerPx = nove
    this.kameraTed()
  }

  // ---------- kurz s výškou ----------

  /** režim „klik = kurz"; `z` = výška dalšího bodu, null = výška vlastní lodi */
  setKurz(zapnuto: boolean, z: number | null = null): void {
    this.kurz = zapnuto ? { z } : null
    this.kurzTah = null
    this.canvas.style.cursor = zapnuto ? 'crosshair' : 'default'
    this.onPohled?.()
  }

  /** vybírá se bod kurzu? při tažení výšky posuvník uhne, ať nezakrývá náhled */
  get rezimKurzu(): boolean { return this.kurz !== null && this.kurzTah === null }

  /** výška, do které půjde další bod kurzu */
  get vyskaKurzu(): number {
    if (this.kurz?.z != null) return this.kurz.z
    const s = this.state?.ships.find(x => x.id === this.followId)
    return s && mimoRovinu(s.pos) ? zOf(s.pos) : 0
  }

  private bodKliku(p: Vec2): Vec2 {
    return this.kurz ? naRovinu(this.kameraTed(), p.x, p.y, this.vyskaKurzu) : this.screenToWorld(p.x, p.y)
  }

  /** ovladatelné lodě v rámu výběru */
  private vRamu(r: { x0: number; y0: number; x1: number; y1: number }): number[] {
    const [x0, x1] = [Math.min(r.x0, r.x1), Math.max(r.x0, r.x1)]
    const [y0, y1] = [Math.min(r.y0, r.y1), Math.max(r.y0, r.y1)]
    return this.pickables.filter(p => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1).map(p => p.id)
  }

  /** vizuální efekty z eventů simu (fáze A — viditelná obrana, vraky) */
  private effects: Effect[] = []
  private wrecks: Wreck[] = []
  private fxScenario = ''

  setSnapshot(state: SimState, compression: number): void {
    this.state = state
    this.compression = compression
    this.snapAt = performance.now()
    // efekty: nová mise = čistý plot; eventy snapshotu → efekty (jednou,
    // worker eventy po odeslání maže)
    if (state.scenarioId !== this.fxScenario) {
      this.fxScenario = state.scenarioId
      this.effects = []
      this.wrecks = []
      this.outcomeSeen = 'running'
    }
    ingestEvents(state.events, state.ships, this.effects, this.wrecks, this.snapAt)
    // šťáva (fáze C): otřes + rudý puls při zásahu do vlastní lodi
    for (const ev of state.events) {
      if ((ev.kind === 'missileHit' || ev.kind === 'energyHit') && ev.slowdown === true) {
        this.shakeUntil = this.snapAt + 280
        this.pulseUntil = this.snapAt + 550
      }
      if (ev.kind === 'shipDestroyed' && ev.side === 'player') {
        this.shakeUntil = this.snapAt + 450
        this.pulseUntil = this.snapAt + 900
      }
    }
    // hyperpřechod: přechod mise do výhry = aurora záblesk
    if (state.outcome === 'win' && this.outcomeSeen === 'running') {
      this.flashUntil = this.snapAt + 1400
    }
    this.outcomeSeen = state.outcome
  }

  /** šťáva (fáze C): časovače otřesu, pulsu okraje a aurora záblesku */
  private shakeUntil = 0
  private pulseUntil = 0
  private flashUntil = 0
  private outcomeSeen = 'running'

  setHyperlimit(h: Hyperlimit | null): void {
    this.hyperlimit = h
  }

  /** kosmetika mapy (fáze B): pole asteroidů + nádech mlhoviny soustavy */
  private decor: DecorField[] = []
  private ambient: string | null = null
  /** dlaždice hvězdného pozadí (2 paralaxní vrstvy) — kreslí se jednou */
  private starTiles: HTMLCanvasElement[] = []

  /** vizuální scéna aktuální mise (hvězda, mlhovina, atmosféra) */
  private scene: SceneDef | null = null
  /** světové ukotvení dekorativních těles scény (spočte se jednou z počáteční
   *  normalizované pozice) — aby panovaly/zoomovaly s mapou, ne s obrazovkou */
  private sceneBodyAnchors: { wx: number; wy: number; wr: number }[] | null = null

  setEnvironment(decor: DecorField[] | undefined, ambient: string | undefined): void {
    this.decor = decor ?? []
    this.ambient = ambient ?? null
  }

  /** nastaví scénu mise + srovná směr světla trupů s hvězdou na pozadí */
  setScene(scene: SceneDef): void {
    this.scene = scene
    this.sceneBodyAnchors = null // nová scéna → přepočítat světové ukotvení těles
    setLightDir(0.5 - scene.star.x, 0.5 - scene.star.y)
  }

  /** hash → [0,1) pro deterministické rozložení hvězd/balvanů */
  private static h01(a: number, b: number): number {
    let h = (Math.imul(a | 0, 2654435761) ^ Math.imul(b | 0, 40503)) >>> 0
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }

  /** líné vytvoření hvězdných dlaždic 512×512 (jemná/hustá vrstva) */
  private ensureStars(): void {
    if (this.starTiles.length > 0) return
    // mobil: poloviční hustota hvězd (fáze D — výkon)
    const coarse = matchMedia('(pointer: coarse)').matches
    for (const [layer, count] of [[0, coarse ? 42 : 85], [1, coarse ? 24 : 48]] as const) {
      const tile = document.createElement('canvas')
      tile.width = 512
      tile.height = 512
      const tctx = tile.getContext('2d')
      if (!tctx) continue
      for (let i = 0; i < count; i++) {
        const x = TacticalPlot.h01(layer * 977 + i, 11) * 512
        const y = TacticalPlot.h01(layer * 977 + i, 29) * 512
        const b = TacticalPlot.h01(layer * 977 + i, 47)
        tctx.fillStyle = b > 0.85 ? '#9fd8a0' : '#5a7a6a'
        tctx.globalAlpha = 0.25 + b * (layer === 0 ? 0.35 : 0.6)
        const s = layer === 1 && b > 0.9 ? 2 : 1
        tctx.fillRect(x, y, s, s)
      }
      this.starTiles.push(tile)
    }
  }

  /** paralaxní hvězdné pozadí + nádech mlhoviny soustavy */
  private drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    this.ensureStars()
    const c = this.camCenter()
    const parallax = [0.05, 0.12] // vrstvy se hýbou zlomkem kamery
    for (let i = 0; i < this.starTiles.length; i++) {
      const tile = this.starTiles[i]
      // natáčením pohledu obloha putuje; celá otočka = čtyři dlaždice
      const px = (c.x / this.kmPerPx) * parallax[i] - this.pohled.yaw / (Math.PI * 2) * 2048
      const py = (-c.y / this.kmPerPx) * parallax[i] - this.pohled.naklon * 300
      const ox = -(((px % 512) + 512) % 512)
      const oy = -(((py % 512) + 512) % 512)
      for (let x = ox; x < w; x += 512) {
        for (let y = oy; y < h; y += 512) ctx.drawImage(tile, x, y)
      }
    }
    const hw = this.renderMode === 'hw'
    if (this.ambient) {
      // nádech mlhoviny: velký radiální gradient, velmi nízká alfa
      const g = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, Math.max(w, h))
      g.addColorStop(0, this.ambient)
      g.addColorStop(1, 'transparent')
      ctx.save()
      ctx.globalAlpha = hw ? 0.2 : 0.16
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }
    // HW režim: vrstvená mlhovina (pár velkých měkkých obláčků) + prachový
    // pás + vinětace — vesmír dostane hloubku a barvu jako v Homeworldu
    if (hw) this.drawNebula(ctx, w, h)
  }

  /**
   * Soumraková atmosféra (jen HW režim): hvězda v levém horním rohu (souhlasí
   * se směrem světla na trupech), teplý opar planety dole, mlhovinové obláčky
   * a vinětace. Cíl = kinematický „Homeworld za soumraku" dojem.
   */
  private drawNebula(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const coarse = matchMedia('(pointer: coarse)').matches
    const c = this.camCenter()
    const sc = this.scene ?? sceneFor(this.fxScenario, this.ambient ?? undefined)
    const sunX = w * sc.star.x + Math.sin(this.pohled.yaw) * w * 0.4
    // v náklonu hvězda vystoupá k obzoru, ať neleží přes rovinu a lodě
    const sunY = h * (sc.star.y + (0.04 - sc.star.y) * Math.min(1, this.pohled.naklon / 0.9))

    // 1) atmosférický opar mise: nahoře → dole
    const atm = ctx.createLinearGradient(0, 0, 0, h)
    atm.addColorStop(0, sc.atmTop)
    atm.addColorStop(0.5, sc.nebA)
    atm.addColorStop(1, sc.atmBot)
    ctx.save()
    ctx.globalAlpha = 0.45
    ctx.fillStyle = atm
    ctx.fillRect(0, 0, w, h)
    ctx.restore()

    // 2) mlhovinové obláčky (aditivně, pomalá paralaxa)
    const clouds = coarse ? 2 : 4
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < clouds; i++) {
      const px = (c.x / this.kmPerPx) * 0.03
      const py = (-c.y / this.kmPerPx) * 0.03
      const cx = ((TacticalPlot.h01(i, 7) * 1.4 - 0.2) * w - px) % (w * 1.4)
      const cy = ((TacticalPlot.h01(i, 19) * 1.4 - 0.2) * h - py) % (h * 1.4)
      const R = (0.35 + TacticalPlot.h01(i, 31) * 0.45) * Math.max(w, h)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R)
      g.addColorStop(0, i % 2 === 0 ? sc.nebA : sc.nebB)
      g.addColorStop(0.5, i % 2 === 0 ? sc.nebB : sc.nebA)
      g.addColorStop(1, 'transparent')
      ctx.globalAlpha = 0.09
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()
    }
    // 3) hvězda soustavy + korónový přesvit (barva dle scény)
    const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.max(w, h) * 0.6)
    halo.addColorStop(0, sc.starCore)
    halo.addColorStop(0.12, sc.starHalo)
    halo.addColorStop(0.4, sc.nebA)
    halo.addColorStop(1, 'transparent')
    // v náklonu ztlumená: za lodí by ji oslnila
    const tlumeni = 1 - 0.6 * Math.min(1, this.pohled.naklon / 0.9)
    ctx.globalAlpha = 0.5 * tlumeni
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(sunX, sunY, Math.max(w, h) * 0.6, 0, Math.PI * 2)
    ctx.fill()
    // jádro hvězdy (jemné chvění)
    const rc = 20 + Math.sin(performance.now() / 900) * 2
    const core = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, rc)
    core.addColorStop(0, '#ffffff')
    core.addColorStop(0.5, sc.starCore)
    core.addColorStop(1, 'transparent')
    ctx.globalAlpha = 0.95 * tlumeni
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(sunX, sunY, rc, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // 4) planety a další velká tělesa na SVĚTOVÝCH pozicích (mapa mise)
    this.drawCelestials(ctx, sc, sunX, sunY)

    // 5) vinětace: ztmavení okrajů (drží čitelnost středu)
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.78)
    vg.addColorStop(0, 'transparent')
    vg.addColorStop(1, '#02040688')
    ctx.save()
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  /**
   * Velká nebeská tělesa (planety) na svých světových pozicích — kreslí se
   * za mřížkou i loděmi. Nasvícená z hvězdy scény (terminátor na odvrácené
   * straně), s atmosférickým prstencem. Marker/label řeší drawBuoy.
   */
  private drawCelestials(ctx: CanvasRenderingContext2D, sc: SceneDef, sunX: number, sunY: number): void {
    const now = performance.now()
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const star = { core: sc.starCore, halo: sc.starHalo }

    // 1) dekorativní tělesa scény (plynný obr, měsíc…) — UKOTVENÁ VE SVĚTĚ:
    //    světovou pozici odvodíme JEDNOU z počáteční normalizované pozice a
    //    kamery, pak je kreslíme přes worldToScreen. Pan/zoom je odsune z výhledu
    //    jako vzdálenou scenérii (dřív visely na obrazovce a překážely).
    const bodies = sc.bodies ?? []
    // před prvním snapshotem kamera ještě neví, kde loď je: těleso by se ukotvilo jinde
    if (bodies.length > 0 && w > 0 && h > 0 && this.state) {
      if (!this.sceneBodyAnchors || this.sceneBodyAnchors.length !== bodies.length) {
        const c0 = this.camCenter()
        this.sceneBodyAnchors = bodies.map(b => ({
          wx: c0.x + (b.x * w - w / 2) * this.kmPerPx,
          wy: c0.y - (b.y * h - h / 2) * this.kmPerPx,
          wr: b.r * this.kmPerPx,
        }))
      }
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i]
        const a = this.sceneBodyAnchors[i]
        const p = this.worldToScreen({ x: a.wx, y: a.wy })
        const R = this.kam.k === 0 ? a.wr / this.kmPerPx : a.wr * p.m
        if (p.m === 0) continue
        if (p.x < -R * 3 || p.x > w + R * 3 || p.y < -R * 3 || p.y > h + R * 3) continue
        let lx = sunX - p.x, ly = sunY - p.y
        const lm = Math.hypot(lx, ly) || 1
        drawBody(ctx, p.x, p.y, R, b.style, b.tint ?? sc.planet, star, lx / lm, ly / lm, now, 100 + i)
      }
    }

    // 2) planety na SVĚTOVÝCH pozicích (entity mapy) — styl dle jména
    const s = this.state
    if (!s) return
    for (const body of s.ships) {
      if (body.classId !== 'planet' || body.destroyed) continue
      const p = this.worldToScreen(body.pos)
      const R = PLANET_R
      if (p.x < -R * 3 || p.x > w + R * 3 || p.y < -R * 3 || p.y > h + R * 3) continue
      let lx = sunX - p.x, ly = sunY - p.y
      const lm = Math.hypot(lx, ly) || 1
      const style = bodyStyleFor(body.name)
      drawBody(ctx, p.x, p.y, R, style, sc.planet, star, lx / lm, ly / lm, now, body.id)
    }
  }

  /** pole asteroidů: deterministické balvany s pomalým driftem (kosmetika) */
  private drawDecor(ctx: CanvasRenderingContext2D): void {
    if (this.decor.length === 0) return
    const now = performance.now()
    ctx.save()
    ctx.fillStyle = '#5a7a5e'
    for (let f = 0; f < this.decor.length; f++) {
      const field = this.decor[f]
      const seed = field.seed ?? f + 1
      const n = field.count ?? 60
      const rPx = field.radius / this.kmPerPx
      if (rPx < 8) continue // moc daleko — pole splývá, nekreslit
      for (let i = 0; i < n; i++) {
        const a0 = TacticalPlot.h01(seed, i * 3) * Math.PI * 2
        const rr = Math.sqrt(TacticalPlot.h01(seed, i * 3 + 1)) * field.radius
        // pomalý orbitální drift — čistě vizuální
        const a = a0 + (now / 1e6) * (0.5 + TacticalPlot.h01(seed, i * 3 + 2))
        // pole je koule: shora to vyjde nastejno, v náklonu má výšku
        const dz = (TacticalPlot.h01(seed + 31, i) * 2 - 1) * Math.sqrt(Math.max(0, field.radius ** 2 - rr * rr)) * 0.8
        const p = this.worldToScreen({
          x: field.center.x + Math.cos(a) * rr,
          y: field.center.y + Math.sin(a) * rr,
          z: zOf(field.center) + dz,
        })
        const s = (1 + TacticalPlot.h01(seed + 7, i) * 2) * this.pomer(p)
        ctx.globalAlpha = 0.3 + TacticalPlot.h01(seed + 13, i) * 0.35
        ctx.fillRect(p.x, p.y, s, s)
      }
    }
    ctx.restore()
  }

  /** vycentruje kameru zpět na sledovanou loď */
  recenter(): void {
    this.zaber = null
    this.pan = { x: 0, y: 0 }
  }

  start(): void {
    if (this.raf) return
    const loop = (): void => {
      this.draw()
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  // ---------- transformace ----------

  /** sim-sekundy uplynulé od snapshotu (extrapolace, se stropem) */
  private extraDt(): number {
    if (!this.state) return 0
    const real = (performance.now() - this.snapAt) / 1000
    return Math.min(real * this.compression, this.compression * 0.25 + 2)
  }

  private exPos(pos: Vec2, vel: Vec2, extra = 0): Vec2 {
    return add(pos, scale(vel, this.extraDt() + extra))
  }

  private camCenter(): Vec2 {
    let base: Vec2 = { x: 0, y: 0 }
    if (this.state && this.followId != null) {
      const ship = this.state.ships.find(sh => sh.id === this.followId)
      if (ship) base = this.exPos(ship.pos, ship.vel)
    }
    return add(base, this.pan)
  }

  /** přepočítá kameru na tenhle okamžik (začátek snímku a každé gesto) */
  private kameraTed(): Kamera {
    return this.kam = kamera(this.camCenter(), this.kmPerPx, this.pohled,
      this.canvas.clientWidth, this.canvas.clientHeight)
  }

  private worldToScreen(p: Vec2): Prumet {
    return promitni(this.kam, p)
  }

  /** bod ve vodorovné rovině, ve které leží střed mapy */
  screenToWorld(sx: number, sy: number): Vec2 {
    const k = this.kameraTed()
    return naRovinu(k, sx, sy, k.c[2])
  }

  /** objekt pod kurzorem ve světě */
  private pickBod(sx: number, sy: number): Vec2 | null {
    const id = this.pick(sx, sy)
    const s = this.state
    if (id == null || !s) return null
    const c = s.contacts.player.find(x => x.shipId === id)
    if (c) return c.memory === true ? c.pos : this.exPos(c.pos, c.vel, c.age)
    const l = s.ships.find(x => x.id === id && (x.side === 'player' || x.doctrine === 'buoy'))
    return l ? this.exPos(l.pos, l.vel) : null
  }

  /** o kolik větší (menší) je věc než ve středu mapy; shora přesně 1 */
  private pomer(p: Prumet): number {
    return this.kam.k === 0 ? 1 : Math.max(0.45, Math.min(1.6, p.m * this.kmPerPx))
  }

  // ---------- promítnuté tvary ----------

  /** lomená čára světem; část za kamerou se ořízne */
  private cara(ctx: CanvasRenderingContext2D, body: readonly Vec2[], zavrit = false): void {
    if (this.kam.k === 0) {
      body.forEach((b, i) => {
        const p = this.worldToScreen(b)
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
      })
      if (zavrit) ctx.closePath()
      return
    }
    const n = zavrit ? body.length : body.length - 1
    let konec: Prumet | null = null
    for (let i = 0; i < n; i++) {
      const u = usecka(this.kam, body[i], body[(i + 1) % body.length])
      if (!u) { konec = null; continue }
      if (!konec || konec.x !== u[0].x || konec.y !== u[0].y) ctx.moveTo(u[0].x, u[0].y)
      ctx.lineTo(u[1].x, u[1].y)
      konec = u[1]
    }
  }

  /** vodorovný kruh o poloměru v km: shora oblouk, v náklonu promítnutá elipsa */
  private kruh(ctx: CanvasRenderingContext2D, stred: Vec2, rKm: number, od = 0, kam = Math.PI * 2): void {
    if (jeShora(this.pohled)) {
      const p = this.worldToScreen(stred)
      ctx.arc(p.x, p.y, rKm / this.kmPerPx, od, kam)
      return
    }
    const n = Math.max(8, Math.round(88 * (kam - od) / (Math.PI * 2)))
    // úhly jako na obrazovce shora: od východu po směru hodin
    this.cara(ctx, Array.from({ length: n + 1 }, (_, i) => {
      const u = -(od + (kam - od) * i / n)
      return vec3(stred.x + Math.cos(u) * rKm, stred.y + Math.sin(u) * rKm, zOf(stred))
    }))
  }

  /** plocha kruhu (výplň potřebuje jeden souvislý obrys) */
  private plocha(ctx: CanvasRenderingContext2D, body: readonly Vec2[]): void {
    const o = body.map(b => this.worldToScreen(b))
    if (o.some(p => p.m === 0)) return
    ctx.beginPath()
    o.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y) })
    ctx.closePath()
    ctx.fill()
  }

  /** osy lodi na plátno: shora otočení, v náklonu paluba tak, jak leží v prostoru */
  private polozNaPlatno(ctx: CanvasRenderingContext2D, heading: number, pitch: number): void {
    if (jeShora(this.pohled)) { ctx.rotate(-heading); return }
    // skoro z boku by ze značky zbyla čárka
    const k = this.pohled.naklon <= 0.95 ? this.kam
      : kamera({ x: 0, y: 0 }, 1, { ...this.pohled, naklon: 0.95 }, 1, 1)
    const f = smerObrazu(k, fromDir(heading, pitch))
    const b = smerObrazu(k, fromAngle(heading - Math.PI / 2))
    ctx.transform(f.x, -f.y, b.x, -b.y, 0, 0)
  }

  private pick(sx: number, sy: number): number | null {
    // nejbližší střed vyhrává; každý pickable má vlastní práh (velká tělesa
    // jako planeta = poloměr vykresleného tělesa, ne globálních 15 px)
    let best: number | null = null
    let bd = Infinity
    for (const p of this.pickables) {
      const d = Math.hypot(p.x - sx, p.y - sy)
      if (d <= (p.r ?? PICK_PX) && d < bd) { bd = d; best = p.id }
    }
    return best
  }

  // ---------- kreslení ----------

  /**
   * Míra přiblížení 0..1 pro LOD lodí: 0 = odzoomováno (malé ikony),
   * 1 = max přiblížení (velké modely s detaily). Logaritmicky dle km/px.
   */
  private zoomLod(): number {
    const a = Math.log(6000), b = Math.log(120)
    return Math.max(0, Math.min(1, (a - Math.log(this.kmPerPx)) / (a - b)))
  }

  /** měřítko objemového trupu: LOD růst + extra zvětšení pod 120 km/px,
   *  ať si hráč loď při maximálním přiblížení opravdu prohlédne (detaily
   *  PDLC/radiátorů/chase zbraní by na ~90 px zanikly) */
  private hullScale(lod: number): number {
    const close = Math.sqrt(120 / Math.max(50, this.kmPerPx))
    // v náklonu jde zoom dál: loď doroste přes půlku menší strany mapy
    const zblizka = Math.min((50 / Math.min(50, this.kmPerPx)) ** 0.75, Math.max(1, Math.min(this.kam.w, this.kam.h) / 230))
    return HW_SCALE * (1 + lod * 2) * Math.max(1, Math.min(1.6, close)) * zblizka
  }

  /** poloměr hitboxu lodi: v HW režimu roste s VYKRESLENÝM trupem (půlka
   *  délky × měřítko) — přiblížená loď je ~150 px a klik na trup musí sedět */
  private hullPickR(hullCode: string | undefined, pomer = 1): number {
    if (this.renderMode !== 'hw' || !hullCode) return PICK_PX
    const g = HULL_GEOM[hullCode]
    if (!g) return PICK_PX
    return Math.max(PICK_PX, g.len * this.hullScale(this.zoomLod()) * pomer)
  }

  private draw(): void {
    const dpr = window.devicePixelRatio || 1
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (w === 0 || h === 0) return
    const pw = Math.round(w * dpr)
    const ph = Math.round(h * dpr)
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw
      this.canvas.height = ph
    }
    const ted = performance.now()
    if (this.pohled !== this.cilPohledu) {
      const d = dojed(this.pohled, this.cilPohledu, Math.min(0.05, (ted - this.kreslenoV) / 1000))
      this.pohled = d.jede ? d.p : this.cilPohledu
    }
    this.jedKZaberu(Math.min(0.05, (ted - this.kreslenoV) / 1000))
    // oddálení na mez ploché mapy až po dojetí, ať přechod necukne
    if (this.kmPerPx < this.zoomMin) this.kmPerPx = Math.min(this.zoomMin, this.kmPerPx * 1.12)
    if (this.vrstva && this.vrstva !== 'stahuji' && this.modely.size > 0) this.vrstva.zmer(ted - this.kreslenoV)
    this.kreslenoV = ted
    this.kameraTed()
    const ctx = this.ctx
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // otřes obrazu při zásahu (fáze C): pár px jitteru s dozvukem
    const now = performance.now()
    if (now < this.shakeUntil) {
      const k = (this.shakeUntil - now) / 280
      ctx.translate(
        Math.sin(now / 13) * 3 * k,
        Math.cos(now / 17) * 3 * k,
      )
    }
    ctx.fillStyle = CLR.bg
    ctx.fillRect(-8, -8, w + 16, h + 16)
    ctx.font = '10px Consolas, Menlo, monospace'

    this.pickables = []
    this.popsano = []
    this.popisky.zacni()
    this.drawBackdrop(ctx, w, h)
    this.drawGrid(ctx, w, h)
    this.drawDecor(ctx)
    this.drawHyperlimit(ctx, w, h)

    const s = this.state
    if (!s) return
    this.drawFields(ctx)
    this.drawHolds(ctx)
    this.drawKlin(ctx)
    this.drawThroat(ctx)

    this.drawRangeRings(ctx)
    for (const ship of s.ships) {
      if (ship.side === 'player' && !ship.destroyed) this.drawNavPlan(ctx, ship)
    }
    for (const ship of s.ships) {
      if (ship.side === 'player' && !ship.destroyed) this.drawFormationLink(ctx, ship)
    }
    this.drawSvislice(ctx, s)
    this.drawSalvoMarkers(ctx, s.missiles)
    for (const m of s.missiles) this.drawMissile(ctx, m)
    for (const ship of s.ships) {
      // navigační bóje jsou veřejné majáky — vysílají polohu, kreslí se vždy
      if (ship.side === 'neutral' && ship.doctrine === 'buoy' && !ship.destroyed) {
        this.drawBuoy(ctx, ship)
      }
    }
    this.drawModely(ctx, s)
    for (const ship of s.ships) {
      if (ship.side === 'player' && !ship.destroyed) this.drawOwnShip(ctx, ship)
    }
    for (const c of s.contacts.player) this.drawContact(ctx, c)
    this.drawArrivals(ctx)
    // vraky (trvalé zakreslení) a bojové efekty nad vším
    drawWrecks(ctx, this.wrecks, pt => this.worldToScreen(pt))
    drawEffects(ctx, this.effects, performance.now(), pt => this.worldToScreen(pt))
    this.drawSelectionMarker(ctx)
    this.kresliPopisky(ctx, w, h)
    this.drawSelectionBox(ctx)
    this.drawNahledKurzu(ctx, s)
    this.drawJuice(ctx, w, h)
  }

  /** rudý puls okraje při zásahu + aurora hyperpřechodu při výhře (fáze C) */
  private drawJuice(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const now = performance.now()
    if (now < this.pulseUntil) {
      const k = (this.pulseUntil - now) / 550
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72)
      g.addColorStop(0, 'transparent')
      g.addColorStop(1, '#7a2a1f')
      ctx.save()
      ctx.globalAlpha = 0.5 * k
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }
    if (now < this.flashUntil) {
      // aurora: zelenobílé pásy přes obraz, rychle dohasínají
      const k = (this.flashUntil - now) / 1400
      ctx.save()
      ctx.globalAlpha = 0.35 * k
      for (let i = 0; i < 4; i++) {
        const y = h * (0.15 + i * 0.22) + Math.sin(now / 300 + i * 2) * 14
        const g = ctx.createLinearGradient(0, y - 26, 0, y + 26)
        g.addColorStop(0, 'transparent')
        g.addColorStop(0.5, i % 2 === 0 ? '#8fe08a' : '#eaffea')
        g.addColorStop(1, 'transparent')
        ctx.fillStyle = g
        ctx.fillRect(0, y - 26, w, 52)
      }
      ctx.restore()
    }
  }

  /** čárkovaný rám rozpracovaného obdélníkového výběru (Shift-tažení) */
  private drawSelectionBox(ctx: CanvasRenderingContext2D): void {
    const b = this.boxSel
    if (!b) return
    ctx.save()
    ctx.strokeStyle = CLR.sel
    ctx.setLineDash([5, 4])
    ctx.lineWidth = 1
    ctx.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1),
      Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0))
    ctx.restore()
  }

  /** pole, která kryjí (pravidlo mise): hranice a popisek */
  private drawFields(ctx: CanvasRenderingContext2D): void {
    for (const f of this.state?.cover ?? []) {
      const p = this.worldToScreen(f.center)
      const r = this.kam.k === 0 ? f.radius / this.kmPerPx : f.radius * p.m
      if (r < 8 && p.m > 0) continue
      ctx.save()
      // hnědý nádech a kratší čárkování, ať se neplete s dosahovými kruhy
      ctx.strokeStyle = '#b09a74'
      ctx.fillStyle = '#b09a74'
      if (p.m > 0) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.globalAlpha = 0.09
        ctx.fill()
      }
      ctx.setLineDash([2, 4])
      if (!jeShora(this.pohled)) {
        // obrys koule slabě, řez rovinou zřetelně: nad ním i pod ním se dá proletět
        ctx.globalAlpha = 0.3
        ctx.stroke()
        ctx.beginPath()
        this.kruh(ctx, f.center, f.radius)
      }
      ctx.globalAlpha = 0.8
      ctx.stroke()
      if (p.m === 0) { ctx.restore(); continue }
      ctx.textAlign = 'center'
      // popisek drž na obrazovce (pod lištou)
      if (jeShora(this.pohled)) ctx.fillText(t('manevry.field'), p.x, Math.max(80, p.y - r + 14))
      else {
        this.popisky.pridej({ id: `pole${f.center.x}`, x: p.x, y: Math.max(80, p.y - r), r: 1, prednost: PREDNOST.teleso },
          { text: t('manevry.field'), barva: '#cdb88f' })
      }
      ctx.restore()
    }
  }

  /** kruhy „drž pozici“ s průběhem */
  private drawHolds(ctx: CanvasRenderingContext2D): void {
    setSimLang(getLang())
    // víc kruhů kolem téže lodi: popisky pod sebe, ať se nepřekryjí
    const stacked = new Map<string, number>()
    for (const h of Object.values(this.state?.holds ?? {})) {
      const p = this.worldToScreen(h.center)
      if (p.m === 0) continue
      const r = Math.max(14, h.radius / this.kmPerPx)
      const rKm = r * this.kmPerPx
      const k = !holdStatus(h) ? 0 : Math.min(1, h.elapsed / h.need)
      ctx.save()
      ctx.strokeStyle = h.inside ? CLR.own : CLR.hyperlimit
      ctx.fillStyle = ctx.strokeStyle
      ctx.setLineDash([6, 6])
      ctx.globalAlpha = 0.6
      ctx.beginPath()
      this.kruh(ctx, h.center, rKm)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
      ctx.lineWidth = 3
      ctx.beginPath()
      this.kruh(ctx, h.center, rKm, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2)
      ctx.stroke()
      ctx.textAlign = 'center'
      const at = `${Math.round(p.x)},${Math.round(p.y)}`
      const row = stacked.get(at) ?? 0
      stacked.set(at, row + 1)
      const status = holdStatus(h)
      // na telefonu nad kruhem: pod ním jsou rozkazy a hlášky
      const rs = jeShora(this.pohled) ? r : r * this.kam.kHraci[2]
      const y = document.body.classList.contains('phone') ? p.y - rs - 8 - row * 14 : p.y + rs + 14 + row * 14
      const text = [h.label ?? t('manevry.hold'), status].filter(Boolean).join(' ')
      if (jeShora(this.pohled)) ctx.fillText(text, p.x, y)
      else {
        this.popisky.pridej({ id: `drz${h.shipId}${at}`, x: p.x, y: p.y, r: rs, prednost: PREDNOST.trasa },
          { text, barva: String(ctx.fillStyle) })
      }
      ctx.restore()
    }
  }

  /** místa, kde vystoupí posily */
  private drawArrivals(ctx: CanvasRenderingContext2D): void {
    const s = this.state
    for (const a of s?.pendingArrivals ?? []) {
      const p = this.worldToScreen(a.ships[0].pos)
      const pulse = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0 : (performance.now() / 120) % 10
      ctx.save()
      ctx.strokeStyle = CLR.hyperlimit
      ctx.fillStyle = CLR.hyperlimit
      ctx.setLineDash([2, 4])
      for (const r of [8 + pulse, 18 + pulse]) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.textAlign = 'center'
      ctx.fillText(tf('manevry.arrival', { s: Math.max(0, Math.ceil(a.at - s!.t)) }), p.x, p.y - 34)
      ctx.restore()
    }
  }

  /** vybraný nepřátelský kontakt s čerstvými daty (jen z něj smíme číst kurz) */
  private selectedFoe(): ShipState | null {
    const s = this.state
    const c = s?.contacts.player.find(x => x.shipId === this.selectedId)
    if (!s || !c || c.memory === true || c.idQuality < 1 || c.age >= 0.5 || c.mine) return null
    const foe = s.ships.find(x => x.id === c.shipId)
    if (!foe || foe.destroyed || foe.surrendered || foe.side !== 'enemy') return null
    return (SHIP_CLASSES[foe.classId]?.maxAccelG ?? 0) > 0 ? foe : null
  }

  /** kužel hrdla vybraného nepřítele a kdo komu křižuje T */
  private drawThroat(ctx: CanvasRenderingContext2D): void {
    const foe = this.selectedFoe()
    if (!foe) return
    const own = this.state!.ships.find(x => x.id === this.followId && x.side === 'player' && !x.destroyed)
    const who = own ? crossingState(own, foe) : null
    const stred = this.exPos(foe.pos, foe.vel)
    const p = this.worldToScreen(stred)
    if (p.m === 0) return
    const r = Math.max(46, Math.min(260, 2_500_000 / this.kmPerPx))
    ctx.save()
    const color = who === 'we' ? CLR.own : who === 'they' ? CLR.contactHostile : CLR.hyperlimit
    ctx.fillStyle = color
    ctx.strokeStyle = color
    const osy = osyPride(foe.heading, foe.pitch ?? 0)
    if (jeShora(this.pohled)) {
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.arc(p.x, p.y, r, -foe.heading - THROAT_HALF_ANGLE, -foe.heading + THROAT_HALF_ANGLE)
      ctx.closePath()
      ctx.globalAlpha = who === 'we' ? 0.22 : 0.1
      ctx.fill()
      ctx.globalAlpha = 0.7
      ctx.stroke()
    } else {
      this.kresliKuzel(ctx, stred, obvodKuzele(stred, osy, THROAT_HALF_ANGLE, r * this.kmPerPx), who === 'we' ? 0.2 : 0.09)
    }
    ctx.textAlign = 'center'
    // popisek uvnitř kužele, ať nepadá přes vlastní loď
    const n = this.worldToScreen(add(stred, scale(osy.osa, r * this.kmPerPx * 0.72)))
    if (jeShora(this.pohled)) ctx.fillText(t('manevry.throat'), n.x, n.y)
    else this.popisky.pridej({ id: 'hrdlo', x: n.x, y: n.y, r: 1, prednost: PREDNOST.klin }, { text: t('manevry.throat'), barva: color })
    if (who && own) {
      // nápis u vlastní lodi, ať je vidět i na telefonu
      const q = this.worldToScreen(this.exPos(own.pos, own.vel))
      ctx.globalAlpha = 1
      ctx.font = 'bold 13px Consolas, Menlo, monospace'
      if (jeShora(this.pohled)) ctx.fillText(t(`manevry.cross.${who}`), q.x, q.y + 46)
      else this.napisULodi('krizeni', q, t(`manevry.cross.${who}`), color)
    }
    ctx.restore()
  }

  /** mina (kosočtverec s trny) nebo prozrazený vrak (zlomený trup) */
  private drawObject(ctx: CanvasRenderingContext2D, p: Vec2, c: Contact, foe: ShipState | undefined): void {
    const mine = c.mine === true
    const color = mine ? CLR.contactHostile : CLR.surrendered
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 1.5
    ctx.beginPath()
    if (mine) {
      ctx.moveTo(0, -5); ctx.lineTo(5, 0); ctx.lineTo(0, 5); ctx.lineTo(-5, 0); ctx.closePath()
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(x * 3, y * 3); ctx.lineTo(x * 6, y * 6)
      }
    } else {
      ctx.moveTo(-10, -2); ctx.lineTo(-2, -4); ctx.lineTo(-4, 3); ctx.lineTo(-10, 2); ctx.closePath()
      ctx.moveTo(2, -1); ctx.lineTo(10, 1); ctx.lineTo(4, 5); ctx.closePath()
    }
    ctx.stroke()
    ctx.fillText(mine ? t('manevry.mine') : `${foe?.name ?? ''} · ${t('manevry.wreck')}`, 10, 14)
    ctx.restore()
  }

  /** tenká čára člen formace → leader */
  private drawFormationLink(ctx: CanvasRenderingContext2D, ship: ShipState): void {
    const s = this.state
    const f = ship.formation
    if (!s || !f) return
    const leader = s.ships.find(x => x.id === f.leaderId && !x.destroyed)
    if (!leader) return
    const p = this.worldToScreen(this.exPos(ship.pos, ship.vel))
    const l = this.worldToScreen(this.exPos(leader.pos, leader.vel))
    ctx.save()
    ctx.strokeStyle = CLR.ownDim
    ctx.globalAlpha = 0.35
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(l.x, l.y)
    ctx.stroke()
    ctx.restore()
  }

  // ---------- výška ----------

  /** jak daleko od středu lodi začíná popisek: loď přes celou mapu by ho jinak vystrčila ven */
  private volnoKolem(r: number): number {
    return Math.max(12, Math.min(r * 0.8, Math.min(this.kam.w, this.kam.h) * 0.2))
  }

  /** v náklonu: popisky do místa, které nezakrývají panely a ovládání */
  private kresliPopisky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (jeShora(this.pohled)) return
    const ted = performance.now()
    // rozměry panelů stačí číst občas, každé čtení stojí přepočet rozvržení
    if (!this.plochaPopisku || ted - this.plochaPopisku.v > 400) {
      const c = this.canvas.getBoundingClientRect()
      const obdelnik = (id: string): DOMRect | null => document.getElementById(id)?.getBoundingClientRect() ?? null
      const v = volnaPlocha(c, obdelnik)
      const prekazky = ['p3-pohled', 'p3-vyska', 'p3-tip', 'prevaha', 'mobile-hud', 'tab-tl', 'tab-tr'].flatMap((id): Prekazka[] => {
        const o = obdelnik(id)
        return o && o.width > 0 && o.height > 0 ? [{ x: o.left - c.left, y: o.top - c.top, w: o.width, h: o.height }] : []
      })
      this.plochaPopisku = { v: ted, prekazky, meze: { l: v.x + 2, t: v.y + 2, r: Math.min(w, v.x + v.w) - 2, b: Math.min(h, v.y + v.h) - 2 } }
    }
    this.popisky.kresli(ctx, this.plochaPopisku.meze, this.plochaPopisku.prekazky)
  }

  /** místa, kde už v tomhle snímku číslo výšky je */
  private popsano: Vec2[] = []

  /**
   * Číslo výšky u všeho, co není v rovině. Salvy a body trasy (`kratce`) ho
   * mají zkrácené a ustoupí: v hustém boji by se čísla slila v nečitelnou kaši.
   */
  private popisVysky(
    ctx: CanvasRenderingContext2D, bod: Vec2, x: number, y: number, barva: string, kratce = false,
  ): void {
    if (!mimoRovinu(bod)) return
    if (!jeShora(this.pohled)) {
      // v náklonu mají výšku lodě a kontakty ve svém popisku, sem chodí body trasy a drobnosti
      this.popisky.pridej({ id: `v${Math.round(bod.x)},${Math.round(bod.y)}`, x, y, r: 3, prednost: PREDNOST.trasa },
        { text: fmtVyska(zOf(bod), kratce), barva })
      return
    }
    if (kratce && this.popsano.some(p => Math.abs(p.x - x) < 46 && Math.abs(p.y - y) < 11)) return
    this.popsano.push({ x, y })
    ctx.save()
    ctx.fillStyle = barva
    ctx.fillText(fmtVyska(zOf(bod), kratce), x, y)
    ctx.restore()
  }

  /** svislice z bodu k rovině a její pata */
  private svislice(ctx: CanvasRenderingContext2D, bod: Vec2, barva: string, sila = 0.55): void {
    if (!mimoRovinu(bod)) return
    const pata = { x: bod.x, y: bod.y }
    const u = usecka(this.kam, bod, pata)
    if (!u) return
    ctx.save()
    ctx.strokeStyle = barva
    ctx.lineWidth = 1
    ctx.globalAlpha = sila
    ctx.beginPath()
    ctx.moveTo(u[0].x, u[0].y)
    ctx.lineTo(u[1].x, u[1].y)
    ctx.stroke()
    const p = this.worldToScreen(pata)
    if (p.m > 0) {
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, 6, Math.max(1.5, 6 * this.kam.kHraci[2]), 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  /** svislice všeho mimo rovinu; shora by neměly délku, tam stačí čísla */
  private drawSvislice(ctx: CanvasRenderingContext2D, s: SimState): void {
    for (const ship of s.ships) {
      if (ship.side !== 'player' || ship.destroyed || !ship.nav) continue
      const vybrana = ship.id === this.followId || this.selectedShipIds.includes(ship.id)
      const nav = ship.nav
      const cil = nav.kind === 'intercept' ? s.ships.find(x => x.id === nav.targetId && !x.destroyed) : undefined
      const body = nav.kind === 'course' ? [nav.dest, ...(nav.then ?? [])]
        : cil && nav.dz ? [add(this.exPos(cil.pos, cil.vel), { x: 0, y: 0, z: nav.dz })] : []
      for (const b of body) {
        const p = this.worldToScreen(b)
        if (p.m === 0) continue
        if (!jeShora(this.pohled)) this.svislice(ctx, b, CLR.navSel, vybrana ? 0.6 : 0.3)
        if (vybrana) this.popisVysky(ctx, b, p.x + (jeShora(this.pohled) ? 8 : 0), p.y - (jeShora(this.pohled) ? 4 : 0), CLR.navSel, true)
      }
    }
    if (jeShora(this.pohled)) return
    for (const ship of s.ships) {
      if (ship.destroyed) continue
      if (ship.side === 'player') this.svislice(ctx, this.exPos(ship.pos, ship.vel), CLR.own)
      else if (ship.side === 'neutral' && ship.doctrine === 'buoy') this.svislice(ctx, ship.pos, CLR.label, 0.35)
    }
    for (const c of s.contacts.player) {
      const foe = s.ships.find(x => x.id === c.shipId)
      if (foe?.side === 'neutral' && foe.doctrine === 'buoy') continue
      this.svislice(ctx, c.memory === true ? c.pos : this.exPos(c.pos, c.vel, c.age),
        c.idQuality === 0 ? CLR.contactUnknown : CLR.contactHostile, c.memory === true ? 0.25 : 0.55)
    }
    for (const a of s.pendingArrivals ?? []) this.svislice(ctx, a.ships[0].pos, CLR.hyperlimit, 0.4)
    // raketám stačí jedna svislice na salvu, z jejího středu
    const salvy = new Map<number, { bod: Vec2; n: number; nase: boolean }>()
    for (const m of s.missiles) {
      if (m.phase === 'dead') continue
      const g = salvy.get(m.salvoId) ?? { bod: { x: 0, y: 0 }, n: 0, nase: m.side === 'player' }
      g.bod = add(g.bod, this.exPos(m.pos, m.vel))
      g.n++
      salvy.set(m.salvoId, g)
    }
    for (const g of salvy.values()) {
      this.svislice(ctx, scale(g.bod, 1 / g.n), g.nase ? CLR.missileOwn : CLR.missileFoe, 0.35)
    }
  }

  /** promítnutý kužel: obrys, slabá výplň a hrana podstavy */
  private kresliKuzel(ctx: CanvasRenderingContext2D, vrchol: Vec2, podstava: readonly Vec2[], vypln: number): void {
    const o = [vrchol, ...podstava].map(b => this.worldToScreen(b))
    if (o.some(p => p.m === 0)) return
    ctx.save()
    ctx.beginPath()
    obal(o).forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y) })
    ctx.closePath()
    ctx.globalAlpha = vypln
    ctx.fill()
    ctx.globalAlpha = 0.5
    ctx.stroke()
    ctx.beginPath()
    this.cara(ctx, podstava, true)
    ctx.globalAlpha = 0.3
    ctx.stroke()
    ctx.restore()
  }

  /**
   * Klín jako střecha a podlaha: u vybraného nepřítele kužely, ze kterých se na
   * něj nedá střílet, u odvalené lodi naopak obnažený vršek a spodek. V čistě
   * rovinné bitvě shora se nekreslí nic, tam nerozhoduje.
   */
  private drawKlin(ctx: CanvasRenderingContext2D): void {
    const s = this.state!
    const shora = jeShora(this.pohled)
    const own = s.ships.find(x => x.id === this.followId && x.side === 'player' && !x.destroyed)
    const foe = this.selectedFoe()
    if (shora && !vyskaVeHre(s)) return
    const kuzely = (l: ShipState): void => {
      const obnazena = l.rolledTo !== null
      if (!l.wedgeOn || (l.wedgeSpinUp ?? 0) > 0) return
      const stred = this.exPos(l.pos, l.vel)
      const osy = osyPaluby(l.heading, l.pitch ?? 0, obnazena ? undefined : paluba(s, l))
      const delka = Math.max(70, Math.min(190, 1_300_000 / this.kmPerPx)) * this.kmPerPx
      ctx.save()
      ctx.strokeStyle = ctx.fillStyle = obnazena ? (l.side === 'player' ? '#ffb14a' : '#7fe0a0') : '#7fa8ff'
      ctx.textAlign = 'center'
      for (const strana of shora ? [1] : [1, -1]) {
        const podstava = obvodKuzele(stred, osy, ROOF_HALF_ANGLE, delka * strana)
        this.kresliKuzel(ctx, stred, podstava, 0.08)
        // popisek ven za okraj kužele, uvnitř bývá vlastní loď
        const n = this.worldToScreen(add(stred, scale(osy.osa, delka * strana * 0.8)))
        const ys = podstava.map(q => this.worldToScreen(q)).filter(q => q.m > 0).map(q => q.y)
        if (n.m === 0 || ys.length === 0) continue
        const klic = obnazena ? (strana > 0 ? 'vrsek' : 'spodek') : 'kryje'
        const text = t(`plot3d.klin.${shora ? `${klic}Shora` : klic}`)
        if (shora) ctx.fillText(text, n.x, Math.max(...ys) + 13)
        else {
          const nahore = n.y < this.worldToScreen(stred).y
          this.popisky.pridej({
            id: `klin${l.id}${strana}`, x: n.x, y: nahore ? Math.min(...ys) - 8 : Math.max(...ys) + 8, r: 1, prednost: PREDNOST.klin,
          }, { text, barva: String(ctx.fillStyle) })
        }
      }
      ctx.restore()
    }
    if (foe) kuzely(foe)
    if (own && own.rolledTo !== null) kuzely(own)
    const kdo = foe && own ? doKlinu(s, own, foe) : null
    if (!kdo && foe && own && !shora) {
      const k = kleste(s, own, foe)
      const q = this.worldToScreen(this.exPos(own.pos, own.vel))
      if (k && q.m > 0) this.napisULodi('kleste', q, t(`plot3d.kleste.${k}`), k === 'my' ? '#7fe0a0' : '#ffb14a')
    }
    if (!kdo || !foe || !own) return
    // čára palby narazí do klínu; nápis u vlastní lodi, ať je vidět i na telefonu
    const q = this.worldToScreen(this.exPos(own.pos, own.vel))
    if (q.m === 0) return
    ctx.save()
    ctx.strokeStyle = ctx.fillStyle = '#7fa8ff'
    ctx.globalAlpha = 0.7
    ctx.setLineDash([3, 5])
    ctx.beginPath()
    this.cara(ctx, [this.exPos(own.pos, own.vel), this.exPos(foe.pos, foe.vel)])
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.textAlign = 'center'
    ctx.font = 'bold 13px Consolas, Menlo, monospace'
    if (shora) ctx.fillText(t(`plot3d.doKlinu.${kdo}`), q.x, q.y + 62)
    else this.napisULodi('doKlinu', q, t(`plot3d.doKlinu.${kdo}`), '#9dbcff')
    ctx.restore()
  }

  /** tučný nápis u vlastní lodi */
  private napisULodi(id: string, q: Prumet, text: string, barva: string): void {
    this.popisky.pridej({ id, x: q.x, y: q.y, r: 26, prednost: PREDNOST.napis, pismo: 13, tucne: true }, { text, barva })
  }

  /** živý náhled bodu kurzu: svislice, výška a čára od lodi (nebo od posledního bodu trasy) */
  private drawNahledKurzu(ctx: CanvasRenderingContext2D, s: SimState): void {
    if (!this.kurz) return
    const z = this.vyskaKurzu
    const own = s.ships.find(x => x.id === this.followId && !x.destroyed)
    if (!own) return
    const kde = this.exPos(own.pos, own.vel)
    const bod = this.kurzTah ? vec3(this.kurzTah.bod.x, this.kurzTah.bod.y, this.kurzTah.z)
      : this.mys && (!jeShora(this.pohled) || z !== 0) ? naRovinu(this.kam, this.mys.x, this.mys.y, z) : null
    ctx.save()
    ctx.strokeStyle = ctx.fillStyle = CLR.navSel
    if (bod) {
      const p = this.worldToScreen(bod)
      if (p.m > 0) {
        this.svislice(ctx, bod, CLR.navSel, 0.9)
        ctx.setLineDash([4, 4])
        ctx.globalAlpha = 0.7
        ctx.beginPath()
        this.cara(ctx, [kde, bod])
        ctx.stroke()
        ctx.setLineDash([])
        ctx.globalAlpha = 1
        ctx.beginPath()
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
        ctx.stroke()
        ctx.font = 'bold 13px Consolas, Menlo, monospace'
        // při tažení dotykem je pod bodem prst: číslo patří nad něj
        ctx.fillText(mimoRovinu(bod) ? fmtVyska(zOf(bod)) : t('plot3d.vRovine'), p.x + 12, p.y - 14)
        if (this.kurzTah && !this.kurzTah.zadano) {
          ctx.font = '10px Consolas, Menlo, monospace'
          ctx.fillText(t('plot3d.tahni'), p.x + 12, p.y + 2)
        }
      }
    } else if (this.kurz.z !== null && !jeShora(this.pohled)) {
      // posuvník bez kurzoru (telefon): hladina, do které půjde další klepnutí
      const nad = vec3(kde.x, kde.y, z)
      ctx.globalAlpha = 0.8
      ctx.setLineDash([3, 4])
      ctx.beginPath()
      this.cara(ctx, [kde, nad])
      ctx.stroke()
      ctx.beginPath()
      this.kruh(ctx, nad, 70 * this.kmPerPx)
      ctx.stroke()
    }
    ctx.restore()
  }

  /** lodě zblízka: připraví seznam a nechá vrstvu modelů nakreslit, co má hotové */
  private drawModely(ctx: CanvasRenderingContext2D, s: SimState): void {
    this.modely.clear()
    if (this.pohled.naklon === 0 || this.renderMode !== 'hw') return
    const w = this.kam.w, h = this.kam.h, velikost = this.hullScale(this.zoomLod())
    if (velikost < MODEL_OD) return
    const lode: LodNaPlose[] = []
    const pridej = (l: Omit<LodNaPlose, 'x' | 'y' | 'delka' | 'hloubka' | 'model'>, kde: Vec2, trida: string): void => {
      const model = MODELY[trida], hull = SHIP_CLASSES[trida]?.hullCode
      const p = this.worldToScreen(kde)
      if (!model || !hull || p.m === 0) return
      const delka = 2 * polodelka(hull) * velikost * this.pomer(p)
      if (p.x < -delka || p.x > w + delka || p.y < -delka || p.y > h + delka) return
      lode.push({ ...l, model, delka, x: p.x, y: p.y, hloubka: p.m })
    }
    for (const l of s.ships) {
      if (l.side !== 'player' || l.destroyed) continue
      pridej({
        id: l.id, zar: 'avalon', heading: l.heading, pitch: l.pitch ?? 0, odval: l.rolledTo,
        klin: l.wedgeOn && !l.surrendered,
      }, this.exPos(l.pos, l.vel), l.classId)
    }
    for (const c of s.contacts.player) {
      const l = s.ships.find(x => x.id === c.shipId)
      if (!l || c.memory === true || c.mine || !SHIP_CLASSES[c.classGuess] || c.echo === 'revealed') continue
      if (l.side === 'neutral' && l.doctrine === 'buoy') continue
      // polohu přídě prozradí jen čerstvá data, jinak zbývá směr letu
      const cerstve = c.idQuality >= 1 && c.age < 0.5
      pridej({
        id: c.shipId, zar: jmenoKontaktu(s, c) !== null || c.idQuality === 0 ? 'civil' : zarStrany('enemy'),
        heading: cerstve ? l.heading : Math.atan2(c.vel.y, c.vel.x), pitch: cerstve ? l.pitch ?? 0 : pitchOf(c.vel),
        odval: cerstve ? l.rolledTo : null, klin: cerstve ? l.wedgeOn && !l.surrendered : true,
      }, this.exPos(c.pos, c.vel, c.age), tridaKontaktu(s, c))
    }
    if (lode.length === 0) return
    // nejvíc lodí naráz: největší na obrazovce, ostatní zůstanou značkami
    lode.sort((a, b) => b.delka - a.delka)
    const vrstva = this.vrstvaModelu()
    // pod celoobrazovkovým záběrem není mapa vidět
    if (!vrstva || document.querySelector('#bojkamera.on')) return
    this.modely = vrstva.kresli(this.kam, lode.slice(0, jeTelefon() ? 6 : 14))
    if (this.modely.size > 0) ctx.drawImage(vrstva.platno, 0, 0, w, h)
  }

  /** vrstva modelů, pokud ji zařízení zvládne; three.js se stáhne až tady */
  private vrstvaModelu(): VrstvaLodi | null {
    if (this.vrstva === 'stahuji') return null
    if (this.vrstva) return this.vrstva.nejde ? null : this.vrstva
    this.vrstva = 'stahuji'
    if (maGrafiku()) {
      import('./plot3d/vrstva').then(m => {
        this.vrstva = new m.VrstvaLodi(jeTelefon(), import.meta.env.BASE_URL, maGrafiku.vynutit())
      }).catch(() => { /* bez modelů: zůstanou značky */ })
    }
    return null
  }

  /** krok mřížky: 1/2/5 × 10^n tak, aby dílek vyšel aspoň na `km` */
  private static krok(km: number): number {
    const pow = Math.pow(10, Math.floor(Math.log10(km)))
    for (const m of [1, 2, 5, 10]) if (m * pow >= km) return m * pow
    return pow * 10
  }

  private drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!jeShora(this.pohled)) { this.drawRovina(ctx, w, h); return }
    const step = TacticalPlot.krok(120 * this.kmPerPx)
    const c = this.camCenter()
    const x0 = c.x - (w / 2) * this.kmPerPx
    const x1 = c.x + (w / 2) * this.kmPerPx
    const y0 = c.y - (h / 2) * this.kmPerPx
    const y1 = c.y + (h / 2) * this.kmPerPx

    ctx.strokeStyle = CLR.grid
    ctx.fillStyle = CLR.gridLabel
    ctx.lineWidth = 1
    for (let wx = Math.ceil(x0 / step) * step; wx <= x1; wx += step) {
      const sx = w / 2 + (wx - c.x) / this.kmPerPx
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx, h)
      ctx.stroke()
      ctx.fillText(fmtDist(wx), sx + 3, h - 6)
    }
    for (let wy = Math.ceil(y0 / step) * step; wy <= y1; wy += step) {
      const sy = h / 2 - (wy - c.y) / this.kmPerPx
      ctx.beginPath()
      ctx.moveTo(0, sy)
      ctx.lineTo(w, sy)
      ctx.stroke()
      ctx.fillText(fmtDist(wy), 4, sy - 3)
    }
    // popisek měřítka pod topbarem (y=64) — v y=14 ho překrýval topbar,
    // na mobilu (vyšší tlačítka) úplně
    ctx.fillText(tf('plot.scale', { a: fmtDist(step), b: fmtDist(this.kmPerPx) }), 4, 64)
  }

  /** rovina soustavy v náklonu: mřížka kolem místa, kam se dívá kamera, k okraji mizí */
  private drawRovina(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const stred = naRovinu(this.kam, w / 2, h / 2)
    const m = this.worldToScreen(stred).m
    const step = TacticalPlot.krok(95 * (m > 0 ? 1 / m : this.kmPerPx))
    const N = 11, R = N * step
    const sx = Math.round(stred.x / step), sy = Math.round(stred.y / step)
    ctx.save()
    ctx.lineWidth = 1
    ctx.fillStyle = '#1d6b4a'
    ctx.globalAlpha = 0.05
    this.plocha(ctx, Array.from({ length: 40 }, (_, i) => {
      const u = i / 40 * Math.PI * 2
      return { x: stred.x + Math.cos(u) * R * 0.7, y: stred.y + Math.sin(u) * R * 0.7 }
    }))
    // úseky podle vzdálenosti od středu ve třech stupních sytosti; osy soustavy výrazněji
    const cesty: [Path2D, number, string][] = [
      [new Path2D(), 0.36, '#3f8f63'], [new Path2D(), 0.21, '#3f8f63'], [new Path2D(), 0.1, '#3f8f63'],
      [new Path2D(), 0.5, '#5fb98a'],
    ]
    const usek = (a: Vec2, b: Vec2, osa: boolean): void => {
      const d = Math.hypot((a.x + b.x) / 2 - stred.x, (a.y + b.y) / 2 - stred.y) / R
      if (d > 1) return
      const u = usecka(this.kam, a, b)
      if (!u) return
      const c = cesty[osa && d < 0.8 ? 3 : d < 0.4 ? 0 : d < 0.7 ? 1 : 2][0]
      c.moveTo(u[0].x, u[0].y)
      c.lineTo(u[1].x, u[1].y)
    }
    for (let i = -N; i <= N; i++) {
      const x = (sx + i) * step, y = (sy + i) * step
      for (let j = -N; j < N; j++) {
        usek({ x, y: (sy + j) * step }, { x, y: (sy + j + 1) * step }, sx + i === 0)
        usek({ x: (sx + j) * step, y }, { x: (sx + j + 1) * step, y }, sy + i === 0)
      }
    }
    for (const [c, sila, barva] of cesty) {
      ctx.globalAlpha = sila
      ctx.strokeStyle = barva
      ctx.stroke(c)
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = CLR.gridLabel
    ctx.fillText(tf('plot.scale', { a: fmtDist(step), b: fmtDist(this.kmPerPx) }), 4, 64)
    ctx.restore()
  }

  /** čárkovaná jantarová hyperlimitní čára/kružnice s popiskem */
  private drawHyperlimit(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const hl = this.hyperlimit
    if (!hl) return
    ctx.save()
    ctx.setLineDash([8, 8])
    ctx.strokeStyle = CLR.hyperlimit
    ctx.fillStyle = CLR.hyperlimit
    ctx.globalAlpha = 0.7
    ctx.lineWidth = 1.5
    if (!jeShora(this.pohled)) {
      const c = this.camCenter()
      const dal = 9 * h * this.kmPerPx
      ctx.beginPath()
      if (hl.kind === 'lineX') this.cara(ctx, [{ x: hl.x, y: c.y - dal }, { x: hl.x, y: c.y + dal }])
      else this.kruh(ctx, hl.center, hl.radius)
      ctx.stroke()
      // popisek k nejbližšímu místu čáry
      const u = hl.kind === 'circle' ? Math.atan2(c.y - hl.center.y, c.x - hl.center.x) : 0
      const n = this.worldToScreen(hl.kind === 'lineX' ? { x: hl.x, y: c.y }
        : { x: hl.center.x + Math.cos(u) * hl.radius, y: hl.center.y + Math.sin(u) * hl.radius })
      if (n.m > 0) {
        this.popisky.pridej({ id: 'limit', x: n.x, y: n.y, r: 2, prednost: PREDNOST.teleso }, { text: 'HYPERLIMIT', barva: CLR.hyperlimit })
      }
    } else if (hl.kind === 'lineX') {
      const sx = this.worldToScreen({ x: hl.x, y: 0 }).x
      if (sx > -50 && sx < w + 50) {
        ctx.beginPath()
        ctx.moveTo(sx, 0)
        ctx.lineTo(sx, h)
        ctx.stroke()
        ctx.fillText('HYPERLIMIT', sx + 6, 28)
      }
    } else {
      const c = this.worldToScreen(hl.center)
      const rPx = hl.radius / this.kmPerPx
      // kružnice může být obří — kreslíme jen když je aspoň část vidět
      const dCenter = Math.hypot(c.x - w / 2, c.y - h / 2)
      if (rPx > 4 && dCenter - rPx < Math.hypot(w, h)) {
        ctx.beginPath()
        ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2)
        ctx.stroke()
        // popisek na průsečíku kružnice se směrem ke středu obrazovky
        const ang = Math.atan2(h / 2 - c.y, w / 2 - c.x)
        ctx.fillText('HYPERLIMIT', c.x + Math.cos(ang) * rPx + 6, c.y + Math.sin(ang) * rPx - 6)
      }
    }
    ctx.restore()
  }

  /** navigační kurz vlastní/spojenecké lodi: tečkovaná čára k cíli + waypoint */
  private drawNavPlan(ctx: CanvasRenderingContext2D, ship: ShipState): void {
    const s = this.state
    const nav = ship.nav
    if (!s || !nav) return
    let destWorld: Vec2 | null = null
    if (nav.kind === 'course') {
      destWorld = nav.dest
    } else {
      const target = s.ships.find(x => x.id === nav.targetId && !x.destroyed)
      if (target) destWorld = this.exPos(target.pos, target.vel)
    }
    if (!destWorld) return
    // nálet shora/zdola míří na bod nad (pod) cílem
    if (nav.kind === 'intercept' && nav.dz) destWorld = vec3(destWorld.x, destWorld.y, zOf(destWorld) + nav.dz)
    const odkud = this.exPos(ship.pos, ship.vel)
    const d = this.worldToScreen(destWorld)
    const selected = ship.id === this.selectedId || ship.id === this.followId
    // vícebodová trasa: waypointy za aktuálním cílem (course.then)
    const then = nav.kind === 'course' && nav.then ? nav.then : []
    const rest = then.map(w => this.worldToScreen(w))
    ctx.save()
    ctx.strokeStyle = selected ? CLR.navSel : CLR.nav
    ctx.fillStyle = selected ? CLR.navSel : CLR.nav
    ctx.globalAlpha = selected ? 0.9 : 0.55
    ctx.setLineDash([1, 5])
    ctx.beginPath()
    this.cara(ctx, [odkud, destWorld, ...then])
    ctx.stroke()
    // symbol waypointu: malý kosočtverec (course) / kroužek (intercept)
    ctx.setLineDash([])
    const diamond = (q: Vec2): void => {
      ctx.beginPath()
      ctx.moveTo(q.x, q.y - 4); ctx.lineTo(q.x + 4, q.y); ctx.lineTo(q.x, q.y + 4); ctx.lineTo(q.x - 4, q.y)
      ctx.closePath()
      ctx.stroke()
    }
    if (nav.kind === 'course') {
      diamond(d)
      for (const w of rest) diamond(w)
    } else {
      ctx.beginPath()
      ctx.arc(d.x, d.y, 4, 0, Math.PI * 2)
      ctx.stroke()
    }

    // PREDIKOVANÁ TRAJEKTORIE (jen vybraná loď): skutečná křivka manévru
    // stejnou fyzikou jako sim — otáčení, akcelerace, setrvačnost. Vyšší
    // rychlost ⇒ viditelně širší oblouk. Značka každou minutu letu.
    if (selected) {
      const path = predictPath(s, ship, 1200, 4)
      ctx.globalAlpha = 0.55
      ctx.beginPath()
      this.cara(ctx, [odkud, ...path])
      ctx.stroke()
      if (!jeShora(this.pohled) && path.some(mimoRovinu)) {
        // stín dráhy na rovině: teprve z něj je vidět, kudy a jak vysoko loď poletí
        ctx.globalAlpha = 0.22
        ctx.beginPath()
        this.cara(ctx, path.map(({ x, y }) => ({ x, y })))
        ctx.stroke()
        ctx.globalAlpha = 0.55
      }
      for (let i = 14; i < path.length; i += 15) { // 15 × 4 s = 60 s
        const q = this.worldToScreen(path[i])
        ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3)
      }
    }
    ctx.restore()
  }

  private drawRangeRings(ctx: CanvasRenderingContext2D): void {
    const s = this.state
    if (!s) return
    // kružnice kolem vybrané vlastní lodi (jinak sledované)
    let ship = s.ships.find(x => x.id === this.selectedId && x.side === 'player' && !x.destroyed)
    if (!ship) ship = s.ships.find(x => x.id === this.followId && !x.destroyed)
    if (!ship) return
    const stred = this.exPos(ship.pos, ship.vel)
    const sensorRange = SHIP_CLASSES[ship.classId]?.activeSensorRange ?? 0
    const en = getLang() === 'en'
    const rings: { r: number; label: string; color?: string }[] = [
      { r: MISSILE_ENVELOPE_LO, label: en ? 'missiles LO ~7.3M km' : 'rakety LO ~7,3M km' },
      { r: MISSILE_ENVELOPE_HI, label: en ? 'missiles HI ~1.6M km' : 'rakety HI ~1,6M km' },
      { r: CM_INTERCEPT_RANGE, label: en ? 'CM 2.5M km' : 'CM 2,5M km' },
      { r: ENERGY_MAX_RANGE, label: en ? 'energy 500k km' : 'energie 500k km' },
    ]
    // dosah aktivních senzorů (plná identifikace) — čárkovaně, vlastní barva
    if (sensorRange > 0) {
      rings.push({
        r: sensorRange,
        label: `${en ? 'sensors' : 'senzory'} ${(sensorRange / 1e6).toFixed(0)} M km`,
        color: CLR.sensorRing,
      })
    }
    ctx.save()
    ctx.setLineDash([4, 6])
    for (const ring of rings) {
      const rPx = ring.r / this.kmPerPx
      if (rPx < 12 || rPx > 6000) continue
      ctx.strokeStyle = ring.color ?? CLR.ring
      ctx.fillStyle = ring.color ?? CLR.ringLabel
      ctx.beginPath()
      this.kruh(ctx, stred, ring.r)
      ctx.stroke()
      // popisek vpravo nahoře na kruhu, ať je mapa natočená jakkoli
      const u = Math.PI / 4 + this.pohled.yaw
      const n = this.worldToScreen(vec3(stred.x + Math.cos(u) * ring.r, stred.y + Math.sin(u) * ring.r, zOf(stred)))
      if (jeShora(this.pohled)) ctx.fillText(ring.label, n.x + 4, n.y - 4)
      else if (n.m > 0) {
        this.popisky.pridej({ id: `kruh${ring.r}`, x: n.x, y: n.y, r: 1, prednost: PREDNOST.kruh },
          { text: ring.label, barva: ring.color ? '#5fa7ba' : '#6da572' })
      }
    }
    ctx.restore()
  }

  /** fosforová stopa (fáze C): dohasínající čára ZA lodí proti vektoru */
  private drawTrail(ctx: CanvasRenderingContext2D, p: Vec2, vel: Vec2, color: string): void {
    const v = Math.hypot(vel.x, vel.y)
    if (v < 1) return
    const px = Math.min(80, (v * 25) / this.kmPerPx)
    if (px < 6) return
    const nx = vel.x / v
    const ny = vel.y / v
    ctx.save()
    const g = ctx.createLinearGradient(p.x, p.y, p.x - nx * px, p.y + ny * px)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    ctx.strokeStyle = g
    ctx.globalAlpha = 0.28
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x - nx * px, p.y + ny * px)
    ctx.stroke()
    ctx.restore()
  }

  private drawVelVector(ctx: CanvasRenderingContext2D, p: Vec2, vel: Vec2, color: string): void {
    const v = Math.hypot(vel.x, vel.y)
    if (v < 0.5) return
    // délka úměrná |vel| (dráha za 120 s ve světovém měřítku), s rozumným stropem
    const px = Math.min(160, Math.max(8, (v * 120) / this.kmPerPx))
    const nx = vel.x / v
    const ny = vel.y / v
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x + nx * px, p.y - ny * px)
    ctx.stroke()
  }

  private drawHullIcon(ctx: CanvasRenderingContext2D, hullCode: string): void {
    // detailní vektorové siluety per třída (fáze A) — viz fx.ts
    shipSilhouette(ctx, hullCode)
  }

  /** klín: jas oblouků roste s tahem, nad 100 % červená (nouzový výkon) */
  private drawWedge(ctx: CanvasRenderingContext2D, throttle = 0.8): void {
    ctx.save()
    ctx.strokeStyle = throttle > 1 ? '#ff8a75' : CLR.wedge
    ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, throttle)
    ctx.beginPath()
    ctx.arc(0, -6, 10, -2.5, -0.64)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 6, 10, 0.64, 2.5)
    ctx.stroke()
    ctx.restore()
  }

  /** pohonná záře za zádí — délka dle tahu, mihotání render časem */
  private drawDrive(ctx: CanvasRenderingContext2D, ship: ShipState, stern: number): void {
    if (!ship.wedgeOn || ship.throttle <= 0) return
    const flick = 1 + 0.18 * Math.sin(performance.now() / 47 + ship.id * 1.7)
    const L = (4 + ship.throttle * 8) * flick
    ctx.save()
    ctx.strokeStyle = ship.throttle > 1 ? '#ff8a75' : '#d8b34f'
    ctx.globalAlpha = 0.75
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(stern, -1.5); ctx.lineTo(stern - L, 0); ctx.lineTo(stern, 1.5)
    ctx.stroke()
    ctx.restore()
  }

  /** navigační bóje/maják: šedý kosočtverec s křížkem a popiskem — vždy viditelná */
  private drawBuoy(ctx: CanvasRenderingContext2D, ship: ShipState): void {
    const p = this.worldToScreen(ship.pos)
    if (p.m === 0) return
    const teleso = !jeShora(this.pohled)
    if (teleso) {
      const velka = ship.classId === 'planet' && this.renderMode === 'hw'
      this.popisky.pridej({ id: `s${ship.id}`, x: p.x, y: p.y, r: velka ? PLANET_R : 9, prednost: PREDNOST.teleso },
        { text: jmenoLode(ship.name) + (mimoRovinu(ship.pos) ? ` ${fmtVyska(zOf(ship.pos), true)}` : ''), barva: '#86c48b' })
    } else this.popisVysky(ctx, ship.pos, p.x + (ship.classId === 'planet' ? PLANET_R + 4 : 8), p.y - 9, CLR.label)
    // planeta: gradientní kotouč s terminátorem a prstencem atmosféry.
    // V HW režimu velké těleso kreslí drawCelestials na světové pozici —
    // tady zůstane jen popisek + pickable (bez malého kotouče).
    if (ship.classId === 'planet' && this.renderMode === 'hw') {
      ctx.fillStyle = CLR.label
      if (!teleso) ctx.fillText(jmenoLode(ship.name), p.x + PLANET_R + 4, p.y + 3)
      // hitbox pokrývá celé vykreslené těleso (drawCelestials, poloměr PLANET_R)
      this.pickables.push({ id: ship.id, x: p.x, y: p.y, r: PLANET_R })
      return
    }
    if (ship.classId === 'planet') {
      const R = 13
      ctx.save()
      const g = ctx.createRadialGradient(p.x - R * 0.4, p.y - R * 0.4, R * 0.15, p.x, p.y, R)
      g.addColorStop(0, '#2d7a54')
      g.addColorStop(0.65, '#123a2a')
      g.addColorStop(1, '#081a10')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, R, 0, Math.PI * 2)
      ctx.fill()
      // terminátor: ztmavená odvrácená strana
      ctx.globalAlpha = 0.45
      ctx.fillStyle = '#02060a'
      ctx.beginPath()
      ctx.arc(p.x, p.y, R, -Math.PI * 0.42, Math.PI * 0.58)
      ctx.arc(p.x + R * 0.5, p.y + R * 0.18, R * 0.95, Math.PI * 0.58, -Math.PI * 0.42, true)
      ctx.fill()
      // prstenec atmosféry
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = '#58e06a'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(p.x, p.y, R + 2.5, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = CLR.label
      if (!teleso) ctx.fillText(jmenoLode(ship.name), p.x + R + 6, p.y + 3)
      ctx.restore()
      // hitbox i výběrový kroužek dle SKUTEČNÉ velikosti kotouče (CIC ~13 px),
      // ne dle HW poloměru PLANET_R — jinak by kroužek trčel kolem drobné planety
      this.pickables.push({ id: ship.id, x: p.x, y: p.y, r: R + 3 })
      return
    }
    // sonda/maják: drobný pulzující bod (kosmetický objekt mapy)
    if (ship.classId === 'probe') {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(performance.now() / 600 + ship.id))
      ctx.save()
      ctx.globalAlpha = pulse
      ctx.fillStyle = CLR.sensorRing
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 0.35
      ctx.strokeStyle = CLR.sensorRing
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5 + pulse * 3, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 0.55
      ctx.fillStyle = CLR.label
      if (!teleso) ctx.fillText(jmenoLode(ship.name), p.x + 8, p.y + 3)
      ctx.restore()
      this.pickables.push({ id: ship.id, x: p.x, y: p.y })
      return
    }
    const r = 5
    ctx.strokeStyle = CLR.surrendered
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(p.x, p.y - r)
    ctx.lineTo(p.x + r, p.y)
    ctx.lineTo(p.x, p.y + r)
    ctx.lineTo(p.x - r, p.y)
    ctx.closePath()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(p.x - r - 3, p.y)
    ctx.lineTo(p.x + r + 3, p.y)
    ctx.moveTo(p.x, p.y - r - 3)
    ctx.lineTo(p.x, p.y + r + 3)
    ctx.stroke()
    ctx.fillStyle = CLR.label
    if (!teleso) ctx.fillText(jmenoLode(ship.name), p.x + r + 5, p.y + 3)
    this.pickables.push({ id: ship.id, x: p.x, y: p.y })
  }

  private drawOwnShip(ctx: CanvasRenderingContext2D, ship: ShipState): void {
    const kde = this.exPos(ship.pos, ship.vel)
    const p = this.worldToScreen(kde)
    if (p.m === 0) return
    const hull = SHIP_CLASSES[ship.classId]?.hullCode ?? 'DD'
    const pomer = this.pomer(p)
    const r = this.hullPickR(hull, pomer)
    this.pickables.push({ id: ship.id, x: p.x, y: p.y, r })

    // predikce dráhy: extrapolace 10 min, tečkovaně
    ctx.save()
    ctx.strokeStyle = CLR.path
    ctx.setLineDash([2, 6])
    ctx.beginPath()
    this.cara(ctx, [kde, this.exPos(ship.pos, ship.vel, 600)])
    ctx.stroke()
    ctx.restore()

    const model = this.modely.has(ship.id)
    const naPlose = smerObrazu(this.kam, ship.vel)
    if (!model) this.drawTrail(ctx, p, naPlose, CLR.ownDim)
    this.drawVelVector(ctx, p, naPlose, CLR.ownDim)

    const hw = this.renderMode === 'hw'
    const now = performance.now()
    // poškození: pod 50 % trupu silueta bliká, pod 25 % jiskří
    const hullPct = (SHIP_CLASSES[ship.classId]?.hullPoints ?? 1) > 0
      ? Math.max(0, ship.hull / (SHIP_CLASSES[ship.classId]?.hullPoints ?? 1))
      : 1
    const primary = ship.id === this.followId
    const selected = primary || this.selectedShipIds.includes(ship.id)
    // výběr (HW): měkký přesvitový prstenec kolem lodi (screen souřadnice)
    if (hw && selected && !model) {
      const gr = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, primary ? 22 : 18)
      gr.addColorStop(0, 'transparent')
      gr.addColorStop(0.7, 'transparent')
      gr.addColorStop(1, primary ? '#eaffea' : '#8fe08a')
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = primary ? 0.5 : 0.32
      ctx.fillStyle = gr
      ctx.beginPath()
      ctx.arc(p.x, p.y, primary ? 22 : 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    ctx.save()
    ctx.translate(p.x, p.y)
    this.polozNaPlatno(ctx, ship.heading, ship.pitch ?? 0) // svět y nahoru → obrazovka y dolů
    if (hullPct < 0.5) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.abs(Math.sin(now / 130 + ship.id))
    }
    if (model) {
      // trup, klín i světla nakreslila vrstva modelů; tady jen vlečka pohonu
      if (ship.wedgeOn && ship.throttle > 0) {
        const sc = this.hullScale(this.zoomLod()) * pomer
        ctx.scale(sc, sc)
        enginePlume(ctx, -polodelka(hull) * 0.96, ship.throttle, now, ship.id, '#eaffff', '#3fb0d8')
      }
    } else if (hw) {
      const pal = ship.surrendered ? HULL_PAL.surrendered
        : ship.rolledTo != null ? HULL_PAL.rolled : HULL_PAL.own
      const lod = this.zoomLod()
      ctx.save()
      const sc = this.hullScale(lod) * pomer
      ctx.scale(sc, sc)
      hullShadow(ctx, hull, ship.heading)
      // pohon z kiltu (záď trupu), ať vlečka nepřekrývá siluetu
      if (ship.wedgeOn && ship.throttle > 0) {
        const stern = (HULL_GEOM[hull] ?? HULL_GEOM.DEFAULT).stern
        enginePlume(ctx, stern, ship.throttle, now, ship.id, '#eaffff', '#3fb0d8')
      }
      if (!lodNaMape(ctx, ship.classId, hull, ship.heading, pal, sc)) shipBody(ctx, hull, ship.heading, pal, lod)
      if (hullPct >= 0.5) hullLights(ctx, hull, pal, now, ship.id)
      ctx.restore()
    } else {
      ctx.lineWidth = 1.5
      ctx.strokeStyle = ship.rolledTo != null ? CLR.rolled : CLR.own
      this.drawHullIcon(ctx, hull)
    }
    if (hullPct < 0.25) {
      // jiskřící trhliny — deterministicky z render času a id lodi
      const ph = Math.floor(now / 180) + ship.id * 13
      ctx.strokeStyle = '#ffd27a'
      ctx.lineWidth = 0.8
      for (let i = 0; i < 2; i++) {
        const a = ((ph * 37 + i * 71) % 100) / 100 * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3)
        ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    // vybrané lodě (CIC): dvojitý obrys (primární — followId — silněji)
    if (!hw && selected) {
      ctx.save()
      ctx.scale(primary ? 1.6 : 1.45, primary ? 1.6 : 1.45)
      ctx.lineWidth = primary ? 1 : 0.7
      ctx.globalAlpha = primary ? 0.8 : 0.55
      ctx.strokeStyle = ship.rolledTo != null ? CLR.rolled : CLR.own
      this.drawHullIcon(ctx, hull)
      ctx.restore()
    }
    if (!hw) this.drawDrive(ctx, ship, hull === 'DN' || hull === 'BC' ? -13 : -8)
    if (ship.wedgeOn && !model) this.drawWedge(ctx, ship.throttle)
    ctx.restore()

    ctx.fillStyle = CLR.label
    const jmeno = ship.name + (ship.activeSensors ? (getLang() === 'en' ? ' [ACT]' : ' [AKT]') : '')
    const naklon = !jeShora(this.pohled)
    if (naklon) {
      this.popisky.pridej({
        id: `s${ship.id}`, x: p.x, y: p.y, r: this.volnoKolem(r),
        prednost: primary ? PREDNOST.lod : ship.id === this.selectedId ? PREDNOST.cil : PREDNOST.vlastni,
      }, { text: jmeno, barva: primary ? '#cfeecf' : '#86c48b' },
      ...(mimoRovinu(kde) ? [{ text: fmtVyska(zOf(kde)), barva: CLR.navSel }] : []))
    } else {
      ctx.fillText(jmeno, p.x + 12, p.y - 10)
      this.popisVysky(ctx, kde, p.x + 12, p.y - 22, CLR.navSel)
    }
    const note = (ship.wedgeSpinUp ?? 0) > 0
      ? tf('manevry.wedgeIn', { s: Math.ceil(ship.wedgeSpinUp!) })
      : this.state?.cover && inField(this.state.cover, ship.pos) ? t('manevry.hidden') : null
    if (note && naklon) {
      this.popisky.pridej({ id: `s${ship.id}`, x: p.x, y: p.y, r: 0, prednost: 0 }, { text: note, barva: CLR.own })
    } else if (note) {
      // pod trupem, vedle jména by ho překryla silueta lodi
      ctx.save()
      ctx.textAlign = 'center'
      ctx.fillStyle = CLR.own
      ctx.fillText(note, p.x, p.y + 30)
      ctx.restore()
    }
  }

  private drawContact(ctx: CanvasRenderingContext2D, c: Contact): void {
    // entita kontaktu (kapitulace, telegraf záměru, filtr zakreslených těles)
    const foe = this.state?.ships.find(s => s.id === c.shipId)
    // ZAKRESLENO V MAPÁCH: neutrální statické objekty (planety, sondy, bóje,
    // civilní stanice) kreslí drawBuoy jako tělesa/majáky včetně pickable.
    // Kontaktní lodní glyf by je překreslil na „loď" — PLT/PRB nemají trupovou
    // geometrii a padaly na DEFAULT vřeteno (planeta vypadala jako loď).
    if (foe?.side === 'neutral' && foe.doctrine === 'buoy') return
    // paměťový pin: kreslí se na POSLEDNÍ ZNÁMÉ pozici (bez extrapolace,
    // ta by ducha odnesla přes půl mapy), ztlumeně; statický objekt bez
    // kružnice nejistoty — stanice ani planeta nikam neodletí
    const memory = c.memory === true
    // odhad polohy: poslední známá pozice + vel · (stáří dat + čas od snapshotu)
    const est = memory ? c.pos : this.exPos(c.pos, c.vel, c.age)
    const p = this.worldToScreen(est)
    if (p.m === 0) return
    // mina a prozrazený vrak mají vlastní značku
    if (c.mine || (c.echo === 'revealed' && foe?.side === 'neutral')) {
      this.pickables.push({ id: c.shipId, x: p.x, y: p.y })
      this.drawObject(ctx, p, c, foe)
      this.popisVysky(ctx, est, p.x + 10, p.y - 10, CLR.label)
      return
    }
    if (memory) ctx.save()
    if (memory) ctx.globalAlpha = 0.45
    const guessHullPick = SHIP_CLASSES[c.classGuess]?.hullCode
    const pomer = this.pomer(p)
    const pr = this.hullPickR(guessHullPick, pomer)
    this.pickables.push({ id: c.shipId, x: p.x, y: p.y, r: pr })
    const px = p.x + 10
    const surrendered = foe?.surrendered === true
    const color = surrendered
      ? CLR.surrendered
      : c.idQuality === 0 ? CLR.contactUnknown : CLR.contactHostile

    // kroužek nejistoty ~ age · |vel| (statický paměťový objekt ho nemá)
    if (c.staticObject !== true) {
      const rKm = c.age * Math.hypot(c.vel.x, c.vel.y)
      const rPx = Math.min(500, Math.max(6, rKm / this.kmPerPx))
      const model = this.modely.has(c.shipId)
      ctx.save()
      ctx.strokeStyle = color
      ctx.globalAlpha = memory ? 0.3 : 0.45
      ctx.setLineDash([2, 4])
      ctx.beginPath()
      this.kruh(ctx, est, rPx * this.kmPerPx)
      if (!model) ctx.stroke()
      ctx.restore()
    }

    const model = this.modely.has(c.shipId)
    const naPlose = smerObrazu(this.kam, c.vel)
    if (!memory && !model) this.drawTrail(ctx, p, naPlose, color)
    this.drawVelVector(ctx, p, naPlose, color)

    // značka: klasifikovaný kontakt = silueta odhadnuté třídy (menší),
    // neznámý = otevřený kosočtverec; natočení po směru letu
    const ang = Math.hypot(c.vel.x, c.vel.y) > 0.5 ? Math.atan2(c.vel.y, c.vel.x) : 0
    // silueta, jakmile je třída známa (plná identifikace NEBO revealClass)
    const guessHull = SHIP_CLASSES[c.classGuess]?.hullCode
    const hw = this.renderMode === 'hw'
    ctx.save()
    ctx.translate(p.x, p.y)
    if (guessHull || jeShora(this.pohled)) this.polozNaPlatno(ctx, ang, pitchOf(c.vel))
    ctx.lineWidth = 1.5
    ctx.strokeStyle = color
    if (model) {
      // trup nakreslila vrstva modelů
    } else if (guessHull && hw) {
      // objemový nepřátelský/neznámý trup, nasvícený a s pohonem
      const pal = surrendered ? HULL_PAL.surrendered
        : c.idQuality === 0 ? HULL_PAL.unknown : HULL_PAL.hostile
      const lod = this.zoomLod()
      const sc = this.hullScale(lod) * pomer
      ctx.scale(sc, sc)
      if (!memory) {
        hullShadow(ctx, guessHull, ang)
        if (Math.hypot(c.vel.x, c.vel.y) > 0.5 && !surrendered) {
          const stern = (HULL_GEOM[guessHull] ?? HULL_GEOM.DEFAULT).stern
          enginePlume(ctx, stern, 0.7, performance.now(), c.shipId, '#ffe6d8', '#c85a3a')
        }
      }
      if (!lodNaMape(ctx, tridaKontaktu(this.state!, c), guessHull, ang, pal, sc)) shipBody(ctx, guessHull, ang, pal, lod)
    } else if (guessHull) {
      ctx.scale(0.85, 0.85)
      shipSilhouette(ctx, guessHull)
    } else {
      if (hw) {
        // neznámý kontakt: kosočtverec s jemným přesvitem
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 9)
        gr.addColorStop(0, color)
        gr.addColorStop(1, 'transparent')
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = 0.35
        ctx.fillStyle = gr
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      }
      ctx.beginPath()
      ctx.moveTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); ctx.lineTo(0, -6)
      ctx.closePath()
      ctx.stroke()
    }
    ctx.restore()

    const cls = jmenoKontaktu(this.state!, c) ?? guessHull ?? (c.idQuality === 0 || c.classGuess === 'neznámá' ? '???' : c.classGuess)
    if (!jeShora(this.pohled)) {
      this.popisKontaktu(c, foe, p, est, pr, cls, color)
      if (memory) ctx.restore()
      return
    }
    // CÍL MISE: pojmenuj objektivní kontakt jménem z briefingu i před klasifikací
    // senzory (hráč vidí „tohle je Cygnus"); třída/detaily zůstávají skryté níže.
    if (foe?.objective === true && !surrendered) {
      ctx.save()
      ctx.fillStyle = '#ffd24a'
      ctx.fillText(`◎ ${foe.name}`, px, p.y + 2)
      ctx.restore()
    }

    this.popisVysky(ctx, est, px, p.y - 10, color)
    ctx.fillStyle = color
    if (surrendered) {
      // vlajka kapitulace nad značkou
      ctx.fillText('▽', p.x - 4, p.y - 10)
      ctx.fillText(`${cls} · ${t('contact.surrendered')}`, px, p.y + 14)
    } else if (memory) {
      // paměťový pin: poslední známé zakreslení (statika trvale, lodě stárnou)
      ctx.fillText(
        c.staticObject === true
          ? `${cls} · ${t('plot.charted')}`
          : `${cls} · ${tf('plot.memory', { s: Math.round(c.age) })}`,
        px, p.y + 14)
    } else {
      ctx.fillText(`${cls} · ${Math.round(c.age)} s`, px, p.y + 14)
      // TELEGRAF ZÁMĚRU (D2): u sledovaného nepřítele čti jeho postoj, ať je
      // protikrok „zasloužený". Jen dobrý track (idQuality ≥ 1) a AKTUÁLNÍ
      // data (c.age ≈ 0) — u zpožděného EM kontaktu bychom četli živý stav
      // dřív, než by světlorychlostní senzorové zpoždění dovolilo (respekt
      // k senzorovému modelu).
      if (foe && foe.side !== 'player' && c.idQuality >= 1 && c.age < 0.5) {
        const tg = telegraph(foe)
        if (tg) {
          ctx.save()
          ctx.fillStyle = tg.warn ? '#ffb14a' : CLR.ringLabel
          ctx.fillText(tg.text, px, p.y + 24)
          ctx.restore()
        }
      }
    }
    // poznámky pod značkou: povaha velitele (po identifikaci), stín, zastavení
    const notes: string[] = []
    if (foe?.personality && foe.side === 'enemy' && !surrendered && c.idQuality >= 1) {
      notes.push(t(`manevry.velitel.${foe.personality}`))
    }
    if (c.cover) notes.push(t('manevry.shaded'))
    if (this.state?.flags[`halted:${c.shipId}`]) notes.push(t('manevry.halted'))
    notes.forEach((n, i) => ctx.fillText(n, px, p.y + 34 + i * 10))
    if (memory) ctx.restore()
  }

  /** popisek kontaktu v náklonu: nejdůležitější řádek první, u cíle všechno */
  private popisKontaktu(
    c: Contact, foe: ShipState | undefined, p: Prumet, kde: Vec2, r: number, cls: string, color: string,
  ): void {
    const vybrany = c.shipId === this.selectedId
    const vzdal = foe?.surrendered === true
    const radky: { text: string; barva: string }[] = []
    if (foe?.objective === true && !vzdal) radky.push({ text: `◎ ${foe.name}`, barva: '#ffd24a' })
    const stav = vzdal ? `▽ ${t('contact.surrendered')}`
      : c.memory !== true ? `${Math.round(c.age)} s`
        : c.staticObject === true ? t('plot.charted') : tf('plot.memory', { s: Math.round(c.age) })
    radky.push({ text: `${cls} · ${stav}`, barva: color })
    if (mimoRovinu(kde)) radky.push({ text: fmtVyska(zOf(kde)), barva: color })
    if (foe && !vzdal && c.memory !== true) {
      // jen dobrý a čerstvý track, viz telegraf záměru níž
      const tg = foe.side !== 'player' && c.idQuality >= 1 && c.age < 0.5 ? telegraph(foe) : null
      if (tg && (tg.warn || vybrany)) radky.push({ text: tg.text, barva: tg.warn ? '#ffb14a' : CLR.ringLabel })
      if (vybrany && foe.personality && foe.side === 'enemy' && c.idQuality >= 1) {
        radky.push({ text: t(`manevry.velitel.${foe.personality}`), barva: color })
      }
    }
    if (c.cover) radky.push({ text: t('manevry.shaded'), barva: color })
    if (this.state?.flags[`halted:${c.shipId}`]) radky.push({ text: t('manevry.halted'), barva: color })
    this.popisky.pridej({
      id: `s${c.shipId}`, x: p.x, y: p.y, r: this.volnoKolem(r), prednost: vybrany ? PREDNOST.cil : PREDNOST.kontakt,
    }, ...radky)
  }

  /** nejbližší salva, která letí na nás: jediná cizí, u které je výška k něčemu */
  private nejblizsiPrichozi(groups: ReadonlyMap<number, MissileState[]>): number | null {
    const own = this.state?.ships.find(x => x.id === this.followId)
    let kdo: number | null = null, nej = Infinity
    if (!own) return null
    for (const [id, ms] of groups) {
      if (ms.length < 2 || ms[0].side === 'player') continue
      const d = dist(ms[0].pos, own.pos)
      if (d < nej) { nej = d; kdo = id }
    }
    return kdo
  }

  /**
   * Značky salv: společné halo + počet střel + čelní šipka. Velikost haly,
   * jas a velikost čísla rostou s počtem raket — z plotu je hned vidět, jak
   * silná vlna to je (3 rakety vs 30). Barva dle strany (naše zelené, cizí
   * rudé). Kreslí se POD jednotlivými raketami, ať čísla nezakrývají hlavice.
   */
  private drawSalvoMarkers(ctx: CanvasRenderingContext2D, missiles: MissileState[]): void {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    // seskup živé střely dle salvoId
    const groups = new Map<number, MissileState[]>()
    for (const m of missiles) {
      if (m.phase === 'dead') continue
      let g = groups.get(m.salvoId)
      if (!g) { g = []; groups.set(m.salvoId, g) }
      g.push(m)
    }
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const prichozi = this.nejblizsiPrichozi(groups)
    for (const [salvoId, ms] of groups) {
      const n = ms.length
      if (n < 2) continue
      // centroid + směr (screen) + rozptyl
      let cx = 0, cy = 0, vel: Vec2 = { x: 0, y: 0 }, stred: Vec2 = { x: 0, y: 0 }
      const pts: Vec2[] = []
      for (const m of ms) {
        const e = this.exPos(m.pos, m.vel)
        const p = this.worldToScreen(e)
        if (p.m === 0) continue
        pts.push(p); cx += p.x; cy += p.y
        vel = add(vel, m.vel)   // svět; převod na screen níž
        stred = add(stred, e)
      }
      if (pts.length < n) continue // zčásti za kamerou
      cx /= n; cy /= n
      if (cx < -100 || cx > w + 100 || cy < -100 || cy > h + 100) continue
      let spread = 0
      for (const p of pts) { const d = Math.hypot(p.x - cx, p.y - cy); if (d > spread) spread = d }
      // směr letu v obrazovce (svět y nahoru → screen y dolů)
      const smer = smerObrazu(this.kam, vel)
      const svx = smer.x, svy = -smer.y
      const vlen = Math.hypot(svx, svy) || 1
      const nx = svx / vlen, ny = svy / vlen
      // čelo vlny: nejpřednější střela ve směru letu
      let lead = pts[0], lproj = -Infinity
      for (const p of pts) {
        const proj = (p.x - cx) * nx + (p.y - cy) * ny
        if (proj > lproj) { lproj = proj; lead = p }
      }
      const own = ms[0].side === 'player'
      const col = own ? CLR.missileOwn : CLR.missileFoe
      const sel = this.selectedSalvoId != null && salvoId === this.selectedSalvoId
      // halo: velikost dle rozptylu i počtu, jas dle počtu
      const haloR = Math.max(spread * 0.95 + 6, 10 + 5 * Math.sqrt(n))
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR)
      g.addColorStop(0, col)
      g.addColorStop(0.5, col)
      g.addColorStop(1, 'transparent')
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = Math.min(0.5, 0.14 + n * 0.012) * (sel ? 1.5 : 1)
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(cx, cy, haloR, 0, Math.PI * 2); ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1

      // čelní šipka vlny (na nejpřednější střele, míří po vektoru)
      const ax = lead.x + nx * 6, ay = lead.y + ny * 6
      ctx.strokeStyle = col
      ctx.globalAlpha = 0.9
      ctx.lineWidth = sel ? 2 : 1.3
      ctx.beginPath()
      ctx.moveTo(ax - ny * 5, ay + nx * 5)
      ctx.lineTo(ax + nx * 7, ay + ny * 7)
      ctx.lineTo(ax + ny * 5, ay - nx * 5)
      ctx.stroke()

      // počet střel: číslo za čelem vlny, velikost roste s počtem
      const fs = 10 + Math.min(11, Math.round(Math.sqrt(n) * 2.4))
      const lx = lead.x + nx * (fs * 0.7 + 8)
      const ly = lead.y + ny * (fs * 0.7 + 8)
      const vyska = (sel || salvoId === prichozi) && mimoRovinu(scale(stred, 1 / n)) ? scale(stred, 1 / n) : null
      if (!jeShora(this.pohled)) {
        this.popisky.pridej({
          id: `m${salvoId}`, x: lead.x, y: lead.y, r: 4, pismo: fs, tucne: true,
          prednost: sel || salvoId === prichozi ? PREDNOST.nejblizsiSalva : PREDNOST.salva,
        }, { text: `${n}${vyska ? ` ${fmtVyska(zOf(vyska), true)}` : ''}`, barva: sel ? CLR.sel : col })
        continue
      }
      ctx.font = `bold ${fs}px Consolas, Menlo, monospace`
      ctx.lineWidth = 3
      ctx.strokeStyle = '#02060a'
      ctx.strokeText(`${n}`, lx, ly)
      ctx.fillStyle = sel ? CLR.sel : col
      ctx.fillText(`${n}`, lx, ly)
      ctx.font = '10px Consolas, Menlo, monospace'
      if (vyska) this.popisVysky(ctx, vyska, lx, ly + fs * 0.5 + 8, col, true)
    }
    ctx.restore()
    ctx.textAlign = 'start'
    ctx.textBaseline = 'alphabetic'
  }

  private drawMissile(ctx: CanvasRenderingContext2D, m: MissileState): void {
    if (m.phase === 'dead') return
    const own = m.side === 'player'
    const ex = this.exPos(m.pos, m.vel)
    const p = this.worldToScreen(ex)
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (p.x < -60 || p.x > w + 60 || p.y < -60 || p.y > h + 60) return
    // vlastní rakety lze klikem vybrat (výběr celé salvy)
    if (own) this.pickables.push({ id: m.id, x: p.x, y: p.y })
    const color = own ? CLR.missileOwn : CLR.missileFoe
    // stopa: 6 s zpět po vektoru — boost jasná, balistika dohasíná
    const boost = m.phase === 'boost'
    const tail = this.worldToScreen(add(ex, scale(m.vel, -6)))
    if (tail.m === 0) return
    ctx.save()
    ctx.globalAlpha = boost ? 0.6 : 0.3
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(tail.x, tail.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    // plamen pohonu (jen boost): mihotavý klínek za hlavicí
    if (boost) {
      const dx = p.x - tail.x
      const dy = p.y - tail.y
      const dl = Math.hypot(dx, dy) || 1
      const fl = (4 + 2 * Math.sin(performance.now() / 40 + m.id)) / dl
      if (this.renderMode === 'hw') {
        // aditivní přesvit: hlavice svítí a plamen se sčítá s pozadím
        ctx.globalCompositeOperation = 'lighter'
        const gl = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 4)
        gl.addColorStop(0, own ? '#d9ffd0' : '#ffcf9a')
        gl.addColorStop(1, 'transparent')
        ctx.globalAlpha = 0.8
        ctx.fillStyle = gl
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = own ? '#d9ffd0' : '#ffb37a'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - dx * fl, p.y - dy * fl)
      ctx.stroke()
    }
    ctx.restore()
    ctx.globalAlpha = boost ? 1 : 0.7
    ctx.fillStyle = color
    // zvýraznění vybrané salvy: větší bod + kroužek
    if (own && this.selectedSalvoId != null && m.salvoId === this.selectedSalvoId) {
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4)
      ctx.strokeStyle = CLR.sel
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3)
    }
    ctx.globalAlpha = 1
  }

  private drawSelectionMarker(ctx: CanvasRenderingContext2D): void {
    if (this.selectedId == null) return
    const p = this.pickables.find(x => x.id === this.selectedId)
    if (!p) return
    const isBody = this.state?.ships.find(s => s.id === this.selectedId)?.classId === 'planet'
    ctx.strokeStyle = CLR.sel
    ctx.lineWidth = 1
    if (isBody) {
      // nebeské těleso: soustředný kroužek se čtyřmi ryskami (ne lodní závorky)
      const r = (p.r ?? PLANET_R) + 6
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        ctx.moveTo(p.x + dx * r, p.y + dy * r)
        ctx.lineTo(p.x + dx * (r + 6), p.y + dy * (r + 6))
      }
      ctx.stroke()
      return
    }
    const r = jeShora(this.pohled) ? 12 : Math.max(12, (p.r ?? 0) * 0.8)
    ctx.beginPath()
    // rohové závorky (lodě/kontakty)
    ctx.moveTo(p.x - r, p.y - r + 5); ctx.lineTo(p.x - r, p.y - r); ctx.lineTo(p.x - r + 5, p.y - r)
    ctx.moveTo(p.x + r - 5, p.y - r); ctx.lineTo(p.x + r, p.y - r); ctx.lineTo(p.x + r, p.y - r + 5)
    ctx.moveTo(p.x + r, p.y + r - 5); ctx.lineTo(p.x + r, p.y + r); ctx.lineTo(p.x + r - 5, p.y + r)
    ctx.moveTo(p.x - r + 5, p.y + r); ctx.lineTo(p.x - r, p.y + r); ctx.lineTo(p.x - r, p.y + r - 5)
    ctx.stroke()
  }
}
