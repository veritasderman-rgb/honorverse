import { describe, expect, it } from 'vitest'
import { bodyBitvy, datumPraha, denniBitva, denniZadani, predchoziDen, PRAVIDLA, prubeh, textSdileni, ztracenyDil } from '../src/hra/denni'
import { provedKolo } from '../src/jadro'
import { naplanuj } from '../src/souper'
import type { StavBitvy } from '../src/jadro/typy'
import { vytvorHru } from '../src/hra/vytvor'

const den = (i: number) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10)
/** první den s daným pravidlem */
const sPravidlem = (id: string) => { for (let i = 0; ; i++) if (denniZadani(den(i)).pravidlo.id === id) return den(i) }
const strana = (b: StavBitvy, s: 'hrac' | 'souper') => b.svazy.filter((x) => x.strana === s)

describe('denní bitva', () => {
  it('den se počítá podle Prahy', () => {
    expect(datumPraha(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(datumPraha(new Date('2027-06-30T21:59:00Z'))).toBe('2027-06-30')
    expect(datumPraha(new Date('2027-06-30T22:01:00Z'))).toBe('2027-07-01')
    expect(predchoziDen('2027-03-01')).toBe('2027-02-28')
  })
  it('stejný den dá všem stejnou bitvu, jiný den jinou', () => {
    expect(denniBitva('2026-12-25')).toEqual(denniBitva('2026-12-25'))
    expect(denniBitva('2026-12-25').seed).not.toBe(denniBitva('2026-12-26').seed)
  })
  it('pravidel je aspoň deset a v každém cyklu přijde každé jednou', () => {
    const n = PRAVIDLA.length
    expect(n).toBeGreaterThanOrEqual(10)
    expect(new Set(PRAVIDLA.map((p) => p.id)).size).toBe(n)
    for (const c of [0, 1, 5]) expect(new Set(Array.from({ length: n }, (_, i) => denniZadani(den(c * n + i)).pravidlo.id)).size).toBe(n)
    expect(() => denniBitva('2026-01-15')).not.toThrow()
  })
  it('každé pravidlo postaví hratelnou bitvu s jedinou vlajkovou na stranu', () => {
    for (const p of PRAVIDLA) {
      const b = denniBitva(sPravidlem(p.id))
      expect(new Set(b.svazy.map((s) => s.id)).size, p.id).toBe(b.svazy.length)
      for (const s of ['hrac', 'souper'] as const) expect(strana(b, s).filter((x) => x.vlajkova), p.id).toHaveLength(1)
      const z = provedKolo(b, [...naplanuj(b, 'hrac'), ...naplanuj(b, 'souper')])
      expect(z.po.kolo, p.id).toBe(z.po.konec ? 1 : 2)
    }
  }, 120_000)
  it('pravidla mění to, co slibují', () => {
    const b = (id: string) => denniBitva(sPravidlem(id))
    expect(b('stanice').stanice.drzi).toBe('souper')
    expect(b('lehke').svazy.some((s) => s.trida === 'bitevni')).toBe(false)
    expect(b('kameny').pole.length).toBeGreaterThanOrEqual(8)
    for (const s of b('vlajka').svazy.filter((x) => x.vlajkova)) expect(s.trida).toBe('stihaci')
    expect(b('vlna').svazy.filter((s) => s.prilet === 4).map((s) => s.strana).sort()).toEqual(['hrac', 'souper'])
    expect(b('blesk').maxKol).toBe(7)
    const v = b('veterani')
    expect(strana(v, 'hrac').every((s) => s.zkusenost === 3 && s.kousek)).toBe(true)
    expect(strana(v, 'hrac').reduce((a, s) => a + s.lode.length, 0)).toBeLessThan(strana(v, 'souper').reduce((a, s) => a + s.lode.length, 0))
    expect(strana(b('shora'), 'souper').every((s) => s.hladina === 1)).toBe(true)
    expect(b('nervy').svazy.every((s) => s.moralka === 55)).toBe(true)
    expect(b('prazdno').stanice.sekce).toHaveLength(0)
    const p = b('presila')
    expect(strana(p, 'souper').length).toBe(strana(p, 'hrac').length + 1)
    expect(strana(p, 'souper').some((s) => s.kousek)).toBe(false)
    expect(denniZadani(sPravidlem('mlha')).pravidlo.skryto).toBe(true)
  })
})

describe('body a sdílení', () => {
  const konec = (vitez: 'hrac' | 'souper', uprav?: (b: StavBitvy) => void) => {
    const b = denniBitva('2026-12-25')
    b.obtiznost = 'stredni'; b.kolo = b.maxKol - 2
    for (const s of strana(b, 'souper')) s.lode = s.lode.map(() => 0)
    b.konec = { vitez, duvod: 'rozprasen', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } }
    uprav?.(b)
    return b
  }
  it('součet odpovídá rozpisu a obtížnost násobí', () => {
    const b = konec('hrac')
    expect(ztracenyDil(b, 'souper')).toBe(1)
    expect(bodyBitvy(b).celkem).toBe(1000 + 600 + 400 + 120)
    b.obtiznost = 'tezka'
    expect(bodyBitvy(b).celkem).toBe(Math.round(2120 * 1.35))
  })
  it('porážka nemá body za výhru ani za kola, vzdaná bitva nic', () => {
    expect(bodyBitvy(konec('souper')).celkem).toBe(1000)
    expect(bodyBitvy(konec('souper', (b) => { b.konec!.duvod = 'vzdal' })).celkem).toBe(0)
  })
  it('průběh a text ke zkopírování', () => {
    const b = denniBitva('2026-12-25')
    const z = provedKolo(b, [...naplanuj(b, 'hrac'), ...naplanuj(b, 'souper')])
    expect(prubeh([z, z])).toMatch(/^[■□]{2}$/)
    const t = textSdileni({ datum: '2026-12-25', vitez: 'hrac', kol: 6, body: 1842, prubeh: '■■□■■■', serie: 3 })
    expect(t).toContain('25. 12. 2026')
    expect(t).toContain('■■□■■■')
    expect(t).toContain('3. den po sobě')
    expect(t.endsWith('wallofbattle.com')).toBe(true)
    // žádné svazy ani rozkazy
    for (const s of b.svazy) expect(t).not.toContain(s.jmeno)
  })
})

describe('denní bitva ve hře', () => {
  it('mlha skryje záměry, menu denní bitvu zapomene', async () => {
    globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => { f(0); return 0 }) as typeof requestAnimationFrame
    const nic = () => {}
    const scena = { zalozit: async () => {}, ukazat: nic, plan: nic, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic, prehrat: async () => {}, kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic }, on: () => nic, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }) }
    const hra = vytvorHru(scena as never, { faze: nic, udalost: nic, klik: nic, hlasitost: nic })
    const d = sPravidlem('mlha')
    await hra.akce.denni(d)
    expect(hra.stav.denni).toEqual({ datum: d })
    expect(hra.stav.faze).toBe('rozestaveni')
    hra.akce.zacitKola()
    await hra.akce.provest() // počká na soupeře
    expect(hra.stav.historie).toHaveLength(1)
    await hra.akce.denni(d)
    hra.akce.zacitKola()
    await new Promise((f) => setTimeout(f, 3000))
    expect(hra.stav.zamery.length).toBeGreaterThan(0)
    expect(hra.stav.zamery.every((z) => !z.znamy && !z.rozkaz)).toBe(true)
    hra.akce.doMenu()
    expect(hra.stav.denni).toBeNull()
  })
})
