/**
 * Lodě na taktické mapě (režim HW): předrenderované pohledy shora z týchž 3D
 * modelů jako bojová kamera (tools/blender/mapa.py). Barvu strany a obrys dostane
 * každý obrázek jednou do mezipaměti, za snímek pak stojí loď dvě až tři kopie
 * bitmapy. Dokud obrázek není, vrací `lodNaMape` false a kreslí se jako dřív.
 */
import { HULL_GEOM, lightInHull, type HullPalette } from './hull3d'
import { MODELY } from './bojkamera/pravidla'

/** okraj kolem obrázku pro barevný obrys (px obrázku) */
const OKRAJ = 14
/** poloviční délka stanice na mapě (px); kružnice kola má pořád poloměr 12 */
const STANICE_POL = 20

type Stupne = HTMLCanvasElement[]
interface Hotova { obraz: Stupne; svetlo: [HTMLCanvasElement, HTMLCanvasElement]; sirka: number }

const obrazky = new Map<string, HTMLImageElement | 'chybi'>()
const hotove = new Map<string, Hotova>()

function nacti(model: string): HTMLImageElement | null {
  const o = obrazky.get(model)
  if (o === 'chybi') return null
  if (o) return o.complete && o.naturalWidth > 0 ? o : null
  const img = new Image()
  img.decoding = 'async'
  img.onerror = () => { obrazky.set(model, 'chybi') }
  img.src = `img/mapa/${model}.webp`
  obrazky.set(model, img)
  return null
}

function platno(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  return [c, x]
}

/** obrázek v barvě strany s obrysem, ve třech velikostech (zmenšenina z velkého by zrnila) */
function priprav(img: HTMLImageElement, pal: HullPalette): Hotova {
  const w = img.naturalWidth
  const h = img.naturalHeight
  const [barva, b] = platno(w, h)
  b.drawImage(img, 0, 0)
  b.globalCompositeOperation = 'multiply'
  // obrázek sám se sebou: hlubší stíny mezi palubami, světlé hrany zůstanou
  b.globalAlpha = 0.6
  b.drawImage(img, 0, 0)
  b.globalAlpha = 1
  b.fillStyle = pal.light
  b.fillRect(0, 0, w, h)
  // násobení zalije i průhledné okolí: oříznout zpátky na loď
  b.globalCompositeOperation = 'destination-in'
  b.drawImage(img, 0, 0)

  const W = w + 2 * OKRAJ
  const H = h + 2 * OKRAJ
  const silueta = (barvaSiluety: string): HTMLCanvasElement => {
    const [c, x] = platno(w, h)
    x.drawImage(img, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = barvaSiluety
    x.fillRect(0, 0, w, h)
    return c
  }
  const lemy = [silueta('#03080c'), silueta(pal.light)]
  const slozit = (obrys: number): HTMLCanvasElement => {
    const [c, x] = platno(W, H)
    // tmavý lem odlepí loď od pozadí, světlý uvnitř něj nese barvu strany
    lemy.forEach((lem, j) => {
      const r = j === 0 ? obrys * 2 : obrys
      for (let i = 0; i < 16; i++) {
        const u = i * Math.PI / 8
        x.drawImage(lem, OKRAJ + Math.cos(u) * r, OKRAJ + Math.sin(u) * r)
      }
    })
    x.drawImage(barva, OKRAJ, OKRAJ)
    return c
  }
  // čím menší obrázek na mapě, tím silnější obrys v poměru k lodi
  const velky = slozit(2)
  const obraz: Stupne = [velky]
  for (const [k, obrys] of [[2, 4], [4, 7]] as const) {
    let z = slozit(obrys)
    for (let i = 1; i < k; i *= 2) {
      const [c, x] = platno(z.width / 2, z.height / 2)
      x.drawImage(z, 0, 0, c.width, c.height)
      z = c
    }
    obraz.push(z)
  }
  // dva odlesky, pro světlo z levého a z pravého boku
  const odlesk = (shora: boolean): HTMLCanvasElement => {
    const [c, x] = platno(w / 2, h / 2)
    x.drawImage(img, 0, 0, c.width, c.height)
    x.globalCompositeOperation = 'source-in'
    const g = x.createLinearGradient(0, shora ? 0 : c.height, 0, shora ? c.height : 0)
    g.addColorStop(0, pal.sun ?? '#ffcaa0')
    g.addColorStop(0.55, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.fillRect(0, 0, c.width, c.height)
    return c
  }
  return { obraz, svetlo: [odlesk(true), odlesk(false)], sirka: w }
}

/** poloviční délka trupu na mapě v jednotkách HULL_GEOM */
export const polodelka = (hullCode: string): number =>
  hullCode === 'STN' ? STANICE_POL : (HULL_GEOM[hullCode] ?? HULL_GEOM.DEFAULT).len * 1.04

/**
 * Nakreslí loď v lokálním rámci (příď +x) místo kresleného trupu. `meritko` =
 * kolik px obrazovky má jednotka rámce. Vrací false, když obrázek (zatím) není.
 */
export function lodNaMape(
  ctx: CanvasRenderingContext2D, classId: string, hullCode: string,
  heading: number, pal: HullPalette, meritko: number,
): boolean {
  const model = MODELY[classId]
  const img = model ? nacti(model) : null
  if (!img) return false
  const klic = `${model}|${pal.light}`
  let l = hotove.get(klic)
  if (!l) {
    try { l = priprav(img, pal) } catch { obrazky.set(model, 'chybi'); return false }
    hotove.set(klic, l)
  }
  const pul = polodelka(hullCode)
  const k = 2 * pul / l.sirka
  const px = 2 * pul * meritko * (globalThis.devicePixelRatio || 1)
  const o = l.obraz[px > l.sirka * 0.62 ? 0 : px > l.sirka * 0.3 ? 1 : 2]
  const W = (l.sirka + 2 * OKRAJ) * k
  const H = W * o.height / o.width
  ctx.save()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(o, -W / 2, -H / 2, W, H)
  // hvězda soustavy svítí pevně do světa, loď se pod ní otáčí
  const [, ly] = lightInHull(heading)
  if (Math.abs(ly) > 0.08) {
    const s = l.svetlo[ly < 0 ? 0 : 1]
    const h = 2 * pul * s.height / s.width
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha *= 0.7 * Math.abs(ly)
    ctx.drawImage(s, -pul, -h / 2, 2 * pul, h)
  }
  ctx.restore()
  return true
}
