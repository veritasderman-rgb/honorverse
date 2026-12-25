/** Celý souboj dvou oken ve skutečné hře. Server: tools/souboj-vite.config.ts. flock /tmp/snimek.lock node zkouska/souboj-okna.mjs [nejvýš kol | vzdat] */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire('/home/claude/nastroje/hra.mjs')('playwright')
const JEN = process.argv[2] === 'vzdat', KOL = JEN ? 0 : +(process.argv[2] || 0) || 20, OD = Date.now(), T = 240000, WEB = 'http://localhost:5433/?kvalita=0'
mkdirSync('/tmp/souboj', { recursive: true })
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const chyby = [], ROZMERY = [['siroka', 2560, 1080], ['lezato', 844, 390], ['uzka', 360, 740]]
async function okno(jm, w, h, tel) {
  const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: tel, isMobile: tel, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage()
  p.on('pageerror', (e) => chyby.push(`${jm} ${e.message} ${(e.stack || '').split('\n')[1]}`))
  p.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|vercel|WebGL/.test(m.text())) chyby.push(`${jm} ${m.text().slice(0, 200)} ${m.location().url}`) })
  const faze = () => p.evaluate(() => { const s = window.hra.stav; return `${s.faze} kolo ${s.bitva?.kolo ?? '-'} ${s.dalka.rezim} ${s.dalka.souboj?.faze ?? ''} ${s.dalka.hlaska ?? ''}` })
  return {
    p, faze,
    ceka: (f) => p.waitForFunction((x) => window.hra?.stav.faze === x, f, { timeout: T, polling: 300 }),
    klik: (s) => p.locator(s).first().click({ timeout: T }),
    async snim(n) {
      await p.waitForTimeout(500)
      const vady = await p.evaluate(() => { const v = [], W = innerWidth, H = innerHeight; for (const e of document.querySelectorAll('.vk button, .vk input')) { const q = e.getBoundingClientRect(); if (!q.width) continue; if (q.width < 39.5 || q.height < 39.5) v.push(`malé ${e.textContent.slice(0, 16)} ${q.width | 0}×${q.height | 0}`); if (q.left < -1 || q.right > W + 1) v.push(`mimo ${e.textContent.slice(0, 16)}`); if (!e.closest('.karty,.r-svazy,.zaves,.karta,.ks') && (q.top < -1 || q.bottom > H + 1)) v.push(`svisle mimo ${e.textContent.slice(0, 16)}`) } return [...new Set(v)].slice(0, 6).join(' | ') })
      console.log(jm, n, await faze(), vady)
      await p.screenshot({ path: `/tmp/souboj/${jm}-${n}.png`, timeout: T })
    },
  }
}
try {
  const a = await okno('a', 1280, 720, false), b = await okno('b', 960, 600, false)
  await a.p.goto(WEB, { timeout: T }); await a.p.waitForFunction(() => window.hra, null, { timeout: T }); await a.p.waitForTimeout(3000)
  await a.snim('01menu')
  await a.klik('[data-hl="dalka"]'); await a.p.fill('.so-jmeno input', 'Josef'); await a.snim('02okno')
  await a.p.locator('.okno .volba', { hasText: 'Šarvátka' }).click(); await a.p.locator('.okno .volba', { hasText: '10 minut' }).click()
  await a.klik('.okno .zlate.velke'); await a.ceka('dalka'); await a.snim('03vyzva')
  for (const [n, w, h] of ROZMERY) { await a.p.setViewportSize({ width: w, height: h }); await a.snim(`03vyzva-${n}`) }
  await a.p.setViewportSize({ width: 1280, height: 720 })
  await a.klik('.so-karta .dvojice button'); const odkaz = await a.p.evaluate(() => navigator.clipboard.readText()); console.log('schránka', odkaz)
  const t = await okno('t', 390, 844, true); await t.p.goto(odkaz, { timeout: T }); await t.p.waitForSelector('.so-karta .tlum', { timeout: T }); await t.p.waitForTimeout(500)
  await t.p.screenshot({ path: '/tmp/souboj/t-telefon.png', timeout: T }); console.log('telefon', await t.p.evaluate(() => `${document.querySelector('.so-karta').innerText.replace(/\n+/g, ' / ')} hra: ${!!window.hra} plátno: ${!!document.querySelector('canvas')}`)); await t.p.close()
  await b.p.goto(odkaz + '&kvalita=0', { timeout: T }); await b.p.waitForSelector('.so-jmeno input', { timeout: T }); await b.p.fill('.so-jmeno input', 'Eva'); await b.snim('04pozvanka')
  await b.klik('.so-karta .zlate'); await b.ceka('rozestaveni'); await b.snim('05rozestaveni')
  await a.ceka('rozestaveni'); await a.snim('05rozestaveni')
  await a.p.setViewportSize({ width: 960, height: 600 }); await a.klik('.rozestaveni .zlate'); await a.ceka('dalka'); await a.klik('.so-vety button'); await a.p.locator('.so-vyber button').first().click(); await a.snim('06cekani')
  await a.p.setViewportSize({ width: 844, height: 390 }); await a.snim('06cekani-lezato'); await a.p.setViewportSize({ width: 960, height: 600 })
  await b.klik('.rozestaveni .zlate'); await b.ceka('planovani'); await b.klik('.cile-hlava'); await b.snim('07planovani')
  await a.ceka('planovani'); await a.klik('.cile-hlava'); await a.snim('07planovani')
  const obe = (f) => Promise.all([f(a), f(b)])
  for (let k = 1; k <= KOL && !(await a.faze()).startsWith('konec'); k++) {
    for (const x of [a, b]) {
      await x.p.evaluate(async () => { window.hra.akce.poradit(); for (let i = 0; i < 100 && (i < 2 || window.hra.stav.veleni.premysli); i++) await new Promise((f) => setTimeout(f, 200)) })
      await x.klik('.provest'); await x.p.waitForFunction(() => window.hra.stav.faze !== 'planovani', null, { timeout: T, polling: 200 })
      if (x === a && k === 1) await a.snim('k1-cekani')
    }
    for (const x of [b, a]) {
      await x.ceka('prehravani'); if (k === 3) { await x.p.waitForTimeout(6000); await x.snim(`k${k}-boj`) }
      await x.p.evaluate(() => window.hra.akce.preskocit())
      await x.p.waitForFunction(() => ['shrnuti', 'konec'].includes(window.hra.stav.faze), null, { timeout: T, polling: 200 })
      if (k < 4) await x.snim(`k${k}-po`)
      if (await x.p.evaluate(() => window.hra.stav.faze) === 'shrnuti') await x.klik('.shrnuti [data-dal]')
    }
    if (!(await a.faze()).startsWith('konec')) await obe((x) => x.ceka('planovani'))
    const pocty = (x) => x.p.evaluate(() => { const v = window.hra.stav.bitva.svazy, n = (k) => v.filter((q) => q.strana === k && q.urceny !== false).reduce((q, w) => q + w.lode.filter((l) => l > 0).length, 0); return `${n('hrac')} proti ${n('souper')} určeným` })
    console.log('po kole', k, 'a:', await pocty(a), 'b:', await pocty(b), Math.round((Date.now() - OD) / 1000) + ' s')
  }
  const konec = async (n) => {
    await b.klik('.so-vety button'); await b.p.locator('.so-vyber button', { hasText: 'Dobrá bitva' }).click(); await b.snim(n)
    await a.p.waitForSelector('.so-vety q', { timeout: T }); await a.snim(n)
  }
  if (!JEN) {
  await konec('11konec')
  await a.p.setViewportSize({ width: 844, height: 390 }); await a.snim('11konec-lezato'); await a.p.setViewportSize({ width: 960, height: 600 })
  await a.klik('.konec .zlate'); await a.ceka('dalka'); await b.p.waitForSelector('text=Přijmout odvetu', { timeout: T }); await b.klik('.konec .zlate'); await obe((x) => x.ceka('rozestaveni')); await a.snim('12odveta')
  // odveta: druhý zavře okno, vrátí se ze seznamu a vzdá to
  await a.klik('.rozestaveni .zlate'); await b.klik('.rozestaveni .zlate'); await obe((x) => x.ceka('planovani'))
  }
  await b.p.goto(WEB, { timeout: T }); await b.p.waitForFunction(() => window.hra, null, { timeout: T }); await b.p.waitForTimeout(2500); await b.snim('13menu')
  await b.klik('[data-hl="dalka"]'); await b.p.waitForTimeout(800); await b.snim('14seznam'); await b.klik('.so-hra.tah'); await b.ceka('planovani'); await b.snim('15navrat')
  await b.p.evaluate(() => window.hra.akce.vzdat()); let t0 = Date.now(); await b.ceka('konec'); console.log('b konec', Date.now() - t0, 'ms'); await a.ceka('konec'); console.log('a konec', Date.now() - t0, 'ms'); await b.snim('16vzdal'); await a.snim('16vzdal')
  console.log('HOTOVO')
} catch (e) { console.log('CHYBA', e.message.slice(0, 400)) }
console.log('chyby:', chyby.length ? chyby.slice(0, 10).join('\n') : 'žádné')
await br.close()
