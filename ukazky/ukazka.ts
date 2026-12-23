/**
 * Samostatná ukázka bojové kamery: tytéž moduly jako ve hře, jen bez hry.
 * Slouží i k renderu snímků a videa: `window.__ukazka.renderuj(t)`.
 * Sestavení: npx vite build -c vite.ukazky.config.ts --outDir <složka>
 */
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { MODELY } from '../src/ui/bojkamera/pravidla'
import { titulek } from '../src/ui/bojkamera/popis'
import type { VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { DELKA, Zaber3D } from '../src/ui/bojkamera/scena'
import { setLang } from '../src/ui/i18n'
import ukazkovaSalva from './salva.json'

const $ = <E extends HTMLElement>(id: string): E => document.getElementById(id) as E
setLang('cs')
const salva = ukazkovaSalva as VysledekSalvy
const telefon = Math.min(innerWidth, innerHeight) < 430
const klid = matchMedia('(prefers-reduced-motion: reduce)').matches
const platno = $<HTMLCanvasElement>('platno')
const zaber = new Zaber3D(platno, { telefon, klid, zaklad: './' })
let ukaz = 'zaber'
let klin = true
let t = 0
let bezi = true
let ovladani: OrbitControls | null = null

function napis(): void {
  const x = titulek(salva)
  const [b, s, m] = ['b', 'span', 'small'].map(e => document.createElement(e))
  b.textContent = x.kdo
  s.textContent = t > 4.4 ? `${x.raket} · ${x.proslo}` : x.raket
  m.textContent = t > 4.4 ? x.obrana : ''
  $('titul').replaceChildren(...(ukaz === 'zaber' ? [b, s, m] : []))
}

function prepni(co: string): void {
  ukaz = co
  t = 0
  ovladani?.dispose()
  ovladani = null
  zaber.rucniKamera = co !== 'zaber'
  if (co === 'zaber') {
    zaber.nastav(salva, MODELY, '#0e2418')
    for (const l of zaber.lode.values()) l.klin.visible &&= klin
  } else {
    zaber.ukazLod(co, klin)
    zaber.kamera.fov = 34
    zaber.kamera.position.set(24, 9, 27).multiplyScalar(innerWidth < innerHeight ? 2.7 : 1)
    ovladani = new OrbitControls(zaber.kamera, platno)
    Object.assign(ovladani, { enableDamping: true, enablePan: false, minDistance: 18, maxDistance: 120, autoRotate: !klid, autoRotateSpeed: 0.5 })
    zaber.kamera.updateProjectionMatrix()
  }
  document.querySelectorAll<HTMLElement>('[data-ukaz]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.ukaz === co)))
  napis()
}

function velikost(): void { zaber.velikost(innerWidth, innerHeight) }

function renderuj(cas: number): void {
  t = cas
  ovladani?.update()
  zaber.renderuj(cas)
  napis()
}

let minule = performance.now()
function smycka(ted: number): void {
  if (!bezi) return
  const dt = Math.min(0.1, (ted - minule) / 1000)
  minule = ted
  // po dojetí zůstane stát poslední obraz, ať se dá v klidu prohlédnout
  renderuj(ukaz === 'zaber' ? Math.min(DELKA, t + dt) : t + dt)
  requestAnimationFrame(smycka)
}

await zaber.priprav(['bastion', 'burgos'])
velikost()
addEventListener('resize', velikost)
prepni('zaber')
$('znovu').onclick = () => prepni('zaber')
document.querySelectorAll<HTMLElement>('[data-ukaz]').forEach(b => { b.onclick = () => prepni(b.dataset.ukaz!) })
$('klin').onclick = e => {
  klin = !klin
  ;(e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(klin))
  for (const l of zaber.lode.values()) l.klin.visible = klin
}
Object.assign(window, {
  __ukazka: {
    zaber, T, DELKA, salva, renderuj, prepni,
    stuj: () => { bezi = false },
    nastav: (v: VysledekSalvy) => zaber.nastav(v, MODELY, '#0e2418'),
  },
})
if (!new URLSearchParams(location.search).has('stop')) requestAnimationFrame(smycka)
