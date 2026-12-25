/** Zkušební jeviště pro plánovací vrstvu: jednoduché lodě, skutečné jádro, záznam událostí do window.udalosti. */
import * as T from 'three'
import { novaBitva, odhad, vychoziRozkaz, domnenka, TRIDY, type Rozkaz, type StavBitvy, type Zamer, type Velikost } from '../src/jadro'
import { mistaFormace, polomerFormace } from '../src/scena/lode/formace'
import { vytvorPlan } from '../src/scena/plan'
import type { Jeviste, PlanZobrazeni, UdalostSceny } from '../src/scena/smlouva'

const q = new URLSearchParams(location.search)
const platno = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas: platno, antialias: true, preserveDrawingBuffer: true })
const scena = new T.Scene(); scena.background = new T.Color(0x050a14)
const kamera = new T.PerspectiveCamera(45, 1, 2, 20000)
scena.add(new T.HemisphereLight(0x9fc4ff, 0x101828, 1.4)); const sl = new T.DirectionalLight(0xffffff, 2); sl.position.set(-1, 1, 1); scena.add(sl)
const planeta = new T.Mesh(new T.SphereGeometry(2600, 48, 32), new T.MeshStandardMaterial({ color: 0x24506a, roughness: 1 })); planeta.position.set(1700, -3600, -4200); scena.add(planeta)
const stanice = new T.Mesh(new T.TorusGeometry(60, 9, 8, 40), new T.MeshStandardMaterial({ color: 0xc9b48a })); stanice.rotation.x = 1.2; scena.add(stanice)

const stav: StavBitvy = novaBitva({ velikost: (q.get('v') ?? 'bitva') as Velikost, obtiznost: 'stredni', seed: 5 })
if (q.has('boj')) for (const s of stav.svazy) { // rozehraná bitva: strany v dostřelu, díry ve formacích
  s.poloha = [s.poloha[0], s.poloha[1], s.poloha[2] * 0.42]; s.lode = s.lode.map((l, i) => (i % 5 === 3 ? 0 : l))
}
const geo = new T.ConeGeometry(0.22, 1, 4); geo.rotateX(-Math.PI / 2)
for (const s of stav.svazy) {
  const d = TRIDY[s.trida], m = mistaFormace(s.formace, s.lode.length, d.rozestup)
  const o = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: s.strana === 'hrac' ? 0x9fc6ee : 0xe08a72 }), s.lode.length)
  const g = new T.Group(); g.position.set(...s.poloha); g.lookAt(s.poloha[0] - s.celo[0], s.poloha[1], s.poloha[2] - s.celo[2])
  s.lode.forEach((l, i) => o.setMatrixAt(i, new T.Matrix4().makeScale(l > 0 ? d.delka : 0, l > 0 ? d.delka : 0, l > 0 ? d.delka : 0).setPosition(m[i * 3], m[i * 3 + 1], m[i * 3 + 2])))
  g.add(o); scena.add(g)
}
const snimky = new Set<(dt: number) => void>()
const jeviste: Jeviste = {
  scena, kamera, renderer, platno, kvalita: 2,
  kazdySnimek(f) { snimky.add(f); return () => { snimky.delete(f) } },
  svazVeScene(id) { const s = stav.svazy.find((x) => x.id === id); return s ? { poloha: new T.Vector3(...s.poloha), polomer: polomerFormace(s.formace, s.lode.length, TRIDY[s.trida].rozestup), viditelny: true } : null },
}
const velikost = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix() }
velikost(); addEventListener('resize', velikost)

const plan = vytvorPlan(jeviste)
const rozkazy: Record<string, Rozkaz> = {}
for (const s of stav.svazy) if (s.strana === 'hrac') rozkazy[s.id] = vychoziRozkaz(stav, s.id)
const zamery: Zamer[] = stav.svazy.filter((s) => s.strana === 'souper').map((s, i) => ({ svaz: s.id, znamy: i % 3 !== 2, rozkaz: i % 3 !== 2 ? domnenka(stav, s) : null }))
let vybrany: string | null = null, rezim: PlanZobrazeni['rezim'] = 'pohyb'
const udalosti: UdalostSceny[] = []
const p = (): PlanZobrazeni => ({ stav, vybrany, rozkazy: { ...rozkazy }, zamery, odhady: odhad(stav, Object.values(rozkazy), zamery), rezim })
let ceka = 0
const prekresli = () => { ceka ||= requestAnimationFrame(() => { ceka = 0; plan.ukazat(p()) }) }
plan.on((u) => {
  udalosti.push(u)
  if (u.typ === 'vybrat') { const s = stav.svazy.find((x) => x.id === u.svaz); vybrany = s?.strana === 'hrac' ? s.id : null; rezim = 'pohyb' }
  else if (u.typ === 'pohyb') { vybrany = u.svaz; rozkazy[u.svaz] = { ...rozkazy[u.svaz], kam: u.kam } }
  else if (u.typ === 'cil') { rozkazy[u.svaz] = { ...rozkazy[u.svaz], cil: u.cil }; rezim = 'pohyb' }
  else if (u.typ === 'kryt') { rozkazy[u.svaz] = { ...rozkazy[u.svaz], postoj: 'kryt', kryje: u.kryje }; rezim = 'pohyb' }
  if (u.typ !== 'najeti') prekresli()
})
plan.ukazat(p())
const lista = document.getElementById('l')!
const tlacitko = (t: string, f: () => void) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; lista.append(b) }
tlacitko('Přehled', () => plan.kamera.prehled()); tlacitko('Z boku', () => plan.kamera.zboku()); tlacitko('Shora', () => plan.kamera.shora()); tlacitko('Na svaz', () => vybrany && plan.kamera.naSvaz(vybrany))
tlacitko('Vyber cíl', () => { rezim = 'cil'; prekresli() }); tlacitko('Krýt', () => { rezim = 'kryt'; prekresli() })

/** Krokované hodiny: zkouška vykreslí jen snímky, které chce vidět. */
const krok = (dt: number, n = 1) => { for (let i = 0; i < n; i++) for (const f of [...snimky]) f(dt); renderer.render(scena, kamera) }
if (!q.has('stuj')) { let t0 = performance.now(); renderer.setAnimationLoop((t) => { const dt = Math.min(0.1, (t - t0) / 1000); t0 = t; krok(dt) }) }
const obraz = (v: [number, number, number]) => { const a = new T.Vector3(...v).project(kamera); return [(a.x + 1) / 2 * innerWidth, (1 - a.y) / 2 * innerHeight] }
Object.assign(window, { plan, stav, rozkazy, udalosti, krok, obraz, kamera, renderer, scena, nastav: (z: { vybrany?: string | null; rezim?: PlanZobrazeni['rezim'] }) => { if ('vybrany' in z) vybrany = z.vybrany!; if (z.rezim) rezim = z.rezim; plan.ukazat(p()) }, prekresli, kdo: () => vybrany })
