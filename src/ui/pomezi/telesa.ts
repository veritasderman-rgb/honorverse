/** Nebeská tělesa a obloha společná 3D sektoru a bojišti Dobývání Pomezí. */
import * as T from 'three'
import type { Soustava } from '../../pomezi/typy'
import { hash } from './geometrie'

export const HVEZDY = ['#ffd9a0', '#ffb070', '#bcd4ff', '#fff1d6', '#ff9a78', '#dfe8ff']

export const barvaHvezdy = (seed: number, id: number): string => HVEZDY[Math.floor(hash(`${seed}h${id}`) * HVEZDY.length)]
export const barvaPlanety = (x: Pick<Soustava, 'zivot' | 'plyn'>): { barva: string; plyn: boolean } => {
  const plyn = x.zivot === 0 && x.plyn === 3
  return { plyn, barva: plyn ? '#b98a55' : ['#7d7468', '#8f5f43', '#4b7a78', '#2f6f9f'][x.zivot] }
}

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

export function zareTextura(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, a] of [[0, 1], [0.12, 0.75], [0.3, 0.22], [0.6, 0.05], [1, 0]]) r.addColorStop(k, `rgba(255,255,255,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}

export const hmotaHvezdy = (barva: string, h: number): T.ShaderMaterial => new T.ShaderMaterial({
        uniforms: { b: { value: new T.Color(barva) }, o: { value: h * 50 } },
        vertexShader: 'varying float k;varying vec3 P;void main(){P=position;vec4 v=modelViewMatrix*vec4(position,1.);k=abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));gl_Position=projectionMatrix*v;}',
        fragmentShader: `varying float k;varying vec3 P;uniform vec3 b;uniform float o;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float z=n(P*9.+o)*.6+n(P*23.+o)*.4;vec3 c=mix(b*b*.75,b*1.05,pow(k,.55))*(.72+.5*z);gl_FragColor=vec4(c,1.);}`,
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

/** mlhoviny a hvězdy; skupina jde s kamerou */
export function postavOblohu(telefon: boolean, zahodit: { dispose(): void }[]): T.Group {
  const nebe = new T.Group()
  const g = new T.SphereGeometry(4500, 32, 20)
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 D;void main(){D=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 D;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
void main(){vec3 p=D*2.2+7.;float a=f(p+f(p*1.7)*1.1),b=f(p*2.3+4.);
vec3 c=vec3(.006,.010,.018)+vec3(.022,.060,.075)*smoothstep(.42,.8,a)+vec3(.12,.055,.03)*smoothstep(.55,.85,a*b*2.);gl_FragColor=vec4(c,1.);}`,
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
  nebe.add(new T.Mesh(g, m), body)
  nebe.traverse(o => { o.frustumCulled = false; o.renderOrder = -1 })
  zahodit.push(g, m, hg, hm)
  return nebe
}
