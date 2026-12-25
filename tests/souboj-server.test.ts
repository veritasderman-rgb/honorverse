import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { vychoziRozkaz } from '../src/jadro'
import { LIMIT, obsluz, type Databaze } from '../src/souboj/server'
import { verzePravidel } from '../src/souboj/otisk'
import { stabPresuny } from '../src/souboj/pravidla'
import type { PohledSouboje } from '../src/souboj/typy'
import { databaze, novyKlic, posilac, vpred } from './souboj-pomoc'

const NASTAVENI = { velikost: 'sarvatka', misto: 'mars', lhuta: 600 } as const
let d: Awaited<ReturnType<typeof databaze>>, posli: ReturnType<typeof posilac>
// start Postgresu trvá sekundy: jeden pro celý soubor, mezi testy se vyprázdní
beforeAll(async () => { d = await databaze(); posli = posilac(d.db) }, 60_000)
beforeEach(async () => { await d.pg.exec('TRUNCATE souboje, souboje_limity CASCADE'); d.zaznam.length = 0 })
afterAll(async () => { await d.pg.close() })
async function dvojice(lhuta: 600 | 86400 = 600) {
  const a = novyKlic(), b = novyKlic(), z = await posli('zalozit', { klic: a, telo: { jmeno: 'Josef', nastaveni: { ...NASTAVENI, lhuta } } }), id = z.data.id as string
  const p = await posli('pripojit', { klic: b, telo: { id, jmeno: 'Eva Š.' } })
  expect([z.stav, p.stav]).toEqual([200, 200])
  return { id, a, b, pa: z.data as PohledSouboje, pb: p.data as PohledSouboje }
}
type Hra = Awaited<ReturnType<typeof dvojice>>
const stav = async (h: Hra, k: 'a' | 'b') => (await posli(`stav?id=${h.id}`, { klic: h[k] })).data as PohledSouboje
const rozestav = async (h: Hra) => { for (const k of ['a', 'b'] as const) expect((await posli('rozkazy', { klic: h[k], telo: { id: h.id, kolo: 0, presuny: [] } })).stav).toBe(200) }
const vyprsi = (h: Hra) => d.pg.query(`UPDATE souboje SET termin = now() - interval '1 minute' WHERE id = $1`, [h.id])
const pocet = async (co: string) => Number((await d.pg.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${co}`)).rows[0].n)

describe('klíče a soukromí', () => {
  it('v databázi je jen SHA-256 klíče a klíč není v odpovědi ani v dotazech', async () => {
    const h = await dvojice()
    const [r] = (await d.pg.query<{ a: string }>(`SELECT encode(klic_a, 'hex') AS a FROM souboje`)).rows
    expect(r.a).toBe(createHash('sha256').update(Buffer.from(h.a, 'base64url')).digest('hex'))
    const vse = JSON.stringify([d.zaznam, h.pa, h.pb, await stav(h, 'a')]) + JSON.stringify((await d.pg.query('SELECT * FROM souboje')).rows)
    for (const k of [h.a, h.b, Buffer.from(h.a, 'base64url').toString('hex')]) expect(vse).not.toContain(k)
    expect(vse).not.toContain('10.0.0.1')
  })
  it('cizí, chybějící i pokažený klíč nic neuvidí a nic neodehraje', async () => {
    const h = await dvojice()
    for (const klic of [novyKlic(), 'kratky', h.a.slice(0, 42) + '=']) {
      expect((await posli(`stav?id=${h.id}`, { klic })).stav).toBe(401)
      expect((await posli('rozkazy', { klic, telo: { id: h.id, kolo: 0, presuny: [] } })).stav).toBe(401)
      expect((await posli('vzdat', { klic, telo: { id: h.id } })).stav).toBe(401)
      expect((await posli(`kolo?id=${h.id}&kolo=1`, { klic })).stav).toBe(401)
    }
    expect(await pocet('souboje_rozkazy')).toBe(0)
    const v = await posli(`stav?id=${h.id}`)
    expect(v.data).toEqual({ id: h.id, vyzyvatel: 'Josef', nastaveni: NASTAVENI, volno: false })
  })
  it('třetí se nepřidá, opakované připojení téhož hráče projde', async () => {
    const h = await dvojice()
    expect((await posli('pripojit', { klic: novyKlic(), telo: { id: h.id, jmeno: 'Třetí' } })).stav).toBe(409)
    const znovu = await posli('pripojit', { klic: h.b, telo: { id: h.id, jmeno: 'Eva Š.' } })
    expect([znovu.stav, znovu.data.souper]).toEqual([200, 'Josef'])
  })
  it('dva se přidávají naráz: místo dostane jeden', async () => {
    const a = novyKlic(), { data } = await posli('zalozit', { klic: a, telo: { jmeno: 'Josef', nastaveni: NASTAVENI } })
    const v = await Promise.all([1, 2, 3].map((i) => posli('pripojit', { klic: novyKlic(), telo: { id: data.id, jmeno: `Hráč ${i}` } })))
    expect(v.map((x) => x.stav).sort()).toEqual([200, 409, 409])
  })
  it('vnitřní chyba databáze se ven nedostane', async () => {
    const zle: Databaze = { dotaz: async () => { throw Object.assign(new Error('heslo k databázi je tajne123'), { code: '28P01' }) }, transakce: async () => { throw new Error('tajne123') } }, hlasy: string[] = []
    const v = await obsluz({ metoda: 'GET', cesta: 'stav', hledani: new URLSearchParams({ id: 'a'.repeat(16) }), telo: '', opravneni: `Bearer ${novyKlic()}`, adresa: 'x' }, zle, (x) => hlasy.push(x))
    expect(v.stav).toBe(500)
    expect(JSON.stringify([v, hlasy])).not.toContain('tajne123')
  })
})

describe('vstupy', () => {
  it('velké, pokažené a cizí vstupy odmítne', async () => {
    const a = novyKlic(), z = (telo: unknown) => posli('zalozit', { klic: a, telo }).then((r) => r.stav)
    expect((await posli('zalozit', { klic: a, syrove: JSON.stringify({ jmeno: 'x'.repeat(70_000) }) })).stav).toBe(413)
    // délku nehlásí předem: počítá se při čtení
    const proud = new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(20_000).fill(32)) } })
    const { obsluzRequest } = await import('../src/souboj/vercel')
    expect((await obsluzRequest(new Request('https://hra.test/api/souboj/zalozit', { method: 'POST', body: proud, headers: { 'Content-Type': 'application/json' }, duplex: 'half' } as RequestInit), { db: d.db, tajne: 't' })).status).toBe(413)
    expect((await posli('zalozit', { klic: a, syrove: '{"jmeno":' })).stav).toBe(400)
    expect((await posli('zalozit', { klic: a, syrove: '{}', hlavicky: { 'Content-Type': 'text/plain' } })).stav).toBe(415)
    expect((await posli('nic', { klic: a, telo: {} })).stav).toBe(404)
    expect((await posli('constructor', { klic: a, telo: {} })).stav).toBe(404)
    expect((await posli('zalozit')).stav).toBe(405)
    expect((await posli(`stav?id=${encodeURIComponent("a' OR 1=1 --")}`, { klic: a })).stav).toBe(400)
    expect((await posli(`stav?id=${'a'.repeat(16)}`, { klic: a })).stav).toBe(404)
    for (const jmeno of ['A', 'x'.repeat(21), '   ', 'Ale\u202Eš', '<b>Pepa</b>', 'a\u0000b', 7, null]) expect(await z({ jmeno, nastaveni: NASTAVENI })).toBe(400)
    for (const n of [{ ...NASTAVENI, velikost: '__proto__' }, { ...NASTAVENI, misto: 'constructor' }, { ...NASTAVENI, lhuta: 5 }, { ...NASTAVENI, navic: 1 }, null, []]) expect(await z({ jmeno: 'Josef', nastaveni: n })).toBe(400)
    expect(await pocet('souboje')).toBe(0)
    expect(await z({ jmeno: 'Žofie O’Neil-Čapková', nastaveni: NASTAVENI })).toBe(200)
  })
  it('nesmyslná čísla, svaz soupeře a cizí pole v rozkazech neprojdou a nic nezapíšou', async () => {
    const h = await dvojice(), kus = { svaz: 'h1', x: 0, z: 600, hladina: 0 }
    const zle0 = [{ ...kus, x: 1e9 }, { ...kus, x: NaN }, { ...kus, z: '600' }, { ...kus, hladina: 0.5 }, { ...kus, svaz: 's1' }, { ...kus, svaz: 'h99' }, { ...kus, vyzbroj: 'atomova' }, { ...kus, formace: 'toString' }, { ...kus, celo: [0, 0, 0] }, { ...kus, celo: [1, 0] }, { ...kus, lode: [9] }]
    for (const k of ['a', 'b'] as const) for (const x of zle0) expect((await posli('rozkazy', { klic: h[k], telo: { id: h.id, kolo: 0, presuny: [x] } })).stav, JSON.stringify(x)).toBe(400)
    // 1e999 přečte JSON.parse jako nekonečno
    expect((await posli('rozkazy', { klic: h.a, syrove: `{"id":"${h.id}","kolo":0,"presuny":[{"svaz":"h1","x":1e999,"z":600,"hladina":0}]}` })).stav).toBe(400)
    expect((await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 0, presuny: [kus, kus] } })).stav).toBe(400)
    expect((await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 0, rozkazy: [] } })).stav).toBe(400)
    expect((await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 0, presuny: [], sestava: 'constructor' } })).stav).toBe(400)
    await rozestav(h)
    const b = (await stav(h, 'b')).bitva, r = vychoziRozkaz(b, 'h1'), kam = { x: 0, z: 400, hladina: 0 }
    const zle1 = [{ ...r, svaz: 's1' }, { ...r, svaz: 'constructor' }, { ...r, kam: { ...kam, x: 1e9 } }, { ...r, kam: { ...kam, z: null } }, { ...r, kam: { ...kam, y: 1 } }, { ...r, cil: 'h2' }, { ...r, cil: 'nikdo' }, { ...r, kryje: 's1' }, { ...r, zasah: 'valueOf' }, { ...r, postoj: 'zradit' }, { ...r, miny: 1 }, { ...r, navic: true }, null, 5]
    for (const x of zle1) expect((await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 1, rozkazy: [x] } })).stav, JSON.stringify(x)).toBe(400)
    expect(await pocet('souboje_rozkazy WHERE kolo = 1')).toBe(0)
    expect((await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 1, rozkazy: [{ ...r, kam, cil: 's1' }] } })).stav).toBe(200)
  })
  it('hlídá počet požadavků i založených soubojů z jedné adresy', async () => {
    const klic = novyKlic(), z = () => posli('zalozit', { klic, telo: { jmeno: 'Josef', nastaveni: NASTAVENI } }), v: number[] = []
    for (let i = 0; i <= LIMIT.zalozeni; i++) v.push((await z()).stav)
    expect(v.filter((x) => x === 200)).toHaveLength(LIMIT.zalozeni); expect(v.at(-1)).toBe(429)
    await d.pg.query(`UPDATE souboje_limity SET pocet = $1`, [LIMIT.minuta + 1])
    const [{ id }] = (await d.pg.query<{ id: string }>('SELECT id FROM souboje LIMIT 1')).rows
    await posli(`stav?id=${id}`, { klic }); await d.pg.query(`UPDATE souboje_limity SET pocet = $1`, [LIMIT.minuta + 1])
    expect((await posli(`stav?id=${id}`, { klic })).stav).toBe(429)
    expect((await posli(`stav?id=${id}`, { klic, ip: '10.0.0.2' })).stav).toBe(200)
  })
  it('při zakládání smaže staré souboje, čerstvé nechá', async () => {
    const h = await dvojice(), j = await dvojice()
    await posli('vzdat', { klic: j.a, telo: { id: j.id } })
    await d.pg.query(`UPDATE souboje SET upraveno = now() - interval '61 days'`)
    await posli('zalozit', { klic: novyKlic(), telo: { jmeno: 'Josef', nastaveni: NASTAVENI } })
    expect((await d.pg.query<{ id: string }>(`SELECT id FROM souboje WHERE id IN ($1, $2)`, [h.id, j.id])).rows).toEqual([{ id: j.id }])
    await d.pg.query(`UPDATE souboje SET upraveno = now() - interval '366 days' WHERE id = $1`, [j.id])
    await posli('zalozit', { klic: novyKlic(), telo: { jmeno: 'Josef', nastaveni: NASTAVENI } })
    expect(await pocet('souboje')).toBe(2)
  })
})

describe('průběh', () => {
  it('rozestavení soupeře ani jeho rozkazy se před spočítáním neukážou', async () => {
    const h = await dvojice(), zaklad = (await d.pg.query<{ stav: any }>('SELECT stav FROM souboje')).rows[0].stav
    const presuny = stabPresuny(zaklad, 'a').presuny!.map((p, i) => ({ ...p, x: 123.456 + i / 7 }))
    await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 0, presuny } })
    const v = await posli(`stav?id=${h.id}`, { klic: h.b })
    expect(v.data).toMatchObject({ faze: 'rozestaveni', odevzdano: false, souperOdevzdal: true, moje: null })
    expect(v.data.bitva.svazy.every((s: { strana: string }) => s.strana === 'hrac')).toBe(true)
    for (const p of presuny) expect(v.text).not.toContain(String(p.x))
    expect(v.text).not.toContain(String(zaklad.seed))
    await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 0, presuny: [] } })
    const b = (await stav(h, 'a')).bitva, r = vpred(b).map((x) => ({ ...x, kam: { ...x.kam!, x: 77.125 } }))
    await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 1, rozkazy: r } })
    const w = await posli(`stav?id=${h.id}`, { klic: h.b })
    expect(w.data).toMatchObject({ faze: 'rozkazy', kolo: 1, souperOdevzdal: true }); expect(w.text).not.toContain('77.125')
    expect((await stav(h, 'a')).moje!.rozkazy).toEqual(r)
    expect((await posli(`kolo?id=${h.id}&kolo=1`, { klic: h.b })).stav).toBe(404)
  })
  it('druhé odeslání nic nezmění: stejné projde, jiné dostane 409', async () => {
    const h = await dvojice(), telo = { id: h.id, kolo: 0, presuny: [{ svaz: 'h1', x: 5, z: 600, hladina: 1 }] }
    expect((await posli('rozkazy', { klic: h.a, telo })).stav).toBe(200)
    expect((await posli('rozkazy', { klic: h.a, telo })).stav).toBe(200)
    const jine = await posli('rozkazy', { klic: h.a, telo: { ...telo, presuny: [] } })
    expect([jine.stav, jine.data.chyba]).toEqual([409, 'odevzdano'])
    expect((await stav(h, 'a')).moje).toEqual({ presuny: telo.presuny })
    // po uzavření kola už na něj poslat nejde
    await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 0, presuny: [] } })
    expect((await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 0, presuny: [] } })).data.chyba).toBe('pozde')
  })
  it('souběžné dotazy po vypršení lhůty zapíšou kolo jednou', async () => {
    const h = await dvojice()
    await rozestav(h)
    await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 1, rozkazy: vpred((await stav(h, 'a')).bitva) } })
    await vyprsi(h)
    d.zaznam.length = 0
    const v = await Promise.all((['a', 'b', 'a', 'b'] as const).map((k) => posli(`stav?id=${h.id}`, { klic: h[k] })))
    const zapisy = d.zaznam.filter((x) => x.sql.startsWith('WITH u AS (UPDATE souboje SET stav'))
    expect(zapisy.length).toBeGreaterThan(1); expect(zapisy.filter((x) => x.radku === 1)).toHaveLength(1)
    expect(v.map((x) => [x.stav, x.data.kolo, x.data.odehrano])).toEqual(Array.from({ length: 4 }, () => [200, 2, 1]))
    expect(await pocet('souboje_kola')).toBe(1)
    expect((await d.pg.query('SELECT strana, stab FROM souboje_rozkazy WHERE kolo = 1 ORDER BY strana')).rows).toEqual([{ strana: 'a', stab: false }, { strana: 'b', stab: true }])
    expect(v[1].data).toMatchObject({ zmeskal: { ja: 1, souper: 0 }, odevzdano: false })
  })
  it('oba odevzdají naráz: kolo se spočítá jednou', async () => {
    const h = await dvojice()
    await rozestav(h)
    const r = await Promise.all((['a', 'b'] as const).map(async (k) => ({ klic: h[k], telo: { id: h.id, kolo: 1, rozkazy: vpred((await stav(h, k)).bitva) } })))
    const v = await Promise.all(r.map((x) => posli('rozkazy', x)))
    expect(v.map((x) => x.stav)).toEqual([200, 200]); expect(await pocet('souboje_kola')).toBe(1); expect((await stav(h, 'a')).kolo).toBe(2)
  })
  it('po lhůtě se rozkaz nepřijme, štáb zaskočí jednou a podruhé je to prohra', async () => {
    const h = await dvojice()
    await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 0, presuny: [] } })
    // lhůta právě vypršela, ale kolo se ještě nepočítá: pozdní rozkaz neprojde ani v téhle mezeře
    await d.pg.query(`UPDATE souboje SET termin = now() - interval '1 second'`)
    expect((await posli('rozkazy', { klic: h.b, telo: { id: h.id, kolo: 0, presuny: [] } })).data.chyba).toBe('pozde')
    expect((await stav(h, 'a')).faze).toBe('rozestaveni')
    await vyprsi(h)
    const s = await stav(h, 'b')
    expect(s).toMatchObject({ faze: 'rozkazy', kolo: 1, zmeskal: { ja: 1, souper: 0 } })
    expect(s.termin! - s.ted).toBeGreaterThan(590_000)
    await posli('rozkazy', { klic: h.a, telo: { id: h.id, kolo: 1, rozkazy: [] } })
    await vyprsi(h)
    expect((await stav(h, 'a')).vysledek).toEqual({ vitez: 'ja', duvod: 'zmeskani' })
    const b = await stav(h, 'b')
    expect(b.vysledek).toEqual({ vitez: 'souper', duvod: 'zmeskani' }); expect(b.bitva.konec).toMatchObject({ vitez: 'souper', duvod: 'vzdal' })
  })
  it('po změně pravidel skončí rozehraný souboj remízou, čekající se založí znovu', async () => {
    const h = await dvojice()
    await rozestav(h)
    const cekajici = (await posli('zalozit', { klic: h.a, telo: { jmeno: 'Josef', nastaveni: NASTAVENI } })).data as PohledSouboje
    await posli('rozkazy', { klic: h.a, telo: { id: cekajici.id, kolo: 0, presuny: [] } })
    await d.pg.query(`UPDATE souboje SET verze_pravidel = '0-stara'`)
    expect((await stav(h, 'b')).vysledek).toEqual({ vitez: 'nikdo', duvod: 'pravidla' })
    const p = await posli('pripojit', { klic: h.b, telo: { id: cekajici.id, jmeno: 'Eva' } })
    expect(p.data).toMatchObject({ faze: 'rozestaveni', verze: verzePravidel(), souperOdevzdal: false })
  })
  it('vzdání, zrušení výzvy a odveta, na kterou kliknou oba naráz', async () => {
    const h = await dvojice()
    expect((await posli('odveta', { klic: h.a, telo: { id: h.id } })).stav).toBe(409)
    expect((await posli('vzdat', { klic: h.b, telo: { id: h.id } })).data.vysledek).toEqual({ vitez: 'souper', duvod: 'vzdal' })
    expect((await stav(h, 'a')).vysledek).toEqual({ vitez: 'ja', duvod: 'vzdal' })
    const [x, y] = await Promise.all((['a', 'b'] as const).map((k) => posli('odveta', { klic: h[k], telo: { id: h.id } })))
    expect(x.data.id).toMatch(/^[a-z0-9]{16}$/); expect(y.data).toEqual(x.data); expect(await pocet('souboje')).toBe(2)
    expect((await stav(h, 'b')).odveta).toBe(x.data.id)
    const z = (await posli('zalozit', { klic: h.a, telo: { jmeno: 'Josef', nastaveni: NASTAVENI } })).data as PohledSouboje
    expect((await posli('vzdat', { klic: h.a, telo: { id: z.id } })).data.vysledek).toEqual({ vitez: 'nikdo', duvod: 'zruseno' })
    expect((await posli('pripojit', { klic: h.b, telo: { id: z.id, jmeno: 'Eva' } })).stav).toBe(409)
  })
  it('pevné věty: posílá se jen číslo, soupeř se o nové i zopakované dozví', async () => {
    const h = await dvojice(), veta = (k: 'a' | 'b', x: unknown) => posli('veta', { klic: h[k], telo: { id: h.id, veta: x } })
    for (const x of [-1, 5, 1.5, '1', null, 'Ahoj']) expect((await veta('a', x)).stav).toBe(400)
    expect((await posli('veta', { klic: novyKlic(), telo: { id: h.id, veta: 1 } })).stav).toBe(401)
    const pred = await stav(h, 'b')
    expect((await veta('a', 1)).data.vety).toEqual({ ja: { veta: 1, kolo: 0 }, souper: null })
    const po = await stav(h, 'b')
    expect(po.vety).toEqual({ ja: null, souper: { veta: 1, kolo: 0 } }); expect(po.rev).not.toBe(pred.rev)
    await veta('a', 1); expect((await stav(h, 'b')).rev).not.toBe(po.rev)
    // ostatní nastavení zůstalo
    expect((await stav(h, 'a')).nastaveni).toEqual(NASTAVENI)
  })
  it('beze změny odpoví jen značkou', async () => {
    const h = await dvojice(), s = await stav(h, 'a'), v = await posli(`stav?id=${h.id}&znam=${s.rev}`, { klic: h.a })
    expect(v.data.bezeZmeny).toBe(true); expect(v.text.length).toBeLessThan(120); expect(v.hlavicky.get('cache-control')).toBe('no-store')
  })
})
