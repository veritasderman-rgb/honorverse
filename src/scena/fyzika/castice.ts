/**
 * Částice počítané grafikou: 131 tisíc jisker a 49 tisíc obláčků plynu. Stav drží tři plovoucí textury
 * (A poloha + věk, B rychlost + teplota, C trvání, velikost, hustota, semínko), jeden průchod je posune o krok.
 * Jiskry padají, chladnou a odrážejí se od toho, co je v hloubce obrazu (trupy, kameny, stanice). Plyn unáší vírové
 * pole bez zdrojů (kříž dvou gradientů šumu), brzdí ho viskozita, fouká do něj tlaková vlna a proud z trysek.
 * Jen kvalita 2 a grafika, která umí kreslit do plovoucích textur; jinak zůstávají záblesky z boj/zablesky.ts.
 */
import * as T from 'three'
import { GLSL_BOD, GLSL_KONEC, GLSL_SVETLO, MAX_VLN, type Sdilene } from '../sdilene'
import { nahoda } from './nahoda'
import { GLSL_TELESO } from './teplota'
import type { Vrstva } from '../post'

const S = 512, RJ = 256, RP = 96, R = RJ + RP
/** pruhů zrodu za snímek, proudů z motorů */
const ZRODU = 384, CISEL = 24
export const PROUDU = 10
export const JISKRY = 0, PLYN = 1
const GLSL_STAV = /* glsl */ `uniform highp sampler2D uA,uB,uC;`

export class Castice implements Vrstva {
  /** jiskry se kreslí v hlavním průchodu v plném rozlišení */
  readonly sit: T.Mesh
  /** proudy z trysek poblízku: ústí + síla, směr + dosah */
  readonly proudy = Array.from({ length: PROUDU }, () => new T.Vector4()); readonly proudyS = Array.from({ length: PROUDU }, () => new T.Vector4(0, 0, 0, 1)); nProudu = 0
  private cile: T.WebGLRenderTarget[]; private ted = 0
  private s = new T.Scene(); private sZ = new T.Scene(); private sP = new T.Scene(); private k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private krokM: T.ShaderMaterial; private zrodM: T.ShaderMaterial; private jiskM: T.ShaderMaterial; private plynM: T.ShaderMaterial
  private cely: T.Mesh; private plyn: T.Mesh; private zrod: T.Mesh
  private zData = new Float32Array(ZRODU * CISEL); private zBuf: T.InstancedInterleavedBuffer; private zGeo = new T.InstancedBufferGeometry(); private nZ = 0
  /** do kdy je v řádku něco živého; ukazatel na další volné místo zvlášť pro jiskry a plyn */
  private konec = new Float64Array(R).fill(-1); private kde = [0, RJ * S]
  private rt: T.WebGLRenderTarget | null = null
  nejvysKroku = 4
  private cas = -1; private vp = new T.Matrix4(); private prazdno = true
  static umi(r: T.WebGLRenderer) { return r.extensions.has('EXT_color_buffer_float') && r.capabilities.maxVertexTextures >= 3 }
  constructor(private sd: Sdilene, sum: T.Texture) {
    const cil = () => new T.WebGLRenderTarget(S, R, { count: 3, type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false })
    this.cile = [cil(), cil()]
    const stav = () => ({ uA: { value: null as T.Texture | null }, uB: { value: null as T.Texture | null }, uC: { value: null as T.Texture | null } })
    const troj = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.krokM = new T.ShaderMaterial({
      glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending,
      uniforms: { ...stav(), uCas: sd.uCas, uTize: sd.uTize, uVlny: sd.uVlny, uVlnyS: sd.uVlnyS, uDt: { value: 0 }, uHl: { value: null }, uVP: { value: this.vp }, uVPi: { value: new T.Matrix4() }, uOko: { value: new T.Vector3() }, uNF: { value: new T.Vector2(2, 24000) }, uPr: { value: this.proudy }, uPrS: { value: this.proudyS }, uNPr: { value: 0 } },
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */ `precision highp float; precision highp int;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
${GLSL_STAV} uniform highp sampler2D uHl; uniform float uDt,uCas; uniform vec3 uTize,uOko; uniform mat4 uVP,uVPi; uniform vec2 uNF; uniform vec4 uVlny[${MAX_VLN}],uVlnyS[${MAX_VLN}],uPr[${PROUDU}],uPrS[${PROUDU}]; uniform int uNPr;
${GLSL_TELESO}
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
vec3 sumD(vec3 x){ // gradient hodnotového šumu
  vec3 i=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.),d=30.*w*w*(w*(w-2.)+1.);
  float a=h13(i),b=h13(i+vec3(1,0,0)),c=h13(i+vec3(0,1,0)),e=h13(i+vec3(1,1,0)),f=h13(i+vec3(0,0,1)),g=h13(i+vec3(1,0,1)),k=h13(i+vec3(0,1,1)),l=h13(i+vec3(1));
  float k1=b-a,k2=c-a,k3=f-a,k4=a-b-c+e,k5=a-c-f+k,k6=a-b-f+g,k7=-a+b+c-e+f-g-k+l;
  return d*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y);
}
vec3 viry(vec3 p){ return cross(sumD(p+vec3(0.,uCas*.10,0.)),sumD(p*1.03+vec3(31.4,7.7,uCas*.08))); }   // bez zdrojů: plyn víří, ale nezhušťuje se
vec3 svet(vec2 u,float d){ vec4 q=uVPi*vec4(vec3(u,d)*2.-1.,1.); return q.xyz/q.w; }
float dal(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,t,0),b=texelFetch(uB,t,0),c=texelFetch(uC,t,0);
  float vek=a.w+uDt;
  if(c.x<=0.||vek>c.x){ oA=vec4(0.,-1e5,0.,0.); oB=vec4(0.); oC=vec4(0.); return; }
  if(vek<=0.){ oA=vec4(a.xyz,vek); oB=b; oC=c; return; }
  float h=min(uDt,vek); vec3 p=a.xyz,v=b.xyz; bool plyn=t.y>=${RJ};
  for(int i=0;i<${MAX_VLN};i++){ vec4 s=uVlnyS[i]; float q=uCas-uVlny[i].w; if(s.z<=0.||q<0.||q-h>s.y||vek>q+30.||vek<q+.05) continue;   // co vzniklo při výbuchu samém, vlna nežene
    vec3 d=p-uVlny[i].xyz; float l=length(d)+1e-3, c0=s.x*(1.-pow(1.-clamp((q-h)/s.y,0.,1.),2.2)), c1=s.x*(1.-pow(1.-min(q/s.y,1.),2.2));
    if(l>=c0&&l<c1){ float k=l/(s.x*.22); v+=d/l*s.z*(plyn?2.4:1.1)/(1.+k*k); } }
  if(plyn){
    float s=c.y, m=.11/(1.+s*.25); vec3 u=viry(p*m)*5.5+viry(p*m*2.7+9.)*2.6; u*=(.35+s*.22)*smoothstep(0.,.9,vek);
    for(int i=0;i<uNPr;i++){ vec3 d=p-uPr[i].xyz; float x=dot(d,uPrS[i].xyz); if(x<0.||x>uPrS[i].w) continue; float w=uPrS[i].w*(.06+.16*x/uPrS[i].w), r2=dot(d,d)-x*x; u+=uPrS[i].xyz*uPr[i].w*exp(-r2/(w*w))*(1.-x/uPrS[i].w); }
    v+=(u-v)*(1.-exp(-h*1.5)); v+=uTize*h*.5;
    b.w=max(250.,b.w*exp(-h*(.26+1.05/(.45+s))));             // rozpínající se plyn chladne; velká oblaka drží žár déle
  } else {
    v=(v+uTize*h*3.)*exp(-h*.22); b.w=chladne(b.w,h,.10/max(c.y,.02)*.1);
  }
  vec3 p0=p; p+=v*h;
  if(!plyn&&uNF.x>0.){ // odraz od toho, co je vidět: porovnání s hloubkou obrazu
    vec4 q=uVP*vec4(p,1.); vec2 u=q.xy/q.w*.5+.5;
    if(q.w>uNF.x&&u.x>.002&&u.y>.002&&u.x<.998&&u.y<.998){
      float d=textureLod(uHl,u,0.).r, za=q.w-dal(d);
      if(d<1.&&za>0.&&za<1.2+length(v)*h*2.5){
        vec2 px=1./vec2(textureSize(uHl,0)); vec3 P=svet(u,d);
        float dx1=textureLod(uHl,u+vec2(px.x,0.),0.).r,dx0=textureLod(uHl,u-vec2(px.x,0.),0.).r,dy1=textureLod(uHl,u+vec2(0.,px.y),0.).r,dy0=textureLod(uHl,u-vec2(0.,px.y),0.).r;
        vec3 X=abs(dx1-d)<abs(d-dx0)?svet(u+vec2(px.x,0.),dx1)-P:P-svet(u-vec2(px.x,0.),dx0), Y=abs(dy1-d)<abs(d-dy0)?svet(u+vec2(0.,px.y),dy1)-P:P-svet(u-vec2(0.,px.y),dy0);
        vec3 n=normalize(cross(X,Y)+vec3(1e-9)); if(dot(n,uOko-P)<0.) n=-n;
        float vn=dot(v,n); if(vn<0.){ v-=n*vn; v=v*.78-n*vn*.48; p=P+n*.06; b.w*=.93; }
      }
    }
  }
  oA=vec4(p,vek); oB=vec4(v,b.w); oC=c;
}`,
    })
    this.cely = new T.Mesh(troj, this.krokM); this.cely.frustumCulled = false; this.s.add(this.cely)

    // zrod: každá dávka je pruh texelů v jednom řádku
    this.zGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3)); this.zGeo.setIndex([0, 1, 2, 2, 1, 3])
    this.zBuf = new T.InstancedInterleavedBuffer(this.zData, CISEL, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer
    ;['e0', 'e1', 'e2', 'e3', 'e4', 'e5'].forEach((j, i) => this.zGeo.setAttribute(j, new T.InterleavedBufferAttribute(this.zBuf, 4, i * 4)))
    this.zrodM = new T.ShaderMaterial({
      glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: {},
      vertexShader: /* glsl */ `in vec4 e0,e1,e2,e3,e4,e5; flat out vec4 f0,f1,f2,f3,f4,f5; void main(){ f0=e0;f1=e1;f2=e2;f3=e3;f4=e4;f5=e5; vec2 q=vec2(mix(e0.x,e0.y,position.x),e0.z+position.y)/vec2(${S}.,${R}.); gl_Position=vec4(q*2.-1.,0.,1.); }`,
      fragmentShader: /* glsl */ `precision highp float; precision highp int; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC; flat in vec4 f0,f1,f2,f3,f4,f5;
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 nah(uint k){ return vec3(pcg(uvec3(uvec2(gl_FragCoord.xy-vec2(f0.x,0.)),k+floatBitsToUint(f0.w))))*(1./4294967296.); }
vec3 koule(vec2 u){ float z=u.x*2.-1., a=u.y*6.2831853, s=sqrt(max(0.,1.-z*z)); return vec3(cos(a)*s,z,sin(a)*s); }
// e1 místo+poloměr, e2 směr+rozptyl (>9 = na všechny strany), e3 rychlost od, do, trvání od, do, e4 teplota, velikost, hustota, věk, e5 rychlost nosiče
void main(){ vec3 a=nah(1u),b=nah(2u),c=nah(3u); vec3 r=koule(a.xy), n=f2.w>9.?koule(b.xy):normalize(f2.xyz+koule(b.xy)*f2.w*sqrt(b.z));
 float v=mix(f3.x,f3.y,c.x*c.x);
 oA=vec4(f1.xyz+r*f1.w*pow(a.z,.4),f4.w-c.y*.06); oB=vec4(f5.xyz+n*v,f4.x*(.8+.4*c.z)); oC=vec4(mix(f3.z,f3.w,c.y),f4.y*(.55+.9*a.z*c.z),f4.z,b.z); }`,
    })
    this.zrod = new T.Mesh(this.zGeo, this.zrodM); this.zrod.frustumCulled = false; this.sZ.add(this.zrod)

    const ctverec = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = 0; return g }
    this.jiskM = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...stav(), uPx: sd.uPx, uSlunceBarva: sd.uSlunceBarva },
      vertexShader: /* glsl */ `${GLSL_STAV} uniform float uPx; uniform vec3 uSlunceBarva; varying vec2 vU; varying vec3 vC; ${GLSL_TELESO}
void main(){
  ivec2 t=ivec2(gl_InstanceID%${S},gl_InstanceID/${S}); vec4 a=texelFetch(uA,t,0), c=texelFetch(uC,t,0);
  if(c.x<=0.||a.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 b=texelFetch(uB,t,0); vec4 v=viewMatrix*vec4(a.xyz,1.); float px=uPx*max(1.,-v.z), w=max(c.y,px*.75); vU=position.xy;
  vec3 d=(viewMatrix*vec4(b.xyz,0.)).xyz*min(.045,a.w); float l=length(d); vec3 bok=cross(d,v.xyz); float bl=length(bok); bok=bl<1e-4?vec3(1.,0.,0.):bok/bl; vec3 pod=l<w?cross(normalize(-v.xyz),bok):d/l;
  float s=a.w/c.x; vec3 sv=b.w<400.?vec3(.62,.80,1.)*uSlunceBarva*.10:zar(b.w)*1.5;   // pod 400 K jsou to krystalky ledu, jen se lesknou
  vC=sv*c.z*min(1.,c.y*c.y/(w*w)*1.6+.12*c.y/w)*(1.-s*s)*(.65+.35*sin(a.w*40.*c.w+c.w*60.));
  if(max(vC.r,vC.g)<.004){ gl_Position=vec4(2.,2.,2.,1.); return; }
  v.xyz+=bok*position.x*w+pod*(position.y*(l*.5+w)-l*.5); gl_Position=projectionMatrix*v;
}`,
      fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float k=(1.-vU.x*vU.x)*(1.-vU.y*vU.y); gl_FragColor=vec4(vC*k*k*(.45+.55*smoothstep(-1.,1.,vU.y)),1.); ${GLSL_KONEC}}`,
    })
    this.sit = new T.Mesh(ctverec(), this.jiskM); this.sit.frustumCulled = false; this.sit.renderOrder = 9; this.sit.visible = false
    this.plynM = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
      defines: { SVETEL: 8 }, uniforms: { ...sd, ...stav(), uSum: { value: sum }, uHl: { value: null }, uNF: this.krokM.uniforms.uNF, uPP: { value: new T.Vector2() } },
      vertexShader: /* glsl */ `${GLSL_STAV}${GLSL_BOD}${GLSL_TELESO}${GLSL_SVETLO} varying vec2 vU; varying vec4 vG; varying vec3 vZ,vS,vO; varying float vV,vR;
void main(){
  int k=gl_InstanceID+${RJ * S}; ivec2 t=ivec2(k%${S},k/${S}); vec4 a=texelFetch(uA,t,0), c=texelFetch(uC,t,0);
  if(c.x<=0.||a.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float T=texelFetch(uB,t,0).w, s=a.w/c.x, r=c.y*(.45+1.9*pow(s,.45)); vec4 v=viewMatrix*vec4(a.xyz,1.); float da=-v.z;
  float h=c.z*smoothstep(0.,.05,s)*pow(1.-s,1.3)*smoothstep(r*.4,r*1.8,da); if(h<.003||da<2.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float u=c.w*6.283+a.w*(c.w-.5)*.9; vU=position.xy; vec2 q=mat2(cos(u),sin(u),-sin(u),cos(u))*position.xy; v.xy+=q*r; vV=da; vR=r;
  // teplý plyn svítí sám, studený kouř jen odráží slunce, planetu a okolní výbuchy
  vZ=zar(T)*.62; vZ/=1.+.55*dot(vZ,vec3(.3,.55,.15));   // desítky vrstev přes sebe by jinak vypálily střed do bíla
  vO=okoli(vec3(0.,1.,0.))+bodovaMlha(a.xyz)*.5; vec3 L=(viewMatrix*vec4(uSlunce,0.)).xyz; vS=vec3(cos(u)*L.x+sin(u)*L.y,-sin(u)*L.x+cos(u)*L.y,L.z);
  vG=vec4(h,c.w,s,smoothstep(1500.,600.,T)); gl_Position=projectionMatrix*v;
}`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum; uniform highp sampler2D uHl; uniform vec2 uNF,uPP; uniform vec3 uSlunceBarva; varying vec2 vU; varying vec4 vG; varying vec3 vZ,vS,vO; varying float vV,vR;
void main(){
  float r2=dot(vU,vU); if(r2>1.) discard; vec2 u=vU*.21+vG.y*vec2(7.3,3.1);
  float n=texture2D(uSum,u).r*.5+texture2D(uSum,u*2.6+vG.z*.07).g*.32+texture2D(uSum,u*6.1-vG.z*.05).b*.18, h=(1.-r2)*smoothstep(.36+.20*vG.z,.70,n+(1.-r2)*.20); h*=vG.x;
  float d=textureLod(uHl,gl_FragCoord.xy*uPP,0.).r, z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); h*=smoothstep(0.,vR*.7,z-vV+vR*.25);   // u povrchu se rozplyne, neřeže
  if(h<.002) discard;
  vec3 N=vec3(vU+(n-.5)*1.6,sqrt(1.-r2)); float o=max(0.,dot(normalize(N),vS)*.65+.35);
  vec3 c=vec3(.15,.135,.125)*(uSlunceBarva*o*o*.55+vO)+vZ*(.06+2.4*n*n*n);
  gl_FragColor=vec4(c*h,h*mix(.35,.85,vG.w)); ${GLSL_KONEC}}`,
    })
    this.plyn = new T.Mesh(ctverec(), this.plynM); this.plyn.frustumCulled = false; this.sP.add(this.plyn)
  }

  /**
   * Zrod n částic. smer null = na všechny strany; `kdy` je čas scény zrodu (může být i za chvíli), hustota = krytí plynu nebo jas jisker.
   */
  zrodit(druh: 0 | 1, n: number, p: T.Vector3, polomer: number, smer: T.Vector3 | null, rozptyl: number, v0: number, v1: number, trva0: number, trva1: number, teplota: number, velikost: number, hustota: number, kdy: number, nx = 0, ny = 0, nz = 0) {
    n = Math.ceil(n); const od = druh ? RJ * S : 0, celkem = (druh ? RP : RJ) * S
    // je-li začátek kruhu už mrtvý, začni znovu od něj: kreslí se pak míň řádků
    if ((this.kde[druh] - od) % S === 0 && this.kde[druh] > od && this.konec[od / S] < this.sd.uCas.value) this.kde[druh] = od
    while (n > 0 && this.nZ < ZRODU) {
      const i = this.kde[druh], x = i % S, y = (i / S) | 0, m = Math.min(n, S - x), k = this.nZ++ * CISEL, D = this.zData
      D[k] = x; D[k + 1] = x + m; D[k + 2] = y; D[k + 3] = 1 + nahoda(); D[k + 4] = p.x; D[k + 5] = p.y; D[k + 6] = p.z; D[k + 7] = polomer
      D[k + 8] = smer?.x ?? 0; D[k + 9] = smer?.y ?? 0; D[k + 10] = smer?.z ?? 0; D[k + 11] = smer ? rozptyl : 10; D[k + 12] = v0; D[k + 13] = v1; D[k + 14] = trva0; D[k + 15] = trva1
      D[k + 16] = teplota; D[k + 17] = velikost; D[k + 18] = hustota; D[k + 19] = kdy; D[k + 20] = nx; D[k + 21] = ny; D[k + 22] = nz; D[k + 23] = 0
      this.konec[y] = Math.max(this.konec[y], kdy + trva1); n -= m; this.kde[druh] = i + m >= od + celkem ? od : i + m
    }
  }
  smaz() { this.konec.fill(-1); this.nZ = 0; this.kde = [0, RJ * S]; this.prazdno = true; this.cas = -1; this.sit.visible = false; this.nProudu = 0 }
  velikost(w: number, h: number) { this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { type: T.HalfFloatType, depthBuffer: false }) }
  get zivych() { let n = 0; const t = this.sd.uCas.value; for (let y = 0; y < R; y++) if (this.konec[y] > t) n += S; return n }

  kresli(r: T.WebGLRenderer, kam: T.PerspectiveCamera, hloubka: T.DepthTexture): T.Texture | null {
    const cas = this.sd.uCas.value, dt = this.cas < 0 ? 0 : Math.max(0, cas - this.cas); this.cas = cas
    let nj = 0, np = 0; for (let y = 0; y < R; y++) if (this.konec[y] > cas) { if (y < RJ) nj = y + 1; else np = y + 1 - RJ }
    if (!nj && !np && !this.nZ) { this.sit.visible = false; return null }
    const u = this.krokM.uniforms, ac = r.autoClear; r.autoClear = false
    if (this.prazdno) { const b = r.getClearColor(new T.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); for (const c of this.cile) { r.setRenderTarget(c); r.clear(true, false, false) } r.setClearColor(b, a); this.prazdno = false }
    const nastav = (m: T.ShaderMaterial) => { const c = this.cile[this.ted].textures; m.uniforms.uA.value = c[0]; m.uniforms.uB.value = c[1]; m.uniforms.uC.value = c[2] }
    if (dt > 0) {
      // nejvýš 0,05 s na krok, jinak by jiskry proletěly trupem (rychlost 4×); po delší pauze se zbytek zahodí
      const n = Math.min(this.nejvysKroku, Math.ceil(dt / 0.05)); u.uDt.value = Math.min(0.05, dt / n); u.uHl.value = hloubka; this.vp.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); (u.uVPi.value as T.Matrix4).copy(this.vp).invert(); u.uOko.value.copy(kam.position); u.uNF.value.set(kam.near, kam.far); u.uNPr.value = this.nProudu
      for (let i = 0; i < n; i++) { nastav(this.krokM); this.ted ^= 1; r.setRenderTarget(this.cile[this.ted]); r.render(this.s, this.k) }
    }
    if (this.nZ) {
      for (let i = 0; i < this.nZ; i++) this.zData[i * CISEL + 19] = Math.min(0.1, cas - this.zData[i * CISEL + 19])   // čas zrodu → věk
      this.zBuf.clearUpdateRanges(); this.zBuf.addUpdateRange(0, this.nZ * CISEL); this.zBuf.needsUpdate = true; this.zGeo.instanceCount = this.nZ
      r.setRenderTarget(this.cile[this.ted]); r.render(this.sZ, this.k); this.nZ = 0
      for (let y = 0; y < R; y++) if (this.konec[y] > cas) { if (y < RJ) nj = Math.max(nj, y + 1); else np = Math.max(np, y + 1 - RJ) }
    }
    nastav(this.jiskM); (this.sit.geometry as T.InstancedBufferGeometry).instanceCount = nj * S; this.sit.visible = nj > 0
    let ven: T.Texture | null = null
    if (np && this.rt) {
      nastav(this.plynM); this.plynM.uniforms.uHl.value = hloubka; this.plynM.uniforms.uPP.value.set(1 / this.rt.width, 1 / this.rt.height); (this.plyn.geometry as T.InstancedBufferGeometry).instanceCount = np * S
      const b = r.getClearColor(new T.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(true, false, false); r.setClearColor(b, a); r.render(this.sP, kam); ven = this.rt.texture
    }
    r.autoClear = ac; return ven
  }
  znicit() { for (const c of this.cile) c.dispose(); this.rt?.dispose(); for (const m of [this.krokM, this.zrodM, this.jiskM, this.plynM]) m.dispose(); for (const g of [this.cely.geometry, this.zGeo, this.sit.geometry, this.plyn.geometry]) g.dispose(); this.sit.removeFromParent() }
}
