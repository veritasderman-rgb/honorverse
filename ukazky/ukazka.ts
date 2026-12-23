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
import type { Flotila } from '../src/ui/bojkamera/flotila'
import { titulekKandidata, type Titulek } from '../src/ui/bojkamera/popis'
import { BEZ_POSKOZENI, poskozeniZeStavu, type Poskozeni } from '../src/ui/bojkamera/poskozeni'
import { MISTA, SABLONY, VYCHOZI, type Misto } from '../src/ui/bojkamera/mista'
import { MODELY, zarStrany } from '../src/ui/bojkamera/pravidla'
import type { Kandidat } from '../src/ui/bojkamera/rozhodujici'
import type { LodVZaberu, Osud, VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { nahrajZvuk, Zaber3D, ZvukZaberu } from '../src/ui/bojkamera/scena'
import { zvukyZaberu } from '../src/ui/bojkamera/zvukPlan'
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
let popis: Titulek | null = null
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

const JMENA_MIST: Record<string, string> = {
  vychozi: 'Volná bitva', mission00: 'Akademie', mission01: 'Mise 1 Strážná brána', mission02: 'Mise 2 Pomezí', mission03: 'Mise 3 Q-loď',
  mission04: 'Mise 4 Cádiz potichu', mission05: 'Mise 5 Stanice Zeta', mission06: 'Mise 6 Tharsis', mission07: 'Mise 7 Zlatá flotila',
  mission08: 'Mise 8 Kaledonie', mission09: 'Mise 9 Křižovatka', mission10: 'Mise 10 Cádiz', mission11: 'Mise 11 Avalon Prime',
  side01: 'Tísňové volání', side02: 'Pirátský sklad', side03: 'Předsunutá hlídka', poleVraku: 'Pole vraků', lodenice: 'Loděnice',
  taborNaMesici: 'Tábor na měsíci', hlavniSvet: 'Dorada', minovePole: 'Minové pole', asteroidy: 'Asteroidy',
}
const mista: Record<string, Misto> = { vychozi: VYCHOZI, ...MISTA, ...SABLONY }
let misto = parametry.get('misto') ?? 'vychozi'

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

function plosiny(): VysledekSalvy {
  const s = salva()
  const osudy: Osud[] = Array.from({ length: 24 }, (_, i) => (['cm', 'pdlc', 'cm', 'zasah', 'cm', 'mimo', 'pdlc', 'svedena'] as const)[i % 8])
  return { ...s, raket: 24, osudy, plosiny: true }
}

const VLAJKOVE = ['dn-vladar', 'bc-praporec', 'ca-bastion', 'ca-bastion', 'cl-sokol', 'cl-sokol', 'dd-vichr', 'dn-vladar', 'bc-praporec', 'cl-sokol', 'ca-bastion', 'dd-vichr']
const CIZI = ['dn-ural', 'ca-burgos', 'ca-burgos', 'cl-sevilla', 'cl-sevilla', 'dd-cadiz', 'dn-ural', 'ca-burgos', 'cl-sevilla', 'dd-cadiz', 'dd-cadiz', 'bc-aragon']
function flotila(): Flotila {
  const f = (tridy: string[], s: Side, od: number): LodVZaberu[] => tridy.map((tr, i) => portret(od + i, tr, s, jmenoTridy(tr), BEZ_POSKOZENI))
  return { nase: f(VLAJKOVE, 'player', 1), jejich: f(CIZI, 'enemy', 50), raket: 78 }
}

function kandidat(co: string): Kandidat {
  if (co === 'salva') return { typ: 'salva', salva: salva() }
  if (co === 'plosiny') return { typ: 'salva', salva: plosiny() }
  if (co === 'flotila') return { typ: 'flotila', flotila: flotila() }
  if (co === 'energie') {
    const { strelec, cil, cilPred } = salva()
    const c = { ...cil, poskozeni: stav(Math.max(0.5, skoda), cil.trida) }
    return { typ: 'energie', energie: { strelec, cil: c, smer: 0, dalka: 240_000, bok: 'pravobok', zbrani: SHIP_CLASSES[strelec.trida].energyMountsPerBroadside, znicen: false, cilPred: cilPred ?? stav(Math.max(0.15, skoda), cil.trida) } }
  }
  if (co === 'skok') {
    const druha = trida === 'cl-sokol' ? null : portret(9, 'cl-sokol', 'player', 'ANS Aurora', stav(0.2, 'cl-sokol'))
    return { typ: 'skok', skok: { lod: portret(1, trida, strana(), jmenoTridy(trida), stav(skoda)), doprovod: strana() === 'player' ? druha : null } }
  }
  return { typ: 'udalost', udalost: udalost(co as DruhUdalosti) }
}

let zvuk: ZvukZaberu | null = null
let zvukova: AudioContext | null = null
let sum: AudioBuffer | null = null
/** zvuk jen po kliknutí (jinak ho prohlížeč nepustí) a jen když ho člověk zapne */
function ozvuc(k: Kandidat): void {
  zvuk?.konec()
  zvuk = null
  if (!$('zvuk').matches('[aria-pressed=true]')) return
  zvukova ??= new AudioContext()
  void zvukova.resume()
  if (!sum) {
    sum = zvukova.createBuffer(1, zvukova.sampleRate, zvukova.sampleRate)
    const d = sum.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  zvuk = new ZvukZaberu(zvukova, zvukova.destination, sum, zvukyZaberu(k, zaber.stropLodi))
}

function ukazKandidata(k: Kandidat): void {
  zaber.nastavKandidata(k)
  popis = titulekKandidata(k)
  vysledekOd = k.typ === 'flotila' ? 0.9 : k.typ === 'salva' ? zaber.delka - 1.4 : k.typ === 'skok' ? 4.4 : k.typ === 'energie' ? 3.8 : 2.4
  if (bezi) ozvuc(k)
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
  if (co === 'flotila') await zaber.pripravFlotilu([...VLAJKOVE, ...CIZI].map(x => MODELY[x]))
  await zaber.priprav([MODELY[trida], cizi, ...(co === 'skok' ? ['sokol'] : trida === 'ca-bastion' ? ['burgos'] : [])])
  if (co === 'plosiny') await zaber.pripravPlosiny()
  await zaber.pripravMisto(mista[misto] ?? VYCHOZI)
  if (ukaz !== co) return
  ovladani?.dispose()
  ovladani = null
  zaber.rucniKamera = co === 'lod'
  popis = null
  if (co === 'lod') {
    kamera()
    const k = zaber.ukazLod(MODELY[trida], zarStrany(strana()), stav(skoda), 7).meritko * Math.max(1, 1.3 * innerHeight / innerWidth)
    kamera()
    zaber.kamera.fov = 34
    zaber.kamera.position.set(24, 9, -29).multiplyScalar(k * 1.08)
    ovladani = new OrbitControls(zaber.kamera, platno)
    Object.assign(ovladani, { enableDamping: true, enablePan: false, minDistance: 16 * k, maxDistance: 110 * k, autoRotate: !klid, autoRotateSpeed: 0.6 })
    zaber.kamera.updateProjectionMatrix()
  } else ukazKandidata(kandidat(co))
  document.querySelectorAll<HTMLElement>('[data-ukaz]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ukaz === co)))
  napis()
}

function velikost(): void { zaber.velikost(innerWidth, innerHeight) }

function renderuj(cas: number): void {
  t = cas
  ovladani?.update()
  if (bezi) zvuk?.krok(cas)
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
const vyberMista = $<HTMLSelectElement>('misto')
for (const id of Object.keys(mista)) vyberMista.add(new Option(JMENA_MIST[id] ?? id, id, false, id === misto))
vyberMista.onchange = () => { misto = vyberMista.value; void prepni(ukaz) }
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
$('zvuk').onclick = e => {
  const b = e.currentTarget as HTMLElement
  b.setAttribute('aria-pressed', String(!b.matches('[aria-pressed=true]')))
  if (ukaz !== 'lod') void prepni(ukaz)
  else zvuk?.konec()
}
addEventListener('resize', velikost)

ukazSkodu()
await prepni('lod')
velikost()
Object.assign(window, {
  __ukazka: {
    zaber, T, MODELY, renderuj, prepni, kandidat, ukazKandidata,
    /** zvuk záběru jako dva kanály vzorků po 48 kHz */
    zvukove: async (k: Kandidat, delka: number) => {
      const b = await nahrajZvuk(zvukyZaberu(k), delka)
      return [b.getChannelData(0), b.getChannelData(1)]
    },
    stav, stranaTridy, zarStrany,
    MISTA_ID: Object.keys(mista), misto: (id: string) => { misto = id },
    stuj: () => { bezi = false },
    vyber: async (id: string, s: number, k: boolean) => { trida = id; skoda = s; klin = k; await prepni('lod') },
  },
})
if (!parametry.has('stop')) requestAnimationFrame(smycka)
