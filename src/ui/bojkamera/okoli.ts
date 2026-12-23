/**
 * Bojová kamera — co je v okolí lodí: asteroidy, vraky, miny, stanice a
 * staveniště. Všechno stojí za loděmi (z < 0 před zrcadlením), takže nic
 * nevleze mezi kameru a děj; hloubku dodává mlžný závoj scény.
 */
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Vzhled } from './materialy'
import { nahoda } from './materialy'
import type { DruhPole, Misto, Stavba } from './mista'
import { smerV, type Prostredi } from './prostredi'
import type { Kulisa } from './kulisy'
import type { Zar } from './pravidla'

/** jak model zvětšit, aby měl velikost, ve které byl postavený (ZMENSENI v lode_seznam.py) */
const ZPET: Partial<Record<Stavba['model'], number>> = { krizovatka: 1 / 0.33, zakladna: 1 / 0.68, lodenice: 1 / 0.85, tabor: 1 / 0.95 }
const NATER: Partial<Record<Stavba['model'], Vzhled>> = {
  krizovatka: { styl: 'avalon', nater: 0xc9d2d8 }, zakladna: { styl: 'imperium', nater: 0xd8c8b4 },
  lodenice: { styl: 'imperium', nater: 0xc2c4c4 }, tabor: { styl: 'imperium', nater: 0xc8c4bc },
}
/** kolik kusů pole kreslí telefon */
const NA_TELEFONU = 0.33

export interface Okoli {
  skupina: T.Group
  /** stanice a staveniště zvlášť: velká bitva si je natočí do obrazu */
  stavby?: T.Group
  /** pomalé otáčení balvanů a trosek; čistá funkce času */
  snimek: (t: number) => void
  zrus: () => void
}

/** co okolí potřebuje od jeviště */
export interface Zdroje {
  telefon: boolean
  zaklad: string
  kulisa: (jmeno: string, max: number, vzhled?: Vzhled, zar?: Zar) => Promise<Kulisa>
}

interface Kus { p: T.Vector3; osa: T.Vector3; faze: number; rychlost: number; k: number }

/** rozmístí kusy po obloze: víc jich je dál a stranou, u středu záběru jen malé */
function rozhod(pocet: number, seed: number, k: [number, number], dalky: [number, number]): Kus[] {
  const q = nahoda(seed)
  const ven: Kus[] = []
  for (let pokus = 0; ven.length < pocet && pokus < pocet * 12; pokus++) {
    const az = -100 + q() * 205
    const el = (q() - 0.45) * 44
    const dal = dalky[0] + (dalky[1] - dalky[0]) * q() ** 0.8
    const m = k[0] + (k[1] - k[0]) * q() ** 2.4 * Math.min(1, dal / 190)
    const p = smerV([az, el]).multiplyScalar(dal)
    // za loděmi musí zůstat volno: jejich siluetu nesmí nic rušit ani protínat
    if (p.z > -(46 + m * 1.4)) continue
    if (Math.abs(az + 8) < 40 && Math.abs(el) < 9 && m / dal > 0.018) continue
    ven.push({ p, k: m, faze: q() * 6.28, rychlost: (q() - 0.5) * 0.12, osa: new T.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize() })
  }
  return ven
}

async function asteroidy(z: Zdroje, pocet: number, barva: string, seed: number): Promise<Okoli> {
  const gltf = await new GLTFLoader().loadAsync(`${z.zaklad}models/asteroidy${z.telefon ? '-mala' : ''}.glb`)
  const tvary: T.Mesh[] = []
  gltf.scene.traverse(o => { if (o instanceof T.Mesh) tvary.push(o as T.Mesh) })
  const mat = tvary[0].material as T.MeshStandardMaterial
  // textura je šedohnědá; odstín místa ji přebarví, světlost zůstane
  mat.color.set(barva).multiplyScalar(3.1)
  mat.envMapIntensity = 0.35
  const kusy = rozhod(pocet, seed, [1.2, 24], [64, 480])
  const skupina = new T.Group()
  const meshe = tvary.map((t, i) => {
    const moje = kusy.filter((_, n) => n % tvary.length === i)
    const m = new T.InstancedMesh(t.geometry, mat, Math.max(1, moje.length))
    m.count = moje.length
    m.frustumCulled = false
    skupina.add(m)
    return { m, moje }
  })
  const matice = new T.Matrix4()
  const kv = new T.Quaternion()
  const mer = new T.Vector3()
  return {
    skupina,
    snimek: t => {
      for (const { m, moje } of meshe) {
        moje.forEach((x, i) => { m.setMatrixAt(i, matice.compose(x.p, kv.setFromAxisAngle(x.osa, x.faze + t * x.rychlost), mer.setScalar(x.k))) })
        m.instanceMatrix.needsUpdate = true
      }
    },
    zrus: () => {
      skupina.removeFromParent()
      for (const { m } of meshe) { m.geometry.dispose(); m.dispose() }
      mat.map?.dispose()
      mat.normalMap?.dispose()
      mat.dispose()
    },
  }
}

async function zKulis(z: Zdroje, druh: Exclude<DruhPole, 'asteroidy'>, pocet: number, seed: number): Promise<Okoli> {
  const vraky = druh === 'vraky'
  const kusy = vraky ? rozhod(pocet, seed, [0.9, 1.7], [95, 420]) : rozhod(pocet, seed, [1.7, 2.6], [62, 330])
  const modely = vraky ? ['vrak', 'vrak2'] : ['mina']
  const kulisy = await Promise.all(modely.map((m, i) => z.kulisa(m, pocet, { styl: i ? 'avalon' : 'imperium', nater: vraky ? 0xb4a89c : undefined }, 'imperium')))
  const skupina = new T.Group()
  const kv = new T.Quaternion()
  const dily = kulisy.map((kulisa, i) => {
    const moje = kusy.filter((_, n) => n % kulisy.length === i)
    kulisa.kolik(moje.length)
    skupina.add(kulisa.skupina)
    return { kulisa, moje }
  })
  // drobné trosky mezi vraky
  const trosky = vraky ? rozhod(pocet * 7, seed + 9, [0.25, 1.3], [60, 330]) : []
  const sut = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshStandardMaterial({ color: 0x4a4540, metalness: 0.6, roughness: 0.6, flatShading: true }), Math.max(1, trosky.length))
  sut.count = trosky.length
  sut.frustumCulled = false
  skupina.add(sut)
  const matice = new T.Matrix4()
  return {
    skupina,
    snimek: t => {
      for (const { kulisa, moje } of dily) {
        moje.forEach((x, i) => { kulisa.postav(i, x.p, kv.setFromAxisAngle(x.osa, x.faze + t * x.rychlost * (vraky ? 0.5 : 1)), x.k) })
        kulisa.hotovo()
      }
      trosky.forEach((x, i) => { sut.setMatrixAt(i, matice.compose(x.p, kv.setFromAxisAngle(x.osa, x.faze + t * x.rychlost * 5), new T.Vector3(x.k * 1.6, x.k * 0.35, x.k))) })
      sut.instanceMatrix.needsUpdate = true
    },
    zrus: () => {
      skupina.removeFromParent()
      for (const { kulisa } of dily) kulisa.zrus()
      sut.geometry.dispose()
      ;(sut.material as T.Material).dispose()
      sut.dispose()
    },
  }
}

async function stavba(z: Zdroje, s: Stavba, svet: Prostredi): Promise<Okoli> {
  const kulisa = await z.kulisa(s.model, 1, NATER[s.model], s.zar ?? 'civil')
  const k = s.meritko * (ZPET[s.model] ?? 1)
  const kv = new T.Quaternion().setFromEuler(new T.Euler((s.naklon ?? 0) * Math.PI / 180, (s.natoceni ?? 0) * Math.PI / 180, 0))
  let p = smerV(s.smer).multiplyScalar(s.dalka)
  if (s.naPovrchu) {
    // stojí na planetě: patří k obloze, ne k lodím
    const b = svet.naPlanete(s.smer)
    if (b) {
      p = b.p
      kv.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.n))
    }
  }
  kulisa.kolik(1)
  kulisa.postav(0, p, kv, k)
  kulisa.hotovo()
  return { skupina: kulisa.skupina, snimek: () => { /* stojí */ }, zrus: kulisa.zrus }
}

/** postaví okolí; co se nestáhne, prostě chybí */
export async function postavOkoli(m: Misto, z: Zdroje, svet: Prostredi): Promise<Okoli> {
  const skupina = new T.Group()
  const stavby = new T.Group()
  skupina.add(stavby)
  const kolik = (n: number): number => Math.max(3, Math.round(n * (z.telefon ? NA_TELEFONU : 1)))
  const prace: [Promise<Okoli>, T.Group][] = [
    ...(m.pole ?? []).map((p, i): [Promise<Okoli>, T.Group] => [p.druh === 'asteroidy'
      ? asteroidy(z, kolik(p.pocet), p.barva ?? '#7a7268', 40 + i) : zKulis(z, p.druh, kolik(p.pocet), 60 + i), skupina]),
    ...(m.stavby ?? []).map((s): [Promise<Okoli>, T.Group] => [stavba(z, s, svet), s.naPovrchu ? svet.obloha : stavby]),
  ]
  const casti: Okoli[] = []
  for (const [p, kam] of prace) {
    try {
      const c = await p
      kam.add(c.skupina)
      casti.push(c)
    } catch { /* bez kulisy se dá točit dál */ }
  }
  return {
    skupina, stavby,
    snimek: t => { for (const c of casti) c.snimek(t) },
    zrus: () => { skupina.removeFromParent(); for (const c of casti) c.zrus() },
  }
}
