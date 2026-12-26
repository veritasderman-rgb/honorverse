/** Svítící čáry: záře motorů (přepisují se každý snímek), paprsky a střely (animuje je grafika), torpéda se stopou. */
import * as T from 'three'
import { nahoda } from '../fyzika/nahoda'
import { GLSL_HLOUBKA, GLSL_KONEC, type Sdilene } from '../sdilene'

/** Obdélník natočený ke kameře kolem úsečky a→b s přesahem o šířku; vXY.x napříč −1..1, vXY.y podél v násobcích šířky, vL délka. */
const GLSL_CARA = /* glsl */ `
uniform float uPx; varying vec2 vXY; varying float vL; varying float vZes;
vec4 cara(vec3 a, vec3 b, float w, float minPx){
  vec3 va=(viewMatrix*vec4(a,1.)).xyz, vb=(viewMatrix*vec4(b,1.)).xyz;
  vec3 st=(va+vb)*.5; vec3 oko=normalize(st);
  float z = max(1., -mix(va.z,vb.z,position.y));
  float w2=max(w, uPx*z*minPx); vZes = w/w2;
  vec3 d=vb-va; vec3 bok=cross(d,oko); float bl=length(bok);
  bok = bl<1e-3 ? normalize(cross(vec3(0.,1.,0.),oko)) : bok/bl;
  vec3 pod=cross(oko,bok); float L=dot(d,pod); if(L<0.){pod=-pod;L=-L;}
  vL=L/w2; vXY=vec2(position.x, mix(-1., vL+1., position.y));
  vec3 p=mix(va,vb,position.y)+bok*position.x*w2+pod*(position.y*2.-1.)*w2;
  return projectionMatrix*vec4(p,1.);
}`
const GLSL_KAPSLE = /* glsl */ `
varying vec2 vXY; varying float vL; varying float vZes;
float kapsle(){ float y = vXY.y - clamp(vXY.y,0.,vL); return length(vec2(vXY.x,y)); }`

function ctverec(): T.InstancedBufferGeometry {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 2, 1, 3])
  return g
}
const SVITIVY = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide } as const

/** Čáry přepisované každý snímek (motory a vzdálené lodě). */
export class Cary {
  readonly sit: T.Mesh
  private data: Float32Array
  private buf: T.InstancedInterleavedBuffer
  private geo = ctverec()
  pocet = 0
  constructor(sd: Sdilene, private kapacita = 4000) {
    this.data = new Float32Array(kapacita * 12)
    this.buf = new T.InstancedInterleavedBuffer(this.data, 12, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer
    ;['iA', 'iB', 'iC'].forEach((k, i) => this.geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
    this.sit = new T.Mesh(this.geo, new T.ShaderMaterial({
      ...SVITIVY, uniforms: { ...sd },
      vertexShader: `attribute vec4 iA,iB,iC; varying vec4 vC; varying float vSe; varying vec2 vHl; ${GLSL_CARA} void main(){ vC=iC; vSe=iB.w; gl_Position=cara(iA.xyz,iB.xyz,iA.w,1.1); vHl=vec2(gl_Position.w,max(iA.w,uPx*gl_Position.w)); }`,
      fragmentShader: /* glsl */ `varying vec4 vC; varying float vSe; varying vec2 vHl; uniform float uCas; ${GLSL_KAPSLE}${GLSL_HLOUBKA}
void main(){
  // záře se do trupu noří měkce, neřízne ji hloubkový test
  float mek=smoothstep(0.,1.,(hloubkaZ(gl_FragCoord.xy)-vHl.x)/vHl.y+.6); if(mek<=0.) discard;
  // čára kratší než její šířka je světlo (maják, vlajkový znak): svítí na všechny strany, neubývá podél jako plamen
  float r=kapsle(), pod=clamp(vXY.y/max(vL,.001),0.,1.)*smoothstep(.2,.8,vL);
  // hořící kužel: zužuje se, chvěje a má uzlíky rázových vln
  float chv=.86+.14*sin(uCas*43.+vSe*90.+vXY.y*1.7)*sin(uCas*29.+vSe*37.);
  r*=1.+pod*1.3; r=min(r,1.);
  float z=exp(-r*r*3.4)*(1.-r*r)*(1.-pod)*(1.-pod*.4)*chv;
  float uzly=1.+.7*pow(.5+.5*sin(vXY.y*3.1-uCas*3.),4.)*(1.-pod);
  float j=exp(-r*r*17.)*pow(1.-pod,1.6)*uzly*chv;
  vec3 c=vC.rgb*z*vC.a*1.25 + mix(vC.rgb,vec3(1.),.45)*j*vC.a*2.1;
  gl_FragColor=vec4(c*vZes*mek,1.); ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 5
    // když je hloubka obrazu k dispozici, testuje ji shader
    this.sit.onBeforeRender = () => { const m = this.sit.material as T.Material; m.depthTest = !(sd.uHlP.value.x > 0) }
  }
  zacni() { this.pocet = 0 }
  pridej(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, a: number, seminko = 0) {
    if (this.pocet >= this.kapacita) return
    const k = this.pocet++ * 12, d = this.data
    d[k] = ax; d[k + 1] = ay; d[k + 2] = az; d[k + 3] = w; d[k + 4] = bx; d[k + 5] = by; d[k + 6] = bz; d[k + 7] = seminko; d[k + 8] = r; d[k + 9] = g; d[k + 10] = b; d[k + 11] = a
  }
  hotovo() {
    this.geo.instanceCount = this.pocet; this.sit.visible = this.pocet > 0
    if (this.pocet) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.pocet * 12); this.buf.needsUpdate = true }
  }
  znicit() { this.geo.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Kruhová zásoba instancí: zapisuje se jen při vzniku, animuje shader podle uCas. */
export class Zasoba {
  readonly data: Float32Array
  private buf: T.InstancedInterleavedBuffer
  private dalsi = 0; private od = Infinity; private doo = -1
  /** do kdy je co kreslit */
  konec = -1
  constructor(readonly geo: T.InstancedBufferGeometry, readonly kapacita: number, readonly krok: number, atributy: string[]) {
    this.data = new Float32Array(kapacita * krok)
    this.buf = new T.InstancedInterleavedBuffer(this.data, krok, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer
    atributy.forEach((k, i) => geo.setAttribute(k, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
    geo.instanceCount = kapacita
    // rozsah se zapomene až po skutečném nahrání: skrytá síť nebo vynechaný snímek nic neztratí
    this.buf.onUpload(() => { this.od = Infinity; this.doo = -1 })
    this.smaz()
  }
  smaz() { this.data.fill(0); for (let i = 0; i < this.kapacita; i++) this.data[i * this.krok + 3] = -1e6; this.od = 0; this.doo = this.kapacita - 1; this.konec = -1; this.dalsi = 0 }
  /** Vrátí posun v `data`; čtvrté číslo instance je vždy čas začátku. */
  misto(konec: number): number {
    const i = this.dalsi; this.dalsi = (i + 1) % this.kapacita
    if (i < this.od) this.od = i
    if (i > this.doo) this.doo = i
    if (konec > this.konec) this.konec = konec
    return i * this.krok
  }
  zmeneno(i: number) { if (i < this.od) this.od = i; if (i > this.doo) this.doo = i }
  nahraj() {
    if (this.doo < 0) return
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.od * this.krok, (this.doo - this.od + 1) * this.krok); this.buf.needsUpdate = true
  }
}

/** Paprsky (druh 0), letící střely (druh 1) a střely z těžkých děl (druh 2: krátká bílá hlava, za ní žhavá stopa). `rez` = o kolik konec paprsku přejede po trupu. */
export class Strely {
  readonly sit: T.Mesh
  readonly z: Zasoba
  constructor(sd: Sdilene, kapacita: number) {
    this.z = new Zasoba(ctverec(), kapacita, 20, ['iA', 'iB', 'iC', 'iD', 'iE'])
    this.sit = new T.Mesh(this.z.geo, new T.ShaderMaterial({
      ...SVITIVY, uniforms: { ...sd },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iC,iD,iE; uniform float uCas; varying vec4 vC; varying float vJ,vT; ${GLSL_CARA}
void main(){
  float s=(uCas-iA.w)/max(iB.w,.01);
  if(s<0.||s>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 a=iA.xyz,b=iB.xyz; float w=iD.x, z=iC.a;
  if(iD.y<.5){ float o=smoothstep(0.,.12,s)*pow(1.-s,1.4); z*=o*(.85+.15*sin(uCas*70.+iD.z*50.)); w*=.45+.55*(1.-s); vJ=1.; b+=iE.xyz*(s-.5); }
  else { float L=length(b-a), d=min(1.,iD.w/L); a=mix(iA.xyz,iB.xyz,max(0.,s*(1.+d)-d)); b=mix(iA.xyz,iB.xyz,min(1.,s*(1.+d))); vJ=.8; }
  vT=iD.y;
  vC=vec4(iC.rgb,z); gl_Position=cara(a,b,w,1.5);
}`,
      fragmentShader: /* glsl */ `varying vec4 vC; varying float vJ,vT; uniform float uCas; ${GLSL_KAPSLE}
void main(){
  float r=kapsle(); if(r>1.) discard;
  if(vT>1.5){ float y=clamp(vXY.y/max(vL,.001),0.,1.), hl=smoothstep(1.-4./(vL+4.),1.,y), st=y*y*exp(-r*r*7.); gl_FragColor=vec4((vec3(1.,.93,.78)*(exp(-r*r*3.)*hl*5.)+mix(vC.rgb,vec3(1.,.42,.08),.45)*st*1.5)*vC.a*mix(1.,vZes,.4),1.); ${GLSL_KONEC} return; }
  // plynulý svazek: žhavé jádro a měkký plášť, podél čáry žádný vzor (při pohybu kamery by z něj byly pruhy)
  float j=exp(-r*r*26.), h=exp(-r*r*5.)*(1.-r*r);
  gl_FragColor=vec4((vC.rgb*(h*.75+j*3.3)+vec3(1.)*j*j*vJ*1.1)*vC.a*mix(1.,vZes,.62),1.); ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 6
  }
  pridej(a: T.Vector3, b: T.Vector3, t0: number, trva: number, w: number, c: T.Color, sila: number, druh: 0 | 1 | 2, delka = 0, rez: T.Vector3 | null = null) {
    const k = this.z.misto(t0 + trva), d = this.z.data
    d[k] = a.x; d[k + 1] = a.y; d[k + 2] = a.z; d[k + 3] = t0; d[k + 4] = b.x; d[k + 5] = b.y; d[k + 6] = b.z; d[k + 7] = trva
    d[k + 8] = c.r; d[k + 9] = c.g; d[k + 10] = c.b; d[k + 11] = sila; d[k + 12] = w; d[k + 13] = druh; d[k + 14] = nahoda(); d[k + 15] = delka; d[k + 16] = rez?.x ?? 0; d[k + 17] = rez?.y ?? 0; d[k + 18] = rez?.z ?? 0
  }
  snimek(cas: number) { this.z.nahraj(); this.sit.visible = cas < this.z.konec }
  znicit() { this.z.geo.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Torpéda: hlavice a stopa po oblouku a → a+c → b. konec = podíl dráhy, kde ji sestřelí (1 = doletí). */
export class Torpeda {
  readonly sit: T.Mesh
  readonly z: Zasoba
  constructor(sd: Sdilene, kapacita: number, dilku: number) {
    const g = new T.InstancedBufferGeometry(), p: number[] = [], ix: number[] = []
    for (let i = 0; i <= dilku; i++) p.push(-1, i / dilku, 0, 1, i / dilku, 0)
    for (let i = 0; i < dilku; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
    // hlavice: zvláštní čtverec s position.z = 1
    const h = p.length / 3; p.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); ix.push(h, h + 1, h + 2, h + 2, h + 1, h + 3)
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix)
    this.z = new Zasoba(g, kapacita, 16, ['iA', 'iB', 'iC', 'iD'])
    this.sit = new T.Mesh(g, new T.ShaderMaterial({
      ...SVITIVY, uniforms: { ...sd },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iC,iD; uniform float uCas,uPx; varying vec2 vU; varying vec3 vC; varying float vA; varying float vH;
vec3 draha(float s){ vec3 k=mix(iA.xyz,iB.xyz,.42)+iC.xyz; float r=1.-s; return iA.xyz*r*r+k*2.*r*s+iB.xyz*s*s; }
float let_(float x){ return x*(.55+.45*x); }
void main(){
  float s=(uCas-iA.w)/iB.w, konec=iD.w, zh=.55/iB.w;
  if(s<0.||s>1.+zh*2.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float hl=min(let_(min(s,1.)),konec), kon=s>=1.||let_(s)>=konec?1.:0.;
  vC=iD.rgb; vH=position.z; vU=position.xy;
  if(position.z>.5){
    if(kon>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 v=viewMatrix*vec4(draha(hl),1.); float w=max(iC.w*2.6,uPx*-v.z*2.2); v.xy+=position.xy*w; vA=1.; gl_Position=projectionMatrix*v; return;
  }
  float x=let_(clamp(s-zh*(1.-position.y)*2.4,0.,1.)); x=min(x,konec);
  vec3 p=draha(x), q=draha(min(1.,x+.01))-draha(max(0.,x-.01));
  vec4 v=viewMatrix*vec4(p,1.); vec3 t=(viewMatrix*vec4(q,0.)).xyz; vec3 b=normalize(cross(t,v.xyz)+vec3(1e-5));
  float w=iC.w*(1.7-position.y*1.1), w2=max(w,uPx*-v.z*.8); v.xyz+=b*(position.x*w2+w*2.6*(1.-position.y)*sin(x*46.+iA.x*3.1+uCas*2.)*smoothstep(0.,.1,x));   // starší dým se kroutí
  vA=position.y*position.y*(w/w2)*(1.-smoothstep(1.,1.+zh*2.,s)); gl_Position=projectionMatrix*v;
}`,
      fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vC; varying float vA; varying float vH;
void main(){
  if(vH>.5){ float r=dot(vU,vU); if(r>1.) discard; gl_FragColor=vec4(vC*exp(-r*5.)*(1.-r)*1.3+vec3(1.)*exp(-r*34.)*1.6,1.); }
  else { float r=vU.x*vU.x; gl_FragColor=vec4((vC*.55*exp(-r*2.)+(vC*.6+vec3(.55))*vA*vA*exp(-r*22.)*1.5)*vA*(1.-r),1.); }
  ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 6
  }
  pridej(a: T.Vector3, b: T.Vector3, ohyb: T.Vector3, t0: number, let_: number, w: number, c: T.Color, konec: number) {
    const k = this.z.misto(t0 + let_ + 1.6), d = this.z.data
    d[k] = a.x; d[k + 1] = a.y; d[k + 2] = a.z; d[k + 3] = t0; d[k + 4] = b.x; d[k + 5] = b.y; d[k + 6] = b.z; d[k + 7] = let_
    d[k + 8] = ohyb.x; d[k + 9] = ohyb.y; d[k + 10] = ohyb.z; d[k + 11] = w; d[k + 12] = c.r; d[k + 13] = c.g; d[k + 14] = c.b; d[k + 15] = konec
  }
  /** Bod dráhy v čase 0..1 (stejný výpočet jako ve shaderu). */
  static bod(a: T.Vector3, b: T.Vector3, ohyb: T.Vector3, s: number, cil: T.Vector3) {
    const r = 1 - s
    return cil.set(a.x * 0.58 + b.x * 0.42 + ohyb.x, a.y * 0.58 + b.y * 0.42 + ohyb.y, a.z * 0.58 + b.z * 0.42 + ohyb.z).multiplyScalar(2 * r * s).addScaledVector(a, r * r).addScaledVector(b, s * s)
  }
  /** Čas (podíl letu), kdy je torpédo na podílu dráhy x. */
  static casNa(x: number) { return (-0.55 + Math.sqrt(0.3025 + 1.8 * x)) / 0.9 }
  snimek(cas: number) { this.z.nahraj(); this.sit.visible = cas < this.z.konec }
  znicit() { this.z.geo.dispose(); (this.sit.material as T.Material).dispose() }
}
