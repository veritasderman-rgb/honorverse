/** Dokončení obrazu: zdrženlivá záře (bloom), tónování, vinětace. Vykresluje se do HDR cíle s vyhlazením. */
import * as T from 'three'

const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
export class Post {
  private rt: T.WebGLRenderTarget | null = null
  private patra: T.WebGLRenderTarget[] = []
  private s = new T.Scene(); private k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private q: T.Mesh
  private dolu: T.ShaderMaterial; private nahoru: T.ShaderMaterial; private slozit: T.ShaderMaterial
  sila = 0.5
  constructor(private r: T.WebGLRenderer) {
    const z = { depthTest: false, depthWrite: false, vertexShader: VS }
    // 13 vzorků, první průchod propustí jen to, co opravdu svítí
    this.dolu = new T.ShaderMaterial({
      ...z, uniforms: { uM: { value: null }, uP: { value: new T.Vector2() }, uPrah: { value: 0 } },
      fragmentShader: `uniform sampler2D uM; uniform vec2 uP; uniform float uPrah; varying vec2 vU; vec3 c(float x,float y){ vec3 v=min(texture2D(uM,vU+vec2(x,y)*uP).rgb,vec3(24.)); if(uPrah>0.){ float j=max(v.r,max(v.g,v.b)); v*=smoothstep(uPrah*.8,uPrah*2.2,j)/(1.+.12*j); } return v; }
void main(){ vec3 s=c(0.,0.)*.125+(c(-2.,-2.)+c(2.,-2.)+c(-2.,2.)+c(2.,2.))*.03125+(c(-2.,0.)+c(2.,0.)+c(0.,-2.)+c(0.,2.))*.0625+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.125; gl_FragColor=vec4(s,1.); }`,
    })
    this.nahoru = new T.ShaderMaterial({
      ...z, blending: T.AdditiveBlending, transparent: true, uniforms: { uM: { value: null }, uP: { value: new T.Vector2() }, uV: { value: 1 } },
      fragmentShader: `uniform sampler2D uM; uniform vec2 uP; uniform float uV; varying vec2 vU; vec3 c(float x,float y){ return texture2D(uM,vU+vec2(x,y)*uP).rgb; }
void main(){ vec3 s=c(0.,0.)*.25+(c(-1.,0.)+c(1.,0.)+c(0.,-1.)+c(0.,1.))*.125+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.0625; gl_FragColor=vec4(s*uV,1.); }`,
    })
    this.slozit = new T.ShaderMaterial({
      ...z, uniforms: { uM: { value: null }, uB: { value: null }, uS: { value: 0.5 }, uSnim: { value: 0 } },
      fragmentShader: `uniform sampler2D uM,uB; uniform float uS,uSnim; varying vec2 vU;
void main(){ vec3 c=texture2D(uM,vU).rgb+texture2D(uB,vU).rgb*uS; vec2 v=(vU-.5)*vec2(1.,.9); c*=1.-.55*pow(dot(v,v)*2.,1.6);
 float n=fract(sin(dot(gl_FragCoord.xy+uSnim,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(max(c,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(n-.5)/200.; }`,
    })
    this.q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.slozit)
    this.q.frustumCulled = false; this.s.add(this.q)
  }
  velikost(w: number, h: number, vzorky: number, pater: number) {
    this.uvolni()
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter } as const
    this.rt = new T.WebGLRenderTarget(w, h, { ...o, samples: vzorky })
    for (let i = 0; i < pater; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.patra.push(new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: false })) }
  }
  private pruchod(m: T.ShaderMaterial, cil: T.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(cil); this.r.render(this.s, this.k) }
  vykresli(scena: T.Scene, kam: T.Camera, snimek: number) {
    const { r, patra } = this
    if (!this.rt) return
    r.setRenderTarget(this.rt); r.render(scena, kam)
    const ac = r.autoClear; r.autoClear = false
    let zdroj = this.rt
    patra.forEach((p, i) => { const u = this.dolu.uniforms; u.uM.value = zdroj.texture; u.uP.value.set(1 / zdroj.width, 1 / zdroj.height); u.uPrah.value = i ? 0 : 0.85; this.pruchod(this.dolu, p); zdroj = p })
    for (let i = patra.length - 1; i > 0; i--) { const u = this.nahoru.uniforms; u.uM.value = patra[i].texture; u.uP.value.set(1 / patra[i].width, 1 / patra[i].height); u.uV.value = 0.72; this.pruchod(this.nahoru, patra[i - 1]) }
    const u = this.slozit.uniforms; u.uM.value = this.rt.texture; u.uB.value = patra[0]?.texture ?? null; u.uS.value = patra.length ? this.sila : 0; u.uSnim.value = snimek % 61
    this.pruchod(this.slozit, null); r.autoClear = ac
  }
  uvolni() { this.rt?.dispose(); this.rt = null; for (const p of this.patra) p.dispose(); this.patra = [] }
  znicit() { this.uvolni(); this.dolu.dispose(); this.nahoru.dispose(); this.slozit.dispose(); this.q.geometry.dispose() }
}
