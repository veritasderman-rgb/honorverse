/** Průchod Průlomem ve skutečné hře. Server: prulom-vite.config.ts. node zkouska/prulom-hra.mjs šířka výška [telefon] */
import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/claude/nastroje/hra.mjs')('playwright')
const [, , w = '1280', h = '720', tel = ''] = process.argv, jm = tel ? 'tel' : 'pc'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!tel, isMobile: !!tel })
const p = await c.newPage(), chyby = []
p.on('pageerror', (e) => chyby.push(e.message + ' ' + (e.stack || '').split('\n')[1]))
p.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|vercel|Failed to load/.test(m.text())) chyby.push(m.text().slice(0, 200)) })
const url = 'http://localhost:5423/?kvalita=0'
const stav = () => p.evaluate(() => { const s = window.hra.stav; return `${s.faze} ${s.plavba?.obrazovka ?? ''}` })
const T = 200000
async function snim(n) {
  await p.waitForTimeout(600)
  const male = await p.evaluate(() => [...document.querySelectorAll('.vk button')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.width < 40 || x.height < 40) }).map((e) => `${e.textContent}|${e.getAttribute('aria-label')} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 4).join('; '))
  console.log(n, await stav(), male ? 'malá: ' + male : '')
  await p.screenshot({ path: `/tmp/prulom/${jm}-${n}.png`, timeout: T })
}
const klik = (s) => p.locator(s).first().click({ timeout: T })
const ceka = (f, a) => p.waitForFunction(f, a, { timeout: T, polling: 500 })
/** projde případné události, dokud není mapa */
async function udalosti() {
  for (let i = 0; i < 6; i++) {
    await p.waitForTimeout(500)
    const o = await p.evaluate(() => window.hra.stav.plavba?.obrazovka)
    if (o !== 'udalost') return
    await snim('udalost' + i)
    await klik('.prulom .r-volba:not([aria-disabled="true"])'); await snim('udalost-po' + i)
    await klik('.prulom [data-dal]')
  }
}
const mapa = () => ceka(() => window.hra.stav.plavba?.ovladac?.stav.faze === 'plan' || window.hra.stav.plavba?.ovladac?.stav.faze === 'stret' || window.hra.stav.plavba?.obrazovka !== 'plavba')
try {
  await p.goto(url, { timeout: T }); await ceka(() => window.hra)
  await klik('[data-hl="prulom"]'); await snim('1vyber')
  await klik('.pl-karty .zlate'); await snim('2uvod')
  await klik('.prulom [data-dal]'); await snim('3cesta')
  await klik('.pl-karty.cesty button'); await udalosti(); await mapa(); await snim('4mapa')
  await klik('.sy-hodina'); await p.waitForTimeout(1500)
  if (await p.locator('.sy-prehravac button', { hasText: 'Přeskočit' }).count()) await klik('.sy-prehravac button:has-text("Přeskočit")')
  await mapa(); await snim('5hodina')
  // soupeř před nos (uložením a znovunačtením), ať se nemusí letět půl soustavy
  await p.evaluate(() => {
    const z = JSON.parse(localStorage.getItem('velkoadmiral-prulom-1')), m = z.v.stavSystemu
    const nas = m.uskupeni.find((u) => u.strana === 'hrac'), cizi = m.uskupeni.find((u) => u.strana === 'souper')
    cizi.poloha = [nas.poloha[0] + 0.3, nas.poloha[1], nas.poloha[2]]; cizi.rychlost = nas.rychlost
    m.miny = []; m.telesa.forEach((t) => delete t.udalost); m.stret = null; z.obrazovka = 'plavba'
    localStorage.setItem('velkoadmiral-prulom-1', JSON.stringify(z))
  })
  await p.reload({ timeout: T }); await ceka(() => window.hra)
  await klik('[data-hl="prulom"]'); await klik('.pl-pokracovat'); await udalosti(); await mapa()
  for (let i = 0; i < 4; i++) {
    if (await p.evaluate(() => window.hra.stav.plavba.ovladac?.stav.faze === 'stret')) break
    await klik('.sy-hodina'); await p.waitForTimeout(1500)
    if (await p.locator('.sy-prehravac button:has-text("Přeskočit")').count()) await klik('.sy-prehravac button:has-text("Přeskočit")').catch(() => {})
    await mapa(); await udalosti()
  }
  await snim('6stret')
  await klik('button.zlate:has-text("Na poradu")'); await ceka(() => window.hra.stav.plavba.obrazovka === 'porada'); await snim('7porada')
  await klik('.prulom [data-dal]'); await ceka(() => window.hra.stav.faze === 'planovani'); await snim('8bitva')
  for (let k = 0; k < 14; k++) {
    await p.evaluate(() => { void window.hra.akce.provest() })
    await ceka(() => window.hra.stav.faze !== 'planovani')
    await p.evaluate(() => window.hra.akce.preskocit())
    await ceka(() => window.hra.stav.faze === 'shrnuti')
    const konec = await p.evaluate(() => window.hra.stav.bitva.konec)
    console.log('kolo', k + 1, konec ? konec.vitez + ' ' + konec.duvod : '')
    if (konec) await snim('9shrnuti')
    await p.evaluate(() => window.hra.akce.dalsiKolo())
    if (konec) break
    await ceka(() => window.hra.stav.faze === 'planovani')
  }
  await ceka(() => window.hra.stav.plavba?.obrazovka === 'hlaseni'); await snim('10hlaseni')
  if (await p.locator('.pl-cluny button.zlate').count()) { await klik('.pl-cluny button.zlate'); await snim('11cluny') }
  await klik('.prulom [data-dal]'); await p.waitForTimeout(1000); await udalosti()
  if (await p.evaluate(() => window.hra.stav.faze === 'plavba')) await mapa()
  await snim('12zpet')
} catch (e) { console.log('CHYBA', e.message.slice(0, 600)); await snim('chyba').catch(() => {}) }
console.log(chyby.length ? [...new Set(chyby)].slice(0, 8).join('\n') : 'bez chyb'); await b.close()
