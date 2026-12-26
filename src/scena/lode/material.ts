import * as T from 'three'
import { GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_STIN, GLSL_SVETLO, SVETEL, type Sdilene } from '../sdilene'
import { GLSL_TELESO } from '../fyzika/teplota'
import { HLOUBKA_STINU } from '../svet/stiny'

/**
 * Plovoucích čísel na instanci: iA poloha+měřítko, iQ natočení, iS poškození/žár/řez/semínko,
 * iT protažení/tah/dlaždic plechu/síla obrysu, iH místo posledního zásahu (v osách lodi) + jeho žár,
 * iR lom: náklon roviny řezu (x, y normály), střed a poloviční tloušťka kusu podél ní; tloušťka 0 = celá loď,
 * iV směr k cíli v osách lodi a jak moc se k němu věže natočily (0 = klidová poloha)
 */
export const KROK_INSTANCE = 28

/** Společné posazení instance, používá ho i stínová mapa. */
const GLSL_INSTANCE = /* glsl */ `
attribute vec4 iA, iQ, iS, iT, iR;
#ifdef VEZE
attribute vec4 iV; attribute vec3 vezP, vezU, vezF;
/* otočí věž kolem její osy k cíli; vrcholy mimo věže mají nulovou osu */
void naMir(inout vec3 p, inout vec3 n){
  if(iV.w<.004||dot(vezU,vezU)<.5) return;
  vec3 b=cross(vezU,vezF), t=iV.xyz-vezU*dot(iV.xyz,vezU); if(dot(iV.xyz,vezU)<-.35) return;   // cíl za palubou: věž zůstane v klidu
  float a=clamp(atan(dot(t,b),dot(t,vezF)),-2.5,2.5)*iV.w, c=cos(a), s=sin(a);
  vec3 d=p-vezP; p=vezP+d*c+cross(vezU,d)*s+vezU*dot(vezU,d)*(1.-c); n=n*c+cross(vezU,n)*s+vezU*dot(vezU,n)*(1.-c);
}
#endif
vec3 usad(vec3 p, out float rez){
  rez = 1.;
  if(iR.w > 0.){                            // kus mezi dvěma rovnoběžnými řezy: vrcholy za řezem se přitisknou k zubaté ploše lomu
    vec3 n = vec3(iR.xy, sqrt(max(.2, 1.-dot(iR.xy,iR.xy))));
    float h = dot(n,p) + .020*sin(p.x*47.+iS.w*9.) + .024*sin(p.y*61.+iS.w*5.) + .011*sin((p.x+p.y)*139.+iS.w*31.), a = iR.z-iR.w, b = iR.z+iR.w;
    rez = min(h-a, b-h); if(h<a) p.z += (a-h)/n.z; else if(h>b) p.z -= (h-b)/n.z;
  }
  return p;
}
`
export interface VolbyMaterialu { nadech?: number; okraj?: number; jas?: number; svetla?: number; detail?: boolean; /** natáčet věže (model má atributy vezP, vezU, vezF) */ veze?: boolean; kvalita?: number }

/** Kovový trup: slunce s GGX leskem, světlo okolí a planety, bodová světla boje, stíny, plechy. Barva strany sílí se vzdáleností. */
export function materialLodi(sd: Sdilene, barva: number, sum: T.Texture, plechy: { value: T.Texture }, o: VolbyMaterialu = {}): T.ShaderMaterial {
  const q = o.kvalita ?? 2
  const defines: Record<string, string | number> = { SVETEL: SVETEL[q] }
  if (o.detail && q > 0) defines.DETAIL = 1
  if (o.veze && q > 0) defines.VEZE = 1
  if (o.detail && q > 1) defines.BOD_PIXEL = 1
  if (q > 1) defines.SONDA = 1
  return new T.ShaderMaterial({
    defines,
    uniforms: {
      ...sd, uSum: { value: sum }, uPlechy: plechy, uStrana: { value: new T.Color(barva) },
      uNadech: { value: o.nadech ?? 1 }, uOkraj: { value: o.okraj ?? 1 }, uJas: { value: o.jas ?? 1 }, uSvetla: { value: o.svetla ?? 0 },
    },
    vertexShader: /* glsl */ `
attribute vec4 barva, data, iH;
varying vec3 vN, vW, vL; varying vec4 vB, vD, vS, vT; varying vec4 vH;
#ifdef DETAIL
varying vec3 vNl; flat varying vec4 vQ;
#endif
#ifndef BOD_PIXEL
varying vec3 vBl;
#endif
${GLSL_KVAT}${GLSL_BOD}${GLSL_INSTANCE}
void main(){
  float rez; vec3 p0 = position, n0 = normal;
  #ifdef VEZE
  naMir(p0, n0);
  #endif
  vec3 p = usad(p0, rez);
  vL = p; p.z *= iT.x;
  vec3 w = otoc(iQ, p*iA.w) + iA.xyz;
  vN = otoc(iQ, n0); vW = w; vB = barva; vD = data; vS = vec4(iS.xy, rez, iS.w); vH = iH;
  // 0 zblízka … 1 v dálce: odtud sílí barva strany a obrys
  vT = vec4(iT.yzw, smoothstep(9., 60., distance(cameraPosition, iA.xyz)/max(iA.w,.01)));
  #ifdef DETAIL
  vNl = n0; vQ = iQ;
  #endif
  #ifndef BOD_PIXEL
  vBl = bodova(w, normalize(vN));
  #endif
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uSum, uPlechy; uniform vec3 uStrana; uniform float uNadech, uOkraj, uCas, uJas, uSvetla;
varying vec3 vN, vW, vL; varying vec4 vB, vD, vS, vT; varying vec4 vH;
#ifdef DETAIL
varying vec3 vNl; flat varying vec4 vQ;
#endif
#ifndef BOD_PIXEL
varying vec3 vBl;
#endif
${GLSL_KVAT}${GLSL_SVETLO}${GLSL_STIN}${GLSL_TELESO}
#ifdef BOD_PIXEL
${GLSL_BOD}
#endif
uniform vec3 uHvezda; uniform float uSyt;
#ifdef SONDA
uniform samplerCube uSonda, uSondaE; uniform float uSondaS;
#endif
float ggx(float nh, float nv, float nl, float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; float k=a*.5; return a2/(3.1416*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float ton=.5;
  #ifdef DETAIL
  { // plechy ze tří směrů v osách lodi
    vec3 n=normalize(vNl), v=pow(abs(n),vec3(6.)); v/=v.x+v.y+v.z; vec3 p=vL*vT.y; float sl=(1.-smoothstep(.25,.8,vT.w))*step(vB.a,.02);   // na světlech plechy nejsou
    vec3 a=texture2D(uPlechy,p.zy).rgb, b=texture2D(uPlechy,p.xz).rgb, c=texture2D(uPlechy,p.xy).rgb;
    ton=mix(.5,a.b*v.x+b.b*v.y+c.b*v.z,sl);
    vec2 na=a.rg*2.-1., nb=b.rg*2.-1., nc=c.rg*2.-1.;
    vec3 d=vec3(0.,na.y,na.x)*v.x+vec3(nb.x,0.,nb.y)*v.y+vec3(nc.xy,0.)*v.z;
    // zblízka ještě jemnější plechování a otřelé hrany; bere se jen ze strany, kam ploška míří
    float bz=(1.-smoothstep(.02,.16,vT.w))*sl; if(bz>.01){ vec3 q=p*4.3+.31; vec2 m=v.y>.5?q.xz:v.x>.5?q.zy:q.xy; vec3 e=texture2D(uPlechy,m).rgb; vec2 ne=(e.rg*2.-1.)*bz; d+=v.y>.5?vec3(ne.x,0.,ne.y)*.55:v.x>.5?vec3(0.,ne.y,ne.x)*.55:vec3(ne,0.)*.55; ton=mix(ton,ton*(.62+e.b*.76),bz); }
    N=normalize(otoc(vQ,normalize(n+d*1.1*sl)));
  }
  #endif
  if(dot(N,V) < 0.) N = normalize(N - 1.02*dot(N,V)*V);
  float dal=vT.w, pos=vS.x;
  vec4 s = texture2D(uSum, (vL.zy*1.7 + vL.x*1.1)*max(1.,vT.y*.17) + vS.w*7.);
  float spal = smoothstep(.0,.35, pos*1.25 - s.r);                  // spálená místa přibývají se škodou
  float kov=vD.b, ao=vD.g, natr=vD.r;
  vec3 b = vB.rgb*uJas;
  float jas = dot(b, vec3(.3,.55,.15));
  b = mix(b, uStrana*(.25+jas)*.62, natr*.95);                       // pruhy a znaky v barvě strany
  b = mix(b, uStrana*(jas*1.15+.06), uNadech*(.02+.07*dal*dal));
  b *= (.82+.36*s.g)*mix(1.,ton*2.,.85);
  b *= 1. - .68*spal;
  float dr = clamp(mix(.60,.30,kov)+(.5-ton)*.55+(s.b-.5)*.22+spal*.3, .2, .92), a=dr*dr;
  #ifdef SONDA
  // ohyb plechu menší než bod obrazu se započítá do drsnosti: lesk pak nejiskří
  { vec3 nx=dFdx(N), ny=dFdy(N); a=sqrt(min(1.,a*a+min(.20,.35*(dot(nx,nx)+dot(ny,ny))))); dr=sqrt(a); }
  #endif
  vec3 F0=mix(vec3(.045),b*1.25,kov);
  float nv=max(dot(N,V),.04), nl=dot(N,uSlunce);
  vec3 H=normalize(V+uSlunce);
  float st = nl>0. ? stin(vW,N) : 0.;
  vec3 dif=b*(1.-.72*kov), F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
  // pod barevnou hvězdou zůstává trup ve svých barvách, její odstín nese okraj
  vec3 c = mix(uSlunceBarva,uHvezda,pow(1.-nv,3.))*max(nl,0.)*st*(dif*mix(1.,ao,.35) + F*min(ggx(max(dot(N,H),0.),nv,max(nl,.02),a),9.));
  // okolí: hvězdy, odraz planety, odlesk oblohy v kovu
  vec3 R=reflect(-V,N), Fo=F0+(max(vec3(1.-dr),F0)-F0)*pow(1.-nv,5.);
  float rp=dot(R,uPlanSmer);
  #ifdef SONDA
  if(uSondaS>0.){ // skutečné okolí: co mají pod sebou, to na nich svítí; slabé vedlejší světlo drží čitelnost i ve stínu planety
    float p=dot(N,uPlanSmer)*.5+.5; vec3 e=textureLod(uSondaE,N,0.).rgb*1.05, l=textureLod(uSonda,R,1.6+dr*5.).rgb*1.25;
    if(uSyt<1.){ e=mix(vec3(dot(e,vec3(.3,.55,.15))),e,uSyt); l=mix(vec3(dot(l,vec3(.3,.55,.15))),l,uSyt); }
    c += (dif*(uNebe*(1.3+.4*N.y+3.6*nv)+max(e,uPlanBarva*p*p*.9)) + Fo*(uNebe*1.6+max(l,uPlanBarva*smoothstep(.1,1.,rp)*.8)))*ao*mix(ao,1.,.3);
  } else
  #endif
  c += (dif*okoli(N) + Fo*(uNebe*1.6+uPlanBarva*(smoothstep(.1,1.,rp)*.9+2.2*smoothstep(.82,.97,rp))))*ao*ao;
  #ifdef BOD_PIXEL
  for(int i=0;i<SVETEL;i++){ vec3 d=uSv[i].xyz-vW; float l=length(d)+1e-3, u=utlum(d,uSv[i].w); if(u<.002) continue; d/=l; float n=max(dot(N,d),0.); vec3 h=normalize(V+d);
    c += uSvB[i]*u*((dif*(n*.93+.07)) + F0*n*min(ggx(max(dot(N,h),0.),nv,max(n,.02),a),6.)); }
  #else
  c += (dif+F0*.35)*vBl;
  #endif
  // vlastní motory osvěcují záď
  float zad=smoothstep(.12,.5,vL.z); c += dif*uStrana*vT.x*zad*zad*.28;
  // světla: okna, pozice, trysky
  float zivy = 1. - smoothstep(.55,1.,pos)*(.55+.45*step(.45, fract(sin(floor(uCas*9.)+vS.w*91.)*43758.5)));
  // zásah vypne po trupu kusy osvětlení a ta se škubavě vracejí
  zivy *= 1. - step(fract(sin(floor(uCas*12.)*1.3+floor(vL.z*22.)*7.1+floor(vL.y*18.)*3.7+vS.w*91.)*43758.5), min(.8,vH.w*.75))*(1.-vD.a);
  float trysk=vD.a;
  vec3 zdroj = mix(vB.rgb*1.7, uStrana*1.5+vB.rgb*.4, uSvetla);
  zdroj *= mix(1.,.55,step(11.,vT.y));   // velké svítící plochy stanic by jinak přepálily obraz
  zdroj = mix(zdroj, (uStrana*.9+vec3(.35))*(1.2+2.2*vT.x), trysk);
  c = mix(c, zdroj*max(zivy,0.), vB.a*step(pos,.985));
  // obrys v barvě strany: zblízka jen náznak, v přehledu nese čitelnost
  float okraj = pow(1. - nv, 3.);
  c += uStrana*(okraj*mix(.04,.34,dal)+.010*dal)*uOkraj*vT.z*(1.-.75*spal);
  // žhavé trhliny, hrany řezu a čerstvý zásah
  // plocha lomu je tmavé nitro s doutnajícími žebry, žhne jen její okraj; na zbytku trupu tenké praskliny
  float nitro = (1.-smoothstep(.001,.006,vS.z)), lomu = 1.-smoothstep(.004,.045,vS.z), zebra = smoothstep(.72,.97,abs(sin(vL.x*64.)*sin(vL.y*58.+1.)));
  c *= 1.-.86*nitro;
  float zhave = mix(lomu*(.25+.9*smoothstep(.35,.7,s.r)), zebra*.35+smoothstep(.62,.80,s.r)*.5, nitro) + (1.-smoothstep(.0,.045,abs(s.b-.52)))*smoothstep(.35,.9,pos)*.5;
  // barva z teploty: tep 1 = 2500 K, tenké hrany a žebra chladnou dřív než masivní okraj
  float tep=min(vS.y,1.5); c += zar(700.+tep*1800.*(.72+.28*s.g)*(.75+.25*clamp(zhave,0.,1.)))*zhave*min(1.,tep*3.);
  // přetržené kabely: krátké modrobílé oblouky v čerstvém lomu a v čerstvé díře po zásahu
  { vec3 dr=vL-vH.xyz; float kde=max(nitro*step(.02,vS.y)*min(1.,tep*2.5), vH.w*(1.-smoothstep(.002,.006,dot(dr,dr)))*.8); if(kde>.05){ vec3 q=floor(vL*70.); float j=fract(sin(dot(q,vec3(12.99,78.23,37.72))+floor(uCas*17.+q.z*.37)*4.17)*43758.5); c+=vec3(1.6,2.6,5.)*smoothstep(.972,.995,j)*kde*2.2; } }
  vec3 dz=vL-vH.xyz; float zh=vH.w*exp(-dot(dz,dz)*(55.+130.*s.g)); c += zar(700.+2300.*min(1.1,zh))*min(1.,zh*4.)*(.5+s.r);
  gl_FragColor = vec4(c, 1.);
  ${GLSL_KONEC}
}`,
  })
}

/** Přelud lodi: blikající obrys bez hmoty. iS.x = síla, iS.y = kolikátý. */
export function materialDucha(sd: Sdilene): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...sd },
    vertexShader: `varying vec3 vN,vW; flat varying vec4 vS; ${GLSL_KVAT}${GLSL_INSTANCE} void main(){ float r; vec3 p=usad(position,r); vec3 w=otoc(iQ,p*iA.w)+iA.xyz; vN=otoc(iQ,normal); vW=w; vS=iS; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uCas; varying vec3 vN,vW; flat varying vec4 vS; void main(){ vec3 V=normalize(cameraPosition-vW); float f=pow(1.-abs(dot(normalize(vN),V)),1.6), b=step(.3,fract(sin(floor(uCas*13.+vS.y*5.)*7.7+vS.w*61.)*4375.5)), r=.65+.35*sin(gl_FragCoord.y*1.3-uCas*20.);
 gl_FragColor=vec4(vec3(1.,.30,.82)*(f*1.5+.16)*r*(.25+.75*b)*vS.x,1.); ${GLSL_KONEC}}`,
  })
}

/** Vykreslení do stínové mapy. */
export function materialStinu(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `${GLSL_KVAT}${GLSL_INSTANCE} void main(){ float r; vec3 p=usad(position,r); p.z*=iT.x; gl_Position=projectionMatrix*viewMatrix*vec4(otoc(iQ,p*iA.w)+iA.xyz,1.); }`,
    // hloubka v jednotkách scény: podle ní se počítá šířka polostínu
    fragmentShader: `void main(){ gl_FragColor=vec4(gl_FragCoord.z*${HLOUBKA_STINU}.); }`,
  })
}

const ATRIBUTY = ['position', 'normal', 'barva', 'data', 'vezP', 'vezU', 'vezF']
/** Síť s vlastním polem instancí; kapacita roste po dvojnásobcích. */
export class Davka {
  readonly sit: T.Mesh
  data: Float32Array
  pocet = 0
  private buf: T.InstancedInterleavedBuffer
  private geo: T.InstancedBufferGeometry
  trojuhelniku = 0
  constructor(g: T.BufferGeometry, mat: T.Material, private kapacita = 8) {
    this.data = new Float32Array(kapacita * KROK_INSTANCE)
    this.buf = this.novyBuf()
    this.geo = new T.InstancedBufferGeometry()
    this.sit = new T.Mesh(this.geo, mat)
    this.sit.frustumCulled = false; this.sit.visible = false; this.sit.matrixAutoUpdate = false
    this.zaklad(g)
  }
  private novyBuf() { return new T.InstancedInterleavedBuffer(this.data, KROK_INSTANCE, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer }
  zaklad(g: T.BufferGeometry) {
    const n = new T.InstancedBufferGeometry()
    for (const k of ATRIBUTY) if (g.attributes[k]) n.setAttribute(k, g.attributes[k])
    n.setIndex(g.index); n.instanceCount = this.pocet
    this.geo.dispose()
    this.geo = n; this.sit.geometry = n
    this.trojuhelniku = (g.index ? g.index.count : g.attributes.position.count) / 3
    this.pripoj()
  }
  private pripoj() {
    ['iA', 'iQ', 'iS', 'iT', 'iH', 'iR', 'iV'].forEach((k, i) => this.geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
  }
  zacni() { this.pocet = 0 }
  /** Vrátí index do `data`, kam zapsat KROK_INSTANCE čísel. */
  misto(): number {
    if (this.pocet >= this.kapacita) {
      this.kapacita *= 2
      const d = new Float32Array(this.kapacita * KROK_INSTANCE); d.set(this.data); this.data = d
      this.buf = this.novyBuf(); this.zaklad(this.geo)
    }
    return this.pocet++ * KROK_INSTANCE
  }
  hotovo() {
    this.sit.visible = this.pocet > 0
    this.geo.instanceCount = this.pocet
    if (!this.pocet) return
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.pocet * KROK_INSTANCE)
    this.buf.needsUpdate = true
  }
  znicit() { this.geo.dispose(); this.sit.removeFromParent() }
}
