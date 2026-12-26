/**
 * Zkušební stránka oblohy v generovaných systémech. Bez &hra=1 jen obloha: await window.nebe('obr', 1), pak window.zaber(az, výška, fov, vteřiny).
 * S &hra=1&typ=obr&seed=1 celá bitva ze zadání střetu: window.posun(s), window.sc. &nebe={…} přepíše zadání, &bez=1 kreslí po staru podle místa.
 */
import * as T from 'three'
import { LODI_VE_SVAZU } from '../src/jadro/data'
import type { Misto, NebeBitvy, StavBitvy, Trida } from '../src/jadro/typy'
import { novaMise, provedKolo, vychoziRozkaz } from '../src/jadro'
import { Obloha } from '../src/scena/svet/obloha'
import { PECENE } from '../src/scena/svet/cizi'
import { smerSlunceZ } from '../src/scena/svet/planeta'
import { Post } from '../src/scena/post'
import { vytvorSdilene } from '../src/scena/sdilene'
import { vytvorTeleso, type DruhVzhledu } from '../src/scena/system/telesa'
import { vytvorSystem } from '../src/system'
import { popisStretu } from '../src/system/stret'

const q = new URLSearchParams(location.search), kv = +(q.get('kvalita') ?? 2) as 0 | 1 | 2, koren = document.getElementById('scena')!, RAD = Math.PI / 180
// ?pec=512: menší výřez, ať se na procesoru dočkáš
if (q.has('pec')) PECENE.strana = [0, 1, 2].map(() => +q.get('pec')!)
const SVAZY: [string, Trida, boolean?][] = [['Hradba', 'bitevni', true], ['Vrata', 'krizniky'], ['Clona', 'fregaty'], ['Jestřábi', 'stihaci'], ['Sršni', 'torpedovci']]
/** Bitva, jaká by vznikla `dal` světelných minut od hlavního tělesa. */
function bitva(typ: string, seed: number, dal = 3): StavBitvy {
  const R = vytvorSystem(), s = R.novy({ seed, obtiznost: 'stredni', sablona: `gen:${typ}`, flotila: SVAZY.map(([jmeno, trida, vlajkova], i) => ({ id: 'z' + i, jmeno, trida, lodi: LODI_VE_SVAZU[trida], maxLodi: LODI_VE_SVAZU[trida], velitel: null, zkusenost: 1 as const, praxe: 0, vylepseni: [], vlajkova: !!vlajkova })) }) as any
  const t = s.telesa.find((x: any) => x.druh === 'planeta') ?? s.telesa.find((x: any) => x.druh === 'mesic') ?? s.telesa.find((x: any) => x.druh === 'pas')
  const h = s.uskupeni.find((u: any) => u.strana === 'hrac'), c = s.uskupeni.find((u: any) => u.strana === 'souper'), p = [t.poloha[0] - t.polomer - dal, t.poloha[1] + 0.4, t.poloha[2] + 0.6] as [number, number, number]
  h.poloha = p; c.poloha = [p[0] + 0.4, p[1], p[2] - 0.4]; h.rychlost = [0, 0, -0.5]; c.rychlost = [0, 0, 0.3]
  return novaMise(R.zadaniStretu(s, popisStretu(s, h, c, p, 0)))
}
async function jenObloha() {
  const r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.setSize(innerWidth, innerHeight); koren.append(r.domElement)
  const sc = new T.Scene(), kam = new T.PerspectiveCamera(45, innerWidth / innerHeight, 2, 24000), sd = { ...vytvorSdilene(), uSlunceBarva: { value: new T.Color() } }, o = new Obloha(r, sd, kv), post = new Post(r, sd); sc.add(o.skupina); post.velikost(innerWidth, innerHeight, kv)
  let mapa: ReturnType<typeof vytvorTeleso> | null = null
  Object.assign(window, {
    o, kam, r, T, bitva,
    async nebe(typ: string, seed = 1, dal = 3, uprav: Partial<NebeBitvy> = {}) { const b = bitva(typ, seed, dal), n = b.nebe && { ...b.nebe, ...uprav }; const t0 = performance.now(); await o.nastav(b.misto, kv, undefined, n); return { n, ms: Math.round(performance.now() - t0) } },
    misto: (m: Misto) => o.nastav(m, kv),
    /** slunce o tolik stupňů nad okrajem planety */ slunce(nad: number) { o.nastavSlunce(smerSlunceZ(o.zadani, nad)); sd.uSlunce.value.copy(o.tema.slunce) },
    /** az vůči planetě (0 = přímo k ní) */
    zaber(az: number, vyska: number, fov = 45, cas = 3) {
      const a = (o.zadani.c[0] + az * Math.sign(o.zadani.c[0])) * RAD, v = vyska * RAD; kam.fov = fov; kam.position.set(0, 0, 0); kam.updateProjectionMatrix(); kam.lookAt(Math.sin(a) * Math.cos(v), Math.sin(v), -Math.cos(a) * Math.cos(v)); kam.updateMatrixWorld()
      for (let i = 0; i < 2; i++) { o.snimek(kam, cas, 1); post.vykresli(sc, kam, 1, 0) }
    },
    /** pohled k měsíci nebo k slunci, posunutý ke kraji planety */
    k(co: 'mesic' | 'slunce', fov = 60) { const c = o.tema.cizi!, d = (co === 'mesic' ? c.mesice[0].smer : o.tema.slunce).clone().lerp(o.planeta.sit ? o.tema.stred.clone().normalize() : o.tema.slunce, 0.28); kam.fov = fov; kam.position.set(0, 0, 0); kam.updateProjectionMatrix(); kam.lookAt(d); kam.updateMatrixWorld(); for (let i = 0; i < 2; i++) { o.snimek(kam, 3, 1); post.vykresli(sc, kam, 1, 0) } },
    /** totéž těleso, jak ho kreslí mapa systému */
    mapa(d: DruhVzhledu, id: string) {
      mapa?.znicit(); const s2 = new T.Scene(), k = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.5, 20000); mapa = vytvorTeleso(r, d, id, 10, kv); s2.add(mapa.objekt); k.position.set(0, 0, 46); k.updateMatrixWorld()
      mapa.snimek(1, new T.Vector3(600, 220, 800), k); for (let i = 0; i < 2; i++) post.vykresli(s2, k, 1, 0)
    },
    /** čas samotné planety na grafice (ms), po dokončení kreslení */
    cena(n = 3) {
      const gl = r.getContext(), px = new Uint8Array(4), c = new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType }), s3 = new T.Scene(), jen = o.planeta.sit, rodic = jen.parent!; s3.add(jen); r.setRenderTarget(c); r.render(s3, kam); gl.finish()
      const t0 = performance.now(); for (let i = 0; i < n; i++) r.render(s3, kam); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(4)); const ms = (performance.now() - t0) / n; r.setRenderTarget(null); rodic.add(jen); c.dispose(); void px; return Math.round(ms * 10) / 10
    },
  })
}
async function hra() {
  const { vytvorScenu } = await import('../src/scena'), sc = vytvorScenu(koren) as any; sc.zkouska.zastav()
  const st = bitva(q.get('typ') ?? 'obr', +(q.get('seed') ?? 1), +(q.get('dal') ?? 3)); if (q.has('nebe')) st.nebe = { ...st.nebe!, ...JSON.parse(q.get('nebe')!) }; if (q.has('bez')) delete st.nebe
  await sc.zalozit(st); sc.ukazat(st); sc.kamera.prehled()
  const z = provedKolo(st, st.svazy.filter((s) => s.stav === 'boj' && s.prilet <= st.kolo).map((s) => vychoziRozkaz(st, s.id)))
  Object.assign(window, {
    sc, st, z, posun(s: number, kr = 1 / 30) { const n = Math.max(1, Math.round(s / kr)); for (let k = 0; k < n; k++) sc.zkouska.snimek(kr, k === n - 1) }, film() { void sc.prehrat(z, { rychlost: 1, film: true }) },
    /** jaký díl obrazu planeta zakrývá */
    kryti() { const z = sc.zkouska, k = z.kamera, u = z.obloha.planeta.uniformy, o = u.uKam.value, zpl = u.uZpl.value; let n = 0, m = 0; for (let y = 0; y < 27; y++) for (let x = 0; x < 48; x++) { const d = new T.Vector3((x + 0.5) / 24 - 1, 1 - (y + 0.5) / 13.5, 0.5).unproject(k).sub(k.position).applyMatrix3(u.uOsy.value); d.y *= zpl; d.normalize(); const a = o.clone(); a.y *= zpl; const b = a.dot(d); n++; if (b < 0 && b * b - a.lengthSq() + 1 > 0) m++ } return Math.round((100 * m) / n) },
    async plan() { const m: any = await import('../src/souper'), { odhad } = await import('../src/jadro'), r = m.poradit(st, []), zam = m.zamery(st, m.naplanuj(st, 'souper')); sc.plan({ stav: st, vybrany: null, rozkazy: Object.fromEntries(r.map((x: any) => [x.svaz, x])), zamery: zam, odhady: odhad(st, r, zam), rezim: 'pohyb' }) },
  })
}
;(q.has('hra') ? hra() : jenObloha()).then(() => { (window as any).pripraveno = true }, (e) => { console.error(e); document.title = 'chyba ' + e })
