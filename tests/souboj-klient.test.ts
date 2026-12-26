import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { NEJDE, vytvorKlienta, zAdresy } from '../src/souboj/klient'
import { otisk } from '../src/souboj/otisk'
import { rozestavPodle } from '../src/jadro/sestavy'
import { databaze, klid, prohlizec, vpred, WEB } from './souboj-pomoc'

const NASTAVENI = { velikost: 'sarvatka', misto: 'mars', lhuta: 86400 } as const
let d: Awaited<ReturnType<typeof databaze>>
beforeAll(async () => { d = await databaze() }, 60_000)
beforeEach(async () => { await d.pg.exec('TRUNCATE souboje, souboje_limity CASCADE') })
afterAll(async () => { await d.pg.close() })
/** Dva hráči u dvou počítačů, oba po rozestavení čekají na rozkazy. */
async function dva() {
  const pa = prohlizec(d.db, '10.0.0.1'), pb = prohlizec(d.db, '10.0.0.2'), a = vytvorKlienta(pa.p), b = vytvorKlienta(pb.p)
  expect(await a.zalozit('Josef', NASTAVENI)).toBe(true)
  const odkaz = new URL(a.odkaz()!)
  await b.otevrit(zAdresy(odkaz, { replaceState: () => {} })!.id)
  expect(b.stav).toMatchObject({ rezim: 'pozvanka', pozvanka: { vyzyvatel: 'Josef', volno: true } })
  expect(await b.pripojit('Eva')).toBe(true)
  await pa.tik()
  return { pa, pb, a, b, id: a.stav.souboj!.id }
}

describe('klient souboje', () => {
  it('dva klienti dohrají celý souboj, oba vidí tentýž boj ze své strany, a dají si odvetu', async () => {
    const { pa, pb, a, b } = await dva()
    const v = a.stav.souboj!.bitva
    expect(a.stav.souboj!.souper).toBe('Eva')
    expect(await a.odeslatRozestaveni(rozestavPodle(v, 'hrac', 'stit'), 'stit')).toBe(true)
    expect(await b.odeslatRozestaveni([])).toBe(true)
    await pa.tik()
    let kol = 0
    for (; kol < 20 && a.stav.souboj!.faze !== 'konec'; kol++) {
      const sa = a.stav.souboj!, sb = b.stav.souboj!
      expect([sa.faze, sa.kolo, sb.faze, sb.kolo]).toEqual(['rozkazy', kol + 1, 'rozkazy', kol + 1])
      expect(await a.odeslatRozkazy(vpred(sa.bitva))).toBe(true)
      expect(a.stav.kPrehrani).toBeNull(); expect(a.stav.souboj!.odevzdano).toBe(true)
      expect(await b.odeslatRozkazy(vpred(sb.bitva))).toBe(true)
      await pa.tik()
      const za = a.stav.kPrehrani!, zb = b.stav.kPrehrani!
      expect([za.kolo, zb.kolo]).toEqual([kol + 1, kol + 1])
      expect(otisk(za.po)).toBe(a.stav.souboj!.otisk); expect(otisk(zb.po)).toBe(b.stav.souboj!.otisk)
      // mé ztráty v mém záznamu jsou soupeřovy zásahy v jeho
      const moje = (z: typeof za, svaz: string) => z.udalosti.filter((u) => u.typ === 'ztrata' && u.svaz.startsWith(svaz)).length
      expect(moje(za, 'h')).toBeGreaterThanOrEqual(moje(zb, 's')); expect(moje(zb, 'h')).toBeGreaterThanOrEqual(moje(za, 's'))
      a.prehrano(za); b.prehrano(zb)
      expect(a.stav.kPrehrani).toBeNull()
    }
    const ka = a.stav.souboj!, kb = b.stav.souboj!
    expect(ka.faze).toBe('konec'); expect(kol).toBeGreaterThan(3); expect(ka.odehrano).toBe(kol)
    expect({ ja: 'souper', souper: 'ja', nikdo: 'nikdo' }[ka.vysledek!.vitez]).toBe(kb.vysledek!.vitez); expect(ka.vysledek!.duvod).toBe('bitva')
    expect(ka.bitva.konec!.ztraty).toEqual({ hrac: kb.bitva.konec!.ztraty.souper, souper: kb.bitva.konec!.ztraty.hrac })
    expect((await a.kolo(1))!.kolo).toBe(1)
    expect(await a.odveta()).toBe(true)
    await pb.tik()
    expect(b.stav.souboj!.odveta).toBe(a.stav.souboj!.id)
    expect(await b.odveta()).toBe(true)
    await pa.tik()
    expect([a.stav.souboj!.faze, a.stav.souboj!.souper, b.stav.souboj!.id]).toEqual(['rozestaveni', 'Eva', a.stav.souboj!.id])
    expect(a.stav.ulozene).toHaveLength(2)
  }, 60_000)

  it('klíč není v žádné adrese požadavku; odkaz pro návrat ho má jen za # a z adresy se hned smaže', async () => {
    const { pa, a, id } = await dva(), klic = a.stav.ulozene[0].klic
    expect(klic).toMatch(/^[\w-]{43}$/)
    expect(pa.adresy.some((x) => x.adresa.includes(klic) || x.telo.includes(klic))).toBe(false)
    const zpet = new URL(a.odkazProNavrat()!)
    expect(zpet.origin + zpet.pathname + zpet.search).toBe(`${WEB}/?souboj=${id}`); expect(zpet.hash).toBe(`#klic=${klic}`)
    let adresa = ''
    const k = zAdresy(zpet, { replaceState: (_: unknown, __: string, x?: string | URL | null) => { adresa = String(x) } })!
    expect(k).toEqual({ id, klic }); expect(adresa).toBe(`/?souboj=${id}`)
    // jiné zařízení: s klíčem hraje dál jako vyzývatel, bez něj vidí jen obsazenou pozvánku
    const jine = vytvorKlienta(prohlizec(d.db).p)
    await jine.otevrit(k.id, k.klic)
    expect(jine.stav.souboj).toMatchObject({ jmeno: 'Josef', souper: 'Eva' })
    const cizi = vytvorKlienta(prohlizec(d.db).p)
    await cizi.otevrit(id)
    expect(cizi.stav).toMatchObject({ rezim: 'pozvanka', pozvanka: { volno: false }, souboj: null })
    expect(zAdresy({ pathname: '/', search: '?souboj=<x>', hash: '' }, { replaceState: () => {} })).toBeNull()
  })

  it('ptá se po 4 s jen v okně, které je vidět, jinak po minutě a po čtvrthodině mlčí', async () => {
    const { pa, a, b } = await dva()
    expect(pa.dalsi()).toBe(60_000)            // jsem na tahu, není na co čekat
    await a.odeslatRozestaveni([])
    expect(pa.dalsi()).toBe(4_000)
    pa.viditelnost(false); expect(pa.dalsi()).toBe(60_000)
    pa.posunCas(16 * 60_000); await pa.tik(); expect(pa.dalsi()).toBeNull()
    await b.odeslatRozestaveni([])
    pa.viditelnost(true); await klid()
    expect(a.stav.souboj!.faze).toBe('rozkazy')
    a.zavrit(); expect(pa.dalsi()).toBeNull()
    expect(a.stav).toMatchObject({ rezim: 'nic', souboj: null }); expect(a.stav.ulozene[0]).toMatchObject({ souper: 'Eva', naTahu: true, faze: 'rozkazy' })
  })

  it('bez serveru řekne, že to nejde, a nic nerozbije', async () => {
    for (const sit of [async () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }), async () => { throw new TypeError('Failed to fetch') }, async () => new Response('{"chyba":"vypnuto","text":"x"}', { status: 503, headers: { 'Content-Type': 'application/json' } })]) {
      const w = prohlizec(d.db), k = vytvorKlienta(w.p)
      w.sit = sit
      expect(await k.zalozit('Josef', NASTAVENI)).toBe(false)
      expect(k.stav).toMatchObject({ rezim: 'nejde', hlaska: NEJDE, pracuje: false, souboj: null })
      await k.otevrit('a'.repeat(16)); expect(k.stav.rezim).toBe('nejde'); expect(await k.pripojit('Eva')).toBe(false); expect(await k.vzdat()).toBe(false)
      expect(w.dalsi()).toBeNull()
    }
  })

  it('výpadek uprostřed hry přežije a zkouší to dál, úložiště nemusí fungovat', async () => {
    const { pa, a, b } = await dva(), sit = pa.sit
    await a.odeslatRozestaveni([])
    pa.sit = async () => { throw new TypeError('síť') }
    await pa.tik(); expect(a.stav.hlaska).toMatch(/Spojení vypadlo/); expect(a.stav.souboj!.faze).toBe('rozestaveni'); expect(pa.dalsi()).toBeGreaterThan(4_000)
    await b.odeslatRozestaveni([])
    pa.sit = sit; await pa.tik()
    expect(a.stav).toMatchObject({ hlaska: null, souboj: { faze: 'rozkazy' } })
    const w = prohlizec(d.db, '10.0.0.3'), zle = vytvorKlienta({ ...w.p, uloziste: { getItem() { throw new Error('zakázáno') }, setItem() { throw new Error('zakázáno') } } })
    expect(await zle.zalozit('Josef', NASTAVENI)).toBe(true); expect(zle.stav.ulozene).toHaveLength(1)
    w.pamet.set('velkoadmiral-souboje', '[{"id":"<img>","klic":5},null,{"id":"abcdefghij0123","klic":"kratky"}]')
    expect(vytvorKlienta(w.p).stav.ulozene).toEqual([])
  })

  it('ztracená odpověď na připojení: po novém načtení stránky pokračuje týž hráč', async () => {
    const pa = prohlizec(d.db, '10.0.0.1'), a = vytvorKlienta(pa.p), pb = prohlizec(d.db, '10.0.0.2'), b = vytvorKlienta(pb.p), sit = pb.sit
    await a.zalozit('Josef', NASTAVENI)
    const id = a.stav.souboj!.id
    await b.otevrit(id)
    pb.sit = async (x, i) => { await sit(x, i); throw new TypeError('spadlo cestou zpátky') }
    expect(await b.pripojit('Eva')).toBe(false)
    pb.sit = sit
    const znovu = vytvorKlienta(pb.p)
    await znovu.otevrit(id)
    expect(znovu.stav.souboj).toMatchObject({ jmeno: 'Eva', souper: 'Josef', faze: 'rozestaveni' })
  })

  it('když záznam nesedí s otiskem, platí stav ze serveru', async () => {
    const { pa, a, b } = await dva(), sit = pa.sit
    await a.odeslatRozestaveni([]); await b.odeslatRozestaveni([]); await pa.tik()
    await b.odeslatRozkazy([])
    pa.sit = async (x, i) => {
      const r = await sit(x, i)
      if (!x.includes('/kolo?')) return r
      const v = await r.json(); v.zaznam.po.svazy[0].lode[0] = 0.5
      return new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } })
    }
    await a.odeslatRozkazy([])
    expect(a.stav.kPrehrani!.po).toBe(a.stav.souboj!.bitva)
    expect(a.stav.kPrehrani!.po.svazy[0].lode[0]).toBe(1)
  })
})
