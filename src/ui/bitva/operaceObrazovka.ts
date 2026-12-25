/** Seznam operací, rychlá bitva a zápis hvězd. Bitvu hraje obrazovka tahové bitvy. */
import { bitvaOperace, hvezdy, OPERACE, type Operace } from '../../bitva/operace'
import { STYL } from '../../bitva/souper'
import { postavBitvu, type VolbyBitvy } from '../../bitva/svet'
import type { Povaha } from '../../bitva/typy'
import { track } from '../analytics'
import { t, tf } from '../i18n'
import { avatarHtml, esc } from '../panels'
import type { UiDeps } from '../posadka/rozhovor'
import '../pomezi/pomezi.css'
import { hrajBitvu } from './obrazovka'

const KLIC = 'wob-operace-v1'
export function nactiHvezdy(): Record<string, number> {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KLIC) ?? '{}')
    return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k, v]) => OPERACE.some(o => o.id === k) && typeof v === 'number').map(([k, v]) => [k, Math.min(3, Math.max(0, Math.floor(v as number)))])) : {}
  } catch { return {} }
}
const zapis = (id: string, n: number): void => { const h = nactiHvezdy(); if ((h[id] ?? 0) >= n) return; h[id] = n; try { localStorage.setItem(KLIC, JSON.stringify(h)) } catch { /* plno */ } }
const hv = (n: number): string => `<span class="op-hv" aria-label="${n}/3">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`

interface Volby { ui: UiDeps; zpet: () => void }
let velikost = 1, obtiznost = 1

export function ukazOperace(v: Volby): void {
  const h = nactiHvezdy(), splneno = OPERACE.filter(o => h[o.id]).length, otevreno = (i: number): boolean => i <= splneno + 1 || (h[OPERACE[i].id] ?? 0) > 0
  const rada = (co: string, n: number, vyb: number): string => Array.from({ length: n }, (_, i) => `<button data-${co}="${i}" class="${i === vyb ? 'active' : ''}">${t(`op.${co}.${i}`)}</button>`).join('')
  const el = v.ui.overlay(`<h2>${t('op.titul')}</h2><div class="brief">${t('op.uvod')}</div><div class="op-seznam">${OPERACE.map((o, i) =>
    `<button data-op="${i}" ${otevreno(i) ? '' : `disabled title="${esc(t('op.zamceno'))}"` } style="background-image:linear-gradient(90deg,#061018f0 35%,#06101855),url(img/operace/${o.id}.jpg)"><b>${i + 1}. ${esc(t(`op.${o.id}.t`))}</b><small>${esc(t(otevreno(i) ? `op.${o.id}.u` : 'op.zamceno'))}</small>${hv(h[o.id] ?? 0)}</button>`).join('')}</div>`
    + `<h4>${t('op.rychla')}</h4><div class="dim">${t('op.rychlaPopis')}</div><div class="mz-radek"><span>${t('op.velikost')}:</span> ${rada('vel', 3, velikost)}</div><div class="mz-radek"><span>${t('op.obt')}:</span> ${rada('obt', 3, obtiznost)}</div>`
    + `<div class="pz-dole"><button id="op-rychla" class="pz-hlavni">${t('op.rychla')}</button><button id="op-zpet">${t('op.zpet')}</button></div>`)
  el.classList.add('pz-okno', 'pz-start', 'op-okno')
  el.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-op],[data-vel],[data-obt]')
    if (!b || b.disabled) return
    if (b.dataset.op) { el.remove(); uvod(v, Number(b.dataset.op)); return }
    if (b.dataset.vel) velikost = Number(b.dataset.vel)
    if (b.dataset.obt) obtiznost = Number(b.dataset.obt)
    b.parentElement!.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b))
  })
  v.ui.onTap(el.querySelector('#op-zpet'), () => { el.remove(); v.zpet() })
  v.ui.onTap(el.querySelector('#op-rychla'), () => { el.remove(); rychla(v) })
}

function uvod(v: Volby, i: number): void {
  const o = OPERACE[i]
  const el = v.ui.overlay(`<div class="op-obr" style="background-image:url(img/operace/${o.id}.jpg)"></div><h2>${esc(t(`op.${o.id}.t`))}</h2><div class="pz-ud">${avatarHtml(o.mluvci)}<div class="brief">${esc(t(`op.${o.id}.b`))}</div></div><div class="pz-bez"><small>★</small><span>${esc(t(`op.${o.id}.u`))}</span><small>★</small><span>${t('op.hv2')}</span><small>★</small><span>${tf('op.hv3', { n: o.doKol })}</span></div>`
    + `<div class="pz-dole"><button id="op-start" class="pz-hlavni">${t('op.velet')}</button><button id="op-seznam">${t('op.zpet')}</button></div>`)
  el.classList.add('pz-okno')
  v.ui.onTap(el.querySelector('#op-seznam'), () => { el.remove(); ukazOperace(v) })
  v.ui.onTap(el.querySelector('#op-start'), () => { el.remove(); hraj(v, i, o) })
}
function hraj(v: Volby, i: number, o: Operace): void {
  track('mission_start', { op: o.id }, 'skirmish')
  hrajBitvu({
    bitva: bitvaOperace(o), styl: o.styl, vzhled: { ...o.vzhled, zarOni: o.zarOni }, titul: t(`op.${o.id}.t`), ukol: t(`op.${o.id}.u`), barvaOni: o.zarOni === 'civil' ? '#ffc25a' : '#ff8d78', ui: v.ui,
    skryj: o.skryj, nove: (OPERACE[i - 1]?.skryj ?? []).filter(a => !o.skryj?.includes(a)),
    rady: nactiHvezdy()[o.id] ? [] : Array.from({ length: o.rad }, (_, k) => t(`op.${o.id}.r${k + 1}`)),
    konec: s => {
      const n = hvezdy(o, s), cele = !s.lode.some(l => l.strana === 'my' && (l.stav === 'znicena' || l.stav === 'zajata'))
      zapis(o.id, n)
      track('mission_end', { win: n > 0, op: o.id, hvezd: n }, 'skirmish')
      const radek = (ok: boolean, x: string): string => `<div class="row ${ok ? 'ok' : 'dim'}"><span>${ok ? '★' : '☆'} ${esc(x)}</span></div>`
      const el = v.ui.overlay(`<h2 class="${n ? 'win' : 'lose'}">${t(n ? 'op.splneno' : 'op.nesplneno')}</h2><div class="pz-ud">${avatarHtml(o.mluvci)}<div class="brief">${esc(t(`op.${o.id}.${n ? 'v' : 'p'}`))}</div></div>`
        + radek(n > 0, t('op.hv1')) + radek(n > 0 && cele, t('op.hv2')) + radek(n > 0 && s.kolo - 1 <= o.doKol, tf('op.hv3', { n: o.doKol }))
        + `<div class="pz-dole">${n && i + 1 < OPERACE.length ? `<button id="op-dal" class="pz-hlavni">${t('op.dalsi')}</button>` : ''}<button id="op-znovu">${t('op.znovu')}</button><button id="op-seznam">${t('op.seznam')}</button></div>`)
      el.classList.add('pz-okno')
      v.ui.onTap(el.querySelector('#op-dal'), () => { el.remove(); uvod(v, i + 1) })
      v.ui.onTap(el.querySelector('#op-znovu'), () => { el.remove(); hraj(v, i, o) })
      v.ui.onTap(el.querySelector('#op-seznam'), () => { el.remove(); ukazOperace(v) })
    },
  })
}

const MY = [[['cl-sokol'], ['dd-vichr', 'dd-vichr']], [['ca-bastion', 'dd-vichr'], ['cl-sokol', 'cl-sokol', 'dd-vichr'], ['ca-bastion', 'cl-sokol']], [['bc-praporec', 'cl-sokol', 'dd-vichr', 'dd-vichr'], ['ca-bastion', 'ca-bastion', 'cl-sokol', 'dd-vichr'], ['bc-praporec', 'ca-bastion', 'cl-sokol', 'dd-vichr', 'dd-vichr']]]
const ONI: Record<string, string> = { 'dd-vichr': 'dd-cadiz', 'cl-sokol': 'cl-sevilla', 'ca-bastion': 'ca-burgos', 'bc-praporec': 'bc-aragon' }
const JM = ['Naděje', 'Rorýs', 'Kormorán', 'Ledňáček', 'Bludička'], JO = ['Toledo', 'Granada', 'León', 'Murcia', 'Navarra'], PO: Povaha[] = ['palebna', 'utocna', 'lstiva', 'opatrna']
/** vyrovnané síly na náhodném bojišti */
export function rychlaBitva(seed: number, vel: number): VolbyBitvy {
  const z = MY[vel][seed % MY[vel].length]
  return {
    seed, utocnik: seed % 2 ? 'my' : 'oni', asteroidy: seed % 4 === 0, mlha: seed % 4 === 1, ...(seed % 4 === 2 ? { boure: [3, 6] } : {}), bedny: 0,
    my: z.map((trida, i) => ({ id: i + 1, trida, jmeno: JM[i] })), oni: z.map((trida, i) => ({ id: 50 + i, trida: ONI[trida], jmeno: JO[i], povaha: PO[(seed + i) % 4] })),
  }
}
function rychla(v: Volby): void {
  const seed = Math.floor(Math.random() * 1e6), H = ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6', '#ff9a78', '#dfe8ff'], zivot = seed % 4, plyn = zivot === 0 && seed % 3 === 0
  track('mission_start', { op: 'rychla' }, 'skirmish')
  hrajBitvu({
    bitva: postavBitvu(rychlaBitva(seed, velikost)), styl: [STYL.snadny, STYL.bezny, STYL.tvrdy][obtiznost], titul: t('op.rychla'), barvaOni: '#ff8d78', ui: v.ui,
    vzhled: { hvezda: H[seed % 6], planeta: plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][zivot], plyn, zivot, seed, zarOni: 'imperium' },
    konec: s => { track('mission_end', { win: s.vysledek?.vitez === 'my', op: 'rychla' }, 'skirmish'); ukazOperace(v) },
  })
}
