/**
 * Bojová kamera — skok do hyperprostoru: uzly se rozjasní, prostor se před lodí
 * stáhne do prstence a loď v něm zmizí. Poslední vteřina patří prázdnu.
 */
import * as T from 'three'
import { SKOK } from './casovani'
import { HVEZDA, VLNA } from './efekty'
import { BILA, hladce, mix, MODRA, V, type Jeviste, type Zaber } from './jeviste'
import { nastavKlin, type Lod3D } from './lode'
import { nahoda } from './materialy'
import { BEZ_POSKOZENI } from './poskozeni'
import { MODELY, zarStrany } from './pravidla'
import type { Skok } from './skok'

const HYPER = new T.Color(0x6f8cff)
const HYPER2 = new T.Color(0x9a6cff)
/** jak daleko před lodí se prostor otevře */
const BRANA = 34

export class ZaberSkoku implements Zaber {
  readonly delka = SKOK.delka
  private lode: { l: Lod3D; misto: T.Vector3; po: number }[] = []
  private k: number
  private strih = -1

  constructor(private j: Jeviste, private s: Skok, private klid: boolean) {
    const hlavni = j.obsad(0, MODELY[s.lod.trida], zarStrany(s.lod.strana))
    this.k = hlavni.meritko
    this.lode.push({ l: hlavni, misto: V(), po: 0 })
    j.stav(hlavni, { ...(s.lod.poskozeni ?? BEZ_POSKOZENI) }, s.lod.id)
    if (s.doprovod) {
      const l = j.obsad(1, MODELY[s.doprovod.trida], zarStrany(s.doprovod.strana))
      j.stav(l, s.doprovod.poskozeni, s.doprovod.id)
      this.lode.push({ l, misto: V(-26 * this.k - 14 * l.meritko, 7 * this.k, -(24 * this.k + 9 * l.meritko)), po: 0.32 })
    }
    for (const { l } of this.lode) { l.skupina.visible = true; l.skupina.rotation.set(0, 0, 0); l.trup.rotation.x = 0 }
  }

  snimek(t: number): void {
    const { j, k } = this
    if (!j.rucniKamera) this.vedKameru(t)
    const oko = j.kamera.position
    this.lode.forEach(({ l, misto, po }, i) => {
      const s = SKOK.skok + po
      const kl = l.meritko
      const napeti = hladce(SKOK.nabeh, s, t)
      // loď zrychluje, v okamžiku skoku se protáhne a je pryč
      const zmizi = hladce(s - 0.12, s + 0.08, t)
      const x = misto.x + (t - 2) * 2.2 * k + napeti ** 3 * 7 * k + zmizi * BRANA * kl
      l.skupina.visible = t < s + 0.07
      l.skupina.position.set(x, misto.y, misto.z)
      l.skupina.scale.set(1 + zmizi * 1.3, 1 - zmizi * 0.7, 1 - zmizi * 0.7)
      l.skupina.updateMatrixWorld(true)
      nastavKlin(l, Math.max(0.45, l.poskozeni.klin) * (1 + napeti * 0.5))
      if (l.skupina.visible) {
        j.trysky(l, 1 + napeti * 1.4)
        j.ohne(l, t)
        // uzly přebíjejí: světlo teče od zádě k přídi
        l.uchyty.uzly.forEach((b, n) => {
          const vlna = 0.5 + 0.5 * Math.sin(t * 9 - b.x * 0.35 + n)
          j.zare.pridej(l.trup.localToWorld(b.clone()), (0.8 + napeti * 1.5) * Math.sqrt(kl), HYPER, napeti * (0.18 + 0.32 * (this.klid ? 0.5 : vlna)))
        })
      }
      this.brana(t, s, V(misto.x + (s - 2) * 2.2 * k + (7 + 4) * k + BRANA * kl * 0.72, misto.y, misto.z), kl, i, oko)
    })
  }

  /** prostor před lodí: prstence se stahují, po skoku se jeden rozběhne ven */
  private brana(t: number, s: number, p: T.Vector3, k: number, i: number, oko: T.Vector3): void {
    const { j } = this
    const u = hladce(s - 2, s, t)
    const jas = this.klid ? 0.45 : 1
    if (t < s && u > 0) {
      const q = nahoda(i * 91 + 5)
      // světlo hvězd se stáčí do středu
      for (let n = 0; n < 46; n++) {
        const a = q() * Math.PI * 2
        const r0 = (12 + q() * 20) * k
        const f = (q() + t * (0.35 + q() * 0.3)) % 1
        const bod = (ff: number): T.Vector3 => {
          const r = r0 * (1 - ff) ** 1.4
          const b = a + ff * 2.4
          return V(p.x - (1 - ff) * 5 * k, p.y + Math.sin(b) * r, p.z + Math.cos(b) * r)
        }
        const body = [0, 0.05, 0.1, 0.15].map(d => bod(Math.max(0, f - d)))
        j.stuhy.pridej(body, oko, n % 3 ? HYPER : HYPER2, () => 0.09 * k, w => (1 - w) * 0.9 * u * Math.sin(f * Math.PI))
      }
      j.zare.pridej(p, (2 + u * 9) * k, HYPER2, u ** 2 * 0.55)
      j.zare.pridej(p, (1 + u * 3.4) * k, BILA, u ** 4 * 0.55)
    }
    const v = t - s
    if (v < 0) return
    const w = Math.min(1, v / 1.7)
    j.zare.pridej(p, 26 * k, BILA, Math.max(0, 1 - v / 0.32) ** 2 * 0.95 * jas, HVEZDA)
    j.zare.pridej(p, (9 + v * 20) * k, HYPER, Math.exp(-v * 4) * 0.8 * jas)
    j.zare.pridej(p, (3 + w ** 0.5 * 40) * k, HYPER, (1 - w) ** 1.6 * 1.5 * jas, VLNA, w * 0.9)
    j.zare.pridej(p, (2 + w ** 0.7 * 17) * k, HYPER2, (1 - w) ** 2 * 1.1 * jas, VLNA, w * 0.5)
    // brázda: kudy loď proletěla, ještě chvíli svítí prach
    j.stuhy.pridej([p.clone().add(V(10 * k, 0, 0)), p.clone().add(V(-16 * k, 0, 0)), p.clone().add(V(-44 * k, 0, 0))],
      oko, MODRA, () => 1.1 * k, x => Math.exp(-v * 2.1) * (1 - x) * 0.7)
    const q = nahoda(i * 37 + 9)
    for (let n = 0; n < 34; n++) {
      const d = V((q() - 0.62) * 34, (q() - 0.5) * 12, (q() - 0.5) * 12).multiplyScalar(k * (0.3 + 0.7 * (1 - Math.exp(-v * 1.6))))
      j.zare.pridej(d.add(p), 0.2 * k, q() > 0.5 ? BILA : HYPER, Math.exp(-v * (0.7 + q())) * (0.4 + q() * 0.6))
    }
  }

  private vedKameru(t: number): void {
    const { j, k } = this
    const strih = t < SKOK.strih ? 0 : 1
    const cas = this.klid ? (strih ? 4 : 1.2) : t
    const uzky = Math.max(0, 1.5 - j.pomer)
    const od = 1 + uzky * 0.65
    const kam = j.kamera
    kam.fov = 34 + uzky * 16
    const poz = V()
    const hled = V()
    const x = (cas - 2) * 2.2
    if (strih === 0) {
      const u = cas / SKOK.strih
      poz.set(x + mix(31, 24, u), mix(4, 7, u), mix(27, 31, u))
      hled.set(x + mix(3, 1, u), 1, 0)
    } else {
      // za lodí: ona i místo, kam míří, jsou v jednom obraze
      const u = hladce(SKOK.strih, SKOK.delka, cas)
      poz.set(mix(-37, -30, u), mix(12, 14, u), mix(37, 43, u))
      hled.set(mix(12, 19, u), 0, -2)
    }
    kam.position.copy(poz.multiplyScalar(k * od))
    kam.lookAt(hled.multiplyScalar(k))
    kam.updateProjectionMatrix()
    kam.updateMatrixWorld()
    if (strih !== this.strih) {
      this.strih = strih
      j.zrcadli(1)
    }
    // stínová mapa sleduje loď, ta mezitím popojede
    j.nasvit(V(x * k, 0, 0), strih ? V(-0.55, 0.7, 0.6) : V(0.5, 0.66, 0.7), k)
  }

  zrus(): void { for (const { l } of this.lode) l.skupina.scale.setScalar(1) }
}
