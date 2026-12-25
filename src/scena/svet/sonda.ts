/**
 * Okolí bojiště v malé krychli: planeta a nebe tak, jak je z bojiště vidět. Lodě z ní berou odrazy (podle drsnosti hlubší patro)
 * a rozptýlené světlo (menší krychle, váženo kosinem): bok nad mořem je modrý, nad pouští okrový, obzor se v kovu láme jako obzor.
 * Kreslí se po jedné stěně za snímek, celá je nová za šest snímků.
 */
import * as T from 'three'
import { EFEKTY } from '../efekty'
import type { Sdilene } from '../sdilene'

const STENA = 64, STENA_E = 16
/** osy stěn krychle podle OpenGL: doprava, nahoru, dozadu (−pohled) */
const OSY: [number, number, number][][] = [
  [[0, 0, -1], [0, -1, 0], [-1, 0, 0]], [[0, 0, 1], [0, -1, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, -1]], [[-1, 0, 0], [0, -1, 0], [0, 0, 1]],
]

export class Sonda {
  private a: T.WebGLCubeRenderTarget; private e: T.WebGLCubeRenderTarget
  private kam: T.PerspectiveCamera[]; private scena = new T.Scene(); private scenaE = new T.Scene(); private mat: T.ShaderMaterial; private troj: T.BufferGeometry
  private stena = 0; private hotovo = 0
  private planeta: T.Mesh; private nebe: T.Mesh
  /** mlhovina, když v ní bitva je: barví odrazy i okolní světlo */ mlhovina: () => { sit: T.Mesh; u: { uInvP: { value: T.Matrix4 } } } | null = () => null
  /** uniforma s obrácenou projekcí, kterou sdílí planeta a nebe */
  constructor(private r: T.WebGLRenderer, private sd: Sdilene, nebe: T.Mesh, planeta: T.Mesh, private uInvP: { value: T.Matrix4 }[]) {
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, magFilter: T.LinearFilter } as const
    this.a = new T.WebGLCubeRenderTarget(STENA, { ...o, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
    this.e = new T.WebGLCubeRenderTarget(STENA_E, { ...o, generateMipmaps: false, minFilter: T.LinearFilter })
    this.kam = OSY.map(([x, y, z]) => { const k = new T.PerspectiveCamera(90, 1, 1, 10); k.matrixAutoUpdate = false; k.matrixWorldAutoUpdate = false; k.matrixWorld.makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z)); k.matrixWorldInverse.copy(k.matrixWorld).invert(); return k })
    this.nebe = nebe; this.planeta = planeta
    this.troj = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.mat = new T.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { uA: { value: this.a.texture }, uX: { value: new T.Vector3() }, uY: { value: new T.Vector3() }, uZ: { value: new T.Vector3() } },
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform samplerCube uA; uniform vec3 uX,uY,uZ; varying vec2 vU; void main(){ vec3 n=normalize(uX*vU.x+uY*vU.y-uZ), u=normalize(cross(n,abs(n.y)>.8?vec3(1.,0.,0.):vec3(0.,1.,0.))), v=cross(n,u), s=vec3(0.);
 for(int i=0;i<48;i++){ float f=float(i)*2.39996, q=(float(i)+.5)/48., r=sqrt(q); s+=textureLod(uA,u*cos(f)*r+v*sin(f)*r+n*sqrt(1.-q),2.6).rgb; } gl_FragColor=vec4(s/48.,1.); }`,
    })
    const q = new T.Mesh(this.troj, this.mat); q.frustumCulled = false; this.scenaE.add(q); this.scena.matrixWorldAutoUpdate = false
  }
  /** Po změně místa nebo slunce: překreslit celé hned. */
  znovu() { this.hotovo = 0 }
  snimek() {
    const { r, sd } = this
    if (!EFEKTY.sonda || !this.planeta.visible) { sd.uSondaS.value = 0; return }
    const ac = r.autoClear, tm = r.toneMapping; r.autoClear = false; r.toneMapping = T.NoToneMapping
    const ml = this.mlhovina(), uInvP = ml ? [...this.uInvP, ml.u.uInvP] : this.uInvP, veci = ml ? [this.nebe, ml.sit, this.planeta] : [this.nebe, this.planeta]
    const stare = uInvP.map((u) => u.value.clone()), kolik = this.hotovo < 6 ? 6 : 1
    const masky = veci.map((x) => x.layers.mask), rodic = this.nebe.parent; for (const x of veci) x.layers.enableAll()
    this.scena.children = veci   // jen na chvíli půjčené, rodič jim zůstává
    for (let i = 0; i < kolik; i++) {
      const f = this.stena, k = this.kam[f]; for (const u of uInvP) u.value.copy(k.projectionMatrixInverse)
      r.setRenderTarget(this.a, f); r.render(this.scena, k); this.stena = (f + 1) % 6; this.hotovo++
    }
    this.scena.children = []; veci.forEach((x, i) => { x.parent = rodic; x.layers.mask = masky[i] })
    uInvP.forEach((u, i) => u.value.copy(stare[i]))
    const u = this.mat.uniforms
    for (let i = 0; i < kolik; i++) { const f = (this.stena + 5 - i + 6) % 6; u.uX.value.set(...OSY[f][0]); u.uY.value.set(...OSY[f][1]); u.uZ.value.set(...OSY[f][2]); r.setRenderTarget(this.e, f); r.render(this.scenaE, this.kam[f]) }
    r.setRenderTarget(null); r.autoClear = ac; r.toneMapping = tm
    sd.uSonda.value = this.a.texture; sd.uSondaE.value = this.e.texture; sd.uSondaS.value = 1
  }
  znicit() { this.a.dispose(); this.e.dispose(); this.mat.dispose(); this.troj.dispose() }
}
