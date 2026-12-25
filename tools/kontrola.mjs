/** Kontrolní list: flock /tmp/snimek.lock node tools/kontrola.mjs zadani.json ven.jpg   (zadání: { w, h, slunce, okna: [{ url, okno, kam, vzd, … }] }, viz kontrola.ts) */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright')
const KOREN = join(dirname(fileURLToPath(import.meta.url)), '..')
const js = (await build({ entryPoints: [join(KOREN, 'tools/kontrola.ts')], bundle: true, write: false, format: 'iife', define: { 'import.meta.env': '{}' }, logLevel: 'error' })).outputFiles[0].text
const srv = createServer((q, a) => { const c = decodeURIComponent(q.url.split('?')[0]); if (c === '/') return a.setHeader('content-type', 'text/html'), a.end('<!doctype html><body><script src=/js></script>'); if (c === '/js') return a.end(js); const f = c.startsWith('/abs/') ? c.slice(4) : join(KOREN, c); if (!existsSync(f)) return a.writeHead(404), a.end(); a.end(readFileSync(f)) }).listen(0)
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const arg = process.argv.slice(2)
  for (let i = 0; i < arg.length; i += 2) {
    const z = JSON.parse(readFileSync(arg[i], 'utf8')), s = await b.newPage({ viewport: { width: z.w, height: z.h } })
    s.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall/.test(m.text())) console.log(m.text().slice(0, 800)) }); s.on('pageerror', e => console.log('CHYBA', e.message))
    await s.goto(`http://localhost:${srv.address().port}/`); const d = await s.evaluate(q => window.nakresli(q), z)
    writeFileSync(arg[i + 1], Buffer.from(d.split(',')[1], 'base64')); await s.close()
  }
} finally { await b.close(); srv.close() }
