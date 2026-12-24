/**
 * Bojová kamera — obloha místa: hvězdy, mlhovina, slunce a planety podle
 * mista.ts. Povrch planety se upeče jednou do textury a snímek pak stojí jen
 * pár čtení (telefon by desítku vrstev šumu nestihl).
 */
import * as T from 'three'
import { nahoda } from './materialy'
import type { DruhPlanety, Misto, Planeta, Smer } from './mista'

const SUM = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}
vec3 smer(vec2 u){float f=(u.x-.5)*6.28318,q=(u.y-.5)*3.14159;return vec3(cos(q)*cos(f),sin(q),-cos(q)*sin(f));}`


const RAD = Math.PI / 180
/** směr z mista.ts → vektor (pozadí záběru je −z) */
export const smerV = ([az, el]: Smer): T.Vector3 =>
  new T.Vector3(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD))

interface Upeceno { cil: T.WebGLRenderTarget; hotovo: Promise<void>; zrus: () => void }

/**
 * Vykreslí jednou celoplošný shader do textury. Překlad těchhle shaderů trvá i na
 * silné kartě přes sekundu, proto běží na pozadí a kreslí se, až když je hotový.
 */
function upec(r: T.WebGLRenderer, w: number, h: number, telo: string, uniforms: Record<string, T.IUniform> = {}): Upeceno {
  const cil = new T.WebGLRenderTarget(w, h, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false,
  })
  cil.texture.wrapS = T.RepeatWrapping
  cil.texture.anisotropy = 4
  const m = new T.ShaderMaterial({
    uniforms, depthTest: false,
    vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 U;${SUM}${telo}`,
  })
  const s = new T.Scene()
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  q.frustumCulled = false
  s.add(q)
  const kamera = new T.Camera()
  let zruseno = false
  // cíl patří k překladu: pro obrazovku by vznikl jiný shader a ten pravý by se překládal znovu
  const doCile = <V>(co: () => V): V => {
    const pred = r.getRenderTarget()
    r.setRenderTarget(cil)
    try { return co() } finally { r.setRenderTarget(pred) }
  }
  const hotovo = doCile(() => r.compileAsync(s, kamera)).then(() => {
    if (!zruseno) doCile(() => { r.render(s, kamera) })
    m.dispose()
    q.geometry.dispose()
  })
  return { cil, hotovo, zrus: () => { zruseno = true; cil.dispose() } }
}

/** odrazy v kovu: hvězda soustavy, světlo odražené zdola a studená výplň */
export function odrazy(r: T.WebGLRenderer, scena: T.Scene, hvezda = '#ffe2bd', zdola = '#3f7fc0'): void {
  const o = new T.Scene()
  o.background = new T.Color(0x0b131b)
  const svitidlo = (c: T.ColorRepresentation, k: number, x: number, y: number, z: number, s: number): void => {
    const m = new T.Mesh(new T.SphereGeometry(s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }))
    m.position.set(x, y, z)
    o.add(m)
  }
  svitidlo(hvezda, 7, 6, 8, 7, 2.2)
  // světlo od planety kov jen zabarví, neutopí ho v modré
  svitidlo(new T.Color(zdola).lerp(new T.Color(0x8b98a6), 0.45), 2.4, 0, -12, -7, 7)
  svitidlo(0x9fc4e6, 3, -9, 4, 6, 1.6)
  const pm = new T.PMREMGenerator(r)
  scena.environment?.dispose()
  scena.environment = pm.fromScene(o, 0.05).texture
  pm.dispose()
  o.traverse(x => { if (x instanceof T.Mesh) { x.geometry.dispose(); (x.material as T.Material).dispose() } })
}

export interface Prostredi {
  /** vše, co se otáčí podle strany, ze které kamera točí */
  obloha: T.Group
  /** přestaví oblohu na dané místo; hotovo je, až se dopečou textury */
  nastav: (m: Misto) => Promise<void>
  /** bod na povrchu planety v daném směru: poloha a normála (null = směr ji mine) */
  naPlanete: (s: Smer) => { p: T.Vector3; n: T.Vector3 } | null
  /** kamera točí z levé (−1), nebo pravé (1) strany osy — pozadí je vždy v pozadí */
  zrcadli: (strana: number) => void
  /** planety pryč (skok za hyperlimitem: tam už žádná není) */
  bezPlanet: (ano: boolean) => void
}

const VS = 'varying vec3 N,W,M;varying vec2 U;void main(){U=uv;M=normal;N=normalize(mat3(modelMatrix)*normal);W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}'

/** povrch pro směr `d`: barva a v alfě výška (reliéf) nebo vlastní svit */
const POVRCH: Record<DruhPlanety, string> = {
  ocean: `float c=fb(d*2.6+4.+S);float p=smoothstep(.49,.53,c),v=fb(d*11.+S);
b=mix(mix(A,A*1.9,v),mix(B*.45,B*1.5,v),p);float o=smoothstep(.46,.74,fb(d*vec3(4.,7.,4.)+S+fb(d*6.)*1.8));b=mix(b,C,o*.78);
a=p*smoothstep(.45,.75,fb(d*16.))*(smoothstep(.68,.86,n(d*520.))+.5*smoothstep(.7,.9,n(d*230.))*n(d*700.))*(1.-o);`,
  noc: `float c=fb(d*2.6+4.+S);float p=smoothstep(.47,.52,c);b=mix(A,B,p*fb(d*9.));float o=smoothstep(.52,.8,fb(d*vec3(4.,7.,4.)+S+fb(d*6.)*1.8));b=mix(b,C*.5,o*.6);
float sh=smoothstep(.42,.7,fb(d*13.+S));
a=p*(sh*(smoothstep(.55,.85,n(d*640.))+.8*smoothstep(.6,.9,n(d*280.))*n(d*900.)))*(1.-o*.85);`,
  kamen: `float w=fb(d*3.+S+fb(d*5.+S)*.9),v=fb(d*14.+S);float k=krat(d*7.+S)*.6+krat(d*17.+S)*.3;
b=mix(A,B,smoothstep(.3,.62,w));b=mix(b,C,smoothstep(.56,.8,w)*.75);b*=.72+v*.6;a=clamp(w*.45+v*.3+k*.35+.05,0.,1.);b*=1.+k*.35;`,
  mesic: `float w=fb(d*2.4+S),v=fb(d*18.+S);vec3 e=d+(vec3(n(d*31.),n(d*31.+7.),n(d*31.+13.))-.5)*.022;float k=krat(e*4.+S)*.4+krat(e*11.+S)*.42+krat(e*27.+S)*.3+krat(e*61.+S)*.16;
b=mix(A,B,smoothstep(.28,.55,w));b=mix(b,C,clamp(k*.7+smoothstep(.55,.8,w)*.4,0.,1.));b*=.75+v*.5;a=clamp(.35+w*.2+v*.12+k*.45,0.,1.);`,
  led: `float w=fb(d*3.2+S+fb(d*4.+S)),v=fb(d*20.+S);float r=pow(1.-abs(fb(d*6.+S)*2.-1.),16.)+.6*pow(1.-abs(fb(d*13.+S+3.)*2.-1.),18.);
b=mix(B,C,smoothstep(.34,.6,w));b=mix(b,A,clamp(r*.8,0.,.8));b*=.82+v*.36;a=clamp(.35+w*.4-r*.3+v*.12,0.,1.);`,
  lava: `float w=fb(d*4.+S),v=fb(d*17.+S);b=mix(A,B,smoothstep(.3,.6,w));b=mix(b,C,smoothstep(.6,.85,v)*.5);
float r=pow(1.-abs(fb(d*5.+S+w)*2.-1.),13.)+.7*pow(1.-abs(fb(d*12.+S)*2.-1.),15.);float j=smoothstep(.56,.72,fb(d*3.1+S+9.));
a=clamp(r*(.25+j)+j*j*smoothstep(.5,.75,v)*.5,0.,1.);`,
  plyn: `vec3 e=normalize(vec3(.22,1.,.1));float y=dot(d,e)*F;float t=fb(d*F*vec3(3.,9.,3.)+S)*.16+fb(d*F*vec3(9.,26.,9.)+S)*.05;float q=y+t-.1;
float p=n(vec3(q*9.+S,1.,2.)),z=n(vec3(q*31.+S,4.,2.)),j=n(vec3(q*74.,7.,S));b=mix(A,B,smoothstep(.2,.65,p));b=mix(b,C,smoothstep(.45,.85,z*.6+p*.45)*(F>1.5?.6:1.));b*=.84+j*.3;
vec3 u=normalize(vec3(.35,-.2,.9));vec3 g=(d-u)*vec3(1.,2.1,1.);float s=length(g+t*.5);b=mix(b,mix(C,A,.35+.65*sin(s*60.+t*30.)*.5),smoothstep(.2,.12,s)*.7*step(F,1.5));a=0.;`,
}
/** jak se s alfou nakládá: vlastní svit (barva), nebo reliéf */
const SVIT: Partial<Record<DruhPlanety, [number, number, number]>> = {
  ocean: [1.2, 0.6, 0.216], noc: [0.95, 0.52, 0.22], lava: [2.1, 0.46, 0.07],
}

const KRATER = `float krat(vec3 p){vec3 i=floor(p),f=fract(p);float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
vec3 g=vec3(x,y,z);float a=h(i+g);if(a<.5)continue;vec3 o=g+vec3(a,h(i+g+7.),h(i+g+13.))*.8+.1-f;float q=h(i+g+3.),r=.12+.36*q*q;float d=length(o)/r;
// starší krátery jsou mělčí a mají smazaný val
s+=smoothstep(1.5,.95,d)*(smoothstep(.55,1.,d)*1.1-.55)*(.35+.65*h(i+g+21.));}return s;}`

interface Teleso { skupina: T.Group; /** směr světla: vzdálené těleso je vidět z větší části osvětlené */ L: { value: T.Vector3 }; zeSlunce: T.Vector3; stred: T.Vector3; polomer: number; hotovo: Promise<void>; zrus: () => void }

function postavPlanetu(r: T.WebGLRenderer, p: Planeta, slunce: T.Vector3, telefon: boolean): Teleso {
  const obzor = p.velikost > 30
  // obzor potřebuje světlo shora, kotouč v dálce zepředu; noční strana zůstává ve tmě
  const zeSlunce = slunce.clone().add(obzor ? new T.Vector3(0, p.druh === 'noc' ? 0 : 0.3, 0.2) : new T.Vector3(0, 0.15, 0.75)).normalize()
  const L = { value: zeSlunce.clone() }
  const dal = obzor ? 1345 : 2000
  const polomer = dal * Math.sin(p.velikost * RAD)
  const stred = smerV(p.smer).multiplyScalar(dal)
  // vidět je jen vrchlík přivrácený ke kameře: textura kryje jen jeho průmět, a je proto ostrá
  const K = stred.clone().negate().normalize()
  const E1 = new T.Vector3(1, 0, 0).addScaledVector(K, -K.x).normalize()
  const E2 = new T.Vector3().crossVectors(K, E1)
  const VR = Math.min(1, Math.sqrt(1 - (polomer / dal) ** 2) * 1.04)
  const osy = { K: { value: K }, E1: { value: E1 }, E2: { value: E2 }, VR: { value: VR } }
  const VRCHLIK = `uniform vec3 K,E1,E2;uniform float VR;
vec3 zBodu(vec2 u){vec2 p=(u-.5)*2.*VR;return normalize(p.x*E1+p.y*E2+sqrt(max(.0005,1.-dot(p,p)))*K);}
vec2 naBod(vec3 d){return vec2(dot(d,E1),dot(d,E2))/VR*.5+.5;}`
  const [A, B, C] = p.barvy.map(b => ({ value: new T.Color(b) }))
  const n = obzor ? (telefon ? 1024 : 2048) : telefon ? 256 : 512
  const povrch = upec(r, n, n, `${KRATER}${VRCHLIK}uniform vec3 A,B,C;uniform float S,F;void main(){vec3 d=zBodu(U),b;float a=0.;${POVRCH[p.druh]}
gl_FragColor=vec4(sqrt(clamp(b,0.,1.)),a);}`, { ...osy, A, B, C, S: { value: (p.seed ?? 0) * 3.7 }, F: { value: obzor ? 3.4 : 1 } })
  const svit = SVIT[p.druh]
  const reliefu = svit || p.druh === 'plyn' ? 0 : (obzor ? 5 : 2.2) * (p.druh === 'led' ? 0.4 : 1)
  const zavoj = { value: new T.Color(p.vzduch ?? '#000000') }
  const prsten = p.prstenec ? new T.Vector3(0.3, 1, 0.34).normalize() : null

  const skupina = new T.Group()
  const telo = new T.Mesh(new T.SphereGeometry(polomer, obzor ? 128 : 64, obzor ? 80 : 40), new T.ShaderMaterial({
    uniforms: {
      t: { value: povrch.cil.texture }, L, zavoj, ...osy, svit: { value: new T.Vector3(...(svit ?? [0, 0, 0])) },
      rel: { value: reliefu }, px: { value: 1.5 / n },
      osa: { value: prsten ?? new T.Vector3() }, stred: { value: stred }, R: { value: polomer },
    },
    vertexShader: VS,
    fragmentShader: `varying vec3 N,W,M;uniform sampler2D t;uniform vec3 L,zavoj,svit,osa,stred;uniform float rel,px,R;${VRCHLIK}
void main(){vec2 u=naBod(normalize(M));vec4 s=texture2D(t,u);vec3 b=s.rgb*s.rgb,n=normalize(N),V=normalize(cameraPosition-W);
if(rel>0.){float x=texture2D(t,u+vec2(px,0.)).a-s.a,y=texture2D(t,u+vec2(0.,px)).a-s.a;n=normalize(n-(x*E1+y*E2)*rel);}
float d=dot(n,L),D=dot(normalize(N),L),den=smoothstep(-.02,.6,d)*smoothstep(-.12,.12,D);
// stín prstence na oblacích
if(dot(osa,osa)>.5){vec3 q=(W-stred)/R;float k=-dot(q,osa)/dot(L,osa);if(k>0.){float r=length(q+L*k);den*=1.-.55*smoothstep(1.35,1.42,r)*smoothstep(2.3,2.2,r);}}
float f=pow(1.-max(dot(normalize(N),V),0.),2.6);
gl_FragColor=vec4(b*den*.5+svit*s.a*(svit.r>2.?1.:1.-smoothstep(-.1,.45,D))+zavoj*f*(den*.75+.02),1.);}`,
  }))
  telo.renderOrder = -1
  skupina.add(telo)
  if (p.vzduch) {
    const vzduch = new T.Mesh(new T.SphereGeometry(polomer * (obzor ? 1.033 : 1.05), obzor ? 128 : 64, obzor ? 80 : 40), new T.ShaderMaterial({
      side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { L, zavoj }, vertexShader: VS,
      fragmentShader: `varying vec3 N,W;uniform vec3 L,zavoj;void main(){vec3 V=normalize(cameraPosition-W);
float f=pow(clamp(dot(-N,V)*3.,0.,1.),2.2);gl_FragColor=vec4(zavoj*f*smoothstep(-.25,.5,dot(N,L))*.75,1.);}`,
    }))
    vzduch.renderOrder = -1
    skupina.add(vzduch)
  }
  if (prsten) {
    const m = new T.Mesh(new T.RingGeometry(1.36, 2.3, 128, 1), new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { barva: { value: new T.Color(p.prstenec) }, L, stred: { value: stred }, R: { value: polomer } },
      vertexShader: 'varying vec3 P,W;void main(){P=position;W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}',
      fragmentShader: `varying vec3 P,W;uniform vec3 barva,L,stred;uniform float R;${SUM}void main(){float r=length(P.xy);
float a=smoothstep(1.36,1.44,r)*smoothstep(2.3,2.2,r)*(.35+.65*n(vec3(r*21.,1.,3.)))*(.55+.45*n(vec3(r*90.,5.,2.)));a*=1.-.85*smoothstep(.035,.015,abs(r-1.86));
// stín planety přes prstenec
vec3 q=(W-stred)/R;float k=dot(q,L);float st=k<0.?smoothstep(.96,1.04,length(q-L*k)):1.;
gl_FragColor=vec4(barva*(.12+.5*st),a*.8);}`,
    }))
    m.scale.setScalar(polomer)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), prsten)
    m.renderOrder = -1
    skupina.add(m)
  }
  skupina.position.copy(stred)
  return {
    skupina, stred, polomer, L, zeSlunce, hotovo: povrch.hotovo,
    zrus: () => {
      skupina.removeFromParent()
      skupina.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose() } })
      povrch.zrus()
    },
  }
}

/** barva mise bývá skoro černá (podklad mapy); v mlhovině z ní zbude jen odstín */
function barvaMlhy(b: string): T.Color {
  const c = new T.Color(b)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return hsl.l < 0.18 ? c.setHSL(hsl.h, 0.45, 0.36) : c
}

export function postavProstredi(r: T.WebGLRenderer, scena: T.Scene, telefon: boolean): Prostredi {
  const obloha = new T.Group()
  scena.add(obloha)

  // mlhovina: jeden vzor pro všechna místa, liší se barvy, hustota a natočení
  const mlha = upec(r, 1024, 512, `void main(){vec3 d=smer(U);float a=fb(d*2.2+fb(d*3.)*1.2);
float pas=exp(-pow((d.y*.9+d.x*.25+(fb(d*2.)-.5)*.5)*2.4,2.));
float s=smoothstep(.35,.85,a)*pas;gl_FragColor=vec4(s,smoothstep(.45,.8,fb(d*5.+3.))*pas,fb(d*9.)*pas,smoothstep(.4,.75,fb(d*1.7+8.)));}`)
  const barva = { value: new T.Color() }
  const barva2 = { value: new T.Color() }
  const hustota = { value: 0.6 }
  const kopule = new T.Mesh(new T.SphereGeometry(3000, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { t: { value: mlha.cil.texture }, barva, barva2, hustota },
    vertexShader: VS,
    fragmentShader: `varying vec2 U;uniform sampler2D t;uniform vec3 barva,barva2;uniform float hustota;void main(){vec4 s=texture2D(t,U);
vec3 c=mix(barva,barva2,s.a);gl_FragColor=vec4(vec3(.0035,.005,.009)+barva*.012*hustota+c*(s.r*.13+s.g*s.r*.17)*hustota+(c*.5+vec3(.28,.2,.14))*s.g*s.b*.05,1.);}`,
  }))
  kopule.renderOrder = -4
  obloha.add(kopule)

  // hvězdy: většina slabých, pár jasných
  const q = nahoda(5)
  const pol: number[] = []
  const bar: number[] = []
  for (let i = 0; i < (telefon ? 1600 : 3600); i++) {
    const a = q() * Math.PI * 2
    const u = q() * 2 - 1
    const c = Math.sqrt(1 - u * u)
    pol.push(c * Math.cos(a) * 2600, u * 2600, c * Math.sin(a) * 2600)
    const j = 0.12 + q() ** 6 * 2.2
    const teplo = q()
    bar.push(j * (0.8 + teplo * 0.3), j * 0.92, j * (1.15 - teplo * 0.35))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pol, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(bar, 3))
  const hvezdy = new T.Points(g, new T.PointsMaterial({
    size: 1.7, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false,
  }))
  hvezdy.renderOrder = -3
  obloha.add(hvezdy)

  // slunce soustavy: malý kotouč a měkká záře, které záblesk přes loď nepřetáhnou
  const barvaSlunce = { value: new T.Color() }
  const slunce = new T.Mesh(new T.PlaneGeometry(1240, 1240), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { barva: barvaSlunce },
    vertexShader: 'varying vec2 P;void main(){P=position.xy/620.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 P;uniform vec3 barva;void main(){float r=length(P);if(r>1.)discard;float k=1.-r;
float z=.16*pow(k,3.)+.5*exp(-r*17.)+.05*exp(-abs(P.y)*70.)*k*k;float d=smoothstep(.05,.043,r);gl_FragColor=vec4(barva*z+mix(barva,vec3(1.),.7)*d*3.2,1.);}`,
  }))
  slunce.renderOrder = -2
  obloha.add(slunce)

  let telesa: Teleso[] = []
  let strana = 1

  const zrcadli = (s: number): void => {
    strana = s
    obloha.scale.z = s
    for (const t of telesa) {
      t.L.value.copy(t.zeSlunce)
      t.L.value.z *= s
    }
  }

  return {
    obloha, zrcadli,
    nastav: m => {
      for (const t of telesa) t.zrus()
      const s = smerV(m.hvezda.smer)
      s.z = Math.max(s.z, -0.1)
      telesa = [m.planeta, m.mesic].flatMap(p => (p ? [postavPlanetu(r, p, s, telefon)] : []))
      for (const t of telesa) obloha.add(t.skupina)
      zrcadli(strana)
      barva.value.copy(barvaMlhy(m.mlha[0]))
      barva2.value.copy(barvaMlhy(m.mlha[1]))
      hustota.value = m.mlha[2]
      kopule.rotation.set(0, m.hvezda.smer[0] * RAD * 2 + m.mlha[2] * 5, 0)
      hvezdy.rotation.y = m.hvezda.smer[0]
      slunce.visible = m.hvezda.videt === true
      barvaSlunce.value.set(m.hvezda.barva)
      slunce.position.copy(smerV(m.hvezda.smer)).multiplyScalar(2500)
      slunce.lookAt(0, 0, 0)
      odrazy(r, scena, m.hvezda.barva, m.odraz ?? m.planeta?.vzduch ?? m.mlha[0])
      return Promise.all([mlha.hotovo, ...telesa.map(t => t.hotovo)]).then(() => undefined)
    },
    naPlanete: s => {
      const t = telesa[0]
      if (!t) return null
      const d = smerV(s)
      const b = d.dot(t.stred)
      const D = b * b - t.stred.lengthSq() + t.polomer ** 2
      if (D < 0) return null
      const p = d.multiplyScalar(b - Math.sqrt(D))
      return { n: p.clone().sub(t.stred).normalize(), p }
    },
    bezPlanet: ano => { for (const t of telesa) t.skupina.visible = !ano },
  }
}
