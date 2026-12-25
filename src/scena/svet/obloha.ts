/** Pozadí: mlhovina, hvězdy, slunce s odleskem a planeta s atmosférou. Textury z public/svet, náhradou výpočet. */
import * as T from 'three'
import type { Misto } from '../../jadro/typy'
import { GLSL_KONEC, type Sdilene } from '../sdilene'

const ZAKLAD = (import.meta.env?.BASE_URL ?? '/') + 'svet/'
export interface Tema { obloha: number; planeta: number; slunce: T.Vector3; barvaSlunce: number; stred: T.Vector3; polomer: number; atmosfera: number; odstin: number; prstence: boolean; c: [number, number, number]; druh: number }
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
/** Slunce leží v nejjasnějším místě oblohy. Planeta je malá, dole u pravého okraje přehledu a k hráči noční stranou: svítí jen srpek. */
const DOLE = V(0.30, -0.70, -0.65).normalize()
const S1 = V(0.90, 0.10, 0.42), S2 = V(0.76, -0.07, -0.64), S3 = V(0.56, 0.17, 0.81)
const dal = (km: number) => DOLE.clone().multiplyScalar(km)
export const TEMATA: Record<Misto, Tema> = {
  zeme: { obloha: 1, planeta: 1, slunce: S1, barvaSlunce: 0xfff0da, stred: dal(9000), polomer: 2050, atmosfera: 0x4a98ff, odstin: 0xffffff, prstence: false, c: [0x1d3f7a, 0x3a2a66, 0x0f5a62], druh: 0 },
  jupiter: { obloha: 2, planeta: 2, slunce: S2, barvaSlunce: 0xffe2c0, stred: dal(9000), polomer: 2150, atmosfera: 0xff9a5a, odstin: 0xffffff, prstence: false, c: [0x6a341d, 0x3a2a66, 0x4a1d2a], druh: 1 },
  // Mars a Saturn zatím nemají vlastní textury: přebarvená ledová planeta a plynný obr
  mars: { obloha: 3, planeta: 3, slunce: S3, barvaSlunce: 0xf2f4ff, stred: dal(9000), polomer: 1950, atmosfera: 0xe8804a, odstin: 0xd0683c, prstence: false, c: [0x14505a, 0x24306a, 0x2a4a5a], druh: 2 },
  saturn: { obloha: 1, planeta: 2, slunce: S1, barvaSlunce: 0xfff0da, stred: dal(9600), polomer: 1500, atmosfera: 0xe8c88a, odstin: 0xf0dcae, prstence: true, c: [0x1d3f7a, 0x3a2a66, 0x0f5a62], druh: 1 },
}

const GLSL_SUM = /* glsl */ `
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
vec3 smer(vec2 u){ float f=(u.x-.5)*6.2831853, t=(u.y-.5)*3.14159265; return vec3(cos(t)*sin(f),sin(t),-cos(t)*cos(f)); }`
const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }'

/** Spočítá texturu jednou v grafice (sférické rozvinutí). */
function upec(r: T.WebGLRenderer, w: number, h: number, fs: string, uniforms: Record<string, T.IUniform>): T.WebGLRenderTarget {
  const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })
  rt.texture.wrapS = T.RepeatWrapping
  const s = new T.Scene(), k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false })
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q)
  const stary = r.getRenderTarget(); r.setRenderTarget(rt); r.render(s, k); r.setRenderTarget(stary)
  m.dispose(); q.geometry.dispose()
  return rt
}

const nahravac = new T.TextureLoader()
async function textura(jmeno: string, srgb = true): Promise<T.Texture | null> {
  try {
    // hlavičkou ověříme, že nejde o náhradní HTML stránku
    const t = await nahravac.loadAsync(ZAKLAD + jmeno)
    if (srgb) t.colorSpace = T.SRGBColorSpace
    t.wrapS = T.RepeatWrapping; t.anisotropy = 4
    return t
  } catch { return null }
}

const GLSL_UV = /* glsl */ `vec2 rozvin(vec3 d){ return vec2(atan(d.x,-d.z)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5); }`

export class Obloha {
  readonly skupina = new T.Group()
  tema: Tema = TEMATA.zeme
  misto: Misto = 'zeme'
  private nebe: T.Mesh; private hvezdy: T.Points; private slunce: T.Mesh; private odlesky: T.Mesh
  private prstenec: T.Mesh; private planeta: T.Mesh; private atmo: T.Mesh
  private uN = { uM: { value: null as T.Texture | null }, uJas: { value: 1 }, uOdm: { value: 0 } }
  private uP: Record<string, T.IUniform>
  private rt: T.WebGLRenderTarget[] = []
  private uS = { uB: { value: new T.Color() }, uPom: { value: 1 }, uVid: { value: 1 } }
  private uO = { uPoz: { value: new T.Vector2() }, uPom: { value: 1 }, uS: { value: 0 }, uB: { value: new T.Color() } }
  constructor(private r: T.WebGLRenderer, private sd: Sdilene, private kvalita: number) {
    this.nebe = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, uniforms: this.uN,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D uM; uniform float uJas,uOdm; varying vec3 vD; ${GLSL_UV}
void main(){ vec3 d=normalize(vD); vec2 u=rozvin(d); vec3 c=textureLod(uM,u,0.).rgb; if(uOdm>.5) c*=c; c*=uJas; c/=1.+7.*max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
    }))
    this.nebe.renderOrder = -10
    // hvězdy: ostré body navrch
    const n = [900, 1800, 3000][kvalita], a = new Float32Array(n * 3), b = new Float32Array(n * 3); let s = 77; const R = () => (s = (s * 48271) % 2147483647) / 2147483647
    for (let i = 0; i < n; i++) {
      const y = R() * 2 - 1, f = R() * 6.283, w = Math.sqrt(1 - y * y), v = 0.10 + R() ** 7 * 1.5, t = R()
      a.set([Math.cos(f) * w, y, Math.sin(f) * w], i * 3); b.set([v * (0.8 + t * 0.35), v * 0.95, v * (1.2 - t * 0.35)], i * 3)
    }
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.BufferAttribute(a, 3)); hg.setAttribute('barva', new T.BufferAttribute(b, 3))
    this.hvezdy = new T.Points(hg, new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { uR: { value: 1 } },
      vertexShader: 'attribute vec3 barva; uniform float uR; varying vec3 vC; void main(){ vC=barva; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_PointSize=uR*(1.3+min(1.8,length(barva)*1.3)); }',
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; gl_FragColor=vec4(vC*(1.-r),1.); ${GLSL_KONEC}}`,
    }))
    this.hvezdy.renderOrder = -9
    const ctv = new T.PlaneGeometry(2, 2)
    // sluneční kotouč se září
    this.slunce = new T.Mesh(ctv, new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: { ...this.uS, uD: sd.uSlunce },
      vertexShader: 'uniform vec3 uD; uniform float uPom; varying vec2 vU; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(uD,0.); v=vec4(v.xyz+vec3(position.xy*.62,0.),1.); vec4 p=projectionMatrix*v; gl_Position=p.xyww; }',
      fragmentShader: `uniform vec3 uB; uniform float uVid; varying vec2 vU; void main(){ float r=length(vU); if(r>1.)discard; float k=smoothstep(.026,.019,r)*8.; float z=.0065/(r*r+.0055)*pow(1.-r,3.); float a=atan(vU.y,vU.x); z*=.92+.08*sin(a*14.+1.3)*sin(a*5.); gl_FragColor=vec4((uB*z+mix(uB,vec3(1.),.7)*k)*uVid,1.); ${GLSL_KONEC}}`,
    }))
    this.slunce.renderOrder = -8
    // odlesk v objektivu: řada kotoučků na spojnici slunce–střed obrazu
    const og = new T.InstancedBufferGeometry(); og.setAttribute('position', ctv.attributes.position); og.setIndex(ctv.index)
    og.setAttribute('iK', new T.InstancedBufferAttribute(new Float32Array([0, 1.15, 0, 0.5, 0.35, 0.055, 1, 0.16, 0.62, 0.028, 1, 0.22, 1.25, 0.11, 1, 0.10, 1.55, 0.05, 1, 0.2, 1.9, 0.19, 1, 0.07]), 4)); og.instanceCount = 6
    this.odlesky = new T.Mesh(og, new T.ShaderMaterial({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: this.uO,
      vertexShader: 'attribute vec4 iK; uniform vec2 uPoz; uniform float uPom; varying vec2 vU; varying vec2 vK; void main(){ vU=position.xy; vK=iK.zw; vec2 s=iK.z<.5?vec2(iK.y,iK.y*.012):vec2(iK.y); gl_Position=vec4(uPoz*(1.-iK.x)+position.xy*s*vec2(1./uPom,1.),0.,1.); }',
      fragmentShader: `uniform float uS; uniform vec3 uB; varying vec2 vU,vK; void main(){ float r=length(vU); if(r>1.)discard; float k=vK.x<.5?exp(-abs(vU.x)*3.5)*(1.-vU.y*vU.y)*(1.-r):smoothstep(1.,.9,r)*(.35+.65*r*r*r); gl_FragColor=vec4(mix(uB,vec3(.4,.7,1.),vK.x*.5)*k*vK.y*uS,1.); ${GLSL_KONEC}}`,
    }))
    this.odlesky.renderOrder = 20
    this.uP = {
      uSlunce: { value: new T.Vector3(1, 0, 0) }, uSlunceBarva: sd.uSlunceBarva, uMapa: { value: null }, uMraky: { value: null }, uMaMraky: { value: 0 }, uOdm: { value: 0 }, uAtm: { value: new T.Color() }, uOtoc: { value: 0 }, uVoda: { value: 0 }, uOdstin: { value: new T.Color(1, 1, 1) },
    }
    this.planeta = new T.Mesh(new T.SphereGeometry(1, kvalita ? 128 : 80, kvalita ? 80 : 48), new T.ShaderMaterial({
      uniforms: this.uP,
      vertexShader: 'varying vec3 vN,vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `uniform sampler2D uMapa,uMraky; uniform float uMaMraky,uOdm,uOtoc,uVoda; uniform vec3 uSlunce,uSlunceBarva,uAtm,uOdstin; varying vec3 vN,vW; ${GLSL_UV}
vec2 uvO(vec3 n,float o){ float c=cos(o),s=sin(o); return rozvin(vec3(n.x*c-n.z*s,n.y*.94+n.z*.0,n.x*s+n.z*c)); }
vec4 ctiM(sampler2D t, vec2 u){ // bez švu na poledníku
  vec2 dx=dFdx(u),dy=dFdy(u); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); return textureGrad(t,u,dx,dy); }
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
  vec2 u=uvO(N,uOtoc); vec4 m=ctiM(uMapa,u); vec3 b=m.rgb; if(uOdm>.5) b*=b; b*=uOdstin;
  float l=dot(N,uSlunce), den=smoothstep(-.12,.45,l);
  float mr=0., st=0.;
  if(uMaMraky>.5){ mr=ctiM(uMraky,uvO(N,uOtoc*1.3)).r; vec3 T1=normalize(uSlunce-N*l); st=ctiM(uMraky,uvO(normalize(N+T1*.006),uOtoc*1.3)).r; }
  else if(uOdm>.5) mr=m.a;
  vec3 H=normalize(V+uSlunce); float voda=uVoda*smoothstep(.0,.06,b.b-max(b.r,b.g*.92));
  vec3 c=b*(1.-.55*st)*den*uSlunceBarva*.62;
  c+=uSlunceBarva*voda*pow(max(dot(N,H),0.),60.)*.35*(1.-mr);
  c=mix(c,vec3(.72,.76,.82)*den*uSlunceBarva*.5,mr*.85);
  float f=1.-max(dot(N,V),0.);
  c=mix(c,uAtm*den*.62,pow(f,2.6)*.8); c+=uAtm*pow(f,5.)*den*.35;
  c+=b*.012+vec3(1.,.45,.15)*exp(-pow((l+.02)*9.,2.))*.035;
  c*=.42;
  gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
    }))
    this.planeta.renderOrder = -7
    this.atmo = new T.Mesh(this.planeta.geometry, new T.ShaderMaterial({
      uniforms: this.uP, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 vN,vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 uSlunce,uAtm; varying vec3 vN,vW; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); float k=max(0.,-dot(N,V)); float d=smoothstep(-.35,.5,dot(N,uSlunce)); float a=pow(clamp(k*3.6,0.,1.),2.4); gl_FragColor=vec4(uAtm*a*d*.55,1.); ${GLSL_KONEC}}`,
    }))
    this.atmo.renderOrder = -6
    this.prstenec = new T.Mesh(new T.RingGeometry(1.22, 2.3, kvalita ? 160 : 96, 1), new T.ShaderMaterial({
      uniforms: this.uP, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: 'varying float vR; varying vec3 vP,vS; void main(){ vR=length(position.xy); vP=mat3(modelMatrix)*position/length(modelMatrix[0].xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uSlunce,uSlunceBarva; varying float vR; varying vec3 vP; float p(float x){ return fract(sin(floor(x)*91.7)*4375.5); }
void main(){ float x=(vR-1.22)/1.08; float h=.55+.25*p(x*46.)+.2*p(x*131.); h*=smoothstep(0.,.10,x)*smoothstep(1.,.93,x)*(1.-.92*smoothstep(.62,.635,x)*smoothstep(.70,.685,x))*mix(.55,1.,smoothstep(.22,.30,x));
 float b=dot(vP,uSlunce), d=length(vP-uSlunce*b), stin=b<0.?smoothstep(.96,1.04,d):1.; gl_FragColor=vec4(vec3(.34,.28,.20)*uSlunceBarva*.34*stin,h*.72); ${GLSL_KONEC}}`,
    }))
    this.prstenec.rotation.set(-1.05, 0.42, 0); this.prstenec.renderOrder = -5
    this.skupina.add(this.nebe, this.hvezdy, this.slunce, this.odlesky, this.planeta, this.atmo, this.prstenec)
    this.skupina.traverse((o) => { o.frustumCulled = false })
  }

  async nastav(misto: Misto, kvalita: number) {
    this.kvalita = kvalita
    this.misto = misto
    const t = (this.tema = TEMATA[misto] ?? TEMATA.zeme)
    this.sd.uSlunce.value.copy(t.slunce).normalize()
    const b = new T.Color(t.barvaSlunce); this.sd.uSlunceBarva.value.copy(b).multiplyScalar(2.1); this.uS.uB.value.copy(b); this.uO.uB.value.copy(b)
    this.uP.uAtm.value.setHex(t.atmosfera); this.uP.uOdstin.value.setHex(t.odstin); this.prstenec.visible = t.prstence
    this.prstenec.position.copy(t.stred); this.prstenec.scale.setScalar(t.polomer); this.prstenec.updateMatrixWorld()
    for (const [m, k] of [[this.planeta, 1], [this.atmo, 1.055]] as const) { m.position.copy(t.stred); m.scale.setScalar(t.polomer * k) }
    // vlastní světlo planety: skoro proti pohledu z bojiště, ať je vidět jen srpek
    this.v.copy(t.stred).normalize(); const sl = this.uP.uSlunce.value as T.Vector3
    sl.copy(t.slunce).normalize(); sl.addScaledVector(this.v, -sl.dot(this.v)).normalize().multiplyScalar(0.87).addScaledVector(this.v, 0.5)
    this.planeta.updateMatrixWorld(); this.atmo.updateMatrixWorld()
    this.upecNahradu()
    const m = kvalita < 2 ? '-m' : ''
    const [o, p, mr] = await Promise.all([textura(`obloha-${t.obloha}${m}.jpg`), textura(`planeta-${t.planeta}.jpg`), t.planeta === 2 ? null : textura(`planeta-${t.planeta}-mraky.jpg`, false)])
    if (this.tema !== t) return
    if (o) { o.generateMipmaps = false; o.minFilter = T.LinearFilter; this.uN.uM.value = o; this.uN.uOdm.value = 0; this.uN.uJas.value = 1.1 }
    if (p) { this.uP.uMapa.value = p; this.uP.uOdm.value = 0; this.uP.uMraky.value = mr; this.uP.uMaMraky.value = mr ? 1 : 0 }
  }
  /** Výpočet náhradních textur; volá se i po obnovení ztraceného kontextu. */
  upecNahradu() {
    for (const x of this.rt) x.dispose()
    const t = this.tema, w = this.kvalita === 2 ? 2048 : 1024, c = t.c.map((x) => { const q = new T.Color(x); return new T.Vector3(q.r, q.g, q.b) })
    const o = upec(this.r, w, w / 2, `varying vec2 vU; uniform vec3 uC[3]; ${GLSL_SUM} void main(){ vec3 d=smer(vU);
 float w=fbm(d*1.6+4.); float n=fbm(d*2.1+w*1.8), m=fbm(d*3.4-w*1.3+7.), t=fbm(d*6.+n*2.);
 float pas=exp(-pow(d.y*1.5+.25*(w-.5)*4.,2.)); vec3 c=vec3(.0016,.0026,.0052);
 c+=uC[0]*pow(smoothstep(.36,.80,n),1.6)*(.20+.75*pas); c+=uC[1]*pow(smoothstep(.42,.80,m),1.7)*(.15+.65*pas); c+=uC[2]*pow(smoothstep(.40,.85,fbm(d*2.6+n+13.)),2.)*.5;
 c*=mix(1.,.28,smoothstep(.42,.66,t)*pas); gl_FragColor=vec4(sqrt(c*.62)+(h3(vec3(gl_FragCoord.xy,3.))-.5)/255.,1.); }`, { uC: { value: c } })
    const p = upec(this.r, w, w / 2, `varying vec2 vU; uniform float uD; ${GLSL_SUM} void main(){ vec3 d=smer(vU); vec3 c; float mr=0.;
 float w=fbm(d*2.3+2.), n=fbm(d*3.1+w*1.4), j=fbm(d*11.+n*2.);
 if(uD<.5){ float z=smoothstep(.50,.53,n+j*.08-.03); vec3 more=mix(vec3(.012,.035,.075),vec3(.03,.10,.15),smoothstep(.40,.52,n)); vec3 zem=mix(vec3(.06,.09,.035),vec3(.20,.15,.085),smoothstep(.45,.62,j+(n-.5))); zem=mix(zem,vec3(.6,.64,.68),smoothstep(.70,.80,abs(d.y)+j*.15)); c=mix(more,zem,z);
  mr=smoothstep(.48,.72,fbm(d*4.2+vec3(w*2.4,0.,n))); mr*=.6+.4*j; }
 else if(uD<1.5){ float y=d.y*9.+(w-.5)*2.6+(j-.5)*.5; float a=.5+.5*sin(y), b=.5+.5*sin(y*2.7+1.7); c=mix(vec3(.24,.11,.05),vec3(.52,.32,.18),a); c=mix(c,vec3(.62,.50,.36),b*.45); c*=.8+.4*j; }
 else { c=mix(vec3(.16,.24,.30),vec3(.50,.60,.66),smoothstep(.38,.62,n)); c=mix(c,vec3(.07,.12,.18),smoothstep(.03,.0,abs(fbm(d*5.+w)-.5))*.8); c*=.75+.5*j; mr=smoothstep(.58,.8,fbm(d*3.6+w*2.))*.7; }
 gl_FragColor=vec4(sqrt(c),mr); }`, { uD: { value: t.druh } })
    this.rt = [o, p]
    this.uN.uM.value = o.texture; this.uN.uOdm.value = 1; this.uN.uJas.value = 1.2
    this.uP.uMapa.value = p.texture; this.uP.uOdm.value = 1; this.uP.uMaMraky.value = 0; this.uP.uVoda.value = t.druh === 0 ? 1 : 0
  }

  private v = new T.Vector3(); private w = new T.Vector3()
  snimek(kam: T.PerspectiveCamera, cas: number, r: number) {
    this.uP.uOtoc.value = cas * 0.0006
    ;(this.hvezdy.material as T.ShaderMaterial).uniforms.uR.value = r
    // slunce za planetou?
    const s = this.sd.uSlunce.value, t = this.tema, k = this.v.copy(t.stred).sub(kam.position), b = k.dot(s), d = Math.sqrt(Math.max(0, k.lengthSq() - b * b))
    const vid = b < 0 ? 1 : T.MathUtils.smoothstep(d, t.polomer * 0.985, t.polomer * 1.02)
    this.uS.uVid.value = vid
    const p = this.w.copy(kam.position).addScaledVector(s, 1000).project(kam)
    const pred = this.v.copy(s).applyQuaternion(kam.quaternion.clone().invert()).z < 0
    const kraj = Math.max(Math.abs(p.x), Math.abs(p.y)), sila = pred ? vid * (1 - T.MathUtils.smoothstep(kraj, 0.8, 1.15)) : 0
    this.uO.uS.value = sila * 0.26; this.odlesky.visible = sila > 0.01
    this.uO.uPoz.value.set(p.x, p.y); this.uO.uPom.value = kam.aspect
  }
  znicit() { for (const x of this.rt) x.dispose(); this.skupina.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose() }) }
}
