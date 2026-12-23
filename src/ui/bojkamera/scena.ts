/**
 * Bojová kamera — 3D záběr raketové salvy. Stahuje se až při prvním použití
 * (dynamický import z index.ts), do hlavního balíku hry nepatří nic odsud.
 *
 * Souřadnice: osa x míří od střelce k cíli, y nahoru. Obě lodě stojí vůči té
 * ose tak, jak opravdu stály; zkrácená je jen vzdálenost. `renderuj(t)` je
 * čistá funkce času, takže se dá záběr přetáčet i nahrávat snímek po snímku.
 */
import * as T from 'three'
import { DELKA, DOLET, planSalvy, PLOSINY_PREDEHRA, podilDrahy, STRIHY, type PlanRakety } from './casovani'
import { HVEZDA, OHEN, PRSTENEC } from './efekty'
import {
  BILA, hladce, Jeviste, mix, MODRA, PAPRSEK, TEPLA, V, type VolbyJeviste, type Zaber,
} from './jeviste'
import type { DecorField } from '../../sim/types'
import type { Kulisa } from './kulisy'
import type { Lod3D } from './lode'
import { nahoda } from './materialy'
import { mistoMise } from './mista'
import type { Zar } from './pravidla'
import type { Kandidat } from './rozhodujici'
import type { Osud, VysledekSalvy } from './salvy'
import { ZaberEnergie } from './zaberEnergie'
import { ZaberFlotily } from './zaberFlotily'
import { ZaberSkoku } from './zaberSkoku'
import { ZaberUdalosti } from './zaberUdalosti'

export { DELKA }
export { Jeviste, type Obdelnik } from './jeviste'
export { nahrajZvuk, ozvucZaber, ZvukZaberu } from './zvuk'
export { Hangar3D, type LodVHangaru } from './hangar3d'

/** zkrácená vzdálenost lodí (loď měří 30) */
const DALKA = 170
/** odstup, ve kterém laserová hlavice detonuje */
const ODSTUP = 20
/** víc raket už obraz nečte; z větší salvy se ukáže poměrný vzorek */
const MAX_RAKET = 60
const MAX_PLOSIN = 8
/** šachet na jedné plošině (PODS_PER_POD) a zároveň na jejím modelu */
const RAKET_PLOSINY = 6

/** velká salva na poměrný vzorek, pořadí osudů zůstává */
const probrat = (o: readonly Osud[]): readonly Osud[] =>
  o.length <= MAX_RAKET ? o : Array.from({ length: MAX_RAKET }, (_, i) => o[Math.floor(i * o.length / MAX_RAKET)])

interface Raketa extends PlanRakety {
  krivka: T.CubicBezierCurve3
  dolet: number
  /** odkud a kam míří obrana, která ji sestřelí */
  obrana: T.Vector3
  /** body na trupu (zásah) nebo mimo loď (minutí), kam jdou paprsky */
  terce: T.Vector3[]
}

const BARVA_STOPY: Record<Zar, T.Color> = {
  avalon: new T.Color(0x66e8ff), imperium: new T.Color(0xff8a4a), civil: new T.Color(0xffd890),
}
const BARVA_OBRANY: Record<Zar, T.Color> = {
  avalon: new T.Color(0x9affc8), imperium: new T.Color(0xffd27a), civil: new T.Color(0xffe6b0),
}

export class Zaber3D extends Jeviste {
  private strely: T.InstancedMesh

  // stav jednoho záběru
  private v: VysledekSalvy | null = null
  /** záběr mimo raketovou salvu */
  private zaber: Zaber | null = null
  private strelec: Lod3D | null = null
  private cil: Lod3D | null = null
  private rakety: Raketa[] = []
  /** ze které strany osy se točí střelec a let */
  private strana = 1
  /** ze které strany osy se točí cíl: zásahy musí být na přivrácené straně */
  private stranaCile = 1
  private smerOdpalu = V(1, 0, 0)
  private posledniStrih = -1
  /** první zásah: od něj je na cíli vidět stav po salvě */
  private zasahOd = Infinity
  private poZasahu = false
  /** předehra: o kolik je plán salvy posunutý (plošiny) */
  private posun = 0
  private tlum = 1
  private idMise: string | null = null
  private plosiny: Kulisa | null = null
  private mistaPlosin: T.Vector3[] = []
  /** ze které strany plošin se točí jejich odpal */
  private stranaOdpalu = 1
  /** loď při volné prohlídce */
  private ukazana: Lod3D | null = null

  constructor(platno: HTMLCanvasElement, o: VolbyJeviste) {
    super(platno, o)
    const telo = new T.CylinderGeometry(0.13, 0.19, 1.5, 8)
    telo.rotateZ(-Math.PI / 2)
    this.strely = new T.InstancedMesh(telo, new T.MeshStandardMaterial({ color: 0xc8d0d4, metalness: 0.6, roughness: 0.4 }), MAX_RAKET)
    this.strely.frustumCulled = false
    this.scena.add(this.strely)
  }

  /** délka právě připraveného záběru (s) */
  get delka(): number { return this.zaber?.delka ?? DELKA + this.posun }

  /** místo podle mise; opakované volání pro tutéž misi nic nestojí */
  async pripravMisi(id: string, ambient?: string, decor?: readonly DecorField[]): Promise<void> {
    if (this.idMise === id) return
    this.idMise = id
    await this.pripravMisto(mistoMise(id, ambient, decor))
  }

  /** postaví záběr podle druhu okamžiku */
  nastavKandidata(k: Kandidat): void {
    this.probitvu(k.typ === 'flotila')
    this.prazdno(k.typ === 'skok')
    if (k.typ === 'salva') { this.nastav(k.salva); return }
    this.skryjVse()
    this.v = null
    this.ukazana = null
    this.zaber?.zrus()
    this.zaber = null
    if (this.plosiny) this.plosiny.skupina.visible = false
    const { klid } = this.o
    this.zaber = k.typ === 'udalost' ? new ZaberUdalosti(this, k.udalost, klid)
      : k.typ === 'energie' ? new ZaberEnergie(this, k.energie, klid)
        : k.typ === 'skok' ? new ZaberSkoku(this, k.skok, klid)
          : new ZaberFlotily(this, k.flotila, klid)
  }

  /** plošiny se stahují zvlášť, až když nějaká salva z plošin opravdu letí */
  async pripravPlosiny(): Promise<void> {
    if (this.plosiny) return
    const p = await this.kulisa('plosina', MAX_PLOSIN)
    p.skupina.visible = false
    this.scena.add(p.skupina)
    this.plosiny = p
  }
  get maPlosiny(): boolean { return this.plosiny !== null }

  /** plošiny za zádí střelce; vrací ústí jejich šachet, když už míří na cíl */
  private rozestavPlosiny(raket: number): T.Vector3[] | null {
    const p = this.plosiny
    const l = this.strelec!
    if (!p) return null
    const n = Math.min(MAX_PLOSIN, Math.max(1, Math.ceil(raket / RAKET_PLOSINY)))
    const zad = l.obal.min.x - 9
    const q = nahoda(raket * 31 + 5)
    this.mistaPlosin = Array.from({ length: n }, (_, i) => {
      const rada = Math.floor(i / 2)
      return l.skupina.localToWorld(V(zad - rada * 7 - q() * 2, (i % 2 ? -3.4 : 3.4) + (q() - 0.5) * 1.6, (rada % 2 ? 4.4 : -4.4) + (q() - 0.5) * 2))
    })
    const ven = this.mistaPlosin[0].clone().normalize()
    this.stranaOdpalu = Math.abs(ven.z) > 0.25 ? -Math.sign(ven.z) : 1
    p.kolik(n)
    p.skupina.visible = true
    return this.mistaPlosin.flatMap(m => p.usti.map(u => u.clone().add(m)))
  }

  /** plošiny se před odpalem dotáčejí z kurzu lodi na cíl */
  private natocPlosiny(t: number): void {
    const p = this.plosiny
    if (!p || !this.v?.plosiny) return
    const l = this.strelec!
    const u = hladce(0.05, PLOSINY_PREDEHRA - 0.05, t)
    const od = new T.Quaternion().setFromEuler(l.skupina.rotation)
    this.mistaPlosin.forEach((m, i) => {
      const kv = od.clone().slerp(new T.Quaternion(), hladce(i * 0.05, 0.7 + i * 0.04, u))
      p.postav(i, m, kv, 1)
      // trysky dotáčení a světlo odjištění
      if (u > 0 && u < 1) this.zare.pridej(m.clone().add(V(-1.6, 0.9, 0).applyQuaternion(kv)), 1.1, BILA, 0.35 * Math.sin(u * Math.PI), OHEN, 0.6)
      if (t > PLOSINY_PREDEHRA - 0.3) this.zare.pridej(m.clone().add(V(2.4, 1.25, 0)), 0.8, BARVA_STOPY[l.zar], 0.8)
    })
    p.hotovo()
  }

  override ukazLod(...a: Parameters<Jeviste['ukazLod']>): Lod3D {
    this.probitvu(false)
    this.prazdno(false)
    this.v = null
    this.zaber?.zrus()
    this.zaber = null
    if (this.plosiny) this.plosiny.skupina.visible = false
    return this.ukazana = super.ukazLod(...a)
  }

  /** postaví záběr podle výsledku salvy */
  private nastav(v: VysledekSalvy): void {
    this.skryjVse()
    this.zaber?.zrus()
    this.zaber = null
    this.ukazana = null
    const levobok = v.bok === 'levobok'
    const d = this.postavDvojici(v.strelec, v.cil, v.cilPred, v.smer, v.prilet, levobok, DALKA)
    const { strelec, cil, konecTrupu } = d
    const ms = strelec.meritko
    const mc = cil.meritko
    this.poZasahu = false
    this.v = v
    this.strelec = strelec
    this.cil = cil
    this.posledniStrih = -1
    this.strana = d.strana
    this.stranaCile = d.stranaCile
    const bok = this.smerOdpalu.copy(d.bok)
    this.posun = v.plosiny ? PLOSINY_PREDEHRA : 0
    if (this.plosiny) this.plosiny.skupina.visible = false
    const usti = v.plosiny ? this.rozestavPlosiny(v.raket) : null
    if (usti) bok.set(1, 0, 0)

    const q = nahoda(v.salvoId * 7919 + 13)
    const sachty = strelec.uchyty[`sachty-${d.kbok}`]
    const kb = d.kcil // obrana cíle střílí z boku přivráceného k raketám
    const naCil = (p: T.Vector3): T.Vector3 => cil.trup.localToWorld(p.clone())
    const osudy = probrat(v.osudy)
    const n = osudy.length
    // salva z plošin má zásahů i desítky: jeden každý musí být tišší, ať loď v záři nezmizí
    const zasahu = osudy.filter(o => o === 'zasah').length
    let zasah = 0
    this.tlum = Math.min(1, Math.sqrt(4 / Math.max(1, zasahu)))
    this.rakety = planSalvy(osudy, v.salvoId).map((p): Raketa => {
      const f = n > 1 ? p.sachta / (n - 1) - 0.5 : 0
      // salva menší než bok: šachty od středu
      const s0 = sachty.length === 0 ? V() : sachty[(Math.floor((sachty.length - n) / 2) + p.sachta + sachty.length) % sachty.length]
      const a = usti ? usti[p.sachta % usti.length] : strelec.trup.localToWorld(s0.clone())
      const vys = (p.sachta % 3 - 1) * 4.4 + (q() - 0.5) * 2.4
      const konec = V(DALKA - ODSTUP * Math.max(1, mc) - q() * 5, vys * 1.3, -this.strana * 2 + f * 26)
      if (p.osud === 'klin') konec.set(DALKA - 10.5 * mc, vys * 0.5, f * 16)
      const krivka = new T.CubicBezierCurve3(
        a, a.clone().addScaledVector(bok, 20 * Math.max(1, ms)).add(V(6, vys * 0.5, 0)),
        V(DALKA * 0.66, vys * 1.9, konec.z * 0.7 - 6 * this.strana), konec,
      )
      const druh = p.osud === 'cm' ? 'cm' : 'pdlc'
      const zdroj = [cil.uchyty[`${druh}-${kb}`], cil.uchyty['pdlc-l'], cil.uchyty['pdlc-p']].find(z => z.length > 0)
      const obrana = naCil(zdroj ? zdroj[Math.floor(q() * zdroj.length)] : V())
      const terce: T.Vector3[] = []
      if (p.osud === 'zasah' || p.osud === 'mimo') {
        // paprsky jdou do boku přivráceného k detonaci; minutí jde nad loď nebo pod ni
        const bokC = cil.uchyty[`sachty-${kb}`][0] ?? V(0, 0, (kb === 'l' ? cil.obal.min.z : cil.obal.max.z) * 0.85)
        const mimo = p.osud === 'mimo'
        // zásahy se rozloží po celém boku, ať se výbuchy neslijí do jedné skvrny
        const x0 = mimo ? 0 : (((zasah++ + 0.5) / zasahu - 0.5) * 17 + (q() - 0.5) * 2.5) * mc
        for (let i = 0; i < 4; i++) {
          if (mimo) terce.push(V(DALKA + 26, (vys >= 0 ? 1 : -1) * (15 * Math.max(1, mc) + i * 3), konec.z + (i - 1.5) * 9))
          else {
            const b = bokC.clone()
            if (konecTrupu !== 0) {
              const kraj = konecTrupu < 0 ? cil.obal.min.x + 0.2 : cil.obal.max.x * 0.9 - (cil.zar === 'avalon' ? i : 0)
              terce.push(naCil(V(kraj, (q() - 0.4) * 2 * mc, ((i - 1.5) * 1.6 + f * 2) * mc)))
              continue
            }
            b.x = x0 + (i - 1.5) * 1.7 * mc
            b.y = (q() - 0.4) * 2.4 * mc
            b.z *= 0.93
            terce.push(naCil(b))
          }
        }
      }
      return { ...p, krivka, dolet: p.konec < 3.4 ? DOLET : p.osud === 'pdlc' ? p.konec + 0.14 : p.konec, obrana, terce }
    })
    this.zasahOd = Math.min(Infinity, ...this.rakety.filter(x => x.osud === 'zasah').map(x => x.konec))
  }

  /** poloha rakety v čase t */
  private kde(x: Raketa, t: number): T.Vector3 {
    const p = x.krivka.getPoint(podilDrahy(Math.min(t, x.konec), x.odpal, x.dolet))
    if (x.osud === 'svedena' || x.osud === 'navnada') {
      // ztracený zámek: raketa uhne z formace a zhasne
      const u = hladce(x.konec - 0.7, x.konec, t)
      const s = x.sachta % 2 ? 1 : -1
      p.y += u * u * 9 * s
      p.z -= u * u * 12 * this.strana
    }
    return p
  }

  /** kde by byl střed salvy, kdyby ji nikdo nezastavil */
  private stredSalvy(t: number): T.Vector3 {
    const s = V()
    for (const x of this.rakety) s.add(x.krivka.getPoint(podilDrahy(t, x.odpal, DOLET)))
    return s.divideScalar(Math.max(1, this.rakety.length))
  }

  /** natočí kameru podle střihu; vrací jeho číslo */
  private vedKameru(t: number): number {
    const pomer = this.rozmer.volno.w / this.rozmer.volno.h
    const strih = t < STRIHY[1] ? 0 : t < STRIHY[2] ? 1 : 2
    const l = strih === 2 ? this.stranaCile : this.strana
    const cas = this.o.klid ? STRIHY[strih] + 0.8 : t
    const u = Math.max(0, cas - STRIHY[strih]) / ((STRIHY[strih + 1] ?? DELKA) - STRIHY[strih])
    // na výšku širší objektiv a větší odstup, ať se vejde celá loď
    const ms = this.strelec!.meritko
    const mc = this.cil!.meritko
    const uzky = Math.max(0, 1.5 - pomer)
    this.kamera.fov = 34 + uzky * 16
    const od = 1 + uzky * 0.5 + Math.max(0, uzky - 0.6) * 0.7
    const poz = V()
    const hled = V()
    if (strih === 0 && this.v!.plosiny && this.mistaPlosin.length > 0) {
      // plošiny vpředu, loď za nimi; salva odlétá napříč obrazem
      const s = V()
      for (const m of this.mistaPlosin) s.add(m)
      s.divideScalar(this.mistaPlosin.length)
      const ven = s.clone().normalize()
      const w = (cas + this.posun) / (STRIHY[1] + this.posun)
      // kamera stojí proti směru letu raket, loď zůstává v pozadí
      const bokem = V(ven.z, 0, -ven.x).multiplyScalar(this.stranaOdpalu)
      poz.copy(s).addScaledVector(ven, mix(19, 25, w) * od).addScaledVector(bokem, mix(19, 24, w) * od).add(V(0, mix(6, 11, w), 0))
      hled.copy(s).addScaledVector(ven, -mix(9, 3, w)).add(V(mix(2, 9, w), 1, 0))
    } else if (strih === 0) {
      poz.set(mix(24, 31, u) * od, mix(4.5, 8, u) * (1 + uzky * 1.5), mix(34, 31, u) * od * l).multiplyScalar(ms)
      hled.set(mix(1, 6, u), 0.8 - uzky * 2, 0).multiplyScalar(ms)
    } else if (strih === 1) {
      // za salvou a kousek stranou; salva zrychluje a kamera za ní zaostává
      const s = this.stredSalvy(cas)
      const zpet = V(s.x - DALKA, 0, s.z).normalize()
      poz.copy(s).addScaledVector(zpet, mix(19, 27, u) * od).add(V(0, mix(4.5, 7, u) * od, mix(9, 12, u) * l))
      hled.copy(s).lerp(V(DALKA, 0, 0), 0.4)
    } else {
      poz.set(-mix(24, 15, u) * od, mix(10, 6.5, u) * (1 + uzky * 1.6), mix(44, 39, u) * od * l).multiplyScalar(mc)
      hled.set(-mix(8, 3, u) + uzky * 4, 0.8 - uzky * 2, -2 * l).multiplyScalar(mc)
      poz.x += DALKA
      hled.x += DALKA
      if (!this.o.klid) {
        // otřes po zásazích, rychle doznívá
        for (const r of this.rakety) {
          if (r.osud !== 'zasah' || t < r.konec) continue
          const a = Math.exp(-(t - r.konec) * 7) * 0.3
          poz.y += Math.sin(t * 71 + r.sachta) * a
          poz.x += Math.sin(t * 57 + r.sachta * 2) * a
        }
      }
    }
    this.kamera.position.copy(poz)
    this.kamera.lookAt(hled)
    this.kamera.updateProjectionMatrix()
    return strih
  }

  /** snímek záběru v čase t (s) */
  renderuj(t: number): void {
    this.vykresli(t, () => {
      this.strely.count = 0
      if (this.v) { this.natocPlosiny(t); this.snimekZaberu(t - this.posun) }
      else if (this.zaber) this.zaber.snimek(t)
      else this.klidovka(t)
      this.strely.visible = this.strely.count > 0
    })
  }

  /** volně prohlížená loď */
  protected klidovka(t: number): void {
    if (!this.ukazana) return
    this.trysky(this.ukazana, 1)
    this.ohne(this.ukazana, t)
  }

  private snimekZaberu(t: number): void {
    const strelec = this.strelec!
    const cil = this.cil!
    const l = this.strana
    const strih = this.rucniKamera ? (this.posledniStrih < 0 ? 0 : this.posledniStrih) : this.vedKameru(t)
    if (strih !== this.posledniStrih) {
      this.posledniStrih = strih
      // z plošin se dívá jinam než při odpalu z boku: obloha i světlo jdou s kamerou
      const zeme = strih === 0 && this.v!.plosiny && this.mistaPlosin.length > 0
        ? Math.sign(this.kamera.position.z - this.mistaPlosin[0].z) || 1 : l
      this.zrcadli(strih === 2 ? this.stranaCile : zeme)
      if (strih === 0) this.nasvit(V(), V(0.25, 0.62, 0.8 * zeme), strelec.meritko)
      else this.nasvit(V(DALKA, 0, 0), V(-0.75, 0.7, 0.42 * (strih === 2 ? this.stranaCile : l)), cil.meritko)
    }
    // po odpalu je střelec za kamerou; jeho klín by do ní jen zasahoval
    strelec.skupina.visible = strih === 0
    if (this.plosiny && this.v!.plosiny) this.plosiny.skupina.visible = strih === 0
    if (strelec.skupina.visible) { this.trysky(strelec, 1); this.ohne(strelec, t) }
    // s prvním zásahem se na cíli objeví skutečné škody (zpět při přetáčení)
    const po = t > this.zasahOd + 0.06
    if (po !== this.poZasahu) {
      this.poZasahu = po
      const klin = cil.klin.visible
      this.stav(cil, po ? this.v!.cil.poskozeni : this.v!.cilPred ?? this.v!.cil.poskozeni, this.v!.cil.id)
      cil.klin.visible &&= klin
      this.r.shadowMap.needsUpdate = true
    }
    this.trysky(cil, 1)
    if (strih > 0) this.ohne(cil, t)

    const oko = this.kamera.position
    const stopa = BARVA_STOPY[strelec.zar]
    const barvaObrany = BARVA_OBRANY[cil.zar]
    const m = new T.Matrix4()
    const kv = new T.Quaternion()
    for (const x of this.rakety) {
      if (t < x.odpal) continue
      const stari = t - x.odpal
      const a = x.krivka.v0
      // výšleh ze šachty
      if (stari < 0.5) {
        const u = stari / 0.5
        this.zare.pridej(a, 1.2 + u * 1.6, TEPLA, (1 - u) ** 2 * 0.8)
        this.zare.pridej(a, 2.6, TEPLA, (1 - Math.min(1, u * 3)) * 0.8, HVEZDA)
        this.zare.pridej(a.clone().addScaledVector(this.smerOdpalu, 0.6 + u * 2), 0.9 + u * 1.5, BILA, (1 - u) * 0.5, OHEN, u)
        this.bleskni(a.clone().addScaledVector(this.smerOdpalu, 2), TEPLA, (1 - u) ** 2 * 70)
      }
      const zhasla = t >= x.konec
      if (!zhasla) {
        const p = this.kde(x, t)
        const dal = this.kde(x, t + 0.02)
        const smer = dal.sub(p).normalize()
        if (smer.lengthSq() < 0.5) smer.copy(this.smerOdpalu)
        kv.setFromUnitVectors(V(1, 0, 0), smer)
        m.compose(p, kv, V(1, 1, 1))
        this.strely.setMatrixAt(this.strely.count++, m)
        const hori = hladce(0.12, 0.3, stari) * (x.osud === 'svedena' ? 1 - hladce(x.konec - 0.35, x.konec, t) : 1)
        const zad = p.clone().addScaledVector(smer, -0.9)
        this.zare.pridej(zad, 1.1, stopa, 0.9 * hori)
        this.zare.pridej(zad, 0.42, BILA, 1.6 * hori)
      }
      // stopa po zániku ještě chvíli doznívá
      const dozniva = zhasla ? 1 - (t - x.konec) / 0.45 : 1
      if (dozniva > 0) {
        const body: T.Vector3[] = []
        const do_ = Math.min(t, x.konec)
        const delka = 0.42 + 0.1 * strih
        for (let i = 0; i <= 26; i++) {
          const ti = do_ - (i / 26) ** 1.25 * delka
          if (ti < x.odpal) break
          body.push(this.kde(x, ti))
        }
        const sila = hladce(0.1, 0.35, stari) * dozniva ** 2
        this.stuhy.pridej(body, oko, stopa, u => 0.34 * (1 - u * 0.55), u => (1 - u) ** 1.7 * 1.25 * sila)
      }
      this.osud(x, t, oko, barvaObrany)
    }
    this.strely.instanceMatrix.needsUpdate = true
    this.stit(t)
  }

  /** obrana, detonace a zásahy jedné rakety */
  private osud(x: Raketa, t: number, oko: T.Vector3, barvaObrany: T.Color): void {
    const konec = this.kde(x, x.konec)
    const po = t - x.konec
    // výbuch úměrný lodi, ať torpédoborec v záblesku nezmizí
    const velikost = Math.min(1.15, Math.max(0.6, this.cil!.meritko))
    if (x.osud === 'cm') {
      // protiraketa vyletí z cíle a potká raketu přesně v okamžiku sestřelu
      const od = x.konec - 0.95
      if (t > od && po < 0.3) {
        const draha = (u: number): T.Vector3 => {
          const p = x.obrana.clone().lerp(konec, u)
          p.y += Math.sin(u * Math.PI) * (5 + (x.sachta % 3) * 1.5)
          return p
        }
        const u1 = Math.min(1, (t - od) / 0.95)
        const body: T.Vector3[] = []
        for (let i = 0; i <= 14; i++) {
          const u = u1 - (i / 14) * 0.26
          if (u < 0) break
          body.push(draha(u))
        }
        const s = po > 0 ? 1 - po / 0.3 : 1
        this.stuhy.pridej(body, oko, barvaObrany, u => 0.2 * (1 - u * 0.6), u => (1 - u) ** 1.5 * 1.3 * s)
        if (po < 0) this.zare.pridej(body[0], 1.1, barvaObrany, 1.6)
      }
      if (po >= 0) this.vybuch(konec, po, 2.8, x.sachta, 0.45)
    } else if (x.osud === 'pdlc') {
      // laserové věžičky: svazek krátkých pulzů, poslední trefí
      for (const [d, mimo] of [[-0.2, 1.8], [-0.09, 0.8], [0, 0]] as const) {
        const s = t - x.konec - d
        if (s < 0 || s > 0.11) continue
        const p = konec.clone().add(V(0, mimo, mimo))
        this.stuhy.pridej([x.obrana, p], oko, barvaObrany, () => 0.17, () => 2.4 * (1 - s / 0.11))
        this.zare.pridej(x.obrana, 1.5, barvaObrany, 1.6 * (1 - s / 0.11))
      }
      if (po >= 0) this.vybuch(konec, po, 3, x.sachta, 0.5)
    } else if (x.osud === 'klin') {
      if (po >= 0 && po < 1) {
        this.vybuch(konec, po, 3.8, x.sachta)
        this.zare.pridej(konec, 3 + po * 15, MODRA, (1 - po) ** 2 * 1.4, PRSTENEC)
      }
    } else if (x.osud === 'navnada') {
      if (po >= 0) this.vybuch(konec, po, 4, x.sachta)
    } else if (x.osud === 'zasah' || x.osud === 'mimo') {
      if (po < 0) return
      // detonace laserové hlavice a z ní svazek paprsků
      if (po < 0.7) {
        const u = po / 0.7
        this.zare.pridej(konec, 7.5 * (0.6 + u), MODRA, (1 - u) ** 3 * 1.1 * this.tlum)
        this.zare.pridej(konec, 10, BILA, Math.max(0, 1 - po / 0.22) * 1.2 * this.tlum, HVEZDA)
        this.bleskni(konec, MODRA, (1 - u) ** 3 * 420 * this.tlum)
      }
      if (po < 0.42) {
        const s = Math.min(1, po / 0.03) * (1 - po / 0.42) ** 1.4
        for (const c of x.terce) this.stuhy.pridej([konec, c], oko, PAPRSEK, () => 0.2, () => 2.6 * s * this.tlum)
      }
      if (x.osud === 'zasah') {
        // u husté salvy stačí na raketu jeden viditelný průstřel
        x.terce.forEach((c, i) => {
          if (this.tlum < 0.7 && i !== x.sachta % 4) return
          const s = po - 0.03 - i * 0.05
          if (s < 0) return
          this.vybuch(c, s, (i % 2 ? 1.6 : 2.4) * velikost * (0.6 + 0.4 * this.tlum), x.sachta + i * 3)
          // žhavý průstřel zůstává svítit do konce záběru
          const k = 0.55 + 0.45 * Math.sin(t * 19 + i * 2 + x.sachta)
          this.zare.pridej(c, 1.2, TEPLA, Math.min(1, s * 4) * (0.5 + 0.35 * k))
          if (i === 1) this.bleskni(c.clone().lerp(konec, 0.12), TEPLA, Math.exp(-s * 3.2) * 90 * this.tlum)
        })
      }
    }
  }

  /** boční štít se rozsvítí v místě, kudy paprsky prošly */
  private stit(t: number): void {
    for (const x of this.rakety) {
      const s = t - x.konec
      if (x.osud !== 'zasah' || s < 0 || s > 0.6) continue
      const od = this.kde(x, x.konec)
      const u = s / 0.6
      x.terce.forEach((c, i) => {
        const p = c.clone().lerp(od, 0.2)
        this.zare.pridej(p, 0.8 + u * (3.2 + i * 0.5), MODRA, (1 - u) ** 2 * 0.3)
      })
    }
  }

}
