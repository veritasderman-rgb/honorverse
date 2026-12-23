/**
 * Bojová kamera — hvězdy, mlhovina a planeta. Šum se upeče jednou do textur,
 * snímek pak stojí jen pár čtení z textury (telefon by šest oktáv nestihl).
 */
import * as T from 'three'
import { nahoda } from './materialy'

const SUM = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}
vec3 smer(vec2 u){float f=(u.x-.5)*6.28318,q=(u.y-.5)*3.14159;return vec3(cos(q)*cos(f),sin(q),-cos(q)*sin(f));}`

/** planeta stojí vůči kameře pořád stejně; její střed vůči kameře */
const PLANETA = new T.Vector3(60, -1010, -900)
// vidět je jen vrchlík přivrácený ke kameře: textura kryje jen jeho průmět, a je proto ostrá
const K = PLANETA.clone().negate().normalize()
const E1 = new T.Vector3(1, 0, 0).addScaledVector(K, -K.x).normalize()
const E2 = new T.Vector3().crossVectors(K, E1)
const glsl = (v: T.Vector3): string => `vec3(${v.toArray().map(x => x.toFixed(5)).join(',')})`
const VRCHLIK = `const vec3 K=${glsl(K)},E1=${glsl(E1)},E2=${glsl(E2)};const float VR=.8;
vec3 zBodu(vec2 u){vec2 p=(u-.5)*2.*VR;return normalize(p.x*E1+p.y*E2+sqrt(max(.02,1.-dot(p,p)))*K);}
vec2 naBod(vec3 d){return vec2(dot(d,E1),dot(d,E2))/VR*.5+.5;}`

/** vykreslí jednou celoplošný shader do textury */
function upec(r: T.WebGLRenderer, w: number, h: number, telo: string, uniforms: Record<string, T.IUniform> = {}): T.Texture {
  const cil = new T.WebGLRenderTarget(w, h, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false,
  })
  cil.texture.wrapS = T.RepeatWrapping
  cil.texture.anisotropy = 4
  const m = new T.ShaderMaterial({
    uniforms, depthTest: false,
    vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 U;${SUM}${VRCHLIK}${telo}`,
  })
  const s = new T.Scene()
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  q.frustumCulled = false
  s.add(q)
  const pred = r.getRenderTarget()
  r.setRenderTarget(cil)
  r.render(s, new T.Camera())
  r.setRenderTarget(pred)
  m.dispose()
  q.geometry.dispose()
  return cil.texture
}

/** odrazy v kovu: teplá hvězda, studená planeta zdola */
export function odrazy(r: T.WebGLRenderer, scena: T.Scene): void {
  const o = new T.Scene()
  o.background = new T.Color(0x0b131b)
  const svitidlo = (c: number, k: number, x: number, y: number, z: number, s: number): void => {
    const m = new T.Mesh(new T.SphereGeometry(s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }))
    m.position.set(x, y, z)
    o.add(m)
  }
  svitidlo(0xffe2bd, 7, 6, 8, 7, 2.2)
  svitidlo(0x3f7fc0, 2.4, 0, -12, -7, 7)
  svitidlo(0x9fc4e6, 3, -9, 4, 6, 1.6)
  const pm = new T.PMREMGenerator(r)
  scena.environment = pm.fromScene(o, 0.05).texture
  pm.dispose()
}

export interface Prostredi {
  /** vše, co se otáčí podle strany, ze které kamera točí */
  obloha: T.Group
  /** kamera točí z levé (−1), nebo pravé (1) strany osy — planeta je vždy v pozadí */
  zrcadli: (strana: number) => void
  /** nádech mlhoviny podle soustavy mise */
  nadech: (barva: string | undefined) => void
}

const VS = 'varying vec3 N,W,M;varying vec2 U;void main(){U=uv;M=normal;N=normalize(mat3(modelMatrix)*normal);W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}'

export function postavProstredi(r: T.WebGLRenderer, scena: T.Scene, telefon: boolean): Prostredi {
  const obloha = new T.Group()
  scena.add(obloha)
  const w = telefon ? 1024 : 2048

  // mlhovina
  const mlha = upec(r, 1024, 512, `void main(){vec3 d=smer(U);float a=fb(d*2.2+fb(d*3.)*1.2);
float pas=exp(-pow((d.y*.9+d.x*.25+(fb(d*2.)-.5)*.5)*2.4,2.));
float s=smoothstep(.35,.85,a)*pas;gl_FragColor=vec4(s,smoothstep(.45,.8,fb(d*5.+3.))*pas,fb(d*9.)*pas,1.);}`)
  const barva = { value: new T.Color(0x2b6a8a) }
  const kopule = new T.Mesh(new T.SphereGeometry(3000, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { t: { value: mlha }, barva },
    vertexShader: VS,
    fragmentShader: `varying vec2 U;uniform sampler2D t;uniform vec3 barva;void main(){vec3 s=texture2D(t,U).rgb;
gl_FragColor=vec4(vec3(.0035,.005,.009)+barva*(s.r*.06+s.g*s.r*.07)+vec3(.55,.38,.26)*s.g*s.b*.05,1.);}`,
  }))
  kopule.renderOrder = -3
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
    size: 1.7, sizeAttenuation: false, vertexColors: true, depthWrite: false,
  }))
  hvezdy.renderOrder = -2
  obloha.add(hvezdy)

  // planeta: pevnina + mraky + města v jedné textuře (R pevnina, G výška, B mraky, A města)
  const povrch = upec(r, w, w, `void main(){vec3 d=zBodu(U);float c=fb(d*2.6+4.);float mraky=smoothstep(.46,.74,fb(d*vec3(4.,7.,4.)+fb(d*6.)*1.8));
float pevnina=smoothstep(.49,.53,c);float shluk=smoothstep(.45,.75,fb(d*16.));
float mesta=pevnina*shluk*(smoothstep(.68,.86,n(d*520.))+.5*smoothstep(.7,.9,n(d*230.))*n(d*700.));
gl_FragColor=vec4(pevnina,fb(d*11.),mraky,mesta);}`)
  const L = { value: new T.Vector3(0.86, 0.42, 0.2).normalize() }
  const planeta = new T.Group()
  const telo = new T.Mesh(new T.SphereGeometry(900, 128, 80), new T.ShaderMaterial({
    uniforms: { t: { value: povrch }, L }, vertexShader: VS,
    fragmentShader: `varying vec3 N,W,M;uniform sampler2D t;uniform vec3 L;${VRCHLIK}void main(){vec4 s=texture2D(t,naBod(normalize(M)));
float d=dot(N,L),den=smoothstep(-.02,.6,d);vec3 V=normalize(cameraPosition-W);
vec3 c=mix(mix(vec3(.012,.05,.10),vec3(.02,.09,.15),s.g),mix(vec3(.07,.10,.055),vec3(.24,.19,.12),s.g),s.r);
float od=pow(max(dot(reflect(-L,N),V),0.),40.)*(1.-s.r)*(1.-s.b);
c=mix(c,vec3(.46,.51,.58),s.b*.78)+vec3(1.,.85,.6)*od*.5;
float f=pow(1.-max(dot(N,V),0.),2.6);
vec3 v=c*den*.4+vec3(1.,.5,.18)*s.a*(1.-s.b)*(1.-den)*1.2+vec3(.16,.42,.85)*f*(den*.8+.02);
gl_FragColor=vec4(v,1.);}`,
  }))
  const vzduch = new T.Mesh(new T.SphereGeometry(930, 128, 80), new T.ShaderMaterial({
    side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { L }, vertexShader: VS,
    fragmentShader: `varying vec3 N,W;uniform vec3 L;void main(){vec3 V=normalize(cameraPosition-W);
float f=pow(clamp(dot(-N,V)*3.,0.,1.),2.2);gl_FragColor=vec4(vec3(.2,.5,1.)*f*smoothstep(-.2,.5,dot(N,L))*.75,1.);}`,
  }))
  telo.renderOrder = vzduch.renderOrder = -1
  planeta.add(telo, vzduch)
  planeta.position.copy(PLANETA)
  obloha.add(planeta)

  odrazy(r, scena)

  return {
    obloha,
    zrcadli: s => {
      obloha.scale.z = s
      L.value.z = Math.abs(L.value.z) * s
    },
    nadech: b => {
      const c = new T.Color(b ?? '#123040')
      const hsl = { h: 0, s: 0, l: 0 }
      c.getHSL(hsl)
      // barva mise je skoro černá; vezmeme z ní jen odstín
      barva.value.setHSL(hsl.h, 0.45, 0.4)
    },
  }
}
