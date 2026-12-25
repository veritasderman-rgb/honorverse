/** Snímky planet z prohlížeče: node tools/svet-snimky.mjs <kam> <dotaz> <w>x<h> "az,vyska,fov[,cas]" ... | u hry: "plan" "film:3" "menu" */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright')
const [kam, dotaz, rozmer, ...zabery] = process.argv.slice(2), [w, h] = rozmer.split('x').map(Number)
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const s = await b.newPage({ viewport: { width: w, height: h } })
s.on('console', (m) => { if (m.type() !== 'debug' && !/vite|GPU stall|DevTools/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)) }); s.on('pageerror', (e) => console.log('CHYBA', e.message))
const t0 = Date.now()
await s.goto(`http://localhost:5414/zkouska/planeta.html?${dotaz}`); await s.waitForFunction('window.pripraveno || document.title.startsWith("chyba")', null, { timeout: 240000 })
await s.waitForTimeout(+(process.env.CEKEJ ?? 6000)); console.log('připraveno', Date.now() - t0, 'ms')
for (const [i, z] of zabery.entries()) {
  const t = Date.now()
  if (z === 'plan') await s.evaluate(() => posun(1.5, 0.1))
  else if (z.startsWith('film')) { const c = +z.split(':')[1]; await s.evaluate(([c, prvni]) => { if (prvni) film(); posun(c) }, [c, !zabery.slice(0, i).some((x) => x.startsWith('film'))]) }
  else console.log(JSON.stringify(await s.evaluate((a) => zaber(...a), z.split(',').map(Number))))
  await s.screenshot({ path: `${kam}-${i}.png`, timeout: 120000 }); console.log(z, Date.now() - t, 'ms')
}
await b.close()
