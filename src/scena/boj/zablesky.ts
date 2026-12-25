/** Výbuchy: záblesky, ohnivé koule, tlakové vlny, jiskry (vše čtverce ke kameře) a úlomky trupů. */
import * as T from 'three'
import { GLSL_BOD, GLSL_KONEC, GLSL_KVAT, GLSL_SVETLO, SVETEL, type Sdilene } from '../sdilene'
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
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iC,iD; uniform float uCas,uPx; uniform vec3 uSlunce; varying vec2 vU; varying vec4 vC; varying vec3 vD,vSl;
void main(){
  float s=(uCas-iA.w)/max(iB.w,.01);
  if(s<0.||s>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float t=s*iB.w; vU=position.xy; vD=vec3(s,iD.zw); vC=iC;
  vec3 p=iA.xyz+iB.xyz*(1.-exp(-t*1.6))/1.6;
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
    d[k + 8] = r; d[k + 9] = g; d[k + 10] = b; d[k + 11] = sila; d[k + 12] = r0; d[k + 13] = r1; d[k + 14] = druh; d[k + 15] = Math.random()
  }
  snimek(cas: number) { this.z.nahraj(); this.sit.visible = cas < this.z.konec }
  znicit() { this.z.geo.dispose(); (this.sit.material as T.Material).dispose() }
}

/** Úlomky, které po ztrátách zůstanou plout do konce bitvy. */
export class Ulomky {
  readonly sit: T.Mesh
  readonly z: Zasoba
  private komu: Int32Array
  constructor(sd: Sdilene, kapacita: number) {
    const s = new T.IcosahedronGeometry(1, 0), p = s.attributes.position, g = new T.InstancedBufferGeometry()
    for (let i = 0; i < p.count; i++) { // potrhaný plát
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.55 + 0.45 * Math.abs(Math.sin(x * 5.1 + y * 9.7 + z * 3.3))
      p.setXYZ(i, x * n, y * n * 0.32, z * n * 1.35)
    }
    s.computeVertexNormals()
    g.setAttribute('position', p); g.setAttribute('normal', s.attributes.normal)
    // iA poloha+čas, iB rychlost+velikost, iC osa+točivost, iD barva+žár
    this.z = new Zasoba(g, kapacita, 16, ['iA', 'iB', 'iC', 'iD'])
    this.komu = new Int32Array(kapacita).fill(-1)
    this.sit = new T.Mesh(g, new T.ShaderMaterial({
      defines: { SVETEL: SVETEL[1] }, uniforms: { ...sd },
      vertexShader: /* glsl */ `attribute vec4 iA,iB,iC,iD; uniform float uCas,uPx; varying vec3 vN,vW,vBl,vP; varying vec4 vC;
${GLSL_KVAT}${GLSL_BOD}
void main(){
  float t=uCas-iA.w; if(t<0.||iB.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 st=iA.xyz+iB.xyz*(1.-exp(-t*.22))/.22; float w=max(.001,-(viewMatrix*vec4(st,1.)).z);
  if(iB.w<uPx*w*.45){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 q=osa(iC.xyz,t*iC.w*(.35+.65*exp(-t*.05))+iC.w*9.);
  vP=position; vN=otoc(q,normal); vec3 p=st+otoc(q,position*vec3(1.,1.,.7+fract(iC.w*7.)*.9))*iB.w; vW=p; vBl=bodova(p,normalize(vN));
  vC=vec4(iD.rgb,iD.a*exp(-t*.6)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
      fragmentShader: /* glsl */ `varying vec3 vN,vW,vBl,vP; varying vec4 vC; ${GLSL_SVETLO}
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c=vC.rgb*(svetlo(N)+vBl); float h=smoothstep(.35,.85,length(vP.xz)*(.8+.3*sin(vP.x*23.+vP.z*17.))); c+=mix(vec3(.9,.10,.012),vec3(2.4,.75,.16),vC.a*h)*vC.a*(.08+h);   // žhne utržený okraj, plát je tmavý
  gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
      side: T.DoubleSide,
    }))
    this.sit.frustumCulled = false; this.sit.renderOrder = 1
  }
  pridej(lod: number, a: T.Vector3, v: T.Vector3, velikost: number, t0: number, r: number, g: number, b: number, zar: number) {
    const k = this.z.misto(1e9), d = this.z.data, u = Math.random() * 6.283, y = Math.random() * 2 - 1, q = Math.sqrt(1 - y * y)
    this.komu[k / 16] = lod
    d[k] = a.x; d[k + 1] = a.y; d[k + 2] = a.z; d[k + 3] = t0; d[k + 4] = v.x; d[k + 5] = v.y; d[k + 6] = v.z; d[k + 7] = velikost
    d[k + 8] = Math.cos(u) * q; d[k + 9] = y; d[k + 10] = Math.sin(u) * q; d[k + 11] = 0.3 + Math.random() * 1.6
    d[k + 12] = r; d[k + 13] = g; d[k + 14] = b; d[k + 15] = zar
  }
  /** Smaže úlomky lodí, které (po návratu v čase) zase žijí. */
  uklid(zije: (lod: number) => boolean) {
    for (let i = 0; i < this.komu.length; i++) if (this.komu[i] >= 0 && zije(this.komu[i])) { this.z.data[i * 16 + 7] = 0; this.komu[i] = -1; this.z.zmeneno(i) }
  }
  smaz() { this.z.smaz(); this.komu.fill(-1) }
  snimek() { this.z.nahraj(); this.sit.visible = this.z.konec > 0 }
  znicit() { this.z.geo.dispose(); (this.sit.material as T.Material).dispose() }
}
