/**
 * Obrazovka módu Dobývání Pomezí: 3D sektor (nebo plochá náhrada), panel
 * soustavy, výzkum, soupeři a rozhodnutí. Pravidla jsou v src/pomezi, tady se
 * jen kreslí a předávají rozkazy. Bitvu vede tahová obrazovka v src/ui/bitva.
 */
import { posliVyzvu, type Vyzva } from '../vyzva'
import './pomezi.css'
import type { Perk } from '../../bitva/typy'
import { SHIP_CLASSES } from '../../data/defs'
import { shipClassName } from '../../data/shipsEn'
import { silaLodi, silaPevnosti, silyBitvy } from '../../pomezi/boj'
import { BUDOVY, CENA_BUDOVY, CENA_OSADY, CENA_TECHU, KOL_CELKEM, LODE, OBSLUHA, SPRAVA, TECHY, TRIDY, VYDATNOST, VYNOS } from '../../pomezi/data'
import {
  bilance, body, cenaMiru, cenaSkoku, frakce, kapacitaLidi, konecKola, nepratele, obsazeniLide, osad, pokracuj, posli, potrebaSoustav,
  provedBitvu, rozhodniKorist, sesrotuj, silaStrany, trasa, uroven, ustupPredBojem, uzavriMir, vidi, vlastni, volniLide,
  vyzkoumej, zadejLod, zadejStavbu, zasobovane, zbourej,
} from '../../pomezi/pravidla'
import { utoky } from '../../pomezi/hrozby'
import { KONCESE, novaHra, udelKoncesi, type Koncese } from '../../pomezi/svet'
import { bezVelitele, KOLO_POSIL, stylSoupere, tahovaBitva, vysledekTahove, ztraceno, type Odstup } from '../../pomezi/tahova'
import type { Bitva, Budova, Lod, Majitel, Modul, Obtiznost, Soustava, StavPomezi, Strana, Tech, Velikost, VysledekBitvy, Zprava } from '../../pomezi/typy'
import { udalostDle, zvol } from '../../pomezi/udalosti'
import { cekaPovyseni, MISTA_MODULU, MODULY, osadModul, povys } from '../../pomezi/vyzbroj'
import { track } from '../analytics'
import { AudioManager } from '../audio'
import { hrajBitvu } from '../bitva/obrazovka'
import { jeTelefon, maGrafiku } from '../bojkamera/grafika'
import { Kvalita, STUPNE } from '../bojkamera/kvalita'
import { fmtNum, t, tf } from '../i18n'
import { dojed, posunPohled, promitni, SKLON, type Bod, type Platno, type Pohled } from '../mapa/kamera'
import { avatarHtml, esc, SHIP_IMAGES } from '../panels'
import type { UiDeps } from '../posadka/rozhovor'
import { barvaHvezdy, barvaPlanety } from './telesaBarvy'
import { D_MAX, D_MIN, hash, omezPohled, polohaSoustavy } from './geometrie'
import type { Sektor3D } from './scena'
import { nacti, smaz, uloz } from './ulozeni'

export interface VolbyPomezi {
  ui: UiDeps
  /** zpět do hlavního menu */
  zpet: () => void
  vyzva?: Vyzva
}

export const BARVY: Record<Majitel, string> = { hrac: '#58b8ff', dorada: '#ff6a4a', korzari: '#d8b34f', liga: '#7fd87a', nikdo: '#9aa4a8' }
const strana = (k: string): string => t(`pomezi.strana.${k}`)
const trida = (id: string): string => shipClassName(SHIP_CLASSES[id])
const typ = (id: string): string => t(`hull.${SHIP_CLASSES[id].hullCode}`)
const obr = (id: string): string => `img/${SHIP_IMAGES[id]}.png`
const pct = (x: number): number => Math.round(x * 100)
const kol = (n: number): string => (n === 1 ? t('pomezi.kol1') : tf('pomezi.kol', { n }))
const znam = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`)

function hodnota(v: string | number): string {
  if (typeof v === 'number') return String(v)
  if (v.startsWith('@strana:')) return strana(v.slice(8))
  if (v.startsWith('@trida:')) return trida(v.slice(7))
  if (v.startsWith('@budova:')) return t(`pomezi.budova.${v.slice(8)}`)
  if (v.startsWith('@volba:')) return t(`pomezi.ud.${v.slice(7)}`)
  return v
}
export const textZpravy = (z: Zprava): string =>
  tf(`pomezi.d.${z.klic}`, Object.fromEntries(Object.entries(z.v ?? {}).map(([k, v]) => [k, hodnota(v)])))

/** úvod módu: pokračovat, nebo nová hra */
export function ukazPomezi(v: VolbyPomezi): void {
  const save = nacti(), vyz = v.vyzva?.rezim === 'p' ? v.vyzva : null
  let obt: Obtiznost = 'stredni', vel: Velikost = 'mala', kon: Koncese = 'osadnici'
  let seed = Math.floor(Math.random() * 1e6)
  const rada = (co: 'obt' | 'vel', hodnoty: readonly string[], vybrana: string): string => hodnoty.map(h =>
    `<button data-${co}="${h}" class="${h === vybrana ? 'active' : ''}" aria-pressed="${h === vybrana}">${t(`pomezi.${co}.${h}`)}</button>`).join('')
  const el = v.ui.overlay(
    `<div class="pz-uvodni"></div><h2>${t('pomezi.titul')}</h2><div class="brief">${esc(t('pomezi.uvod'))}</div>`
    + (vyz ? `<div class="vy-vyzva"><p>${tf('pomezi.vyzva', { n: vyz.skore, o: t(`pomezi.obt.${vyz.obt}`), v: t(`pomezi.vel.${vyz.vel}`) })}</p><button id="pz-prijmout" class="pz-hlavni">${t('pomezi.prijmout')}</button></div>` : '')
    + (save && !save.konec ? `<button id="pz-dal" class="pz-hlavni">${tf('pomezi.pokracovat', { n: save.kolo })}</button>` : '')
    + `<div class="mz-radek"><span>${t('pomezi.obtiznost')}:</span> ${rada('obt', ['lehka', 'stredni', 'tezka'], obt)}</div>`
    + `<div class="mz-radek"><span>${t('pomezi.velikost')}:</span> ${rada('vel', ['mala', 'velka'], vel)}</div>`
    + `<div class="vy-starty pz-koncese">${KONCESE.map(k => `<button data-kon="${k}" class="${k === kon ? 'active' : ''}" aria-pressed="${k === kon}"><b>${t(`pomezi.kon.${k}`)}</b><small>${t(`pomezi.konP.${k}`)}</small></button>`).join('')}</div>`
    + `<div class="mz-radek"><label for="pz-seed">${t('pomezi.seed')}:</label> <input id="pz-seed" inputmode="numeric" maxlength="9" value="${seed}"></div>`
    + `<div class="dim">${t('pomezi.seedTip')}</div>`
    + (save && !save.konec ? `<div class="dim">${tf('pomezi.zahodit', { n: save.kolo })}</div>` : '')
    + `<div class="pz-dole"><button id="pz-nova">${t('pomezi.nova')}</button> <button id="pz-zpet">${t('pomezi.zpet')}</button></div>`)
  el.classList.add('pz-start')
  el.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-obt],[data-vel],[data-kon]')
    if (!b) return
    if (b.dataset.obt) obt = b.dataset.obt as Obtiznost
    if (b.dataset.vel) vel = b.dataset.vel as Velikost
    if (b.dataset.kon) kon = b.dataset.kon as Koncese
    b.parentElement!.querySelectorAll('button').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)) })
  })
  const nova = (z: number, o: Obtiznost, w: Velikost): StavPomezi => { const s = novaHra(z, o, w); udelKoncesi(s, kon); return s }
  const start = (s: StavPomezi): void => { el.remove(); uloz(s); new Obrazovka(s, v) }
  v.ui.onTap(el.querySelector('#pz-prijmout'), () => { track('mission_start', { vyzva: 1 }, 'skirmish'); start({ ...nova(vyz!.seed, vyz!.obt, vyz!.vel), vyzva: vyz!.skore }) })
  v.ui.onTap(el.querySelector('#pz-dal'), () => start(save!))
  v.ui.onTap(el.querySelector('#pz-zpet'), () => { el.remove(); v.zpet() })
  v.ui.onTap(el.querySelector('#pz-nova'), () => {
    const x = Number(el.querySelector<HTMLInputElement>('#pz-seed')!.value.replace(/\D/g, ''))
    if (Number.isFinite(x)) seed = x
    track('mission_start', {}, 'skirmish')
    start(nova(seed, obt, vel))
  })
}

type Zalozka = 'soustava' | 'vyzkum' | 'souperi' | 'denik'

class Obrazovka {
  private el = document.createElement('div')
  private platno: HTMLCanvasElement
  private znacky: HTMLCanvasElement
  private popisky: HTMLButtonElement[]
  private panel: HTMLElement
  private scena: Sektor3D | null = null
  private p: Platno = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 }
  private ted: Pohled
  private cil: Pohled
  private poloha: (x: Soustava) => Bod
  private vyber: number
  private zalozka: Zalozka = 'soustava'
  private lode = new Set<number>()
  private mirim = false
  private nad: number | null = null
  private hlaska = ''
  private raf = 0
  private minule = 0
  private zavreno = false
  private kresli = true
  private pracuje = false
  private kvalita = new Kvalita(jeTelefon() ? 1 : 0)
  private uklid: (() => void)[] = []

  constructor(private s: StavPomezi, private v: VolbyPomezi) {
    this.poloha = polohaSoustavy(s)
    // první pohled na sektor; `znam` se plní až koncem kola
    if (!s.znam.length) s.znam = [...vidi(s, 'hrac')]
    const doma = vlastni(s, 'hrac')[0] ?? s.soustavy[0]
    this.vyber = doma.id
    const [x, y, z] = this.poloha(doma)
    this.cil = omezPohled({ x: x * 0.25 - 30, y: y * 0.2, z: z * 0.25, d: 960, yaw: 0, sklon: SKLON })
    this.ted = { ...this.cil, d: 1500, yaw: -0.5 }
    this.el.id = 'pomezi'
    this.el.innerHTML = '<canvas class="pz-3d" aria-hidden="true"></canvas><canvas class="pz-znacky" aria-hidden="true"></canvas>'
      + '<div class="pz-uzly"></div><div class="pz-lista"></div><div class="pz-poradi"></div><div class="pz-rada"></div><aside class="pz-panel"></aside>'
      + `<div class="pz-akce"></div>`
    document.body.append(this.el)
    AudioManager.hudba('cruise')
    this.platno = this.el.querySelector('.pz-3d')!
    this.znacky = this.el.querySelector('.pz-znacky')!
    this.panel = this.el.querySelector('.pz-panel')!
    this.popisky = s.soustavy.map(a => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'pz-uzel'
      b.dataset.uzel = String(a.id)
      return b
    })
    this.el.querySelector('.pz-uzly')!.append(...this.popisky)
    this.ovladani()
    this.velikost()
    this.prekresli()
    this.minule = performance.now()
    this.raf = requestAnimationFrame(this.krok)
    void this.zapni3D()
    this.dalsi()
  }

  // ---------- 3D a kreslení ----------

  private async zapni3D(): Promise<void> {
    if (!maGrafiku()) { this.el.classList.add('plocha'); return }
    try {
      const { Sektor3D } = await import('./scena')
      if (this.zavreno) return
      this.scena = new Sektor3D(this.platno, this.s, this.poloha, jeTelefon(), BARVY)
      this.scena.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
      this.srovnej()
      this.el.classList.add('ve3d')
    } catch (e) {
      console.warn('Pomezí: 3D se nepodařilo spustit', e)
      this.bez3D()
    }
  }
  private bez3D(): void {
    this.scena?.zlikviduj()
    this.scena = null
    this.el.classList.remove('ve3d')
    this.el.classList.add('plocha')
    this.kresli = true
  }

  private viditelne(): Lod[] {
    const v = vidi(this.s, 'hrac')
    return this.s.lode.filter(l => l.strana === 'hrac' || v.has(l.kde))
  }
  private srovnano = { x: 0, y: 0, z: 0, d: 0 }
  private srovnej(): void {
    this.scena?.srovnej(this.viditelne(), new Set(this.s.znam), this.ted)
    this.srovnano = { ...this.ted }
  }

  private velikost = (): void => {
    const w = window.innerWidth, h = window.innerHeight
    const tel = document.body.classList.contains('phone')
    const naVysku = h > w
    const pan = this.panel.getBoundingClientRect()
    this.p = tel && naVysku ? { w, h, l: 0, r: 0, t: 44, b: pan.height } : { w, h, l: 0, r: pan.width, t: 44, b: 64 }
    const k = Math.min(2, devicePixelRatio || 1)
    this.znacky.width = w * k
    this.znacky.height = h * k
    this.scena?.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
    this.kresli = true
  }

  private krok = (ted: number): void => {
    if (this.zavreno) return
    this.raf = requestAnimationFrame(this.krok)
    const ms = ted - this.minule
    if (document.hidden || this.el.hidden || ms < 14) return
    this.minule = ted
    const dt = Math.min(0.1, ms / 1000)
    const j = dojed(this.ted, this.cil, dt)
    this.ted = j.v
    const o = this.srovnano
    if (Math.hypot(o.x - this.ted.x, o.y - this.ted.y, o.z - this.ted.z) + Math.abs(o.d - this.ted.d) > 12) this.srovnej()
    if (this.scena) {
      if (this.scena.snimek(this.ted, dt)) this.kresli = true
      const q = maGrafiku.vynutit() ? 'stejne' : this.kvalita.zmer(ms)
      if (q === 'zmena') this.scena.velikost(this.p, STUPNE[this.kvalita.stupen].rozliseni)
      else if (q === 'vzdat') this.bez3D()
    }
    if (j.jede || this.kresli) { this.kresli = false; this.kresliZnacky() }
  }

  /** trasy, území, šipky letů a značky flotil nad obrazem; stejná projekce jako 3D */
  private kresliZnacky(): void {
    const k = this.znacky.width / this.p.w, g = this.znacky.getContext('2d')!
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, this.p.w, this.p.h)
    const s = this.s, zn = new Set(s.znam), vid = vidi(s, 'hrac')
    const q = s.soustavy.map(x => promitni(this.ted, this.p, this.poloha(x)))
    const blizko = Math.max(0, Math.min(1, (this.ted.d - 120) / 200))
    for (const x of s.soustavy) {
      const a = q[x.id]
      if (a.m <= 0) continue
      // svislice k rovině: je poznat, kdo je nahoře a kdo dole
      const [bx, , bz] = this.poloha(x), dole = promitni(this.ted, this.p, [bx, -90, bz])
      if (dole.m > 0) {
        g.strokeStyle = `rgba(110,150,170,${0.2 * blizko})`
        g.lineWidth = 1
        g.setLineDash([2, 4])
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(dole.x, dole.y); g.stroke()
        g.setLineDash([])
        g.beginPath(); g.ellipse(dole.x, dole.y, 9 * dole.m, 9 * dole.m * Math.sin(this.ted.sklon), 0, 0, 7); g.stroke()
      }
      for (const j of this.scena ? [] : x.sousedi) {
        if (j < x.id || q[j].m <= 0 || (!zn.has(x.id) && !zn.has(j))) continue
        const y = s.soustavy[j], nase = x.vlastnik && x.vlastnik === y.vlastnik
        g.strokeStyle = nase ? BARVY[x.vlastnik!] : '#6f8f9f'
        g.globalAlpha = (nase ? 0.55 : 0.3) * (0.35 + 0.65 * blizko)
        g.lineWidth = nase ? 2 : 1
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(q[j].x, q[j].y); g.stroke()
        g.globalAlpha = 1
      }
    }
    const spoj = zasobovane(s, 'hrac')
    for (const x of s.soustavy) {
      const a = q[x.id]
      if (a.m <= 0) continue
      const r = 26 * a.m
      if (x.vlastnik && zn.has(x.id)) {
        const c = BARVY[x.vlastnik], R = r * 1.9
        const gr = g.createRadialGradient(a.x, a.y, r * 0.3, a.x, a.y, R)
        gr.addColorStop(0, `${c}38`); gr.addColorStop(1, `${c}00`)
        g.globalAlpha = blizko
        g.fillStyle = gr
        if (!this.scena) { g.beginPath(); g.ellipse(a.x, a.y, R, R * Math.sin(this.ted.sklon), 0, 0, 7); g.fill() }
        g.strokeStyle = c
        g.lineWidth = 1.5
        // odříznutá soustava má přetržený kruh
        if (x.vlastnik === 'hrac' && !spoj.has(x.id)) { g.strokeStyle = '#ff8d78'; g.setLineDash([10, 9]) }
        g.beginPath(); g.ellipse(a.x, a.y, r, r * Math.sin(this.ted.sklon), 0, 0, 7); g.stroke()
        g.setLineDash([])
        g.globalAlpha = 1
      }
      if ((x.id === this.vyber || x.id === this.nad) && this.ted.d > 170) {
        g.strokeStyle = x.id === this.vyber ? '#eaffea' : '#d8b34f'
        g.lineWidth = 1.5
        g.setLineDash([6, 5])
        g.beginPath(); g.ellipse(a.x, a.y, r * 1.25, r * 1.25 * Math.sin(this.ted.sklon), 0, 0, 7); g.stroke()
        g.setLineDash([])
      }
      if (!this.scena) {
        const c = zn.has(x.id) ? ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6'][Math.floor(hash(`${s.seed}h${x.id}`) * 4)] : '#55636b'
        g.fillStyle = c
        g.shadowColor = c; g.shadowBlur = 14
        g.beginPath(); g.arc(a.x, a.y, Math.max(3, 5 * a.m), 0, 7); g.fill()
        g.shadowBlur = 0
      }
    }
    // lety: vlastní rozkazy i to, co je vidět u cizích
    const lety = new Map<string, { strana: Majitel; body: number[]; n: number }>()
    for (const l of s.lode) {
      if (l.cil === null || (l.strana !== 'hrac' && !vid.has(l.kde))) continue
      const kl = `${l.strana}|${l.kde}|${l.cil}`, je = lety.get(kl)
      if (je) { je.n++; continue }
      lety.set(kl, { strana: l.strana, body: [l.kde, ...trasa(s, l.strana, l.kde, l.cil)], n: 1 })
    }
    if (this.mirim && this.nad !== null) {
      const l = s.lode.find(a => this.lode.has(a.id))
      if (l) lety.set('x', { strana: 'hrac', body: [l.kde, ...trasa(s, 'hrac', l.kde, this.nad)], n: this.lode.size })
    }
    for (const l of lety.values()) {
      // u cizích jen nejbližší skok, dál do karet nevidíme
      const b = (l.strana === 'hrac' ? l.body : l.body.slice(0, 2)).map(i => q[i])
      for (let i = 1; i < b.length; i++) if (b[i - 1].m > 0 && b[i].m > 0) this.sipka(g, b[i - 1], b[i], BARVY[l.strana], i === 1 ? 2.5 : 1.2)
    }
    this.popis(q, zn, vid)
  }

  private sipka(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, c: string, w: number): void {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy)
    if (n < 30) return
    const ux = dx / n, uy = dy / n, o = Math.min(24, n / 4)
    const x0 = a.x + ux * o - uy * 5, y0 = a.y + uy * o + ux * 5, x1 = b.x - ux * o - uy * 5, y1 = b.y - uy * o + ux * 5
    g.strokeStyle = g.fillStyle = c
    g.lineWidth = w
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
    g.beginPath(); g.moveTo(x1 + ux * 9, y1 + uy * 9); g.lineTo(x1 - uy * 5, y1 + ux * 5); g.lineTo(x1 + uy * 5, y1 - ux * 5); g.fill()
  }

  private popis(q: { x: number; y: number; m: number }[], zn: Set<number>, vid: Set<number>): void {
    const cile = new Map(this.s.faze === 'tah' ? utoky(this.s).map(h => [h.kde, h.vyhled]) : [])
    this.s.soustavy.forEach((x, i) => {
      const b = this.popisky[i], a = q[i]
      const mimo = a.m <= 0 || a.x < -60 || a.x > this.p.w - this.p.r + 40 || a.y < 20 || a.y > this.p.h + 40
      b.hidden = mimo
      if (mimo) return
      b.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-22px)`
      const flotily = vid.has(i) ? [...new Set(this.s.lode.filter(l => l.kde === i).map(l => l.strana))] : []
      const html = zn.has(i)
        ? `<i></i><span class="pz-jm">${esc(x.jmeno)}</span><span class="pz-fl">${flotily.map(k =>
          `<em style="color:${BARVY[k]}">▲${this.s.lode.filter(l => l.kde === i && l.strana === k).length}</em>`).join('')}</span>`
        : '<i></i><span class="pz-jm dim">?</span>'
      if (b.dataset.html !== html) { b.dataset.html = html; b.innerHTML = html }
      b.style.setProperty('--c', x.vlastnik && zn.has(i) ? BARVY[x.vlastnik] : '#c5d4dc')
      b.setAttribute('aria-label', zn.has(i) ? `${x.jmeno}, ${x.vlastnik ? strana(x.vlastnik) : t('pomezi.volna')}` : t('pomezi.neznama'))
      b.classList.toggle('vybrany', i === this.vyber)
      const hr = cile.get(i) ?? ''
      if (b.dataset.hrozi !== hr) b.dataset.hrozi = hr
    })
  }

  // ---------- ovládání ----------

  private ovladani(): void {
    const el = this.el, prsty = new Map<number, { x: number; y: number }>()
    let tah = 0, toci = false, start: Pohled | null = null, sev = 0, uhel = 0
    const pozice = (e: PointerEvent): { x: number; y: number } => ({ x: e.clientX, y: e.clientY })
    this.znacky.addEventListener('pointerdown', e => {
      prsty.set(e.pointerId, pozice(e))
      this.znacky.setPointerCapture(e.pointerId)
      toci = e.button === 2 || e.shiftKey
      tah = 0
      if (prsty.size === 2) {
        const [a, b] = [...prsty.values()]
        sev = Math.hypot(a.x - b.x, a.y - b.y); uhel = Math.atan2(b.y - a.y, b.x - a.x); start = { ...this.cil }
      }
    })
    this.znacky.addEventListener('pointermove', e => {
      const a = prsty.get(e.pointerId)
      if (!a) return
      const b = pozice(e), dx = b.x - a.x, dy = b.y - a.y
      prsty.set(e.pointerId, b)
      tah += Math.abs(dx) + Math.abs(dy)
      if (prsty.size === 2 && start) {
        const [m, n] = [...prsty.values()], d = Math.hypot(m.x - n.x, m.y - n.y)
        this.cil = omezPohled({ ...this.cil, d: start.d * sev / Math.max(20, d), yaw: start.yaw - (Math.atan2(n.y - m.y, n.x - m.x) - uhel), sklon: this.cil.sklon + dy * 0.002 })
      } else if (toci) this.cil = omezPohled({ ...this.cil, yaw: this.cil.yaw - dx * 0.006, sklon: this.cil.sklon + dy * 0.005 })
      else this.cil = omezPohled(posunPohled(this.cil, this.p, dx, dy))
      this.ted = { ...this.ted, ...(toci || prsty.size === 2 ? {} : { x: this.cil.x, z: this.cil.z }) }
      this.kresli = true
    })
    const pust = (e: PointerEvent): void => {
      prsty.delete(e.pointerId)
      start = null
      if (tah < 6 && this.mirim && e.type === 'pointerup') { this.mirim = false; this.prekresli() }
    }
    this.znacky.addEventListener('pointerup', pust)
    this.znacky.addEventListener('pointercancel', pust)
    this.znacky.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('wheel', e => {
      if ((e.target as Element).closest('.pz-panel')) return
      e.preventDefault()
      const k = Math.exp(-e.deltaY * 0.0014), d = Math.max(D_MIN, Math.min(D_MAX, this.cil.d / k))
      // kolečko míří na vybranou soustavu, jakmile je kamera nízko
      let n: Pohled = { ...this.cil, d }
      if (k > 1 && d < 420) {
        const [x, y, z] = this.stred(this.vyber), u = 0.22
        n = { ...n, x: n.x + (x - n.x) * u, y: n.y + (y - n.y) * u, z: n.z + (z - n.z) * u }
      }
      this.cil = omezPohled(n)
    }, { passive: false })
    el.addEventListener('click', e => this.klik(e))
    el.addEventListener('pointerover', e => {
      const b = (e.target as Element).closest<HTMLElement>('[data-uzel]')
      const n = b ? Number(b.dataset.uzel) : null
      if (n !== this.nad) { this.nad = n; this.kresli = true; if (this.mirim) this.akce() }
    })
    const klavesa = (e: KeyboardEvent): void => {
      if (this.el.hidden || document.querySelector('.overlay')) return
      if (e.key === 'Escape' && this.mirim) { this.mirim = false; this.prekresli() }
      else if (e.key === 'Enter' && (e.target as Element).tagName !== 'BUTTON') this.kolo()
      else return
      e.stopPropagation()
    }
    window.addEventListener('keydown', klavesa, true)
    window.addEventListener('resize', this.velikost)
    this.uklid.push(() => window.removeEventListener('keydown', klavesa, true), () => window.removeEventListener('resize', this.velikost))
  }

  /** střed záběru zblízka: mezi planetou a loděmi */
  private stred(i: number): Bod {
    const [x, y, z] = this.poloha(this.s.soustavy[i])
    return [x + 15, y, z + 13]
  }
  private zamer(i: number): void {
    const [x, y, z] = this.stred(i)
    this.cil = omezPohled({ x, y, z, d: 78, yaw: 0.32, sklon: 0.42 })
  }
  private oddal(): void { this.cil = omezPohled({ ...this.cil, y: 0, d: 820, yaw: 0, sklon: SKLON }) }

  private klik(e: Event): void {
    const c = e.target as Element, uzel = c.closest<HTMLElement>('[data-uzel]')
    if (uzel) {
      const i = Number(uzel.dataset.uzel)
      if (this.mirim) {
        this.zkus(posli(this.s, 'hrac', [...this.lode], i))
        this.mirim = false
        this.lode.clear()
      } else {
        if (i === this.vyber && this.zalozka === 'soustava' && this.ted.d > 200) this.zamer(i)
        else if (this.ted.d < 200) this.zamer(i)
        this.vyber = i
        this.zalozka = 'soustava'
        this.lode.clear()
      }
      this.prekresli()
      return
    }
    const b = c.closest<HTMLButtonElement>('[data-a]')
    if (!b || b.disabled || this.pracuje) return
    const s = this.s, a = b.dataset.a!, h = b.dataset.h ?? ''
    switch (a) {
      case 'zalozka': this.zalozka = h as Zalozka; break
      case 'budova': this.zkus(zadejStavbu(s, 'hrac', this.vyber, h as Budova)); break
      case 'zbourat': this.zkus(zbourej(s, this.vyber, h as Budova)); break
      case 'lod': this.zkus(zadejLod(s, 'hrac', this.vyber, h)); break
      case 'vyber': { const id = Number(h); if (this.lode.has(id)) this.lode.delete(id); else this.lode.add(id); break }
      case 'poslat': this.mirim = true; if (this.ted.d < 300) this.oddal(); break
      case 'zrusit': this.mirim = false; break
      case 'stat': this.zkus(posli(s, 'hrac', [...this.lode], null)); this.lode.clear(); break
      case 'srot': for (const id of this.lode) this.zkus(sesrotuj(s, id)); this.lode.clear(); break
      case 'modul': for (const id of this.lode) this.zkus(osadModul(s, id, h as Modul)); break
      case 'osad': this.zkus(osad(s, 'hrac', this.vyber)); break
      case 'tech': this.zkus(vyzkoumej(s, 'hrac', h as Tech)); break
      case 'mir': this.zkus(uzavriMir(s, h as Strana)); break
      case 'zblizka': this.zamer(this.vyber); break
      case 'sektor': this.oddal(); break
      case 'kde': this.vyber = Number(h); this.zalozka = 'soustava'; { const [x, y, z] = this.poloha(s.soustavy[this.vyber]); this.cil = omezPohled({ ...this.cil, x, y, z }) } break
      case 'kolo': this.kolo(); return
      case 'menu': this.zavri(); this.v.zpet(); return
    }
    this.prekresli()
  }
  private zkus(ne: string | null): void { this.hlaska = ne ? t(`pomezi.ne.${ne}`) : ''; if (!ne) uloz(this.s) }

  private kolo(): void {
    if (this.pracuje || this.s.faze !== 'tah' || this.s.konec) return
    this.hlaska = ''
    this.mirim = false
    this.lode.clear()
    konecKola(this.s)
    this.poTahu()
  }
  /** lodě doletí a pak přijdou rozhodnutí */
  private poTahu(): void {
    uloz(this.s)
    this.pracuje = true
    this.prekresli()
    window.setTimeout(() => { if (!this.zavreno) { this.pracuje = false; this.prekresli(); this.dalsi() } }, this.scena ? 900 : 250)
  }

  // ---------- panely ----------

  private prekresli(): void {
    this.scena?.stav(this.s)
    this.srovnej()
    this.lista()
    this.poradi()
    this.kresliPanel()
    this.akce()
    this.velikost()
  }

  private lista(): void {
    const s = this.s, f = frakce(s, 'hrac'), b = bilance(s, 'hrac'), o = obsazeniLide(s, 'hrac'), v = volniLide(s, 'hrac')
    const pole = (k: string, n: number, zm: string, tip: string, zle = false): string =>
      `<span class="pz-sur${zle ? ' bad' : ''}" title="${esc(tip)}"><small>${t(`pomezi.${k}`)}</small><b>${fmtNum(n)}</b><em>${zm}</em></span>`
    this.el.querySelector('.pz-lista')!.innerHTML = `<button data-a="menu">${t('pomezi.doMenu')}</button>`
      + pole('ruda', f.ruda, znam(b.ruda), '')
      + pole('palivo', f.palivo, znam(b.palivo), tf('pomezi.provoz', { n: b.provoz }), b.palivo < 0 && f.palivo < -3 * b.palivo)
      + pole('lide', f.lide, tf('pomezi.volnych', { n: v }), tf('pomezi.lideTip', { n: f.lide, c: kapacitaLidi(s, 'hrac'), o }), v < 0)
      + pole('vyzkum', f.vyzkum, znam(b.vyzkum), '')
      + `<span class="pz-kolo">${tf('pomezi.kolo', { n: s.kolo, c: KOL_CELKEM })}</span>`
  }

  private poradi(): void {
    const s = this.s, cil = potrebaSoustav(s)
    this.el.querySelector('.pz-poradi')!.innerHTML = `<small>${tf('pomezi.poradi', { n: cil })}</small>`
      + s.frakce.map(f => {
        const n = vlastni(s, f.strana).length
        return `<div class="${f.porazena ? 'dim' : ''}"><span style="color:${BARVY[f.strana]}">${strana(f.strana)}</span>`
          + `<i><u style="width:${Math.min(100, 100 * n / cil)}%;background:${BARVY[f.strana]}"></u></i><b>${n}</b><em>${tf('pomezi.bodu', { n: body(s, f.strana) })}</em></div>`
      }).join('')
    this.el.querySelector('.pz-rada')!.innerHTML = this.rada()
  }

  /** jedna nejdůležitější připomínka; hráč tak ví, čím může pohnout */
  private rada(): string {
    const s = this.s, f = frakce(s, 'hrac'), moje = vlastni(s, 'hrac')
    const r = (k: string, v: Record<string, string | number> = {}, kde?: number): string =>
      `<b>${t('pomezi.rada.titul')}</b> ${kde === undefined ? esc(tf(`pomezi.rada.${k}`, v)) : `<button data-a="kde" data-h="${kde}">${esc(tf(`pomezi.rada.${k}`, v))}</button>`}`
    if (s.konec) return ''
    const u = utoky(s)
    if (u.length) {
      return `<b>${t('pomezi.rada.utok')}</b>` + u.slice(0, 3).map(h => `<div class="pz-hrozba ${h.vyhled}"><button data-a="kde" data-h="${h.kde}">${esc(tf('pomezi.rada.hrozba', { k: strana(h.strana), s: s.soustavy[h.kde].jmeno }))}</button>`
        + `<i title="${esc(tf('pomezi.sily', { a: Math.round(h.nase), b: Math.round(h.jejich) }))}"><u style="width:${Math.round(100 * h.nase / Math.max(1e-6, h.nase + h.jejich))}%"></u></i><em>${t(`pomezi.vyhled.${h.vyhled}`)}</em></div>`).join('')
        + (u[0].vyhled === 'ubranis' ? '' : `<small>${t('pomezi.rada.odpoved')}</small>`)
    }
    const o = s.lode.find(l => l.strana === 'hrac' && !s.soustavy[l.kde].vlastnik)
    if (o && f.ruda >= CENA_OSADY && volniLide(s, 'hrac') >= SPRAVA) return r('osad', {}, o.kde)
    if (volniLide(s, 'hrac') < 4) return r('lide')
    if (bilance(s, 'hrac').palivo < 0) return r('palivo')
    if (TECHY.some(k => f.vyzkum >= (CENA_TECHU[f.tech[k]] ?? Infinity))) return r('vyzkum')
    const st = moje.find(x => !s.stavby.some(a => a.kde === x.id && a.druh === 'budova') && f.ruda >= 30 && BUDOVY.some(b => (CENA_BUDOVY[b][uroven(x, b)] ?? Infinity) <= f.ruda))
    if (st) return r('stav', {}, st.id)
    const l = s.lode.find(a => a.strana === 'hrac' && a.cil === null)
    return l ? r('let', {}, l.kde) : ''
  }

  private kresliPanel(): void {
    const posun = this.panel.scrollTop
    const z = (['soustava', 'vyzkum', 'souperi', 'denik'] as Zalozka[]).map(k =>
      `<button data-a="zalozka" data-h="${k}" class="${k === this.zalozka ? 'active' : ''}">${t(`pomezi.z.${k}`)}</button>`).join('')
    const telo = this.zalozka === 'soustava' ? this.panelSoustava() : this.zalozka === 'vyzkum' ? this.panelVyzkum() : this.zalozka === 'souperi' ? this.panelSouperi() : this.panelDenik()
    this.panel.innerHTML = `<nav>${z}</nav><div class="pz-telo">${telo}</div>`
    this.panel.scrollTop = posun
  }

  private panelSoustava(): string {
    const s = this.s, x = s.soustavy[this.vyber], f = frakce(s, 'hrac')
    if (!s.znam.includes(x.id)) return `<h3>?</h3><p class="dim">${t('pomezi.neznama')}</p>`
    const vid = vidi(s, 'hrac').has(x.id), moje = x.vlastnik === 'hrac'
    const zde = vid ? s.lode.filter(l => l.kde === x.id) : []
    const me = zde.filter(l => l.strana === 'hrac'), cizi = zde.filter(l => l.strana !== 'hrac')
    const tecky = (n: number): string => '●'.repeat(n) + '○'.repeat(3 - n)
    let o = `<h3 style="color:${x.vlastnik ? BARVY[x.vlastnik] : '#c5d4dc'}">${esc(x.jmeno)}</h3><div class="dim">${x.vlastnik ? strana(x.vlastnik) : t('pomezi.volna')} `
      + `<button class="pz-mini" data-a="${this.ted.d < 200 ? 'sektor' : 'zblizka'}">${t(this.ted.d < 200 ? 'pomezi.sektor' : 'pomezi.prohlednout')}</button></div>`
      + `<div class="pz-boh">${tf('pomezi.bohatost', { r: tecky(x.ruda), p: tecky(x.plyn), z: tecky(x.zivot) })}</div>`
      + (x.asteroidy ? `<div class="dim">${t('pomezi.asteroidy')}</div>` : '')
      + (moje && !zasobovane(s, 'hrac').has(x.id) ? `<div class="bad">${t('pomezi.odriznuta')}</div>` : '')
    if (!x.vlastnik) {
      if (x.nalez) o += `<div class="amber">${tf('pomezi.nalezZde', { n: x.nalez })}</div>`
      if (me.length) o += `<button class="pz-hlavni" data-a="osad" ${cizi.length ? 'disabled' : ''}>${tf('pomezi.osadit', { n: CENA_OSADY, l: SPRAVA })}</button>`
    }
    if (me.length) {
      o += `<h4>${t('pomezi.lodeZde')}</h4>` + me.map(l => this.radekLodi(l, true)).join('')
      const n = this.lode.size
      o += `<div class="pz-tlac"><button data-a="poslat" ${n ? '' : 'disabled'} class="${n ? 'active' : ''}">${tf('pomezi.poslat', { n })}</button>`
        + `<button data-a="stat" ${n ? '' : 'disabled'}>${t('pomezi.zrusitLet')}</button><button data-a="srot" ${n && moje ? '' : 'disabled'}>${t('pomezi.srot')}</button></div>`
      if (n === 1) o += this.kartaLodi(me.find(l => this.lode.has(l.id)) ?? me[0], moje && uroven(x, 'lodenice') > 0)
    }
    if (cizi.length) {
      const sila = cizi.reduce((a, l) => a + silaLodi(s, l), 0) + (x.vlastnik && !moje ? silaPevnosti(uroven(x, 'pevnost')) : 0)
      o += `<h4>${[...new Set(cizi.map(l => strana(l.strana)))].join(', ')} · ${tf('pomezi.sila', { n: Math.round(sila) })}</h4>` + cizi.map(l => this.radekLodi(l, false)).join('')
    }
    if (moje) {
      const st = s.stavby.find(a => a.kde === x.id && a.druh === 'budova'), pocet = BUDOVY.filter(b => uroven(x, b)).length
      o += `<h4>${tf('pomezi.mista', { n: pocet, c: x.mista })}</h4>`
      if (st?.druh === 'budova') o += `<div class="amber">${tf(st.zbyva > 1 ? 'pomezi.stavi' : 'pomezi.stavi1', { b: t(`pomezi.budova.${st.budova}`), n: st.zbyva })}</div>`
      o += BUDOVY.map(b => {
        const u = uroven(x, b), cena = CENA_BUDOVY[b][u]
        const vyn = b === 'dul' ? VYNOS.dul * VYDATNOST[x.ruda] : b === 'rafinerie' ? VYNOS.rafinerie * VYDATNOST[x.plyn] : VYNOS.laborator
        const co = b === 'lodenice' ? t(`pomezi.co.lodenice${Math.min(3, u + 1)}`) : tf(`pomezi.co.${b}`, { n: Math.round(vyn) })
        const ne = st ? 'stavi' : cena === undefined ? 'strop' : !u && pocet >= x.mista ? 'misto' : f.ruda < cena ? 'ruda' : volniLide(s, 'hrac') < OBSLUHA[b] ? 'lide' : null
        return `<div class="pz-bud"><img src="img/pomezi/karta-${b}.jpg" alt="" loading="lazy"><div><b>${t(`pomezi.budova.${b}`)}</b>${u ? ` <span class="amber">${'■'.repeat(u)}</span>` : ''}`
          + `<small class="dim">${co}</small>${ne ? `<small class="dim">${t(`pomezi.ne.${ne}`)}</small>` : ''}</div>`
          + `<div class="pz-kup">${cena === undefined ? '' : `<button data-a="budova" data-h="${b}" ${ne ? 'disabled' : ''}>${t(u ? 'pomezi.zvetsit' : 'pomezi.postavit')}${this.cena(cena, 0, OBSLUHA[b])}</button>`}`
          + `${u ? `<button class="pz-x" data-a="zbourat" data-h="${b}" title="${esc(t('pomezi.zbourat'))}" aria-label="${esc(t('pomezi.zbourat'))}">×</button>` : ''}</div></div>`
      }).join('')
      if (uroven(x, 'lodenice')) {
        const d = s.stavby.find(a => a.kde === x.id && a.druh === 'lod')
        o += `<h4>${t('pomezi.stavbaLodi')}</h4>` + (d?.druh === 'lod' ? `<div class="amber">${tf(d.zbyva > 1 ? 'pomezi.stavi' : 'pomezi.stavi1', { b: trida(d.trida), n: d.zbyva })}</div>` : '')
          + TRIDY.hrac.map(id => {
            const c = LODE[id], ne = uroven(x, 'lodenice') < c.lodenice ? 'lodenice' : d ? 'dok' : f.ruda < c.ruda ? 'ruda' : f.palivo < c.palivo ? 'palivo' : volniLide(s, 'hrac') < c.lide ? 'lide' : null
            return `<div class="pz-bud"><img src="${obr(id)}" alt="" loading="lazy"><div><b>${typ(id)}</b><small class="dim">${esc(trida(id))} · ${kol(c.kola)}</small>${ne ? `<small class="dim">${t(`pomezi.ne.${ne}`)}</small>` : ''}</div>`
              + `<div class="pz-kup"><button data-a="lod" data-h="${id}" ${ne ? 'disabled' : ''}>${t('pomezi.postavit')}${this.cena(c.ruda, c.palivo, c.lide)}</button></div></div>`
          }).join('')
      }
    } else if (x.vlastnik) {
      const b = BUDOVY.filter(a => uroven(x, a))
      if (b.length) o += `<h4>${tf('pomezi.mista', { n: b.length, c: x.mista })}</h4>` + b.map(a => `<div class="row"><span>${t(`pomezi.budova.${a}`)}</span><span>${tf('pomezi.uroven', { n: uroven(x, a) })}</span></div>`).join('')
    }
    return o
  }
  private cena(r: number, p: number, l: number): string {
    return `<span class="pz-cena">${([['ruda', r], ['palivo', p], ['lide', l]] as const).filter(a => a[1]).map(([k, n]) => `<span>${t(`pomezi.${k}`)} ${n}</span>`).join('')}</span>`
  }

  private radekLodi(l: Lod, moje: boolean): string {
    const vyb = this.lode.has(l.id)
    const uvnitr = `<img src="${obr(l.trida)}" alt="" loading="lazy"><span><b>${esc(l.jmeno)}</b><small class="dim">${typ(l.trida)}${l.cil !== null && moje ? ` · ${tf('pomezi.leti', { s: esc(this.s.soustavy[l.cil].jmeno) })}` : ''}</small>`
      + `<small>${tf('pomezi.trup', { n: pct(l.trup) })}${moje ? ` · ${tf('pomezi.zasoby', { n: pct(l.zasoby) })}${l.bitvy ? ` · ${tf('pomezi.zkusena', { n: l.bitvy })}` : ''}` : ''}</small>`
      + `<i class="pz-hp"><u style="width:${pct(l.trup)}%;background:${l.trup > 0.6 ? '#58e06a' : l.trup > 0.3 ? '#d8b34f' : '#e06c5a'}"></u></i></span>`
    return moje ? `<button class="pz-lod${vyb ? ' active' : ''}" data-a="vyber" data-h="${l.id}" aria-pressed="${vyb}">${uvnitr}</button>` : `<div class="pz-lod">${uvnitr}</div>`
  }

  /** kapitán a výzbroj jedné vybrané lodi */
  private kartaLodi(l: Lod, dok: boolean): string {
    const k = l.kapitan, m = l.moduly ?? [], mist = MISTA_MODULU[l.trida]
    return `<div class="pz-karta">${k ? `<b>${tf('pomezi.kapitan', { j: esc(k.jmeno) })}</b>${k.perky.map(p => `<p><em>${t(`tb.perk.${p}`)}</em> ${t(`tb.perkCo.${p}`)}</p>`).join('') || `<p class="dim">${t('pomezi.kapitanNovy')}</p>`}` : ''}`
      + `<b>${tf('pomezi.moduly', { n: m.length, c: mist })}</b>${dok ? '' : `<p class="dim">${t('pomezi.modulyKde')}</p>`}`
      + `<div class="pz-moduly">${(Object.keys(MODULY) as Modul[]).filter(a => dok || m.includes(a)).map(a => {
        const je = m.includes(a), ne = !dok || (!je && (m.length >= mist || frakce(this.s, 'hrac').ruda < MODULY[a]))
        return `<button data-a="modul" data-h="${a}" class="${je ? 'active' : ''}" ${ne ? 'disabled' : ''}><b>${t(`pomezi.modul.${a}`)}</b><small>${t(`pomezi.modulCo.${a}`)}</small><i>${je ? t(dok ? 'pomezi.modulVen' : 'pomezi.modulMa') : `${t('pomezi.ruda')} ${MODULY[a]}`}</i></button>`
      }).join('')}</div></div>`
  }

  private panelVyzkum(): string {
    const f = frakce(this.s, 'hrac')
    return TECHY.map(k => {
      const u = f.tech[k], c = CENA_TECHU[u]
      return `<div class="pz-tech"><div><b>${t(`pomezi.tech.${k}`)}</b> <span class="amber">${'■'.repeat(u)}${'□'.repeat(3 - u)}</span><small class="dim">${t(`pomezi.techCo.${k}`)}</small></div>`
        + (c === undefined ? `<span class="dim">${t('pomezi.hotovo')}</span>` : `<button data-a="tech" data-h="${k}" ${f.vyzkum < c ? 'disabled' : ''}>${tf('pomezi.vyzkoumat', { n: c })}</button>`) + '</div>'
    }).join('')
  }

  private panelSouperi(): string {
    const s = this.s, ja = Math.max(1, silaStrany(s, 'hrac'))
    return s.frakce.filter(f => f.strana !== 'hrac').map(f => {
      const mir = s.mir[f.strana] ?? 0, c = cenaMiru(s, f.strana)
      return `<div class="pz-souper"><b style="color:${BARVY[f.strana]}">${strana(f.strana)}</b>`
        + (f.porazena ? `<div class="dim">${t('pomezi.vyrazen')}</div>`
          : `<div>${tf('pomezi.vuciTobe', { n: Math.round(100 * silaStrany(s, f.strana) / ja) })} · ${tf('pomezi.bodu', { n: body(s, f.strana) })}</div>`
          + (mir >= s.kolo ? `<div class="ok">${tf('pomezi.mirDo', { n: mir })}</div>`
            : c === null ? `<div class="dim">${t('pomezi.mirNe')}</div>`
              : `<button data-a="mir" data-h="${f.strana}" ${frakce(s, 'hrac').ruda < c ? 'disabled' : ''}>${tf('pomezi.mirKoupit', { n: c })}</button>`)) + '</div>'
    }).join('')
  }

  private panelDenik(): string {
    return [...this.s.zpravy].reverse().slice(0, 50).map(z => `<div class="pz-zpr ${z.ton === 'dobre' ? 'ok' : z.ton === 'zle' ? 'bad' : ''}"><small>${z.kolo}</small>`
      + (z.kde === undefined ? `<span>${esc(textZpravy(z))}</span>` : `<button data-a="kde" data-h="${z.kde}">${esc(textZpravy(z))}</button>`) + '</div>').join('')
  }

  private akce(): void {
    const s = this.s
    const padne = !this.pracuje && s.faze === 'tah' ? utoky(s).find(h => h.vyhled === 'neubranis') : undefined
    let info = this.hlaska ? `<span class="bad">${esc(this.hlaska)}</span>` : ''
    if (this.mirim) {
      info = `<span class="amber">${t('pomezi.vyberCil')}</span>`
      const vyb = s.lode.filter(l => this.lode.has(l.id))
      if (this.nad !== null && vyb.length) {
        const n = trasa(s, 'hrac', vyb[0].kde, this.nad).length
        if (n) info = `<span class="amber">${tf('pomezi.let', { s: s.znam.includes(this.nad) ? esc(s.soustavy[this.nad].jmeno) : '?', n, p: cenaSkoku(frakce(s, 'hrac'), vyb) })}</span>`
      }
    }
    this.el.querySelector('.pz-akce')!.innerHTML = info + (this.mirim ? `<button data-a="zrusit">${t('pomezi.zrusit')}</button>`
      : `<button class="pz-kon" data-a="kolo" ${this.pracuje || s.faze !== 'tah' || s.konec ? 'disabled' : ''}>${t(this.pracuje ? 'pomezi.letime' : 'pomezi.konecKola')}${padne ? `<small>${esc(tf('pomezi.padne', { s: s.soustavy[padne.kde].jmeno }))}</small>` : ''}</button>`)
  }

  // ---------- rozhodnutí ----------

  /** co čeká na hráče: bitva → kořist → konec → událost */
  private dalsi(): void {
    const s = this.s
    if (this.zavreno) return
    uloz(s)
    if (s.bitva) { this.predBitvou(s.bitva); return }
    if (s.korist.length) { this.korist(s.korist[0]); return }
    const pov = cekaPovyseni(s)
    if (pov) { this.povyseni(pov.lod, pov.nabidka); return }
    if (s.faze !== 'tah' && !s.konec) { pokracuj(s); this.poTahu(); return }
    if (s.konec) { this.konec(); return }
    if (s.udalost) { this.udalost(s.udalost); return }
    const zle = [...s.zpravy].reverse().find(z => z.kolo >= s.kolo - 1 && z.klic === 'ztraceno')
    if (zle) this.hlaska = textZpravy(zle)
    this.prekresli()
  }

  private okno(html: string): HTMLElement {
    const el = this.v.ui.overlay(html)
    el.classList.add('pz-okno')
    return el
  }

  private predBitvou(b: Bitva): void {
    const s = this.s, x = s.soustavy[b.kde], utocim = b.utocnik === 'hrac', sily = silyBitvy(s, b)
    let odstup: Odstup = 2
    this.vyber = b.kde
    const [px, py, pz] = this.poloha(x)
    this.cil = omezPohled({ ...this.cil, x: px, y: py, z: pz, d: Math.min(this.cil.d, 420) })
    const rada = (ids: readonly number[], k: Majitel, pevnost: number, sila: number): string =>
      `<div><h4 style="color:${BARVY[k]}">${strana(k)} · ${tf('pomezi.sila', { n: Math.round(sila) })}</h4>${s.lode.filter(l => ids.includes(l.id)).map(l => this.radekLodi(l, false)).join('')}`
      + (pevnost ? `<div class="pz-lod"><img src="img/pomezi/karta-pevnost.jpg" alt=""><span><b>${tf('pomezi.bitva.pevnost', { n: pevnost })}</b></span></div>` : '') + '</div>'
    const ja = rada(utocim ? b.utoci : b.brani, 'hrac', utocim ? 0 : b.pevnost, utocim ? sily.utocnik : sily.obrance)
    const oni = rada(utocim ? b.brani : b.utoci, utocim ? b.obrance : b.utocnik, utocim ? b.pevnost : 0, utocim ? sily.obrance : sily.utocnik)
    const mamLode = (utocim ? b.utoci : b.brani).length > 0
    let bez = bezVelitele(s, b, odstup)
    const predpoved = (): string => {
      const v = bez.vysledek!.vitez === 'my'
      return `<b class="${v ? 'ok' : 'bad'}">${t(v ? 'pomezi.bitva.bezVyhra' : 'pomezi.bitva.bezProhra')}</b> ${tf('pomezi.bitva.bezZtraty', { n: ztraceno(bez, 'my'), m: ztraceno(bez, 'oni') })}`
    }
    const el = this.okno(
      `<h2>${tf('pomezi.bitva', { s: esc(x.jmeno) })}</h2><div class="brief">${t(utocim ? 'pomezi.bitva.utocis' : 'pomezi.bitva.branis')}${x.asteroidy ? ` ${t('pomezi.asteroidy')}` : ''}</div>`
      + `<div class="pz-proti">${ja}${oni}</div>`
      + `<div class="pz-bez"><small>${t('pomezi.bitva.bez')}</small><span>${predpoved()}</span></div>`
      + (b.posily?.length ? `<div class="${utocim ? 'bad' : 'ok'}">${tf(utocim ? 'pomezi.bitva.posilyOni' : 'pomezi.bitva.posilyMy', { n: KOLO_POSIL + 1, l: s.lode.filter(l => b.posily!.includes(l.id)).map(l => `${esc(l.jmeno)} (${typ(l.trida)})`).join(', ') })}</div>` : '')
      + `<div class="mz-radek"><span>${t('pomezi.bitva.vzdal')}:</span> ${[0, 1, 2].map(i => `<button data-vzdal="${i}" class="${i === odstup ? 'active' : ''}">${t(`pomezi.bitva.vzdal${i}`)}</button>`).join('')}</div>`
      + `<div class="dim">${t('pomezi.bitva.tip')}</div>`
      + `<div class="pz-dole"><button id="pz-velet" class="pz-hlavni">${t('pomezi.bitva.velet')}</button><button id="pz-nechat">${t('pomezi.bitva.nechat')}</button>`
      + `${mamLode ? `<button id="pz-ustup" title="${esc(t('pomezi.bitva.ustupTip'))}">${t('pomezi.bitva.ustoupit')}</button>` : ''}</div>`
      + (mamLode ? `<div class="dim" id="pz-ne">${t('pomezi.bitva.ustupTip')}</div>` : ''))
    el.addEventListener('click', e => {
      const q = (e.target as Element).closest<HTMLElement>('[data-vzdal]')
      if (!q) return
      odstup = Number(q.dataset.vzdal) as Odstup
      bez = bezVelitele(s, b, odstup)
      el.querySelector('.pz-bez span')!.innerHTML = predpoved()
      q.parentElement!.querySelectorAll('button').forEach(z => z.classList.toggle('active', z === q))
    })
    const tap = this.v.ui.onTap
    tap(el.querySelector('#pz-nechat'), () => { el.remove(); this.vysledek(b, vysledekTahove(s, b, bez), false, bez.sebrano) })
    tap(el.querySelector('#pz-ustup'), () => {
      const ne = ustupPredBojem(s)
      if (ne) { el.querySelector('#pz-ne')!.textContent = t(`pomezi.ne.${ne}`); return }
      el.remove()
      pokracuj(s)
      this.poTahu()
    })
    tap(el.querySelector('#pz-velet'), () => {
      el.remove()
      const nepritel = utocim ? b.obrance : b.utocnik, { barva, plyn } = barvaPlanety(x)
      this.el.hidden = true
      hrajBitvu({
        bitva: tahovaBitva(s, b, odstup), styl: stylSoupere(s, b), titul: x.jmeno, barvaOni: BARVY[nepritel], ui: this.v.ui,
        vzhled: { hvezda: barvaHvezdy(s.seed, x.id), planeta: barva, plyn, zivot: x.zivot, seed: x.id + s.seed, zarOni: nepritel === 'dorada' ? 'imperium' : nepritel === 'liga' ? 'avalon' : 'civil' },
        konec: st => {
          this.el.hidden = false
          this.minule = performance.now()
          this.vysledek(b, vysledekTahove(s, b, st), true, st.sebrano, bez)
        },
      })
    })
  }

  /** `bez` = jak by bitva dopadla bez hráče; ukazuje, co jeho velení změnilo */
  private vysledek(b: Bitva, v: VysledekBitvy, velel: boolean, ruda = 0, bez: ReturnType<typeof bezVelitele> | null = null): void {
    const s = this.s, utocim = b.utocnik === 'hrac'
    const vyhra = v.vitez === 'pat' ? 'pat' : (v.vitez === 'utocnik') === utocim ? 'vyhra' : 'prohra'
    const ids = [...(utocim ? b.utoci : b.brani), ...(utocim ? b.brani : b.utoci), ...(b.posily ?? [])], pocet = (k: boolean): number => ids.filter(id => (s.lode.find(l => l.id === id)?.strana === 'hrac') === k && v.lode[id]?.konec).length
    const radek = (l: Lod): string => {
      const n = v.lode[l.id]
      const st = !n ? '' : n.konec === 'zajata' ? `<span class="amber">${t('pomezi.bitva.zajata')}</span>` : n.konec === 'znicena' || n.trup <= 0 ? `<span class="bad">${t('pomezi.bitva.znicena')}</span>` : tf('pomezi.trup', { n: pct(n.trup) })
      return `<div class="row"><span style="color:${BARVY[l.strana]}">${esc(l.jmeno)} <small class="dim">${typ(l.trida)}</small></span><span>${st}</span></div>`
    }
    const html = ids.map(id => s.lode.find(l => l.id === id)!).filter(Boolean).map(radek).join('')
    const rozdil = !bez ? '' : `<div class="pz-bez"><small>${t('pomezi.bitva.rozdil')}</small><span>${t(bez.vysledek!.vitez === 'my' ? 'pomezi.bitva.bezVyhra' : 'pomezi.bitva.bezProhra')} ${tf('pomezi.bitva.bezZtraty', { n: ztraceno(bez, 'my'), m: ztraceno(bez, 'oni') })}</span>`
      + `<small>${t('pomezi.bitva.stebou')}</small><span><b class="${vyhra === 'vyhra' ? 'ok' : 'bad'}">${t(vyhra === 'vyhra' ? 'pomezi.bitva.bezVyhra' : 'pomezi.bitva.bezProhra')}</b> ${tf('pomezi.bitva.bezZtraty', { n: pocet(true), m: pocet(false) })}</span></div>`
    provedBitvu(s, v, velel)
    if (ruda) frakce(s, 'hrac').ruda += ruda
    uloz(s)
    track('mission_end', { win: vyhra === 'vyhra', pomezi: true, velel }, 'skirmish')
    const el = this.okno(`<h2 class="${vyhra === 'vyhra' ? 'win' : 'lose'}">${t(`pomezi.bitva.vysledek.${vyhra}`)}</h2><div class="dim">${esc(s.soustavy[b.kde].jmeno)}</div>${rozdil}${html}${ruda ? `<div class="amber">${tf('tb.sebrano', { n: ruda })}</div>` : ''}<div class="pz-dole"><button id="pz-ok" class="pz-hlavni">${t('pomezi.dal')}</button></div>`)
    this.prekresli()
    this.v.ui.onTap(el.querySelector('#pz-ok'), () => { el.remove(); this.dalsi() })
  }

  private korist(l: Lod): void {
    const c = LODE[l.trida], ne = volniLide(this.s, 'hrac') < c.lide
    const el = this.okno(`<h2>${t('pomezi.korist')}</h2><img class="pz-kor" src="${obr(l.trida)}" alt=""><div class="brief">${tf('pomezi.koristText', { l: esc(l.jmeno), t: typ(l.trida), n: pct(l.trup) })}</div>`
      + `<div class="pz-dole"><button id="pz-pos" ${ne ? 'disabled' : ''}>${tf('pomezi.korist.posadka', { n: c.lide })}</button><button id="pz-sr">${tf('pomezi.korist.srot', { n: Math.round(c.ruda * 0.5) })}</button></div>`
      + (ne ? `<div class="dim">${t('pomezi.ne.lide')}</div>` : ''))
    for (const [id, co] of [['#pz-pos', 'posadka'], ['#pz-sr', 'srot']] as const) {
      this.v.ui.onTap(el.querySelector(id), () => { if (rozhodniKorist(this.s, l.id, co)) return; el.remove(); this.dalsi() })
    }
  }

  private povyseni(l: Lod, nabidka: readonly Perk[]): void {
    const el = this.okno(`<h2>${t('pomezi.povyseni')}</h2><img class="pz-kor nizky" src="${obr(l.trida)}" alt=""><div class="brief">${tf('pomezi.povyseniText', { j: esc(l.kapitan!.jmeno), l: esc(l.jmeno) })}</div>`
      + nabidka.map(p => `<button class="dok-volba" data-perk="${p}"><span>${t(`tb.perk.${p}`)}</span><span class="dok-popis">${t(`tb.perkCo.${p}`)}</span></button>`).join(''))
    el.querySelectorAll<HTMLElement>('[data-perk]').forEach(b => this.v.ui.onTap(b, () => {
      if (!povys(this.s, l.id, b.dataset.perk as Perk)) return
      el.remove()
      uloz(this.s)
      this.dalsi()
    }))
  }

  private udalost(id: string): void {
    const u = udalostDle(id)
    if (!u) { this.s.udalost = null; return }
    const el = this.okno(`<div class="pz-ud">${avatarHtml(u.mluvci)}<div class="brief">${esc(t(`pomezi.ud.${id}.t`))}</div></div>`
      + u.volby.map(a => `<button class="dok-volba" data-volba="${a.id}" ${a.lze?.(this.s) ?? true ? '' : 'disabled'}><span>${esc(t(`pomezi.ud.${id}.${a.id}`))}</span><span class="dok-popis">${esc(t(`pomezi.ud.${id}.${a.id}.dopad`))}</span></button>`).join(''))
    el.querySelectorAll<HTMLElement>('[data-volba]').forEach(b => this.v.ui.onTap(b, () => {
      if (!zvol(this.s, b.dataset.volba!)) return
      el.remove()
      uloz(this.s)
      this.prekresli()
    }))
  }

  private konec(): void {
    const s = this.s, k = s.konec!, st = s.statistika
    AudioManager.hudba(k.vyhra ? 'victory' : 'defeat')
    const W = 520, H = 150, max = Math.max(1, ...s.historie.flatMap(h => Object.values(h) as number[]))
    const cara = (f: Strana): string => s.historie.map((h, i) => `${(i / Math.max(1, s.historie.length - 1) * W).toFixed(1)},${(H - (h[f] ?? 0) / max * (H - 8) - 4).toFixed(1)}`).join(' ')
    const poradi = [...s.frakce].sort((a, b) => body(s, b.strana) - body(s, a.strana))
    const el = this.okno(`${k.vyhra ? '<div class="pz-uvodni"></div>' : ''}<h2 class="${k.vyhra ? 'win' : 'lose'}">${t(k.vyhra ? 'pomezi.konec.vyhra' : 'pomezi.konec.prohra')}</h2><div class="brief">${t(`pomezi.konec.${k.duvod}`)}</div>`
      + poradi.map((f, i) => `<div class="row"><span style="color:${BARVY[f.strana]}">${i + 1}. ${strana(f.strana)}</span><b>${tf('pomezi.bodu', { n: body(s, f.strana) })}</b></div>`).join('')
      + (s.vyzva !== undefined ? `<div class="vy-body">${tf(body(s, 'hrac') > s.vyzva ? 'pomezi.vyzvaAno' : 'pomezi.vyzvaNe', { n: s.vyzva })}</div>` : '') + `<button id="pz-vyzvat">${t('pomezi.vyzvat')}</button>`
      + `<h4>${t('pomezi.graf')}</h4><svg viewBox="0 0 ${W} ${H}" class="pz-graf" role="img" aria-label="${esc(t('pomezi.graf'))}">${s.frakce.map(f => `<polyline points="${cara(f.strana)}" fill="none" stroke="${BARVY[f.strana]}" stroke-width="${f.strana === 'hrac' ? 3 : 1.6}"/>`).join('')}</svg>`
      + `<div class="dim">${tf('pomezi.konec.stat', { b: st.bitev, v: st.vyhranych, w: st.velenych, z: st.zajatych, l: st.ztracenych })}</div>`
      + `<div class="dim">${t('pomezi.seed')}: ${s.seed} · ${t(`pomezi.obt.${s.obtiznost}`)} · ${t(`pomezi.vel.${s.velikost}`)}</div>`
      + `<div class="pz-dole"><button id="pz-znovu" class="pz-hlavni">${t('pomezi.nova')}</button><button id="pz-men">${t('pomezi.doMenu')}</button></div>`)
    smaz()
    this.v.ui.onTap(el.querySelector('#pz-vyzvat'), () => { const n = body(s, 'hrac'); void posliVyzvu({ rezim: 'p', seed: s.seed, obt: s.obtiznost, vel: s.velikost, skore: n }, tf('pomezi.vyzvaText', { n }), el.querySelector('#pz-vyzvat')!, t('pomezi.zkopirovano')) })
    this.v.ui.onTap(el.querySelector('#pz-znovu'), () => { el.remove(); this.zavri(); ukazPomezi({ ...this.v, vyzva: undefined }) })
    this.v.ui.onTap(el.querySelector('#pz-men'), () => { el.remove(); this.zavri(); this.v.zpet() })
  }

  private zavri(): void {
    AudioManager.hudba(null)
    if (!this.s.konec) uloz(this.s)
    this.zavreno = true
    cancelAnimationFrame(this.raf)
    for (const f of this.uklid) f()
    this.scena?.zlikviduj()
    this.el.remove()
  }
}
