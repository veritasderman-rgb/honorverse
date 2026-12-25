/** Načítání modelů z public/modely a náhradní geometrie, dokud (nebo když) modely nejsou. */
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Index = Record<string, { delka?: number; prumer?: number; stred?: [number, number, number]; lod: string[] }>
/** Déle na jeden soubor nečekáme: bitva začne s náhradním tvarem a příště se zkusí znovu. */
const STROP_MS = 20000
const nejdele = <X>(p: Promise<X>, nahrada: X): Promise<X> => { let h: ReturnType<typeof setTimeout>; return Promise.race([p, new Promise<X>((ok) => { h = setTimeout(() => ok(nahrada), STROP_MS) })]).finally(() => clearTimeout(h)) }
const ZAKLAD = (import.meta.env?.BASE_URL ?? '/') + 'modely/'

/** Převede cokoliv z GLB na plovoucí čísla: position, normal, barva (vec4), data (vec4: nátěr, AO, kov, tryska). */
export function sjednot(z: T.BufferGeometry, m?: T.Matrix4, barvaMat?: T.Color, svit = 0): T.BufferGeometry {
  const g = new T.BufferGeometry(), poc = z.attributes.position.count
  const cti = (a: T.BufferAttribute | T.InterleavedBufferAttribute, k: number) => {
    const f = new Float32Array(a.count * k)
    for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) f[i * k + j] = j < a.itemSize ? a.getComponent(i, j) : 0
    return f
  }
  g.setAttribute('position', new T.BufferAttribute(cti(z.attributes.position as T.BufferAttribute, 3), 3))
  if (z.attributes.normal) g.setAttribute('normal', new T.BufferAttribute(cti(z.attributes.normal as T.BufferAttribute, 3), 3))
  if (z.index) g.setIndex(new T.BufferAttribute(poc > 65535 ? new Uint32Array(z.index.array) : new Uint16Array(z.index.array), 1))
  if (m) g.applyMatrix4(m)
  if (!g.attributes.normal) g.computeVertexNormals()
  const c = z.attributes.color as T.BufferAttribute | undefined, b = new Float32Array(poc * 4)
  for (let i = 0; i < poc; i++) {
    b[i * 4] = c ? c.getX(i) : barvaMat?.r ?? 0.5
    b[i * 4 + 1] = c ? c.getY(i) : barvaMat?.g ?? 0.5
    b[i * 4 + 2] = c ? c.getZ(i) : barvaMat?.b ?? 0.5
    b[i * 4 + 3] = c && c.itemSize > 3 ? c.getW(i) : svit
  }
  g.setAttribute('barva', new T.BufferAttribute(b, 4))
  // COLOR_1: nátěr strany, AO, holý kov, tryska
  const e = z.attributes.color_1 as T.BufferAttribute | undefined, d = new Float32Array(poc * 4)
  for (let i = 0; i < poc; i++) { d[i * 4] = e ? e.getX(i) : 0; d[i * 4 + 1] = e ? e.getY(i) : 1; d[i * 4 + 2] = e ? e.getZ(i) : 0.35; d[i * 4 + 3] = e && e.itemSize > 3 ? e.getW(i) : 0 }
  g.setAttribute('data', new T.BufferAttribute(d, 4))
  return g
}

export class Modely {
  private index: Promise<Index> | null = null
  private cache = new Map<string, Promise<T.BufferGeometry | null>>()
  private nahravac = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

  nactiIndex(): Promise<Index> {
    if (this.index) return this.index
    // neúspěch se nepamatuje, další bitva to zkusí znovu
    const p: Promise<Index> = nejdele<Index | null>(fetch(ZAKLAD + 'index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), null).then((x) => { if (!x && this.index === p) this.index = null; return x ?? {} })
    return (this.index = p)
  }
  /** Geometrie modelu v daném LOD, null = není. */
  async lod(jmeno: string, uroven: number): Promise<T.BufferGeometry | null> {
    const i = await this.nactiIndex(), z = i[jmeno]
    if (!z?.lod[uroven]) return null
    const url = ZAKLAD + z.lod[uroven]
    let p = this.cache.get(url)
    if (!p) {
      const q: Promise<T.BufferGeometry | null> = nejdele(this.nacti(url), null).then((g) => { if (!g && this.cache.get(url) === q) this.cache.delete(url); return g })
      this.cache.set(url, (p = q))
    }
    return p
  }
  async pocetLod(jmeno: string) { return (await this.nactiIndex())[jmeno]?.lod.length ?? 0 }

  private async nacti(url: string): Promise<T.BufferGeometry | null> {
    try {
      const g = (await this.nahravac.loadAsync(url)).scene
      g.updateMatrixWorld(true)
      const casti: T.BufferGeometry[] = []
      g.traverse((o) => {
        const m = o as T.Mesh
        if (!m.isMesh) return
        const mat = m.material as T.MeshStandardMaterial
        casti.push(sjednot(m.geometry, m.matrixWorld, mat?.color, mat?.emissive && mat.emissive.getHex() ? 0.8 : 0))
        m.geometry.dispose()
      })
      if (!casti.length) return null
      if (casti.length === 1) return casti[0]
      return mergeGeometries(casti.map((c) => (casti.some((d) => !d.index) && c.index ? c.toNonIndexed() : c)))
    } catch (e) { console.warn('model', url, e); return null }
  }
}

/** ---- náhradní tvary: pár kvádrů a jehlanů, příď na −z, délka 1 ---- */
type Kus = [sirka: number, vyska: number, delka: number, x: number, y: number, z: number, spicka?: number, barva?: number, svit?: number]
export function zKusu(kusy: Kus[]): T.BufferGeometry {
  const g = kusy.map(([w, h, d, x, y, z, sp = 1, c = 0x9aa7b2, s = 0]) => {
    const b = new T.BoxGeometry(w, h, d).toNonIndexed(), p = b.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) { p.setX(i, p.getX(i) * sp); p.setY(i, p.getY(i) * sp) }
    b.translate(x, y, z); b.computeVertexNormals(); b.deleteAttribute('uv')
    return sjednot(b, undefined, new T.Color(c), s)
  })
  return mergeGeometries(g)!
}
const TM = 0x4d5a66, SV = 0x9fdcff
export function nahradniLod(trida: string): T.BufferGeometry {
  switch (trida) {
    case 'stihaci': return zKusu([[0.18, 0.13, 1, 0, 0, 0, 0.2], [0.75, 0.04, 0.35, 0, 0, 0.2, 0.5, TM], [0.1, 0.08, 0.04, 0, 0, 0.5, 1, SV, 1]])
    case 'fregaty': return zKusu([[0.2, 0.18, 0.95, 0, 0, 0, 0.35], [0.5, 0.06, 0.3, 0, 0, 0.25, 0.6, TM], [0.09, 0.16, 0.18, 0, 0.14, 0.18, 0.7], [0.14, 0.1, 0.04, 0, 0, 0.48, 1, SV, 1]])
    case 'torpedovci': return zKusu([[0.16, 0.16, 1, 0, 0, 0, 0.5], [0.13, 0.13, 0.7, 0.2, 0, 0.05, 0.8, TM], [0.13, 0.13, 0.7, -0.2, 0, 0.05, 0.8, TM], [0.3, 0.1, 0.03, 0, 0, 0.49, 1, SV, 1]])
    case 'krizniky': return zKusu([[0.2, 0.18, 1, 0, 0, 0, 0.45], [0.34, 0.1, 0.5, 0, 0, 0.2, 0.7, TM], [0.1, 0.16, 0.24, 0, 0.15, 0.16, 0.7], [0.21, 0.02, 0.5, 0, 0.03, 0, 0.8, 0xffe2a8, 0.7], [0.24, 0.12, 0.03, 0, 0, 0.49, 1, SV, 1]])
    default: return zKusu([[0.24, 0.22, 1, 0, 0, 0, 0.55], [0.4, 0.14, 0.6, 0, -0.02, 0.18, 0.75, TM], [0.14, 0.14, 0.4, 0, 0.17, 0.12, 0.7], [0.07, 0.16, 0.12, 0, 0.3, 0.2, 0.6], [0.25, 0.02, 0.6, 0, 0.05, 0, 0.8, 0xffe2a8, 0.7], [0.32, 0.16, 0.03, 0, 0, 0.49, 1, SV, 1]])
  }
}

/** Ústí trysek z modelu: souvislé plošky s COLOR_1.a = 1. Vrací [x, y, z, poloměr] v délkách lodi, největší první. */
export function najdiTrysky(g: T.BufferGeometry): number[][] {
  const p = g.attributes.position, d = g.attributes.data, ix = g.index
  if (!d || !ix) return []
  const rodic = new Map<string, string>(), klic = (i: number) => `${Math.round(p.getX(i) * 2000)}|${Math.round(p.getY(i) * 2000)}|${Math.round(p.getZ(i) * 2000)}`
  const koren = (k: string): string => { let r = k; while (rodic.get(r) !== r) r = rodic.get(r)!; rodic.set(k, r); return r }
  const body = new Map<string, [number, number, number]>()
  for (let t = 0; t < ix.count; t += 3) {
    const v = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]
    if (v.some((i) => d.getW(i) < 0.9)) continue
    const k = v.map(klic); k.forEach((x, n) => { if (!rodic.has(x)) { rodic.set(x, x); body.set(x, [p.getX(v[n]), p.getY(v[n]), p.getZ(v[n])]) } })
    rodic.set(koren(k[1]), koren(k[0])); rodic.set(koren(k[2]), koren(k[0]))
  }
  const m = new Map<string, number[]>()   // minX, maxX, minY, maxY, maxZ
  for (const [k, b] of body) {
    const r = koren(k), a = m.get(r)
    if (!a) m.set(r, [b[0], b[0], b[1], b[1], b[2]])
    else { a[0] = Math.min(a[0], b[0]); a[1] = Math.max(a[1], b[0]); a[2] = Math.min(a[2], b[1]); a[3] = Math.max(a[3], b[1]); a[4] = Math.max(a[4], b[2]) }
  }
  return [...m.values()].map((a) => [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2, a[4], Math.max(a[1] - a[0], a[3] - a[2]) / 2]).filter((a) => a[3] > 0.006 && a[2] > 0.1).sort((a, b) => b[3] - a[3]).slice(0, 8)
}

/** Vrcholům otočných věží připíše střed a osy věže, ke které patří. Trojúhelník na rozhraní věže a paluby zůstane stát. */
export function oznacVeze(g: T.BufferGeometry, veze: number[][]) {
  if (g.attributes.vezP || !g.index || !veze.length) return
  const p = g.attributes.position, n = p.count, kdo = new Int8Array(n).fill(-1)
  for (let i = 0; i < n; i++) for (let k = 0; k < veze.length; k++) {
    const v = veze[k], x = p.getX(i) - v[0], y = p.getY(i) - v[1], z = p.getZ(i) - v[2], r = v[9], u = x * v[3] + y * v[4] + z * v[5], f = x * v[6] + y * v[7] + z * v[8]
    if (u < r * 0.3 || u > r * 1.6 || f < -r * 1.08 || f > (r * 0.9 + v[10]) * 1.05) continue
    if (Math.hypot(x - u * v[3] - f * v[6], y - u * v[4] - f * v[7], z - u * v[5] - f * v[8]) < r) { kdo[i] = k; break }
  }
  const ix = g.index.array
  for (let o = 0; o < 3; o++) for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (kdo[a] !== kdo[b] || kdo[b] !== kdo[c]) kdo[a] = kdo[b] = kdo[c] = -1 }
  const P = new Float32Array(n * 3), U = new Int8Array(n * 4), F = new Int8Array(n * 4)
  for (let i = 0; i < n; i++) { if (kdo[i] < 0) continue; const v = veze[kdo[i]]; for (let c = 0; c < 3; c++) { P[i * 3 + c] = v[c]; U[i * 4 + c] = Math.round(v[3 + c] * 127); F[i * 4 + c] = Math.round(v[6 + c] * 127) } }
  g.setAttribute('vezP', new T.BufferAttribute(P, 3)); g.setAttribute('vezU', new T.BufferAttribute(U, 4, true)); g.setAttribute('vezF', new T.BufferAttribute(F, 4, true))
}
