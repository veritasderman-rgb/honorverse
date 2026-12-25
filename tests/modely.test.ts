import { afterEach, describe, expect, it, vi } from 'vitest'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Modely, oznacVeze } from '../src/scena/lode/modely'

const INDEX = { vladar: { delka: 1, lod: ['vladar-0.glb'] } }
const sit = () => { const s = new T.Group(); s.add(new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial())); return { scene: s } as never }
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals() })
describe('nahrávání modelů', () => {
  it('výpadek sítě se nepamatuje: další bitva model dostane', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let jde = false; vi.stubGlobal('fetch', async () => { if (!jde) throw new Error('offline'); return { ok: true, json: async () => INDEX } })
    const n = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValueOnce(new Error('offline')).mockImplementation(async () => sit()), m = new Modely()
    expect(await m.lod('vladar', 0)).toBeNull(); expect(n).not.toHaveBeenCalled()
    jde = true; expect(await m.lod('vladar', 0)).toBeNull(); expect(await m.lod('vladar', 0)).not.toBeNull()
    await m.lod('vladar', 0); expect(n).toHaveBeenCalledTimes(2)
  })
  it('mlčící server nezdrží bitvu déle než 20 s', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => INDEX })); vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(() => new Promise(() => {}))
    const p = new Modely().lod('vladar', 0); await vi.advanceTimersByTimeAsync(20001); expect(await p).toBeNull()
  })
  it('věž se označí celá, paluba pod ní ne', () => {
    const paluba = new T.BoxGeometry(1, 0.1, 1), vez = new T.BoxGeometry(0.1, 0.06, 0.1); vez.translate(0, 0.1, 0)
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([...paluba.attributes.position.array, ...vez.attributes.position.array]), 3)); g.setIndex([...paluba.index!.array, ...[...vez.index!.array].map((i) => i + 24)])
    oznacVeze(g, [[0, 0.04, 0, 0, 1, 0, 0, 0, -1, 0.09, 0.1]]); const u = g.attributes.vezU
    for (let i = 0; i < 24; i++) expect(u.getY(i)).toBe(0); for (let i = 24; i < 48; i++) expect(u.getY(i)).toBe(1)
  })
})
