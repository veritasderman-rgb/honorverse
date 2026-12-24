/**
 * Hvězdná mapa — prostorová scéna. Stahuje se líně, three.js sdílí s bojovou
 * kamerou. Všechno opakované je instancované: hvězdy, dráhy, planety i trasy
 * stojí po jednom kreslení, takže počet misí na rychlosti nic nemění.
 */
import * as T from 'three'
import { BARVY_STRAN, DEJSTVI, type Strana } from '../../data/campaign'
import { FOV, oko, posun, type Bod, type Platno, type Pohled } from './kamera'
import { fronta, krivka, podil, vlastnik, type ModelMapy, type NabidnutaTrasa, type Stav } from './model'

export interface VolbyMapy {
  telefon: boolean
  /** barva hvězdy a planety podle soustavy (stejné pořadí jako model) */
  barvy: { hvezda: string; planeta: string }[]
}

const STAV: Record<Stav, number> = { zamcene: 0, otevrene: 1, ted: 2, hotovo: 3 }
const POC = DEJSTVI.length

const SUM = `float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 x,float r){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(h2(mod(i,r)),h2(mod(i+vec2(1,0),r)),f.x),mix(h2(mod(i+vec2(0,1),r)),h2(mod(i+1.,r)),f.x),f.y);}
float fb2(vec2 u,float r){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n2(u*r,r);u+=.37;r*=2.;a*=.5;}return s;}`

/** jas dějství, do kterého prvek patří */
const JAS = `uniform float uJas[${POC}];float jas(float a){return uJas[int(a+.5)];}`

/** tlumenější odstín: planety jsou hornina a mraky, ne neon */
const hornina = ([r, g, b]: number[]): number[] => {
  const s = (r + g + b) / 3
  return [r, g, b].map(x => Math.min(1, (s + (x - s) * 0.55) * 1.35 + 0.1))
}

const barva = (s: string): [number, number, number] => {
  const o = { r: 0, g: 0, b: 0 }
  new T.Color(s).getRGB(o, T.SRGBColorSpace)
  return [o.r, o.g, o.b]
}

const inst = (pole: number[], n: number): T.InstancedBufferAttribute =>
  new T.InstancedBufferAttribute(new Float32Array(pole), n)

export class Mapa3D {
  private r: T.WebGLRenderer
  private scena = new T.Scene()
  private kamera = new T.PerspectiveCamera(FOV, 1, 5, 9000)
  private nebe = new T.Group()
  /** společné uniformy: čas, výška plátna v px a jas dějství */
  private u = {
    uT: { value: 0 }, uV: { value: 700 }, uW: { value: 1000 }, uJas: { value: new Array<number>(POC).fill(1) },
    uVyber: { value: -1 },
  }
  private uzemi: { m: T.ShaderMaterial; i: number }[] = []
  private zahodit: { dispose(): void }[] = []

  constructor(platno: HTMLCanvasElement, private m: ModelMapy, private v: VolbyMapy) {
    this.r = new T.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'low-power' })
    this.r.outputColorSpace = T.LinearSRGBColorSpace // barvy si shadery počítají rovnou pro obrazovku
    this.r.setClearColor(0x020409, 1)
    const sum = this.upec(512, 512, `${SUM}void main(){gl_FragColor=vec4(fb2(U,4.),fb2(U+.31,8.),fb2(U+.7,3.),fb2(U+.13,16.));}`, {}, T.RepeatWrapping)
    this.obloha(sum)
    this.prach()
    this.postavUzemi(sum)
    this.oblaka(sum)
    this.trasy()
    this.soustavy(sum)
    this.majak()
  }

  // ---------- stavba ----------

  private upec(w: number, h: number, telo: string, uniforms: Record<string, T.IUniform> = {}, opakuj: T.Wrapping = T.ClampToEdgeWrapping): T.Texture {
    const cil = new T.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false, wrapS: opakuj, wrapT: opakuj })
    const m = new T.ShaderMaterial({
      uniforms, depthTest: false,
      vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 U;${telo}`,
    })
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), m)
    q.frustumCulled = false
    const s = new T.Scene()
    s.add(q)
    this.r.setRenderTarget(cil)
    this.r.render(s, new T.Camera())
    this.r.setRenderTarget(null)
    m.dispose()
    q.geometry.dispose()
    this.zahodit.push(cil)
    return cil.texture
  }

  private hmota(p: T.ShaderMaterialParameters): T.ShaderMaterial {
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, ...p,
      uniforms: { ...this.u, ...p.uniforms },
    })
    this.zahodit.push(m)
    return m
  }

  private pridej(g: T.BufferGeometry, m: T.Material, poradi: number, kam: T.Object3D = this.scena): T.Mesh {
    const o = new T.Mesh(g, m)
    o.frustumCulled = false
    o.renderOrder = poradi
    this.zahodit.push(g)
    kam.add(o)
    return o
  }

  /** nejvzdálenější vrstva: mlhoviny a tisíce hvězd, jde s kamerou */
  private obloha(sum: T.Texture): void {
    this.pridej(new T.SphereGeometry(4000, 32, 20), this.hmota({
      side: T.BackSide, blending: T.NoBlending, transparent: false, uniforms: { s: { value: sum } },
      vertexShader: 'varying vec3 D;void main(){D=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 D;uniform sampler2D s;void main(){
vec2 u=D.xz/(1.2-D.y*.9)*.42;vec4 a=texture2D(s,u),b=texture2D(s,u*2.3+a.xy*.35+.2);
float pas=exp(-pow((D.x*.55+D.z*.8+.42+(a.b-.5)*.9)*1.7,2.));
float m=smoothstep(.38,.8,a.r*.6+b.r*.45)*pas,t=smoothstep(.5,.78,b.b)*pas;
vec3 c=vec3(.010,.017,.034)+vec3(.05,.11,.21)*m+vec3(.20,.08,.17)*m*t+vec3(.20,.14,.09)*t*t*pas*.6;
c*=1.-.6*smoothstep(.5,.72,b.g)*pas;gl_FragColor=vec4(c,1.);}`,
    }), 0, this.nebe)
    const n = this.v.telefon ? 1500 : 3600
    const p: number[] = [], c: number[] = []
    for (let i = 0; i < n; i++) {
      // hustěji v pásu mlhoviny
      const a = podil(`a${i}`) * Math.PI * 2, w = podil(`w${i}`) * 2 - 1
      const q = Math.sqrt(1 - w * w)
      p.push(q * Math.cos(a) * 3500, w * 3500, q * Math.sin(a) * 3500)
      const j = 0.26 + podil(`j${i}`) ** 6 * 1.5, t = podil(`t${i}`)
      c.push(j * (0.75 + t * 0.35), j * 0.9, j * (1.2 - t * 0.45))
    }
    this.nebe.add(this.body(p, c, 1.5, false))
    this.scena.add(this.nebe)
  }

  /** prach mezi soustavami: při pohybu kamery dává hloubku */
  private prach(): void {
    const p: number[] = [], c: number[] = []
    for (let i = 0; i < (this.v.telefon ? 350 : 1000); i++) {
      p.push((podil(`px${i}`) - 0.5) * 1700, podil(`py${i}`) * 520 - 160, (podil(`pz${i}`) - 0.5) * 1300)
      const j = 0.14 + podil(`pj${i}`) ** 3 * 0.5
      c.push(j * 0.7, j * 0.85, j)
    }
    this.scena.add(this.body(p, c, 2.2, true))
  }

  private body(p: number[], c: number[], vel: number, blizke: boolean): T.Points {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    const b = new T.Points(g, this.hmota({
      uniforms: { vel: { value: vel } },
      vertexShader: `attribute vec3 color;varying vec3 C;uniform float vel,uT,uV;void main(){
vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
float f=fract(position.x*7.31+position.z*3.17);C=color*(1.+.22*sin(uT*(.5+f)+f*40.));
gl_PointSize=vel*(uV/700.)*${blizke ? 'clamp(800./-v.z,.5,2.4)' : '(1.+smoothstep(.5,1.,color.g)*1.1)'};}`,
      fragmentShader: 'varying vec3 C;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(C*smoothstep(1.,.15,d),1.);}',
    }))
    b.frustumCulled = false
    b.renderOrder = 1
    this.zahodit.push(g)
    return b
  }

  /** území stran: pro každé dějství jednou upečená textura na jeho rovině */
  private postavUzemi(sum: T.Texture): void {
    const X = 1500, Z = 1200, MAX = 24
    for (const i of this.m.dejstvi) {
      const zde = this.m.soustavy.filter(s => s.dejstvi === i).slice(0, MAX)
      const pol = Array.from({ length: MAX }, (_, k) => new T.Vector4(zde[k]?.p[0] ?? 9e3, zde[k]?.p[2] ?? 9e3,
        zde[k] ? (['avalon', 'pomezi', 'kaledon', 'dorada'] as Strana[]).indexOf(vlastnik(zde[k])) : 0, zde[k]?.bocni ? 0.55 : 1))
      const b = Object.values(BARVY_STRAN).map(x => new T.Vector3(...barva(x)))
      const t = this.upec(this.v.telefon ? 768 : 1280, this.v.telefon ? 614 : 1024, `uniform sampler2D s;uniform vec4 p[${MAX}];uniform vec3 b[4];
void main(){vec2 w=(U-.5)*vec2(${X}.,-${Z}.);vec4 q=texture2D(s,w/900.),q2=texture2D(s,w/330.);
w+=(q.xy-.47)*150.+(q2.xy-.47)*34.;vec4 o=vec4(0.);
for(int i=0;i<${MAX};i++){vec2 d=(w-p[i].xy)/112.;float k=exp(-dot(d,d))*p[i].w;
o+=k*vec4(p[i].z<.5,abs(p[i].z-1.)<.5,abs(p[i].z-2.)<.5,p[i].z>2.5);}
float c=o.x+o.y+o.z+o.w;vec4 v=o*o*o;v/=max(1e-6,v.x+v.y+v.z+v.w);
vec3 bar=v.x*b[0]+v.y*b[1]+v.z*b[2]+v.w*b[3];
float px=max(fwidth(c),1e-5);float cara=1.-smoothstep(.8,2.4,abs(c-.3)/px);
float vlakna=.35+1.1*smoothstep(.3,.75,q2.r*.55+q.g*.5);
float vypln=smoothstep(.12,1.1,c)*vlakna;
gl_FragColor=vec4(bar*(vypln*.17+cara*.36),1.);}`, {
        s: { value: sum }, p: { value: pol }, b: { value: b },
      })
      const m = this.hmota({
        uniforms: { t: { value: t }, j: { value: 1 } },
        vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 U;uniform sampler2D t;uniform float j;void main(){gl_FragColor=vec4(texture2D(t,U).rgb*j,1.);}',
      })
      const g = new T.PlaneGeometry(X, Z).rotateX(-Math.PI / 2).translate(0, DEJSTVI[i].vyska - 26, 0)
      this.pridej(g, m, 2)
      this.uzemi.push({ m, i })
    }
  }

  /** mračna nad rovinou: jediná vrstva, která dává území objem */
  private oblaka(sum: T.Texture): void {
    const p: number[] = [], c: number[] = [], d: number[] = []
    const kolik = this.v.telefon ? 1 : 2
    for (const s of this.m.soustavy) {
      for (let k = 0; k < kolik; k++) {
        const f = (x: string): number => podil(`${s.id}${x}${k}`) - 0.5
        p.push(s.p[0] + f('a') * 170, s.p[1] + f('b') * 70 - 12, s.p[2] + f('c') * 150)
        c.push(...barva(BARVY_STRAN[vlastnik(s)]))
        d.push(75 + podil(s.id + k) * 75, podil(`o${s.id}${k}`), s.dejstvi)
      }
    }
    const g = this.ctverce({ iP: [p, 3], iC: [c, 3], iD: [d, 3] })
    this.pridej(g, this.hmota({
      uniforms: { s: { value: sum } },
      vertexShader: `attribute vec3 iP,iC,iD;varying vec2 U;varying vec3 C;varying float O;${JAS}void main(){U=position.xy;O=iD.y;C=iC*jas(iD.z);
vec4 v=viewMatrix*vec4(iP,1.);v.xy+=position.xy*iD.x;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 U;varying vec3 C;varying float O;uniform sampler2D s;uniform float uT;void main(){float r=length(U);if(r>1.)discard;
float a=texture2D(s,U*.22+O*7.+uT*.0011).r,b=texture2D(s,U*.5+O*3.-uT*.0016).g;
float k=smoothstep(1.,.1,r)*smoothstep(.34,.82,a*.7+b*.42);gl_FragColor=vec4(C*k*.15,1.);}`,
    }), 3)
  }

  private ctverce(a: Record<string, [number[], number]>): T.InstancedBufferGeometry {
    const g = new T.InstancedBufferGeometry()
    const z = new T.PlaneGeometry(2, 2)
    g.index = z.index
    g.setAttribute('position', z.attributes.position)
    for (const k in a) g.setAttribute(k, inst(...a[k]))
    return g
  }

  private pasy: T.Mesh | null = null

  /** trasy na výběr k jedné misi; její obvyklá trasa se nekreslí. Shader zůstává, mění se jen geometrie */
  nastavNabidku(mise: string | null, trasy: readonly NabidnutaTrasa[]): void {
    if (!this.pasy) return
    this.pasy.geometry.dispose()
    this.pasy.geometry = this.geometrieTras(mise, trasy)
  }

  /** koridory a fronta: pás natočený ke kameře, tloušťka v pixelech */
  private geometrieTras(mise: string | null, nabidka: readonly NabidnutaTrasa[]): T.BufferGeometry {
    const p: number[] = [], t: number[] = [], d: number[] = [], e: number[] = [], ix: number[] = []
    const pas = (b: Bod[], stav: number, dejstvi: number, sirka: number): void => {
      let delka = 0
      const od = p.length / 3
      b.forEach((x, i) => {
        const q = b[Math.min(b.length - 1, i + 1)], w = b[Math.max(0, i - 1)]
        if (i > 0) delka += Math.hypot(x[0] - w[0], x[1] - w[1], x[2] - w[2])
        for (const s of [-1, 1]) {
          p.push(...x); t.push(q[0] - w[0], q[1] - w[1], q[2] - w[2]); d.push(s, delka, stav, dejstvi); e.push(sirka, i / (b.length - 1))
        }
        if (i > 0) { const k = od + i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k) }
      })
    }
    for (const x of this.m.trasy) if (nabidka.length === 0 || x.do.id !== mise) pas(krivka(x.z.p, x.do.p, 28), STAV[x.stav], x.do.dejstvi, x.stav === 'ted' ? 11 : x.stav === 'hotovo' ? 9 : 6)
    for (const x of nabidka) pas(x.body, x.vybrana ? 2 : 5, x.dejstvi, x.vybrana ? 13 : 8)
    const f = fronta(this.m)
    if (f.length) pas(f, 4, this.m.ted!.dejstvi, 20)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('tecna', new T.Float32BufferAttribute(t, 3))
    g.setAttribute('d', new T.Float32BufferAttribute(d, 4))
    g.setAttribute('e', new T.Float32BufferAttribute(e, 2))
    g.setIndex(ix)
    return g
  }

  private trasy(): void {
    this.pasy = this.pridej(this.geometrieTras(null, []), this.hmota({
      side: T.DoubleSide,
      vertexShader: `attribute vec3 tecna;attribute vec4 d;attribute vec2 e;varying vec4 D;varying float J,K;uniform float uV,uW;${JAS}void main(){
D=d;J=jas(d.w);K=e.y;vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.),b=projectionMatrix*modelViewMatrix*vec4(position+normalize(tecna)*4.,1.);
vec2 s=vec2(uW,uV),v=normalize((b.xy/b.w-a.xy/a.w)*s+1e-5);a.xy+=vec2(-v.y,v.x)*d.x*e.x*2./s*a.w;gl_Position=a;}`,
      fragmentShader: `varying vec4 D;varying float J,K;uniform float uT;void main(){float v=D.x*D.x,l=D.y,s=D.z;
float jadro=exp(-v*34.),zar=exp(-v*5.)*(1.-v);vec3 c;
if(s<.5){float t=smoothstep(.62,.8,sin(l*.42)*.5+.5);c=vec3(.42,.52,.62)*jadro*t*.6;}
else if(s<1.5)c=vec3(.75,.68,1.)*(jadro*(.35+.35*step(.45,fract(l*.045-uT*.25)))+zar*.1);
else if(s<2.5){float t=smoothstep(.15,.5,fract(l*.04-uT*.55))*smoothstep(1.,.85,fract(l*.04-uT*.55));c=vec3(1.,.8,.36)*(jadro*(.35+.9*t)+zar*(.14+.2*t));}
else if(s<3.5){float b=pow(fract(l*.0065-uT*.09),18.);c=vec3(.36,.68,1.)*(jadro*.7+zar*.2)+vec3(.8,.92,1.)*b*(jadro+zar*.5);}
else if(s>4.5)c=vec3(.62,.82,1.)*(jadro*(.4+.45*step(.4,fract(l*.07)))+zar*.16);
else {float o=smoothstep(0.,.25,K)*smoothstep(1.,.75,K);float z=.5+.5*sin(l*.5);c=(vec3(1.,.42,.2)*(exp(-v*26.)*(.6+.4*z)+zar*.3))*o*(.85+.15*sin(uT*1.7));}
gl_FragColor=vec4(c*J,1.);}`,
    }), 4)
  }

  private soustavy(sum: T.Texture): void {
    const p: number[] = [], c: number[] = [], d: number[] = [], c2: number[] = [], pp: number[] = []
    this.m.soustavy.forEach((s, i) => {
      p.push(...s.p); c.push(...barva(this.v.barvy[i].hvezda))
      d.push(STAV[s.stav], s.dejstvi, podil(s.id), i)
      // dvě planety na soustavu, zamčené jednu
      for (let k = 0; k < (s.stav === 'zamcene' ? 1 : 2); k++) {
        pp.push(...s.p, 15 + k * 8.5)
        const b = hornina(barva(this.v.barvy[i].planeta))
        c2.push(...(k ? b.map(x => x * 0.4 + 0.26) : b), podil(`${s.id}p${k}`), k ? 2.3 : 3.9, STAV[s.stav], s.dejstvi, i)
      }
    })
    const a7: number[] = [], a4: number[] = []
    for (let i = 0; i < c2.length; i += 8) { a7.push(...c2.slice(i, i + 4)); a4.push(...c2.slice(i + 4, i + 8)) }
    const SKLON = `uniform float uVyber;vec3 e1,e2;void baze(float s){vec3 n=normalize(vec3(sin(s*40.)*.4,1.,cos(s*23.)*.35));e1=normalize(cross(n,vec3(0,0,1)));e2=cross(n,e1);}
float zv(float i,float s){return (abs(i-uVyber)<.5?1.45:abs(s-2.)<.5?1.25:1.)*(s<.5?.72:1.);}`

    // dráhy planet
    this.pridej(this.ctverce({ iP: [pp, 4], iC: [a7, 4], iD: [a4, 4] }), this.hmota({
      side: T.DoubleSide,
      vertexShader: `attribute vec4 iP,iC,iD;varying vec2 U;varying float J;varying vec3 C;${JAS}${SKLON}void main(){baze(iC.w);U=position.xy*1.1;
J=jas(iD.z)*(iD.y<.5?.22:.5);C=mix(vec3(.45,.7,1.),vec3(1.,.8,.4),float(abs(iD.y-2.)<.5));float r=iP.w*zv(iD.w,iD.y)*1.1;
gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+(e1*position.x+e2*position.y)*r,1.);}`,
      fragmentShader: `varying vec2 U;varying float J;varying vec3 C;void main(){float r=length(U),w=fwidth(r);
float k=1.-smoothstep(.4,1.5,abs(r-1.)/w);gl_FragColor=vec4(C*k*J*smoothstep(.35,.05,w),1.);}`,
    }), 5)

    // hvězdy
    this.pridej(this.ctverce({ iP: [p, 3], iC: [c, 3], iD: [d, 4] }), this.hmota({
      uniforms: { s: { value: sum } },
      vertexShader: `attribute vec3 iP,iC;attribute vec4 iD;varying vec2 U;varying vec4 D;varying vec3 C;varying float J,R;uniform float uV;${JAS}${SKLON}void main(){
U=position.xy;D=iD;C=iC;J=jas(iD.y);vec4 v=viewMatrix*vec4(iP,1.);float px=projectionMatrix[1][1]*uV*.5/-v.z;
R=max(46.*zv(iD.w,iD.x),(iD.x>1.5&&iD.x<2.5?24.:15.)*(uV/700.)*.9/px);v.xy+=position.xy*R;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 U;varying vec4 D;varying vec3 C;varying float J,R;uniform sampler2D s;uniform float uT;void main(){float r=length(U);if(r>1.)discard;
float z=step(D.x,.5),ted=float(abs(D.x-2.)<.5);float kot=.135;float q=r/kot;
float pov=texture2D(s,U*1.6+D.z*5.+uT*.004).g;float telo=1.-smoothstep(.93,1.05,q);
vec3 bila=mix(C,vec3(1.),.52);vec3 c=mix(bila*(1.02-.35*q*q)*(.82+.4*pov),C*(.55+.5*pov)*(1.-.4*q*q),z)*telo;
float zar=exp(-r*7.5)*1.05+exp(-r*3.2)*.2;float kraj=1.-smoothstep(.55,1.,r);
c+=C*zar*kraj*(1.-telo*.8)*mix(1.,.28,z)*(1.+.08*sin(uT*1.3+D.z*30.));
float hr=(exp(-abs(U.y)*70.)*exp(-abs(U.x)*4.5)+exp(-abs(U.x)*70.)*exp(-abs(U.y)*6.));c+=bila*hr*kraj*(1.-z)*(.35+.35*ted);
float vl=fract(uT*.32);c+=vec3(1.,.8,.36)*ted*(1.-smoothstep(0.,.05,abs(r-.25-vl*.7)))*(1.-vl)*.55;
gl_FragColor=vec4(c*J,1.);}`,
    }), 6)

    // planety: světlo dává jejich vlastní hvězda
    const kg = new T.SphereGeometry(1, 20, 14)
    const g = new T.InstancedBufferGeometry()
    g.index = kg.index
    g.setAttribute('position', kg.attributes.position)
    g.setAttribute('iP', inst(pp, 4)); g.setAttribute('iC', inst(a7, 4)); g.setAttribute('iD', inst(a4, 4))
    this.pridej(g, this.hmota({
      transparent: true, blending: T.NormalBlending, depthTest: true, depthWrite: true,
      vertexShader: `attribute vec4 iP,iC,iD;varying vec3 N,L,W,C;varying float J,Z;uniform float uT;${JAS}${SKLON}void main(){baze(iC.w);
float k=zv(iD.w,iD.y),a=iC.w*6.283+uT*.7/sqrt(iP.w);vec3 o=(e1*cos(a)+e2*sin(a))*iP.w*k;N=position;L=-normalize(o);C=iC.rgb;J=jas(iD.z);Z=step(iD.y,.5);
W=iP.xyz+o+position*iD.x*k;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      fragmentShader: `varying vec3 N,L,W,C;varying float J,Z;void main(){vec3 n=normalize(N),v=normalize(cameraPosition-W);
float d=(.42+.58*max(0.,dot(n,L)*.8+.2));float p=.92+.08*sin(n.y*11.+sin(n.x*5.)*.9);float f=pow(1.-max(0.,dot(n,v)),3.);
vec3 c=C*p*(d*1.7+.12)+vec3(.4,.65,1.)*f*(d+.06)*.8;gl_FragColor=vec4(mix(c,c*.4,Z),smoothstep(0.,.35,J));}`,
    }), 7)
  }

  /** svislý paprsek nad soustavou, kam se letí */
  private majak(): void {
    const t = this.m.ted
    if (!t) return
    this.pridej(new T.PlaneGeometry(2, 1).translate(0, 0.5, 0), this.hmota({
      side: T.DoubleSide, uniforms: { c: { value: new T.Vector3(...t.p) }, a: { value: t.dejstvi } },
      vertexShader: `uniform vec3 c;uniform float a;varying vec2 U;varying float J;${JAS}void main(){U=vec2(position.x,position.y);J=jas(a);
vec4 v=viewMatrix*vec4(c+vec3(0.,position.y*150.,0.),1.);v.x+=position.x*7.;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 U;varying float J;uniform float uT;void main(){float k=exp(-U.x*U.x*22.)+exp(-U.x*U.x*4.)*.25*(1.-abs(U.x));
float v=pow(1.-U.y,1.7)*(.75+.25*sin(U.y*26.-uT*3.));gl_FragColor=vec4(vec3(1.,.8,.38)*k*v*J*.75,1.);}`,
    }), 8)
  }

  // ---------- běh ----------

  velikost(p: Platno, rozliseni: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, rozliseni)
    this.r.setPixelRatio(dpr)
    this.r.setSize(p.w, p.h, false)
    this.u.uV.value = p.h * dpr
    this.u.uW.value = p.w * dpr
    this.dpr = dpr
    this.kamera.aspect = p.w / p.h
    const s = posun(p)
    this.kamera.setViewOffset(p.w, p.h, -s.x, -s.y, p.w, p.h)
  }

  private dpr = 1

  kresli(v: Pohled, cas: number, jas: readonly number[], vyber: number): void {
    const o = oko(v)
    this.kamera.position.set(...o)
    this.kamera.lookAt(v.x, v.y, v.z)
    this.nebe.position.set(...o)
    this.u.uT.value = cas
    this.u.uVyber.value = vyber
    jas.forEach((j, i) => { this.u.uJas.value[i] = j })
    for (const x of this.uzemi) x.m.uniforms.j.value = jas[x.i]
    this.r.render(this.scena, this.kamera)
  }

  /** počká, až grafika snímek opravdu dokreslí (měření rychlosti) */
  dokresli(): void {
    const gl = this.r.getContext()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  }

  zlikviduj(): void {
    for (const z of this.zahodit) z.dispose()
    this.pasy?.geometry.dispose()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
