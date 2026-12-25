/**
 * Výprava na obrazovce: Kolébka s flotilou ve 3D, mapa skoků, dok, deník
 * a rozhodnutí na můstku. Pravidla jsou v src/vyprava, bitvu vede src/ui/bitva.
 */
import '../pomezi/pomezi.css'
import './vyprava.css'
import { HODNOTY } from '../../bitva/data'
import { postavBitvu } from '../../bitva/svet'
import type { Bitva, Perk } from '../../bitva/typy'
import { SHIP_CLASSES } from '../../data/defs'
import { LODE } from '../../pomezi/data'
import type { Modul } from '../../pomezi/typy'
import { MISTA_MODULU, MODULY } from '../../pomezi/vyzbroj'
import * as V from '../../vyprava/pravidla'
import type { IdStartu, Obt, Odmena, StavVypravy, Uzel, VLod, Zapis } from '../../vyprava/typy'
import { lzeVolba, rozhodnuti, zvol, type Dopad } from '../../vyprava/udalosti'
import { track } from '../analytics'
import { AudioManager } from '../audio'
import { hrajBitvu } from '../bitva/obrazovka'
import { ZvukBitvy } from '../bitva/zvuk'
import type { Bojiste3D, VzhledMista } from '../bitva/scena'
import { jeTelefon, maGrafiku } from '../bojkamera/grafika'
import { Kvalita } from '../bojkamera/kvalita'
import { fmtNum, t, tf } from '../i18n'
import type { Pohled } from '../mapa/kamera'
import { avatarHtml, esc, SHIP_IMAGES } from '../panels'
import { barvaHvezdy } from '../pomezi/telesaBarvy'
import { datumUTC, seedZData } from '../../data/skirmish'
import type { UiDeps } from '../posadka/rozhovor'
import { posliVyzvu, type Vyzva } from '../vyzva'

const KLIC = 'wob-vyprava-v1'
const cislo = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x)
export function platna(x: unknown): x is StavVypravy {
  const s = x as StavVypravy
  return !!s && s.v === 1 && [s.seed, s.rng, s.den, s.kde, s.ruda, s.palivo, s.lide, s.naskok, s.archa].every(cislo) && Array.isArray(s.uzly) && s.uzly.length > 9 && !!s.uzly[s.kde]
    && s.uzly.every((u, i) => u.id === i && Array.isArray(u.dal) && u.dal.every(j => !!s.uzly[j])) && [s.lode, s.korist].every(p => Array.isArray(p) && p.every(l => l.trida in LODE && cislo(l.trup) && Array.isArray(l.moduly) && Array.isArray(l.kapitan?.perky)))
    && [s.volni, s.stopy, s.bylo, s.padli, s.denik].every(Array.isArray) && !!s.statistika && cislo(s.lovec?.trup) && s.start in V.STARTY && (s.vyber === undefined || (Array.isArray(s.vyber) && s.vyber.length > 0 && s.vyber.every(o => o in V.ODMENY)))
}
const nacti = (): StavVypravy | null => { try { const x: unknown = JSON.parse(localStorage.getItem(KLIC) ?? 'null'); return platna(x) ? x : null } catch { return null } }
const uloz = (s: StavVypravy): void => { try { localStorage.setItem(KLIC, JSON.stringify(s)) } catch { /* plno */ } }
interface Rekord { skore: number; jak: string; obt: Obt; start: IdStartu }
const KLIC_REK = 'wob-vyprava-rekordy-v1'
function rekordy(): Rekord[] {
  try { const x: unknown = JSON.parse(localStorage.getItem(KLIC_REK) ?? '[]'); return Array.isArray(x) ? (x as Rekord[]).filter(r => cislo(r?.skore) && r.start in V.STARTY && [0, 1, 2].includes(r.obt) && ['domov', 'archa', 'sami', 'zavreno'].includes(r.jak)) : [] } catch { return [] }
}
/** zapíše cestu do pěti nejlepších; true = je první */
function zapisRekord(s: StavVypravy): boolean {
  const r: Rekord = { skore: V.skore(s), jak: s.konec!.jak, obt: s.obt, start: s.start }, l = [...rekordy(), r].sort((a, b) => b.skore - a.skore).slice(0, 5)
  try { localStorage.setItem(KLIC_REK, JSON.stringify(l)) } catch { /* plno */ }
  return l[0] === r
}
const smaz = (): void => { try { localStorage.removeItem(KLIC) } catch { /* noop */ } }

const typ = (id: string): string => t(`hull.${SHIP_CLASSES[id].hullCode}`), obr = (id: string): string => `img/${SHIP_IMAGES[id]}.png`, znam = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`)
const maxT = (l: VLod): number => HODNOTY[l.trida].trupMax
export const textZapisu = (z: Zapis): string => tf(`vy.d.${z.klic}`, z.v ?? {})
const IKONY: Record<Uzel['druh'], string> = { start: '◌', boj: '⚔', blokada: '⫴', obrana: '⛨', tezba: '⬡', signal: '?', mlhovina: '☁', pristav: '⌂', brana: '⦾' }

interface Volby { ui: UiDeps; zpet: () => void; vyzva?: Vyzva }

/** Výprava dne: stejná cesta pro všechny, do historie jde jen první pokus */
const KLIC_DEN = 'wob-vyprava-den-v1'
export function denniVyprava(datum: string): { seed: number; obt: Obt; start: IdStartu } {
  const seed = seedZData(`vyprava-${datum}`) % 1e6
  return { seed, obt: 1, start: (Object.keys(V.STARTY) as IdStartu[])[seed % 4] }
}
/** null = začatá a nedohraná */
function dny(): Record<string, number | null> {
  try { const x: unknown = JSON.parse(localStorage.getItem(KLIC_DEN) ?? '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([d, n]) => /^\d{4}-\d\d-\d\d$/.test(d) && (n === null || cislo(n)))) : {} } catch { return {} }
}
function zapisDen(datum: string, n: number | null): void {
  try { localStorage.setItem(KLIC_DEN, JSON.stringify(Object.fromEntries([...Object.entries(dny()).filter(([d]) => d !== datum), [datum, n]].sort().slice(-60)))) } catch { /* plno */ }
}

export function ukazVypravu(v: Volby): void {
  const save = nacti()
  let obt: Obt = 1, vyb: IdStartu = 'hlidka'
  const rek = rekordy(), dnes = datumUTC(new Date()), den = denniVyprava(dnes), hrano = dny(), vyz = v.vyzva?.rezim === 'v' ? v.vyzva : null
  const el = v.ui.overlay(`<div class="vy-uvod"></div><h2>${t('vy.titul')}</h2><div class="brief">${t('vy.uvod')}</div>${vyz ? `<div class="vy-vyzva"><p>${tf('vy.vyzva', { n: vyz.skore, s: t(`vy.s.${vyz.start}`), o: t(`vy.obt.${vyz.obt}`) })}</p><button id="vy-prijmout" class="pz-hlavni">${t('vy.prijmout')}</button></div>` : ''}${save && !save.konec ? `<button id="vy-dal" class="pz-hlavni">${tf('vy.dal', { n: save.den })}</button>` : ''}`
    + `<div class="mz-radek"><span>${t('vy.obt')}:</span> ${[0, 1, 2].map(i => `<button data-obt="${i}" class="${i === obt ? 'active' : ''}">${t(`vy.obt.${i}`)}</button>`).join('')}</div>`
    + `<div class="vy-starty">${(Object.keys(V.STARTY) as IdStartu[]).map(k => `<button data-start="${k}" class="${k === vyb ? 'active' : ''}"><b>${t(`vy.s.${k}`)}</b><small>${t(`vy.sp.${k}`)}</small><span>${V.STARTY[k].lode.map(([l]) => `<img src="${obr(l)}" alt="">`).join('')}</span></button>`).join('')}</div>`
    + `<button id="vy-den" class="vy-denni"><b>${t('vy.denni')}</b><small>${tf('vy.denniP', { s: t(`vy.s.${den.start}`) })} ${dnes in hrano ? hrano[dnes] === null ? t('vy.denniZacata') : tf('vy.denniMam', { n: hrano[dnes]! }) : t('vy.denniPrvni')}</small></button>`
    + (rek.length ? `<div class="vy-rek"><b>${t('vy.rekordy')}</b>${rek.slice(0, 3).map(r => `<span>${r.skore} ${t('vy.bodu')} · ${t(`vy.konec.${r.jak}`).toLowerCase()} · ${t(`vy.s.${r.start}`)} · ${t(`vy.obt.${r.obt}`)}</span>`).join('')}</div>` : '')
    + `<div class="pz-dole"><button id="vy-nova" class="${save && !save.konec ? '' : 'pz-hlavni'}">${t('vy.nova')}</button><button id="vy-zpet">${t('vy.zpet')}</button></div>`)
  el.classList.add('pz-okno', 'pz-start')
  el.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-obt],[data-start]')
    if (!b) return
    if (b.dataset.start) vyb = b.dataset.start as IdStartu
    else obt = Number(b.dataset.obt) as Obt
    b.parentElement!.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b))
  })
  const start = (s: StavVypravy): void => { el.remove(); uloz(s); new Vyprava(s, v) }
  v.ui.onTap(el.querySelector('#vy-dal'), () => start(save!))
  v.ui.onTap(el.querySelector('#vy-zpet'), () => { el.remove(); v.zpet() })
  v.ui.onTap(el.querySelector('#vy-prijmout'), () => { track('mission_start', { vyprava: vyz!.obt, vyzva: 1 }, 'skirmish'); start({ ...V.novaVyprava(vyz!.seed, vyz!.obt, vyz!.start), vyzva: vyz!.skore }) })
  v.ui.onTap(el.querySelector('#vy-den'), () => {
    track('mission_start', { vyprava: den.obt, denni: 1 }, 'skirmish')
    const prvni = !(dnes in hrano)
    if (prvni) zapisDen(dnes, null)
    start({ ...V.novaVyprava(den.seed, den.obt, den.start), ...(prvni ? { den0: dnes } : {}) })
  })
  v.ui.onTap(el.querySelector('#vy-nova'), () => { track('mission_start', { vyprava: obt, start: vyb }, 'skirmish'); start(V.novaVyprava(Math.floor(Math.random() * 1e6), obt, vyb)) })
}

/** místa lodí kolem Kolébky */
const FORMACE = [[2, 1, 1], [3, -2, 0], [0, -2, 1], [-2, 2, 0], [1, 2, -1], [-1, -1, -1], [-3, 1, 1], [4, -1, -1]]

class Vyprava {
  private el = document.createElement('div')
  private scena: Bojiste3D | null = null
  private zvuk = new ZvukBitvy()
  private obraz: Bitva | null = null
  private sceny = 0
  private pohled: Pohled = { x: 0, y: 2, z: 0, d: 150, yaw: 0.8, sklon: 0.16 }
  private raf = 0
  private minule = performance.now()
  private zavreno = false
  private stoji = false
  private cil: number | null = null
  private otevrena: number | null = null
  private hlaska = ''
  private kvalita = new Kvalita(jeTelefon() ? 1 : 0)
  private uklid: (() => void)[] = []

  constructor(private s: StavVypravy, private v: Volby) {
    this.el.id = 'vyprava'
    this.el.innerHTML = '<div class="vy-3d"></div><header class="vy-lista"></header><section class="vy-flotila"></section><aside class="vy-denik"></aside><footer class="vy-mapa"></footer><div class="vy-skok"></div>'
    document.body.append(this.el)
    this.el.addEventListener('click', e => this.klik(e.target as Element))
    const pl = this.el.querySelector<HTMLElement>('.vy-3d')!
    let x0: { x: number; y: number } | null = null
    pl.addEventListener('pointerdown', e => { x0 = { x: e.clientX, y: e.clientY }; pl.setPointerCapture(e.pointerId) })
    pl.addEventListener('pointermove', e => { if (!x0) return; this.pohled.yaw -= (e.clientX - x0.x) * 0.006; this.pohled.sklon = Math.min(1.3, Math.max(0.04, this.pohled.sklon + (e.clientY - x0.y) * 0.005)); x0 = { x: e.clientX, y: e.clientY } })
    pl.addEventListener('pointerup', () => { x0 = null })
    pl.addEventListener('wheel', e => { e.preventDefault(); this.pohled.d = Math.min(420, Math.max(70, this.pohled.d * Math.exp(e.deltaY * 0.001))) }, { passive: false })
    const vel = (): void => this.velikost()
    window.addEventListener('resize', vel)
    this.uklid.push(() => window.removeEventListener('resize', vel))
    this.prekresli()
    void this.postavScenu()
    this.raf = requestAnimationFrame(this.krok)
    this.dalsi()
  }

  // ---------- obraz ----------

  private vzhled(): VzhledMista {
    const u = V.uzel(this.s)
    return { hvezda: barvaHvezdy(u.seed, u.id), planeta: u.plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][u.zivot], plyn: u.plyn, zivot: u.zivot, seed: u.seed, zarOni: V.uzel(this.s).sloupec > 4 ? 'imperium' : 'civil', ...(u.druh === 'brana' ? { brana: 'otevrena' as const } : u.sloupec === 0 ? { brana: 'zavrena' as const } : {}) }
  }
  private sestav(): Bitva {
    const u = V.uzel(this.s), poz: Record<number, { q: number; r: number; l: number; smer: number }> = { [V.ID_ARCHY]: { q: 0, r: 0, l: 0, smer: 0 } }
    this.s.lode.forEach((l, i) => { const [q, r, h] = FORMACE[i % FORMACE.length]; poz[l.id] = { q, r, l: h, smer: 0 } })
    const kameni = u.druh === 'tezba' ? ([[4, 1], [-4, -1], [5, -3], [-3, 4], [1, -5], [2, 4]] as const).map(([q, r]) => ({ q, r, t: 'asteroidy' as const })) : []
    const b = postavBitvu({ seed: u.seed, my: [{ id: V.ID_ARCHY, trida: 'kolebka', jmeno: '', o: { trup: this.s.archa } }, ...this.s.lode.map(l => ({ id: l.id, trida: l.trida, jmeno: l.jmeno, o: { trup: l.trup } }))].slice(0, 9), oni: [], utocnik: 'my', bedny: 0, teren: kameni, pozice: poz })
    // záloha tu nemá smysl, celá flotila letí s archou
    for (const l of b.zaloha) b.lode.push(Object.assign(l, poz[l.id]))
    b.zaloha = []
    return b
  }
  private async postavScenu(): Promise<void> {
    if (!maGrafiku()) return
    const c = ++this.sceny
    this.scena?.zlikviduj()
    this.scena = null
    const pl = document.createElement('canvas')
    this.el.querySelector('.vy-3d')!.replaceChildren(pl)
    try {
      const { Bojiste3D } = await import('../bitva/scena')
      if (this.zavreno || this.stoji || c !== this.sceny) return
      this.obraz = this.sestav()
      const sc = new Bojiste3D(pl, this.obraz, { ...this.vzhled(), klid: true }, jeTelefon())
      this.velikost(sc)
      await sc.hotovo
      if (this.zavreno || this.stoji || c !== this.sceny) { sc.zlikviduj(); return }
      this.scena = sc
      pl.classList.add('jede')
    } catch (e) { console.warn('Výprava: 3D se nepodařilo spustit', e) }
  }
  private velikost(sc = this.scena): void {
    const w = window.innerWidth, h = window.innerHeight, tel = document.body.classList.contains('phone')
    sc?.velikost({ w, h, l: tel ? 0 : 250, r: tel ? 0 : 290, t: 44, b: tel ? 150 : 170 }, this.kvalita.stupen)
  }
  private krok = (ted: number): void => {
    if (this.zavreno) return
    this.raf = requestAnimationFrame(this.krok)
    const ms = ted - this.minule
    if (this.stoji || document.hidden || ms < 14) return
    this.minule = ted
    const dt = Math.min(0.1, ms / 1000)
    this.pohled.yaw += dt * 0.025
    if (!this.scena) return
    this.scena.snimek(this.pohled, dt)
    const q = maGrafiku.vynutit() ? 'stejne' : this.kvalita.zmer(ms)
    if (q === 'zmena') this.velikost()
    else if (q === 'vzdat') { this.scena.zlikviduj(); this.scena = null; this.el.querySelector('.vy-3d')!.replaceChildren() }
  }

  // ---------- panely ----------

  private prekresli(): void {
    if (!this.s.konec) AudioManager.hudba(this.s.naskok <= 1 ? 'tension' : 'cruise')
    const s = this.s, u = V.uzel(s)
    const pole = (k: string, x: string, tip = '', zle = false): string => `<span class="${zle ? 'bad' : ''}" title="${esc(tip)}"><small>${t(`vy.${k}`)}</small><b>${x}</b></span>`
    this.el.querySelector('.vy-lista')!.innerHTML = `<button data-a="menu">${t('vy.doMenu')}</button><b class="vy-den">${tf('vy.den', { n: s.den })}</b><span class="vy-kde">${esc(u.jmeno)}<small>${t(`vy.m.${u.druh}`)}</small></span>`
      + pole('ruda', fmtNum(s.ruda)) + pole('palivo', String(s.palivo), tf('vy.palivoTip', { n: V.cenaSkoku(s) }), s.palivo < V.cenaSkoku(s)) + pole('lide', String(s.lide), t('vy.lideTip'))
      + pole('naskok', '▸'.repeat(Math.max(0, Math.min(6, s.naskok))) || '0', t('vy.naskokTip'), s.naskok <= 1)
      + `<span class="vy-ar"><small>${t('vy.archa')} ${s.archa}/${V.ARCHA_MAX}</small><i><u style="width:${100 * s.archa / V.ARCHA_MAX}%"></u></i></span>${s.archa < V.ARCHA_MAX ? `<button data-a="oprav" data-h="archa" ${s.ruda < V.CENA_OPRAVY ? 'disabled' : ''}>${t('vy.opravit')}</button>` : ''}`
    this.el.querySelector('.vy-flotila')!.innerHTML = `<h4>${tf('vy.flotila', { n: s.lode.length, c: V.MAX_LODI })}</h4>${s.lode.map(l => this.karta(l)).join('')}`
      + `<h4>${t('vy.dok')}</h4><div class="vy-dok">${V.STAVBA.map(id => { const c = LODE[id], ne = s.lode.length >= V.MAX_LODI ? 'plno' : s.ruda < c.ruda ? 'ruda' : s.lide < c.lide ? 'lide' : null; return `<button data-a="postav" data-h="${id}" ${ne ? 'disabled' : ''} title="${ne ? esc(t(`vy.ne.${ne}`)) : ''}"><img src="${obr(id)}" alt=""><span>${typ(id)}<small>${t('vy.ruda')} ${c.ruda} · ${c.lide} ${t('pomezi.lide').toLowerCase()}</small></span></button>` }).join('')}</div>`
      + (this.hlaska ? `<p class="bad">${esc(this.hlaska)}</p>` : '')
    this.el.querySelector('.vy-denik')!.innerHTML = `<h4>${t('vy.denik')}</h4>${[...s.denik].reverse().slice(0, 40).map((z, i) => `<p class="${z.ton === 'dobre' ? 'ok' : z.ton === 'zle' ? 'bad' : ''}${i ? '' : ' prvni'}"><small>${z.den}</small>${esc(textZapisu(z))}</p>`).join('')}`
    this.mapa()
  }
  private karta(l: VLod): string {
    const m = maxT(l), k = l.kapitan, otev = this.otevrena === l.id, c = V.cenaOpravy(l)
    return `<div class="vy-lod${otev ? ' otev' : ''}"><button data-a="lod" data-h="${l.id}" aria-expanded="${otev}"><img src="${obr(l.trida)}" alt=""><span><b>${esc(l.jmeno)}</b><small>${typ(l.trida)} · ${esc(k.jmeno)}${'★'.repeat(k.perky.length)}</small></span><i class="pz-hp"><u style="width:${100 * l.trup / m}%;background:${l.trup / m > 0.6 ? '#79e08a' : l.trup / m > 0.3 ? '#e6c262' : '#ff7a63'}"></u></i></button>`
      + (l.trup < m ? `<button class="vy-op" data-a="oprav" data-h="${l.id}" ${this.s.ruda < V.CENA_OPRAVY ? 'disabled' : ''}>${t('vy.opravit')} ${l.trup}/${m} <small>${t('vy.ruda')} ${c}</small></button>` : '')
      + (otev ? `<div class="vy-det">${k.perky.map(p => `<p><em>★ ${t(`tb.perk.${p}`)}</em> ${t(`tb.perkCo.${p}`)}</p>`).join('')}<b>${tf('pomezi.moduly', { n: l.moduly.length, c: MISTA_MODULU[l.trida] })}</b><div class="vy-moduly">${(Object.keys(MODULY) as Modul[]).map(a => {
        const je = l.moduly.includes(a), ne = !je && (l.moduly.length >= MISTA_MODULU[l.trida] || this.s.ruda < MODULY[a])
        return `<button data-a="modul" data-h="${l.id}|${a}" class="${je ? 'active' : ''}" ${ne ? 'disabled' : ''} title="${esc(t(`pomezi.modulCo.${a}`))}">${t(`pomezi.modul.${a}`)}<small>${je ? t('pomezi.modulVen') : MODULY[a]}</small></button>`
      }).join('')}</div><button data-a="srot" data-h="${l.id}">${t('vy.srot')} (+${Math.round(LODE[l.trida].ruda * 0.4)})</button></div>` : '') + '</div>'
  }
  private mapa(): void {
    const s = this.s, u = V.uzel(s), W = 1000, H = 132, x = (a: Uzel): number => 44 + a.sloupec * (W - 88) / V.SKOKU, y = (a: Uzel): number => 26 + a.radek * 40, zna = (a: Uzel): boolean => a.sloupec <= u.sloupec + 2 || a.druh === 'brana'
    const c = this.cil !== null ? s.uzly[this.cil] : null, akt = !s.bitva && !s.udalost && !s.konec
    const cary = s.uzly.flatMap(a => a.dal.map(j => { const b = s.uzly[j], ted = a.id === s.kde; return `<line x1="${x(a)}" y1="${y(a)}" x2="${x(b)}" y2="${y(b)}" class="${ted ? 'ted' : ''}${ted && j === this.cil ? ' vyb' : ''}"/>` })).join('')
    const body = s.uzly.map(a => { const lze = u.dal.includes(a.id); return `<g class="vy-u ${zna(a) ? a.druh : ''}${a.id === s.kde ? ' zde' : ''}${lze ? ' lze' : ''}${a.id === this.cil ? ' vyb' : ''}${a.sloupec < u.sloupec ? ' minul' : ''}" transform="translate(${x(a)} ${y(a)})" ${lze ? `data-uzel="${a.id}" role="button" tabindex="0" aria-label="${esc(`${a.jmeno}, ${t(`vy.m.${a.druh}`)}`)}"` : ''}><circle r="22" class="dotek"/><circle r="13"/><text y="5">${zna(a) ? IKONY[a.druh] : '·'}</text></g>` }).join('')
    // stíhači na mapě: o kolik skoků jsou vzadu
    const st = u.sloupec - s.naskok, lovec = `<path class="vy-lovec" d="M${44 + st * (W - 88) / V.SKOKU} 6 v120" /><text class="vy-lovec" x="${50 + st * (W - 88) / V.SKOKU}" y="126">◂</text>`
    const p = c ?? null, mlha = u.druh === 'mlhovina'
    this.el.querySelector('.vy-mapa')!.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${lovec}${cary}${body}</svg><div class="vy-akce"><p>${p ? `<b>${esc(p.jmeno)}</b> · ${t(`vy.m.${p.druh}`)}. ${t(`vy.mp.${p.druh}`)}` : `${t('vy.vyber')} <span class="dim">${tf('vy.skoku', { n: u.sloupec, c: V.SKOKU })}</span>`}</p>`
      + (u.zasoba > 0 && akt ? `<button data-a="tez">${tf(mlha ? 'vy.sber' : 'vy.tezit', { r: mlha ? 10 : V.TEZBA_RUDA, p: mlha ? 7 : 2 })}</button>` : '') + (akt ? `<button data-a="vodik">${t('vy.vodik')}</button>` : '')
      + `<button class="vy-go" data-a="skok" ${p && akt && s.palivo >= V.cenaSkoku(s) ? '' : 'disabled'}>${t('vy.skok')} <small>${t('vy.palivo')} ${V.cenaSkoku(s)}</small></button></div>`
  }

  // ---------- ovládání ----------

  private zkus(ne: string | null): void { this.hlaska = ne ? t(`vy.ne.${ne}`) : ''; this.zvuk.ui(ne ? 2 : 1) }
  private klik(c: Element): void {
    if (this.stoji) return
    const u = c.closest<HTMLElement>('[data-uzel]')
    if (u) { this.cil = Number(u.dataset.uzel); this.zvuk.ui(0); this.mapa(); return }
    const b = c.closest<HTMLButtonElement>('button[data-a]')
    if (!b || b.disabled) return
    const s = this.s, h = b.dataset.h ?? '', slozeni = s.lode.map(l => l.id).join()
    switch (b.dataset.a) {
      case 'menu': this.zavri(); this.v.zpet(); return
      case 'lod': this.otevrena = this.otevrena === Number(h) ? null : Number(h); break
      case 'oprav': this.zkus(V.oprav(s, h === 'archa' ? 'archa' : Number(h))); break
      case 'postav': this.zkus(V.postav(s, h)); break
      case 'modul': { const [id, m] = h.split('|'); this.zkus(V.modul(s, Number(id), m as Modul)); break }
      case 'srot': this.zkus(V.sesrotuj(s, Number(h))); break
      case 'tez': this.zkus(V.tez(s)); break
      case 'vodik': V.sbirej(s); this.zvuk.ui(1); break
      case 'skok': this.skoc(); return
    }
    uloz(s)
    this.prekresli()
    if (slozeni !== s.lode.map(l => l.id).join()) void this.postavScenu()
    this.dalsi()
  }
  private skoc(): void {
    if (this.cil === null) return
    const ne = V.skoc(this.s, this.cil)
    if (ne) { this.zkus(ne); this.prekresli(); return }
    this.cil = null
    uloz(this.s)
    this.zvuk.skok()
    const z = this.el.querySelector('.vy-skok')!
    z.classList.add('leti')
    this.stoji = true
    window.setTimeout(() => {
      if (this.zavreno) return
      this.stoji = false
      this.prekresli()
      void this.postavScenu()
      window.setTimeout(() => { z.classList.remove('leti'); if (!this.zavreno) window.setTimeout(() => this.dalsi(), 900) }, 500)
    }, 900)
  }

  // ---------- co čeká ----------

  private okno(html: string): HTMLElement { const el = this.v.ui.overlay(html); el.classList.add('pz-okno', 'vy-okno'); return el }
  private dalsi(): void {
    const s = this.s
    if (this.zavreno || this.stoji || document.querySelector('.vy-okno')) return
    uloz(s)
    if (s.konec) { this.konec(); return }
    if (s.korist.length) { this.korist(s.korist[0]); return }
    if (s.vyber) { this.odmena(s.vyber); return }
    const p = V.cekaPovyseni(s)
    if (p) { this.povyseni(p.lod, p.nabidka); return }
    if (s.bitva) { this.predBitvou(); return }
    if (s.udalost) this.rozhodnuti(s.udalost)
  }
  /** cenu volby skládáme z dat, ať text nikdy neslibuje něco jiného, než se stane */
  private dopad(d: Dopad): string {
    const o: string[] = []
    for (const [k, n] of [['ruda', d.ruda], ['palivo', d.palivo], ['lide', d.lide], ['naskok', d.naskok]] as const) if (n) o.push(`${t(`vy.${k}`).toLowerCase()} ${znam(n)}`)
    if (d.trup) o.push(tf('vy.dp.trup', { n: d.trup }))
    if (d.archa) o.push(`${t('vy.archa')} ${znam(d.archa)}`)
    if (d.lod) o.push(tf('vy.dp.lod', { l: typ(d.lod[0]) }))
    if (d.stopa) o.push(t('vy.dp.stopa'))
    return o.join(', ') || t('vy.dp.nic')
  }
  private rozhodnuti(id: string): void {
    const r = rozhodnuti(id)
    if (!r) { this.s.udalost = null; return }
    const hlas = (i: 0 | 1): string => `<div class="vy-hlas">${avatarHtml(r.hlasy[i])}<p>${esc(t(`vy.u.${id}.${i ? 'b' : 'a'}`))}</p></div>`
    const el = this.okno(`<div class="brief vy-sit">${esc(t(`vy.u.${id}.t`))}</div>${hlas(0)}${hlas(1)}${r.volby.map(v => `<button class="dok-volba" data-volba="${v.id}" ${lzeVolba(this.s, v) ? '' : 'disabled'}><span>${esc(t(`vy.u.${id}.${v.id}`))}</span><span class="dok-popis">${esc(this.dopad(v.d))}</span></button>`).join('')}`)
    el.querySelectorAll<HTMLElement>('[data-volba]').forEach(b => this.v.ui.onTap(b, () => {
      const pred = this.s.lode.length
      if (!zvol(this.s, b.dataset.volba!)) return
      this.zvuk.ui(1)
      el.remove()
      if (this.s.lode.length !== pred) void this.postavScenu()
      this.prekresli()
      this.dalsi()
    }))
  }
  private predBitvou(): void {
    const s = this.s, d = s.bitva!.druh, oni = V.nepritel(s), bez = V.bezVelitele(s), vyhra = bez.vysledek!.vitez === 'my', padne = bez.lode.filter(l => l.strana === 'my' && l.id !== V.ID_ARCHY && (l.stav === 'znicena' || l.stav === 'zajata')).length
    const radek = (trida: string, jmeno: string, popis: string): string => `<div class="pz-lod"><img src="${obr(trida)}" alt=""><span><b>${esc(jmeno)}</b><small class="dim">${typ(trida)}${popis}</small></span></div>`
    const n = Math.max(1, Math.ceil(s.lode.length * 0.6)), ukol = d === 'boj' || d === 'stihaci' ? '' : d === 'blokada' ? tf(n === 1 ? 'vy.u.blokada1' : 'vy.u.blokada', { n }) : t(`vy.u.${d}`)
    const lovec = V.lovecHraje(s) || V.lovecPlati(s), rec = V.lovecPlati(s) ? 'splaceno' : d === 'brana' ? 'brana' : s.lovec.minule === 'nic' ? 'prvni' : s.lovec.minule
    const el = this.okno(`<h2>${t(`vy.b.${d}`)}</h2><div class="pz-ud">${avatarHtml('tactical')}<div class="brief">${t(`vy.bt.${d}`)}</div></div>${lovec ? `<div class="pz-ud vy-lovec">${avatarHtml('rival')}<div class="brief"><b>Tadeo Arriaga</b> ${esc(t(`vy.l.${rec}`))}</div></div>` : ''}${ukol ? `<div class="amber">${ukol}</div>` : ''}<div class="pz-proti"><div>${s.lode.map(l => radek(l.trida, l.jmeno, ` · ${tf('vy.trup', { n: l.trup, c: maxT(l) })}`)).join('')}</div><div>${oni.map(l => radek(l.trida, l.jmeno, '')).join('')}</div></div>`
      + `<div class="pz-bez"><small>${t('pomezi.bitva.bez')}</small><span><b class="${vyhra ? 'ok' : 'bad'}">${t(vyhra ? 'pomezi.bitva.bezVyhra' : 'pomezi.bitva.bezProhra')}</b> ${tf('pomezi.bitva.bezZtraty', { n: padne, m: bez.lode.filter(l => l.strana === 'oni' && (l.stav === 'znicena' || l.stav === 'zajata')).length })}</span></div>`
      + `<div class="pz-dole"><button id="vy-velet" class="pz-hlavni">${t('pomezi.bitva.velet')}</button><button id="vy-nechat">${t('pomezi.bitva.nechat')}</button>${d === 'stihaci' || d === 'brana' ? '' : `<button id="vy-obejit" ${s.palivo < V.CENA_OBEJITI ? 'disabled' : ''}>${tf('vy.obejit', { p: V.CENA_OBEJITI })}</button>`}</div>`)
    const tap = this.v.ui.onTap
    tap(el.querySelector('#vy-obejit'), () => { const ne = V.obejdi(s); if (ne) return; el.remove(); this.prekresli(); this.dalsi() })
    tap(el.querySelector('#vy-nechat'), () => { el.remove(); this.poBitve(bez, false) })
    tap(el.querySelector('#vy-velet'), () => {
      el.remove()
      this.stoji = true
      this.el.hidden = true
      this.sceny++
      this.scena?.zlikviduj()
      this.scena = null
      hrajBitvu({ bitva: V.bitvaVypravy(s), styl: V.stylVypravy(s), vzhled: { ...this.vzhled(), zarOni: V.jeDorada(s) ? 'imperium' : 'civil' }, titul: V.uzel(s).jmeno, ...(ukol ? { ukol } : {}), barvaOni: '#ff8d78', ui: this.v.ui, ...(V.lovecHraje(s) ? { protivnik: { id: V.LOVEC.id, hlas: kdy => `${avatarHtml('rival')}<p><b>Tadeo Arriaga</b> ${esc(t(`vy.l.${kdy}`))}</p>` } } : {}), konec: st => { this.el.hidden = false; this.stoji = false; this.minule = performance.now(); this.poBitve(st, true) } })
    })
  }
  private poBitve(st: Bitva, velel: boolean): void {
    const v = V.poBitve(this.s, st, velel)
    uloz(this.s)
    track('mission_end', { win: v.vyhra, vyprava: true, velel }, 'skirmish')
    void this.postavScenu()
    this.prekresli()
    const el = this.okno(`<h2 class="${v.vyhra ? 'win' : 'lose'}">${t(v.vyhra ? 'tb.konec.my' : 'tb.konec.oni')}</h2><div class="brief">${esc(textZapisu([...this.s.denik].reverse().find(z => z.klic.startsWith('vyhra') || z.klic.startsWith('prohra'))!))}</div>${v.ruda ? `<div class="amber">${tf('vy.zisk', { n: znam(v.ruda) })}</div>` : ''}${v.ztraceno.length ? `<div class="bad">${tf('vy.padla', { l: esc(v.ztraceno.join(', ')) })}</div>` : ''}<div class="pz-dole"><button id="vy-ok" class="pz-hlavni">${t('pomezi.dal')}</button></div>`)
    this.v.ui.onTap(el.querySelector('#vy-ok'), () => { el.remove(); this.dalsi() })
  }
  private korist(l: VLod): void {
    const c = LODE[l.trida], ne = this.s.lide < c.lide ? 'lide' : this.s.lode.length >= V.MAX_LODI ? 'plno' : null
    const el = this.okno(`<h2>${t('pomezi.korist')}</h2><img class="pz-kor" src="${obr(l.trida)}" alt=""><div class="brief">${tf('vy.koristText', { l: esc(l.jmeno), t: typ(l.trida), n: l.trup, c: maxT(l) })}</div><div class="pz-dole"><button id="vy-pos" class="pz-hlavni" ${ne ? 'disabled' : ''}>${tf('vy.korist.posadka', { n: c.lide })}</button><button id="vy-sr">${tf('vy.korist.srot', { n: Math.round(c.ruda * 0.4) })}</button></div>${ne ? `<div class="dim">${t(`vy.ne.${ne}`)}</div>` : ''}`)
    for (const [id, co] of [['#vy-pos', 'posadka'], ['#vy-sr', 'srot']] as const) this.v.ui.onTap(el.querySelector(id), () => { if (V.korist(this.s, l.id, co)) return; el.remove(); if (co === 'posadka') void this.postavScenu(); this.prekresli(); this.dalsi() })
  }
  private odmena(z: readonly Odmena[]): void {
    const el = this.okno(`<h2>${t('vy.odmena')}</h2><div class="brief">${t('vy.odmenaText')}</div>${z.map(o => { const { opravy, bitvy, ...d } = V.ODMENY[o]; return `<button class="dok-volba" data-odmena="${o}"><span>${t(`vy.o.${o}`)}</span><span class="dok-popis">${esc(opravy ? tf('vy.o.opravy', { n: opravy }) : bitvy ? t('vy.o.bitvy') : this.dopad(d))}</span></button>` }).join('')}`)
    el.querySelectorAll<HTMLElement>('[data-odmena]').forEach(b => this.v.ui.onTap(b, () => { if (!V.vezmi(this.s, b.dataset.odmena as Odmena)) return; this.zvuk.ui(1); el.remove(); this.prekresli(); this.dalsi() }))
  }
  private povyseni(l: VLod, nabidka: readonly Perk[]): void {
    const el = this.okno(`<h2>${t('pomezi.povyseni')}</h2><img class="pz-kor nizky" src="${obr(l.trida)}" alt=""><div class="brief">${tf('pomezi.povyseniText', { j: esc(l.kapitan.jmeno), l: esc(l.jmeno) })}</div>${nabidka.map(p => `<button class="dok-volba" data-perk="${p}"><span>${t(`tb.perk.${p}`)}</span><span class="dok-popis">${t(`tb.perkCo.${p}`)}</span></button>`).join('')}`)
    el.querySelectorAll<HTMLElement>('[data-perk]').forEach(b => this.v.ui.onTap(b, () => { if (!V.povys(this.s, l.id, b.dataset.perk as Perk)) return; el.remove(); this.prekresli(); this.dalsi() }))
  }
  private konec(): void {
    const s = this.s, k = s.konec!, st = s.statistika, denik = s.denik.map(z => `${tf('vy.den', { n: z.den })}: ${textZapisu(z)}`).join('\n')
    smaz()
    const prvni = zapisRekord(s), body = V.skore(s)
    if (s.den0) zapisDen(s.den0, body)
    AudioManager.hudba(k.vyhra ? 'victory' : 'defeat')
    const el = this.okno(`<img class="vy-konec" src="img/vyprava/konec-${k.jak}.jpg" alt=""><h2 class="${k.vyhra ? 'win' : 'lose'}">${t(`vy.konec.${k.jak}`)}</h2><div class="brief">${t(`vy.konecT.${k.jak}`)}</div><div class="vy-body"><b>${V.skore(s)}</b> ${t('vy.bodu')}${prvni ? ` · <em>${t('vy.rekord')}</em>` : ''}${s.vyzva !== undefined ? `<br>${tf(body > s.vyzva ? 'vy.vyzvaAno' : 'vy.vyzvaNe', { n: s.vyzva })}` : ''}${s.den0 ? `<br>${tf('vy.denniKonec', { d: s.den0 })}` : ''}</div><button id="vy-vyzvat">${t('vy.vyzvat')}</button><div class="dim">${tf('vy.stat', { d: s.den, b: st.bitev, v: st.vyher, l: s.lode.length, p: s.padli.length, z: st.zajato })}</div><h4>${t('vy.denik')}</h4><div class="vy-cely">${s.denik.map(z => `<p><small>${z.den}</small>${esc(textZapisu(z))}</p>`).join('')}</div><div class="pz-dole"><button id="vy-kop">${t('vy.kopie')}</button><button id="vy-znovu" class="pz-hlavni">${t('vy.nova')}</button><button id="vy-men">${t('vy.doMenu')}</button></div>`)
    this.v.ui.onTap(el.querySelector('#vy-vyzvat'), () => { void posliVyzvu({ rezim: 'v', seed: s.seed, obt: s.obt, start: s.start, skore: body }, tf('vy.vyzvaText', { n: body }), el.querySelector('#vy-vyzvat')!, t('vy.zkopirovano')) })
    this.v.ui.onTap(el.querySelector('#vy-kop'), () => { void navigator.clipboard?.writeText(denik).then(() => { el.querySelector('#vy-kop')!.textContent = t('vy.zkopirovano') }).catch(() => { /* schránka není */ }) })
    this.v.ui.onTap(el.querySelector('#vy-znovu'), () => { el.remove(); this.zavri(); ukazVypravu({ ...this.v, vyzva: undefined }) })
    this.v.ui.onTap(el.querySelector('#vy-men'), () => { el.remove(); this.zavri(); this.v.zpet() })
  }
  private zavri(): void {
    if (!this.s.konec) uloz(this.s)
    this.zavreno = true
    AudioManager.hudba(null)
    cancelAnimationFrame(this.raf)
    for (const f of this.uklid) f()
    this.scena?.zlikviduj()
    this.el.remove()
  }
}
