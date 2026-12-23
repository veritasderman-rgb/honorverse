/** Bojová kamera — načtení 3D lodi a její gravitační klín. */
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { materialyLodi, type Styl } from './materialy'

export interface Uchyty {
  'sachty-l': T.Vector3[]; 'sachty-p': T.Vector3[]
  'cm-l': T.Vector3[]; 'cm-p': T.Vector3[]
  'pdlc-l': T.Vector3[]; 'pdlc-p': T.Vector3[]
  trysky: T.Vector3[]; uzly: T.Vector3[]
}

export interface Lod3D {
  /** střed lodi; otáčí se kurzem (y) a odvalením (x vnitřní skupiny) */
  skupina: T.Group
  trup: T.Group
  klin: T.Group
  uchyty: Uchyty
  styl: Styl
}

const STYL: Record<string, Styl> = { bastion: 'avalon', burgos: 'imperium' }

/** společné uniformy klínů — čas řídí scéna, aby byl snímek čistou funkcí času */
export const klinCas = { value: 0 }

const KLIN_VS = 'varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
// vlnění počítáme ze sinů, ne ze šumu: plocha klínu bývá přes půl obrazovky
const KLIN_FS = `varying vec2 U;uniform float cas,sila;uniform vec3 barva;
void main(){vec2 e=min(U,1.-U);
// na hraně vyhlazování dopočítá UV i mimo plochu a exponenciála by přebila celý obraz
float k=max(0.,min(e.x*1.45,e.y));
float w=sin(U.y*7.+cas*.5)*.35+sin(U.y*17.-cas*.8+U.x*4.)*.12;
float jemne=pow(abs(sin(U.x*52.-cas*2.2+w*2.)),10.);
float vlna=pow(abs(sin(U.x*6.5-cas*.9+w)),6.);
float mizi=smoothstep(0.,.3,k);
float okraj=exp(-k*95.)*.95+exp(-k*17.)*.2;
gl_FragColor=vec4(barva*(okraj+(jemne*.05+.03)*(.35+vlna)*mizi+.012)*sila,1.);}`

function postavKlin(styl: Styl): T.Group {
  const g = new T.Group()
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: {
      cas: klinCas, sila: { value: 0.8 },
      barva: { value: new T.Color(styl === 'avalon' ? 0x3f9dff : 0xff6a3a) },
    },
    vertexShader: KLIN_VS, fragmentShader: KLIN_FS,
  })
  // hrdlo (vpředu) je otevřenější než záď — dvě roviny skloněné proti sobě
  for (const s of [1, -1]) {
    const p = new T.Mesh(new T.PlaneGeometry(44, 30), m)
    p.rotation.set(-Math.PI / 2, 0, 0)
    const naklon = new T.Group()
    naklon.add(p)
    naklon.rotation.z = s * 0.11
    naklon.position.y = s * 10.5
    g.add(naklon)
  }
  return g
}

export async function nactiLod(model: string, zaklad: string, telefon: boolean): Promise<Lod3D> {
  const gltf = await new GLTFLoader().loadAsync(`${zaklad}models/${model}${telefon ? '-mala' : ''}.glb`)
  const styl = STYL[model]
  const mat = materialyLodi(styl, telefon)
  const trup = new T.Group()
  let extras: Record<string, number[][]> = {}
  gltf.scene.traverse(o => {
    if (o.userData['sachty-l']) extras = o.userData as Record<string, number[][]>
    if (!(o instanceof T.Mesh)) return
    const jm = (o.material as T.Material).name
    o.material = mat[jm]
    o.castShadow = jm === 'trup'
    o.receiveShadow = jm === 'trup' || jm === 'tma'
  })
  trup.add(gltf.scene)
  const uchyty = Object.fromEntries(
    Object.entries(extras).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.map(p => new T.Vector3(p[0], p[1], p[2]))]),
  ) as unknown as Uchyty
  const klin = postavKlin(styl)
  const valeni = new T.Group()
  valeni.add(trup, klin)
  const skupina = new T.Group()
  skupina.add(valeni)
  return { skupina, trup: valeni, klin, uchyty, styl }
}
