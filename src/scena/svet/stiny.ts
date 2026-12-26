/**
 * Stínová mapa slunce: jeden čtverec kolem místa, na které se kamera dívá. Vrhají lodě, stanice a asteroidy.
 * Vedle hloubky pro porovnání se do barvy píše i hloubka v jednotkách scény (materiály stínu: gl_FragCoord.z*HLOUBKA_STINU).
 */
import * as T from 'three'
import type { Sdilene } from '../sdilene'

export const HLOUBKA_STINU = 3399
/** tangenta úhlového průměru slunce (0,53°), dvakrát zvětšená: na měřítku lodí je pak polostín poznat */
const TAN_SLUNCE = 0.0093 * 2
const DALEKO = new T.Color(60000, 60000, 60000)

export class Stiny {
  readonly scena = new T.Scene()
  readonly kamera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5200)
  readonly stred = new T.Vector3()
  /** polovina strany zabraného čtverce */
  dosah = 400
  zapnuto = false
  private rt: T.WebGLRenderTarget | null = null
  private barva = new T.Color(); private x = new T.Vector3(); private y = new T.Vector3(); private z = new T.Vector3()
  constructor(private r: T.WebGLRenderer, private sd: Sdilene) { this.scena.matrixWorldAutoUpdate = false; this.kamera.matrixAutoUpdate = false }

  nastav(rozliseni: number) {
    this.rt?.dispose(); this.rt?.depthTexture?.dispose(); this.rt = null
    this.zapnuto = rozliseni > 0; this.sd.uStinP.value.y = 0
    if (!this.zapnuto) { this.sd.uStin.value = null; this.sd.uStinH.value = null; return }
    const d = new T.DepthTexture(rozliseni, rozliseni, T.UnsignedIntType)
    d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter
    this.rt = new T.WebGLRenderTarget(rozliseni, rozliseni, { format: T.RedFormat, type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: d, generateMipmaps: false })
    this.sd.uStin.value = d; this.sd.uStinH.value = this.rt.texture; this.sd.uStinP.value.x = 1 / rozliseni
  }
  /** Umístí čtverec: stred = na co se kouká, dosah = kolik toho zabrat. */
  zamer(stred: T.Vector3, dosah: number) {
    if (!this.rt) return
    // dosah po skocích a střed po celých texelech, jinak by se hrany stínů chvěly
    this.dosah = Math.pow(2, Math.ceil(Math.log2(dosah) * 2) / 2)
    const s = this.sd.uSlunce.value, texel = (2 * this.dosah) / this.rt.width
    this.z.copy(s); this.x.set(Math.abs(s.y) > 0.95 ? 1 : 0, Math.abs(s.y) > 0.95 ? 0 : 1, 0).cross(this.z).normalize(); this.y.crossVectors(this.z, this.x)
    const a = Math.round(stred.dot(this.x) / texel) * texel, b = Math.round(stred.dot(this.y) / texel) * texel, c = stred.dot(this.z)
    this.stred.set(0, 0, 0).addScaledVector(this.x, a).addScaledVector(this.y, b).addScaledVector(this.z, c)
    const k = this.kamera
    k.left = k.bottom = -this.dosah; k.right = k.top = this.dosah; k.near = 1; k.far = 3400; k.updateProjectionMatrix()
    k.matrixWorld.makeBasis(this.x, this.y, this.z).setPosition(this.stred.x + this.z.x * 1700, this.stred.y + this.z.y * 1700, this.stred.z + this.z.z * 1700)
    k.matrixWorldInverse.copy(k.matrixWorld).invert()
    this.sd.uStinM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.0004, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse)
    this.sd.uStinP.value.z = texel * 1.6
    // polostín v mapě: vzdálenost překážky × tangenta ku straně; hledá se do vzdálenosti 220
    const m = TAN_SLUNCE / (2 * this.dosah); this.sd.uStinS.value.set(m, HLOUBKA_STINU, Math.min(0.03, Math.max(this.sd.uStinP.value.x * 2.5, m * 220)))
  }
  /** Zasahuje koule do čtverce (ve směru slunce kdekoliv)? */
  uvnitr(x: number, y: number, z: number, r: number): boolean {
    const dx = x - this.stred.x, dy = y - this.stred.y, dz = z - this.stred.z, d = this.dosah + r
    return Math.abs(dx * this.x.x + dy * this.x.y + dz * this.x.z) < d && Math.abs(dx * this.y.x + dy * this.y.y + dz * this.y.z) < d
  }
  vykresli() {
    if (!this.rt) return
    this.sd.uStinP.value.y = 0
    const a = this.r.getClearAlpha(); this.r.getClearColor(this.barva)
    this.r.setClearColor(DALEKO, 1); this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scena, this.kamera); this.r.setRenderTarget(null); this.r.setClearColor(this.barva, a)
    this.sd.uStinP.value.y = 1
  }
  znicit() { this.nastav(0) }
}
