/**
 * Hvězdná mapa — plochá varianta. Ukáže se hned, dokud se nestáhne three.js,
 * a zůstane tam, kde 3D není nebo je vypnuté. Kreslí stejnou kamerou jako 3D.
 */
import { BARVY_STRAN, DEJSTVI, type Strana } from '../../data/campaign'
import { promitni, type Bod, type Platno, type Pohled } from './kamera'
import { fronta, krivka, podil, vlastnik, type ModelMapy, type NabidnutaTrasa } from './model'

const NS = 'http://www.w3.org/2000/svg'
const prvek = (jm: string, a: Record<string, string>): SVGElement => {
  const e = document.createElementNS(NS, jm)
  for (const k in a) e.setAttribute(k, a[k])
  return e
}
const c1 = (n: number): string => n.toFixed(1)

/** dlaždice pozadí: hvězdy ve dvou vzdálenostech, posouvají se různě rychle */
const DLAZDICE = 1400

function hvezdneNebe(vrstva: number): string {
  let s = ''
  for (let i = 0; i < 150; i++) {
    const x = podil(`x${vrstva}.${i}`) * DLAZDICE, y = podil(`y${vrstva}.${i}`) * DLAZDICE
    for (const ox of [0, DLAZDICE]) for (const oy of [0, DLAZDICE]) s += `M${c1(x + ox)} ${c1(y + oy)}h0`
  }
  return s
}

export class SvgMapa {
  readonly el: SVGSVGElement
  private nebe: SVGElement[] = []
  private zare: SVGElement[]
  private trasy: [SVGElement, SVGElement][]
  private hvezdy: { g: SVGElement; planeta: SVGElement }[]
  private celo: SVGElement
  private krivky: Bod[][]
  private celoBody: Bod[]
  private nabidka: { e: SVGElement; body: Bod[]; dejstvi: number }[] = []
  private kNabidce = prvek('g', {})
  /** mise, ke které jsou nakreslené trasy na výběr (její obvyklá trasa se skryje) */
  private nabizena: string | null = null

  constructor(private m: ModelMapy, barvy: { hvezda: string; planeta: string }[]) {
    this.el = document.createElementNS(NS, 'svg')
    this.el.setAttribute('aria-hidden', 'true')
    this.el.setAttribute('class', 'hm-svg')
    const defs = prvek('defs', {})
    for (const s of Object.keys(BARVY_STRAN) as Strana[]) {
      const g = prvek('radialGradient', { id: `hm-o-${s}` })
      for (const [o, k] of [[0, 0.3], [0.45, 0.16], [1, 0]]) {
        g.append(prvek('stop', { offset: String(o), 'stop-color': BARVY_STRAN[s], 'stop-opacity': String(k) }))
      }
      defs.append(g)
    }
    this.el.append(defs)
    for (const v of [0, 1]) {
      const h = prvek('path', { d: hvezdneNebe(v), class: `hm-nebe hm-nebe${v}` })
      this.nebe.push(h)
      this.el.append(h)
    }
    this.zare = m.soustavy.map(s => prvek('ellipse', { fill: `url(#hm-o-${vlastnik(s)})` }))
    this.krivky = m.trasy.map(t => krivka(t.z.p, t.do.p, 14))
    this.trasy = m.trasy.map(t => [
      prvek('path', { class: `hm-trasa zar ${t.stav}` }), prvek('path', { class: `hm-trasa ${t.stav}` }),
    ])
    this.celoBody = fronta(m)
    this.celo = prvek('path', { class: 'hm-fronta' })
    this.hvezdy = m.soustavy.map((s, i) => {
      const g = prvek('g', { class: `hm-hvezda ${s.stav}` })
      const planeta = prvek('circle', { r: '2.6', fill: barvy[i].planeta })
      g.append(
        prvek('circle', { r: '13', fill: barvy[i].hvezda, opacity: '.16' }),
        prvek('ellipse', { rx: '15', ry: '10', class: 'hm-draha' }),
        prvek('circle', { r: '5', fill: barvy[i].hvezda }), planeta)
      return { g, planeta }
    })
    this.el.append(...this.zare, ...this.trasy.flat(), this.kNabidce, this.celo, ...this.hvezdy.map(h => h.g))
  }

  /** trasy na výběr k jedné misi; prázdné = žádné */
  nastavNabidku(mise: string | null, trasy: readonly NabidnutaTrasa[]): void {
    this.nabizena = trasy.length ? mise : null
    this.nabidka = trasy.flatMap(x => (x.vybrana ? ['zar', ''] : ['']).map(z => ({
      e: prvek('path', { class: `hm-trasa ${z} ${x.vybrana ? 'ted' : 'nabidka'}` }), body: x.body, dejstvi: x.dejstvi,
    })))
    this.kNabidce.replaceChildren(...this.nabidka.map(n => n.e))
  }

  /** `jas` = viditelnost dějství 0..1 podle pořadí v DEJSTVI */
  kresli(v: Pohled, p: Platno, jas: readonly number[]): void {
    this.el.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`)
    this.nebe.forEach((h, i) => {
      const k = i === 0 ? 0.12 : 0.3
      const o = (a: number): string => c1(((-a * k) % DLAZDICE - DLAZDICE) % DLAZDICE)
      h.setAttribute('transform', `translate(${o(v.x)} ${o(v.z)})`)
    })
    const cesta = (b: Bod[]): string => {
      let d = ''
      for (const x of b) {
        const q = promitni(v, p, x)
        if (q.m > 0) d += `${d ? 'L' : 'M'}${c1(q.x)} ${c1(q.y)}`
      }
      return d
    }
    this.m.soustavy.forEach((s, i) => {
      const q = promitni(v, p, s.p)
      const z = this.zare[i]
      z.setAttribute('cx', c1(q.x)); z.setAttribute('cy', c1(q.y))
      z.setAttribute('rx', c1(Math.max(0, 135 * q.m))); z.setAttribute('ry', c1(Math.max(0, 108 * q.m)))
      z.style.opacity = String(jas[s.dejstvi])
      const { g, planeta } = this.hvezdy[i]
      const k = Math.min(1.7, Math.max(0.6, q.m * 0.85))
      g.setAttribute('transform', `translate(${c1(q.x)} ${c1(q.y)}) scale(${k.toFixed(2)})`)
      g.style.opacity = String(jas[s.dejstvi])
      const a = podil(s.id) * 6.28
      planeta.setAttribute('cx', c1(Math.cos(a) * 15)); planeta.setAttribute('cy', c1(Math.sin(a) * 10))
    })
    this.trasy.forEach((t, i) => {
      const d = cesta(this.krivky[i])
      for (const e of t) {
        e.setAttribute('d', d)
        e.style.opacity = this.m.trasy[i].do.id === this.nabizena ? '0' : String(jas[this.m.trasy[i].do.dejstvi])
      }
    })
    for (const n of this.nabidka) {
      n.e.setAttribute('d', cesta(n.body))
      n.e.style.opacity = String(jas[n.dejstvi])
    }
    if (this.celoBody.length) {
      this.celo.setAttribute('d', cesta(this.celoBody))
      this.celo.style.opacity = String(this.m.ted ? jas[this.m.ted.dejstvi] : 0)
    }
  }
}

export const POCET_DEJSTVI = DEJSTVI.length
