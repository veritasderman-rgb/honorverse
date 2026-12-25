// flock /tmp/snimek.lock node zkouska/ui-tazeni.mjs [filtr]   (FALESNY=1 npx vite --config zkouska/ui-vite.config.ts)
import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/claude/nastroje/hra.mjs')('playwright')
const filtr = process.argv[2] ?? ''
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ROZMERY = { pc: [1440, 860, false], tab: [1024, 768, false], tel: [390, 844, true], lez: [844, 390, true], min: [360, 740, true] }
const SCENY = {
  menu: `skok('menu')`,
  menuu: `tazeni('menu')`,
  nove: `tazeni('menu'); await t(); klik('.m-tazeni button')`,
  rozh: `tazeni('rozhovor'); await t(); klik('.r-dal'); await t(); klik('.r-dal'); await t(900)`,
  vypr: `tazeni('rozhovor'); await t(1800)`,
  volby: `tazeni('volby'); await t(1800)`,
  mapa: `tazeni('mapa', 4)`,
  brif: `tazeni('brifink')`,
  dok: `tazeni('lodenice')`,
  vylep: `tazeni('lodenice'); await t(); klik('button.misto')`,
  zprava: `tazeni('zprava')`,
  prohra: `tazeni('prohra', 1)`,
  epilog: `tazeni('epilog'); await t(); for (let i=0;i<6;i++) { document.querySelector('.epilog').click(); await t(30) } await t(1600)`,
  mise: `tazeni('mise'); await t(); hra.akce.vybrat('h2'); hra.akce.kousek('h2', true)`,
  misep: `tazeni('mise'); await t(); hra.akce.napoveda(0)`,
  pevnost: `tazeni('pevnost'); await t(); if (!document.querySelector('.cile-telo')) klik('.cile-hlava')`,
  vysil: `tazeni('mise'); await t(); hra.akce.rychlost(1); void hra.akce.provest(); await t(2600)`,
  konec: `skok('konec','bitva')`,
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
    await p.waitForFunction(() => window.tazeni)
    await p.evaluate(`(async()=>{const t=(ms=60)=>new Promise(r=>setTimeout(r,ms)),klik=s=>document.querySelector(s).click();${kod}})()`)
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(350)
    const vady = await p.evaluate(() => {
      const out = [], W = innerWidth, H = innerHeight
      const vidim = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
      const posuvnik = e => { for (let x = e.parentElement; x && !x.matches('.vk'); x = x.parentElement) { const o = getComputedStyle(x); if (/(auto|scroll)/.test(o.overflowY + o.overflowX) && (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1)) return x } return null }
      for (const e of document.querySelectorAll('.vk button, .vk input')) {
        if (!vidim(e)) continue
        const q = e.getBoundingClientRect()
        if (q.width < 39.5 || q.height < 39.5) out.push(`malé ${e.className} ${e.textContent.slice(0, 14)} ${q.width | 0}×${q.height | 0}`)
        if (!posuvnik(e) && (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1)) out.push(`mimo ${e.className} ${e.textContent.slice(0, 14)} ${q.bottom | 0}`)
      }
      for (const e of document.querySelectorAll('.vk *')) {
        if (!vidim(e) || e.matches('.jen-ctecka, .trup, .trup *, .k-trup, .k-trup *, .k-moralka, .karta, .karty, .planeta, svg, svg *, i')) continue
        const o = getComputedStyle(e)
        if (e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !/(auto|scroll)/.test(o.overflowX)) out.push(`přetéká ${e.className || e.tagName} „${e.textContent.slice(0, 24)}“ ${e.scrollWidth}>${e.clientWidth}`)
      }
      for (const s of ['.obrazovka', '.cesta', '.r-pas', '.ob-telo', '.zaves']) {
        const e = document.querySelector('.vk ' + s)
        if (e && e.scrollHeight > e.clientHeight + 1) out.push(`posouvá ${s} ${e.scrollHeight}>${e.clientHeight}`)
      }
      return [...new Set(out)].slice(0, 10)
    })
    console.log(`${r}-${n}: ${vady.join(' | ')}`)
    await p.screenshot({ path: `/tmp/ui-${r}-${n}.png`, timeout: 60000 })
  }
  await c.close()
}
console.log(chyby.length ? [...new Set(chyby)].slice(0, 10).join('\n') : 'bez chyb')
await b.close()
