/** Kontrolní list modelů se skutečným materiálem hry. Pouští tools/kontrola.mjs. */
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Davka, materialLodi, materialStinu } from '../src/scena/lode/material'
import { sjednot } from '../src/scena/lode/modely'
import { BARVA, sumovaTextura, vytvorSdilene } from '../src/scena/sdilene'
import { Stiny } from '../src/scena/svet/stiny'

interface Okno { url: string[]; okno: [number, number, number, number]; kam: number[]; cil?: number[]; vzd: number; fov?: number; strana?: 'hrac' | 'souper' | 'nikdo'; stanice?: boolean; jas?: number; bez?: string[]; dl?: number }
const w = window as unknown as { nakresli: (z: { w: number; h: number; slunce: number[]; nebe?: number; okna: Okno[] }) => Promise<string>; hotovo?: boolean }
const MERITKO = 100
w.nakresli = async (z) => {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(z.w, z.h); document.body.style.margin = '0'; document.body.append(r.domElement)
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = false; r.setClearColor(0x07090d); r.clear()
  const sd = vytvorSdilene(), sum = sumovaTextura(), st = new Stiny(r, sd); sd.uSlunce.value.set(...(z.slunce as [number, number, number])).normalize(); st.nastav(2048)
  if (z.nebe) sd.uNebe.value.multiplyScalar(z.nebe)
  const tex = async (u: string) => { const t = await new T.TextureLoader().loadAsync('/public/povrch/' + u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t }
  const plech = { a: { value: await tex('panel-a.jpg') as T.Texture }, b: { value: await tex('panel-b.jpg') as T.Texture } }
  const nah = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map<string, T.Object3D>()
  for (const o of z.okna) {
    const sc = new T.Scene(), s = o.strana ?? 'hrac', m = materialLodi(sd, BARVA[s], sum, s === 'souper' ? plech.b : plech.a, o.stanice ? { nadech: 0.25, okraj: 0.3, jas: o.jas ?? 0.95, svetla: 0.22, detail: true, kvalita: 2 } : { detail: true, kvalita: 2, jas: o.jas ?? 0.6 })
    st.scena.clear(); const dav: Davka[] = []
    for (const u of o.url) {
      let g = cache.get(u); if (!g) { g = (await nah.loadAsync(u)).scene; g.updateMatrixWorld(true); cache.set(u, g) }
      g.traverse((x) => { const q = x as T.Mesh; if (!q.isMesh || o.bez?.includes(q.name)) return
        const geo = sjednot(q.geometry, q.matrixWorld)
        for (const [mat, cil] of [[m, sc], [materialStinu(), st.scena]] as const) { const d = new Davka(geo, mat, 1); d.zacni(); const a = d.misto(); d.data.fill(0); d.data[a + 3] = MERITKO; d.data[a + 7] = 1; d.data[a + 11] = 0.37; d.data[a + 12] = 1; d.data[a + 13] = o.stanice ? 0 : 0.5; d.data[a + 14] = o.dl ?? (o.stanice ? 13 : 3); d.data[a + 15] = 1; d.hotovo(); cil.add(d.sit); dav.push(d) } })
    }
    const [x, y, ow, oh] = o.okno, k = new T.PerspectiveCamera(o.fov ?? 20, ow / oh, 0.5, 5000), c = new T.Vector3(...((o.cil ?? [0, 0, 0]) as [number, number, number])).multiplyScalar(MERITKO)
    k.position.copy(new T.Vector3(...(o.kam as [number, number, number])).normalize().multiplyScalar(o.vzd * MERITKO)).add(c); k.lookAt(c); k.updateMatrixWorld(true)
    st.zamer(new T.Vector3(), MERITKO * 0.62); r.setScissorTest(false); r.setViewport(0, 0, z.w, z.h); st.vykresli()
    r.setViewport(x, z.h - y - oh, ow, oh); r.setScissor(x, z.h - y - oh, ow, oh); r.setScissorTest(true); r.clear(); r.render(sc, k)
    for (const d of dav) d.znicit(); m.dispose()
  }
  w.hotovo = true
  return r.domElement.toDataURL('image/jpeg', 0.92)
}
