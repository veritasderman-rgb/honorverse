/** Zápis herního glb: kvantované POSITION/NORMAL/COLOR_0/COLOR_1, jeden materiál, uzel na každý díl, stlačené meshoptem. */
import { NodeIO, Document } from '@gltf-transform/core'
import { KHRMeshQuantization, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { statSync } from 'node:fs'
import { join } from 'node:path'

await MeshoptEncoder.ready
/** Sloučí shodné vrcholy a seřadí je pro grafiku. @returns g s typovanými poli */
function uprav(g, n) {
  const p = Int16Array.from(g.P, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767)), m = Int8Array.from(g.N, x => Math.round(Math.max(-1, Math.min(1, x)) * 127))
  const b = A => Uint8Array.from(A, x => Math.round(Math.max(0, Math.min(1, x)) * 255)), c = b(g.C), d = g.D ? b(g.D) : null
  const mapa = new Map(), novy = new Uint32Array(n), zdroj = []
  for (let i = 0; i < n; i++) {
    const k = `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]},${m[i * 3]},${m[i * 3 + 1]},${m[i * 3 + 2]},${c[i * 4]},${c[i * 4 + 1]},${c[i * 4 + 2]},${c[i * 4 + 3]},${d ? d[i * 4] + ',' + (d[i * 4 + 1] >> 2) + ',' + d[i * 4 + 2] + ',' + d[i * 4 + 3] : ''}`
    let j = mapa.get(k); if (j === undefined) { mapa.set(k, j = zdroj.length); zdroj.push(i) } novy[i] = j
  }
  const I = []; for (let t = 0; t < g.I.length; t += 3) { const [a, e, f] = [novy[g.I[t]], novy[g.I[t + 1]], novy[g.I[t + 2]]]; if (a !== e && e !== f && a !== f) I.push(a, e, f) }
  const ind = Uint32Array.from(I), [por, poc] = MeshoptEncoder.reorderMesh(ind, true, true)
  const vyb = (A, k, Typ) => { const o = new Typ(poc * k); for (let i = 0; i < zdroj.length; i++) { const j = por[i]; if (j < poc) for (let q = 0; q < k; q++) o[j * k + q] = A[zdroj[i] * k + q] } return o }
  return { P: vyb(p, 3, Int16Array), N: vyb(m, 3, Int8Array), C: vyb(c, 4, Uint8Array), D: d && vyb(d, 4, Uint8Array), I: poc > 65535 ? ind : Uint16Array.from(ind) }
}
/** @param dily pole [jméno uzlu, { P, N, C, D?, I }]; polohy musí být v rozsahu −1…1 */
export async function zapisGlb(slozka, jmeno, dily) {
  const doc = new Document(), buf = doc.createBuffer()
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const acc = (typ, pole, norm) => doc.createAccessor().setType(typ).setArray(pole).setNormalized(norm).setBuffer(buf)
  const mat = doc.createMaterial('lod').setRoughnessFactor(0.7).setMetallicFactor(0.25), scena = doc.createScene()
  let troj = 0, vrch = 0
  for (const [dil, g0] of dily) {
    const g = uprav(g0, g0.P.length / 3)
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', g.P, true)).setAttribute('NORMAL', acc('VEC3', g.N, true)).setAttribute('COLOR_0', acc('VEC4', g.C, true)).setIndices(acc('SCALAR', g.I, false)).setMaterial(mat)
    if (g.D) prim.setAttribute('COLOR_1', acc('VEC4', g.D, true))
    scena.addChild(doc.createNode(dil).setMesh(doc.createMesh(dil).addPrimitive(prim)))
    troj += g.I.length / 3; vrch += g.P.length / 3
  }
  const cesta = join(slozka, jmeno + '.glb')
  await new NodeIO().registerExtensions([KHRMeshQuantization, EXTMeshoptCompression]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(cesta, doc)
  return { troj, vrch, kb: statSync(cesta).size / 1000 }
}
