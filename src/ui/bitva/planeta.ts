/**
 * Planeta pod bojištěm. Povrch se jednou spočítá na grafice do dvou textur
 * (barva a výška, mraky, světla), za běhu se jen osvětluje, takže obzor přes
 * půl obrazovky stojí míň než jedna loď. Bojuje se nad ní, ne kolem ní.
 */
import * as T from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { prelozNaPozadi, SUM_GLSL, sumTextura } from '../bojkamera/sum'
import { hash } from '../pomezi/geometrie'
import type { VzhledMista } from './scena'

export const R_PLANETY = 3000
export const HLOUBKA = 78
const DOSAH = 2100
const STRED = new T.Vector3(0, -R_PLANETY - HLOUBKA, 0)

export type DruhPlanety = 'ocean' | 'poust' | 'skala' | 'lava' | 'plyn' | 'led'
export function druhPlanety(v: Pick<VzhledMista, 'plyn' | 'zivot' | 'seed'>): DruhPlanety {
  if (v.plyn) return 'plyn'
  if (v.zivot >= 2) return 'ocean'
  if (v.zivot === 1) return hash(`${v.seed}led`) < 0.35 ? 'led' : 'poust'
  return hash(`${v.seed}lava`) < 0.4 ? 'lava' : 'skala'
}
const CISLO: Record<DruhPlanety, number> = { ocean: 0, poust: 1, skala: 2, lava: 3, plyn: 4, led: 5 }
const VZDUCH: Record<DruhPlanety, number> = { ocean: 0x5aa8ff, poust: 0xe0a070, skala: 0x8fa3b8, lava: 0xff6a3a, plyn: 0xf0c08a, led: 0x9fd8ff }

const SUM = `${SUM_GLSL}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<12;i++){if(i>=o)break;s+=a*n3(p);p=p*2.03+vec3(17.3,9.1,3.7);a*=.5;}return s;}
float hreben(vec3 p,int o){float a=.5,s=0.,w=1.;for(int i=0;i<12;i++){if(i>=o)break;float n=1.-abs(n3(p)*2.-1.);n*=n*w;w=clamp(n*2.,0.,1.);s+=a*n;p=p*2.07+vec3(5.2,1.3,8.1);a*=.5;}return s;}
float kratery(vec2 p){float v=0.;for(int k=0;k<4;k++){float m=pow(2.1,float(k));vec2 q=p*m+float(k)*13.7,i=floor(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 b=i+vec2(x,y);vec3 z=vec3(b,float(k)*7.+3.);float r=.12+.36*h3(z);if(h3(z+9.)>.5)continue;vec2 c=b+.5+(vec2(h3(z+1.),h3(z+2.))-.5)*.5;float d=length(q-c)/r;v+=(d<1.?(d*d-.75)*.5:exp(-(d-1.)*4.)*.18)*r/m*2.;}}return v;}`

/** povrch → barva + lesk (co 0), výška + mraky + světla (co 1); xz = místo na mapě v jednotkách světa */
const PEC = (druh: number): string => `#define DRUH ${druh}
varying vec2 U;uniform float co,seme;uniform vec3 odstin;${SUM}
void main(){vec2 q=U*2.-1.;float r=length(q);vec2 w=r<1e-4?vec2(0.):q/r*pow(r,1./.6)*${DOSAH.toFixed(1)};
vec3 p=vec3(w/520.,seme);float v=0.,mrak=0.,svetla=0.,lesk=0.;vec3 b=vec3(.3);
vec3 vir=vec3(fbm(p*1.3+3.,5),fbm(p*1.3+31.,5),0.)*1.6;

#if DRUH==0
{float zem=fbm(p*1.15+vir*.35,9);float hory=hreben(p*3.2+4.,8);float more=smoothstep(.505,.49,zem);v=mix(.35+(zem-.5)*1.4+hory*.35*smoothstep(.5,.62,zem),.3,more);
float sucho=fbm(p*2.1+50.,5);vec3 lesy=vec3(.05,.115,.045),step_=vec3(.23,.19,.095),sk=vec3(.24,.21,.18);b=mix(lesy,step_,smoothstep(.42,.6,sucho));b=mix(b,sk,smoothstep(.32,.6,hory*smoothstep(.5,.6,zem)));b=mix(b,vec3(.8),smoothstep(.62,.8,hory)*smoothstep(.56,.66,zem));b*=.75+.5*fbm(p*22.,4);
float melko=smoothstep(.44,.503,zem);b=mix(b,mix(vec3(.006,.026,.065),vec3(.02,.13,.17),melko*melko),more);b=mix(b,vec3(.36,.31,.2),(1.-more)*smoothstep(.513,.505,zem)*.7);lesk=more;
mrak=smoothstep(.55,.86,fbm(p*1.9+vir*.9+11.,9)*.75+hreben(p*1.4+vir*.7+20.,6)*.42);
float osady=smoothstep(.47,.6,fbm(p*5.+77.,4))*(1.-more)*smoothstep(.62,.5,hory);float ulice=max(pow(1.-abs(n3(p*17.)*2.-1.),30.),pow(1.-abs(n3(p*31.+9.)*2.-1.),26.)*.8);svetla=osady*(pow(n3(p*88.),5.)*3.6+ulice*(.35+n3(p*140.))+osady*osady*.16);}

#elif DRUH==1
{float du=hreben(vec3(p.x*7.+vir.x*2.,p.y*2.2,seme),6);float ka=hreben(p*1.6+vir*.3,8);v=.4+ka*.5+du*.09+fbm(p*3.,6)*.25;b=mix(vec3(.2,.115,.075),vec3(.4,.29,.2),fbm(p*2.3+7.,7));b=mix(b,vec3(.17,.075,.04),smoothstep(.45,.75,ka));b*=.72+.5*fbm(p*20.,4);mrak=smoothstep(.62,.95,fbm(p*vec3(1.2,2.6,1.)+vir*.8,8))*.75;}

#elif DRUH==2
{v=.5+fbm(p*2.2,9)*.45+kratery(w/150.)*1.5;b=vec3(.19,.175,.16)*(.55+.9*fbm(p*3.1+5.,8));b=mix(b,vec3(.1,.095,.1),smoothstep(.52,.62,fbm(p*.9+21.,5))*.75);}

#elif DRUH==3
{float pr=hreben(p*2.6+vir*.7,9);v=.45+fbm(p*2.6,8)*.5-smoothstep(.5,.85,pr)*.25;b=vec3(.075,.062,.06)*(.6+fbm(p*9.,6));float zila=hreben(p*7.+vir*1.4,5);svetla=smoothstep(.72,.93,zila)*(.5+fbm(p*24.,4)*1.6)*smoothstep(.36,.6,fbm(p*1.3+8.,5))*1.5+smoothstep(.8,.97,pr)*.9;mrak=smoothstep(.64,.95,fbm(p*1.6+vir+40.,8))*.8;}

#elif DRUH==4
{float y=w.y/235.+fbm(vec3(w/330.,seme),6)*1.05+fbm(vec3(w/90.,seme+4.),6)*.28;float pas=fbm(vec3(0.,y*2.4,seme),5),j=fbm(vec3(w.x/420.+y,y*7.,seme+9.),8);vec2 oko=(w-vec2(190.,-150.))/vec2(150.,82.);float bo=length(oko);b=mix(vec3(.3,.21,.14),vec3(.6,.52,.41),smoothstep(.3,.7,pas));b=mix(b,vec3(.2,.105,.065),smoothstep(.55,.72,j)*.8);b=mix(b,vec3(.88,.82,.7),smoothstep(.62,.8,1.-j)*.4);float sp=fbm(vec3(bo*4.+atan(oko.y,oko.x)*.9,bo*3.,seme),6);b=mix(b,mix(vec3(.52,.17,.07),vec3(.85,.48,.26),sp),smoothstep(1.1,.75,bo));v=.5+j*.16+pas*.1;}
#else
{float pr=hreben(p*4.4+vir*.9,8),ve=hreben(p*1.3+vir*.5,9);v=.45+fbm(p*2.4,8)*.4+ve*.3-smoothstep(.6,.85,pr)*.12;b=mix(vec3(.42,.52,.6),vec3(.16,.27,.36),smoothstep(.35,.65,fbm(p*1.7+9.,8)));b=mix(b,vec3(.035,.115,.18),smoothstep(.6,.85,pr)*.9);lesk=.3;mrak=smoothstep(.6,.95,fbm(p*1.8+vir,8))*.7;}
#endif
b=mix(b,b*odstin*2.2,DRUH==0?.12:.22);
gl_FragColor=co<.5?vec4(sqrt(clamp(b,0.,1.)),lesk):vec4(clamp(v,0.,1.),clamp(mrak,0.,1.),clamp(svetla*.4,0.,1.),1.);}`

const POVRCH = `varying vec3 W;uniform sampler2D A,B;uniform vec3 slunce,vzduch,svetlo,oko,ohen;uniform float cas,mraky,relief,hustota,ztlum;
vec2 mapa(vec2 w){float r=length(w)/${DOSAH.toFixed(1)};return r<1e-4?vec2(.5):w/${DOSAH.toFixed(1)}/r*pow(min(r,1.),.6)*.5+.5;}
void main(){vec3 N=normalize(W-vec3(0.,${STRED.y.toFixed(1)},0.)),V=normalize(oko-W);vec2 w=W.xz;vec4 a=texture2D(A,mapa(w)),b=texture2D(B,mapa(w));
float e=2.4;float hx=texture2D(B,mapa(w+vec2(e,0.))).r-b.r,hz=texture2D(B,mapa(w+vec2(0.,e))).r-b.r;
vec2 posun=vec2(cas*1.1,cas*.4);vec2 mu=mapa(w+posun);float m=texture2D(B,mu).g*mraky;float mx=texture2D(B,mapa(w+posun+vec2(7.,0.))).g*mraky-m,mz=texture2D(B,mapa(w+posun+vec2(0.,7.))).g*mraky-m;
float stin=texture2D(B,mapa(w+posun+slunce.xz*26.)).g*mraky;
vec3 n=normalize(N-vec3(hx,0.,hz)*relief*(1.-a.a));vec3 nm=normalize(N-vec3(mx,0.,mz)*2.4);
float d=max(0.,dot(n,slunce)),den=smoothstep(-.12,.2,dot(N,slunce));
vec3 c=a.rgb*a.rgb*(d*svetlo*2.6*(1.-.6*stin)+vzduch*.05*(den+.25)+(1.-den)*vec3(.16,.2,.28)*(.35+.65*max(0.,dot(n,normalize(vec3(.6,.7,.35))))));
float lom=pow(max(0.,dot(reflect(-slunce,N),V)),90.)*1.1+pow(max(0.,dot(reflect(-slunce,N),V)),9.)*.09;c+=svetlo*lom*a.a*(1.-m)*den;
c+=ohen*b.b*2.6*(1.-m*.8)*mix(1.,hustota,den);
vec3 mc=svetlo*(max(0.,dot(nm,slunce))*1.25+.1*den)+vzduch*.03+(1.-den)*vec3(.03,.036,.05);c=mix(c,mc,m*.9);
float f=pow(1.-max(0.,dot(N,V)),3.);c=mix(c,vzduch*(.05+.8*den),clamp(f*.95,0.,.85));
// pod deskou tmavší, ať pole a lodě vystoupí
c*=mix(.8,(.34+.3*smoothstep(130.,650.,length(w)))*ztlum,den);
gl_FragColor=vec4(c,1.);}`

const LIMB = `varying vec3 W;uniform vec3 oko,vzduch,slunce;void main(){vec3 d=normalize(W-oko),o=oko-vec3(0.,${STRED.y.toFixed(1)},0.);float t=-dot(o,d);vec3 q=o+d*t;float r=length(q);float vys=max(0.,r-${R_PLANETY.toFixed(1)});
float g=exp(-vys/17.)*.8+exp(-vys/60.)*.13;float s=dot(q/r,slunce);float den=smoothstep(-.32,.28,s);float zar=pow(max(0.,dot(d,slunce)),14.)*.9;
gl_FragColor=vec4((vzduch*den+vec3(1.,.55,.25)*zar*smoothstep(-.35,.05,s))*g,1.);}`

/** hodnotový šum v prostoru, ať má kámen zrno i zblízka */
function zrno(v: T.Vector3, f: number, o: number, s: number): number {
  let n = 0, a = 0.5
  for (let i = 0; i < o; i++) {
    const x = v.x * f + s, y = v.y * f + s * 1.7, z = v.z * f - s, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), h = (p: number, q: number, r: number): number => { const k = Math.sin((X + p) * 127.1 + (Y + q) * 311.7 + (Z + r) * 74.7) * 43758.5453; return k - Math.floor(k) }
    const u = x - X, w = y - Y, t = z - Z, U = u * u * (3 - 2 * u), W = w * w * (3 - 2 * w), Q = t * t * (3 - 2 * t), l = (p: number, q: number, k: number): number => p + (q - p) * k
    n += a * l(l(l(h(0, 0, 0), h(1, 0, 0), U), l(h(0, 1, 0), h(1, 1, 0), U), W), l(l(h(0, 0, 1), h(1, 0, 1), U), l(h(0, 1, 1), h(1, 1, 1), U), W), Q)
    f *= 2.1; a *= 0.5
  }
  return n - 0.5
}
/** měsíc: hrubá koule s krátery */
export function mesic(seed: number, zahodit: { dispose(): void }[]): T.Mesh {
  const hr = new T.IcosahedronGeometry(1, 44)
  hr.deleteAttribute('uv')
  hr.deleteAttribute('normal')
  // spojené vrcholy, jinak je měsíc hranatý
  const g = mergeVertices(hr, 1e-4), p = g.getAttribute('position'), v = new T.Vector3(), kr = Array.from({ length: 60 }, (_, i) => ({
    c: new T.Vector3(hash(`${seed}a${i}`) - 0.5, hash(`${seed}b${i}`) - 0.5, hash(`${seed}c${i}`) - 0.5).normalize(), r: 0.05 + 0.36 * hash(`${seed}d${i}`) ** 3,
  }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    let h = 0.09 * zrno(v, 1.7, 3, seed % 50) + 0.05 * zrno(v, 9, 4, seed % 31)
    for (const k of kr) { const d = Math.acos(Math.min(1, v.dot(k.c))) / k.r; h += d < 1 ? (d * d - 0.8) * 0.16 * k.r : Math.exp(-(d - 1) * 5) * 0.035 * k.r }
    v.multiplyScalar(1 + h)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  const m = new T.MeshStandardMaterial({ color: [0x9b948a, 0xa08d78, 0x8a919a][seed % 3], roughness: 1, metalness: 0 })
  zahodit.push(g, m)
  return new T.Mesh(g, m)
}

/** asteroid zblízka: hladce zborcený kámen s několika krátery */
export function kamen(seed: number): T.BufferGeometry {
  const hr = new T.IcosahedronGeometry(1, 9)
  hr.deleteAttribute('uv')
  hr.deleteAttribute('normal')
  const g = mergeVertices(hr, 1e-4), p = g.getAttribute('position'), v = new T.Vector3(), f = (i: number): number => hash(`${seed}k${i}`) * 6.283
  const kr = Array.from({ length: 9 }, (_, i) => ({ c: new T.Vector3(hash(`${seed}x${i}`) - 0.5, hash(`${seed}y${i}`) - 0.5, hash(`${seed}z${i}`) - 0.5).normalize(), r: 0.22 + 0.4 * hash(`${seed}r${i}`) }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    let h = 0.2 * Math.sin(v.x * 2.3 + f(0)) * Math.sin(v.y * 2.9 + f(1)) + 0.13 * Math.sin(v.z * 4.7 + v.x * 3 + f(2)) + 0.07 * Math.sin(v.y * 9 + v.z * 7 + f(3)) + 0.035 * Math.sin(v.x * 17 + v.y * 13 + f(4)) + 0.16 * zrno(v, 5, 3, seed % 40)
    for (const k of kr) { const d = Math.acos(Math.min(1, v.dot(k.c))) / k.r; if (d < 1) h += (d * d - 1) * 0.3 * k.r }
    v.multiplyScalar(1 + h)
    p.setXYZ(i, v.x, v.y * 0.8, v.z * 0.9)
  }
  g.computeVertexNormals()
  return g
}

export class PlanetaPod {
  readonly skupina = new T.Group()
  private povrch: T.ShaderMaterial
  private limb: T.ShaderMaterial
  readonly noc: boolean
  /** spočítá povrch do textur; do té doby je planeta černá */
  readonly pec: (r: T.WebGLRenderer) => Promise<void>

  constructor(v: VzhledMista, slunce: T.Vector3, telefon: boolean, zahodit: { dispose(): void }[]) {
    const druh = druhPlanety(v), vzduch = new T.Color(VZDUCH[druh])
    // noční strana s městy nebo lávou: slunce vychází až za obzorem
    this.noc = druh === 'lava' || (druh === 'ocean' && hash(`${v.seed}noc`) < 0.4)
    const s = this.noc ? new T.Vector3(slunce.x, -0.16, slunce.z).normalize() : slunce.clone().normalize()
    const n = telefon ? 1024 : 2048
    const cile = [0, 1].map(() => {
      const c = new T.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false })
      c.texture.anisotropy = 8
      zahodit.push(c)
      return c
    })
    const pec = new T.ShaderMaterial({ uniforms: { co: { value: 0 }, sumT: { value: sumTextura() }, seme: { value: 3 + hash(`${v.seed}p`) * 40 }, odstin: { value: new T.Color(v.planeta) } }, vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PEC(CISLO[druh]), depthTest: false })
    const plocha = new T.Mesh(new T.PlaneGeometry(2, 2), pec), sc = new T.Scene(), kam = new T.Camera()
    plocha.frustumCulled = false
    sc.add(plocha)
    this.pec = async r => {
      await prelozNaPozadi(r, sc, kam, cile[0])
      cile.forEach((c, k) => { pec.uniforms.co.value = k; r.setRenderTarget(c); r.render(sc, kam) })
      r.setRenderTarget(null)
      pec.dispose()
      plocha.geometry.dispose()
    }

    const vs = 'varying vec3 W;void main(){vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', oko = { value: new T.Vector3() }
    this.povrch = new T.ShaderMaterial({
      uniforms: { ztlum: { value: { led: 0.62, plyn: 0.8, poust: 0.85, ocean: 1, skala: 1, lava: 1 }[druh] }, A: { value: cile[0].texture }, B: { value: cile[1].texture }, slunce: { value: s }, vzduch: { value: vzduch }, svetlo: { value: new T.Color(v.hvezda).lerp(new T.Color(0xffffff), 0.6) }, oko, cas: { value: 0 }, mraky: { value: druh === 'skala' || druh === 'plyn' ? 0 : 1 }, relief: { value: druh === 'plyn' ? 0.35 : druh === 'skala' || druh === 'lava' ? 3.2 : 2 }, ohen: { value: new T.Color(druh === 'lava' ? 0xff4a12 : 0xffb562) }, hustota: { value: druh === 'lava' ? 0.8 : 0.03 } },
      vertexShader: vs, fragmentShader: POVRCH,
    })
    this.limb = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { oko, vzduch: { value: vzduch.clone().multiplyScalar(druh === 'skala' ? 0.25 : 1) }, slunce: { value: s } }, vertexShader: vs, fragmentShader: LIMB })
    const g = new T.SphereGeometry(R_PLANETY, 180, 90, 0, Math.PI * 2, 0, 0.8), gl = new T.SphereGeometry(R_PLANETY + 420, 64, 40, 0, Math.PI * 2, 0, 1.2)
    const k = new T.Mesh(g, this.povrch), l = new T.Mesh(gl, this.limb)
    l.renderOrder = -1
    this.skupina.add(k, l)
    if (druh === 'plyn' || hash(`${v.seed}prsten`) < 0.25) this.prsten(v, zahodit)
    this.skupina.position.copy(STRED)
    zahodit.push(g, gl, this.povrch, this.limb)
  }

  /** prstenec planety jako oblouk za obzorem */
  private prsten(v: VzhledMista, zahodit: { dispose(): void }[]): void {
    const a = R_PLANETY * 1.28, b = R_PLANETY * 1.95, g = new T.RingGeometry(a, b, 200, 1)
    const m = new T.ShaderMaterial({
      transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: { c: { value: new T.Color(v.planeta).lerp(new T.Color(0xffffff), 0.45) } },
      vertexShader: 'varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 P;uniform vec3 c;float h(float x){return fract(sin(x*91.7)*4375.5);}float n(float x){float i=floor(x);return mix(h(i),h(i+1.),smoothstep(0.,1.,fract(x)));}
void main(){float u=(length(P.xy)-${a.toFixed(1)})/${(b - a).toFixed(1)};float k=n(u*16.)*.5+n(u*53.)*.32+n(u*170.)*.18;k*=smoothstep(0.,.05,u)*smoothstep(1.,.86,u)*(u>.6&&u<.65?.1:1.);gl_FragColor=vec4(c*.8,k*.5);}`,
    })
    const o = new T.Mesh(g, m)
    o.rotation.set(-Math.PI / 2 + 0.62, 0.2, 0)
    this.skupina.add(o)
    zahodit.push(g, m)
  }

  snimek(oko: T.Vector3, cas: number): void {
    ;(this.povrch.uniforms.oko.value as T.Vector3).copy(oko)
    this.povrch.uniforms.cas.value = cas
  }
}
