/** Pole asteroidů: kryt pro svazy. Všechny kameny všech polí jsou v několika instancovaných sítích. */
import * as T from 'three'
import type { Pole } from '../../jadro/typy'
import { sum } from '../lode/formace'
import type { Modely } from '../lode/modely'
import { GLSL_BLESKY, GLSL_KONEC, GLSL_KVAT, GLSL_SVETLO, type Sdilene } from '../sdilene'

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
  private mat: T.ShaderMaterial; private prach: T.Mesh | null = null
  private poradi = 0
  constructor(private sd: Sdilene, private sumTex: T.Texture, private modely: Modely) {
    this.mat = new T.ShaderMaterial({
      uniforms: { ...sd, uSum: { value: sumTex } },
      vertexShader: /* glsl */ `attribute vec4 iA,iB; uniform float uCas; varying vec3 vN,vW,vBl,vL; varying float vT; ${GLSL_KVAT}${GLSL_BLESKY}
void main(){ vec4 q=osa(iB.xyz,uCas*iB.w+iA.w*7.); vec3 p=iA.xyz+otoc(q,position)*iA.w; vN=otoc(q,normal); vW=p; vL=position; vT=fract(iA.w*3.7); vBl=blesky(p,vN); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum; varying vec3 vN,vW,vBl,vL; varying float vT; ${GLSL_SVETLO}
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); float n=texture2D(uSum,vL.xy*1.3+vT).r*.5+texture2D(uSum,vL.zy*1.7+vT).g*.5;
 vec3 b=mix(vec3(.075,.068,.062),vec3(.20,.175,.15),smoothstep(.3,.7,n)); vec3 c=b*(svetlo(N)*(.6+.7*n)+vBl)+vec3(.10,.12,.15)*pow(1.-max(dot(N,V),0.),3.)*.5; gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
    })
  }
  async nastav(pole: Pole[], kvalita: number) {
    const muj = ++this.poradi
    const geo = await Promise.all([0, 1, 2].map(async (k) => (await this.modely.lod('asteroid-' + k, 0)) ?? nahradni(k)))
    if (muj !== this.poradi) return
    this.skupina.clear(); this.prach?.geometry.dispose(); this.prach = null
    if (!pole.length) return
    const na = [46, 90, 150][kvalita]
    geo.forEach((g, k) => {
      const n = pole.length * Math.ceil(na / 3), A = new Float32Array(n * 4), B = new Float32Array(n * 4)
      let m = 0
      pole.forEach((p, pi) => {
        for (let i = 0; i < Math.ceil(na / 3); i++, m++) {
          const s = i * 3 + k + pi * 991, u = sum(s, 1) * 6.283, y = sum(s, 2) * 2 - 1, q = Math.sqrt(1 - y * y), r = p.polomer * Math.pow(sum(s, 3), 0.5) * 1.05
          const vel = 2.2 + Math.pow(sum(s, 4), 5) * p.polomer * 0.30 + sum(s, 5) * 3
          A.set([p.poloha[0] + Math.cos(u) * q * r, p.poloha[1] + y * r * 0.62, p.poloha[2] + Math.sin(u) * q * r, vel], m * 4)
          const a = sum(s, 6) * 6.283; B.set([Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, (sum(s, 7) - 0.5) * 0.5 / Math.sqrt(vel)], m * 4)
        }
      })
      const ig = new T.InstancedBufferGeometry(); ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal); ig.setIndex(g.index)
      ig.setAttribute('iA', new T.InstancedBufferAttribute(A, 4)); ig.setAttribute('iB', new T.InstancedBufferAttribute(B, 4)); ig.instanceCount = n
      const o = new T.Mesh(ig, this.mat); o.frustumCulled = false; this.skupina.add(o)
    })
    // řídký prach, aby bylo pole vidět i z dálky
    const kus = [5, 8, 12][kvalita], D = new Float32Array(pole.length * kus * 4)
    pole.forEach((p, pi) => { for (let i = 0; i < kus; i++) { const s = i + pi * 77 + 5000, u = sum(s, 1) * 6.283, r = p.polomer * 0.65 * Math.sqrt(sum(s, 2)); D.set([p.poloha[0] + Math.cos(u) * r, p.poloha[1] + (sum(s, 3) - 0.5) * p.polomer * 0.5, p.poloha[2] + Math.sin(u) * r, p.polomer * (0.5 + sum(s, 4) * 0.45)], (pi * kus + i) * 4) } })
    const pg = new T.InstancedBufferGeometry(), c = new T.PlaneGeometry(2, 2); pg.setAttribute('position', c.attributes.position); pg.setIndex(c.index); pg.setAttribute('iA', new T.InstancedBufferAttribute(D, 4)); pg.instanceCount = pole.length * kus
    this.prach = new T.Mesh(pg, new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...this.sd, uSum: { value: this.sumTex } },
      vertexShader: 'attribute vec4 iA; varying vec2 vU; varying float vS,vB; void main(){ vU=position.xy; vS=iA.w; vec4 v=viewMatrix*vec4(iA.xyz,1.); vB=smoothstep(iA.w*.5,iA.w*1.6,-v.z); v.xy+=position.xy*iA.w; gl_Position=projectionMatrix*v; }',
      fragmentShader: `uniform sampler2D uSum; varying vec2 vU; varying float vS,vB; uniform vec3 uSlunceBarva; void main(){ float r=dot(vU,vU); if(r>1.)discard; float n=texture2D(uSum,vU*.4+vS).r; float a=(1.-r)*(1.-r)*smoothstep(.25,.8,n)*.16*vB; gl_FragColor=vec4(vec3(.13,.115,.10)*uSlunceBarva*.7,a); ${GLSL_KONEC}}`,
    }))
    this.prach.frustumCulled = false; this.prach.renderOrder = 3; this.skupina.add(this.prach)
  }
  znicit() { this.poradi++; this.skupina.traverse((o) => (o as T.Mesh).geometry?.dispose()); this.mat.dispose() }
}
