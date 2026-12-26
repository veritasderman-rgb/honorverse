/** Mapa systému: skládá nebe, tělesa, flotily, zpožděné obrazy soupeře, plán a přehrání hodiny. Pravidla nezná, kreslí jen to, co dostane. */
import * as T from 'three'
import type { Vec3 } from '../../jadro/typy'
import type { Kontakt, StavSystemu, UdalostPlavby, Uskupeni, ZaznamHodiny } from '../../system/typy'
import { obsad } from '../../jadro/sestavy'
import { Modely } from '../lode/modely'
import { pripojVstup } from '../plan/vstup'
import { Stitky, type Stitek } from '../plan/stitky'
import { Post } from '../post'
import { BARVA, sumovaTextura, vytvorSdilene } from '../sdilene'
import { Kuzel, Plocha, Rovina, Stuhy, VLN } from './cary'
import { Formace3D, type ObrazUskupeni, type SpolecneU, type SvazObrazu } from './flotily'
import { KameraMapy } from './kamera'
import { Nebe } from './nebe'
import { M, SVETLO, type MapaSystemu, type OkoliMapy, type UdalostMapy, type ZobrazeniSystemu } from './smlouva'
import { postavSvet, type Svet } from './svet'
import { stitekKontaktu, stitekStari, STYL, zaCas } from './texty'
export type { MapaSystemu, UdalostMapy, ZobrazeniSystemu } from './smlouva'

const v3 = (p: Vec3) => new T.Vector3(p[0] * M, p[1] * M, p[2] * M)
/** vteřin skutečného času na přehranou hodinu při rychlosti 1 */
const DELKA_HODINY = 5
/** jak dlouho letí vlna světla přes mapu, když ji hráč vidí při plánování, vteřin na hodinu */
const NAHLED_VLNY = 4.5
/** od téhle nejistoty (sv. min.) kužel nic neříká a stačí štítek „ztracen před 6 h“ */
const MOC_VELKY = 3.5
const NASE = new T.Color(BARVA.hrac).lerp(new T.Color(0xbfe2ff), 0.35), CIZI = new T.Color(BARVA.souper), ZLATA = new T.Color(0xecba4f), SEDA = new T.Color(0x8b8272), BILA = new T.Color(0xe8f2ff)

export function vytvorMapuSystemu(o: OkoliMapy): MapaSystemu {
  let kvalita = o.kvalita, aktivni = false, zije = true, beh = 0, cas = 0, snimku = 0
  const scena = new T.Scene(), kamera = new T.PerspectiveCamera(42, 1, 1, 9000), kam = new KameraMapy(kamera), modely = o.modely ?? new Modely(), sd = vytvorSdilene(), sum = sumovaTextura(256)
  let post: Post | null = null, nebe: Nebe | null = null, svet: Svet | null = null, stitky: Stitky | null = null, styl: HTMLStyleElement | null = null, odpoj: (() => void) | null = null
  const rovina = new Rovina(), pod = new Stuhy(2), nad = new Stuhy(7, false), dosah = new Plocha(0x6cb4ff, 1), kuzely = new Map<string, Kuzel>(), flotily = new Map<string, Formace3D>()
  const spol: SpolecneU = { uCas: sd.uCas, uSlPoz: { value: new T.Vector3() }, uJas: { value: 1 }, uPx: { value: 700 } }
  scena.add(rovina.sit, pod.sit, nad.sit, dosah.sit)
  const posluchaci = new Set<(u: UdalostMapy) => void>(), posli = (u: UdalostMapy) => { for (const f of posluchaci) f(u) }

  let z: ZobrazeniSystemu | null = null
  /** stopy motorů: kudy naše uskupení přiletěla */
  const stopy = new Map<string, T.Vector3[]>()
  interface Vlna { od: T.Vector3; /** hodin od vyslání */ t: number; cile: Map<string, number>; sila: number; /** při přehrávání běží s hodinou, jinak sama */ nahled: boolean }
  let vlny: Vlna[] = []
  const zasvit = new Map<string, number>()

  // ---- přehrávání ----
  interface Beh { z: ZaznamHodiny; t: number; i: number; rychlost: number; stoji: boolean; o: { onUdalost?: (u: UdalostPlavby) => void; onCas?: (p: number) => void }; hotovo: () => void }
  let pr: Beh | null = null
  const casUdalosti = (u: UdalostPlavby, s: StavSystemu) => Math.min(1, Math.max(0, u.t > 1.0001 || s.hodina > 0 && u.t >= s.hodina ? u.t - s.hodina : u.t))
  const vCase = (d: Vec3[], t: number, ven: T.Vector3) => { const x = t * (d.length - 1), i = Math.min(d.length - 2, Math.floor(x)); if (d.length < 2) return ven.copy(v3(d[0])); const a = d[i], b = d[i + 1], k = x - i; return ven.set((a[0] + (b[0] - a[0]) * k) * M, (a[1] + (b[1] - a[1]) * k) * M, (a[2] + (b[2] - a[2]) * k) * M) }

  // ---- co je teď na mapě ----
  interface NaMape { id: string; u: Uskupeni; p: T.Vector3; v: T.Vector3 }
  let nasi: NaMape[] = [], kontakty: (Kontakt & { kde: T.Vector3; ted: T.Vector3 })[] = []
  const st = () => (pr ? (pr.t < 1 ? pr.z.pred : pr.z.po) : z?.stav) ?? null
  function prepocti() {
    const s = st(); if (!s) return
    nasi = s.uskupeni.filter((u) => u.strana === 'hrac').map((u) => {
      const p = new T.Vector3(), d = pr?.z.drahy[u.id], v = v3(u.rychlost)
      if (pr && d?.length) { vCase(d, pr.t, p); v.copy(vCase(d, Math.min(1, pr.t + 0.04), new T.Vector3()).sub(vCase(d, Math.max(0, Math.min(1, pr.t + 0.04) - 0.08), new T.Vector3())).multiplyScalar(12.5)) } else p.copy(v3(u.poloha))
      return { id: u.id, u, p, v }
    })
    let k: Kontakt[] = s.kontakty.hrac
    if (pr && pr.z.kontakty.length) {
      const K = pr.z.kontakty, x = pr.t * (K.length - 1), i = Math.min(K.length - 1, Math.floor(x)), a = K[i], b = K[Math.min(K.length - 1, i + 1)], q = x - i
      k = a.map((c) => { const n = b.find((y) => y.id === c.id); if (!n) return c; const l = (e: number, f: number) => e + (f - e) * q; return { ...c, videno: c.videno.map((e, j) => l(e, n.videno[j])) as Vec3, stari: l(c.stari, n.stari), nejistota: l(c.nejistota, n.nejistota) } })
    }
    kontakty = k.map((c) => ({ ...c, kde: v3(c.videno), ted: v3(c.videno).addScaledVector(v3(c.rychlost), c.stari) }))
  }

  // ---- lodě ----
  const klicObrazu = (x: ObrazUskupeni) => x.svazy.map((s) => `${s.trida}${s.lodi}${s.misto ?? ''}${s.formace ?? ''}`).join() + x.nejasny
  /** Kontakt nakreslíme podle toho, co o něm víme: počet lodí ano, třídy ne. */
  function obrazKontaktu(c: Kontakt): ObrazUskupeni {
    if (!c.lodi) return { id: c.id, strana: 'souper', svazy: [], nejasny: true }
    const n = Math.max(3, Math.round((c.lodi[0] + c.lodi[1]) / 2)), b = Math.max(1, Math.round(n * 0.12)), f = Math.round(n * 0.38)
    return { id: c.id, strana: 'souper', nejasny: false, svazy: [{ trida: 'bitevni', lodi: b }, { trida: 'fregaty', lodi: f }, { trida: 'krizniky', lodi: Math.max(1, n - b - f) }] }
  }
  /** Svazy stojí tak, jak je uskupení opravdu poletí do boje. */
  const rozmisteno = new Map<string, { klic: string; svazy: SvazObrazu[] }>()
  function rozmisti(u: Uskupeni): SvazObrazu[] {
    const zivi = u.svazy.filter((s) => s.lodi > 0), klic = u.sestava + zivi.map((s) => s.id + s.lodi).join(), m = rozmisteno.get(u.id); if (m?.klic === klic) return m.svazy
    const mista = new Map(obsad(zivi.map((s) => ({ id: s.id, trida: s.trida, vlajkova: s.vlajkova, lodi: s.maxLodi })), u.sestava).map((x) => [x.id, x]))
    const svazy = zivi.map((s) => { const x = mista.get(s.id); return { trida: s.trida, lodi: s.lodi, ...(x ? { misto: [x.x, x.hladina * 130, x.z] as Vec3, formace: x.formace } : {}) } })
    rozmisteno.set(u.id, { klic, svazy }); return svazy
  }
  function srovnejFlotily() {
    const chci = new Map<string, ObrazUskupeni>()
    for (const n of nasi) chci.set(n.id, { id: n.id, strana: 'hrac', nejasny: false, svazy: rozmisti(n.u) })
    for (const c of kontakty) chci.set(c.id, obrazKontaktu(c))
    for (const [id, f] of flotily) { const x = chci.get(id); if (!x || klicObrazu(x) !== klicObrazu(f.obraz)) { f.znicit(); flotily.delete(id) } }
    for (const [id, x] of chci) if (!flotily.has(id)) { const f = new Formace3D(x, modely, spol, [26, 48, 80][kvalita]); flotily.set(id, f); scena.add(f.skupina) }
    for (const id of kuzely.keys()) if (!kontakty.some((c) => c.id === id)) { const k = kuzely.get(id)!; k.sit.removeFromParent(); k.znicit(); kuzely.delete(id) }
    for (const c of kontakty) if (!kuzely.has(c.id)) { const k = new Kuzel(); kuzely.set(c.id, k); scena.add(k.sit) }
  }
  function posadFlotily(dt: number) {
    const m = kam.meritko
    for (const n of nasi) {
      const f = flotily.get(n.id); if (!f) continue
      f.skupina.position.copy(n.p); if (n.v.lengthSq() > 0.5) f.celo.copy(n.v); const p = z?.plan ? z.predpovedi[n.id] : null
      // hoří motory, když se rychlost mění; jinak letí setrvačností
      f.tah = n.u.tise ? 0 : pr ? 0.8 : p && n.u.rozkaz ? 0.75 : 0.35; f.u.uKryt.value = 1; f.u.uVyb.value = z?.vybrane === n.id ? 1 : 0; f.u.uStari.value = 0
      f.snimek(kamera.position, dt, m, n.u.rozhazene > 0 ? 1.25 : 1)
    }
    for (const c of kontakty) {
      const f = flotily.get(c.id); if (!f) continue
      const st = Math.min(1, c.stari / 3), zableskl = Math.max(0, zasvit.get(c.id) ?? 0); zasvit.set(c.id, zableskl - dt * 0.7)
      f.skupina.position.copy(c.kde); f.celo.set(...c.rychlost); if (f.celo.lengthSq() < 0.01) f.celo.set(0, 0, 1)
      f.tah = c.ztraceny ? 0 : 0.6; f.u.uStari.value = Math.min(0.95, 0.12 + st * 0.75 + (c.ztraceny ? 0.15 : 0)); f.u.uKryt.value = c.ztraceny ? 0.55 : 1; f.u.uVyb.value = Math.max(zableskl, z?.kontakt === c.id ? 0.8 : 0)
      f.snimek(kamera.position, dt, m, 1)
      kuzely.get(c.id)?.postav(c.kde, c.ted, c.nejistota * M, c.nejistota > MOC_VELKY ? 0 : (z?.kontakt === c.id ? 1.4 : 1) * (1 - 0.5 * T.MathUtils.smoothstep(c.nejistota, 1, MOC_VELKY)))
    }
  }

  // ---- čáry ----
  function kresliCary() {
    const s = st(); if (!s) return
    pod.zacni(); nad.zacni(); svet?.cary(pod, SEDA)
    const vyb = z?.vybrane, plan = !!z?.plan && !pr
    for (const n of nasi) {
      const ja = n.id === vyb, stopa = stopy.get(n.id)
      // stopa motorů za flotilou
      const b = pr?.z.drahy[n.id] ? drahaDo(pr.z.drahy[n.id], pr.t, stopa) : stopa ? [...stopa, n.p] : []
      if (b.length > 1) { pod.pridej(b, { barva: NASE, sirka: 5, kryt: [0, 0.16] }); pod.pridej(b, { barva: NASE, sirka: 1.6, kryt: [0, 0.8] }) }
      svislice(n.p, NASE, ja ? 0.55 : 0.28)
      const p = z?.predpovedi[n.id]; if (!p || !plan || p.draha.length < 2) continue
      const d = p.draha.map(v3), k = ja ? 1 : 0.4
      pod.pridej(d, { barva: NASE, sirka: ja ? 2.4 : 1.4, kryt: [0.95 * k, 0.45 * k], carka: ja ? 9 : 0, tok: 0.9 })
      if (!ja) continue
      const dal = z?.trasy?.[n.id]; if (dal && dal.length > 1) pod.pridej(dal.map(v3), { barva: NASE, sirka: 2, kryt: [0.65, 0.65], carka: 16, tok: 0.4 })
      const le = z?.let
      if (le) {
        // brzdná dráha je plná a světlá, na jejím začátku příčka
        if (le.brzdeni.length > 1) { const b = le.brzdeni.map(v3); pod.pridej(b, { barva: BILA, sirka: 3, kryt: [0.95, 0.6] }); nad.kruh(b[0], 4 + kamera.position.distanceTo(b[0]) * 0.004, { barva: BILA, sirka: 2, kryt: [1, 1] }, 4) }
        if (le.otocka) { const c = v3(le.otocka); nad.kruh(c, 4 + kamera.position.distanceTo(c) * 0.005, { barva: BILA, sirka: 1.8, kryt: [0.9, 0.9], carka: 4 }, 24) }
      }
      for (let h = 1; h <= 3; h++) { const i = Math.round((h / 3) * (d.length - 1)), c = d[i]; pod.kruh(c, 4 + kamera.position.distanceTo(c) * 0.004, { barva: NASE, sirka: 1.6, kryt: [0.8, 0.8] }, 20); svislice(c, NASE, 0.2) }
      const r = n.u.rozkaz
      if (r?.typ === 'let') {
        const c = v3(r.kam), q = 5 + kamera.position.distanceTo(c) * 0.008
        nad.kruh(c, q, { barva: ZLATA, sirka: 2.2, kryt: [1, 1] }, 32); nad.kruh(c, q * 0.32, { barva: ZLATA, sirka: 2, kryt: [1, 1] }, 16)
        const pata = new T.Vector3(c.x, 0, c.z); if (Math.abs(c.y) > 2) { nad.usecka(c, pata, { barva: ZLATA, sirka: 1.6, kryt: [0.8, 0.35] }); pod.kruh(pata, q * 0.6, { barva: ZLATA, sirka: 1.2, kryt: [0.5, 0.5] }, 24) }
        uchyt.copy(c).setY(c.y + q * 2.6); nad.usecka(c, uchyt, { barva: ZLATA, sirka: 1.6, kryt: [0.9, 0.9] })
      }
      if (p.setkani) {
        const c = v3(p.setkani.poloha), q = 6 + kamera.position.distanceTo(c) * 0.010
        nad.kruh(c, q, { barva: ZLATA, sirka: 2.4, kryt: [1, 1] }, 40)
        for (const a of [0.785, 2.356]) { const x = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(q * 0.62); nad.usecka(c.clone().sub(x), c.clone().add(x), { barva: ZLATA, sirka: 2.4, kryt: [1, 1] }) }
        const ko = r?.typ === 'stret' && kontakty.find((k) => k.id === r.cil); if (ko) pod.usecka(ko.ted, c, { barva: CIZI, sirka: 1.6, kryt: [0.7, 0.7], carka: 10, tok: 0.9 })
      }
    }
    if (plan) for (const m of z?.moznosti ?? []) {
      const d = m.draha.map(v3), c = d[d.length - 1], q = 5 + kamera.position.distanceTo(c) * 0.007, k = m.vybrana ? 1 : 0.7, ven = v3(m.ven), l = ven.length()
      if (!m.vybrana) pod.pridej(d, { barva: ZLATA, sirka: 1.6, kryt: [0.25, 0.7], carka: 12 })
      nad.kruh(c, q, { barva: ZLATA, sirka: 2, kryt: [k, k] }, 32)
      if (l < 8) continue
      // šipka: kam poletíme hodinu po střetu
      const e = c.clone().add(ven), z1 = ven.clone().normalize(), bok = new T.Vector3(-z1.z, 0, z1.x).normalize(), h = Math.min(l * 0.35, q * 1.6), pata = e.clone().addScaledVector(z1, -h)
      nad.usecka(c.clone().addScaledVector(z1, Math.min(q, l * 0.4)), e, { barva: ZLATA, sirka: 3, kryt: [k * 0.5, k] }); nad.pridej([pata.clone().addScaledVector(bok, h * 0.55), e, pata.clone().addScaledVector(bok, -h * 0.55)], { barva: ZLATA, sirka: 3, kryt: [k, k] })
    }
    for (const c of kontakty) {
      const ja = z?.kontakt === c.id, k = c.ztraceny ? 0.5 : 1
      svislice(c.kde, CIZI, 0.3 * k)
      // odkud kam: viděno tady, teď nejspíš tam
      if (c.stari > 0.12 && c.nejistota <= MOC_VELKY) { pod.usecka(c.kde, c.ted, { barva: CIZI, sirka: 1.3, kryt: [0.35 * k, 0.8 * k], carka: 8 }); const q = 2.5 + kamera.position.distanceTo(c.ted) * 0.0045; nad.kruh(c.ted, q, { barva: CIZI, sirka: 1.8, kryt: [0.95 * k, 0.95 * k] }, 20) }
      if (ja && plan) pod.usecka(c.ted, c.ted.clone().addScaledVector(v3(c.rychlost), 1), { barva: CIZI, sirka: 1.5, kryt: [0.6, 0.1], carka: 6 })
    }
    for (const m of s.miny) if (m.strana === 'hrac' || m.odhalene) { const c = v3(m.poloha); pod.kruh(c, m.polomer * M, { barva: m.strana === 'hrac' ? NASE : CIZI, sirka: 1.4, kryt: [0.7, 0.7], carka: 7 }, 40) }
    pod.hotovo(); nad.hotovo()
  }
  const uchyt = new T.Vector3()
  /** Svislá čára k rovině soustavy: bez ní se ve 3D nepozná výška. */
  function svislice(p: T.Vector3, barva: T.Color, kryt: number) {
    if (Math.abs(p.y) < 3) return
    const q = new T.Vector3(p.x, 0, p.z); pod.usecka(p, q, { barva, sirka: 1.1, kryt: [kryt, kryt * 0.6] }); pod.kruh(q, 3 + kamera.position.distanceTo(q) * 0.003, { barva, sirka: 1.1, kryt: [kryt, kryt] }, 16)
  }
  function drahaDo(d: Vec3[], t: number, pred?: T.Vector3[]) { const x = t * (d.length - 1), b = pred ? [...pred] : []; for (let i = 0; i <= x; i++) b.push(v3(d[i])); b.push(vCase(d, t, new T.Vector3())); return b.slice(-60) }

  // ---- vlny světla ----
  function vysli(n: NaMape, nahled: boolean, sila = 1) {
    const cile = new Map(kontakty.map((c) => [c.id, c.ted.distanceTo(n.p) / M / SVETLO])); if (nahled) vlny = vlny.filter((v) => !v.nahled)
    vlny.push({ od: n.p.clone(), t: 0, cile, sila, nahled }); while (vlny.length > VLN) vlny.shift()
  }
  function krokVln(dt: number) {
    for (const v of vlny) {
      const pred = v.t; v.t += v.nahled ? dt / NAHLED_VLNY : pr && !pr.stoji ? (dt * pr.rychlost) / DELKA_HODINY : pr ? 0 : dt / DELKA_HODINY
      for (const [id, t] of v.cile) if (pred < t && v.t >= t) zasvit.set(id, 1)
    }
    if (vlny.some((v) => v.t >= 1.25)) vlnaDosla()
    vlny = vlny.filter((v) => v.t < 1.25)
    rovina.u.uVlny.value.forEach((u, i) => { const v = vlny[i]; if (v) u.set(v.od.x, v.od.z, v.t * SVETLO * M, v.sila * (1 - T.MathUtils.smoothstep(v.t, 0.7, 1.2)) * Math.min(1, v.t * 40)); else u.w = 0 })
  }
  /** kolikrát ještě vlnu popsat; pamatuje se v prohlížeči */
  let vysvetlit = 2; try { vysvetlit = Math.max(0, 2 - Number(localStorage.getItem('velkoadmiral-vlna') ?? 0)) } catch { /* soukromé okno */ }
  const vlnaDosla = () => { if (vysvetlit > 0) { vysvetlit--; try { localStorage.setItem('velkoadmiral-vlna', String(2 - vysvetlit)) } catch { /* nevadí */ } } }
  const klicRozkazu = new Map<string, string>()

  // ---- štítky ----
  function popis() {
    const s = st(); if (!s || !stitky) return
    const l: Stitek[] = [], uzke = kam.sirka < 620
    for (const n of nasi) {
      const lodi = n.u.svazy.reduce((a, x) => a + x.lodi, 0), ja = z?.vybrane === n.id, nazev = nasi.length === 1 ? 'Naše flotila' : cisty(n.u.jmeno)
      l.push({ klic: 'u' + n.id, svaz: n.id, bod: n.p.clone(), polomer: flotily.get(n.id)?.polomer ?? 10, dulezitost: ja ? 95 : 70, trida: `ms-n${ja ? ' vyb' : ''}`, html: `<b>${nazev}</b><i>${lodi}</i>`, kratky: `<b>${nazev.slice(0, 1)}</b><i>${lodi}</i>` })
      const p = z?.predpovedi[n.id]
      if (ja && z?.plan && !pr && p) {
        if (p.draha.length > 1) for (let h = 1; h <= 3; h++) l.push({ klic: `h${h}`, bod: v3(p.draha[Math.round((h / 3) * (p.draha.length - 1))]), polomer: 6, dulezitost: 30 - h, drobny: true, prvni: 1, trida: 'ms-h', html: `${h} h` })
        const r = n.u.rozkaz
        if (r?.typ === 'let') l.push({ klic: 'cil', bod: v3(r.kam), polomer: 8, dulezitost: 88, prvni: 1, trida: `ms-cil${z.let?.pozor ? ' pozde' : ''}`, html: z.let?.cil ?? 'Sem míříme' })
        if (z.let && z.let.brzdeni.length > 1) l.push({ klic: 'brzda', bod: v3(z.let.brzdeni[0]), polomer: 6, dulezitost: 74, trida: 'ms-br', html: z.let.brzdaZa < 0.1 ? 'Hned brzdíme' : `Začneme brzdit za ${zaCas(z.let.brzdaZa)}` })
        if (z.let?.otocka) l.push({ klic: 'otocka', bod: v3(z.let.otocka), polomer: 6, dulezitost: 75, trida: 'ms-br', html: 'Setrvačnost nás odnese až sem' })
        if (z.let?.bezKonce) l.push({ klic: 'konec', bod: v3(z.let.bezKonce), polomer: 6, dulezitost: 87, trida: 'ms-br pozde', html: 'Nezastavíme, palivo dojde' })
        if (r?.typ === 'stret' && p.setkani && !z.moznosti?.length) l.push({ klic: 'cil', bod: v3(p.setkani.poloha), polomer: 8, dulezitost: 88, prvni: 1, trida: 'ms-cil', html: `Tady se potkáme za ${zaCas(p.setkani.hodin)}` })
        if (dosah.sit.visible && (dosah.sit.scale.x * kam.meritko) / dosah.sit.position.distanceTo(kamera.position) > 40) l.push({ klic: 'dosah', bod: dosah.sit.position.clone().add(new T.Vector3(Math.sin(kam.je.az) * dosah.sit.scale.x, 0, Math.cos(kam.je.az) * dosah.sit.scale.x)), polomer: 2, dulezitost: 50, drobny: true, prvni: 1, trida: 'ms-d', html: 'Sem se dá doletět' })
      }
    }
    for (const c of kontakty) l.push({ klic: 'k' + c.id, svaz: c.id, bod: c.kde.clone(), polomer: flotily.get(c.id)?.polomer ?? 10, dulezitost: z?.kontakt === c.id ? 96 : 80, trida: `ms-k${z?.kontakt === c.id ? ' vyb' : ''}${c.ztraceny ? ' pryc' : ''}`, html: stitekKontaktu(c, z?.plan && !pr ? z.uvidi?.[c.id] : undefined), kratky: stitekStari(c.stari) })
    for (const m of s.miny) if (m.strana === 'hrac' || m.odhalene) l.push({ klic: 'x' + m.id, bod: v3(m.poloha), polomer: m.polomer * M, dulezitost: z?.minyCestou?.includes(m.id) ? 93 : 58, prvni: 1, trida: `ms-miny ${m.strana}`, html: m.strana === 'hrac' ? 'Naše miny' : z?.minyCestou?.includes(m.id) ? 'Miny, letíme přes ně' : 'Miny' })
    for (const t of s.telesa) if (z?.vychody?.includes(t.id)) {
      const zavreny = t.drzi === 'souper'
      l.push({ klic: 't' + t.id, svaz: 't:' + t.id, bod: v3(t.poloha), polomer: svet?.polomer(t.id, kamera.position) ?? 10, dulezitost: 92, trida: `ms-vychod ${t.drzi ?? ''}${z.pozde?.[t.id] ? ' pozde' : ''}`, html: `Východ, ${cisty(t.jmeno)}${zavreny ? ' (zavřený)' : ''}${z.prilety?.[t.id] != null ? `<i>${zaCas(z.prilety[t.id]!)}</i>${z.pozde?.[t.id] ? `<em>${cisty(z.pozde[t.id])}</em>` : ''}` : ''}`, kratky: 'Východ', prvni: 1 })
    } else { if (t.druh === 'slunce' || (t.druh === 'pas' && t.id !== z?.teleso && s.telesa.some((x) => x.druh === 'pas' && x.jmeno === t.jmeno && x.polomer > t.polomer))) continue; const velke = t.druh === 'majak' || t.druh === 'stanice' || t.druh === 'planeta'; l.push({ klic: 't' + t.id, bod: v3(t.poloha), polomer: svet?.polomer(t.id, kamera.position) ?? t.polomer * M, dulezitost: z?.teleso === t.id ? 78 : velke ? 60 : 44, trida: `ms-t ms-${t.druh} ${t.drzi ?? 'volny'}${z?.teleso === t.id ? ' vyb' : ''}`, html: `<span>${cisty(t.jmeno)}</span>`, prvni: 1 }) }
    if (z?.plan && !pr) (z.moznosti ?? []).forEach((m, i) => l.push({ klic: 'm' + i, bod: v3(m.draha[m.draha.length - 1]), polomer: 9, dulezitost: 90 - i, prvni: i, trida: 'ms-cil', html: m.popis }))
    // poprvé vysvětlit, co ten kruh je
    const vl = vysvetlit > 0 && vlny.find((x) => x.t > 0.06 && x.t < 1), b = vl && kontakty.filter((c) => c.ted.distanceTo(vl.od) > 1).sort((p, q) => p.ted.distanceTo(vl.od) - q.ted.distanceTo(vl.od))[0]
    if (vl) { const s0 = b ? b.ted.clone().sub(vl.od).setY(0).normalize() : new T.Vector3(1, 0, 0); l.push({ klic: 'vlna', bod: vl.od.clone().setY(0).addScaledVector(s0, vl.t * SVETLO * M), polomer: 0, dulezitost: 97, trida: 'ms-vlna', html: 'Kam kruh dojde, tam už vědí, že jsme zatočili' }) }
    // měřítko: jak starý je obraz na kruhu
    const v = nasi.find((n) => n.id === z?.vybrane) ?? nasi[0]
    if (v && !uzke) for (const r of [10, 20, 30]) l.push({ klic: 'r' + r, bod: new T.Vector3(v.p.x + Math.sin(kam.je.az + 0.9) * r * M, 0, v.p.z + Math.cos(kam.je.az + 0.9) * r * M), polomer: 0, dulezitost: 8, drobny: true, trida: 'ms-r', html: `${r} min` })
    rozestrc(l); stitky.nastav(l)
    stitky.sleduj((id, b) => { const n = nasi.find((x) => x.id === id), c = !n && kontakty.find((x) => x.id === id); if (n) b.copy(n.p); else if (c) b.copy(c.kde) })
  }

  /** Kde se sejde víc flotil a Maják, jdou popisky ven ze shluku, každý na svou stranu; spojnici k bodu kreslí štítky samy. */
  function rozestrc(l: Stitek[]) {
    const z0 = l.filter((x) => x.svaz).map((s) => { const [x, y, h] = naObraz(s.bod), d = Math.max(1, s.bod.distanceTo(kamera.position)); return { s, x, y, h, d, r: Math.min(60, (s.polomer * kam.meritko) / d) } }).filter((q) => q.h < 1), hotove = new Set<(typeof z0)[0]>()
    for (const a of z0) {
      if (hotove.has(a)) continue
      const shluk = [a]; for (let i = 0; i < shluk.length; i++) for (const b of z0) if (!shluk.includes(b) && Math.hypot(b.x - shluk[i].x, b.y - shluk[i].y) < b.r + shluk[i].r + 40) shluk.push(b)
      shluk.forEach((q) => hotove.add(q)); if (shluk.length < 2) continue
      const cx = shluk.reduce((s, q) => s + q.x, 0) / shluk.length, cy = shluk.reduce((s, q) => s + q.y, 0) / shluk.length, volne = [0, 1, 2, 3], strany = [[0, -1], [0, 1], [1, 0], [-1, 0]]
      // strana podle toho, kde ve shluku leží; každou dostane jen jeden, dokud nějaká zbývá
      for (const q of [...shluk].sort((p, r) => r.s.dulezitost - p.s.dulezitost)) {
        const i = (volne.length ? volne : [0, 1, 2, 3]).reduce((n, k) => (strany[k][0] * (q.x - cx) + strany[k][1] * (q.y - cy) > strany[n][0] * (q.x - cx) + strany[n][1] * (q.y - cy) ? k : n)); if (volne.length) volne.splice(volne.indexOf(i), 1)
        const ven = Math.max(...shluk.map((p) => (p.x - q.x) * strany[i][0] + (p.y - q.y) * strany[i][1] + p.r)); q.s.prvni = i; q.s.polomer = (Math.min(130, Math.max(q.r, ven) + 6) * q.d) / kam.meritko
      }
    }
  }

  // ---- ovládání ----
  const B = new T.Vector3(), paprsek = new T.Raycaster(), rov = new T.Plane()
  const naObraz = (p: T.Vector3): [number, number, number] => { B.copy(p).project(kamera); return [(B.x * 0.5 + 0.5) * kam.sirka, (0.5 - B.y * 0.5) * kam.vyska, B.z] }
  const naRovinu = (x: number, y: number, vyska: number): T.Vector3 | null => {
    paprsek.setFromCamera(new T.Vector2((x / kam.sirka) * 2 - 1, 1 - (y / kam.vyska) * 2), kamera); rov.set(new T.Vector3(0, 1, 0), -vyska)
    const p = paprsek.ray.intersectPlane(rov, new T.Vector3()); return p && p.distanceTo(kamera.position) < 9000 ? p : null
  }
  type Pod = { co: 'uskupeni' | 'kontakt' | 'teleso' | 'cil' | 'vyska'; id: string }
  function podPrstem(x: number, y: number, dotyk: boolean): Pod | null {
    const vule = dotyk ? 30 : 16; let nej: Pod | null = null, d = 1e9
    const zkus = (p: T.Vector3, r: number, co: Pod['co'], id: string, sleva: number) => { const [a, b, h] = naObraz(p); if (h > 1) return; const q = Math.hypot(a - x, b - y); if (q < Math.max(vule, r) && q - sleva < d) { d = q - sleva; nej = { co, id } } }
    const px = (p: T.Vector3, r: number) => (r * kam.meritko) / Math.max(1, p.distanceTo(kamera.position))
    const v = z?.plan && nasi.find((n) => n.id === z!.vybrane)
    if (v && v.u.rozkaz?.typ === 'let') { zkus(uchyt, 0, 'vyska', v.id, 24); zkus(v3(v.u.rozkaz.kam), 0, 'cil', v.id, 14) }
    for (const n of nasi) zkus(n.p, px(n.p, flotily.get(n.id)?.polomer ?? 10), 'uskupeni', n.id, n.id === z?.vybrane ? 2 : 8)
    for (const c of kontakty) { zkus(c.kde, px(c.kde, flotily.get(c.id)?.polomer ?? 10), 'kontakt', c.id, 8); zkus(c.ted, 0, 'kontakt', c.id, 4) }
    if (nej) return nej
    const st = stitky?.podBodem(x, y, dotyk ? 8 : 2); if (st?.startsWith('t:')) return { co: 'teleso', id: st.slice(2) }
    if (st) return { co: nasi.some((n) => n.id === st) ? 'uskupeni' : 'kontakt', id: st }
    for (const t of z?.stav.telesa ?? []) if (t.druh !== 'slunce') { const p = v3(t.poloha); zkus(p, px(p, svet?.polomer(t.id, kamera.position) ?? t.polomer * M), 'teleso', t.id, 0) }
    if (!nej) { const k = stitky?.klicPod(x, y, 't', dotyk ? 8 : 2); if (k) return { co: 'teleso', id: k.slice(1) } }
    return nej
  }
  let tah: null | { co: 'cil' | 'vyska'; id: string; kam: Vec3; y0: number; h0: number } = null
  let cekaTah = false
  const vybrane = () => nasi.find((n) => n.id === z?.vybrane) ?? null
  const cilLetu = (): Vec3 | null => { const v = vybrane(); return v?.u.rozkaz?.typ === 'let' ? v.u.rozkaz.kam : null }
  const zaokr = (x: number) => Math.round(x * 20) / 20
  const VYSKA = 8
  function zmenVysku(o: number) { const v = vybrane(); if (!v || !z?.plan || pr) return; const k = cilLetu() ?? v.u.poloha; posli({ typ: 'kam', uskupeni: v.id, kam: [k[0], T.MathUtils.clamp(zaokr(k[1] + o), -VYSKA, VYSKA), k[2]], hotovo: true }) }
  function naMape(x: number, y: number): Vec3 | null { const v = vybrane(); if (!v) return null; const h = cilLetu()?.[1] ?? v.u.poloha[1], p = naRovinu(x, y, h * M); return p && Math.abs(p.x) < 33 * M && Math.abs(p.z) < 33 * M ? [zaokr(p.x / M), h, zaokr(p.z / M)] : null }
  function pripoj() {
    odpoj = pripojVstup(o.platno, {
      stisk(x, y, dotyk) {
        if (!z?.plan || pr) return 'nic'
        const p = podPrstem(x, y, dotyk); if (!p || (p.co !== 'cil' && p.co !== 'vyska' && !(p.co === 'uskupeni' && p.id === z.vybrane))) return 'nic'
        const v = vybrane()!, k = cilLetu() ?? v.u.poloha; tah = { co: p.co === 'vyska' ? 'vyska' : 'cil', id: v.id, kam: [...k] as Vec3, y0: y, h0: k[1] }; return 'tahni'
      },
      tahZacal() { o.platno.style.cursor = tah?.co === 'vyska' ? 'ns-resize' : 'grabbing' },
      tah(x, y) {
        if (!tah) return
        if (tah.co === 'vyska') { const m = kam.meritko / Math.max(1, kamera.position.distanceTo(v3(tah.kam))); tah.kam = [tah.kam[0], T.MathUtils.clamp(zaokr(tah.h0 + (tah.y0 - y) / m / M / Math.max(0.35, Math.cos(kam.je.sklon))), -VYSKA, VYSKA), tah.kam[2]] } else { const p = naRovinu(x, y, tah.h0 * M); if (p) tah.kam = [zaokr(T.MathUtils.clamp(p.x / M, -32, 32)), tah.h0, zaokr(T.MathUtils.clamp(p.z / M, -32, 32))] }
        cekaTah = true // předpověď se počítá nejvýš jednou za snímek
      },
      tahKonec(zrusit) { if (tah && !zrusit) posli({ typ: 'kam', uskupeni: tah.id, kam: tah.kam, hotovo: true }); tah = null; o.platno.style.cursor = '' },
      tuk(x, y, dotyk) {
        const p = podPrstem(x, y, dotyk)
        if (!p) { const k = z?.plan && !pr && !z.kontakt && !z.teleso ? naMape(x, y) : null; posli(k ? { typ: 'kam', uskupeni: z!.vybrane!, kam: k, hotovo: true } : { typ: 'prazdno' }); return }
        if (p.co === 'uskupeni') posli({ typ: 'uskupeni', id: p.id }); else if (p.co === 'kontakt') posli({ typ: 'kontakt', id: p.id }); else if (p.co === 'teleso') posli({ typ: 'teleso', id: p.id })
      },
      dvojtuk(x, y, dotyk) { const p = podPrstem(x, y, dotyk); if (p && p.co !== 'cil' && p.co !== 'vyska') api.kamera.na({ [p.co]: p.id }, true) },
      pravyTuk() { posli({ typ: 'prazdno' }) },
      najeti(x, y) { const p = podPrstem(x, y, false); o.platno.style.cursor = !p ? (z?.plan && !pr ? 'crosshair' : '') : p.co === 'vyska' ? 'ns-resize' : p.co === 'cil' ? 'grab' : 'pointer' },
      odjeti() {}, otoc: (x, y) => kam.otoc(x, y), posun: (x, y) => kam.posun(x, y), natoc: (u) => kam.natoc(u), pribliz: (k, x, y) => kam.pribliz(k, x, y),
      hladina: (h) => zmenVysku(h * 0.5), nadVybranym: (x, y) => { const p = z?.plan && podPrstem(x, y, false); return !!p && (p.co === 'cil' || p.co === 'vyska') },
    }, () => aktivni)
  }

  // ---- obraz ----
  let px = 1
  function velikost() {
    if (!aktivni) return
    const w = Math.max(1, o.kontejner.clientWidth), h = Math.max(1, o.kontejner.clientHeight); px = o.renderer.getPixelRatio(); kam.sirka = w; kam.vyska = h
    const W = Math.floor(w * px), H = Math.floor(h * px); for (const c of [pod, nad]) { c.u.uPlatno.value.set(W, H); c.u.uPx.value = px }
    // hloubkové efekty bojiště tu nemají co dělat, stačí záře a oko
    if (kvalita > 0) { post ??= new Post(o.renderer, sd); post.velikost(W, H, 1); post.optika.oko.set(0.9, 1.15); post.sila = 0.06 } else post?.uvolni()
  }
  /** Co z obrazu zakrývá rozhraní. */
  function zmerOkraje() {
    const k = o.kontejner.getBoundingClientRect(), spodek = document.querySelector('[data-spodek]')?.getBoundingClientRect(), hlava = document.querySelector('.sy-pruh')?.getBoundingClientRect()
    kam.okraje.dole = spodek?.height ? Math.min(kam.vyska * 0.6, k.bottom - spodek.top) : 40; if (hlava?.height) kam.okraje.nahore = hlava.bottom - k.top + 8
  }
  /** Koho má kamera za letu na očích: naši flotilu a nejbližšího soupeře, dokud je na dohled. */
  const DOHLED_KAMERY = 14 * M, /** šířka panelu vpravo */ VPRAVO = 320
  function sledovane(): T.Vector3[] {
    const v = vybrane() ?? nasi[0]; if (!v) return []
    const c = kontakty.filter((x) => !x.ztraceny && x.kde.distanceTo(v.p) < DOHLED_KAMERY).sort((a, b) => a.kde.distanceTo(v.p) - b.kde.distanceTo(v.p))[0]
    return c ? [v.p, c.kde] : [v.p]
  }
  let zaPopis = 0, minule = 0
  function snimek(dt: number, kresli = true) {
    if (!aktivni || !zije) return
    if (cekaTah) { cekaTah = false; if (tah) posli({ typ: 'kam', uskupeni: tah.id, kam: tah.kam, hotovo: false }) }
    const d = Math.min(dt, 0.2); cas += d; sd.uCas.value = cas
    // host krátí dlouhé snímky; hodina má trvat stejně i na pomalém stroji
    const ted = performance.now(), dh = kresli && dt >= 0.19 ? Math.min(0.6, Math.max(d, (ted - minule) / 1000)) : d; minule = ted
    if (pr && !pr.stoji) {
      pr.t = Math.min(1, pr.t + (dh * pr.rychlost) / DELKA_HODINY)
      const u = pr.z.udalosti; while (pr && pr.i < u.length && casUdalosti(u[pr.i], pr.z.pred) <= pr.t + 1e-6) { const e = u[pr.i++]; if (e.typ === 'kontakt' && e.novy) zasvit.set(e.id, 1); pr.o.onUdalost?.(e); if (pr?.stoji) break }
      pr?.o.onCas?.(pr.t); if (pr && !pr.stoji && pr.t >= 1 && pr.i >= u.length) dohraj()
    }
    prepocti(); srovnejFlotily()
    zmerOkraje(); if (pr && !pr.stoji && !kam.hrac) kam.drz(sledovane(), VPRAVO); kam.snimek(d); krokVln(d); posadFlotily(d); kresliCary(); popisDosah()
    const v = vybrane() ?? nasi[0]; if (v) { const s = rovina.u.uStred.value, q = 1 - Math.exp(-d * 5); s.x += (v.p.x - s.x) * q; s.y += (v.p.z - s.y) * q }
    rovina.u.uCas.value = cas; rovina.u.uSila.value = T.MathUtils.smoothstep(kam.je.vzdal, 60, 420); pod.u.uCas.value = nad.u.uCas.value = cas
    spol.uPx.value = kam.meritko * px; if (svet) { spol.uSlPoz.value.copy(svet.slunce); sd.uSlunce.value.copy(svet.slunce).sub(kam.je.cil).normalize() }
    { const s = st(); if (s) svet?.nastav(s) } svet?.snimek(d, kamera, cas, kam.meritko); nebe?.snimek(kamera, px)
    zaPopis -= d; if (zaPopis <= 0) { zaPopis = 0.1; popis() }
    stitky?.sleduj((id, b) => { const n = nasi.find((x) => x.id === id), c = !n && kontakty.find((x) => x.id === id); if (n) b.copy(n.p); else if (c) b.copy(c.kde) })
    stitky?.snimek(kamera, kam.sirka, kam.vyska, { x0: 8, y0: kam.okraje.nahore, x1: kam.sirka - 8, y1: kam.vyska - kam.okraje.dole - 6 }, d)
    if (!kresli) return
    const r = o.renderer; r.info.reset(); snimku++
    if (kvalita > 0 && post) post.vykresli(scena, kamera, snimku, d); else { r.setRenderTarget(null); r.render(scena, kamera) }
  }
  function popisDosah() {
    const v = z?.plan && !pr ? vybrane() : null, p = v && z!.predpovedi[v.id]
    if (!v || !p?.dosah || p.dosah.polomer <= 0.02) return dosah.postav(null)
    // řez koulí dosahu ve výšce, na které má uskupení být
    const s = v3(p.dosah.stred), R = p.dosah.polomer * M, h = T.MathUtils.clamp((cilLetu()?.[1] ?? p.dosah.stred[1]) * M, s.y - R * 0.8, s.y + R * 0.8), r = Math.sqrt(R * R - (h - s.y) ** 2)
    dosah.postav(s.setY(h), r)
  }
  function dohraj() {
    const p = pr; if (!p) return; pr = null
    for (const [id, d] of Object.entries(p.z.drahy)) if (p.z.po.uskupeni.some((u) => u.id === id && u.strana === 'hrac')) stopy.set(id, [...(stopy.get(id) ?? []), ...d.map(v3)].slice(-50))
    if (z) z = { ...z, stav: p.z.po, plan: false }; vlny = vlny.filter((v) => !v.nahled); prepocti(); p.hotovo()
  }

  /** Otočení, ze kterého věci zaplní obraz a planeta je k nám osvětlenou stranou. */
  function nejlepsiZaber(k: { p: T.Vector3; r: number }[]) {
    const pl = z?.stav.telesa.find((t) => t.druh === 'planeta'), sv = pl && svet ? svet.slunce.clone().sub(v3(pl.poloha)).normalize() : null, d = new T.Vector3()
    let nej = kam.zaramuj(k, 0.35, 0.6), cena = 1e9
    for (let i = 0; i < 24; i++) for (const sklon of [0.5, 0.72, 0.95]) {
      const az = (i / 24) * 6.28319 - 3.14159, p = kam.zaramuj(k, az, sklon); d.set(Math.sin(az) * Math.cos(sklon), Math.sin(sklon), Math.cos(az) * Math.cos(sklon))
      // svit 0,25 = osvětlené asi dvě třetiny kotouče; přímo zezadu by zas zmizel terminátor
      const svit = sv ? sv.dot(d) : 0.4, q = p.vzdal * (1 + 2.2 * Math.max(0, 0.25 - svit) + 0.3 * Math.max(0, svit - 0.85)) * (sklon > 0.9 ? 1.06 : 1); if (q < cena) { cena = q; nej = p }
    }
    return nej
  }
  const api: MapaSystemu = {
    get aktivni() { return aktivni },
    async otevrit(s, postup) {
      const muj = ++beh; if (!aktivni) { aktivni = true; o.prepnuto?.(true) } stitky ??= new Stitky(o.kontejner); stitky.ukaz(false); if (!styl) { styl = document.createElement('style'); styl.textContent = STYL; document.head.append(styl) }
      if (!odpoj) pripoj(); nebe ??= new Nebe(o.renderer); if (!nebe.skupina.parent) scena.add(nebe.skupina)
      velikost(); vlny = []; stopy.clear(); klicRozkazu.clear(); zasvit.clear(); z = { stav: s, vybrane: null, kontakt: null, teleso: null, predpovedi: {}, plan: false }
      if (svet && svet.id !== s.id + s.seed) { svet.znicit(); svet = null }
      if (!svet) { svet = postavSvet(o.renderer, s, kvalita, modely, spol, sum); scena.add(svet.skupina) }
      const casti = [nebe.nahraj(kvalita), svet.hotovo, ...['praporec', 'vladar', 'vichr', 'burgos', 'aragon', 'cadiz'].map((m) => modely.lod(m, 2))]; let h = 0; postup?.(0)
      await Promise.all(casti.map((p) => p.then(() => postup?.(++h / casti.length))))
      if (muj !== beh || !zije) return
      prepocti(); stitky.ukaz(true); api.kamera.cely(); kam.leti({ ...kam.chci }, true)
    },
    zavrit() { if (!aktivni) return; if (pr) dohraj(); aktivni = false; beh++; stitky?.ukaz(false); odpoj?.(); odpoj = null; post?.uvolni(); nebe?.zahod(); for (const f of flotily.values()) f.znicit(); flotily.clear(); for (const k of kuzely.values()) { k.sit.removeFromParent(); k.znicit() } kuzely.clear(); o.platno.style.cursor = ''; o.prepnuto?.(false) },
    ukazat(n) {
      z = n; prepocti()
      // změněný rozkaz pošle vlnu: je vidět, kdy ho kdo uvidí
      for (const x of nasi) { const k = JSON.stringify(x.u.rozkaz) + (x.u.tise ? 't' : ''), pred = klicRozkazu.get(x.id); klicRozkazu.set(x.id, k); if (!tah && !pr && n.plan && pred !== undefined && pred !== k && x.u.rozkaz && x.u.rozkaz.typ !== 'tise') vysli(x, true, x.u.tise ? 0.3 : 0.85) }
      zaPopis = 0
    },
    prehrat(zz, p) {
      if (pr) dohraj()
      kam.hrac = false
      return new Promise<void>((hotovo) => { pr = { z: zz, t: 0, i: 0, rychlost: p.rychlost, stoji: false, o: p, hotovo }; prepocti(); vlny = []; for (const n of nasi) if (n.u.rozkaz && !n.u.tise && n.u.rozkaz.typ !== 'tise') vysli(n, false, 0.9) })
    },
    nastavRychlost(r) { if (pr) pr.rychlost = r },
    preskocit() { const p = pr; if (!p) return; p.t = 1; while (p.i < p.z.udalosti.length) p.o.onUdalost?.(p.z.udalosti[p.i++]); dohraj() },
    pozastav(a) { if (pr) pr.stoji = a },
    kamera: {
      posun(dx, dy) { kam.posun(dx, dy) },
      cely() {
        const s = z?.stav; if (!s) return; prepocti(); zmerOkraje()
        const ven = new Set(z?.vychody ?? s.telesa.filter((t) => t.druh === 'majak' && t.vede).map((t) => t.id)), k = s.telesa.filter((t) => t.druh === 'planeta' || ven.has(t.id)).map((t) => ({ p: v3(t.poloha), r: Math.min(150, t.polomer * M * (/saturn/i.test(t.jmeno) ? 1.9 : 1)) }))
        for (const n of nasi) k.push({ p: n.p, r: 40 }); for (const c of kontakty) if (c.nejistota <= MOC_VELKY) k.push({ p: c.ted, r: 40 })
        kam.leti(nejlepsiZaber(k))
      },
      ramec(id, navic) {
        prepocti(); const v = vybrane() ?? nasi[0], c = kontakty.find((x) => x.id === id), t = navic?.teleso && z?.stav.telesa.find((x) => x.id === navic.teleso); if (!v) return
        // bez cíle řeči se jen srovná střed; když si hráč záběr nastavil sám, zůstane mu
        if (!c && !t && !navic?.bod) { if (!kam.hrac) kam.drz(sledovane(), VPRAVO); return }
        kam.leti(kam.zaramuj([{ p: v.p, r: 60 }, ...(c ? [{ p: c.kde, r: 60 }, { p: c.ted, r: 40 }] : []), ...(t ? [{ p: v3(t.poloha), r: t.polomer * M + 40 }] : []), ...(navic?.bod ? [{ p: v3(navic.bod), r: 60 }] : [])], kam.chci.az, kam.chci.sklon, { vpravo: VPRAVO, dole: 0 }))
      },
      na(co, blizko) {
        const najdi = (): T.Vector3 | null => co.bod ? v3(co.bod) : nasi.find((n) => n.id === co.uskupeni)?.p ?? kontakty.find((c) => c.id === co.kontakt)?.kde ?? null
        const t = co.teleso && z?.stav.telesa.find((x) => x.id === co.teleso); if (t) return kam.leti({ cil: v3(t.poloha), vzdal: Math.max(70, t.polomer * M * 6) })
        const p = najdi(); if (p) kam.leti({ cil: p, vzdal: blizko ? 42 : Math.min(kam.chci.vzdal, 620), sklon: blizko ? 0.38 : kam.chci.sklon }, false, co.bod ? null : najdi)
      },
    },
    on(f) { posluchaci.add(f); return () => posluchaci.delete(f) },
    snimek: (dt) => snimek(dt), velikost,
    nastavKvalitu(q) { if (q === kvalita) return; kvalita = q; velikost() },
    mereni: () => ({ volani: o.renderer.info.render.calls, trojuhelniky: o.renderer.info.render.triangles }),
    znicit() { api.zavrit(); zije = false; stitky?.znicit(); styl?.remove(); svet?.znicit(); nebe?.znicit(); post?.znicit(); rovina.znicit(); pod.znicit(); nad.znicit(); dosah.znicit(); sum.dispose() },
  }
  Object.assign(api, { zkouska: { krok: snimek, kam, kamera, scena, get pr() { return pr }, get vlny() { return vlny }, naObraz, v3, get nasi() { return nasi }, get kontakty() { return kontakty } } })
  return api
}
const cisty = (s: string) => s.replace(/[<>&]/g, '')

