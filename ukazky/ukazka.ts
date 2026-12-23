/**
 * Samostatná ukázka 3D lodí a bojové kamery: tytéž moduly jako ve hře, jen bez hry.
 * Slouží i k renderu snímků a videa: `window.__ukazka.renderuj(t)`.
 * Sestavení: npx vite build -c vite.ukazky.config.ts --outDir <složka>
 */
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SHIP_CLASSES } from '../src/data/defs'
import type { Side, Subsystems } from '../src/sim/types'
import { stranaTridy } from '../src/ui/bojkamera/lodMise'
import { titulek, titulekUdalosti } from '../src/ui/bojkamera/popis'
import { BEZ_POSKOZENI, poskozeniZeStavu, type Poskozeni } from '../src/ui/bojkamera/poskozeni'
import { MODELY, zarStrany } from '../src/ui/bojkamera/pravidla'
import type { LodVZaberu, VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { DELKA, Zaber3D } from '../src/ui/bojkamera/scena'
import type { DruhUdalosti, UdalostLodi } from '../src/ui/bojkamera/udalosti'
import { setLang } from '../src/ui/i18n'
import ukazkovaSalva from './salva.json'

const $ = <E extends HTMLElement>(id: string): E => document.getElementById(id) as E
setLang('cs')
const parametry = new URLSearchParams(location.search)
const telefon = parametry.has('mala') || Math.min(innerWidth, innerHeight) < 430
const klid = matchMedia('(prefers-reduced-motion: reduce)').matches
const platno = $<HTMLCanvasElement>('platno')
const zaber = new Zaber3D(platno, { telefon, klid, zaklad: parametry.get('zaklad') ?? './' })
let ukaz = 'lod'
let trida = parametry.get('lod') ?? 'ca-bastion'
let skoda = Number(parametry.get('skoda') ?? 0)
let klin = false
let t = 0
let bezi = true
let ovladani: OrbitControls | null = null
let popis: { kdo: string; raket: string; proslo: string; obrana: string } | null = null
let vysledekOd = 0

const strana = (): Side => stranaTridy(trida)

/** posuvník 0–1 → věrohodný bojový stav: levobok to schytává dřív a víc */
function stav(x: number, id = trida): Poskozeni {
  const kles = (od: number, kolik: number): number => 1 - Math.min(1, Math.max(0, x - od) / (1 - od)) * kolik
  const subsystems: Subsystems = {
    impellerFwd: kles(0.35, 0.95), impellerAft: kles(0.15, 0.9), sidewallPort: kles(0, 1), sidewallStbd: kles(0.4, 0.8),
    tubesPort: kles(0.05, 1), tubesStbd: kles(0.45, 0.8), energyPort: kles(0.2, 1), energyStbd: kles(0.5, 0.8),
    pdlc: kles(0.2, 0.8), cm: kles(0.2, 0.8), sensors: kles(0.3, 0.8), ecm: kles(0.3, 0.8),
  }
  return poskozeniZeStavu({ classId: id, subsystems, hull: SHIP_CLASSES[id].hullPoints * (1 - 0.93 * x) })
}

const portret = (id: number, tr: string, s: Side, jmeno: string, p: Poskozeni): LodVZaberu =>
  ({ id, trida: tr, jmeno, strana: s, kurz: s === 'player' ? 0.35 : 2.2, klin: true, odval: null, poskozeni: p })

const jmenoTridy = (id: string): string => SHIP_CLASSES[id].name

function salva(): VysledekSalvy {
  const s = structuredClone(ukazkovaSalva) as VysledekSalvy
  if (trida === 'ca-bastion') return s
  // vybraná loď je cíl; střílí na ni Bastion, na avalonskou Burgos
  const nase = strana() === 'player'
  if (nase) Object.assign(s.strelec, { trida: 'ca-burgos', strana: 'enemy', jmeno: 'IDS Vega' })
  Object.assign(s.cil, { trida, strana: nase ? 'player' : strana(), jmeno: jmenoTridy(trida), poskozeni: stav(Math.max(0.35, skoda)) })
  return { ...s, cilPred: stav(skoda) }
}

function udalost(druh: DruhUdalosti): UdalostLodi {
  const nase = strana() === 'player'
  const kdo = nase ? 'ca-burgos' : 'ca-bastion'
  const lod = portret(2, trida, strana(), jmenoTridy(trida), stav(druh === 'zniceni' ? 1 : druh === 'kapitulace' ? Math.max(0.7, skoda) : Math.max(0.5, skoda + 0.2)))
  return {
    druh, lod, kdo: portret(1, kdo, nase ? 'enemy' : 'player', jmenoTridy(kdo), BEZ_POSKOZENI),
    smer: lod.kurz - 1.5, raket: 8, zasahu: 3, pred: stav(druh === 'zniceni' ? Math.max(0.55, skoda) : skoda),
  }
}

function napis(): void {
  if (!popis) { $('titul').replaceChildren(); return }
  const [b, s, m] = ['b', 'span', 'small'].map(e => document.createElement(e))
  const hotovo = t >= vysledekOd
  b.textContent = popis.kdo
  s.textContent = hotovo ? `${popis.raket} · ${popis.proslo}` : popis.raket
  m.textContent = hotovo ? popis.obrana : ''
  $('titul').replaceChildren(b, s, m)
}

function kamera(): void {
  const l = zaber.ukazLod(MODELY[trida], zarStrany(strana()), stav(skoda), 7, null, -1)
  l.klin.visible &&= klin
}

async function prepni(co: string): Promise<void> {
  ukaz = co
  t = 0
  const cizi = strana() === 'player' ? 'burgos' : 'bastion'
  await zaber.priprav([MODELY[trida], ...(co === 'salva' ? [cizi, trida === 'ca-bastion' ? 'burgos' : cizi] : [])])
  if (ukaz !== co) return
  ovladani?.dispose()
  ovladani = null
  zaber.rucniKamera = co === 'lod'
  popis = null
  if (co === 'salva') { const s = salva(); zaber.nastav(s, '#0e2418'); popis = titulek(s); vysledekOd = 4.4 }
  else if (co === 'lod') {
    kamera()
    const k = zaber.ukazLod(MODELY[trida], zarStrany(strana()), stav(skoda), 7).meritko * Math.max(1, 1.3 * innerHeight / innerWidth)
    kamera()
    zaber.kamera.fov = 34
    zaber.kamera.position.set(24, 9, -29).multiplyScalar(k * 1.08)
    ovladani = new OrbitControls(zaber.kamera, platno)
    Object.assign(ovladani, { enableDamping: true, enablePan: false, minDistance: 16 * k, maxDistance: 110 * k, autoRotate: !klid, autoRotateSpeed: 0.6 })
    zaber.kamera.updateProjectionMatrix()
  } else { const u = udalost(co as DruhUdalosti); zaber.nastavUdalost(u, '#0e2418'); popis = titulekUdalosti(u); vysledekOd = 2.4 }
  document.querySelectorAll<HTMLElement>('[data-ukaz]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ukaz === co)))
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
  renderuj(ukaz === 'lod' ? t + dt : Math.min(zaber.delka, t + dt))
  requestAnimationFrame(smycka)
}

const vyber = $<HTMLSelectElement>('lod')
for (const id of Object.keys(MODELY)) vyber.add(new Option(`${jmenoTridy(id)} · ${SHIP_CLASSES[id].hullCode}`, id, false, id === trida))
vyber.onchange = () => { trida = vyber.value; void prepni('lod') }
const posuvnik = $<HTMLInputElement>('skoda')
function ukazSkodu(): void { posuvnik.value = String(Math.round(skoda * 100)); $('skoda-text').textContent = `${posuvnik.value} %` }
posuvnik.oninput = () => {
  skoda = Number(posuvnik.value) / 100
  ukazSkodu()
  if (ukaz === 'lod') kamera()
  else void prepni('lod')
}
$('klin').onclick = e => {
  klin = !klin
  ;(e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(klin))
  if (ukaz === 'lod') kamera()
}
document.querySelectorAll<HTMLElement>('[data-ukaz]').forEach(b => { b.onclick = () => void prepni(b.dataset.ukaz!) })
addEventListener('resize', velikost)

ukazSkodu()
await prepni('lod')
velikost()
Object.assign(window, {
  __ukazka: {
    zaber, T, DELKA, MODELY, renderuj, prepni, stav, stranaTridy, zarStrany,
    stuj: () => { bezi = false },
    vyber: async (id: string, s: number, k: boolean) => { trida = id; skoda = s; klin = k; await prepni('lod') },
    nastav: (v: VysledekSalvy) => zaber.nastav(v, '#0e2418'),
  },
})
if (!parametry.has('stop')) requestAnimationFrame(smycka)
