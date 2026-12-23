/**
 * Bojová kamera — energetická palba zblízka: baterie se nabijí, svazky přejdou
 * celou vzdálenost a řežou bok cíle. Obě lodě jsou jednou v obraze naráz, ať je
 * vidět, jak blízko si jsou.
 */
import * as T from 'three'
import { ENERGIE, oknoPaprsku } from './casovani'
import { HVEZDA } from './efekty'
import type { SalvaEnergie } from './energie'
import { BILA, hladce, mix, MODRA, TEPLA, V, type Dvojice, type Jeviste, type Zaber } from './jeviste'
import { nahoda } from './materialy'
import type { Zar } from './pravidla'

/** svazky mají barvu strany; hlavice raket jsou fialové, tohle nesmí jít splést */
const SVAZEK: Record<Zar, T.Color> = {
  avalon: new T.Color(0x58ccff), imperium: new T.Color(0xff6a36), civil: new T.Color(0xffc860),
}

export class ZaberEnergie implements Zaber {
  readonly delka = ENERGIE.delka
  private d: Dvojice
  private dalka: number
  private usti: T.Vector3[]
  /** kde svazek zasáhne bok na začátku a na konci řezu */
  private rezy: [T.Vector3, T.Vector3][]
  private strih = -1
  private po = false

  constructor(private j: Jeviste, private e: SalvaEnergie, private klid: boolean) {
    const levobok = e.bok === 'levobok'
    // zblízka jsou i velké lodě blízko: odstup roste s jejich délkou jen tak, aby se nepřekryly
    this.dalka = 88
    this.d = j.postavDvojici(e.strelec, e.cil, e.cilPred, e.smer, e.smer, levobok, this.dalka)
    const ms = this.d.strelec.meritko
    const mc = this.d.cil.meritko
    this.dalka = 60 + 26 * (ms + mc)
    this.d.cil.skupina.position.x = this.dalka
    this.d.cil.skupina.updateMatrixWorld(true)
    const { strelec, cil, kbok, kcil, konecTrupu } = this.d
    const vsechna = strelec.uchyty[`energie-${kbok}`]
    const zaloha = [-5, 0, 5].map(x => V(x * ms, 0, (kbok === 'l' ? strelec.obal.min.z : strelec.obal.max.z) * 0.9))
    const zdroj = vsechna.length > 0 ? [...vsechna].sort((a, b) => a.x - b.x) : zaloha
    const n = Math.max(1, Math.min(8, e.zbrani))
    this.usti = Array.from({ length: n }, (_, i) =>
      strelec.trup.localToWorld(zdroj[Math.floor((i + 0.5) * zdroj.length / n) % zdroj.length].clone()))
    const q = nahoda(e.cil.id * 53 + e.strelec.id)
    const bz = (cil.uchyty[`sachty-${kcil}`][0]?.z ?? (kcil === 'l' ? cil.obal.min.z : cil.obal.max.z) * 0.85) * 0.93
    this.rezy = Array.from({ length: n }, (_, i): [T.Vector3, T.Vector3] => {
      const f = n > 1 ? i / (n - 1) - 0.5 : 0
      const y = (q() - 0.4) * 2.2 * mc
      const na = (x: number, yy: number): T.Vector3 => cil.trup.localToWorld(konecTrupu !== 0
        ? V(konecTrupu < 0 ? cil.obal.min.x + 0.2 : cil.obal.max.x * 0.9, yy, x * 0.25)
        : V(x, yy, bz))
      const x = (f * 15 + (q() - 0.5) * 3) * mc
      return [na(x, y), na(x + (q() > 0.5 ? 3.4 : -3.4) * mc, y + (q() - 0.5) * 1.2 * mc)]
    })
  }

  snimek(t: number): void {
    const { j, klid } = this
    const { strelec, cil } = this.d
    if (!j.rucniKamera) this.vedKameru(t)
    const dorezano = t > ENERGIE.strihy[2] + 0.12
    if (dorezano !== this.po) {
      this.po = dorezano
      const klin = cil.klin.visible
      j.stav(cil, dorezano ? this.e.cil.poskozeni : this.e.cilPred, this.e.cil.id)
      cil.klin.visible &&= klin
      j.r.shadowMap.needsUpdate = true
    }
    if (strelec.skupina.visible) { j.trysky(strelec, 1); j.ohne(strelec, t) }
    if (cil.skupina.visible) { j.trysky(cil, 1); j.ohne(cil, t) }

    const oko = j.kamera.position
    const barva = SVAZEK[strelec.zar]
    const ms = strelec.meritko
    const mc = cil.meritko
    const nabito = hladce(0.2, ENERGIE.paprsek, t)
    this.usti.forEach((a, i) => {
      const [od, do_] = oknoPaprsku(i)
      if (t < od) {
        // baterie se rozsvěcejí postupně, těsně před výstřelem oslní
        const s = nabito * hladce(i * 0.06, i * 0.06 + 0.9, t)
        j.zare.pridej(a, (0.5 + s * 1.5) * Math.sqrt(ms), barva, 0.15 + s * 0.9)
        return
      }
      const sviti = Math.min(1, (t - od) / 0.05) * (1 - hladce(do_ - 0.22, do_, t))
      const r = this.rezy[i]
      const c = r[0].clone().lerp(r[1], hladce(ENERGIE.strihy[2] - 0.35, do_, t))
      if (sviti > 0) {
        const chveni = klid ? 1 : 0.86 + 0.14 * Math.sin(t * 63 + i * 2.1)
        const sirka = 0.2 + 0.07 * Math.sqrt(Math.max(ms, mc))
        j.stuhy.pridej([a, a.clone().lerp(c, 0.5), c], oko, barva, () => sirka, () => 2.1 * sviti * chveni)
        j.stuhy.pridej([a, c], oko, BILA, () => sirka * 0.3, () => 0.9 * sviti * chveni)
        j.zare.pridej(a, 2.1 * Math.sqrt(ms), barva, 0.9 * sviti)
        j.zare.pridej(a, 3.2 * Math.sqrt(ms), BILA, 0.5 * Math.max(0, 1 - (t - od) / 0.18), HVEZDA)
        j.bleskni(a.clone().add(V(3, 0, 0)), barva, 60 * sviti)
        // štít svítí kolem místa, kterým svazek prochází, plech odletuje v jiskrách
        const venku = c.clone().lerp(a, 0.05)
        j.zare.pridej(venku, 2.8 * mc, MODRA, 0.22 * sviti)
        j.zare.pridej(c, 1.5 * mc, TEPLA, 0.85 * sviti)
        const q = nahoda(i * 17 + Math.floor(t * 18))
        for (let n = 0; n < 5; n++) {
          const s = (t * 18) % 1
          const v = V(-1 - q() * 2.4, (q() - 0.4) * 3, (q() - 0.5) * 3).multiplyScalar(mc * (0.4 + s * 1.3))
          j.zare.pridej(v.add(c), 0.16 * mc, TEPLA, (1 - s) * 1.3 * sviti)
        }
        if (i === 0) j.bleskni(c.clone().lerp(a, 0.04), TEPLA, 75 * sviti)
      }
      if (t > do_ - 0.4) {
        const zh = Math.exp(-(t - do_ + 0.4) * 0.9)
        for (const u of [0, 0.35, 0.7, 1]) j.zare.pridej(r[0].clone().lerp(r[1], u), 0.7 * mc, TEPLA, 0.55 * zh)
      }
    })
    // druhotné výbuchy podél řezu
    ;[0.2, 0.55, 0.9, 1.3, 1.75].forEach((od, i) => {
      const r = this.rezy[(i * 2 + 1) % this.rezy.length]
      const s = t - ENERGIE.strihy[2] - od
      j.vybuch(r[i % 2].clone(), s, (1.7 + (i % 3) * 0.5) * mc, 60 + i)
      if (s > 0) j.bleskni(r[i % 2].clone().add(V(-2 * mc, 1, 0)), TEPLA, Math.exp(-s * 4) * 80)
    })
  }

  private vedKameru(t: number): void {
    const { j, dalka } = this
    const { strelec, cil, strana, stranaCile, bok } = this.d
    const ms = strelec.meritko
    const mc = cil.meritko
    const S = ENERGIE.strihy
    const strih = t < S[1] ? 0 : t < S[2] ? 1 : 2
    const cas = this.klid ? S[strih] + 0.5 : t
    const u = (cas - S[strih]) / ((S[strih + 1] ?? ENERGIE.delka) - S[strih])
    const uzky = Math.max(0, 1.5 - j.pomer)
    const od = 1 + uzky * 0.6
    const kam = j.kamera
    kam.fov = 34 + uzky * 16
    const l = strih === 2 ? stranaCile : strana
    const poz = V()
    const hled = V()
    if (strih === 0) {
      // na palebný bok: baterie se rozsvítí a svazky proletí kolem kamery
      poz.set(mix(27, 23, u) * od, mix(4, 5.6, u) * od, mix(25, 27, u) * od * l).multiplyScalar(ms)
      hled.copy(bok).multiplyScalar(2).add(V(mix(1, 4, u), 0.4, 0)).multiplyScalar(ms)
    } else if (strih === 1) {
      const pul = dalka / 2
      poz.set(pul + mix(-8, 6, u), 8 + dalka * 0.15, dalka * mix(1.36, 1.28, u) * od * l)
      hled.set(pul, 0, 0)
    } else {
      poz.set(-mix(25, 17, u) * od, mix(9, 6.5, u) * (1 + uzky * 1.4), mix(37, 33, u) * od * l).multiplyScalar(mc)
      hled.set(-mix(5, 1, u) + uzky * 4, 0.6 - uzky * 2, -1.5 * l).multiplyScalar(mc)
      poz.x += dalka
      hled.x += dalka
      if (!this.klid) {
        const a = Math.exp(-Math.max(0, t - S[2] - 0.7) * 1.6) * 0.14 * mc
        poz.y += Math.sin(t * 67) * a
        poz.x += Math.sin(t * 53 + 1) * a
      }
    }
    kam.position.copy(poz)
    kam.lookAt(hled)
    kam.updateProjectionMatrix()
    kam.updateMatrixWorld()
    if (strih === this.strih) return
    this.strih = strih
    strelec.skupina.visible = strih < 2
    j.zrcadli(l)
    if (strih === 0) j.nasvit(V(), V(0.3, 0.62, 0.8 * l), ms)
    else if (strih === 1) j.nasvit(V(dalka / 2, 0, 0), V(-0.1, 0.65, 0.8 * l), Math.max(ms, mc, dalka / 32))
    else j.nasvit(V(dalka, 0, 0), V(-0.75, 0.7, 0.45 * l), mc)
  }

  zrus(): void { /* nic vlastního */ }
}
