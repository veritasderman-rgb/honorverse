/** Scéna: lodě, boj, svět, přehrávání záznamu a filmová kamera. Plánovací vrstva se připojuje přes Jeviste. */
import * as T from 'three'
import type { StavBitvy, Udalost, ZaznamKola } from '../jadro/typy'
import { Boj } from './boj/boj'
import { Cary } from './boj/cary'
import { Flotila } from './lode/flotila'
import { Modely } from './lode/modely'
import { flotilaMenu } from './menuflotila'
import { vytvorPlan } from './plan'
import { Post } from './post'
import { Prulet, Rezie } from './rezie'
import { sumovaTextura, vytvorSdilene } from './sdilene'
import type { Jeviste, PlanVrstva, Scena, UdalostSceny } from './smlouva'
import { Asteroidy } from './svet/asteroidy'
import { Obloha } from './svet/obloha'
import { Stanice3D } from './svet/stanice'

type Kval = 0 | 1 | 2
const NAZVY = ['nízká', 'střední', 'vysoká']

function odhadKvality(): Kval {
  const q = new URLSearchParams(location.search).get('kvalita')
  if (q === '0' || q === '1' || q === '2') return +q as Kval
  const mobil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900
  const pamet = (navigator as { deviceMemory?: number }).deviceMemory ?? (mobil ? 4 : 8), jader = navigator.hardwareConcurrency || 4
  if (mobil) return pamet <= 4 || jader < 6 ? 0 : 1
  return jader < 4 || pamet < 4 ? 1 : 2
}

interface Prehravani { z: ZaznamKola; t: number; i: number; film: boolean; onUdalost?: (u: Udalost) => void; onCas?: (t: number) => void; hotovo: () => void }

export function vytvorScenu(kontejner: HTMLElement): Scena {
  let kvalita: Kval = odhadKvality()
  const pevna = new URLSearchParams(location.search).has('kvalita')
  const vyhlazeni = kvalita === 0
  const renderer = new T.WebGLRenderer({ antialias: vyhlazeni, powerPreference: 'high-performance', stencil: false })
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12
  renderer.info.autoReset = false
  renderer.setClearColor(0x02040a, 1)
  const platno = renderer.domElement
  platno.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'
  if (getComputedStyle(kontejner).position === 'static') kontejner.style.position = 'relative'
  kontejner.prepend(platno)

  const scena = new T.Scene(), kamera = new T.PerspectiveCamera(45, 1, 2, 24000)
  kamera.position.set(420, 620, 1350); kamera.lookAt(0, 0, 0)
  const sd = vytvorSdilene(), sum = sumovaTextura(), modely = new Modely(), post = new Post(renderer)
  const zare = new Cary(sd), fl = new Flotila(sd, modely, sum, zare), stanice = new Stanice3D(sd, sum, modely)
  const obloha = new Obloha(renderer, sd, kvalita), asteroidy = new Asteroidy(sd, sum, modely)
  const boj = new Boj(sd, fl, stanice, sum, kvalita), rezie = new Rezie(fl, stanice), prulet = new Prulet(fl)
  // světla jen pro běžné materiály plánovací vrstvy
  const slunce = new T.DirectionalLight(0xffffff, 2), nebe = new T.HemisphereLight(0x8fb4d8, 0x20140c, 0.8)
  scena.add(slunce, nebe, obloha.skupina, asteroidy.skupina, stanice.skupina, fl.skupina, zare.sit, boj.skupina)
  fl.onPrilet = (s) => boj.prilet(s, cas)
  fl.navic = (z) => stanice.majaky(z, cas)
  fl.zvetseni = 2.5

  let cas = 0, rychlost = 1, snimku = 0, beh = 0, menuBezi = false, menuPalba = 1, zije = true, ztraceno = false
  let pr: Prehravani | null = null
  const posluchaci = new Set<(dt: number) => void>()

  // ---- rozlišení a kvalita ----
  let meritko = 1, px = 1, primo = false
  const zakladPx = () => Math.min(window.devicePixelRatio || 1, [1.25, 1.5, 2][kvalita])
  function velikost() {
    const w = Math.max(1, kontejner.clientWidth), h = Math.max(1, kontejner.clientHeight)
    px = Math.max(0.6, zakladPx() * meritko)
    renderer.setPixelRatio(px); renderer.setSize(w, h, false)
    kamera.aspect = w / h
    // na výšku zůstane bojiště vidět do šířky
    kamera.updateProjectionMatrix()
    const W = Math.floor(w * px), H = Math.floor(h * px)
    primo = kvalita === 0 && vyhlazeni
    if (primo) post.uvolni(); else post.velikost(W, H, kvalita === 2 ? 4 : kvalita === 1 ? 2 : 0, kvalita === 2 ? 5 : kvalita === 1 ? 4 : 0)
  }
  const ro = new ResizeObserver(() => velikost()); ro.observe(kontejner)

  const jeviste: Jeviste = {
    scena, kamera, renderer, platno,
    kazdySnimek(f) { posluchaci.add(f); return () => posluchaci.delete(f) },
    svazVeScene(id) { const s = fl.podle.get(id); return s ? { poloha: s.poloha, polomer: s.polomer, viditelny: s.vid > 0.3 && s.zivych > 0 } : null },
    kvalita,
  }
  velikost()
  const plan: PlanVrstva = vytvorPlan(jeviste)

  function nastavKvalitu(q: Kval) { kvalita = q; jeviste.kvalita = q; boj.nastavKvalitu(q); velikost() }
  // měření: okna po 2 s, ubírá rychle, přidává nejvýš jednou
  let fps = 60, okno = 0, oknoSnimku = 0, spatne = 0, dobre = 0, pridano = false, rozjezd = 3, predUbranim = 0, strop30 = false
  function hlidej(dt: number) {
    okno += dt; oknoSnimku++
    if (okno < 1.5) return
    fps = oknoSnimku / okno; okno = 0; oknoSnimku = 0
    if (pevna || strop30 || document.hidden) return
    if (rozjezd > 0) { rozjezd--; return }
    if (fps < 40) { spatne++; dobre = 0 } else if (fps > 56) { dobre++; spatne = 0 } else { spatne = 0; dobre = 0 }
    if (spatne >= 2) {
      spatne = 0; rozjezd = 1
      // úsporný režim telefonu drží 30 snímků: ubírání nepomáhá, vrať ostrost a nech to být
      if (predUbranim && fps < predUbranim * 1.1 && Math.abs(fps - 30) < 2.5) { strop30 = true; meritko = 1; velikost(); return }
      predUbranim = fps
      if (meritko > 0.72) { meritko *= 0.84; velikost() } else if (kvalita > 0) { meritko = 1; nastavKvalitu((kvalita - 1) as Kval) }
    } else if (dobre >= 8 && !pridano && meritko < 1) { pridano = true; dobre = 0; meritko = Math.min(1, meritko / 0.84); velikost() }
  }

  // ---- přehrávání ----
  function dohraj(preskok: boolean) {
    const p = pr; if (!p) return
    pr = null
    if (preskok) { boj.smaz(false); fl.srovnej(p.z.po, true, cas); stanice.srovnej(p.z.po, true); p.onCas?.(p.z.delka) }
    fl.zvetseni = 2.5
    if (p.film) plan.ovladani(true)
    p.hotovo()
  }
  function krokPrehravani(dt: number) {
    const p = pr!, u = p.z.udalosti
    p.t = Math.min(p.z.delka, p.t + dt)
    while (p.i < u.length && u[p.i].t <= p.t + 1e-6) {
      const e = u[p.i++]
      boj.udalost(e, e.t, cas)
      if (e.typ === 'stanice') stanice.nastavDrzitele(e.drzi)
      p.onUdalost?.(e)
      if (pr !== p) return
    }
    p.onCas?.(p.t)
  }

  // ---- smyčka ----
  let minule = performance.now(), zadost = 0
  function smycka(ted: number) {
    if (!zije) return
    zadost = requestAnimationFrame(smycka)
    const surove = (ted - minule) / 1000; minule = ted
    snimek(Math.min(0.2, Math.max(0, surove)))
    if (surove < 1) hlidej(surove)
  }
  function snimek(dt: number, kresli = true) {
    const dts = dt * (pr ? rychlost : 1)
    cas += dts; sd.uCas.value = cas; boj.rychlost = pr ? rychlost : 1
    if (pr) krokPrehravani(dts)
    fl.krok(dts, pr ? pr.t : null, cas)
    if (menuBezi) zivoMenu(dt)
    if (pr?.film) rezie.snimek(kamera, dt, pr.t, rychlost, boj.otres, boj.otresKde)
    else if (menuBezi) prulet.snimek(kamera, dt)
    for (const f of posluchaci) f(dt)
    posunStred(dt)
    kamera.updateMatrixWorld()
    const vyska = renderer.domElement.height
    sd.uPx.value = (2 * Math.tan((kamera.fov * Math.PI) / 360)) / vyska
    slunce.position.copy(sd.uSlunce.value).multiplyScalar(1000)
    boj.krok(cas, dts); obloha.snimek(kamera, cas, px); stanice.snimek(kamera, dts, cas, boj.zablesky)
    fl.vykresli(kamera, vyska, cas, kvalita)
    if (ztraceno || !kresli) return void (pr && pr.t >= pr.z.delka - 1e-6 && dohraj(false))
    renderer.info.reset(); snimku++
    if (primo) { renderer.setRenderTarget(null); renderer.render(scena, kamera) } else post.vykresli(scena, kamera, snimku)
    // až po vykreslení, aby konec kola neviděl nedokreslený stav
    if (pr && pr.t >= pr.z.delka - 1e-6) dohraj(false)
  }

  // ---- spodní lišta zakrývá kus obrazu: ve filmu se střed záběru posune nad ni ----
  let posunuto = 0
  function posunStred(dt: number) {
    const w = kontejner.clientWidth, h = kontejner.clientHeight, dole = w < 700 ? 240 : 190
    const cil = pr?.film ? Math.min(0.2, (dole - 45) / 2 / Math.max(1, h)) : 0
    rezie.posun = posunuto
    if (Math.abs(cil - posunuto) < 0.0005 && posunuto === cil) return
    posunuto = Math.abs(cil - posunuto) < 0.002 ? cil : posunuto + (cil - posunuto) * (1 - Math.exp(-dt * 6))
    if (posunuto === 0) kamera.clearViewOffset(); else kamera.setViewOffset(w, h, 0, posunuto * h, w, h)
  }

  // ---- menu ----
  function zivoMenu(dt: number) {
    menuPalba -= dt; if (menuPalba > 0) return
    menuPalba = 0.5 + Math.random() * 0.9
    const h = ['h1', 'h2', 'h3'], s = ['s1', 's2', 's3', 's4'], n = (a: string[]) => a[(Math.random() * a.length) | 0], z = Math.random() < 0.5
    boj.udalost({ typ: 'palba', t: 0, od: z ? n(h) : n(s), na: z ? n(s) : n(h), zbran: 'paprsek', pocet: 3, zasah: 0.35, smer: 'celo', let: 0, sestreleno: 0 }, 0, cas)
  }

  // ---- ztráta kontextu ----
  platno.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ztraceno = true })
  platno.addEventListener('webglcontextrestored', () => { ztraceno = false; velikost(); void obloha.nastav(obloha.tema.obloha - 1, kvalita) })

  async function postav(st: StavBitvy, muj: number, postup?: (p: number) => void) {
    boj.smaz(true)
    const svet = Promise.all([obloha.nastav(st.seed, kvalita), asteroidy.nastav(st.pole, kvalita)])
    const zadna = st.stanice.sekce.length === 0
    stanice.viditelna(!zadna)
    let a = 0, b = 0; const hlas = () => { if (muj === beh) postup?.(0.8 * a + 0.2 * b) }
    await Promise.all([fl.zaloz(st, (p) => { a = p; hlas() }), Promise.all([svet, zadna ? null : stanice.nastav(st)]).then(() => { b = 1; hlas() })])
    if (muj === beh) postup?.(1)
  }

  zadost = requestAnimationFrame(smycka)

  const api: Scena = {
    async zalozit(st, postup) { const muj = ++beh; menuBezi = false; fl.tah = 0; if (pr) dohraj(true); await postav(st, muj, postup) },
    ukazat(st) {
      if (pr) dohraj(true)
      fl.srovnej(st, st.svazy.some((z) => { const s = fl.podle.get(z.id); return !!s && s.vid > 0 && s.poloha.distanceTo(new T.Vector3(...z.poloha)) > 120 }), cas); stanice.srovnej(st, false)
    },
    prehrat(z, o) {
      if (pr) dohraj(true)
      return new Promise<void>((hotovo) => {
        rychlost = o.rychlost; plan.ukazat(null)
        boj.smaz(false); fl.nactiZaznam(z, cas); stanice.srovnej(z.pred, false)
        for (const s of z.po.stanice.sekce) if (s.trup > 0) stanice.cilSekce(s.id, s.trup / s.max)
        boj.ulomky.uklid((j) => fl.zivy[j] === 1)
        pr = { z, t: 0, i: 0, film: o.film, onUdalost: o.onUdalost, onCas: o.onCas, hotovo }
        plan.ovladani(!o.film)
        if (o.film) { fl.zvetseni = 1.8; rezie.zacni(z, kamera) }
      })
    },
    nastavRychlost(r) { rychlost = Math.max(0, r) },
    preskocit() { if (pr) dohraj(true) },
    plan(p) { plan.ukazat(p) },
    kamera: { naSvaz: (id) => plan.kamera.naSvaz(id), prehled: () => plan.kamera.prehled(), zboku: () => plan.kamera.zboku(), shora: () => plan.kamera.shora() },
    on: (f: (u: UdalostSceny) => void) => plan.on(f),
    menu(zapnout) {
      if (zapnout === menuBezi) return
      if (zapnout) { const muj = ++beh; if (pr) dohraj(true); plan.ukazat(null); plan.ovladani(false); menuBezi = true; fl.tah = 0.55; void postav(flotilaMenu(kvalita), muj) } else { menuBezi = false; fl.tah = 0; plan.ovladani(true) }
    },
    mereni: () => ({ fps: Math.round(fps), volani: renderer.info.render.calls, trojuhelniky: renderer.info.render.triangles, kvalita: `${NAZVY[kvalita]} · ${Math.round(px * 100)} %` }),
    znicit() {
      zije = false; cancelAnimationFrame(zadost); ro.disconnect(); if (pr) dohraj(true)
      plan.znicit(); boj.znicit(); fl.znicit(); zare.znicit(); stanice.znicit(); asteroidy.znicit(); obloha.znicit(); post.znicit(); sum.dispose(); renderer.dispose(); platno.remove()
    },
  }
  // háčky pro zkušební stránku
  Object.assign(api, { zkouska: { fl, boj, rezie, prulet, kamera, obloha, stanice, renderer, posluchaci, snimek, zastav: () => { zije = false; cancelAnimationFrame(zadost) }, cas: () => cas, prehravani: () => pr } })
  return api
}
