/**
 * Hangár — vloží do obrazovky otáčecí 3D loď v zadaném stavu. Dokud se three.js
 * a model nestáhnou, a pokud se to nepovede, zůstává na místě obrázek lodi.
 * Uklízí po sobě sám: jakmile prvek zmizí ze stránky, uvolní grafickou paměť.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { Scenario, Side } from '../../sim/types'
import { t, tf } from '../i18n'
import { jeTelefon, maGrafiku } from './grafika'
import { jizvyLodi } from './jizvy'
import { Kvalita, NEUNOSNE } from './kvalita'
import { BEZ_POSKOZENI, jePoskozena, poskozeniZeStavu, type Poskozeni } from './poskozeni'
import { MODELY, zarStrany } from './pravidla'
import { lodMise, stavZeScenare, stranaTridy } from './lodMise'
import type { Hangar3D } from './scena'

export interface VolbyHangaru {
  classId: string
  strana?: Side
  /** jméno lodi: podle něj se hledají stopy z minulé mise */
  jmeno?: string
  stav?: Poskozeni
}

const STYL = `.hangar{position:relative;height:min(230px,44vh);margin:0 0 10px;border:1px solid #2a5a2e;background:#04080a;overflow:hidden}
.hangar>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9;transition:opacity .4s}
.hangar>canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;opacity:0;transition:opacity .4s}
.hangar>canvas:active{cursor:grabbing}
.hangar.hotovo>canvas{opacity:1}.hangar.hotovo>img{opacity:0}
.hangar>div{position:absolute;left:10px;right:10px;bottom:6px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 12px;pointer-events:none;font-size:11px;color:#8fbf90;text-shadow:0 0 3px #000,0 1px 5px #000}
.hangar b{color:#d8b34f;letter-spacing:1px}.hangar .tah{visibility:hidden}.hangar.hotovo .tah{visibility:visible}
body.phone .hangar{height:min(190px,48vh)}`

function postavStyl(): void {
  if (document.getElementById('hangar-styl')) return
  const s = document.createElement('style')
  s.id = 'hangar-styl'
  s.textContent = STYL
  document.head.appendChild(s)
}

/** loď do prvku; `obrazek` = náhradní obrázek z public/img bez přípony */
export function vlozHangar(kam: Element | null, v: VolbyHangaru, obrazek?: string): void {
  if (!kam || !(v.classId in MODELY)) return
  postavStyl()
  const box = document.createElement('div')
  box.className = 'hangar'
  if (obrazek) {
    const img = document.createElement('img')
    img.src = `img/${obrazek}.png`
    img.alt = ''
    img.onerror = () => img.remove()
    box.append(img)
  }
  const stav = v.stav ?? BEZ_POSKOZENI
  const jizvy = v.jmeno ? jizvyLodi(v.jmeno, v.classId) : null
  const popis = document.createElement('div')
  const vlevo = document.createElement('span')
  const jmeno = document.createElement('b')
  jmeno.textContent = v.jmeno ?? ''
  const pozn = jePoskozena(stav) ? tf('hangar.poskozena', { n: Math.round(stav.trup * 100) }) : jizvy ? t('hangar.jizvy') : ''
  vlevo.append(jmeno, pozn ? ` ${pozn}` : '')
  const tah = document.createElement('span')
  tah.className = 'tah'
  tah.textContent = t('hangar.tahni')
  popis.append(vlevo, tah)
  box.append(popis)
  kam.replaceChildren(box)
  void rozjed(box, v, stav, jizvy).catch(() => { box.classList.remove('hotovo') })
}

async function rozjed(box: HTMLElement, v: VolbyHangaru, poskozeni: Poskozeni, jizvy: Poskozeni | null): Promise<void> {
  // obrazovka se nejdřív ukáže; stahovat se začne, jen když na ní hráč zůstane
  await new Promise(r => setTimeout(r, 250))
  if (!box.isConnected || !maGrafiku()) return
  const klid = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const telefon = jeTelefon()
  const { Hangar3D } = await import('./scena')
  if (!box.isConnected) return
  const platno = document.createElement('canvas')
  platno.setAttribute('aria-hidden', 'true')
  box.insertBefore(platno, box.lastChild)
  const h = new Hangar3D(platno, import.meta.env.BASE_URL, telefon, klid)
  try {
    const seed = [...(v.jmeno ?? v.classId)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7)
    await h.priprav({ model: MODELY[v.classId], zar: zarStrany(v.strana ?? stranaTridy(v.classId)), poskozeni, jizvy, seed })
    smycka(box, platno, h, telefon)
  } catch (e) { h.zlikviduj(); throw e }
}

function smycka(box: HTMLElement, platno: HTMLCanvasElement, h: Hangar3D, telefon: boolean): void {
  const vynutit = maGrafiku.vynutit()
  const kvalita = new Kvalita(telefon ? 1 : 0) // plátno je malé, ostrost stojí málo
  let rozmer = ''
  let cas = 0
  let minule = performance.now()
  const konec = (): void => { box.classList.remove('hotovo'); h.zlikviduj() }
  platno.addEventListener('webglcontextlost', () => { box.classList.remove('hotovo') })
  // zkušební snímek: první platí za nahrání do grafiky, měří se až druhý
  const gl = platno.getContext('webgl2')!
  const snimek = (dt: number): void => {
    const novy = `${box.clientWidth}x${box.clientHeight}x${kvalita.stupen}`
    if (novy !== rozmer) { rozmer = novy; h.velikost(box.clientWidth, box.clientHeight, kvalita.stupen) }
    h.snimek(cas, dt)
  }
  snimek(0)
  const od = performance.now()
  snimek(0)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  if (performance.now() - od > NEUNOSNE && !vynutit) { konec(); return }
  box.classList.add('hotovo')
  const krok = (ted: number): void => {
    if (!box.isConnected) { konec(); return }
    const ms = ted - minule
    // stačí třicet snímků za sekundu, hangár nemá honit větrák
    if (ms < 30) { requestAnimationFrame(krok); return }
    minule = ted
    if (!document.hidden) {
      const dt = Math.min(0.12, ms / 1000)
      cas += dt
      // strop 30 snímků posouvá i práh pomalosti
      if (!vynutit && kvalita.zmer(ms - 16) === 'vzdat') { konec(); return }
      try { snimek(dt) } catch { konec(); return }
    }
    requestAnimationFrame(krok)
  }
  requestAnimationFrame(krok)
}

/** příprava mise: hráčova loď ve stavu, v jakém misi opravdu začíná */
export function hangarMise(kam: Element | null, sc: Scenario, obrazky: Record<string, string>): void {
  const lod = lodMise(sc)
  if (!lod) return
  vlozHangar(kam, {
    classId: lod.classId, strana: lod.side, jmeno: lod.name, stav: poskozeniZeStavu(stavZeScenare(lod)),
  }, obrazky[lod.classId] ?? obrazky[SHIP_CLASSES[lod.classId].hullCode])
}
