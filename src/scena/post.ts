/**
 * Dokončení obrazu: HDR cíl s vyhlazením, záře po patrech, sluneční paprsky stíněné hloubkou, automatická expozice,
 * lom na tlakových vlnách, hloubka ostrosti v detailu, barevná korekce, vinětace a zrno.
 */
import * as T from 'three'

const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
export interface Optika {
  /** poloha slunce v obraze 0..1 a jak moc má svítit do objektivu (0 = za námi nebo zakryté) */
  slunce: T.Vector2; paprsky: number
  /** x, y středu 0..1, poloměr v násobcích výšky, síla lomu */
  vlny: T.Vector4[]
  /** vzdálenost ostrosti, poloviční hloubka ostrosti, síla 0..1 */
  ostrost: T.Vector3
  /** odstín stínů, odstín světel, sytost */
  stiny: T.Color; svetla: T.Color; sytost: number
}
export function novaOptika(): Optika {
  return { slunce: new T.Vector2(), paprsky: 0, vlny: Array.from({ length: 3 }, () => new T.Vector4()), ostrost: new T.Vector3(500, 200, 0), stiny: new T.Color(1, 1, 1), svetla: new T.Color(1, 1, 1), sytost: 1.06 }
}

export class Post {
  private rt: T.WebGLRenderTarget | null = null
  private patra: T.WebGLRenderTarget[] = []
  private papr: T.WebGLRenderTarget[] = []
  private mekke: T.WebGLRenderTarget[] = []
  private expo: T.WebGLRenderTarget[] = []
  private s = new T.Scene(); private k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private q: T.Mesh
  private m: Record<'dolu' | 'nahoru' | 'maska' | 'rozmaz' | 'disk' | 'expo' | 'slozit', T.ShaderMaterial>
  sila = 0.62
  readonly optika = novaOptika()
  constructor(private r: T.WebGLRenderer) {
    const mat = (fs: string, uniforms: Record<string, T.IUniform>, o: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: 'varying vec2 vU; ' + fs, uniforms, ...o })
    const tx = () => ({ value: null as T.Texture | null })
    this.m = {
      // 13 vzorků, první průchod propustí jen to, co opravdu svítí
      dolu: mat(`uniform sampler2D uM; uniform vec2 uP; uniform float uPrah; vec3 c(float x,float y){ vec3 v=min(texture2D(uM,vU+vec2(x,y)*uP).rgb,vec3(40.)); if(uPrah>0.){ float j=max(v.r,max(v.g,v.b)); v*=smoothstep(uPrah,uPrah*2.6,j)/(1.+.10*j); } return v; }
void main(){ vec3 s=c(0.,0.)*.125+(c(-2.,-2.)+c(2.,-2.)+c(-2.,2.)+c(2.,2.))*.03125+(c(-2.,0.)+c(2.,0.)+c(0.,-2.)+c(0.,2.))*.0625+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.125; gl_FragColor=vec4(s,1.); }`, { uM: tx(), uP: { value: new T.Vector2() }, uPrah: { value: 0 } }),
      nahoru: mat(`uniform sampler2D uM; uniform vec2 uP; uniform float uV; vec3 c(float x,float y){ return texture2D(uM,vU+vec2(x,y)*uP).rgb; }
void main(){ vec3 s=c(0.,0.)*.25+(c(-1.,0.)+c(1.,0.)+c(0.,-1.)+c(0.,1.))*.125+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.0625; gl_FragColor=vec4(s*uV,1.); }`, { uM: tx(), uP: { value: new T.Vector2() }, uV: { value: 1 } }, { blending: T.AdditiveBlending, transparent: true }),
      maska: mat(`uniform sampler2D uM,uH; uniform vec2 uS; uniform float uPomer; void main(){ float d=texture2D(uH,vU).r; vec2 v=(vU-uS)*vec2(uPomer,1.); float r=length(v); gl_FragColor=vec4(min(texture2D(uM,vU).rgb,vec3(9.))*step(.99999,d)*pow(max(0.,1.-r/.42),1.5),1.); }`, { uM: tx(), uH: tx(), uS: { value: new T.Vector2() }, uPomer: { value: 1 } }),
      rozmaz: mat(`uniform sampler2D uM; uniform vec2 uS; uniform float uD; void main(){ vec2 k=(uS-vU)*uD/9.; vec3 s=vec3(0.); float w=0.; vec2 u=vU+k*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int i=0;i<9;i++){ float q=1.-float(i)*.07; s+=texture2D(uM,u).rgb*q; w+=q; u+=k; } gl_FragColor=vec4(s/w,1.); }`, { uM: tx(), uS: { value: new T.Vector2() }, uD: { value: 1 } }),
      // ostré popředí se do rozmazaného pozadí nesmí rozlít, proto vzorek váží vlastní neostrost
      disk: mat(`uniform sampler2D uM,uH; uniform vec2 uP,uNF; uniform vec3 uOs; float vaha(vec2 u){ float d=texture2D(uH,u).r, z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); return .004+clamp((abs(z-uOs.x)-uOs.y)/(uOs.x*1.1),0.,1.); }
void main(){ float w=vaha(vU); vec3 s=min(texture2D(uM,vU).rgb,vec3(20.))*w; for(int i=0;i<18;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.7)/18.); vec2 u=vU+vec2(cos(a),sin(a))*q*uP; float v=vaha(u); s+=min(texture2D(uM,u).rgb,vec3(20.))*v; w+=v; } gl_FragColor=vec4(s/w,1.); }`, { uM: tx(), uH: tx(), uOs: { value: this.optika.ostrost }, uNF: { value: new T.Vector2(2, 24000) }, uP: { value: new T.Vector2() } }),
      // oko: při záplavě světla se rychle přivře, pomalu otevírá
      expo: mat(`uniform sampler2D uM,uE; uniform float uDt; void main(){ float l=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++) l+=min(8.,dot(texture2D(uM,(vec2(x,y)+.5)/4.).rgb,vec3(.3,.55,.15))); l/=16.; float cil=clamp(1.14/(1.+1.9*l),.5,1.14), e=texture2D(uE,vec2(.5)).r; if(!(e>.2&&e<2.)) e=1.; gl_FragColor=vec4(mix(e,cil,1.-exp(-uDt*(cil<e?5.:1.1))),0.,0.,1.); }`, { uM: tx(), uE: tx(), uDt: { value: 0 } }),
      slozit: mat(`uniform sampler2D uM,uB,uPa,uE,uMek,uH; uniform float uS,uSnim,uPaS,uPomer,uSyt; uniform vec4 uVl[3]; uniform vec3 uOs,uStT,uSvT; uniform vec2 uNF;
void main(){
  vec2 u=vU;
  for(int i=0;i<3;i++) if(uVl[i].w>0.){ vec2 d=(vU-uVl[i].xy)*vec2(uPomer,1.); float r=length(d)+1e-4, w=exp(-pow((r-uVl[i].z)/(.012+uVl[i].z*.07),2.)); u-=d/r*vec2(1./uPomer,1.)*w*uVl[i].w; }
  vec3 c=texture2D(uM,u).rgb;
  #ifdef HLOUBKA
  if(uOs.z>0.){ float d=texture2D(uH,u).r, z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); float k=clamp((abs(z-uOs.x)-uOs.y)/(uOs.x*1.1),0.,1.)*uOs.z; c=mix(c,texture2D(uMek,u).rgb,k); }
  c+=texture2D(uPa,u).rgb*uPaS;
  #endif
  c+=texture2D(uB,u).rgb*uS;
  vec2 v=(vU-.5)*vec2(1.,.92); c*=1.-.62*pow(dot(v,v)*2.,1.5);
  #ifdef OKO
  c*=texture2D(uE,vec2(.5)).r;
  #endif
  float l=dot(c,vec3(.3,.55,.15)); c=max(mix(vec3(l),c,uSyt),0.); c*=mix(uStT,uSvT,smoothstep(0.,.55,l));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float n=fract(sin(dot(gl_FragCoord.xy+uSnim*7.3,vec2(12.9898,78.233)))*43758.5453); gl_FragColor.rgb+=(n-.5)*.014*(1.-.5*l); }`, {
        uM: tx(), uB: tx(), uPa: tx(), uE: tx(), uMek: tx(), uH: tx(), uS: { value: 0.5 }, uSnim: { value: 0 }, uPaS: { value: 0 }, uPomer: { value: 1 }, uSyt: { value: 1 },
        uVl: { value: this.optika.vlny }, uOs: { value: this.optika.ostrost }, uStT: { value: this.optika.stiny }, uSvT: { value: this.optika.svetla }, uNF: { value: new T.Vector2(2, 24000) },
      }),
    }
    this.q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.m.slozit)
    this.q.frustumCulled = false; this.s.add(this.q)
  }
  velikost(w: number, h: number, kvalita: 0 | 1 | 2) {
    this.uvolni()
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter } as const
    const cil = (d: number) => new T.WebGLRenderTarget(Math.max(2, Math.floor(w / d)), Math.max(2, Math.floor(h / d)), { ...o, depthBuffer: false })
    this.rt = new T.WebGLRenderTarget(w, h, { ...o, samples: kvalita === 2 ? 4 : kvalita === 1 ? 2 : 0 })
    if (kvalita === 2) {
      this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
      this.papr = [cil(3), cil(3)]; this.mekke = [cil(2), cil(2)]
    }
    for (let i = 0; i < [0, 4, 6][kvalita]; i++) this.patra.push(cil(2 << i))
    if (kvalita) this.expo = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { ...o, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }))
    const d: Record<string, number> = {}; if (kvalita === 2) d.HLOUBKA = 1; if (kvalita) d.OKO = 1
    this.m.slozit.defines = d; this.m.slozit.needsUpdate = true
  }
  private pruchod(m: T.ShaderMaterial, cil: T.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(cil); this.r.render(this.s, this.k) }
  vykresli(scena: T.Scene, kam: T.PerspectiveCamera, snimek: number, dt: number) {
    const { r, patra, m, rt, optika: o } = this
    if (!rt) return
    r.setRenderTarget(rt); r.render(scena, kam)
    const ac = r.autoClear; r.autoClear = false
    const pomer = rt.width / rt.height
    let zdroj = rt
    patra.forEach((p, i) => { const u = m.dolu.uniforms; u.uM.value = zdroj.texture; u.uP.value.set(1 / zdroj.width, 1 / zdroj.height); u.uPrah.value = i ? 0 : 1.05; this.pruchod(m.dolu, p); zdroj = p })
    if (this.expo.length) { const u = m.expo.uniforms; u.uM.value = zdroj.texture; u.uE.value = this.expo[0].texture; u.uDt.value = dt; this.pruchod(m.expo, this.expo[1]); this.expo.reverse() }
    for (let i = patra.length - 1; i > 0; i--) { const u = m.nahoru.uniforms; u.uM.value = patra[i].texture; u.uP.value.set(1 / patra[i].width, 1 / patra[i].height); u.uV.value = 0.78; this.pruchod(m.nahoru, patra[i - 1]) }
    const u = m.slozit.uniforms
    if (this.papr.length && o.paprsky > 0.01) {
      const a = m.maska.uniforms; a.uM.value = rt.texture; a.uH.value = rt.depthTexture; a.uS.value.copy(o.slunce); a.uPomer.value = pomer; this.pruchod(m.maska, this.papr[0])
      const b = m.rozmaz.uniforms; b.uS.value.copy(o.slunce)
      b.uM.value = this.papr[0].texture; b.uD.value = 0.78; this.pruchod(m.rozmaz, this.papr[1])
      b.uM.value = this.papr[1].texture; b.uD.value = 0.78 / 9; this.pruchod(m.rozmaz, this.papr[0])
      u.uPa.value = this.papr[0].texture; u.uPaS.value = o.paprsky
    } else u.uPaS.value = 0
    if (this.mekke.length && o.ostrost.z > 0.01) {
      const a = m.disk.uniforms, k = rt.height / 720; a.uH.value = rt.depthTexture; a.uNF.value.set(kam.near, kam.far); a.uM.value = rt.texture; a.uP.value.set(5 * k / rt.width, 5 * k / rt.height); this.pruchod(m.disk, this.mekke[0])
      a.uM.value = this.mekke[0].texture; a.uP.value.multiplyScalar(0.55); this.pruchod(m.disk, this.mekke[1]); u.uMek.value = this.mekke[1].texture
    }
    u.uM.value = rt.texture; u.uB.value = patra[0]?.texture ?? null; u.uE.value = this.expo[0]?.texture ?? null; u.uH.value = rt.depthTexture
    u.uS.value = patra.length ? this.sila * (6 / (patra.length + 2)) * 0.55 : 0; u.uSnim.value = snimek % 61; u.uPomer.value = pomer; u.uSyt.value = o.sytost; u.uNF.value.set(kam.near, kam.far)
    this.pruchod(m.slozit, null); r.autoClear = ac
  }
  uvolni() {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null
    for (const p of [...this.patra, ...this.papr, ...this.mekke, ...this.expo]) p.dispose()
    this.patra = []; this.papr = []; this.mekke = []; this.expo = []
  }
  znicit() { this.uvolni(); for (const x of Object.values(this.m)) x.dispose(); this.q.geometry.dispose() }
}
