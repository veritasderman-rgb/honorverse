/**
 * Všechny lodě bitvy: poloha každé lodi, přelety mezi formacemi, vraky a roztřídění do instancí podle velikosti na obrazovce.
 * Stav drží v plochých polích, za snímek nic nealokuje.
 */
import * as T from 'three'
import { DELKA_KOLA, TRIDY } from '../../jadro/data'
import type { Formace, StavBitvy, Strana, Svaz, Trida, Vec3, ZaznamKola } from '../../jadro/typy'
import { BARVA, type Sdilene } from '../sdilene'
import { mistaFormace, polomerFormace, sum } from './formace'
import type { Stiny } from '../svet/stiny'
import { Davka, materialLodi, materialStinu } from './material'
import { Modely, nahradniLod, najdiTrysky } from './modely'
import type { Cary } from '../boj/cary'

/** Jak moc loď natáčí příď do směru vlastního letu a jak rychle dohání své místo. */
const OBRATNOST: Record<Trida, [smer: number, dohon: number, houpani: number]> = {
  stihaci: [0.07, 3.4, 0.5], fregaty: [0.03, 2.6, 0.12], torpedovci: [0.03, 2.4, 0.1], krizniky: [0.014, 2.0, 0.05], bitevni: [0.008, 1.5, 0.022], transporty: [0.009, 1.6, 0.03],
}

export interface SvazScena {
  id: string; strana: Strana; trida: Trida; vlajkova: boolean
  start: number; n: number; delka: number; rozestup: number
  poloha: T.Vector3; celo: T.Vector3; rychlost: T.Vector3
  osaX: T.Vector3; osaY: T.Vector3; osaZ: T.Vector3
  formaceA: Formace; formaceB: Formace; prechod: number; polomer: number
  stav: 'boj' | 'utek' | 'pryc'; zivych: number
  /** 0 = není v prostoru, 1 = je; mezi tím skok dovnitř/ven */
  vid: number; vidCil: number
  /** nájezdy stíhačů: na koho a jak moc */
  najezdNa: SvazScena | null; najezd: number; najezdDo: number
  snimky: { t: Float32Array; p: Float32Array; c: Float32Array; k: Float32Array } | null
}

interface Vrak { svaz: SvazScena; lod: number; rez: number; p: T.Vector3; v: T.Vector3; q: T.Quaternion; osa: T.Vector3; tocivost: number; t0: number; meritko: number }

const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), koule = new T.Sphere()
const PRAH = [170, 44, 13]                  // px délky lodi pro LOD0, 1, 2; pod BOD jen světlo
const BOD = 3.2
/** dlaždic plechu na délku lodi */
const DLAZDIC: Record<Trida, number> = { stihaci: 2.2, fregaty: 2.6, torpedovci: 2.6, krizniky: 4, bitevni: 6, transporty: 5 }
/** velké lodě stojí těsněji, zvětšují se méně, aby se neprotnuly */
const ZVETSENI: Record<Trida, number> = { stihaci: 1, fregaty: 0.95, torpedovci: 0.95, krizniky: 0.8, bitevni: 0.45, transporty: 0.5 }
const STROP = [[2, 34, 260], [5, 90, 520], [16, 230, 1100]] as const   // podle kvality: nejvýš lodí v LOD0, 1, 2

export class Flotila {
  readonly skupina = new T.Group()
  svazy: SvazScena[] = []
  podle = new Map<string, SvazScena>()
  n = 0
  P = new Float32Array(0); V = new Float32Array(0); Q = new Float32Array(0)
  zivy = new Uint8Array(0); trup = new Float32Array(0); trupA = new Float32Array(0); trupB = new Float32Array(0)
  zar = new Float32Array(0); S = new Float32Array(0); lodLod = new Uint8Array(0)
  /** 1 = loď dostala smrtelnou ránu a dohořívá (velké lodě umírají déle) */
  umira = new Uint8Array(0)
  onPrilet: ((s: SvazScena) => void) | null = null
  /** přídavný tah motorů (v menu flotila letí) */
  tah = 0
  /** přidá další svítící čáry (majáky stanice) */
  navic: ((z: Cary) => void) | null = null
  svazLodi = new Uint16Array(0)
  vraky: Vrak[] = []
  private davky = new Map<string, Davka[]>()
  /** [zblízka s plechy, v dálce] */
  private mat!: Record<Strana, [T.ShaderMaterial, T.ShaderMaterial]>
  /** poslední zásah: místo v osách lodi a žár */
  Z = new Float32Array(0)
  /** ústí trysek a jejich těžiště [x, y, z, celkový poloměr] podle modelu */
  private trysky = new Map<string, { usti: number[][]; stred: number[] }>()
  private stinove = new Map<string, Davka>(); private matStin = materialStinu()
  private prah = [...PRAH]
  private frustum = new T.Frustum()
  private vzorek = new Uint32Array(4)
  /** zvětšení malých lodí v dálce, ať je formace čitelná */
  zvetseni = 1

  constructor(private sd: Sdilene, private modely: Modely, private sumTex: T.Texture, private plechy: Record<Strana, { value: T.Texture }>, private zare: Cary, private stiny: Stiny, kvalita: number) {
    this.nastavKvalitu(kvalita)
    this.skupina.matrixAutoUpdate = false
  }

  nastavKvalitu(kvalita: number) {
    const stary = this.mat, m = (s: Strana, detail: boolean) => materialLodi(this.sd, BARVA[s], this.sumTex, this.plechy[s], { detail, kvalita, jas: 0.6 })
    this.mat = { hrac: [m('hrac', true), m('hrac', false)], souper: [m('souper', true), m('souper', false)] }
    for (const [k, d] of this.davky) d.forEach((x, l) => { x.sit.material = this.mat[k.endsWith('hrac') ? 'hrac' : 'souper'][l < 2 ? 0 : 1] })
    if (stary) for (const p of Object.values(stary)) for (const x of p) x.dispose()
  }

  /** Nová bitva. */
  async zaloz(st: StavBitvy, postup?: (p: number) => void): Promise<void> {
    this.vycisti()
    for (const z of st.svazy) this.pridejSvaz(z)
    this.srovnej(st, true)
    await this.pripravModely(postup)
  }

  private pridejSvaz(z: Svaz): SvazScena {
    const d = TRIDY[z.trida], n0 = this.n, n = n0 + z.lode.length, k = this.svazy.length
    const s: SvazScena = {
      id: z.id, strana: z.strana, trida: z.trida, vlajkova: z.vlajkova, start: n0, n: z.lode.length, delka: d.delka, rozestup: d.rozestup,
      poloha: new T.Vector3(...z.poloha), celo: new T.Vector3(...z.celo), rychlost: new T.Vector3(),
      osaX: new T.Vector3(1, 0, 0), osaY: new T.Vector3(0, 1, 0), osaZ: new T.Vector3(0, 0, 1),
      formaceA: z.formace, formaceB: z.formace, prechod: 1, polomer: polomerFormace(z.formace, z.lode.length, d.rozestup),
      stav: z.stav, zivych: 0, vid: 0, vidCil: 0, najezdNa: null, najezd: 0, najezdDo: 0, snimky: null,
    }
    const f = (a: Float32Array, m: number) => { const b = new Float32Array(n * m); b.set(a); return b }
    this.P = f(this.P, 3); this.V = f(this.V, 3); this.Q = f(this.Q, 4); this.Z = f(this.Z, 4)
    this.trup = f(this.trup, 1); this.trupA = f(this.trupA, 1); this.trupB = f(this.trupB, 1); this.zar = f(this.zar, 1); this.S = f(this.S, 1)
    const u = (a: Uint8Array) => { const b = new Uint8Array(n); b.set(a); return b }
    this.zivy = u(this.zivy); this.umira = u(this.umira); this.lodLod = u(this.lodLod)
    const w = new Uint16Array(n); w.set(this.svazLodi); this.svazLodi = w
    for (let i = n0; i < n; i++) { this.S[i] = sum(i - n0, k * 13 + 5); this.svazLodi[i] = k; this.lodLod[i] = 3 }
    this.n = n; this.svazy.push(s); this.podle.set(s.id, s)
    this.osy(s, 1); this.usad(s)
    return s
  }

  /** Srovná stav lodí se stavem bitvy. skok = okamžitě na místo. */
  srovnej(st: StavBitvy, skok: boolean, cas = 0) {
    let novy = false
    for (const s of this.svazy) if (!st.svazy.some((z) => z.id === s.id)) { s.vidCil = 0; if (skok) s.vid = 0 }
    for (const z of st.svazy) {
      let s = this.podle.get(z.id)
      const cerstvy = !s || s.zivych === 0
      if (!s) { s = this.pridejSvaz(z); novy = true }
      s.snimky = null; s.stav = z.stav
      s.formaceA = s.formaceB = z.formace; s.prechod = 1; s.najezdDo = 0
      s.poloha.set(...z.poloha); s.rychlost.set(0, 0, 0)
      if (z.celo[0] || z.celo[1] || z.celo[2]) s.celo.set(...z.celo).normalize()
      const cil = z.prilet > st.kolo || z.stav === 'pryc' ? 0 : 1
      const prilet = cil === 1 && s.vidCil === 0 && !skok
      s.vidCil = cil
      if (skok) s.vid = cil
      let ziv = 0
      for (let i = 0; i < s.n; i++) {
        const j = s.start + i, h = z.lode[i] ?? 0
        if (h > 0) { this.zivy[j] = 1; this.umira[j] = 0; ziv++ } else if (this.zivy[j]) {
          if (this.umira[j]) { ziv++; continue }          // právě dohořívá, zanikne sama
          this.znic(s, i, cas, s.trida !== 'stihaci' && s.vid > 0, true)
        }
        this.trup[j] = this.trupA[j] = this.trupB[j] = h
      }
      s.zivych = ziv
      s.polomer = polomerFormace(z.formace, s.n, s.rozestup)
      if (skok || (cerstvy && s.vid === 0)) { this.osy(s, 1); this.usad(s) }
      if (prilet) this.onPrilet?.(s)
    }
    if (novy) void this.pripravModely()
    // vraky lodí, které ve stavu žijí (přehrání kola znovu), zmizí
    this.vraky = this.vraky.filter((w) => !this.zivy[w.svaz.start + w.lod])
  }

  /** Připraví kolo k přehrání. */
  nactiZaznam(z: ZaznamKola, cas: number) {
    this.srovnej(z.pred, this.vzdaleno(z.pred), cas)
    for (const s of this.svazy) {
      const po = z.po.svazy.find((x) => x.id === s.id), r = z.rozkazy.find((x) => x.svaz === s.id)
      s.formaceB = r?.formace ?? po?.formace ?? s.formaceA
      if (po && po.formace !== s.formaceB && po.stav === 'boj') s.formaceB = po.formace
      s.prechod = 0
      const m = z.snimky.length
      const sn = { t: new Float32Array(m), p: new Float32Array(m * 3), c: new Float32Array(m * 3), k: new Float32Array(m) }
      let posledni: Vec3 = [s.poloha.x, s.poloha.y, s.poloha.z], celo: Vec3 = [s.celo.x, s.celo.y, s.celo.z], prech = 0
      z.snimky.forEach((f, i) => {
        const a = f.svazy[s.id]
        if (a) { posledni = a.poloha; if (a.celo[0] || a.celo[1] || a.celo[2]) celo = a.celo; prech = a.prechod }
        sn.t[i] = f.t; sn.k[i] = prech
        for (let k = 0; k < 3; k++) { sn.p[i * 3 + k] = posledni[k]; sn.c[i * 3 + k] = celo[k] }
      })
      s.snimky = m ? sn : null
      if (po) for (let i = 0; i < s.n; i++) this.trupB[s.start + i] = po.lode[i] ?? 0
    }
  }
  private vzdaleno(st: StavBitvy) {
    return st.svazy.some((z) => { const s = this.podle.get(z.id); return !!s && (s.poloha.x - z.poloha[0]) ** 2 + (s.poloha.y - z.poloha[1]) ** 2 + (s.poloha.z - z.poloha[2]) ** 2 > 90 ** 2 })
  }

  /** Poloha svazu v čase t záznamu (Catmullův–Romův oblouk mezi snímky). */
  polohaV(s: SvazScena, t: number, cil: T.Vector3): T.Vector3 {
    const f = s.snimky
    if (!f || f.t.length < 2) return cil.copy(s.poloha)
    const m = f.t.length, krok = f.t[1] - f.t[0] || 0.5
    const x = Math.max(0, Math.min(m - 1.0001, t / krok)), i = x | 0, u = x - i
    const a = Math.max(0, i - 1) * 3, b = i * 3, c = Math.min(m - 1, i + 1) * 3, d = Math.min(m - 1, i + 2) * 3, p = f.p
    const h = (k: number) => 0.5 * (2 * p[b + k] + (p[c + k] - p[a + k]) * u + (2 * p[a + k] - 5 * p[b + k] + 4 * p[c + k] - p[d + k]) * u * u + (3 * p[b + k] - p[a + k] - 3 * p[c + k] + p[d + k]) * u * u * u)
    return cil.set(h(0), h(1), h(2))
  }

  /** Posun simulace o dt (čas scény). t = čas v záznamu, nebo null mimo přehrávání. */
  krok(dt: number, t: number | null, cas: number) {
    for (const s of this.svazy) {
      if (t !== null && s.snimky) {
        const f = s.snimky, m = f.t.length, krok = f.t[1] - f.t[0] || 0.5
        const x = Math.max(0, Math.min(m - 1.0001, t / krok)), i = x | 0, u = x - i, j = Math.min(m - 1, i + 1)
        v1.copy(s.poloha); this.polohaV(s, t, s.poloha)
        if (dt > 0) s.rychlost.copy(s.poloha).sub(v1).divideScalar(dt)
        s.prechod = f.k[i] + (f.k[j] - f.k[i]) * u
        s.celo.set(f.c[i * 3] * (1 - u) + f.c[j * 3] * u, f.c[i * 3 + 1] * (1 - u) + f.c[j * 3 + 1] * u, f.c[i * 3 + 2] * (1 - u) + f.c[j * 3 + 2] * u)
        if (s.celo.lengthSq() < 1e-4) s.celo.set(0, 0, s.strana === 'hrac' ? -1 : 1)
        s.celo.normalize()
      } else s.rychlost.multiplyScalar(Math.max(0, 1 - dt * 2))
      this.osy(s, 1 - Math.exp(-dt * 3))
      if (s.vid !== s.vidCil) s.vid = s.vidCil > s.vid ? Math.min(1, s.vid + dt / 0.8) : Math.max(0, s.vid - dt / 1.1)
      s.najezd += ((cas < s.najezdDo && s.najezdNa && s.najezdNa.zivych > 0 ? 1 : 0) - s.najezd) * (1 - Math.exp(-dt * 0.9))
      if (s.vid > 0) this.lode(s, dt, t, cas)
    }
    for (const w of this.vraky) {
      const k = 1 - Math.exp(-dt * 0.12)
      w.p.addScaledVector(w.v, dt); w.v.multiplyScalar(1 - k)
      if (w.tocivost > 0.02) { q1.setFromAxisAngle(w.osa, w.tocivost * dt); w.q.premultiply(q1).normalize(); w.tocivost *= 1 - k * 0.4 }
    }
  }

  private osy(s: SvazScena, k: number) {
    const z = v1.copy(s.celo).negate()
    s.osaZ.lerp(z, k); if (s.osaZ.lengthSq() < 0.01) s.osaZ.copy(z); s.osaZ.normalize()
    v2.set(0, 1, 0); if (Math.abs(s.osaZ.y) > 0.97) v2.set(0, 0, -Math.sign(s.osaZ.y))
    s.osaX.crossVectors(v2, s.osaZ).normalize(); s.osaY.crossVectors(s.osaZ, s.osaX)
  }

  /** Místo lodi i ve svazu bez houpání a dohánění. */
  misto(s: SvazScena, i: number, cil: T.Vector3): T.Vector3 {
    const A = mistaFormace(s.formaceA, s.n, s.rozestup), B = mistaFormace(s.formaceB, s.n, s.rozestup), r = this.S[s.start + i]
    let e = Math.max(0, Math.min(1, s.prechod * 1.3 - r * 0.3)); e = e * e * (3 - 2 * e)
    const k = i * 3, x = A[k] + (B[k] - A[k]) * e, y = A[k + 1] + (B[k + 1] - A[k + 1]) * e, z = A[k + 2] + (B[k + 2] - A[k + 2]) * e
    const o = s.stav === 'utek' ? 1.25 + r * 0.5 : 1
    return cil.set(
      s.poloha.x + (s.osaX.x * x + s.osaY.x * y + s.osaZ.x * z) * o,
      s.poloha.y + (s.osaX.y * x + s.osaY.y * y + s.osaZ.y * z) * o,
      s.poloha.z + (s.osaX.z * x + s.osaY.z * y + s.osaZ.z * z) * o)
  }

  private usad(s: SvazScena) {
    for (let i = 0; i < s.n; i++) {
      const j = s.start + i; this.misto(s, i, v1)
      this.P[j * 3] = v1.x; this.P[j * 3 + 1] = v1.y; this.P[j * 3 + 2] = v1.z
      this.V[j * 3] = this.V[j * 3 + 1] = this.V[j * 3 + 2] = 0
      this.natoc(s, j, s.celo.x, s.celo.y, s.celo.z, 0)
    }
  }

  private lode(s: SvazScena, dt: number, t: number | null, cas: number) {
    const [smer, dohon, houp] = OBRATNOST[s.trida], { P, V } = this
    const amp = s.delka * houp * 2.2, f = t === null ? 0 : Math.min(1, t / DELKA_KOLA)
    const cil = s.najezdNa
    let ziv = 0
    for (let i = 0; i < s.n; i++) {
      const j = s.start + i
      if (!this.zivy[j]) continue
      ziv++
      const j3 = j * 3, r = this.S[j]
      this.misto(s, i, v1)
      const a = cas * (0.35 + r * 0.4) + r * 40
      v1.x += Math.sin(a) * amp; v1.y += Math.sin(a * 1.31 + 2) * amp; v1.z += Math.cos(a * 0.83 + 1) * amp
      if (cil && s.najezd > 0.01) {
        // stíhači střídavě vylétají k cíli, prolétnou ho a vracejí se
        const faze = (cas * 0.17 + r * 3.7) % 1, w = s.najezd * Math.max(0, Math.sin(faze * Math.PI * 2 - 0.6)) * (0.55 + 0.45 * ((r * 7.3) % 1))
        const b = r * 77 + cas * 0.9, R = cil.polomer * (0.55 + 0.65 * ((r * 13.7) % 1)), y = Math.sin(r * 131 + cas * 0.5)
        v1.x += (cil.poloha.x + Math.cos(b) * R - v1.x) * w; v1.y += (cil.poloha.y + y * R * 0.7 - v1.y) * w; v1.z += (cil.poloha.z + Math.sin(b) * R - v1.z) * w
      }
      const k = 1 - Math.exp(-dt * dohon * (0.75 + r * 0.5))
      const dx = (v1.x - P[j3]) * k + s.rychlost.x * dt * (1 - k), dy = (v1.y - P[j3 + 1]) * k + s.rychlost.y * dt * (1 - k), dz = (v1.z - P[j3 + 2]) * k + s.rychlost.z * dt * (1 - k)
      P[j3] += dx; P[j3 + 1] += dy; P[j3 + 2] += dz
      let naklon = 0
      if (dt > 1e-4) {
        const h = 1 - Math.exp(-dt * 2.5), ox = V[j3], oz = V[j3 + 2]
        V[j3] += (dx / dt - ox) * h; V[j3 + 1] += (dy / dt - V[j3 + 1]) * h; V[j3 + 2] += (dz / dt - oz) * h
        naklon = Math.max(-0.7, Math.min(0.7, ((dx / dt - ox) * s.osaX.x + (dz / dt - oz) * s.osaX.z) * smer * -0.9))
      }
      const w = s.stav === 'utek' ? smer * 2 : smer
      this.natoc(s, j, s.celo.x + V[j3] * w, s.celo.y + V[j3 + 1] * w, s.celo.z + V[j3 + 2] * w, naklon + Math.sin(a * 0.7) * houp * 0.35)
      if (t !== null) this.trup[j] = Math.max(0.02, this.trupA[j] + (Math.max(0.05, this.trupB[j]) - this.trupA[j]) * f)
      if (this.Z[j * 4 + 3] > 0) this.Z[j * 4 + 3] = Math.max(0, this.Z[j * 4 + 3] * (1 - dt * 0.55) - dt * 0.06)   // zasažené místo chladne
      if (this.zar[j] > 0) this.zar[j] = Math.max(0, this.zar[j] - dt * (this.zar[j] > 1 ? 5 : 0.7))
    }
    s.zivych = ziv
  }

  /** Kvaternion ze směru přídě (−z) a náklonu. */
  private natoc(s: SvazScena, j: number, dx: number, dy: number, dz: number, naklon: number) {
    let l = Math.hypot(dx, dy, dz) || 1
    const zx = -dx / l, zy = -dy / l, zz = -dz / l
    const ux = s.osaY.x, uy = s.osaY.y, uz = s.osaY.z
    let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx
    l = Math.hypot(xx, xy, xz)
    if (l < 1e-3) { xx = s.osaX.x; xy = s.osaX.y; xz = s.osaX.z; l = 1 }
    xx /= l; xy /= l; xz /= l
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx
    let qx, qy, qz, qw
    const tr = xx + yy + zz
    if (tr > 0) { const q = 0.5 / Math.sqrt(tr + 1); qw = 0.25 / q; qx = (yz - zy) * q; qy = (zx - xz) * q; qz = (xy - yx) * q }
    else if (xx > yy && xx > zz) { const q = 2 * Math.sqrt(1 + xx - yy - zz); qw = (yz - zy) / q; qx = 0.25 * q; qy = (yx + xy) / q; qz = (zx + xz) / q }
    else if (yy > zz) { const q = 2 * Math.sqrt(1 + yy - xx - zz); qw = (zx - xz) / q; qx = (yx + xy) / q; qy = 0.25 * q; qz = (zy + yz) / q }
    else { const q = 2 * Math.sqrt(1 + zz - xx - yy); qw = (xy - yx) / q; qx = (zx + xz) / q; qy = (zy + yz) / q; qz = 0.25 * q }
    // náklon kolem podélné osy
    const c = Math.cos(naklon / 2), n = Math.sin(naklon / 2), k = j * 4, Q = this.Q
    Q[k] = qx * c + qy * n; Q[k + 1] = qy * c - qx * n; Q[k + 2] = qz * c + qw * n; Q[k + 3] = qw * c - qz * n
  }

  /** Náhodná živá loď svazu; když je dán směr, vybere z několika tu, která je tím směrem nejdál. -1 = žádná. */
  vyber(s: SvazScena, smer?: T.Vector3, pokusu = 3): number {
    let nej = -1, nejV = -Infinity
    for (let p = 0; p < pokusu; p++) {
      let i = (Math.random() * s.n) | 0, k = 0
      while (k < s.n && !this.zivy[s.start + i]) { i = (i + 1) % s.n; k++ }
      if (k >= s.n) return -1
      const j = s.start + i
      if (!smer) return j
      const v = (this.P[j * 3] - s.poloha.x) * smer.x + (this.P[j * 3 + 1] - s.poloha.y) * smer.y + (this.P[j * 3 + 2] - s.poloha.z) * smer.z
      if (v > nejV) { nejV = v; nej = j }
    }
    return nej
  }
  poloha(j: number, cil: T.Vector3) { return cil.set(this.P[j * 3], this.P[j * 3 + 1], this.P[j * 3 + 2]) }
  rychlostLodi(j: number, cil: T.Vector3) { return cil.set(this.V[j * 3], this.V[j * 3 + 1], this.V[j * 3 + 2]) }
  pridFwd(j: number, cil: T.Vector3) { const k = j * 4; q1.set(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3]); return cil.set(0, 0, -1).applyQuaternion(q1) }

  /** Zásah trupu v bodě světa: místo se rozžhaví. */
  zasahni(j: number, bod: T.Vector3, zar: number) {
    const s = this.svazy[this.svazLodi[j]], k = j * 4
    q1.set(-this.Q[k], -this.Q[k + 1], -this.Q[k + 2], this.Q[k + 3])
    v1.set(bod.x - this.P[j * 3], bod.y - this.P[j * 3 + 1], bod.z - this.P[j * 3 + 2]).applyQuaternion(q1).divideScalar(s.delka)
    this.Z[k] = v1.x; this.Z[k + 1] = v1.y; this.Z[k + 2] = v1.z; this.Z[k + 3] = Math.min(1.6, zar)
  }

  /** Loď končí: zmizí z formace, zůstane po ní vrak (u větších dvě půlky). */
  znic(s: SvazScena, i: number, cas: number, vrak: boolean, klid = false) {
    const j = s.start + i
    if (!this.zivy[j]) return
    this.umira[j] = 0; this.zivy[j] = 0; s.zivych = Math.max(0, s.zivych - 1)
    if (!vrak) return
    this.poloha(j, v1); this.pridFwd(j, v2)
    const k = j * 4
    for (const rez of [1, -1]) {
      const o = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      const v = new T.Vector3(this.V[j * 3], this.V[j * 3 + 1], this.V[j * 3 + 2]).multiplyScalar(0.5).addScaledVector(v2, rez * s.delka * 0.075).addScaledVector(o, s.delka * 0.06)
      const w: Vrak = { svaz: s, lod: i, rez, p: v1.clone(), v, q: new T.Quaternion(this.Q[k], this.Q[k + 1], this.Q[k + 2], this.Q[k + 3]), osa: o, tocivost: (0.12 + Math.random() * 0.25) * Math.min(3, 16 / s.delka), t0: cas, meritko: s.delka }
      if (klid) { w.p.addScaledVector(v, 6); w.v.multiplyScalar(0.2); w.t0 = -99; q1.setFromAxisAngle(o, Math.random() * 3); w.q.premultiply(q1) }
      this.vraky.push(w)
    }
    if (this.vraky.length > 900) this.vraky.splice(0, this.vraky.length - 900)
  }

  /** Roztřídí lodě do instancí podle velikosti na obrazovce. */
  vykresli(kam: T.PerspectiveCamera, vyska: number, cas: number, kvalita: 0 | 1 | 2) {
    m4.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(m4)
    const naPx = vyska / (2 * Math.tan((kam.fov * Math.PI) / 360)), kx = kam.position.x, ky = kam.position.y, kz = kam.position.z
    const strop = STROP[kvalita], { P, Q, V } = this
    for (const d of this.davky.values()) for (const l of d) l.zacni()
    this.zare.zacni()
    this.vzorek.fill(0)
    for (const s of this.svazy) {
      if (s.vid <= 0.001) continue
      const zvM = 1 + (this.zvetseni - 1) * ZVETSENI[s.trida]
      const davky = this.davky.get(s.trida + s.strana), trysky = this.trysky.get(s.trida + s.strana), hrac = s.strana === 'hrac'
      const cr = hrac ? 0.42 : 1.0, cg = hrac ? 0.78 : 0.42, cb = hrac ? 1.0 : 0.2
      // protažení při skoku do prostoru a z něj
      const e = s.vid, prot = e < 1 ? 1 + (1 - e) * (1 - e) * 14 : 1, zm = e < 1 ? Math.min(1, e * 3) : 1
      for (let i = 0; i < s.n; i++) {
        const j = s.start + i
        if (!this.zivy[j]) continue
        const j3 = j * 3, x = P[j3], y = P[j3 + 1], z = P[j3 + 2]
        koule.center.set(x, y, z); koule.radius = s.delka * 0.9 * prot
        if (!this.frustum.intersectsSphere(koule)) continue
        const vz = Math.hypot(x - kx, y - ky, z - kz)
        const zv = 1 + (zvM - 1) * Math.min(1, Math.max(0, (vz - 220) / 1080))
        const px = (s.delka * zv / Math.max(1, vz)) * naPx, k4 = j * 4
        const qx = Q[k4], qy = Q[k4 + 1], qz = Q[k4 + 2], qw = Q[k4 + 3], M = s.delka * zv * zm
        // příď = −z otočené kvaternionem
        const fx = -2 * (qx * qz + qw * qy), fy = -2 * (qy * qz - qw * qx), fz = -(1 - 2 * (qx * qx + qy * qy))
        const tah = Math.min(1.6, 0.35 + this.tah + Math.hypot(V[j3], V[j3 + 1], V[j3 + 2]) * 0.022) + (1 - e) * 3
        const o = M * 0.47 * prot, dl = M * (0.12 + 0.34 * tah), sirka = M * (s.trida === 'bitevni' ? 0.085 : s.trida === 'krizniky' ? 0.085 : 0.11)
        if (px < BOD) { // jen světlo
          this.zare.pridej(x + fx * M * 0.3, y + fy * M * 0.3, z + fz * M * 0.3, x - fx * M * 0.5, y - fy * M * 0.5, z - fz * M * 0.5, M * 0.12, cr, cg, cb, 0.9 * zm)
          continue
        }
        if (trysky) {
          // zblízka kužel z každé trysky, v dálce jeden společný
          const u = px > 60 ? trysky.usti : null, n = u ? u.length : 1
          for (let k = 0; k < n; k++) {
            const t = u ? u[k] : trysky.stred
            q1.set(qx, qy, qz, qw); v1.set(t[0] * M, t[1] * M, t[2] * M * prot).applyQuaternion(q1)
            const ax = x + v1.x, ay = y + v1.y, az = z + v1.z, w = t[3] * M * (u ? 0.95 : 1.1), d = u ? Math.min(dl, w * (3.5 + 5.5 * tah)) + (prot - 1) * M * 0.2 : dl
            this.zare.pridej(ax, ay, az, ax - fx * d, ay - fy * d, az - fz * d, w, cr, cg, cb, (0.35 + 0.4 * tah) * zm * (u ? 0.8 : 1), this.S[j] + k * 0.13)
          }
        } else this.zare.pridej(x - fx * o, y - fy * o, z - fz * o, x - fx * (o + dl), y - fy * (o + dl), z - fz * (o + dl), sirka, cr, cg, cb, (0.35 + 0.4 * tah) * zm, this.S[j])
        if (!davky) continue
        // hystereze: do podrobnějšího stupně až s rezervou
        const l0 = this.lodLod[j]
        let l = px > this.prah[0] * (l0 <= 0 ? 0.88 : 1) ? 0 : px > this.prah[1] * (l0 <= 1 ? 0.88 : 1) ? 1 : px > this.prah[2] * (l0 <= 2 ? 0.88 : 1) ? 2 : 3
        this.vzorek[l]++
        if (l === 0 && this.vzorek[0] > strop[0]) l = 1
        this.lodLod[j] = l
        const d = davky[l], a = d.misto(), D = d.data
        D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = M
        D[a + 4] = qx; D[a + 5] = qy; D[a + 6] = qz; D[a + 7] = qw
        D[a + 8] = 1 - this.trup[j]; D[a + 9] = this.zar[j]; D[a + 10] = 0; D[a + 11] = this.S[j]
        D[a + 12] = prot; D[a + 13] = tah; D[a + 14] = DLAZDIC[s.trida]; D[a + 15] = 1
        D[a + 16] = this.Z[k4]; D[a + 17] = this.Z[k4 + 1]; D[a + 18] = this.Z[k4 + 2]; D[a + 19] = this.Z[k4 + 3]
      }
    }
    for (const w of this.vraky) {
      koule.center.copy(w.p); koule.radius = w.meritko
      if (!this.frustum.intersectsSphere(koule)) continue
      const px = (w.meritko / Math.max(1, w.p.distanceTo(kam.position))) * naPx
      if (px < 4) continue
      const davky = this.davky.get(w.svaz.trida + w.svaz.strana)
      if (!davky) continue
      const l = px > this.prah[0] * 1.6 ? 0 : px > this.prah[1] ? 1 : px > this.prah[2] ? 2 : 3
      this.vzorek[l]++
      const d = davky[l], a = d.misto(), D = d.data, st = cas - w.t0
      D[a] = w.p.x; D[a + 1] = w.p.y; D[a + 2] = w.p.z; D[a + 3] = w.meritko
      D[a + 4] = w.q.x; D[a + 5] = w.q.y; D[a + 6] = w.q.z; D[a + 7] = w.q.w
      D[a + 8] = 1; D[a + 9] = 0.05 + 0.95 * Math.exp(-st * 0.35); D[a + 10] = w.rez; D[a + 11] = this.S[w.svaz.start + w.lod]
      D[a + 12] = 1; D[a + 13] = 0; D[a + 14] = DLAZDIC[w.svaz.trida]; D[a + 15] = 0.12; D[a + 16] = D[a + 17] = D[a + 18] = D[a + 19] = 0
    }
    if (this.stiny.zapnuto) this.vrhni()
    // prahy se samy posouvají, aby počet podrobných lodí nepřerostl strop
    for (let l = 0; l < 3; l++) {
      if (this.vzorek[l] > strop[l]) this.prah[l] = Math.min(PRAH[l] * 6, this.prah[l] * 1.06)
      else if (this.vzorek[l] < strop[l] * 0.8 && this.prah[l] > PRAH[l]) this.prah[l] = Math.max(PRAH[l], this.prah[l] * 0.97)
    }
    for (const d of this.davky.values()) for (const l of d) l.hotovo()
    this.navic?.(this.zare)
    this.zare.hotovo()
  }

  /** Lodě a vraky v dosahu stínové mapy (i mimo záběr, stíní dovnitř). */
  private vrhni() {
    for (const d of this.stinove.values()) d.zacni()
    const { P, Q } = this
    for (const s of this.svazy) {
      const d = this.stinove.get(s.trida + s.strana)
      if (!d || s.vid < 1) continue
      for (let j = s.start; j < s.start + s.n; j++) {
        if (!this.zivy[j] || !this.stiny.uvnitr(P[j * 3], P[j * 3 + 1], P[j * 3 + 2], s.delka)) continue
        const a = d.misto(), D = d.data
        D[a] = P[j * 3]; D[a + 1] = P[j * 3 + 1]; D[a + 2] = P[j * 3 + 2]; D[a + 3] = s.delka
        D[a + 4] = Q[j * 4]; D[a + 5] = Q[j * 4 + 1]; D[a + 6] = Q[j * 4 + 2]; D[a + 7] = Q[j * 4 + 3]; D[a + 10] = 0; D[a + 12] = 1
      }
    }
    for (const w of this.vraky) {
      const d = this.stinove.get(w.svaz.trida + w.svaz.strana)
      if (!d || !this.stiny.uvnitr(w.p.x, w.p.y, w.p.z, w.meritko)) continue
      const a = d.misto(), D = d.data
      D[a] = w.p.x; D[a + 1] = w.p.y; D[a + 2] = w.p.z; D[a + 3] = w.meritko; D[a + 4] = w.q.x; D[a + 5] = w.q.y; D[a + 6] = w.q.z; D[a + 7] = w.q.w; D[a + 10] = w.rez; D[a + 11] = this.S[w.svaz.start + w.lod]; D[a + 12] = 1
    }
    for (const d of this.stinove.values()) d.hotovo()
  }

  /** Nejmenší vzdálenost bodu od živé lodi v násobcích její délky; do `ven` dá směr od ní. */
  nejblizsi(b: T.Vector3, ven: T.Vector3): number {
    let m = Infinity
    for (const s of this.svazy) {
      if (s.vid <= 0 || b.distanceToSquared(s.poloha) > (s.polomer * 2 + 260) ** 2) continue
      for (let j = s.start; j < s.start + s.n; j++) {
        if (!this.zivy[j]) continue
        const x = b.x - this.P[j * 3], y = b.y - this.P[j * 3 + 1], z = b.z - this.P[j * 3 + 2], d = Math.sqrt(x * x + y * y + z * z) / s.delka
        if (d < m) { m = d; ven.set(x, y, z) }
      }
    }
    return m
  }

  private async pripravModely(postup?: (p: number) => void) {
    const dvojice = new Map<string, SvazScena>()
    for (const s of this.svazy) dvojice.set(s.trida + s.strana, s)
    let hotovo = 0
    const celkem = dvojice.size * 3
    await Promise.all([...dvojice].map(async ([klic, s]) => {
      let d = this.davky.get(klic)
      const jmeno = TRIDY[s.trida].model[s.strana]
      if (!d) {
        const g = nahradniLod(s.trida)
        d = [0, 1, 2, 3].map((l) => new Davka(g, this.mat[s.strana][l < 2 ? 0 : 1]))
        const st = new Davka(g, this.matStin); this.stiny.scena.add(st.sit); this.stinove.set(klic, st)
        for (const x of d) { x.sit.renderOrder = 0; this.skupina.add(x.sit) }
        this.davky.set(klic, d)
      }
      const nacti = async (l: number) => {
        const g = await this.modely.lod(jmeno, l)
        if (g) { d![l].zaklad(g); if (l === 1 && !d![0].sit.userData.vlastni) d![0].zaklad(g) }
        if (g && l === (s.trida === 'bitevni' || s.trida === 'krizniky' ? 2 : 3)) this.stinove.get(klic)!.zaklad(g)
        if (l === 1 && g) {
          const u = najdiTrysky(g)
          if (u.length) {
            const w = u.reduce((a, t) => a + t[3] * t[3], 0), st = [0, 1, 2].map((k) => u.reduce((a, t) => a + t[k] * t[3] * t[3], 0) / w)
            this.trysky.set(klic, { usti: u, stred: [...st, Math.min(0.11, Math.sqrt(w))] })
          }
        }
        if (l === 0 && g) d![0].sit.userData.vlastni = true
      }
      await Promise.all([3, 2, 1].map((l) => nacti(l).then(() => postup?.(++hotovo / celkem))))
      void nacti(0)   // nejpodrobnější model dojede na pozadí
    }))
  }

  vycisti() {
    this.svazy = []; this.podle.clear(); this.vraky = []; this.n = 0
    this.P = this.V = this.Z = this.Q = this.trup = this.trupA = this.trupB = this.zar = this.S = new Float32Array(0)
    this.zivy = this.umira = this.lodLod = new Uint8Array(0); this.svazLodi = new Uint16Array(0)
  }
  znicit() { this.vycisti(); for (const d of this.davky.values()) for (const l of d) l.znicit(); this.davky.clear(); for (const d of this.stinove.values()) d.znicit(); for (const p of Object.values(this.mat)) for (const x of p) x.dispose(); this.matStin.dispose() }
}
