/**
 * Bojová kamera — povrch lodí. Pancéřové desky jsou vyfocené z 3D geometrie
 * (tools/blender/povrchy.py → public/img/povrch), stahují se až s první lodí.
 * Když se nestáhnou, nakreslí se náhradní desky v canvasu a hra jede dál.
 */
import * as T from 'three'
import type { Zar } from './pravidla'
import { sPoskozenim, type Uniformy } from './povrch'

export type Styl = 'avalon' | 'imperium' | 'civil'

/** kolik jednotek lodi pokryje jedna dlaždice textury */
const DLAZDICE: Record<Styl, number> = { avalon: 10, imperium: 13, civil: 13 }
/** tatáž dlaždice u kreslené náhrady */
const DLAZDICE_KRESLENA = 11
/** násobek UV v glb (tools/blender/lode.py, UV_KROK) */
const UV_KROK = 1024

export function nahoda(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function platno(n: number, vypln: string): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  c.width = c.height = n
  const x = c.getContext('2d')!
  x.fillStyle = vypln
  x.fillRect(0, 0, n, n)
  return x
}

/** výšková mapa → normálová (dlaždice navazuje i přes okraj) */
function normaly(vyska: CanvasRenderingContext2D, n: number, sila: number): HTMLCanvasElement {
  const v = vyska.getImageData(0, 0, n, n).data
  const cil = platno(n, '#000')
  const o = cil.createImageData(n, n)
  const h = (x: number, y: number): number => v[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * sila
      const dy = (h(x, y + 1) - h(x, y - 1)) * sila
      const m = 1 / Math.hypot(dx, dy, 1)
      const i = (y * n + x) * 4
      o.data[i] = (dx * m * 0.5 + 0.5) * 255
      o.data[i + 1] = (dy * m * 0.5 + 0.5) * 255
      o.data[i + 2] = (m * 0.5 + 0.5) * 255
      o.data[i + 3] = 255
    }
  }
  cil.putImageData(o, 0, 0)
  return cil.canvas
}

export interface Sada {
  barva: T.Texture
  normala: T.Texture
  /** R = velké skvrny, G = drsnost, B = kovovost */
  hmota: T.Texture
  /** srovnání světlosti obou druhů povrchu, ať nátěr platí pro oba */
  jas: number
}

const MAPY = ['barva', 'normala', 'hmota'] as const
/** déle se na textury nečeká: záběr by zmeškal bitvu */
const CEKAT_MS = 8000

/** soubor textury; telefon má poloviční verzi */
export const souborPovrchu = (zaklad: string, styl: Styl, mapa: typeof MAPY[number], telefon: boolean): string =>
  `${zaklad}img/povrch/${styl}-${mapa}${telefon ? '-mala' : ''}.webp`

function nastav(t: T.Texture, dlazdice: number, srgb: boolean): T.Texture {
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.setScalar(1 / (UV_KROK * dlazdice))
  t.anisotropy = 8
  if (srgb) t.colorSpace = T.SRGBColorSpace
  return t
}

async function stahni(styl: Styl, zaklad: string, telefon: boolean): Promise<Sada> {
  const l = new T.TextureLoader()
  const [barva, normala, hmota] = await Promise.all(MAPY.map(async m =>
    nastav(await l.loadAsync(souborPovrchu(zaklad, styl, m, telefon)), DLAZDICE[styl], m === 'barva')))
  return { barva, normala, hmota, jas: 1.2 }
}

/** náhrada z canvasu. Avalon: dlouhé pravidelné desky. Ostatní: záplaty, tlusté sváry a rez. */
function desky(styl: Styl, n: number): Sada {
  const cisty = styl === 'avalon'
  const r = nahoda(cisty ? 4 : 9)
  const k = n / 1024
  const B = platno(n, '#e6e6e6')
  const V = platno(n, '#808080')
  const D = platno(n, cisty ? '#406cff' : '#4094ff')
  const pruhy = cisty ? [32, 64, 64, 96] : [28, 44, 60, 84, 100]
  for (let y = 0; y < 1024;) {
    const vy = Math.min(pruhy[Math.floor(r() * pruhy.length)], 1024 - y)
    for (let x = 0; x < 1024;) {
      const s = Math.min(cisty ? 96 + Math.floor(r() * 3) * 64 : 40 + Math.floor(r() * 150), 1024 - x)
      const ton = (r() - 0.5) * (cisty ? 0.16 : 0.42)
      B.fillStyle = ton > 0 ? `rgba(255,255,255,${ton})` : `rgba(0,0,0,${-ton})`
      B.fillRect(x * k, y * k, s * k, vy * k)
      const h = 128 + Math.floor((r() - 0.5) * (cisty ? 24 : 80))
      V.fillStyle = `rgb(${h},${h},${h})`
      V.fillRect(x * k, y * k, s * k, vy * k)
      const dr = Math.floor((cisty ? 92 : 128) + r() * 46)
      D.fillStyle = `rgb(64,${dr},255)`
      D.fillRect(x * k, y * k, s * k, vy * k)
      B.strokeStyle = cisty ? 'rgba(10,18,24,.5)' : 'rgba(12,8,4,.7)'
      V.strokeStyle = cisty ? '#3a3a3a' : '#1c1c1c'
      B.lineWidth = V.lineWidth = (cisty ? 1.3 : 3) * k
      B.strokeRect(x * k, y * k, s * k, vy * k)
      V.strokeRect(x * k, y * k, s * k, vy * k)
      // servisní poklopy a mřížky
      if (r() < (cisty ? 0.16 : 0.26) && s > 60 && vy > 40) {
        const [px, py, ps, pv] = [x + 10 + r() * (s - 50), y + 9, 22 + r() * 14, vy - 18]
        V.fillStyle = r() < 0.5 ? '#606060' : '#a8a8a8'
        V.fillRect(px * k, py * k, ps * k, pv * k)
        B.fillStyle = 'rgba(0,0,0,.24)'
        B.fillRect(px * k, py * k, ps * k, pv * k)
        if (r() < 0.5) {
          V.fillStyle = '#303030'
          for (let i = 4; i < pv - 3; i += 6) V.fillRect((px + 2) * k, (py + i) * k, (ps - 4) * k, 2.4 * k)
        }
      }
      // nýty jen u Impéria: hrubá dílna
      if (!cisty && vy > 50) {
        V.fillStyle = '#d0d0d0'
        for (let i = 8; i < s - 4; i += 14) V.fillRect((x + i) * k, (y + 5) * k, 3 * k, 3 * k)
      }
      x += s
    }
    y += vy
  }
  // stékající špína (Impérium rezavá, Avalon jen lehké šmouhy podél letu)
  for (let i = 0; i < (cisty ? 60 : 190); i++) {
    const [x, y, d] = [r() * 1024, r() * 1024, 40 + r() * (cisty ? 160 : 90)]
    const g = cisty
      ? B.createLinearGradient(x * k, 0, (x + d) * k, 0)
      : B.createLinearGradient(0, y * k, 0, (y + d) * k)
    g.addColorStop(0, cisty ? 'rgba(20,30,36,.16)' : r() < 0.5 ? 'rgba(96,38,14,.42)' : 'rgba(14,10,6,.4)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    B.fillStyle = g
    if (cisty) B.fillRect(x * k, y * k, d * k, (2 + r() * 5) * k)
    else B.fillRect(x * k, y * k, (3 + r() * 9) * k, d * k)
  }
  const tex = (c: HTMLCanvasElement, srgb = false): T.Texture => nastav(new T.CanvasTexture(c), DLAZDICE_KRESLENA, srgb)
  return {
    barva: tex(B.canvas, true),
    normala: tex(normaly(V, n, cisty ? 2.2 : 3.4)),
    hmota: tex(D.canvas),
    jas: 1,
  }
}

const zahod = (s: Sada): void => { for (const m of MAPY) s[m].dispose() }

/** textury jsou společné všem lodím jednoho stylu (a jednoho vykreslovače) */
export class Povrchy {
  private sady = new Map<Styl, Sada>()
  private stahuje = new Map<Styl, Promise<void>>()
  private konec = false
  /** barva světla, které obkresluje hrany lodí proti tmě; mění se s místem */
  readonly obrys = { value: new T.Color(0x86a8c8) }

  constructor(readonly telefon: boolean, private zaklad: string) {}

  /** stáhne textury stylu; nikdy neselže, v nouzi zůstane kreslená náhrada */
  priprav(styl: Styl): Promise<void> {
    if (this.sady.has(styl)) return Promise.resolve()
    let p = this.stahuje.get(styl)
    if (!p) {
      const sada = stahni(styl, this.zaklad, this.telefon).then(s => {
        // přišla pozdě: loď už má náhradu, nebo je po všem
        if (this.konec || this.sady.has(styl)) zahod(s)
        else this.sady.set(styl, s)
      }).catch(() => { /* nakreslí se náhrada */ })
      p = Promise.race([sada, new Promise<void>(r => { setTimeout(r, CEKAT_MS) })])
      this.stahuje.set(styl, p)
    }
    return p
  }

  sada(styl: Styl): Sada {
    let s = this.sady.get(styl)
    if (!s) this.sady.set(styl, s = desky(styl, this.telefon ? 512 : 1024))
    return s
  }

  zlikviduj(): void {
    this.konec = true
    for (const s of this.sady.values()) zahod(s)
    this.sady.clear()
  }
}

/** světla podle strany: okna, uzly, pohon, šachty (barva a jas) */
const SVETLA: Record<Zar, Record<'okna' | 'uzly' | 'pohon' | 'sachta', [number, number]>> = {
  avalon: { okna: [0xffe6bd, 2.1], uzly: [0x86d4ff, 2.6], pohon: [0x8fdcff, 5], sachta: [0x9dffd8, 1.7] },
  imperium: { okna: [0xffc27a, 1.7], uzly: [0xffa468, 2.6], pohon: [0xffb27a, 5], sachta: [0xff2c18, 2] },
  civil: { okna: [0xffd9a6, 1.9], uzly: [0xf2e6c4, 2.2], pohon: [0xffe2b8, 4.4], sachta: [0xffd070, 2.2] },
}

export interface Vzhled {
  styl: Styl
  /** nátěr nad texturou; chybí = základ stylu */
  nater?: number
  /** kolik rzi na plechu sedí (0–1): pirátům hodně, válečné lodi nic */
  rez?: number
}

/** základ stylu: odstín a světlost, kterou se násobí barvy z modelu; k tomu lesk a síla obrysu */
const ZAKLAD: Record<Styl, { barva: number; jas: number; kov: number; drsnost: number; obrys: number }> = {
  avalon: { barva: 0x9fb2c8, jas: 1.02, kov: 0.8, drsnost: 1, obrys: 0.55 },
  imperium: { barva: 0xbcc2cc, jas: 1.25, kov: 0.85, drsnost: 0.95, obrys: 0.75 },
  civil: { barva: 0xd6d4ce, jas: 1.05, kov: 0.7, drsnost: 1, obrys: 0.4 },
}

/**
 * Doplní shader trupu o tři věci: kovovost z téže textury jako drsnost, velké
 * skvrny špíny a rzi a světlou hranu proti tmě. Na telefonu se skvrny berou ze
 * vzorku, který už shader má; na počítači stojí jedno čtení navíc a rozbijí
 * opakování dlaždice. Vrstva poškození (povrch.ts) musí být připojená dřív.
 */
function sPovrchem(m: T.Material, povrchy: Povrchy, z: { rez: number; obrys: number }, trup: boolean): T.Material {
  const pred = m.onBeforeCompile
  const klic = m.customProgramCacheKey()
  const hruba = trup && !povrchy.telefon
  m.onBeforeCompile = (s, r) => {
    pred.call(m, s, r)
    Object.assign(s.uniforms, { obrys: povrchy.obrys, silaObrysu: { value: z.obrys }, rez: { value: z.rez } })
    s.fragmentShader = `uniform vec3 obrys;uniform float silaObrysu,rez;\n${s.fragmentShader}`
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(gl_FrontFacing){float hr=1.-clamp(dot(normalize(normal+nonPerturbedNormal),normalize(vViewPosition)),0.,1.);float vz=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
totalEmissiveRadiance+=obrys*silaObrysu*hr*hr*hr*(.45+.55*vz)*(1.-.9*clamp(po.x*1.15,0.,1.));}`)
    if (!trup) return
    s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor*=texelRoughness.b;
float sk=${hruba ? 'texture2D(roughnessMap,vRoughnessMapUv*.19+vec2(.37,.11)).r' : 'texelRoughness.r'};
diffuseColor.rgb*=1.06-.24*sk;roughnessFactor=min(1.,roughnessFactor+.1*sk);
// rez leze ze spár a drží se skvrn, celé desky nepokryje
float rz=rez*smoothstep(.42,1.05,sk*.45+texelRoughness.r*.3+(.62-sampledDiffuseColor.g)*1.1);
diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.5,.3),rz);metalnessFactor*=1.-.8*rz;roughnessFactor=mix(roughnessFactor,.9,rz);`)
  }
  m.customProgramCacheKey = () => `${klic}-povrch-${trup ? (hruba ? 'h' : 'j') : 't'}`
  return m
}

/** materiály jedné lodi podle jmen v glb; trup dostane i vrstvu poškození */
export function materialyLodi(v: Vzhled, zar: Zar, povrchy: Povrchy, u: Uniformy): Record<string, T.Material> {
  const { barva, normala, hmota, jas } = povrchy.sada(v.styl)
  const zs = ZAKLAD[v.styl]
  const svit = (c: number, k: number): T.MeshBasicMaterial =>
    new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })
  const s = SVETLA[zar]
  // avalonský trup v rukou protivníka: tentýž plech, jen zašlý
  const zakladni = v.styl === 'avalon' && zar !== 'avalon' ? 0xb0a596 : zs.barva
  const obrys = { rez: v.rez ?? 0, obrys: zs.obrys }
  return {
    trup: sPovrchem(sPoskozenim(new T.MeshStandardMaterial({
      color: new T.Color(v.nater ?? zakladni).multiplyScalar(jas * (v.nater === undefined ? zs.jas : 1)),
      map: barva, normalMap: normala, roughnessMap: hmota, vertexColors: true,
      metalness: zs.kov, roughness: zs.drsnost, envMapIntensity: 1,
      normalScale: new T.Vector2(1, 1),
    }), u, 'pevny'), povrchy, obrys, true),
    tma: sPovrchem(sPoskozenim(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.5 }), u, 'pevny'), povrchy, obrys, false),
    okna: sPoskozenim(svit(...s.okna), u, 'okna'),
    uzly: sPoskozenim(svit(...s.uzly), u, 'stav'),
    pohon: sPoskozenim(svit(...s.pohon), u, 'pohon'),
    // poziční světla mají barvu v modelu: bílá na přídi, rudá u šachet a ve štěrbinách
    svetla: sPoskozenim(new T.MeshBasicMaterial({ color: new T.Color(0xffffff).multiplyScalar(1.6), vertexColors: true }), u, 'pohon'),
    sachta: sPoskozenim(svit(...s.sachta), u, 'stav'),
  }
}
