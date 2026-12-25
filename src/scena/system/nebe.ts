/** Pozadí mapy: Mléčná dráha a hvězdy. Leží na dálném okraji hloubky, takže je zakryje všechno ostatní. */
import * as T from 'three'
import { GLSL_KONEC } from '../sdilene'
import { mala } from '../svet/planeta-mapy'

const ZAKLAD = (import.meta.env?.BASE_URL ?? '/') + 'svet/'
export class Nebe {
  readonly skupina = new T.Group()
  private uN = { uM: { value: null as T.Texture | null }, uInvP: { value: new T.Matrix4() }, uOsy: { value: new T.Matrix3() }, uR: { value: 1 } }
  private hvezdy: T.Points; private zije = true
  constructor(private r: T.WebGLRenderer) {
    this.uN.uOsy.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(0.95, 2.6, 0.35)))
    const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    const nebe = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, blending: T.NoBlending, depthWrite: false, uniforms: this.uN,
      vertexShader: 'uniform mat4 uInvP; uniform mat3 uOsy; varying vec3 vR; void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vR=uOsy*(transpose(mat3(viewMatrix))*(v.xyz/v.w)); gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `uniform sampler2D uM; varying vec3 vR; void main(){ vec3 d=normalize(vR); vec3 c=textureLod(uM,vec2(atan(d.x,-d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989),0.).rgb; c=c*c*.5; vec2 u=vec2(atan(d.x,-d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989);
 // široký rozmazaný obraz pás zesílí a obarví; slabý šum mimo něj zmizí
 vec3 s=textureLod(uM,u,6.5).rgb; s=s*s*.5; float j=max(c.r,max(c.g,c.b)), pas=smoothstep(.012,.05,max(s.r,max(s.g,s.b)));
 // Magellanova mračna by na prázdném nebi vypadala jako skvrna na monitoru
 pas*=(1.-smoothstep(.965,.99,dot(d,vec3(-0.351,-0.935,-0.057))))*(1.-smoothstep(.985,.996,dot(d,vec3(-0.072,-0.954,-0.292)))); c*=smoothstep(.02,.2,j)*.24*pas; c+=s*pas*mix(vec3(.30,.16,.34),vec3(.40,.27,.16),smoothstep(.03,.10,s.r))*.9;
 c+=vec3(.0012,.0019,.0036)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0008; gl_FragColor=vec4(max(c,0.),1.); ${GLSL_KONEC}}`,
    }))
    nebe.renderOrder = -10
    this.hvezdy = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: this.uN,
      vertexShader: 'attribute vec4 barva; uniform float uR; uniform mat3 uOsy; varying vec3 vC; void main(){ vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(position*uOsy),1.); gl_Position=p.xyww; float j=exp2(barva.w*16.); vC=mix(vec3(1.),barva.rgb,.85)*(.02+1.15*pow(j,.72)); gl_PointSize=max(2.,uR*(2.+3.*pow(j,.38))); }',
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*exp(-r*5.),1.); ${GLSL_KONEC}}`,
    }))
    this.hvezdy.renderOrder = -9
    this.skupina.add(nebe, this.hvezdy); this.skupina.traverse((o) => { o.frustumCulled = false })
  }
  async nahraj(kvalita: number) {
    if (this.uN.uM.value) return
    const [m, h] = await Promise.all([mala(this.r, 'mlecna-draha', {}), fetch(ZAKLAD + 'hvezdy.bin').then((o) => (o.ok ? o.arrayBuffer() : null), () => null)])
    if (!this.zije) return void m?.dispose()
    this.uN.uM.value = m
    if (!h || h.byteLength % 11) return
    const n = h.byteLength / 11, s = new Int16Array(h, 0, n * 4), b = new Uint8Array(h, n * 8), po = new Float32Array(n * 3), ba = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { po[i * 3 + k] = s[i * 4 + k] / 32767; ba[i * 4 + k] = (b[i * 3 + k] / 255) ** 1.4 } ba[i * 4 + 3] = s[i * 4 + 3] / 32768 }
    const g = this.hvezdy.geometry; g.setAttribute('position', new T.BufferAttribute(po, 3)); g.setAttribute('barva', new T.BufferAttribute(ba, 4)); g.setDrawRange(0, Math.min(n, [1400, 2600, 4000][kvalita]))
  }
  snimek(kam: T.PerspectiveCamera, px: number) { this.uN.uInvP.value.copy(kam.projectionMatrixInverse); this.uN.uR.value = px }
  zahod() { this.uN.uM.value?.dispose(); this.uN.uM.value = null }
  znicit() { this.zije = false; this.zahod(); this.skupina.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose() }) }
}
