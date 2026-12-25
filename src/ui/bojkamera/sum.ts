/**
 * Šum pro shadery z jedné malé textury. Počítaný šum (osm hashů na vzorek) vypadá
 * stejně, ale překladač ve Windows ho rozbalí na desetitisíce instrukcí a stránka
 * kvůli tomu na několik vteřin zamrzne. Čtení z textury se přeloží hned.
 */
import * as T from 'three'

const N = 256
let tex: T.DataTexture | null = null
/** dva kanály: G je R posunuté o vrstvu, takže jedno čtení dá celý prostorový vzorek */
export function sumTextura(): T.DataTexture {
  if (tex) return tex
  const d = new Uint8Array(N * N * 4), r = new Uint8Array(N * N)
  let a = 0x9e3779b9
  for (let i = 0; i < r.length; i++) { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); r[i] = (t ^ (t >>> 14)) & 255 }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x
    d[i * 4] = r[i]
    d[i * 4 + 1] = r[((y + 239) % N) * N + (x + 37) % N]
    d[i * 4 + 2] = r[(i * 7 + 1013) % r.length]
    d[i * 4 + 3] = 255
  }
  tex = new T.DataTexture(d, N, N, T.RGBAFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
/** vyžaduje `uniform sampler2D sumT`; n3 = hodnotový šum 0–1 */
export const SUM_GLSL = `uniform sampler2D sumT;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);vec2 u=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 g=textureLod(sumT,(u+.5)/256.,0.).rg;return mix(g.x,g.y,f.z);}`

/** přeloží scénu na pozadí tak, jak se bude kreslit do daného cíle */
export async function prelozNaPozadi(r: T.WebGLRenderer, scena: T.Scene, kamera: T.Camera, cil: T.WebGLRenderTarget | null): Promise<void> {
  const pred = r.getRenderTarget()
  r.setRenderTarget(cil)
  const p = r.compileAsync(scena, kamera)
  r.setRenderTarget(pred)
  await p
}
