/** Plánování ve 3D: hladiny, svazy, rozkazy jedním tahem, linie palby, záměry soupeře a kamera. */
import * as T from 'three'
import { BOJISTE, DELKA_KOLA, FORMACE, JMENA_HLADIN, JMENA_SMERU, KRYT, SKLON_CELA, TRIDY, VYSKA_HLADINY } from '../../jadro/data'
import { dosahLetu, letiPruletem, orizniKam, polomerSvazu, urciSmer } from '../../jadro/geometrie'
import type { Formace, Hladina, Rozkaz, Sekce, Smer, Svaz, Vec3 } from '../../jadro/typy'
import { mistaFormace, polomerFormace } from '../lode/formace'
import type { Jeviste, PlanVrstva, PlanZobrazeni, UdalostSceny } from '../smlouva'
import { cisty, IK_FORMACE, IK_TRIDY, svg, znakKousku } from './ikony'
import { Rizeni, UZKY } from './kamera'
import { Cary, CERVENA, LED, MODRA, Plochy, Roviny, SEDA, Zatemneni, ZELENA, ZLATA, type Barva } from './kresba'
import { Stitky, type Stitek } from './stitky'
import { pripojVstup } from './vstup'

type Kam = NonNullable<Rozkaz['kam']>
/** Od tohoto násobku poškození je strana formace slabá. */
const SLABA = 1.4
const SMERY: Smer[] = ['shora', 'zdola', 'bok', 'zad']
const krat = (n: number) => '×' + n.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Osy svazu z čela: f vpřed, r vpravo, u nahoru. */
class Osy {
  f = new T.Vector3(); r = new T.Vector3(); u = new T.Vector3()
  z(c: Vec3 | T.Vector3): this {
    if (c instanceof T.Vector3) this.f.copy(c); else this.f.set(c[0], c[1], c[2])
    if (this.f.lengthSq() < 1e-6) this.f.set(0, 0, -1)
    this.f.normalize()
    this.r.set(-this.f.z, 0, this.f.x)
    if (this.r.lengthSq() < 1e-6) this.r.set(1, 0, 0)
    this.r.normalize(); this.u.crossVectors(this.r, this.f)
    return this
  }
}

export function vytvorPlan(j: Jeviste): PlanVrstva {
  const { kamera, platno } = j
  const skupina = new T.Group(); skupina.name = 'plan'; skupina.visible = false
  const cary = new Cary(), plochy = new Plochy(), roviny = new Roviny(BOJISTE, VYSKA_HLADINY), tma = new Zatemneni()
  skupina.add(tma.sit, roviny.skupina, plochy.sit, cary.skupina); j.scena.add(skupina)
  const stitky = new Stitky(platno.parentElement ?? document.body); stitky.ukaz(false)
  const rizeni = new Rizeni(kamera)
  const posluchaci = new Set<(u: UdalostSceny) => void>()
  const vysli = (u: UdalostSceny) => { for (const f of [...posluchaci]) f(u) }

  let plan: PlanZobrazeni | null = null
  let zapnuto = false, rucne = false      // ručně = ovladani() už někdo zavolal
  let spinavy = true, uzVidel = false, seed: number | null = null
  let cekaPohled: 'prehled' | 'zboku' | 'shora' | null = null
  let najety: string | null = null        // pod myší
  let zkoumany: string | null = null      // nepřítel, na kterého hráč ťukl
  let sekceNajeta: string | null = null, sekceZkoumana: string | null = null   // totéž pro sekce stanice
  type Tah = { svaz: string; druh: 'rovina' | 'tahlo'; kam: Kam | null; puvodne: Kam | null; x: number; y: number; zmena: boolean }
  let tah: Tah | null = null
  let podPrstem: { svaz: string; druh: Tah['druh'] } | null = null
  /** Vyslaný rozkaz, než se vrátí v ukazat(); bez něj by duch na snímek skočil zpět. */
  const docasne = new Map<string, Kam | null>()
  let cekaEmise = false, emise = 0, emiseTrva = 0
  const kresleno = new Map<string, { x: number; y: number; z: number; r: number }>()

  const zBoku = () => Math.abs(rizeni.je.sklon) < 0.2

  // ---------- velikost a volná plocha ----------
  let uzka = false // telefon: štítky bez jmen, menší hroty
  const zmer = () => {
    const w = platno.clientWidth || 1, h = platno.clientHeight || 1
    if (w === rizeni.sirka && h === rizeni.vyska) return
    rizeni.sirka = w; rizeni.vyska = h
    const nizka = h < 500
    uzka = w < 700 || nizka
    rizeni.okraje = { nahore: nizka ? 44 : 50, dole: nizka ? Math.min(166, h * 0.5) : w < 700 ? 244 : 194, bok: uzka ? 10 : 24 }
    cary.rozliseni.value.set(w, h); cary.hroty = uzka ? 0.76 : 1
    spinavy = true
  }
  const hlidac = new ResizeObserver(zmer); hlidac.observe(platno); zmer()

  // ---------- čtení stavu ----------
  const svaz = (id: string | null): Svaz | null => (id && plan?.stav.svazy.find((s) => s.id === id)) || null
  const naScene = (s: Svaz) => s.stav !== 'pryc' && s.prilet <= plan!.stav.kolo
  const velim = (s: Svaz | null): s is Svaz => !!s && s.strana === 'hrac' && s.stav === 'boj' && naScene(s)
  /** Koho svaz kryje. Kryjící svaz letí s ním a vlastní cíl letu nemá, dokud ho hráč nezačne táhnout. */
  const koho = (s: Svaz): Svaz | null => {
    const r = rozkaz(s.id), q = r?.postoj === 'kryt' && tah?.svaz !== s.id ? svaz(r.kryje) : null
    return q && q !== s && naScene(q) ? q : null
  }
  const vybrany = () => { const s = svaz(plan?.vybrany ?? null); return velim(s) ? s : null }
  const zivych = (s: Svaz) => { let n = 0; for (const l of s.lode) if (l > 0) n++; return n }
  const bod = (v: Vec3) => new T.Vector3(v[0], v[1], v[2])
  function kde(s: Svaz): { p: T.Vector3; r: number } {
    const v = j.svazVeScene(s.id)
    if (v?.viditelny) return { p: v.poloha, r: v.polomer }
    return { p: bod(s.poloha), r: polomerFormace(s.formace, s.lode.length, TRIDY[s.trida].rozestup) }
  }
  const rozkaz = (id: string): Rozkaz | null => plan?.rozkazy[id] ?? null
  /** Cíl letu včetně rozdělaného tažení; null = zůstává. */
  const kamLeti = (s: Svaz): Kam | null => {
    if (tah?.svaz === s.id && tah.zmena) return tah.kam
    if (docasne.has(s.id)) return docasne.get(s.id)!
    return rozkaz(s.id)?.kam ?? null
  }
  const vBode = (s: Svaz): Kam => ({ x: s.poloha[0], z: s.poloha[2], hladina: s.hladina })
  function orez(s: Svaz, k: Kam): Kam | null {
    const r = rozkaz(s.id), f = r?.formace ?? s.formace, z = r?.zasah ?? null
    if (k.hladina !== s.hladina && dosahLetu(s, f, z, k.hladina, prulet(s)) <= 0) k = { ...k, hladina: s.hladina }
    const o = orizniKam(s, k, f, z, prulet(s))
    return o.hladina === s.hladina && Math.hypot(o.x - s.poloha[0], o.z - s.poloha[2]) < 14 ? null : o
  }
  /** Svaz letí mistrovským průletem (dvojnásobný let). */
  const prulet = (s: Svaz) => { const r = rozkaz(s.id); return !!r && letiPruletem(s, r) }
  const bodKam = (k: Kam) => new T.Vector3(k.x, k.hladina * VYSKA_HLADINY, k.z)
  /** Kde je cíl palby: svaz nebo sekce stanice. */
  function cilPalby(id: string | null | undefined): { p: T.Vector3; svaz: Svaz | null } | null {
    if (!id || !plan) return null
    const s = svaz(id)
    if (s) return naScene(s) ? { p: kde(s).p.clone(), svaz: s } : null
    const k = plan.stav.stanice.sekce.find((x) => x.id === id)
    return k ? { p: mistoSekce(k).p, svaz: null } : null
  }
  const mistoSekce = (k: Sekce) => { const v = j.sekceVeScene?.(k.id); return v ? { p: v.poloha, h: v.pul } : { p: bod(k.poloha), h: new T.Vector3(16, 16, 16) } }
  /** Sekce, na které se dá střílet: živé a ne naše. */
  const ciloveSekce = () => { const st = plan?.stav.stanice; return !st || st.rezim === 'zadna' || st.drzi === 'hrac' ? [] : st.sekce.filter((k) => k.trup > 0) }
  /** Sekce, o které jde v zadání mise. */
  const sekceMise = () => new Set((plan?.stav.mise?.cile ?? []).flatMap((c) => (c.stav === 'bezi' && c.cil.druh === 'sekce' ? c.cil.sekce : [])))
  function nejblizsi(s: Svaz, p: T.Vector3): { s: Svaz; d: number } | null {
    let n: Svaz | null = null, nd = Infinity
    for (const q of plan!.stav.svazy) if (q.strana !== s.strana && q.stav === 'boj' && naScene(q)) { const d = p.distanceTo(bod(q.poloha)); if (d < nd) { nd = d; n = q } }
    return n && { s: n, d: nd }
  }
  /** Kde svaz skončí: cíl letu, při krytí místo mezi krytým a jeho nejbližším nepřítelem, jinak kde je. */
  function konecLetu(s: Svaz): { p: T.Vector3; leti: boolean } {
    const q = koho(s)
    if (q) {
      const k = koho(q) ? null : kamLeti(q), c = k ? bodKam(k) : kde(q).p.clone(), n = nejblizsi(q, c)
      const d = n ? bod(n.s.poloha).sub(c).setY(0) : new T.Vector3(q.celo[0], 0, q.celo[2])
      return { p: c.addScaledVector(d.normalize(), Math.min(KRYT.dosah * 0.8, (polomerSvazu(q.trida, q.lode.length) + polomerSvazu(s.trida, s.lode.length)) * 0.85)), leti: true }
    }
    const k = kamLeti(s)
    return { p: k ? bodKam(k) : kde(s).p.clone(), leti: !!k }
  }
  /** Čelo po doletu stejně jako v jádru: na cíl, jinak na blízkého nepřítele, jinak ve směru letu; otáčí se jen tak rychle, jak umí. */
  function celoPo(s: Svaz, z: T.Vector3, cil: T.Vector3 | null, leti: boolean): T.Vector3 {
    const d = new T.Vector3(), a = bod(s.poloha)
    if (!cil) { const n = nejblizsi(s, z); if (n && (!leti || n.d < TRIDY[s.trida].dosah * 1.2)) cil = bod(n.s.poloha) }
    if (cil) d.subVectors(cil, z); else if (leti) d.subVectors(z, a); else return bod(s.celo)
    const vod = Math.hypot(d.x, d.z)
    if (vod < 1) return bod(s.celo)
    const u0 = Math.atan2(s.celo[0], s.celo[2]), max = (TRIDY[s.trida].otaceni * Math.PI / 180) * DELKA_KOLA
    let o = Math.atan2(d.x, d.z) - u0
    if (o > Math.PI) o -= 2 * Math.PI; else if (o < -Math.PI) o += 2 * Math.PI
    const u = u0 + T.MathUtils.clamp(o, -max, max), sk = Math.atan2(d.y, vod) * SKLON_CELA
    return d.set(Math.sin(u) * Math.cos(sk), Math.sin(sk), Math.cos(u) * Math.cos(sk))
  }

  // ---------- stavba kresby ----------
  const osy = new Osy(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3()
  const seznam: Stitek[] = []
  const popis = (klic: string, html: string, trida: string, p: T.Vector3, dulezitost: number, polomer = 0, drobny = false, prvni = 0) =>
    seznam.push({ klic, html, trida, bod: p.clone(), polomer, dulezitost, drobny, prvni })

  /** Duch formace: každá loď jako čárka mířící vpřed. */
  function duch(s: Svaz, f: Formace, p: T.Vector3, celo: T.Vector3, c: Barva, alfa: number, strop: number) {
    const d = TRIDY[s.trida], m = mistaFormace(f, s.lode.length, d.rozestup), krok = Math.max(1, Math.ceil(s.lode.length / strop))
    // lodě ve scéně s dálkou rostou, duch roste stejně
    const pul = d.delka * 0.5 * (1 + (ZVETSENI - 1) * T.MathUtils.clamp((kamera.position.distanceTo(p) - 350) / 900, 0, 1))
    osy.z(celo)
    const { r, u, f: v } = osy
    for (let i = 0; i < s.lode.length; i += krok) {
      if (s.lode[i] <= 0) continue
      const a = m[i * 3], b = m[i * 3 + 1], e = -m[i * 3 + 2]
      const x = p.x + r.x * a + u.x * b + v.x * e, y = p.y + r.y * a + u.y * b + v.y * e, z = p.z + r.z * a + u.z * b + v.z * e
      cary.usek(x - v.x * pul, y - v.y * pul, z - v.z * pul, x + v.x * pul, y + v.y * pul, z + v.z * pul, c, alfa * 0.25, 1.2, alfa, 2.6)
    }
  }
  /** Oblouk letu. */
  function draha(a: T.Vector3, z: T.Vector3, c: Barva, alfa: number, sirka: number, dilku: number, perioda: number, hrot: number) {
    const dl = a.distanceTo(z)
    if (dl < 4) return
    const dy = z.y - a.y, vzduti = dl * (dy < -5 ? -0.09 : 0.09)
    let s = 0
    A.copy(a)
    for (let i = 1; i <= dilku; i++) {
      const t = i / dilku
      B.set(a.x + (z.x - a.x) * t, a.y + dy * t + vzduti * Math.sin(Math.PI * t), a.z + (z.z - a.z) * t)
      if (i === dilku) {
        cary.usek(A.x, A.y, A.z, B.x, B.y, B.z, c, alfa, sirka, alfa * 0.4, sirka * 0.6, perioda, s)
        if (hrot) cary.hrot(A, B, c, Math.min(1, alfa * 1.15), hrot)
      } else cary.usek(A.x, A.y, A.z, B.x, B.y, B.z, c, alfa * (0.35 + 0.65 * t), sirka, alfa * (0.35 + 0.65 * (t + 1 / dilku)), sirka, perioda, s)
      s += A.distanceTo(B); A.copy(B)
    }
  }
  function polorozmery(s: Svaz, f: Formace) {
    const m = mistaFormace(f, s.lode.length, TRIDY[s.trida].rozestup), v = new T.Vector3()
    for (let i = 0; i < m.length; i += 3) { v.x = Math.max(v.x, Math.abs(m[i])); v.y = Math.max(v.y, Math.abs(m[i + 1])); v.z = Math.max(v.z, Math.abs(m[i + 2])) }
    const o = TRIDY[s.trida].rozestup * 0.6 + 4
    return v.addScalar(o).max(MIN_POLO)
  }
  /** Slabé strany: barevná plocha a šipky „sem udeř“. */
  function slabeStrany(s: Svaz, p: T.Vector3, celo: Vec3 | T.Vector3, f: Formace, c: Barva, klic: string, trida: string, jen: Smer | null, sPopisem: boolean) {
    const h = polorozmery(s, f), o = new Osy().z(celo), dostava = FORMACE[f].dostava, delka = Math.max(46, Math.min(110, h.x * 0.7))
    let nejaka = false
    for (const smer of SMERY) {
      const n = dostava[smer]
      if (jen ? smer !== jen : n < SLABA) continue
      nejaka = true
      const kam: [T.Vector3, number, T.Vector3, T.Vector3][] = smer === 'shora' ? [[o.u, h.y, o.r.clone().multiplyScalar(h.x), o.f.clone().multiplyScalar(h.z)]]
        : smer === 'zdola' ? [[o.u.clone().negate(), h.y, o.r.clone().multiplyScalar(h.x), o.f.clone().multiplyScalar(h.z)]]
          : smer === 'zad' ? [[o.f.clone().negate(), h.z, o.r.clone().multiplyScalar(h.x), o.u.clone().multiplyScalar(h.y)]]
            : [[o.r, h.x, o.f.clone().multiplyScalar(h.z), o.u.clone().multiplyScalar(h.y)], [o.r.clone().negate(), h.x, o.f.clone().multiplyScalar(h.z), o.u.clone().multiplyScalar(h.y)]]
      const sila = Math.min(1, (n - 1) * 0.9 + 0.1)
      for (const [d, dal, u, v] of kam) {
        C.copy(p).addScaledVector(d, dal)
        plochy.ctverec(C, u, v, c, 0.12 + 0.2 * sila)
        obrys(C, u, v, c, 0.75)
        A.copy(C).addScaledVector(d, delka + 6); B.copy(C).addScaledVector(d, 6)
        cary.usek(A.x, A.y, A.z, B.x, B.y, B.z, c, 0, 2 + 2 * sila, 0.9, 2 + 2 * sila); cary.hrot(A, B, c, 1, 13)
        if (sPopisem && d !== kam[1]?.[0]) popis(`${klic}-${smer}`, `${JMENA_SMERU[smer]} ${krat(n)}`, 'vp-c ' + trida, A, 30, 0, true)
      }
    }
    return nejaka
  }
  function obrys(s: T.Vector3, u: T.Vector3, v: T.Vector3, c: Barva, alfa: number) {
    let px = s.x - u.x - v.x, py = s.y - u.y - v.y, pz = s.z - u.z - v.z
    for (const [a, b] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const x = s.x + u.x * a + v.x * b, y = s.y + u.y * a + v.y * b, z = s.z + u.z * a + v.z * b
      cary.usek(px, py, pz, x, y, z, c, alfa, 1.2); px = x; py = y; pz = z
    }
  }
  /** Rohy kvádru kolem sekce: jen kousek od každého rohu, ať nezakrývá model. */
  function kvadr(p: T.Vector3, h: T.Vector3, c: Barva, alfa: number, sirka: number) {
    const m = 3
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const X = p.x + x * (h.x + m), Y = p.y + y * (h.y + m), Z = p.z + z * (h.z + m)
      cary.usek(X, Y, Z, X - x * h.x * 0.45, Y, Z, c, alfa, sirka); cary.usek(X, Y, Z, X, Y - y * h.y * 0.45, Z, c, alfa, sirka); cary.usek(X, Y, Z, X, Y, Z - z * h.z * 0.45, c, alfa, sirka)
    }
  }
  const usecka = (a: T.Vector3, b: T.Vector3, c: Barva, alfa: number, sirka: number, alfaB = alfa, perioda = 0) => cary.usek(a.x, a.y, a.z, b.x, b.y, b.z, c, alfa, sirka, alfaB, sirka, perioda)

  function postav() {
    if (!plan) return
    spinavy = false
    const { stav, rezim } = plan, my = vybrany()
    cary.zacni(); plochy.zacni(); seznam.length = 0
    const r = my ? rozkaz(my.id) : null, kam = my ? kamLeti(my) : null
    const kryty = my && koho(my)
    const hladina: Hladina | null = my ? kryty ? (Math.round(konecLetu(my).p.y / VYSKA_HLADINY) as Hladina) : kam?.hladina ?? my.hladina : null

    // z boku jsou roviny jen čáry, proto jim tam nakreslí okraj a jméno; jinak hladinu ukazuje výplň kolem svazu
    if (zBoku()) for (const h of [-1, 0, 1] as Hladina[]) {
      const y = h * VYSKA_HLADINY, zde = h === hladina, a = zde ? 0.7 : 0.35, m = BOJISTE, c = zde ? LED : SEDA
      cary.usek(-m, y, -m, m, y, -m, c, a, 1.1); cary.usek(m, y, -m, m, y, m, c, a, 1.1); cary.usek(m, y, m, -m, y, m, c, a, 1.1); cary.usek(-m, y, m, -m, y, -m, c, a, 1.1)
      popis('hl' + h, JMENA_HLADIN[String(h)], 'vp-t' + (zde ? ' vyb' : ''), A.set(m * Math.sign(Math.sin(rizeni.je.az) || 1), y, m * 0.99), 5, 0, true)
    }
    for (const p of stav.pole) cary.kruh(p.poloha[0], p.poloha[1], p.poloha[2], p.polomer, SEDA, 0.35, 1, 32)

    // dosah letu ve zvolené hladině
    let dosah: { x: number; z: number; r: number } | null = null
    if (my && rezim === 'pohyb' && !kryty) {
      dosah = { x: my.poloha[0], z: my.poloha[2], r: Math.max(0.1, dosahLetu(my, r?.formace ?? my.formace, r?.zasah ?? null, hladina!, prulet(my))) }
      cary.kruh(dosah.x, hladina! * VYSKA_HLADINY, dosah.z, dosah.r, MODRA, tah ? 0.95 : 0.6, tah ? 2 : 1.5, 72, BOJISTE)
    }
    const kon = my && konecLetu(my).p
    roviny.nastav(hladina, dosah, kon && { x: kon.x, z: kon.z, r: 330 })
    const vPoli = my && kon && stav.pole.find((p) => Math.hypot(kon.x - p.poloha[0], kon.y - p.poloha[1], kon.z - p.poloha[2]) < p.polomer)
    if (vPoli && kon) popis('kryt', 'v krytu asteroidů', 'vp-c vp-nic', kon, 60, 30)

    const zameryPodle = new Map(plan.zamery.map((z) => [z.svaz, z]))
    const cilId = my ? r?.cil ?? plan.odhady[my.id]?.zasahnu?.na ?? null : null
    const zkoumam = tah ? null : svaz(najety)?.strana === 'souper' ? najety : zkoumany

    for (const s of stav.svazy) {
      if (!naScene(s)) continue
      const { p, r: R } = kde(s), nas = s.strana === 'hrac', c = nas ? MODRA : CERVENA, jeVyb = s === my, jeCil = s.id === cilId
      kresleno.set(s.id, { x: p.x, y: p.y, z: p.z, r: R })
      const utika = s.stav === 'utek', sl = utika ? 0.45 : 1, prsten = Math.min(R, 170) + 6

      // svislá čára ke střední rovině a kroužek na ní
      if (Math.abs(p.y) > 4) {
        cary.usek(p.x, p.y, p.z, p.x, 0, p.z, c, 0.75 * sl, 1.4, 0.4 * sl, 1.4)
        cary.kruh(p.x, 0, p.z, 13, c, 0.8 * sl, 1.6, 20)
      }
      cary.kruh(p.x, p.y, p.z, prsten, jeVyb ? ZLATA : c, (jeVyb ? 1 : 0.5) * sl, jeVyb ? 2.4 : 1.3, 40)
      if (s.id === najety && !jeVyb) cary.kruh(p.x, p.y, p.z, prsten + 7, LED, 0.8, 1.4, 40)
      // čelo
      osy.z(s.celo)
      A.copy(p).addScaledVector(osy.f, prsten); B.copy(p).addScaledVector(osy.f, prsten + Math.max(30, prsten * 0.4))
      usecka(A, B, jeVyb ? ZLATA : c, 0.45 * sl, 1.6, 0.8 * sl); cary.hrot(A, B, jeVyb ? ZLATA : c, 0.9 * sl, jeVyb ? 13 : my ? 8 : 9)

      // režimy: na co se dá ťuknout
      if ((rezim === 'cil' && !nas && !utika) || (rezim === 'kryt' && velim(s) && !jeVyb)) for (let i = 0; i < 4; i++) {
        const u = (i / 4) * Math.PI * 2 + 0.4, d = prsten + 12
        cary.kruh(p.x, p.y, p.z, d, ZLATA, 1, 2.6, 48, 0, (q) => (Math.cos((q - u) * 1) > 0.88 ? 1 : 0))
      }

      const o = rozkaz(s.id), z = zameryPodle.get(s.id)
      const vyska = s.hladina === 1 ? '<span class="hl">▲</span>' : s.hladina === -1 ? '<span class="hl">▼</span>' : ''
      const jmenem = !uzka || jeVyb || jeCil || s.id === zkoumam
      const kou = s.kousek ? znakKousku(s.kousek, !!s.kousekPouzit, !!o?.kousek) : ''
      const telo = (jm: boolean) => `${s.vlajkova ? '<span class="hv">★</span>' : ''}${svg(IK_TRIDY[s.trida])}${jm ? `<span>${cisty(s.jmeno)}</span>` : ''}${jm ? svg(IK_FORMACE[nas && o ? o.formace : s.formace], 'f') : ''}<span>${zivych(s)}</span>${vyska}${kou}${utika ? '<span>prchá</span>' : ''}${!nas && z && !z.znamy && !utika ? '<span class="ot">?</span>' : ''}`
      seznam.push({
        klic: s.id, svaz: s.id, bod: p.clone(), polomer: Math.min(R, 170) * 0.9, dulezitost: jeVyb ? 100 : jeCil ? 80 : s.vlajkova ? 60 : nas ? 50 : 45,
        trida: `vp-sv vp-${s.strana}${jeVyb ? ' vyb' : ''}${jeCil ? ' cil' : ''}${utika ? ' utek' : ''}`, html: telo(jmenem), kratky: jeVyb ? undefined : telo(false),
      })

      // plán ostatních vlastních svazů
      if (velim(s) && !jeVyb && o) {
        const { p: konec, leti: k } = konecLetu(s), t = cilPalby(o.cil ?? plan.odhady[s.id]?.zasahnu?.na)
        if (k) {
          draha(p, konec, MODRA, 0.55, 1.5, 14, 0, 9)
          duch(s, o.formace, konec, celoPo(s, konec, t?.p ?? null, k), MODRA, 0.3, 50)
          cary.kruh(konec.x, konec.y, konec.z, 16, MODRA, 0.6, 1.2, 20)
          if (Math.abs(konec.y) > 4) cary.usek(konec.x, konec.y, konec.z, konec.x, 0, konec.z, MODRA, 0.3, 1, 0.12, 1)
        }
        const q = koho(s)
        if (q) usecka(konec, cilLetu(q), LED, 0.4, 1.4, 0.4, 16)
        else if (t && plan.odhady[s.id]?.vDosahu !== false) usecka(konec, t.p, SEDA, 0.05, 1, 0.28)
      }
      // záměry soupeře
      if (!nas && z?.znamy && z.rozkaz && !utika) {
        const k = z.rozkaz.kam
        const konec = k ? bodKam(k) : p.clone()
        if (k) {
          draha(p, konec, CERVENA, 0.9, 2, 18, 0, 13)
          cary.kruh(konec.x, konec.y, konec.z, prsten * 0.55, CERVENA, 0.55, 1.2, 28)
          if (Math.abs(konec.y) > 4) cary.usek(konec.x, konec.y, konec.z, konec.x, 0, konec.z, CERVENA, 0.35, 1, 0.12, 1)
        }
        const t = cilPalby(z.rozkaz.cil)
        if (t) usecka(konec, t.p, CERVENA, 0.5, 1.1, 0.12, 22)
      }
    }

    // sekce stanice: v režimu cíle všechny, jinak zadané misí, zvolená a ta pod prstem
    const zadane = sekceMise()
    for (const k of ciloveSekce()) {
      const jeCil = r?.cil === k.id, ted = k.id === (sekceNajeta ?? sekceZkoumana), zad = zadane.has(k.id)
      if (rezim !== 'cil' && !jeCil && !ted && !zad) continue
      const { p, h } = mistoSekce(k), c = jeCil || ted || rezim === 'cil' ? ZLATA : CERVENA, podil = Math.max(0, k.trup / k.max)
      kvadr(p, h, c, jeCil || ted ? 1 : 0.5, jeCil || ted ? 2 : 1.2)
      popis('k' + k.id, `${zad ? '<b class="cil">◆</b>' : ''}<span>${cisty(k.jmeno)}</span><i class="pr"><u style="width:${Math.round(podil * 100)}%"></u></i>`, `vp-c vp-k${jeCil ? ' vyb' : ''}`, A.copy(p).setY(p.y + h.y), jeCil || ted ? 92 : zad ? 72 : 40, 12)
    }
    // průchod, kam se vede doprovod
    for (const c of stav.mise?.cile ?? []) if (c.cil.druh === 'dovest' && c.stav === 'bezi') {
      const k = c.cil.kam, y = k.hladina * VYSKA_HLADINY
      cary.kruh(k.x, y, k.z, k.polomer, ZELENA, 0.95, 2.4, 64); cary.kruh(k.x, y, k.z, k.polomer * 0.86, ZELENA, 0.35, 1.2, 64, 0, (u) => (Math.sin(u * 24) > 0 ? 1 : 0))
      if (y) cary.usek(k.x, y, k.z, k.x, 0, k.z, ZELENA, 0.6, 1.4, 0.2, 1.4)
      popis('pruchod', `Průchod${c.postup > 0 ? ` ${Math.round(c.postup * 100)} %` : ''}`, 'vp-c vp-dobre', A.set(k.x, y, k.z), 85, k.polomer * 0.7)
    }

    if (my) vybranySvaz(my, r, kam, cilId)

    // slabé strany nepřítele pod myší / po ťuknutí
    const n = svaz(zkoumam)
    if (n && naScene(n)) {
      const { p } = kde(n), z = zameryPodle.get(n.id)
      const f = z?.znamy && z.rozkaz ? z.rozkaz.formace : n.formace
      const h = polorozmery(n, f), oc = new Osy().z(n.celo)
      obrys(C.copy(p).addScaledVector(oc.f, h.z), oc.r.multiplyScalar(h.x), oc.u.multiplyScalar(h.y), SEDA, 0.6)
      if (!slabeStrany(n, p, n.celo, f, ZELENA, 'sl', 'vp-dobre', null, true)) popis('sl-nic', 'nemá slabou stranu', 'vp-c vp-nic', p, 30)
    }
    cary.hotovo(); plochy.hotovo(); stitky.nastav(seznam)
  }
  const cilLetu = (s: Svaz) => konecLetu(s).p

  function vybranySvaz(s: Svaz, r: Rozkaz | null, kam: Kam | null, cilId: string | null) {
    const { p } = kde(s), f = r?.formace ?? s.formace, d = TRIDY[s.trida], o = plan!.odhady[s.id]
    const { p: z, leti } = konecLetu(s), t = cilPalby(cilId), celo = celoPo(s, z, t?.p ?? null, leti)
    const Rf = polomerFormace(f, s.lode.length, d.rozestup), prsten = Math.min(Rf, 170) + 6
    osy.z(celo)
    if (leti || f !== s.formace) {
      duch(s, f, z, celo, ZLATA, 0.95, 260)
      cary.kruh(z.x, z.y, z.z, prsten, ZLATA, 0.8, 1.6, 44)
      A.copy(z).addScaledVector(osy.f, prsten); B.copy(z).addScaledVector(osy.f, prsten + Math.max(34, prsten * 0.45))
      usecka(A, B, ZLATA, 0.6, 2, 1); cary.hrot(A, B, ZLATA, 1, 15)
    }
    if (leti) draha(p, z, ZLATA, 1, 3, 30, 30, 0)

    // táhlo výšky: svislice přes všechny hladiny s uzlem na každé
    const V = VYSKA_HLADINY
    const kryty = koho(s)
    if (!kryty) {
      cary.usek(z.x, -V, z.z, z.x, V, z.z, ZLATA, 0.55, 1.6)
      for (const h of [-1, 0, 1] as Hladina[]) {
        const zde = h === (kam?.hladina ?? s.hladina)
        const dojde = dosahLetu(s, f, r?.zasah ?? null, h, prulet(s)) > 0
        cary.kruh(z.x, h * V, z.z, zde ? 14 : 17, dojde ? ZLATA : SEDA, zde ? 1 : 0.85, zde ? 3 : 2, 24)
        if (!zde && plan!.rezim === 'pohyb') popis('th' + h, `${h > (kam?.hladina ?? s.hladina) ? '▲' : '▼'} ${JMENA_HLADIN[String(h)]}`, 'vp-c vp-zlato', A.set(z.x, h * V, z.z), 96, 16, false, 2)
      }
    }

    // dostřel: oblouk před čelem, zbytek kruhu a průnik koule s ostatními hladinami slaběji
    const uhel = Math.atan2(celo.x, celo.z)
    for (const h of [-1, 0, 1]) {
      const dy = h * V - z.y, q = d.dosah * d.dosah - dy * dy, doma = Math.abs(dy) < 5
      if (q <= 900 || (!doma && Math.abs((t?.p.y ?? z.y) - h * V) > 60)) continue
      cary.kruh(z.x, h * V, z.z, Math.sqrt(q), LED, doma ? 0.7 : 0.2, doma ? 1.5 : 1, 72, 0, doma ? (u) => (Math.cos(u - uhel) > 0.55 ? 1 : 0.28) : undefined)
    }

    // krytí
    if (kryty) {
      const q = cilLetu(kryty)
      usecka(z, q, LED, 0.9, 2.4, 0.9, 18); cary.kruh(q.x, q.y, q.z, Math.min(kde(kryty).r, 170) + 12, LED, 0.8, 1.6, 40)
    }
    // moje palba: zelená do slabé strany, šedá do čela
    if (t) {
      const dal = z.distanceTo(t.p), dostreli = (dal <= d.dosah + 1 || (!!o?.vDosahu && o.zasahnu?.na === cilId)) && r?.zasah !== 'plnyTah'
      const fc = t.svaz ? planFormace(t.svaz) : null
      const smer = o?.zasahnu?.na === cilId ? o!.zasahnu!.smer : t.svaz ? urciSmer(t.svaz, [z.x, z.y, z.z]) : null
      const nas = smer && fc ? FORMACE[fc].dostava[smer] : 1, dobre = nas >= SLABA
      const c = dobre ? ZELENA : SEDA
      A.lerpVectors(z, t.p, Math.min(1, d.dosah / dal))
      if (dostreli) {
        usecka(z, t.p, c, 0.5, dobre ? 3.2 : 2, 1); cary.hrot(z, t.p, c, 1, 15)
        if (smer && t.svaz && dobre) slabeStrany(t.svaz, t.p, t.svaz.celo, fc!, ZELENA, 'zs', 'vp-dobre', smer, false)
        popis('palba', smer ? `${JMENA_SMERU[smer]} ${krat(nas)}` : 'v dostřelu', 'vp-c ' + (dobre ? 'vp-dobre' : 'vp-nic'), B.lerpVectors(z, t.p, 0.56), 90, 4)
      } else {
        // plná čára končí na dostřelu příčkou, dál už jen tečky
        usecka(z, A, SEDA, 0.8, 1.8, 0.8); usecka(A, t.p, SEDA, 0.5, 1.2, 0.3, 14)
        cary.kruh(A.x, A.y, A.z, 9, CERVENA, 0.9, 2, 16)
        popis('palba', r?.zasah === 'plnyTah' ? 'plný tah: nepálí' : 'mimo dostřel', 'vp-t vp-zle', A, 40, 0, true, 1)
        // na zvolený cíl nedosáhne: ukaž, koho trefí místo něj
        const jiny = o?.vDosahu && o.zasahnu && o.zasahnu.na !== cilId ? cilPalby(o.zasahnu.na) : null
        if (jiny?.svaz) {
          const n = FORMACE[planFormace(jiny.svaz)].dostava[o!.zasahnu!.smer], b = n >= SLABA
          usecka(z, jiny.p, b ? ZELENA : SEDA, 0.4, 1.8, 0.9); cary.hrot(z, jiny.p, b ? ZELENA : SEDA, 1, 13)
          popis('palba2', `${JMENA_SMERU[o!.zasahnu!.smer]} ${krat(n)}`, 'vp-c ' + (b ? 'vp-dobre' : 'vp-nic'), B.lerpVectors(z, jiny.p, 0.56), 88, 4)
        }
      }
    }
    // odkud to schytám
    if (o?.hrozba) {
      const od = cilPalby(o.hrozba.od), n = FORMACE[f].dostava[o.hrozba.smer], zle = n >= SLABA
      if (od?.svaz) {
        const k = plan!.zamery.find((x) => x.svaz === od.svaz!.id)
        const q = k?.znamy && k.rozkaz?.kam ? bodKam(k.rozkaz.kam) : od.p
        usecka(q, z, CERVENA, 0.35, zle ? 3 : 1.8, 1, 26); cary.hrot(q, z, CERVENA, 1, zle ? 16 : 12)
        if (zle) slabeStrany(s, z, celo, f, CERVENA, 'hr', 'vp-zle', o.hrozba.smer, false)
        popis('hrozba', `${JMENA_SMERU[o.hrozba.smer]} ${krat(n)}`, 'vp-c vp-zle', B.lerpVectors(z, q, 0.36), 88, 4)
      }
    }
  }
  const planFormace = (s: Svaz): Formace => { const z = plan!.zamery.find((x) => x.svaz === s.id); return z?.znamy && z.rozkaz ? z.rozkaz.formace : s.formace }

  // ---------- co je pod prstem ----------
  const obraz = new T.Vector3()
  function naObraz(p: T.Vector3): { x: number; y: number; mer: number } | null {
    obraz.copy(p).applyMatrix4(kamera.matrixWorldInverse)
    const h = -obraz.z
    if (h < 5) return null
    obraz.applyMatrix4(kamera.projectionMatrix)
    return { x: (obraz.x * 0.5 + 0.5) * rizeni.sirka, y: (0.5 - obraz.y * 0.5) * rizeni.vyska, mer: rizeni.vyska / (2 * Math.tan((kamera.fov * Math.PI) / 360) * h) }
  }
  function svazPod(x: number, y: number, dotyk: boolean, ber: (s: Svaz) => boolean): Svaz | null {
    if (!plan) return null
    const ze = svaz(stitky.podBodem(x, y, dotyk ? 7 : 2))
    if (ze && ber(ze)) return ze
    const strop = Math.min(rizeni.sirka, rizeni.vyska) * 0.2
    let nej: Svaz | null = null, cena = 1
    for (const s of plan.stav.svazy) {
      if (!naScene(s) || !ber(s)) continue
      const { p, r } = kde(s), o = naObraz(p)
      if (!o) continue
      const d = Math.hypot(o.x - x, o.y - y) / Math.min(strop, Math.max(dotyk ? 26 : 17, r * o.mer * 0.85))
      if (d < cena) { cena = d; nej = s }
    }
    return nej
  }
  /** Sekce stanice pod prstem; vrací i vzdálenost v px. */
  function sekcePod(x: number, y: number, dotyk: boolean): { id: string; d: number } | null {
    let nej: { id: string; d: number } | null = null
    for (const k of ciloveSekce()) {
      const { p, h } = mistoSekce(k), o = naObraz(p); if (!o) continue
      const d = Math.hypot(o.x - x, o.y - y); if (d < Math.max(dotyk ? 26 : 16, Math.min(70, Math.min(h.x, h.y, h.z) * o.mer * 1.1)) && (!nej || d < nej.d)) nej = { id: k.id, d }
    }
    return nej
  }
  /** Uzel svislého táhla (jiná hladina) pod prstem. */
  function uzelPod(x: number, y: number, dotyk: boolean): Hladina | null {
    const s = vybrany()
    if (!s || plan!.rezim !== 'pohyb' || koho(s)) return null
    const k = kamLeti(s) ?? vBode(s)
    let nej: Hladina | null = null, d0 = dotyk ? 28 : 17
    for (const h of [-1, 0, 1] as Hladina[]) {
      if (h === k.hladina) continue
      const o = naObraz(A.set(k.x, h * VYSKA_HLADINY, k.z)), d = o ? Math.hypot(o.x - x, o.y - y) : Infinity
      if (d < d0) { d0 = d; nej = h }
    }
    return nej
  }
  const paprsek = new T.Raycaster(), mys = new T.Vector2(), rovina = new T.Plane(), osaY = new T.Vector3(0, 1, 0)
  /** Bod v bojišti pod prstem. Z boku se táhne ve svislé rovině, takže výška jde rovnou za prstem. */
  function bodPod(x: number, y: number, s: Svaz, hladina: Hladina): Kam {
    mys.set((x / rizeni.sirka) * 2 - 1, 1 - (y / rizeni.vyska) * 2); paprsek.setFromCamera(mys, kamera)
    const zboku = zBoku(), k = kamLeti(s) ?? vBode(s)
    if (zboku) {
      rovina.setFromNormalAndCoplanarPoint(A.set(Math.sin(rizeni.je.az), 0, Math.cos(rizeni.je.az)), B.set(k.x, 0, k.z))
      const q = paprsek.ray.intersectPlane(rovina, C)
      if (q) return { x: q.x, z: q.z, hladina: T.MathUtils.clamp(Math.round(q.y / VYSKA_HLADINY), -1, 1) as Hladina }
      return k
    }
    rovina.set(osaY, -hladina * VYSKA_HLADINY)
    const q = paprsek.ray.intersectPlane(rovina, C)
    if (q && Math.abs(q.x) < 9000 && Math.abs(q.z) < 9000) return { x: q.x, z: q.z, hladina }
    const o = paprsek.ray.origin, v = paprsek.ray.direction, l = Math.hypot(v.x, v.z) || 1
    return { x: o.x + (v.x / l) * 9000, z: o.z + (v.z / l) * 9000, hladina }
  }

  // ---------- rozkazy ----------
  const stejne = (a: Kam | null, b: Kam | null) => a === b || (!!a && !!b && a.hladina === b.hladina && Math.hypot(a.x - b.x, a.z - b.z) < 3)
  function vysliPohyb(id: string, kam: Kam | null, hotovo: boolean) {
    const t = performance.now()
    docasne.set(id, kam)
    vysli({ typ: 'pohyb', svaz: id, kam: kam && { x: Math.round(kam.x), z: Math.round(kam.z), hladina: kam.hladina }, hotovo })
    emise = performance.now(); emiseTrva = emise - t
  }
  function zmenHladinu(h: Hladina) {
    const s = vybrany()
    if (!s || !plan || plan.rezim !== 'pohyb') return
    const k = kamLeti(s) ?? vBode(s)
    if (k.hladina === h) return
    if (h !== s.hladina && dosahLetu(s, rozkaz(s.id)?.formace ?? s.formace, rozkaz(s.id)?.zasah ?? null, h, prulet(s)) <= 0) return
    const n = orez(s, { ...k, hladina: h })
    if (tah) { tah.kam = n; tah.zmena = true; cekaEmise = true } else vysliPohyb(s.id, n, true)
    spinavy = true
  }
  const vyber = (id: string | null) => { zkoumany = null; if (plan?.vybrany !== id) vysli({ typ: 'vybrat', svaz: id }) }
  function najed(id: string | null) {
    if (id === najety) return
    najety = id; spinavy = true; vysli({ typ: 'najeti', svaz: id })
  }
  /** Ťuk na cíl v režimech cíl a krýt. true = vyřízeno. */
  function tukRezimu(x: number, y: number, dotyk: boolean): boolean {
    const my = vybrany()
    if (!plan || !my || plan.rezim === 'pohyb') return false
    if (plan.rezim === 'kryt') {
      const s = svazPod(x, y, dotyk, (q) => velim(q) && q !== my)
      if (s) vysli({ typ: 'kryt', svaz: my.id, kryje: s.id })
      return true
    }
    const k = sekcePod(x, y, dotyk), s = svazPod(x, y, dotyk, (q) => q.strana === 'souper' && q.stav === 'boj'), o = s && naObraz(kde(s).p)
    const cil = k && !(o && Math.hypot(o.x - x, o.y - y) < k.d) ? k.id : s?.id ?? k?.id
    if (cil) vysli({ typ: 'cil', svaz: my.id, cil })
    return true
  }

  const smi = () => zapnuto
  const odpojVstup = pripojVstup(platno, {
    stisk(x, y, dotyk) {
      podPrstem = null
      if (!plan || plan.rezim !== 'pohyb') return 'nic'
      const my = vybrany()
      if (my) {
        if (uzelPod(x, y, dotyk) !== null) { podPrstem = { svaz: my.id, druh: 'tahlo' }; return 'tahni' }
        const k = konecLetu(my), o = k.leti ? naObraz(k.p) : null
        if (o && Math.hypot(o.x - x, o.y - y) < Math.max(dotyk ? 30 : 20, Math.min(70, polomerFormace(rozkaz(my.id)?.formace ?? my.formace, my.lode.length, TRIDY[my.trida].rozestup) * o.mer * 0.7))) { podPrstem = { svaz: my.id, druh: 'rovina' }; return 'tahni' }
      }
      const s = svazPod(x, y, dotyk, () => true)
      if (velim(s)) { podPrstem = { svaz: s.id, druh: 'rovina' }; return 'tahni' }
      return 'nic'
    },
    tahZacal(x, y) {
      if (!podPrstem || !plan) return
      const s = svaz(podPrstem.svaz)
      if (!velim(s)) return
      if (plan.vybrany !== s.id) vyber(s.id)
      zkoumany = null; najed(null)
      const puvodne = rozkaz(s.id)?.kam ?? null
      tah = { svaz: s.id, druh: podPrstem.druh, kam: puvodne, puvodne, x, y, zmena: false }
      platno.style.cursor = 'grabbing'
    },
    tah(x, y) { if (tah) { tah.x = x; tah.y = y; tahni() } },
    tahKonec(zrusit) {
      const t = tah
      tah = null; podPrstem = null; cekaEmise = false; platno.style.cursor = ''; spinavy = true
      if (!t || !t.zmena) return
      if (zrusit) vysliPohyb(t.svaz, t.puvodne, false)
      else vysliPohyb(t.svaz, t.kam, true)
    },
    tuk(x, y, dotyk) {
      if (!plan) return
      const h = uzelPod(x, y, dotyk)
      if (tukRezimu(x, y, dotyk)) return
      if (h !== null) { zmenHladinu(h); return }
      const s = svazPod(x, y, dotyk, () => true), my = vybrany()
      if (s?.strana === 'hrac') { zkoumany = null; if (velim(s)) vyber(s.id); spinavy = true; return }
      if (s) {
        // první ťuk ukáže slabé strany, druhý na téhož nepřítele z něj udělá cíl
        if (zkoumany === s.id && my && s.stav === 'boj') { zkoumany = null; vysli({ typ: 'cil', svaz: my.id, cil: s.id }) }
        else { zkoumany = s.id; if (najety !== s.id) vysli({ typ: 'najeti', svaz: s.id }) }
        spinavy = true; return
      }
      // sekce stanice: první ťuk ukáže stav, druhý z ní udělá cíl
      const k = sekcePod(x, y, dotyk)
      if (k && !zkoumany) {
        if (my && (sekceZkoumana === k.id || (!dotyk && sekceNajeta === k.id))) { sekceZkoumana = null; vysli({ typ: 'cil', svaz: my.id, cil: k.id }) } else sekceZkoumana = k.id
        spinavy = true; return
      }
      if (sekceZkoumana) { sekceZkoumana = null; spinavy = true; if (dotyk) return }
      if (zkoumany) { zkoumany = null; spinavy = true; vysli({ typ: 'najeti', svaz: null }); return }
      if (!my) return
      const b = bodPod(x, y, my, (kamLeti(my) ?? vBode(my)).hladina)
      if (Math.max(Math.abs(b.x), Math.abs(b.z)) > BOJISTE * 1.25) { vyber(null); return }
      vysliPohyb(my.id, orez(my, b), true); spinavy = true
    },
    dvojtuk(x, y, dotyk) {
      const s = svazPod(x, y, dotyk, () => true)
      if (s?.strana === 'hrac' && plan?.rezim === 'pohyb') { if (velim(s)) vyber(s.id); naSvaz(s.id) } else this.tuk(x, y, dotyk)
    },
    pravyTuk(x, y) {
      const my = vybrany(), s = svazPod(x, y, false, (q) => q !== my)
      if (my && s?.strana === 'souper' && s.stav === 'boj') vysli({ typ: 'cil', svaz: my.id, cil: s.id })
      else if (my && velim(s)) vysli({ typ: 'kryt', svaz: my.id, kryje: s.id })
      else if (my) { const k = sekcePod(x, y, false); if (k) vysli({ typ: 'cil', svaz: my.id, cil: k.id }) }
    },
    najeti(x, y) {
      if (!plan) return
      const uzel = uzelPod(x, y, false), s = svazPod(x, y, false, () => true)
      najed(uzel === null ? s?.id ?? null : null)
      const kn = uzel === null && !s && plan.rezim !== 'kryt' ? sekcePod(x, y, false)?.id ?? null : null
      if (kn !== sekceNajeta) { sekceNajeta = kn; spinavy = true }
      const jde = kn ? true : plan.rezim === 'cil' ? s?.strana === 'souper' : plan.rezim === 'kryt' ? velim(s) && s.id !== plan.vybrany : !!s
      platno.style.cursor = uzel !== null ? 'ns-resize' : jde ? (velim(s) && plan.rezim === 'pohyb' ? 'grab' : 'pointer') : plan.rezim === 'cil' ? 'crosshair' : ''
    },
    odjeti() { najed(null); if (sekceNajeta) { sekceNajeta = null; spinavy = true } },
    otoc(dx, dy) { sleduje = null; rizeni.otoc(dx, dy) },
    posun(dx, dy) { sleduje = null; rizeni.posun(dx, dy) },
    natoc(u) { sleduje = null; rizeni.natoc(u) },
    pribliz(k, x, y) { sleduje = null; rizeni.priblizK(k, x, y) },
    hladina(o) { const s = vybrany(); if (s) zmenHladinu(T.MathUtils.clamp((kamLeti(s) ?? vBode(s)).hladina + o, -1, 1) as Hladina) },
  }, smi)

  function tahni() {
    const s = svaz(tah!.svaz)
    if (!tah || !velim(s)) return
    const k = tah.kam ?? vBode(s)
    let n: Kam | null
    if (tah.druh === 'tahlo') {
      let h = k.hladina, d0 = Infinity
      for (const q of [-1, 0, 1] as Hladina[]) {
        if (dosahLetu(s, rozkaz(s.id)?.formace ?? s.formace, rozkaz(s.id)?.zasah ?? null, q, prulet(s)) <= 0 && q !== s.hladina) continue
        const o = naObraz(A.set(k.x, q * VYSKA_HLADINY, k.z)), d = o ? Math.hypot(o.x - tah.x, o.y - tah.y) : Infinity
        if (d < d0) { d0 = d; h = q }
      }
      n = h === k.hladina ? tah.kam : orez(s, { ...k, hladina: h })
    } else n = orez(s, bodPod(tah.x, tah.y, s, k.hladina))
    if ((tah.zmena || tah.druh === 'tahlo') && stejne(n, tah.kam)) return
    tah.kam = n; tah.zmena = true; cekaEmise = true; spinavy = true
  }

  // ---------- kamera ----------
  const koule = () => {
    if (!plan) return []
    const v = plan.stav.svazy.filter(naScene).map((s) => { const k = kde(s); return { p: k.p.clone(), r: Math.min(k.r, 170) * 0.7 } })
    // pevnost je cíl mise: musí být celá v obraze i se štítky nad ní
    if (plan.stav.stanice.rezim === 'pevnost') for (const s of plan.stav.stanice.sekce) { const m = mistoSekce(s); v.push({ p: m.p.clone().setY(m.p.y + m.h.y), r: 34 }) }
    for (const c of plan.stav.mise?.cile ?? []) if (c.stav === 'bezi' && c.cil.druh === 'dovest') v.push({ p: new T.Vector3(c.cil.kam.x, c.cil.kam.hladina * VYSKA_HLADINY, c.cil.kam.z), r: c.cil.kam.polomer })
    return v
  }
  const jeVysoky = () => rizeni.sirka < rizeni.vyska
  function pohled(druh: 'prehled' | 'zboku' | 'shora', hned = false) {
    if (!plan) { cekaPohled = druh; return }
    cekaPohled = null
    const [az, sklon] = druh === 'prehled' ? (jeVysoky() ? [0.1, 0.92] : [0.34, 0.4]) : druh === 'zboku' ? [Math.PI / 2, 0] : [0, MAX_SHORA]
    let k = koule()
    const my = vybrany()
    if (druh === 'zboku' && my && jeVysoky()) { // na úzkém displeji jen okolí vybraného svazu, jinak by hladiny splynuly
      const p = kde(my).p, z = konecLetu(my).p
      k = k.filter((q) => Math.min(Math.abs(q.p.z - p.z), Math.abs(q.p.z - z.z)) < 330); k.push({ p: z.clone(), r: 60 })
    }
    if (druh === 'zboku') for (const h of [-1, 1]) k.push({ p: new T.Vector3(k[0]?.p.x ?? 0, h * VYSKA_HLADINY, k[0]?.p.z ?? 0), r: 34 })
    rizeni.leti(rizeni.zaramuj(k, az, sklon, druh === 'prehled' ? undefined : UZKY), hned)
  }
  function naSvaz(id: string) {
    const s = svaz(id)
    if (!s) return
    const { p, r } = kde(s), sk = rizeni.chci.sklon, z = velim(s) ? konecLetu(s).p : p, k = Math.min(r, 170) + 50
    const o = rizeni.zaramuj([{ p, r: k }, { p: z, r: k }], rizeni.chci.az, sk < 0.25 || sk > 0.9 ? 0.45 : sk)
    rizeni.leti({ ...o, vzdal: Math.max(o.vzdal, 420) })
  }

  let minulyAz = 0
  // ---------- přehrávání bez filmu: kamera sama drží boj v záběru ----------
  let sleduje: (() => { p: T.Vector3; r: number }[]) | null = null, odRamu = 0
  function ramuj(dt: number) {
    odRamu -= dt; if (!sleduje || odRamu > 0) return
    odRamu = 0.25
    const k = sleduje(); if (!k.length) return
    const o = rizeni.zaramuj(k, rizeni.chci.az, T.MathUtils.clamp(rizeni.chci.sklon, 0.3, 1.0))
    rizeni.leti({ ...o, vzdal: Math.max(o.vzdal, 380) }); rizeni.klidne()
  }
  const odpojSnimek = j.kazdySnimek((dt) => {
    if (zapnuto) { ramuj(dt); rizeni.snimek(dt) }
    if (!plan) return
    cary.cas.value = (cary.cas.value + Math.min(dt, 0.1)) % 3600
    if (cekaEmise && tah && performance.now() - emise > Math.max(33, emiseTrva * 2.5)) {
      cekaEmise = false
      vysliPohyb(tah.svaz, tah.kam, false)
    }
    if (!spinavy) for (const s of plan.stav.svazy) {
      const o = kresleno.get(s.id)
      if (!o || !naScene(s)) continue
      const { p, r } = kde(s)
      if (Math.abs(p.x - o.x) + Math.abs(p.y - o.y) + Math.abs(p.z - o.z) + Math.abs(r - o.r) > 1.5) { spinavy = true; break }
    }
    tma.nastav(rizeni.je.vzdal + 1500, dt)
    const ctvrt = Math.round(rizeni.je.az * 4) + (zBoku() ? 0.5 : 0) + 1000 * Math.round(Math.log2(rizeni.je.vzdal) * 5)
    if (ctvrt !== minulyAz) { minulyAz = ctvrt; spinavy = true }
    if (spinavy) postav()
    kamera.updateMatrixWorld()
    const o = rizeni.okraje
    stitky.snimek(kamera, rizeni.sirka, rizeni.vyska, { x0: 6, y0: o.nahore - 6, x1: rizeni.sirka - 6, y1: rizeni.vyska - o.dole + 4 }, dt)
  })

  function zapni(ano: boolean) {
    if (ano === zapnuto) return
    zapnuto = ano
    if (ano) { if (uzVidel) rizeni.prevezmi() } else {
      tah = null; podPrstem = null; cekaEmise = false; najed(null); platno.style.cursor = ''
      if (kamera.fov !== rizeni.zaklad) { kamera.fov = rizeni.zaklad; kamera.updateProjectionMatrix() }
    }
  }

  return {
    ukazat(p) {
      plan = p; spinavy = true; docasne.clear()
      skupina.visible = !!p; stitky.ukaz(!!p)
      if (!p) { tah = null; najety = null; zkoumany = null; sekceNajeta = sekceZkoumana = null; cekaEmise = false; kresleno.clear(); tma.zhasni(); return }
      if (tah && !velim(svaz(tah.svaz))) tah = null
      if (zkoumany && !svaz(zkoumany)) zkoumany = null
      if (!rucne) zapni(true)
      const nova = p.stav.seed !== seed
      seed = p.stav.seed
      if (!uzVidel || nova) { uzVidel = true; pohled(cekaPohled ?? 'prehled', true) } else if (cekaPohled) pohled(cekaPohled)
    },
    on(f) { posluchaci.add(f); return () => { posluchaci.delete(f) } },
    kamera: { naSvaz, prehled: () => pohled('prehled'), zboku: () => pohled('zboku'), shora: () => pohled('shora') },
    ovladani(ano) { rucne = true; zapni(ano) },
    sleduj(k) { sleduje = k; odRamu = 0 },
    znicit() {
      odpojSnimek(); odpojVstup(); hlidac.disconnect(); posluchaci.clear()
      j.scena.remove(skupina); cary.znicit(); plochy.znicit(); roviny.znicit(); tma.znicit(); stitky.znicit(); platno.style.cursor = ''; plan = null
    },
  }
}
/** Největší zvětšení vzdálených lodí ve scéně (lode/flotila.ts, zvetseni). */
const ZVETSENI = 2.5
const MIN_POLO = new T.Vector3(24, 24, 24), MAX_SHORA = 1.53
