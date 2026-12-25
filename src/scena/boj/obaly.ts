/**
 * Průsvitné obaly kolem svazů a stanice: štít pevnosti a kousky velitelů. Všechny v jednom vykreslení.
 * Každý druh má jiný tvar kresby, ne jen barvu, aby se poznal i jako skvrna o pár desítkách pixelů.
 */
import * as T from 'three'
import { GLSL_KONEC, type Sdilene } from '../sdilene'

export const STIT = 0, ZED = 1, RUSENI = 2, LOV = 3, SLIB = 4, OPRAVA = 5, NAVNADA = 6, PRULET = 7
export interface Obal {
  druh: number
  /** živá poloha a osa (směr „dopředu“); čtou se každý snímek */
  p: T.Vector3; osa: T.Vector3
  r: () => number
  t0: number
  /** kdy začne mizet a jak dlouho to trvá */
  konec: number; mizi: number
  barva: T.Color; sila: number
  /** štít: čas roztržení, jinak 0 */
  roztrh: number
}
const DOPADU = 12, NEJVIC = 24

export class Obaly {
  readonly sit: T.Mesh
  seznam: Obal[] = []
  private data = new Float32Array(NEJVIC * 16)
  private buf = new T.InstancedInterleavedBuffer(this.data, 16, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer
  private geo = new T.InstancedBufferGeometry()
  private dopady = Array.from({ length: DOPADU }, () => new T.Vector4(0, 1, 0, -99)); private dalsi = 0
  private zdroj = { value: new T.Vector3(0, 1, 0) }
  constructor(sd: Sdilene, sum: T.Texture) {
    // každý vrchol nese, který roh trojúhelníku je: hranice mezi nejbližšími rohy dají šestiúhelníky bez jediného švu
    const s = new T.IcosahedronGeometry(1, 8), n = s.attributes.position.count, b = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) b[i * 3 + (i % 3)] = 1
    this.geo.setAttribute('position', s.attributes.position); this.geo.setAttribute('roh', new T.BufferAttribute(b, 3))
    ;['iA', 'iB', 'iC', 'iD'].forEach((k, i) => this.geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
    this.sit = new T.Mesh(this.geo, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { ...sd, uSum: { value: sum }, uDop: { value: this.dopady }, uZdroj: this.zdroj },
      vertexShader: /* glsl */ `attribute vec3 roh; attribute vec4 iA,iB,iC,iD; varying vec3 vN,vL,vW,vR; flat varying vec4 vB,vC,vD; flat varying float vBl;
void main(){
  vec3 f=normalize(iB.xyz+vec3(0.,0.,1e-5)), r=normalize(cross(f,abs(f.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))), u=cross(r,f);
  vec3 n=r*position.x+u*position.y+f*position.z, w=iA.xyz+n*iA.w;
  vN=n; vL=position; vW=w; vR=roh; vB=iB; vC=iC; vD=iD; float bk=distance(cameraPosition,iA.xyz)/max(iA.w,.01); vBl=iB.w<.5?mix(.10,1.,smoothstep(1.,3.2,bk)):mix(iB.w>${LOV}.-.5&&iB.w<${LOV}.+.5?.0:.10,1.,smoothstep(1.4,6.5,bk));   // zblízka mluví lodě, obal je znamení do dálky
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum; uniform float uCas; uniform vec4 uDop[${DOPADU}]; uniform vec3 uZdroj;
varying vec3 vN,vL,vW,vR; flat varying vec4 vB,vC,vD; flat varying float vBl;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float sum3(vec3 p){ return texture2D(uSum,p.xy).r*.5+texture2D(uSum,p.yz*1.13+.3).g*.5; }
float jasB(vec3 c){ return dot(c,vec3(.3,.59,.11))*1.6; }
float cara(float x, float s){ return exp(-x*x*s*s); }
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW), B=vC.rgb, c=vec3(0.); float a=vD.x, kryt=0.;
  float nv=abs(dot(N,V)), lem=pow(1.-nv,2.6), rs=sqrt(max(0.,1.-nv*nv)); vec3 vn=(viewMatrix*vec4(N,0.)).xyz; float uh=atan(vn.y,vn.x);
  // vzdálenost od hranice šestiúhelníku
  float mx=max(vR.x,max(vR.y,vR.z)), mn=min(vR.x,min(vR.y,vR.z)), h=mx*2.+mn-1., fw=fwidth(h), hrana=(1.-smoothstep(.02,.05+fw*1.5,h))*min(1.,.09/max(fw,.001));
  int druh=int(vB.w+.5);
  if(druh==${STIT}){
    float k=0.; for(int i=0;i<${DOPADU};i++){ float t=uCas-uDop[i].w; if(t<0.||t>2.6) continue; float d=length(N-uDop[i].xyz); k+=cara(d-t*.62,15.)*exp(-t*2.)*(.35+1.3*hrana)+exp(-d*d*70.)*exp(-t*3.2)*(1.+hrana*1.5)*1.6+exp(-d*d*7.)*exp(-t*4.)*hrana*.6; }
    vec3 M=mix(B,vec3(jasB(B)),.45); float ok=pow(1.-nv,5.);   // v klidu skoro nic: jen tenký okraj a náznak buněk
    c=M*(ok*.30+hrana*lem*.10+.0015)+mix(B,vec3(1.),.4)*k*1.5; kryt=0.;
    if(vD.y>0.){ // trhá se od generátoru dolů, okraj díry hoří
      float n=sum3(N*.9), m=n*.9+(1.-dot(N,uZdroj))*.55, g=vD.y*2.4-m; if(g>.0) discard;
      c*=1.+2.*vD.y; c+=vec3(1.,.72,.38)*(exp(g*24.)*3.2+exp(g*5.)*(.25+hrana)*1.2); }
  } else if(druh==${ZED}){
    float vlna=a*1.5-(1.-vL.z)*.62, je=smoothstep(0.,.18,vlna), cil=.55+.45*sin(uCas*2.1+sum3(N)*9.), klid=mix(1.,.5,smoothstep(1.4,3.,a));
    c=B*(hrana*(.13+.75*lem)*cil+lem*.30+.004)*je*klid+vec3(1.)*cara(vlna-.10,9.)*(hrana*1.4+.12);
  } else if(druh==${RUSENI}){
    // ticho: tma s vypadávajícím obrazem
    vec2 q=floor(gl_FragCoord.xy/vec2(5.,2.)); float z=hash(q+floor(uCas*18.)*1.7), pas=step(.52,texture2D(uSum,vec2(floor(gl_FragCoord.y/3.)*.013,floor(uCas*11.)*.37)).r), kr=fract(rs*2.6-uCas*.55);
    c=B*(lem*.16+step(.86,z)*pas*.10*(.2+rs)+cara(kr-.5,26.)*.07*(1.-rs*.6)); kryt=.36*smoothstep(1.,.8,rs);
  } else if(druh==${LOV}){
    // zaměřovač: čtyři svorky a rysky, dorazí, zaklapne a zůstane
    float zam=smoothstep(.75,.95,a), ot=uh+(1.-zam)*(1.-a)*2.2, kv=cos(ot*4.), sv=smoothstep(.10,.22,kv);
    float ob=smoothstep(.915,.925,rs)*(1.-smoothstep(.94,.95,rs)), ry=smoothstep(.985,.995,abs(cos(ot*2.+.7854)))*smoothstep(.62,.64,rs)*(1.-smoothstep(.985,.995,rs));
    float bl=exp(-pow((a-.95)*5.,2.)); c=B*(ob*sv*(1.25+.35*sin(uCas*7.))+ry*.9)*(1.+3.*bl)+B*bl*(1.-rs)*.5+B*.012; c*=mix(1.,.3,smoothstep(1.3,3.2,a));   // po zaklapnutí ustoupí, ať nezakrývá boj
  } else if(druh==${SLIB}){
    float p=texture2D(uSum,vec2(uh*.8,rs*.35-a*.45)).r; c=B*(lem*.20+smoothstep(.55,.9,p)*(.15+rs)*.26*smoothstep(-.9,.6,vL.y))*smoothstep(0.,.25,a);
  } else if(druh==${OPRAVA}){
    float z=1.25-fract(a*.36)*2.5, d=vL.z-z, pr=cara(d,16.), st=step(0.,d)*exp(-d*3.2); c=B*(pr*(.45+hrana*1.5)+st*(.01+hrana*.26)+lem*.08);
  } else if(druh==${NAVNADA}){
    float s=0.; for(int i=0;i<3;i++){ float p=fract(a*.42+float(i)/3.); s+=cara(rs-p,34.)*(1.-p); } float tr=step(.38,hash(vec2(floor((uh+3.2)*9.),floor(uCas*9.)))); c=B*(s*.62*(.25+.75*tr)+lem*.12*tr);
  } else {
    float az=atan(vL.y,vL.x)*4.4563, ka=floor(az*1.5), h1=hash(vec2(ka,3.)), p=smoothstep(.62,.0,abs(fract(az*1.5)-.5)*2.)*smoothstep(.0,.2,fract(vL.z*.6+h1+uCas*(1.1+h1)))*smoothstep(.75,.25,fract(vL.z*.6+h1+uCas*(1.1+h1))), ce=smoothstep(-.9,.7,vL.z);
    c=B*(p*step(.25,h1)*(.22+rs*.75)+lem*.20*ce+cara(vL.z-.80,12.)*.16)*ce;
  }
  float s=vC.a*vBl*(1.-vD.z); gl_FragColor=vec4(c*s,kryt*s); ${GLSL_KONEC}
}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 7; this.sit.visible = false
  }
  pridej(o: Partial<Obal> & Pick<Obal, 'druh' | 'p' | 'r' | 't0' | 'barva'>): Obal {
    const x: Obal = { osa: new T.Vector3(0, 0, -1), konec: Infinity, mizi: 0.8, sila: 1, roztrh: 0, ...o }
    if (this.seznam.length < NEJVIC) this.seznam.push(x)
    return x
  }
  /** Zásah štítu: směr od středu k místu dopadu. */
  dopad(smer: T.Vector3, cas: number) { this.dopady[this.dalsi].set(smer.x, smer.y, smer.z, cas); this.dalsi = (this.dalsi + 1) % DOPADU }
  /** Odkud se štít trhá (směr od středu). */
  odkud(smer: T.Vector3) { this.zdroj.value.copy(smer).normalize() }
  uber(o: Obal) { const i = this.seznam.indexOf(o); if (i >= 0) this.seznam.splice(i, 1) }
  /** Nech doznít všechno kromě štítu. */
  dozni(cas: number) { for (const o of this.seznam) if (o.druh !== STIT) o.konec = Math.min(o.konec, cas) }
  smaz() { this.seznam = this.seznam.filter((o) => o.druh === STIT); for (const d of this.dopady) d.w = -99 }
  snimek(cas: number) {
    let n = 0
    for (let i = this.seznam.length - 1; i >= 0; i--) if (cas > this.seznam[i].konec + this.seznam[i].mizi) this.seznam.splice(i, 1)
    for (const o of this.seznam) {
      if (cas < o.t0) continue
      const k = n++ * 16, D = this.data
      D[k] = o.p.x; D[k + 1] = o.p.y; D[k + 2] = o.p.z; D[k + 3] = o.r()
      D[k + 4] = o.osa.x; D[k + 5] = o.osa.y; D[k + 6] = o.osa.z; D[k + 7] = o.druh
      D[k + 8] = o.barva.r; D[k + 9] = o.barva.g; D[k + 10] = o.barva.b; D[k + 11] = o.sila * (o.druh === STIT ? 1 : 1 - (o.druh === LOV ? 0.45 : 0.72) * Math.min(1, Math.max(0, (cas - o.t0 - 2.8) / 1.8)))   // po nástupu ztichne, ať nepřekáží boji
      D[k + 12] = cas - o.t0; D[k + 13] = o.roztrh ? Math.max(0, (cas - o.roztrh) / 1.5) : 0; D[k + 14] = cas > o.konec ? Math.min(1, (cas - o.konec) / o.mizi) : 0; D[k + 15] = 0
    }
    this.geo.instanceCount = n; this.sit.visible = n > 0
    if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * 16); this.buf.needsUpdate = true }
  }
  znicit() { this.geo.dispose(); (this.sit.material as T.Material).dispose() }
}
