/** Obrazovky Průlomu bez 3D mapy. window.jdi('cesta' | 'udalost' | 'porada' | 'hlaseni' | 'konec' …) dovede výpravu na danou obrazovku. */
import { h, render } from 'preact'
import { vytvorPlavbu, type Obrazovka } from '../src/hra/plavba'
import type { StavBitvy } from '../src/jadro/typy'
import { vychody, vytvorSystem } from '../src/system'
import { stavCesty } from '../src/system/pruloma'
import type { StavSystemu } from '../src/system/typy'
import { volbyUdalosti } from '../src/system/udalosti'
import { udalostVypravy } from '../src/system/udalosti-lodi'
import type { VstupOvladace } from '../src/ui/system.ovladac'
import '../src/ui/styl.css'
import '../src/ui/tazeni.css'
import { Prulom } from '../src/ui/prulom'
import { Bublina } from '../src/ui/zaklad'

const R = vytvorSystem(), ui = document.getElementById('ui')!
let mapa: Omit<VstupOvladace, 'mapa'>, bitva: StavBitvy
const p = vytvorPlavbu({
  ukaz: (_f, s) => render(h('div', null, h(Prulom, { plavba: s, akce: p.akce }), h(Bublina, { koren: ui })), ui),
  zahraj: async (b) => { bitva = b }, vytvorOvladac: (v) => { mapa = v; return { otevri: async () => {}, zavri() {} } as never }, pozadi() {}, menu() {},
})
const m = (): StavSystemu => p.stav.v!.stavSystemu!
function hodina() {
  let s: StavSystemu = { ...m(), uskupeni: m().uskupeni.filter((u) => u.strana === 'hrac'), miny: [], lhuta: 999, telesa: m().telesa.map((t) => (t.druh === 'majak' ? { ...t, drzi: null } : t)) }
  if (s.uskupeni[0].rozkaz?.typ !== 'majak') s = R.rozkaz(s, s.uskupeni[0].id, { typ: 'majak', teleso: vychody(s)[0].id })
  mapa.uloz(s); mapa.prehrano(R.hodina(s))
}
function kestretu() {
  const s = m(), nas = s.uskupeni.find((u) => u.strana === 'hrac')!, cizi = s.uskupeni.find((u) => u.strana === 'souper')!
  mapa.uloz({ ...s, miny: [], telesa: s.telesa.map((t) => ({ ...t, udalost: undefined })), uskupeni: [nas, { ...cizi, poloha: [nas.poloha[0] + 0.2, nas.poloha[1], nas.poloha[2]], rychlost: nas.rychlost }] })
  for (let i = 0; i < 10 && !m().stret; i++) mapa.prehrano(R.hodina(m()))
  mapa.doBoje(m().stret!)
}
function dal() {
  const s = p.stav, o = s.obrazovka
  if (o === 'vyber') p.akce.nova('zadnivoj', 'stredni')
  else if (o === 'pribeh' || o === 'hlaseni') { if (s.hlaseni?.cluny && !s.hlaseni.cluny.volba) p.akce.cluny(true); p.akce.dal() }
  else if (o === 'cesta') p.akce.zvol(s.v!.nabidka[0].id)
  else if (o === 'plavba') hodina()
  else if (o === 'udalost') { if (s.udalost!.vysledek) p.akce.dal(); else p.akce.volba(volbyUdalosti(stavCesty(s.v!), udalostVypravy(s.v!, s.udalost!.id, s.udalost!.lod)!).find((v) => v.jde)!.id) }
}
function jdi(kam: Obrazovka) {
  if (kam === 'porada' || kam === 'hlaseni') {
    p.akce.vzdat() // po letu bez soupeře by nebylo s kým se střetnout
    while (p.stav.obrazovka !== 'plavba') dal()
    kestretu()
    if (kam === 'hlaseni') {
      p.akce.boj()
      p.poBitve({ ...bitva, kolo: 4, konec: { vitez: 'hrac', duvod: 'zniceni' } as never, svazy: bitva.svazy.map((x, i) => (x.strana === 'souper' ? { ...x, lode: x.lode.map(() => 0) } : i < 2 ? { ...x, lode: x.lode.map((l, j) => (j < 4 - i * 2 ? 0 : l)) } : x)) })
    }
  } else for (let i = 0; i < 1500 && p.stav.obrazovka !== kam; i++) dal()
  return p.stav.obrazovka
}
p.otevrit()
Object.assign(window, { jdi, dal, p })
