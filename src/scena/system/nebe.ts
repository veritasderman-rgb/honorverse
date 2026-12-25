/** Pozadí a slunce mapy: Mléčná dráha, hvězdy, kotouč s granulací a koróna. */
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
      transparent: true, blending: T.NoBlending, depthWrite: false, depthTest: false, uniforms: this.uN,
      vertexShader: 'uniform mat4 uInvP; uniform mat3 uOsy; varying vec3 vR; void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vR=uOsy*(transpose(mat3(viewMatrix))*(v.xyz/v.w)); gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `uniform sampler2D uM; varying vec3 vR; void main(){ vec3 d=normalize(vR); vec3 c=textureLod(uM,vec2(atan(d.x,-d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989),0.).rgb; c=c*c*.5; float j=max(c.r,max(c.g,c.b)); c*=smoothstep(.02,.2,j)*.20;
 c+=vec3(.0012,.0019,.0036)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0008; gl_FragColor=vec4(max(c,0.),1.); ${GLSL_KONEC}}`,
    }))
    nebe.renderOrder = -10
    this.hvezdy = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: this.uN,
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

/** Slunce: kotouč s vřením na povrchu a koróna, která k němu patří i v nejnižší kvalitě. */
export class Slunce {
  readonly skupina = new T.Group()
  private u = { uCas: { value: 0 }, uSum: { value: null as T.Texture | null }, uJas: { value: 9 }, uZare: { value: 1 }, uR: { value: 1 }, uMin: { value: 0 } }
  private telo: T.Mesh; private korona: T.Mesh
  constructor(sum: T.Texture) {
    this.u.uSum.value = sum
    this.telo = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({
      uniforms: this.u, vertexShader: 'varying vec3 vN,vP,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*position); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D uSum; uniform float uCas,uJas; varying vec3 vN,vP,vW; void main(){ vec3 V=normalize(cameraPosition-vW), a=abs(vP); float mu=max(0.,dot(normalize(vN),V)); vec2 q=a.x>a.y&&a.x>a.z?vP.yz:a.y>a.z?vP.xz:vP.xy;
 float t=uCas*.004, n=texture2D(uSum,q*1.3+t).r, m=texture2D(uSum,q*3.1-t*1.6+n*.12).g, s=texture2D(uSum,q*.45+.3).b; float g=(n*.55+m*.75);
 vec3 c=mix(vec3(1.,.42,.10),vec3(1.,.86,.60),smoothstep(.45,.85,g)); c*=mix(1.,.35,smoothstep(.70,.80,s)); c*=.42+.58*pow(mu,.45); gl_FragColor=vec4(c*uJas,1.); ${GLSL_KONEC}}`,
    }))
    this.korona = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: this.u,
      vertexShader: 'uniform float uR; varying vec2 vU; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xy+=position.xy*uR*11.; gl_Position=projectionMatrix*v; }',
      fragmentShader: `uniform sampler2D uSum; uniform float uCas,uZare; varying vec2 vU; void main(){ float r=length(vU)*11.; if(r>11.||r<.2) discard; float a=atan(vU.y,vU.x)*.15915;
 float p=texture2D(uSum,vec2(a*2.,uCas*.002)).r*.6+texture2D(uSum,vec2(a*5.,.4+uCas*.003)).g*.4; float k=.30/(r*r)*(.55+.9*p)+.055/(r+.6); k*=smoothstep(11.,3.,r)*smoothstep(.6,1.,r);
 gl_FragColor=vec4(mix(vec3(1.,.55,.24),vec3(1.,.86,.66),smoothstep(3.,1.,r))*k*uZare,1.); ${GLSL_KONEC}}`,
    }))
    this.korona.renderOrder = 6; this.korona.frustumCulled = false
    this.skupina.add(this.telo, this.korona)
  }
  nastav(p: T.Vector3 | null, r: number, kvalita: number) { this.skupina.visible = !!p; if (!p) return; this.skupina.position.copy(p); this.telo.scale.setScalar(r); this.u.uR.value = r; this.u.uJas.value = kvalita ? 7 : 1.6; this.u.uZare.value = kvalita ? 0.75 : 1 }
  snimek(cas: number) { this.u.uCas.value = cas }
  znicit() { for (const o of [this.telo, this.korona]) { o.geometry.dispose(); (o.material as T.Material).dispose() } }
}
