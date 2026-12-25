/**
 * Tělesa pro mapu systému (a pozadí): skutečné planety a měsíce ze skutečných map, vymyšlené světy ze semínka,
 * slunce, shluk kamenů, kolo úlomků a mlhovina. Jediný vstup je vytvorTeleso().
 * Výstup je lineární HDR (GLSL_KONEC); nic velkého průhledného nezapisuje hloubku a nic nespoléhá na pevné near/far.
 */
import * as T from 'three'
import { GLSL_KONEC, sumovaTextura } from '../sdilene'
import { jednobarevna, mala, ostra } from '../svet/planeta-mapy'

export type Kvalita = 0 | 1 | 2
export type DruhVzhledu = 'slunce' | 'zeme' | 'mars' | 'jupiter' | 'saturn' | 'mesic' | 'plynny' | 'ledovy' | 'poustni' | 'oceansky' | 'lavovy' | 'mrtvy' | 'pas' | 'prstenec' | 'mlhovina'
export interface Teleso3D {
  /** polohu nastavuje volající; poloměr je už uvnitř */
  objekt: T.Object3D
  /** první mapy jsou v grafice */
  hotovo: Promise<void>
  /** slunce = světová poloha slunce (u slunce samotného se nepoužije) */
  snimek(dt: number, slunce: T.Vector3, kamera: T.PerspectiveCamera): void
  /** čím těleso svítí na okolí (u slunce barva světla, jinak bílá) */
  barvaSvetla: T.Color
  znicit(): void
}

/* ───────────────────────── společné ───────────────────────── */

const CTI = `vec2 uvK(vec3 n){ return vec2(atan(n.x,n.z)*.15915494+.5,.5-asin(clamp(n.y,-1.,1.))*.31830989); }
vec4 cti(sampler2D t,vec2 u){ vec2 a=vec2(fract(u.x+.5)-.5,u.y); vec2 dx=dFdx(u),dy=dFdy(u); if(abs(dx.x)+abs(dy.x)>.4){ dx=dFdx(a); dy=dFdy(a); } return textureGrad(t,u,dx,dy); }`
const VS = 'varying vec3 vL,vW,vN; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }'
const VS_SVET = 'varying vec3 vL,vW,vN; varying mat3 vMat; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vMat=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz)); vN=vMat*normal; gl_Position=projectionMatrix*viewMatrix*w; }'
const troj = () => new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))

function cislo(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
function nahoda(s: number) { let a = s >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function uklid(o: T.Object3D) {
  o.traverse((x) => { const m = x as T.Mesh; m.geometry?.dispose(); const ma = m.material as T.Material | T.Material[] | undefined; if (Array.isArray(ma)) ma.forEach((q) => q.dispose()); else ma?.dispose() })
  o.removeFromParent()
}
/** bod na jednotkové kouli; délka k východu, 0° = +z (tak leží i mapy) */
const smer = (sirka: number, delka: number) => { const a = sirka * T.MathUtils.DEG2RAD, o = delka * T.MathUtils.DEG2RAD; return new T.Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)) }
const px = new T.Vector2()
/** kolik obrazových bodů má jednotka délky ve vzdálenosti 1 */
const meritko = (r: T.WebGLRenderer, k: T.PerspectiveCamera) => (r.getDrawingBufferSize(px).y * k.projectionMatrix.elements[5]) / 2

/* ───────────────────────── šum v grafice (pečení map) ───────────────────────── */

export const SUM = `
float h1(uvec3 p){ p=p*uvec3(1597334673u,3812015801u,2798796415u); uint q=(p.x^p.y^p.z)*1597334673u; return float(q>>8u)*(1./16777215.); }
vec3 h3(vec3 p){ uvec3 q=uvec3(ivec3(floor(p))+1000); return vec3(h1(q),h1(q+uvec3(71u,13u,5u)),h1(q+uvec3(3u,97u,31u))); }
float n3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); uvec3 q=uvec3(ivec3(i)+1000);
 return mix(mix(mix(h1(q),h1(q+uvec3(1u,0u,0u)),f.x),mix(h1(q+uvec3(0u,1u,0u)),h1(q+uvec3(1u,1u,0u)),f.x),f.y), mix(mix(h1(q+uvec3(0u,0u,1u)),h1(q+uvec3(1u,0u,1u)),f.x),mix(h1(q+uvec3(0u,1u,1u)),h1(q+uvec3(1u,1u,1u)),f.x),f.y),f.z); }
float fbm(vec3 p,int o){ float s=0.,a=.5,m=0.; for(int i=0;i<o;i++){ s+=a*n3(p); m+=a; p=p*2.03+7.13; a*=.52; } return s/m; }
/** nejbližší a druhý nejbližší střed buňky: praskliny ledu, lávové kry, granule */
vec3 bunky(vec3 p){ vec3 i=floor(p),f=p-i; float a=8.,b=8.,id=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 o=vec3(x,y,z),h=h3(i+o); float d=length(o+h-f); if(d<a){ b=a; a=d; id=h.x; } else if(d<b) b=d; } return vec3(a,b,id); }
/** jedna velikost kráterů: x = výška, y = světlý vyvrženec */
vec2 krat(vec3 n,float f,float hust,float z){ vec3 p=n*f,i=floor(p); vec2 s=vec2(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){ vec3 b=i+vec3(x,y,k),h=h3(b+z); if(h.x>hust) continue; float R=.15+.33*h.y*h.y, d=length(p-b-h3(b+z+37.))/R; if(d>2.4) continue;
 float dno=smoothstep(1.,.5,d), val=exp(-pow((d-1.)*4.,2.)); s.x+=(val*.55-dno*.8)*sqrt(R); s.y+=val*.3*h.z+exp(-max(0.,d-1.)*2.5)*step(1.,d)*step(.85,h.z)*(.3+.7*n3(p*7.))*.8; } return s; }
`

/** Spočítá equirektangulární mapu jednou v grafice; bod na kouli = n. */
export function upec(r: T.WebGLRenderer, sirka: number, telo: string, uniformy: Record<string, T.IUniform>): T.WebGLRenderTarget {
  const c = new T.WebGLRenderTarget(sirka, sirka / 2, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false })
  c.texture.wrapS = T.RepeatWrapping; c.texture.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy())
  const m = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: uniformy, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    // řádek 0 textury je dole; čtení má v = 0 na severu, proto se šířka počítá odspodu
    fragmentShader: `varying vec2 vU; ${SUM}\n${telo}\nvoid main(){ float la=(.5-vU.y)*3.14159265, lo=(vU.x-.5)*6.2831853; gl_FragColor=mapa(vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo))); }`,
  })
  const s = new T.Scene(), q = new T.Mesh(troj(), m); q.frustumCulled = false; s.add(q)
  const pred = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; r.setRenderTarget(c); r.render(s, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); r.setRenderTarget(pred); r.autoClear = ac
  m.dispose(); q.geometry.dispose(); return c
}

/* ───────────────────────── tělesa bez vzduchu (měsíce, mrtvé světy) ───────────────────────── */

const FS_SKALA = `
uniform vec3 uSl,uMlha; uniform sampler2D uMapa,uVys; uniform float uRel,uOpar,uPecene; uniform vec4 uHorko[5]; uniform float uCas; varying vec3 vL,vW,vN; varying mat3 vMat; ${CTI}
float vys(vec2 u){ return uPecene>.5?texture2D(uMapa,u).a:texture2D(uVys,u).r; }
void main(){
 vec3 n=normalize(vL), N=normalize(vN), V=normalize(cameraPosition-vW); vec2 u=uvK(n);
 vec4 t=cti(uMapa,u); vec3 b=uPecene>.5?t.rgb*t.rgb:t.rgb;
 // reliéf ze sklonu výškové mapy (ve světových osách přes osy tělesa)
 vec3 E=vec3(n.z,0.,-n.x); float cl=length(E); E/=max(cl,1e-4); vec3 S=cross(n,E);
 vec2 d=vec2(1./1024.,1./512.); float he=vys(u+vec2(d.x,0.))-vys(u-vec2(d.x,0.)), hs=vys(u-vec2(0.,d.y))-vys(u+vec2(0.,d.y));
 float k=uRel*smoothstep(.04,.3,cl);
 vec3 gl=(E*he/max(cl,.2)+S*hs)*k;
 vec3 Nb=normalize(N-vMat*gl);
 float mu=dot(N,uSl), mv=max(.05,dot(Nb,V)), ml=max(0.,dot(Nb,uSl))*smoothstep(-.04,.08,mu);
 // prach bez vzduchu: kotouč za úplňku je plochý (Lommel–Seeliger) a zpětný odraz zjasní
 float ls=ml/(ml+mv), sv=mix(ml,2.*ls,.55)*smoothstep(0.,.25,ml+.02)*(1.+.22*pow(max(0.,dot(V,uSl)),12.));
 // mlha (Titan) světlo rozprostře přes terminátor
 sv=mix(sv,pow(max(0.,mu+.14)/1.14,1.1)*(.62+.38*dot(N,V)),uOpar);
 vec3 c=b*(sv*1.18+.012);
 for(int i=0;i<5;i++){ if(uHorko[i].w<=0.) continue; vec3 o=n-uHorko[i].xyz; float q=exp(-dot(o,o)/(uHorko[i].w*uHorko[i].w)); float noc=1.-smoothstep(-.1,.15,mu); c+=vec3(1.,.30,.05)*q*(.12+2.4*noc)*(.75+.25*sin(uCas*1.7+float(i)*2.1)); }
 float f=pow(1.-max(0.,dot(N,V)),2.2); c=mix(c,uMlha*max(0.,mu+.1),uOpar*f*.55);
 gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`

const HLADKY = (kv: Kvalita) => new T.SphereGeometry(1, kv ? 72 : 48, kv ? 48 : 32)

/** Nepravidelný tvar: koule se posune po poloměru podle funkce směru; šev se sešije. */
function tvarovana(kv: Kvalita, polomer: (n: T.Vector3) => number): T.BufferGeometry {
  const g = HLADKY(kv), p = g.attributes.position as T.BufferAttribute, v = new T.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); v.multiplyScalar(polomer(v)); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals()
  const n = g.attributes.normal as T.BufferAttribute, w = (kv ? 72 : 48) + 1, h = (kv ? 48 : 32) + 1
  for (let y = 0; y < h; y++) { const a = y * w, b = a + w - 1; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z) }
  return g
}

const MESICE: Record<string, { rel: number; opar?: number; bezVysek?: boolean; alb?: number }> = {
  mesic: { rel: 2.6 }, phobos: { rel: 1.6 }, io: { rel: 1 }, europa: { rel: 1 }, ganymed: { rel: 1.4 }, callisto: { rel: 1.5 }, titan: { rel: 0, opar: 1, bezVysek: true },
  enceladus: { rel: 1.3 }, rhea: { rel: 1.6 }, iapetus: { rel: 1.4 }, mimas: { rel: 1.8 }, tethys: { rel: 1.6 }, dione: { rel: 1.5 },
}
const JMENA: [RegExp, string][] = [
  [/^(mesic|luna|moon)$/, 'mesic'], [/^(phobos|fobos)$/, 'phobos'], [/^deimos$/, 'deimos'], [/^io$/, 'io'], [/^europa$/, 'europa'], [/^ganym/, 'ganymed'], [/^kal+ist|^callist/, 'callisto'], [/^titan$/, 'titan'],
  [/^encelad/, 'enceladus'], [/^rhea$/, 'rhea'], [/^(iapetus|japetus)$/, 'iapetus'], [/^mimas$/, 'mimas'], [/^tethys$/, 'tethys'], [/^dione$/, 'dione'],
]
const bezHacku = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/* ─────────── gejzíry a sopečné vějíře (body) ─────────── */

interface Vytrysk { kde: T.Vector3; vyska: number; sirka: number; pocet: number; destnik: boolean }
function vytrysky(seznam: Vytrysk[], barva: number, sila: number, kv: Kvalita) {
  const poc = seznam.reduce((a, s) => a + Math.ceil(s.pocet * (kv ? 1 : 0.4)), 0), pos = new Float32Array(poc * 3), a = new Float32Array(poc * 4), n = nahoda(7)
  const A = new Float32Array(poc * 4); let i = 0; const t1 = new T.Vector3(), t2 = new T.Vector3()
  for (const s of seznam) for (let k = 0; k < Math.ceil(s.pocet * (kv ? 1 : 0.4)); k++, i++) {
    t1.set(0, 1, 0).cross(s.kde); if (t1.lengthSq() < 0.01) t1.set(1, 0, 0).cross(s.kde); t1.normalize(); t2.crossVectors(s.kde, t1)
    const u = n() * 6.283, r = s.destnik ? 0.55 + 0.45 * Math.sqrt(n()) : n()
    t1.multiplyScalar(Math.cos(u)).addScaledVector(t2, Math.sin(u)).multiplyScalar(r * s.sirka)
    pos.set([s.kde.x, s.kde.y, s.kde.z], i * 3); a.set([t1.x, t1.y, t1.z, n()], i * 4); A.set([s.vyska * (0.7 + 0.3 * n()), s.destnik ? 1 : 0, 0.05 + n() * 0.06, 0], i * 4)
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('iB', new T.BufferAttribute(a, 4)); g.setAttribute('iV', new T.BufferAttribute(A, 4))
  const u = { uCas: { value: 0 }, uPx: { value: 500 }, uR: { value: 1 }, uSlL: { value: new T.Vector3(1, 0, 0) }, uKamL: { value: new T.Vector3(0, 0, 4) }, uB: { value: new T.Color(barva) }, uS: { value: sila } }
  const body = new T.Points(g, new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: u,
    vertexShader: `attribute vec4 iB,iV; uniform float uCas,uPx,uR; uniform vec3 uSlL,uKamL; varying float vS;
void main(){ float t=fract(uCas*(.045+.03*iB.w)+iB.w*7.3); float h=iV.y>.5?4.*t*(1.-t):t*(1.55-.55*t); vec3 p=position*(1.+h*iV.x)+iB.xyz*(iV.y>.5?t:t*t+.04);
 float za=dot(p,uSlL), bok=length(p-uSlL*za); float sv=(za<0.&&bok<1.)?0.:1.; vec3 V=normalize(uKamL-p); float proti=pow(max(0.,-dot(V,uSlL)),3.);
 vS=sv*(.25+1.6*proti)*smoothstep(0.,.08,t)*(1.-smoothstep(.6,1.,t)*(1.-iV.y*.5));
 vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float s=(iV.z*(.5+1.5*t))*uR*uPx/max(1.,-mv.z); gl_PointSize=clamp(s,1.,64.); vS*=min(1.,s*s+.15); }`,
    fragmentShader: `uniform vec3 uB; uniform float uS; varying float vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(uB*vS*uS*(1.-r)*(1.-r),1.); ${GLSL_KONEC}}`,
  }))
  body.frustumCulled = false
  return { body, u }
}

function mesic(r: T.WebGLRenderer, id: string, polomer: number, kv: Kvalita): Teleso3D {
  const jm = JMENA.find(([x]) => x.test(bezHacku(id)))?.[1]
  if (!jm || jm === 'deimos') return vymysleny(r, jm === 'deimos' ? 'deimos' : 'mrtvy', id, polomer, kv)
  const o = MESICE[jm], objekt = new T.Group(), telo = new T.Group(); objekt.add(telo); telo.scale.setScalar(polomer)
  let zije = true, ostre = false; const textury: T.Texture[] = []
  const u = {
    uSl: { value: new T.Vector3(1, 0, 0) }, uMapa: { value: null as T.Texture | null }, uVys: { value: null as T.Texture | null }, uRel: { value: o.rel }, uOpar: { value: o.opar ?? 0 }, uPecene: { value: 0 }, uCas: { value: 0 },
    uMlha: { value: new T.Color(o.opar ? 0xc99050 : 0) }, uHorko: { value: Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, 0)) },
  }
  const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: VS_SVET, fragmentShader: FS_SKALA })
  const koule = new T.Mesh<T.BufferGeometry>(HLADKY(kv), mat); telo.add(koule)
  let efekt: ReturnType<typeof vytrysky> | null = null
  if (jm === 'io') {
    // Loki, Pele, Prometheus, Pillan, Marduk (šířka, východní délka)
    ;[[13, 51, 0.07], [-19, 105, 0.045], [-2, -154, 0.035], [-12, 117, 0.04], [-29, 150, 0.03]].forEach(([s, d, w], i) => { const k = smer(s, d); u.uHorko.value[i].set(k.x, k.y, k.z, w) })
    efekt = vytrysky([{ kde: smer(-19, 105), vyska: 0.17, sirka: 0.3, pocet: 260, destnik: true }, { kde: smer(-2, -154), vyska: 0.06, sirka: 0.09, pocet: 90, destnik: true }], 0x9db4ff, 0.16, kv)
  }
  // Enceladus: výtrysky z tygřích pruhů u jižního pólu
  if (jm === 'enceladus') efekt = vytrysky([[-84, 20], [-80, 95], [-83, 170], [-79, -100], [-86, -40], [-78, -160]].map(([s, d]) => ({ kde: smer(s, d), vyska: 0.45, sirka: 0.13, pocet: 80, destnik: false })), 0xbfdcff, 0.2, kv)
  if (efekt) telo.add(efekt.body)
  // Titan: oranžová a nad ní modravá vrstva mlhy
  if (o.opar) { telo.add(obal(u.uSl, 0xe89a45, 1.05, 0.75)); telo.add(obal(u.uSl, 0x6f86d8, 1.11, 0.22)) }
  telo.rotation.set(0.12, (cislo(jm) % 628) / 100, 0.04)

  const nahraj = async () => {
    const [m, v, tvar] = await Promise.all([
      mala(r, 'mesice/' + jm, { srgb: true }),
      o.bezVysek ? null : mala(r, `mesice/${jm}-v`, { sede: true }),
      jm === 'phobos' ? fetch((import.meta.env?.BASE_URL ?? '/') + 'svet/mesice/phobos-tvar.bin').then((q) => (q.ok ? q.arrayBuffer() : null), () => null) : null,
    ])
    if (!zije) { m?.dispose(); v?.dispose(); return }
    const mm = m ?? jednobarevna([120, 116, 110, 255]), vv = v ?? jednobarevna([128, 128, 128, 255]); u.uMapa.value = mm; u.uVys.value = vv; textury.push(mm, vv)
    if (tvar && tvar.byteLength === 128 * 64) {
      const d = new Uint8Array(tvar)
      koule.geometry.dispose()
      koule.geometry = tvarovana(kv, (n) => {
        const x = (Math.atan2(n.x, n.z) / (2 * Math.PI) + 0.5) * 128 - 0.5, y = T.MathUtils.clamp((0.5 - Math.asin(T.MathUtils.clamp(n.y, -1, 1)) / Math.PI) * 64 - 0.5, 0, 63)
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, c = (i: number, j: number) => d[Math.min(63, j) * 128 + ((i + 128) % 128)]
        const h = (c(x0, y0) * (1 - fx) + c(x0 + 1, y0) * fx) * (1 - fy) + (c(x0, y0 + 1) * (1 - fx) + c(x0 + 1, y0 + 1) * fx) * fy
        return 0.6 + (h / 255) * 0.8
      })
    }
  }
  const hotovo = nahraj()
  const zaostri = async () => {
    ostre = true
    const t = await ostra(r, 'mesice/' + jm, 2048, 2048, { srgb: true }, () => zije)
    if (t) { const s = u.uMapa.value!; u.uMapa.value = t; textury[textury.indexOf(s)] = t; s.dispose() }
    const v = o.bezVysek ? null : await ostra(r, `mesice/${jm}-v`, 1024, 4096, { sede: true }, () => zije)
    if (v) { const s = u.uVys.value!; u.uVys.value = v; textury[textury.indexOf(s)] = v; s.dispose() }
  }
  const W = new T.Vector3(), Q = new T.Quaternion(); let cas = 0
  return {
    objekt, hotovo, barvaSvetla: new T.Color(1, 1, 1),
    snimek(dt, slunce, kamera) {
      cas += dt; u.uCas.value = cas
      objekt.getWorldPosition(W); u.uSl.value.copy(slunce).sub(W).normalize()
      const dal = kamera.position.distanceTo(W)
      if (efekt) {
        telo.getWorldQuaternion(Q).invert(); efekt.u.uCas.value = cas; efekt.u.uSlL.value.copy(u.uSl.value).applyQuaternion(Q)
        telo.worldToLocal(efekt.u.uKamL.value.copy(kamera.position)); efekt.u.uPx.value = meritko(r, kamera); efekt.u.uR.value = polomer
        efekt.body.visible = dal < polomer * 60
      }
      if (!ostre && kv > 0 && u.uMapa.value && dal < polomer * 9) void zaostri()
    },
    znicit() { zije = false; for (const t of textury) t.dispose(); uklid(objekt) },
  }
}

/** Tenká vrstva vzduchu nad okrajem. */
function obal(uSl: T.IUniform, barva: number, vyska: number, sila: number): T.Mesh {
  const m = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({
    transparent: true, side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false,
    uniforms: { uSl, uB: { value: new T.Color(barva) }, uS: { value: sila }, uK: { value: 1 / Math.sqrt(1 - 1 / (vyska * vyska)) } }, vertexShader: VS,
    fragmentShader: `uniform vec3 uSl,uB; uniform float uS,uK; varying vec3 vL,vW,vN; void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN); float k=clamp(-dot(N,V)*uK,0.,1.); float za=pow(max(0.,-dot(V,uSl)),6.); gl_FragColor=vec4(uB*pow(k,2.2)*uS*(smoothstep(-.35,.5,dot(N,uSl))+za*.8),1.); ${GLSL_KONEC}}`,
  }))
  m.scale.setScalar(vyska); return m
}

/* ───────────────────────── vymyšlené světy ───────────────────────── */

export type Svet = 'plynny' | 'ledovy' | 'poustni' | 'oceansky' | 'lavovy' | 'mrtvy' | 'deimos'
type Trojice = [number, number, number]
/** palety: tma, střed, světlo, doplněk (sRGB) */
const PALETY: Record<Svet, number[][]> = {
  plynny: [[0x6b4a36, 0xc09a6e, 0xeadfc4, 0xa8553a], [0x274a6e, 0x5f94a8, 0xcfe2de, 0x2c2f66], [0x5a3550, 0xb4746a, 0xead2b8, 0x7a2f2a], [0x3d5a4a, 0x93a87c, 0xe4e0bc, 0x8a6a2c], [0x2a3f7a, 0x4f79c0, 0xb9d2f0, 0x16204a], [0x7a6a4a, 0xcdb684, 0xf2e8c8, 0x8c5a30]],
  ledovy: [[0x6f8ba6, 0xbfd2e0, 0xf2f7fb, 0x7a5a48], [0x57748a, 0xaac4cc, 0xeef4f2, 0x35566e], [0x8c8494, 0xcfc6cc, 0xf6f2f0, 0x8a4a3a]],
  poustni: [[0x6e3a22, 0xb06c3a, 0xdca86a, 0x4a2a20], [0x7a6238, 0xbc9a60, 0xe8d29a, 0x5a3f28], [0x5c2c24, 0x98503a, 0xc88a64, 0x2e2224], [0x6a6258, 0xa89a84, 0xd8cab0, 0x74452c]],
  oceansky: [[0x06132e, 0x0e3a62, 0x4a6b34, 0xb49a66], [0x041c2a, 0x0c4a54, 0x3e5c2c, 0x8a6a44], [0x10123a, 0x1d2f6e, 0x6a5a36, 0xa8865a]],
  lavovy: [[0x17100e, 0x2c201c, 0x4a3830, 0xff5a10], [0x120f12, 0x262026, 0x42383c, 0xff7a18], [0x1c0e0a, 0x3a1c12, 0x5c3420, 0xffa028]],
  mrtvy: [[0x3a3836, 0x76726c, 0xb4afa6, 0x5a4a3e], [0x40342c, 0x7c6a5a, 0xb8a692, 0x3c3c40], [0x2a2a2e, 0x5a5a60, 0x98989c, 0x6a5a4a]],
  deimos: [[0x6c6054, 0x82766a, 0x968a7c, 0x6a5448]],
}
const PALETA_U = 'uniform vec3 uA,uB,uC,uD; uniform float uZ;'
export const PECENI: Record<Svet, string> = {
  plynny: `${PALETA_U} uniform vec4 uVir[5];
vec4 mapa(vec3 n){
 vec3 p=n;
 // velké víry: okolí středu se stočí
 float oko=0.,lem=0.; for(int i=0;i<5;i++){ if(uVir[i].w<=0.) continue; vec3 o=p-uVir[i].xyz; o.y*=1.9; float d=length(o)/uVir[i].w; if(d<2.2){ float u=3.4*exp(-d*d*1.4); vec3 k=normalize(uVir[i].xyz); vec3 q=p-k*dot(p,k); p=k*dot(p,k)+q*cos(u)+cross(k,q)*sin(u); oko=max(oko,smoothstep(1.,.35,d)); lem=max(lem,exp(-pow((d-1.1)*3.5,2.))); } }
 vec3 w=vec3(fbm(p*3.+uZ,5),fbm(p*3.+uZ+19.,5),fbm(p*3.+uZ+43.,5))-.5;
 vec3 w2=vec3(fbm(p*vec3(6.,18.,6.)+w*3.+uZ,5),0.,fbm(p*vec3(6.,18.,6.)+w*3.+uZ+9.,5))-.5;
 float y=p.y+w.y*.11+w2.x*.028;
 float a=fbm(vec3(y*4.3,uZ,1.7),2), b=fbm(vec3(y*11.,uZ+5.,.3),3), c=fbm(vec3(y*31.,uZ+9.,2.1),2);
 vec3 col=mix(uA,uB,smoothstep(.3,.6,a)); col=mix(col,uC,smoothstep(.45,.68,b)); col=mix(col,uD,smoothstep(.62,.75,fbm(vec3(y*7.,uZ+31.,4.),2))*.8);
 col*=1.+(c-.5)*.35;
 // vlákna protažená podél pásů
 float v=fbm(p*vec3(9.,62.,9.)+w*9.+w2*5.,4); col*=1.+(v-.5)*.34;
 float turb=smoothstep(.02,.16,abs(fbm(vec3(y*11.,uZ+5.,.3),3)-.53)); col=mix(mix(col,uC,.4*smoothstep(.5,.72,fbm(p*vec3(14.,30.,14.)+w*11.,4))),col,turb);
 col=mix(col,mix(uD,uC,.25+.5*v),oko*.85); col=mix(col,uC,lem*.6);
 col=mix(col,mix(uA,vec3(.16,.2,.3),.5),smoothstep(.72,.97,abs(n.y)+w.x*.12)*.8);
 return vec4(sqrt(clamp(col,0.,1.)),.5);
}`,
  ledovy: `${PALETA_U}
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*2.+uZ,4),fbm(n*2.+uZ+9.,4),fbm(n*2.+uZ+21.,4))-.5;
 float a=fbm(n*2.6+w*1.5+uZ,6), jem=fbm(n*24.+uZ,4);
 vec3 col=mix(uA,uB,smoothstep(.3,.55,a)); col=mix(col,uC,smoothstep(.52,.72,a+(jem-.5)*.3));
 float h=(a-.5)*.3+(jem-.5)*.08;
 // praskliny ledu ve třech velikostech; některé zabarvené tím, co vyteklo zespodu
 for(int i=0;i<3;i++){ float f=i==0?2.2:i==1?5.:12.; vec3 b=bunky(n*f+w*(i==0?1.2:2.)+uZ+float(i)*13.); float c=smoothstep(.075,.0,b.y-b.x)*smoothstep(.42,.62,fbm(n*f*.7+float(i)*5.+uZ,3));
  col=mix(col,mix(uA,uD,smoothstep(.4,.6,fbm(n*3.+uZ+float(i),3))),c*(i==0?.85:i==1?.6:.35)); h-=c*(i==0?.10:.05); }
 vec2 k=krat(n,7.,.12,uZ)+krat(n,17.,.18,uZ+3.)*.6; h+=k.x*.25; col*=1.+k.y*.18;
 col=mix(col,uC*1.03,smoothstep(.62,.86,abs(n.y)+(a-.5)*.5));
 return vec4(sqrt(clamp(col,0.,1.)),clamp(.5+h,0.,1.));
}`,
  poustni: `${PALETA_U}
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*2.+uZ,4),fbm(n*2.+uZ+9.,4),fbm(n*2.+uZ+21.,4))-.5;
 float a=fbm(n*1.8+w*1.2+uZ,6), jem=fbm(n*22.+w*4.,5), hrb=1.-abs(fbm(n*4.5+w*2.5+uZ+5.,6)*2.-1.);
 vec3 col=mix(uA,uB,smoothstep(.34,.56,a)); col=mix(col,uC,smoothstep(.52,.68,a+(jem-.5)*.4));
 col=mix(col,uD,smoothstep(.56,.68,fbm(n*3.1+w*2.+uZ+40.,5))*.75);
 float hory=smoothstep(.72,.95,hrb)*smoothstep(.45,.62,fbm(n*1.6+uZ+70.,3));
 float h=(a-.5)*.35+(jem-.5)*.10+hory*.20;
 // kaňony
 float kan=smoothstep(.022,.002,abs(fbm(n*2.3+w*1.8+uZ+80.,5)-.5))*smoothstep(.48,.66,fbm(n*1.3+uZ+90.,3)); h-=kan*.22; col*=1.-kan*.42;
 // duny v nížinách
 float dun=sin((n.y*.6+n.x*.4+w.x*.5)*240.)*smoothstep(.5,.38,a)*smoothstep(.45,.6,fbm(n*6.+uZ,3)); h+=dun*.015; col*=1.+dun*.05;
 vec2 k=krat(n,5.,.14,uZ)+krat(n,13.,.2,uZ+3.)*.55+krat(n,31.,.25,uZ+7.)*.3; h+=k.x*.20; col*=1.+k.x*.22+k.y*.12;
 col*=1.+(jem-.5)*.3+hory*.12;
 col=mix(col,vec3(.82,.80,.76),smoothstep(.84,.90,abs(n.y)+(jem-.5)*.14+w.x*.12));
 return vec4(sqrt(clamp(col,0.,1.)),clamp(.5+h,0.,1.));
}`,
  oceansky: `${PALETA_U} uniform float uPruchod;
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*2.1+uZ,5),fbm(n*2.1+uZ+9.,5),fbm(n*2.1+uZ+21.,5))-.5;
 if(uPruchod>.5){ // oblaka: pásy podle šířky a cyklony
  vec3 p=n; for(int i=0;i<4;i++){ vec3 k=normalize(h3(vec3(float(i)*5.+uZ,2.,3.))-.5); k.y*=.75; k=normalize(k); float d=length(p-k)/.3; if(d<2.){ float u=4.*exp(-d*d*1.6)*sign(k.y); vec3 q=p-k*dot(p,k); p=k*dot(p,k)+q*cos(u)+cross(k,q)*sin(u); } }
  vec3 v=vec3(fbm(p*4.+uZ+50.,5),fbm(p*4.+uZ+61.,5),fbm(p*4.+uZ+72.,5))-.5;
  float m=fbm(p*vec3(3.,5.5,3.)+v*2.4,7); float pas=.5+.5*cos(n.y*9.5); m+=(pas-.5)*.14; m=smoothstep(.47,.74,m); m*=.55+.45*smoothstep(.3,.7,fbm(p*17.+v*5.,5));
  return vec4(clamp(m*1.25,0.,1.),0.,0.,1.); }
 float a=fbm(n*1.7+w*1.5+uZ,7); float zem=smoothstep(.535,.548,a);
 float jem=fbm(n*16.+w*3.,5), sucho=smoothstep(.42,.62,fbm(n*3.+uZ+33.,4)+(.3-abs(n.y))*.25);
 vec3 more=mix(uA,uB,smoothstep(.45,.535,a));
 vec3 pe=mix(uC,uD,sucho); pe*=1.+(jem-.5)*.8; pe=mix(pe,vec3(.32,.28,.24),smoothstep(.62,.72,a+(jem-.5)*.14));
 vec3 col=mix(more,pe,zem);
 float led=smoothstep(.80,.87,abs(n.y)+(jem-.5)*.14+w.x*.1); col=mix(col,vec3(.82,.86,.9),led);
 // alfa: 0 voda, jinak výška souše
 return vec4(sqrt(clamp(col,0.,1.)),max(zem,led)*clamp(.5+(a-.55)*1.6+(jem-.5)*.15,.05,1.));
}`,
  lavovy: `${PALETA_U}
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*3.+uZ,4),fbm(n*3.+uZ+9.,4),fbm(n*3.+uZ+21.,4))-.5;
 float a=fbm(n*2.2+w+uZ,6), jem=fbm(n*20.+w*3.,5);
 vec3 col=mix(uA,uB,smoothstep(.4,.55,a)); col=mix(col,uC,smoothstep(.55,.7,a+(jem-.5)*.4)); col*=1.+(jem-.5)*.7;
 float zar=smoothstep(.47,.34,a)*.55*smoothstep(.3,.7,fbm(n*9.+w*2.,4)); // jezera lávy
 zar=max(zar,smoothstep(.37,.30,a));
 for(int i=0;i<2;i++){ float f=i==0?3.4:9.; vec3 b=bunky(n*f+w*(i==0?1.6:2.6)+uZ+float(i)*13.); float c=smoothstep(i==0?.085:.07,.0,b.y-b.x)*smoothstep(.62,.40,fbm(n*f*.55+float(i)*5.+uZ,3)); zar=max(zar,c*(i==0?1.:.55)); }
 float h=(a-.5)*.4+(jem-.5)*.14-zar*.08;
 return vec4(sqrt(clamp(col,0.,1.)),clamp(zar>.02?.5*(1.-zar):.5+max(.005,h)*1.,0.,1.));
}`,
  mrtvy: `${PALETA_U}
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*2.+uZ,4),fbm(n*2.+uZ+9.,4),fbm(n*2.+uZ+21.,4))-.5;
 float a=fbm(n*1.9+w+uZ,6), jem=fbm(n*26.,4);
 float more=smoothstep(.50,.44,a); // tmavé lávové pláně
 vec3 col=mix(uB,mix(uB,uC,.55),smoothstep(.46,.72,a+(jem-.5)*.3)); col=mix(col,uA,more*.45); col=mix(col,uD,smoothstep(.55,.7,fbm(n*3.+uZ+40.,4))*.25);
 float h=(a-.5)*.2+(jem-.5)*.07;
 vec2 k=krat(n+w*.02,3.2,.45,uZ)+krat(n+w*.015,7.,.65,uZ+3.)*.65+krat(n,16.,.75,uZ+7.)*.45+krat(n,38.,.8,uZ+11.)*.28;
 h+=k.x*.42*(1.-more*.55); col*=1.+(k.y*.4+k.x*.32)*(1.-more*.4)+(jem-.5)*.35;
 return vec4(sqrt(clamp(col,0.,1.)),clamp(.5+h,0.,1.));
}`,
  deimos: `${PALETA_U}
vec4 mapa(vec3 n){
 float a=fbm(n*3.+uZ,6), jem=fbm(n*30.,4);
 vec3 col=mix(uA,uB,smoothstep(.35,.6,a)); col=mix(col,uC,smoothstep(.56,.72,a+(jem-.5)*.4)*.6);
 vec2 k=krat(n,3.5,.14,uZ)+krat(n,9.,.22,uZ+3.)*.5+krat(n,22.,.3,uZ+7.)*.25; col*=1.+k.y*.3+(jem-.5)*.18;
 return vec4(sqrt(clamp(col,0.,1.)),clamp(.5+k.x*.12+(a-.5)*.15,0.,1.));
}`,
}

const FS_SVET = `
uniform vec3 uSl,uOvz; uniform sampler2D uMapa,uMraky; uniform float uCas,uRel; varying vec3 vL,vW,vN; varying mat3 vMat; ${CTI}
void main(){
 vec3 n=normalize(vL), N=normalize(vN), V=normalize(cameraPosition-vW); vec2 u=uvK(n); float mu=dot(N,uSl), nv=max(0.,dot(N,V)); vec3 c;
#if TYP==0
 // pásy se posouvají různou rychlostí
 float pr=uCas*.0007*sin(n.y*23.)+uCas*.0005; vec3 b=cti(uMapa,u+vec2(pr*.35,0.)).rgb; b*=b;
 c=b*(pow(max(0.,mu+.03)/1.03,.95)*(.45+.55*pow(nv,.45))*1.25+.010);
#else
 vec4 t=cti(uMapa,u); vec3 b=t.rgb*t.rgb;
 vec3 E=vec3(n.z,0.,-n.x); float cl=length(E); E/=max(cl,1e-4); vec3 S=cross(n,E);
 vec2 d=vec2(1./1024.,1./512.); float he=texture2D(uMapa,u+vec2(d.x,0.)).a-texture2D(uMapa,u-vec2(d.x,0.)).a, hs=texture2D(uMapa,u-vec2(0.,d.y)).a-texture2D(uMapa,u+vec2(0.,d.y)).a;
 vec3 gl=(E*he/max(cl,.2)+S*hs)*uRel*smoothstep(.04,.3,cl);
 // z os tělesa do světa přes matici modelu (vymyšlené světy mají stejné měřítko ve všech osách)
 vec3 Nb=normalize(N-vMat*gl); float ml=max(0.,dot(Nb,uSl))*smoothstep(-.05,.10,mu);
 c=b*(ml*1.2+.012);
#endif
#if TYP==3
 // oceán: odlesk slunce na vodě, pak oblaka se stínem
 float voda=1.-smoothstep(.005,.05,t.a); c=mix(c,b*(max(0.,mu)*1.15+.012),voda); vec3 H=normalize(V+uSl); float nh=max(0.,dot(N,H));
 c+=voda*smoothstep(0.,.2,mu)*(pow(nh,260.)*1.3+pow(nh,30.)*.12)*vec3(1.,.9,.72);
 float m=cti(uMraky,u+vec2(uCas*.0006,0.)).r, st=cti(uMraky,u+vec2(uCas*.0006+.004,-.002)).r;
 c*=1.-.55*st*smoothstep(0.,.25,mu); c=mix(c,vec3(.92,.94,.97)*(max(0.,mu+.02)*1.15+.01),m);
#endif
#if TYP==4
 // žhavé: alfa pod .5 = tolik září
 float z=clamp((.5-t.a)*2.,0.,1.); float tep=.8+.2*sin(uCas*.6+n.x*31.+n.z*17.);
 c+=uOvz*pow(z,1.7)*3.2*tep+vec3(1.,.75,.3)*pow(z,6.)*2.5*tep;
#endif
 // opar u okraje
 float f=pow(1.-nv,2.6);
#if TYP==3 || TYP==0 || TYP==2
 c+=uOvz*f*smoothstep(-.2,.45,mu)*.55+vec3(1.,.4,.14)*f*exp(-pow(mu*9.,2.))*.18;
#endif
 gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`
const TYP: Record<Svet, number> = { plynny: 0, ledovy: 1, poustni: 2, oceansky: 3, lavovy: 4, mrtvy: 1, deimos: 1 }
const OVZ: Record<Svet, [number, number, number]> = { plynny: [0, 1.04, 0.45], ledovy: [0x9fc8ff, 1.035, 0.35], poustni: [0xd8925a, 1.045, 0.45], oceansky: [0x4a90ff, 1.06, 0.9], lavovy: [0xff5a14, 1.05, 0.3], mrtvy: [0, 0, 0], deimos: [0, 0, 0] }

/** Vzhled vymyšleného světa ze semínka: paleta, semínko šumu, víry. Tatáž čísla bere pozadí bitvy (svet/cizi.ts), `n` je další náhoda téhož světa. */
export function recept(druh: Svet, id: string) {
  const s = cislo(druh + ':' + id), n = nahoda(s), paleta = s % PALETY[druh].length, pal = PALETY[druh][paleta]
  const barvy = pal.map((h) => { const c = new T.Color().setHex(h); return new T.Vector3(c.r, c.g, c.b) })
  const un: Record<string, T.IUniform> = { uA: { value: barvy[0] }, uB: { value: barvy[1] }, uC: { value: barvy[2] }, uD: { value: barvy[3] }, uZ: { value: n() * 90 }, uPruchod: { value: 0 } }
  if (druh === 'plynny') un.uVir = { value: Array.from({ length: 5 }, (_, i) => { const k = smer((n() - 0.5) * 100, n() * 360); return new T.Vector4(k.x, k.y, k.z, i === 0 ? 0.17 + n() * 0.12 : n() < 0.6 ? 0.05 + n() * 0.07 : 0) }) }
  return { pal, paleta, barvy, un, n }
}
function vymysleny(r: T.WebGLRenderer, druh: Svet, id: string, polomer: number, kv: Kvalita): Teleso3D {
  const { pal, un, n } = recept(druh, id)
  const objekt = new T.Group(), telo = new T.Group(); objekt.add(telo); telo.scale.setScalar(polomer)
  const sirka = druh === 'deimos' ? 512 : kv ? 1024 : 512
  const mapa = upec(r, sirka, PECENI[druh], un); let mraky: T.WebGLRenderTarget | null = null
  if (druh === 'oceansky') { un.uPruchod.value = 1; mraky = upec(r, sirka, PECENI[druh], un) }
  const [ob, ov, os] = OVZ[druh]
  const u = {
    uSl: { value: new T.Vector3(1, 0, 0) }, uMapa: { value: mapa.texture }, uMraky: { value: mraky?.texture ?? null }, uCas: { value: 0 },
    uRel: { value: druh === 'mrtvy' ? 2.6 : druh === 'oceansky' ? 0.5 : druh === 'deimos' ? 0.8 : 1.8 }, uOvz: { value: new T.Color(druh === 'plynny' ? pal[2] : ob) },
    // pro společný shader měsíců (mrtvé světy)
    uVys: { value: null }, uOpar: { value: 0 }, uPecene: { value: 1 }, uMlha: { value: new T.Color(0) }, uHorko: { value: Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, 0)) },
  }
  const skala = druh === 'mrtvy' || druh === 'deimos'
  const mat = skala ? new T.ShaderMaterial({ uniforms: u, vertexShader: VS_SVET, fragmentShader: FS_SKALA }) : new T.ShaderMaterial({ defines: { TYP: TYP[druh] }, uniforms: u, vertexShader: VS_SVET, fragmentShader: FS_SVET })
  const geo = druh === 'deimos'
    ? tvarovana(kv, (v) => { const a = v.x / 1.21, b = v.y / 0.82, c = v.z / 0.98; return (1 / Math.sqrt(a * a + b * b + c * c)) * (1 + 0.025 * Math.sin(v.x * 4 + 1) * Math.sin(v.y * 3 + 2) + 0.015 * Math.sin(v.z * 5 + v.x * 3)) })
    : HLADKY(kv)
  const koule = new T.Mesh(geo, mat); telo.add(koule)
  if (druh === 'plynny') koule.scale.y = 0.93
  if (ov) { const o = obal(u.uSl, druh === 'plynny' ? pal[2] : ob, ov, os); if (druh === 'plynny') o.scale.y *= 0.93; telo.add(o) }
  telo.rotation.set((n() - 0.5) * 0.7, n() * 6.28, (n() - 0.5) * 0.5)
  const W = new T.Vector3(); let cas = 0
  return {
    objekt, hotovo: Promise.resolve(), barvaSvetla: new T.Color(1, 1, 1),
    snimek(dt, slunce) { cas += dt; u.uCas.value = cas; objekt.getWorldPosition(W); u.uSl.value.copy(slunce).sub(W).normalize(); koule.rotation.y += dt * (druh === 'plynny' ? 0.012 : skala ? 0.002 : 0.006) },
    znicit() { mapa.dispose(); mraky?.dispose(); uklid(objekt) },
  }
}

/* ───────────────────────── skutečné planety ───────────────────────── */

type Skutecna = 'zeme' | 'mars' | 'jupiter' | 'saturn'
const HLAVA = `uniform vec3 uSl; uniform sampler2D uMapa,uNoc,uMraky,uPrst; uniform float uCas; varying vec3 vL,vW,vN; ${CTI}`
const KONEC = `gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`
const PRSTEN = 'const float R0=1.1565,R1=2.3387; vec4 prst(float r){ float x=(r-R0)/(R1-R0); if(x<0.||x>1.) return vec4(0.); return vec4(texture2D(uPrst,vec2(x,.2)).rgb,texture2D(uPrst,vec2(x,.8)).r); }'
const FS: Record<Skutecna, string> = {
  zeme: `${HLAVA} void main(){ vec3 n=normalize(vL),N=normalize(vN),V=normalize(cameraPosition-vW); vec2 u=uvK(n); float mu=dot(N,uSl), d=max(0.,mu); vec3 b=cti(uMapa,u).rgb; b=mix(vec3(dot(b,vec3(.3,.59,.11))),b,.9)*1.15; float voda=smoothstep(.02,.0,b.r-b.b*.55);
 float m=cti(uMraky,u+vec2(uCas*.00035,0.)).r, s=cti(uMraky,u+vec2(uCas*.00035+.004,0.)).r; m=1.-exp(-m*m*3.6-m*.7);
 vec3 c=b*(d*1.15+.015)*(1.-.5*s*smoothstep(0.,.3,d)); vec3 H=normalize(V+uSl); c+=voda*pow(max(0.,dot(N,H)),70.)*vec3(1.,.86,.66)*.8*(1.-m); c=mix(c,vec3(.95,.97,1.)*(d*1.1+.01),m);
 float noc=smoothstep(.06,-.16,mu), q=cti(uNoc,u).r; c+=noc*(1.-m*.75)*mix(vec3(1.,.48,.16),vec3(1.,.8,.5),q)*pow(q,3.)*1.6;
 float f=pow(1.-max(0.,dot(N,V)),2.6); c+=vec3(.16,.42,1.)*f*smoothstep(-.18,.45,mu)*.85+vec3(1.,.38,.12)*f*exp(-pow((mu-.0)*9.,2.))*.35; ${KONEC}`,
  mars: `${HLAVA} void main(){ vec3 n=normalize(vL),N=normalize(vN),V=normalize(cameraPosition-vW); vec2 u=uvK(n); float mu=dot(N,uSl), d=max(0.,mu); vec3 b=cti(uMapa,u).rgb; vec3 c=b*1.25*(d+.012);
 float f=pow(1.-max(0.,dot(N,V)),2.8); c+=vec3(.75,.42,.22)*f*smoothstep(-.12,.5,mu)*.42+vec3(.28,.42,.62)*f*exp(-pow(mu*8.,2.))*.25; ${KONEC}`,
  jupiter: `${HLAVA} void main(){ vec3 n=normalize(vL),N=normalize(vN),V=normalize(cameraPosition-vW); vec2 u=uvK(n); float mu=dot(N,uSl), d=pow(max(0.,mu+.02),.9), nv=max(0.,dot(N,V)); vec3 b=cti(uMapa,u).rgb; b=pow(b,vec3(1.12))*1.2; vec3 c=b*(d+.008)*(.55+.45*pow(nv,.5)); c+=vec3(.7,.55,.4)*pow(1.-nv,3.)*smoothstep(-.1,.4,mu)*.10; ${KONEC}`,
  saturn: `${HLAVA} uniform vec3 uSlO; ${PRSTEN} void main(){ vec3 n=normalize(vL),N=normalize(vN),V=normalize(cameraPosition-vW); vec2 u=uvK(n); float mu=dot(N,uSl), d=pow(max(0.,mu+.02),.9), nv=max(0.,dot(N,V)); vec3 b=cti(uMapa,u).rgb*1.1; float st=1.; if(vL.y*uSlO.y<0.){ float t=-vL.y/uSlO.y; st=1.-.8*prst(length((vL+uSlO*t).xz)).a; }
 vec3 c=b*(d*st+.008)*(.55+.45*pow(nv,.5)); c+=vec3(.8,.66,.45)*pow(1.-nv,3.)*smoothstep(-.1,.4,mu)*.10; ${KONEC}`,
}
const OVZDUSI: Record<Skutecna, [number, number]> = { zeme: [0x3f86ff, 0.95], mars: [0xd08a5a, 0.4], jupiter: [0xd9b48a, 0.22], saturn: [0xe0c698, 0.22] }
const MAPA: Record<Skutecna, [string, number]> = { zeme: ['zeme-den', 4096], mars: ['mars', 8192], jupiter: ['jupiter', 8192], saturn: ['saturn', 4096] }

function skutecna(r: T.WebGLRenderer, misto: Skutecna, polomer: number, kv: Kvalita): Teleso3D {
  const u = { uSl: { value: new T.Vector3(1, 0, 0) }, uSlO: { value: new T.Vector3(1, 0, 0) }, uCas: { value: 0 }, uMapa: { value: null as T.Texture | null }, uNoc: { value: null as T.Texture | null }, uMraky: { value: null as T.Texture | null }, uPrst: { value: null as T.Texture | null } }
  const objekt = new T.Group(), oy = new T.Group(); objekt.add(oy); oy.scale.setScalar(polomer)
  const zpl = misto === 'jupiter' ? 0.935 : misto === 'saturn' ? 0.902 : 1
  const telo = new T.Mesh(new T.SphereGeometry(1, kv ? 96 : 56, kv ? 64 : 40), new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS[misto] })); telo.scale.y = zpl; oy.add(telo)
  oy.rotation.set(misto === 'saturn' ? 0.42 : misto === 'jupiter' ? 0.06 : 0.4, 0, misto === 'saturn' ? 0.16 : 0.12)
  const [b, s] = OVZDUSI[misto], o = obal(u.uSl, b, 1.05, s); o.scale.y *= zpl; oy.add(o)
  if (misto === 'saturn') {
    const p = new T.Mesh(new T.RingGeometry(1.1565, 2.3387, kv ? 160 : 80, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: u, vertexShader: VS,
      fragmentShader: `uniform sampler2D uPrst; uniform vec3 uSl,uSlO; varying vec3 vL,vW,vN; ${PRSTEN} void main(){ float r=length(vL.xz); vec4 p=prst(r); float b=dot(vL,uSlO); vec3 k=vL-uSlO*b; float st=b>0.?1.:smoothstep(.97,1.03,length(k*vec3(1.,1.1,1.))); vec3 V=normalize(cameraPosition-vW); float pro=pow(max(0.,dot(-V,uSl)),4.); gl_FragColor=vec4(p.rgb*(.85+.6*pro)*(.04+st),clamp(p.a*1.05,0.,.97)); ${GLSL_KONEC}}`,
    })); p.renderOrder = 1; oy.add(p)
  }
  let zije = true, ostre = false; const textury: T.Texture[] = []
  const nahraj = async () => {
    const S = { sede: true }, [jm] = MAPA[misto], z = misto === 'zeme', B = { srgb: true }
    const t = await Promise.all([mala(r, jm, B), z ? mala(r, 'zeme-noc', S) : null, z ? mala(r, 'zeme-mraky', S) : null, misto === 'saturn' ? new T.TextureLoader().loadAsync((import.meta.env?.BASE_URL ?? '/') + 'svet/saturn-prstence.png').catch(() => null) : null])
    if (!zije) { for (const x of t) x?.dispose(); return }
    if (t[3]) { t[3].flipY = false; t[3].generateMipmaps = true; t[3].minFilter = T.LinearMipmapLinearFilter; t[3].needsUpdate = true }
    ;(['uMapa', 'uNoc', 'uMraky', 'uPrst'] as const).forEach((j, i) => { const x = t[i] ?? jednobarevna(i ? [0, 0, 0, 255] : [110, 100, 90, 255]); u[j].value = x; textury.push(x) })
  }
  const hotovo = nahraj()
  const zaostri = async () => {
    ostre = true; const [jm, w] = MAPA[misto], t = await ostra(r, jm, w, 4096, { srgb: true }, () => zije)
    if (t) { const stara = u.uMapa.value!; u.uMapa.value = t; textury[textury.indexOf(stara)] = t; stara.dispose() }
  }
  const W = new T.Vector3(), Q = new T.Quaternion(); let cas = 0
  return {
    objekt, hotovo, barvaSvetla: new T.Color(1, 1, 1),
    snimek(dt, slunce, kamera) {
      cas += dt; u.uCas.value = cas; telo.rotation.y = cas * 0.006 + 1.2
      objekt.getWorldPosition(W); u.uSl.value.copy(slunce).sub(W).normalize()
      // prstence se neotáčejí, planeta ano; stín potřebuje slunce v osách prstenců
      u.uSlO.value.copy(u.uSl.value).applyQuaternion(oy.getWorldQuaternion(Q).invert())
      if (!ostre && kv > 0 && u.uMapa.value && kamera.position.distanceTo(W) < polomer * 9) void zaostri()
    },
    znicit() { zije = false; for (const t of textury) t.dispose(); uklid(objekt) },
  }
}

/* ───────────────────────── slunce ───────────────────────── */

interface Hvezda { okraj: Trojice; stred: Trojice; korona: Trojice; svetlo: number; skvrny: number; zrno: number; vybezky: number; jas: number }
const HVEZDY: Record<'zlute' | 'cerveny' | 'bile', Hvezda> = {
  zlute: { okraj: [1, 0.36, 0.05], stred: [1, 0.80, 0.46], korona: [1, 0.62, 0.30], svetlo: 0xfff0da, skvrny: 0.7, zrno: 14, vybezky: 1, jas: 2.1 },
  cerveny: { okraj: [0.55, 0.05, 0.01], stred: [1, 0.30, 0.08], korona: [1, 0.24, 0.08], svetlo: 0xff9a68, skvrny: 1, zrno: 9, vybezky: 1.6, jas: 1.5 },
  bile: { okraj: [0.38, 0.55, 1], stred: [0.90, 0.94, 1], korona: [0.55, 0.70, 1], svetlo: 0xdce8ff, skvrny: 0.2, zrno: 18, vybezky: 0.3, jas: 2.3 },
}
/** granule a skvrny: R = zrnitost povrchu, G = skvrny, B = vlákna */
const PECENI_SLUNCE = `uniform float uZ,uF;
vec4 mapa(vec3 n){ vec3 w=vec3(fbm(n*4.+uZ,4),fbm(n*4.+uZ+9.,4),fbm(n*4.+uZ+21.,4))-.5;
 vec3 b=bunky(n*uF*1.6+w*1.5+uZ); float g=smoothstep(.0,.45,b.y-b.x)*(.7+.5*b.z); g=mix(g,fbm(n*uF*3.+w*4.,3)*1.4,.35);
 float velke=fbm(n*3.+w*2.+uZ+5.,5); g*=.75+.6*velke;
 float s=fbm(n*5.+w+uZ+31.,5), pas=smoothstep(.75,.35,abs(n.y)); float sk=smoothstep(.66,.75,s*pas+s*(1.-pas)*.8);
 float pen=smoothstep(.62,.70,s);
 return vec4(clamp(g*.75,0.,1.),clamp(sk*.8+pen*.35,0.,1.),smoothstep(.55,.75,fbm(n*11.+w*5.+uZ,4)),1.); }`
function hvezda(r: T.WebGLRenderer, h: Hvezda, polomer: number, kv: Kvalita, zrno: number, sum: T.Texture) {
  const mapa = upec(r, kv ? 1024 : 512, PECENI_SLUNCE, { uZ: { value: zrno }, uF: { value: h.zrno } })
  const u = { uCas: { value: 0 }, uMapa: { value: mapa.texture }, uSum: { value: sum }, uJas: { value: kv ? h.jas : h.jas * 0.6 }, uO: { value: new T.Vector3(...h.okraj) }, uS: { value: new T.Vector3(...h.stred) }, uK: { value: new T.Vector3(...h.korona) }, uSk: { value: h.skvrny }, uV: { value: h.vybezky }, uR: { value: polomer }, uKor: { value: kv ? 0.62 : 0.6 } }
  const g = new T.Group()
  const telo = new T.Mesh(new T.SphereGeometry(1, kv ? 64 : 40, kv ? 44 : 28), new T.ShaderMaterial({
    uniforms: u, vertexShader: VS,
    fragmentShader: `uniform sampler2D uMapa,uSum; uniform float uCas,uJas,uSk; uniform vec3 uO,uS; varying vec3 vL,vW,vN; ${CTI}
void main(){ vec3 n=normalize(vL),V=normalize(cameraPosition-vW); float mu=max(0.,dot(normalize(vN),V)); vec2 u=uvK(n);
 vec2 p=texture2D(uSum,u*vec2(8.,4.)+vec2(uCas*.006,0.)).rg-.5, q=texture2D(uSum,u*vec2(14.,7.)-vec2(0.,uCas*.009)).ba-.5;
 vec4 m=cti(uMapa,u+vec2(uCas*.0004,0.)+(p+q)*.006);
 float g=m.r*(1.+(p.x+q.y)*.5);
 vec3 c=mix(uO,uS,smoothstep(.2,.95,g*.85+mu*.25)); c*=.3+1.2*g;
 c*=1.-m.g*uSk*.85; c+=uS*m.b*(1.-mu)*.5;
 // okrajové ztemnění: červená méně než modrá
 c*=vec3(.34,.24,.16)+vec3(.66,.76,.84)*pow(mu,.55);
 gl_FragColor=vec4(c*uJas,1.); ${GLSL_KONEC}}`,
  })); telo.scale.setScalar(polomer); g.add(telo)
  const korona = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: u,
    // čtverec natočený ke kameře; leží ve středu hvězdy, takže kotouč ho zakryje a bližší tělesa také
    vertexShader: 'uniform float uR; varying vec2 vU; void main(){ vU=position.xy; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*uR*4.6; gl_Position=projectionMatrix*v; }',
    fragmentShader: `uniform sampler2D uSum; uniform float uCas,uKor,uV; uniform vec3 uK,uO; varying vec2 vU;
void main(){ float r=length(vU)*4.6; if(r>4.6) discard; float a=atan(vU.y,vU.x)*.15915494+.5;
 float p=texture2D(uSum,vec2(a*3.,uCas*.0016+r*.02)).r, q=texture2D(uSum,vec2(a*11.,.37+uCas*.004-r*.06)).g, pas=smoothstep(.35,.8,p*.65+q*.35);
 float h=max(0.,r-1.);
 float k=exp(-h*7.)*.55+.11/(1.+h*h*3.)*(.35+1.7*pas)+.05*pas*exp(-h*.9);
 // protuberance: smyčky plazmatu těsně nad okrajem
 float s=texture2D(uSum,vec2(a*7.+uCas*.001,r*.55-uCas*.006)).b, t=texture2D(uSum,vec2(a*19.,r*1.6-uCas*.01)).a;
 float pr=smoothstep(.56,.74,s*.7+t*.3)*exp(-h*9.)*smoothstep(.995,1.03,r)*uV;
 k*=smoothstep(4.6,1.6,r)*smoothstep(.97,1.005,r);
 gl_FragColor=vec4((mix(uK,vec3(1.),exp(-h*9.)*.35)*k+mix(uO,uK,.35)*pr*2.2)*uKor*1.5,1.); ${GLSL_KONEC}}`,
  }))
  korona.renderOrder = 6; korona.frustumCulled = false; g.add(korona)
  return { g, telo, u, mapa }
}
function slunce(r: T.WebGLRenderer, id: string, polomer: number, kv: Kvalita): Teleso3D {
  const s = bezHacku(id), dvoj = /dvoj/.test(s)
  const druh = (x: string): 'zlute' | 'cerveny' | 'bile' => (/cerv|trpasl|slunce-b/.test(x) ? 'cerveny' : /bil/.test(x) ? 'bile' : 'zlute')
  const sum = sumovaTextura(256), objekt = new T.Group()
  const cast = dvoj
    ? [hvezda(r, HVEZDY.zlute, polomer * 0.6, kv, 3, sum), hvezda(r, HVEZDY.cerveny, polomer * 0.36, kv, 11, sum)]
    : [hvezda(r, HVEZDY[druh(s)], polomer, kv, cislo(s) % 50, sum)]
  for (const c of cast) objekt.add(c.g)
  const barvaSvetla = new T.Color(HVEZDY[dvoj ? 'zlute' : druh(s)].svetlo)
  if (dvoj) barvaSvetla.lerp(new T.Color(HVEZDY.cerveny.svetlo), 0.3)
  let cas = 0
  const rozestav = () => {
    if (!dvoj) return
    const a = cas * 0.03 + 0.6, v = new T.Vector3(Math.cos(a), 0, Math.sin(a))
    cast[0].g.position.copy(v).multiplyScalar(-polomer * 0.42); cast[1].g.position.copy(v).multiplyScalar(polomer * 0.8)
  }
  rozestav()
  return {
    objekt, hotovo: Promise.resolve(), barvaSvetla,
    snimek(dt) { cas += dt; rozestav(); for (const c of cast) { c.u.uCas.value = cas; c.telo.rotation.y = cas * 0.004 } },
    znicit() { for (const c of cast) c.mapa.dispose(); sum.dispose(); uklid(objekt) },
  }
}

/* ───────────────────────── kameny: shluk a kolo ───────────────────────── */

function kamen(seed: number): T.BufferGeometry {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position as T.BufferAttribute, v = new T.Vector3()
  const n = nahoda(seed), hrby = Array.from({ length: 6 }, () => ({ k: smer((n() - 0.5) * 160, n() * 360), s: (n() - 0.45) * 0.7 }))
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let q = 0.85; for (const h of hrby) q += h.s * Math.max(0, v.dot(h.k)) ** 3; v.multiplyScalar(q); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
}
/** Kameny jedním voláním (instance), prach druhým. */
function kameny(r: T.WebGLRenderer, id: string, polomer: number, kv: Kvalita, kolo: boolean): Teleso3D {
  const n = nahoda(cislo(id)), poc = [220, 650, 900][kv] * (kolo ? 2 : 1) | 0, prachu = [300, 700, 1100][kv] * (kolo ? 2 : 1) | 0
  const g0 = kamen(cislo(id) + 1), g = new T.InstancedBufferGeometry(); g.setAttribute('position', g0.attributes.position); g.setAttribute('normal', g0.attributes.normal); g.instanceCount = poc
  const iP = new Float32Array(poc * 4), iO = new Float32Array(poc * 4), iT = new Float32Array(poc * 4)
  const v = new T.Vector3()
  /** bod uvnitř tělesa; kámen o velikosti m nesmí přečnívat */
  const bod = (m: number, shluk: number) => {
    const u = n() * 6.2831853
    if (kolo) { const t = n(), rr = (0.46 + 0.54 * (t + 0.09 * Math.sin(t * 31) )) * (polomer - m); return v.set(Math.cos(u) * rr, (n() - 0.5) * (n() - 0.5) * polomer * 0.09, Math.sin(u) * rr) }
    const c = n() * 2 - 1, q = Math.sqrt(1 - c * c), rr = Math.pow(n(), shluk) * (polomer - m)
    return v.set(q * Math.cos(u) * rr, c * rr * 0.5, q * Math.sin(u) * rr)
  }
  for (let i = 0; i < poc; i++) {
    // mnoho drobných, pár velkých
    const vel = polomer * (kolo ? 0.0035 + 0.016 * n() ** 5 : 0.008 + 0.075 * n() ** 6)
    bod(vel * 1.5, 0.45); iP.set([v.x, v.y, v.z, vel], i * 4)
    v.set(n() - 0.5, n() - 0.5, n() - 0.5).normalize(); iO.set([v.x, v.y, v.z, (n() - 0.5) * 0.5], i * 4)
    iT.set([0.75 + n() * 0.7, 0.6 + n() * 0.45, 0.75 + n() * 0.5, n()], i * 4)
  }
  g.setAttribute('iP', new T.InstancedBufferAttribute(iP, 4)); g.setAttribute('iO', new T.InstancedBufferAttribute(iO, 4)); g.setAttribute('iT', new T.InstancedBufferAttribute(iT, 4))
  g.boundingSphere = new T.Sphere(new T.Vector3(), polomer)
  const u = { uSl: { value: new T.Vector3(1, 0, 0) }, uCas: { value: 0 }, uLed: { value: kolo ? 1 : 0 }, uPx: { value: 500 }, uR: { value: polomer } }
  const m = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 iP,iO,iT; uniform float uCas; varying vec3 vW,vN; varying float vT;
vec3 ot(vec3 p,vec3 k,float a){ float c=cos(a); return p*c+cross(k,p)*sin(a)+k*dot(k,p)*(1.-c); }
void main(){ float a=uCas*iO.w+iT.w*30.; vec3 p=ot(position*iT.xyz,iO.xyz,a)*iP.w+iP.xyz; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*ot(normalize(normal/iT.xyz),iO.xyz,a); vT=iT.w; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uSl; uniform float uLed; varying vec3 vW,vN; varying float vT;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); vec3 b=mix(mix(vec3(.085,.070,.058),vec3(.22,.18,.14),vT),mix(vec3(.20,.185,.17),vec3(.42,.41,.40),vT),uLed);
 b*=.8+.4*fract(sin(dot(floor(N*3.),vec3(12.9,78.2,37.7)))*43758.5);
 float l=max(0.,dot(N,uSl)); vec3 c=b*(l*1.45+.02+.05*max(0.,dot(N,-uSl)*.5+.5))+vec3(.5,.55,.65)*pow(1.-max(0.,dot(N,V)),4.)*max(0.,dot(-V,uSl))*.12; gl_FragColor=vec4(c,1.); ${GLSL_KONEC}}`,
  }))
  const pp = new Float32Array(prachu * 3), pa = new Float32Array(prachu)
  for (let i = 0; i < prachu; i++) { bod(polomer * 0.02, 0.6); pp.set([v.x, v.y, v.z], i * 3); pa[i] = n() }
  const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pp, 3)); gp.setAttribute('iA', new T.BufferAttribute(pa, 1)); gp.boundingSphere = g.boundingSphere
  const prach = new T.Points(gp, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    // z dálky drží tvar shluku; zblízka se vytrácí, ať nejsou vidět kolečka
    vertexShader: `attribute float iA; uniform float uPx,uR,uLed; uniform vec3 uSl; varying vec4 vC;
void main(){ vec4 w=modelMatrix*vec4(position,1.), mv=viewMatrix*w; gl_Position=projectionMatrix*mv; float s=uR*(.008+.022*iA*iA)*uPx/max(1.,-mv.z); gl_PointSize=clamp(s,1.6,10.);
 float proti=pow(max(0.,dot(normalize(w.xyz-cameraPosition),uSl)),4.); vec3 b=mix(vec3(.24,.20,.165),vec3(.40,.38,.35),uLed);
 vC=vec4(b*(.45+.75*iA+proti*1.2),(.30+.35*iA)*min(1.,s*s*.35+.45)*(1.-smoothstep(5.,26.,s))); }`,
    fragmentShader: `varying vec4 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*(1.-r)); ${GLSL_KONEC}}`,
  }))
  const objekt = new T.Group(), otoc = new T.Group(); otoc.add(m, prach); objekt.add(otoc); if (!kolo) otoc.rotation.set((n() - 0.5) * 0.15, n() * 6, (n() - 0.5) * 0.15)
  const W = new T.Vector3(); let cas = 0
  return {
    objekt, hotovo: Promise.resolve(), barvaSvetla: new T.Color(1, 1, 1),
    snimek(dt, sl, kamera) { cas += dt; u.uCas.value = cas; objekt.getWorldPosition(W); u.uSl.value.copy(sl).sub(W).normalize(); u.uPx.value = meritko(r, kamera); if (kolo) otoc.rotation.y = cas * 0.004 },
    znicit() { g0.dispose(); uklid(objekt) },
  }
}

/* ───────────────────────── mlhovina ───────────────────────── */

export const PECENI_MLHOVINA = `uniform float uZ; uniform vec3 uA,uB,uC,uK;
vec4 mapa(vec3 n){
 vec3 w=vec3(fbm(n*2.+uZ,5),fbm(n*2.+uZ+9.,5),fbm(n*2.+uZ+21.,5))-.5;
 vec3 w2=vec3(fbm(n*5.+w*3.+uZ,5),fbm(n*5.+w*3.+uZ+4.,5),fbm(n*5.+w*3.+uZ+8.,5))-.5;
 float kde=smoothstep(-.35,.85,dot(n,uK)+(fbm(n*1.5+uZ+50.,4)-.5)*1.9);
 float a=fbm(n*2.6+w*2.2+w2*.8+uZ,7), b=fbm(n*3.4+w*2.5+uZ+70.,6);
 float vl=1.-abs(fbm(n*6.+w2*3.5+w*2.+uZ+33.,6)*2.-1.);
 float oblak=pow(smoothstep(.40,.80,a),1.6), vlakna=pow(vl,7.)*smoothstep(.38,.65,a);
 vec3 c=mix(uA,uB,smoothstep(.40,.62,b))*oblak+uC*vlakna*.8+uC*pow(smoothstep(.62,.85,a),3.)*.8;
 float prach=smoothstep(.50,.66,fbm(n*4.5+w*3.+w2*1.5+uZ+120.,7)); c*=1.-prach*.85;
 c*=kde;
 return vec4(sqrt(clamp(c*.30,0.,1.)),1.); }`
/** Barvy a tvar mlhoviny ze semínka systému; stejné na mapě i v bitvě. */
export function receptMlhoviny(id: string) {
  const n = nahoda(cislo('mlha:' + id))
  const sady: Trojice[] = [[0x8a2440, 0x1f5a78, 0xe89a6a], [0x243a8a, 0x6a2a7a, 0x8ad0e0], [0x1a6a5a, 0x7a4a20, 0xe8d89a], [0x7a3018, 0x3a2a6a, 0xf0b070]]
  const sada = sady[cislo(id) % sady.length], v = (h: number) => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b) }
  return { sada, un: { uZ: { value: n() * 90 }, uA: { value: v(sada[0]) }, uB: { value: v(sada[1]) }, uC: { value: v(sada[2]) }, uK: { value: smer((n() - 0.5) * 70, n() * 360) } } }
}
function mlhovina(r: T.WebGLRenderer, id: string, kv: Kvalita): Teleso3D {
  const { sada, un } = receptMlhoviny(id), mapa = upec(r, kv === 2 ? 2048 : 1024, PECENI_MLHOVINA, un)
  const u = { uM: { value: mapa.texture }, uInvP: { value: new T.Matrix4() } }
  const m = new T.Mesh(troj(), new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, uniforms: u,
    vertexShader: 'uniform mat4 uInvP; varying vec3 vR; void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vR=transpose(mat3(viewMatrix))*(v.xyz/v.w); gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `uniform sampler2D uM; varying vec3 vR; void main(){ vec3 d=normalize(vR); vec3 c=textureLod(uM,vec2(atan(d.x,d.z)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989),0.).rgb; c=c*c*.8;
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0007; gl_FragColor=vec4(max(c,0.),1.); ${GLSL_KONEC}}`,
  }))
  m.frustumCulled = false; m.renderOrder = -9.5
  const objekt = new T.Group(); objekt.add(m)
  return {
    objekt, hotovo: Promise.resolve(), barvaSvetla: new T.Color(sada[1]).lerp(new T.Color(1, 1, 1), 0.6),
    snimek(_dt, _sl, kamera) { u.uInvP.value.copy(kamera.projectionMatrixInverse) },
    znicit() { mapa.dispose(); uklid(objekt) },
  }
}

/* ───────────────────────── vstup ───────────────────────── */

/**
 * id: 'mesic' = jméno tělesa (titan, phobos… neznámé = vymyšlený mrtvý měsíc); 'slunce' = 'zlute' | 'cerveny' | 'bile' | 'dvojhvezda'
 * (také id z mapy: slunce, slunce-a, slunce-b); u ostatních vymyšlených je id semínko vzhledu. 'pas' s id obsahujícím „prsten" = kolo.
 */
export function vytvorTeleso(r: T.WebGLRenderer, druh: DruhVzhledu, id: string, polomer: number, kvalita: Kvalita): Teleso3D {
  switch (druh) {
    case 'slunce': return slunce(r, id, polomer, kvalita)
    case 'zeme': case 'mars': case 'jupiter': case 'saturn': return skutecna(r, druh, polomer, kvalita)
    case 'mesic': return mesic(r, id, polomer, kvalita)
    case 'pas': return kameny(r, id, polomer, kvalita, /prsten/.test(bezHacku(id)))
    case 'prstenec': return kameny(r, id, polomer, kvalita, true)
    case 'mlhovina': return mlhovina(r, id, kvalita)
    default: return vymysleny(r, druh, id, polomer, kvalita)
  }
}
