/** Celá hra (bez obrazu) proti serveru: obrazovky, přehrávání, velení po křídlech i podrobně, věty, vzdání, odveta. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { vytvorHru } from '../src/hra/vytvor'
import type { Hra } from '../src/hra/hra'
import type { Scena } from '../src/scena/smlouva'
import type { Zvuk } from '../src/zvuk/smlouva'
import type { StavBitvy } from '../src/jadro'
import { databaze, klid, prohlizec } from './souboj-pomoc'

const NASTAVENI = { velikost: 'sarvatka', misto: 'mars', lhuta: 600 } as const, nic = () => {}
let d: Awaited<ReturnType<typeof databaze>>
beforeAll(async () => { globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => { f(0); return 0 }) as typeof requestAnimationFrame; d = await databaze() }, 60_000)
beforeEach(async () => { await d.pg.exec('TRUNCATE souboje, souboje_limity CASCADE') })
afterAll(async () => { await d.pg.close() })

function hrac(ip: string) {
  const w = prohlizec(d.db, ip), prehrano: number[] = [], zalozeno: StavBitvy[] = []
  const scena: Scena = {
    zalozit: async (b) => { zalozeno.push(b) }, ukazat: nic, plan: nic, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic,
    prehrat: async (z) => { prehrano.push(z.kolo) }, kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic }, on: () => nic, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }),
  }
  const zvuk: Zvuk = { faze: nic, udalost: nic, klik: nic, hlasitost: nic }
  return { w, prehrano, zalozeno, hra: vytvorHru(scena, zvuk, w.p) }
}
type Hrac = ReturnType<typeof hrac>
async function az(h: Hra, f: () => boolean, co: string) { for (let i = 0; i < 200 && !f(); i++) await klid(25); expect(f(), `${co}: ${h.stav.faze} ${h.stav.dalka.hlaska ?? ''}`).toBe(true) }
const faze = (x: Hrac, f: string) => az(x.hra, () => x.hra.stav.faze === f, `čeká se na ${f}`)
async function dva(): Promise<[Hrac, Hrac]> {
  const a = hrac('10.0.0.1'), b = hrac('10.0.0.2')
  expect(await a.hra.akce.dalka.zalozit('Josef', NASTAVENI)).toBe(true)
  await faze(a, 'dalka')
  b.hra.akce.dalka.otevrit(new URL(a.hra.akce.dalka.odkaz()!).searchParams.get('souboj')!)
  await az(b.hra, () => b.hra.stav.dalka.rezim === 'pozvanka', 'pozvánka')
  expect(await b.hra.akce.dalka.pripojit('Eva')).toBe(true)
  await faze(b, 'rozestaveni')
  return [a, b]
}

describe('souboj na dálku ve hře', () => {
  it('od výzvy přes všechna kola do konce a odvety; jeden velí křídly, druhý podrobně', async () => {
    const a = hrac('10.0.0.1'), b = hrac('10.0.0.2')
    b.hra.akce.podrobne(true)
    await a.hra.akce.dalka.zalozit('Josef', NASTAVENI)
    // vyzývatel staví hned, ještě bez soupeře
    a.hra.akce.dalka.rozestavit(); await faze(a, 'rozestaveni')
    a.hra.akce.sestava('stit'); a.hra.akce.zacitKola(); await az(a.hra, () => a.hra.stav.dalka.souboj!.odevzdano, 'odesláno'); await faze(a, 'dalka')
    b.hra.akce.dalka.otevrit(a.hra.stav.dalka.souboj!.id); await az(b.hra, () => b.hra.stav.dalka.rezim === 'pozvanka', 'pozvánka')
    await b.hra.akce.dalka.pripojit('Eva'); await faze(b, 'rozestaveni')
    expect(b.hra.stav.bitva!.svazy.every((s) => s.strana === 'hrac')).toBe(true)
    b.hra.akce.stabRozestavi(); b.hra.akce.zacitKola(); await faze(b, 'planovani')
    await a.w.tik(); await faze(a, 'planovani')
    expect(a.hra.stav.bitva!.sestavy).toEqual({ hrac: 'stit' })
    expect(a.hra.stav.zamery.every((z) => !z.znamy)).toBe(true)
    let kol = 0
    for (; kol < 16 && a.hra.stav.faze !== 'konec'; kol++) {
      expect([a.hra.stav.bitva!.kolo, b.hra.stav.bitva!.kolo]).toEqual([kol + 1, kol + 1])
      const cil = a.hra.stav.bitva!.svazy.find((s) => s.strana === 'souper' && s.stav === 'boj')!.id
      for (const k of a.hra.stav.veleni.kridla) a.hra.akce.zamysl(k.id, { typ: 'uder', cil })
      expect(Object.values(a.hra.stav.rozkazy).some((r) => r.cil === cil)).toBe(true)
      for (const s of b.hra.stav.bitva!.svazy.filter((x) => b.hra.stav.rozkazy[x.id])) b.hra.akce.cil(s.id, b.hra.stav.bitva!.svazy.find((x) => x.strana === 'souper' && x.stav === 'boj')!.id)
      if (kol % 2) b.hra.akce.poradit()
      await a.hra.akce.provest(); await faze(a, 'dalka')
      expect(a.hra.stav.bitva).toBeTruthy()
      await b.hra.akce.provest()
      const po = (x: Hrac) => az(x.hra, () => x.hra.stav.faze === 'shrnuti' || x.hra.stav.faze === 'konec', 'přehráno')
      await po(b); await a.w.tik(); await po(a)
      if (a.hra.stav.faze === 'shrnuti') { a.hra.akce.dalsiKolo(); b.hra.akce.dalsiKolo(); await faze(a, 'planovani'); await faze(b, 'planovani') }
    }
    expect(kol).toBeGreaterThan(3)
    expect(a.prehrano).toEqual(Array.from({ length: kol }, (_, i) => i + 1)); expect(b.prehrano).toEqual(a.prehrano)
    expect([a.zalozeno.length, b.zalozeno.length]).toEqual([2, 1])
    expect({ hrac: 'souper', souper: 'hrac', nikdo: 'nikdo' }[a.hra.stav.bitva!.konec!.vitez]).toBe(b.hra.stav.bitva!.konec!.vitez)
    expect(a.hra.stav.historie.map((z) => z.kolo)).toEqual(a.prehrano)
    a.hra.akce.dalka.veta(4); await az(a.hra, () => a.hra.stav.dalka.souboj!.vety.ja?.veta === 4, 'věta'); await b.w.tik()
    expect(b.hra.stav.dalka.souboj!.vety.souper).toEqual({ veta: 4, kolo: kol }); expect(b.hra.stav.faze).toBe('konec')
    a.hra.akce.dalka.odveta(); await az(a.hra, () => a.hra.stav.dalka.souboj?.faze === 'ceka', 'odveta'); await b.w.tik()
    b.hra.akce.dalka.odveta(); await faze(b, 'rozestaveni'); await a.w.tik(); await faze(a, 'rozestaveni')
    expect(a.hra.stav.historie).toEqual([])
  }, 90_000)

  it('odchod uprostřed a návrat ze seznamu: přehraje se, co hráč neviděl', async () => {
    const [a, b] = await dva()
    await a.w.tik(); await faze(a, 'rozestaveni')
    for (const x of [a, b]) x.hra.akce.zacitKola()
    await az(a.hra, () => a.hra.stav.dalka.souboj!.odevzdano || a.hra.stav.faze === 'planovani', 'rozestaveno'); await a.w.tik(); await b.w.tik(); await faze(a, 'planovani'); await faze(b, 'planovani')
    await a.hra.akce.provest(); await faze(a, 'dalka')
    a.hra.akce.doMenu(); expect(a.hra.stav).toMatchObject({ faze: 'menu', bitva: null, dalka: { souboj: null } }); expect(a.w.dalsi()).toBeNull()
    await b.hra.akce.provest(); await faze(b, 'shrnuti')
    a.hra.akce.dalka.obnov(); await az(a.hra, () => a.hra.stav.dalka.ulozene[0].naTahu, 'na tahu')
    a.hra.akce.dalka.otevrit(a.hra.stav.dalka.ulozene[0].id); await faze(a, 'shrnuti')
    expect(a.prehrano).toEqual([1]); a.hra.akce.dalsiKolo(); await faze(a, 'planovani'); expect(a.hra.stav.bitva!.kolo).toBe(2)
    // vzdání uprostřed plánování se dozví i druhý
    b.hra.akce.dalsiKolo(); await faze(b, 'planovani'); b.hra.akce.vzdat(); await faze(b, 'konec'); expect(b.hra.stav.bitva!.konec).toMatchObject({ vitez: 'souper', duvod: 'vzdal' })
    await a.w.tik(); await faze(a, 'konec'); expect(a.hra.stav.dalka.souboj!.vysledek).toEqual({ vitez: 'ja', duvod: 'vzdal' })
    a.hra.akce.doMenu(); expect(a.hra.stav.faze).toBe('menu')
  }, 60_000)

  it('zmeškaná lhůta přeruší plánování a ukáže kolo, zrušená výzva vrátí do menu', async () => {
    const [a, b] = await dva()
    await a.w.tik(); await faze(a, 'rozestaveni'); a.hra.akce.zacitKola(); await faze(a, 'dalka'); b.hra.akce.zacitKola(); await faze(b, 'planovani'); await a.w.tik(); await faze(a, 'planovani')
    await b.hra.akce.provest(); await faze(b, 'dalka')
    await d.pg.query(`UPDATE souboje SET termin = now() - interval '1 minute'`)
    await a.w.tik(); await faze(a, 'shrnuti'); expect(a.hra.stav.dalka.souboj!.zmeskal).toEqual({ ja: 1, souper: 0 })
    const c = hrac('10.0.0.3')
    await c.hra.akce.dalka.zalozit('Petr', NASTAVENI); await faze(c, 'dalka'); c.hra.akce.dalka.zrusit(); await faze(c, 'menu')
  }, 60_000)

  it('bez serveru zůstane hráč v menu s vysvětlením a ostatní hra jde dál', async () => {
    const x = hrac('10.0.0.4')
    x.w.sit = async () => { throw new TypeError('síť') }
    expect(await x.hra.akce.dalka.zalozit('Josef', NASTAVENI)).toBe(false)
    expect(x.hra.stav.faze).toBe('menu'); expect(x.hra.stav.dalka.hlaska).toMatch(/teď nejde/)
    await x.hra.akce.zacit(); expect(x.hra.stav.faze).toBe('rozestaveni'); expect(x.hra.stav.dalka.souboj).toBeNull()
  })
})
