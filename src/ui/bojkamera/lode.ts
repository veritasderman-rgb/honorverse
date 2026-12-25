/** Bojová kamera — načtení 3D lodi, její stav a gravitační klín. */
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { materialyLodi, type Povrchy, type Vzhled } from './materialy'
import { BEZ_POSKOZENI, type Poskozeni } from './poskozeni'
import type { Zar } from './pravidla'
import {
  nastavRany, noveUniformy, STAV_ENERGIE_L, STAV_ENERGIE_P, STAV_SACHTY_L, STAV_SACHTY_P, STAV_UZLY,
  type Uniformy,
} from './povrch'
import {
  MAX_RAN, MAX_RAN_TELEFON, rozmistiKratery, zivaMista, type Bod, type MistaLodi, type Rana,
} from './rany'

export interface Uchyty {
  'sachty-l': T.Vector3[]; 'sachty-p': T.Vector3[]
  'cm-l': T.Vector3[]; 'cm-p': T.Vector3[]
  'pdlc-l': T.Vector3[]; 'pdlc-p': T.Vector3[]
  trysky: T.Vector3[]; uzly: T.Vector3[]
  /** ústí energetických zbraní na bocích (dopočítaná z geometrie) */
  'energie-l': T.Vector3[]; 'energie-p': T.Vector3[]
}

/** jednou stažený model; geometrii sdílí všechny lodě téže třídy */
export interface Sablona {
  model: string
  dily: { geometrie: T.BufferGeometry; material: string }[]
  mez: number
  uchyty: Uchyty
  mista: MistaLodi
  /** obal trupu v jednotkách lodi */
  obal: T.Box3
}

export interface Lod3D {
  model: string
  zar: Zar
  /** střed lodi; otáčí se kurzem (y) a odvalením (x vnitřní skupiny) */
  skupina: T.Group
  trup: T.Group
  klin: T.Group
  uchyty: Uchyty
  obal: T.Box3
  /** délka proti Bastionu (30 jednotek) — podle ní se roztahuje kamera i klín */
  meritko: number
  uniformy: Uniformy
  /** čerstvé díry, ze kterých šlehá oheň */
  ohne: T.Vector3[]
  poskozeni: Poskozeni
}

/** kupecký nátěr: nákladní loď a Q-loď ho mají společný, jinak by se past prozradila dřív, než má */
const OBCHODNI: Vzhled = { styl: 'civil', nater: 0xc4ccd6, rez: 0.45 }
/** poslepované trupy: lodní plech, ze kterého leze rez */
const PIRATSKY: Vzhled = { styl: 'imperium', nater: 0xc8c8c8, rez: 1 }

export const VZHLED: Record<string, Vzhled> = {
  freighter: OBCHODNI, qship: OBCHODNI,
  runner: { styl: 'civil', nater: 0xccd4de, rez: 0.15 },
  stanice: { styl: 'civil', nater: 0xb8c4d2, rez: 0.1 },
  salupa: PIRATSKY, korzar: PIRATSKY,
}
for (const m of ['vichr', 'sokol', 'bastion', 'praporec', 'vladar', 'kuryr']) VZHLED[m] = { styl: 'avalon' }
for (const m of ['cadiz', 'sevilla', 'burgos', 'aragon', 'toledo']) VZHLED[m] = { styl: 'imperium' }
// stavby módu Dobývání Pomezí: stejné stanici, jen různě ošlehané
for (const m of ['dul', 'rafinerie', 'habitat', 'laborator', 'pevnost', 'lodenice', 'kolebka', 'brana']) VZHLED[m] = { styl: 'civil', nater: 0xc4ccd4, rez: m === 'dul' ? 0.5 : 0.12 }
/** kulisy bez vlastního vzhledu */
export const vzhledModelu = (model: string): Vzhled => VZHLED[model] ?? { styl: 'imperium' }

/** společné uniformy klínů a požárů — čas řídí scéna, aby byl snímek čistou funkcí času */
export const klinCas = { value: 0 }

const KLIN_VS = `varying vec2 U;void main(){U=uv;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`
// vlnění počítáme ze sinů, ne ze šumu: plocha klínu bývá přes půl obrazovky
const KLIN_FS = `varying vec2 U;uniform float cas,sila;uniform vec2 konce;uniform vec3 barva;
void main(){vec2 e=min(U,1.-U);
// na hraně vyhlazování dopočítá UV i mimo plochu a exponenciála by přebila celý obraz
float k=max(0.,min(e.x*1.45,e.y));
float w=sin(U.y*7.+cas*.5)*.35+sin(U.y*17.-cas*.8+U.x*4.)*.12;
float jemne=pow(abs(sin(U.x*52.-cas*2.2+w*2.)),10.);
float vlna=pow(abs(sin(U.x*6.5-cas*.9+w)),6.);
float mizi=smoothstep(0.,.3,k);
float okraj=exp(-k*95.)*.95+exp(-k*17.)*.2;
// poškozený prstenec svůj konec klínu neudrží: slábne, trhá se a poblikává
float f=mix(konce.x,konce.y,smoothstep(.15,.85,U.x));
if(f<.98){float t=sin(U.x*23.+sin(U.y*19.+cas)*1.6)*.5+.5;f*=mix(1.,smoothstep(1.-f-.25,1.-f+.25,t),.85);f*=1.-(1.-f)*.45*step(.55,fract(sin(floor(cas*8.))*43.7));}
gl_FragColor=vec4(barva*(okraj+(jemne*.05+.03)*(.35+vlna)*mizi+.012)*sila*f,1.);}`

export const BARVA_KLINU: Record<Zar, number> = { avalon: 0x3f9dff, imperium: 0xff6a3a, civil: 0xc9b98a }

export const materialKlinu = (zar: Zar, sila: number): T.ShaderMaterial => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  uniforms: {
    cas: klinCas, sila: { value: sila }, konce: { value: new T.Vector2(1, 1) },
    barva: { value: new T.Color(BARVA_KLINU[zar]) },
  },
  vertexShader: KLIN_VS, fragmentShader: KLIN_FS,
})

function postavKlin(zar: Zar, k: number, obal: T.Box3): T.Group {
  const g = new T.Group()
  const m = materialKlinu(zar, 0.8)
  // hrdlo (vpředu) je otevřenější než záď — dvě roviny skloněné proti sobě
  const rovina = new T.PlaneGeometry(44 * k, Math.max(30 * k, obal.max.z * 2.6))
  for (const s of [1, -1]) {
    const p = new T.Mesh(rovina, m)
    p.rotation.set(-Math.PI / 2, 0, 0)
    const naklon = new T.Group()
    naklon.add(p)
    naklon.rotation.z = s * 0.11
    // vysoká věž nesmí klínem prorůst
    naklon.position.y = s * Math.max(10.5 * k, (s > 0 ? obal.max.y : -obal.min.y) + 1.2)
    g.add(naklon)
  }
  return g
}

/** číslo dílu pro pole stavů: která šachta, uzel nebo zbraň k vrcholu patří */
function cislaDilu(g: T.BufferGeometry, material: string, u: Uchyty, mez: number): void {
  const p = g.getAttribute('position')
  const d = new Float32Array(p.count).fill(-1)
  const v = new T.Vector3()
  const nejblizsi = (body: T.Vector3[]): [number, number] => {
    let i = -1, m = Infinity
    body.forEach((b, j) => { const q = b.distanceToSquared(v); if (q < m) { m = q; i = j } })
    return [i, Math.sqrt(m)]
  }
  if (material === 'sachta' || material === 'uzly') {
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(mez)
      if (material === 'sachta') {
        const [l, dl] = nejblizsi(u['sachty-l'])
        const [r, dr] = nejblizsi(u['sachty-p'])
        d[i] = dl <= dr ? STAV_SACHTY_L + Math.min(15, l) : STAV_SACHTY_P + Math.min(15, r)
      } else {
        // tentýž svítící materiál mají i ústí energetických zbraní na bocích
        const [n, dn] = nejblizsi(u.uzly)
        d[i] = n >= 0 && dn < 1.6 ? STAV_UZLY + Math.min(31, n) : v.z < 0 ? STAV_ENERGIE_L : STAV_ENERGIE_P
        if (d[i] >= STAV_ENERGIE_L) {
          const usti = u[v.z < 0 ? 'energie-l' : 'energie-p']
          const znama = usti.find(b => b.distanceToSquared(v) < 1.7)
          if (!znama) usti.push(v.clone())
          else if (Math.abs(v.z) > Math.abs(znama.z)) znama.z = v.z
        }
      }
    }
  }
  g.setAttribute('dil', new T.BufferAttribute(d, 1))
}

export async function nactiSablonu(model: string, zaklad: string, telefon: boolean): Promise<Sablona> {
  const gltf = await new GLTFLoader().loadAsync(`${zaklad}models/${model}${telefon ? '-mala' : ''}.glb`)
  let extras: Record<string, number[][]> = {}
  let mez = 1
  const meshe: T.Mesh[] = []
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse(o => {
    if (o.userData['sachty-l']) { extras = o.userData as Record<string, number[][]>; mez = o.scale.x }
    if (o instanceof T.Mesh) meshe.push(o as T.Mesh)
  })
  const bod = (k: string): T.Vector3[] => (extras[k] ?? []).map(p => new T.Vector3(p[0], p[1], p[2]))
  const uchyty: Uchyty = {
    'sachty-l': bod('sachty-l'), 'sachty-p': bod('sachty-p'), 'cm-l': bod('cm-l'), 'cm-p': bod('cm-p'),
    'pdlc-l': bod('pdlc-l'), 'pdlc-p': bod('pdlc-p'), trysky: bod('trysky'), uzly: bod('uzly'),
    'energie-l': [], 'energie-p': [],
  }
  const obal = new T.Box3()
  const dily = meshe.map(m => {
    const material = (m.material as T.Material).name
    ;(m.material as T.Material).dispose()
    cislaDilu(m.geometry, material, uchyty, mez)
    m.geometry.computeBoundingBox()
    if (material === 'trup') obal.copy(m.geometry.boundingBox!)
    return { geometrie: m.geometry, material }
  })
  obal.min.multiplyScalar(mez)
  obal.max.multiplyScalar(mez)
  const cisla = (v: T.Vector3[]): Bod[] => v.map(p => [p.x, p.y, p.z])
  const mista: MistaLodi = {
    sachtyL: cisla(uchyty['sachty-l']), sachtyP: cisla(uchyty['sachty-p']), uzly: cisla(uchyty.uzly),
    polodelka: (obal.max.x - obal.min.x) / 2, polosirka: (obal.max.z - obal.min.z) / 2,
  }
  return { model, dily, mez, uchyty, mista, obal }
}

/** loď z hotové šablony: vlastní světla a rány, společná geometrie */
export function postavLod(s: Sablona, zar: Zar, povrchy: Povrchy, telefon: boolean): Lod3D {
  const uniformy = noveUniformy(telefon ? MAX_RAN_TELEFON : MAX_RAN, s.mez, klinCas)
  const mat = materialyLodi(vzhledModelu(s.model), zar, povrchy, uniformy)
  const telo = new T.Group()
  telo.scale.setScalar(s.mez)
  for (const d of s.dily) {
    const m = new T.Mesh(d.geometrie, mat[d.material])
    m.castShadow = d.material === 'trup'
    m.receiveShadow = d.material === 'trup' || d.material === 'tma'
    telo.add(m)
  }
  const meritko = Math.max(s.obal.max.x - s.obal.min.x, (s.obal.max.z - s.obal.min.z) * 1.15) / 32
  const klin = postavKlin(zar, meritko, s.obal)
  const valeni = new T.Group()
  valeni.add(telo, klin)
  const skupina = new T.Group()
  skupina.add(valeni)
  // stanice nemá impelery, a tedy ani klín
  klin.userData.ma = s.uchyty.uzly.length > 0
  klin.visible = klin.userData.ma
  return {
    model: s.model, zar, skupina, trup: valeni, klin, uchyty: s.uchyty, obal: s.obal, meritko,
    uniformy, ohne: [], poskozeni: BEZ_POSKOZENI,
  }
}

/** překreslí loď do daného stavu; `jizvy` = zacelené stopy z minula */
export function nastavStav(l: Lod3D, mista: MistaLodi, p: Poskozeni, seed: number, jizvy: Poskozeni | null = null): void {
  l.poskozeni = p
  const u = l.uniformy
  const max = u.rany.value.length
  const cerstve = rozmistiKratery(p, mista, seed, false, max)
  const stare: Rana[] = jizvy ? rozmistiKratery(jizvy, mista, seed, true, max - cerstve.length) : []
  nastavRany(u, [...cerstve, ...stare])
  // hoří jen skutečné díry, a jen pár největších: oheň je znak, ne výplň
  l.ohne = cerstve.filter(r => r.druh === 'dira').slice(0, 5).map(r => new T.Vector3(...r.p))
  zivaMista(l.uchyty['sachty-l'].length, p.sachtyL, seed + 100).forEach((z, i) => { u.stavy.value[STAV_SACHTY_L + i] = z ? 1 : 0 })
  zivaMista(l.uchyty['sachty-p'].length, p.sachtyP, seed + 200).forEach((z, i) => { u.stavy.value[STAV_SACHTY_P + i] = z ? 1 : 0 })
  for (const prid of [true, false]) {
    const kde = l.uchyty.uzly.flatMap((b, i) => ((b.x > 0) === prid ? [i] : []))
    zivaMista(kde.length, prid ? p.uzlyPrid : p.uzlyZad, seed + (prid ? 300 : 400))
      .forEach((z, i) => { u.stavy.value[STAV_UZLY + kde[i]] = z ? 1 : 0 })
  }
  u.stavy.value[STAV_ENERGIE_L] = p.energieL
  u.stavy.value[STAV_ENERGIE_P] = p.energieP
  u.okna.value = p.okna
  // bez impelerů není co pohánět; stanice je nemá vůbec
  u.pohon.value = l.uchyty.uzly.length > 0 ? 0.12 + 0.88 * (p.uzlyPrid + p.uzlyZad) / 2 : 1
  u.zar.value = 1
  u.lom.value.set(0, 0, 0)
  nastavKlin(l, p.klin, p.uzlyZad, p.uzlyPrid)
}

/** síla klínu; záď a příď drží každá svůj prstenec */
export function nastavKlin(l: Lod3D, sila: number, zad = 1, prid = 1): void {
  l.klin.visible = l.klin.userData.ma === true && sila > 0.02
  l.klin.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    const u = (o.material as T.ShaderMaterial).uniforms
    u.sila.value = 0.8 * (0.35 + 0.65 * Math.min(1, sila))
    u.konce.value.set(0.12 + 0.88 * zad, 0.12 + 0.88 * prid)
  })
}

/** uvolní, co loď nesdílí s ostatními */
export function zrusLod(l: Lod3D): void {
  l.skupina.removeFromParent()
  l.trup.traverse(o => { if (o instanceof T.Mesh) (o.material as T.Material).dispose() })
  l.klin.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose() })
}

export const zrusSablonu = (s: Sablona): void => { for (const d of s.dily) d.geometrie.dispose() }
