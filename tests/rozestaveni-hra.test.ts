import { beforeAll, describe, expect, it } from 'vitest'
import { vytvorHru } from '../src/hra/vytvor'
import { PASMO, VYZBROJ } from '../src/jadro/data'
import type { Scena, UdalostSceny } from '../src/scena/smlouva'

beforeAll(() => { globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => { f(0); return 0 }) as typeof requestAnimationFrame })
const nic = () => {}
function falesna() {
  let posli: (u: UdalostSceny) => void = nic
  const scena = { zalozit: async () => {}, ukazat: nic, plan: nic, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic, prehrat: async () => {}, kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic }, on: (f: (u: UdalostSceny) => void) => { posli = f; return nic }, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }) } as unknown as Scena
  const hra = vytvorHru(scena, { faze: nic, udalost: nic, klik: nic, hlasitost: nic })
  hra.akce.nastavit({ velikost: 'sarvatka', seed: 11 })
  return { hra, posli: (u: UdalostSceny) => posli(u) }
}
const svaz = (hra: ReturnType<typeof falesna>['hra'], id: string) => hra.stav.bitva!.svazy.find((s) => s.id === id)!

describe('rozestavení', () => {
  it('rychlá bitva začne rozestavením a tažení se ořízne na pásmo', async () => {
    const { hra, posli } = falesna()
    await hra.akce.zacit()
    expect(hra.stav.faze).toBe('rozestaveni')
    posli({ typ: 'pohyb', svaz: 'h1', kam: { x: 5000, z: 0, hladina: 1 }, hotovo: true })
    expect(svaz(hra, 'h1').poloha[0]).toBe(PASMO.x)
    expect(svaz(hra, 'h1').poloha[2]).toBe(PASMO.od)
    expect(svaz(hra, 'h1').hladina).toBe(1)
    hra.akce.hladina('h1', -1)
    expect(svaz(hra, 'h1').hladina).toBe(-1)
  })
  it('výzbroj a sestava platí i v prvním kole', async () => {
    const { hra } = falesna()
    await hra.akce.zacit()
    const s = svaz(hra, 'h1'), id = VYZBROJ[s.trida][2].id
    hra.akce.vyzbroj('h1', id)
    hra.akce.sestava('schodiste')
    expect(hra.stav.bitva!.sestavy?.hrac).toBe('schodiste')
    hra.akce.zacitKola()
    expect(hra.stav.faze).toBe('planovani')
    expect(svaz(hra, 'h1').vyzbroj).toBe(id)
    hra.akce.sestava('klin')
    await hra.akce.provest()
    expect(hra.stav.zaznam!.pred.sestavy?.hrac).toBe('klin')
  })
  it('další bitva si pamatuje poslední volbu', async () => {
    const { hra } = falesna()
    await hra.akce.zacit()
    const s = svaz(hra, 'h1'), id = VYZBROJ[s.trida][1].id
    hra.akce.vyzbroj('h1', id)
    hra.akce.presun('h1', 100, 600, 1)
    hra.akce.zacitKola()
    hra.akce.doMenu()
    await hra.akce.zacit()
    expect(svaz(hra, 'h1').vyzbroj).toBe(id)
    expect(svaz(hra, 'h1').poloha).toEqual([100, 200, 600])
  })
})
