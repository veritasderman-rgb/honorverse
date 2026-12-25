/** Zkušební stránka planet: ?misto=zeme&kvalita=2 (jen obloha), nebo &hra=1&velikost=bitva (celá scéna). Kreslí se ručně: window.zaber(...). */
import * as T from 'three'
import type { Misto } from '../src/jadro/typy'
import { Obloha, TEMATA } from '../src/scena/svet/obloha'
import { MISTA_PLANET, sestav, ZADANI } from '../src/scena/svet/planeta'
import { Post } from '../src/scena/post'
import { vytvorSdilene } from '../src/scena/sdilene'

const q = new URLSearchParams(location.search), misto = (q.get('misto') ?? 'zeme') as Misto, kv = +(q.get('kvalita') ?? 2), koren = document.getElementById('scena')!
// ?uprav={"c":[48,-30]} přepíše zadání místa, ať se dá ladit bez přepisování
if (q.has('uprav')) { MISTA_PLANET[misto] = sestav({ ...ZADANI[misto], ...JSON.parse(q.get('uprav')!) }); Object.assign(TEMATA[misto], { slunce: MISTA_PLANET[misto].slunce, stred: MISTA_PLANET[misto].stred.clone().multiplyScalar(9000) }) }
const RAD = Math.PI / 180
async function jenObloha() {
  const r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.setSize(innerWidth, innerHeight); koren.append(r.domElement)
  const sc = new T.Scene(), kam = new T.PerspectiveCamera(45, innerWidth / innerHeight, 2, 24000), sd = { ...vytvorSdilene(), uSlunceBarva: { value: new T.Color() } }, o = new Obloha(r, sd, kv), post = new Post(r)
  sc.add(o.skupina); post.velikost(innerWidth, innerHeight, kv as any)
  await o.nastav(misto, kv)
  Object.assign(window, {
    o, kam, r, T,
    /** azimut pohledu (0 = −z, 90 = +x), výška pohledu, zorný úhel */
    zaber(az: number, vyska: number, fov = 45, cas = 0, poloha = [0, 0, 0]) {
      kam.fov = fov; kam.position.set(...(poloha as [number, number, number])); kam.updateProjectionMatrix()
      kam.lookAt(poloha[0] + Math.sin(az * RAD) * Math.cos(vyska * RAD), poloha[1] + Math.sin(vyska * RAD), poloha[2] - Math.cos(az * RAD) * Math.cos(vyska * RAD)); kam.updateMatrixWorld()
      for (let i = 0; i < 2; i++) { o.snimek(kam, cas, 1); post.vykresli(sc, kam, 1, 0) }
      return { odraz: o.odraz, vid: o.slunceVidet }
    },
  })
}
async function hra() {
  const { vytvorScenu } = await import('../src/scena'), { novaBitva, provedKolo, vychoziRozkaz } = await import('../src/jadro')
  const sc = vytvorScenu(koren) as any; sc.zkouska.zastav()
  const st = novaBitva({ velikost: (q.get('velikost') ?? 'bitva') as any, obtiznost: 'stredni', seed: +(q.get('seed') ?? 1), misto })
  await sc.zalozit(st); sc.ukazat(st); sc.kamera.prehled()
  const z = provedKolo(st, st.svazy.filter((s) => s.stav === 'boj' && s.prilet <= st.kolo).map((s) => vychoziRozkaz(st, s.id)))
  Object.assign(window, { sc, st, z, posun(s: number, kr = 1 / 30) { const n = Math.max(1, Math.round(s / kr)); for (let k = 0; k < n; k++) sc.zkouska.snimek(kr, k === n - 1) }, film() { void sc.prehrat(z, { rychlost: 1, film: true }) } })
}
;(q.has('hra') ? hra() : jenObloha()).then(() => { (window as any).pripraveno = true }, (e) => { console.error(e); document.title = 'chyba ' + e })
