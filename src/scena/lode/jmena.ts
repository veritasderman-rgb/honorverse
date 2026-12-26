/**
 * Živá flotila ve scéně: lodě se jménem mají jméno na boku, jizvy po starých bitvách a záplaty, hlavní vlajková loď zlaté pruhy
 * a světla na hřbetě. Všechno jsou obtisky promítané podle hloubky obrazu: jedno vykreslení pro celou flotilu, barvu trupu jen
 * násobí, takže na nich sedí světlo i stíny. Kreslí se v kvalitě 2 a jen zblízka. Bez pojmenovaných lodí nevzniká nic.
 */
import * as T from 'three'
import type { Lod } from '../../flotila/typy'
import type { Smer } from '../../jadro/typy'
import type { Cary } from '../boj/cary'
import { otisk } from '../fyzika/nahoda'
import { GLSL_HLOUBKA, GLSL_KVAT, type Sdilene } from '../sdilene'
import type { Flotila } from './flotila'
import { sum } from './formace'

const JMENO = 0, SPALENINA = 1, ZAPLATA = 2, PRUH = 3, ZNAK = 4
const NEJVIC = 680, KROK = 24, RADKU = 32, JIZEV = 8
/** Obtisk v osách lodi: střed, směr ven, směr textu, poloviční šířka, výška, hloubka, druh, semínko (u jména řádek písma). */
interface Obtisk { c: number[]; n: number[]; t: number[]; w: number; h: number; d: number; druh: number; s: number }
export interface Zaznam { lod: Lod; svaz: string; j: number; jizev: number; radek: number; obtisky: Obtisk[] | null; hrbet: number[] | null }

/** Výškové mapy trupu ze čtyř stran: kde je povrch, zjistí jediným pohledem do pole. */
class Povrch {
  static readonly Z = 160; static readonly A = 72
  private m = [0, 1, 2, 3].map(() => new Float32Array(Povrch.Z * Povrch.A).fill(-1)); private barveno = [0, 1, 2, 3].map(() => new Uint8Array(Povrch.Z * Povrch.A))
  constructor(g: T.BufferGeometry) {
    const p = g.attributes.position.array, ix = g.index?.array, n = ix ? ix.length : p.length / 3, h = 1 / Povrch.Z, dat = g.attributes.data, bar = g.attributes.barva
    for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2]
      const k = Math.min(200, Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, wz), Math.hypot(ux - vx, uy - vy, uz - wz)) / (h * 0.8))))
      const vz = ix ? ix[t] : t, nat = (dat?.getX(vz) ?? 0) > 0.5 || (bar?.getW(vz) ?? 0) > 0.02 ? 1 : 0   // pruh v barvě strany nebo okno
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i / k, v = j / k, x = p[a] + ux * u + vx * v, y = p[a + 1] + uy * u + vy * v, z = p[a + 2] + uz * u + wz * v
        this.zapis(0, z, y, x, nat); this.zapis(1, z, y, -x, nat); this.zapis(2, z, x, y, nat); this.zapis(3, z, x, -y, nat)
      }
    }
  }
  private i(z: number, a: number) { const X = Math.floor((z + 0.5) * Povrch.Z), Y = Math.floor(a * Povrch.Z + Povrch.A / 2); return X < 0 || Y < 0 || X >= Povrch.Z || Y >= Povrch.A ? -1 : Y * Povrch.Z + X }
  private zapis(s: number, z: number, a: number, v: number, nat: number) { const i = this.i(z, a); if (i >= 0 && v > this.m[s][i]) { this.m[s][i] = v; this.barveno[s][i] = nat } }
  /** Vzdálenost povrchu od osy lodi; strana 0 vpravo, 1 vlevo, 2 nahoře, 3 dole; -1 = nic tam není. */
  kde(strana: number, z: number, a: number) { const i = this.i(z, a); return i < 0 ? -1 : this.m[strana][i] }
  /** Jaký díl pásu kolem lodi už nese nátěr v barvě strany (0 až 4). */
  natreno(z: number, w: number) { let r = 0; for (let s = 0; s < 4; s++) { let n = 0, c = 0; for (let i = -2; i <= 2; i++) for (let y = 0; y < Povrch.A; y++) { const k = this.i(z + (i / 2) * w, (y + 0.5 - Povrch.A / 2) / Povrch.Z); if (k >= 0 && this.m[s][k] > -0.9) { n++; c += this.barveno[s][k] } } r += n ? c / n : 0 } return r }
  /** Rovina proložená obdélníkem: výška středu, sklon podél lodi a napříč, chyba (nerovnost, díry, cizí nátěr). */
  rovina(s: number, z: number, a: number, w: number, h: number): [number, number, number, number] {
    let n = 0, m = 0, mimo = 0, nat = 0, sz = 0, sa = 0, zz = 0, aa = 0
    for (let i = -5; i <= 5; i++) for (let j = -2; j <= 2; j++) { const dz = (i / 5) * w, da = (j / 2) * h, k = this.i(z + dz, a + da), v = k < 0 ? -1 : this.m[s][k]; if (v < 0.005) { if (++mimo > 25) return [0, 0, 0, 9]; continue } nat += this.barveno[s][k]; m += v; sz += v * dz; sa += v * da; zz += dz * dz; aa += da * da; VZ[n++] = dz; VZ[n++] = da; VZ[n++] = v }
    const N = n / 3; m /= N; const p = sz / Math.max(1e-9, zz), q = sa / Math.max(1e-9, aa); let e = 0, x = 0; for (let i = 0; i < n; i += 3) { const o = Math.abs(VZ[i + 2] - m - p * VZ[i] - q * VZ[i + 1]); e += o * o; if (o > x) x = o }
    return [m, p, q, Math.sqrt(e / N) * 0.7 + x * 0.3 + mimo * 0.004 + (nat / N) * 0.05]
  }
}
const VZ = new Float32Array(165)
const povrchy = new WeakMap<T.BufferGeometry, Povrch>()
interface Misto { Z: number; A: number; H: number; F: number[] }
const mista = new WeakMap<T.BufferGeometry, Map<number, Misto>>()
/** Největší písmo, které se na bok vejde rovně; výsledek platí pro třídu lodi a délku jména, hledá se tedy jen párkrát. */
function mistoJmena(g: T.BufferGeometry, p: Povrch, s: number, pom: number): Misto {
  let c = mista.get(g); if (!c) mista.set(g, (c = new Map())); const kl = Math.ceil(pom * 10) * 2 + s, P = Math.ceil(pom * 10) / 10; let N = c.get(kl); if (N) return N
  let nej = 1e9; N = { Z: 0, A: 0, H: 0.011, F: [0.05, 0, 0] }
  for (const h of [0.036, 0.030, 0.025, 0.020, 0.015, 0.011]) {
    for (let iz = -36; iz <= 30; iz += 3) for (let ia = -9; ia <= 9; ia++) {
      let [m, u, q, r] = p.rovina(s, iz / 100, ia / 100, h * 8 * P, h * 0.9); if (Math.abs(q) > 2.4 || Math.abs(u) > 0.5) continue
      const k = 1 / Math.hypot(1, q, u); if (k < 0.9) { [m, u, q, r] = p.rovina(s, iz / 100, ia / 100, h * 8 * P, h * k); r *= k }   // na šikmém boku zabere písmo na výšku méně
      const v = r + Math.abs(q) * 0.0012 + Math.abs(iz / 100 + 0.08) * 0.003; if (v < nej) { nej = v; N = { Z: iz / 100, A: ia / 100, H: h, F: [m, u, q] } }
    }
    if (nej < 0.0045) break
  }
  c.set(kl, N); return N
}
const povrch = (g: T.BufferGeometry) => { let p = povrchy.get(g); if (!p) povrchy.set(g, (p = new Povrch(g))); return p }
const OSY = [{ n: [1, 0, 0], t: [0, 0, -1] }, { n: [-1, 0, 0], t: [0, 0, 1] }, { n: [0, 1, 0], t: [0, 0, -1] }, { n: [0, -1, 0], t: [0, 0, -1] }]
const bod = (s: number, z: number, a: number, v: number) => (s === 0 ? [v, a, z] : s === 1 ? [-v, a, z] : s === 2 ? [a, v, z] : [a, -v, z])

export class Jmena {
  readonly sit: T.Mesh
  /** pojmenované lodě, které ve scéně jsou; podle čísla lodi ve flotile */
  readonly zaznamy: Zaznam[] = []
  private kdo = new Int16Array(0); private lode: Lod[] = []; private verze = -1
  private data = new Float32Array(NEJVIC * KROK); private buf = new T.InstancedInterleavedBuffer(this.data, KROK, 1).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer; private geo = new T.InstancedBufferGeometry(); private n = 0
  private pismo: T.CanvasTexture; private platno = document.createElement('canvas'); private pomery = new Float32Array(RADKU); private mat: T.ShaderMaterial
  constructor(sd: Sdilene, sumT: T.Texture, private fl: Flotila, private zare: Cary) {
    this.platno.width = 1024; this.platno.height = 1024
    this.pismo = new T.CanvasTexture(this.platno); this.pismo.anisotropy = 8; this.pismo.colorSpace = T.NoColorSpace
    const k = new T.BoxGeometry(2, 2, 2); this.geo.setAttribute('position', k.attributes.position); this.geo.setIndex(k.index)
    ;['iA', 'iQ', 'iC', 'iN', 'iT', 'iW'].forEach((j, i) => this.geo.setAttribute(j, new T.InterleavedBufferAttribute(this.buf, 4, i * 4)))
    this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: T.BackSide,
      blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      uniforms: { uHloubka: sd.uHloubka, uHlP: sd.uHlP, uSum: { value: sumT }, uPis: { value: this.pismo } },
      // iA loď + měřítko, iQ natočení, iC střed + druh, iN ven + semínko, iT směr textu + síla (u jména sešlost trupu), iW poloviční rozměry
      vertexShader: /* glsl */ `attribute vec4 iA,iQ,iC,iN,iT,iW; flat varying vec4 vA,vQ,vC,vN,vT,vW; varying vec4 vP; ${GLSL_KVAT}
void main(){ vA=iA;vQ=iQ;vC=iC;vN=iN;vT=iT;vW=iW; vec3 b=cross(iN.xyz,iT.xyz), p=iC.xyz+iT.xyz*position.x*iW.x+b*position.y*iW.y+iN.xyz*position.z*iW.z; vec3 w=otoc(iQ,p*iA.w)+iA.xyz; vP=vec4(w,-(viewMatrix*vec4(w,1.)).z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: /* glsl */ `flat varying vec4 vA,vQ,vC,vN,vT,vW; varying vec4 vP; uniform sampler2D uSum,uPis; ${GLSL_KVAT}${GLSL_HLOUBKA}
float has(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float z=hloubkaZ(gl_FragCoord.xy); if(z>1e8) discard;
  vec3 w=cameraPosition+(vP.xyz-cameraPosition)*(z/vP.w), l=otoc(vec4(-vQ.xyz,vQ.w),w-vA.xyz)/vA.w;   // bod povrchu v osách lodi
  vec3 d=l-vC.xyz, b=cross(vN.xyz,vT.xyz); vec2 u=vec2(dot(d,vT.xyz),dot(d,b))/vW.xy; float hl=dot(d,vN.xyz)/vW.z;
  if(max(max(abs(u.x),abs(u.y)),abs(hl))>1.) discard;
  vec3 n=otoc(vec4(-vQ.xyz,vQ.w),normalize(cross(dFdx(w),dFdy(w))+vec3(1e-9))); float kolmo=smoothstep(.25,.6,dot(n,vN.xyz)), s=vN.w; vec3 f=vec3(1.); int k=int(vC.w+.5);
  vec2 q=u*vW.xy; vec4 sm=texture2D(uSum,q*5.3+s*.37), sj=texture2D(uSum,q*21.+s*.71);
  if(k==${JMENO}){ // tmavá barva na světlém podkladu (čím sešlejší trup, tím světlejší), tenký lem, oprýskaná
    vec2 t=vec2((u.x*.5+.5)*vW.w,(u.y*.5+.5)); vec2 a=texture2D(uPis,vec2(mod(s,2.)*.5+t.x*.5,1.-(floor(s*.5)+1.-t.y)/${RADKU / 2}.)).rg;
    float ot=smoothstep(.20,.34,sj.r*.6+sm.g*.4); vec2 kr=1.-abs(u); float des=smoothstep(.0,.05,kr.x)*smoothstep(.0,.30,kr.y)*smoothstep(.16,.30,sj.g*.5+sm.r*.5); f=vec3(1.+(.12+1.5*vT.w)*des); f*=mix(vec3(1.),vec3(1.32,1.30,1.25),a.g*(1.-a.r)); f=mix(f,vec3(.075,.085,.11),a.r*(.45+.55*ot)); f=mix(vec3(1.),f,kolmo);
  } else if(k==${SPALENINA}){ // zčernalý plech, v něm díra a paprsky odletělého kovu
    float r=length(u), uh=atan(u.y,u.x), pap=texture2D(uSum,vec2(uh*.62,s*.13)).r, k1=smoothstep(1.,.12,r+(sm.r-.5)*.75+(pap-.5)*.55), dira=smoothstep(.30,.16,r+(sj.g-.5)*.22);
    f=mix(vec3(1.),vec3(.20,.185,.175),k1*.92); f=mix(f,vec3(.05),dira); f+=vec3(.45,.40,.34)*smoothstep(.10,.0,abs(r-.30-(sj.g-.5)*.2))*(1.-dira)*step(.45,sj.b); f=mix(vec3(1.),f,vT.w*max(kolmo,.35));
  } else if(k==${ZAPLATA}){ // přivařené plechy: každý jiný odstín, svary a nýty po okraji
    vec2 m=vec2(3.,2.), g=(u*.5+.5)*m; g.x+=(has(vec2(floor(g.y),s))-.5)*.8; vec2 b_=floor(g), x=fract(g); float h1=has(b_+s*3.7), je=step(.24,h1)*step(0.,b_.x)*step(b_.x,m.x-1.), o=min(min(x.x,1.-x.x)*1.6,min(x.y,1.-x.y));
    float vyb=fract(h1*7.+s); vec3 c=vyb<.42?vec3(1.02,.50,.30):vyb<.70?vec3(1.42,1.38,1.28):vyb<.86?vec3(.58,.64,.52):vec3(.50,.56,.68); c*=.82+.36*sm.b;
    float svar=smoothstep(.10,.04,o); vec2 ny=fract(x*vec2(7.,5.))-.5; float nyt=smoothstep(.30,.18,length(ny))*step(o,.17)*step(.09,o); f=mix(c,vec3(.34,.32,.31)*(.7+.9*sj.r),svar); f*=1.-.4*nyt; f=mix(vec3(1.),f,je*vT.w*kolmo);
  } else if(k==${PRUH}){ float o=1.-abs(u.x); f=mix(vec3(1.42,.90,.20)*(.88+.24*sj.r),vec3(.16,.13,.09),smoothstep(.16,.08,o)); }
  else { // znak vlajkové lodi: hvězda v kruhu
    float r=length(u), uh=atan(u.x,u.y), hr=mix(.34,.80,pow(abs(mod(uh/6.28318*5.,1.)*2.-1.),1.25)); float a=smoothstep(.02,-.02,r-hr), kr=smoothstep(.05,.02,abs(r-.90)); f=mix(vec3(1.),vec3(1.5,.95,.20),max(a,kr)*kolmo); f=mix(f,vec3(.22,.2,.2),smoothstep(.86,.82,r)*(1.-a)*.75*kolmo); }
  gl_FragColor=vec4(f,1.);
}`,
    })
    this.sit = new T.Mesh(this.geo, this.mat); this.sit.frustumCulled = false; this.sit.renderOrder = 2; this.sit.visible = false
  }

  nastav(l: Lod[]) { this.lode = l; this.verze = -1; this.obnov() }
  /** Najde lodě ve flotile; práce je jen při změně sestavy. */
  obnov() {
    if (this.verze === this.fl.verze) return
    this.verze = this.fl.verze; this.zaznamy.length = 0; this.kdo = new Int16Array(this.fl.n).fill(-1)
    for (const l of this.lode) {
      const s = this.fl.podle.get(l.svaz); if (!s || l.index < 0 || l.index >= s.n || this.zaznamy.length >= RADKU || this.kdo[s.start + l.index] >= 0) continue
      this.kdo[s.start + l.index] = this.zaznamy.length; this.zaznamy.push({ lod: l, svaz: s.id, j: s.start + l.index, jizev: Math.min(JIZEV, l.jizvy.length), radek: this.zaznamy.length, obtisky: null, hrbet: null })
    }
    this.fl.jmenovite = this.zaznamy.length ? this : null; if (!this.zaznamy.length) { this.sit.visible = false; return }
    this.napis(); void document.fonts?.load('48px "VA Anton"', 'ŽÁR').then(() => this.napis(), () => {})
  }
  zaznam(j: number): Zaznam | null { const k = this.kdo[j]; return k >= 0 ? this.zaznamy[k] : null }
  vSvazu(svaz: string) { return this.zaznamy.filter((z) => z.svaz === svaz) }

  private napis() {
    const c = this.platno.getContext('2d')!; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); c.globalCompositeOperation = 'lighter'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = '700 44px "VA Anton", "Arial Narrow", Impact, sans-serif'
    for (const z of this.zaznamy) {
      const t = z.lod.jmeno.toUpperCase(), x = (z.radek % 2) * 512 + 10, y = Math.floor(z.radek / 2) * 64 + 33; (c as unknown as { letterSpacing: string }).letterSpacing = '3px'
      const w = Math.min(492, c.measureText(t).width); this.pomery[z.radek] = (w + 20) / 512; c.lineWidth = 6; c.strokeStyle = '#0f0'; c.strokeText(t, x, y, 492); c.fillStyle = '#f00'; c.fillText(t, x, y, 492); z.obtisky = null
    }
    this.pismo.needsUpdate = true
  }

  /** Kam co patří: rovné místo na boku pro jméno, jizvy podle směru, odkud rány přišly. Stejná loď dostane vždy totéž. */
  private rozvrhni(z: Zaznam, g: T.BufferGeometry): Obtisk[] {
    const p = povrch(g), ven: Obtisk[] = [], S = otisk(z.lod.id, z.lod.jmeno), pom = this.pomery[z.radek], mj: number[][] = []
    for (const s of [0, 1]) {
      const { Z, A, H, F } = mistoJmena(g, p, s, pom); mj.push([Z, A, H * 8 * pom, H])
      // text leží v šikmé ploše boku: osa ven je kolmá k proložené rovině
      const z_ = s ? -1 : 1, N = V1.set(z_, -F[2], -F[1]).normalize().toArray(), t = V2.set(0, 0, -z_)
      t.addScaledVector(V1, -t.dot(V1)).normalize()
      ven.push({ c: bod(s, Z, A, F[0]), n: N, t: t.toArray(), w: H * 8 * pom, h: H, d: 0.03, druh: JMENO, s: z.radek })
    }
    const STRANY: Record<Smer, number[]> = { celo: [0, 1, 2], bok: [0, 1], zad: [0, 1, 2, 3], shora: [2], zdola: [3] }, j = z.lod.jizvy.slice(-JIZEV)
    j.forEach((x, i) => {
      const k = otisk(S, x.smer, x.kde, x.kolo, z.lod.jizvy.length - j.length + i), r = (n: number) => sum(k & 0xffff, n + (k >>> 16) % 997), str = STRANY[x.smer], s = str[Math.floor(r(1) * str.length)]
      const R = 0.040 + 0.040 * r(4); let Z = 0, A = 0, v = -1, zas = true; for (let q = 0; q < 24 && (v < 0.012 || zas); q++) { const a = r(10 + q * 2), b = r(11 + q * 2); Z = x.smer === 'celo' ? -0.46 + a * 0.2 : x.smer === 'zad' ? 0.22 + a * 0.2 : -0.32 + a * 0.62; A = (b - 0.5) * (s > 1 ? 0.13 : 0.09); v = p.kde(s, Z, A); zas = s < 2 && Math.abs(Z - mj[s][0]) < mj[s][2] + R * 0.8 && Math.abs(A - mj[s][1]) < mj[s][3] + R * 0.6 }   // jméno zůstane čitelné
      if (v < 0.012) return
      const u = r(3) * 6.283, o = OSY[s], c = Math.cos(u), q = Math.sin(u), b = [o.n[1] * o.t[2] - o.n[2] * o.t[1], o.n[2] * o.t[0] - o.n[0] * o.t[2], o.n[0] * o.t[1] - o.n[1] * o.t[0]], stara = i < j.length - 2
      ven.push({ c: bod(s, Z, A, v), n: o.n, t: o.t.map((e, n) => e * c + b[n] * q), w: R * (stara ? 0.8 : 1), h: R * (stara ? 0.7 : 0.85), d: 0.03, druh: SPALENINA, s: 1 + r(5) * 40 })
      if (stara || r(6) < 0.35) { const e = r(7) < 0.5 ? 1 : -1; ven.push({ c: bod(s, Z + (r(8) - 0.5) * R * 0.5, A, v), n: o.n, t: o.t.map((y) => y * e), w: R * (0.75 + 0.35 * r(9)), h: R * 0.52, d: 0.03, druh: ZAPLATA, s: 1 + r(12) * 40 }) }
    })
    if (z.lod.vlajkova) {
      // pruhy vedle jména a mimo nátěr v barvě strany, hvězda na nejrovnějším kusu hřbetu mezi nimi
      const pr = [[-0.30, -0.18], [0.10, 0.42]].map(([a, b]) => { let n = 1e9, V = a; for (let Z = a; Z <= b; Z += 0.02) { const v = p.natreno(Z, 0.02) + mj.reduce((q, m) => q + (Math.abs(Z - m[0]) < m[2] + 0.02 ? 3 : 0), 0) + Math.abs(Z - (a + b) / 2) * 0.3; if (v < n) { n = v; V = Z } } return V })
      for (const Z of pr) ven.push({ c: [0, 0, Z], n: [0, 1, 0], t: [0, 0, -1], w: 0.013, h: 0.6, d: 0.6, druh: PRUH, s: 0 })
      let nej = 1e9, Z = 0, F = [0.05, 0, 0]; for (let i = -40; i <= 40; i += 1) { const f = p.rovina(2, i / 100, 0, 0.034, 0.034), v = f[3] + pr.reduce((q, P) => q + (Math.abs(P - i / 100) < 0.055 ? 1 : 0), 0); if (v < nej) { nej = v; Z = i / 100; F = f } }
      if (nej < 0.02) { V1.set(0, 1, -F[1]).normalize(); ven.push({ c: [0, F[0], Z], n: V1.toArray(), t: [1, 0, 0], w: 0.034, h: 0.034, d: 0.03, druh: ZNAK, s: 0 }) }
    }
    z.hrbet = [-0.40, -0.30, -0.20, -0.10, 0, 0.10, 0.20, 0.30].flatMap((Z) => { let v = -1; for (const a of [-0.012, 0, 0.012]) v = Math.max(v, p.kde(2, Z, a)); return v > -0.9 ? [v, Z] : [] }); return ven
  }

  // ---- voláno z Flotila.vykresli ----
  zacni() { this.n = 0 }
  /** Od kolika jizev loď viditelně sešla: nejmenší poškození pro materiál (saze a slabší světla). */
  opotrebeni(j: number) { const k = this.kdo[j]; if (k < 0) return 0; const n = this.zaznamy[k].jizev; return n < 2 ? 0 : Math.min(0.72, 0.14 * n) }
  /** Loď nebo její kus zblízka: přidá obtisky. */
  pridej(j: number, x: number, y: number, z: number, M: number, qx: number, qy: number, qz: number, qw: number, g: T.BufferGeometry, px: number, cas: number, ziva: boolean) {
    const k = this.kdo[j]; if (k < 0) return
    const r = this.zaznamy[k]; r.obtisky ??= this.rozvrhni(r, g)
    if (ziva && r.lod.vlajkova && r.hrbet) this.svetla(r.hrbet, x, y, z, M, qx, qy, qz, qw, cas, px)
    if (px < 40) return
    const D = this.data
    for (const o of r.obtisky) {
      if (this.n >= NEJVIC) return
      const a = this.n++ * KROK; D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = M; D[a + 4] = qx; D[a + 5] = qy; D[a + 6] = qz; D[a + 7] = qw
      D[a + 8] = o.c[0]; D[a + 9] = o.c[1]; D[a + 10] = o.c[2]; D[a + 11] = o.druh; D[a + 12] = o.n[0]; D[a + 13] = o.n[1]; D[a + 14] = o.n[2]; D[a + 15] = o.s
      D[a + 16] = o.t[0]; D[a + 17] = o.t[1]; D[a + 18] = o.t[2]; D[a + 19] = o.druh === JMENO ? this.opotrebeni(j) : 1; D[a + 20] = o.w; D[a + 21] = o.h; D[a + 22] = o.d; D[a + 23] = this.pomery[r.radek]
    }
  }
  /** Zlatá světla na hřbetě hlavní lodi: běží od zádi k přídi, v dálce drží velikost. */
  private svetla(h: number[], x: number, y: number, z: number, M: number, qx: number, qy: number, qz: number, qw: number, cas: number, px: number) {
    KV.set(qx, qy, qz, qw); const w = Math.max(M * 0.007, M * 1.5 / Math.max(8, px)), n = h.length / 2
    for (let i = 0; i < n; i++) { V1.set(0, h[i * 2] + 0.007, h[i * 2 + 1]).multiplyScalar(M).applyQuaternion(KV); const f = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(cas * 3 + i * 0.9), 4); this.zare.pridej(x + V1.x, y + V1.y, z + V1.z, x + V1.x, y + V1.y + 0.01, z + V1.z, w, 1, 0.72, 0.22, 1.5 * f) }
  }
  hotovo(kvalita: number) {
    this.sit.visible = kvalita === 2 && this.n > 0; this.geo.instanceCount = this.n
    if (this.sit.visible) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * KROK); this.buf.needsUpdate = true }
  }
  znicit() { this.geo.dispose(); this.mat.dispose(); this.pismo.dispose() }
}
const KV = new T.Quaternion(), V1 = new T.Vector3(), V2 = new T.Vector3()
