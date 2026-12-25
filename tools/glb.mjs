/** Zápis herního glb: kvantované POSITION/NORMAL/COLOR_0, jeden materiál, uzel na každý díl. */
import { NodeIO, Document } from '@gltf-transform/core'
import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { statSync } from 'node:fs'
import { join } from 'node:path'

/** @param dily pole [jméno uzlu, { P, N, C, I }]; polohy musí být v rozsahu −1…1 */
export async function zapisGlb(slozka, jmeno, dily) {
  const doc = new Document(), buf = doc.createBuffer()
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  const acc = (typ, pole, norm) => doc.createAccessor().setType(typ).setArray(pole).setNormalized(norm).setBuffer(buf)
  const orez = x => Math.max(-1, Math.min(1, x))
  const mat = doc.createMaterial('lod').setRoughnessFactor(0.7).setMetallicFactor(0.25)
  const scena = doc.createScene()
  let troj = 0
  for (const [dil, g] of dily) {
    const n = g.P.length / 3
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', acc('VEC3', Int16Array.from(g.P, x => Math.round(orez(x) * 32767)), true))
      .setAttribute('NORMAL', acc('VEC3', Int8Array.from(g.N, x => Math.round(orez(x) * 127)), true))
      .setAttribute('COLOR_0', acc('VEC4', Uint8Array.from(g.C, x => Math.round(Math.max(0, Math.min(1, x)) * 255)), true))
      .setIndices(acc('SCALAR', n > 65535 ? Uint32Array.from(g.I) : Uint16Array.from(g.I), false))
      .setMaterial(mat)
    scena.addChild(doc.createNode(dil).setMesh(doc.createMesh(dil).addPrimitive(prim)))
    troj += g.I.length / 3
  }
  const cesta = join(slozka, jmeno + '.glb')
  await new NodeIO().registerExtensions([KHRMeshQuantization]).write(cesta, doc)
  return { troj, kb: statSync(cesta).size / 1000 }
}
