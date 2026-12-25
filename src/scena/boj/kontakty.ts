/**
 * Neurčený kontakt: místo lodí jen rozmazané odrazy radaru. Ukazují polohu a zhruba velikost, ne počet ani třídu.
 * Odrazy se obnovují po otočkách radaru (skočí a dohasnou) a po určení se sevřou k lodím, které se z nich zaostří.
 */
import * as T from 'three'
import type { Flotila, SvazScena } from '../lode/flotila'
import { sum } from '../lode/formace'
import { GLSL_KONEC, type Sdilene } from '../sdilene'

const NEJVIC = 420, KROK = 12
/** Odrazů a poloměr podle velikosti: malý, střední, velký. */
const DRUHY = [[7, 42], [13, 72], [22, 110]] as const
/** Hrubá velikost svazu, jak ji vidí radar. */
export const velikostKontaktu = (s: SvazScena) => { const v = s.n * s.delka; return v < 170 ? 0 : v < 330 ? 1 : 2 }

export class Kontakty {
  readonly sit: T.Mesh
  private data = new Float32Array(NEJVIC * KROK); private buf = new T.InstancedInterleavedBuffer(this.data, KROK, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer; private geo = new T.InstancedBufferGeometry()
  constructor(sd: Sdilene, sumT: T.Texture) {
    this.geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); this.geo.setIndex([0, 1, 2, 2, 1, 3])
    ;['iA', 'iB', 'iC'].forEach((k, i) => this.geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
    // iA místo + poloměr, iB síla, stáří odrazu 0..1, zaostření 0..1, semínko, iC natočení, protažení
    this.sit = new T.Mesh(this.geo, new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { uCas: sd.uCas, uPx: sd.uPx, uSum: { value: sumT } },
      vertexShader: `attribute vec4 iA,iB,iC; uniform float uPx; varying vec2 vU; varying vec4 vB; void main(){ vU=position.xy; vB=iB; vec4 v=viewMatrix*vec4(iA.xyz,1.); float w=max(iA.w,uPx*-v.z*4.); vec2 q=position.xy*vec2(1.,iC.y); q=mat2(cos(iC.x),sin(iC.x),-sin(iC.x),cos(iC.x))*q; v.xy+=q*w; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D uSum; uniform float uCas; varying vec2 vU; varying vec4 vB;
void main(){ float r=dot(vU,vU); if(r>1.) discard; float n=texture2D(uSum,vU*.23+vB.w*7.3).r, z=fract(sin(dot(floor(gl_FragCoord.xy/2.)+floor(uCas*14.),vec2(12.9898,78.233)))*43758.5453);
 float k=exp(-r*mix(3.,9.,vB.z))*(1.-r)*(.55+.9*smoothstep(.3,.75,n)), rad=.72+.28*step(.5,fract(gl_FragCoord.y*.25)); float cerstvy=exp(-vB.y*2.6);
 vec3 c=mix(vec3(.10,.30,.20),vec3(.85,.62,.22),cerstvy); gl_FragColor=vec4(c*k*rad*(.7+.45*z)*vB.x*(.035+.17*cerstvy+.5*vB.z*vB.z),1.); ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 6; this.sit.visible = false
  }
  snimek(fl: Flotila, cas: number) {
    let n = 0; const D = this.data
    for (const s of fl.svazy) {
      if (s.urcen >= 1 || s.vid <= 0 || !s.zivych) continue
      const [m, R] = DRUHY[velikostKontaktu(s)], z = s.urcen, e = z * z * (3 - 2 * z)
      for (let i = 0; i < m && n < NEJVIC; i++) {
        // každý odraz má vlastní otočku radaru; poloha platí z okamžiku, kdy na něj paprsek dopadl
        const f = cas / 1.7 + i / m, kolo = Math.floor(f), stari = f - kolo, a = sum(i, kolo * 7 + s.start) * 6.283, y = sum(i, kolo * 7 + 1 + s.start) * 2 - 1, q = Math.pow(sum(i, kolo * 7 + 2 + s.start), 0.6) * R * 0.75
        let x = s.poloha.x - s.rychlost.x * stari * 1.7 + Math.cos(a) * q, Y = s.poloha.y - s.rychlost.y * stari * 1.7 + y * q * 0.45, Z = s.poloha.z - s.rychlost.z * stari * 1.7 + Math.sin(a) * q
        if (e > 0) { const j = (s.start + ((i * s.n) / m | 0)) * 3; x += (fl.P[j] - x) * e; Y += (fl.P[j + 1] - Y) * e; Z += (fl.P[j + 2] - Z) * e }
        const k = n++ * KROK; D[k] = x; D[k + 1] = Y; D[k + 2] = Z; D[k + 3] = R * (0.30 + 0.26 * sum(i, 3)) * (1 - 0.8 * e); D[k + 4] = s.vid * (1 - Math.pow(z, 4)) * (1 + e * 1.5); D[k + 5] = stari * (1 - e); D[k + 6] = e; D[k + 7] = sum(i, kolo + 40); D[k + 8] = sum(i, kolo + 41) * 3.14; D[k + 9] = 0.45 + 0.4 * sum(i, 5)
      }
    }
    this.geo.instanceCount = n; this.sit.visible = n > 0; if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * KROK); this.buf.needsUpdate = true }
  }
  znicit() { this.geo.dispose(); (this.sit.material as T.Material).dispose() }
}
