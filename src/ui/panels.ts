/**
 * Celoobrazovkový HUD: čtyři průhledné vrstvy nad plotem
 * (#hud-tl vlastní loď + statistika, #hud-tr kontakty/cíl/mise,
 * #hud-bottom vodorovná lišta rozkazů, #hud-br komunikace + log)
 * a horní lišta v #topbar. Prosté DOM (innerHTML), přerender ze
 * snapshotu (HUD throttlovaný na ~7 Hz). Akce tlačítek se chytají
 * na pointerdown delegací na #plot-container (přežije přerender).
 * Panely jsou sbalitelné (▾/▸ v hlavičce, stav v localStorage);
 * detail třídy lodi (lore + parametry) se rozklikává v paměti UI.
 */
import { popisKontaktu, tridaKontaktu } from './kontakt'
import { MISSILES, SHIP_CLASSES } from '../data/defs'
import { shipClassLore, shipClassName } from '../data/shipsEn'
import {
  CONTROL_RANGE, ENERGY_COOLDOWN, ENERGY_DECISIVE_RANGE,
  ENERGY_MAX_RANGE, G, REPAIR_CAP_LIGHT, ROLL_TIME, SURRENDER_COOLDOWN, TUBE_COOLDOWN,
} from '../sim/constants'
import { effectiveTubes, sidewallPowerFactor } from '../sim/damage'
import { holdRows } from '../sim/mechaniky'
import { L, setSimLang } from '../sim/lang'
import { estimatePenetration } from '../sim/estimate'
import { moraleFor, surrenderChance, weaponsOut } from '../sim/surrender'
import { autoDriveMode, fireSolution, poweredEnvelope } from '../sim/weapons'
import { crewLogText } from './posadka/podpis'
import { cilPlanu, jdePlan, nabizetPlany, PLANY, type Plan } from './plany'
import { controllableShips, fleetShips, isControllable, rosterVisible } from './roster'
import type { Contact, ShipClassDef, ShipState, SimEvent, SimState, Subsystems, Vec2 } from '../sim/types'
import type { AudioManager } from './audio'
import {
  dobaNaletu, doKlinu, fmtVyska, jdeDoRoviny, kleste, mimoRovinu, nabizetVysku, naletKm, pohybCile, prevyseni, V_ROVINE, vyskaVeHre, ZNAK_VYSKY,
  type RozkazVysky,
} from './plot3d/vyska'
import { add, dist, scale, zOf } from '../sim/vec'
import { type CombatStats } from './combatStats'
import { fmtDec, fmtNum, getLang, t, tf } from './i18n'
import { CHARACTERS, signature } from '../data/characters'
import { objectiveText } from '../data/briefings'
import { MISSION_TEXT_EN } from '../data/missionTextEn'

/** stav UI vrstvy předávaný z controlleru (src/ui/input.ts) */
export interface UiState {
  ownShipId: number | null
  /** hromadný výběr vlastních lodí (vždy obsahuje ownShipId, první) */
  selectedShipIds: number[]
  targetId: number | null
  courseMode: boolean
  compression: number
  slowdownText: string | null
  /** vybraná vlastní salva na plotu (id salvy) */
  selectedSalvoId: number | null
  /** další odpaly jako autonomní salvy (fire-and-forget) */
  autonomousMode: boolean
  /** další salvy s eskortní rušičkou (+rušička: 1 raketa se obětuje, PDLC ×0.75) */
  escortJammerMode: boolean
  /** běžící bojový plán flotily */
  plan?: Plan | null
  /** auto-zpomalování času u důležitých událostí (toggle ⚠ v topbaru) */
  autoSlowEnabled: boolean
  /** režim hromadného výběru (mobil — tap = toggle, tažení = box výběr) */
  selectMode: boolean
  /** aktuální bojová statistika (z controllerova trackeru) k zobrazení */
  report: CombatStats
}

export type PanelAction =
  | { kind: 'compression'; factor: number }
  | { kind: 'select'; id: number }
  | { kind: 'order'; act: string; shift?: boolean }

/**
 * Rozhraní HUD vrstvy: controller přes něj krmí prezentaci snapshoty a eventy,
 * aniž by znal konkrétní implementaci. Desktop/tablet = Panels; mobil (body.phone)
 * = budoucí MobileHud. Bojová statistika žije v controlleru (CombatStatsTracker),
 * ne tady — HUD ji dostává ve snapshotu (UiState.report).
 */
export interface HudView {
  addEvents(events: SimEvent[]): void
  update(state: SimState, ui: UiState, force?: boolean): void
}

const COMP_BTNS: { f: number; label: string }[] = [
  { f: 0, label: '⏸' },
  { f: 1, label: '1×' },
  { f: 10, label: '10×' },
  { f: 100, label: '100×' },
  { f: 1000, label: '1000×' },
  { f: 10000, label: '10000×' },
]

// label = i18n klíč (překlad se řeší za běhu přes t(), aby šel přepnout jazyk)
const SUBSYS: { key: keyof Subsystems; label: string }[] = [
  { key: 'impellerFwd', label: 'subsys.impellerFwd' },
  { key: 'impellerAft', label: 'subsys.impellerAft' },
  { key: 'sidewallPort', label: 'subsys.sidewallPort' },
  { key: 'sidewallStbd', label: 'subsys.sidewallStbd' },
  { key: 'tubesPort', label: 'subsys.tubesPort' },
  { key: 'tubesStbd', label: 'subsys.tubesStbd' },
  { key: 'energyPort', label: 'subsys.energyPort' },
  { key: 'energyStbd', label: 'subsys.energyStbd' },
  { key: 'pdlc', label: 'subsys.pdlc' },
  { key: 'cm', label: 'subsys.cm' },
  { key: 'sensors', label: 'subsys.sensors' },
  { key: 'ecm', label: 'subsys.ecm' },
]

/** české názvy rolí + iniciály fallbacku (soubory avatarů dle docs/ART_PROMPTS.md) */
/** ilustrace tříd lodí (public/img/<hodnota>.png) — klíč je classId nebo hullCode */
export const SHIP_IMAGES: Record<string, string> = {
  'dd-vichr': 'ship-dd', 'cl-sokol': 'ship-cl', 'ca-bastion': 'ship-ca',
  'merch-freighter': 'ship-merch', 'merch-runner': 'ship-runner',
  'merch-qship': 'ship-qship', 'disp-courier': 'ship-courier',
  'bc-praporec': 'ship-bc',
  'dd-cadiz': 'ship-imperial-dd', 'cl-sevilla': 'ship-imperial-cl',
  'ca-burgos': 'ship-imperial-ca', 'bc-aragon': 'ship-imperial-bc',
  'dn-vladar': 'ship-dn', 'dn-ural': 'ship-dn-imperial',
  'station-zeta': 'ship-station',
  'cl-korzar': 'ship-pirate-cl', 'dd-korzar': 'ship-pirate-dd',
  'planet': 'planet',
  DD: 'ship-dd', CL: 'ship-cl', CA: 'ship-ca', BC: 'ship-bc',
  DN: 'ship-dn', STN: 'ship-station', PLT: 'planet',
  MERCH: 'ship-merch', DB: 'ship-courier',
}

// name = i18n klíč (překlad za běhu); initials = krátký kód (beze změny)
/** `img`: jiný soubor portrétu než id mluvčího; null = portrét zatím není */
const SPEAKERS: Record<string, { name: string; initials: string; img?: string | null }> = {
  'captain': { name: 'speaker.captain', initials: 'KPT' },
  'xo': { name: 'speaker.xo', initials: 'XO' },
  'engineer': { name: 'speaker.engineer', initials: 'INŽ' },
  'tactical': { name: 'speaker.tactical', initials: 'TAK', img: 'reyes' },
  'comms': { name: 'speaker.comms', initials: 'SPO', img: 'okafor' },
  'enemy-captain': { name: 'speaker.enemy', initials: 'NPŘ' },
  'rival': { name: 'speaker.rival', initials: 'ARR', img: 'enemy-captain' },
  'lindqvist': { name: 'speaker.lindqvist', initials: 'LIN', img: null },
  'admiral': { name: 'speaker.admiral', initials: 'ADM', img: null },
  'claymore': { name: 'speaker.claymore', initials: 'KNS', img: null },
  'merchant': { name: 'speaker.merchant', initials: 'OBCH', img: null },
  'soames': { name: 'speaker.soames', initials: 'SOA', img: null },
  'morag': { name: 'speaker.morag', initials: 'KNS', img: null },
  'queipo': { name: 'speaker.queipo', initials: 'QUE', img: null },
  'ortizova': { name: 'speaker.ortizova', initials: 'ORT', img: null },
  'skipper': { name: 'speaker.skipper', initials: 'CYG', img: null },
  'pirate': { name: 'speaker.pirate', initials: 'PIR' },
  'station': { name: 'speaker.station', initials: 'STN' },
  'governor': { name: 'speaker.governor', initials: 'GUV' },
}

// ---------- formátovací pomocníci (sdílené i pro main.ts) ----------

export const esc = (s: string): string =>
  s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch] as string))

export const fmtTime = (t: number): string => {
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = Math.floor(t % 60)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${h}:${p(m)}:${p(s)}`
}

export const fmtKm = (km: number): string => {
  const a = Math.abs(km)
  if (a >= 1e6) return fmtDec(km / 1e6, 2) + ' M km'
  if (a >= 1e4) return Math.round(km / 1e3) + ' ' + t('unit.kkm')
  return Math.round(km) + ' km'
}

const pctClass = (v: number): string => (v >= 0.995 ? 'ok' : v >= 0.5 ? 'amber' : 'bad')

/** odhad aktuální polohy kontaktu (extrapolace o stáří dat) */
export const contactEstPos = (c: Contact): Vec2 => add(c.pos, scale(c.vel, c.age))

/** kontakty na živé nepřátele, kteří se nevzdali (k nim má smysl odvalit klín) */
export const hostileContacts = (state: SimState): Contact[] =>
  state.contacts.player.filter(c => {
    const s = state.ships.find(x => x.id === c.shipId)
    return s?.side === 'enemy' && !s.destroyed && !s.surrendered
  })

/** avatar mluvčího: obrázek img/<speaker>.png, při chybě načtení iniciály */
export const avatarHtml = (speaker: string): string => {
  const sp: { initials: string; img?: string | null } = SPEAKERS[speaker] ?? { initials: '??' }
  if (sp.img === null) return `<span class="comm-ava noimg"><i>${esc(sp.initials)}</i></span>`
  return `<span class="comm-ava">`
    + `<img src="img/${esc(sp.img ?? speaker)}.png" alt="" onerror="this.parentElement.classList.add('noimg')">`
    + `<i>${esc(sp.initials)}</i></span>`
}

/** podpis mluvčího: stálá postava jménem i rolí, ostatní rolí (fallback: id) */
const speakerName = (id: string): string => {
  const sp = SPEAKERS[id]
  return sp ? signature(id, t(sp.name), getLang() === 'en') : id
}

// ---------- panely ----------

/** klíče štítků doktrín palby eskadry (roster, panel lodi) → t() za běhu */
const FIRE_MODE_LABELS: Record<string, string> = {
  auto: 'firemode.auto', nearest: 'firemode.nearest', biggest: 'firemode.biggest', spread: 'firemode.spread',
}

/**
 * Plný / krátký popisek tlačítka: telefonní CSS ukazuje krátký (.lbl-sm),
 * ať se celé bojové menu vejde na obrazovku bez scrollování.
 */
const lbl = (full: string, short: string): string =>
  `<span class="lbl-lg">${full}</span><span class="lbl-sm">${short}</span>`

/** cause → i18n klíč (překlad přes t() za běhu) */
const LOSS_LABELS: Record<string, string> = {
  cm: 'loss.cm', pdlc: 'loss.pdlc', wedge: 'loss.wedge', ecm: 'loss.ecm',
  decoy: 'loss.decoy', link: 'loss.link', dud: 'loss.dud',
  expired: 'loss.expired', lost: 'loss.lost',
}

/** „counter-missiles 4 · PDLC 2 · …" z mapy příčin (stabilní pořadí dle LOSS_LABELS) */
const lossBreakdown = (loss: Record<string, number>): string =>
  Object.keys(LOSS_LABELS)
    .filter(k => loss[k])
    .map(k => `${t(LOSS_LABELS[k])} ${loss[k]}`)
    .join(' · ')

/** rozpracovaný souhrn osudu jedné naší salvy (kompletace → řádek do logu) */
interface SalvoTally { launched: number; resolved: number; hits: number; loss: Record<string, number> }

/** nejkratší doba, po kterou je toast vidět, než ho vytlačí další (ms) */
const TOAST_MIN_MS = 3000
/** doba na přečtení podle délky hlášky, nejvýš 5,5 s, ať fronta nestojí */
const dobaCteni = (el: HTMLElement): number =>
  Math.min(5500, Math.max(TOAST_MIN_MS, 1500 + 35 * (el.textContent?.length ?? 0)))

/** localStorage klíč sbalených panelů ({klíč panelu: true}) */
const FOLDS_KEY = 'wob-hud-folds'

/** při velení bojovými plány jsou podrobnosti sbalené, ať je vidět na mapu; co si hráč rozbalí, zůstane */
const PODROBNOSTI: ReadonlySet<string> = new Set(['own', 'stats', 'target', 'log'])

const loadFolds = (): Record<string, boolean> => {
  try {
    const raw = localStorage.getItem(FOLDS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
  } catch { return {} }
}

export class Panels implements HudView {
  private log: { t: number; text: string; warn: boolean }[] = []
  private commLog: { t: number; speaker: string; text: string }[] = []
  private lastSidebarAt = 0
  /** flagy z posledního snapshotu (kdo z posádky je zraněný) */
  private flags: Record<string, boolean> = {}
  private toasts: HTMLElement | null = null
  /** přerenderovávaná část topbaru (audio ovládání se renderuje jen jednou) */
  private tbMain: HTMLElement
  /** HUD kontejnery (absolute vrstvy nad plotem) */
  private hudTl: HTMLElement
  private hudTr: HTMLElement
  private hudBottom: HTMLElement
  private hudBr: HTMLElement
  /** sbalené panely (per panel, persistentní) */
  private folds: Record<string, boolean> = loadFolds()
  /** velí se plány: podrobnosti jsou bez zásahu hráče sbalené */
  private jenMapa = false
  private jeSbaleny(key: string): boolean { return this.folds[key] ?? (this.jenMapa && PODROBNOSTI.has(key)) }
  /** režim nápovědy (ⓘ v topbaru): klepnutí ukazuje tooltipy místo akcí */
  private infoMode = false
  /** rozbalené detaily třídy lodi ('own' / 'tgt') — jen v paměti UI */
  private classDetailOpen = new Set<string>()
  /** poslední snapshot pro okamžitý přerender po sbalení/rozbalení */
  private lastState: SimState | null = null
  private lastUi: UiState | null = null

  constructor(
    root: HTMLElement,
    topbar: HTMLElement,
    private onAction: (a: PanelAction) => void,
    audio?: AudioManager,
  ) {
    this.hudTl = root.querySelector('#hud-tl') as HTMLElement
    this.hudTr = root.querySelector('#hud-tr') as HTMLElement
    this.hudBottom = root.querySelector('#hud-bottom') as HTMLElement
    this.hudBr = root.querySelector('#hud-br') as HTMLElement
    // dynamická část topbaru (čas, komprese) — přepisuje se každý snapshot;
    // audio ovládání je samostatný sourozenec, ať slidery nepřijdou o drag
    this.tbMain = document.createElement('span')
    this.tbMain.className = 'tb-main'
    topbar.appendChild(this.tbMain)
    if (audio) topbar.appendChild(this.buildAudioBar(audio))
    // delegace na pointerdown: elementy se při přerenderu mění, kontejner ne;
    // root = #plot-container pokrývá HUD vrstvy i topbar (canvas nemá data-*)
    const handler = (e: Event): void => {
      const t = e.target as Element | null
      // režim nápovědy (ⓘ, dotyk): klepnutí UKÁŽE tooltip místo akce —
      // title atributy na dotyku jinak nejsou dostupné
      if (this.infoMode && !t?.closest?.('.tb-audio')) {
        const tt = t?.closest?.('[title]')
        const txt = tt?.getAttribute('title')
        if (txt) this.showToast(`<b>ⓘ</b> ${esc(txt)}`, 'toast-comm', 9000)
        return
      }
      const el = t?.closest?.('[data-comp],[data-sel],[data-act],[data-fold],[data-clsdetail]')
      if (!el) return
      const fold = el.getAttribute('data-fold')
      if (fold != null) { this.toggleFold(fold); return }
      const cls = el.getAttribute('data-clsdetail')
      if (cls != null) { this.toggleClassDetail(cls); return }
      const comp = el.getAttribute('data-comp')
      if (comp != null) { this.onAction({ kind: 'compression', factor: Number(comp) }); return }
      const sel = el.getAttribute('data-sel')
      if (sel != null) { this.onAction({ kind: 'select', id: Number(sel) }); return }
      const act = el.getAttribute('data-act')
      if (act != null) {
        // Shift-klik v rosteru = přidání/odebrání z hromadného výběru
        const shift = (e as PointerEvent).shiftKey === true
        this.onAction({ kind: 'order', act, shift })
      }
    }
    root.addEventListener('pointerdown', handler)

    // kontejner na toasty u plotu (poslední hail + vlastní zásahy)
    this.toasts = document.createElement('div')
    this.toasts.id = 'toasts'
    root.appendChild(this.toasts)
  }

  /** sbalení/rozbalení panelu (▾/▸ v hlavičce) + persist + přerender */
  private toggleFold(key: string): void {
    this.folds[key] = !this.jeSbaleny(key)
    try { localStorage.setItem(FOLDS_KEY, JSON.stringify(this.folds)) } catch { /* noop */ }
    this.rerender()
  }

  private toggleClassDetail(key: string): void {
    if (this.classDetailOpen.has(key)) this.classDetailOpen.delete(key)
    else this.classDetailOpen.add(key)
    this.rerender()
  }

  /** okamžitý přerender HUD z posledního snapshotu (po UI toggle) */
  private rerender(): void {
    if (!this.lastState || !this.lastUi) return
    this.lastSidebarAt = performance.now()
    this.renderHud(this.lastState, this.lastUi)
  }

  /** obal panelu se sbalitelnou hlavičkou (stav per panel v localStorage) */
  private panel(key: string, title: string, body: string, titleAttr = ''): string {
    const folded = this.jeSbaleny(key)
    return `<div class="panel"><h3 data-fold="${key}"${titleAttr ? ` title="${esc(titleAttr)}"` : ''}>`
      + `<span class="fold-mark">${folded ? '▸' : '▾'}</span> ${title}</h3>`
      + (folded ? '' : body)
      + `</div>`
  }

  /** toast overlay u plotu — zmizí po pár sekundách, křížkem hned */
  private showToast(html: string, cls: string, ms: number): void {
    if (!this.toasts) return
    const el = document.createElement('div')
    el.className = `toast ${cls}`
    el.innerHTML = html
    // zavírací křížek: toasty překrývají plot a dlouhé konverzace by jinak
    // blokovaly výhled, dokud samy nevyprší (na telefonu zvlášť citelné)
    const x = document.createElement('button')
    x.type = 'button'
    x.className = 'toast-x'
    x.textContent = '×'
    x.setAttribute('aria-label', t('toast.close'))
    // zavírá se na click (pokryje i klávesnici — Enter/Space na buttonu);
    // pointerdown jen stopne propagaci, ať klik nepropadne do HUD delegace
    x.addEventListener('pointerdown', e => e.stopPropagation())
    x.addEventListener('click', e => { e.stopPropagation(); el.remove() })
    el.appendChild(x)
    this.toastQueue.push({ el, ms })
    // zahlcení: nejstarší čekající běžná zpráva ustoupí (v komunikaci zůstane)
    while (this.toastQueue.length > 6) {
      const i = this.toastQueue.findIndex(q => !q.el.classList.contains('toast-intro'))
      this.toastQueue.splice(Math.max(0, i), 1)
    }
    this.pumpToasts()
  }

  private toastQueue: { el: HTMLElement; ms: number }[] = []
  private toastTimer = 0

  /**
   * Strop toastů (2, na telefonu 1: pod nimi je mapa). Když přijde víc hlášek
   * naráz, další počká, až ta nejstarší byla vidět aspoň po dobu čtení, takže
   * žádná replika nezmizí nepřečtená.
   */
  private pumpToasts(): void {
    const box = this.toasts
    if (!box) return
    clearTimeout(this.toastTimer)
    const cap = document.body.classList.contains('phone') ? 1 : 2
    while (this.toastQueue.length > 0) {
      if (box.children.length >= cap) {
        const old = box.children[0] as HTMLElement
        const wait = dobaCteni(old) - (performance.now() - Number(old.dataset.at))
        if (wait > 0) { this.toastTimer = window.setTimeout(() => this.pumpToasts(), wait); return }
        old.remove()
      }
      const { el, ms } = this.toastQueue.shift()!
      el.dataset.at = String(performance.now())
      box.appendChild(el)
      setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 600) }, ms)
    }
  }

  /** reset HUD logů a rozpracovaných salv — volat při startu nové mise.
   *  (Bojovou statistiku resetuje controller přes CombatStatsTracker.) */
  resetStats(): void {
    this.salvoTallies.clear()
    this.log = []
    this.commLog = []
    this.introduced.clear()
    this.toastQueue = []
    this.flags = {}
  }

  /** kadetský HUD: vlajková loď DD a menší → bez statistik, salv a plné
   *  mřížky subsystémů; od lehkého křižníku výš plný HUD (volá main.ts) */
  private simpleHud = false

  setSimpleHud(on: boolean): void {
    if (this.simpleHud === on) return
    this.simpleHud = on
    this.rerender()
  }

  /** mluvčí už v TÉTO misi dostali intro kartu postavy */
  private introduced = new Set<string>()

  /** sleduje osud NAŠICH salv; po dostřílení celé salvy shrne výsledek do logu */
  private salvoTallies = new Map<number, SalvoTally>()

  private tallySalvo(ev: SimEvent): void {
    if (ev.side !== 'player' || ev.salvoId === undefined) return
    if (ev.kind === 'launch') {
      this.salvoTallies.set(ev.salvoId, { launched: ev.count ?? 0, resolved: 0, hits: 0, loss: {} })
      return
    }
    const tal = this.salvoTallies.get(ev.salvoId)
    if (!tal) return
    if (ev.kind === 'missileHit') { tal.hits++; tal.resolved++ }
    else if (ev.kind === 'missileKilled' || ev.kind === 'missileMiss') {
      const cause = ev.cause ?? 'link'
      tal.loss[cause] = (tal.loss[cause] ?? 0) + 1
      tal.resolved++
    } else return
    if (tal.resolved >= tal.launched) {
      const parts = lossBreakdown(tal.loss)
      this.log.unshift({
        t: ev.t,
        text: `${t('speaker.tactical')}: ${tf('log.salvoDone', { h: tal.hits, l: tal.launched })}`
          + (parts ? ` (${parts})` : ''),
        warn: false,
      })
      this.salvoTallies.delete(ev.salvoId)
    }
  }

  /** připojí nové události ze snapshotu do logu (worker je po odeslání maže) */
  addEvents(events: SimEvent[]): void {
    for (const ev of events) {
      // co zachytil nepřítel, není zpráva pro hráče
      if (ev.kind === 'contactNew' && ev.side !== 'player') continue
      this.tallySalvo(ev)
      // zraněný člen posádky je na interkomu z ošetřovny (bonus do boje nedává)
      const spk = ev.speaker
        ? speakerName(ev.speaker) + (this.flags[`crew:wounded:${ev.speaker}`] ? t('crew.fromSickbay') : '')
        : null
      // hlášení z vlastní posádky v logu nese jméno, ne funkci
      const signed = ev.kind === 'message' && ev.speaker
        ? crewLogText(ev.speaker, ev.text, getLang() === 'en', this.flags) : null
      const logText = signed ?? (spk && ev.kind !== 'message' ? `${spk}: ${ev.text}` : ev.text)
      this.log.unshift({ t: ev.t, text: logText, warn: !!ev.slowdown || ev.kind === 'shipDestroyed' })

      // komunikace → comm log vpravo VŽDY; výrazný toast vlevo jen pro
      // PRIORITNÍ zprávy (slowdown = mise/zvrat) — rutinní operativa
      // posádky (opravy, zámky, sigint) by jinak překryla půl obrazovky
      if (ev.kind === 'comm' && ev.speaker) {
        this.commLog.unshift({ t: ev.t, speaker: ev.speaker, text: ev.text })
        if (this.commLog.length > 8) this.commLog.length = 8
        if (!ev.slowdown && !ev.calm) continue // rozhovor posádky (calm) se ukáže, jen nezpomalí čas
        // PRVNÍ replika mluvčího v misi → intro karta postavy (jméno, role,
        // medailonek) — a NESE rovnou i tu repliku: jeden toast místo dvou,
        // jinak by kartu v dávce komunikací vytlačil strop 4 toastů dřív,
        // než by se stihla ukázat
        const ch = CHARACTERS[ev.speaker]
        if (ch && !this.introduced.has(ev.speaker)) {
          this.introduced.add(ev.speaker)
          this.showToast(
            `${avatarHtml(ev.speaker)}<span class="toast-body">`
            + `<b>${esc(getLang() === 'en' ? ch.nameEn ?? ch.name : ch.name)}</b><span class="intro-role">${esc(t(ch.roleKey))}</span>`
            + `<span class="intro-bio">${esc(ch.bio[getLang()])}</span>`
            + `<span>${esc(ev.text)}</span></span>`,
            'toast-comm toast-intro', 12000)
        } else {
          this.showToast(
            `${avatarHtml(ev.speaker)}<span class="toast-body"><b>${esc(speakerName(ev.speaker))}</b>`
            + `<span>${esc(ev.text)}</span></span>`,
            'toast-comm', 9000)
        }
      }
      // vlastní zásah → červený toast „ZÁSAH — …"
      if (ev.kind === 'subsystemHit' && ev.side === 'player') {
        const detail = ev.text.replace(/^.*?(?:zásah|hit) — /, '')
        this.showToast(`<b>${t('toast.hit')}</b> — ${esc(detail)}`, 'toast-hit', 5000)
      }
    }
    if (this.log.length > 40) this.log.length = 40
  }

  update(state: SimState, ui: UiState, force = false): void {
    setSimLang(getLang()) // L() v hlavním vlákně jinak mluví vždy česky (jazyk dostává jen worker)
    this.flags = state.flags
    this.lastState = state
    this.lastUi = ui
    this.renderTopbar(state, ui)
    const now = performance.now()
    if (!force && now - this.lastSidebarAt < 150) return
    this.lastSidebarAt = now
    this.renderHud(state, ui)
  }

  /** audio ovládání topbaru — renderuje se JEDNOU (slidery přežijí drag) */
  private buildAudioBar(audio: AudioManager): HTMLElement {
    const bar = document.createElement('span')
    bar.className = 'tb-audio'
    bar.innerHTML =
      `<button class="tb-gfx" title="${esc(t('tb.gfxTip'))}">◈</button>`
      + `<button class="tb-crt" title="${esc(t('tb.crtTip'))}">📺</button>`
      + `<button class="tb-info" title="${esc(t('tb.infoTip'))}">ⓘ</button>`
      + `<button class="tb-mobile" title="${esc(t('tb.mobileTip'))}">🖐</button>`
      + `<button class="tb-mute" title="${esc(t('tb.muteTip'))}">${audio.muted ? '🔇' : '🔊'}</button>`
      + `<label title="${esc(t('tb.musicTip'))}">♪ <input class="tb-vol-music" type="range" min="0" max="100"`
      + ` value="${Math.round(audio.musicVolume * 100)}"></label>`
      + `<label title="${esc(t('tb.fxTip'))}">FX <input class="tb-vol-sfx" type="range" min="0" max="100"`
      + ` value="${Math.round(audio.sfxVolume * 100)}"></label>`
    // CRT overlay: persistentní, default VYP na dotyku (výkon — fáze D)
    const crt = bar.querySelector<HTMLButtonElement>('.tb-crt')!
    const plotEl = document.getElementById('plot-container')
    let crtOn = false
    try { crtOn = localStorage.getItem('wob-crt') === '1' } catch { /* noop */ }
    const applyCrt = (): void => {
      plotEl?.classList.toggle('crt', crtOn)
      crt.classList.toggle('active', crtOn)
    }
    applyCrt()
    crt.addEventListener('click', () => {
      crtOn = !crtOn
      try { localStorage.setItem('wob-crt', crtOn ? '1' : '0') } catch { /* noop */ }
      applyCrt()
    })
    // ruční přepínač mobilního UI (jinak se body.phone nastaví autodetekcí v
    // main.ts). Zvýraznění tlačítka řídí CSS (body.phone .tb-mobile), takže je
    // VŽDY v souladu se stavem třídy — i po autodetekci/resize, bez JS synchronizace.
    const mob = bar.querySelector<HTMLButtonElement>('.tb-mobile')!
    mob.addEventListener('click', () => {
      const on = !document.body.classList.contains('phone')
      document.body.classList.toggle('phone', on)
      try { localStorage.setItem('wob-mobile', on ? '1' : '0') } catch { /* noop */ }
    })
    // přepínač vzhledu (objemový HW ⟷ klasický CIC); stav drží plot v localStorage
    const gfx = bar.querySelector<HTMLButtonElement>('.tb-gfx')!
    let gfxHw = true
    try { gfxHw = localStorage.getItem('wob-gfx3d') !== '0' } catch { /* noop */ }
    const applyGfx = (): void => { gfx.classList.toggle('active', gfxHw) }
    applyGfx()
    gfx.addEventListener('click', () => {
      gfxHw = !gfxHw
      const plot = (window as unknown as { __wob?: { plot?: { setRenderMode(m: 'hw' | 'cic'): void } } }).__wob?.plot
      plot?.setRenderMode(gfxHw ? 'hw' : 'cic')
      applyGfx()
    })
    const info = bar.querySelector<HTMLButtonElement>('.tb-info')!
    info.addEventListener('click', () => {
      this.infoMode = !this.infoMode
      info.classList.toggle('active', this.infoMode)
    })
    const mute = bar.querySelector<HTMLButtonElement>('.tb-mute')!
    mute.addEventListener('click', () => {
      audio.setMuted(!audio.muted)
      mute.textContent = audio.muted ? '🔇' : '🔊'
    })
    bar.querySelector<HTMLInputElement>('.tb-vol-music')!.addEventListener('input', e => {
      audio.setMusicVolume(Number((e.target as HTMLInputElement).value) / 100)
    })
    bar.querySelector<HTMLInputElement>('.tb-vol-sfx')!.addEventListener('input', e => {
      audio.setSfxVolume(Number((e.target as HTMLInputElement).value) / 100)
    })
    return bar
  }

  private renderTopbar(state: SimState, ui: UiState): void {
    // tb-cb-<f>: telefonní CSS schovává mezistupně (10×, 1000×) — topbar
    // se jinak na šířku 844 px nevejde a překrývá audio ovládání
    const btns = COMP_BTNS
      .map(b => `<button data-comp="${b.f}" class="tb-cb tb-cb-${b.f}${b.f === ui.compression ? ' active' : ''}">${b.label}</button>`)
      .join('')
    this.tbMain.innerHTML =
      `<span class="tb-time">${t('topbar.time')} ${fmtTime(state.t)}</span>`
      + `<span class="tb-comp">${btns}</span>`
      + `<button data-act="autoSlow" class="${ui.autoSlowEnabled ? 'active' : ''}"`
      + ` title="${esc(t('tb.autoSlowTip'))}">⚠ ${ui.autoSlowEnabled ? t('state.on') : t('state.off')}</button>`
      + `<button data-act="help" title="${esc(t('tb.helpTip'))}">?</button>`
      + (ui.slowdownText ? `<span class="tb-slow">⚠ ${t('topbar.slowed')}: ${esc(ui.slowdownText)}</span>` : '')
  }

  /** přerender všech čtyř HUD vrstev (místo bývalého sidebaru) */
  private renderHud(state: SimState, ui: UiState): void {
    const own = state.ships.find(s => s.id === ui.ownShipId) ?? null
    this.jenMapa = nabizetPlany(state) && !document.body.classList.contains('phone')
    this.hudTl.innerHTML =
      this.panelFleet(state, ui)
      + this.panelOwnShip(own, state)
      + (this.simpleHud ? '' : this.panelStats(ui))
    this.hudTr.innerHTML =
      this.panelContacts(state, own, ui)
      + this.panelTargetDetail(state, own, ui)
      + (this.simpleHud ? '' : this.panelSalvo(state, own, ui))
      + this.panelObjectives(state)
    this.hudBottom.innerHTML = this.panelOrders(state, own, ui)
    this.hudBr.innerHTML =
      this.panelComms()
      + this.panelLog()
    // komunikace a detail cíle sdílejí pravý sloupec: horní končí tam, kde spodní začíná
    if (!document.body.classList.contains('phone')) {
      this.hudBr.classList.toggle('uzky', ui.targetId != null)
      const dole = `${Math.max(96, this.hudBr.offsetHeight + 14)}px`
      if (this.hudTr.style.bottom !== dole) this.hudTr.style.bottom = dole
    } else if (this.hudTr.style.bottom) this.hudTr.style.bottom = ''
  }

  /** BOJOVÁ STATISTIKA — naše palba vs. příchozí (z controllerova trackeru) */
  private panelStats(ui: UiState): string {
    const s = ui.report
    if (s.ourLaunched === 0 && s.incLaunched === 0) return ''
    const pct = s.ourLaunched > 0 ? Math.round((100 * s.ourHits) / s.ourLaunched) : 0
    const ourParts = lossBreakdown(s.ourLoss)
    const incParts = lossBreakdown(s.incLoss)
    return this.panel('stats', t('panel.stats'),
      `<div class="row"><b>${t('stats.ourFire')}</b><span>${t('stats.launched')} ${s.ourLaunched}</span></div>`
      + `<div class="row dim"><span>${t('stats.hits')} ${s.ourHits}</span>`
      + `<span>${t('stats.successRate')} ${pct} %</span></div>`
      + (ourParts ? `<div class="row dim"><span>${t('stats.losses')} ${ourParts}</span></div>` : '')
      + `<div class="row"><b>${t('stats.incoming')}</b><span>${t('stats.launchedAtUs')} ${s.incLaunched}</span></div>`
      + `<div class="row dim"><span>${t('stats.killedByDefense')} ${s.incKilled}</span>`
      + `<span class="${s.incHits > 0 ? 'bad' : ''}">${t('stats.hitsOnUs')} ${s.incHits}</span></div>`
      + (incParts ? `<div class="row dim"><span>${t('stats.ourDefense')} ${incParts}</span></div>` : ''))
  }

  /** rozklikávací detail třídy lodi: „▸ třída …" → lore (+ parametry) */
  private classDetail(def: ShipClassDef, key: string, showParams: boolean): string {
    const open = this.classDetailOpen.has(key)
    // jméno + lore jdou přes EN mutaci povrchu tříd (shipsEn); pojmenované
    // třídy už prefix nesou („třída Sokol" / „Sokol class"), generické
    // („nákladní loď" / „freighter") dostanou „třída: / class:"
    const name = shipClassName(def)
    const named = getLang() === 'en' ? name.endsWith(' class') : name.startsWith('třída')
    const label = named ? name : `${t('cls.class')} ${name}`
    let out = `<div class="cls-row" data-clsdetail="${key}">${open ? '▾' : '▸'}`
      + ` ${esc(label)} (${esc(def.hullCode)})</div>`
    if (!open) return out
    const lore = shipClassLore(def)
    if (lore) out += `<div class="cls-lore">${esc(lore)}</div>`
    if (showParams) {
      const kv: [string, string][] = [
        [t('cls.tonnage'), `${fmtNum(def.tonnage / 1000)} kt`],
        [t('cls.maxAccel'), `${def.maxAccelG} g`],
        [t('cls.tubes'), String(def.tubesPerBroadside)],
        [t('cls.cmL'), String(def.cmLaunchers)],
        [t('cls.pdlc'), String(def.pdlcClusters)],
        [t('cls.energy'), def.energyMountsPerBroadside > 0
          ? `${def.energyMountsPerBroadside}× (${def.energyDamage} dmg)` : '—'],
        [t('cls.mags'), tf('cls.magsVal', { m: def.magazineMissiles, c: def.magazineCMs })],
        [t('cls.wedgeDet'), fmtKm(def.wedgeDetectionRange)],
        [t('cls.activeSens'), fmtKm(def.activeSensorRange)],
        [t('cls.ecm'), `${Math.round(def.ecm * 100)} %`],
        [t('cls.sidewalls'), String(def.sidewallStrength)],
      ]
      out += `<div class="cls-table">`
        + kv.map(([k, v]) => `<span class="dim">${k}</span><span>${v}</span>`).join('')
        + `</div>`
    }
    return out
  }

  /**
   * FLOTILA — roster vlastních lodí (jen když má hráč ≥ 2 OVLADATELNÉ lodě).
   * Ovladatelné = side player + doctrine player (klik/klávesy 1–9 přepínají);
   * AI spojenci (např. doctrine escort) se zobrazují šedě bez přepnutí.
   */
  private panelFleet(state: SimState, ui: UiState): string {
    if (!rosterVisible(state)) return ''
    const controllable = controllableShips(state)
    const rows = fleetShips(state).map(s => {
      const def = SHIP_CLASSES[s.classId]
      const hullPct = def ? Math.max(0, s.hull / def.hullPoints) : 1
      const ctrl = isControllable(s)
      const idx = controllable.findIndex(c => c.id === s.id)
      const active = s.id === ui.ownShipId
      const inSel = !active && ui.selectedShipIds.includes(s.id)
      const auto = s.fireControl.mode !== 'hold'
      const key = ctrl && idx >= 0 && idx < 9 ? `${idx + 1} ` : ''
      const mark = active ? '▶ ' : ''
      // značka formace: Σ stěna, V šíp, ◦ rozptyl
      const fmark = s.formation
        ? ` <span class="amber">${({ wall: 'Σ', vee: 'V', dispersed: '◦' } as const)[s.formation.kind]}</span>`
        : ''
      return `<div class="fleet-row${active ? ' sel' : ''}${inSel ? ' msel' : ''}${ctrl ? '' : ' dim'}"`
        + (ctrl ? ` data-act="ownShip:${s.id}" title="${esc(tf('fr.takeTip', { n: idx + 1 }))}"` : ` title="${esc(t('fr.aiTip'))}"`)
        + `><div class="row"><span>${mark}${key}${esc(s.name)} <span class="dim">(${esc(def?.hullCode ?? '?')})</span>${fmark}</span>`
        + `<b class="${pctClass(hullPct)}">${Math.round(hullPct * 100)} %</b></div>`
        + `<div class="row dim"><span>${t('fleet.missiles')} ${s.missiles}${s.pods > 0 ? ` <span class="amber" title="${esc(tf('fr.podsTip', { n: s.pods }))}">+${s.pods}P</span>` : ''} · CM ${s.cms}</span>`
        + `<span>${ctrl ? (FIRE_MODE_LABELS[s.fireControl.mode] ? t(FIRE_MODE_LABELS[s.fireControl.mode]) : '') : t('fleet.ai')}`
        + `${ctrl ? (s.tubeCooldown > 0 ? ` <span title="${esc(t('fr.reloadTip'))}">⌛${Math.ceil(s.tubeCooldown)}s</span>` : ` <span class="ok" title="${esc(t('fr.readyTip'))}">✓</span>`) : ''}</span></div></div>`
    }).join('')
    return this.panel('fleet', t('panel.fleet'), rows, t('fr.footer'))
  }

  private panelOwnShip(own: ShipState | null, state: SimState): string {
    if (!own) return this.panel('own', t('panel.ownShip'), `<div class="dim">${t('ownShip.none')}</div>`)
    const def = SHIP_CLASSES[own.classId]
    const speed = Math.hypot(own.vel.x, own.vel.y, zOf(own.vel))
    const vz = zOf(own.vel)
    const impAvg = (own.subsystems.impellerFwd + own.subsystems.impellerAft) / 2
    const accG = own.wedgeOn ? own.throttle * (def?.maxAccelG ?? 0) * impAvg : 0
    const hullPct = def ? Math.max(0, own.hull / def.hullPoints) : 1
    // kadetský HUD (DD): mřížku subsystémů ukazuj jen tam, kde hoří —
    // zdravá loď žádnou nepotřebuje a nováčka zeď procent jen zahltí
    const subsysList = this.simpleHud ? SUBSYS.filter(s => own.subsystems[s.key] < 0.995) : SUBSYS
    const rows = subsysList.map(s => {
      const v = own.subsystems[s.key]
      const cls = pctClass(v)
      // ↗ = damage-control čety na subsystému pracují (polní oprava běží)
      const fixing = v < REPAIR_CAP_LIGHT && !own.destroyed
        ? `<span class="ok" title="${esc(t('os.fixingTip'))}">↗</span>`
        : ''
      return `<div class="subsys ${cls}"><span class="nm">${t(s.label)}</span>`
        + `<span class="bar"><i style="width:${Math.round(v * 100)}%"></i></span>`
        + `<span class="pc ${cls}">${Math.round(v * 100)}%${fixing}</span></div>`
    }).join('')
    // priorita oprav: koncentrace damage-control čet (×3 skupina, ×0,5 zbytek)
    const anyDamage = SUBSYS.some(s => own.subsystems[s.key] < 1)
    const rf = own.repairFocus ?? 'balanced'
    const rBtn = (f: string, label: string, tip: string): string =>
      `<button data-act="repair:${f}" class="${rf === f ? 'active' : ''}" title="${esc(tip)}"${own.destroyed ? ' disabled' : ''}>${label}</button>`
    const repairRow = anyDamage
      ? `<div class="row"><span title="${esc(t('os.repairTip'))}">${t('ownShip.repairs')}</span>`
        + `<span>${rBtn('balanced', t('repair.balanced'), t('os.repBalTip'))}`
        + `${rBtn('weapons', t('repair.weapons'), t('os.repWeapTip'))}`
        + `${rBtn('drive', t('repair.drive'), t('os.repDriveTip'))}`
        + `${rBtn('defense', t('repair.defense'), t('os.repDefTip'))}</span></div>`
      : ''
    const status = own.destroyed
      ? `<div class="bad">${t('ownShip.destroyed')}</div>`
      : `<div class="row"><span>${t('ownShip.wedge')} <b class="${own.wedgeOn ? 'ok' : 'amber'}">${(own.wedgeSpinUp ?? 0) > 0 ? tf('manevry.wedgeIn', { s: Math.ceil(own.wedgeSpinUp!) }) : own.wedgeOn ? t('state.on') : t('state.off')}</b></span>`
        + `<span>${t('ownShip.sensors')} <b class="${own.activeSensors ? 'amber' : 'ok'}">${own.activeSensors ? t('sensors.active') : t('sensors.passive')}</b></span></div>`
        + `<div class="row"><span>${t('ownShip.attitude')} <b class="${own.rolledTo != null ? 'amber' : 'ok'}">${own.rolledTo != null ? t('attitude.rolled') : t('attitude.normal')}</b>${own.straz ? ` · ${t('plan.straz')}` : ''}</span>`
        + `<span>${t('ownShip.throttle')} ${Math.round(own.throttle * 100)} %</span></div>`
        // rozpočet reaktoru: výkon bočních štítů klesá s tahem (sim: applyBeamDamage)
        + (() => {
          const sw = sidewallPowerFactor(own.throttle)
          const cls = sw >= 1 ? 'ok' : sw >= 0.6 ? 'amber' : 'bad'
          return `<div class="row" title="${esc(t('os.reactorTip'))}">`
            + `<span>${t('ownShip.sidewallPower')}</span><b class="${cls}">${Math.round(sw * 100)} %</b></div>`
        })()

    // funkční šachty (vliv poškození subsystémů na palbu — lepší bok)
    const tubesMax = def?.tubesPerBroadside ?? 0
    const tubesNow = tubesMax > 0 ? effectiveTubes(own) : 0
    const tubesRow = tubesMax > 0
      ? `<div class="row"><span>${t('ownShip.tubes')} <b class="${tubesNow >= tubesMax ? 'ok' : tubesNow > 0 ? 'amber' : 'bad'}">`
        + `${tubesNow}/${tubesMax} ${t('ownShip.tubesFunctional')}</b></span>`
        + `<span class="dim">${t('ownShip.salvoMax')} ${tubesNow}</span></div>`
      : ''

    // cooldown šachet jako progres bar (plný = připraveno)
    const ready = 1 - Math.min(1, own.tubeCooldown / TUBE_COOLDOWN)
    const cdRow = `<div class="subsys ${ready >= 1 ? 'ok' : 'amber'}"><span class="nm">${t('ownShip.missileTubes')}</span>`
      + `<span class="bar"><i style="width:${Math.round(ready * 100)}%"></i></span>`
      + `<span class="pc">${own.tubeCooldown > 0 ? Math.ceil(own.tubeCooldown) + ' s' : t('common.ok')}</span></div>`

    // nabíjení energetických baterií — stejný bar jako šachty (jen u lodí,
    // které energetické zbraně nesou)
    const energyReady = 1 - Math.min(1, own.energyCooldown / ENERGY_COOLDOWN)
    const energyRow = (def?.energyMountsPerBroadside ?? 0) > 0
      ? `<div class="subsys ${energyReady >= 1 ? 'ok' : 'amber'}"><span class="nm">${t('ownShip.energyWeapons')}</span>`
        + `<span class="bar"><i style="width:${Math.round(energyReady * 100)}%"></i></span>`
        + `<span class="pc">${own.energyCooldown > 0 ? Math.ceil(own.energyCooldown) + ' s' : t('common.ok')}</span></div>`
      : ''

    // stav AUTO palby / doktríny eskadry
    const fc = own.fireControl
    let fireRow = ''
    if (fc.mode !== 'hold' && fc.targetId != null) {
      const tgt = state.ships.find(s => s.id === fc.targetId)
      const tgtName = tgt ? tgt.name : `#${fc.targetId}`
      const next = fc.engaged
        ? (own.tubeCooldown > 0 ? `${t('fire.nextSalvo')} ${Math.ceil(own.tubeCooldown)} s` : t('fire.firing'))
        : t('fire.waitingEnvelope')
      fireRow = `<div class="row auto-fire"><span class="amber">${t(FIRE_MODE_LABELS[fc.mode] ?? 'firemode.auto')} → ${esc(tgtName)}</span>`
        + `<span>${next} · ${t('fire.remaining')} ${own.missiles}</span></div>`
    } else if (fc.mode !== 'hold' && fc.mode !== 'auto') {
      fireRow = `<div class="row auto-fire"><span class="amber">${t(FIRE_MODE_LABELS[fc.mode] ?? 'firemode.auto')}</span>`
        + `<span>${t('fire.seeking')}</span></div>`
    }
    // druhá vlna vrstvené salvy
    let waveRow = ''
    if (own.pendingWave) {
      waveRow = `<div class="row auto-fire"><span class="amber">${t('fire.secondWave')}</span>`
        + `<span>${t('fire.launchIn')} ${Math.max(0, Math.ceil(own.pendingWave.launchAt - state.t))} s</span></div>`
    }

    return this.panel('own', `${t('panel.ownShip')} — ${esc(own.name)}`,
      (def ? this.classDetail(def, 'own', true) : '')
      + `<div class="row"><span>${t('ownShip.hull')} <b class="${pctClass(hullPct)}">${Math.round(hullPct * 100)} %</b></span>`
      + `<span>${t('ownShip.speed')} ${fmtNum(speed)} km/s · ${t('ownShip.accel')} ${Math.round(accG)} g</span></div>`
      + (vyskaVeHre(state)
        ? `<div class="row"><span>${t('plot3d.vyska')} <b>${mimoRovinu(own.pos) ? fmtVyska(zOf(own.pos)) : t('plot3d.vRovine')}</b></span>`
          + `<span class="dim">${Math.abs(vz) >= 1 ? tf(vz > 0 ? 'plot3d.stoupani' : 'plot3d.klesani', { v: fmtNum(Math.abs(vz)) }) : ''}</span></div>`
        : '')
      + `<div class="row"><span>${t('ownShip.missiles')} ${own.missiles}`
      + `${own.pods > 0 ? ` · <span class="amber" title="${esc(tf('os.podsTip', { n: own.pods }))}">${t('ownShip.pods')} ${own.pods}×6</span>` : ''}`
      + ` · CM ${own.cms}</span>`
      + `<span>${t('ownShip.decoy')} ${own.decoyActive ? `<b class="ok">${t('decoy.active')}</b>` : '—'}`
      + ` · ${t('ownShip.decoyStock')} ${own.decoys}</span></div>`
      + tubesRow
      + status
      + cdRow
      + energyRow
      + fireRow
      + waveRow
      + repairRow
      + (rows ? `<div class="subsys-grid">${rows}</div>` : ''))
  }

  private panelContacts(state: SimState, own: ShipState | null, ui: UiState): string {
    const list = [...state.contacts.player]
    const oPos = own ? own.pos : { x: 0, y: 0 }
    const withRange = list.map(c => {
      const est = contactEstPos(c)
      return { c, range: dist(est, oPos), dz: zOf(est) - zOf(oPos) }
    }).sort((a, b) => a.range - b.range)
    const MAX_ROWS = 6
    const rows = withRange.slice(0, MAX_ROWS).map(({ c, range, dz }) => {
      const q = [t('idq.wedge'), t('idq.class'), t('idq.ident')][c.idQuality]
      const speed = Math.hypot(c.vel.x, c.vel.y, zOf(c.vel))
      const sel = c.shipId === ui.targetId ? ' sel' : ''
      const capitulated = state.ships.find(s => s.id === c.shipId)?.surrendered === true
      const mark = capitulated ? '▽' : '◆'
      const clsColor = capitulated ? 'dim' : c.idQuality === 0 ? 'amber' : 'bad'
      // převýšení číslem: šipka sama neříká, o kolik; u vybraného celé, jinde zkratka
      const mimo = mimoRovinu({ x: 0, y: 0, z: dz })
      const vys = mimo ? ` · <b>${fmtVyska(dz, sel === '')}</b>` : ''
      return `<div class="contact-row${sel}" data-sel="${c.shipId}"`
        + `${mimo ? ` title="${esc(`${t('plot3d.prevyseni')} ${fmtVyska(dz)}`)}"` : ''}>`
        + `<div class="row"><span class="${clsColor}">${mark} ${esc(popisKontaktu(state, c))}${capitulated ? ` — ${t('contact.surrendered')}` : ''}</span><span>${fmtKm(range)}</span></div>`
        + `<div class="row dim"><span>${fmtNum(speed)} km/s · ${q}${vys}</span><span>${t('contact.age')} ${Math.round(c.age)} s</span></div>`
        + `</div>`
    }).join('')
    const more = withRange.length > MAX_ROWS
      ? `<div class="dim" style="padding:2px 4px">+${withRange.length - MAX_ROWS} ${t('contact.more')}</div>`
      : ''
    return this.panel('contacts', t('panel.contacts'),
      (rows || `<div class="dim">${t('contacts.none')}</div>`) + more)
  }

  /** DETAIL CÍLE: geometrie, klasifikace, odhad výzbroje a obálek */
  private panelTargetDetail(state: SimState, own: ShipState | null, ui: UiState): string {
    if (ui.targetId == null) return ''
    const c = state.contacts.player.find(x => x.shipId === ui.targetId)
    if (!c || !own) return ''

    const est = contactEstPos(c)
    // radiální rychlost: + = vzdaluje se, − = přibližuje
    const { d, vr } = pohybCile(own, est, c.vel)
    const dz = zOf(est) - zOf(own.pos)
    const closingTxt = vr < -0.5
      ? `<span class="bad">${tf('tg.closing', { v: fmtNum(-vr) })}</span>`
      : vr > 0.5
        ? tf('tg.receding', { v: fmtNum(vr) })
        : t('tg.holding')
    const qLabel = [t('tg.q0'), t('tg.q1'), t('tg.q2')][c.idQuality]
    const tgtShip = state.ships.find(s => s.id === c.shipId) ?? null

    let body =
      `<div class="row"><span>${t('tg.distance')}</span><b>${fmtKm(d)}</b></div>`
      + `<div class="row"><span>${t('tg.radial')}</span><span>${closingTxt}</span></div>`
      + `<div class="row"><span>${t('tg.dataAge')}</span><span>${Math.round(c.age)} s (light-lag)</span></div>`
      + `<div class="row"><span>${t('tg.classification')}</span><span>${qLabel}</span></div>`

    if (vyskaVeHre(state)) {
      const u = Math.round(Math.abs(prevyseni(own.pos, est)) * 180 / Math.PI)
      const nad = mimoRovinu({ x: 0, y: 0, z: dz })
      body += `<div class="row"><span>${t('plot3d.prevyseni')}</span><span>${nad
        ? `<b>${fmtVyska(dz)}</b> ${tf(dz > 0 ? 'plot3d.nadNami' : 'plot3d.podNami', { u })}` : t('plot3d.stejne')}</span></div>`
      const klin = tgtShip?.side === 'enemy' && !tgtShip.surrendered && c.idQuality >= 1 && c.age < 0.5 ? doKlinu(state, own, tgtShip) : null
      if (klin) body += `<div class="row"><span>${t('plot3d.palba')}</span><b class="bad">${t(`plot3d.panel.${klin}`)}</b></div>`
      const kl = !klin && tgtShip?.side === 'enemy' && !tgtShip.surrendered && c.idQuality >= 1 && c.age < 0.5 ? kleste(state, own, tgtShip) : null
      if (kl) body += `<div class="row"><span>${t('plot3d.palba')}</span><b class="${kl === 'my' ? 'ok' : 'bad'}">${t(`plot3d.panelKleste.${kl}`)}</b></div>`
    }

    if (tgtShip?.side === 'enemy' && !(tgtShip.echo && c.echo !== 'revealed') && !tgtShip.destroyed && !tgtShip.surrendered && !own.destroyed && nabizetVysku(state)) {
      body += this.nalet(state, own, { ...tgtShip, pos: est, vel: c.vel }, d, vr)
    }

    // neherní objekt z map (planeta, bóje, sonda…): bez bojových řádků
    const civil = tgtShip?.side === 'neutral' && tgtShip.doctrine === 'buoy'
    // neprozrazená falešná odezva: vrak i živá loď mezi vraky musí vypadat stejně
    const masked = !!tgtShip?.echo && c.echo !== 'revealed'
    const wreck = !!tgtShip?.echo && c.echo === 'revealed' && tgtShip.side === 'neutral'

    // kvalita palebného řešení naší vybrané lodi na tento cíl (senzorový duel)
    if (tgtShip && !civil && !tgtShip.destroyed && !own.destroyed) {
      const sol = fireSolution(state, own, tgtShip)
      const ownDef = SHIP_CLASSES[own.classId]
      const fullActive = own.activeSensors && !!ownDef && d < ownDef.activeSensorRange
      const hint = tgtShip.activeSensors ? t('tg.solutionHint') : ''
      body += `<div class="row"><span>${t('tg.solution')}</span>`
        + `<b class="${sol >= 0.95 ? 'ok' : sol >= 0.8 ? 'amber' : 'bad'}">${Math.round(sol * 100)} %${hint}</b></div>`
      if (!fullActive) {
        const near = !!ownDef && d < ownDef.activeSensorRange
        body += `<div class="row dim"><span>${near ? t('tg.activateNear') : t('tg.activateFar')}</span></div>`
      }
    }

    // kapitulace — výrazný stav (loď se vzdala, nestřílet)
    if (tgtShip?.surrendered) {
      body += `<div class="row surrendered"><b class="ok">▽ ${t('tg.surrendered')}</b>`
        + `<span>${t('tg.surrenderedDetail')}</span></div>`
    }

    // odhad poškození: idQuality 1 → kvantování 25 %, idQuality 2 → 10 %
    let estDamage: number | null = null
    if (c.idQuality >= 1 && tgtShip && !civil && !masked) {
      const realDef = SHIP_CLASSES[tgtShip.classId]
      const dmg = realDef ? 1 - Math.max(0, tgtShip.hull) / realDef.hullPoints : 0
      const step = c.idQuality >= 2 ? 0.1 : 0.25
      estDamage = Math.min(1, Math.round(dmg / step) * step)
      const label = estDamage >= 0.995 ? t('tg.critical') : `~${Math.round(estDamage * 100)} %`
      body += `<div class="row"><span>${t('tg.damageEst')}</span>`
        + `<b class="${estDamage >= 0.75 ? 'bad' : estDamage >= 0.25 ? 'amber' : 'ok'}">${label}</b></div>`
    }

    const trida = tridaKontaktu(state, c)
    const tDef = SHIP_CLASSES[trida]
    if (c.idQuality >= 1 && tDef) {
      // ilustrace třídy (public/img/ship-*.png; chybějící obrázek se skryje)
      const img = SHIP_IMAGES[trida] ?? SHIP_IMAGES[tDef.hullCode]
      if (img) {
        body += `<img class="target-img" src="img/${img}.png" alt="" onerror="this.remove()">`
      }
      // odhad třídy / tonáže / akcelerace + rozklikávací detail třídy
      // (lore od klasifikace, kompletní parametry až při plné identifikaci)
      body += this.classDetail(tDef, 'tgt', c.idQuality >= 2)
        + `<div class="row"><span>${t('tg.tonnage')}</span><span>~${fmtNum(tDef.tonnage / 1000)} kt</span></div>`
        + `<div class="row"><span>${t('tg.maxAccel')}</span><span>~${tDef.maxAccelG} g</span></div>`
    } else if (c.idQuality >= 1) {
      body += `<div class="row dim"><span>${t('tg.classUnknown')}</span></div>`
    }

    // popisek objektu ze scénáře (planety, stanice, sondy, bóje, civilní
    // provoz): neutrálům se ukazuje hned, ostatním od klasifikace
    if (!masked && tgtShip?.desc !== undefined && (tgtShip.side === 'neutral' || c.idQuality >= 1)) {
      const desc = getLang() === 'en' ? (MISSION_TEXT_EN[tgtShip.desc] ?? tgtShip.desc) : tgtShip.desc
      body += `<div class="cls-lore">${esc(desc)}</div>`
    }

    if (c.idQuality >= 2 && tDef && !civil && !wreck) {
      // výzbroj + porovnání raketových obálek (dle aktuální geometrie)
      body += `<div class="row"><span>${t('tg.armament')}</span>`
        + `<span>${tf('tg.armamentVal', { t: tDef.tubesPerBroadside, e: tDef.energyMountsPerBroadside })}</span></div>`
      // odhad funkčních šachet (plná identifikace — zaokrouhlený stav subsystémů)
      if (tDef.tubesPerBroadside > 0 && tgtShip) {
        const best = Math.max(tgtShip.subsystems.tubesPort, tgtShip.subsystems.tubesStbd)
        const estTubes = Math.round(tDef.tubesPerBroadside * best)
        body += `<div class="row"><span>${t('tg.estTubes')}</span>`
          + `<span class="${estTubes < tDef.tubesPerBroadside ? 'amber' : ''}">~${estTubes}/${tDef.tubesPerBroadside}</span></div>`
      }
      const ourEnv = poweredEnvelope(own.pos, own.vel, est, c.vel, 0)
      const hisEnv = tDef.tubesPerBroadside > 0
        ? poweredEnvelope(est, c.vel, own.pos, own.vel, 0)
        : 0
      const fmtEnv = (km: number): string => fmtDec(km / 1e6, 1)
      const timeTo = (env: number): string => {
        if (d <= env) return t('tg.now')
        if (vr >= -0.5) return '—'
        const min = (d - env) / -vr / 60
        return min > 600 ? '—' : `~${Math.max(1, Math.round(min))} min`
      }
      body += `<div class="row"><span>${t('tg.ourEnv')}</span><span>${tf('tg.envReach', { km: fmtEnv(ourEnv), t: timeTo(ourEnv) })}</span></div>`
      body += tDef.tubesPerBroadside > 0
        ? `<div class="row"><span>${t('tg.hisEnv')}</span><span class="amber">${tf('tg.envReachUs', { km: fmtEnv(hisEnv), t: timeTo(hisEnv) })}</span></div>`
        : `<div class="row dim"><span>${t('tg.noMissiles')}</span></div>`
      // odhad průniku aktuální salvy (velikost = funkční šachty, režim dle LO/HI)
      if (tgtShip && !tgtShip.destroyed && !own.destroyed) {
        const n = Math.min(effectiveTubes(own), own.missiles)
        if (n > 0) {
          const est = estimatePenetration(state, own, tgtShip, n,
            autoDriveMode(own.pos, own.vel, tgtShip.pos, tgtShip.vel))
          const tip = t('tg.penTip')
          // „~2" / „~0,4" — malé hodnoty s desetinou dle jazyka, jinak celé
          const tilde = (x: number): string =>
            x > 0 && x < 0.95 ? `~${fmtDec(x, 1)}` : `~${Math.round(x)}`
          const p = est.parts
          const line = p.outOfRange
            ? tf('pen.outOfRange', { n: p.count })
            : tf('pen.line', {
              cm: tilde(p.cm), pdlc: tilde(p.pdlc), ecm: tilde(p.ecm),
              th: tilde(est.through), n: p.count,
            })
          body += `<div class="row" title="${esc(tip)}"><span>${tf('tg.penEst', { n })}</span>`
            + `<b class="${est.through >= 1 ? 'ok' : 'amber'}">${tf('tg.penVal', {
              x: est.through < 0.95 ? fmtDec(est.through, 1) : Math.round(est.through),
            })}</b></div>`
            + `<div class="row dim" title="${esc(tip)}"><span>${esc(line)}</span></div>`
        }
      }
    } else if (c.idQuality < 2 && !wreck) {
      body += `<div class="row dim"><span>${t('tg.armUnknown')}</span></div>`
    }

    if (tgtShip?.inspect && tgtShip.side === 'neutral') {
      // výzva nahoru: dole by ji na PC překryla komunikace
      body = this.inspectControls(state, tgtShip) + body
    } else if (!civil && !masked && !wreck) body += this.surrenderControls(state, own, c, tgtShip, estDamage)

    // neutrální objekty (planety, stanice, sondy, civilní provoz) nejsou „cíl"
    return this.panel('target',
      tf(tgtShip?.side === 'neutral' && !masked ? 'tg.objectTitle' : 'tg.targetTitle', { id: c.shipId }), body)
  }

  /** odhad náletu se počítá trasou autopilota: stačí jednou za chvíli */
  private odhadNaletu: { klic: string; v: number; s: number | null } | null = null

  /** vyplatí se nálet? kdy loď výšku nabere a kdy je cíl u nás; `cil` tak, jak ho vidí senzory */
  private nalet(state: SimState, own: ShipState, cil: ShipState, d: number, vr: number): string {
    const bezi = own.nav?.kind === 'intercept' && own.nav.targetId === cil.id ? own.nav.dz ?? 0 : 0
    // bez rozkazu odhad pro nálet na tu stranu, kde loď už je
    const dz = bezi || naletKm(own.pos, cil.pos) * (zOf(own.pos) < zOf(cil.pos) - V_ROVINE ? -1 : 1)
    const klic = `${own.id}>${cil.id}>${Math.sign(dz)}${bezi !== 0}`
    const ted = performance.now()
    if (this.odhadNaletu?.klic !== klic || ted - this.odhadNaletu.v > 2000) {
      this.odhadNaletu = { klic, v: ted, s: dobaNaletu(state, own, cil, dz) }
    }
    const s = this.odhadNaletu.s
    const prilet = vr < -1 ? d / -vr : Infinity
    const text = s === null ? t('plot3d.naletDlouho') : s === 0 ? t('plot3d.naletHotovo')
      : tf('plot3d.naletZa', { m: Math.max(1, Math.round(s / 60)) })
    const cls = s !== null && s < prilet ? 'ok' : 'bad'
    return `<div class="row"><span>${tf('plot3d.nalet', {
      s: t(dz > 0 ? 'plot3d.naletShora' : 'plot3d.naletZdola'), v: fmtVyska(dz, true),
    })}</span><b class="${cls}">${text}</b></div>`
      + (prilet < 36_000 ? `<div class="row dim"><span>${t('plot3d.prilet')}</span><span>${
        tf('plot3d.priletZa', { m: Math.max(1, Math.round(prilet / 60)) })}</span></div>` : '')
  }

  /** výzva k zastavení: tlačítko → čekání na odpověď → loď stojí */
  private inspectControls(state: SimState, target: ShipState): string {
    if (target.destroyed) return ''
    if (state.flags[`halted:${target.id}`]) {
      return `<div class="row"><b class="ok">${esc(L('Loď stojí a čeká na kontrolu.', 'She has heaved to and awaits inspection.'))}</b></div>`
    }
    const pending = state.pendingComms.find(p => p.targetId === target.id)
    if (pending) {
      const s = Math.max(1, Math.ceil(pending.deliverAt - state.t))
      return `<div class="btnrow"><button disabled>${esc(L(`Odpověď za ${s} s`, `Reply in ${s} s`))}</button></div>`
    }
    return `<div class="btnrow"><button data-act="demandSurrender">${esc(t('manevry.challenge'))}</button></div>`
  }

  /** tlačítko VYZVAT KE KAPITULACI + odhad šance (z KVANTOVANÉHO poškození) */
  private surrenderControls(
    state: SimState, own: ShipState | null, c: Contact,
    tgtShip: ShipState | null, estDamage: number | null,
  ): string {
    if (!tgtShip || tgtShip.destroyed || tgtShip.surrendered) return ''
    if (tgtShip.side !== 'enemy') {
      // neválečný neutrál — výzva nedává smysl (disabled s vysvětlením)
      return `<div class="btnrow"><button disabled title="${esc(t('sur.neutralTip'))}">`
        + `${esc(t('sur.demand'))}</button></div>`
    }
    const cdLeft = Math.ceil(SURRENDER_COOLDOWN - (state.t - tgtShip.lastSurrenderDemandAt))
    const inCooldown = cdLeft > 0
    const classified = c.idQuality >= 1
    const enabled = !!own && !own.destroyed && classified && !inCooldown
    // šance stejným vzorcem, ale z ODHADNUTÉHO kvantovaného poškození;
    // bonus za vyřazené zbraně vidíme až při plné identifikaci
    const chance = classified && estDamage != null
      ? surrenderChance(estDamage, moraleFor(tgtShip.doctrine), c.idQuality >= 2 && weaponsOut(tgtShip))
      : null
    const label = chance != null
      ? tf('sur.demandChance', { p: Math.round(chance * 100) })
      : t('sur.demand')
    const title = !classified
      ? t('sur.classifyTip')
      : inCooldown
        ? tf('sur.cooldownTip', { s: cdLeft })
        : t('sur.tip')
    return `<div class="btnrow"><button data-act="demandSurrender" title="${esc(title)}"`
      + `${enabled ? '' : ' disabled'}>${esc(label)}</button></div>`
      + (inCooldown ? `<div class="row dim"><span>${tf('sur.waiting', { s: cdLeft })}</span></div>` : '')
  }

  /** SALVA: vybraná vlastní letící salva — počet, zámek, fáze, přesměrování */
  private panelSalvo(state: SimState, own: ShipState | null, ui: UiState): string {
    if (ui.selectedSalvoId == null) return ''
    const ms = state.missiles.filter(m =>
      m.side === 'player' && m.salvoId === ui.selectedSalvoId && m.phase !== 'dead')
    if (ms.length === 0) return ''

    const avgLock = ms.reduce((a, m) => a + Math.max(0, Math.min(1, m.lock)), 0) / ms.length
    const boost = ms.filter(m => m.phase === 'boost').length
    const ball = ms.length - boost
    const phaseTxt = [
      boost > 0 ? tf('sv.boost', { n: boost }) : '',
      ball > 0 ? tf('sv.ballistic', { n: ball }) : '',
    ].filter(Boolean).join(' · ')
    const autonomous = ms.every(m => m.autonomous === true)

    // čas do cíle: nejkratší odhad přes rakety (vzdálenost / přibližovací rychlost)
    let tt = Infinity
    for (const m of ms) {
      const tgt = state.ships.find(s => s.id === m.targetId && !s.destroyed)
      if (!tgt) continue
      const dx = tgt.pos.x - m.pos.x
      const dy = tgt.pos.y - m.pos.y
      const d = Math.hypot(dx, dy)
      if (d <= 0) { tt = 0; continue }
      const closing = ((m.vel.x - tgt.vel.x) * dx + (m.vel.y - tgt.vel.y) * dy) / d
      if (closing > 1) tt = Math.min(tt, d / closing)
    }
    const ttTxt = Number.isFinite(tt) ? `~${Math.max(1, Math.round(tt))} s` : '—'

    // dosah řízení: nejbližší raketa salvy vůči vlastní lodi
    let minD = Infinity
    if (own && !own.destroyed) {
      for (const m of ms) minD = Math.min(minD, Math.hypot(m.pos.x - own.pos.x, m.pos.y - own.pos.y))
    }
    const inRange = minD < CONTROL_RANGE
    const ctrlRow = autonomous
      ? `<div class="row dim"><span>${t('sv.autonomous')}</span></div>`
      : `<div class="row"><span>${t('sv.control')}</span><span class="${inRange ? 'ok' : 'amber'}">`
        + `${Number.isFinite(minD)
          ? (inRange ? tf('sv.inRange', { d: fmtKm(minD) }) : tf('sv.outRange', { d: fmtKm(minD) }))
          : '—'}</span></div>`

    // přesměrování: vyžaduje vybraný klasifikovaný kontakt + dosah řízení
    const c = ui.targetId != null ? state.contacts.player.find(x => x.shipId === ui.targetId) : undefined
    const tgtShip = c ? state.ships.find(s => s.id === c.shipId) : undefined
    const tgtLabel = c ? popisKontaktu(state, c) : t('sv.selTarget')
    const canRetarget = !!own && !own.destroyed && !!c && c.idQuality >= 1
      && !!tgtShip && !tgtShip.destroyed && !tgtShip.surrendered && inRange
    const title = !c
      ? t('sv.tipPick')
      : c.idQuality < 1
        ? t('sv.tipClassify')
        : tgtShip?.surrendered
          ? t('sv.tipSurrendered')
          : !inRange
            ? t('sv.tipRange')
            : t('sv.tipGo')

    return this.panel('salvo', tf('sv.title', { id: ui.selectedSalvoId }),
      `<div class="row"><span>${t('sv.alive')}</span><b>${ms.length}</b></div>`
      + `<div class="row"><span>${t('sv.avgLock')}</span>`
      + `<b class="${avgLock >= 0.7 ? 'ok' : avgLock >= 0.4 ? 'amber' : 'bad'}">${Math.round(avgLock * 100)} %</b></div>`
      + `<div class="row"><span>${t('sv.phase')}</span><span>${phaseTxt || '—'}</span></div>`
      + `<div class="row"><span>${t('sv.timeToTarget')}</span><span>${ttTxt}</span></div>`
      + ctrlRow
      + `<div class="btnrow"><button data-act="retargetSalvo" title="${esc(title)}"${canRetarget ? '' : ' disabled'}>`
      + `${esc(tf('sv.retarget', { t: tgtLabel }))}</button></div>`)
  }

  /** Tlačítko klínu; u studeného klínu ukazuje, za jak dlouho naskočí. */
  private wedgeOrder(own: ShipState | null | undefined, enabled: boolean, xN: string): string {
    const cold = Math.ceil(own?.wedgeSpinUp ?? 0)
    const full = cold > 0 ? tf('manevry.wedgeIn', { s: cold }).replace(/^./, c => c.toUpperCase())
      : `${t('order.wedge')} ${own?.wedgeOn ? t('state.on') : t('state.off')}`
    const short = cold > 0 ? `${t('order.wedge')} ${cold} s` : t('order.wedge')
    return `<button data-act="wedge" class="${own?.wedgeOn ? 'active' : ''}" title="${esc(t('tip.wedge'))}"${enabled ? '' : ' disabled'}>`
      + `${lbl(full, short)}${xN}</button>`
  }

  /** výzva i v liště rozkazů: na telefonu je panel cíle schovaný v šuplíku */
  private challengeOrder(state: SimState, targetId: number | null): string {
    const tg = state.ships.find(s => s.id === targetId)
    if (!tg?.inspect || tg.side !== 'neutral' || tg.destroyed || state.flags[`halted:${tg.id}`]) return ''
    if (state.pendingComms.some(p => p.targetId === tg.id)) return ''
    return `<button data-act="demandSurrender" class="active" title="${esc(t('manevry.challenge'))}">`
      + `${lbl(esc(t('manevry.challenge')), esc(L('Výzva', 'Hail')))}</button>`
  }

  private panelOrders(state: SimState, own: ShipState | null, ui: UiState): string {
    const hasTarget = ui.targetId != null
    const dis = (cond: boolean): string => (cond ? '' : ' disabled')
    const noShip = !own || own.destroyed
    const canFire = !noShip && hasTarget
    const rolled = own?.rolledTo != null
    // rolovat jde jen proti něčemu: cíl, jinak nějaký nepřátelský kontakt
    const canRoll = !noShip && (rolled || hasTarget || hostileContacts(state).length > 0)
    const def = SHIP_CLASSES[own?.classId ?? '']
    const tubes = def?.tubesPerBroadside ?? 4
    const hiC = Math.max(1, Math.round(tubes / 3))
    const loC = Math.max(1, tubes - hiC)
    const auto = own?.fireControl.mode === 'auto'
    // hromadný výběr: „(×N)" u tlačítek působících na celý výběr
    const selN = ui.selectedShipIds.length
    const xN = selN > 1 ? ` <span class="dim">(×${selN})</span>` : ''

    // čísla mechanik do tooltipů (z defs/constants — žádná magie v textech)
    const fmtM = (km: number): string => {
      const s = (km / 1e6).toFixed(1).replace(/\.0$/, '')
      return getLang() === 'cs' ? s.replace('.', ',') : s
    }
    const mdef = MISSILES['std-shipkiller']
    const envLo = 0.5 * mdef.accelG[0] * G * mdef.driveTime[0] ** 2
    const envHi = 0.5 * mdef.accelG[1] * G * mdef.driveTime[1] ** 2
    const sensM = fmtM(def?.activeSensorRange ?? 5_000_000)
    const tip = {
      intercept: t('tip.intercept'),
      course: t('tip.course'),
      salvo: (n: string): string =>
        tf('tip.salvo', { n, cd: TUBE_COOLDOWN, hi: fmtM(envHi), lo: fmtM(envLo) }),
      pods: t('tip.pods'),
      layered: tf('tip.layered', { lo: loC, hi: hiC }),
      autoFire: t('tip.autoFire'),
      autonomous: t('tip.autonomous'),
      energy: tf('tip.energy', {
        full: Math.round(ENERGY_DECISIVE_RANGE / 1000),
        max: Math.round(ENERGY_MAX_RANGE / 1000), cd: ENERGY_COOLDOWN,
      }),
      jammer: t('tip.jammer'),
      decoy: t('tip.decoy'),
      double: tf('tip.double', { roll: ROLL_TIME }),
      wedge: t('tip.wedge'),
      sensors: tf('tip.sensors', { r: sensM }),
      throttle: t('tip.throttle'),
      formation: t('tip.formation'),
    }

    // stupňovitý přepínač výkonu pohonu 20–120 % (120 = nouzový, červeně)
    const thrNow = own ? Math.round(own.throttle * 100) : null
    const thrBtns = [20, 40, 60, 80, 100, 120].map(v =>
      `<button data-act="throttle:${v}" class="${thrNow === v ? 'active' : ''}${v > 100 ? ' bad' : ''}"`
      + `${dis(!noShip)}>${v}</button>`).join('')
    const throttleSeg = `<span title="${esc(tip.throttle)}">${t('order.throttle')}&nbsp;${thrBtns}&nbsp;%${xN}</span>`

    // skupina FORMACE — aktivní jen s výběrem ≥ 2 ovladatelných lodí
    const selOthers = ui.selectedShipIds.filter(id => id !== ui.ownShipId)
      .map(id => state.ships.find(s => s.id === id))
      .filter((s): s is ShipState => !!s && !s.destroyed)
    const canForm = !noShip && selN >= 2 && selOthers.length > 0
    const kindActive = (k: string): boolean => canForm
      && selOthers.every(s => s.formation?.kind === k && s.formation.leaderId === ui.ownShipId)
    const noneActive = canForm && selOthers.every(s => !s.formation)
    const formBtn = (act: string, label: string, active: boolean): string =>
      `<button data-act="formation:${act}" class="${active ? 'active' : ''}"${dis(canForm)}>${label}</button>`
    const formationSeg = `<span class="obg" title="${esc(tip.formation)}">${lbl(t('order.formation'), t('order.formationShort'))}`
      + formBtn('wall', lbl(t('formation.wall'), 'Σ'), kindActive('wall'))
      + formBtn('vee', lbl(t('formation.vee'), 'V'), kindActive('vee'))
      + formBtn('dispersed', lbl(t('formation.dispersed'), '◦'), kindActive('dispersed'))
      + formBtn('none', '—', noneActive)
      + xN
      + `</span>`

    // VELENÍ ESKADRY: doktríny palby pro hromadný výběr — bez ručního
    // klikání cílů ve velkých bitvách. Viditelné od 3 ovladatelných lodí.
    const fleetCount = controllableShips(state).length
    const selShips = ui.selectedShipIds
      .map(id => state.ships.find(s => s.id === id))
      .filter((s): s is ShipState => !!s && !s.destroyed)
    const allMode = (m: string): boolean =>
      selShips.length > 0 && selShips.every(s => s.fireControl.mode === m)
    const squadPods = selShips.reduce((n, s) => n + s.pods, 0)
    const squadTips: Record<string, string> = {
      fleetNearest: t('tip.fleetNearest'),
      fleetBiggest: t('tip.fleetBiggest'),
      fleetSpread: t('tip.fleetSpread'),
      fleetFocus: t('tip.fleetFocus'),
      fleetHold: t('tip.fleetHold'),
      fleetSalvo: t('tip.fleetSalvo'),
      fleetAlpha: t('tip.fleetAlpha'),
      fleetPods: t('tip.fleetPods'),
    }
    const squadSeg = fleetCount >= 3
      ? `<span class="obg" title="${esc(t('tip.squadHdr'))}">${lbl(t('order.squad'), t('order.squadShort'))}`
        + `<button data-act="fleetNearest" class="${allMode('nearest') ? 'active' : ''}" title="${esc(squadTips.fleetNearest)}"${dis(!noShip)}>${lbl(t('squad.nearest'), t('squad.nearestShort'))}</button>`
        + `<button data-act="fleetBiggest" class="${allMode('biggest') ? 'active' : ''}" title="${esc(squadTips.fleetBiggest)}"${dis(!noShip)}>${lbl(t('squad.biggest'), t('squad.biggestShort'))}</button>`
        + `<button data-act="fleetSpread" class="${allMode('spread') ? 'active' : ''}" title="${esc(squadTips.fleetSpread)}"${dis(!noShip)}>${lbl(t('squad.spread'), t('squad.spreadShort'))}</button>`
        + `<button data-act="fleetSalvo" title="${esc(squadTips.fleetSalvo)}"${dis(canFire)}>${lbl(t('squad.salvo'), 'S⊞')}</button>`
        + `<button data-act="fleetAlpha" title="${esc(squadTips.fleetAlpha)}"${dis(canFire)}>${lbl(t('squad.alpha'), t('squad.alphaShort'))}</button>`
        + `<button data-act="fleetPods" title="${esc(squadTips.fleetPods)}"${dis(squadPods > 0)}>${lbl(t('squad.pods'), 'P⇒')}</button>`
        + `<button data-act="fleetFocus" title="${esc(squadTips.fleetFocus)}"${dis(canFire)}>${lbl(t('squad.focus'), t('squad.focusShort'))}</button>`
        + `<button data-act="fleetHold" title="${esc(squadTips.fleetHold)}"${dis(!noShip)}>${lbl(t('squad.hold'), '✋')}</button>`
        + xN
        + `</span>`
      : ''

    // výška: v prvních misích se nenabízí, dokud ji nepřinese sama bitva
    const nalet = own?.nav?.kind === 'intercept' ? own.nav.dz ?? 0 : 0
    const vyskaBtn = (act: RozkazVysky, znak: string, jde: boolean, active = false): string =>
      `<button data-act="${act}" class="${active ? 'active' : ''}" title="${esc(t(`plot3d.tip.${act}`))}"`
      + ` aria-label="${esc(t(`plot3d.${act}`))}"${dis(jde)}>${lbl(t(`plot3d.${act}`), znak)}</button>`
    const vyskaSeg = nabizetVysku(state)
      ? `<span class="obg">${lbl(t('plot3d.rozkazy'), t('plot3d.rozkazyShort'))}`
        + vyskaBtn('dzShora', ZNAK_VYSKY.dzShora, canFire, nalet > 0)
        + vyskaBtn('dzZdola', ZNAK_VYSKY.dzZdola, canFire, nalet < 0)
        + vyskaBtn('dzSrovnat', ZNAK_VYSKY.dzSrovnat, canFire)
        + vyskaBtn('dzRovina', ZNAK_VYSKY.dzRovina, !noShip && jdeDoRoviny(own!))
        + `${xN}</span>`
      : ''

    // vodorovná command lišta: [pohyb] | [palba] | [obrana/EMCON]
    // progres přebíjení šachet jako tenká linka pod tlačítky
    const ready = own ? 1 - Math.min(1, own.tubeCooldown / TUBE_COOLDOWN) : 1
    const cdTip = own && own.tubeCooldown > 0
      ? tf('ord.cdReload', { s: Math.ceil(own.tubeCooldown) }) : t('ord.cdReady')
    const cdLine = `<div class="ob-cd ${ready >= 1 ? '' : 'amber'}" title="${esc(cdTip)}">`
      + `<i style="width:${Math.round(ready * 100)}%"></i></div>`
    // od mise 4 je napřed plán pro celou flotilu, jednotlivé rozkazy pod ním jdou rozbalit
    const plany = nabizetPlany(state)
    const lodiPlanu = selN > 1 ? selN : fleetCount
    const cilPl = plany ? cilPlanu(state, controllableShips(state), ui.targetId) : null
    const cilK = cilPl === null ? undefined : state.contacts.player.find(c => c.shipId === cilPl)
    const cilJm = cilK ? esc(popisKontaktu(state, cilK)) : ''
    const cilL = cilK && cilK.idQuality >= 1 ? state.ships.find(l => l.id === cilPl) : undefined
    const cilPov = cilL?.personality ? esc(t(`manevry.velitel.${cilL.personality}`)) : ''
    const planSeg = plany
      ? `<div class="ob-plany"><span class="ob-plan-h">${t('plan.h')}${cilJm ? `<b>${cilJm}</b>` : ''}${cilPov ? `<i>${cilPov}</i>` : ''}</span>`
        + PLANY.filter(p => p !== 'kleste' || fleetCount > 1).map(p =>
          `<button data-act="plan:${p}" class="${ui.plan === p ? 'active' : ''}" title="${esc(t(`plan.tip.${p}`))}"${dis(!noShip && jdePlan(p, lodiPlanu, cilPl, true))}>`
          + `<b>${t(`plan.${p}`)}</b><small>${t(`plan.kr.${p}`)}</small></button>`).join('')
        + `</div><div class="ob-vic" data-fold="detailOpen"><span class="fold-mark">${this.folds.detailOpen ? '▾' : '▸'}</span> ${t('plan.detail')}</div>`
      : ''
    if (plany && !this.folds.detailOpen) return this.panel('orders', t('panel.orders'), planSeg + cdLine, t('ord.footer'))
    return this.panel('orders', t('panel.orders'),
      planSeg + `<div class="ob">`
      + `<span class="obg">`
      + this.challengeOrder(state, ui.targetId)
      + `<button data-act="intercept" title="${esc(tip.intercept)}"${dis(canFire)}>${lbl(t('order.intercept'), t('order.interceptShort'))}${xN}</button>`
      + `<button data-act="course" title="${esc(tip.course)}" class="${ui.courseMode ? 'active' : ''}"${dis(!noShip)}>${ui.courseMode ? lbl(t('order.courseActive'), t('order.courseActiveShort')) : `${lbl(t('order.course'), t('order.courseShort'))}${xN}`}</button>`
      + throttleSeg
      + `<button data-act="selectMode" class="${ui.selectMode ? 'active' : ''}" `
      + `title="${esc(t('tip.selectMode'))}">${t('order.selectMode')}</button>`
      + `</span>`
      + `<span class="obg">`
      + `<button data-act="salvo2" title="${esc(tip.salvo('2'))}"${dis(canFire && (own?.missiles ?? 0) > 0)}>${lbl(`${t('order.salvoLayered')} 2`, 'S2')}</button>`
      + `<button data-act="salvo4" title="${esc(tip.salvo('4'))}"${dis(canFire && (own?.missiles ?? 0) > 0)}>${lbl(`${t('order.salvoLayered')} 4`, 'S4')}</button>`
      + `<button data-act="salvoFull" title="${esc(tip.salvo(tf('tip.salvoAll', { n: tubes })))}"${dis(canFire && (own?.missiles ?? 0) > 0)}>${t('order.salvoFull')}</button>`
      + `<button data-act="salvoLayered" title="${esc(tip.layered)}"${dis(canFire && (own?.missiles ?? 0) > 0)}>${lbl(`${t('order.salvoLayered')} ${loC}+${hiC}`, `${loC}+${hiC}`)}</button>`
      + `<button data-act="salvoDouble" title="${esc(tip.double)}"${dis(canFire && (own?.missiles ?? 0) > 0 && !rolled)}>${lbl(t('order.salvoDouble'), t('order.salvoDoubleShort'))}</button>`
      + `<button data-act="launchPods" title="${esc(tip.pods)}"${dis(canFire && (own?.pods ?? 0) > 0)}>${lbl(`${t('order.launchPods')} ${own?.pods ?? 0}×6`, `P${own?.pods ?? 0}`)}</button>`
      + `<button data-act="autonomous" class="${ui.autonomousMode ? 'active' : ''}" title="${esc(tip.autonomous)}"${dis(!noShip)}>`
      + `${ui.autonomousMode ? lbl(t('order.autonomous'), t('order.autonomousShort')) : lbl(t('order.guided'), t('order.guidedShort'))}</button>`
      + `<button data-act="escortJammer" class="${ui.escortJammerMode ? 'active' : ''}" title="${esc(tip.jammer)}"${dis(!noShip)}>${lbl(t('order.escortJammer'), t('order.escortJammerShort'))}</button>`
      + `<button data-act="autoFire" class="${auto ? 'active' : ''}" title="${esc(tip.autoFire)}"${dis(canFire || auto)}>${lbl(`${t('order.autoFire')} ${auto ? t('state.on') : t('state.off')}`, t('order.autoFire'))}${xN}</button>`
      + `</span>`
      + `<span class="obg">`
      + `<button data-act="energy" title="${esc(tip.energy)}"${dis(canFire)}>${lbl(t('order.energy'), '⚡')}</button>`
      + `<button data-act="roll" class="${rolled ? 'active' : ''}" title="${esc(t('tip.roll'))}"${dis(canRoll)}>`
      + `${lbl(`${t('order.roll')}`, '⟳')}${xN}</button>`
      + `<button data-act="deployDecoy" title="${esc(tip.decoy)}"${dis(!noShip && (own?.decoys ?? 0) > 0)}>`
      + `${lbl(`${t('order.decoy')} (${own?.decoys ?? 0})`, `◎${own?.decoys ?? 0}`)}</button>`
      + this.wedgeOrder(own, !noShip, xN)
      + `<button data-act="sensors" class="${own?.activeSensors ? 'active' : ''}" title="${esc(tip.sensors)}"${dis(!noShip)}>${lbl(`${t('order.sensors')} ${own?.activeSensors ? t('state.on') : t('state.off')}`, t('order.sensorsShort'))}${xN}</button>`
      + `</span>`
      + vyskaSeg
      + (fleetCount > 1 ? formationSeg : '')
      + squadSeg
      + `</div>`
      + cdLine,
      t('ord.footer'))
  }

  private panelObjectives(state: SimState): string {
    const rows = state.objectives.map(o => {
      const mark = o.state === 'done' ? '■' : o.state === 'failed' ? '✗' : '□'
      // texty cílů se překládají dle (scenarioId, id) — fallback český text
      return `<div class="obj ${o.state}">${mark} ${esc(objectiveText(state.scenarioId, o.id, o.text))}</div>`
    }).join('')
    // průběh „drž pozici“ i mimo mapu
    const holds = holdRows(state).map(h =>
      `<div class="obj obj-hold${h.inside ? '' : ' dim'}">⏱ ${esc(h.text)}</div>`).join('')
    return this.panel('objectives', t('panel.objectives'), rows + holds || '<div class="dim">—</div>')
  }

  /** komunikační log — poslední 2 hlášky s avatary (kind 'comm') */
  private panelComms(): string {
    const rows = this.commLog.slice(0, 2).map(c => {
      return `<div class="comm-row">${avatarHtml(c.speaker)}`
        + `<div class="comm-body"><div class="comm-name">${esc(speakerName(c.speaker))} <span class="dim">[${fmtTime(c.t)}]</span></div>`
        + `<div class="comm-text">${esc(c.text)}</div></div></div>`
    }).join('')
    return this.panel('comms', t('panel.comms'), rows || `<div class="dim">${t('comms.none')}</div>`)
  }

  private panelLog(): string {
    const rows = this.log.slice(0, 6).map(l =>
      `<div class="${l.warn ? 'ev-warn' : ''}">[${fmtTime(l.t)}] ${esc(l.text)}</div>`,
    ).join('')
    return this.panel('log', t('panel.log'),
      `<div id="log">${rows || `<div class="dim">${t('log.none')}</div>`}</div>`)
  }
}
