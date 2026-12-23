/** Hvězdná mapa: model kampaně, kamera a popisky (čistá logika v src/ui/mapa). */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CAMPAIGN_NODES, DEJSTVI, STRANA_UZLU, type CampaignNode } from '../src/data/campaign'
import { SCENARIOS } from '../src/data/missions'
import { dojed, posunPohled, priblizK, promitni, ramuj, SKLON, type Platno, type Pohled } from '../src/ui/mapa/kamera'
import { fronta, krivka, postavModel, vlastnik } from '../src/ui/mapa/model'
import { rozmisti, type Zadost } from '../src/ui/mapa/popisky'
import { nactiSkore, zapisSkore } from '../src/ui/mapa/skore'
import { TEXTY } from '../src/ui/texty/mapa'

const id = (n: number): string => `mission${String(n).padStart(2, '0')}`
/** zástupné uzly 12–30, dokud je nepřinesou balíky misí */
const DALSI: CampaignNode[] = ([
  [845, 130], [750, 60], [640, 110], [680, 300], [555, 55], [440, 120], [350, 60], [330, 190], [215, 110], [430, 270],
  [240, 260], [120, 190], [60, 300], [150, 360], [45, 420], [330, 350], [170, 520], [400, 545], [30, 500],
]).map(([x, y], i) => ({ id: id(12 + i), x, y, requires: id(11 + i) }))
const VSE = [...CAMPAIGN_NODES.filter(n => !DALSI.some(d => d.id === n.id)), ...DALSI]
const model = (uzly: CampaignNode[], splneno: string[]) => {
  const h = new Set(splneno)
  return postavModel(uzly, h, n => h.has(n.id) || !n.requires || h.has(n.requires))
}
const prvnich = (n: number): string[] => Array.from({ length: n }, (_, i) => id(i))

describe('model mapy', () => {
  it('stará hra bez akademie: po misi 11 je na řadě mise 12, akademie zůstává dostupná', () => {
    const m = model(VSE, prvnich(12).slice(1))
    expect(m.ted?.id).toBe('mission12')
    expect(m.soustavy.find(s => s.id === 'mission00')?.stav).toBe('otevrene')
  })

  it('díra nad nejdál splněnou misí se nepřeskakuje do prázdna', () => {
    expect(model(VSE, ['mission00', 'mission01', 'mission02']).ted?.id).toBe('mission03')
  })

  it('každá mise kampaně má dějství a texty dějství i stran existují', () => {
    const m = model(VSE, [])
    expect(m.soustavy).toHaveLength(34)
    expect(m.dejstvi).toEqual([0, 1, 2, 3])
    const kde = (n: number): number => m.soustavy.find(s => s.id === id(n))!.dejstvi
    expect([0, 11, 12, 16, 17, 23, 24, 30].map(kde)).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
    for (const d of DEJSTVI) expect(TEXTY[`mapa.dejstvi.${d.id}`]).toBeDefined()
    for (const s of Object.values(STRANA_UZLU)) expect(TEXTY[`mapa.strana.${s}`]).toBeDefined()
  })

  it('boční operace patří do dějství mise, na kterou navazuje', () => {
    expect(model(VSE, []).soustavy.find(s => s.id === 'side03')!.dejstvi).toBe(0)
  })

  it('na řadě je hlavní mise, i když čeká boční operace', () => {
    const m = model(VSE, prvnich(12))
    expect(m.ted?.id).toBe('mission12')
    expect(m.soustavy.find(s => s.id === 'side01')!.stav).toBe('otevrene')
    expect(m.hotovo).toBe(12)
    expect(m.celkem).toBe(31)
  })

  it('snese prázdný postup, vše splněné i díru v řetězu', () => {
    expect(model(VSE, []).ted?.id).toBe('mission00')
    const vse = model(VSE, VSE.map(n => n.id))
    expect(vse.ted).toBeNull()
    expect(fronta(vse)).toEqual([])
    const dira = model(VSE.filter(n => n.id !== 'mission16'), prvnich(16))
    expect(dira.soustavy.find(s => s.id === 'mission17')!.stav).toBe('zamcene')
    expect(dira.trasy.some(t => t.do.id === 'mission17')).toBe(false)
  })

  it('fronta postupuje s kampaní a dobyté soustavy mění stranu až ve druhé válce', () => {
    expect(fronta(model(VSE, prvnich(5)))).not.toEqual(fronta(model(VSE, prvnich(6))))
    const m = model(VSE, prvnich(25))
    const s = (n: number) => m.soustavy.find(x => x.id === id(n))!
    expect(vlastnik(s(24))).toBe('avalon')
    expect(vlastnik(s(28))).toBe('dorada')
    expect(vlastnik(s(10))).toBe('dorada')
  })

  it('křivka trasy začíná a končí v soustavách', () => {
    const k = krivka([0, 1, 2], [30, 4, 50], 8)
    expect(k[0]).toEqual([0, 1, 2])
    expect(k[8]).toEqual([30, 4, 50])
  })
})

const PC: Platno = { w: 1280, h: 720, l: 216, r: 316, t: 64, b: 0 }
const TELEFON: Platno = { w: 780, h: 390, l: 0, r: 238, t: 44, b: 0 }

describe('kamera', () => {
  const v: Pohled = { x: 40, y: 10, z: -30, d: 700, yaw: 0.1, sklon: SKLON }

  it('cíl leží uprostřed volné plochy a posun jede s prstem', () => {
    const q = promitni(v, PC, [40, 10, -30])
    expect(q.x).toBeCloseTo((216 + 1280 - 316) / 2)
    expect(q.y).toBeCloseTo((64 + 720) / 2)
    const p = promitni(posunPohled(v, PC, 25, -14), PC, [40, 10, -30])
    expect(Math.abs(p.x - q.x - 25)).toBeLessThan(2)
    expect(Math.abs(p.y - q.y + 14)).toBeLessThan(2)
  })

  it('přiblížení drží bod pod prstem zhruba na místě', () => {
    const bod = [90, 10, 0] as const
    const a = promitni(v, PC, bod)
    const b = promitni(priblizK(v, PC, 1.2, a.x, a.y), PC, bod)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12)
  })

  it('v každém dějství je mise, která je na řadě, celá ve volné ploše', () => {
    for (const p of [PC, TELEFON]) {
      for (const n of [0, 3, 7, 11, 12, 15, 17, 21, 23, 24, 27, 29, 30]) {
        const m = model(VSE, prvnich(n))
        const zde = m.soustavy.filter(s => s.dejstvi === m.ted!.dejstvi)
        const q = promitni(ramuj(zde.map(s => s.p), p, m.ted!.p, p === PC ? 28 : 40), p, m.ted!.p)
        expect(q.x, `mise ${n}`).toBeGreaterThan(p.l + 24)
        expect(q.x, `mise ${n}`).toBeLessThan(p.w - p.r - 24)
        expect(q.y, `mise ${n}`).toBeGreaterThan(p.t + 24)
        expect(q.y, `mise ${n}`).toBeLessThan(p.h - 24)
      }
    }
  })

  it('dojíždění skončí přesně v cíli', () => {
    let t: Pohled = { ...v, x: -300, d: 1500 }
    let jede = true
    for (let i = 0; i < 400 && jede; i++) ({ v: t, jede } = dojed(t, v, 1 / 30))
    expect(jede).toBe(false)
    expect(t).toEqual(v)
  })
})

describe('popisky', () => {
  const obdelniky = (z: Zadost[], u: ReturnType<typeof rozmisti>) => z.flatMap(a => {
    const m = u.get(a.id)
    return m ? [{ id: a.id, x: a.x + m.dx, y: a.y + m.dy, w: m.tvar === 'cely' ? a.w : a.kratke, h: a.h }] : []
  })

  it('zobrazené popisky se nepřekrývají, ani soustavy, a mise na řadě má celý název', () => {
    for (const p of [PC, TELEFON]) {
      for (let n = 0; n < 31; n++) {
        const m = model(VSE, prvnich(n))
        const zde = m.soustavy.filter(s => s.dejstvi === m.ted!.dejstvi)
        const v = ramuj(zde.map(s => s.p), p, m.ted!.p, p === PC ? 28 : 40)
        const z = zde.map((s): Zadost => {
          const q = promitni(v, p, s.p)
          return { id: s.id, x: q.x, y: q.y, r: 14, w: 7.3 * (SCENARIOS[s.id]?.title.length ?? 18) + 34, kratke: 24, h: 20, prednost: s === m.ted ? 5 : 1 }
        }).filter(q => q.x > p.l && q.x < p.w - p.r)
        const u = rozmisti(z, { l: p.l + 6, t: p.t + 4, r: p.w - p.r - 6, b: p.h - 4 })
        expect(u.get(m.ted!.id)?.tvar, `mise ${n}`).toBe('cely')
        const r = obdelniky(z, u)
        for (const a of r) {
          for (const b of r) {
            if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.id}/${b.id}`).toBe(false)
          }
          for (const s of z) {
            if (s.id !== a.id) expect(a.x < s.x + s.r && s.x - s.r < a.x + a.w && a.y < s.y + s.r && s.y - s.r < a.y + a.h, `${a.id} přes ${s.id}`).toBe(false)
          }
        }
      }
    }
  })

  it('popisek se drží předchozího místa, dokud může', () => {
    const z: Zadost = { id: 'a', x: 200, y: 200, r: 10, w: 80, kratke: 20, h: 20, prednost: 1 }
    const meze = { l: 0, t: 0, r: 400, b: 400 }
    const u = rozmisti([z], meze, new Map([['a', { dx: 0, dy: 0, tvar: 'cely' as const, misto: 3 }]]))
    expect(u.get('a')!.misto).toBe(3)
  })
})

describe('nejlepší skóre', () => {
  afterEach(() => vi.unstubAllGlobals())
  const uloziste = (obsah: Record<string, string>): void => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => obsah[k] ?? null, setItem: (k: string, v: string) => { obsah[k] = v } })
  }
  it('drží jen lepší výsledek a přežije poškozený zápis', () => {
    uloziste({})
    zapisSkore('mission01', 900)
    zapisSkore('mission01', 700)
    expect(nactiSkore()).toEqual({ mission01: 900 })
    uloziste({ 'wob-mapa-skore-v1': '{nesmysl' })
    expect(nactiSkore()).toEqual({})
  })
})
