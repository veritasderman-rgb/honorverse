/**
 * Hangár — otáčecí loď v přípravě mise a na kartě třídy. Kreslí si sám jen
 * vlastní plátno; o fallback, líné stažení a konec se stará hangar.ts.
 */
import * as T from 'three'
import { Jeviste, V } from './jeviste'
import type { Poskozeni } from './poskozeni'
import type { Zar } from './pravidla'

export interface LodVHangaru {
  model: string
  zar: Zar
  poskozeni: Poskozeni
  jizvy: Poskozeni | null
  seed: number
}

/** samovolné otáčení (rad/s) */
const OTACENI = 0.16

export class Hangar3D {
  private j: Jeviste
  private uhel = -1.2
  private vyska = 0.32
  private setrvacnost = 0
  private tahne = false
  private k = 1

  constructor(private platno: HTMLCanvasElement, zaklad: string, telefon: boolean, private klid: boolean) {
    this.j = new Jeviste(platno, { telefon, klid, zaklad, hangar: true })
    this.j.rucniKamera = true
    this.j.r.toneMappingExposure = 1.55
    this.j.scena.background = new T.Color(0x0c1a18)
    let x = 0, y = 0
    platno.style.touchAction = 'pan-y'
    platno.addEventListener('pointerdown', e => {
      this.tahne = true
      x = e.clientX; y = e.clientY
      platno.setPointerCapture(e.pointerId)
    })
    platno.addEventListener('pointermove', e => {
      if (!this.tahne) return
      this.setrvacnost = -(e.clientX - x) * 0.011
      this.uhel += this.setrvacnost
      this.vyska = Math.min(1.25, Math.max(-0.5, this.vyska + (e.clientY - y) * 0.007))
      x = e.clientX; y = e.clientY
    })
    const pust = (): void => { this.tahne = false }
    platno.addEventListener('pointerup', pust)
    platno.addEventListener('pointercancel', pust)
  }

  async priprav(l: LodVHangaru): Promise<void> {
    await this.j.priprav([l.model])
    const lod = this.j.ukazLod(l.model, l.zar, l.poskozeni, l.seed, l.jizvy)
    lod.klin.visible = false
    this.k = lod.meritko
    // ukázat se má ten horší bok
    if (l.poskozeni.bokL > l.poskozeni.bokP) this.uhel = 1.2
    this.lod = lod
    this.j.scena.add(plosina(lod.meritko, lod.obal.min.y))
  }

  private lod: ReturnType<Jeviste['ukazLod']> | null = null

  velikost(w: number, h: number, stupen: number): void {
    this.j.kvalita(stupen)
    this.j.velikost(w, h)
  }

  /** otočí o dt a vykreslí; `t` řídí plameny */
  snimek(t: number, dt: number): void {
    if (!this.tahne) {
      this.uhel += this.setrvacnost
      this.setrvacnost *= Math.exp(-dt * 5)
      if (Math.abs(this.setrvacnost) < 1e-4) this.setrvacnost = 0
      if (!this.klid) this.uhel += OTACENI * dt
    }
    const { kamera } = this.j
    const l = this.lod
    if (!l) return
    // vysoká věž se stožárem se musí vejít celá, i když je loď krátká
    const stred = (l.obal.max.y + l.obal.min.y) / 2
    const r = Math.max(35 * this.k * Math.max(1, 1.75 / this.j.pomer), (l.obal.max.y - l.obal.min.y) * 2.35)
    const c = Math.cos(this.vyska)
    kamera.position.set(Math.cos(this.uhel) * c, Math.sin(this.vyska), -Math.sin(this.uhel) * c).multiplyScalar(r)
    kamera.lookAt(V(0.3 * this.k, stred, 0))
    // světlo jde s kamerou, ať je loď čitelná z každé strany
    this.j.nasvit(V(), V(Math.cos(this.uhel + 0.6), 0.85, -Math.sin(this.uhel + 0.6)), this.k)
    this.j.vykresli(t, () => {
      this.j.trysky(l, 0.55)
      this.j.ohne(l, t, 0.8)
    })
  }

  zlikviduj(): void { this.j.zlikviduj(); this.platno.remove() }
}

/** obrysy hangárového stání pod lodí: jen pár tenkých čar, ať má loď kde stát */
function plosina(k: number, dno: number): T.Group {
  const g = new T.Group()
  const m = new T.LineBasicMaterial({ color: 0x2f7a52, transparent: true, opacity: 0.4 })
  const kruh = (r: number): void => {
    const p = Array.from({ length: 97 }, (_, i) => V(Math.cos(i / 48 * Math.PI) * r, 0, Math.sin(i / 48 * Math.PI) * r))
    g.add(new T.Line(new T.BufferGeometry().setFromPoints(p), m))
  }
  kruh(13 * k); kruh(19 * k); kruh(19.5 * k)
  const p: T.Vector3[] = []
  for (let i = 0; i < 24; i++) {
    const a = i / 12 * Math.PI
    p.push(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(19.5 * k), V(Math.cos(a), 0, Math.sin(a)).multiplyScalar((i % 6 ? 20.6 : 23) * k))
  }
  g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(p), m))
  g.position.y = dno - 1.6 * k
  return g
}
