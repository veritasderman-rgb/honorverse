/**
 * Bootstrap UI vrstvy: bridge → plot → panely → controller,
 * briefing overlay na start (pauza), win/lose overlay dle outcome.
 */
import { zapisSkore } from './ui/mapa/skore'
import { inject } from '@vercel/analytics'
import { SimBridge } from './worker/bridge'
import { TacticalPlot } from './ui/plot'
import { startFleetView } from './ui/fleetview'
import { sceneFor } from './ui/scenes'
import { Panels, SHIP_IMAGES, esc, fmtTime, type HudView } from './ui/panels'
import { MobileHud } from './ui/mobileHud'
import { TutorialView } from './ui/tutorialView'
import { BojovaKamera } from './ui/bojkamera'
import { hangarMise, vlozHangar } from './ui/bojkamera/hangar'
import { ulozJizvy } from './ui/bojkamera/jizvy'
import { track } from './ui/analytics'
import { analyticsConfigured, initAnalytics, openConsentSettings, refreshConsentBanner } from './ui/consent'
import { clearVoLinesQueue, configureVoLines, stopVoLines, voLinesOnEvents } from './ui/voLines'
import { fmtDec, fmtNum, getLang, setLang, t, t as tr, tf, toggleLang } from './ui/i18n'
import { missionBriefing, missionTitle, objectiveText } from './data/briefings'
import { upravText } from './data/oblouk/varianty'
import { shipClassLore, shipClassName } from './data/shipsEn'
import type { CombatStats } from './ui/combatStats'
import { UIController } from './ui/input'
import { AudioManager } from './ui/audio'
import { SCENARIOS } from './data/missions'
import { SHIP_CLASSES } from './data/defs'
import {
  buildSkirmish, fleetTotal, RANGE_PRESETS, SKIRMISH_CLASSES, SKIRMISH_CLASSES_ENEMY, VOLITELE_POVAHY,
  type SkirmishConfig,
} from './data/skirmish'
import {
  applyVeterancy, loadFleet, recordMissionResult, resetFleet, tierOf,
} from './ui/fleetlog'
import { afterMission, beforeMission, type AfterScene } from './ui/posadka/prubeh'
import { showCrewScreen } from './ui/posadka/obrazovka'
import { loadCrew, resetCrew } from './ui/posadka/stav'
import { applyCrew } from './ui/posadka/vliv'
import {
  applyLoadout, LOADOUTS, loadPreset, presetById, savePreset, type LoadoutId,
} from './data/loadout'
import { applyBonusRewards } from './data/rewards'
import { cinematicLines, defeatGeneric, missionStory } from './data/story'
import { isMissionUnlocked } from './data/campaign'
import { ukazMapu } from './ui/mapa'
import { crossingBonus, scoreMission } from './sim/score'
import { isValidMissionSave, SAVE_VERSION } from './sim/saveGuard'
import {
  fetchRank, fetchTop, rankSummary, submitScore,
} from './ui/leaderboard'
import { checkNickname, isValidEmail } from './ui/leaderboardRules'
import { leaderTable } from './ui/leaderboardView'
import type { Scenario, SimEvent, SimState, Personality } from './sim/types'
import { VO_SILENT } from './data/voSilent'
import { localizeEventText } from './data/localizeEvent'
import { applyDok, nactiDok, zrusDok } from './ui/mezimise/dok'
import { dokProMisi, uzavriMisi, vypluj, vyprav, zrusTazeni } from './ui/mezimise/tazeni'
import { shrnutiTrasy } from './ui/mapa/logistika'
import { zapisTrosky } from './ui/mapa/trosky'
import { dokNabizi, shrnutiDoku, ukazDok } from './ui/mezimise/dokObrazovka'
import { aplikujPostoj, POSTOJE, postojKlic, type Postoj } from './ui/mezimise/postoj'
import { OvladaniPohledu } from './ui/plot3d/ovladani'
import { PrevahaPruh } from './ui/mezimise/prevahaPruh'
import { denniScenar, jeDenni, jeVolnaBitva } from './ui/mezimise/denniScenar'
import { POSLEDNI_MISE, ukazZaver } from './ui/mezimise/zaver'
import { ukazDenni, type StartDenni } from './ui/mezimise/denniObrazovka'
import { prectiVyzvu } from './ui/vyzva'
import { bitvaBezi, bitvaSkoncila, novaBitva, odvetaBitvy, sledujBitvu, vyzvyVolneBitvy } from './ui/mezimise/bitva'

// Initialize Vercel Web Analytics
inject()

// GA4 + lišta souhlasu; jazyk je hotový už při importu i18n modulu.
initAnalytics()

const canvas = document.getElementById('plot') as HTMLCanvasElement
const plotContainer = document.getElementById('plot-container') as HTMLElement
const topbar = document.getElementById('topbar') as HTMLElement

const bridge = new SimBridge()
bridge.lang = getLang() === 'en' ? 'en' : 'cs' // texty simu v jazyce hráče
const plot = new TacticalPlot(canvas)
// zvuk: AudioContext se odemyká prvním gestem (autoplay politika prohlížečů)
const audio = new AudioManager()
audio.setMenuMode(true)
window.addEventListener('pointerdown', () => audio.unlock())
const panels = new Panels(plotContainer, topbar, a => { audio.uiClick(); controller.handleAction(a) }, audio)
// mobilní HUD (M1): stavový prstenec vlastní lodi; aktivní jen na body.phone.
// Composite krmí desktop Panels i mobilní prstenec stejnými snapshoty (HudView).
const mobileHud = new MobileHud(plotContainer)
// tutoriál (guided steps): spotlight + bublina; krmí se stejnými snapshoty
const tutorial = new TutorialView(plotContainer)
// 3D záběr významné salvy; three.js si stáhne sama, až když je co ukázat
const bojkamera = new BojovaKamera(plotContainer, f => controller.setCompression(f))
const prevahaPruh = new PrevahaPruh(plotContainer)
const ovladaniPohledu = new OvladaniPohledu(plotContainer, plot)
const hud: HudView = {
  addEvents: e => {
    const evs = localizeEvents(e)
    panels.addEvents(evs); mobileHud.addEvents(evs); tutorial.addEvents(evs); voLinesOnEvents(evs)
    bojkamera.addEvents(evs)
  },
  update: (s, ui, f) => { panels.update(s, ui, f); mobileHud.update(s, ui, f); tutorial.update(s, ui, f); bojkamera.update(s, ui); prevahaPruh.update(s); ovladaniPohledu.update(s) },
}
/** EN mutace textů eventů (viz data/localizeEvent) — aplikuje se centrálně
 *  před rozdáním do HUD, toastů, logů i tutorialu */
function localizeEvents(events: SimEvent[]): SimEvent[] {
  if (getLang() !== 'en') return events
  return events.map(ev => {
    const en = localizeEventText(ev)
    return en !== ev.text ? { ...ev, text: en } : ev
  })
}

// namluvené hlásky posádky/komunikace (voId na eventech) — sdílí mute a
// hlasitost efektů se zvukem hry
configureVoLines(() => audio.muted, () => audio.sfxVolume)
const controller = new UIController(bridge, plot, hud)

// hook pro smoke testy (Playwright) — čtení stavu plotu a ovládání zvenku
Object.assign(window, { __wob: { plot, controller, bojkamera } })

// kinematické pozadí menu (flotila za soumraku) — běží jen když je vidět
const menuBgCanvas = document.getElementById('menu-bg') as HTMLCanvasElement | null
let stopFleetView: (() => void) | null = null
function setMenuBg(on: boolean): void {
  if (!menuBgCanvas) return
  menuBgCanvas.classList.toggle('on', on)
  if (on && !stopFleetView) stopFleetView = startFleetView(menuBgCanvas)
  else if (!on && stopFleetView) { stopFleetView(); stopFleetView = null }
}

// ---------- odolnost na iOS Safari ----------

// viditelný banner chyb: pád za běhu jinak na mobilu vypadá jako „nic se
// neděje" — takhle jde nahlásit screenshotem
function showError(msg: string): void {
  const bar = document.getElementById('errbar')
  if (!bar) return
  bar.textContent = `CHYBA: ${msg}`
  bar.style.display = 'block'
}
window.addEventListener('error', e => showError(e.message))
window.addEventListener('unhandledrejection', e =>
  showError(e.reason instanceof Error ? e.reason.message : String(e.reason)))

// iOS Safari ignoruje user-scalable=no — nativní pinch-zoom stránky rozbíjí
// hit-testing fixed overlayů (tapy padají mimo tlačítka). Gesta zoomu UI
// blokujeme; pinch-zoom PLOTU řeší vlastní pointer handlery canvasu.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, e => e.preventDefault())
}

/**
 * Robustní tap: iOS při zoomu/scrollu občas nedoručí 'click' — poslouchej
 * i 'pointerup' s debounce, ať se akce nespustí dvakrát.
 */
function onTap(el: Element | null, fn: () => void): void {
  if (!el) return
  let last = 0
  const h = (): void => {
    const now = Date.now()
    if (now - last < 400) return
    last = now
    fn()
  }
  el.addEventListener('pointerup', h)
  el.addEventListener('click', h)
}

// ---------- mobil / tablet ----------

// Detekce telefonu → body.phone (kompaktní mobilní UX). Auto: hrubý ukazatel
// (pointer: coarse) A krátká strana viewportu < 430 px (odliší telefon od
// tabletu). Ruční přepínač 🖐 v topbaru přepíše (localStorage 'wob-mobile').
const MOBILE_KEY = 'wob-mobile'
function detectPhone(): boolean {
  let pref: string | null = null
  try { pref = localStorage.getItem(MOBILE_KEY) } catch { /* noop */ }
  if (pref === '1') return true
  if (pref === '0') return false
  // auto: telefon (hrubý pointer + krátká strana) NEBO úzký viewport ≤ 900 px —
  // body.phone teď řídí celou kompaktní vrstvu (dřív @media max-width:900px),
  // takže musí pokrýt i úzká okna na desktopu, jinak by ztratila kompaktní HUD
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const shortSide = Math.min(window.innerWidth, window.innerHeight)
  return (coarse && shortSide < 430) || window.innerWidth <= 900
}
// Tablet (iPad): hrubý pointer + velká krátká strana (≥ 600 px). Nezávislé na
// body.phone — jen zvětší dotykové cíle. Na šířku iPad drží plné desktop
// rozvržení (panely vidět), na výšku ho doplní kompaktní vrstva (body.phone).
function detectTablet(): boolean {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const shortSide = Math.min(window.innerWidth, window.innerHeight)
  return coarse && shortSide >= 600
}
function applyDeviceClasses(): void {
  document.body.classList.toggle('phone', detectPhone())
  document.body.classList.toggle('tablet', detectTablet())
}
applyDeviceClasses()
// při otočení/resize přehodnoť (ruční volba phone se v detectPhone nepřepisuje;
// tablet je čistě z media/rozměru, takže se smí přehodnotit vždy)
for (const evt of ['resize', 'orientationchange']) {
  window.addEventListener(evt, () => applyDeviceClasses())
}

// analytika: start aplikace (po detekci zařízení, ať je device správně)
track('app_start')

// výsuvné šuplíky HUD sloupců (telefonní breakpoint — z��ložky ◧/◨)
for (const [tabId, hudId] of [['tab-tl', 'hud-tl'], ['tab-tr', 'hud-tr']] as const) {
  const tab = document.getElementById(tabId)
  const hud = document.getElementById(hudId)
  tab?.addEventListener('click', () => {
    const open = hud?.classList.toggle('open') === true
    // otevření jednoho šuplíku zavře druhý (na telefonu se nevejdou oba)
    if (open) {
      const other = hudId === 'hud-tl' ? 'hud-tr' : 'hud-tl'
      document.getElementById(other)?.classList.remove('open')
    }
    tab.classList.toggle('active', open)
  })
}

// wake lock: při běžící misi nenech displej zhasnout (dlouhá komprese času);
// zámek zaniká při schování stránky — po návratu ho obnovíme
let wakeLock: { release(): Promise<void> } | null = null
async function acquireWakeLock(): Promise<void> {
  try {
    const wl = (navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> }
    }).wakeLock
    if (wl && !wakeLock) wakeLock = await wl.request('screen')
  } catch { /* zamítnuto/nepodporováno — nevadí */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void acquireWakeLock()
  else wakeLock = null // systém zámek při schování uvolnil sám
})
window.addEventListener('pointerdown', () => { void acquireWakeLock() }, { once: true })

// service worker (jen produkce): offline hraní + instalace na plochu
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* offline nedostupný */ })
  })
}

let outcomeShown = false
let currentMissionId = ''

function overlay(html: string): HTMLElement {
  const el = document.createElement('div')
  el.className = 'overlay'
  el.innerHTML = `<div class="box">${html}</div>`
  document.body.appendChild(el)
  return el
}

/** pomůcky pro obrazovky posádky */
const uiDeps = { overlay, onTap }

/** onReady po kampaňové přípravě rovnou spustí (briefing byl v přípravě) */
let skipBriefing = false

/** výchozí postoj flotily zvolený v přípravě mise */
let postoj: Postoj = 'vychozi'

/** spustí kampaňovou misi s veteránstvím flotily (C1), loadoutem (B1) a posádkou */
function startCampaignMission(id: string, preset?: LoadoutId): void {
  const sc = SCENARIOS[id]
  if (!sc) { bridge.start(id); return } // fallback (demo scénář ve workeru)
  const clone = applyVeterancy(sc)         // klon s buffy veteránů
  applyLoadout(clone, preset ?? loadPreset()) // + zvolená výzbroj
  applyBonusRewards(clone, loadCleared())  // + kořist z bočních operací (plošiny + lodě)
  const dok = nactiDok(), tazeni = vypluj(id, loadCleared(), dok)
  const vstup = applyCrew(applyDok(clone, dokProMisi(dok, tazeni)), loadCrew()) // dok, volby, zranění, zkušenost
  bridge.startScenario(aplikujPostoj(vyprav(vstup, tazeni, loadCleared(), dok), postoj)) // + trasa a stráže skladů
  tutorial.start(id)                       // guided steps (má-li je mise a nebyl dokončen)
  track('mission_start', { loadout: preset ?? loadPreset() }, id)
}

/** localStorage flag „úvod kampaně už hráč viděl" */
const INTRO_SEEN_KEY = 'wob-campaign-intro-seen'

const introSeen = (): boolean => {
  try { return localStorage.getItem(INTRO_SEEN_KEY) === '1' } catch { return false }
}
const markIntroSeen = (): void => {
  try { localStorage.setItem(INTRO_SEEN_KEY, '1') } catch { /* noop */ }
}

/** localStorage: seznam vyčištěných misí (odemyká další soustavy na mapě) */
const CLEARED_KEY = 'wob-cleared'

function loadCleared(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLEARED_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}
function markCleared(id: string): void {
  const s = new Set(loadCleared())
  s.add(id)
  try { localStorage.setItem(CLEARED_KEY, JSON.stringify([...s])) } catch { /* noop */ }
}

/** testovací režim: odemkne všechny mise na mapě (jen ve vývoji, i ?unlockall=1) */
const UNLOCK_ALL_KEY = 'wob-unlock-all'
function unlockAllOn(): boolean {
  if (!import.meta.env.DEV) return false // v produkci se uložený klíč ignoruje
  try { return localStorage.getItem(UNLOCK_ALL_KEY) === '1' } catch { return false }
}
function setUnlockAll(on: boolean): void {
  try {
    if (on) localStorage.setItem(UNLOCK_ALL_KEY, '1')
    else localStorage.removeItem(UNLOCK_ALL_KEY)
  } catch { /* noop */ }
}
/** odemčení pro účely UI/bootstrapu: test-override NEBO postup kampaně */
function missionAvailable(id: string, cleared: readonly string[]): boolean {
  return unlockAllOn() || isMissionUnlocked(id, cleared)
}

/**
 * Filmové intro (titulní obrazovka): video souboje lodí přes celou obrazovku,
 * epické titulky a voiceover (audio/vo/cinematic-<lang>.mp3, existuje-li).
 * Video jede nejdřív ztlumené pod titulní kartou (autoplay bez zvuku projde
 * všude); zvuk, vyprávění a titulky startuje až tlačítko — uživatelské gesto,
 * po kterém prohlížeče přehrávání se zvukem dovolí. Křížek kdykoli přeskočí.
 */
/** klipy filmového intra — po dojetí se střídají, ať krátká smyčka nebije
 *  do očí; další soubor stačí nahrát do public/vid/ a přidat sem */
const CINE_CLIPS = [
  'vid/intro-battle.mp4', 'vid/intro-battle-2.mp4', 'vid/intro-battle-3.mp4',
  'vid/intro-battle-4.mp4', 'vid/intro-battle-5.mp4',
  'vid/brief-mission02.mp4', 'vid/brief-mission06.mp4',
]

function showCinematicIntro(onDone: () => void): void {
  stopVo()
  const el = document.createElement('div')
  el.id = 'cine'
  el.innerHTML =
    `<video src="${CINE_CLIPS[0]}" muted autoplay playsinline preload="auto"></video>`
    + `<div id="cine-caption"></div>`
    + `<div id="cine-title"><h1>WALL OF BATTLE</h1>`
    + `<div id="cine-enter-row">`
    + `<button class="cine-enter" data-lang="en">ENTER</button>`
    + `<button class="cine-enter" data-lang="cs">VSTUPTE</button>`
    + `</div></div>`
    + `<button id="cine-skip" aria-label="${t('cine.skip')}" title="${t('cine.skip')}">×</button>`
  document.body.appendChild(el)
  const vid = el.querySelector('video')!
  const caption = el.querySelector<HTMLElement>('#cine-caption')!
  audio.duck(true)
  // rotace klipů místo loopu jednoho videa (mute/hlasitost se na elementu drží)
  let clip = 0
  vid.addEventListener('ended', () => {
    clip = (clip + 1) % CINE_CLIPS.length
    vid.src = CINE_CLIPS[clip]
    void vid.play().catch(() => { /* pauza — nevadí, titulky jedou */ })
  })

  // VO se vytváří až po volbě jazyka (ENTER/VSTUPTE) — do té doby ticho
  let vo: HTMLAudioElement | null = null

  const timers: number[] = []
  let finished = false
  const finish = (): void => {
    if (finished) return
    finished = true
    for (const id of timers) clearTimeout(id)
    vo?.pause()
    vid.pause()
    audio.duck(false)
    markIntroSeen()
    el.remove()
    onDone()
  }
  onTap(el.querySelector('#cine-skip'), () => { track('cine_skip'); finish() })

  const LINE_MS = 5200 // jedna věta: nájezd, čtení, odchod (viz CSS animace)
  // vstup = volba jazyka: ENTER (en) / VSTUPTE (cs); volba se uloží
  const enter = (lang: 'cs' | 'en'): void => {
    if (getLang() !== lang) {
      setLang(lang)
      bridge.lang = lang
      applyStaticI18n()
      // lišta se souhlasem vznikla ještě před touhle volbou — přepsat texty
      refreshConsentBanner()
      track('lang_set', { to: lang })
    }
    // VO ve zvoleném jazyce — načítá se až od kliknutí
    const v = new Audio(`audio/vo/cinematic-${lang}.mp3`)
    vo = v
    v.preload = 'auto'
    el.querySelector('#cine-title')?.remove()
    // restart od začátku se zvukem — výbuchy z videa jsou součást zážitku;
    // globální mute a hlasitost efektů ale platí i tady (Codex review)
    vid.muted = audio.muted
    vid.volume = audio.sfxVolume
    v.volume = audio.sfxVolume
    vid.currentTime = 0
    void vid.play().catch(() => { /* blokováno — titulky pojedou i tak */ })
    // play() přímo z kliku — prohlížeče vyžadují user activation; promise
    // si buffering počká sama (Codex review)
    if (!audio.muted) void v.play().catch(() => { /* bez VO */ })
    track('cine_start')
    const lines = cinematicLines()
    lines.forEach((text, i) => {
      timers.push(window.setTimeout(() => {
        caption.textContent = text
        caption.classList.remove('show')
        void caption.offsetWidth // restart CSS animace mezi větami
        caption.classList.add('show')
      }, i * LINE_MS))
    })
    // konec po titulcích; rozehrané vyprávění nechat doznít (tvrdý strop)
    const capEnd = lines.length * LINE_MS + 1200
    timers.push(window.setTimeout(() => {
      if (v.paused || v.ended) { finish(); return }
      v.addEventListener('ended', finish, { once: true })
      timers.push(window.setTimeout(finish, 20_000))
    }, capEnd))
  }
  for (const b of el.querySelectorAll<HTMLElement>('.cine-enter')) {
    onTap(b, () => enter(b.getAttribute('data-lang') === 'cs' ? 'cs' : 'en'))
  }
}

/** úvodní menu: hvězdná mapa kampaně (soustavy = mise), vše ostatní kolem ní */
function showStarMap(): void {
  setMenuBg(false) // mapa kryje celou obrazovku, flotila by se kreslila zbytečně
  // odchod z mapy: další obrazovky mají za zády zase flotilu
  const jinam = (kam: () => void) => (): void => { mapa.zavri(); setMenuBg(true); kam() }
  const znovu = (): void => { mapa.zavri(); showStarMap() }
  // tahové režimy se stahují až na klepnutí; mapa zůstane, dokud nejsou hotové
  const rezim = (jmeno: 'ukazVypravu' | 'ukazPomezi' | 'ukazOperace') => (): void => {
    document.body.classList.add('nacita-rezim')
    import('./ui/rezimy').then(m => jinam(() => m[jmeno]({ ui: uiDeps, zpet: showStarMap, vyzva: vyzva && (vyzva.rezim === 'v') === (jmeno === 'ukazVypravu') ? vyzva : undefined }))(), () => {
      const el = overlay(`<h2>${t('mapa.t.' + { ukazVypravu: 'vyprava', ukazPomezi: 'pomezi', ukazOperace: 'operace' }[jmeno])}</h2><div class="brief">${t('mapa.nestazeno')}</div><button class="ok">OK</button>`)
      onTap(el.querySelector('.ok'), () => el.remove())
    }).finally(() => document.body.classList.remove('nacita-rezim'))
  }
  const save = loadMissionSave()
  const vyzva = prectiVyzvu(location.hash)
  if (vyzva) history.replaceState(null, '', location.pathname + location.search)
  const mapa = ukazMapu({
    splnene: loadCleared(),
    vseOdemceno: unlockAllOn(),
    rozehrana: save && { missionId: save.missionId, t: save.t },
    rezimy: [
      { id: 'btn-vyprava', text: t('mapa.t.vyprava'), karta: { obr: 'img/vyprava/uvod.jpg', popis: t('mapa.r.vyprava') }, akce: rezim('ukazVypravu') },
      { id: 'btn-pomezi', text: t('mapa.t.pomezi'), karta: { obr: 'img/pomezi/uvod.jpg', popis: t('mapa.r.pomezi') }, akce: rezim('ukazPomezi') },
      { id: 'btn-operace', text: t('mapa.t.operace'), karta: { obr: 'img/operace/erupce.jpg', popis: t('mapa.r.operace') }, akce: rezim('ukazOperace') },
    ],
    hrat: [
      { id: 'btn-skirmish', text: t('mapa.volna'), akce: jinam(showSkirmishBuilder) },
      { id: 'btn-daily', text: t('mapa.denni'), akce: jinam(() => ukazDenni(uiDeps, startDenni, showStarMap)) },
      {
        id: 'btn-arcade', text: tf('mapa.arkada', { n: arcadeLeft() }), tip: t('arcade.tip'),
        akce: () => {
          // limit her: bez zbývajících jen vysvětlení, mapa zůstává
          if (consumeArcadePlay()) { jinam(startArcade)(); return }
          const info = overlay(
            `<h2>${t('arcade.noneTitle')}</h2>`
            + `<div class="brief">${esc(t('arcade.none'))}</div>`
            + `<button id="arc-ok">${t('common.ok').toUpperCase()}</button>`,
          )
          info.classList.add('clscard')
          onTap(info.querySelector('#arc-ok'), () => info.remove())
        },
      },
    ],
    zaznamy: [
      ...(loadCleared().includes(POSLEDNI_MISE)
        ? [{ id: 'btn-zaver', text: t('zaver.tlacitko'), akce: jinam(() => ukazZaver(uiDeps, loadCleared(), showStarMap)) }] : []),
      { id: 'btn-crew', text: t('mapa.posadka'), akce: jinam(() => showCrewScreen(uiDeps, loadCleared(), showStarMap)) },
      { id: 'btn-fleet', text: t('mapa.flotila'), akce: jinam(showFleetHall) },
    ],
    nastaveni: [
      { id: 'btn-cine', text: t('mapa.intro'), akce: () => showCinematicIntro(() => { /* zpět na mapu */ }) },
      {
        id: 'btn-lang', text: getLang() === 'cs' ? 'English' : 'Čeština',
        akce: () => {
          track('lang_set', { to: toggleLang() })
          bridge.lang = getLang() === 'en' ? 'en' : 'cs' // příští mise v novém jazyce
          applyStaticI18n()
          refreshConsentBanner() // lišta visí mimo mapu, překreslení ji mine
          znovu()
        },
      },
      ...(analyticsConfigured()
        ? [{ id: 'btn-cookies', text: t('mapa.cookies'), akce: () => openConsentSettings() }] : []),
      ...(import.meta.env.DEV
        ? [{
          id: 'btn-unlock-all', text: t(unlockAllOn() ? 'mapa.odemceno' : 'mapa.odemkni'),
          akce: () => { setUnlockAll(!unlockAllOn()); znovu() },
        }] : []),
    ],
    namluvenyUvod: () => voPlayer('intro'),
    zastavHlas: stopVo,
    vplout: id => { setMenuBg(true); showMissionPrep(id) },
  })
  if (vyzva) rezim(vyzva.rezim === 'v' ? 'ukazVypravu' : 'ukazPomezi')()
}

/** Síň flotily (C1): kariéra vlastních lodí (veteránství) + památník ztrát. */
function showFleetHall(): void {
  const log = loadFleet()
  const active = Object.entries(log.ships).sort((a, b) => b[1].battles - a[1].battles)
  const activeHtml = active.length === 0
    ? `<div class="dim">${esc(t('fh.noVets'))}</div>`
    : active.map(([name, r]) => {
      const tier = tierOf(r.battles)
      const hull = SHIP_CLASSES[r.classId]?.hullCode ?? '?'
      const battles = r.battles === 1 ? t('fh.battle1') : r.battles < 5 ? t('fh.battle2') : t('fh.battle5')
      return `<div class="row"><span>${esc(name)} <span class="dim">(${esc(hull)})</span></span>`
        + `<span class="${tier === 'elite' ? 'ok' : ''}">${t(`fh.tier.${tier}`)} · ${r.battles} ${battles}</span></div>`
    }).join('')
  const lostHtml = log.lost.length === 0
    ? `<div class="dim">${esc(t('fh.noLosses'))}</div>`
    : log.lost.map(l =>
      `<div class="row"><span class="bad">✕ ${esc(l.name)}</span><span class="dim">${esc(SHIP_CLASSES[l.classId]?.hullCode ?? '?')}</span></div>`).join('')

  const el = overlay(
    `<h2>${t('fh.title')}</h2>`
    + `<div class="brief">${tf('fh.intro', { kills: `<b>${log.kills}</b>` })}</div>`
    + `<div class="score-block"><div class="score-total">${t('fh.crews')}</div>${activeHtml}</div>`
    + `<div class="score-block"><div class="score-total">${t('fh.memorial')}</div>${lostHtml}</div>`
    + `<div style="margin-top:14px">`
    + `<button id="fl-back">${t('prep.back')}</button> `
    + `<button id="fl-reset" class="dim">${t('fh.reset')}</button></div>`,
  )
  onTap(el.querySelector('#fl-back'), () => { el.remove(); showStarMap() })
  onTap(el.querySelector('#fl-reset'), () => {
    resetFleet()
    resetCrew() // restart kariéry maže i posádku
    zrusDok()
    zrusTazeni()
    el.remove()
    showFleetHall()
  })
}

/** Stavba volné bitvy (E1): steppery flotil, vzdálenost, seed → BOJ. */
// ---------- ukládání rozehrané mise (lokálně, jeden slot) ----------

/** Save = kompletní SimState (rng i triggery žijí v něm — viz sim/rng.ts);
 *  jen kampaň, skirmish/arkáda jsou krátké. Jeden slot: poslední rozehraná. */
const SAVE_KEY = 'wob-mission-save'
interface MissionSave {
  /** verze formátu — save bez verze/s jinou se zahodí (viz sim/saveGuard.ts) */
  v: number
  missionId: string
  t: number
  savedAt: number
  state: SimState
  /** akumulovaná bojová statistika (skóre/leaderboard) — žije v UI, ne v simu */
  stats?: CombatStats
}
/** statistika čekající na obnovu — onReady ji aplikuje PO svém resetu */
let pendingStatsRestore: CombatStats | null = null

function loadMissionSave(): MissionSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const s: unknown = JSON.parse(raw)
    if (isValidMissionSave(s)) return s as MissionSave
    clearMissionSave() // stará verze / poškozený save — hra nabídne misi od začátku
    return null
  } catch { clearMissionSave(); return null }
}
function clearMissionSave(): void {
  try { localStorage.removeItem(SAVE_KEY) } catch { /* noop */ }
}
/** poslední běžící stav (pro okamžitý save při zavření stránky) */
let runningState: SimState | null = null
let lastAutosaveAt = 0

function autosaveMission(state: SimState): void {
  if (jeVolnaBitva(currentMissionId) || currentMissionId === '' || state.outcome !== 'running') return
  try {
    // events vyprázdnit: snapshotová dávka už je započtená ve statistice
    // i zobrazená — po obnově by se počítala (a ukazovala) podruhé
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: SAVE_VERSION, missionId: currentMissionId, t: state.t, savedAt: Date.now(),
      state: { ...state, events: [] }, stats: controller.stats.report,
    }))
  } catch { /* plné úložiště — zkusíme příště */ }
}

// zavření/schování stránky (mobil: přepnutí aplikace) → okamžitý save
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && runningState) autosaveMission(runningState)
})
window.addEventListener('pagehide', () => { if (runningState) autosaveMission(runningState) })

// ---------- arkáda: okamžitá bitva zblízka s limitem her ----------

/** volných her za session (sessionStorage); bonusy za vyhrané mise navíc */
const ARCADE_FREE_PER_SESSION = 5
const ARCADE_USED_KEY = 'wob-arcade-used'   // sessionStorage — spotřeba v session
const ARCADE_BONUS_KEY = 'wob-arcade-bonus' // localStorage — +1 za vyhranou misi kampaně

const arcadeUsed = (): number => {
  try { return Number(sessionStorage.getItem(ARCADE_USED_KEY)) || 0 } catch { return 0 }
}
const arcadeBonus = (): number => {
  try { return Number(localStorage.getItem(ARCADE_BONUS_KEY)) || 0 } catch { return 0 }
}
/** kolik arkádových her ještě zbývá (základ session + trvalé bonusy) */
const arcadeLeft = (): number =>
  Math.max(0, ARCADE_FREE_PER_SESSION - arcadeUsed()) + arcadeBonus()

/** odměna za vyhranou kampaňovou misi: +1 arkádová hra (trvalá) */
function grantArcadeBonus(): void {
  try { localStorage.setItem(ARCADE_BONUS_KEY, String(arcadeBonus() + 1)) } catch { /* noop */ }
}

/** odečte jednu hru (nejdřív session základ, pak bonusy); false = vyčerpáno */
function consumeArcadePlay(): boolean {
  if (arcadeUsed() < ARCADE_FREE_PER_SESSION) {
    try { sessionStorage.setItem(ARCADE_USED_KEY, String(arcadeUsed() + 1)) } catch { /* noop */ }
    return true
  }
  if (arcadeBonus() > 0) {
    try { localStorage.setItem(ARCADE_BONUS_KEY, String(arcadeBonus() - 1)) } catch { /* noop */ }
    return true
  }
  return false
}

/** náhodné sestavy arkády — malé flotily, ať je bitva čitelná a rychlá */
const ARCADE_PRESETS: Array<{ player: Record<string, number>; enemy: Record<string, number> }> = [
  { player: { 'dd-vichr': 2 }, enemy: { 'dd-cadiz': 2 } },
  { player: { 'cl-sokol': 1, 'dd-vichr': 1 }, enemy: { 'cl-sevilla': 1, 'dd-cadiz': 1 } },
  { player: { 'ca-bastion': 1 }, enemy: { 'cl-sevilla': 2 } },
  { player: { 'bc-praporec': 1 }, enemy: { 'ca-burgos': 1, 'dd-cadiz': 2 } },
]

/** start arkády: náhodná sestava zblízka (1,5 M km), bez briefingu — rovnou boj */
function startArcade(): void {
  const preset = ARCADE_PRESETS[Math.floor(Math.random() * ARCADE_PRESETS.length)]
  track('arcade_start', { left: arcadeLeft() })
  setMenuBg(false)
  skipBriefing = true
  bridge.startScenario(buildSkirmish({
    player: { ...preset.player }, enemy: { ...preset.enemy },
    rangeKm: 1_500_000, seed: Math.floor(Math.random() * 1e9),
  }))
}

/**
 * Karta třídy lodi: ilustrace, plný typ (Lehký křižník…), jméno třídy,
 * parametry a lore. Otevírá se ze stavby bitvy klepnutím na název typu;
 * vrství se NAD aktuální overlay (ten zůstává).
 */
function showClassCard(classId: string): void {
  const def = SHIP_CLASSES[classId]
  if (!def) return
  const img = SHIP_IMAGES[classId] ?? SHIP_IMAGES[def.hullCode]
  const lore = shipClassLore(def)
  const kv: [string, string][] = [
    [t('cls.tonnage'), `${fmtNum(def.tonnage / 1000)} kt`],
    [t('cls.maxAccel'), `${def.maxAccelG} g`],
    [t('cls.tubes'), String(def.tubesPerBroadside)],
    [t('cls.cmL'), String(def.cmLaunchers)],
    [t('cls.pdlc'), String(def.pdlcClusters)],
    [t('cls.sidewalls'), String(def.sidewallStrength)],
  ]
  const el = overlay(
    (img ? `<div id="clscard-lod"><img class="clscard-img" src="img/${esc(img)}.png" alt="" onerror="this.remove()"></div>` : '')
    + `<h2>${esc(t(`hull.${def.hullCode}`))}</h2>`
    + `<div class="dim">${esc(shipClassName(def))} · ${esc(def.hullCode)}</div>`
    + `<div class="cls-table clscard-table">`
    + kv.map(([k, v]) => `<span class="dim">${esc(k)}</span><span>${esc(v)}</span>`).join('')
    + `</div>`
    + (lore ? `<div class="cls-lore">${esc(lore)}</div>` : '')
    + `<div style="margin-top:12px"><button id="clscard-close">${t('clscard.close')}</button></div>`,
  )
  el.classList.add('clscard')
  vlozHangar(el.querySelector('#clscard-lod'), { classId }, img)
  onTap(el.querySelector('#clscard-close'), () => el.remove())
}

/** start denní bitvy (stejné složení pro všechny, viz data/skirmish) */
function startDenni(s: StartDenni): void {
  setMenuBg(false)
  const sc = novaBitva(denniScenar(s.bitva), s)
  bridge.startScenario(sc)
  track('mission_start', {}, 'skirmish')
}

/** poslední sestava volné bitvy, ať ji hráč po každé bitvě nestaví znovu */
const SESTAVA_KEY = 'wob-skirmish-sestava'
function nactiSestavu(): Partial<Pick<SkirmishConfig, 'player' | 'enemy' | 'rangeKm'>> {
  try {
    const x = JSON.parse(localStorage.getItem(SESTAVA_KEY) ?? 'null') as Partial<SkirmishConfig> | null
    const lode = (o: unknown, tridy: readonly string[]): Record<string, number> | null => {
      if (!o || typeof o !== 'object') return null
      const v = Object.fromEntries(Object.entries(o).filter(([k, n]) => tridy.includes(k) && Number.isInteger(n) && n >= 0 && n <= 12)) as Record<string, number>
      return fleetTotal(v) > 0 ? v : null
    }
    const player = lode(x?.player, SKIRMISH_CLASSES), enemy = lode(x?.enemy, SKIRMISH_CLASSES_ENEMY)
    if (!player || !enemy || !RANGE_PRESETS.some(r => r.km === x?.rangeKm)) return {}
    return { player, enemy, rangeKm: x!.rangeKm! }
  } catch { return {} }
}
function ulozSestavu(c: SkirmishConfig): void {
  try { localStorage.setItem(SESTAVA_KEY, JSON.stringify({ player: c.player, enemy: c.enemy, rangeKm: c.rangeKm })) } catch { /* plno */ }
}

function showSkirmishBuilder(): void {
  const cfg: SkirmishConfig = {
    player: { 'ca-bastion': 1, 'dd-vichr': 2 },
    enemy: { 'ca-burgos': 1, 'dd-cadiz': 2 },
    rangeKm: 6_000_000,
    seed: Math.floor(Math.random() * 1e9),
    ...nactiSestavu(),
  }
  let povaha: Personality | 'nahodna' = 'nahodna'
  const clsRow = (side: 'player' | 'enemy', cls: string): string => {
    const hull = SHIP_CLASSES[cls]?.hullCode ?? '?'
    const def = SHIP_CLASSES[cls]
    const nm = def ? shipClassName(def) : cls
    // plný název typu (Lehký křižník…) místo kódu; klepnutí otevře kartu třídy
    // jméno třídy viditelně v řádku — tooltip na dotyku neexistuje
    return `<div class="sk-row">`
      + `<button class="sk-name" data-clscard="${esc(cls)}" title="${esc(nm)} — ${esc(t('sk.detailTip'))}">`
      + `${esc(t(`hull.${hull}`))}<span class="sk-cls">${esc(nm)}</span></button>`
      + `<button class="sk-step" data-sk="dec" data-side="${side}" data-cls="${cls}">−</button>`
      + `<span class="sk-n" id="sk-${side}-${cls}">${cfg[side][cls] ?? 0}</span>`
      + `<button class="sk-step" data-sk="inc" data-side="${side}" data-cls="${cls}">+</button>`
      + `</div>`
  }
  const col = (side: 'player' | 'enemy', title: string): string =>
    `<div class="sk-col"><div class="sk-col-h">${title}</div>`
    + (side === 'enemy' ? SKIRMISH_CLASSES_ENEMY : SKIRMISH_CLASSES).map(c => clsRow(side, c)).join('')
    + `<div class="sk-total">${t('sk.total')} <b id="sk-total-${side}">${fleetTotal(cfg[side])}</b></div></div>`
  const ranges = RANGE_PRESETS.map((r, i) =>
    `<button class="sk-range${r.km === cfg.rangeKm ? ' active' : ''}" data-km="${r.km}">${esc(t(`sk.range${i}`))}</button>`).join('')

  const el = overlay(
    `<h2>${t('sk.title')}</h2>`
    + `<div class="sk-grid">${col('player', t('sk.yours'))}${col('enemy', t('sk.enemy'))}</div>`
    + `<div class="sk-opts"><span>${t('sk.distance')}</span> ${ranges}</div>`
    + `<div class="sk-opts"><span>${t('plan.velitel')}</span> ${(['nahodna', ...VOLITELE_POVAHY] as const).map(p => `<button class="sk-povaha${p === povaha ? ' active' : ''}" data-povaha="${p}" title="${esc(t(`plan.vel.tip.${p}`))}">${t(`plan.vel.${p}`)}</button>`).join('')}</div>`
    + `<div class="sk-opts"><span>Seed:</span> <b id="sk-seed">${cfg.seed}</b> `
    + `<button id="sk-dice" title="${esc(t('sk.dice'))}">🎲</button></div>`
    + `<div id="sk-vyzva"></div>`
    + `<div class="dole" style="margin-top:14px">`
    + `<button id="sk-fight">${t('sk.fight')}</button> `
    + `<button id="sk-back">${t('prep.back')}</button></div>`
    + `<div id="sk-warn" class="dim" style="margin-top:8px"></div>`,
  )

  const refresh = (): void => {
    for (const side of ['player', 'enemy'] as const) {
      for (const c of (side === 'enemy' ? SKIRMISH_CLASSES_ENEMY : SKIRMISH_CLASSES)) {
        const n = el.querySelector(`#sk-${side}-${c}`)
        if (n) n.textContent = String(cfg[side][c] ?? 0)
      }
      const tot = el.querySelector(`#sk-total-${side}`)
      if (tot) tot.textContent = String(fleetTotal(cfg[side]))
    }
    const ok = fleetTotal(cfg.player) > 0 && fleetTotal(cfg.enemy) > 0
    const fight = el.querySelector<HTMLButtonElement>('#sk-fight')!
    fight.disabled = !ok
    el.querySelector('#sk-warn')!.textContent = ok ? '' : t('sk.warn')
  }

  // delegace kliknutí (steppery, vzdálenost) — jeden posluchač na overlay
  el.addEventListener('click', e => {
    const t = (e.target as Element).closest<HTMLElement>('[data-sk],[data-km],[data-clscard],[data-povaha]')
    if (!t) return
    if (t.dataset.povaha) {
      povaha = t.dataset.povaha as typeof povaha
      el.querySelectorAll('.sk-povaha').forEach(b => b.classList.toggle('active', b === t))
      return
    }
    const card = t.getAttribute('data-clscard')
    if (card) { showClassCard(card); return }
    const km = t.getAttribute('data-km')
    if (km) {
      cfg.rangeKm = Number(km)
      el.querySelectorAll('.sk-range').forEach(b =>
        b.classList.toggle('active', b.getAttribute('data-km') === km))
      return
    }
    const sk = t.getAttribute('data-sk')
    if (sk === 'inc' || sk === 'dec') {
      const side = t.getAttribute('data-side') as 'player' | 'enemy'
      const cls = t.getAttribute('data-cls')!
      const cur = cfg[side][cls] ?? 0
      cfg[side][cls] = Math.max(0, Math.min(12, cur + (sk === 'inc' ? 1 : -1)))
      refresh()
    }
  })
  onTap(el.querySelector('#sk-dice'), () => {
    cfg.seed = Math.floor(Math.random() * 1e9)
    el.querySelector('#sk-seed')!.textContent = String(cfg.seed)
  })
  const vyzvy = vyzvyVolneBitvy(el.querySelector<HTMLElement>('#sk-vyzva')!, () => cfg.rangeKm)
  onTap(el.querySelector('#sk-back'), () => { el.remove(); showStarMap() })
  onTap(el.querySelector('#sk-fight'), () => {
    if (fleetTotal(cfg.player) === 0 || fleetTotal(cfg.enemy) === 0) return
    el.remove()
    setMenuBg(false)
    ulozSestavu(cfg)
    bridge.startScenario(vyzvy.start({ ...cfg, povaha: povaha === 'nahodna' ? VOLITELE_POVAHY[cfg.seed % VOLITELE_POVAHY.length] : povaha }))
    track('mission_start', {}, 'skirmish')
  })
  refresh()
}

/** úvodní scéna mise (public/img/<hodnota>, bez přípony je to png) */
const MISSION_SCENES: Record<string, string> = {
  mission00: 'scene-dd-patrol',
  mission01: 'scene-dd-patrol',      // královský DD na celní hlídce
  mission02: 'scene-convoy',
  mission03: 'scene-qship',          // obchodník odhaluje skrytý arzenál (Mercator!)
  mission04: 'scene-imperial-ca',    // imperiální křižník zblízka (co Aurora fotí)
  mission05: 'scene-missile-storm',  // královský křižník v raketové bouři (saturace)
  mission06: 'scene-royal-ca',       // Bastion běží domů
  mission07: 'scene-bc-pods',        // bitevní křižník vypouští plošiny (nájezd)
  mission08: 'scene-crossfire',      // křižná palba do otevřeného hrdla (stěna)
  mission09: 'scene-dn-alpha',       // superdreadnought vypouští roje modulů
  mission10: 'scene-shipyard',       // orbitální loděnice — základna Cádiz
  mission11: 'scene-dn-majesty',     // monumentální superdreadnought nad planetou
  // boční operace
  side01: 'scene-junction',          // mezihvězdná křižovatka (kurýr v Pomezí)
  side02: 'scene-battle',
  side03: 'scene-station',
  // mise 12–30: rendery z bojové kamery
  ...Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`mission${12 + i}`, `scene-mission${12 + i}.jpg`])),
}

/**
 * Video briefing per mise (public/vid/<hodnota>.mp4). Každá mise má hook na
 * vlastní video; dokud soubor neexistuje, přehrávač spadne zpět na statickou
 * scénu (MISSION_SCENES). Viz docs/VIDEO_BRIEFINGS.md.
 */
const MISSION_VIDEOS: Record<string, string> = {
  mission00: 'brief-mission00',
  mission01: 'brief-mission01', mission02: 'brief-mission02',
  mission03: 'brief-mission03', mission04: 'brief-mission04',
  mission05: 'brief-mission05', mission06: 'brief-mission06',
  mission07: 'brief-mission07', mission08: 'brief-mission08',
  mission09: 'brief-mission09', mission10: 'brief-mission10',
  mission11: 'brief-mission11',
  side01: 'brief-side01', side02: 'brief-side02', side03: 'brief-side03',
}

/**
 * Media briefingu: přehraje video mise (pokud existuje), jinak statická
 * scéna s Ken Burns pohybem + MLUVÍCÍ ADMIRÁL v okně (vid/admiral.mp4 —
 * smyčka BEZ zvuku; hlas dodává voiceover z audio/vo). Chyba načtení →
 * graceful fallback na obrázek/nic. Vrací element k vložení, nebo null.
 */
function briefingMedia(id: string): HTMLElement | null {
  const scene = MISSION_SCENES[id]
  const makeImg = (): HTMLImageElement | null => {
    if (!scene) return null
    const img = document.createElement('img')
    img.className = 'brief-img kb' // kb = Ken Burns pan/zoom (filmový prolog)
    img.src = `img/${/\.\w+$/.test(scene) ? scene : `${scene}.png`}`
    img.alt = ''
    img.onerror = () => img.remove()
    return img
  }
  // okno s admirálem: smyčka bez zvuku (originální stopu nahrazuje VO);
  // když soubor chybí, okno se tiše uklidí
  const makeAdmiral = (): HTMLElement => {
    const box = document.createElement('div')
    box.className = 'brief-admiral'
    const v = document.createElement('video')
    v.src = 'vid/admiral.mp4'
    v.autoplay = true
    v.muted = true
    v.loop = true
    v.setAttribute('playsinline', '')
    v.controls = false
    v.addEventListener('error', () => box.remove())
    const tag = document.createElement('div')
    tag.className = 'brief-admiral-tag'
    tag.textContent = t('brief.admiral')
    box.append(v, tag)
    void v.play?.().catch(() => { /* autoplay blokován */ })
    return box
  }
  const vid = MISSION_VIDEOS[id]
  if (vid) {
    const v = document.createElement('video')
    v.className = 'brief-vid'
    v.src = `vid/${vid}.mp4`
    v.autoplay = true
    v.muted = true
    v.loop = true
    v.setAttribute('playsinline', '')
    v.controls = false
    if (scene) v.poster = `img/${scene}.png`
    // video chybí/nejde přehrát → statická scéna s admirálem (nebo nic)
    v.addEventListener('error', () => {
      const wrap = document.createElement('div')
      wrap.className = 'brief-scene'
      const img = makeImg()
      if (img) wrap.appendChild(img)
      wrap.appendChild(makeAdmiral())
      if (v.parentElement) v.replaceWith(wrap)
      else v.remove()
    })
    void v.play?.().catch(() => { /* autoplay blokován — poster zůstává */ })
    return v
  }
  const img = makeImg()
  if (!img) return null
  const wrap = document.createElement('div')
  wrap.className = 'brief-scene'
  wrap.append(img)
  // němý admirál bez namluveného briefingu by jen otvíral pusu
  if (Number(id.slice(7)) < 12 || !id.startsWith('mission')) wrap.append(makeAdmiral())
  return wrap
}

// ---------- voiceover (namluvené prology/epilogy misí) ----------

/** právě hrající VO — nový přehrávač či zavření overlaye ho zastaví */
let activeVo: HTMLAudioElement | null = null

/** zastaví aktuální voiceover (volat při START/ZPĚT/odchodu z overlaye) */
function stopVo(): void {
  activeVo?.pause()
  activeVo = null
}

/**
 * Voiceover přehrávač: zkusí `audio/vo/<name>-<lang>.mp3`; dokud soubor
 * neexistuje, nezobrazí se nic (stejný vzor jako video briefing). Po
 * načtení se přehraje sám (overlay se otvírá po uživatelském gestu)
 * a nabídne ⏸/▶ přepínač. Názvy souborů viz docs/VO_SCRIPT.md.
 */
function voPlayer(name: string): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'vo-row'
  wrap.style.display = 'none'
  if (VO_SILENT.has(name)) return wrap // text se změnil, nahrávka ještě ne
  // <audio> s více <source> — prohlížeč si vybere první přehratelný formát
  // (mp3 preferovaný; m4a/wav pro pohodlí při nahrávání)
  const audio = document.createElement('audio')
  audio.preload = 'auto'
  let lastSource: HTMLSourceElement | null = null
  for (const ext of ['mp3', 'm4a', 'wav']) {
    const s = document.createElement('source')
    s.src = `audio/vo/${name}-${getLang()}.${ext}`
    audio.appendChild(s)
    lastSource = s
  }
  const btn = document.createElement('button')
  btn.className = 'vo-btn'
  const setLabel = (): void => { btn.textContent = audio.paused ? t('vo.play') : t('vo.pause') }
  audio.addEventListener('canplaythrough', () => {
    // overlay mezitím zavřený (START/ZPĚT dřív, než se nahrávka donačetla):
    // opožděný start by hrál přes bojiště — odpojený řádek nic nespouští
    if (!wrap.isConnected) return
    if (wrap.style.display !== 'none') return
    stopVo()
    activeVo = audio
    wrap.style.display = 'block'
    void audio.play().catch(() => { /* autoplay blokován — zůstane ▶ */ })
    setLabel()
    track('vo_play', { name })
  }, { once: true })
  for (const ev of ['play', 'pause', 'ended']) audio.addEventListener(ev, setLabel)
  // selhání VŠECH zdrojů hlásí error na posledním <source> — řádek se uklidí
  lastSource?.addEventListener('error', () => wrap.remove())
  btn.addEventListener('click', () => {
    if (audio.paused) { stopVo(); activeVo = audio; void audio.play().catch(() => { /* noop */ }) }
    else audio.pause()
  })
  setLabel()
  audio.load()
  wrap.appendChild(btn)
  return wrap
}

/** briefing skirmishe (bez loadoutu — výzbroj řeší stavba bitvy) */
function showBriefing(sc: Scenario): void {
  const el = overlay(
    `<h2>${esc(sc.title)}</h2>`
    + `<div class="brief">${esc(sc.briefing)}</div>`
    + `<button id="btn-start">${t('prep.start')}</button>`,
  )
  onTap(el.querySelector('#btn-start'), () => {
    el.remove()
    audio.setMenuMode(false)
    controller.setCompression(1)
  })
}

/**
 * Příprava kampaňové mise (B1): scéna + příběh + volba LOADOUTU výzbroje,
 * pak START → sim se postaví s veteránstvím i loadoutem a rovnou běží
 * (žádný druhý briefing). Staví se z klientského SCENARIOS[id].
 */
function showMissionPrep(id: string): void {
  if (!SCENARIOS[id]) { startCampaignMission(id); return }
  // příprava ukazuje loď a texty tak, jak nastoupí (mise 15: Bastion místo Hradby)
  const sc = applyCrew(SCENARIOS[id], loadCrew())
  const prolog = upravText(id, missionStory(id)?.prolog ?? '', sc.flags)
  let sel: LoadoutId = loadPreset()
  const btns = LOADOUTS.map(l =>
    `<button class="ld-btn${l.id === sel ? ' active' : ''}" data-ld="${l.id}">${t(`loadout.${l.id}`)}</button>`).join('')
  const el = overlay(
    `<div id="prep-media"></div>`
    + `<h2>${esc(missionTitle(id, sc.title))}</h2>`
    + (prolog ? `<div class="brief story">${esc(prolog)}</div>` : '')
    + `<div class="brief">${esc(upravText(id, missionBriefing(id, sc.briefing), sc.flags))}</div>`
    + `<div id="prep-lod"></div>`
    + `<div class="ld-row"><span>${t('prep.arms')}:</span> ${btns}</div>`
    + `<div id="ld-desc" class="dim">${t(`loadout.${sel}.desc`)}</div>`
    + `<div class="mz-radek"><span>${t('manevry.postoj.title')}:</span> ` + POSTOJE.map(p =>
      `<button class="${p === postoj ? 'active' : ''}" data-postoj="${p}">${t(postojKlic(p).nazev)}</button>`).join('') + `</div>`
    + `<div id="postoj-popis" class="dim">${t(postojKlic(postoj).popis)}</div>`
    + `<div id="prep-trasa">${shrnutiTrasy(id, loadCleared())}</div>`
    + `<div id="prep-dok"></div>`
    // lišta drží u spodního okraje; rozehraná mise je první, „start" ji maže
    + `<div class="prep-akce">`
    + (loadMissionSave()?.missionId === id
      ? `<button id="btn-resume" class="active">${t('prep.resume')} (${fmtTime(loadMissionSave()!.t)})</button> `
      : '')
    + `<button id="btn-start">${t('prep.start')}</button> `
    + `<button id="btn-prep-back">${t('prep.back')}</button></div>`,
  )
  // co letí z doku; nevyužitý přídel jde ještě utratit
  const dokRadek = (): void => {
    const d = nactiDok()
    const radek = el.querySelector<HTMLElement>('#prep-dok')!
    const co = shrnutiDoku(d, id)
    radek.innerHTML = co || dokNabizi(d, id)
      ? `<div class="mz-radek"><span>${t('mezimise.dok.zDoku')}:</span> ${esc(co || '-')} `
        + `<button id="btn-dok">${t('mezimise.dok.tlacitko')}</button></div>` : ''
    onTap(radek.querySelector('#btn-dok'), () => ukazDok(uiDeps, dokRadek, id))
  }
  dokRadek()
  el.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-postoj]')
    if (!b) return
    postoj = b.dataset.postoj as Postoj
    el.querySelectorAll('[data-postoj]').forEach(x => x.classList.toggle('active', x === b))
    el.querySelector('#postoj-popis')!.textContent = t(postojKlic(postoj).popis)
  })
  // video briefing (nebo statická scéna jako fallback)
  const media = briefingMedia(id)
  if (media) el.querySelector('#prep-media')?.appendChild(media)
  hangarMise(el.querySelector('#prep-lod'), sc, SHIP_IMAGES)
  // namluvený prolog (existuje-li nahrávka — viz docs/VO_SCRIPT.md)
  el.querySelector('h2')?.after(voPlayer(`${id}-prolog`))
  el.addEventListener('click', e => {
    const t = (e.target as Element).closest<HTMLElement>('[data-ld]')
    if (!t) return
    sel = t.getAttribute('data-ld') as LoadoutId
    el.querySelectorAll('.ld-btn').forEach(b =>
      b.classList.toggle('active', b.getAttribute('data-ld') === sel))
    el.querySelector('#ld-desc')!.textContent = tr(`loadout.${sel}.desc`)
  })
  onTap(el.querySelector('#btn-prep-back'), () => { stopVo(); el.remove(); showStarMap() })
  onTap(el.querySelector('#btn-start'), () => {
    stopVo()
    savePreset(sel)
    el.remove()
    setMenuBg(false)
    clearMissionSave()           // nový start = starý rozehraný save neplatí
    // rozhovor a volba posádky, teprve pak start
    beforeMission(uiDeps, id, loadCleared(), () => {
      skipBriefing = true        // briefing byl tady — onReady rovnou spustí
      startCampaignMission(id, sel)
    })
  })
  // pokračování rozehrané mise: obnova kompletního stavu simu z localStorage
  onTap(el.querySelector('#btn-resume'), () => {
    const save = loadMissionSave()
    if (!save || save.missionId !== id) return
    stopVo()
    el.remove()
    setMenuBg(false)
    skipBriefing = true
    pendingStatsRestore = save.stats ?? null
    track('mission_resume', { t: Math.round(save.t) }, id)
    bridge.restore(save.state)
  })
}

/** localStorage klíče formuláře žebříčku */
const NICK_KEY = 'wob-nickname'
const EMAIL_KEY = 'wob-email'

const loadPref = (key: string): string => {
  try { return localStorage.getItem(key) ?? '' } catch { return '' }
}
const savePref = (key: string, v: string): void => {
  try { localStorage.setItem(key, v) } catch { /* noop */ }
}

/** příčina zániku rakety → i18n klíč (rozpad obrany v rozboru) */
const CAUSE_KEYS: Record<string, string> = {
  cm: 'loss.cm', pdlc: 'loss.pdlc', wedge: 'loss.wedge', decoy: 'loss.decoy',
  ecm: 'loss.ecm', dud: 'loss.dud', link: 'loss.link', fizzle: 'loss.fizzle',
}

/** top 2 příčiny z rozpadu (např. „protirakety 12, bodová obrana 5") */
function causeBreakdown(rec: Record<string, number>): string {
  return Object.entries(rec)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k, v]) => `${CAUSE_KEYS[k] ? t(CAUSE_KEYS[k]) : k} ${v}`)
    .join(', ')
}

/** rozhodující faktor bitvy — i18n klíč věty „proč to dopadlo takhle" (D1) */
function decisiveFactor(
  win: boolean, r: CombatStats, succ: number, defPct: number, ownLoss: number,
): string {
  if (win) {
    if (succ >= 30 && r.ourLaunched >= 6) return 'aa.v.winSalvos'
    if (defPct >= 60 && r.incLaunched >= 6) return 'aa.v.winScreen'
    if (ownLoss === 0) return 'aa.v.winClean'
    return 'aa.v.winFast'
  }
  if (r.incLaunched === 0 && ownLoss === 0) return 'aa.v.loseOrders'
  if (r.incHits >= 3) return 'aa.v.loseLeaks'
  if (succ < 12 && r.ourLaunched >= 6) return 'aa.v.loseRange'
  if (ownLoss > 0) return 'aa.v.loseLosses'
  return 'aa.v.loseOdds'
}

/** After-action rozbor (D1): co se stalo a co o výsledku rozhodlo */
function afterActionHtml(state: SimState, r: CombatStats): string {
  if (r.ourLaunched === 0 && r.incLaunched === 0) return '' // bez boje nemá smysl
  const win = state.outcome === 'win'
  const succ = r.ourLaunched > 0 ? Math.round((100 * r.ourHits) / r.ourLaunched) : 0
  const ownLoss = state.ships.filter(s => s.side === 'player' && s.destroyed).length
  const foeKilled = state.ships.filter(s => s.side === 'enemy' && s.destroyed).length
  const defPct = r.incLaunched > 0 ? Math.round((100 * r.incKilled) / r.incLaunched) : 0
  const defParts = causeBreakdown(r.incLoss)
  const verdict = t(decisiveFactor(win, r, succ, defPct, ownLoss))
  return `<div class="score-block aa">`
    + `<div class="score-total">${t('aa.title')}</div>`
    + `<div class="row"><span>${t('aa.ourFire')}</span><span>${tf('aa.ourFireVal', { l: r.ourLaunched, h: r.ourHits, p: succ })}</span></div>`
    + (r.incLaunched > 0
      ? `<div class="row"><span>${t('aa.ourDefense')}</span><span>${tf('aa.ourDefenseVal', { k: r.incKilled, l: r.incLaunched, p: defPct })}${defParts ? ` · ${esc(defParts)}` : ''}</span></div>`
      : '')
    + (r.incHits > 0 ? `<div class="row"><span>${t('aa.hitsOnUs')}</span><span class="bad">${r.incHits}</span></div>` : '')
    + `<div class="row"><span>${t('aa.balance')}</span><span>${tf('aa.balanceVal', { k: foeKilled, o: ownLoss })}</span></div>`
    + `<div class="row"><span><b>${t('aa.decisive')}</b></span><span class="${win ? 'ok' : 'bad'}">${esc(verdict)}</span></div>`
    + `</div>`
}

function showOutcome(state: SimState, talk: AfterScene | null = null): void {
  const win = state.outcome === 'win'
  // vyčištěná kampaňová mise odemkne další soustavu na mapě (ne volná bitva)
  if (win && currentMissionId && !jeVolnaBitva(currentMissionId)) markCleared(currentMissionId)
  const objs = state.objectives.map(o => {
    const mark = o.state === 'done' ? '■' : o.state === 'failed' ? '✗' : '□'
    return `<div class="obj ${o.state}">${mark} ${esc(objectiveText(currentMissionId, o.id, o.text))}</div>`
  }).join('')

  // skóre mise (jen výhra) — deterministické z průběhu
  const stats = controller.stats.scoring
  const score = scoreMission({
    missionId: currentMissionId,
    outcome: state.outcome === 'win' ? 'win' : 'lose',
    t: state.t,
    objectivesDone: state.objectives.filter(o => o.state === 'done').length,
    ownLosses: state.ships.filter(s => s.side === 'player' && s.destroyed).length,
    launched: stats.ourLaunched,
    hits: stats.ourHits,
  })
  // křížení T: body za zásahy do hrdla (kampaň skóre nemění, má pevné stropy)
  const krizeni = win && jeVolnaBitva(currentMissionId) ? crossingBonus(controller.stats.report.ourThroat) : 0
  if (krizeni > 0) {
    score.breakdown.push({ label: 'křížení T', points: krizeni, key: 'crossing' })
    score.total += krizeni
  }
  // výzva volné/denní bitvy: násobič a zápis pokusu (kampaně se netýká)
  const bitva = jeVolnaBitva(currentMissionId) ? bitvaSkoncila(state, score.total) : null
  if (bitva) score.total = bitva.skore
  if (win && !jeVolnaBitva(currentMissionId)) zapisSkore(currentMissionId, score.total)
  // analytika: výsledek mise (anonymně — viz docs/ANALYTICS.md)
  track('mission_end', {
    win,
    t: Math.round(state.t),
    score: score.total,
    launched: stats.ourLaunched,
    hits: stats.ourHits,
    own_losses: state.ships.filter(s => s.side === 'player' && s.destroyed).length,
  }, jeDenni(currentMissionId) ? 'skirmish' : currentMissionId)

  // volná bitva nemá skóre do žebříčku (jen rozbor + skóre pro info)
  const isSkirmish = currentMissionId === 'skirmish'
  const denni = jeDenni(currentMissionId)
  // do žebříčku z denní bitvy jen započítaný pokus
  const bezZebricku = isSkirmish || (denni && !bitva?.zapocitany)
  // řádek skóre: překlad dle stabilního klíče složky (fallback český label)
  const scoreLine = (l: (typeof score.breakdown)[number]): string =>
    tf(`score.${l.key}`, { n: l.key === 'difficulty' ? fmtDec(l.n ?? 1) : l.n ?? 0 })
  const scoreHtml = win
    ? `<div class="score-block">`
      + `<div class="score-total">${t('outcome.score')}: <b>${score.total}</b></div>`
      + score.breakdown.map(l =>
        `<div class="row"><span>${esc(scoreLine(l))}</span><span class="${l.points >= 0 ? 'ok' : 'bad'}">${l.points >= 0 ? '+' : ''}${l.points}</span></div>`).join('')
      + (bezZebricku ? '' :
        `<div class="lb-form">`
        + `<input id="lb-nick" maxlength="24" placeholder="${esc(t('lb.nickPh'))}" value="${esc(loadPref(NICK_KEY))}">`
        + `<input id="lb-email" maxlength="254" placeholder="${esc(t('lb.emailPh'))}" value="${esc(loadPref(EMAIL_KEY))}">`
        + `<label class="lb-consent"><input type="checkbox" id="lb-consent"${loadPref(EMAIL_KEY) ? ' checked' : ''}> ${esc(t('lb.consent'))}</label>`
        + `<button id="btn-lb-submit">${t('lb.submit')}</button>`
        + `</div>`
        + `<div id="lb-result" class="lb-box"></div>`)
      + `</div>`
    : ''
  const story = missionStory(currentMissionId)
  let epilog = win ? story?.epilog : (story?.epilogLose ?? (story ? defeatGeneric() : undefined))
  // jméno VO nahrávky epilogu (viz docs/VO_SCRIPT.md): výhra/porážka/konec dle flagu
  let epilogVo = win ? `${currentMissionId}-epilog`
    : (story?.epilogLose ? `${currentMissionId}-epiloglose` : 'defeat-generic')
  // finále s více konci: epilog dle flagu stavu (ending-orders/-spirit/-clean)
  if (win && story?.epilogByFlag) {
    for (const [flag, text] of Object.entries(story.epilogByFlag)) {
      if (state.flags[flag]) { epilog = text; epilogVo = `${currentMissionId}-epilog-${flag}`; break }
    }
  }
  const el = overlay(
    `<h2 class="${win ? 'win' : 'lose'}">${win ? t('outcome.win') : t('outcome.lose')}</h2>`
    + `<div class="brief">${t('outcome.endedAt')} ${fmtTime(state.t)}.</div>`
    + objs
    + afterActionHtml(state, controller.stats.report)
    + scoreHtml
    + (bitva?.html ?? '')
    + (isSkirmish || denni ? '<div id="co-kdyby"></div>' : '')
    + (epilog ? `<div class="brief story story-epilog">${esc(epilog)}</div>` : '')
    + `<div style="margin-top:14px">`
    + (win && !jeVolnaBitva(currentMissionId) && nactiDok() ? `<button id="btn-dok" class="active">${t('mezimise.dok.tlacitko')}</button> ` : '')
    + (win && currentMissionId === POSLEDNI_MISE ? `<button id="btn-zaver" class="active">${t('zaver.tlacitko')}</button> ` : '')
    + (talk ? `<button id="btn-talk">${t('crew.talk')}</button> ` : '')
    + (isSkirmish ? `<button id="btn-odveta" class="active">${t('plan.ck.odveta')}</button> ` : '')
    + `<button id="btn-again">${t('outcome.again')}</button> `
    + `<button id="btn-menu">${t('outcome.missionSelect')}</button>`
    + `</div>`,
  )
  const kdyby = el.querySelector<HTMLElement>('#co-kdyby')
  if (kdyby && bridge.scenar) ukazCoKdyby(kdyby, bridge.scenar, state)
  // namluvený epilog (existuje-li nahr��vka)
  if (epilog) el.querySelector('.story-epilog')?.before(voPlayer(epilogVo))

  // odeslání do žebříčku + top 10 + „chybí ti X bodů"
  const submitBtn = el.querySelector<HTMLButtonElement>('#btn-lb-submit')
  onTap(submitBtn, () => {
    const result = el.querySelector<HTMLElement>('#lb-result')!
    const nick = (el.querySelector<HTMLInputElement>('#lb-nick')?.value ?? '').trim()
    const email = (el.querySelector<HTMLInputElement>('#lb-email')?.value ?? '').trim()
    const consent = el.querySelector<HTMLInputElement>('#lb-consent')?.checked === true
    const nickErr = checkNickname(nick)
    if (nickErr) {
      result.innerHTML = `<span class="bad">${esc(t(nickErr === 'chars' ? 'lb.errNickChars' : 'lb.errNick'))}</span>`
      return
    }
    if (email && !consent) {
      result.innerHTML = `<span class="bad">${esc(t('lb.errConsent'))}</span>`
      return
    }
    if (email && !isValidEmail(email)) {
      result.innerHTML = `<span class="bad">${esc(t('lb.errEmail'))}</span>`
      return
    }
    savePref(NICK_KEY, nick)
    savePref(EMAIL_KEY, consent ? email : '')
    submitBtn!.disabled = true
    result.innerHTML = `<span class="dim">${esc(t('lb.sending'))}</span>`
    void (async () => {
      const sent = await submitScore({
        mission_id: currentMissionId, nickname: nick,
        email: consent && email ? email : null, consent,
        score: score.total, time_s: Math.max(1, Math.round(state.t)),
        losses: state.ships.filter(s => s.side === 'player' && s.destroyed).length,
        launched: stats.ourLaunched, hits: stats.ourHits,
      })
      if (sent !== 'ok' && denni && sent !== 'limit') {
        // server denní bitvu (zatím) nepřijímá: místní výsledek stačí
        result.innerHTML = `<span class="dim">${esc(t('mezimise.denni.bezServeru'))}</span>`
        return
      }
      if (sent !== 'ok') {
        submitBtn!.disabled = false
        const key = sent === 'limit' ? 'lb.limit' : sent === 'invalid' ? 'lb.invalid' : 'lb.failed'
        result.innerHTML = `<span class="bad">${esc(t(key))}</span>`
        return
      }
      const [top, rank] = await Promise.all([
        fetchTop(currentMissionId, 10), fetchRank(currentMissionId, score.total),
      ])
      result.innerHTML = `<div class="ok">${esc(t('lb.saved'))}</div>`
      if (top && rank) {
        const rankEl = document.createElement('div')
        rankEl.className = 'lb-rank'
        rankEl.textContent = rankSummary(score.total, top, rank.better, rank.total)
        result.append(rankEl, leaderTable(
          ['#', t('hall.captain'), t('hall.points'), t('lb.time'), t('lb.losses')],
          top.map((r, i) => [`${i + 1}.`, r.nickname, r.score, fmtTime(r.time_s), r.losses])))
      } else {
        result.insertAdjacentHTML('beforeend', `<span class="dim">${esc(t('lb.loadFailed'))}</span>`)
      }
    })()
  })
  onTap(el.querySelector('#btn-dok'), () => {
    el.style.display = 'none'
    ukazDok(uiDeps, () => { el.style.display = '' })
  })
  onTap(el.querySelector('#btn-zaver'), () => {
    el.style.display = 'none'
    ukazZaver(uiDeps, loadCleared(), () => { el.style.display = '' })
  })
  // rozhovor posádky po misi: nepřečtený se pustí sám nad výsledkem
  onTap(el.querySelector('#btn-talk'), () => talk?.open())
  if (talk?.unread) talk.open()
  // ZNOVU = reload se stejnou misí (skirmish znovu otevře stavbu bitvy);
  // VÝBĚR MISE = reload bez parametru → menu
  onTap(el.querySelector('#btn-odveta'), () => {
    const sc = bridge.scenar
    if (!sc) return
    el.remove()
    skipBriefing = true
    odvetaBitvy()
    bridge.startScenario(sc)
    track('mission_start', { odveta: 1 }, 'skirmish')
  })
  onTap(el.querySelector('#btn-again'), () => {
    if (isSkirmish) { el.remove(); showSkirmishBuilder(); return }
    if (denni) { el.remove(); ukazDenni(uiDeps, startDenni, showStarMap); return }
    location.href = `${location.pathname}?mission=${encodeURIComponent(currentMissionId)}`
  })
  onTap(el.querySelector('#btn-menu'), () => {
    location.href = location.pathname
  })
}

/** rozbor po volné bitvě: tatáž bitva s ostatními plány, dopočítává se na pozadí */
function ukazCoKdyby(el: HTMLElement, sc: Scenario, konec: SimState): void {
  const radek = (jmeno: string, v: { vyhra: boolean; konec: boolean; lodi: number; z: number; trup: number } | null, moje = false): string =>
    `<div class="ck-radek${moje ? ' ck-moje' : ''}"><b>${esc(jmeno)}</b>`
    + (v ? `<span class="${v.vyhra ? 'ok' : 'bad'}">${t(v.vyhra ? 'plan.ck.vyhra' : v.konec ? 'plan.ck.prohra' : 'plan.ck.cas')}</span>`
      + `<span>${tf('plan.ck.lodi', { n: v.lodi, z: v.z })}</span><i style="--p:${Math.round(v.trup * 100)}%"></i>`
      : `<span class="dim">${t('plan.ck.pocita')}</span>`) + '</div>'
  void import('./ui/coKdyby').then(async m => {
    const hotove = new Map<string, Awaited<ReturnType<typeof m.prehraj>>>()
    const lodi = sc.ships.filter(l => l.side === 'player').length
    const plany = m.HRANE.filter(p => p !== 'kleste' || lodi > 1)
    const kresli = (): void => {
      const serazene = m.serad([...hotove.values()].filter(v => v !== null))
      el.innerHTML = `<div class="score-block"><div class="score-total">${t('plan.ck.h')}</div>`
        + radek(t('plan.ck.ty'), m.shrn('utok', konec), true)
        + serazene.map(v => radek(t(`plan.${v.plan}`), v)).join('')
        + plany.filter(p => !hotove.has(p)).map(p => radek(t(`plan.${p}`), null)).join('')
        + `<div class="dim">${t('plan.ck.pozn')}</div></div>`
    }
    kresli()
    for (const p of plany) {
      const v = await m.prehraj(sc, p, () => new Promise(r => setTimeout(() => r(el.isConnected), 6)))
      if (!v) return
      hotove.set(p, v)
      kresli()
    }
  }).catch(() => { el.remove() })
}

/** pořadí trupů pro volbu HUD (DD a menší → kadetský, od CL plný) */
const HULL_RANK: Record<string, number> = { DD: 1, CL: 2, CA: 3, BC: 4, DN: 5, STN: 5 }

// chyba workeru (neplatný save, pád): hláška hráči + zahodit rozehraný save
let errorShown = false
bridge.onError = reason => {
  if (errorShown) return // worker po výjimce může hlásit opakovaně
  errorShown = true
  // nejdřív zastavit simulaci, jinak ji visibilitychange/pagehide uloží znovu
  runningState = null
  controller.setCompression(0)
  bridge.halt()
  clearMissionSave()
  const key = reason === 'unknownScenario' ? 'save.errScenario' : 'save.errWorker'
  const el = overlay(
    `<h2>${t('save.errTitle')}</h2>`
    + `<div class="brief">${esc(t(key))}</div>`
    + `<button id="save-err-ok">${t('common.ok').toUpperCase()}</button>`,
  )
  el.classList.add('clscard')
  onTap(el.querySelector('#save-err-ok'), () => { el.remove(); errorShown = false; showStarMap() })
}

bridge.onReady = scenario => {
  errorShown = false
  outcomeShown = false
  currentMissionId = scenario.id
  bitvaBezi(scenario.id)
  // hudební sada mise (amb/battle-<id>.mp3); skirmish jede na výchozích stopách
  audio.setMissionMusic(jeVolnaBitva(scenario.id) ? null : scenario.id)
  // kadetský HUD: řídí ho NEJVĚTŠÍ hráčův trup — torpédoborce jedou
  // nalehko, od lehkého křižníku výš plná taktická výbava
  const maxRank = Math.max(0, ...scenario.ships
    .filter(s => s.side === 'player')
    .map(s => HULL_RANK[SHIP_CLASSES[s.classId]?.hullCode ?? ''] ?? 0))
  panels.setSimpleHud(maxRank <= 1)
  stopVoLines()            // čistý start — žádné hlásky z minulé mise
  controller.stats.reset() // bojová statistika (sdílený tracker) — per mise
  // POKRAČOVAT: statistika ze save (jinak by skóre počítalo jen od obnovy)
  if (pendingStatsRestore) { controller.stats.restore(pendingStatsRestore); pendingStatsRestore = null }
  panels.resetStats()      // + HUD logy a rozpracované salvy
  plot.setHyperlimit(scenario.hyperlimit ?? null)
  plot.setEnvironment(scenario.decor, scenario.ambient)
  bojkamera.nadech = scenario.ambient
  plot.setScene(sceneFor(scenario.id, scenario.ambient)) // vizuál mise (hvězda, mlhovina, planety)
  plot.start()
  if (skipBriefing) {
    // kampaň: příprava (příběh + loadout) už proběhla → rovnou do boje
    skipBriefing = false
    audio.setMenuMode(false)
    controller.setCompression(1)
  } else {
    showBriefing(scenario) // skirmish (volná bitva)
  }
}

bridge.onSnapshot = (state, compression) => {
  if (errorShown) return // simulace zastavena po chybě — pozdní snapshot ignorovat
  audio.onSnapshot(state)
  // haptika (mobil): zásah do vlastní lodi krátce zavibruje
  if (state.events.some(e => (e.kind === 'missileHit' || e.kind === 'energyHit') && e.slowdown)) {
    navigator.vibrate?.(40)
  }
  controller.handleSnapshot(state, compression)
  // autosave kampaně (~30 s) + stav pro okamžitý save při zavření stránky
  sledujBitvu(state)
  if (state.outcome === 'running' && !jeVolnaBitva(currentMissionId) && currentMissionId !== '') {
    runningState = state
    if (performance.now() - lastAutosaveAt > 30_000) {
      lastAutosaveAt = performance.now()
      autosaveMission(state)
    }
  }
  if (!outcomeShown && state.outcome !== 'running') {
    outcomeShown = true
    runningState = null
    clearMissionSave() // mise skončila — rozehraný save už neplatí
    controller.setCompression(0)
    // konec mise: čekající hlášky zahodit, ale ROZEHRANOU nechat doznít —
    // závěrečná komunikace (m01-c9 apod.) přichází ve stejném snapshotu
    // jako výhra a stopVoLines() by ji umlčel dřív, než zazní
    clearVoLinesQueue()
    // kariérní deník flotily (C1): jen kampaň, ne volná bitva
    if (!jeVolnaBitva(currentMissionId)) { recordMissionResult(state); ulozJizvy(state) }
    // vyhraná kampaňová mise = +1 arkádová hra (trvalý bonus nad session limit)
    if (!jeVolnaBitva(currentMissionId) && state.outcome === 'win') grantArcadeBonus()
    const talk = !jeVolnaBitva(currentMissionId) && SCENARIOS[currentMissionId]
      ? afterMission(uiDeps, state, currentMissionId, loadCleared())
      : null
    // po vyhrané kampaňové misi nový přídel do doku (starý tím končí)
    if (state.outcome === 'win' && SCENARIOS[currentMissionId]) {
      uzavriMisi(state, currentMissionId, loadCleared()) // + kořist z cesty a přepady skladů
      zapisTrosky(state, currentMissionId)
    }
    showOutcome(state, talk)
    bojkamera.nabidniOkamzik(document.querySelector('#btn-again')?.parentElement ?? null)
  }
}

/** statické texty mimo overlaye (index.html) — přeložit při startu i přepnutí */
function applyStaticI18n(): void {
  const rot = document.getElementById('rotate-hint')
  if (rot) rot.innerHTML = `${esc(t('rotate.title'))}<br>${esc(t('rotate.detail'))}`
}
applyStaticI18n()

// start: ?mission=id přeskočí menu (tlačítko ZNOVU), jinak výběr mise;
// při prvním spuštění kampaně se před výběrem jednou ukáže úvod příběhu
const params = new URLSearchParams(location.search)
// testovací odemčení z URL — jen ve vývoji, v produkci se parametr ignoruje
if (import.meta.env.DEV && params.get('unlockall') === '1') setUnlockAll(true)
const requested = params.get('mission')
// bookmark / ručně upravené ?mission= nesmí přeskočit linii — jen odemčené mise
// (test-override „odemknout vše" tuhle bránu obchází záměrně)
if (requested && SCENARIOS[requested] && missionAvailable(requested, loadCleared())) {
  showMissionPrep(requested)
} else if (!introSeen()) {
  showCinematicIntro(showStarMap)
} else {
  showStarMap()
}
