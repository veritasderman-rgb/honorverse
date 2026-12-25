/**
 * Místní zkouška souboje na dálku: hra i API v jednom, místo Neonu Postgres v paměti (po ukončení se vše zapomene).
 * npx vite --config tools/souboj-vite.config.ts   → http://localhost:5433, druhého hráče otevři v anonymním okně
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { defineConfig, type Plugin } from 'vite'

const koren = fileURLToPath(new URL('..', import.meta.url))
function api(): Plugin {
  return {
    name: 'souboj-api',
    async configureServer(server) {
      const pg = new PGlite()
      for (const f of readdirSync(`${koren}db`).filter((x) => x.endsWith('.sql')).sort()) await pg.exec(readFileSync(`${koren}db/${f}`, 'utf8'))
      const radky = async (kdo: Pick<PGlite, 'query'>, sql: string, hodnoty: unknown[] = []) => (await kdo.query<Record<string, unknown>>(sql, hodnoty)).rows
      const db = {
        dotaz: (sql: string, hodnoty?: unknown[]) => radky(pg, sql, hodnoty),
        transakce: (d: { sql: string; hodnoty?: unknown[] }[]) => pg.transaction(async (t) => { const v = []; for (const x of d) v.push(await radky(t as unknown as PGlite, x.sql, x.hodnoty)); return v }),
      }
      server.middlewares.use('/api/souboj', (q, s) => {
        void (async () => {
          const { obsluzRequest } = await server.ssrLoadModule('/src/souboj/vercel.ts') as typeof import('../src/souboj/vercel')
          const kusy: Buffer[] = []
          for await (const k of q) kusy.push(k as Buffer)
          const hlavicky = new Headers({ 'x-real-ip': q.socket.remoteAddress ?? 'mistni' })
          for (const h of ['authorization', 'content-type']) if (q.headers[h]) hlavicky.set(h, String(q.headers[h]))
          const r = await obsluzRequest(new Request(`http://localhost/api/souboj${q.url}`, { method: q.method, headers: hlavicky, body: q.method === 'POST' ? Buffer.concat(kusy) : undefined }), { db, tajne: 'mistni' })
          s.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()))
        })().catch((e) => { console.error(e); s.writeHead(500).end() })
      })
      // jen pro zkoušky: posune lhůtu všech soubojů do minulosti
      server.middlewares.use('/api-zkouska/vyprsi', (_, s) => { void pg.query(`UPDATE souboje SET termin = now() - interval '1 minute' WHERE termin IS NOT NULL`).then(() => s.end('ok')) })
    },
  }
}
export default defineConfig({
  root: koren, cacheDir: `${koren}node_modules/.vite-souboj`,
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  plugins: [api()],
  server: { port: 5433, strictPort: true, hmr: false, watch: null },
})
