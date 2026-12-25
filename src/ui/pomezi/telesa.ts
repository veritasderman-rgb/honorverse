/** Nebeská tělesa a obloha společná 3D sektoru a bojišti Dobývání Pomezí. */
import * as T from 'three'
import { prelozNaPozadi, SUM_GLSL, sumTextura } from '../bojkamera/sum'
import { hash } from './geometrie'

export { barvaHvezdy, barvaPlanety } from './telesaBarvy'

export function planetaTextura(barva: string, seed: number, plyn: boolean): T.CanvasTexture {
  const W = 256, H = 128, c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!, o = g.createImageData(W, H), z = new T.Color(barva)
  const n3 = (x: number, y: number, k: number): number => hash(`${Math.floor(x)}|${Math.floor(y)}|${k}|${seed}`)
  const mek = (x: number, y: number, per: number, k: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = (i: number, j: number): number => n3((xi + i) % per, yi + j, k)
    return (a(0, 0) * (1 - sx) + a(1, 0) * sx) * (1 - sy) + (a(0, 1) * (1 - sx) + a(1, 1) * sx) * sy
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0, a = 0.5, f = plyn ? 2 : 6
    for (let k = 0; k < 5; k++) { v += a * mek(x / W * f, y / H * f * (plyn ? 6 : 0.6), f, k); f *= 2; a *= 0.5 }
    const led = !plyn && Math.abs(y / H - 0.5) > 0.42 + v * 0.06
    const m = led ? 1.7 : plyn ? 0.6 + v * 0.9 : v > 0.5 ? 0.75 + (v - 0.5) * 2.2 : 0.35 + v * 0.35
    const i = (y * W + x) * 4
    o.data[i] = Math.min(255, 255 * (led ? 0.55 : z.r ** 0.45) * m); o.data[i + 1] = Math.min(255, 255 * (led ? 0.58 : z.g ** 0.45) * m)
    o.data[i + 2] = Math.min(255, 255 * (led ? 0.62 : z.b ** 0.45) * m); o.data[i + 3] = 255
  }
  g.putImageData(o, 0, 0)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = T.RepeatWrapping
  return t
}

/** záře hvězdy; plovoucí čárka, v osmi bitech by přes půl obrazovky dělala kruhy */
export function zareTextura(): T.DataTexture {
  const N = 128, d = new Uint16Array(N * N * 4), jedna = T.DataUtils.toHalfFloat(1)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.min(1, Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2)), a = (1 - r) ** 2 * (0.9 * Math.exp(-r * 7) + 0.1 * Math.exp(-r * 2))
    d.set([jedna, jedna, jedna, T.DataUtils.toHalfFloat(a)], (y * N + x) * 4)
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat, T.HalfFloatType)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

export const hmotaHvezdy = (barva: string, h: number): T.ShaderMaterial => new T.ShaderMaterial({
        uniforms: { b: { value: new T.Color(barva) }, o: { value: h * 50 } },
        vertexShader: 'varying float k;varying vec3 P;void main(){P=position;vec4 v=modelViewMatrix*vec4(position,1.);k=abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));gl_Position=projectionMatrix*v;}',
        fragmentShader: `varying float k;varying vec3 P;uniform vec3 b;uniform float o;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float z=n(P*9.+o)*.6+n(P*23.+o)*.4;vec3 c=mix(b*b*.75,b*1.05,pow(clamp(k,0.,1.),.55))*(.72+.5*z);gl_FragColor=vec4(c,1.);}`,
      })

export const hmotaAtmosfery = (zivot: number): T.ShaderMaterial => new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { b: { value: new T.Color(zivot > 1 ? 0x5fb0ff : 0xd8a070) } },
          vertexShader: 'varying float k;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);k=1.-abs(dot(n,normalize(v.xyz)));gl_Position=projectionMatrix*v;}',
          fragmentShader: 'varying float k;uniform vec3 b;void main(){gl_FragColor=vec4(b*(smoothstep(.45,.85,k)*(1.-smoothstep(.85,1.,k)))*.55,1.);}',
        })

/** potlučený balvan */
export function balvan(): T.BufferGeometry {
  const ga = new T.IcosahedronGeometry(1, 1), v = ga.getAttribute('position')
  for (let i = 0; i < v.count; i++) { const k = 0.75 + hash(`${v.getX(i).toFixed(2)}${v.getY(i).toFixed(2)}${v.getZ(i).toFixed(2)}`) * 0.5; v.setXYZ(i, v.getX(i) * k, v.getY(i) * k, v.getZ(i) * k) }
  ga.computeVertexNormals()
  return ga
}

/** barvy malované oblohy: hloubka, hlavní závoj, protibarva */
const PALETY = [[0x050a18, 0x0f5a6e, 0xc4602c], [0x0a0618, 0x51308a, 0xc8537a], [0x0c0806, 0x8a5a22, 0x2a6a80], [0x040d0c, 0x146a52, 0xb8933a], [0x0f0508, 0x7e2030, 0x3a4c9a], [0x04081a, 0x1c3a86, 0x3f6fb8]] as const

/** mlhoviny a hvězdy; skupina jde s kamerou. `seed` = malovaná obloha soustavy, bez něj střídmá obloha sektoru */
export function postavOblohu(telefon: boolean, zahodit: { dispose(): void }[], seed?: number, jas = 1): T.Group {
  const pal = PALETY[Math.floor(hash(`${seed}obloha`) * PALETY.length)], maluj = seed !== undefined
  const nebe = new T.Group()
  const g = new T.SphereGeometry(4500, 32, 20)
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: !maluj, uniforms: { x: { value: new T.Color(pal[0]) }, y: { value: new T.Color(pal[1]) }, z: { value: new T.Color(pal[2]) }, o: { value: hash(`${seed}o`) * 40 }, jas: { value: jas }, sumT: { value: sumTextura() } },
    vertexShader: maluj ? 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}' : 'varying vec3 D;void main(){D=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${maluj ? `varying vec2 U;${SUM_GLSL}
#define n n3` : 'varying vec3 D;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}'}
uniform vec3 x,y,z;uniform float o,jas;
${maluj ? '' : `float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}`}
float f(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
${maluj ? `void main(){float fi=(U.x-.5)*6.28318,te=(U.y-.5)*3.14159;vec3 D=vec3(cos(te)*cos(fi),sin(te),cos(te)*sin(fi));vec3 p=D*1.15+o;vec3 w=vec3(f(p+3.),f(p*1.1+17.),f(p*.9+29.));float a=f(p*1.3+w*2.1),b=f(p*1.9+w.zxy*2.6+11.),j=f(p*5.5+w*3.);
float pas=exp(-pow(dot(D,normalize(vec3(.35,.85,-.3)))*2.1+(w.x-.5)*1.6,2.));
vec3 c=x*.7+y*(.10+1.05*smoothstep(.34,.78,a))*pas*.62+z*smoothstep(.5,.82,b)*pas*(.35+.9*j)*.75;c+=(y+z)*.5*pow(max(0.,a*b*2.6-.35),2.)*1.4*pas;c*=(.62+.5*j)*jas;gl_FragColor=vec4(c,1.);}` : `void main(){vec3 p=D*2.2+7.;float a=f(p+f(p*1.7)*1.1),b=f(p*2.3+4.);
vec3 c=vec3(.006,.010,.018)+vec3(.022,.060,.075)*smoothstep(.42,.8,a)+vec3(.12,.055,.03)*smoothstep(.55,.85,a*b*2.);gl_FragColor=vec4(c,1.);}`}`,
  })
  const n = telefon ? 1400 : 3600, p: number[] = [], b: number[] = []
  for (let i = 0; i < n; i++) {
    const a = hash(`a${i}`) * Math.PI * 2, w = hash(`w${i}`) * 2 - 1, q = Math.sqrt(1 - w * w), j = 0.25 + hash(`j${i}`) ** 5
    p.push(q * Math.cos(a) * 4200, w * 4200, q * Math.sin(a) * 4200)
    b.push(j, j * 0.95, j * (0.85 + hash(`t${i}`) * 0.3))
  }
  const hg = new T.BufferGeometry()
  hg.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  hg.setAttribute('color', new T.Float32BufferAttribute(b, 3))
  const hm = new T.PointsMaterial({ size: telefon ? 1.6 : 2, sizeAttenuation: false, vertexColors: true, depthWrite: false })
  const body = new T.Points(hg, hm)
  if (maluj) {
    // malovaná obloha se spočítá jednou do textury, za běhu se jen čte
    const cil = new T.WebGLRenderTarget(telefon ? 1024 : 2048, telefon ? 512 : 1024, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping })
    const mt = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { N: { value: cil.texture } }, vertexShader: 'varying vec3 D;void main(){D=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 D;uniform sampler2D N;void main(){vec3 d=normalize(D);gl_FragColor=vec4(textureLod(N,vec2(atan(d.z,d.x)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5),0.).rgb,1.);}',
    })
    const sc = new T.Scene(), kam = new T.Camera(), pl = new T.Mesh(new T.PlaneGeometry(2, 2), m)
    m.side = T.DoubleSide
    pl.frustumCulled = false
    sc.add(pl)
    nebe.userData.pec = async (r: T.WebGLRenderer): Promise<void> => {
      await prelozNaPozadi(r, sc, kam, cil)
      r.setRenderTarget(cil)
      r.render(sc, kam)
      r.setRenderTarget(null)
      pl.geometry.dispose()
      m.dispose()
    }
    zahodit.push(cil, mt)
    nebe.add(new T.Mesh(g, mt), body)
  } else nebe.add(new T.Mesh(g, m), body)
  nebe.traverse(o => { o.frustumCulled = false; o.renderOrder = -2 })
  // hvězdy až po obloze, ta by je přemalovala
  body.renderOrder = -1.5
  zahodit.push(g, m, hg, hm)
  return nebe
}
