/**
 * Vymyšlené světy zblízka: totéž těleso, které je na mapě systému, jen o několik řádů blíž.
 * Mapa se nečte ze souboru, peče se v grafice stejným předpisem a ze stejného semínka jako na mapě (system/telesa.ts), ale jen ta část,
 * nad kterou se bojuje, a s kresbou navíc. Za běhu se pak přidá to, co se hýbe nebo závisí na slunci: víry, mraky, stíny, odlesk, žár, vzduch.
 * Nahrává se až s první bitvou v generovaném systému.
 */
import * as T from 'three'
import type { NebeBitvy } from '../../jadro/typy'
import { GLSL_KONEC } from '../sdilene'
import { PECENI, PECENI_MLHOVINA, recept, receptMlhoviny, SUM, upec } from '../system/telesa'
import type { CiziPlaneta, MistoPlanety, Zadani } from './planeta'
import { smerSlunceZ } from './planeta'
import { vzduch, type Ovzdusi } from './planeta-ovzdusi'
import { ELIPSOID, SPOLECNE, VZDUCH } from './planeta-shader'

type Druh = Exclude<NebeBitvy['druh'], 'pas'>
/** strana napečeného výřezu podle kvality; zkušební stránka si ji zmenší, na procesoru by pečení trvalo minuty */
export const PECENE = { strana: [1024, 1536, 2048] }
const RAD = Math.PI / 180, TYP: Record<Druh, number> = { plynny: 0, ledovy: 1, poustni: 2, oceansky: 3, lavovy: 4, mrtvy: 5 }

/* ───────────── pečení výřezu ───────────── */

/** Kresba, kterou mapa systému nemá: jemne(n) = mapa(n) a k ní drobnější patra téhož. */
const JEMNE: Record<Druh, string> = {
  // malé víry na hranách pásů: šum se stočí ještě před tím, než z něj vzniknou pásy
  plynny: `
vec3 viry(vec3 n,float f,float sila,float hust){ vec3 K=vec3(f,f*1.9,f),i=floor(n*K); vec3 o=n; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 b=i+vec3(x,y,z),h=h3(b+uZ); if(h.x>hust) continue; vec3 k=normalize((b+h3(b+uZ+37.))/K);
  float R=(.10+.19*h.y*h.y)/f; // celý vír se musí vejít do sousední buňky, jinak je vidět řez
  vec3 e=n-k; e.y*=1.9; float d=length(e)/R; if(d>2.3) continue; float u=sila*exp(-d*d*1.3)*(k.y<0.?-1.:1.)*(h.z<.8?1.:-1.); vec3 q=o-k*dot(o,k); o=k*dot(o,k)+q*cos(u)+cross(k,q)*sin(u); } return normalize(o); }
vec4 jemne(vec3 n){
 // střih větru: každý pás táhne kresbu jinam
 float v0=fbm(vec3(n.y*19.,uZ,8.),2)-.5; float klid=smoothstep(.45,1.1,length((n-uVir[0].xyz)*vec3(1.,1.9,1.))/uVir[0].w); // střed velkého víru zůstane hladký
 vec3 q=viry(n,9.,2.2*klid,.5); q=viry(q,17.,2.6*klid,.65); q=viry(q,36.,2.6*(.3+.7*klid),.6);
 q.y+=(fbm(vec3(q.x*9.,q.y*26.,q.z*9.)+uZ+5.,4)-.5)*.012; q=normalize(q);
 vec4 m=mapa(q); vec3 c=m.rgb*m.rgb; vec3 w=vec3(fbm(q*14.+uZ,4),fbm(q*14.+uZ+9.,4),fbm(q*14.+uZ+21.,4))-.5;
 float a=fbm(q*vec3(26.,170.,26.)+w*vec3(14.,9.,14.)+v0*20.,5), b=1.-abs(fbm(q*vec3(38.,120.,38.)+w*16.+uZ+50.,4)*2.-1.);
 c*=1.+(a-.5)*.55; c=mix(c,uC,pow(b,6.)*.22*smoothstep(.45,.62,fbm(q*vec3(5.,16.,5.)+uZ+3.,3)));
 // bouřkové kupy: hroznovité světlé mraky v některých pásech
 float kde=smoothstep(.55,.68,fbm(vec3(n.y*13.,uZ+77.,1.),2))*smoothstep(.5,.66,fbm(q*9.+uZ+12.,4)); vec3 k=bunky(q*vec3(70.,95.,70.)+w*5.); float kupa=kde*smoothstep(.62,.12,k.x); c=mix(c,uC*1.08,kupa*.6);
 return vec4(sqrt(clamp(c,0.,1.)),clamp(.5+(dot(c,vec3(.3,.59,.11))-.4)*.5+kupa*.25,0.,1.));
}`,
  ledovy: `
vec4 jemne(vec3 n){ vec4 m=mapa(n); vec3 c=m.rgb*m.rgb; float h=m.a; vec3 w=vec3(fbm(n*9.+uZ,3),fbm(n*9.+uZ+5.,3),fbm(n*9.+uZ+11.,3))-.5;
 for(int i=0;i<2;i++){ float f=i==0?26.:58.; vec3 b=bunky(n*f+w*(i==0?4.:7.)+uZ+float(i)*17.); float r=b.y-b.x, k=smoothstep(.40,.60,fbm(n*f*.22+float(i)*5.+uZ,3)), t=smoothstep(.10,.0,r)*k; c=mix(c,mix(uA,uD,smoothstep(.4,.6,fbm(n*7.+uZ+float(i)*3.,3))),t*(i==0?.55:.35)); h+=(smoothstep(.26,.11,r)*k*.35-t)*(i==0?.030:.014); }
 vec2 k=krat(n,42.,.16,uZ+11.)*.5+krat(n,95.,.2,uZ+17.)*.25; h+=k.x*.12; c*=1.+k.y*.22; float j=fbm(n*120.+w*6.,5)-.5; h+=j*.030; c*=1.+j*.16;
 return vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.)); }`,
  poustni: `
vec4 jemne(vec3 n){ vec4 m=mapa(n); vec3 c=m.rgb*m.rgb; float h=m.a; vec3 w=vec3(fbm(n*8.+uZ,4),fbm(n*8.+uZ+5.,4),fbm(n*8.+uZ+11.,4))-.5;
 // vyschlá koryta a hřebeny
 float kor=smoothstep(.05,.0,abs(fbm(n*15.+w*3.5+uZ+60.,6)-.5))*smoothstep(.46,.60,fbm(n*4.+uZ+20.,4)), hr=pow(1.-abs(fbm(n*30.+w*5.+uZ+7.,5)*2.-1.),3.);
 h+=hr*.045-kor*.05; c*=1.-kor*.30+(hr-.3)*.16;
 // pole dun
 float du=smoothstep(.52,.64,fbm(n*3.6+uZ+88.,4)), s=dot(n,normalize(vec3(.6,.35,.7)))*640.+w.x*34.+w.y*20.; s=fract(s*.15915); s=s<.7?s/.7:(1.-s)/.3; h+=du*s*.012; c=mix(c,uC*(.86+.2*s),du*.55);
 vec2 k=krat(n,60.,.14,uZ+11.)*.5+krat(n,130.,.18,uZ+17.)*.25; h+=k.x*.10; c*=1.+k.x*.18+k.y*.14; float j=fbm(n*130.+w*5.,5)-.5; h+=j*.028; c*=1.+j*.24;
 return vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.)); }`,
  oceansky: `
vec4 jemne(vec3 n){ vec4 m=mapa(n);
 if(uPruchod>.5){ vec3 w=vec3(fbm(n*22.+uZ,3),fbm(n*22.+uZ+5.,3),fbm(n*22.+uZ+11.,3))-.5; float d=fbm(n*66.+w*7.,5)-.5, b=bunky(n*52.+w*3.).x; float x=m.r; x=clamp(x+d*1.1*x*(1.3-x)+(.42-b)*.40*smoothstep(.03,.30,x)*(1.-smoothstep(.45,.95,x)),0.,1.); return vec4(x,0.,0.,1.); }
 vec3 c=m.rgb*m.rgb; vec3 w=vec3(fbm(n*2.1+uZ,5),fbm(n*2.1+uZ+9.,5),fbm(n*2.1+uZ+21.,5))-.5; float a=fbm(n*1.7+w*1.5+uZ,7), voda=1.-smoothstep(.005,.05,m.a);
 // mělčiny kolem pobřeží a na nich útesy
 float mel=smoothstep(.505,.541,a+(fbm(n*44.+uZ,5)-.5)*.02)*voda; c=mix(c,mix(uB*1.7+vec3(0.,.05,.05),uD,.32),mel*.55);
 float j=fbm(n*110.,5)-.5, hr=pow(1.-abs(fbm(n*24.+uZ+7.,6)*2.-1.),3.); c*=1.+(j*.45+(hr-.3)*.35)*(1.-voda); float h=m.a+(j*.05+hr*.12)*(1.-voda);
 return vec4(sqrt(clamp(c,0.,1.)),voda>.5?m.a:clamp(h,.05,1.)); }`,
  lavovy: `
vec4 jemne(vec3 n){ vec4 m=mapa(n); vec3 c=m.rgb*m.rgb; float z=clamp((.5-m.a)*2.,0.,1.), h=max(m.a,.5); vec3 w=vec3(fbm(n*8.+uZ,4),fbm(n*8.+uZ+5.,4),fbm(n*8.+uZ+11.,4))-.5;
 float okoli=smoothstep(.62,.40,fbm(n*2.2+uZ+4.,4)); vec3 kr=vec3(1.);
 for(int i=0;i<2;i++){ float f=i==0?21.:52.; vec3 b=bunky(n*f+w*(i==0?4.5:8.)+uZ+float(i)*17.); float r=b.y-b.x, t=smoothstep(i==0?.075:.09,.0,r)*smoothstep(.60,.42,fbm(n*f*.2+float(i)*5.+uZ+2.,3)); z=max(z,t*(i==0?.62:.36)*(.35+.65*okoli)); h+=(.10-smoothstep(.22,.0,r)*.10)*(i==0?.35:.18); c*=.86+.28*b.z; }
 // kůra na jezerech praská na kry
 vec3 b=bunky(n*46.+w*13.); float kra=smoothstep(.02,.16,b.y-b.x); z*=1.-kra*(.62+.26*b.z)*smoothstep(.22,.5,z);
 float j=fbm(n*120.+w*6.,5)-.5; h+=j*.05; c*=1.+j*.55; c=mix(c,uC*.8,smoothstep(.15,.0,z)*smoothstep(.0,.05,z)*.5);
 return vec4(sqrt(clamp(c,0.,1.)),z>.015?.5*(1.-z):clamp(h,.5,1.)); }`,
  mrtvy: `
vec4 jemne(vec3 n){ vec4 m=mapa(n); vec3 c=m.rgb*m.rgb; float h=m.a; vec2 k=krat(n,75.,.6,uZ+21.)*.26+krat(n,150.,.7,uZ+27.)*.15; h+=k.x*.36; c*=1.+k.y*.35+k.x*.25;
 float j=fbm(n*105.+uZ,5)-.5, r=fbm(n*13.+uZ,5)-.5; h+=j*.030+r*.03; c*=1.+j*.34+r*.18;
 // paprsky vyvrženého světlého prachu kolem dvou mladých kráterů
 for(int i=0;i<2;i++){ vec3 q=normalize(h3(vec3(uZ,float(i)*3.,5.))-.5); vec3 e=n-q; float d=length(e); vec3 x=normalize(cross(q,vec3(.3,1.,.2))),y=cross(q,x); float a=atan(dot(e,y),dot(e,x)), p=fbm(vec3(cos(a)*7.,sin(a)*7.,uZ+float(i)),4); c=mix(c,uC,smoothstep(.52,.72,p)*exp(-d*3.4)*smoothstep(.02,.06,d)*.75); }
 return vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.)); }`,
}
/** Napeče kus koule ve stereografické rovině kolem bodu; po pruzích, aby slabá grafika nedostala jeden dlouhý úkol. */
function upecVyrez(r: T.WebGLRenderer, roz: number, telo: string, vyraz: string, un: Record<string, T.IUniform>, osy: T.Matrix3, pul: number, jemna: boolean): T.WebGLRenderTarget {
  const c = new T.WebGLRenderTarget(roz, roz, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false, type: jemna ? T.HalfFloatType : T.UnsignedByteType })
  c.texture.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy())
  const m = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { ...un, uL: { value: osy }, uRoz: { value: pul } }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vU; uniform mat3 uL; uniform float uRoz; ${SUM}\n${telo}\nvoid main(){ vec2 p=vU*uRoz; float k=dot(p,p); vec3 n=normalize((vec3(2.*p,1.-k)/(1.+k))*uL); ${vyraz} }`,
  })
  const s = new T.Scene(), q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), m), k = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; s.add(q)
  const pred = r.getRenderTarget(), ac = r.autoClear, PRUHU = 8, v = roz / PRUHU; r.autoClear = false; c.scissorTest = true
  for (let i = 0; i < PRUHU; i++) { c.scissor.set(0, i * v, roz, v); c.texture.generateMipmaps = i === 0 || i === PRUHU - 1; r.setRenderTarget(c); r.render(s, k) }
  c.scissorTest = false; r.setRenderTarget(pred); r.autoClear = ac; m.dispose(); q.geometry.dispose(); return c
}

/* ───────────── kreslení ───────────── */

/** V plánování povrch ustoupí: třetina jasu, méně barvy a kousek do modra, aby na něm byly vidět lodě, mřížka a kružnice. */
const TLUM = /* glsl */ `
uniform float uTlum; vec3 ztlum(vec3 c){ return mix(c,mix(vec3(jas(c)),c,.5)*vec3(.80,.95,1.24)*.35,uTlum); }
`
const HLAVA = TLUM + /* glsl */ `
uniform vec3 uPrum;
uniform mat3 uL; uniform float uRoz, uTex, uVysk, uZar2; uniform vec3 uOvz, uA, uB, uC, uD; uniform vec2 uDel; uniform sampler2D uMraky, uZare; uniform vec4 uStinM;
vec2 naV(vec3 q){ vec3 l=uL*q; return l.xy/(1.+l.z)/uRoz*.5+.5; }
/** dva pootočené vzorky v rovině výřezu: bez švů, opakování není poznat */
vec4 sumP(vec2 p, float k){ return clamp((texture2D(uSum,p*k)+texture2D(uSum,mat2(.79,.61,-.61,.79)*p*k*.617+.37)-1.)*.72+.5,0.,1.); }
/** stín měsíce na osvětlené straně */
float stinM(vec3 p){ if(uStinM.w<=0.) return 1.; vec3 m=uStinM.xyz+uSl-p; float s=dot(m,uSl), r=length(m-uSl*s); return s>0.?1.-.94*(1.-smoothstep(uStinM.w*.6,uStinM.w*1.35,r)):1.; }
`

const PEVNA = /* glsl */ `
float vyska(vec2 u, float lod){ return textureLod(uMapa,u,lod).a; }
#if DRUH==3
float mrak(vec2 u, float lod){ return textureLod(uMraky,u,lod).r; }
#endif
vec3 povrch(vec3 N, vec3 V, vec3 l, vec2 p, vec2 u, vec2 dx, vec2 dy){
  float px=max(length(dx),length(dy)), lod=log2(max(px*uTex,1.)), mu=dot(N,uSl), k2=1.+dot(p,p), nv=max(.04,dot(N,V)), m=4.*uRoz/k2;
  // osy výřezu na povrchu; m = oblouk na jednotku u
  vec3 K=l+vec3(0.,0.,1.), X=(vec3(1.,0.,0.)-p.x*K)*uL, Y=(vec3(0.,1.,0.)-p.y*K)*uL;
  vec4 t=textureGrad(uMapa,u,dx,dy); vec3 b=t.rgb*t.rgb;
  vec3 kS=normalize(uSl-N*mu); vec2 ks=vec2(dot(kS,X),dot(kS,Y))/m; float tg=max(mu,.02)/sqrt(max(1e-3,1.-mu*mu));
  float blizko=1.-smoothstep(.0005,.0040,px*m);
  vec4 s=sumP(p,17.); 
  #if KV>0
  vec4 s2=sumP(p,61.);
  #else
  vec4 s2=s;
  #endif
  float voda=0.;
  #if DRUH==3
  voda=1.-smoothstep(.005,.05,t.a);
  #endif
  b*=1.+((s.r-.5)*.30+(s2.g-.5)*.34)*blizko*(1.-voda*.9);
  #if DRUH==1
  b*=vec3(.90,1.01,1.15);
  #endif
  // v plánování ustoupí i kontrast kresby a reliéfu
  b=mix(b,uPrum,uTlum*.5*(1.-voda));
  // reliéf ze sklonu výšek
  float e=max(1./uTex,px*.7); vec2 sk=vec2(vyska(u+vec2(e,0.),lod)-vyska(u-vec2(e,0.),lod),vyska(u+vec2(0.,e),lod)-vyska(u-vec2(0.,e),lod))*uVysk/(2.*e*m);
  sk+=((s.gb-.5)*.16+(s2.rb-.5)*.20)*blizko*(1.-voda);
  sk*=1.-.65*uTlum;
  vec3 n2=normalize(N-(X*sk.x+Y*sk.y)*(1.-voda)); float ml=max(0.,dot(n2,uSl))*smoothstep(-.03,.03,mu), stin=stinM(N);
  #if KV>1 && DRUH!=3
  // dlouhé stíny za nízkého slunce: krok za krokem ke slunci po výškách
  if(mu>-.03&&mu<.5){ float h0=t.a; for(int i=1;i<=6;i++){ float q=float(i*i)*.0012, h=vyska(u+ks*q,lod+float(i)*.35); stin=min(stin,1.-smoothstep(0.,uVysk*.10,(h-h0)*uVysk-q*tg-q*q*.5)); } }
  #endif
  stin=mix(stin,1.,uTlum*.55);
  #if JE_VZDUCH
  vec3 S=slunceV(0.,mu), nebe=obloha(mu,.25);
  #else
  vec3 S=vec3(smoothstep(-.012,.014,mu)), nebe=vec3(0.);
  #endif
  vec3 c;
  #if DRUH==5
  // prach bez vzduchu: kotouč za úplňku je plochý (Lommel–Seeliger)
  float mv=max(.05,dot(n2,V)), ls=ml/(ml+mv); c=b*S*mix(ml,2.*ls,.5)*smoothstep(0.,.2,ml+.02)*stin*(1.+.3*pow(max(0.,dot(V,uSl)),14.))*uSvit*.31831*1.15+b*vec3(.006,.007,.010);
  #elif DRUH==3
  // mraky: při šikmém pohledu se posouvají proti hladině a vrhají na ni stín
  vec2 po=vec2(0.); float HM=.0034; vec2 pos=vec2(uCas*.00006,0.);
  #if KV>0
  vec3 Vt=V-N*dot(N,V); po=vec2(dot(Vt,X),dot(Vt,Y))/m*HM/max(.12,nv);
  #endif
  vec2 um=u+pos+po*.7; float cl=textureGrad(uMraky,um,dx,dy).r; vec4 sm=sumP(p+po*2.*uRoz,29.); cl=clamp(cl+((sm.g*.6+s2.b*.4)-.5)*.42*blizko*cl*(1.35-cl)*1.6,0.,1.);
  float st=mrak(u+pos+ks*min(HM*.6/tg,.03),lod+.7);
  #if KV>1
  st=max(st,mrak(u+pos+ks*min(HM/tg,.05),lod+1.2)*.85);
  #endif
  c=b*(S*ml*(1.-.84*st*(1.-voda*.35))+nebe*(1.-.3*st))*uSvit*.31831*mix(1.2,.9,voda);
  #if KV>0
  // odlesk slunce: sklony vln podle větru (Cox a Munk), k tomu zrcadlená obloha
  if(mu>-.02){ vec3 H=normalize(V+uSl); float a2=mix(.010,.046,clamp(sumP(p,3.).r*.75+s.r*.25,0.,1.)), nh=max(0.,dot(N,H)), nl=max(0.,mu), D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)), F=.02+.98*pow(1.-max(0.,dot(V,H)),5.), r=sqrt(sqrt(a2)), k=(r+1.)*(r+1.)*.125, G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);
    c+=voda*(min(D*F*G,11.)*nl*S*(1.-st)*(.8+.4*s2.r)+(.02+.6*pow(1.-nv,5.))*nebe*.31831)*uSvit; }
  #endif
  float vys=mrak(um+ks*.0016,lod+.8)-mrak(um,lod+.8), zk=0.;
  #if KV>1
  zk=smoothstep(0.,.35,max(mrak(um+ks*.006,lod+1.)-cl-.006*tg/HM,mrak(um+ks*.014,lod+1.5)-cl-.014*tg/HM));
  #endif
  float sv=max(0.,mu+.02), a=min(1.,(1.-exp(-cl*cl*4.2-cl*1.1))*1.02); vec3 SM=slunceV(HM,min(1.,mu+.014));
  vec3 cm=(SM*(sv*.80+.16*sqrt(sv))*max(.15,1.-clamp(vys*1.5,-.5,.7)*(.5+.9*exp(-max(mu,0.)*8.)))*(1.-.6*zk)*stin+obloha(mu+.012,.75)*1.2)*uSvit*.31831*.80;
  cm+=SM*uSvit*.05*pow(max(0.,dot(-V,uSl)),6.)*(1.-cl)*cl*4.*sv;
  c=mix(c*stin,cm,a);
  float noc=1.-smoothstep(-.14,-.015,mu); c+=noc*(b*.012+vec3(.0022,.0030,.0046)*(1.+a*3.));
  #if KV>0
  c+=vec3(.62,.74,1.)*boure(p*34.,.962,dFdx(p),dFdy(p))*a*a*noc*1.5;
  #endif
  c+=vybuch(N)*(b*1.4+vec3(.5)*a);
  #else
  c=b*(S*ml*stin+nebe*1.1)*uSvit*.31831*1.2+b*vec3(.004,.0048,.0066);
  #endif
  #if DRUH==1
  // led: světlo jím prosákne kus za hranici stínu a praskliny zmodrají; za nízkého slunce se plochy zalesknou
  float hl=smoothstep(.52,.36,t.a); c+=vec3(.20,.46,.95)*(smoothstep(-.20,.22,mu)*(1.-ml)*(.030+.10*hl))*uSvit*.31831;
  #if KV>0
  if(mu>0.){ vec3 H=normalize(V+uSl); float a2=mix(.03,.16,s.b), nh=max(0.,dot(normalize(mix(N,n2,.45)),H)), D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)), F=.03+.97*pow(1.-max(0.,dot(V,H)),5.); c+=min(D*F*.25/max(.12,nv),3.)*mu*S*stin*uSvit*(1.-hl*.7)*(.5+s2.r); }
  #endif
  // okrajová záře: jemné krystalky nad povrchem lámou světlo dopředu
  c+=vec3(.48,.74,1.)*pow(1.-nv,4.)*(smoothstep(-.12,.30,mu)*.10+pow(max(0.,dot(-V,uSl)),6.)*.5*smoothstep(-.2,.05,mu))*uSvit*.31831;
  #endif
  #if DRUH==2
  // písečné bouře: vlečou se po větru a zakrývají kresbu
  #if KV>0
  { vec2 q=p+vec2(uCas*.00022,0.); float d1=sumP(q,1.7).r, d2=sumP(q+d1*.03,5.3).g, b0=smoothstep(.50,.74,d1*.62+d2*.38)*(.62+.6*(s.g-.2)); b0=clamp(b0,0.,.86);
    vec3 pr=mix(uC,vec3(.8,.72,.6),.25)*(S*(max(0.,mu)*.85+.10*sqrt(max(0.,mu)))+nebe*1.3)*uSvit*.31831; c=mix(c,pr,b0); }
  #endif
  #endif
  #if DRUH==4
  { float z=clamp((.5-t.a)*2.,0.,1.), tep=.72+.42*sumP(p+vec2(uCas*.0006,uCas*.0002),23.).r+.10*sin(uCas*.5+p.x*90.+p.y*60.), zh=uZar2*mix(.42,1.,1.-smoothstep(-.05,.30,mu));
    // žár podle teploty: okraj koryta rudý, proud oranžový, čerstvá láva žlutá
    c=mix(c,c*.35,z); c+=(vec3(1.,.13,.012)*pow(z,1.2)*.85+vec3(1.,.42,.07)*pow(z,2.6)*1.5+vec3(1.,.78,.36)*pow(z,7.)*1.3)*tep*zh;
    // odlesk žáru na okolní skále a v kouři nad ní
    float o1=textureLod(uZare,u,lod*.5+1.6).r, o2=textureLod(uZare,u,4.2).r; c+=(b*5.+.05)*vec3(1.,.27,.05)*o1*.55*zh+vec3(1.,.24,.05)*o2*.12*zh; }
  #endif
  #if DRUH!=3
  c+=b*vybuch(N)*1.3;
  #endif
  return c;
}
void main(){
  vec3 rd=normalize(vR), ro=uKam; float b=dot(ro,rd), d2=dot(ro,ro)-b*b, R=1.+uStrop;
  if(b>0.||d2>R*R) discard;
  float d=sqrt(d2), pix=max(fwidth(d),1e-6), kryt=clamp((1.-d)/pix+.5,0.,1.); bool zem=d<1.; vec3 P=vec3(1.), L=vec3(0.), c=vec3(0.);
  #if JE_VZDUCH
  L=vzduch(ro,rd,-b-sqrt(max(0.,R*R-d2)),zem?-b-sqrt(1.-d2):-b+sqrt(max(0.,R*R-d2)),zem,P);
  #endif
  vec3 N=normalize(ro+rd*(-b-sqrt(max(1.-d2,0.)))), l=uL*N; vec2 p=l.xy/(1.+l.z), u=p/uRoz*.5+.5, dx=dFdx(u), dy=dFdy(u);
  if(kryt>0.) c=povrch(N,-rd,l,p,u,dx,dy)*P;
  #if DRUH==4
  // kouř nad nocí svítí odrazem lávy
  { float mu=dot(normalize(ro-rd*b),uSl); L+=vec3(1.,.25,.05)*(d>1.?exp(-(d-1.)/.0042):pow(d,40.))*.055*uZar2*(1.-smoothstep(-.1,.35,mu)*.8); }
  #endif
  gl_FragColor=vec4(ztlum(c*kryt+L),mix(1.-jas(P),1.,kryt)); ${GLSL_KONEC}
}`

const PLYNNA = /* glsl */ `
vec3 barva(vec2 u, vec2 dx, vec2 dy){ vec3 c=textureGrad(uMapa,u,dx,dy).rgb; return c*c; }
vec3 mraky(vec3 q, vec2 u, vec2 dx, vec2 dy, float bl){
  #if KV>0
  float la=q.y, lo=atan(q.x*uDel.x-q.z*uDel.y,q.z*uDel.x+q.x*uDel.y); vec3 E=vec3(q.z,0.,-q.x), S=vec3(0.,1.,0.)-q*q.y;
  float f=uCas*.010; vec4 w=texture2D(uSum,vec2(lo*1.1,la*2.9)), w2=texture2D(uSum,vec2(lo*4.1+w.r*.12,la*12.));
  // víry se točí na místě, pásy se proti sobě posouvají: dvě fáze téhož pohybu se prolínají, proto nikdy nekončí
  vec2 vir=vec2(w.g-.5,(w.b-.5)*.42)*.036+vec2(w2.g-.5,(w2.r-.5)*.4)*.008; float proud=sin(la*23.)*.022+sin(la*61.+1.)*.007; vec3 c=vec3(0.);
  for(int i=0;i<2;i++){ float p=fract(f+float(i)*.5), a=1.-abs(p*2.-1.), k=(p-.5)*2.; vec3 m=barva(naV(q+E*(vir.x*k+proud*(p-.5))+S*vir.y*k),dx,dy);
    vec2 d=vec2(lo+vir.x*k*8.+proud*p*2.,la+vir.y*k*4.)*vec2(6.2,54.); float v1=texture2D(uSum,d).r-.5, v2=texture2D(uSum,mat2(.98,.19,-.19,.98)*d*vec2(2.3,2.7)+v1*.10).g-.5, v3=texture2D(uSum,mat2(.97,-.24,.24,.97)*d*vec2(5.3,6.1)+v2*.10).b-.5;
    c+=m*(1.+v1*.16*smoothstep(1.6,.2,bl)+v2*.17*smoothstep(1.2,.1,bl)+v3*.17*smoothstep(.6,.05,bl))*a; }
  return c;
  #else
  return barva(u,dx,dy);
  #endif
}
void main(){
  vec3 rd=normalize(vR), ro=uKam, q, N; float bliz, t=elipsoid(ro,rd,q,N,bliz), pix=clamp(fwidth(bliz),1e-6,.02); vec4 ven=vec4(0.); // za kamerou bliz skočí, bez meze by tam byla čára
  vec3 l=uL*q; vec2 p=l.xy/(1.+l.z), u=p/uRoz*.5+.5, dx=dFdx(u), dy=dFdy(u);
  if(bliz<1.+pix){
    float mu0=dot(N,uSl), mu=max(.02,dot(N,-rd)), px=max(length(dx),length(dy)), m=4.*uRoz/(1.+dot(p,p)), bl=px*m*240., lod=log2(max(px*uTex,1.));
    vec3 a=mix(mraky(q,u,dx,dy,bl),uPrum,uTlum*.45);
    #if KV>1
    // světlé kupy leží výš než tmavé pásy: nízké slunce kreslí jejich hrany a dlouhé stíny
    if(mu0>-.06){ vec3 K=l+vec3(0.,0.,1.), X=(vec3(1.,0.,0.)-p.x*K)*uL, Y=(vec3(0.,1.,0.)-p.y*K)*uL, kS=normalize(uSl-N*mu0); vec2 ks=vec2(dot(kS,X),dot(kS,Y))/m;
      float h0=textureLod(uMapa,u,lod+.5).a, h1=textureLod(uMapa,u+ks*.0034,lod+.5).a, h2=textureLod(uMapa,u+ks*.012,lod+1.2).a, h3_=textureLod(uMapa,u+ks*.028,lod+2.).a, nz=1./(1.+max(mu0,0.)*5.);
      a*=1.+clamp((h0-h1)*5.,-.5,.65)*nz; a*=1.-.60*nz*max(smoothstep(.02,.14,h2-h0),smoothstep(.04,.18,h3_-h0)); }
    #endif
    float s=max(mu0,0.); vec3 k=vec3(.94,.975,1.02), c=a*pow(vec3(s+1e-4),k)*pow(vec3(mu),k-1.)*smoothstep(-.02,.09,mu0);
    // mlha nad mraky: ke kraji zesvětlá a do noci přejde teplým lemem
    float hr=pow(1.-mu,3.2); c+=uOvz*hr*smoothstep(-.12,.35,mu0)*.20+vec3(.95,.46,.22)*exp(-pow((mu0-.03)*18.,2.))*.006; c*=stinM(q);
    c=c*uSvit*.31831*1.15+a*vybuch(q)*.55;
    #if KV>0
    { float noc=1.-smoothstep(-.10,.04,mu0); if(noc>0.) c+=noc*a*vec3(.0035,.0045,.0070)+vec3(.70,.80,1.)*noc*(a+.1)*(boure(p*30.,.955,dx,dy)*1.7+boure(p*12.+.3,.97,dx,dy)*1.2); }
    #endif
    ven=vec4(c,1.)*clamp((1.-bliz)/pix+.5,0.,1.);
  }
  if(bliz>1.-pix&&bliz<1.04){ vec3 pT=normalize(ro-rd*dot(ro,rd)); float h=max(0.,bliz-1.), mu=dot(pT,uSl), za=pow(max(0.,dot(rd,uSl)),8.); ven.rgb+=(1.-ven.a)*uSvit*(uOvz*.15*exp(-h/.0034)+uOvz*vec3(.55,.75,1.15)*.05*exp(-h/.0085))*(smoothstep(-.06,.3,mu)+za*1.5*smoothstep(-.22,0.,mu)); }
  if(ven.a<=0.&&dot(ven.rgb,vec3(1.))<=0.) discard;
  ven.rgb=ztlum(ven.rgb); gl_FragColor=ven; ${GLSL_KONEC}
}`

/** Pás kamení zevnitř: žádná koule, jen kamení a prach dokola podél jedné roviny. Kameny jsou nakreslené koule s hrbolatým okrajem ve čtyřech vrstvách. */
const PAS = TLUM + /* glsl */ `
uniform vec3 uOsN, uOsX; uniform float uZrno;
vec3 kameni(vec2 g, float N, float R, float hust, float jr, vec3 sl, inout float a, vec3 c){
  float K=N/6.2831853; vec2 q=vec2(g.x+uCas*jr,g.y)*K, i=floor(q), f=q-i; i.x=mod(i.x,N); float h=hash1(i+uZrno+N), dens=exp(-pow((i.y+.5)/K/.17,2.));
  if(h>hust*dens) return c; float h2=hash1(i*1.7+uZrno+3.), h3=hash1(i*2.3+uZrno+9.), r=R*(.25+.75*h2*h2*h2)*.5; vec2 s=vec2(hash1(i+5.1+uZrno),hash1(i+8.7+uZrno))*(1.-2.*r)+r; vec2 d=(f-s)/r; if(dot(d,d)>1.) return c;
  float u=h3*6.28+uCas*.012*(h2-.5); d=mat2(cos(u),sin(u),-sin(u),cos(u))*d; vec2 e=d*vec2(1.,1.+.5*h3); vec4 n=texture2D(uSum,d*.16+h2*7.), n2=texture2D(uSum,d*.55+h3*5.); float l=length(e)*(1.18+(n.r-.5)*.75), px=fwidth(l); if(l>1.) return c;
  vec3 nn=normalize(vec3(e+(n.gb-.5)*1.3+(n2.rg-.5)*.9,sqrt(max(.02,1.-l*l)))); nn.xy=mat2(cos(u),-sin(u),sin(u),cos(u))*nn.xy; float kr=smoothstep(1.,1.-max(px*1.5,.02),l);
  vec3 b=mix(vec3(.20,.165,.135),vec3(.50,.43,.35),h3)*(.6+.8*n2.b); vec3 v=b*(max(0.,dot(nn,sl))*uSvit*.55+vec3(.055,.056,.066))+uSvit*.10*pow(1.-nn.z,2.5)*max(0.,-sl.z);
  c=mix(c,v,kr); a=max(a,kr); return c; }
void main(){
  vec3 d=normalize(vR); float h=dot(d,uOsN); vec3 z=cross(uOsN,uOsX); float az=atan(dot(d,z),dot(d,uOsX)), la=asin(clamp(h,-1.,1.)); if(abs(la)>.62) discard;
  vec3 r0=normalize(cross(uOsN,d)), n0=cross(d,r0); vec3 sl=vec3(dot(uSl,r0),dot(uSl,n0),-dot(uSl,d));
  // prach: svítí hlavně proti slunci, v něm tmavé pruhy
  vec4 s1=texture2D(uSum,vec2(az*.4774648,la*1.1+.3)), s2=texture2D(uSum,vec2(az*1.7507044+uCas*.0002,la*4.5+s1.g*.3)); float c0=dot(d,uSl), pr=exp(-pow(la/.16,2.))*(.35+.9*smoothstep(.3,.75,s1.r*.6+s2.g*.4))+.18*exp(-pow(la/.30,2.))*s1.b*1.4;
  float faze=.30+.90*pow(max(0.,c0),4.)+1.2*pow(max(0.,c0),60.)+.12*pow(max(0.,-c0),4.); float a=clamp(pr*.42*smoothstep(.62,.4,abs(la)),0.,.8); vec3 c=vec3(.68,.55,.43)*uSvit*.31831*faze*a;
  float ak=0.; vec3 k=vec3(0.); vec2 g=vec2(az,la);
  k=kameni(g,420.,.95,.75,.00010,sl,ak,k); k=kameni(g+.013,190.,.95,.62,.00016,sl,ak,k);
  #if KV>0
  k=kameni(g+.031,96.,.95,.42,.00026,sl,ak,k);
  #endif
  k=kameni(g+.057,44.,.92,.20,.00040,sl,ak,k);
  gl_FragColor=vec4(ztlum(mix(c,k,ak)),max(a,ak)*(1.-.35*uTlum)); ${GLSL_KONEC}
}`

/* ───────────── zadání jednotlivých světů ───────────── */

type Tri = [number, number, number]
const nasob = (a: Tri, k: number[]): Tri => [a[0] * k[0], a[1] * k[1], a[2] * k[2]]
/** Vzduch podle druhu a palety: oceán modrý, tyrkysový nebo fialkový, poušť v barvě svého písku, láva v kouři, led jen závoj. */
function ovzdusi(druh: Druh, paleta: number, barvy: T.Vector3[]): Ovzdusi | null {
  if (druh === 'oceansky') return vzduch(6.371e6, 1.5, nasob([5.8, 13.56, 33.1], [[1, 1, 1], [0.7, 1.35, 0.9], [1.7, 0.95, 1.12]][paleta % 3]), [4.5, 4.5, 4.5], [0.33, 0.85, 0.06], [8000, 1200, 25000, 15000], 72000, 0.78)
  if (druh === 'poustni') { const c = barvy[2], j = Math.max(c.x, c.y, c.z), p = (x: number) => 0.10 + 0.6 * (1 - x / j); return vzduch(3.39e6, 1.35, [0.12, 0.28, 0.62], [4.2, 3.8, 3.3], [p(c.x), p(c.y), p(c.z)], [11000, 9000, 12000, 16000], 60000, 0.68) }
  if (druh === 'ledovy') return vzduch(4.2e6, 1.4, nasob([1.5, 3.7, 9.2], [[1, 1, 1], [0.7, 1.15, 0.85], [1.6, 1.05, 0.9]][paleta % 3]), [1.1, 1.2, 1.3], [0.05, 0.1, 0.02], [9000, 5000, 20000, 12000], 62000, 0.82)
  if (druh === 'lavovy') return vzduch(3.9e6, 1.4, [0.35, 0.5, 0.8], [3.6, 3.0, 2.5], [0.15, 1.2, 2.3], [11000, 9500, 10000, 15000], 62000, 0.6)
  return null
}
const LOM: Record<Druh, number> = { plynny: 0.35, ledovy: 0.6, poustni: 0.9, oceansky: 1, lavovy: 0.9, mrtvy: 0 }
/** kolik které barvy palety je na povrchu */
const VAHY: Record<Druh, number[]> = { plynny: [0.25, 0.4, 0.28, 0.07], ledovy: [0.2, 0.4, 0.35, 0.05], poustni: [0.25, 0.4, 0.25, 0.1], oceansky: [0.35, 0.3, 0.12, 0.08], lavovy: [0.35, 0.4, 0.25, 0], mrtvy: [0.3, 0.45, 0.2, 0.05] }
/** výškové měřítko reliéfu v poloměrech planety */
const VYSKA: Record<Druh, number> = { plynny: 0, ledovy: 0.026, poustni: 0.034, oceansky: 0.016, lavovy: 0.026, mrtvy: 0.040 }

/** Bod ve vzdálenosti d (°) od daného směrem az (°); vše ve stupních. */
function posun(sirka: number, delka: number, az: number, d: number): [number, number] {
  const a = sirka * RAD, o = delka * RAD, z = az * RAD, q = d * RAD, s = Math.asin(Math.sin(a) * Math.cos(q) + Math.cos(a) * Math.sin(q) * Math.cos(z))
  return [s / RAD, (o + Math.atan2(Math.sin(z) * Math.sin(q) * Math.cos(a), Math.cos(q) - Math.sin(a) * Math.sin(s))) / RAD]
}
/** Najde kus světa, kde se nejvíc děje: malá mapa celé koule se přečte zpátky a vybere se nejpestřejší místo. */
function nejhezci(r: T.WebGLRenderer, druh: Druh, un: Record<string, T.IUniform>): [number, number] {
  const W = 96, H = 48, c = upec(r, W, PECENI[druh], un), d = new Uint8Array(W * H * 4); r.readRenderTargetPixels(c, 0, 0, W, H, d); c.dispose()
  let nej = -1, kde: [number, number] = [0, 0]
  for (let s = -28; s <= 28; s += 14) for (let o = -180; o < 180; o += 15) {
    let n = 0, j = 0, jj = 0, a = 0, aa = 0
    for (let y = -4; y <= 4; y++) for (let x = -5; x <= 5; x++) {
      // řádek 0 je sever
      const iy = Math.round((0.5 - s / 180) * H + y), ix = (Math.round((o / 360 + 0.5) * W + x) + W) % W, i = (iy * W + ix) * 4, l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, v = d[i + 3] / 255
      n++; j += l; jj += l * l; a += v; aa += v * v
    }
    // láva: řeky a pár jezer, ne jeden oceán žáru
    const q = Math.sqrt(Math.max(0, jj / n - (j / n) ** 2)) + Math.sqrt(Math.max(0, aa / n - (a / n) ** 2)) * (druh === 'oceansky' ? 1.2 : 0.8) + (druh === 'lavovy' ? -Math.abs(a / n - 0.45) * 2 : 0) - Math.abs(s) * 0.0004
    if (q > nej) { nej = q; kde = [s, o] }
  }
  return kde
}

/** Doplní zadání o skutečnou paletu, vzduch a shader. */
export function ciziPlaneta(n: NebeBitvy, z: Zadani): { zadani: Zadani; atmosfera: number; korekce: [Tri, Tri] } {
  if (n.druh === 'pas') return pas(n, z)
  const druh = n.druh, { pal, paleta, barvy, un } = recept(druh, n.id), v = ovzdusi(druh, paleta, barvy), jas = (c: T.Vector3) => c.x * 0.3 + c.y * 0.59 + c.z * 0.11
  // průměrná barva povrchu: určuje světlo odražené na lodě i to, jak moc planetu přisvítit, aby bílý led nepřesvítil flotilu
  const p = barvy.reduce((a, c, i) => a.addScaledVector(c, VAHY[druh][i]), new T.Vector3()); if (druh === 'oceansky') p.multiplyScalar(0.7).add(new T.Vector3(0.20, 0.21, 0.22))
  const sila = T.MathUtils.clamp({ plynny: 1.5, ledovy: 1.8, poustni: 1.55, oceansky: 1.9, lavovy: 0.6, mrtvy: 1.5 }[druh] / Math.max(0.03, jas(p)), 2.6, 11)
  const cizi: CiziPlaneta = {
    klic: `${druh}:${n.id}`, zpl: druh === 'plynny' ? 1 / 0.93 : 1, vzduch: v, lom: LOM[druh], vzorku: [5, 7, 10],
    fs: `#define DRUH ${TYP[druh]}\n#define JE_VZDUCH ${v ? 1 : 0}\n` + SPOLECNE + (v ? VZDUCH : 'uniform float uStrop;') + HLAVA + (druh === 'plynny' ? ELIPSOID + PLYNNA : PEVNA),
    priprav: (r, kvalita, m) => pripravSvet(r, kvalita, m, n, druh, !!v),
  }
  const okraj = druh === 'plynny' ? pal[2] : { ledovy: 0x9fc8ff, poustni: pal[2], oceansky: [0x4a90ff, 0x48c0c0, 0x7a7cff][paleta % 3], lavovy: 0xff6a2a, mrtvy: 0x9aa0a8 }[druh]
  const KOREKCE: Record<Druh, [Tri, Tri]> = {
    plynny: [[0.94, 0.97, 1.08], [1.03, 1.0, 0.96]], ledovy: [[0.90, 0.98, 1.12], [1.0, 1.01, 1.0]], poustni: [[0.97, 0.96, 1.06], [1.04, 1.0, 0.94]],
    oceansky: [[0.93, 1.0, 1.08], [1.03, 1.0, 0.95]], lavovy: [[1.05, 0.95, 0.96], [1.04, 0.99, 0.94]], mrtvy: [[0.95, 0.98, 1.06], [1.02, 1.0, 0.97]],
  }
  return { zadani: { ...z, sila, barva: new T.Color(z.barva).lerp(new T.Color(1, 1, 1), druh === 'ledovy' ? 0.55 : 0.2).getHex(), albedo: [p.x, p.y, p.z], cizi }, atmosfera: okraj, korekce: KOREKCE[druh] }
}

function pripravSvet(r: T.WebGLRenderer, kvalita: number, m: MistoPlanety, n: NebeBitvy, druh: Druh, jeVzduch: boolean) {
  const { pal, barvy, un } = recept(druh, n.id), prum = barvy.reduce((a, c, i) => a.addScaledVector(c, VAHY[druh][i]), new T.Vector3()), cap = 90 - m.uhel, C = (h: number) => new T.Color(h)
  // cíl (velký vír, nebo nejpestřejší kraj) má ležet mezi místem pod bojištěm a okrajem na straně slunce, tam se kamera dívá nejvíc
  let cil: [number, number]
  if (druh === 'plynny') { const v = (un.uVir.value as T.Vector4[])[0]; cil = [T.MathUtils.clamp(Math.asin(v.y) / RAD, -38, 38), Math.atan2(v.x, v.z) / RAD] } else cil = nejhezci(r, druh, un)
  const [sirka, delka] = posun(cil[0], cil[1], m.azSlunce + 180, cap * 0.42), la = sirka * RAD, lo = delka * RAD
  const osy = new T.Matrix3().set(Math.cos(lo), 0, -Math.sin(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo))
  // okraj navíc: planeta se pod bojištěm pomalu kolébá o tři stupně
  const pul = Math.tan(((Math.min(82, cap + 5.5) * RAD) / 2)), roz = PECENE.strana[kvalita], telo = PECENI[druh] + JEMNE[druh], cile: T.WebGLRenderTarget[] = []
  const pec = (R: number, vyraz: string, jemna: boolean) => { const c = upecVyrez(r, R, telo, vyraz, un, osy, pul, jemna); cile.push(c); return c.texture }
  if (un.uPruchod) un.uPruchod.value = 0
  const mapa = pec(roz, 'gl_FragColor=jemne(n);', druh !== 'plynny'); let mraky: T.Texture | null = null, zare: T.Texture | null = null
  if (druh === 'oceansky') { un.uPruchod.value = 1; mraky = pec(roz, 'gl_FragColor=jemne(n);', false) }
  if (druh === 'lavovy') zare = pec(512, 'float z=clamp((.5-jemne(n).a)*2.,0.,1.); gl_FragColor=vec4(pow(z,1.3),0.,0.,1.);', false)
  const stinM = new T.Vector4(0, 0, 0, 0)
  if (n.mesice?.length) {
    // stín měsíce padá na osvětlenou stranu kousek od velkého víru; osy planety, jak je postaví planeta.ts
    const q = posun(cil[0], cil[1], m.azSlunce + 65, cap * 0.30), a = q[0] * RAD, o = q[1] * RAD, b = new T.Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o))
    stinM.set(b.x, b.y, b.z, druh === 'plynny' ? 0.020 : 0.030)
  }
  return {
    sirka, delka, uklid: () => { for (const c of cile) c.dispose() },
    uniformy: {
      uMapa: { value: mapa }, uMraky: { value: mraky }, uZare: { value: zare }, uL: { value: osy }, uRoz: { value: pul }, uTex: { value: roz }, uVysk: { value: VYSKA[druh] }, uDel: { value: new T.Vector2(Math.cos(lo), Math.sin(lo)) },
      uOvz: { value: C(pal[2]).lerp(C(0xffffff), 0.15) }, uA: { value: barvy[0] }, uB: { value: barvy[1] }, uC: { value: barvy[2] }, uD: { value: barvy[3] }, uZar2: { value: 0.95 }, uStinM: { value: stinM }, uPrum: { value: prum },
      ...(jeVzduch ? {} : { uStrop: { value: 0.002 } }),
    },
  }
}

function pas(n: NebeBitvy, z: Zadani): ReturnType<typeof ciziPlaneta> {
  // rovina pásu prochází místem, kam slunce na konci bitvy klesne; mírně nakloněná
  const kam = smerSlunceZ(z, -13), bok = new T.Vector3(0, 1, 0).cross(kam).normalize(), y = kam.clone().cross(bok), sklon = 0.42 * (Math.sign(z.c[0]) || 1)
  const osa = y.multiplyScalar(Math.cos(sklon)).addScaledVector(bok, Math.sin(sklon)).normalize()
  const cizi: CiziPlaneta = {
    klic: 'pas:' + n.id, zpl: 1, vzduch: null, lom: 0, vzorku: [1, 1, 1], fs: SPOLECNE + PAS,
    bezKoule: (s, ven) => { const h = Math.exp(-((s.dot(osa) / 0.15) ** 2)); return ven.setRGB(1 - 0.38 * h, 1 - 0.47 * h, 1 - 0.58 * h) },
    priprav: () => ({ sirka: 0, delka: 0, uklid() {}, uniformy: { uOsN: { value: osa }, uOsX: { value: kam }, uZrno: { value: recept('mrtvy', n.id).un.uZ.value as number } } }),
  }
  return { zadani: { ...z, sila: 4.6, cizi }, atmosfera: 0xb09070, korekce: [[0.96, 0.97, 1.06], [1.06, 1.0, 0.92]] }
}

/* ───────────── mlhovina a měsíce v dálce ───────────── */

/** Tatáž mlhovina jako na mapě systému; slabá verze je jen závoj v dálce. */
export function mlhovinaNebe(r: T.WebGLRenderer, id: string, sila: number, kvalita: number) {
  const { un } = receptMlhoviny(id), mapa = upec(r, kvalita === 2 && sila > 0.5 ? 2048 : 1024, PECENI_MLHOVINA, un), u = { uM: { value: mapa.texture }, uInvP: { value: new T.Matrix4() }, uSila: { value: sila } }
  const sit = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: u,
    vertexShader: 'uniform mat4 uInvP; varying vec3 vR; void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vR=transpose(mat3(viewMatrix))*(v.xyz/v.w); gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `uniform sampler2D uM; uniform float uSila; varying vec3 vR; void main(){ vec3 d=normalize(vR); vec3 c=textureLod(uM,vec2(atan(d.x,d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989),0.).rgb; c=c*c*uSila;
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0007; gl_FragColor=vec4(max(c,0.),1.); ${GLSL_KONEC}}`,
  }))
  sit.frustumCulled = false; sit.renderOrder = -9.5
  // barva okolního světla: průměr obou hlavních barev mlhoviny
  const a = un.uA.value as T.Vector3, b = un.uB.value as T.Vector3, barva = new T.Color(a.x + b.x, a.y + b.y, a.z + b.z); barva.multiplyScalar(1 / Math.max(0.01, barva.r, barva.g, barva.b))
  return { sit, u, barva, znicit() { mapa.dispose(); sit.geometry.dispose(); (sit.material as T.Material).dispose() } }
}

const CTVEREC = new T.PlaneGeometry(2, 2)
/** Měsíc daleko za bojištěm: osvětlený kotouč s fází, na noční straně slabé světlo planety. */
export function mesicNebe(r: T.WebGLRenderer, id: string, velikost: number, smer: T.Vector3, uSl: T.IUniform, svit: T.Color, planeta: { smer: T.Vector3; barva: T.Color }) {
  const { un, n } = recept('mrtvy', id), mapa = upec(r, 1024, PECENI.mrtvy, un), o = new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler((n() - 0.5) * 0.7, n() * 6.28, (n() - 0.5) * 0.5)))
  const sit = new T.Mesh(CTVEREC, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uSl, uSm: { value: smer.clone().normalize() }, uR: { value: Math.tan(velikost * RAD) }, uMapa: { value: mapa.texture }, uO: { value: o }, uSvit: { value: svit }, uPs: { value: planeta.smer }, uPb: { value: planeta.barva } },
    vertexShader: 'uniform vec3 uSm; uniform float uR; varying vec2 vU; varying vec3 vX,vY; void main(){ vU=position.xy*1.04; vX=normalize(cross(uSm,vec3(0.,1.,0.))); vY=cross(vX,uSm); vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(uSm+(vX*vU.x+vY*vU.y)*uR),1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform vec3 uSl,uSm,uSvit,uPs,uPb; uniform sampler2D uMapa; uniform mat3 uO; varying vec2 vU; varying vec3 vX,vY;
void main(){ float r=length(vU), px=fwidth(r), a=clamp((1.-r)/px+.5,0.,1.); if(a<=0.) discard; vec3 N=normalize(vX*vU.x+vY*vU.y-uSm*sqrt(max(0.,1.-r*r))), n=uO*N;
 vec2 u=vec2(atan(n.x,n.z)*.15915494+.5,.5-asin(clamp(n.y,-1.,1.))*.31830989); float lod=max(0.,log2(px*.32*float(textureSize(uMapa,0).x))); vec4 t=textureLod(uMapa,u,lod); vec3 b=t.rgb*t.rgb;
 vec3 E=vec3(n.z,0.,-n.x); float cl=max(length(E),.2); E/=cl; vec3 S=cross(n,E); vec2 d=vec2(1./512.,1./256.); float he=textureLod(uMapa,u+vec2(d.x,0.),lod).a-textureLod(uMapa,u-vec2(d.x,0.),lod).a, hs=textureLod(uMapa,u-vec2(0.,d.y),lod).a-textureLod(uMapa,u+vec2(0.,d.y),lod).a;
 vec3 Nb=normalize(N-(E*he/cl+S*hs)*uO*1.6); float mu=dot(N,uSl), ml=max(0.,dot(Nb,uSl))*smoothstep(-.03,.06,mu), mv=max(.05,dot(Nb,-uSm)), sv=mix(ml,2.*ml/(ml+mv),.5)*smoothstep(0.,.2,ml+.01);
 vec3 c=b*(sv*uSvit*.31831*1.2+uPb*max(0.,dot(N,uPs)*.6+.4)*.5+.004); gl_FragColor=vec4(c*a,a); ${GLSL_KONEC}}`,
  }))
  sit.frustumCulled = false; sit.renderOrder = -7
  return { sit, znicit() { mapa.dispose(); (sit.material as T.Material).dispose() } }
}
