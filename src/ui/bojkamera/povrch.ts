/**
 * Bojová kamera — poškození přímo v povrchu lodi. Rány jsou koule v souřadnicích
 * lodi: shader v nich trup vyřízne (dírou je vidět černý vnitřek), okolo ožehne
 * a okraj nechá žhnout. Geometrie zůstává jedna pro všechny lodě téže třídy.
 */
import * as T from 'three'
import type { Rana } from './rany'

/** pořadí v poli `stavy`: šachty L, šachty P, uzly, energetické zbraně L a P */
export const STAV_SACHTY_L = 0
export const STAV_SACHTY_P = 16
export const STAV_UZLY = 32
export const STAV_ENERGIE_L = 64
export const STAV_ENERGIE_P = 65
const STAVU = 66

export interface Uniformy {
  rany: { value: T.Vector4[] }
  druhy: { value: number[] }
  ran: { value: number }
  stavy: { value: number[] }
  okna: { value: number }
  pohon: { value: number }
  /** žhnutí okrajů 0–1 */
  zar: { value: number }
  /** rozlomení trupu: x řezu, která půlka zůstává (−1 záď, 1 příď, 0 celá), žhnutí lomu */
  lom: { value: T.Vector3 }
  /** převod z normalizovaných souřadnic glb do jednotek lodi */
  mez: { value: number }
  cas: { value: number }
}

export const noveUniformy = (max: number, mez: number, cas: { value: number }): Uniformy => ({
  rany: { value: Array.from({ length: max }, () => new T.Vector4(0, 0, 0, 1)) },
  druhy: { value: new Array<number>(max).fill(0) },
  ran: { value: 0 },
  stavy: { value: new Array<number>(STAVU).fill(1) },
  okna: { value: 1 }, pohon: { value: 1 }, zar: { value: 1 },
  lom: { value: new T.Vector3() },
  mez: { value: mez }, cas,
})

const DRUH = { dira: 0, ozeh: 1, zaplata: 2 } as const

export function nastavRany(u: Uniformy, rany: readonly Rana[]): void {
  const n = Math.min(rany.length, u.rany.value.length)
  for (let i = 0; i < n; i++) {
    u.rany.value[i].set(rany[i].p[0], rany[i].p[1], rany[i].p[2], rany[i].r)
    u.druhy.value[i] = DRUH[rany[i].druh]
  }
  u.ran.value = n
}

const VS_HLAVA = `attribute float dil;uniform float mez;uniform float stavy[${STAVU}];varying vec3 vL;varying float vJ;\n`
const VS_TELO = '\nvL=position*mez;vJ=dil<0.?1.:stavy[int(dil+.5)];\n'

const fsHlava = (max: number): string => `uniform vec4 rany[${max}];uniform float druhy[${max}];uniform int ran;
uniform float zar,okna,pohon,cas;uniform vec3 lom;varying vec3 vL;varying float vJ;
float zub(vec3 p){return sin(p.x*3.1+sin(p.y*4.7+p.z))*.5+sin(p.y*5.3+p.z*3.7+p.x*1.7)*.3+sin(p.x*11.+p.z*9.7-p.y*8.3)*.2;}
// x ožeh, y žhavý okraj, z záplata, w svár kolem ní; v díře zahodí bod
vec4 poskod(){vec4 o=vec4(0.);
if(ran>0){float z=zub(vL);for(int i=0;i<${max};i++){if(i>=ran)break;vec3 q=vL-rany[i].xyz;float r=rany[i].w;
if(dot(q,q)>r*r*12.)continue;float d=length(q)/r+z*.3;
if(druhy[i]<.5){if(d<1.)discard;o.x=max(o.x,1.-smoothstep(1.,2.7,d));o.y=max(o.y,1.-smoothstep(1.,1.2,d));}
else if(druhy[i]<1.5)o.x=max(o.x,1.-smoothstep(.55,1.5,d));
else{vec2 a=abs(q.xy)/(r*vec2(1.25,.8));float b=max(a.x,a.y);if(b<1.&&abs(q.z)<r*1.4){o.z=1.;o.w=max(o.w,smoothstep(.86,.94,b));}
o.x=max(o.x,.28*(1.-smoothstep(1.1,2.,d)));}}}
if(lom.y!=0.){float e=(vL.x-lom.x)*lom.y+zub(vL*.55)*1.5+zub(vL*1.7)*.4;if(e<0.)discard;
o.x=max(o.x,1.-smoothstep(.4,5.,e));o.y=max(o.y,(1.-smoothstep(0.,1.1,e))*lom.z);}
return o;}
`

type Druh = 'pevny' | 'stav' | 'okna' | 'pohon'

/** přidá materiálu vrstvu poškození; `druh` říká, co mu může zhasnout */
export function sPoskozenim(m: T.Material, u: Uniformy, druh: Druh): T.Material {
  const max = u.rany.value.length
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = VS_HLAVA + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${VS_TELO}`)
    const barva = druh === 'pevny'
      // vnitřek trupu za dírou je černý, jen u žhavých okrajů z něj svítí požár
      ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.27,.22)*(.75+.5*diffuseColor.g),po.z*.8);
diffuseColor.rgb*=1.-.75*po.w;diffuseColor.rgb*=mix(vec3(1.),vec3(.05,.045,.045),clamp(po.x*1.15,0.,1.));
if(!gl_FrontFacing)diffuseColor.rgb=vec3(.012,.01,.01);`
      : druh === 'stav' ? 'diffuseColor.rgb*=vJ*(1.-po.x);'
        : druh === 'pohon' ? 'diffuseColor.rgb*=pohon*(1.-po.x);'
          : `vec3 bu=floor(vL/vec3(1.7,.95,3.));float ho=fract(sin(dot(bu,vec3(12.99,78.23,37.72)))*43758.5);
float sv=smoothstep(ho-.015,ho+.015,okna*1.02-.01);if(okna<.97&&abs(okna-ho)<.09)sv*=.35+.65*step(.45,fract(sin(floor(cas*11.+ho*9.))*91.7));
diffuseColor.rgb*=mix(.012,1.,sv)*(1.-po.x);`
    // živá šachta nebo uzel svítí i uprostřed ožehu: počet světel musí sedět na stav lodi
    const rana = druh === 'stav' ? 'vec4 po=vec4(0.);if(vJ<.5)po=poskod();' : 'vec4 po=poskod();'
    s.fragmentShader = fsHlava(max) + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${rana}${barva}`)
    if (druh === 'pevny') {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// žhne jen část okraje, zbytek už vychladl; jinak díra vypadá jako obkreslená
float tep=smoothstep(-.25,.75,zub(vL*.62+vec3(3.,cas*.12,1.)))*(.8+.2*sin(cas*3.1+vL.x*2.3));
totalEmissiveRadiance+=vec3(2.6,.62,.1)*po.y*po.y*zar*(tep+lom.z);
if(!gl_FrontFacing){float hl=max(0.,zub(vL*.7+vec3(0.,cas*.5,0.)));totalEmissiveRadiance+=vec3(1.1,.26,.04)*hl*hl*.5*zar;}`)
    }
  }
  m.customProgramCacheKey = () => `rany-${druh}-${max}`
  // dírou musí být vidět odvrácená stěna; stín dál vrhá jen vnitřní strana jako u celé lodi
  m.side = T.DoubleSide
  m.shadowSide = T.BackSide
  return m
}
