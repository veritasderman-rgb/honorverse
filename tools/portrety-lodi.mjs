/**
 * Portréty lodí a stanic z GLB se skutečným materiálem hry, na průhledném pozadí.
 *   flock /tmp/snimek.lock nice node tools/portrety-lodi.mjs [jména…]   (bez jmen všechno, asi 5 minut)
 * Vyrobí do public/img/lode: <jméno>.webp (800×500), <jméno>-m.webp (320×200) a u lodí <jméno>-otocka.webp:
 * 24 snímků 320×200 v mřížce 6×4, první je stejný záběr jako portrét, další vždy o 15° dál.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright')
const KOREN = join(dirname(fileURLToPath(import.meta.url)), '..'), KAM = join(KOREN, 'public/img/lode')
const LODE = ['salupa', 'vichr', 'sokol', 'praporec', 'vladar', 'transport', 'vlajka-hrac', 'korzar', 'cadiz', 'sevilla', 'burgos', 'aragon', 'tanker', 'vlajka-souper']
const NASE = new Set(['salupa', 'vichr', 'sokol', 'praporec', 'vladar', 'transport', 'vlajka-hrac'])
const STANICE = ['stanice', 'majak', 'pevnost', 'stanice-tanky', 'stanice-obytna']

const stranka = /* ts */ `
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Davka, materialLodi, materialStinu } from '../src/scena/lode/material'
import { sjednot } from '../src/scena/lode/modely'
import { BARVA, sumovaTextura, vytvorSdilene } from '../src/scena/sdilene'
import { Stiny } from '../src/scena/svet/stiny'
const M = 100, SS = 2
const r = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); document.body.append(r.domElement)
r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.96; r.setClearColor(0, 0)
const sd = vytvorSdilene(), sum = sumovaTextura(), st = new Stiny(r, sd); st.nastav(2048)
// klíčové slunce zleva shora, studený odraz zdola zprava a protisvětlo zezadu, ať je silueta čitelná na tmavé
sd.uSlunce.value.set(-0.62, 0.62, 0.56).normalize(); sd.uSlunceBarva.value.setRGB(4.6, 4.25, 3.8)
sd.uNebe.value.multiplyScalar(1.5); sd.uPlanSmer.value.set(0.55, -0.6, 0.35).normalize(); sd.uPlanBarva.value.setRGB(0.07, 0.13, 0.24)
sd.uSv.value[0].set(150, 90, -190, 190); sd.uSvB.value[0].set(2.6, 3.4, 4.6)
const platno = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] as const }
/** zmenší vykreslený obraz a přidá mu zář z nejjasnějších míst (trysky, okna) */
function snimek(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number) {
  const [c, k] = platno(w, h); k.imageSmoothingQuality = 'high'; k.drawImage(r.domElement, 0, 0, w, h)
  const [z, q] = platno(w >> 1, h >> 1); q.drawImage(c, 0, 0, w >> 1, h >> 1)
  const d = q.getImageData(0, 0, z.width, z.height), p = d.data
  for (let i = 0; i < p.length; i += 4) { const m = Math.max(p[i], p[i + 1], p[i + 2]), n = Math.min(p[i], p[i + 1], p[i + 2]); p[i + 3] *= Math.min(1, Math.max(0, m - 205) / 40) * Math.min(1, (m - n) / 60) }
  q.putImageData(d, 0, 0)
  x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.drawImage(c, px, py)
  x.globalCompositeOperation = 'lighter'
  for (const [b, a] of [[w / 130, 0.55], [w / 42, 0.5]]) { x.filter = 'blur(' + b + 'px)'; x.globalAlpha = a; x.drawImage(z, px, py, w, h) }
  x.restore()
}
const nah = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const tex = async (u) => { const t = await new T.TextureLoader().loadAsync('/public/povrch/' + u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return { value: t } }
;(window as any).pripraveno = (async () => {
  const A = await tex('panel-a.jpg'), B = await tex('panel-b.jpg')
  ;(window as any).portret = async (z) => {
    const m = materialLodi(sd, BARVA[z.strana], sum, z.strana === 'souper' ? B : A, z.stanice ? { nadech: 0.25, okraj: 0.3, jas: 0.95, svetla: 0.22, detail: true, kvalita: 2 } : { detail: true, kvalita: 2, jas: 0.6 })
    const g = (await nah.loadAsync(z.url)).scene, sc = new T.Scene(), dav: Davka[] = [], ram = new T.Box3(); g.updateMatrixWorld(true); st.scena.clear()
    g.traverse((x) => { const q = x as T.Mesh; if (!q.isMesh || /vrak|trosk/.test(q.name)) return
      const geo = sjednot(q.geometry, q.matrixWorld); geo.computeBoundingBox(); ram.union(geo.boundingBox!)
      for (const [mat, cil] of [[m, sc], [materialStinu(), st.scena]] as const) { const d = new Davka(geo, mat, 1); cil.add(d.sit); dav.push(d) } })
    const stred = ram.getCenter(new T.Vector3()).multiplyScalar(-M), rozmer = ram.getSize(new T.Vector3())
    const kresli = (uhel, w, h) => {
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), uhel), p = stred.clone().applyQuaternion(q)
      for (const d of dav) { d.zacni(); const a = d.misto(); d.data.fill(0); d.data.set([p.x, p.y, p.z, M, q.x, q.y, q.z, q.w], a); d.data[a + 11] = 0.37; d.data[a + 12] = 1; d.data[a + 13] = z.stanice ? 0 : 0.12; d.data[a + 14] = z.stanice ? 13 : z.dl; d.data[a + 15] = 0.5; d.hotovo() }
      r.setPixelRatio(1); r.setSize(w * SS, h * SS)
      const k = new T.PerspectiveCamera(13, w / h, 1, 5000), vyska = z.stanice ? 0.32 : 0.27
      const sirka = z.stanice ? Math.max(rozmer.x, rozmer.z, rozmer.y * 1.75) * 1.14 : 1.12
      const vzd = (sirka * M / 2) / (Math.tan((6.5 * Math.PI) / 180) * (w / h)) + (z.stanice ? 0 : 10)
      k.position.set(0, Math.sin(vyska) * vzd, Math.cos(vyska) * vzd); k.lookAt(0, z.stanice ? 0 : -2.5, 0); k.updateMatrixWorld(true)
      st.zamer(new T.Vector3(), M * 0.72); st.vykresli(); r.setRenderTarget(null); r.setViewport(0, 0, w * SS, h * SS); r.clear(); r.render(sc, k)
    }
    // příď (−z) míří doprava a k nám: tři čtvrtiny zepředu
    const ZAKLAD = -Math.PI / 2 - (z.stanice ? -0.5 : 0.62), ven: Record<string, string> = {}
    { kresli(ZAKLAD, 800, 500); const [c, x] = platno(800, 500); snimek(x, 0, 0, 800, 500); let v = 0.88; do { ven[''] = c.toDataURL('image/webp', v); v -= 0.05 } while (ven[''].length * 0.75 > 62000 && v > 0.4)
      const [c2, x2] = platno(320, 200); x2.imageSmoothingQuality = 'high'; x2.drawImage(c, 0, 0, 320, 200); ven['-m'] = c2.toDataURL('image/webp', 0.84) }
    if (!z.stanice && !z.bezOtocky) { const [c, x] = platno(1920, 800); for (let i = 0; i < 24; i++) { kresli(ZAKLAD - (i * Math.PI) / 12, 320, 200); snimek(x, (i % 6) * 320, Math.floor(i / 6) * 200, 320, 200) }
      let q = 0.84; do { ven['-otocka'] = c.toDataURL('image/webp', q); q -= 0.06 } while (ven['-otocka'].length * 0.75 > 205000 && q > 0.4) }
    for (const d of dav) d.znicit(); m.dispose()
    return ven
  }
})()
`
const js = (await build({ stdin: { contents: stranka, resolveDir: join(KOREN, 'tools'), loader: 'ts' }, bundle: true, write: false, format: 'iife', define: { 'import.meta.env': '{}' }, logLevel: 'error' })).outputFiles[0].text
const srv = createServer((q, a) => { const c = decodeURIComponent(q.url.split('?')[0]); if (c === '/') return a.setHeader('content-type', 'text/html'), a.end('<!doctype html><body><script src=/js></script>'); if (c === '/js') return a.end(js); const f = join(KOREN, c); if (!f.startsWith(KOREN) || !existsSync(f)) return a.writeHead(404), a.end(); a.end(readFileSync(f)) }).listen(0)
const bez = process.argv.includes('--bez-otocky'), jen = process.argv.slice(2).filter(x => !x.startsWith('--'))
const DL = { salupa: 1.4, korzar: 1.4, vichr: 2, cadiz: 2, sokol: 2, sevilla: 2, praporec: 2.6, burgos: 2.6 }
mkdirSync(KAM, { recursive: true })
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const s = await b.newPage({ viewport: { width: 400, height: 300 } }); s.setDefaultTimeout(600000)
  s.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) console.log(m.text().slice(0, 600)) }); s.on('pageerror', e => console.log('CHYBA', e.message))
  await s.goto(`http://localhost:${srv.address().port}/`); await s.evaluate(() => window.pripraveno)
  for (const j of [...LODE, ...STANICE]) {
    if (jen.length && !jen.includes(j)) continue
    const t = Date.now(), stanice = STANICE.includes(j)
    const ven = await s.evaluate(z => window.portret(z), { url: `/public/modely/${j}-0.glb`, strana: stanice ? 'nikdo' : NASE.has(j) ? 'hrac' : 'souper', stanice, bezOtocky: bez, dl: DL[j] ?? 3 })
    for (const k in ven) { const d = Buffer.from(ven[k].split(',')[1], 'base64'); writeFileSync(join(KAM, `${j}${k}.webp`), d); process.stdout.write(`${j}${k} ${(d.length / 1024).toFixed(0)} kB  `) }
    console.log(`${((Date.now() - t) / 1000).toFixed(1)} s`)
  }
} finally { await b.close(); srv.close() }
