/** Mistrovské kousky velitelů: osm efektů, každý s vlastním tvarem, pohybem a barvou. Trvají do konce kola. */
import * as T from 'three'
import { nahoda } from '../fyzika/nahoda'
import type { Kousek } from '../../jadro/typy'
import type { Flotila, SvazScena } from '../lode/flotila'
import { KOUSEK_BARVA } from '../znaky'
import type { Boj } from './boj'
import { LOV, NAVNADA, OPRAVA, PRULET, RUSENI, SLIB, ZED } from './obaly'
import { DISK, HVEZDA, JISKRA, ZARE } from './zablesky'

const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3()
const nahSmer = (v: T.Vector3) => { const u = nahoda() * 6.283, y = nahoda() * 2 - 1, q = Math.sqrt(1 - y * y); return v.set(Math.cos(u) * q, y, Math.sin(u) * q) }
interface Bezi { druh: Kousek; s: SvazScena; cil: SvazScena | null; t0: number; do_: number; dalsi: number }

export class Kousky {
  private bezi: Bezi[] = []
  constructor(private fl: Flotila, private boj: Boj) {}
  smaz() { this.bezi = []; for (const s of this.fl.svazy) s.stopa = s.prelud = s.zlato = s.rusen = 0 }
  /** Konec kola: efekty doznějí. */
  dozni(cas: number) { for (const k of this.bezi) k.do_ = Math.min(k.do_, cas) }

  spust(s: SvazScena, druh: Kousek, cil: SvazScena | null, cas: number) {
    const { boj } = this, z = boj.zablesky, B = new T.Color(KOUSEK_BARVA[druh]), p = s.poloha, R = Math.max(26, s.polomer), kv = [0.4, 0.7, 1][boj.kval]
    this.bezi.push({ druh, s, cil, t0: cas, do_: cas + 60, dalsi: cas })
    // společný podpis: svaz zazáří v barvě velitele
    z.pridej(p.x, p.y, p.z, cas, 0.9, R * 0.5, R * 2.2, HVEZDA, B.r, B.g, B.b, 1.1)
    boj.blesk(p, cas, 1.6, 7, R * 1.1, B.r, B.g, B.b)
    const obal = (typ: number, r: () => number, sila: number) => boj.obaly.pridej({ druh: typ, p: s.poloha, osa: s.celo, r, t0: cas, barva: B, sila })
    switch (druh) {
      case 'prulet':
        obal(PRULET, () => s.polomer * 1.12 + 10, 1.1)
        d.copy(s.rychlost.lengthSq() > 4 ? s.rychlost : s.celo).normalize()
        for (let i = 0; i < 6; i++) { a.copy(p).addScaledVector(d, i * R * 0.55); z.pridej(a.x, a.y, a.z, cas + i * 0.13, 1.1, R * 0.5, R * (1.25 - i * 0.06), DISK, B.r, B.g, B.b, 0.9, d.x, d.y, d.z) }
        break
      case 'zed': obal(ZED, () => s.polomer + 18, 1.15); break
      case 'salva': {
        // světlo se stahuje do trupů, pak vyjde jediná rána
        for (let i = 0; i < 3; i++) z.pridej(p.x, p.y, p.z, cas + i * 0.16, 0.55, R * (2.4 - i * 0.3), R * 0.25, DISK, B.r, B.g, B.b, 0.9, s.celo.x, s.celo.y, s.celo.z)
        const krok = Math.max(1, Math.ceil(s.n / (26 * kv)))
        for (let i = 0; i < s.n; i += krok) {
          const j = s.start + i; if (!this.fl.zivy[j]) continue
          this.fl.poloha(j, a)
          for (let k = 0; k < 4; k++) { nahSmer(d); const q = s.delka * 2.2; z.pridej(a.x + d.x * q, a.y + d.y * q, a.z + d.z * q, cas + nahoda() * 0.15, 0.75, 0.25, 1.4, JISKRA, B.r, B.g, B.b, 1.6, -d.x * q * 1.9, -d.y * q * 1.9, -d.z * q * 1.9) }
          z.pridej(a.x, a.y, a.z, cas + 0.25, 0.7, s.delka * 1.1, s.delka * 0.3, ZARE, 1, 0.95, 0.8, 1.3)
        }
        break
      }
      case 'navnada': s.prelud = 0.01; obal(NAVNADA, () => s.polomer * 1.7 + 20, 1.2); break
      case 'oprava': obal(OPRAVA, () => s.polomer + 14, 1.1); break
      case 'ruseni': obal(RUSENI, () => { const u = Math.min(1, (boj.cas - cas) / 1.6), m = s.polomer * 0.6; return m + (Math.max(190, s.polomer * 1.6) - m) * (1 - Math.pow(1 - u, 3)) }, 1); break
      case 'lov': {
        const c = cil ?? s
        boj.obaly.pridej({ druh: LOV, p: c.poloha, osa: c.celo, r: () => (c.polomer * 1.15 + 26) * (1 + 1.3 * Math.pow(1 - Math.min(1, (boj.cas - cas) / 0.9), 2)), t0: cas, barva: B, sila: 1.25 })
        break
      }
      case 'slib': {
        obal(SLIB, () => s.polomer * 1.25 + 14, 1.2)
        // zlatá vlna doběhne ke každému našemu svazu a ten se rozsvítí
        z.pridej(p.x, p.y, p.z, cas + 0.1, 3.0, 20, 1050, DISK, B.r, B.g, B.b, 1.3, 0, 1, 0)
        for (const x of this.fl.svazy) if (x.strana === s.strana && x !== s && x.vid > 0.5 && x.zivych > 0) {
          const kdy = cas + 0.15 + x.poloha.distanceTo(p) / 520
          boj.obaly.pridej({ druh: SLIB, p: x.poloha, osa: x.celo, r: () => x.polomer * 1.1 + 10, t0: kdy, konec: kdy + 2.4, mizi: 1.6, barva: B, sila: 0.9 })
          boj.za(kdy, () => { x.zlato = 1; const n = Math.ceil(Math.min(18, x.n) * kv); for (let i = 0; i < n; i++) { const j = this.fl.vyber(x, undefined, 1); if (j < 0) return; this.fl.poloha(j, a); z.pridej(a.x, a.y, a.z, kdy + nahoda() * 0.5, 0.8, x.delka * 0.4, x.delka * 1.8, HVEZDA, B.r, B.g, B.b, 1) } })
        }
        s.zlato = 1
      }
    }
  }

  krok(cas: number, dt: number) {
    const boj = this.boj, z = boj.zablesky, k1 = 1 - Math.exp(-dt * 2.2)
    let ruseni = false
    for (const k of this.bezi) {
      const { s } = k, zije = cas < k.do_ && s.zivych > 0 && s.vid > 0.3
      if (k.druh === 'prulet') s.stopa += ((zije ? 1 : 0) - s.stopa) * k1
      else if (k.druh === 'navnada') s.prelud += ((zije ? (cas - k.t0 < 3.5 ? 1 : 0.4) : 0) - s.prelud) * k1
      else if (k.druh === 'ruseni') {
        ruseni = true
        for (const x of this.fl.svazy) if (x.strana !== s.strana) { const bl = zije && x.poloha.distanceTo(s.poloha) < Math.max(260, s.polomer * 1.6 + x.polomer); x.rusen += ((bl ? 1 : 0) - x.rusen) * k1 }
      }
      if (!zije || cas < k.dalsi) continue
      if (k.druh === 'oprava') {
        // svařování: drobné zelenobílé jiskry na trupech a světla opravářských člunů mezi nimi
        k.dalsi = cas + [0.16, 0.09, 0.05][boj.kval]
        const j = this.fl.vyber(s, undefined, 1); if (j < 0) continue
        this.fl.poloha(j, a); nahSmer(d); a.addScaledVector(d, s.delka * 0.2)
        z.pridej(a.x, a.y, a.z, cas, 0.35, s.delka * 0.05, s.delka * 0.32, ZARE, 0.6, 1, 0.75, 1.2)
        for (let n = 0; n < 4; n++) { nahSmer(d).multiplyScalar(s.delka * 0.9); z.pridej(a.x, a.y, a.z, cas, 0.5 + nahoda() * 0.4, 0.1, 0.09, JISKRA, 0.55, 1, 0.7, 1.4, d.x, d.y, d.z) }
        if (nahoda() < 0.35) { const i = this.fl.vyber(s, undefined, 1); if (i >= 0) boj.strely.pridej(a, this.fl.poloha(i, b), cas, 1.1, 0.3, boj.zelena, 0.8, 1, 5) }
      } else if (k.druh === 'lov' && k.cil && k.cil !== s && k.cil.zivych > 0) {
        // značkovací paprsky lovců drží cíl
        k.dalsi = cas + 0.5
        for (let n = 0; n < 3; n++) { const i = this.fl.vyber(s, undefined, 1); if (i < 0) break; this.fl.poloha(i, a); boj.strely.pridej(a, b.copy(k.cil.poloha), cas + n * 0.1, 0.9, 0.28, boj.oranzova, 0.55, 0) }
      } else if (k.druh === 'ruseni') {
        k.dalsi = cas + 1.3; z.pridej(s.poloha.x, s.poloha.y, s.poloha.z, cas, 1.9, 20, Math.max(230, s.polomer * 1.8), DISK, 0.45, 0.38, 0.9, 0.22, 0, 1, 0)
      } else if (k.druh === 'navnada') {
        k.dalsi = cas + 0.22; nahSmer(d); a.copy(s.poloha).addScaledVector(d, s.polomer * (1 + nahoda() * 0.7))
        z.pridej(a.x, a.y, a.z, cas, 0.6, 3, s.delka * 1.1 + 4, HVEZDA, 1, 0.35, 0.8, 1.1)
      }
    }
    for (const s of this.fl.svazy) { if (s.zlato > 0) s.zlato = Math.max(0, s.zlato - dt * 0.22); if (!ruseni && s.rusen > 0) s.rusen *= 1 - k1 }
    this.bezi = this.bezi.filter((k) => cas < k.do_ + 2.5)
  }
}
