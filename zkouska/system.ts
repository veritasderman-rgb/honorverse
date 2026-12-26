/** Zkušební stránka mapy: ?sablona=saturn|jupiter|mars|zeme|gen:obr&seed=1&kvalita=1&hodin=0, ?prelet=mise. S &rucne=1 kreslí jen posun(). */
import { h, render } from 'preact'
import * as T from 'three'
import { LODI_VE_SVAZU } from '../src/jadro/data'
import type { Trida } from '../src/jadro/typy'
import { vytvorMapuSystemu } from '../src/scena/system'
import { PRIBEH } from '../src/pribeh'
import { vytvorSystem } from '../src/system'
import { vytvorTazeni } from '../src/tazeni'
import { PRELETY, zacniPrelet } from '../src/tazeni/plavba'
import '../src/ui/styl.css'
import '../src/ui/tazeni.css'
import { System, vytvorOvladacSystemu } from '../src/ui/system'
import { Bublina } from '../src/ui/zaklad'

const q = new URLSearchParams(location.search), kontejner = document.getElementById('scena')!, ui = document.getElementById('ui')!, kvalita = +(q.get('kvalita') ?? 1) as 0 | 1 | 2
const renderer = new T.WebGLRenderer({ antialias: kvalita === 0, stencil: false }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.info.autoReset = false
const platno = renderer.domElement; platno.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; kontejner.prepend(platno)
const mapa = vytvorMapuSystemu({ renderer, platno, kontejner, kvalita }), rizeni = vytvorSystem(), log: unknown[] = []
const velikost = () => { renderer.setPixelRatio(1); renderer.setSize(kontejner.clientWidth, kontejner.clientHeight, false); mapa.velikost() }
velikost(); addEventListener('resize', velikost)
const svazy: [string, Trida, boolean?][] = [['Hradba', 'bitevni', true], ['Vrata', 'krizniky'], ['Oštěp', 'krizniky'], ['Clona', 'fregaty'], ['Jestřábi', 'stihaci'], ['Sršni', 'torpedovci'], ['Archa', 'transporty']]
const flotila = svazy.map(([jmeno, trida, vlajkova], i) => ({ id: 'z' + i, jmeno, trida, lodi: LODI_VE_SVAZU[trida], maxLodi: LODI_VE_SVAZU[trida], velitel: null, zkusenost: 1 as const, praxe: 0, vylepseni: [], vlajkova: !!vlajkova }))
let s = rizeni.novy({ seed: +(q.get('seed') ?? 1), obtiznost: 'stredni', sablona: q.get('sablona') ?? 'saturn', flotila })
if (q.has('prelet')) s = zacniPrelet(vytvorTazeni(PRIBEH).nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 }), q.get('prelet') || Object.keys(PRELETY)[0]).plavba!.system!
for (let i = 0; i < +(q.get('hodin') ?? 0); i++) s = rizeni.hodina(s).po
const o = vytvorOvladacSystemu({ mapa, rizeni, uloz() {}, prehrano: (z) => log.push(z.udalosti), doBoje: (st) => log.push(rizeni.zadaniStretu(o.stav.system!, st)), menu() {} })
render(h('div', null, h(System, { o }), h(Bublina, { koren: ui })), ui)
let pred = performance.now(); const smycka = (t: number) => { if (q.has('rucne')) return; requestAnimationFrame(smycka); mapa.snimek(Math.min(0.2, (t - pred) / 1000)); pred = t }
requestAnimationFrame(smycka)
/** posun(): čas mapy o tolik vteřin dál, vykreslí se jen poslední snímek */
Object.assign(window, { o, mapa, rizeni, log, T, renderer, posun(sec: number, kr = 0.05) { const n = Math.max(1, Math.round(sec / kr)); for (let i = 0; i < n; i++) (mapa as any).zkouska.krok(kr, i === n - 1) } })
o.otevri(s).then(() => { (window as any).pripraveno = true })
