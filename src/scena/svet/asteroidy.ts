/** Pole asteroidů: kryt pro svazy. Všechny kameny všech polí jsou v několika instancovaných sítích. */
import * as T from 'three'
import type { Pole } from '../../jadro/typy'
import { sum } from '../lode/formace'
import type { Modely } from '../lode/modely'
import { GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_STIN, GLSL_SVETLO, SVETEL, type Sdilene } from '../sdilene'
import type { Stiny } from './stiny'

const POSAD = 'vec3 posad(out vec4 q){ q=osa(normalize(iB.xyz),uCas*iB.w+iA.w*7.); return iA.xyz+otoc(q,position)*iA.w; }'

function nahradni(k: number): T.BufferGeometry {
  const g = new T.IcosahedronGeometry(0.5, 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2
    const n = 0.78 + 0.16 * Math.sin(x * 2.3 + k * 3 + y * 1.7) + 0.12 * Math.sin(z * 3.9 - x * 2.1 + k) + 0.06 * Math.sin(y * 9.1 + z * 7.3)
    p.setXYZ(i, p.getX(i) * n * (1 + 0.2 * Math.sin(k)), p.getY(i) * n * 0.8, p.getZ(i) * n)
  }
  g.computeVertexNormals()
  return g
}

export class Asteroidy {
  readonly skupina = new T.Group()
  private mat!: T.ShaderMaterial; private matStin: T.ShaderMaterial
  private poradi = 0; private stinove: T.Mesh[] = []
  private kamen: { value: T.Texture | null } = { value: null }; private kamenN: { value: T.Texture | null } = { value: null }
  constructor(private sd: Sdilene, private sumTex: T.Texture, private modely: Modely, private stiny: Stiny, kvalita: number) {
    this.matStin = new T.ShaderMaterial({ colorWrite: false, uniforms: { uCas: sd.uCas }, vertexShader: `attribute vec4 iA,iB; uniform float uCas; ${GLSL_KVAT} ${POSAD} void main(){ vec4 q; gl_Position=projectionMatrix*viewMatrix*vec4(posad(q),1.); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' })
    this.nastavKvalitu(kvalita)
  }
  /** Dlaždice kamene (barva a normála); bez nich se kreslí ze šumu. */
  textury(barva: T.Texture, normala: T.Texture) { this.kamen.value = barva; this.kamenN.value = normala; this.nastavKvalitu(this.q) }
  private q = 2
  nastavKvalitu(q: number) {
    this.q = q; this.mat?.dispose()
    const defines: Record<string, number> = { SVETEL: SVETEL[q] }
    if (this.kamen.value && q > 0) defines.KAMEN = 1
    this.mat = new T.ShaderMaterial({
      defines, uniforms: { ...this.sd, uSum: { value: this.sumTex }, uKamen: this.kamen, uKamenN: this.kamenN },
      vertexShader: /* glsl */ `attribute vec4 iA,iB; uniform float uCas; varying vec3 vN,vW,vBl,vL,vNl; varying float vT; flat varying vec4 vQ; ${GLSL_KVAT}${GLSL_BOD}${POSAD}
void main(){ vec4 q; vec3 p=posad(q); vN=otoc(q,normal); vNl=normal; vQ=q; vW=p; vL=position; vT=iA.w; vBl=bodova(p,normalize(vN)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum,uKamen,uKamenN; varying vec3 vN,vW,vBl,vL,vNl; varying float vT; flat varying vec4 vQ; ${GLSL_KVAT}${GLSL_SVETLO}${GLSL_STIN}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW); vec3 b; float dut=1.;
  #ifdef KAMEN
  vec3 n=normalize(vNl), v=pow(abs(n),vec3(4.)); v/=v.x+v.y+v.z; vec3 p=vL*max(1.,vT*.07)+vT;
  b=texture2D(uKamen,p.zy).rgb*v.x+texture2D(uKamen,p.xz).rgb*v.y+texture2D(uKamen,p.xy).rgb*v.z; b*=.75;
  vec2 na=texture2D(uKamenN,p.zy).rg*2.-1., nb=texture2D(uKamenN,p.xz).rg*2.-1., nc=texture2D(uKamenN,p.xy).rg*2.-1.;
  N=normalize(otoc(vQ,normalize(n+(vec3(0.,na.y,na.x)*v.x+vec3(nb.x,0.,nb.y)*v.y+vec3(nc.xy,0.)*v.z)*1.1)));
  #else
  float n=texture2D(uSum,vL.xy*1.3+vT).r*.5+texture2D(uSum,vL.zy*1.7+vT).g*.5; b=mix(vec3(.045,.041,.038),vec3(.17,.15,.13),smoothstep(.3,.7,n)); dut=.55+.7*n;
  #endif
  float nl=dot(N,uSlunce); float st=nl>0.?stin(vW,N):0.;
  vec3 c=b*(uSlunceBarva*max(nl,0.)*st*dut+okoli(N)*dut+vBl); c+=uSlunceBarva*st*b*pow(1.-max(dot(N,V),0.),4.)*max(dot(-V,uSlunce),0.)*.8;
  gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
    })
    for (const o of this.skupina.children) (o as T.Mesh).material = this.mat
  }
  async nastav(pole: Pole[], kvalita: number) {
    const muj = ++this.poradi
    const geo = await Promise.all([0, 1, 2].map(async (k) => { const g = (await this.modely.lod('asteroid-' + k, 0)) ?? nahradni(k); return [g, (await this.modely.lod('asteroid-' + k, 1)) ?? g] }))
    if (muj !== this.poradi) return
    for (const o of this.skupina.children) (o as T.Mesh).geometry.dispose(); this.skupina.clear(); for (const o of this.stinove) { o.geometry.dispose(); o.removeFromParent() } this.stinove = []
    if (!pole.length) return
    const na = [66, 150, 260][kvalita]
    geo.forEach((dva, k) => {
      const A: number[][] = [[], []], B: number[][] = [[], []]
      pole.forEach((p, pi) => {
        for (let i = 0; i < Math.ceil(na / 3); i++) {
          const s = i * 3 + k + pi * 991, u = sum(s, 1) * 6.283, y = sum(s, 2) * 2 - 1, q = Math.sqrt(1 - y * y), r = p.polomer * Math.pow(sum(s, 3), 0.5) * 1.05
          const vel = 2.6 + Math.pow(sum(s, 4), 3.6) * p.polomer * 0.36 + sum(s, 5) * 4
          const maly = kvalita < 2 || vel < 7 ? 1 : 0; A[maly].push(p.poloha[0] + Math.cos(u) * q * r, p.poloha[1] + y * r * 0.62, p.poloha[2] + Math.sin(u) * q * r, vel)
          const a = sum(s, 6) * 6.283; B[maly].push(Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, (sum(s, 7) - 0.5) * 0.5 / Math.sqrt(vel))
        }
      })
      const sit = (g: T.BufferGeometry, a: Float32Array, b: Float32Array, mat: T.Material) => {
        const ig = new T.InstancedBufferGeometry(); ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal); ig.setIndex(g.index)
        ig.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); ig.setAttribute('iB', new T.InstancedBufferAttribute(b, 4)); ig.instanceCount = a.length / 4
        const o = new T.Mesh(ig, mat); o.frustumCulled = false; return o
      }
      for (const u of [0, 1]) if (A[u].length) this.skupina.add(sit(dva[u], new Float32Array(A[u]), new Float32Array(B[u]), this.mat))
      const st = sit(dva[1], new Float32Array(A.flat()), new Float32Array(B.flat()), this.matStin); this.stiny.scena.add(st); this.stinove.push(st)
    })
  }
  znicit() { this.poradi++; this.skupina.traverse((o) => (o as T.Mesh).geometry?.dispose()); this.mat.dispose(); this.matStin.dispose() }
}
