/** Stanice nebo pevnost: sekce tmavnou a hoří podle trupu, světla nesou barvu držitele, štít je bublina, po smrti jádra se rozlétne. */
import * as T from 'three'
import type { Misto, Sekce, StavBitvy, StranaPevnosti } from '../../jadro/typy'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { BARVA, type Sdilene } from '../sdilene'
import { Davka, materialLodi, materialStinu } from '../lode/material'
import type { Stiny } from './stiny'
import { sjednot, zKusu, type Modely } from '../lode/modely'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Cary } from '../boj/cary'
import { STIT, type Obal, type Obaly } from '../boj/obaly'
import { JISKRA, OHEN, ZARE, type Zablesky } from '../boj/zablesky'

export interface Dil {
  jmeno: string; davka: [Davka, Davka]; stin: Davka; stred: T.Vector3; pul: T.Vector3; sekce: number
  /** střed v modelu; `stred` je už po otočení celé stanice */
  puv: T.Vector3
  /** po rozpadu: posun a natočení kolem vlastního středu */
  posun: T.Vector3; rot: T.Quaternion; v: T.Vector3; osa: T.Vector3; toc: number
}
/** Průměr modelu je 1; ve scéně 182, pokud index neřekne jinak (baterie pak mají poloměr 75 jako v jádře). */
const PRUMER = 182
const PODLE_MISTA: Partial<Record<Misto, string>> = { jupiter: 'stanice-tanky', zeme: 'stanice-obytna' }
const q0 = new T.Quaternion(), w1 = new T.Vector3(), w2 = new T.Vector3()

export class Stanice3D {
  readonly skupina = new T.Group()
  readonly stred = new T.Vector3()
  /** 0, když tu žádná stanice není */
  polomer = PRUMER / 2
  drzi: StranaPevnosti = null
  pevnost = false
  rozpadla = false
  obaly: Obaly | null = null
  /** při plánování je štít jen naznačený, ať nepřekáží rozkazům */
  tlumStit = 1
  private stit: Obal | null = null; private sila = 1
  prumer = PRUMER; readonly otoceni = new T.Quaternion()
  /** true = po rozpadu hýbe díly fyzika */
  veduDily = false
  private sekce: (Sekce & { je: number; cil: number })[] = []
  /** díly čte i fyzika (odrážejí se od nich trosky, po rozpadu je sama vede) */
  dily: Dil[] = []; private zasoba = new Map<string, Dil[]>()
  private mat!: T.ShaderMaterial; private matStin = materialStinu()
  private barva = new T.Color(BARVA.nikdo); private barvaCil = new T.Color(BARVA.nikdo)
  private hori = 0; private beh = 0
  private v = new T.Vector3()
  constructor(private sd: Sdilene, private sumTex: T.Texture, private plechy: { value: T.Texture }, private modely: Modely, private stiny: Stiny, kvalita: number) { this.nastavKvalitu(kvalita) }
  private kvalita = 0; private jm = ''; private podrobne = new Set<string>()
  /** V nejvyšší kvalitě po začátku bitvy vymění díly za podrobné. */
  async dotahni() {
    const jm = this.jm, f = (await this.modely.nactiIndex())[jm]?.lod
    if (this.kvalita < 2 || !f || f.length < 2 || this.podrobne.has(jm)) return
    this.podrobne.add(jm)
    const m = await nactiUzly(f[0])
    if (!m) return void this.podrobne.delete(jm)
    for (const d of this.zasoba.get(jm) ?? []) { const g = m.get(d.jmeno); if (g) d.davka[0].zaklad(g) }
  }
  nastavKvalitu(kvalita: number) {
    this.kvalita = kvalita
    const m = materialLodi(this.sd, BARVA.nikdo, this.sumTex, this.plechy, { nadech: 0.25, okraj: 0.3, jas: 0.95, svetla: 0.22, detail: true, kvalita })
    m.uniforms.uStrana.value = this.barva
    for (const z of this.zasoba.values()) for (const d of z) for (const x of d.davka) x.sit.material = m
    this.mat?.dispose(); this.mat = m
  }
  async nastav(st: StavBitvy) {
    const muj = ++this.beh
    this.stred.set(...st.stanice.poloha); this.pevnost = st.stanice.rezim === 'pevnost'
    const index = await this.modely.nactiIndex(), chci = this.pevnost ? 'pevnost' : PODLE_MISTA[st.misto] ?? 'stanice', jm = index[chci] ? chci : 'stanice'
    let dily = this.zasoba.get(jm)
    if (!dily) { dily = await this.nahraj(jm, index[jm]?.lod ?? [], index[jm]?.prumer ?? PRUMER); if (this.zasoba.has(jm)) dily = this.zasoba.get(jm)!; else this.zasoba.set(jm, dily) }
    if (muj !== this.beh) return
    for (const d of this.dily) for (const x of [...d.davka, d.stin]) { x.zacni(); x.hotovo() }
    // sekce se vymění až spolu s díly, jinak by snímek během nahrávání četl díly staré stanice
    this.sekce = st.stanice.sekce.map((s) => ({ ...s, je: s.max ? s.trup / s.max : 0, cil: s.max ? s.trup / s.max : 0 }))
    this.jm = jm; this.dily = dily; this.prumer = index[jm]?.prumer ?? PRUMER; this.polomer = this.prumer / 2
    // doky pevnosti míří k jejímu držiteli: model je stavěný pro soupeře
    this.otoceni.setFromAxisAngle(w1.set(0, 1, 0), this.pevnost && st.stanice.drzi === 'hrac' ? Math.PI : 0)
    for (const d of dily) d.stred.copy(d.puv).applyQuaternion(this.otoceni)
    this.sloz(); this.prirad(); this.srovnej(st, true)
  }
  srovnej(st: StavBitvy, hned: boolean) {
    this.drzi = st.stanice.drzi; this.barvaCil.setHex(BARVA[this.drzi ?? 'nikdo']); if (hned) this.barva.copy(this.barvaCil)
    for (const s of this.sekce) { const z = st.stanice.sekce.find((x) => x.id === s.id); if (z) { s.cil = z.max ? z.trup / z.max : 0; if (hned) s.je = s.cil } }
    const konec = this.maKonec(st.stanice.sekce)
    if (konec && !this.rozpadla) this.rozpadni(12); else if (!konec && this.rozpadla) this.sloz()
    this.upravStit(0)
  }
  private maKonec(s: Sekce[]) { return s.length > 0 && (s.every((x) => x.trup <= 0) || (this.pevnost && s.some((x) => x.druh === 'jadro' && x.trup <= 0))) }
  nastavDrzitele(d: StranaPevnosti) { this.drzi = d; this.barvaCil.setHex(BARVA[d ?? 'nikdo']); this.upravStit(0) }
  cilSekce(id: string, c: number) { const s = this.sekce.find((x) => x.id === id); if (s) s.cil = c }
  znicSekci(id: string, cas: number) { const s = this.sekce.find((x) => x.id === id); if (!s) return; s.je = s.cil = 0; if (s.druh === 'stit' || s.druh === 'reaktor') this.upravStit(cas) }
  druhSekce(id: string) { return this.sekce.find((s) => s.id === id)?.druh ?? null }
  /** Zbývá po této ráně ještě něco živého? */
  get zije() { return this.sekce.some((s) => s.cil > 0) }

  // ---- štít ----
  /** Síla štítu 0..1: generátor musí žít a každý reaktor dává půlku (stejně to počítá jádro). `bez` = sekce, které už padly. */
  private silaStitu(zije: (s: Sekce & { cil: number }) => boolean) {
    const r = this.sekce.filter((s) => s.druh === 'reaktor'); if (!this.sekce.some((s) => s.druh === 'stit' && zije(s))) return 0
    return r.length ? r.filter(zije).length / r.length : 1
  }
  /** Která z padlých sekcí (v pořadí) štít shodí; null = štít vydrží nebo žádný není. */
  shodiStit(padle: string[]): string | null {
    if (!this.pevnost) return null
    const mrtve = new Set<string>(); if (this.silaStitu((s) => s.cil > 0) <= 0) return null
    for (const p of padle) { mrtve.add(p); if (this.silaStitu((s) => s.cil > 0 && !mrtve.has(s.id)) <= 0) return p }
    return null
  }
  get stitDrzi() { return !!this.stit && !this.stit.roztrh }
  /** Zapne, vypne nebo (cas > 0) roztrhne bublinu podle stavu štítové sekce. */
  private upravStit(cas: number) {
    if (!this.obaly) return
    const sila = this.silaStitu((s) => s.cil > 0), chce = this.polomer > 0 && !this.rozpadla && sila > 0 && (this.pevnost || !!this.drzi)
    this.sila = sila
    if (chce && !this.stitDrzi) {
      if (this.stit) this.obaly.uber(this.stit)
      this.stit = this.obaly.pridej({ druh: STIT, p: this.stred, r: () => this.polomer * 1.14, t0: -1, barva: this.barva, sila: this.pevnost ? 1 : 0.55 })
    } else if (!chce && this.stitDrzi) {
      if (cas > 0) { this.stit!.roztrh = cas; this.stit!.konec = cas + 1.6; const d = this.dily.find((x) => x.jmeno.startsWith('stit')); this.obaly.odkud(d ? d.stred : w1.set(0, 1, 0)) }
      else { this.obaly.uber(this.stit!); this.stit = null }
    }
  }
  /** Rána letící z a do b: když ji zastaví štít, posune b na bublinu a rozvlní ji. */
  naStit(a: T.Vector3, b: T.Vector3, kdy: number): boolean {
    if (!this.stitDrzi) return false
    const R = this.polomer * 1.14, o = w1.copy(a).sub(this.stred), d = w2.copy(b).sub(a), L = d.length(); if (o.length() < R) return false
    d.divideScalar(L); const k = o.dot(d), q = k * k - o.lengthSq() + R * R; if (q < 0) return false
    const t = -k - Math.sqrt(q); if (t < 0 || t > L) return false
    b.copy(a).addScaledVector(d, t); this.obaly!.dopad(o.copy(b).sub(this.stred).divideScalar(R), kdy); return true
  }

  // ---- rozpad po smrti jádra ----
  /** Díly se rozletí; `uz` = kolik sekund už letí (při načtení hotového stavu). */
  rozpadni(uz = 0) {
    this.rozpadla = true
    for (const s of this.sekce) s.je = s.cil = 0
    this.dily.forEach((d, i) => {
      const s = d.stred.lengthSq() > 4 ? d.v.copy(d.stred).normalize() : d.v.set(0.2, 0.3, 0.1)
      s.multiplyScalar(d.jmeno.startsWith('zaklad') ? 1.5 : 7 + ((i * 7) % 5) * 1.6); d.osa.set(Math.sin(i * 2.3), Math.cos(i * 1.7), Math.sin(i * 3.1 + 1)).normalize(); d.toc = 0.04 + 0.035 * ((i * 5) % 4)
      if (uz) { d.posun.copy(d.v).multiplyScalar(uz * 0.8); d.rot.setFromAxisAngle(d.osa, d.toc * uz) }
    })
    this.upravStit(0)
  }
  private sloz() { this.rozpadla = false; for (const d of this.dily) { d.posun.set(0, 0, 0); d.rot.identity(); d.v.set(0, 0, 0) } }

  private async nahraj(jmeno: string, lod: string[], prumer: number): Promise<Dil[]> {
    const urovne: Map<string, T.BufferGeometry>[] = [], ven: Dil[] = []
    // jen hrubší stupeň; podrobný dotáhne dotahni() po začátku bitvy
    for (const f of lod.length > 1 ? lod.slice(1, 2) : lod) {
      const m = await nactiUzly(f)
      if (m?.size) urovne.push(m)
    }
    if (!urovne.length) urovne.push(this.nahradni())
    const hrube = urovne[1] ?? urovne[0]
    for (const [j, g] of urovne[0]) {
      g.computeBoundingBox(); const bb = g.boundingBox!
      const d: Dil = { jmeno: j, davka: [new Davka(g, this.mat, 1), new Davka(hrube.get(j) ?? g, this.mat, 1)], stin: new Davka(hrube.get(j) ?? g, this.matStin, 1), stred: bb.getCenter(new T.Vector3()).multiplyScalar(prumer), pul: bb.getSize(new T.Vector3()).multiplyScalar(prumer / 2), puv: bb.getCenter(new T.Vector3()).multiplyScalar(prumer), sekce: -1, posun: new T.Vector3(), rot: new T.Quaternion(), v: new T.Vector3(), osa: new T.Vector3(0, 1, 0), toc: 0 }
      this.skupina.add(d.davka[0].sit, d.davka[1].sit); this.stiny.scena.add(d.stin.sit); ven.push(d)
    }
    return ven
  }
  private nahradni() {
    const m = new Map<string, T.BufferGeometry>(), K = 0x9aa3ab, D = 0x565f68
    const kus = (x: number, y: number, z: number, q: number) => zKusu([[q, q * 0.8, q, x, y, z, 0.7, K], [q * 0.6, q * 0.3, q * 1.3, x, y + q * 0.3, z, 0.6, D], [q * 0.7, q * 0.06, q * 1.02, x, y, z, 1, 0xffe2a8, 0.8]])
    const zaklad = [zKusu([[0.05, 0.05, 0.7, 0, 0, 0, 1, D], [0.7, 0.05, 0.05, 0, 0, 0, 1, D], [0.05, 0.7, 0.05, 0, 0, 0, 1, D]]), sjednot(new T.TorusGeometry(0.41, 0.022, 8, 48).rotateX(Math.PI / 2), undefined, new T.Color(K))]
    m.set('zaklad', mergeGeometries(zaklad.map((g) => (g.index ? g.toNonIndexed() : g)))!)
    m.set('jadro', kus(0, 0, 0, 0.22)); m.set('baterie-1', kus(0.41, 0, 0, 0.13)); m.set('baterie-2', kus(-0.41, 0, 0, 0.13)); m.set('dok-1', kus(0, -0.33, 0, 0.15)); m.set('reaktor-1', kus(0, 0, 0.33, 0.14)); m.set('stit', kus(0, 0.33, 0, 0.14))
    return m
  }
  /** Každý díl modelu patří nejbližší sekci stejného druhu. */
  private prirad() {
    for (const d of this.dily) {
      d.sekce = -1; let nej = Infinity
      this.sekce.forEach((s, i) => {
        if (!d.jmeno.startsWith(s.druh)) return
        const v = (s.poloha[0] - this.stred.x - d.stred.x) ** 2 + (s.poloha[1] - this.stred.y - d.stred.y) ** 2 + (s.poloha[2] - this.stred.z - d.stred.z) ** 2
        if (v < nej) { nej = v; d.sekce = i }
      })
    }
  }
  private dilSekce(i: number, blizko?: T.Vector3): Dil | null {
    let nej: Dil | null = null, m = Infinity
    for (const d of this.dily) if (d.sekce === i) { const v = blizko ? this.v.copy(d.stred).add(this.stred).distanceToSquared(blizko) : Math.random(); if (v < m) { m = v; nej = d } }
    return nej
  }
  /** Bod sekce (nebo celé stanice). false = takové id není stanice. */
  bod(id: string, ven: T.Vector3, blizko?: T.Vector3): boolean {
    if (id === 'stanice') { ven.copy(this.stred); return this.polomer > 0 }
    const i = this.sekce.findIndex((s) => s.id === id); if (i < 0) return false
    const d = this.dilSekce(i, blizko)
    if (d) ven.copy(d.stred).add(d.posun).add(this.stred); else ven.set(...this.sekce[i].poloha)
    return true
  }
  /** Pro plánování: kde sekce je, jak je velká a kolik jí zbývá. */
  sekceVeScene(id: string): { poloha: T.Vector3; pul: T.Vector3; podil: number } | null {
    const i = this.sekce.findIndex((s) => s.id === id); if (i < 0 || !this.polomer) return null
    const p = w1.set(...this.sekce[i].poloha), d = this.dilSekce(i, p)
    return d ? { poloha: d.stred.clone().add(this.stred), pul: d.pul, podil: this.sekce[i].je } : { poloha: p.clone(), pul: new T.Vector3(14, 14, 14), podil: this.sekce[i].je }
  }
  /** Náhodný bod na povrchu dílů (pro řetěz výbuchů). */
  bodNahodny(ven: T.Vector3) {
    const d = this.dily[(Math.random() * this.dily.length) | 0]; if (!d) return ven.copy(this.stred)
    return ven.copy(d.stred).add(d.posun).add(this.stred).add(this.v.set((Math.random() - 0.5) * d.pul.x, (Math.random() - 0.5) * d.pul.y, (Math.random() - 0.5) * d.pul.z).multiplyScalar(1.7))
  }
  velikostSekce(id: string) { return (id.includes('jadro') ? 46 : 34) * (this.prumer > PRUMER ? 1.35 : 1) }

  snimek(kam: T.Camera, dt: number, cas: number, z: Zablesky) {
    this.barva.lerp(this.barvaCil, 1 - Math.exp(-dt * 1.5))
    if (this.stit?.roztrh && cas > this.stit.roztrh + 2.4) this.stit = null
    // po ztrátě reaktoru štít slábne a poblikává
    if (this.stit && !this.stit.roztrh) { const n = Math.sin(cas * 13) * Math.sin(cas * 5.3 + 1) * Math.sin(cas * 31); this.stit.sila = (this.pevnost ? 1 : 0.55) * this.tlumStit * (this.sila >= 1 ? 1 : 0.6 + (n > 0.25 ? 0.9 : n < -0.45 ? -0.5 : 0)) }
    const vidim = this.skupina.visible, blizko = kam.position.distanceTo(this.stred) < this.prumer * 2.3 ? 0 : 1
    for (const s of this.sekce) s.je += (s.cil - s.je) * (1 - Math.exp(-dt * 0.8))
    this.sd.uStanice.value.copy(this.stred); this.sd.uStinP.value.w = vidim && !this.rozpadla ? this.polomer : 0
    for (const d of this.dily) {
      if (this.rozpadla && dt > 0 && !this.veduDily) { d.posun.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - Math.min(0.5, dt * 0.05)); d.rot.premultiply(q0.setFromAxisAngle(d.osa, d.toc * dt)).normalize() }
      // otáčí se kolem svého středu, ne kolem středu stanice
      const R = q0.copy(d.rot).multiply(this.otoceni), p = this.v.copy(d.puv).applyQuaternion(R).multiplyScalar(-1).add(d.stred).add(d.posun).add(this.stred)
      for (const u of [0, 1, 2]) {
        const b = u === 2 ? d.stin : d.davka[u]; b.zacni()
        if (vidim && (u === blizko || (u === 2 && this.stiny.zapnuto))) {
          const a = b.misto(), D = b.data, zd = this.rozpadla ? 0 : d.sekce >= 0 ? this.sekce[d.sekce]?.je ?? 0 : 1
          D.fill(0, a, a + 20)
          D[a] = p.x; D[a + 1] = p.y; D[a + 2] = p.z; D[a + 3] = this.prumer; D[a + 4] = R.x; D[a + 5] = R.y; D[a + 6] = R.z; D[a + 7] = R.w
          // těžce zasažená sekce žhne a bliká, mrtvá je černá se žhavými trhlinami
          D[a + 8] = zd <= 0.001 ? 1 : (1 - zd) * 0.85; D[a + 9] = zd <= 0.001 ? 0.8 : (1 - zd) * (0.5 + 0.25 * Math.sin(cas * 9 + d.stred.x)); D[a + 11] = 0.37; D[a + 12] = 1; D[a + 14] = 13 * this.prumer / PRUMER; D[a + 15] = 1
        }
        b.hotovo()
      }
    }
    // požáry: čím horší sekce, tím hustší; mrtvá už jen doutná
    this.hori -= dt
    if (vidim && this.hori <= 0 && dt > 0) {
      this.hori = 0.09
      const i = (Math.random() * this.sekce.length) | 0, s = this.sekce[i]
      if (s && s.je < 0.8 && Math.random() < (s.je <= 0.001 ? 0.35 : 1 - s.je)) {
        const d = this.dilSekce(i)
        if (d) {
          const q = this.v.copy(d.stred).add(d.posun).add(this.stred), r = 3 + Math.random() * 8 * (1.2 - s.je), k = 1.5
          q.x += (Math.random() - 0.5) * d.pul.x * k; q.y += (Math.random() - 0.5) * d.pul.y * k; q.z += (Math.random() - 0.5) * d.pul.z * k
          z.pridej(q.x, q.y, q.z, cas, 1.4 + Math.random(), r * 0.3, r, OHEN, 1, 0.85, 0.7, 0.9, 0, 3, 0)
          if (Math.random() < 0.3) { z.pridej(q.x, q.y, q.z, cas, 0.25, r * 0.4, r * 1.8, ZARE, 1, 0.8, 0.5, 0.8); for (let n = 0; n < 4; n++) z.pridej(q.x, q.y, q.z, cas, 0.5 + Math.random() * 0.6, 0.25, 0.09, JISKRA, 1, 0.6, 0.25, 1.3, (Math.random() - 0.5) * 50, (Math.random() - 0.3) * 50, (Math.random() - 0.5) * 50) }
        }
      }
    }
  }
  /** Majáky v barvě držitele, blikají dokola. */
  majaky(z: Cary, cas: number) {
    if (!this.skupina.visible || this.rozpadla) return
    const b = this.barva, n = this.dily.length
    for (let i = 0; i < n; i++) {
      const d = this.dily[i], s = this.sekce[d.sekce] ?? null
      if (!s || s.je <= 0.001) continue
      const p = this.v.copy(d.stred).multiplyScalar(1.14).add(this.stred), a = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(cas * 2.2 - i * 0.8), 6)
      z.pridej(p.x, p.y + 9, p.z, p.x, p.y + 9.1, p.z, 7.5, b.r, b.g, b.b, a)
    }
  }
  viditelna(a: boolean) { this.skupina.visible = a; this.polomer = a ? this.prumer / 2 : 0; if (!a) { this.sekce = []; if (this.stit) this.obaly?.uber(this.stit); this.stit = null } }
  znicit() { this.beh++; for (const z of this.zasoba.values()) for (const d of z) { d.davka[0].znicit(); d.davka[1].znicit(); d.stin.znicit() } this.mat.dispose(); this.matStin.dispose() }
}

/** Načte GLB a vrátí geometrie po uzlech podle jména (stanice, pevnost, maják). */
export async function nactiUzly(soubor: string): Promise<Map<string, T.BufferGeometry> | null> {
  try {
    const g = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync((import.meta.env?.BASE_URL ?? '/') + 'modely/' + soubor)).scene, m = new Map<string, T.BufferGeometry>()
    g.updateMatrixWorld(true)
    for (const uzel of g.children.length === 1 && g.children[0].children.length ? g.children[0].children : g.children) {
      const casti: T.BufferGeometry[] = []
      uzel.traverse((o) => { const q = o as T.Mesh; if (q.isMesh) casti.push(sjednot(q.geometry, q.matrixWorld, (q.material as T.MeshStandardMaterial).color)) })
      if (casti.length) m.set(uzel.name, casti.length === 1 ? casti[0] : mergeGeometries(casti)!)
    }
    return m
  } catch (e) { console.warn('model', soubor, e); return null }
}
