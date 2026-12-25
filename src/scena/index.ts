/** Scéna: lodě, boj, svět, přehrávání záznamu a filmová kamera. Plánovací vrstva se připojuje přes Jeviste. */
import * as T from 'three'
import type { Misto, StavBitvy, Udalost, ZaznamKola } from '../jadro/typy'
import { Boj } from './boj/boj'
import { Cary } from './boj/cary'
import { Flotila } from './lode/flotila'
import { Modely } from './lode/modely'
import { flotilaMenu } from './menuflotila'
import { vytvorPlan } from './plan'
import { Post } from './post'
import { Prulet, Rezie } from './rezie'
import { platovaTextura, sumovaTextura, vytvorSdilene } from './sdilene'
import type { Jeviste, PlanVrstva, Scena, UdalostSceny } from './smlouva'
import { Asteroidy } from './svet/asteroidy'
import { Obloha } from './svet/obloha'
import { Opar } from './svet/opar'
import { Stiny } from './svet/stiny'
import { Stanice3D } from './svet/stanice'

type Kval = 0 | 1 | 2
const NAZVY = ['nízká', 'střední', 'vysoká']
/** Barevná korekce podle místa: odstín stínů, odstín světel. Stíny studené, světla teplá, vždy jen náznakem. */
const KOREKCE: Record<Misto, [number[], number[]]> = {
  zeme: [[0.92, 0.98, 1.12], [1.05, 1.0, 0.94]], mars: [[0.96, 0.96, 1.08], [1.08, 0.99, 0.88]],
  jupiter: [[0.94, 0.97, 1.08], [1.07, 1.0, 0.89]], saturn: [[0.92, 0.98, 1.09], [1.06, 1.01, 0.9]],
}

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
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0
  renderer.info.autoReset = false
  renderer.setClearColor(0x02040a, 1)
  const platno = renderer.domElement
  platno.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'
  if (getComputedStyle(kontejner).position === 'static') kontejner.style.position = 'relative'
  kontejner.prepend(platno)

  const scena = new T.Scene(), kamera = new T.PerspectiveCamera(45, 1, 2, 24000)
  kamera.position.set(420, 620, 1350); kamera.lookAt(0, 0, 0)
  const sd = vytvorSdilene(), sum = sumovaTextura(), modely = new Modely(), post = new Post(renderer)
  const plechy = { hrac: { value: platovaTextura() as T.Texture }, souper: { value: platovaTextura() as T.Texture } }, stiny = new Stiny(renderer, sd)
  const zare = new Cary(sd), fl = new Flotila(sd, modely, sum, plechy, zare, stiny, kvalita), stanice = new Stanice3D(sd, sum, plechy.hrac, modely, stiny, kvalita)
  // obloha má vlastní barvu slunce, aby síla světla na trupech neměnila planetu
  const obloha = new Obloha(renderer, { ...sd, uSlunceBarva: { value: new T.Color() } }, kvalita), asteroidy = new Asteroidy(sd, sum, modely, stiny, kvalita), opar = new Opar(sd, sum, kvalita)
  const boj = new Boj(sd, fl, stanice, sum, kvalita), rezie = new Rezie(fl, stanice, sd.uSlunce.value), prulet = new Prulet(fl)
  // světla jen pro běžné materiály plánovací vrstvy
  const slunce = new T.DirectionalLight(0xffffff, 2), nebe = new T.HemisphereLight(0x8fb4d8, 0x20140c, 0.8)
  scena.add(slunce, nebe, obloha.skupina, asteroidy.skupina, opar.sit, stanice.skupina, fl.skupina, zare.sit, boj.skupina)
  fl.onPrilet = (s) => boj.prilet(s, cas)
  fl.navic = (z) => stanice.majaky(z, cas)
  fl.zvetseni = 2.5

  let cas = 0, rychlost = 1, snimku = 0, beh = 0, menuBezi = false, menuPalba = 1, zije = true, ztraceno = false
  let pr: Prehravani | null = null
  let doznivani = false
  const konecDoznivani = () => { if (doznivani) { doznivani = false; plan.ovladani(true) } }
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
    if (primo) post.uvolni(); else post.velikost(W, H, kvalita)
    if (stiny.zapnuto !== (kvalita === 2)) stiny.nastav(kvalita === 2 ? 2048 : 0)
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

  function nastavKvalitu(q: Kval) { kvalita = q; jeviste.kvalita = q; boj.nastavKvalitu(q); fl.nastavKvalitu(q); stanice.nastavKvalitu(q); asteroidy.nastavKvalitu(q); opar.nastavKvalitu(q); obloha.nastavKvalitu(q); velikost() }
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
    // po kole kamera pomalu odjede na celek obou flotil a čeká, než začne další plánování
    plan.ovladani(false); doznivani = true; rezie.zacniOdjezd(kamera)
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
    // dlouhé pauzy jsou brzda prohlížeče (skrytá karta), ne slabá grafika
    if (surove < 0.2 && !document.hidden) hlidej(surove)
  }
  function snimek(dt: number, kresli = true) {
    const dts = dt * (pr ? rychlost : 1)
    cas += dts; sd.uCas.value = cas; boj.rychlost = pr ? rychlost : 1
    if (pr) krokPrehravani(dts)
    fl.krok(dts, pr ? pr.t : null, cas)
    if (menuBezi) zivoMenu(dt)
    if (pr?.film) rezie.snimek(kamera, dt, pr.t, rychlost, boj.otres, boj.otresKde)
    else if (menuBezi) prulet.snimek(kamera, dt)
    else if (doznivani) rezie.odjezd(kamera, dt)
    for (const f of posluchaci) f(dt)
    posunStred(dt)
    kamera.updateMatrixWorld()
    const vyska = renderer.domElement.height
    sd.uPx.value = (2 * Math.tan((kamera.fov * Math.PI) / 360)) / vyska
    osvetli()
    boj.krok(cas, dts); obloha.snimek(kamera, cas, px); stanice.snimek(kamera, dts, cas, boj.zablesky)
    if (stiny.zapnuto && kresli) { const d = ohnisko(); stiny.zamer(bod.copy(kamera.position).addScaledVector(smerK, d * 0.92), Math.min(860, Math.max(100, d * 0.62))) }
    fl.vykresli(kamera, vyska, cas, kvalita)
    if (ztraceno || !kresli) return void (pr && pr.t >= pr.z.delka - 1e-6 && dohraj(false))
    renderer.info.reset(); snimku++
    stiny.vykresli(); nastavOptiku()
    if (primo) { renderer.setRenderTarget(null); renderer.render(scena, kamera) } else post.vykresli(scena, kamera, snimku, dt)
    // až po vykreslení, aby konec kola neviděl nedokreslený stav
    if (pr && pr.t >= pr.z.delka - 1e-6) dohraj(false)
  }

  // ---- spodní lišta zakrývá kus obrazu: ve filmu se střed záběru posune nad ni ----
  let posunuto = 0
  function posunStred(dt: number) {
    const w = kontejner.clientWidth, h = kontejner.clientHeight, dole = w < 700 ? 240 : 190
    const cil = pr?.film ? Math.min(0.2, (dole - 45) / 2 / Math.max(1, h)) : doznivani ? 0.15 : 0
    rezie.posun = posunuto
    if (Math.abs(cil - posunuto) < 0.0005 && posunuto === cil) return
    posunuto = Math.abs(cil - posunuto) < 0.002 ? cil : posunuto + (cil - posunuto) * (1 - Math.exp(-dt * 6))
    if (posunuto === 0) kamera.clearViewOffset(); else kamera.setViewOffset(w, h, 0, posunuto * h, w, h)
  }

  // ---- světlo a optika podle místa ----
  const smerK = new T.Vector3(), bod = new T.Vector3(), barvaA = new T.Color(), barvaB = new T.Color(0.75, 0.8, 0.85)
  function osvetli() {
    const t = obloha.tema
    sd.uSlunce.value.copy(t.slunce).normalize()
    // teplejší a silnější, než je na obloze: kontrast dělá prostor
    sd.uSlunceBarva.value.setHex(t.barvaSlunce).multiplyScalar(4.1); sd.uSlunceBarva.value.g *= 0.93; sd.uSlunceBarva.value.b *= 0.80
    // skutečný odraz osvětlené části planety; dolní mez drží stinnou stranu trupů čitelnou
    sd.uPlanSmer.value.copy(obloha.odraz.smer)
    const p = sd.uPlanBarva.value.copy(obloha.odraz.barva).multiplyScalar(4.1), jas = p.r * 0.3 + p.g * 0.55 + p.b * 0.15
    if (jas < 0.075) p.lerp(barvaA.setHex(t.atmosfera).lerp(barvaB, 0.3).multiplyScalar(0.2), 1 - jas / 0.075)
    else if (jas > 0.3) p.multiplyScalar(0.3 / jas)
    slunce.position.copy(sd.uSlunce.value).multiplyScalar(1000)
  }
  /** Na jakou vzdálenost se kamera dívá (kvůli stínům). */
  function ohnisko() {
    kamera.getWorldDirection(smerK)
    if (pr?.film) return Math.max(60, rezie.vzdalenost)
    const y = smerK.y < -0.12 ? kamera.position.y / -smerK.y : 1e9
    return Math.max(120, Math.min(1250, y > 0 ? y : 1e9, kamera.position.length() + 80))
  }
  function nastavOptiku() {
    const o = post.optika, k = KOREKCE[obloha.misto] ?? KOREKCE.zeme
    o.stiny.setRGB(k[0][0], k[0][1], k[0][2]); o.svetla.setRGB(k[1][0], k[1][1], k[1][2])
    if (kvalita < 2) return
    const s = sd.uSlunce.value, pred = smerK.copy(s).dot(kamera.getWorldDirection(bod))
    bod.copy(kamera.position).addScaledVector(s, 1000).project(kamera); o.slunce.set(bod.x * 0.5 + 0.5, bod.y * 0.5 + 0.5)
    o.paprsky = pred > 0 ? 0.85 * obloha.slunceVidet * (1 - T.MathUtils.smoothstep(Math.max(Math.abs(bod.x), Math.abs(bod.y)), 0.95, 1.35)) : 0
    const f = 2 * Math.tan((kamera.fov * Math.PI) / 360)
    for (let i = 0; i < 3; i++) {
      const w = boj.vlny[boj.vlny.length - 1 - i], v = o.vlny[i]; v.w = 0
      if (!w || cas < w.t0) continue
      const u = (cas - w.t0) / w.trva, d = w.p.distanceTo(kamera.position)
      bod.copy(w.p).project(kamera); if (bod.z > 1 || u > 1) continue
      const R = (w.r * (1 - Math.pow(1 - u, 2.2))) / (d * f)
      v.set(bod.x * 0.5 + 0.5, bod.y * 0.5 + 0.5, R, 0.030 * w.sila * Math.pow(1 - u, 1.3) * Math.min(1, R * 5))
    }
    o.ostrost.set(rezie.vzdalenost, rezie.vzdalenost * 0.4, pr?.film ? rezie.hloubka : 0)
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
  platno.addEventListener('webglcontextrestored', () => { ztraceno = false; velikost(); void obloha.nastav(obloha.misto, kvalita) })

  async function postav(st: StavBitvy, muj: number, postup?: (p: number) => void) {
    boj.smaz(true)
    const svet = Promise.all([obloha.nastav(st.misto, kvalita), asteroidy.nastav(st.pole, kvalita)])
    const zadna = st.stanice.sekce.length === 0
    stanice.viditelna(!zadna); opar.nastav(st.pole, kvalita, true)
    let a = 0, b = 0; const hlas = () => { if (muj === beh) postup?.(0.8 * a + 0.2 * b) }
    await Promise.all([fl.zaloz(st, (p) => { a = p; hlas() }), Promise.all([svet, zadna ? null : stanice.nastav(st)]).then(() => { b = 1; hlas() })])
    if (muj === beh) postup?.(1)
  }

  zadost = requestAnimationFrame(smycka)
  // textury povrchů dojedou na pozadí
  const povrch = (j: string) => new T.TextureLoader().loadAsync((import.meta.env?.BASE_URL ?? '/') + 'povrch/' + j).then((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t }, () => null)
  for (const [s, j] of [['hrac', 'panel-a.jpg'], ['souper', 'panel-b.jpg']] as const) void povrch(j).then((t) => { if (t && zije) { plechy[s].value.dispose(); plechy[s].value = t } })
  void Promise.all([povrch('kamen.jpg'), povrch('kamen-n.jpg')]).then(([b, n]) => { if (b && n && zije) { b.colorSpace = T.SRGBColorSpace; asteroidy.textury(b, n) } })

  const api: Scena = {
    async zalozit(st, postup) { const muj = ++beh; konecDoznivani(); menuBezi = false; fl.tah = 0; if (pr) dohraj(true); await postav(st, muj, postup) },
    ukazat(st) {
      if (pr) dohraj(true)
      fl.srovnej(st, st.svazy.some((z) => { const s = fl.podle.get(z.id); return !!s && s.vid > 0 && s.poloha.distanceTo(new T.Vector3(...z.poloha)) > 120 }), cas); stanice.srovnej(st, false)
    },
    prehrat(z, o) {
      if (pr) dohraj(true)
      return new Promise<void>((hotovo) => {
        rychlost = o.rychlost; plan.ukazat(null); konecDoznivani()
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
    plan(p) { if (p) konecDoznivani(); plan.ukazat(p) },
    kamera: { naSvaz: (id) => { konecDoznivani(); plan.kamera.naSvaz(id) }, prehled: () => { konecDoznivani(); plan.kamera.prehled() }, zboku: () => { konecDoznivani(); plan.kamera.zboku() }, shora: () => { konecDoznivani(); plan.kamera.shora() } },
    on: (f: (u: UdalostSceny) => void) => plan.on(f),
    menu(zapnout, misto) {
      if (zapnout && menuBezi) { if (misto && misto !== obloha.misto) void obloha.nastav(misto, kvalita); return }
      if (zapnout === menuBezi) return
      konecDoznivani()
      if (zapnout) { const muj = ++beh; if (pr) dohraj(true); plan.ukazat(null); plan.ovladani(false); menuBezi = true; fl.tah = 0.55; void postav({ ...flotilaMenu(kvalita), misto: misto ?? 'zeme' }, muj) } else { menuBezi = false; fl.tah = 0; plan.ovladani(true) }
    },
    mereni: () => ({ fps: Math.round(fps), volani: renderer.info.render.calls, trojuhelniky: renderer.info.render.triangles, kvalita: `${NAZVY[kvalita]} · ${Math.round(px * 100)} %` }),
    znicit() {
      zije = false; cancelAnimationFrame(zadost); ro.disconnect(); if (pr) dohraj(true)
      plan.znicit(); boj.znicit(); fl.znicit(); zare.znicit(); stanice.znicit(); asteroidy.znicit(); obloha.znicit(); post.znicit(); opar.znicit(); stiny.znicit(); plechy.hrac.value.dispose(); plechy.souper.value.dispose(); sum.dispose(); renderer.dispose(); platno.remove()
    },
  }
  // háčky pro zkušební stránku
  Object.assign(api, { zkouska: { fl, boj, post, sd, stiny, rezie, prulet, kamera, obloha, stanice, renderer, posluchaci, snimek, zastav: () => { zije = false; cancelAnimationFrame(zadost) }, cas: () => cas, prehravani: () => pr } })
  return api
}
