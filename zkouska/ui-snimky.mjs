// flock /tmp/snimek.lock node zkouska/ui-snimky.mjs [filtr]  (dev server na portu 5413)
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/nastroje/hra.mjs')
const { chromium } = require('playwright')
const filtr = process.argv[2] ?? ''
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ROZMERY = { pc: [1440, 860, false], tab: [1024, 768, false], tel: [390, 844, true], lez: [844, 390, true], min: [360, 740, true] }
const SCENY = {
  menu: `skok('menu')`,
  sestava: `skok('menu'); await t(); klik('.siroke')`,
  plan: `skok('planovani')`,
  vyber: `skok('planovani'); hra.akce.vybrat('h2'); hra.akce.zasah('h2','soustredit'); hra.akce.hladina('h2',1)`,
  arma: `skok('planovani','armagedon'); hra.akce.vybrat('h1')`,
  cil: `skok('planovani','armagedon'); hra.akce.vybrat('h3'); await t(); klik('.prik.cil')`,
  nabidka: `skok('planovani'); await t(); klik('.pruh .ikonove')`,
  pruvodce: `skok('planovani'); hra.akce.vybrat('h2'); hra.akce.napoveda(3)`,
  pruvodce0: `skok('planovani'); hra.akce.napoveda(0)`,
  prehr: `skok('prehravani'); hra.akce.rychlost(4); await t(2600)`,
  shrn: `skok('shrnuti','bitva')`,
  konec: `skok('konec','bitva')`,
  nahr: `skok('nahravani')`,
}
const chyby = []
for (const [r, [w, h, tel]] of Object.entries(ROZMERY)) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: tel, isMobile: tel })
  const p = await c.newPage()
  p.on('pageerror', e => chyby.push(r + ' ' + e.message))
  p.on('console', m => { if (m.type() === 'error') chyby.push(r + ' ' + m.text().slice(0, 200)) })
  for (const [n, kod] of Object.entries(SCENY)) {
    if (filtr && !new RegExp(filtr).test(`${r}-${n}`)) continue
    await p.goto('http://localhost:5413/zkouska/ui.html?bez=1')
    await p.waitForFunction(() => window.skok)
    await p.evaluate(`(async()=>{const t=(ms=60)=>new Promise(r=>setTimeout(r,ms)),klik=s=>document.querySelector(s).click();${kod}})()`)
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(250)
    // co přetéká, je malé na prst, nebo se překrývá
    const vady = await p.evaluate(() => {
      const out = [], W = innerWidth, H = innerHeight
      const vidim = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
      for (const e of document.querySelectorAll('.vk button, .vk input')) {
        if (!vidim(e)) continue
        const q = e.getBoundingClientRect()
        if (q.width < 39.5 || q.height < 39.5) out.push(`malé ${e.className} ${e.textContent.slice(0, 14)} ${q.width | 0}×${q.height | 0}`)
        if (!e.closest('.karty, .zaves, .nabidka') && (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1)) out.push(`mimo ${e.className} ${e.textContent.slice(0, 14)}`)
      }
      for (const e of document.querySelectorAll('.vk .karta *, .vk button, .vk .veta, .vk .pruh')) {
        if (!vidim(e) || e.matches('.k-trup, .k-trup *, .k-moralka, .karta')) continue
        if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`přetéká ${e.className || e.tagName} „${e.textContent.slice(0, 24)}“ ${e.scrollWidth}>${e.clientWidth}`)
      }
      for (const e of document.querySelectorAll('.vk .karta')) if (e.scrollHeight > e.clientHeight + 1) out.push(`karta vysoká ${e.scrollHeight}>${e.clientHeight}`)
      const l = document.querySelector('.vk .lista')
      if (l) out.push(`lišta ${l.offsetHeight}`)
      const k = document.querySelector('.vk .karty')
      if (k && k.scrollWidth > k.clientWidth + 1) out.push(`karty se posouvají ${k.scrollWidth}>${k.clientWidth}`)
      return [...new Set(out)].slice(0, 12)
    })
    console.log(`${r}-${n}: ${vady.join(' | ')}`)
    await p.screenshot({ path: `/tmp/ui-${r}-${n}.png`, timeout: 60000 })
  }
  await c.close()
}
console.log(chyby.length ? [...new Set(chyby)].slice(0, 10).join('\n') : 'bez chyb')
await b.close()
