/** Prach a mlha: řídké chuchvalce, které prosvítí slunce (dopředný rozptyl) a rozsvítí je výbuchy. */
import * as T from 'three'
import type { Pole } from '../../jadro/typy'
import { sum } from '../lode/formace'
import { GLSL_BOD, GLSL_KONEC, GLSL_TLAK, SVETEL, type Sdilene } from '../sdilene'

export class Opar {
  readonly sit: T.Mesh
  /** je co kreslit (v kvalitě 2 ho nahrazuje objem.ts) */
  jsou = false
  private mat!: T.ShaderMaterial
  constructor(private sd: Sdilene, private sumTex: T.Texture, kvalita: number) {
    this.sit = new T.Mesh(new T.BufferGeometry()); this.sit.frustumCulled = false; this.sit.renderOrder = 3; this.sit.visible = false
    this.nastavKvalitu(kvalita)
  }
  nastavKvalitu(q: number) {
    this.mat?.dispose()
    this.sit.material = this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      defines: { SVETEL: SVETEL[q] }, uniforms: { ...this.sd, uSum: { value: this.sumTex } },
      vertexShader: /* glsl */ `attribute vec4 iA,iB; uniform float uCas; uniform vec3 uSlunce,uStanice; uniform vec4 uStinP; varying vec2 vU; varying vec3 vL; varying vec4 vI; ${GLSL_BOD}${GLSL_TLAK}
void main(){
  vU=position.xy; vec3 st=iA.xyz; st+=tlak(st,uCas,0.); vec4 v=viewMatrix*vec4(st,1.); float a=iB.y*6.28+uCas*.01*(iB.y-.5); vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
  v.xy+=q*iA.w; vec3 w=(inverse(viewMatrix)*v).xyz;
  vec3 V=normalize(w-cameraPosition); float m=dot(V,uSlunce), g=.72; float faze=.10+.9*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.16;
  float stin=1.; if(uStinP.w>0.){ vec3 d=uStanice-w; float b=dot(d,uSlunce); if(b>0.) stin=smoothstep(.5,1.3,sqrt(max(0.,dot(d,d)-b*b))/uStinP.w); }
  // blízko kamery se rozplyne, ať není vidět plochá deska
  vI=vec4(faze*stin, iB.x*smoothstep(iA.w*.25,iA.w*1.5,-v.z), iB.y, 0.); vL=bodovaMlha(w); gl_Position=projectionMatrix*v;
}`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum; uniform vec3 uSlunceBarva,uNebe,uPlanBarva; uniform float uCas; varying vec2 vU; varying vec3 vL; varying vec4 vI;
void main(){ float r=dot(vU,vU); if(r>1.) discard; vec2 u=vU*.30+vI.z*vec2(5.3,9.1); float n=texture2D(uSum,u+uCas*.0009).r*.65+texture2D(uSum,u*2.7-uCas*.0014).g*.35;
 float h=(1.-r)*(1.-r)*smoothstep(.34,.80,n)*vI.y; vec3 c=vec3(.62,.56,.50)*(uSlunceBarva*vI.x*.22+uNebe+uPlanBarva*.3+vL*.55); gl_FragColor=vec4(c*h,h*.30); ${GLSL_KONEC}}`,
    })
  }
  nastav(pole: Pole[], kvalita: number, bojiste: boolean) {
    const A: number[] = [], B: number[] = [], kus = [4, 9, 16][kvalita]
    pole.forEach((p, pi) => { for (let i = 0; i < kus; i++) {
      const s = i + pi * 77 + 5000, u = sum(s, 1) * 6.283, r = p.polomer * 0.75 * Math.sqrt(sum(s, 2))
      A.push(p.poloha[0] + Math.cos(u) * r, p.poloha[1] + (sum(s, 3) - 0.5) * p.polomer * 0.6, p.poloha[2] + Math.sin(u) * r, p.polomer * (0.40 + sum(s, 4) * 0.4)); B.push(0.17, sum(s, 5), 0, 0)
    } })
    // nad bojištěm sotva znatelný opar: dá paprskům slunce a výbuchům prostor
    if (bojiste) for (let i = 0; i < [0, 14, 34][kvalita]; i++) { const s = i + 9000, u = sum(s, 1) * 6.283, r = 780 * Math.sqrt(sum(s, 2)); A.push(Math.cos(u) * r, (sum(s, 3) - 0.5) * 560, Math.sin(u) * r, 130 + sum(s, 4) * 190); B.push(0.075, sum(s, 5), 0, 0) }
    const g = new T.InstancedBufferGeometry(), c = new T.PlaneGeometry(2, 2, 3, 3)
    g.setAttribute('position', c.attributes.position); g.setIndex(c.index)
    g.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4
    this.sit.geometry.dispose(); this.sit.geometry = g; this.sit.visible = this.jsou = A.length > 0
  }
  znicit() { this.sit.geometry.dispose(); this.mat.dispose() }
}
