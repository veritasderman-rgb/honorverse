/** Jemný prach kolem kamery: dává pohybu hloubku. U Saturnu jsou to kousky ledu z prstenců, jinde sotva pár zrnek. */
import * as T from 'three'
import type { Misto } from '../../jadro/typy'
import { GLSL_BOD, GLSL_KONEC, GLSL_TLAK, SVETEL, type Sdilene } from '../sdilene'
import { VRSTVA_LEDU } from './objem'

const NEJVIC = [260, 800, 5200], DIL: Record<Misto, number> = { saturn: 1, mars: 0.34, jupiter: 0.26, zeme: 0.2 }
/** v kvalitě 2 je zrnek víc jen u Saturnu, jinde by to byl sníh */
const dil = (m: Misto, q: number) => (q === 2 && m !== 'saturn' ? DIL[m] * 0.35 : DIL[m])
/** hrana krychle, ve které se zrnka opakují kolem kamery */
const HRANA = 420

export class Prach {
  readonly sit: T.Points
  private u = { uVel: { value: 1 }, uSila: { value: 1 }, uR: { value: 600 }, uVrst: { value: new T.Vector4(0, 1, 0, 0) } }
  constructor(sd: Sdilene, private kvalita: number) {
    const n = NEJVIC[2], p = new Float32Array(n * 3), a = new Float32Array(n * 2), g = new T.BufferGeometry()
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); a[i * 2] = Math.random() ** 5; a[i * 2 + 1] = Math.random() }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('iV', new T.BufferAttribute(a, 2))
    this.sit = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, defines: { SVETEL: SVETEL[0] }, uniforms: { ...sd, ...this.u },
      vertexShader: /* glsl */ `attribute vec2 iV; uniform float uCas,uVel,uSila,uR; uniform vec4 uVrst; uniform vec3 uSlunce,uSlunceBarva,uPlanBarva; varying vec3 vC; varying float vT; ${GLSL_BOD}${GLSL_TLAK}
void main(){
  float H=${HRANA}.; vec3 o=position*H+vec3(uCas*1.3,uCas*.25*(iV.y-.5),uCas*.8); vec3 w=mod(o-cameraPosition,H)-H*.5+cameraPosition; w+=tlak(w,uCas,0.);
  vec4 v=viewMatrix*vec4(w,1.); float d=-v.z, r=(.05+.30*iV.x)*uVel; gl_Position=projectionMatrix*v; float px=r*uR/max(d,1.); gl_PointSize=clamp(px,1.,3.5);
  vec3 V=normalize(w-cameraPosition); float m=max(0.,dot(V,uSlunce)), faze=.10+.9*pow(m,8.)+.12*pow(max(0.,-dot(V,uSlunce)),4.);
  float tr=.55+.45*sin(uCas*(1.+iV.y*3.)+iV.y*80.);   // vločky se při otáčení zalesknou
  vT=iV.y; vC=(uSlunceBarva*faze*.42*tr+uPlanBarva*.4+bodovaMlha(w)*.25)*min(1.,px*px)*smoothstep(H*.5,H*.28,length(w-cameraPosition))*smoothstep(2.,16.,d)*uSila;
  // u Saturnu je led hlavně ve vrstvě (objem.ts), nad ní a pod ní sotva zrnko
  if(uVrst.w>0.){ float h=dot(w,uVrst.xyz)+uVrst.w; vC*=.10+1.5*exp(-h*h/1100.); }
}`,
      fragmentShader: `varying vec3 vC; varying float vT; void main(){ vec2 q=gl_PointCoord*2.-1.; q*=1.+.35*sin(atan(q.y,q.x)*3.+vT*20.); float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*(1.-r)*.8,1.); ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 4
  }
  /** rovina = kolmice k prstencům Saturnu */
  nastav(m: Misto, rovina?: T.Vector3) { if (rovina) this.u.uVrst.value.set(rovina.x, rovina.y, rovina.z, m === 'saturn' && this.kvalita === 2 ? VRSTVA_LEDU : 0); this.sit.geometry.setDrawRange(0, Math.round(NEJVIC[this.kvalita] * dil(m, this.kvalita))); this.u.uVel.value = m === 'saturn' ? 1.5 : 0.8; this.u.uSila.value = m === 'saturn' ? 1 : 0.6 }
  nastavKvalitu(q: number, m: Misto) { this.kvalita = q; this.nastav(m) }
  /** vyska = výška obrazu v pixelech */
  snimek(kam: T.PerspectiveCamera, vyska: number, videt: boolean) { this.sit.visible = videt; this.u.uR.value = vyska / (2 * Math.tan((kam.fov * Math.PI) / 360)) }
  znicit() { this.sit.geometry.dispose(); (this.sit.material as T.Material).dispose() }
}
