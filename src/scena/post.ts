/**
 * Dokončení obrazu, vše v HDR až do tónové křivky:
 * neprůhledné (MSAA) → zastínění a kontaktní stíny → průhledné → objem (prach, paprsky) → vrstva částic → pohyb a ostrost (film) → záře → oko → tónová křivka → hrany.
 * Kvalita 0 jde rovnou na plátno, kvalita 1 má jen záři a oko.
 */
import * as T from 'three'
import { EFEKTY } from './efekty'
import type { Sdilene } from './sdilene'

const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
export interface Optika {
  /** x, y středu 0..1, poloměr v násobcích výšky, síla lomu */
  vlny: T.Vector4[]
  /** vzdálenost ostrosti, poloviční hloubka ostrosti, síla 0..1 */
  ostrost: T.Vector3
  /** síla rozmazání pohybu 0..1 a vzdálenost děje, který kamera sleduje (ten zůstane ostrý) */
  pohyb: T.Vector2
  /** odstín stínů, odstín světel, sytost */
  stiny: T.Color; svetla: T.Color; sytost: number
  /** meze oka: nejmenší a největší expozice */
  oko: T.Vector2
}
export function novaOptika(): Optika {
  return { vlny: Array.from({ length: 3 }, () => new T.Vector4()), ostrost: new T.Vector3(500, 200, 0), pohyb: new T.Vector2(0, 500), stiny: new T.Color(1, 1, 1), svetla: new T.Color(1, 1, 1), sytost: 1, oko: new T.Vector2(0.55, 1.5) }
}
/** Něco, co se kreslí do vlastního cíle podle hotové hloubky a do obrazu se přimíchá. */
export interface Vrstva { velikost(w: number, h: number): void; kresli(r: T.WebGLRenderer, kam: T.PerspectiveCamera, hloubka: T.DepthTexture): T.Texture | null }

const Z = 'uniform vec2 uNF; float zz(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } '
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } '

/**
 * Tónová křivka: průběh filmu (ACES) v prostoru, kde se barvy předem lehce smísí a potom zase rozdělí (matice AgX, Troy Sobotka).
 * Kontrast zůstává filmový, ale velmi jasné barvy blednou do bílé a nepřeskočí do jiného odstínu.
 */
const TON = /* glsl */ `
vec3 ton(vec3 c){
  c=mat3(.842479062,.0423282423,.0423756549,.0784336,.878468636,.0784336,.0792237451,.0791661275,.879142974)*max(c,1e-6)*1.55;
  c=clamp((c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081),0.,1.);
  float l=dot(c,vec3(.2126,.7152,.0722)); c=max(l+(c-l)*1.05,0.);
  c=mat3(1.196879005,-.0528968518,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297441,-.0989611768,1.151073673)*c;
  c=clamp(c,0.,1.); return mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,vec3(lessThan(c,vec3(.0031308))));
}
`

type Jmeno = 'dolu' | 'nahoru' | 'disk' | 'pohyb' | 'expo' | 'zast' | 'zastRozmaz' | 'zastPouzij' | 'spoj' | 'slozit' | 'hrany'
/** Čas průchodů na grafice (jen s ?mereni=1 a prohlížečem, který to umí). */
class Hodiny {
  private e: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private bezi: { j: string; q: WebGLQuery }[] = []; private ted = false
  readonly casy: Record<string, number> = {}
  constructor(private gl: WebGL2RenderingContext) { this.e = typeof location !== 'undefined' && (new URLSearchParams(location.search).has('mereni') || import.meta.env?.BASE_URL === './') ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null }
  zacni(j: string) { if (!this.e || this.bezi.length > 60) return; this.konec(); const q = this.gl.createQuery(); if (!q) return; this.gl.beginQuery(this.e.TIME_ELAPSED_EXT, q); this.bezi.push({ j, q }); this.ted = true }
  konec() { if (this.e && this.ted) { this.gl.endQuery(this.e.TIME_ELAPSED_EXT); this.ted = false } }
  sber() {
    if (!this.e || this.ted) return
    while (this.bezi.length && this.gl.getQueryParameter(this.bezi[0].q, this.gl.QUERY_RESULT_AVAILABLE)) {
      const { j, q } = this.bezi.shift()!, ms = this.gl.getQueryParameter(q, this.gl.QUERY_RESULT) / 1e6; this.gl.deleteQuery(q)
      if (!this.gl.getParameter(this.e.GPU_DISJOINT_EXT)) this.casy[j] = this.casy[j] === undefined ? ms : this.casy[j] * 0.95 + ms * 0.05
    }
  }
}

export class Post {
  private rt: T.WebGLRenderTarget | null = null
  private patra: T.WebGLRenderTarget[] = []; private nahore: T.WebGLRenderTarget[] = []
  private mekke: T.WebGLRenderTarget[] = []; private expo: T.WebGLRenderTarget[] = []
  private zast: T.WebGLRenderTarget[] = []; private hdr: T.WebGLRenderTarget[] = []; private ldr: T.WebGLRenderTarget | null = null
  private s = new T.Scene(); private k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private q: T.Mesh
  private m: Record<Jmeno, T.ShaderMaterial>
  private cerna = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); private prazdna = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
  private kvalita = 2; private minVP = new T.Matrix4(); private nyniVP = new T.Matrix4(); private znamVP = false
  /** podíl světla, který se v objektivu rozptýlí do záře */
  sila = 0.075
  /** částice do vlastního cíle; premultiplikovaná alfa, míchá se před září a ostrostí */
  vrstva: Vrstva | null = null
  /** objemový prach: rgb = světlo, a = propustnost */
  objem: Vrstva | null = null
  readonly optika = novaOptika()
  readonly hodiny: Hodiny
  constructor(private r: T.WebGLRenderer, private sd: Sdilene) {
    this.cerna.needsUpdate = true; this.prazdna.needsUpdate = true; this.hodiny = new Hodiny(r.getContext() as WebGL2RenderingContext)
    const mat = (fs: string, uniforms: Record<string, T.IUniform>, o: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: 'varying vec2 vU; ' + fs, uniforms, ...o })
    const tx = () => ({ value: null as T.Texture | null }), v2 = () => ({ value: new T.Vector2() }), uNF = { value: new T.Vector2(2, 24000) }, uPr = { value: new T.Vector4(1, 1, 0, 0) }, uSl = { value: new T.Vector3() }
    this.m = {
      // 13 vzorků; první patro váží vzorky jejich jasem, ať jeden přesvícený bod neproblikává
      dolu: mat(`uniform sampler2D uM; uniform vec2 uP; uniform float uPrvni; vec4 c(float x,float y){ vec3 v=min(texture2D(uM,vU+vec2(x,y)*uP).rgb,vec3(4000.)); return vec4(v,1.); }
vec4 g(vec4 a,vec4 b,vec4 d,vec4 e){ vec4 s=(a+b+d+e)*.25; if(uPrvni>0.) s*=1./(1.+max(s.r,max(s.g,s.b))*.06); return s; }
void main(){ vec4 a=c(-2.,-2.),b=c(0.,-2.),d=c(2.,-2.),e=c(-2.,0.),f=c(0.,0.),h=c(2.,0.),i=c(-2.,2.),j=c(0.,2.),k=c(2.,2.);
 vec4 s=g(c(-1.,-1.),c(1.,-1.),c(-1.,1.),c(1.,1.))*.5+(g(a,b,e,f)+g(b,d,f,h)+g(e,f,i,j)+g(f,h,j,k))*.125; gl_FragColor=vec4(s.rgb/max(s.a,1e-4),1.); }`, { uM: tx(), uP: v2(), uPrvni: { value: 0 } }),
      nahoru: mat(`uniform sampler2D uM,uD; uniform vec2 uP; uniform float uV; vec3 c(float x,float y){ return texture2D(uM,vU+vec2(x,y)*uP).rgb; }
void main(){ vec3 s=c(0.,0.)*.25+(c(-1.,0.)+c(1.,0.)+c(0.,-1.)+c(0.,1.))*.125+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.0625; gl_FragColor=vec4(mix(texture2D(uD,vU).rgb,s,uV),1.); }`, { uM: tx(), uD: tx(), uP: v2(), uV: { value: 0.77 } }),
      // ostré popředí se do rozmazaného pozadí nesmí rozlít, proto vzorek váží vlastní neostrost
      disk: mat(`uniform sampler2D uM,uH; uniform vec2 uP; uniform vec3 uOs; ${Z} float vaha(vec2 u){ return .004+clamp((abs(zz(texture2D(uH,u).r)-uOs.x)-uOs.y)/(uOs.x*1.1),0.,1.); }
void main(){ float w=vaha(vU); vec3 s=min(texture2D(uM,vU).rgb,vec3(60.))*w; for(int i=0;i<18;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.7)/18.); vec2 u=vU+vec2(cos(a),sin(a))*q*uP; float v=vaha(u); s+=min(texture2D(uM,u).rgb,vec3(60.))*v; w+=v; } gl_FragColor=vec4(s/w,1.); }`, { uM: tx(), uH: tx(), uOs: { value: this.optika.ostrost }, uNF, uP: v2() }),
      // rozmazání pohybu: kam se bod posunul od minulého snímku kvůli kameře; děj, který kamera sleduje, zůstane ostrý
      pohyb: mat(`uniform sampler2D uM,uH; uniform mat4 uZpet; uniform vec2 uPo; uniform float uZav,uPomer; ${Z}${IGN}
void main(){ float d=texture2D(uH,vU).r, z=zz(d); vec4 p=uZpet*vec4(vU*2.-1.,d*2.-1.,1.); vec2 v=(vU-(p.xy/p.w*.5+.5))*uZav; v*=smoothstep(.18,.75,abs(z-uPo.y)/uPo.y)*uPo.x; float l=length(v*vec2(uPomer,1.)); v*=min(1.,.035/max(l,1e-5)); if(d>=.99999){ v*=.12; l*=.12; }   // hvězdy, planeta a města zůstanou body, jen nepatrně změknou
 
 vec3 c=texture2D(uM,vU).rgb; if(l<.0008){ gl_FragColor=vec4(c,1.); return; } // vzorky nejvýš po dvou pixelech, jinak je v dlouhém rozmazání vidět rastr; velmi jasné body (města, jiskry, meteory) se nerozmažou do čar přes obraz
 float vyska=float(textureSize(uM,0).y), n=clamp(ceil(min(l,.035)*vyska*.55),6.,26.), jas=max(c.r,max(c.g,c.b)); vec3 s=vec3(0.); float w=0., j=ign(gl_FragCoord.xy);
 for(int i=0;i<26;i++){ if(float(i)>=n) break; vec2 u=vU+v*((float(i)+j)/n-.5); float zi=zz(texture2D(uH,u).r), q=.03+smoothstep(.12,.5,abs(zi-uPo.y)/uPo.y); vec3 x=texture2D(uM,u).rgb; float m=max(x.r,max(x.g,x.b)); s+=x*min(1.,(1.+.10*max(m-1.,0.)/(1.+.05*m))/max(m,1e-4))*q; w+=q; }
 gl_FragColor=vec4(mix(s/w,c,smoothstep(1.2,3.5,jas)),1.); }`, { uM: tx(), uH: tx(), uZpet: { value: new T.Matrix4() }, uPo: { value: this.optika.pohyb }, uZav: { value: 1 }, uPomer: { value: 1 }, uNF }),
      // oko: měří logaritmický průměr toho, co svítí; tma kolem se nepočítá. Na záblesk se přivře za zlomek vteřiny, do tmy se otevírá vteřiny.
      expo: mat(`uniform sampler2D uM,uE; uniform float uDt; uniform vec2 uMez; void main(){ float s=0.,w=0.,m=0.; for(int y=0;y<6;y++) for(int x=0;x<8;x++){ vec2 u=(vec2(x,y)+.5)/vec2(8.,6.); float l=dot(texture2D(uM,u).rgb,vec3(.2126,.7152,.0722)); vec2 k=u-.5; float q=(1.-dot(k,k)*.9)*smoothstep(.004,.06,l); s+=log2(max(l,1e-4))*q; w+=q; m+=min(l,30.); } m/=48.;
 float prum=exp2((s-1.6*2.)/(w+2.)); float cil=clamp(.25/pow(max(prum,.02),.62)/(1.+m*.16),uMez.x,uMez.y), e=texture2D(uE,vec2(.5)).r; if(!(e>.05&&e<20.)) e=cil; gl_FragColor=vec4(exp2(mix(log2(e),log2(cil),1.-exp(-uDt*(cil<e?6.5:.55)))),prum,m,1.); }`, { uM: tx(), uE: tx(), uDt: { value: 0 }, uMez: { value: this.optika.oko } }),
      /**
       * GTAO v polovičním rozlišení: r = kolik okolí je z bodu vidět, g = kontaktní stín slunce (krátký krok obrazem ke slunci), b = vzdálenost.
       */
      zast: mat(`uniform sampler2D uH; uniform vec4 uPr; uniform vec2 uP; uniform vec3 uSl; uniform float uR; ${Z}${IGN}
vec3 poz(vec2 u){ float z=zz(textureLod(uH,u,0.).r); return vec3(((u*2.-1.)+uPr.zw)*uPr.xy*z,-z); }
vec2 naObr(vec3 p){ return (p.xy/(-p.z)/uPr.xy-uPr.zw)*.5+.5; }
void main(){
  float d0=textureLod(uH,vU,0.).r; vec3 p=poz(vU); float z=-p.z;
  if(d0>=.99999||z>2600.){ gl_FragColor=vec4(1.,1.,z,1.); return; }
  // normála z menšího z obou sousedních rozdílů: na hraně se nepřelije
  vec3 a=poz(vU+vec2(uP.x,0.))-p,b=p-poz(vU-vec2(uP.x,0.)),c=poz(vU+vec2(0.,uP.y))-p,e=p-poz(vU-vec2(0.,uP.y));
  vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)), V=normalize(-p);
  float R=min(uR,z*.09), px=R/(z*uPr.y*2.)/uP.y; float ao=0., sum=ign(gl_FragCoord.xy), sum2=ign(gl_FragCoord.yx+17.3);
  if(px<1.3) ao=1.; else { px=min(px,70.);
  for(int s=0;s<3;s++){
    float f=(float(s)+sum)*1.0472; vec2 om=vec2(cos(f),sin(f)); vec3 D=vec3(om,0.), oD=D-dot(D,V)*V, osa=normalize(cross(D,V)), pN=N-osa*dot(N,osa); float lN=length(pN)+1e-5, cN=clamp(dot(pN,V)/lN,-1.,1.), n=sign(dot(oD,pN))*acos(cN);
    vec2 h=vec2(cos(n+1.5708),cos(n-1.5708)), dolni=h;
    for(int j=0;j<5;j++){ float q=(float(j)+sum2)/5.; vec2 o=om*uP*max(q*q*px,1.+float(j)*.6);
      vec3 A=poz(vU+o)-p, B=poz(vU-o)-p; float la=length(A), lb=length(B);
      h.x=max(h.x,mix(dolni.x,dot(A/la,V),clamp(2.-2.*la/R,0.,1.))); h.y=max(h.y,mix(dolni.y,dot(B/lb,V),clamp(2.-2.*lb/R,0.,1.))); }
    float h0=-acos(clamp(h.y,-1.,1.)), h1=acos(clamp(h.x,-1.,1.)); h0=n+clamp(h0-n,-1.5708,1.5708); h1=n+clamp(h1-n,-1.5708,1.5708);
    ao+=lN*.25*((cN+2.*h0*sin(n)-cos(2.*h0-n))+(cN+2.*h1*sin(n)-cos(2.*h1-n)));
  } ao/=3.; ao=mix(1.,clamp(ao,0.,1.),smoothstep(1.3,3.5,px)*smoothstep(2600.,1500.,z)); }
  // kontaktní stín: detail, na který stínová mapa nemá rozlišení
  float ks=1.; if(dot(N,uSl)>.05){ float dl=min(3.2,z*.045), t=dl*(.12+.88*sum2)/7.; vec3 o=p+N*z*.0012; for(int j=0;j<7;j++){ vec3 q=o+uSl*(t+dl*float(j)/7.); vec2 u=naObr(q); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; float dz=-q.z-zz(textureLod(uH,u,0.).r); if(dz>z*.0009&&dz<dl*.55+z*.003){ ks=float(j)/7.*.5; break; } } }
  gl_FragColor=vec4(ao,mix(1.,ks,smoothstep(900.,350.,z)),z,1.); }`, { uH: tx(), uPr, uP: v2(), uSl, uR: { value: 7 }, uNF }),
      zastRozmaz: mat(`uniform sampler2D uM; uniform vec2 uP; void main(){ vec4 c=texture2D(uM,vU); vec2 s=c.rg; float w=1.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec4 v=texture2D(uM,vU+(vec2(x,y)-.5)*uP); float q=exp(-abs(v.b-c.b)/(c.b*.006+.05)); s+=v.rg*q; w+=q; } gl_FragColor=vec4(s/w,c.b,1.); }`, { uM: tx(), uP: v2() }),
      // místo ve slunci ztmaví hlavně kontaktní stín, místo ve stínu zastínění okolí (podle jasu)
      zastPouzij: mat(`uniform sampler2D uM,uA,uH; uniform vec2 uP; ${Z}
void main(){ float d=texture2D(uH,vU).r; if(d>=.99999) discard; float z=zz(d); vec2 s=vec2(0.); float w=0.; vec2 f=vU/uP-.5, b=floor(f); f-=b; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1); vec4 v=texture2D(uA,(b+o+.5)*uP); vec2 q=mix(1.-f,f,o); float k=q.x*q.y/(1e-3+abs(v.b-z)/z*40.)+1e-5; s+=v.rg*k; w+=k; } s/=w;
 float l=dot(texture2D(uM,vU).rgb,vec3(.3,.55,.15)), sv=smoothstep(.12,.9,l); float a=mix(s.r*s.r*.35+s.r*.65,mix(s.r,1.,.55),sv)*mix(1.,s.g,.78*smoothstep(.10,.5,l)*smoothstep(9.,2.5,l)); gl_FragColor=vec4(vec3(a),1.); }`, { uM: tx(), uA: tx(), uH: tx(), uP: v2(), uNF }, { transparent: true, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }),
      // objem je v menším rozlišení: čte se jen z míst v podobné hloubce, aby se nepřelil přes hrany lodí
      spoj: mat(`uniform sampler2D uM,uO,uV,uH; uniform vec2 uOp; uniform vec2 uZap; ${Z}
void main(){ vec3 c=texture2D(uM,vU).rgb;
 if(uZap.x>.5){ float z=zz(texture2D(uH,vU).r), w=0.; vec4 s=vec4(0.); vec2 f=vU/uOp-.5, b=floor(f); f-=b; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1), u=(b+o+.5)*uOp; vec2 q=mix(1.-f,f,o); float k=q.x*q.y/(.02+abs(1./zz(texture2D(uH,u).r)-1./z)*z)+1e-5; s+=texture2D(uO,u)*k; w+=k; } s/=w; c=c*s.a+s.rgb; }
 if(uZap.y>.5){ vec4 v=texture2D(uV,vU); c=c*(1.-v.a)+v.rgb; }
 gl_FragColor=vec4(max(c,0.),1.); }`, { uM: tx(), uO: tx(), uV: tx(), uH: tx(), uOp: v2(), uZap: v2(), uNF }),
      slozit: mat(`uniform sampler2D uM,uB,uE,uMek,uH; uniform float uS,uSnim,uPomer,uSyt; uniform vec4 uVl[3]; uniform vec3 uOs,uStT,uSvT; ${Z}${TON}
void main(){
  vec2 u=vU;
  for(int i=0;i<3;i++) if(uVl[i].w>0.){ vec2 d=(vU-uVl[i].xy)*vec2(uPomer,1.); float r=length(d)+1e-4, w=exp(-pow((r-uVl[i].z)/(.012+uVl[i].z*.07),2.)); u-=d/r*vec2(1./uPomer,1.)*w*uVl[i].w; }
  vec3 c=texture2D(uM,u).rgb;
  #ifdef HLOUBKA
  if(uOs.z>0.){ float z=zz(texture2D(uH,u).r), k=clamp((abs(z-uOs.x)-uOs.y)/(uOs.x*1.1),0.,1.)*uOs.z; c=mix(c,texture2D(uMek,u).rgb,k); }
  #endif
  c=mix(c,texture2D(uB,u).rgb,uS);
  // úbytek světla v rozích objektivu (cos⁴)
  vec2 v=(vU-.5)*vec2(uPomer,1.)*.62; float k2=1.+dot(v,v)*min(1.,3.2/(uPomer*uPomer)); c/=k2*k2;
  #ifdef OKO
  c*=texture2D(uE,vec2(.5)).r;
  #endif
  float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSyt),0.); c*=mix(uStT,uSvT,smoothstep(0.,.55,l));
  c=ton(c); c=mix(c,c*c*(3.-2.*c),.22);
  float n=fract(sin(dot(gl_FragCoord.xy+uSnim*7.3,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.010*(1.-.5*dot(c,vec3(.333)));
  gl_FragColor=vec4(c,1.); }`, {
        uM: tx(), uB: tx(), uE: tx(), uMek: tx(), uH: tx(), uS: { value: 0.05 }, uSnim: { value: 0 }, uPomer: { value: 1 }, uSyt: { value: 1 },
        uVl: { value: this.optika.vlny }, uOs: { value: this.optika.ostrost }, uStT: { value: this.optika.stiny }, uSvT: { value: this.optika.svetla }, uNF,
      }),
      // schody, které MSAA nevyhladí (jasný trup proti tmě, lesk). Tenká čára je hřeben, ne schod: oba sousedé napříč jsou tmavší, a proto se nechá být.
      hrany: mat(`uniform sampler2D uM; uniform vec2 uP; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); } vec3 t(vec2 o){ return texture2D(uM,vU+o*uP).rgb; }
void main(){ vec3 c=t(vec2(0.)); float m=L(c), n=L(t(vec2(0.,1.))), s=L(t(vec2(0.,-1.))), e=L(t(vec2(1.,0.))), w=L(t(vec2(-1.,0.))); float hi=max(m,max(max(n,s),max(e,w))), lo=min(m,min(min(n,s),min(e,w))), k=hi-lo; gl_FragColor=vec4(c,1.);
 if(k<max(.045,hi*.12)) return;
 float ne=L(t(vec2(1.,1.))), nw=L(t(vec2(-1.,1.))), se=L(t(vec2(1.,-1.))), sw=L(t(vec2(-1.,-1.)));
 float gv=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s), gh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e); bool vod=gh>=gv; float A=vod?n:e, B=vod?s:w;
 float hr=min(m-A,m-B); if(hr>k*.22) return; // hřeben
 float da=abs(A-m), db=abs(B-m); vec2 kr=vod?vec2(0.,1.):vec2(1.,0.); if(db>da) kr=-kr; float g=max(da,db)*.25, st=.5*(m+(da>=db?A:B)); vec2 po=vod?vec2(1.,0.):vec2(0.,1.);
 float d1=0., d2=0., l1=0., l2=0.; bool h1=false, h2=false; float kk[6]=float[6](1.,2.,3.5,5.5,8.,12.);
 for(int i=0;i<6;i++){ if(!h1){ d1=kk[i]; l1=L(t(kr*.5+po*d1))-st; h1=abs(l1)>=g; } if(!h2){ d2=kk[i]; l2=L(t(kr*.5-po*d2))-st; h2=abs(l2)>=g; } if(h1&&h2) break; }
 float bl=min(d1,d2); bool sm=((d1<d2?l1:l2)<0.)!=(m-st<0.); float o=sm?.5-bl/(d1+d2):0.;
 float sub=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/k,0.,1.); sub=sub*sub*(3.-2.*sub); o=max(o,sub*sub*.45); gl_FragColor=vec4(t(kr*o),1.); }`, { uM: tx(), uP: v2() }),
    }
    this.q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.m.slozit)
    this.q.frustumCulled = false; this.s.add(this.q)
  }
  velikost(w: number, h: number, kvalita: 0 | 1 | 2) {
    this.uvolni(); this.kvalita = kvalita; this.znamVP = false
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter } as const, dil = (x: number, d: number) => Math.max(2, Math.floor(x / d))
    const cil = (d: number, navic: Partial<T.RenderTargetOptions> = {}) => new T.WebGLRenderTarget(dil(w, d), dil(h, d), { ...o, depthBuffer: false, ...navic })
    this.rt = new T.WebGLRenderTarget(w, h, { ...o, samples: kvalita === 2 ? 4 : kvalita === 1 ? 2 : 0 })
    if (kvalita === 2) {
      this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
      this.mekke = [cil(2), cil(2)]; this.zast = [0, 1].map(() => cil(2, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })); this.hdr = [cil(1)]
      this.ldr = cil(1, { type: T.UnsignedByteType }); this.vrstva?.velikost(w, h); this.objem?.velikost(w, h)
    }
    const n = [0, 5, 7][kvalita]
    for (let i = 0; i < n && dil(h, 2 << i) > 4; i++) { this.patra.push(cil(2 << i)); this.nahore.push(cil(2 << i)) }
    if (kvalita) this.expo = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { ...o, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }))
    const d: Record<string, number> = {}; if (kvalita === 2) d.HLOUBKA = 1; if (kvalita) d.OKO = 1
    this.m.slozit.defines = d; this.m.slozit.needsUpdate = true
  }
  private pruchod(j: Jmeno, cil: T.WebGLRenderTarget | null) { this.q.material = this.m[j]; this.r.setRenderTarget(cil); this.r.render(this.s, this.k) }
  /** Průhledné věci jsou na vlastní vrstvě, aby se mezi ně a neprůhledné vešlo zastínění a hloubka. */
  private rozdel(o: T.Object3D) {
    if ((o as T.Light).isLight) o.layers.enableAll()
    else { const m = (o as T.Mesh).material as T.Material | T.Material[] | undefined; if (m) { const p = Array.isArray(m) ? m[0].transparent : m.transparent; if (p !== (o.layers.mask === 2)) o.layers.set(p ? 1 : 0) } }
    for (const d of o.children) if (d.visible) this.rozdel(d)
  }
  vykresli(scena: T.Scene, kam: T.PerspectiveCamera, snimek: number, dt: number) {
    const { r, patra, nahore, m, rt, optika: o, sd, hodiny: t } = this
    if (!rt) return
    const ac = r.autoClear, H = rt.depthTexture; let obraz: T.Texture = rt.texture
    t.sber()
    sd.uHlP.value.set(0, 1, 1, 1)
    if (H) {
      const uNF = m.spoj.uniforms.uNF.value as T.Vector2; uNF.set(kam.near, kam.far)
      const z = m.zast.uniforms, P = kam.projectionMatrix.elements, A = this.zast
      t.zacni('neprůhledné')
      this.rozdel(scena); kam.layers.set(0); rt.resolveDepthBuffer = true; r.setRenderTarget(rt); r.render(scena, kam); r.autoClear = false; rt.resolveDepthBuffer = false
      sd.uHloubka.value = H; sd.uHlP.value.set(kam.near, kam.far, 1 / rt.width, 1 / rt.height)
      if (EFEKTY.ao) {
        t.zacni('zastínění')
        z.uH.value = H; z.uPr.value.set(1 / P[0], 1 / P[5], P[8], P[9]); z.uP.value.set(1 / A[0].width, 1 / A[0].height); (z.uSl.value as T.Vector3).copy(sd.uSlunce.value).transformDirection(kam.matrixWorldInverse); this.pruchod('zast', A[0])
        const b = m.zastRozmaz.uniforms; b.uM.value = A[0].texture; b.uP.value.copy(z.uP.value); this.pruchod('zastRozmaz', A[1])
        const p = m.zastPouzij.uniforms; p.uM.value = rt.texture; p.uA.value = A[1].texture; p.uH.value = H; p.uP.value.copy(z.uP.value); this.pruchod('zastPouzij', rt)
      }
      t.zacni('průhledné')
      kam.layers.set(1); r.setRenderTarget(rt); r.render(scena, kam); kam.layers.enableAll()
      t.zacni('objem')
      const ob = EFEKTY.objem && this.objem ? this.objem.kresli(r, kam, H) : null
      t.zacni('částice')
      const vr = this.vrstva ? this.vrstva.kresli(r, kam, H) : null
      r.autoClear = false
      t.zacni('složení')
      const s = m.spoj.uniforms; s.uM.value = rt.texture; s.uH.value = H; s.uO.value = ob ?? this.cerna; s.uV.value = vr ?? this.prazdna; s.uZap.value.set(ob ? 1 : 0, vr ? 1 : 0)
      if (ob) { const i = ob.image as { width: number; height: number }; s.uOp.value.set(1 / i.width, 1 / i.height) }
      this.pruchod('spoj', this.hdr[0]); obraz = this.hdr[0].texture
      // rozmazání pohybu: závěrka na 1/48 s, jako film
      this.nyniVP.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)
      if (EFEKTY.pohyb && o.pohyb.x > 0.01 && this.znamVP && dt > 1e-4) {
        const p = m.pohyb.uniforms; p.uM.value = obraz; p.uH.value = H; p.uZpet.value.copy(this.nyniVP).invert().premultiply(this.minVP); p.uZav.value = Math.min(2.5, 1 / 48 / dt); p.uPomer.value = rt.width / rt.height
        this.hdr[1] ??= this.hdr[0].clone()   // druhý velký cíl je potřeba jen ve filmu
        this.pruchod('pohyb', this.hdr[1]); obraz = this.hdr[1].texture
      }
      this.minVP.copy(this.nyniVP); this.znamVP = true
    } else { r.setRenderTarget(rt); r.render(scena, kam); r.autoClear = false }
    t.zacni('záře a oko')
    // záře: patra dolů, pak zpět nahoru; výsledek je vážený průměr, světla nepřibude
    let zdroj: { texture: T.Texture; width: number; height: number } = { texture: obraz, width: rt.width, height: rt.height }
    patra.forEach((p, i) => { const u = m.dolu.uniforms; u.uM.value = zdroj.texture; u.uP.value.set(1 / zdroj.width, 1 / zdroj.height); u.uPrvni.value = i ? 0 : 1; this.pruchod('dolu', p); zdroj = p })
    if (this.expo.length && patra.length) { const u = m.expo.uniforms, z = patra[Math.min(patra.length - 1, 4)]; u.uM.value = z.texture; u.uE.value = this.expo[0].texture; u.uDt.value = dt; this.pruchod('expo', this.expo[1]); this.expo.reverse() }
    let zare: T.Texture | null = null
    if (patra.length && EFEKTY.zare) {
      let z = patra[patra.length - 1]
      for (let i = patra.length - 2; i >= 0; i--) { const u = m.nahoru.uniforms; u.uM.value = z.texture; u.uD.value = patra[i].texture; u.uP.value.set(1 / z.width, 1 / z.height); this.pruchod('nahoru', nahore[i]); z = nahore[i] }
      zare = z.texture
    }
    t.zacni('dokončení')
    const u = m.slozit.uniforms
    if (H && EFEKTY.ostrost && o.ostrost.z > 0.01) {
      const a = m.disk.uniforms, k = rt.height / 720; a.uH.value = H; a.uM.value = obraz; a.uP.value.set((5 * k) / rt.width, (5 * k) / rt.height); this.pruchod('disk', this.mekke[0])
      a.uM.value = this.mekke[0].texture; a.uP.value.multiplyScalar(0.55); this.pruchod('disk', this.mekke[1]); u.uMek.value = this.mekke[1].texture
    }
    const zO = o.ostrost.z; if (!EFEKTY.ostrost) o.ostrost.z = 0
    u.uM.value = obraz; u.uB.value = zare ?? this.cerna; u.uE.value = this.expo[0]?.texture ?? null; u.uH.value = H
    u.uS.value = zare ? this.sila : 0; u.uSnim.value = snimek % 61; u.uPomer.value = rt.width / rt.height; u.uSyt.value = o.sytost
    const hrany = this.ldr && EFEKTY.hrany; this.pruchod('slozit', hrany ? this.ldr : null)
    if (hrany) { const h = m.hrany.uniforms; h.uM.value = this.ldr!.texture; h.uP.value.set(1 / rt.width, 1 / rt.height); this.pruchod('hrany', null) }
    o.ostrost.z = zO; t.konec(); r.autoClear = ac
  }
  uvolni() {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.ldr?.dispose(); this.ldr = null; this.sd.uHloubka.value = null; this.sd.uHlP.value.set(0, 1, 1, 1)
    for (const p of [...this.patra, ...this.nahore, ...this.mekke, ...this.expo, ...this.zast, ...this.hdr]) p.dispose()
    this.patra = []; this.nahore = []; this.mekke = []; this.expo = []; this.zast = []; this.hdr = []
  }
  znicit() { this.uvolni(); for (const x of Object.values(this.m)) x.dispose(); this.q.geometry.dispose(); this.cerna.dispose(); this.prazdna.dispose() }
}
