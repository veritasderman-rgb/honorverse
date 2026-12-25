import { build } from 'esbuild'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { neonConfig } from '@neondatabase/serverless'
import { neonDatabaze, obsluzRequest } from '../src/souboj/vercel'
import { databaze, novyKlic, WEB } from './souboj-pomoc'

let d: Awaited<ReturnType<typeof databaze>>
beforeAll(async () => { d = await databaze() }, 60_000)
afterAll(async () => { neonConfig.fetchFunction = undefined; await d.pg.close() })

describe('obálka pro Vercel', () => {
  /** Neon přes HTTP posílá hodnoty jako text a typy převádí až ovladač; tady za něj odpovídá Postgres v paměti. */
  it('skutečný ovladač Neonu projde celým začátkem souboje i s transakcemi', async () => {
    const syrove = Object.fromEntries([16, 20, 21, 23, 25, 700, 701, 1042, 1043, 1184, 3802].map((o) => [o, (v: string) => v]))
    let transakci = 0
    neonConfig.fetchFunction = async (_: string, o: { body: string }) => {
      const t = JSON.parse(o.body) as { query: string; params: unknown[] } | { queries: { query: string; params: unknown[] }[] }
      const jeden = async (q: { query: string; params: unknown[] }) => { const r = await d.pg.query(q.query, q.params, { rowMode: 'array', parsers: syrove }); return { fields: r.fields, rows: r.rows, rowCount: r.rows.length, command: 'SELECT', rowAsArray: true } }
      if (!('queries' in t)) return Response.json(await jeden(t))
      transakci++; const results = []; for (const q of t.queries) results.push(await jeden(q))
      return Response.json({ results })
    }
    const db = neonDatabaze('postgresql://u:p@ep-zkouska.eu-central-1.aws.neon.tech/db'), a = novyKlic(), b = novyKlic()
    const posli = async (cesta: string, klic: string, telo?: unknown) => { const r = await obsluzRequest(new Request(`${WEB}/api/souboj/${cesta}`, { method: telo ? 'POST' : 'GET', body: telo ? JSON.stringify(telo) : undefined, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${klic}` } }), { db, tajne: 't' }); return { stav: r.status, data: await r.json() } }
    const { data: { id } } = await posli('zalozit', a, { jmeno: 'Josef', nastaveni: { velikost: 'sarvatka', misto: 'zeme', lhuta: 600 } })
    expect((await posli('pripojit', b, { id, jmeno: 'Eva' })).data.faze).toBe('rozestaveni')
    for (const k of [a, b]) await posli('rozkazy', k, { id, kolo: 0, presuny: [] })
    for (const k of [a, b]) expect((await posli('rozkazy', k, { id, kolo: 1, rozkazy: [] })).stav).toBe(200)
    const s = (await posli(`stav?id=${id}`, a)).data
    expect(s).toMatchObject({ kolo: 2, odehrano: 1, odevzdano: false, zmeskal: { ja: 0, souper: 0 } }); expect(typeof s.termin).toBe('number'); expect(s.termin - s.ted).toBeGreaterThan(590_000)
    expect((await posli(`kolo?id=${id}&kolo=1`, b)).data.zaznam.snimky.length).toBeGreaterThan(10)
    expect(transakci).toBeGreaterThan(5)
  })
  it('bez DATABASE_URL odpoví 503, dynamickou část cesty umí vzít i z dotazu', async () => {
    const puvodni = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    const r = await obsluzRequest(new Request(`${WEB}/api/souboj/stav?id=x`))
    if (puvodni !== undefined) process.env.DATABASE_URL = puvodni
    expect([r.status, (await r.json()).chyba]).toEqual([503, 'vypnuto'])
    expect((await obsluzRequest(new Request(`${WEB}/api/souboj/%5Bakce%5D?akce=stav&id=x`), { db: d.db, tajne: 't' })).status).toBe(400)
  })
  it('klient pro prohlížeč neobsahuje nic ze serveru', async () => {
    const v = await build({ entryPoints: ['src/souboj/klient.ts'], bundle: true, write: false, platform: 'browser', format: 'esm', metafile: true, logLevel: 'silent' }), soubory = Object.keys(v.metafile.inputs)
    expect(soubory.filter((f) => /server|vercel|neon|overeni|pohled|zrcadlo|node:/.test(f))).toEqual([])
    expect(v.outputFiles[0].text).not.toMatch(/node:crypto|DATABASE_URL|souboje_rozkazy/)
  })
})
