import { beforeAll, describe, expect, it } from 'vitest'
import { vytvorHru } from '../src/hra/vytvor'
import type { Scena, UdalostSceny } from '../src/scena/smlouva'
import type { Zvuk } from '../src/zvuk/smlouva'

beforeAll(() => { globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => { f(0); return 0 }) as typeof requestAnimationFrame })
const nic = () => {}
function falesna() {
  let posli: (u: UdalostSceny) => void = nic
  const scena: Scena = {
    zalozit: async () => {}, ukazat: nic, plan: nic, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic,
    prehrat: async (z, o) => { for (const u of z.udalosti) o.onUdalost?.(u) },
    kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic },
    on: (f) => { posli = f; return nic }, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }),
  }
  const zvuk: Zvuk = { faze: nic, udalost: nic, klik: nic, hlasitost: nic }
  return { hra: vytvorHru(scena, zvuk), posli: (u: UdalostSceny) => posli(u) }
}
async function bitva(seed = 7) {
  const f = falesna()
  f.hra.akce.nastavit({ velikost: 'sarvatka', seed })
  await f.hra.akce.zacit()
  f.hra.akce.zacitKola()
  return f
}

describe('hra', () => {
  it('dohraje celou bitvu a vrátí se do menu', async () => {
    const { hra } = await bitva()
    for (let i = 0; i < 20 && hra.stav.faze !== 'konec'; i++) {
      expect(hra.stav.faze).toBe('planovani')
      hra.akce.poradit()
      expect(hra.stav.veleniZbyva).toBeGreaterThanOrEqual(0)
      await hra.akce.provest()
      if (hra.stav.faze === 'shrnuti') hra.akce.dalsiKolo()
    }
    expect(hra.stav.faze).toBe('konec')
    expect(hra.stav.bitva?.konec).toBeTruthy()
    hra.akce.doMenu()
    expect(hra.stav.faze).toBe('menu')
  })
  it('tažení jde vrátit jedním krokem a mění odhad živě', async () => {
    const { hra, posli } = await bitva()
    const id = Object.keys(hra.stav.rozkazy)[0]!
    for (const z of [300, 250, 200]) posli({ typ: 'pohyb', svaz: id, kam: { x: 0, z, hladina: 1 }, hotovo: z === 200 })
    expect(hra.stav.rozkazy[id]!.kam).toMatchObject({ z: 200, hladina: 1 })
    hra.akce.zpet()
    expect(hra.stav.rozkazy[id]!.kam).toBeNull()
  })
  it('zásah nad body velení nepustí a tažení ruší krytí', async () => {
    const { hra, posli } = await bitva()
    const [a, b, c] = Object.keys(hra.stav.rozkazy) as [string, string, string]
    hra.akce.zasah(a, 'vzpruha'); hra.akce.zasah(b, 'rozevrit'); hra.akce.zasah(c, 'plnyTah')
    expect(hra.stav.rozkazy[c]!.zasah).toBeNull()
    hra.akce.kryt(a, b)
    expect(hra.stav.rozkazy[a]).toMatchObject({ postoj: 'kryt', kryje: b })
    posli({ typ: 'pohyb', svaz: a, kam: { x: 0, z: 200, hladina: 0 }, hotovo: true })
    expect(hra.stav.rozkazy[a]).toMatchObject({ postoj: 'drzet', kryje: null })
  })
  it('odchod do menu uprostřed kola starou bitvu zahodí', async () => {
    const { hra } = await bitva()
    const p = hra.akce.provest()
    hra.akce.doMenu()
    await p
    expect(hra.stav.faze).toBe('menu')
    expect(hra.stav.bitva).toBeNull()
  })
})
