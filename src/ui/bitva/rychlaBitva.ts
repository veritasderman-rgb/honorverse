/** Rychlá bitva: výběr flotily proti známému nepříteli a po boji srovnání s tím, jak by dopadli kapitáni sami. */
import { bojiste, FLOTILY, rychlaBitva } from '../../bitva/nahodna'
import { dohraj } from '../../bitva/rychle'
import { STYL } from '../../bitva/souper'
import { postavBitvu } from '../../bitva/svet'
import type { Bitva } from '../../bitva/typy'
import { SHIP_CLASSES } from '../../data/defs'
import { track } from '../analytics'
import { t, tf } from '../i18n'
import { esc, SHIP_IMAGES } from '../panels'
import { hrajBitvu } from './obrazovka'
import type { Volby } from './operaceObrazovka'

const KLIC = 'wob-rychla-serie-v1'
function serie(): { n: number; m: number } {
  try { const x = JSON.parse(localStorage.getItem(KLIC) ?? '{}') as { n?: unknown; m?: unknown }; const c = (y: unknown): number => (Number.isInteger(y) && (y as number) >= 0 ? y as number : 0); return { n: c(x?.n), m: c(x?.m) } } catch { return { n: 0, m: 0 } }
}
function zapisSerii(vyhra: boolean): { n: number; m: number } {
  const s = serie(), n = vyhra ? s.n + 1 : 0, o = { n, m: Math.max(s.m, n) }
  try { localStorage.setItem(KLIC, JSON.stringify(o)) } catch { /* plno */ }
  return o
}
const typ = (id: string): string => t(`hull.${SHIP_CLASSES[id].hullCode}`), obr = (id: string): string => `<img src="img/${SHIP_IMAGES[id]}.png" alt="${esc(typ(id))}">`
/** „2× Torpédoborec, Lehký křižník“ */
const popis = (lode: readonly string[]): string => [...new Set(lode)].map(id => { const n = lode.filter(x => x === id).length; return `${n > 1 ? `${n}× ` : ''}${typ(id)}` }).join(', ')
const novySeed = (): number => Math.floor(Math.random() * 1e6)

export interface Souhrn { vyhra: boolean; ztraty: number; nasich: number; vyrazeno: number; jejich: number }
export function souhrn(s: Bitva): Souhrn {
  const pryc = (k: 'my' | 'oni'): number => s.lode.filter(l => l.strana === k && (l.stav === 'znicena' || l.stav === 'zajata')).length
  const vse = (k: 'my' | 'oni'): number => [...s.lode, ...s.zaloha].filter(l => l.strana === k).length
  return { vyhra: s.vysledek?.vitez === 'my', ztraty: pryc('my'), nasich: vse('my'), vyrazeno: pryc('oni'), jejich: vse('oni') }
}
/** co velení změnilo proti kapitánům; klíč textu op.rb.rozdil.* */
export const rozdil = (ty: Souhrn, oni: Souhrn): 'plus' | 'minus' | 'lip' | 'stejne' =>
  ty.vyhra !== oni.vyhra ? (ty.vyhra ? 'plus' : 'minus') : ty.vyhra && ty.ztraty < oni.ztraty ? 'lip' : 'stejne'

export function rychla(v: Volby, vel: number, obt: number, seed = novySeed()): void {
  const b = rychlaBitva(seed, vel), x = serie()
  const el = v.ui.overlay(`<h2>${t('op.rychla')}</h2><div class="brief">${t(`op.rb.${bojiste(seed)}`)} ${t(b.utocnik === 'my' ? 'op.rb.utocis' : 'op.rb.branis')}</div>`
    + `<h4>${t('op.rb.oni')}</h4><div class="rb-oni">${b.oni.map(l => obr(l.trida)).join('')}<span>${popis(b.oni.map(l => l.trida))}</span></div>`
    + `<h4>${t('op.rb.vyber')}</h4><div class="rb-vyber">${FLOTILY[vel].map((f, i) => `<button data-flotila="${i}"><span>${f.map(obr).join('')}</span><b>${popis(f)}</b>${f.length === 1 ? `<small>${t('op.rb.zkuseny')}</small>` : ''}</button>`).join('')}</div>`
    + (x.m ? `<div class="dim">${tf('op.rb.serie', { ...x })}</div>` : '')
    + `<div class="pz-dole"><button id="rb-jina">${t('op.rb.jina')}</button><button id="rb-zpet">${t('op.zpet')}</button></div>`)
  el.classList.add('pz-okno')
  v.ui.onTap(el.querySelector('#rb-jina'), () => { el.remove(); rychla(v, vel, obt) })
  v.ui.onTap(el.querySelector('#rb-zpet'), () => { el.remove(); v.zpet() })
  el.querySelectorAll<HTMLElement>('[data-flotila]').forEach(k => v.ui.onTap(k, () => { el.remove(); boj(v, vel, obt, seed, Number(k.dataset.flotila)) }))
}

function boj(v: Volby, vel: number, obt: number, seed: number, flotila: number): void {
  const H = ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6', '#ff9a78', '#dfe8ff'], zivot = seed % 5 % 4, plyn = zivot === 0 && seed % 3 === 0, styl = [STYL.snadny, STYL.bezny, STYL.tvrdy][obt]
  const nova = (): Bitva => postavBitvu(rychlaBitva(seed, vel, flotila))
  track('mission_start', { op: 'rychla' }, 'skirmish')
  hrajBitvu({
    bitva: nova(), styl, titul: t('op.rychla'), barvaOni: '#ff8d78', ui: v.ui,
    vzhled: { hvezda: H[seed % 6], planeta: plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][zivot], plyn, zivot, seed, zarOni: 'imperium' },
    konec: s => {
      const ty = souhrn(s), kap = souhrn(dohraj(nova(), STYL.kapitani, styl)), x = zapisSerii(ty.vyhra), r = rozdil(ty, kap)
      track('mission_end', { win: ty.vyhra, op: 'rychla', rozdil: r }, 'skirmish')
      const radek = (kdo: string, a: Souhrn): string => `<div class="row"><b>${t(kdo)}: <span class="${a.vyhra ? 'ok' : 'bad'}">${t(a.vyhra ? 'op.rb.vyhra' : 'op.rb.prohra')}</span></b><span>${tf('op.rb.ztraty', { a: a.ztraty, b: a.nasich, c: a.vyrazeno, d: a.jejich })}</span></div>`
      const el = v.ui.overlay(`<h2 class="${ty.vyhra ? 'win' : 'lose'}">${t(ty.vyhra ? 'tb.konec.my' : 'tb.konec.oni')}</h2><div class="brief">${t(`op.rb.rozdil.${r}`)}</div><div class="rb-srov">${radek('op.rb.ty', ty)}${radek('op.rb.kap', kap)}</div><div class="amber">${tf('op.rb.serie', { ...x })}</div>`
        + `<div class="pz-dole"><button id="rb-dalsi" class="pz-hlavni">${t('op.rb.dalsi')}</button><button id="rb-znovu">${t('op.rb.znovu')}</button><button id="rb-seznam">${t('op.seznam')}</button></div>`)
      el.classList.add('pz-okno')
      v.ui.onTap(el.querySelector('#rb-dalsi'), () => { el.remove(); rychla(v, vel, obt) })
      v.ui.onTap(el.querySelector('#rb-znovu'), () => { el.remove(); rychla(v, vel, obt, seed) })
      v.ui.onTap(el.querySelector('#rb-seznam'), () => { el.remove(); v.zpet() })
    },
  })
}
