/**
 * Planeta se počítá přesně pro každý bod obrazu (paprsek × koule) v osách planety: y = severní pól, poloměr na rovníku 1.
 * Kamera i slunce sem přijdou už otočené, proto stačí jeden celoobrazovkový trojúhelník bez geometrie.
 * DRUH: 0 Země, 1 Mars, 2 Jupiter, 3 Saturn. KV: 0 telefon … 2 počítač.
 */
import { GLSL_KONEC } from '../sdilene'

export const VS_PAPRSEK = /* glsl */ `
uniform mat4 uInvP; uniform mat3 uOsy; varying vec3 vR;
void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vR=uOsy*(transpose(mat3(viewMatrix))*(v.xyz/v.w)); gl_Position=vec4(position.xy,1.,1.); }`

export const SPOLECNE = /* glsl */ `
#define PI 3.14159265
uniform vec3 uKam, uSl, uSvit; uniform float uCas, uPol; uniform sampler2D uMapa, uSum;
varying vec3 vR;
vec2 uvK(vec3 n){ return vec2(atan(n.x,n.z)*.15915494+.5, .5-asin(clamp(n.y,-1.,1.))*.31830989); }
// čtení bez švu na poledníku 180°
vec4 tx(sampler2D t, vec2 u, vec2 dx, vec2 dy){ return textureGrad(t,u,dx,dy); }
// dva pootočené vzorky v nesoudělných měřítkách: opakování dlaždice není poznat
vec4 sumR(vec2 u, float k){ vec2 p=u*vec2(2.,1.)*k; return clamp((texture2D(uSum,p)+texture2D(uSum,mat2(.79,.61,-.61,.79)*p*.617+.37)-1.)*.72+.5,0.,1.); }
float jas(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
// odlesk velkých výbuchů na mracích, moři a prstencích: místo na planetě a barva se silou
uniform vec4 uVyb[3]; uniform vec3 uVybB[3];
vec3 vybuch(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<3;i++) if(uVyb[i].w>0.){ vec3 d=p-uVyb[i].xyz; float r=dot(d,d)*uVyb[i].w; s+=uVybB[i]*(exp(-r*9.)+.30*exp(-r*1.3)); } return s; }
float hash1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
/** blesky v bouřkách: u = mapa × počet buněk; vrací sílu záblesku rozsvěcujícího mrak zevnitř */
float boure(vec2 u, float hust, vec2 dx, vec2 dy){ vec2 b=floor(u), f=fract(u)-.5; float t=uCas*1.7+hash1(b)*7., k=floor(t), h=hash1(b+k*.37), z=fract(t);
  if(h<hust) return 0.; vec2 c=vec2(hash1(b+k),hash1(b-k))-.5; float r=length(f-c*.55); float n=texture2D(uSum,u*.9).r; return exp(-r*r*150.)*(.35+1.3*n)*exp(-z*9.)*(step(.12,fract(z*7.3))*.7+.5); }
`

export const VZDUCH = /* glsl */ `
uniform sampler2D uProp, uNas, uObl; uniform vec3 uMol,uPra,uPoh; uniform vec4 uVys; uniform float uStrop,uG; uniform vec2 uProm;
vec3 slunceV(float h, float mu){ return texture2D(uProp,vec2((mu-uProm.x)/(uProm.y-uProm.x),sqrt(clamp(h/uStrop,0.,1.)))).rgb; }
/** opakovaný rozptyl a osvětlení oblohou (řádek .25 země, .75 mraky); slunce mimo ovzduší = 1 */
vec3 nasobny(float h, float mu){ return texture2D(uNas,vec2((mu-uProm.x)/(1.-uProm.x),sqrt(clamp(h/uStrop,0.,1.)))).rgb; }
vec3 obloha(float mu, float kde){ return texture2D(uObl,vec2((mu-uProm.x)/(1.-uProm.x),kde)).rgb; }
vec3 hustota(float h){ return vec3(exp(-h/uVys.x),exp(-h/uVys.y),max(0.,1.-abs(h-uVys.z)/uVys.w)); }
/** Rozptyl podél pohledu od t0 do t1; vrací světlo, P = propustnost. */
vec3 vzduch(vec3 ro, vec3 rd, float t0, float t1, bool zem, out vec3 P){
  float c=dot(rd,uSl), g2=uG*uG;
  float fM=.0596831*(1.+c*c), fP=.1193662*(1.-g2)/(2.+g2)*(1.+c*c)/pow(max(1e-4,1.+g2-2.*uG*c),1.5);
  vec3 L=vec3(0.), tau=vec3(0.); float n=float(VZORKU), dl=(t1-t0);
  for(int i=0;i<VZORKU;i++){
    // vzorky houstnou tam, kde je vzduch nejhustší: u země, nebo u nejnižšího bodu
    float a=float(i)/n, b=float(i+1)/n;
    if(zem){ a=1.-(1.-a)*(1.-a); b=1.-(1.-b)*(1.-b); } else { a=a*2.-1.; b=b*2.-1.; a=.5+.5*a*abs(a); b=.5+.5*b*abs(b); }
    float t=t0+dl*(a+b)*.5, ds=dl*(b-a); vec3 p=ro+rd*t; float r=length(p), h=max(0.,r-1.), mu=dot(p,uSl)/r;
    vec3 d=hustota(h)*ds, dt=uMol*d.x+uPra*1.1*d.y+uPoh*d.z;
    vec3 T=exp(-(tau+dt*.5)), S=slunceV(h,mu);
    L+=T*(S*(uMol*d.x*fM+uPra*d.y*fP)+nasobny(h,mu)*(uMol*d.x+uPra*d.y));
    tau+=dt;
  }
  P=exp(-tau); return L*uSvit;
}
`

const ZEME = /* glsl */ `
uniform sampler2D uMapaV,uNoc,uNocV,uMraky,uMrakyV,uRelief; uniform vec4 uVyrez; uniform float uPosun,uMesic;
// podrobný výřez Evropy s měkkým okrajem
vec3 vyr(vec2 u){ vec2 v=vec2((u.x*360.-180.-uVyrez.x)/uVyrez.z,(uVyrez.y-(90.-u.y*180.))/uVyrez.w); vec2 k=smoothstep(vec2(0.),vec2(.07),v)*smoothstep(vec2(1.),vec2(.93),v); return vec3(v,k.x*k.y); }
float mrak(vec2 u, vec2 dx, vec2 dy){
  u.x+=uPosun; vec3 v=vyr(u); float m=tx(uMraky,u,dx,dy).r; vec2 q=vec2(360.,180.)/uVyrez.zw;
  if(v.z>0.) m=mix(m,textureGrad(uMrakyV,v.xy,dx*q,dy*q).r,v.z);
  return m;
}
#define HM .00276
vec3 povrch(vec3 N, vec3 V, vec3 gx, vec3 gy, out float cM){
  vec2 u=uvK(N); float w2=max(1e-4,dot(N.xz,N.xz)); vec2 dx=vec2((N.z*gx.x-N.x*gx.z)/w2*.15915494,-gx.y/sqrt(w2)*.31830989), dy=vec2((N.z*gy.x-N.x*gy.z)/w2*.15915494,-gy.y/sqrt(w2)*.31830989);
  float mu=dot(N,uSl); vec3 v=vyr(u); vec2 q=vec2(360.,180.)/uVyrez.zw, vx=dx*q, vy=dy*q;
  vec3 b=tx(uMapa,u,dx,dy).rgb; float n=tx(uNoc,u,dx,dy).r; vec3 re=tx(uRelief,u,dx,dy).rgb;
  b=mix(vec3(jas(b)),b,.82);
  float zare=textureGrad(uNoc,u,dx*3.+vec2(.0006,0.),dy*3.+vec2(0.,.0012)).r;
  if(v.z>0.){
    vec3 bv=textureGrad(uMapaV,v.xy,vx,vy).rgb; b=mix(b,bv*1.12,v.z);
    float nv=textureGrad(uNocV,v.xy,vx,vy).r; n=mix(n,nv,v.z);
    // teplý opar nad městy: rozmazané patro téže mapy
    zare=mix(zare,textureLod(uNocV,v.xy,ZARE_LOD).r*.7+textureLod(uNocV,v.xy,ZARE_LOD+2.).r*.6,v.z);
  }
  float voda=smoothstep(.35,.7,re.b);
  b=mix(b,vec3(.0045,.0115,.026)+b*.12,voda);
  // jemná kresba, kterou mapa při pohledu zblízka už nemá
  vec4 s=sumR(u,80.), s2=sumR(u,290.); float blizko=1.-smoothstep(.0006,.004,length(vec2(dx.x+dy.x,dx.y+dy.y)));
  b*=1.+(s.r-.5+(s2.g-.5)*.8)*.45*blizko*(1.-voda);
  vec3 vych=normalize(vec3(N.z,0.,-N.x)+vec3(1e-5)), sev=cross(N,vych);
  vec2 sk=(re.rg-.502)*2.; vec3 n2=normalize(N+(vych*sk.x-sev*sk.y)*2.2*(1.-voda));
  // mraky: skutečná výška (vrcholky 13 km, stejně zesílené jako vzduch), proto se při šikmém pohledu posouvají proti zemi
  vec3 kSl=normalize(uSl-N*mu); vec2 kam=vec2(dot(kSl,vych)/sqrt(w2)*.15915494,-dot(kSl,sev)*.31830989); float tg=max(mu,.035)/sqrt(max(1e-3,1.-mu*mu));
  vec2 um=u; float mv=.5;
  #if KV>1
  { float cv=max(.10,dot(N,V)); vec3 Vt=V-N*dot(N,V); vec2 po=vec2(dot(Vt,vych)/sqrt(w2)*.15915494,-dot(Vt,sev)*.31830989)*(HM/cv);
    float h=1., hp=1., mp=0.; um=u+po; for(int i=0;i<5;i++){ float mm=mrak(u+po*h,dx*3.5,dy*3.5); if(mm*.92>=h-.04){ float k=clamp((hp-mp*.92)/max(1e-3,(hp-mp*.92)+(mm*.92-h)),0.,1.); h=mix(hp,h,k); break; } hp=h; mp=mm; h-=.2; } h=max(h,0.); um=u+po*h; mv=h; }
  #endif
  float m=mrak(um,dx,dy); vec4 sm=sumR(um,80.), sm2=sumR(um,290.);
  float drob=(sm.g*.55+sm2.b*.45)-.5; m=clamp(m+drob*mix(.06,.24,smoothstep(-.08,.10,mu))*blizko*m*(1.35-m)*(.4+1.2*sumR(um,17.).r),0.,1.);
  // stín mraku leží na zemi tam, kam ho dovede sklon slunce
  #if KV>1
  float stin=max(mrak(u+kam*min(HM*.45/tg,.045),dx*1.5,dy*1.5),mrak(u+kam*min(HM*.8/tg,.07),dx*2.,dy*2.)*.85);
  #else
  float stin=mrak(u+kam*min(HM*.6/tg,.03),dx*1.5,dy*1.5);
  #endif
  vec3 S=slunceV(0.,mu), SM=slunceV(HM*.6,mu+.012), oZ=obloha(mu,.25), oM=obloha(mu+.012,.75);
  float dop=max(0.,dot(n2,uSl))*smoothstep(-.03,.03,mu);
  vec3 c=b*(S*dop*(1.-.86*stin)+oZ*(1.-.35*stin)+S*mu*stin*.10)*uSvit*.31831;
  #if KV>0
  // odlesk slunce na hladině: sklony vln podle větru (Cox a Munk), vítr se kus od kusu mění
  if(mu>-.02){ vec3 H=normalize(V+uSl); float vitr=clamp(sumR(u,9.).r*.75+s.r*.25,0.,1.), a2=mix(.010,.044,vitr), nh=max(0.,dot(N,H)), nv=max(.03,dot(N,V)), nl=max(0.,mu), D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.));
    float F=.02+.98*pow(1.-max(0.,dot(V,H)),5.), r=sqrt(sqrt(a2)), k=(r+1.)*(r+1.)*.125, G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);
    c+=voda*min(D*F*G,14.)*nl*S*uSvit*(1.-stin)*(.8+.4*s2.r);
    // hladina zrcadlí i oblohu, nejvíc u obzoru
    c+=voda*(.02+.6*pow(1.-nv,5.))*oZ*uSvit*.31831; }
  #endif
  // vrchy mraků: nízké slunce kreslí jejich reliéf, vyšší kupy vrhají stín na nižší
  #if KV>1
  float mh=mrak(um,dx*2.5,dy*2.5), vys=mix(mrak(um+kam*.0011,dx*2.5,dy*2.5)-mh,mrak(um+kam*.0011,dx*1.2,dy*1.2)-m,.35), zk=0.; for(int i=1;i<=3;i++){ float t=HM*.55*float(i)*float(i); zk=max(zk,(mrak(um+kam*t,dx*1.5,dy*1.5)-m)*HM*.92-t*tg); } zk=smoothstep(0.,HM*.30,zk);
  #else
  float vys=mrak(u+kam*.0011,dx*1.2,dy*1.2)-m, zk=0.;
  #endif
  // silný mrak vrací přes 80 % světla, tenký propouští; dopředný rozptyl prosvítí okraje proti slunci
  float sv=max(0.,mu+.02), rel=1.-clamp(vys,-.55,.7)*(.42+.95*exp(-max(mu,0.)*9.));
  vec3 cm=(SM*(sv*.80+.16*sqrt(sv))*max(.12,rel)*(1.-.72*zk)*(.86+.14*mv)+oM*1.25)*uSvit*.31831*mix(.95,.82,m);
  cm+=SM*uSvit*.05*pow(max(0.,dot(-V,uSl)),6.)*(1.-m)*m*4.*sv;
  float a=1.-exp(-m*m*4.2-m*1.1); a=min(a*1.02,1.);
  // noc: města, jejich zář ve vzduchu a mraky prosvícené zespodu, slabé světlo měsíce
  float noc=1.-smoothstep(-.14,-.015,mu);
  vec3 svetla=mix(vec3(1.,.50,.17),vec3(1.,.80,.52),smoothstep(.25,.95,n))*(n*n*n*n*1.1+pow(n,11.)*3.4)*mix(1.,.30+1.5*sumR(u,900.).g*s2.r*2.,.75*blizko);
  vec3 opar=vec3(1.,.52,.20)*zare*zare*.30;
  vec3 mes=vec3(.020,.027,.043)*uMesic*max(0.,dot(N,normalize(vec3(-.35,.62,.55)))+.35);
  vec3 bn=mix(vec3(jas(b)),b,.45); c+=noc*((svetla*(1.-a*.88)+opar*(1.-a*.55))+(bn*1.5+.05)*mes);
  cm+=noc*(opar*.55+mes*(.45+.55*m)*(1.-clamp(vys,-.4,.6)*.55));
  c=mix(c,cm,a); cM=a;
  c+=vybuch(N)*(b*1.6+vec3(.55)*a+vec3(.05,.07,.10)*voda);
  #if KV>0
  c+=vec3(.62,.74,1.)*boure(u*vec2(130.,65.),.968,dx,dy)*a*a*noc*1.7;
  #endif
  return c;
}
#if KV>1
#define POLAR 1.062
/**
 * Polární záře: ovál kolem magnetického pólu, na noční straně širší a jižnější. Tenké záclony ve výšce 100–280 km se skládají
 * z dvanácti průsečíků s koulemi; zdola zelená (kyslík 557,7 nm), nahoře rudá (630 nm).
 */
const vec3 MAGP=vec3(-.1544,.9869,.0481);
float zaclona(vec3 p, float v, float roz, out float obal){
  vec3 k=normalize(uSl-MAGP*dot(uSl,MAGP)), y=cross(MAGP,k); float ml=asin(clamp(dot(p,MAGP),-1.,1.))*57.2958, x=dot(p,k), z=dot(p,y), noc=-x/max(1e-3,length(vec2(x,z)));
  float kde=74.-6.5*(noc*.5+.5), od=ml-kde; obal=0.; if(abs(od)>7.) return 0.;
  float l=atan(z,x)*3.; vec4 n=texture2D(uSum,vec2(l*.45,uCas*.0012+.2)), n2=texture2D(uSum,vec2(l*1.9+uCas*.0016,ml*.012+.6)); float s=0.;
  od+=(n.r-.5)*6.5+(n2.g-.5)*1.7;
  for(int i=0;i<3;i++){ float o=od-(float(i)-1.)*1.9-(n.b-.5)*3.*float(i-1), si0=.16+.10*n2.b, sir=sqrt(si0*si0+roz*roz); s+=exp(-o*o/(sir*sir))*si0/sir*(.35+1.1*smoothstep(.35,.75,i==0?n.g:i==1?n2.r:n.a)); }
  // svislé paprsky v zácloně
  s*=mix(1.,.45+1.1*texture2D(uSum,vec2(l*13.,.5+uCas*.004)).g,1./(1.+roz*6.)); obal=exp(-od*od*.12)*.07; return s;
}
vec3 polarni(vec3 ro, vec3 rd, float b, float d2, bool zem){
  float slm=dot(normalize(ro-rd*b),uSl); vec3 s=vec3(0.); if(slm>.35) return s;
  for(int i=0;i<16;i++){ float v=float(i)/15., h=.0212+.036*v*v, q=(1.+h)*(1.+h)-d2; if(q<=0.) continue; q=sqrt(q);
    for(int j=0;j<2;j++){ if(j==1&&zem) break; vec3 p=normalize(ro+rd*(-b+(j==0?-q:q))); float mu=dot(p,uSl); if(mu>-.02||p.y<.6) continue;
      float ob, z=zaclona(p,v,min(3.,(.0048*v+.0006)*sqrt(d2)/q*40.),ob), sik=min(6.,1./max(.12,q/(1.+h)))*.35; z=(z*exp(-v*2.6)+ob*(1.-v))*smoothstep(-.02,-.16,mu)*sik;
      s+=z*mix(vec3(.10,1.,.42),vec3(.85,.10,.22),smoothstep(.25,.85,v))*(.35+.65*smoothstep(0.,.08,v)); } }
  return s*.020;
}
#else
#define POLAR (1.+uStrop)
#endif
void main(){
  vec3 rd=normalize(vR), ro=uKam; float b=dot(ro,rd), d2=dot(ro,ro)-b*b, R=1.+uStrop;
  if(b>0.||d2>POLAR*POLAR) discard;
  float d=sqrt(d2), pix=max(fwidth(d),1e-6), kryt=clamp((1.-d)/pix+.5,0.,1.); bool zem=d<1.;
  vec3 P=vec3(1.), L=vec3(0.), c=vec3(0.);
  if(d2<R*R){ float t0=-b-sqrt(R*R-d2), t1=zem?-b-sqrt(1.-d2):-b+sqrt(R*R-d2); L=vzduch(ro,rd,t0,t1,zem,P); }
  vec3 N=normalize(ro+rd*(-b-sqrt(max(1.-d2,0.)))); vec3 gx=dFdx(N), gy=dFdy(N); float cM;
  if(zem) c=povrch(N,-rd,gx,gy,cM)*P;
  // svítící vrstva v 95 km a zelenkavá zář pod ní; jen nad nocí
  float hA=.0216, sA=.0032; float vD=d<1.?1.:d; vec3 pT=normalize(ro-rd*b); float nocL=1.-smoothstep(-.20,.02,dot(pT,uSl));
  float pas=d>1.?exp(-pow((d-1.-hA)/sA,2.))+.28*smoothstep(1.,1.+hA,d)*step(d,1.+hA):.10*smoothstep(.93,1.,d);
  L+=vec3(.34,.62,.30)*pas*.030*nocL;
  #if KV>1
  L+=polarni(ro,rd,b,d2,zem);
  #endif
  gl_FragColor=vec4(c*kryt+L, zem?1.:1.-jas(P)); ${GLSL_KONEC}
}`

const MARS = /* glsl */ `
uniform sampler2D uRelief,uReliefV; uniform vec4 uVyrez;
vec3 vyr(vec2 u){ vec2 v=vec2((u.x*360.-180.-uVyrez.x)/uVyrez.z,(uVyrez.y-(90.-u.y*180.))/uVyrez.w); vec2 k=smoothstep(vec2(0.),vec2(.06),v)*smoothstep(vec2(1.),vec2(.94),v); return vec3(v,k.x*k.y); }
vec3 povrch(vec3 N, vec3 V, vec3 gx, vec3 gy){
  vec2 u=uvK(N); float w2=max(1e-4,dot(N.xz,N.xz)); vec2 dx=vec2((N.z*gx.x-N.x*gx.z)/w2*.15915494,-gx.y/sqrt(w2)*.31830989), dy=vec2((N.z*gy.x-N.x*gy.z)/w2*.15915494,-gy.y/sqrt(w2)*.31830989);
  float mu=dot(N,uSl); vec3 v=vyr(u); vec2 q=vec2(360.,180.)/uVyrez.zw;
  vec3 b=tx(uMapa,u,dx,dy).rgb, re=tx(uRelief,u,dx,dy).rgb; vec2 sk=(re.rg-.502)*2.; sk=atanh(clamp(sk,-.96,.96))/9.;
  float stin=1.; vec3 vych=normalize(vec3(N.z,0.,-N.x)+vec3(1e-5)), sev=cross(N,vych); vec3 kSl=normalize(uSl-N*mu); vec2 kam=vec2(dot(kSl,vych)/sqrt(w2)*.15915494,-dot(kSl,sev)*.31830989);
  if(v.z>0.){
    vec3 r2=textureGrad(uReliefV,v.xy,dx*q,dy*q).rgb; vec2 s2=atanh(clamp((r2.rg-.502)*2.,-.96,.96))/5.; sk=mix(sk,s2,v.z);
    #if KV>1
    // dlouhé stíny v kaňonech: krok za krokem ke slunci po výškové mapě
    float h0=r2.b*.00472, tg=max(mu,.012)/sqrt(max(1e-3,1.-mu*mu)); if(mu>-.03&&mu<.6){ for(int i=1;i<=10;i++){ float t=float(i*i)*.00022; float h=textureLod(uReliefV,vyr(u+kam*t).xy,1.).b*.00472-t*t*.5; stin=min(stin,1.-smoothstep(.00012,.00075,h-h0-t*tg)*v.z); } }
    #endif
  }
  vec4 s=sumR(u,90.), s3=sumR(u,330.); float blizko=1.-smoothstep(.0005,.0035,length(vec2(dx.x+dy.x,dx.y+dy.y)));
  b*=1.+((s.r-.5)*.17+(s3.g-.5)*.24)*blizko; sk+=((s.gb-.5)*.022+(s3.rb-.5)*.035)*blizko;
  vec3 n2=normalize(N+(vych*sk.x+sev*sk.y)*2.6);
  vec3 S=slunceV(0.,mu); float l=max(0.,dot(n2,uSl));
  // drsný prach: ke krajům neztmavne tolik jako hladká koule
  l=mix(l,l*(1.+.35*pow(1.-max(0.,dot(N,V)),2.)),.6);
  vec3 c=b*(S*l*stin*smoothstep(-.02,.02,mu)+obloha(mu,.25)*1.15)*uSvit*.31831*1.25;
  #if KV>1
  // prach a ranní mlha leží v údolích: čím níž pod planinou, tím silnější vrstva; na dně kaňonu je jí nejvíc
  if(v.z>0.){ float hl=textureLod(uReliefV,v.xy,2.).b, tl=(exp((.50-hl)*3.4)-.55)*(.85+.5*(sumR(u,24.).g-.5)); tl=max(0.,tl)*.20*v.z/max(.22,dot(N,V)); float k=1.-exp(-tl);
    float co=dot(-V,uSl); vec3 mlh=vec3(.90,.70,.50)*(slunceV(.0008,mu)*max(0.,mu+.05)*(.75+.9*pow(max(0.,co),5.))+obloha(mu,.75)*1.4)*uSvit*.31831*.62; c=mix(c,mlh,k); }
  #endif
  return c+b*(vec3(.004,.0045,.006)+vybuch(N)*1.3);
}
void main(){
  vec3 rd=normalize(vR), ro=uKam; float b=dot(ro,rd), d2=dot(ro,ro)-b*b, R=1.+uStrop;
  if(b>0.||d2>R*R) discard;
  float d=sqrt(d2), pix=max(fwidth(d),1e-6), kryt=clamp((1.-d)/pix+.5,0.,1.); bool zem=d<1.;
  float t0=-b-sqrt(R*R-d2), t1=zem?-b-sqrt(1.-d2):-b+sqrt(R*R-d2);
  vec3 P, L=vzduch(ro,rd,t0,t1,zem,P), c=vec3(0.);
  vec3 N=normalize(ro+rd*(-b-sqrt(max(1.-d2,0.)))), gx=dFdx(N), gy=dFdy(N);
  if(zem) c=povrch(N,-rd,gx,gy)*P;
  gl_FragColor=vec4(c*kryt+L, zem?1.:1.-jas(P)); ${GLSL_KONEC}
}`

/** Plynní obři jsou zploštělí: počítá se v ose y natažené tak, aby z elipsoidu byla koule. */
export const ELIPSOID = /* glsl */ `
uniform float uZpl;
/** vrací t průsečíku (−1 mimo), q = bod na jednotkové kouli, N = skutečná normála, blizko = nejmenší vzdálenost od středu */
float elipsoid(vec3 ro, vec3 rd, out vec3 q, out vec3 N, out float blizko){
  vec3 k=vec3(1.,uZpl,1.), o=ro*k, r=rd*k; float l=length(r); r/=l; float b=dot(o,r), d2=dot(o,o)-b*b; blizko=b>0.?9.:sqrt(max(d2,0.));
  q=normalize(o+r*(-b-sqrt(max(1.-d2,0.)))); N=normalize(q*k); return b<0.&&d2<1.?(-b-sqrt(1.-d2))/l:-1.;
}
`
const JUPITER = /* glsl */ `
uniform vec4 uMesicek;
vec4 mapaJ(vec2 u, vec2 dx, vec2 dy){ return tx(uMapa,u,dx,dy); }
vec3 mraky(vec3 q, vec2 u, vec2 dx, vec2 dy, float bl){
  float sir=(.5-u.y)*PI; // zeměpisná šířka
  #if KV>0
  // víry: dvě fáze téhož posunu se prolínají, pohyb proto nikdy nekončí
  float f=uCas*.012; vec4 w=texture2D(uSum,vec2(u.x*7.,u.y*9.)), w2=texture2D(uSum,vec2(u.x*26.+w.r*.12,u.y*38.));
  vec2 vir=(vec2(w.g-.5,(w.b-.5)*.42)*.0060+vec2(w2.g-.5,(w2.r-.5)*.4)*.0011)*cos(sir);
  // střídavé proudění pásů
  float proud=sin(sir*21.+.6)*.0035; vec3 c=vec3(0.); float vaha=0.;
  for(int i=0;i<2;i++){ float p=fract(f+float(i)*.5), a=1.-abs(p*2.-1.); vec2 uu=u+vir*(p-.5)*2.+vec2(proud*(p-.5),0.);
    vec3 m=mapaJ(uu,dx,dy).rgb;
    // drobná vlákna protažená podél pásů, strhávaná stejným prouděním
    vec2 d=uu*vec2(34.,170.)+vir*vec2(420.,1300.); float v1=texture2D(uSum,d).r-.5, v2=texture2D(uSum,mat2(.98,.19,-.19,.98)*d*vec2(2.3,2.7)+v1*.10).g-.5, v3=texture2D(uSum,mat2(.97,-.24,.24,.97)*d*vec2(5.3,6.1)+v2*.10).b-.5;
    m*=1.+(v1*.12*smoothstep(1.6,.2,bl)+v2*.13*smoothstep(1.2,.1,bl)+v3*.13*smoothstep(.6,.05,bl));
    c+=m*a; vaha+=a; }
  return c/vaha;
  #else
  return mapaJ(u,dx,dy).rgb;
  #endif
}
void main(){
  vec3 rd=normalize(vR), ro=uKam, q, N; float bliz, t=elipsoid(ro,rd,q,N,bliz);
  vec3 gx=dFdx(q), gy=dFdy(q); float pix=max(fwidth(bliz),1e-6);
  vec4 ven=vec4(0.);
  if(bliz<1.+pix){
    vec2 u=uvK(q); float w2=max(1e-4,dot(q.xz,q.xz)); vec2 dx=vec2((q.z*gx.x-q.x*gx.z)/w2*.15915494,-gx.y/sqrt(w2)*.31830989), dy=vec2((q.z*gy.x-q.x*gy.z)/w2*.15915494,-gy.y/sqrt(w2)*.31830989);
    float mu0=dot(N,uSl), mu=max(.02,dot(N,-rd)), bl=length(vec2(length(dx),length(dy)))*1500.;
    vec3 a=mraky(q,u,dx,dy,bl); a=mix(vec3(jas(a)),a,.92); a*=a*.45+.68;
    #if KV>1
    // světlé zóny čpavkových mraků leží o desítky kilometrů výš než hnědé pásy: nízké slunce kreslí jejich hrany a stíny
    if(mu0>-.05&&bl<2.2){ vec3 vy=normalize(vec3(q.z,0.,-q.x)+vec3(1e-5)), se=cross(q,vy), kSl=normalize(uSl-N*mu0); vec2 kam=vec2(dot(kSl,vy)/sqrt(w2)*.15915494,-dot(kSl,se)*.31830989);
      float h0=jas(mapaJ(u,dx,dy).rgb)+(texture2D(uSum,u*vec2(60.,90.)).g-.5)*.10, h1=jas(mapaJ(u+kam*.0016,dx,dy).rgb)+(texture2D(uSum,(u+kam*.0016)*vec2(60.,90.)).g-.5)*.10, h2=jas(mapaJ(u+kam*.0055,dx*2.,dy*2.).rgb), nz=1./(1.+max(mu0,0.)*7.)*smoothstep(2.2,.9,bl);
      a*=1.+clamp((h0-h1)*3.2,-.45,.6)*nz; a*=1.-smoothstep(.02,.16,h2-h0)*.5*nz; }
    #endif
    // ztmavení ke kraji podle měření sond: μ0^k · μ^(k−1), k je v modré větší
    vec3 k=vec3(.96,.985,1.015); float l=max(mu0,0.);
    vec3 c=a*pow(vec3(l+1e-4),k)*pow(vec3(mu),k-1.)*smoothstep(-.02,.09,mu0);
    // mlha nad mraky: světlo přechází do noci přes modrošedý a rezavý lem
    float hr=pow(1.-mu,3.5); c+=vec3(.40,.50,.72)*hr*smoothstep(-.10,.35,mu0)*.12+vec3(.95,.42,.18)*exp(-pow((mu0-.02)*16.,2.))*.012;
    #if KV>0
    // stín měsíce
    if(uMesicek.w>0.){ vec3 p=ro+rd*t, m=uMesicek.xyz-p; float s=dot(m,uSl), r=length(m-uSl*s); if(s>0.) c*=1.-.97*(1.-smoothstep(uMesicek.w*.72,uMesicek.w*1.28,r)); }
    #endif
    c=c*uSvit*.31831*1.12+a*vybuch(q)*.55;
    #if KV>0
    { float noc=1.-smoothstep(-.10,.04,mu0); if(noc>0.) c+=noc*a*vec3(.0035,.0045,.0070)+vec3(.70,.80,1.)*noc*a*(boure(u*vec2(110.,62.),.952,dx,dy)*1.7+boure(u*vec2(44.,25.)+.3,.968,dx,dy)*1.3); }
    #endif
    ven=vec4(c,1.)*clamp((1.-bliz)/pix+.5,0.,1.);
  }
  if(bliz>1.-pix&&bliz<1.03){
    // tenký opar nad okrajem
    vec3 pT=normalize(ro-rd*dot(ro,rd)); float h=max(0.,bliz-1.); ven.rgb+=(1.-ven.a)*vec3(.55,.52,.50)*uSvit*.10*exp(-h/.0022)*smoothstep(-.05,.3,dot(pT,uSl));
  }
  #if KV>0
  if(uMesicek.w>0.){ vec3 o=ro-uMesicek.xyz; float b=dot(o,rd), d=sqrt(max(0.,dot(o,o)-b*b)), px=max(fwidth(d),1e-6), a=clamp((uMesicek.w-d)/px+.5,0.,1.); if(b<0.&&a>0.&&(t<0.||-b<t)){ vec3 n=normalize(o+rd*(-b-sqrt(max(0.,uMesicek.w*uMesicek.w-d*d)))); vec2 uu=uvK(n); vec4 s=texture2D(uSum,uu*vec2(3.,1.5)), s2=texture2D(uSum,uu*vec2(11.,5.5)); vec3 c=mix(vec3(.62,.50,.22),vec3(.70,.62,.42),s.r)*(1.-.45*smoothstep(.55,.72,s2.g))*(.8+.4*s2.r); ven=mix(ven,vec4(c*max(0.,dot(n,uSl))*uSvit*.31831*1.1+c*vec3(.10,.08,.06)*max(0.,dot(n,-normalize(uMesicek.xyz))),1.),a); } }
  #endif
  if(ven.a<=0.&&dot(ven.rgb,vec3(1.))<=0.) discard;
  gl_FragColor=ven; ${GLSL_KONEC}
}`

const SATURN = /* glsl */ `
uniform sampler2D uPrst;
const float R0=1.1565, R1=2.3387;
vec4 pr(float r, float lod){ float x=(r-R0)/(R1-R0); if(x<0.||x>1.) return vec4(0.); return vec4(textureLod(uPrst,vec2(x,.2),lod).rgb,textureLod(uPrst,vec2(x,.8),lod).r); }
/** optická tloušťka prstence na poloměru r; w = šířka pixelu */
float tlous(float r, float w, out vec3 barva){
  float lod=max(0.,log2(w/(R1-R0)*4096.)); vec4 p=pr(r,lod); barva=mix(vec3(jas(p.rgb)),p.rgb,.4);
  float a=clamp(p.a,0.,.985);
  #if KV>0
  // jemné prstýnky pod rozlišením mapy
  float j=0., s=1.; for(int i=0;i<3;i++){ float f=(i==0?90.:i==1?370.:1300.); j+=(texture2D(uSum,vec2(r*f*.13,float(i)*.31+.1)).r-.5)*smoothstep(1.,.25,w*f*4.)*(i==0?.35:.5); }
  a=clamp(a*(1.+j*.95),0.,.985); barva*=1.+j*.55;
  #endif
  return -log(1.-a)*1.15;
}
void main(){
  vec3 rd=normalize(vR), ro=uKam, q, N; float bliz, t=elipsoid(ro,rd,q,N,bliz);
  vec3 gx=dFdx(q), gy=dFdy(q); float pix=max(fwidth(bliz),1e-6); vec4 ven=vec4(0.); vec3 B;
  if(bliz<1.+pix){
    vec2 u=uvK(q); float w2=max(1e-4,dot(q.xz,q.xz)); vec2 dx=vec2((q.z*gx.x-q.x*gx.z)/w2*.15915494,-gx.y/sqrt(w2)*.31830989), dy=vec2((q.z*gy.x-q.x*gy.z)/w2*.15915494,-gy.y/sqrt(w2)*.31830989);
    float mu0=dot(N,uSl), mu=max(.02,dot(N,-rd)), bl=length(vec2(length(dx),length(dy)))*1500.;
    float zv=(texture2D(uSum,vec2(u.x*5.+uCas*.0004,u.y*14.)).r-.5)*.0032; vec3 a=tx(uMapa,u+vec2(0.,zv),dx,dy).rgb;
    float v1=texture2D(uSum,vec2(u.x*9.,u.y*70.+zv*60.)).g-.5, v2=texture2D(uSum,vec2(u.x*34.+uCas*.001,u.y*210.)).r-.5; a*=1.+(v1*.045+v2*.03*smoothstep(1.4,.1,bl));
    a=mix(vec3(jas(a)),a,.95)*vec3(1.02,.97,.90); a*=a*.35+.66;
    // zimní polokoule ve stínu prstenců je modrá
    a=mix(a,jas(a)*vec3(.72,.92,1.18),smoothstep(.25,1.1,-q.y*sign(uSl.y))*.55);
    vec3 k=vec3(.90,.95,1.04); float l=max(mu0,0.); vec3 c=a*pow(vec3(l+1e-4),k)*pow(vec3(mu),k-1.)*smoothstep(-.02,.10,mu0);
    c+=vec3(.95,.72,.42)*pow(1.-mu,3.5)*smoothstep(-.10,.35,mu0)*.10;
    // stín prstenců na planetě
    vec3 p=ro+rd*t; float ts=-p.y/uSl.y; float st=1.; if(ts>0.){ float r=length((p+uSl*ts).xz); st=exp(-tlous(r,.004+pix*2.,B)/max(.12,abs(uSl.y))); st=mix(st,1.,.035); }
    c*=st;
    // noční strana chytá světlo prstenců
    float kp=length(q.xz); c+=a*vec3(.95,.84,.66)*.020*smoothstep(-.6,.25,mu0+.25)*(1.-abs(q.y))*smoothstep(0.,.25,q.y*sign(uSl.y));
    ven=vec4(c*uSvit*.31831*1.05+a*vybuch(q)*.55,1.)*clamp((1.-bliz)/pix+.5,0.,1.);
  }
  if(bliz>1.-pix&&bliz<1.03){ vec3 pT=normalize(ro-rd*dot(ro,rd)); float th=-pT.y/uSl.y, sh=1.; if(th>0.) sh=exp(-tlous(length((pT+uSl*th).xz),.02,B)/max(.12,abs(uSl.y))); ven.rgb+=(1.-ven.a)*sh*vec3(.95,.78,.52)*uSvit*.09*exp(-max(0.,bliz-1.)/.0024)*smoothstep(-.05,.3,dot(pT,uSl)); }
  // prstence
  float tp=-ro.y/rd.y; vec3 p=ro+rd*tp; float r=length(p.xz), w=max(fwidth(r),1e-6);
  if(tp>0.&&r>R0&&r<R1){
    float tau=tlous(r,w,B), mu=max(.015,abs(rd.y)), mu0=max(.02,abs(uSl.y)); bool lic=ro.y*uSl.y>0.;
    float kr=1.-exp(-tau/mu), c=dot(rd,uSl);
    // stejná strana jako slunce: odraz; druhá strana: jen to, co prosvítá řidšími místy
    float odraz=mu0/(mu+mu0)*(1.-exp(-tau*(1./mu+1./mu0))), prus=abs(mu-mu0)<.004?tau/mu*exp(-tau/mu):mu0/(mu0-mu)*(exp(-tau/mu0)-exp(-tau/mu));
    // zpětný rozptyl ledu a dopředný rozptyl prachu proti slunci
    float fz=.55+1.05*pow(max(0.,-c),3.)+.25*pow(max(0.,-c),40.), prach=smoothstep(.55,.0,tau), dop=.30+pow(max(0.,c),6.)*(1.1+7.*prach*pow(max(0.,c),24.));
    vec3 al=pow(B,vec3(.75))*vec3(1.06,1.,.90); vec3 L=al*(lic?odraz*fz:prus*(fz*.55+dop));
    if(lic) L+=al*prus*0.+al*pow(max(0.,c),10.)*prach*kr*.6;
    // stín planety na prstencích, měkký okraj; ve stínu zbývá odlesk planety
    vec3 k=vec3(1.,uZpl,1.), pp=p*k, ss=normalize(uSl*k); float bs=dot(pp,ss), ds=length(pp-ss*bs); float sv=bs<0.?smoothstep(.975,1.018,ds):1.;
    float pl=max(0.,dot(normalize(p),uSl))*.055/(r*r);
    // zrnitost shluků: zblízka je vidět, že to nejsou desky
    float zr=1.; 
    #if KV>0
    float az=atan(p.x,p.z); zr=1.+(texture2D(uSum,vec2(az*9.+r*13.,r*97.)).g-.5)*.10*smoothstep(.004,.0006,w);
    #endif
    vec4 R=vec4(L*uSvit*(sv*.31*zr+pl)+al*vybuch(p)*.5*kr,kr);
    if(t<0.||tp<t) ven=R+ven*(1.-kr); else ven=ven+R*(1.-ven.a);
  }
  if(ven.a<=0.&&dot(ven.rgb,vec3(1.))<=0.) discard;
  gl_FragColor=ven; ${GLSL_KONEC}
}`

export const fsPlanety = (druh: number) => SPOLECNE + (druh < 2 ? VZDUCH + (druh === 0 ? ZEME : MARS) : ELIPSOID + (druh === 2 ? JUPITER : SATURN))
