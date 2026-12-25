/** Čáry se stálou šířkou na obrazovce, časové kruhy kolem flotily, plochy a kužel možných poloh. */
import * as T from 'three'
import { GLSL_KONEC } from '../sdilene'
import { M } from './smlouva'

export interface Cara { barva: T.Color; sirka: number; /** krytí na začátku a na konci */ kryt: [number, number]; /** délka čárky v jednotkách scény, 0 = plná */ carka?: number; /** jak rychle čárky běží */ tok?: number; uzavrit?: boolean }
/** Průhledná vrstva s předem vynásobeným krytím. */
const VRSTVA = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } as const
/** Všechny čáry jedné vrstvy v jednom volání. */
export class Stuhy {
  readonly sit: T.Mesh
  private g = new T.InstancedBufferGeometry(); private n = 0; private kap = 0; private pole: Float32Array[] = []
  readonly u = { uPlatno: { value: new T.Vector2(1, 1) }, uCas: { value: 0 }, uPx: { value: 1 } }
  constructor(poradi: number, hloubka = true) {
    this.g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.zvetsi(256)
    this.sit = new T.Mesh(this.g, new T.ShaderMaterial({
      ...VRSTVA, depthTest: hloubka, uniforms: this.u,
      vertexShader: `attribute vec4 iA,iB,iC,iD; uniform vec2 uPlatno; uniform float uPx; varying vec4 vC,vD; varying float vT;
void main(){ vec4 p=viewMatrix*vec4(iA.xyz,1.),q=viewMatrix*vec4(iB.xyz,1.); float n=-.6,k0=0.,k1=1.; if(p.z>n&&q.z>n){ gl_Position=vec4(2.,2.,2.,1.); return; }
 vec4 o=p; if(p.z>n){ k0=(n-p.z)/(q.z-p.z); p=mix(o,q,k0); } else if(q.z>n){ k1=(n-p.z)/(q.z-p.z); q=mix(o,q,k1); }
 vec4 P=projectionMatrix*p,Q=projectionMatrix*q; vec2 s=(Q.xy/Q.w-P.xy/P.w)*uPlatno; float l=max(length(s),1e-4); s/=l; float w=iC.w*uPx*.5+1.; vec4 r=position.x<.5?P:Q;
 r.xy+=(vec2(-s.y,s.x)*position.y*w+s*(position.x*2.-1.)*.5)*2./uPlatno*r.w; gl_Position=r; float k=mix(k0,k1,position.x); vC=vec4(iC.rgb,mix(iA.w,iB.w,k)); vD=vec4(position.y*w,iC.w*uPx*.5,mix(iD.x,iD.y,k),iD.z); vT=iD.w; }`,
      fragmentShader: `uniform float uCas; varying vec4 vC,vD; varying float vT;
void main(){ float a=vC.a*clamp(vD.y-abs(vD.x)+.5,0.,1.); if(vD.w>0.){ float x=vD.z/vD.w-uCas*vT,f=fract(x),e=min(.3,fwidth(vD.z/vD.w)); a*=smoothstep(0.,e+.001,f)*smoothstep(.56+e,.56,f); } if(a<.004) discard; gl_FragColor=vec4(vC.rgb,1.); ${GLSL_KONEC} gl_FragColor=vec4(gl_FragColor.rgb*a,a); }`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = poradi
  }
  private zvetsi(k: number) {
    this.kap = k; this.g.dispose()
    this.pole = [0, 1, 2, 3].map((i) => { const y = new Float32Array(k * 4); if (this.pole[i]) y.set(this.pole[i]); return y })
    ;['iA', 'iB', 'iC', 'iD'].forEach((j, i) => this.g.setAttribute(j, new T.InstancedBufferAttribute(this.pole[i], 4).setUsage(T.DynamicDrawUsage)))
  }
  zacni() { this.n = 0 }
  /** body v jednotkách scény */
  pridej(body: T.Vector3[], o: Cara) {
    const m = body.length - 1 + (o.uzavrit ? 1 : 0); if (m < 1) return
    while (this.n + m > this.kap) this.zvetsi(this.kap * 2)
    const [a, b, c, d] = this.pole, L = [0]; let cel = 0; for (let i = 0; i < m; i++) L.push((cel += body[i].distanceTo(body[(i + 1) % body.length])))
    const f = (x: number) => o.kryt[0] + (o.kryt[1] - o.kryt[0]) * (cel ? x / cel : 0)
    for (let i = 0; i < m; i++) {
      const p = body[i], q = body[(i + 1) % body.length], k = this.n++ * 4
      a[k] = p.x; a[k + 1] = p.y; a[k + 2] = p.z; a[k + 3] = f(L[i]); b[k] = q.x; b[k + 1] = q.y; b[k + 2] = q.z; b[k + 3] = f(L[i + 1])
      c[k] = o.barva.r; c[k + 1] = o.barva.g; c[k + 2] = o.barva.b; c[k + 3] = o.sirka; d[k] = L[i]; d[k + 1] = L[i + 1]; d[k + 2] = o.carka ?? 0; d[k + 3] = o.tok ?? 0
    }
  }
  usecka(a: T.Vector3, b: T.Vector3, o: Cara) { this.pridej([a, b], o) }
  kruh(s: T.Vector3, r: number, o: Cara, n = 48) { const b: T.Vector3[] = []; for (let i = 0; i < n; i++) b.push(new T.Vector3(s.x + Math.cos((i / n) * 6.28319) * r, s.y, s.z + Math.sin((i / n) * 6.28319) * r)); this.pridej(b, { ...o, uzavrit: true }) }
  hotovo() { this.g.instanceCount = this.n; for (const j of ['iA', 'iB', 'iC', 'iD']) (this.g.attributes[j] as T.InstancedBufferAttribute).needsUpdate = true; this.sit.visible = this.n > 0 }
  znicit() { this.g.dispose(); (this.sit.material as T.Material).dispose() }
}

export const VLN = 6
/** Rovina soustavy: kruhy po deseti světelných minutách kolem vybraného uskupení. Jak daleko, tak staré je to, co vidíme. */
export class Rovina {
  readonly sit: T.Mesh
  readonly u = { uStred: { value: new T.Vector2() }, uSila: { value: 1 }, uCas: { value: 0 }, /** střed x, z, poloměr, síla */ uVlny: { value: Array.from({ length: VLN }, () => new T.Vector4(0, 0, 0, 0)) } }
  constructor() {
    const m = M.toFixed(1)
    this.sit = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      ...VRSTVA, blendDst: T.OneFactor, uniforms: this.u,
      vertexShader: 'varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec2 uStred; uniform float uSila,uCas; uniform vec4 uVlny[${VLN}]; varying vec2 vP;
void main(){ vec2 q=(vP-uStred)/${m}; float r=length(q), kraj=1.-smoothstep(30.,52.,length(vP)/${m}); vec3 c=vec3(0.);
 float d=abs(fract(r/10.+.5)-.5)*10., w=max(fwidth(r),1e-5), k=clamp(.9-d/w+.5,0.,1.)*step(5.,r); c+=vec3(.16,.27,.44)*k*.2*(1.-smoothstep(24.,62.,r));
 // světlo, které k nám právě letí: slabé pruhy se stahují do středu
 float p=fract(r/10.+uCas*.07); c+=vec3(.10,.19,.33)*pow(p,14.)*.07*smoothstep(2.,8.,r)*(1.-smoothstep(20.,50.,r));
 c*=uSila*kraj; c+=vec3(.05,.085,.15)*.05*kraj;
 for(int i=0;i<${VLN};i++){ vec4 v=uVlny[i]; if(v.w<=0.) continue; float e=length(vP-v.xy)-v.z, ow=max(fwidth(e),1e-4), ce=clamp(1.8-abs(e)/ow,0.,1.), ohon=e<0.?exp(e/${(M * 2.4).toFixed(1)}):0.; c+=vec3(.42,.71,1.)*(ce*1.5+ohon*.22)*v.w; }
 gl_FragColor=vec4(c,1.); ${GLSL_KONEC} }`,
    }))
    this.sit.scale.setScalar(M * 110); this.sit.renderOrder = 2; this.sit.frustumCulled = false
  }
  znicit() { this.sit.geometry.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Plocha, kam se za hodinu dá doletět: měkká výplň a jasný okraj. */
export class Plocha {
  readonly sit: T.Mesh; readonly u: { uB: { value: T.Color }; uS: { value: number } }
  constructor(barva: number, sila: number) {
    this.u = { uB: { value: new T.Color(barva) }, uS: { value: sila } }
    this.sit = new T.Mesh(new T.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      ...VRSTVA, uniforms: this.u, vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uB; uniform float uS; varying vec2 vP; void main(){ float r=length(vP), w=max(fwidth(r),1e-5), k=clamp(1.7-abs(r-1.)/w,0.,1.), a=((.10+.18*r*r*r)*step(r,1.)+k*.8)*uS; if(a<.004) discard; gl_FragColor=vec4(uB,1.); ${GLSL_KONEC} gl_FragColor=vec4(gl_FragColor.rgb*a,a*.6); }`,
    }))
    this.sit.renderOrder = 3; this.sit.visible = false; this.sit.frustumCulled = false
  }
  postav(p: T.Vector3 | null, r = 0) { this.sit.visible = !!p && r > 0.5; if (p) { this.sit.position.copy(p); this.sit.scale.set(r, 1, r) } }
  znicit() { this.sit.geometry.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Kužel od místa, kde jsme soupeře viděli, k prostoru, kde teď může být. */
const PO = 20, DO = 28
export class Kuzel {
  readonly sit: T.Mesh; private p = new Float32Array(PO * DO * 3); private n = new Float32Array(PO * DO * 3); private k = new Float32Array(PO * DO)
  readonly u = { uB: { value: new T.Color(0xff5638) }, uS: { value: 1 } }
  constructor() {
    const g = new T.BufferGeometry(), dyn = (a: Float32Array, n: number) => new T.BufferAttribute(a, n).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', dyn(this.p, 3)); g.setAttribute('normal', dyn(this.n, 3)); g.setAttribute('k', dyn(this.k, 1))
    const ix: number[] = []; for (let i = 0; i < PO - 1; i++) for (let j = 0; j < DO; j++) { const a = i * DO + j, b = i * DO + ((j + 1) % DO); ix.push(a, a + DO, b, b, a + DO, b + DO) } g.setIndex(ix)
    this.sit = new T.Mesh(g, new T.ShaderMaterial({
      ...VRSTVA, uniforms: this.u, vertexShader: 'attribute float k; varying float vK; varying vec3 vN,vV; void main(){ vK=k; vec4 v=viewMatrix*vec4(position,1.); vV=-v.xyz; vN=mat3(viewMatrix)*normal; gl_Position=projectionMatrix*v; }',
      fragmentShader: `uniform vec3 uB; uniform float uS; varying float vK; varying vec3 vN,vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))), a=(.035+.30*pow(f,3.2))*mix(.35,1.,vK)*uS; gl_FragColor=vec4(uB,1.); ${GLSL_KONEC} gl_FragColor=vec4(gl_FragColor.rgb*a,a*.5); }`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 4; this.sit.visible = false
  }
  postav(od: T.Vector3, stred: T.Vector3, R: number, sila: number) {
    this.sit.visible = R > 0.8 && sila > 0.02; if (!this.sit.visible) return
    this.u.uS.value = sila
    const o = A.copy(stred).sub(od), L = o.length(); if (L > 1e-3) o.divideScalar(L); else o.set(0, 0, 1)
    const x = B.set(0, 1, 0); if (Math.abs(o.y) > 0.9) x.set(1, 0, 0); x.cross(o).normalize(); const y = C.crossVectors(o, x)
    // když je místo spatření uvnitř prostoru, zbude jen koule
    const uvnitr = L <= R * 1.001, sa = uvnitr ? 1 : R / L, ca = Math.sqrt(1 - sa * sa)
    for (let i = 0; i < PO; i++) {
      const t = i / (PO - 1); let ax: number, r: number, na: number, nr: number
      if (!uvnitr && t < 0.3) { ax = (L * ca * ca * t) / 0.3; r = ax * (sa / ca); na = -sa; nr = ca } else {
        const q = uvnitr ? t : (t - 0.3) / 0.7, f = (uvnitr ? Math.PI : Math.PI / 2 + Math.asin(sa)) * (1 - q); ax = L + Math.cos(f) * R; r = Math.sin(f) * R; na = Math.cos(f); nr = Math.sin(f)
      }
      const kk = uvnitr ? 1 : Math.max(0, Math.min(1, ax / (L + R)))
      for (let j = 0; j < DO; j++) {
        const a = (j / DO) * 6.28318, c = Math.cos(a), s = Math.sin(a), m = (i * DO + j) * 3
        for (let q = 0; q < 3; q++) { const vx = x.getComponent(q) * c + y.getComponent(q) * s; this.p[m + q] = od.getComponent(q) + o.getComponent(q) * ax + vx * r; this.n[m + q] = o.getComponent(q) * na + vx * nr }
        this.k[i * DO + j] = kk
      }
    }
    for (const j of ['position', 'normal', 'k']) (this.sit.geometry.attributes[j] as T.BufferAttribute).needsUpdate = true
  }
  znicit() { this.sit.geometry.dispose(); (this.sit.material as T.Material).dispose() }
}
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3()
