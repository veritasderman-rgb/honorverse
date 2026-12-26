/**
 * Objemové mraky prachu a plynu: kolem polí asteroidů, řídké cáry přes bojiště, u Saturnu vrstva ledu v rovině prstenců.
 * Hustota a zastínění od slunce leží předem ve 3D textuře (hustota, propustnost ke slunci, propustnost k planetě),
 * každý snímek se jí projde paprskem v polovičním rozlišení. Slunce stíní i stínová mapa, proto mezi loděmi vznikají paprsky,
 * a stín planety. Šum kroku uhladí skládání s minulými snímky.
 */
import * as T from 'three'
import type { Misto, Pole } from '../../jadro/typy'
import { GLSL_BOD, GLSL_TLAK, type Sdilene } from '../sdilene'
import type { PrachBitvy } from './nebe'
import { GLSL_STIN_PLANETY } from './obloha'

const N = 64, X = 96, Y = 48, MAX_POLI = 10
/** o kolik je střed vrstvy ledu pod středem bojiště */
export const VRSTVA_LEDU = 46
/** polovina krychle, ve které mraky jsou */
const PUL = new T.Vector3(1250, 520, 1250)
const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
/** barva prachu (kolik světla vrátí) a hustota řídkých cárů nad bojištěm */
/** `drob` = jak moc drobná kresba okusuje okraje, vrstva ledu je hladší */
const DRUH: Record<Misto, { barva: [number, number, number]; cary: number; led: number; drob?: number; hust: number }> = {
  zeme: { barva: [0.78, 0.76, 0.74], cary: 0.010, led: 0, hust: 0.34 }, mars: { barva: [0.84, 0.70, 0.58], cary: 0.018, led: 0, hust: 0.34 },
  jupiter: { barva: [0.86, 0.80, 0.70], cary: 0.014, led: 0, hust: 0.34 }, saturn: { barva: [0.86, 0.90, 0.95], cary: 0, led: 1, drob: 0.42, hust: 0.42 },
}

/** Dlaždice šumu 64³: r oblá mračna, g jemné chuchvalce, b vlákna. Vznikne na grafice při prvním použití. */
const FS_SUM = /* glsl */ `
uniform float uZ; varying vec2 vU;
vec3 h3(vec3 p, float n){ p=mod(p,n); p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float grad(vec3 p, float n){ vec3 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); float s=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,k>>2); vec3 g=h3(i+o,n)*2.-1.; vec3 w=mix(1.-u,u,o); s+=dot(g,f-o)*w.x*w.y*w.z; } return s; }
float bun(vec3 p, float n){ vec3 i=floor(p), f=p-i; float d=1.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 o=vec3(x,y,z), q=o+h3(i+o,n)-f; d=min(d,dot(q,q)); } return 1.-sqrt(d); }
void main(){ vec3 p=vec3(vU,uZ);
  float a=grad(p*4.,4.)*.55+grad(p*8.,8.)*.28+grad(p*16.,16.)*.14, b=bun(p*4.,4.)*.55+bun(p*8.,8.)*.3+bun(p*16.,16.)*.15;
  float c=1.-abs(grad(p*5.+3.,5.)*1.6+grad(p*10.,10.)*.7);
  gl_FragColor=vec4(clamp(.5+a*.75+(b-.55)*.35,0.,1.),b,c,1.); }`

const FS_HUST = /* glsl */ `
uniform float uZ; uniform vec3 uPul; uniform sampler3D uSum3; uniform vec4 uPole[${MAX_POLI}]; uniform float uCary, uLed; uniform vec3 uRovina, uKPlan; varying vec2 vU;
void main(){ vec3 p=(vec3(vU,uZ)*2.-1.)*uPul; float d=0.;
  vec3 vir=(texture(uSum3,p*.00105+.13).rgb-.5)*90.; vec3 n=texture(uSum3,(p+vir)*.0021).rgb, m=texture(uSum3,(p-vir)*.0052+.4).rgb;
  for(int i=0;i<${MAX_POLI};i++) if(uPole[i].w>0.){ vec3 q=(p-uPole[i].xyz)/uPole[i].w; q.y*=1.45; float r=length(q);
    d=max(d,smoothstep(.02,.75,(1.55-r)*.62+(n.r-.5)*1.9+(m.g-.55)*.75)*smoothstep(1.75,1.05,r)*(.62+.6*m.r)); }
  // cáry: dlouhé pruhy, většina prostoru zůstává prázdná
  vec3 s=(p+vir*2.2)*vec3(.00062,.0016,.00085)+.7; float f=texture(uSum3,s).r*.62+n.r*.38, v=texture(uSum3,s*2.3).b;
  d=max(d,smoothstep(.50,.80,f)*(.45+.75*v*v)*uCary*2.2);
  // vrstva ledu: tenká, s pruhy podél prstenců a shluky
  if(uLed>0.){ float h=dot(p,uRovina)+${VRSTVA_LEDU}.+sin(dot(p,uKPlan)*.006)*7.+(n.r-.5)*30., t=dot(p,uKPlan); vec3 y=cross(uRovina,uKPlan); float o=dot(p,y), pr=texture(uSum3,vec3(t*.0030+o*o*4e-8,.21,o*.00010)).r*.5+texture(uSum3,vec3(t*.0088+o*o*1.2e-7,.67,o*.00018)).r*.5;
    // hustší pruhy a mezery jako v prstencích, uvnitř shluky protažené podél dráhy
    float sh=texture(uSum3,vec3(t*.021,h*.01,o*.0042)).g; d=max(d,exp(-h*h/(26.*26.))*(.05+smoothstep(.43,.60,pr))*(.40+.8*sh)*.27*uLed); }
  vec3 k=abs(p)/uPul; d*=smoothstep(1.,.8,max(k.x,max(k.y,k.z)));
  gl_FragColor=vec4(d,0.,0.,1.); }`

const SIGMA = 0.0046
const FS_SVET = /* glsl */ `
uniform float uZ; uniform vec3 uPul, uKSl, uKPl; uniform sampler3D uHust; varying vec2 vU;
float cesta(vec3 p, vec3 s){ float t=0.; for(int i=0;i<14;i++){ float a=float(i)/14., q=(a*a*.85+a*.15+.02)*460., d=(1.7*a+.15)/14.*460.; vec3 u=(p+s*q)/uPul*.5+.5; t+=texture(uHust,u).r*d; } return exp(-t*${SIGMA}); }
void main(){ vec3 u=vec3(vU,uZ), p=(u*2.-1.)*uPul; gl_FragColor=vec4(texture(uHust,u).r,cesta(p,uKSl),cesta(p,uKPl),1.); }`

const FS_KROK = /* glsl */ `
uniform sampler2D uH; uniform highp sampler2DShadow uStin; uniform sampler3D uSvet, uSum3; uniform vec3 uPul, uSlunce, uSlunceBarva, uNebe, uPlanBarva, uBarva; uniform mat4 uStinM, uInv; uniform vec4 uStinP; uniform vec2 uNF; uniform float uSnim, uCas, uDrob, uSila;
varying vec2 vU; ${GLSL_STIN_PLANETY}${GLSL_BOD}${GLSL_TLAK}
float hg(float c, float g){ float a=1.+g*g-2.*g*c; return (1.-g*g)/(a*sqrt(a)); }
void main(){
  float d=textureLod(uH,vU,0.).r, z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));
  vec4 q=uInv*vec4(vU*2.-1.,1.,1.); vec3 rd=normalize(q.xyz/q.w), ro=cameraPosition; float cz=dot(rd,-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z));
  vec3 i=1./rd, a=(-uPul-ro)*i, b=(uPul-ro)*i, mi=min(a,b), ma=max(a,b); float t0=max(1.,max(mi.x,max(mi.y,mi.z))), t1=min(d>=.99999?1e5:z/cz,min(ma.x,min(ma.y,ma.z)));
  if(t1<=t0){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSnim*.61803399), n=float(KROKU), c=dot(rd,uSlunce);
  // prach svítí hlavně proti slunci, trochu i zpátky; druhý, měkčí člen nahrazuje opakovaný rozptyl
  float f1=(.68*hg(c,.68)+.32*hg(c,-.22))*.25, f2=(.7*hg(c,.30)+.3)*.25;
  vec3 L=vec3(0.); float P=1., dl=t1-t0, k=min(1.,900./dl); // u kamery hustší krok
  for(int s=0;s<KROKU;s++){
    float u0=float(s)/n, u1=float(s+1)/n; u0=mix(u0*u0,u0,k); u1=mix(u1*u1,u1,k); float ds=(u1-u0)*dl, t=t0+mix(u0,u1,j)*dl; vec3 p=ro+rd*t, ph=p-tlak(p,uCas,0.), uv=ph/uPul*.5+.5;
    vec4 m=textureLod(uSvet,uv,0.); if(m.r<.006) continue;
    // drobná kresba okusuje okraje; dál od kamery není vidět
    float bl=exp(-t*.0011); vec3 vi=vec3(uCas*.0011,uCas*.0003,-uCas*.0008); vec3 e=textureLod(uSum3,ph*.0093+vi,0.).rgb; float x=(1.-e.g)*.75+(1.-e.r)*.35; if(bl>.25){ float e2=textureLod(uSum3,ph*.031-vi*2.,0.).g; x+=(.55-e2)*.55*bl; }
    float h=max(0.,m.r-x*uDrob*(1.-m.r*.55)*min(1.,m.r*m.r*9.+m.r*.8)); if(h<.002) continue;
    float ex=h*${SIGMA}*uSila, sl=1.;
    if(uStinP.y>.5){ vec3 w=(uStinM*vec4(p,1.)).xyz; vec2 kr=abs(w.xy-.5); float o=max(kr.x,kr.y); if(o<.5&&w.z<1.) sl=mix(texture(uStin,w),1.,smoothstep(.42,.5,o)); }
    vec3 S=uSlunceBarva*stinPlanety(p)*sl, B=vec3(0.);
    for(int l=0;l<SVETEL;l++){ vec3 v=uSv[l].xyz-p; B+=uSvB[l]*utlum(v,uSv[l].w)*exp(-length(v)*m.r*${SIGMA}); }
    vec3 J=S*(m.g*f1+pow(m.g,.35)*f2*.55)+(uPlanBarva*m.b*.55+uNebe*2.)+B*.30;
    float pr=exp(-ex*ds); L+=P*(1.-pr)*J; P*=pr; if(P<.02) break;
  }
  gl_FragColor=vec4(L*uBarva,P);
}`

const FS_CAS = /* glsl */ `
uniform sampler2D uM, uMin, uH; uniform mat4 uZpet; uniform vec2 uP, uNF; uniform float uVaha; varying vec2 vU;
void main(){ vec4 s=vec4(0.), a=vec4(1e6), b=vec4(-1e6), k=vec4(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 v=texture2D(uM,vU+vec2(x,y)*uP); s+=v*(x==0?2.:1.)*(y==0?2.:1.)/16.; k+=v*v/9.; a=min(a,v); b=max(b,v); }
  // hloubka mraku se neukládá; vezme se bod v polovině cesty bojištěm nebo loď, která stojí blíž
  float d=min(textureLod(uH,vU,0.).r,uNF.y*(1./uNF.x-1./700.)/(uNF.y/uNF.x-1.)); vec4 q=uZpet*vec4(vU*2.-1.,d*2.-1.,1.); vec2 u=q.xy/q.w*.5+.5;
  float w=uVaha*step(0.,min(u.x,u.y))*step(max(u.x,u.y),1.); vec4 h=texture2D(uMin,u); vec4 st=(b-a)*.35+1e-3; h=clamp(h,min(a,s-st)-st*.5,max(b,s+st)+st*.5); gl_FragColor=mix(s,h,w); }`

export class Objem {
  private sum: T.WebGL3DRenderTarget | null = null; private hust: T.WebGL3DRenderTarget | null = null; private svet: T.WebGL3DRenderTarget | null = null
  private cile: T.WebGLRenderTarget[] = []; private pul = PUL.clone()
  private s = new T.Scene(); private k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private q: T.Mesh
  private mSum: T.ShaderMaterial; private mHust: T.ShaderMaterial; private mSvet: T.ShaderMaterial; private mKrok: T.ShaderMaterial; private mCas: T.ShaderMaterial
  private zdroj: { pole: Pole[]; misto: Misto; navic?: PrachBitvy } | null = null; private vrstva = 0; private ceka = 0; private slunceTed = new T.Vector3(0, 0, 0)
  private nyni = new T.Matrix4(); private min = new T.Matrix4(); private minP = new T.Vector3(1e9, 0, 0); private minS = new T.Vector3(); private v = new T.Vector3(); private snimek = 0
  zapnuto = true
  /** hustota: v boji 1, při plánování zlomek, ať je vesmír černý a svazy čitelné; přechod je plynulý */
  chci = 1; private sila = { value: 0.35 }; private hust0 = 0.35
  /** osa rotace planety a směr k ní, pro vrstvu ledu u Saturnu */
  readonly rovina = new T.Vector3(0, 1, 0)
  constructor(private sd: Sdilene, stin: Record<string, T.IUniform>) {
    const mat = (fs: string, uniforms: Record<string, T.IUniform>, defines: Record<string, number> = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: fs, uniforms, defines })
    const z = () => ({ uZ: { value: 0 }, uPul: { value: this.pul } }), uSum3 = { value: null as T.Texture | null }, uHust = { value: null as T.Texture | null }
    this.mSum = mat(FS_SUM, { uZ: { value: 0 } })
    this.mHust = mat(FS_HUST, { ...z(), uSum3, uPole: { value: Array.from({ length: MAX_POLI }, () => new T.Vector4()) }, uCary: { value: 0 }, uLed: { value: 0 }, uRovina: { value: this.rovina }, uKPlan: { value: new T.Vector3(1, 0, 0) } })
    this.mSvet = mat(FS_SVET, { ...z(), uHust, uKSl: { value: this.slunceTed }, uKPl: { value: new T.Vector3(0, -1, 0) } })
    this.mKrok = mat(FS_KROK, { ...sd, ...stin, uSum3, uH: { value: null }, uSvet: { value: null }, uPul: { value: this.pul }, uBarva: { value: new T.Vector3(1, 1, 1) }, uInv: { value: new T.Matrix4() }, uNF: { value: new T.Vector2() }, uSnim: { value: 0 }, uDrob: { value: 0.62 }, uSila: this.sila }, { SVETEL: 10, KROKU: 40 })
    this.mCas = mat(FS_CAS, { uM: { value: null }, uMin: { value: null }, uH: { value: null }, uZpet: { value: new T.Matrix4() }, uP: { value: new T.Vector2() }, uNF: { value: new T.Vector2() }, uVaha: { value: 0 } })
    this.q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.mKrok); this.q.frustumCulled = false; this.s.add(this.q)
  }
  /** `navic` = prach generovaného systému místo prachu místa */
  nastav(pole: Pole[], misto: Misto, navic?: PrachBitvy) {
    this.zdroj = { pole, misto, navic }; this.minP.set(1e9, 0, 0)
    // krychle se natáhne tak, aby v ní bylo i nejvzdálenější pole
    this.pul.copy(PUL); for (const p of pole) { this.pul.x = Math.max(this.pul.x, Math.abs(p.poloha[0]) + p.polomer * 1.8); this.pul.z = Math.max(this.pul.z, Math.abs(p.poloha[2]) + p.polomer * 1.8); this.pul.y = Math.max(this.pul.y, Math.abs(p.poloha[1]) + p.polomer * 1.5) }
    this.ceka = -1
  }
  velikost(w: number, h: number) {
    for (const c of this.cile) c.dispose()
    const d = 2, o = { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter } as const
    this.cile = [0, 1, 2].map(() => new T.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), o)); this.minP.set(1e9, 0, 0)
  }
  private kresliDo(r: T.WebGLRenderer, m: T.ShaderMaterial, cil: T.WebGLRenderTarget | T.WebGL3DRenderTarget, vrstva = 0) { this.q.material = m; r.setRenderTarget(cil as T.WebGLRenderTarget, vrstva); r.render(this.s, this.k) }
  /** Textury vzniknou až při prvním použití; světlo se po pohybu slunce přepočítá po pár vrstvách za snímek. */
  private priprav(r: T.WebGLRenderer) {
    const nova = (w: number, h: number, d: number, wrap: T.Wrapping) => { const t = new T.WebGL3DRenderTarget(w, h, d, { depthBuffer: false, format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = wrap; return t }
    if (!this.sum) {
      this.sum = nova(N, N, N, T.RepeatWrapping); this.hust = nova(X, Y, X, T.ClampToEdgeWrapping); this.svet = nova(X, Y, X, T.ClampToEdgeWrapping)
      for (let i = 0; i < N; i++) { this.mSum.uniforms.uZ.value = (i + 0.5) / N; this.kresliDo(r, this.mSum, this.sum, i) }
      this.mHust.uniforms.uSum3.value = this.sum.texture; this.mSvet.uniforms.uHust.value = this.hust!.texture; this.mKrok.uniforms.uSvet.value = this.svet!.texture
    }
    const s = this.sd.uSlunce.value, nova_ = this.ceka < 0
    if (nova_) {
      const { pole, misto, navic } = this.zdroj!, D = navic ? { ...navic, led: 0, drob: undefined } : DRUH[misto], u = this.mHust.uniforms
      ;(u.uPole.value as T.Vector4[]).forEach((v, i) => { const p = pole[i]; if (p) v.set(p.poloha[0], p.poloha[1], p.poloha[2], p.polomer); else v.w = 0 })
      u.uCary.value = D.cary; u.uLed.value = D.led; u.uKPlan.value.copy(this.sd.uPlanSmer.value).addScaledVector(this.rovina, -this.rovina.dot(this.sd.uPlanSmer.value)).normalize(); (this.mKrok.uniforms.uBarva.value as T.Vector3).fromArray(D.barva); this.mKrok.uniforms.uDrob.value = D.drob ?? 0.62; this.hust0 = D.hust
      for (let i = 0; i < X; i++) { u.uZ.value = (i + 0.5) / X; this.kresliDo(r, this.mHust, this.hust!, i) }
      this.ceka = X; this.vrstva = 0
    } else if (this.ceka === 0 && this.slunceTed.dot(s) < 0.99996) { this.ceka = X; this.vrstva = 0 }
    if (this.ceka > 0) {
      if (this.vrstva === 0) { this.slunceTed.copy(s); this.mSvet.uniforms.uKPl.value.copy(this.sd.uPlanSmer.value) }
      for (let i = nova_ ? X : 2; i > 0 && this.ceka > 0; i--) { this.mSvet.uniforms.uZ.value = (this.vrstva + 0.5) / X; this.kresliDo(r, this.mSvet, this.svet!, this.vrstva); this.vrstva++; this.ceka-- }
    }
  }
  kresli(r: T.WebGLRenderer, kam: T.PerspectiveCamera, hloubka: T.DepthTexture): T.Texture | null {
    if (!this.zapnuto || !this.zdroj || !this.cile.length) return null
    this.priprav(r); const cil = this.hust0 * this.chci; this.sila.value += (cil - this.sila.value) * 0.06
    const u = this.mKrok.uniforms, c = this.mCas.uniforms, [a, b, d] = this.cile
    // poloha kamery a pohled jdou přes pomocnou kameru, celoobrazovkový trojúhelník je nepotřebuje
    this.k.matrixAutoUpdate = false; this.k.matrixWorldAutoUpdate = false; this.k.matrixWorld.copy(kam.matrixWorld); this.k.matrixWorldInverse.copy(kam.matrixWorldInverse)
    u.uH.value = hloubka; u.uNF.value.set(kam.near, kam.far); this.snimek = (this.snimek + 1) % 64; u.uSnim.value = this.snimek
    // jen směr: projekce bez posunu, aby u vzdálených souřadnic nechyběla přesnost
    this.nyni.copy(kam.matrixWorld).setPosition(0, 0, 0); (u.uInv.value as T.Matrix4).copy(this.nyni).multiply(kam.projectionMatrixInverse)
    this.kresliDo(r, this.mKrok, a)
    // střih kamery minulost zahodí
    const smer = kam.getWorldDirection(this.v), skok = smer.dot(this.minS) < 0.97 || this.minP.distanceTo(kam.position) > 70
    this.nyni.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)
    c.uM.value = a.texture; c.uMin.value = b.texture; c.uH.value = hloubka; c.uNF.value.set(kam.near, kam.far); c.uP.value.set(1 / a.width, 1 / a.height); c.uVaha.value = skok ? 0 : 0.88; c.uZpet.value.copy(this.nyni).invert().premultiply(this.min)
    this.kresliDo(r, this.mCas, d); this.cile = [a, d, b]
    this.min.copy(this.nyni); this.minS.copy(smer); this.minP.copy(kam.position)
    return d.texture
  }
  /** Po ztrátě grafiky se všechno postaví znovu. */
  ztraceno() { this.sum = null; if (this.zdroj) this.ceka = -1 }
  znicit() { for (const c of this.cile) c.dispose(); this.sum?.dispose(); this.hust?.dispose(); this.svet?.dispose(); for (const m of [this.mSum, this.mHust, this.mSvet, this.mKrok, this.mCas]) m.dispose(); this.q.geometry.dispose() }
}
