/**
 * 3D mapa bitvy — popisky v náklonu. ČISTÝ modul. V perspektivě se lodě i kruhy
 * dosahu schází na jednom místě, proto se napřed všechno sebere a pak rozmístí:
 * kdo je důležitější, vybírá dřív, a co se nevejde, nenapíše se.
 */
import { rozmisti, type Meze, type Umisteni, type Zadost } from '../mapa/popisky'

export interface Radek { text: string; barva: string }
export interface Popisek {
  id: string
  x: number
  y: number
  /** co má zůstat volné kolem bodu (px) */
  r: number
  prednost: number
  radky: Radek[]
  /** velikost písma; tučné jsou jen nápisy a počty raket */
  pismo: number
  tucne: boolean
}

/** pořadí, ve kterém si popisky vybírají místo */
export const PREDNOST = {
  lod: 12, napis: 11, cil: 10, trasa: 8, nejblizsiSalva: 7, vlastni: 6, kontakt: 5, teleso: 4, salva: 3, klin: 5, kruh: 1,
} as const

/** obdélník, přes který se nepíše (posuvník, tlačítka, kontakty na telefonu) */
export interface Prekazka { x: number; y: number; w: number; h: number }

/** neproporcionální písmo: šířka znaku je stálý díl velikosti, měřit ji každý snímek netřeba */
const ZNAK = 0.605
const RADEK = 1.18

const sirka = (p: Popisek, t: string): number => Math.ceil(t.length * p.pismo * ZNAK) + 2

/** překážky jako čtverce: rozmisťování zná jen „nech volno kolem bodu“ */
function zadostiPrekazek(o: readonly Prekazka[]): Zadost[] {
  return o.flatMap((p, i) => {
    const r = Math.min(p.w, p.h) / 2
    if (r <= 0) return []
    const n = Math.ceil(Math.max(p.w, p.h) / (2 * r))
    return Array.from({ length: n }, (_, j): Zadost => {
      const u = n > 1 ? j / (n - 1) : 0
      return {
        id: `prekazka${i}-${j}`, r, w: 0, kratke: 0, h: 0, prednost: 0,
        x: p.x + r + (p.w - 2 * r) * u, y: p.y + r + (p.h - 2 * r) * u,
      }
    })
  })
}

export class Popisky {
  private minule = new Map<string, Umisteni>()
  private fronta = new Map<string, Popisek>()

  zacni(): void { this.fronta.clear() }

  /** další řádek k popisku `id`; první volání určí místo a přednost */
  pridej(p: Omit<Popisek, 'radky' | 'pismo' | 'tucne'> & Partial<Pick<Popisek, 'pismo' | 'tucne'>>, ...radky: Radek[]): void {
    let q = this.fronta.get(p.id)
    if (!q) this.fronta.set(p.id, q = { pismo: 10, tucne: false, ...p, radky: [] })
    q.radky.push(...radky)
  }

  /** místa popisků; levý horní roh a kolik řádků se vešlo */
  rozmisti(meze: Meze, prekazky: readonly Prekazka[] = []): { p: Popisek; x: number; y: number; radky: Radek[] }[] {
    const videt = [...this.fronta.values()].filter(p =>
      p.x > meze.l && p.x < meze.r && p.y > meze.t && p.y < meze.b)
    const zadosti = videt.map((p): Zadost => ({
      id: p.id, x: p.x, y: p.y, r: p.r, prednost: p.prednost,
      w: Math.max(0, ...p.radky.map(q => sirka(p, q.text))), kratke: 0,
      h: p.radky.length * p.pismo * RADEK,
    }))
    const m = rozmisti([...zadosti, ...zadostiPrekazek(prekazky)], meze, this.minule)
    // víc řádků se nevešlo: druhý pokus jen s prvním, mezi tím, co už stojí
    const zbylo = videt.filter(p => !m.has(p.id) && p.radky.length > 1)
    if (zbylo.length > 0) {
      const stoji = videt.flatMap(p => {
        const u = m.get(p.id)
        return u ? [{ x: p.x + u.dx, y: p.y + u.dy, w: Math.max(...p.radky.map(q => sirka(p, q.text))), h: p.radky.length * p.pismo * RADEK }] : []
      })
      const jeden = zbylo.map((p): Zadost => ({
        id: p.id, x: p.x, y: p.y, r: p.r, prednost: p.prednost, w: sirka(p, p.radky[0].text), kratke: 0, h: p.pismo * RADEK,
      }))
      const disky = zadosti.filter(z => !jeden.some(j => j.id === z.id)).map(z => ({ ...z, w: 0 }))
      for (const [id, u] of rozmisti([...jeden, ...disky, ...zadostiPrekazek([...prekazky, ...stoji])], meze, this.minule)) {
        m.set(id, { ...u, tvar: 'kratky' })
      }
    }
    this.minule = m
    return videt.flatMap(p => {
      const u = m.get(p.id)
      return u ? [{ p, x: p.x + u.dx, y: p.y + u.dy, radky: u.tvar === 'cely' ? p.radky : p.radky.slice(0, 1) }] : []
    })
  }

  kresli(ctx: CanvasRenderingContext2D, meze: Meze, prekazky: readonly Prekazka[]): void {
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#02060ac0'
    for (const { p, x, y, radky } of this.rozmisti(meze, prekazky)) {
      ctx.font = `${p.tucne ? 'bold ' : ''}${p.pismo}px Consolas, Menlo, monospace`
      radky.forEach((q, i) => {
        const yy = y + i * p.pismo * RADEK
        ctx.strokeText(q.text, x + 1, yy)
        ctx.fillStyle = q.barva
        ctx.fillText(q.text, x + 1, yy)
      })
    }
    ctx.restore()
  }
}
