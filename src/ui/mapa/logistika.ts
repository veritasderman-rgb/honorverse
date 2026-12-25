/**
 * Hvězdná mapa — tažení v menu: výběr trasy k misi, okno zásob a řádek
 * v přípravě mise. Pravidla jsou v mezimise/tazeni.ts, tady je jen obrazovka.
 */
import { missionTitle } from '../../data/briefings'
import { SCENARIOS } from '../../data/missions'
import { dojdeKeStretu, trasyMise, type Trasa } from '../../data/trasy'
import { getLang, fmtDec, t, tf } from '../i18n'
import { nactiDok, type Dok } from '../mezimise/dok'
import * as Tz from '../mezimise/tazeni'
import { esc } from '../panels'
import { krivka } from './model'
import type { Bod } from './kamera'

const nazev = (id: string): string => missionTitle(id, SCENARIOS[id]?.title ?? id)
const mil = (n: number): string => fmtDec(Math.abs(n), Number.isInteger(n) ? 0 : 1)

/** co trasa změní na začátku mise, v číslech */
export function nasledky(tr: Trasa): string[] {
  const z = tr.zmena
  if (!z) return [t('tazeni.trasa.vychozi')]
  const r: string[] = []
  if (z.vyska) r.push(tf(z.vyska > 0 ? 'tazeni.nasledek.nad' : 'tazeni.nasledek.pod', { n: mil(z.vyska) }))
  if (z.otoc) r.push(tf('tazeni.nasledek.bok', { n: Math.abs(z.otoc) }))
  if (z.posun) r.push(tf(`tazeni.nasledek.${z.smer ?? 'cil'}`, { n: mil(Math.round(Math.hypot(...z.posun) * 10) / 10) }))
  if (z.rychlost) r.push(tf('tazeni.nasledek.rychlost', { n: Math.round((z.rychlost - 1) * 100) }))
  if (z.znami) r.push(tf('tazeni.nasledek.znami', { n: z.znami.length }))
  if (z.stret) r.push(tf('tazeni.nasledek.stret', procenta(z.stret)))
  return r
}
const procenta = (s: NonNullable<NonNullable<Trasa['zmena']>['stret']>): Record<string, number> =>
  ({ p: Math.round(s.sance * 100), t: Math.round(s.trup * 100), r: Math.round(s.rakety * 100), d: s.dily })

export const cenaTrasy = (tr: Trasa): string =>
  [tr.dny ? tf('tazeni.cena.dny', { n: tr.dny }) : '', tr.dily ? tf('tazeni.cena.dily', { n: tr.dily }) : ''].filter(Boolean).join(' · ')
  || t('tazeni.trasa.zdarma')

/** řádek v přípravě mise: kudy se letí, co se cestou stalo a kdo zůstal u skladu; '' = beze změny */
export function shrnutiTrasy(mise: string, cleared: readonly string[]): string {
  const tz = Tz.nactiTazeni(), tr = Tz.trasaMise(tz, mise)
  const radky: string[] = []
  if (tr?.zmena) {
    radky.push(`<div class="mz-radek"><span>${t('tazeni.priprava.trasa')}:</span> ${esc(tr.nazev[getLang()])}</div>`)
    const s = tr.zmena.stret
    const co = s ? nasledky(tr).slice(0, -1) : nasledky(tr)
    if (s) co.push(dojdeKeStretu(mise, tr, cleared.length) ? tf('tazeni.priprava.stret', procenta(s)) : t('tazeni.priprava.klid'))
    radky.push(`<div class="dim">${co.map(esc).join('. ').replace(/\.\./g, '.')}</div>`)
  }
  const straz = Tz.straze(tz, Tz.eskorty(cleared, nactiDok()))
  if (straz.length) radky.push(`<div class="dim">${esc(tf('tazeni.priprava.straz', { l: straz.join(', ') }))}</div>`)
  return radky.join('')
}

/** tvar trasy na mapě: stoupá, klesá nebo uhýbá podle toho, co s příletem udělá */
export function krivkaTrasy(a: Bod, b: Bod, tr: Trasa, poradi: number, n = 26): Bod[] {
  const z = tr.zmena
  if (!z) return krivka(a, b, n)
  const dx = b[0] - a[0], dz = b[2] - a[2]
  const delka = Math.max(110, Math.hypot(dx, dz))
  const bok = z.vyska ? 0.12 : poradi % 2 ? -0.5 : 0.7
  const vys = z.vyska ? Math.sign(z.vyska) * 0.75 : 0.05
  const k = Math.max(1, Math.hypot(dx, dz))
  const s: Bod = [
    (a[0] + b[0]) / 2 - (dz / k) * delka * bok, (a[1] + b[1]) / 2 + delka * vys, (a[2] + b[2]) / 2 + (dx / k) * delka * bok,
  ]
  return Array.from({ length: n + 1 }, (_, i): Bod => {
    const u = i / n, v = 1 - u
    const q = (o: 0 | 1 | 2): number => v * v * a[o] + 2 * u * v * s[o] + u * u * b[o]
    return [q(0), q(1), q(2)]
  })
}

export class Logistika {
  tz = Tz.nactiTazeni()
  readonly dok: Dok | null = nactiDok()
  /** soustava, kde flotila stojí */
  readonly flotila: string
  private hlaska = ''

  constructor(private cleared: readonly string[], private zmena: () => void) {
    this.flotila = Tz.polohaFlotily(cleared, this.dok)
  }

  private uloz(nove: Tz.Tazeni | null): boolean {
    this.hlaska = nove ? '' : t(this.dok ? 'tazeni.nejde' : 'tazeni.bezDoku')
    if (nove) { this.tz = nove; Tz.ulozTazeni(nove) }
    this.zmena()
    return nove !== null
  }

  // ---------- trasy ----------

  trasa(mise: string): Trasa | null { return Tz.trasaMise(this.tz, mise) }
  maVyber(mise: string): boolean { return trasyMise(mise).length > 1 }
  private dostupna(mise: string, tr: Trasa): boolean { return Tz.zvolTrasu(this.tz, this.dok, mise, tr.id) !== null }

  zvolTrasu(mise: string, id: string): boolean {
    const nova = Tz.zvolTrasu(this.tz, this.dok, mise, id)
    // výchozí trasa jiné mise nesmí zahodit, co je vybrané
    if (nova && !nova.trasa && this.tz.trasa && this.tz.trasa.mise !== mise) return true
    return this.uloz(nova)
  }

  htmlTras(mise: string): string {
    const trasy = trasyMise(mise)
    if (trasy.length < 2) return ''
    const vybrana = this.trasa(mise)
    const z = Tz.zbytek(this.dok, this.tz)
    return `<section class="hm-trasy"><h3 id="hm-trasy-h">${t('tazeni.trasa.titul')}</h3>`
      + `<div role="radiogroup" aria-labelledby="hm-trasy-h">`
      + trasy.map((tr, i) => {
        const ano = tr === vybrana
        const jde = ano || this.dostupna(mise, tr)
        return `<button type="button" role="radio" aria-checked="${ano}" data-trasa="${tr.id}" tabindex="${ano ? 0 : -1}" class="hm-volba${ano ? ' vybrana' : ''}"${jde ? '' : ' aria-disabled="true"'}>`
          + `<b><i>${i + 1}</i>${esc(tr.nazev[getLang()])}</b><span class="hm-cena">${esc(cenaTrasy(tr))}</span>`
          + `<span class="hm-v-popis">${esc(tr.popis[getLang()])}</span>`
          + `<span class="hm-v-cisla">${nasledky(tr).map((x, n, a) => tr.zmena?.stret && n === a.length - 1 ? `<em>${esc(x)}</em>` : esc(x)).join('<br>')}</span>`
          + (jde || !this.dok ? '' : `<span class="hm-v-ne">${esc(t('tazeni.trasa.chybi'))}</span>`) + `</button>`
      }).join('') + `</div>`
      + (vybrana?.zmena?.vyska ? `<p class="hm-pozn">${esc(t('tazeni.klin'))}</p>` : '')
      + `<p class="hm-pozn">${esc(this.dok ? tf('tazeni.trasa.zbyva', z) : t('tazeni.trasa.bezDoku'))}</p></section>`
  }

  // ---------- sklady ----------

  /** řádky do detailu vyčištěné soustavy */
  htmlSoustavy(id: string): string {
    if (!this.cleared.includes(id)) return ''
    const zde = this.tz.sklady.findIndex(s => s.kde === id)
    const volne = this.tz.sklady.findIndex(s => s.kde === null)
    const kandidat = volne >= 0 ? volne : 0
    return (id === this.flotila ? `<p class="hm-pozn">${esc(t('tazeni.stoji'))}</p>` : '')
      + (zde >= 0 ? `<p class="hm-pozn">${esc(tf('tazeni.zde', { n: zde + 1, d: this.tz.sklady[zde].dily }))}</p>`
        : this.dok && Tz.presunSklad(this.tz, this.dok, kandidat, id, this.cleared)
          ? `<button type="button" class="hm-radek" data-sklad="${kandidat}">${esc(tf('tazeni.sem', { n: kandidat + 1 }))}</button>` : '')
  }
  presun(i: number, kam: string | null): boolean { return this.uloz(Tz.presunSklad(this.tz, this.dok, i, kam, this.cleared)) }

  /** obsah okna Zásoby; volá se znovu po každé změně */
  htmlZasob(): string {
    const { tz, dok } = this
    const z = Tz.zbytek(dok, tz), c = Tz.cenik(tz, this.flotila)
    const lode = Tz.eskorty(this.cleared, dok)
    const kam = this.cleared.filter(id => SCENARIOS[id]).map(id => ({ id, n: Tz.skoky(id, this.flotila) })).sort((a, b) => a.n - b.n)
    const sklad = (s: Tz.Sklad, i: number): string => {
      const moznosti = kam.filter(k => !tz.sklady.some((o, n) => n !== i && o.kde === k.id)).map(k =>
        `<option value="${k.id}"${s.kde === k.id ? ' selected' : ''}>${esc(`${nazev(k.id)} (${tf('tazeni.skoku', { n: k.n })}, ${t(Tz.jePredsunuta(k.id) ? 'tazeni.predsunuta' : 'tazeni.bezpecna')})`)}</option>`)
      const popisky = `<h3>${tf('tazeni.sklad', { n: i + 1 })}</h3>`
        + `<label>${t('tazeni.kde')}<select data-kde="${i}"${dok ? '' : ' disabled'}><option value="">${esc(t('tazeni.zaves'))}</option>${moznosti.join('')}</select></label>`
      if (s.kde === null) return `<fieldset class="hm-sklad">${popisky}</fieldset>`
      return `<fieldset class="hm-sklad">${popisky}`
        + `<div class="hm-dily"><span>${tf('tazeni.dily', { n: s.dily, k: Tz.KAPACITA })}</span>`
        + `<button type="button" data-dil="-1" data-i="${i}"${Tz.prevedDil(tz, dok, i, -1) ? '' : ' disabled'}>${t('tazeni.vyzvedni')}</button>`
        + `<button type="button" data-dil="1" data-i="${i}"${Tz.prevedDil(tz, dok, i, 1) ? '' : ' disabled'}>${t('tazeni.uloz')}</button></div>`
        + (lode.length ? `<label>${t('tazeni.straz')}<select data-straz="${i}"><option value="">${esc(t('tazeni.bezStraze'))}</option>`
          + lode.map(l => `<option${s.straz === l ? ' selected' : ''}>${esc(l)}</option>`).join('') + `</select></label>` : '')
        + `<p class="${Tz.jeOhrozeny(s, lode) ? 'hm-varuj' : 'hm-pozn'}">${esc(Tz.jeOhrozeny(s, lode) ? tf('tazeni.riziko', { p: Math.round(Tz.PREPAD * 100) }) : t('tazeni.klid'))}</p></fieldset>`
    }
    return `<p>${esc(t('tazeni.uvod'))}</p>`
      + tz.prepady.map(p => `<p class="hm-varuj">${esc(tf('tazeni.prepad', { m: nazev(p.kde), n: p.dily }))}</p>`).join('')
      + `<p class="hm-stav-zasob"><b>${esc(dok ? tf('tazeni.trasa.zbyva', z) : t('tazeni.bezDoku'))}</b><br>`
      + `${t(c.cenik < 0 ? 'tazeni.cenik.levne' : c.cenik > 0 ? 'tazeni.cenik.drahe' : 'tazeni.cenik.bezne')}</p>`
      + (this.hlaska ? `<p class="hm-varuj" role="alert">${esc(this.hlaska)}</p>` : '')
      + tz.sklady.map(sklad).join('')
      + `<p class="hm-pozn">${esc(lode.length ? t('tazeni.strazPopis') : t('tazeni.nikdoVolny'))}</p>`
      + `<p class="hm-pozn">${esc(tf('tazeni.pravidla', { b: Tz.BLIZKO, d: Tz.DALEKO, k: Tz.KAPACITA }))}</p>`
  }

  /** napojí okno Zásoby; po změně se překreslí a fokus zůstane na místě */
  napojZasoby(telo: HTMLElement): void {
    this.hlaska = ''
    const kresli = (): void => {
      const f = document.activeElement as HTMLElement | null
      const kde = f && telo.contains(f) ? Object.entries(f.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('') : ''
      telo.innerHTML = this.htmlZasob()
      if (kde) telo.querySelector<HTMLElement>(kde)?.focus()
    }
    telo.onchange = e => {
      const s = e.target as HTMLSelectElement
      if (s.dataset.kde !== undefined) this.presun(Number(s.dataset.kde), s.value || null)
      if (s.dataset.straz !== undefined) this.uloz(Tz.postavStraz(this.tz, Number(s.dataset.straz), s.value || null, Tz.eskorty(this.cleared, this.dok)))
      kresli()
    }
    telo.onclick = e => {
      const b = (e.target as Element).closest<HTMLElement>('[data-dil]')
      if (!b) return
      this.uloz(Tz.prevedDil(this.tz, this.dok, Number(b.dataset.i), Number(b.dataset.dil) as 1 | -1))
      kresli()
    }
    kresli()
  }
}
