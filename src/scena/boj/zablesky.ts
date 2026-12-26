/** Výbuchy: záblesky, ohnivé koule, tlakové vlny, jiskry (vše čtverce ke kameře) a úlomky trupů. */
import * as T from 'three'
import { nahoda, nahodnySmer } from '../fyzika/nahoda'
import { TLUM, type Telesa } from '../fyzika/telesa'
import { GLSL_TELESO } from '../fyzika/teplota'
import { GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_SVETLO, GLSL_TLAK, SVETEL, type Sdilene } from '../sdilene'
import { Zasoba } from './cary'

export const ZARE = 0, OHEN = 1, VLNA = 2, JISKRA = 3, HVEZDA = 4, DISK = 5

export class Zablesky {
  readonly sit: T.Mesh
  readonly z: Zasoba
  constructor(sd: Sdilene, kapacita: number, sum: T.Texture) {
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3])
    // iA poloha+čas, iB rychlost+trvání, iC barva+síla, iD velikost0, velikost1, druh, semínko
    this.z = new Zasoba(g, kapacita, 16, ['iA', 'iB', 'iC', 'iD'])
    this.sit = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { ...sd, uSum: { value: sum } },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iC,iD; uniform float uCas,uPx; uniform vec3 uSlunce; varying vec2 vU; varying vec4 vC; varying vec3 vD,vSl; ${GLSL_TLAK}
void main(){
  float s=(uCas-iA.w)/max(iB.w,.01);
  if(s<0.||s>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float t=s*iB.w; vU=position.xy; vD=vec3(s,iD.zw); vC=iC;
  vec3 p=iA.xyz+iB.xyz*(1.-exp(-t*1.6))/1.6; if(iD.z>.5&&iD.z<1.5) p+=tlak(p,uCas,iA.w);
  float r=mix(iD.x,iD.y,1.-pow(1.-s,iD.z>1.5&&iD.z<2.5||iD.z>4.5?1.6:3.));
  if(iD.z>4.5){ // vodorovná vlna kolmo k ose dané rychlostí
    vec3 n=normalize(iB.xyz+vec3(1e-4,0.,0.)), u=normalize(cross(n,abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))), w=cross(n,u);
    gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+(u*position.x+w*position.y)*r,1.); return;
  }
  vec4 v=viewMatrix*vec4(p,1.); r*=1.+smoothstep(300.,1500.,-v.z)*.9;
  if(iD.z>2.5&&iD.z<3.5){ // jiskra protažená podél letu
    vec3 d=(viewMatrix*vec4(iB.xyz*exp(-t*1.6),0.)).xyz; vec3 b=normalize(cross(d,v.xyz)+vec3(1e-5)); float w=max(iD.x,uPx*-v.z*.7);
    vC.a*=iD.x/w; v.xyz+=b*position.x*w+d*position.y*iD.y; gl_Position=projectionMatrix*v; return;
  }
  float w=max(r,uPx*-v.z*1.2); if(iD.z<.5) vC.a*=min(1.,r/w);
  float a=iD.w*6.28+(iD.z>.5&&iD.z<1.5?s*(iD.w-.5)*2.:0.); if(iD.z>3.5)a=0.;
  vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; vec3 sl=(viewMatrix*vec4(uSlunce,0.)).xyz; vSl=vec3(cos(a)*sl.x+sin(a)*sl.y,-sin(a)*sl.x+cos(a)*sl.y,sl.z); v.xy+=q*w; gl_Position=projectionMatrix*v;
}`,
      fragmentShader: /* glsl */ `uniform sampler2D uSum; uniform vec3 uSlunceBarva; varying vec2 vU; varying vec4 vC; varying vec3 vD,vSl;
void main(){
  float s=vD.x, r=length(vU), a=0.; vec3 c=vec3(0.); if(r>1.) discard;
  if(vD.y<.5){ float z=exp(-r*r*5.)*(1.-r*r); c=(vC.rgb*z+vec3(1.)*exp(-r*r*40.)*2.2)*vC.a*.9*pow(1.-s,1.6); }
  else if(vD.y<1.5){
    vec2 u=vU*.33+vD.z*vec2(7.1,3.7); float n=texture2D(uSum,u+s*.10).r*.55+texture2D(uSum,u*2.3-s*.16).g*.35, f=texture2D(uSum,u*5.1+s*.22).b; n+=f*.14;
    float te=1.26-r*r*1.12-n*.95*(.80+s*.82); te=smoothstep(.0,.5,te);
    float zar=clamp(te*1.15-s*1.6+.28+(n-.5)*1.9+(f-.5)*.55,0.,1.4);   // jádro protkané tmavšími vlákny
    vec3 o=mix(vec3(.035,.028,.026),vec3(1.,.20,.035),smoothstep(.02,.42,zar)); o=mix(o,vec3(1.,.62,.18),smoothstep(.36,.8,zar)); o=mix(o,vec3(1.,.93,.78),smoothstep(.95,1.4,zar));
    a=te*(1.-smoothstep(.55,1.,s)); c=o*a*(.28+zar*zar*1.5)*vC.a*mix(vec3(1.),vC.rgb,.35);
    vec3 nk=normalize(vec3(vU+(n-.5)*1.2,.75)); c+=vec3(.115,.10,.092)*uSlunceBarva*max(dot(nk,vSl)*.7+.25,0.)*a*(1.-clamp(zar*1.6,0.,1.)); a*=.82;
  }
  else if(vD.y<2.5){ float k=exp(-pow((r-.86)*13.,2.))+.10*smoothstep(.2,.86,r)*step(r,.86); c=vC.rgb*k*vC.a*pow(1.-s,1.8); }
  else if(vD.y<3.5){ float k=1.-vU.x*vU.x; float y=1.-vU.y*vU.y; c=mix(vC.rgb,vec3(1.,.9,.7),y*.5)*k*k*y*vC.a*(1.-s); }
  else if(vD.y<4.5){ float k=exp(-abs(vU.y)*42.)*exp(-abs(vU.x)*3.2)+.6*exp(-abs(vU.x)*52.)*exp(-abs(vU.y)*7.)+exp(-r*r*26.); c=mix(vC.rgb,vec3(1.),.45)*k*(1.-r)*vC.a*pow(1.-s,1.4); }
  else { float n=texture2D(uSum,vec2(atan(vU.y,vU.x)*.318,s*.3+vD.z)).r; float k=exp(-pow((r-.90)*(20.+16.*n),2.))+.07*smoothstep(.45,.90,r)*step(r,.90)*n; c=vC.rgb*k*(.4+n)*vC.a*pow(1.-s,1.5); }
  gl_FragColor=vec4(c,a); ${GLSL_KONEC}}`,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 8
  }
  pridej(x: number, y: number, z: number, t0: number, trva: number, r0: number, r1: number, druh: number, r: number, g: number, b: number, sila: number, vx = 0, vy = 0, vz = 0) {
    const k = this.z.misto(t0 + trva), d = this.z.data
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = t0; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = trva
    d[k + 8] = r; d[k + 9] = g; d[k + 10] = b; d[k + 11] = sila; d[k + 12] = r0; d[k + 13] = r1; d[k + 14] = druh; d[k + 15] = nahoda()
  }
  snimek(cas: number) { this.z.nahraj(); this.sit.visible = cas < this.z.konec }
  znicit() { this.z.geo.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Potrhaný plát, nosník a hrouda: tři tvary úlomků, poloviční rozměry v násobcích velikosti. */
export const TVARY_ULOMKU: [number, number, number][] = [[1, 0.09, 1.15], [0.13, 0.12, 1.9], [0.62, 0.42, 0.8]]
function tvarUlomku(k: number): T.BufferGeometry {
  const s = k === 1 ? new T.BoxGeometry(2, 2, 2, 1, 1, 4).toNonIndexed() : new T.IcosahedronGeometry(1.2, k === 0 ? 1 : 0), p = s.attributes.position, h = TVARY_ULOMKU[k]
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 0.62 + 0.42 * Math.abs(Math.sin(x * 5.1 + y * 9.7 + z * 3.3 + k))
    if (k === 0) { y = Math.sign(y) * Math.min(1, Math.abs(y) * 3) * (1 - 0.35 * n) + Math.sin(x * 2.3 + z * 1.7) * 1.6; x *= n; z *= n }      // zprohýbaný plech s roztřepeným okrajem
    else if (k === 1) { const l = Math.abs(z) > 0.9 ? 0.75 + 0.35 * n : 1; x = x * l + Math.sin(z * 2.1) * 0.9; y *= l; z *= Math.abs(z) > 0.9 ? 0.8 + 0.3 * n : 1 }
    else { x *= n; y *= n; z *= n }
    p.setXYZ(i, x * h[0], y * h[1], z * h[2])
  }
  s.computeVertexNormals(); return s
}
const KROK_ULOMKU = 20
/**
 * Úlomky, které po ztrátách zůstanou plout do konce bitvy. Letí jako tuhá tělesa (fyzika/telesa.ts): stav se nahraje, jen
 * když se změní, dráhu mezi tím počítá grafika stejným vzorcem.
 */
export class Ulomky {
  readonly sit = new T.Group()
  private casti: { sit: T.Mesh; geo: T.InstancedBufferGeometry; buf: T.InstancedInterleavedBuffer; data: Float32Array }[] = []
  private mat: T.ShaderMaterial
  private komu: Int32Array; private barva: Float32Array; private vel: Float32Array; private dalsi = 0; private dalsi2 = 0; private n: number
  constructor(sd: Sdilene, readonly kapacita: number, private telesa: Telesa) {
    this.n = kapacita; this.komu = new Int32Array(kapacita).fill(-2); this.barva = new Float32Array(kapacita * 3); this.vel = new Float32Array(kapacita)
    this.mat = new T.ShaderMaterial({
      defines: { SVETEL: SVETEL[1] }, uniforms: { ...sd },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iQ,iW,iC; uniform float uCas,uPx; uniform vec3 uTize; varying vec3 vN,vW,vBl,vP; varying vec4 vC;
${GLSL_KVAT}${GLSL_BOD}${GLSL_TELESO}
void main(){
  float t=uCas-iA.w; if(iB.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  // volný let: stejný vzorec jako Telesa.dotahni
  vec3 u=uTize/${TLUM.toFixed(3)}; vec3 st=iA.xyz+(iB.xyz-u)*(1.-exp(-t*${TLUM.toFixed(3)}))/${TLUM.toFixed(3)}+u*t; float w=max(.001,-(viewMatrix*vec4(st,1.)).z);
  if(iB.w<uPx*w*.45){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float wl=length(iW.xyz); vec4 d=osa(iW.xyz/max(wl,1e-5),wl*t); vec4 q=vec4(d.w*iQ.xyz+iQ.w*d.xyz+cross(d.xyz,iQ.xyz),d.w*iQ.w-dot(d.xyz,iQ.xyz));
  vP=position; vN=otoc(q,normal); vec3 p=st+otoc(q,position)*iB.w; vW=p; vBl=bodova(p,normalize(vN));
  vC=vec4(iC.rgb,chladne(iW.w,t,iC.w)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
      fragmentShader: /* glsl */ `varying vec3 vN,vW,vBl,vP; varying vec4 vC; ${GLSL_SVETLO}${GLSL_TELESO}
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; // spáry plechů a skvrny místo pravidelného vzoru
  vec3 q=vP*vec3(5.,3.,5.)+vP.yzx*.7; vec2 m=abs(fract(q.xz)-.5); float spara=smoothstep(.5,.42,max(m.x,m.y)), sk=fract(sin(dot(floor(q),vec3(12.99,78.23,37.7)))*43758.5), sum1=.5+.5*sin(vP.x*3.7+vP.z*5.3+sin(vP.z*7.1+vP.x*2.3)*1.7);
  vec3 c=vC.rgb*(.55+.6*sk)*(.45+.55*spara)*(svetlo(N)+vBl); float h=smoothstep(.45,1.15,length(vP)*(.75+.45*sum1));
  c+=zar(vC.w*(.55+.45*h))*(.25+.75*h);   // utržený okraj je nejteplejší, plát chladne rychleji
  gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
      side: T.DoubleSide,
    })
    for (let k = 0; k < 3; k++) {
      const s = tvarUlomku(k), geo = new T.InstancedBufferGeometry(), m = Math.ceil(kapacita / 3), data = new Float32Array(m * KROK_ULOMKU), buf = new T.InstancedInterleavedBuffer(data, KROK_ULOMKU, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer
      geo.setAttribute('position', s.attributes.position); geo.setAttribute('normal', s.attributes.normal); if (s.index) geo.setIndex(s.index)
      ;['iA', 'iB', 'iQ', 'iW', 'iC'].forEach((j, i) => geo.setAttribute(j, new T.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = 0
      const sit = new T.Mesh(geo, this.mat); sit.frustumCulled = false; sit.renderOrder = 1; sit.visible = false; this.sit.add(sit); this.casti.push({ sit, geo, buf, data })
    }
  }
  /** Kolik míst se střídá (podle kvality). */
  nejvys(n: number) { this.n = Math.min(this.kapacita, n); this.dalsi = Math.min(this.dalsi, this.hlavnich - 1); this.dalsi2 = 0 }
  /** Úlomky ze ztrát mají vlastní místa, aby je druhotné úlomky ze srážek neposouvaly a přehrání zůstalo stejné. */
  private get hlavnich() { return Math.floor(this.n * 0.7) }
  /** Nový úlomek; žár 0..2 je počáteční žhavost, nebo rovnou teplota v kelvinech. Vrací index tělesa. */
  pridej(lod: number, a: T.Vector3, v: T.Vector3, velikost: number, t0: number, r: number, g: number, b: number, zar: number, druhotny = false): number {
    const m = this.hlavnich, i = druhotny ? m + this.dalsi2 : this.dalsi; if (druhotny) this.dalsi2 = (this.dalsi2 + 1) % (this.n - m); else this.dalsi = (i + 1) % m; const h = TVARY_ULOMKU[i % 3], K = zar > 10 ? zar : zar <= 0 ? 300 : 1500 + zar * 550
    this.komu[i] = lod; this.barva[i * 3] = r; this.barva[i * 3 + 1] = g; this.barva[i * 3 + 2] = b; this.vel[i] = velikost
    nahodnySmer(OS); const x = OS.x, y = OS.y, z = OS.z, w = nahoda() * 6.28; nahodnySmer(OS).multiplyScalar((0.3 + nahoda() * 1.8) * Math.min(1.6, 0.8 / Math.sqrt(velikost)))
    const s = Math.sin(w / 2); this.telesa.poloz(i, 0, a.x, a.y, a.z, v.x, v.y, v.z, x * s, y * s, z * s, Math.cos(w / 2), OS.x, OS.y, OS.z, h[0] * velikost, h[1] * velikost, h[2] * velikost, t0, K); this.telesa.od[i] = t0 + 0.18
    return i
  }
  barvaZ(i: number, ven: T.Color) { return ven.setRGB(this.barva[i * 3], this.barva[i * 3 + 1], this.barva[i * 3 + 2]) }
  /** Smaže úlomky lodí, které (po návratu v čase) zase žijí. */
  uklid(zije: (lod: number) => boolean) { for (let i = 0; i < this.kapacita; i++) if (this.komu[i] >= 0 && zije(this.komu[i])) { this.telesa.odeber(i); this.komu[i] = -2 } }
  smaz() { for (let i = 0; i < this.kapacita; i++) this.telesa.odeber(i); this.komu.fill(-2); this.dalsi = this.dalsi2 = 0 }
  otisk() { return { b: this.barva.slice(), k: this.komu.slice(), v: this.vel.slice(), d: this.dalsi, e: this.dalsi2 } }
  vrat(o: unknown) { const x = o as ReturnType<Ulomky['otisk']>; this.barva.set(x.b); this.komu.set(x.k); this.vel.set(x.v); this.dalsi = x.d; this.dalsi2 = x.e }
  snimek() {
    const e = this.telesa, { P, V, Q, W, K, t0, stav, zmena } = e
    for (let c = 0; c < 3; c++) {
      const q = this.casti[c], D = q.data; let od = 1e9, po = -1, nej = -1
      for (let i = c, s = 0; i < this.kapacita; i += 3, s++) {
        if (stav[i]) nej = s
        if (!zmena[i]) continue
        zmena[i] = 0; const k = s * KROK_ULOMKU, a = i * 3, b = i * 4; if (s < od) od = s; if (s > po) po = s
        if (!stav[i]) { D[k + 7] = 0; continue }
        D[k] = P[a]; D[k + 1] = P[a + 1]; D[k + 2] = P[a + 2]; D[k + 3] = t0[i]; D[k + 4] = V[a]; D[k + 5] = V[a + 1]; D[k + 6] = V[a + 2]; D[k + 7] = this.vel[i]
        D[k + 8] = Q[b]; D[k + 9] = Q[b + 1]; D[k + 10] = Q[b + 2]; D[k + 11] = Q[b + 3]; D[k + 12] = W[a]; D[k + 13] = W[a + 1]; D[k + 14] = W[a + 2]; D[k + 15] = K[i]
        D[k + 16] = this.barva[a]; D[k + 17] = this.barva[a + 1]; D[k + 18] = this.barva[a + 2]; D[k + 19] = e.chladnuti(i)
      }
      if (po >= 0) { q.buf.addUpdateRange(od * KROK_ULOMKU, (po - od + 1) * KROK_ULOMKU); q.buf.needsUpdate = true }
      q.geo.instanceCount = nej + 1; q.sit.visible = nej >= 0
    }
  }
  znicit() { for (const c of this.casti) c.geo.dispose(); this.mat.dispose() }
}
const OS = new T.Vector3()
