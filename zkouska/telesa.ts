/** Zkušební stránka těles: ?kvalita=2. Kreslí se ručně: window.list([['mesic','titan'],…], {sloupcu, faze, dal, cas}) a window.scena(). */
import * as T from 'three'
import { Post } from '../src/scena/post'
import { vytvorSdilene } from '../src/scena/sdilene'
import { Nebe } from '../src/scena/system/nebe'
import { vytvorTeleso, type DruhVzhledu, type Kvalita, type Teleso3D } from '../src/scena/system/telesa'

const q = new URLSearchParams(location.search), kv = +(q.get('kvalita') ?? 2) as Kvalita, koren = document.getElementById('scena')!
const r = new T.WebGLRenderer({ antialias: kv === 0, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.setSize(innerWidth, innerHeight); koren.append(r.domElement)
const sd = { ...vytvorSdilene(), uSlunceBarva: { value: new T.Color() } }, post = new Post(r, sd); post.velikost(innerWidth, innerHeight, kv as any)
const popisky = document.createElement('div'); document.body.append(popisky)
function vykresli(sc: T.Scene, kam: T.PerspectiveCamera) { if (kv) post.vykresli(sc, kam, 1, 0); else r.render(sc, kam) }
interface Volby { sloupcu?: number; faze?: number; vyska?: number; dal?: number; cas?: number; popis?: boolean; velikost?: Record<string, number> }
let zive: Teleso3D[] = []
const zahod = () => { for (const t of zive) t.znicit(); zive = []; popisky.innerHTML = '' }
/** každé těleso zvlášť do svého políčka; faze = úhel slunce od kamery (°) */
async function list(co: [DruhVzhledu, string][], v: Volby = {}) {
  zahod()
  const sl = v.sloupcu ?? Math.ceil(Math.sqrt(co.length)), rd = Math.ceil(co.length / sl), W = innerWidth / sl, H = innerHeight / rd
  r.autoClear = true
  const platno = document.createElement('canvas'); platno.width = innerWidth; platno.height = innerHeight; const c2 = platno.getContext('2d')!
  r.setSize(W | 0, H | 0); post.velikost(W | 0, H | 0, kv as any); if (kv === 1) { post.optika.oko.set(0.9, 1.15); post.sila = 0.06 }
  const info: string[] = []
  for (const [i, [druh, id]] of co.entries()) {
    const sc = new T.Scene(), kam = new T.PerspectiveCamera(30, (W | 0) / (H | 0), 0.5, 20000), t0 = performance.now()
    const t = vytvorTeleso(r, druh, id, 10, kv); sc.add(t.objekt); zive.push(t)
    await t.hotovo
    const dal = (v.velikost?.[id] ?? (druh === 'slunce' ? (id === 'dvojhvezda' ? 70 : 62) : druh === 'saturn' ? 88 : druh === 'mlhovina' ? 1 : druh === 'pas' ? 50 : 46)) * (v.dal ?? 1)
    const el = (v.vyska ?? (druh === 'saturn' || druh === 'pas' || druh === 'prstenec' ? 18 : 0)) * Math.PI / 180
    kam.position.set(0, Math.sin(el) * dal, Math.cos(el) * dal); kam.lookAt(0, 0, 0); if (druh === 'mlhovina') { kam.fov = 75; kam.updateProjectionMatrix() } kam.updateMatrixWorld()
    const f = (v.faze ?? 35) * Math.PI / 180, sl_ = new T.Vector3(Math.sin(f) * 1000, 220, Math.cos(f) * 1000)
    const nebe = druh === 'mlhovina' ? new Nebe(r) : null
    if (nebe) { sc.add(nebe.skupina); await nebe.nahraj(kv); nebe.snimek(kam, 1) }
    t.snimek(v.cas ?? 8, sl_, kam); await new Promise((h) => setTimeout(h, 250)); t.snimek(0.016, sl_, kam); await new Promise((h) => setTimeout(h, 50))
    vykresli(sc, kam); vykresli(sc, kam)
    c2.drawImage(r.domElement, (i % sl) * W, Math.floor(i / sl) * H)
    c2.fillStyle = '#9fb4c8'; c2.font = '13px sans-serif'; if (v.popis !== false) c2.fillText(`${druh} ${id}`, (i % sl) * W + 6, Math.floor(i / sl) * H + 16)
    info.push(`${id}: ${r.info.render.calls} vol., ${r.info.render.triangles} troj., ${Math.round(performance.now() - t0)} ms`)
    nebe?.znicit()
  }
  r.setSize(innerWidth, innerHeight); post.velikost(innerWidth, innerHeight, kv as any)
  platno.style.cssText = 'position:fixed;left:0;top:0'; popisky.append(platno)
  return info
}
/** celý systém pohromadě: kontrola rozpočtu */
async function scena() {
  zahod()
  const sc = new T.Scene(), kam = new T.PerspectiveCamera(40, innerWidth / innerHeight, 5, 40000)
  const nebe = new Nebe(r); sc.add(nebe.skupina); await nebe.nahraj(kv)
  const dej = (d: DruhVzhledu, id: string, p: number, x: number, z: number, y = 0) => { const t = vytvorTeleso(r, d, id, p, kv); t.objekt.position.set(x, y, z); sc.add(t.objekt); zive.push(t); return t }
  dej('mlhovina', 'system', 1, 0, 0)
  const s = dej('slunce', 'dvojhvezda', 70, -620, -380)
  dej('saturn', 'saturn', 60, 130, -60); dej('pas', 'prstence', 150, 130, -60)
  dej('mesic', 'titan', 14, -80, 190); dej('mesic', 'enceladus', 8, 330, 90); dej('mesic', 'iapetus', 10, -330, 80); dej('mesic', 'phobos', 9, 40, 270)
  dej('oceansky', 'x1', 40, -300, -140); dej('lavovy', 'x2', 24, 420, -260); dej('plynny', 'x3', 55, 520, 210)
  dej('pas', 'pas-1', 110, -130, -20); dej('pas', 'pas-2', 130, 260, 300); dej('pas', 'pas-3', 90, -480, 250)
  await Promise.all(zive.map((t) => t.hotovo))
  kam.position.set(0, 620, 950); kam.lookAt(0, -40, 0); kam.updateMatrixWorld()
  nebe.snimek(kam, 1); for (const t of zive) t.snimek(8, s.objekt.position, kam)
  r.info.autoReset = false; vykresli(sc, kam); r.info.reset(); vykresli(sc, kam)
  const n = { volani: r.info.render.calls, troj: r.info.render.triangles }; r.info.autoReset = true
  return n
}
Object.assign(window, { list, scena, pripraveno: true })
