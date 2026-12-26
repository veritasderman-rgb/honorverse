/** Planeta na pozadí bitvy: kde stojí, odkud svítí slunce, mapy a výpočet odraženého světla pro lodě. */
import * as T from 'three'
import type { Misto } from '../../jadro/typy'
import { sumovaTextura } from '../sdilene'
import { jednobarevna, mala, ostra, type DruhMapy } from './planeta-mapy'
import { propustnost, rozptyl, SLUNCE_DO, SLUNCE_OD, VZDUCH_MARS, VZDUCH_ZEME, type Ovzdusi } from './planeta-ovzdusi'
import { fsPlanety, VS_PAPRSEK } from './planeta-shader'

const RAD = Math.PI / 180
/** Planeta, která se nečte z map, ale vymýšlí ze semínka (cizi.ts). */
export interface CiziPlaneta {
  /** podle čeho se pozná, že jde pořád o tutéž */ klic: string
  fs: string; vzorku: [number, number, number]; zpl: number; vzduch: Ovzdusi | null
  /** jak moc vzduch u okraje zbarví procházející slunce, 0..1 */ lom: number
  /** žádná koule, jen nebe kolem dokola; vrací, kolik slunce projde prachem */ bezKoule?: (slunce: T.Vector3, ven: T.Color) => T.Color
  /** Napeče mapy v grafice a vybere, nad kterým místem se bojuje. */
  priprav(r: T.WebGLRenderer, kvalita: number, m: MistoPlanety): { uniformy: Record<string, T.IUniform>; sirka: number; delka: number; uklid(): void }
}
export interface MistoPlanety {
  /** 4 = vymyšlená, viz `cizi` */ druh: 0 | 1 | 2 | 3 | 4
  cizi?: CiziPlaneta
  /** směr ke středu planety ve scéně a její úhlový poloměr (°): čím větší, tím níž letíme */
  stred: T.Vector3; uhel: number
  slunce: T.Vector3
  /** bod přímo pod bojištěm a na jakou světovou stranu (azimut °) z něj leží slunce */
  sirka: number; delka: number; azSlunce: number
  sila: number; barva: number; albedo: [number, number, number]
  /** posun map (délka °) a výřez: západ, sever, šířka, výška (°) */
  vyrez?: [number, number, number, number]
}
interface Mapa { u: string; jmeno: string; sirka: number; max: [number, number, number]; d: DruhMapy; nahrada: [number, number, number, number]; jedna?: boolean }
const B: DruhMapy = { srgb: true }, S: DruhMapy = { sede: true }, V: DruhMapy = { sede: true, opakovat: false }, R: DruhMapy = { pripona: 'jpg' }
const MAPY: Mapa[][] = [
  [
    { u: 'uMapa', jmeno: 'zeme-den', sirka: 4096, max: [0, 4096, 4096], d: B, nahrada: [40, 50, 60, 255] },
    { u: 'uMapaV', jmeno: 'zeme-evropa-den', sirka: 4096, max: [0, 2048, 4096], d: { ...B, opakovat: false }, nahrada: [40, 50, 60, 255] },
    { u: 'uNoc', jmeno: 'zeme-noc', sirka: 4096, max: [0, 2048, 4096], d: S, nahrada: [0, 0, 0, 255] },
    { u: 'uNocV', jmeno: 'zeme-evropa-noc', sirka: 8192, max: [0, 4096, 8192], d: V, nahrada: [0, 0, 0, 255] },
    { u: 'uMraky', jmeno: 'zeme-mraky', sirka: 4096, max: [0, 2048, 4096], d: S, nahrada: [0, 0, 0, 255] },
    { u: 'uMrakyV', jmeno: 'zeme-evropa-mraky', sirka: 6144, max: [0, 4096, 6144], d: V, nahrada: [0, 0, 0, 255] },
    { u: 'uRelief', jmeno: 'zeme-relief', sirka: 4096, max: [0, 2048, 4096], d: R, nahrada: [128, 128, 0, 255] },
  ], [
    { u: 'uMapa', jmeno: 'mars', sirka: 8192, max: [0, 4096, 8192], d: B, nahrada: [150, 95, 60, 255] },
    { u: 'uRelief', jmeno: 'mars-relief', sirka: 4096, max: [0, 2048, 4096], d: R, nahrada: [128, 128, 0, 255] },
    { u: 'uReliefV', jmeno: 'mars-marineris', sirka: 4096, max: [0, 4096, 4096], d: { ...R, opakovat: false }, nahrada: [128, 128, 0, 255] },
  ], [
    { u: 'uMapa', jmeno: 'jupiter', sirka: 8192, max: [0, 4096, 8192], d: B, nahrada: [150, 130, 110, 255] },
  ], [
    { u: 'uMapa', jmeno: 'saturn', sirka: 4096, max: [0, 4096, 4096], d: B, nahrada: [200, 180, 140, 255] },
  ],
]
const VZORKU = [5, 9, 16]
/** Kolik poloměrů planety je jednotka scény: jen tolik, aby pohyb kamery dal cítit hloubku. */
const PARALAXA = 1.1e-5
/** o kolik stupňů mine okraj planety střed pohledu při plánování */
const ODSUN = 3.5

export class Planeta {
  readonly sit: T.Mesh
  readonly uniformy: Record<string, T.IUniform>
  /** odkud a jakou barvou svítí planeta na lodě (lineárně, síla vůči slunci 1) */
  readonly odrazSmer = new T.Vector3(0, -1, 0); readonly odrazBarva = new T.Color()
  private osy = new T.Matrix3(); private osySvet = new T.Matrix4()
  private mapy: T.Texture[] = []; private sum = sumovaTextura(256); private vzduch: T.Texture[] = []
  /** false = mapy se musí nahrát znovu (jiná planeta, ztráta grafiky) */
  nahrano = false
  private m!: MistoPlanety; private uklidCizi: (() => void) | null = null; private vzdal = 1; private beh = 0; private v = new T.Vector3(); private q = new T.Vector3()
  /** jen vymyšlené světy: ztlumení povrchu a odsun ke kraji obrazu při plánování, 0..1 */
  tlum = 0; odsun = 0
  private osyCiste = new T.Matrix3(); private qa = new T.Quaternion(); private qb = new T.Quaternion()
  constructor(private r: T.WebGLRenderer) {
    this.uniformy = {
      uTlum: { value: 0 },
      uInvP: { value: new T.Matrix4() }, uOsy: { value: new T.Matrix3() }, uKam: { value: new T.Vector3(0, 0, 2) }, uSl: { value: new T.Vector3(1, 0, 0) }, uSvit: { value: new T.Vector3(1, 1, 1) },
      uCas: { value: 0 }, uPol: { value: 1 }, uSum: { value: this.sum }, uProp: { value: null }, uNas: { value: null }, uObl: { value: null }, uMol: { value: new T.Vector3() }, uPra: { value: new T.Vector3() }, uPoh: { value: new T.Vector3() }, uVys: { value: new T.Vector4(1, 1, 1, 1) },
      uStrop: { value: 0.01 }, uG: { value: 0.7 }, uProm: { value: new T.Vector2(SLUNCE_OD, SLUNCE_DO) }, uVyrez: { value: new T.Vector4(0, 0, 1, 1) }, uPosun: { value: 0 }, uMesic: { value: 1 }, uZpl: { value: 1 }, uMesicek: { value: new T.Vector4() }, uPrst: { value: null },
      uVyb: { value: [0, 1, 2].map(() => new T.Vector4()) }, uVybB: { value: [0, 1, 2].map(() => new T.Vector3()) },
    }
    for (const j of ['uMapa', 'uMapaV', 'uNoc', 'uNocV', 'uMraky', 'uMrakyV', 'uRelief', 'uReliefV']) this.uniformy[j] = { value: null }
    const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.sit = new T.Mesh(g, new T.ShaderMaterial()); this.sit.frustumCulled = false; this.sit.visible = false; this.sit.renderOrder = -6
  }

  /** Postaví místo a nahraje malé mapy; ostré dojedou samy. */
  async nastav(m: MistoPlanety, kvalita: number): Promise<void> {
    // stejná planeta v jiném postavení: mapy nech být, jen ji přesuň
    if (this.nahrano && this.m?.druh === m.druh && this.m.cizi?.klic === m.cizi?.klic) { this.m = m.cizi ? { ...m, sirka: this.m.sirka, delka: this.m.delka } : m; this.postav(); return }
    this.nahrano = false
    const muj = ++this.beh, u = this.uniformy, plati = () => muj === this.beh
    if (m.cizi) {
      const h = m.cizi.priprav(this.r, kvalita, m); this.uklidMapy(); this.uklidCizi = h.uklid; this.m = { ...m, sirka: h.sirka, delka: h.delka }; Object.assign(u, h.uniformy)
      if (m.cizi.vzduch) this.nadechni(m.cizi.vzduch, kvalita)
      this.nastavKvalitu(kvalita); this.postav(); this.sit.visible = true; this.nahrano = true; return
    }
    const mapy = await Promise.all(MAPY[m.druh].map((x) => mala(this.r, x.jmeno, x.d)))
    const prst = m.druh === 3 ? await new T.TextureLoader().loadAsync((import.meta.env?.BASE_URL ?? '/') + 'svet/saturn-prstence.png').catch(() => null) : null
    if (!plati()) { for (const t of mapy) t?.dispose(); prst?.dispose(); return }
    this.uklidMapy(); this.m = m
    MAPY[m.druh].forEach((x, i) => { const t = mapy[i] ?? jednobarevna(x.nahrada); u[x.u].value = t; this.mapy.push(t) })
    if (prst) { prst.flipY = false; prst.colorSpace = T.NoColorSpace; prst.generateMipmaps = true; prst.minFilter = T.LinearMipmapLinearFilter; prst.wrapS = prst.wrapT = T.ClampToEdgeWrapping; prst.needsUpdate = true; this.mapy.push(prst) }
    if (m.druh === 3) { if (!prst) this.mapy.push(jednobarevna([120, 110, 100, 255])); u.uPrst.value = this.mapy[this.mapy.length - 1] }
    const o: Ovzdusi | null = m.druh === 0 ? VZDUCH_ZEME : m.druh === 1 ? VZDUCH_MARS : null
    if (o) this.nadechni(o, kvalita)
    this.nastavKvalitu(kvalita); this.postav(); this.sit.visible = true; this.nahrano = true
    if (kvalita > 0) void this.zaostri(m.druh, kvalita, plati)
  }
  /** Tabulky rozptylu pro dané ovzduší. */
  private nadechni(o: Ovzdusi, kvalita: number) {
    const u = this.uniformy, t = propustnost(o), n = rozptyl(o, t, kvalita > 0); this.vzduch = [t, n.nasobny, n.obloha]
      u.uProp.value = t; u.uNas.value = n.nasobny; u.uObl.value = n.obloha; u.uMol.value.fromArray(o.molekuly); u.uPra.value.fromArray(o.prach); u.uPoh.value.fromArray(o.pohlceni)
      u.uVys.value.set(o.hMolekul, o.hPrachu, o.hPohlceni, o.sirkaPohlceni); u.uStrop.value = o.strop; u.uG.value = o.g
  }
  nastavKvalitu(kvalita: number) {
    if (!this.m) return
    const stary = this.sit.material as T.Material
    this.sit.material = new T.ShaderMaterial({
      defines: { KV: kvalita, VZORKU: (this.m.cizi?.vzorku ?? VZORKU)[kvalita], ZARE_LOD: kvalita === 2 ? '3.5' : kvalita === 1 ? '2.5' : '1.5' }, uniforms: this.uniformy, vertexShader: VS_PAPRSEK, fragmentShader: this.m.cizi?.fs ?? fsPlanety(this.m.druh),
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    })
    stary.dispose()
  }
  private async zaostri(druh: number, kvalita: number, plati: () => boolean) {
    for (const x of MAPY[druh]) {
      const t = await ostra(this.r, x.jmeno, x.sirka, x.max[kvalita], x.d, plati); if (!t) { if (plati()) continue; return }
      const stara = this.uniformy[x.u].value as T.Texture; this.uniformy[x.u].value = t
      this.mapy = this.mapy.filter((q) => q !== stara); this.mapy.push(t); stara.dispose()
    }
  }

  /** Otočení planety: pod bojištěm leží daný bod a slunce od něj na daném azimutu. */
  private postav() {
    const m = this.m, u = this.uniformy, c = m.stred.clone().normalize(), s = m.slunce.clone().normalize()
    this.vzdal = 1 / Math.sin(m.uhel * RAD)
    const la = m.sirka * RAD, lo = m.delka * RAD, az = m.azSlunce * RAD, ep = new T.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo))
    const sev = new T.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)), vych = new T.Vector3(Math.cos(lo), 0, -Math.sin(lo))
    const tp = sev.multiplyScalar(Math.cos(az)).addScaledVector(vych, Math.sin(az)), n = c.clone().negate(), ts = s.clone().addScaledVector(n, -s.dot(n)).normalize()
    const W = new T.Matrix4().makeBasis(n, ts, n.clone().cross(ts)), P = new T.Matrix4().makeBasis(ep, tp, ep.clone().cross(tp))
    this.osySvet.copy(P).multiply(W.transpose()); if (m.cizi?.bezKoule) this.osySvet.identity()
    this.osy.setFromMatrix4(this.osySvet)
    u.uOsy.value.copy(this.osy); u.uSl.value.copy(s).applyMatrix3(this.osy)
    const b = new T.Color(m.barva); u.uSvit.value.set(b.r, b.g, b.b).multiplyScalar(m.sila)
    if (m.vyrez) u.uVyrez.value.fromArray(m.vyrez)
    u.uZpl.value = m.cizi ? m.cizi.zpl : m.druh === 2 ? 1 / (1 - 0.0649) : m.druh === 3 ? 1 / (1 - 0.098) : 1
    if (m.druh === 2) this.mesicek()
    this.odraz(n, s, b)
  }
  /** Slunce se pohnulo, planeta zůstává natočená stejně. */
  nastavSlunce(s: T.Vector3) {
    if (!this.m) return
    this.m = { ...this.m, slunce: s.clone() }
    this.odraz(this.m.stred.clone().normalize().negate(), s.clone().normalize(), new T.Color(this.m.barva))
  }
  /** Kolik slunečního světla projde kolem okraje planety na bojiště (po barvách): u vzduchu zčervená, za planetou zhasne. */
  propousti(ven: T.Color): T.Color {
    if (!this.m) return ven.setRGB(1, 1, 1)
    if (this.m.cizi?.bezKoule) return this.m.cizi.bezKoule(this.q.copy(this.m.slunce).normalize(), ven)
    const s = this.q.copy(this.m.slunce).normalize(), k = this.v.copy(this.m.stred).normalize().multiplyScalar(-this.vzdal), b = k.dot(s)
    if (b > 0) return ven.setRGB(1, 1, 1)
    const d = Math.sqrt(Math.max(0, k.lengthSq() - b * b)), o = this.m.cizi ? this.m.cizi.lom : this.m.druh < 2 ? 1 : 0.35, S = T.MathUtils.smoothstep
    ven.setRGB(S(d, 0.998, 1.012 + 0.010 * o), S(d, 0.999, 1.013 + 0.018 * o), S(d, 1, 1.014 + 0.034 * o))
    const j = ven.r * 0.55 + ven.g * 0.45; ven.g += (j - ven.g) * 0.35; ven.b += (j - ven.b) * 0.25; return ven
  }
  /** Měsíc Jupiteru visí mezi kamerou a okrajem, jeho stín padá na osvětlené mraky. */
  private mesicek() {
    const u = this.uniformy, s = u.uSl.value as T.Vector3, e = this.v.set(0, 0, 0).copy(this.m.stred).normalize().negate().applyMatrix3(this.osy)
    // bod na povrchu mezi podhledem a sluncem, z něj k slunci kus cesty
    const p = e.clone().multiplyScalar(0.62).addScaledVector(s, 0.75).add(this.q.set(0, 0.16, 0)).normalize()
    u.uMesicek.value.set(p.x + s.x * 0.62, p.y + s.y * 0.62, p.z + s.z * 0.62, 0.0255)
  }
  /** Součet světla z viditelné části planety, jak dopadá na bojiště. */
  private odraz(n: T.Vector3, s: T.Vector3, b: T.Color) {
    const m = this.m, cap = 90 - m.uhel, v = this.v, q = this.q, smer = new T.Vector3(); let sila = 0
    const x = Math.abs(n.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0), t1 = x.cross(n).normalize(), t2 = n.clone().cross(t1)
    for (let i = 0; i < 24; i++) for (let j = 0; j < 48; j++) {
      const a = ((i + 0.5) / 24) * cap * RAD, f = (j / 48) * 2 * Math.PI, dA = Math.sin(a) * (cap * RAD / 24) * (2 * Math.PI / 48)
      v.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(t1, Math.sin(a) * Math.cos(f)).addScaledVector(t2, Math.sin(a) * Math.sin(f))
      const den = Math.max(0, v.dot(s) + 0.03); q.copy(v).addScaledVector(n, -this.vzdal); const d2 = q.lengthSq(); q.multiplyScalar(1 / Math.sqrt(d2))
      const e = (den * Math.max(0, -q.dot(v)) * dA) / d2 / Math.PI; sila += e; smer.addScaledVector(q, e)
    }
    this.odrazSmer.copy(smer.lengthSq() > 1e-9 ? smer.normalize() : n.clone().negate())
    this.odrazBarva.setRGB(b.r * m.albedo[0], b.g * m.albedo[1], b.b * m.albedo[2], T.LinearSRGBColorSpace).multiplyScalar(sila)
  }

  /** osa rotace (severní pól) v osách scény; u Saturnu kolmice k prstencům */
  osaRotace(v: T.Vector3): T.Vector3 { const e = this.osy.elements; return v.set(e[1], e[4], e[7]).normalize() }

  snimek(kam: T.PerspectiveCamera, cas: number) {
    if (!this.m) return
    const u = this.uniformy, k = this.v.copy(this.m.stred).normalize().multiplyScalar(-this.vzdal)
    u.uInvP.value.copy(kam.projectionMatrixInverse)
    k.addScaledVector(kam.position, PARALAXA)
    // pomalý let nad povrchem: planeta se pod námi sotva znatelně kolébá, oblaka navíc plují
    const o = this.m.cizi?.bezKoule ? 0 : 0.05 * Math.sin(cas * 0.0011), c = Math.cos(o), s = Math.sin(o), e = this.osy.elements, d = (u.uOsy.value as T.Matrix3).elements, sl = this.q.copy(this.m.slunce).normalize().applyMatrix3(this.osy)
    for (let i = 0; i < 3; i++) { const x = e[i * 3], z = e[i * 3 + 2]; d[i * 3] = x * c + z * s; d[i * 3 + 1] = e[i * 3 + 1]; d[i * 3 + 2] = -x * s + z * c }
    ;(u.uSl.value as T.Vector3).set(sl.x * c + sl.z * s, sl.y, -sl.x * s + sl.z * c)
    ;(u.uKam.value as T.Vector3).copy(k).applyMatrix3(u.uOsy.value as T.Matrix3)
    if (this.m.druh === 2) this.mesicek()
    if (this.m.cizi) { this.osyCiste.copy(u.uOsy.value as T.Matrix3); u.uTlum.value = this.tlum; if (this.odsun > 0 && !this.m.cizi.bezKoule) this.odsunout(kam) }
    u.uCas.value = cas; u.uPosun.value = 0.006 * Math.sin(cas * 0.0017)
  }
  /**
   * V plánování nesmí planeta zabrat víc než asi 45 % obrazu. Kde by její okraj přešel přes střed pohledu, pootočí se celá i s kresbou ke kraji
   * (nejraději dolů). Mění se jen paprsky, kterými se kreslí: světlo a stíny na lodích zůstávají, kde byly.
   */
  private odsunout(kam: T.PerspectiveCamera) {
    const f = this.v.set(0, 0, -1).applyQuaternion(kam.quaternion), c = this.m.stred.clone().normalize(), a = f.angleTo(c), mez = (this.m.uhel + ODSUN) * RAD, s = 3 * RAD
    const cil = mez + s * Math.log(1 + Math.exp(Math.min(40, (a - mez) / s))); if (cil - a < 1e-3) return
    const t = c.clone().addScaledVector(f, -f.dot(c)).addScaledVector(this.q.set(0, -1, 0).applyQuaternion(kam.quaternion), 0.6 * Math.exp(-((a / (22 * RAD)) ** 2)) + 1e-4).normalize()
    this.qb.setFromUnitVectors(c, f.multiplyScalar(Math.cos(cil)).addScaledVector(t, Math.sin(cil)).normalize()); this.qa.identity().slerp(this.qb, this.odsun).invert()
    ;(this.uniformy.uOsy.value as T.Matrix3).multiply(new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(this.qa)))
  }
  /** Krychle okolí (odrazy na lodích) má vidět planetu v plném jasu a na svém místě. */
  bezTlumu(kresli: () => void) {
    if (!this.m?.cizi) return kresli()
    const o = this.uniformy.uOsy.value as T.Matrix3, m = o.clone(); o.copy(this.osyCiste); this.uniformy.uTlum.value = 0; kresli(); o.copy(m); this.uniformy.uTlum.value = this.tlum
  }
  /** Velké výbuchy se odrazí na tom místě planety, které je z kamery za nimi. */
  vybuchy(kam: T.PerspectiveCamera, z: { p: T.Vector3; r: number; g: number; b: number; sila: number; dosah: number }[]) {
    const u = this.uniformy, ro = u.uKam.value as T.Vector3, M = u.uOsy.value as T.Matrix3, zpl = u.uZpl.value as number
    for (let i = 0; i < 3; i++) {
      const v = (u.uVyb.value as T.Vector4[])[i], b = (u.uVybB.value as T.Vector3[])[i], x = z[i]; v.w = 0
      if (!x || x.sila <= 0.01 || !this.m || this.m.cizi?.bezKoule) continue
      const rd = this.v.copy(x.p).sub(kam.position), dal = rd.length(); rd.divideScalar(dal).applyMatrix3(M)
      // stejná úloha jako ve shaderu: paprsek a (u obrů zploštělá) koule, u Saturnu ještě rovina prstenců
      const o = this.q.set(ro.x, ro.y * zpl, ro.z), r = new T.Vector3(rd.x, rd.y * zpl, rd.z).normalize(), B = o.dot(r), D = B * B - o.lengthSq() + 1
      let t = -1; if (B < 0 && D > 0) t = -B - Math.sqrt(D)
      if (t > 0) o.addScaledVector(r, t); else if (this.m.druh === 3 && ro.y * rd.y < 0) { t = -ro.y / rd.y; o.copy(ro).addScaledVector(rd, t) } else continue
      const R = T.MathUtils.clamp((x.dosah / dal) * t * 0.42, 0.012, 0.075); v.set(o.x, o.y, o.z, 1 / (R * R)); const s = Math.min(1.1, x.sila * 0.028) * Math.min(1, 900 / dal); b.set(x.r * s, x.g * s, x.b * s)
    }
  }
  /** 1 = slunce je vidět, 0 = za planetou. */
  slunceVidet(kam: T.Vector3): number {
    if (!this.m || this.m.cizi?.bezKoule) return 1
    const s = this.q.copy(this.m.slunce).normalize(), k = this.v.copy(this.m.stred).normalize().multiplyScalar(-this.vzdal).addScaledVector(kam, PARALAXA), b = k.dot(s)
    return b > 0 ? 1 : T.MathUtils.smoothstep(Math.sqrt(Math.max(0, k.lengthSq() - b * b)), 0.998, 1.012)
  }
  private uklidMapy() { this.uklidCizi?.(); this.uklidCizi = null; for (const t of this.mapy) t.dispose(); this.mapy = []; for (const t of this.vzduch) t.dispose(); this.vzduch = [] }
  znicit() { this.beh++; this.uklidMapy(); this.sum.dispose(); this.sit.geometry.dispose(); (this.sit.material as T.Material).dispose() }
}

/** směr z azimutu (0 = −z, 90 = +x) a výšky nad vodorovnou rovinou */
const smer = (az: number, vyska: number) => new T.Vector3(Math.sin(az * RAD) * Math.cos(vyska * RAD), Math.sin(vyska * RAD), -Math.cos(az * RAD) * Math.cos(vyska * RAD))
/** slunce u okraje planety: o `nad` stupňů nad obzorem, `bok` = kam po obzoru (0 nahoru, + doprava při pohledu na planetu) */
function uObzoru(c: T.Vector3, uhel: number, nad: number, bok: number): T.Vector3 {
  const n1 = new T.Vector3(0, 1, 0).addScaledVector(c, -c.y).normalize(), n2 = c.clone().cross(n1), a = (uhel + nad) * RAD
  return c.clone().multiplyScalar(Math.cos(a)).addScaledVector(n1, Math.sin(a) * Math.cos(bok * RAD)).addScaledVector(n2, Math.sin(a) * Math.sin(bok * RAD))
}
/** c = [azimut, výška] středu planety, s = [stupňů nad okrajem, kam po okraji] slunce */
export type Zadani = Omit<MistoPlanety, 'stred' | 'slunce'> & { c: [number, number]; s: [number, number] }
/** Směr slunce, když stojí `nad` stupňů nad okrajem planety; `bok` = kam po okraji (jinak podle místa). */
export const smerSlunceZ = (o: Zadani, nad: number, bok?: number) => uObzoru(smer(o.c[0], o.c[1]), o.uhel, nad, bok ?? o.s[1])
export const smerSlunce = (m: Misto, nad: number, bok?: number) => smerSlunceZ(ZADANI[m], nad, bok)
export const sestav = (o: Zadani): MistoPlanety => { const stred = smer(o.c[0], o.c[1]); return { ...o, stred, slunce: uObzoru(stred, o.uhel, o.s[0], o.s[1]) } }
export const ZADANI: Record<Misto, Zadani> = {
  zeme: { druh: 0, c: [68, -44], uhel: 54, s: [24, -40], sirka: 47, delka: 9, azSlunce: 78, sila: 10.8, barva: 0xfff4e6, albedo: [0.30, 0.34, 0.42], vyrez: [-25, 70, 80, 45] },
  mars: { druh: 1, c: [70, -46], uhel: 52, s: [30, -42], sirka: -12, delka: -86, azSlunce: 84, sila: 6.8, barva: 0xfff2e2, albedo: [0.34, 0.18, 0.09], vyrez: [-110, 13, 80, 45] },
  jupiter: { druh: 2, c: [61, -43], uhel: 48, s: [34, -38], sirka: -13, delka: -66, azSlunce: 88, sila: 5, barva: 0xfff0dc, albedo: [0.55, 0.46, 0.36] },
  saturn: { druh: 3, c: [38, -31], uhel: 23, s: [52, -58], sirka: 7, delka: 20, azSlunce: 112, sila: 4.4, barva: 0xfff0d8, albedo: [0.55, 0.45, 0.30] },
}
export const MISTA_PLANET = Object.fromEntries(Object.entries(ZADANI).map(([k, z]) => [k, sestav(z)])) as Record<Misto, MistoPlanety>
