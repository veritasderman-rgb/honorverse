/**
 * Bojová kamera — tentýž model mnohokrát naráz (plošiny, flotila, asteroidy,
 * vraky). Každý díl modelu je jeden InstancedMesh, tedy jeden draw call.
 */
import * as T from 'three'
import { klinCas, VZHLED, type Sablona } from './lode'
import { materialyLodi, type Povrchy, type Vzhled } from './materialy'
import { noveUniformy } from './povrch'
import type { Zar } from './pravidla'

export interface Kulisa {
  skupina: T.Group
  /** úchyty šachet modelu (u plošiny ústí raket) */
  usti: T.Vector3[]
  obal: T.Box3
  /** kolik kusů se kreslí */
  kolik: (n: number) => void
  postav: (i: number, p: T.Vector3, kv: T.Quaternion, meritko: number) => void
  /** po poslední změně poloh */
  hotovo: () => void
  zrus: () => void
}

export function postavKulisu(s: Sablona, max: number, zar: Zar, povrchy: Povrchy, stin: boolean, vzhled?: Vzhled): Kulisa {
  const uniformy = noveUniformy(1, s.mez, klinCas)
  const mat = materialyLodi(vzhled ?? VZHLED[s.model] ?? { styl: 'imperium' }, zar, povrchy, uniformy)
  const skupina = new T.Group()
  const meshe = s.dily.map(d => {
    const m = new T.InstancedMesh(d.geometrie, mat[d.material], max)
    m.count = 0
    m.frustumCulled = false
    m.castShadow = stin && d.material === 'trup'
    m.receiveShadow = stin && d.material === 'trup'
    skupina.add(m)
    return m
  })
  const matice = new T.Matrix4()
  const mer = new T.Vector3()
  return {
    skupina, usti: s.uchyty['sachty-l'], obal: s.obal,
    kolik: n => { for (const m of meshe) m.count = Math.min(max, n) },
    postav: (i, p, kv, k) => {
      matice.compose(p, kv, mer.setScalar(k * s.mez))
      for (const m of meshe) m.setMatrixAt(i, matice)
    },
    hotovo: () => { for (const m of meshe) m.instanceMatrix.needsUpdate = true },
    zrus: () => {
      skupina.removeFromParent()
      for (const m of meshe) m.dispose()
      for (const m of new Set(meshe.map(x => x.material as T.Material))) m.dispose()
    },
  }
}
