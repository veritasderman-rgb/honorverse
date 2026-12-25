/** Nahrávání map planet: hned malá verze, ostrá dorazí na pozadí a do grafiky jde po pruzích, aby obraz necukl. */
import * as T from 'three'
import { TELEFON } from '../../telefon'

const ZAKLAD = (import.meta.env?.BASE_URL ?? '/') + 'svet/'
export interface DruhMapy { sede?: boolean; srgb?: boolean; opakovat?: boolean; pripona?: string }

async function bitmapa(soubor: string, maxSirka: number, sirka: number): Promise<ImageBitmap | null> {
  try {
    const o = await fetch(ZAKLAD + soubor)
    if (!o.ok || !(o.headers.get('content-type') ?? 'image').startsWith('image')) return null
    const b = await o.blob(), n: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
    if (sirka > maxSirka) { try { return await createImageBitmap(b, { ...n, resizeWidth: maxSirka, resizeQuality: 'high' }) } catch { return null } }
    try { return await createImageBitmap(b, n) } catch { return await createImageBitmap(b) }
  } catch { return null }
}
function uprav(t: T.Texture, d: DruhMapy, r: T.WebGLRenderer) {
  // jednobarevné mapy berou v grafice čtvrtinu; do lineárních hodnot je převádí shader
  if (d.sede) { t.format = T.RedFormat; t.colorSpace = T.NoColorSpace } else if (d.srgb) t.colorSpace = T.SRGBColorSpace
  t.unpackAlignment = 1; t.flipY = false; t.wrapS = d.opakovat === false ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy())
}
const dalsiSnimek = () => new Promise<void>((h) => { const c = setTimeout(h, 120); requestAnimationFrame(() => { clearTimeout(c); h() }) })
const PRUHU = 8

export async function mala(r: T.WebGLRenderer, jmeno: string, d: DruhMapy): Promise<T.Texture | null> {
  const b = await bitmapa(`${jmeno}-m.${d.pripona ?? 'webp'}`, 1e9, 0); if (!b) return null
  const t = new T.Texture(b as unknown as HTMLImageElement); uprav(t, d, r); t.needsUpdate = true
  return t
}
/** Ostrá verze. `plati` říká, jestli je o ni ještě zájem. */
export async function ostra(r: T.WebGLRenderer, jmeno: string, sirka: number, max: number, d: DruhMapy, plati: () => boolean): Promise<T.Texture | null> {
  // telefon zůstává u menší verze
  if (TELEFON) return null
  const b = await bitmapa(`${jmeno}.${d.pripona ?? 'webp'}`, Math.min(max, r.capabilities.maxTextureSize), sirka)
  if (!b) return null
  if (!plati()) { b.close(); return null }
  // prázdná textura dané velikosti, pak pruh za pruhem
  const t = new T.DataTexture(null, b.width, b.height); uprav(t, d, r)
  t.source.dataReady = false; t.generateMipmaps = true; t.needsUpdate = true; r.initTexture(t); t.generateMipmaps = false
  const v = Math.ceil(b.height / PRUHU), kam = new T.Vector2()
  for (let y = 0; y < b.height; y += v) {
    const h = Math.min(v, b.height - y), kus = await createImageBitmap(b, 0, y, b.width, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    await dalsiSnimek()
    if (!plati()) { kus.close(); b.close(); t.dispose(); return null }
    const z = new T.Texture(kus as unknown as HTMLImageElement); z.format = t.format; z.colorSpace = t.colorSpace; z.flipY = false; z.unpackAlignment = 1
    if (y + h >= b.height) t.generateMipmaps = true
    r.copyTextureToTexture(z, t, null, kam.set(0, y)); kus.close()
  }
  b.close()
  return t
}
export function jednobarevna(c: [number, number, number, number]): T.DataTexture {
  const t = new T.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t
}
