/** Snímky a kontrola přetékání a velikosti tlačítek. Nejdřív server z prulom-vite.config.ts; node zkouska/prulom-snimky.mjs [složka] */
import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/claude/nastroje/hra.mjs')('playwright')
const kam = process.argv[2] ?? '/tmp/prulom'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const chyby = []
for (const [jm, width, height] of [['pc', 1280, 720], ['vyska', 360, 740], ['sirka', 844, 390]]) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: jm !== 'pc', isMobile: jm !== 'pc' })
  const p = await c.newPage()
  p.on('pageerror', (e) => chyby.push(`${jm} ${e.message}`))
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) chyby.push(`${jm} ${m.text().slice(0, 200)}`) })
  await p.goto('http://localhost:5423/zkouska/prulom.html'); await p.waitForFunction(() => window.jdi, null, { timeout: 120000 })
  async function snim(n) {
    await p.waitForTimeout(350)
    const z = await p.evaluate(() => {
      const r = []
      for (const e of document.querySelectorAll('.vk button')) { const x = e.getBoundingClientRect(); if (x.width && (x.width < 40 || x.height < 40)) r.push(`malé tlačítko ${e.textContent} ${x.width | 0}x${x.height | 0}`) }
      for (const e of document.querySelectorAll('.vk .prulom, .vk .prulom .pl-telo, .vk .okno')) if (e.scrollWidth > e.clientWidth + 1) r.push(`přetéká do šířky ${e.className} ${e.scrollWidth}>${e.clientWidth}`)
      for (const e of document.querySelectorAll('.vk .ob-pata, .vk .ob-hlava')) for (const k of e.children) { const x = k.getBoundingClientRect(); if (x.right > innerWidth + 1 || x.bottom > innerHeight + 1) r.push(`mimo obraz ${k.textContent.slice(0, 40)}`) }
      const t = document.querySelector('.pl-telo')
      return { r, telo: t && `${t.clientHeight}/${t.scrollHeight}`, text: document.querySelector('.vk h1')?.textContent }
    })
    console.log(jm, n, z.text, z.telo, z.r.join('; '))
    await p.screenshot({ path: `${kam}/${jm}-${n}.png`, timeout: 120000 })
  }
  await snim('1vyber')
  await p.evaluate(() => window.dal()); await snim('2pribeh')
  await p.evaluate(() => window.dal()); await snim('3cesta')
  await p.getByRole('button', { name: 'Dílna a flotila' }).click(); await p.getByRole('button', { name: 'Vylepšit' }).first().click(); await snim('4dilna')
  await p.getByRole('button', { name: 'Zavřít' }).first().click()
  await p.evaluate(() => window.jdi('udalost')); await snim('5udalost')
  await p.waitForTimeout(100); await p.keyboard.press('1'); await snim('6po')
  await p.evaluate(() => window.jdi('porada')); await snim('7porada')
  await p.getByRole('button', { name: 'Změnit sestavu' }).click(); await snim('8sestava')
  await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Zavřít' }).first().click({ timeout: 2000 }).catch(() => {})
  await p.evaluate(() => window.jdi('hlaseni')); await snim('9hlaseni')
  await p.evaluate(() => window.jdi('konec')); await snim('10konec')
  await p.evaluate(() => { const t = document.querySelector('.pl-telo'); t.scrollTop = t.scrollHeight }); await snim('11skore')
  await c.close()
}
console.log(chyby.length ? [...new Set(chyby)].join('\n') : 'bez chyb')
await b.close()
