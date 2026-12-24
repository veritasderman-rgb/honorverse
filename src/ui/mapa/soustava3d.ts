/**
 * Prohlídka soustavy — 3D pohled na místo mise. Stahuje se líně a stojí na
 * jevišti bojové kamery: tatáž hvězda, planety a stavby, jaké hráč uvidí
 * v bitvě, uprostřed vraky lodí, které tu zůstaly. Kamera krouží kolem nich.
 */
import * as T from 'three'
import { Jeviste, V } from '../bojkamera/jeviste'
import type { Kulisa } from '../bojkamera/kulisy'
import { nahoda } from '../bojkamera/materialy'
import type { Misto } from '../bojkamera/mista'
import { MODELY } from '../bojkamera/pravidla'
import { smerV } from '../bojkamera/prostredi'
import { OHEN } from '../bojkamera/efekty'
import type { Vrak } from './trosky'

/** vzdálenost kamery od středu; blíž ke kulisám okolí (64+) už nesmí */
const R = 46
/** kolik vraků se kreslí a jak velké jsou proti lodím v bitvě */
const VRAKU = { telefon: 7, pocitac: 14 }
const MERITKO = 0.34
const MEZE = { sklon: 0.95, fovMin: 24, fovMax: 58 }

interface Kus { kulisa: Kulisa; i: number; p: T.Vector3; osa: T.Vector3; faze: number; rychlost: number; k: number }

/** rozdělí místa v obraze: každá třída aspoň jedno, zbytek podle počtu */
export function rozdel(vraky: readonly Vrak[], strop: number): { vrak: Vrak; kolik: number }[] {
  const zname = vraky.filter(v => v.trida in MODELY).slice(0, strop)
  const v = zname.map(vrak => ({ vrak, kolik: 1 }))
  for (let volno = strop - v.length, pohyb = true; volno > 0 && pohyb;) {
    pohyb = false
    for (const x of v) if (volno > 0 && x.kolik < x.vrak.pocet) { x.kolik++; volno--; pohyb = true }
  }
  return v
}

/** místo, jak vypadá po bitvě: přibudou trosky a zničená imperiální stanice už nestojí */
export function mistoPoBitve(m: Misto, vraky: readonly Vrak[]): Misto {
  let stanic = vraky.filter(v => v.strana === 'enemy' && v.trida === 'station-zeta').reduce((a, v) => a + v.pocet, 0)
  const lodi = vraky.reduce((a, v) => a + v.pocet, 0)
  return {
    ...m,
    // na mapě hvězda svítí i tam, kde ji bojový záběr nechává mimo obraz
    hvezda: { ...m.hvezda, videt: true },
    stavby: m.stavby?.filter(s => s.zar !== 'imperium' || stanic-- <= 0),
    pole: lodi > 0 ? [...(m.pole ?? []), { druh: 'vraky', pocet: Math.min(10, 2 + lodi) }] : m.pole,
  }
}

export class Soustava3D {
  private j: Jeviste
  private yaw = 0
  private sklon = 0.2
  private fov = 44
  private setrvacnost = 0
  private kusy: Kus[] = []
  private zare: { p: T.Vector3; faze: number }[] = []
  private kulisy: Kulisa[] = []
  /** nejnovější stavba; starší rozdělaná práce se zahodí */
  private poradi = 0

  constructor(platno: HTMLCanvasElement, zaklad: string, private telefon: boolean, private klid: boolean) {
    this.j = new Jeviste(platno, { telefon, klid, zaklad })
    this.j.rucniKamera = true
  }

  get plocha(): WebGL2RenderingContext { return this.j.r.getContext() as WebGL2RenderingContext }

  /** postaví soustavu; hotovo je, až je všechno stažené a shadery přeložené */
  async postav(misto: Misto, vraky: readonly Vrak[]): Promise<boolean> {
    const n = ++this.poradi
    this.uklidVraky()
    const m = mistoPoBitve(misto, vraky)
    await this.j.pripravMisto(m)
    if (n !== this.poradi) return false
    const nove = await this.postavVraky(vraky)
    if (n !== this.poradi) { for (const k of nove.kulisy) k.zrus(); return false }
    this.kusy = nove.kusy
    this.kulisy = nove.kulisy
    this.zare = nove.kusy.slice(0, 6).map(k => ({ p: k.p, faze: k.faze }))
    for (const k of nove.kulisy) this.j.scena.add(k.skupina)
    this.srovnej(0)
    // hvězda soustavy je tu hlavní světlo; stíny se počítají jednou
    const s = smerV(m.hvezda.smer)
    this.j.nasvit(V(), V(s.x, Math.max(0.35, s.y), s.z + 0.55), 1)
    // úvodní pohled: velká planeta patří pod obzor, vzdálená vedle středu
    const p = m.planeta ?? m.mesic
    const obzor = !!p && p.velikost > 30
    this.yaw = obzor || !p ? 0.12 : -p.smer[0] * Math.PI / 180 * (this.j.pomer < 1 ? 1 : 0.6)
    this.sklon = obzor ? 0.3 : 0.1
    this.fov = this.j.pomer < 1 ? 56 : 44
    this.setrvacnost = 0
    if (nove.kulisy.length) await this.j.preloz().catch(() => { /* přeloží se při kreslení */ })
    return n === this.poradi
  }

  private async postavVraky(vraky: readonly Vrak[]): Promise<{ kusy: Kus[]; kulisy: Kulisa[] }> {
    const kusy: Kus[] = []
    const kulisy: Kulisa[] = []
    const q = nahoda(17)
    let poradi = 0
    for (const { vrak, kolik } of rozdel(vraky, this.telefon ? VRAKU.telefon : VRAKU.pocitac)) {
      const model = MODELY[vrak.trida]
      try {
        await this.j.pripravFlotilu([model])
        const kulisa = this.j.lodeFlotily(model, kolik, vrak.strana === 'player' ? 'avalon' : vrak.strana === 'enemy' ? 'imperium' : 'civil')
        // mrtvá loď: okna, uzly a trysky zhasly a plech je ožehlý
        kulisa.skupina.traverse(o => {
          if (!(o instanceof T.InstancedMesh)) return
          if (o.material instanceof T.MeshBasicMaterial) o.visible = false
          else (o.material as T.MeshStandardMaterial).color?.multiplyScalar(0.5)
        })
        kulisa.kolik(kolik)
        kulisy.push(kulisa)
        for (let i = 0; i < kolik; i++, poradi++) {
          // sluneční spirála: vraky drží rozestup a nikdy se nekryjí celé
          const a = poradi * 2.399963, r = poradi === 0 ? 3 : 7 + 5.6 * Math.sqrt(poradi)
          kusy.push({
            kulisa, i, k: MERITKO * (vrak.trida === 'station-zeta' ? 0.75 : 1),
            p: V(Math.cos(a) * r, (q() - 0.5) * 11, Math.sin(a) * r * 0.8),
            osa: V(q() - 0.5, q() - 0.5, q() - 0.5).normalize(), faze: q() * 6.28, rychlost: (q() - 0.5) * 0.09,
          })
        }
      } catch { /* bez modelu zůstane vrak aspoň v seznamu */ }
    }
    return { kusy, kulisy }
  }

  private uklidVraky(): void {
    for (const k of this.kulisy) k.zrus()
    this.kulisy = []
    this.kusy = []
    this.zare = []
  }

  private srovnej(t: number): void {
    const kv = new T.Quaternion()
    for (const k of this.kusy) k.kulisa.postav(k.i, k.p, kv.setFromAxisAngle(k.osa, k.faze + (this.klid ? 0 : t * k.rychlost)), k.k)
    for (const k of this.kulisy) k.hotovo()
  }

  velikost(w: number, h: number, volno: { x: number; y: number; w: number; h: number }, stupen: number): void {
    this.j.kvalita(stupen)
    this.j.velikost(w, h, volno)
  }

  /** posun prstu v pixelech */
  otoc(dx: number, dy: number, tahne = true): void {
    const k = this.fov * 0.00011
    this.yaw -= dx * k
    this.sklon = Math.min(MEZE.sklon, Math.max(-MEZE.sklon, this.sklon + dy * k))
    // dojezd nesmí po prudkém škubnutí roztočit celou soustavu
    this.setrvacnost = tahne ? Math.min(0.025, Math.max(-0.025, -dx * k)) : 0
  }
  pust(): void { if (this.klid) this.setrvacnost = 0 }
  priblizit(k: number): void { this.fov = Math.min(MEZE.fovMax, Math.max(MEZE.fovMin, this.fov / k)) }

  snimek(t: number, dt: number, tahne: boolean): void {
    if (!tahne) {
      this.yaw += this.setrvacnost
      this.setrvacnost *= Math.exp(-dt * 4)
      if (!this.klid) this.yaw += dt * 0.012
    }
    const { kamera } = this.j
    if (kamera.fov !== this.fov) { kamera.fov = this.fov; kamera.updateProjectionMatrix() }
    const c = Math.cos(this.sklon)
    kamera.position.set(Math.sin(this.yaw) * c, Math.sin(this.sklon), Math.cos(this.yaw) * c).multiplyScalar(R)
    kamera.lookAt(0, 0, 0)
    this.srovnej(t)
    this.j.vykresli(this.klid ? 0 : t, () => {
      const cas = this.klid ? 1 : t
      for (const z of this.zare) {
        this.j.zare.pridej(z.p, 2.6, TEPLO, 0.2 + 0.07 * Math.sin(cas * 2.1 + z.faze))
        this.j.zare.pridej(z.p, 0.9, ZAR, 0.35, OHEN, (cas * 0.13 + z.faze) % 1)
      }
    })
  }

  zlikviduj(): void {
    this.poradi++
    this.uklidVraky()
    this.j.zlikviduj()
  }
}
const TEPLO = new T.Color(0xff7a38)
const ZAR = new T.Color(0xffc98a)
