/** Scéna: lodě, boj, svět, přehrávání záznamu a filmová kamera. Plánovací vrstva se připojuje přes Jeviste. */
import type { MapaSystemu } from './system/smlouva'
import * as T from 'three'
import type { Misto, StavBitvy, Udalost, ZaznamKola } from '../jadro/typy'
import { kdeOdKamery } from '../zvuk/mix'
import { Boj, KONEC_PEVNOSTI } from './boj/boj'
import { Fyzika } from './fyzika/fyzika'
import { Castice, PROUDU } from './fyzika/castice'
import { Cary } from './boj/cary'
import { Flotila } from './lode/flotila'
import { Jmena } from './lode/jmena'
import { StitkyLodi } from './lode/stitkylodi'
import { Modely } from './lode/modely'
import { EFEKTY } from './efekty'
import { flotilaMenu } from './menuflotila'
import { vytvorPlan } from './plan'
import { Popisky } from './plan/popisky'
import { Post } from './post'
import { Prulet, Rezie } from './rezie'
import { platovaTextura, sumovaTextura, vytvorSdilene } from './sdilene'
import type { Jeviste, PlanVrstva, Scena, UdalostSceny } from './smlouva'
import { Asteroidy } from './svet/asteroidy'
import { Obloha } from './svet/obloha'
import { Objem } from './svet/objem'
import { Opar } from './svet/opar'
import { Sonda } from './svet/sonda'
import { Stiny } from './svet/stiny'
import { zadaniNebe } from './svet/nebe'
import { smerSlunceZ, ZADANI } from './svet/planeta'
import { Stanice3D } from './svet/stanice'
import { Prach } from './svet/prach'
import { Pruchod } from './svet/zona'
import { POSUN, Zabery, type DruhZaberu } from './zabery'
import { bodyNizke, kvalitaGrafiky } from './kvalita'

type Kval = 0 | 1 | 2
const NAZVY = ['nízká', 'střední', 'vysoká']
/** Barevná korekce podle místa: odstín stínů, odstín světel. Stíny studené, světla teplá, vždy jen náznakem. */
const KOREKCE: Record<Misto, [number[], number[]]> = {
  zeme: [[0.95, 0.99, 1.07], [1.03, 1.0, 0.95]], mars: [[0.96, 0.96, 1.08], [1.08, 0.99, 0.88]],
  jupiter: [[0.94, 0.97, 1.08], [1.07, 1.0, 0.89]], saturn: [[0.92, 0.98, 1.09], [1.06, 1.01, 0.9]],
}

function odhadKvality(): Kval {
  const q = new URLSearchParams(location.search).get('kvalita')
  if (q === '0' || q === '1' || q === '2') return +q as Kval
  const mobil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900
  const pamet = (navigator as { deviceMemory?: number }).deviceMemory ?? (mobil ? 4 : 8), jader = navigator.hardwareConcurrency || 4
  const cip = kvalitaGrafiky(jmenoCipu())
  if (mobil) return cip === 0 || pamet <= 4 || jader < 6 ? 0 : 1
  return cip ?? (jader < 4 || pamet < 4 ? 1 : 2)
}
function jmenoCipu(): string {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return ''
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const jmeno = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return jmeno
}

interface Prehravani { z: ZaznamKola; t: number; i: number; film: boolean; onUdalost?: (u: Udalost) => void; onCas?: (t: number) => void; hotovo: () => void; /** kdy (v čase kola) opravdu skončit: po posledním kole se nechá doznít výbuch nebo přílet */ konec: number; dohra: boolean }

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
  const sd = vytvorSdilene(), sum = sumovaTextura(), modely = new Modely(), post = new Post(renderer, sd)
  const plechy = { hrac: { value: platovaTextura() as T.Texture }, souper: { value: platovaTextura() as T.Texture } }, stiny = new Stiny(renderer, sd)
  const zare = new Cary(sd), fl = new Flotila(sd, modely, sum, plechy, zare, stiny, kvalita), stanice = new Stanice3D(sd, sum, plechy.hrac, modely, stiny, kvalita)
  // obloha má vlastní barvu slunce, aby síla světla na trupech neměnila planetu
  const obloha = new Obloha(renderer, { ...sd, uSlunceBarva: { value: new T.Color() } }, kvalita), asteroidy = new Asteroidy(sd, sum, modely, stiny, kvalita), opar = new Opar(sd, sum, kvalita)
  // objemové mraky a krychle okolí: jen kvalita 2, vypnout jdou v efekty.ts
  const objem = new Objem(sd, obloha.stin), sonda = new Sonda(renderer, sd, obloha.nebe, obloha.planeta.sit, [obloha.uN.uInvP, obloha.planeta.uniformy.uInvP as { value: T.Matrix4 }]); post.objem = objem; sonda.mlhovina = () => obloha.mlhovina
  const prach = new Prach(sd, kvalita), pruchod = new Pruchod(sd, sum, plechy.hrac, modely, stiny, kvalita)
  const fyzika = new Fyzika(sd, fl, stanice, asteroidy, kvalita), boj = new Boj(sd, fl, stanice, sum, kvalita, fyzika), rezie = new Rezie(fl, stanice, sd.uSlunce.value), prulet = new Prulet(fl), zabery = new Zabery(fl, boj, obloha)
  stanice.obaly = boj.obaly; boj.onPruchod = (x) => pruchod.zableskni(x); rezie.pruchod = pruchod
  // světla jen pro běžné materiály plánovací vrstvy
  const slunce = new T.DirectionalLight(0xffffff, 2), nebe = new T.HemisphereLight(0x8fb4d8, 0x20140c, 0.8)
  scena.add(prach.sit, slunce, nebe, obloha.skupina, asteroidy.skupina, opar.sit, stanice.skupina, pruchod.skupina, fl.skupina, zare.sit, boj.skupina)
  fl.onPrilet = (s) => boj.prilet(s, cas)
  fl.onOdlet = (s) => { const z = pruchod.zona, u = z && s.poloha.distanceTo(z.poloha) < z.polomer * 1.6 + s.polomer ? z.poloha : null; boj.odlet(s, cas, u) }
  fl.navic = (z) => { stanice.majaky(z, cas); pruchod.svetla(z, cas) }
  fl.zvetseni = 2.5

  let cas = 0, rychlost = 1, snimku = 0, beh = 0, menuBezi = false, zaberBezi = false, menuPalba = 1, zije = true, ztraceno = false
  let pr: Prehravani | null = null
  let doznivani = false
  const konecDoznivani = () => { if (doznivani) { doznivani = false; plan.ovladani(true) } }
  const posluchaci = new Set<(dt: number) => void>()

  // ---- rozlišení a kvalita ----
  let meritko = 1, px = 1, primo = false
  const zakladPx = () => Math.min(window.devicePixelRatio || 1, [1.25, 1.5, 2][kvalita])
  /** mapa systému; dokud je aktivní, kreslí místo bojiště */
  let mapaS: MapaSystemu | null = null
  function velikost() {
    const w = Math.max(1, kontejner.clientWidth), h = Math.max(1, kontejner.clientHeight)
    const zaklad = kvalita === 0 ? bodyNizke(w, h, window.devicePixelRatio) : zakladPx()
    px = Math.max(0.55, zaklad * meritko)
    renderer.setPixelRatio(px); renderer.setSize(w, h, false)
    kamera.aspect = w / h
    // na výšku zůstane bojiště vidět do šířky
    kamera.updateProjectionMatrix()
    const W = Math.floor(w * px), H = Math.floor(h * px)
    primo = kvalita === 0 && vyhlazeni
    if (primo) post.uvolni(); else if (!mapaS?.aktivni) post.velikost(W, H, kvalita)
    if (stiny.zapnuto !== (kvalita === 2)) stiny.nastav(kvalita === 2 ? 2048 : 0)
    mapaS?.velikost()
  }
  const ro = new ResizeObserver(() => velikost()); ro.observe(kontejner)

  const jeviste: Jeviste = {
    scena, kamera, renderer, platno,
    kazdySnimek(f) { posluchaci.add(f); return () => posluchaci.delete(f) },
    svazVeScene(id) { const s = fl.podle.get(id); return s ? { poloha: s.poloha, polomer: s.polomer, viditelny: s.vid > 0.3 && s.zivych > 0 } : null },
    sekceVeScene: (id) => stanice.sekceVeScene(id), pruchod: () => pruchod.zona && { ...pruchod.zona, kruh: pruchod.kruh },
    kvalita,
  }
  /** Částice na grafice jen v nejvyšší kvalitě a jen když umí kreslit do plovoucích textur. */
  let castice: Castice | null = null
  function nastavCastice() {
    if (kvalita === 2 && !castice && Castice.umi(renderer)) { castice = new Castice(sd, sum); boj.skupina.add(castice.sit) }
    if (kvalita < 2 && castice) { castice.znicit(); castice = null }
    boj.castice = post.vrstva = castice
    const c = castice; fl.proudy = c && { zacni() { c.nProudu = 0 }, pridej(x, y, z, dx, dy, dz, sila, dosah) { if (c.nProudu >= PROUDU) return; c.proudy[c.nProudu].set(x, y, z, sila); c.proudyS[c.nProudu++].set(dx, dy, dz, dosah) } }
  }
  nastavCastice(); velikost()
  const plan: PlanVrstva = vytvorPlan(jeviste), popisky = new Popisky(kontejner, fl)

  // živá flotila: vznikne, až když nějaká loď dostane jméno
  let jmena: Jmena | null = null, stitkyL: StitkyLodi | null = null
  plan.on((u) => { if (stitkyL && (u.typ === 'najeti' || u.typ === 'vybrat')) stitkyL.najety = u.svaz })

  function nastavKvalitu(q: Kval) { kvalita = q; jeviste.kvalita = q; boj.nastavKvalitu(q); fyzika.nastavKvalitu(q); fl.nastavKvalitu(q); stanice.nastavKvalitu(q); pruchod.nastavKvalitu(q); prach.nastavKvalitu(q, obloha.vzor); asteroidy.nastavKvalitu(q); opar.nastavKvalitu(q); obloha.nastavKvalitu(q); nastavCastice(); velikost(); mapaS?.nastavKvalitu(q) }
  // měření: okna po 2 s, ubírá rychle, přidává nejvýš jednou
  let fps = 60, okno = 0, oknoSnimku = 0, spatne = 0, dobre = 0, pridano = false, rozjezd = 3, predUbranim = 0, strop30 = false
  function hlidej(dt: number) {
    okno += dt; oknoSnimku++
    if (okno < 1.5) return
    fps = oknoSnimku / okno; okno = 0; oknoSnimku = 0
    if (pevna || strop30 || document.hidden) return
    if (rozjezd > 0) { rozjezd--; return }
    // pod 25 snímků se nečeká na potvrzení druhým oknem
    if (fps < 40) { spatne += fps < 25 ? 2 : 1; dobre = 0 } else if (fps > 56) { dobre++; spatne = 0 } else { spatne = 0; dobre = 0 }
    if (spatne >= 2) {
      spatne = 0; rozjezd = 1
      // úsporný režim telefonu drží 30 snímků: ubírání nepomáhá, vrať ostrost a nech to být
      if (predUbranim && fps < predUbranim * 1.1 && Math.abs(fps - 30) < 2.5) { strop30 = true; meritko = 1; velikost(); return }
      predUbranim = fps
      // nejnižší kvalita už nemá kam klesnout, smí proto víc ubrat na ostrosti
      if (meritko > (kvalita === 0 ? 0.62 : 0.72)) { meritko *= 0.84; velikost() } else if (kvalita > 0) { meritko = 1; nastavKvalitu((kvalita - 1) as Kval) }
    } else if (dobre >= 8 && !pridano && meritko < 1) { pridano = true; dobre = 0; meritko = Math.min(1, meritko / 0.84); velikost() }
  }

  // ---- přehrávání ----
  /** Svazy, o které v boji jde: těžiště vážené silou, bez odlehlých a utíkajících. */
  function stredBoje() {
    const z = fl.svazy.filter((s) => s.vid > 0.5 && s.zivych > 0 && s.stav === 'boj'); if (!z.length) return []
    const vaha = (s: (typeof z)[0]) => { let m = 1e9; for (const x of z) if (x.strana !== s.strana) m = Math.min(m, x.poloha.distanceTo(s.poloha)); return m }
    const d = z.map((s) => [s, vaha(s)] as const).sort((a, b) => a[1] - b[1]), mez = Math.max(330, d[Math.floor(d.length * 0.6)][1] * 1.15)
    return d.filter((x) => x[1] <= mez).map(([s]) => ({ p: s.poloha.clone(), r: Math.min(s.polomer, 150) * 0.85 }))
  }
  function dohraj(preskok: boolean) {
    const p = pr; if (!p) return
    pr = null
    if (preskok) { boj.smaz(false); fl.srovnej(p.z.po, true, cas); stanice.srovnej(p.z.po, true); p.onCas?.(p.z.delka) }
    fl.zvetseni = 2.5; plan.sleduj?.(null)
    // po kole kamera pomalu odjede na celek obou flotil a čeká, než začne další plánování
    plan.ovladani(false); doznivani = true; rezie.planeta = obloha.stin.uStinStred.value; rezie.zacniOdjezd(kamera, preskok)
    p.hotovo()
  }
  /** Tiše připraví kolo do času `od`: lodě doletí na místo, padlé už jsou vraky, sekce mrtvé. Vrací index první nepřehrané události. */
  function pretoc(z: ZaznamKola, od: number): number {
    const KROK = 0.25; let i = 0
    for (let t = 0; t < od - 1e-6;) {
      const dt = Math.min(KROK, od - t); t += dt; const ted = cas - (od - t)
      for (; i < z.udalosti.length && z.udalosti[i].t <= t - 1e-6; i++) {
        const u = z.udalosti[i], s = 'svaz' in u ? fl.podle.get(u.svaz) : undefined
        if (u.typ === 'ztrata' && s) { boj.ztrataTise(s, u.lod, u.t, ted) }
        else if (u.typ === 'urcen' && s) { fl.urci(s); s.urcen = 1 }
        else if (u.typ === 'miny') { if (u.co === 'polozeno') { if (s) boj.miny.poloz(u.pole, s.strana, new T.Vector3(...u.poloha), s.poloha, -99) } else boj.miny.uber(u.pole, u.co === 'vybuch' ? 0.45 : 0) }
        else if (u.typ === 'odlet' && s) fl.odlet(s, true)
        else if (u.typ === 'posily' && s) { s.vidCil = 1; s.vid = 1 }
        else if (u.typ === 'stanice') stanice.nastavDrzitele(u.drzi)
        else if (u.typ === 'kousek') boj.udalost(u, u.t, ted)
        else if (u.typ === 'sekce') { const jadro = stanice.pevnost && stanice.druhSekce(u.sekce) === 'jadro'; stanice.znicSekci(u.sekce, 0); if (jadro || !stanice.zije) stanice.rozpadni(Math.max(0, od - u.t - KONEC_PEVNOSTI)) }
      }
      fl.krok(dt, t, ted); fyzika.krok(ted, dt)
    }
    return i
  }
  /** Po dvaceti sekundách boje: nech doznít velké výbuchy a ukaž, co přinesl zvrat (přílet posil, přeběhnutí). */
  function dohra(p: Prehravani) {
    p.dohra = true; boj.kousky.dozni(cas); boj.obaly.dozni(cas)
    const { pred, po, udalosti, delka } = p.z, chci: { typ: 'posily' | 'prebeh'; svaz: string }[] = []
    let navic = 0
    for (const u of udalosti) {
      const v = u.typ === 'sekce' && stanice.druhSekce(u.sekce) === 'jadro' && stanice.pevnost ? KONEC_PEVNOSTI + 5 : u.typ === 'vlajkova' ? 4.6 : u.typ === 'odlet' ? 2.6 : u.typ === 'sekce' ? 2.2 : u.typ === 'ztrata' && jmena?.zaznam((fl.podle.get(u.svaz)?.start ?? 0) + u.lod) && fl.podle.has(u.svaz) ? 4.2 : 0
      navic = Math.max(navic, u.t + v - delka)
    }
    for (const s of po.svazy) {
      const b = pred.svazy.find((x) => x.id === s.id)
      if (b && b.strana !== s.strana && s.stav !== 'pryc') chci.push({ typ: 'prebeh', svaz: s.id })
      else if (s.stav !== 'pryc' && s.prilet <= po.kolo && (!b || b.prilet > pred.kolo) && !fl.podle.get(s.id)?.vidCil) chci.push({ typ: 'posily', svaz: s.id })
    }
    if (chci.length) {
      const zpozdeni = Math.max(0, navic); navic = Math.max(navic, zpozdeni + (p.film ? 4.6 : 2.4))
      // nové svazy se teprve připraví; ostatní zůstanou, kde je boj nechal
      boj.za(cas + zpozdeni, () => {
        if (pr !== p) return
        for (const x of chci) {
          const s = po.svazy.find((q) => q.id === x.svaz)!
          if (x.typ === 'posily') fl.pridejPosily(s, cas); else { const m = fl.podle.get(s.id); if (m) { fl.prebehni(m, s.strana, cas); boj.prebeh(m, cas) } }
        }
        if (p.film) rezie.dohra(chci[0].typ, fl.podle.get(chci[0].svaz) ?? null)
      })
    }
    p.konec = delka + Math.min(12, Math.max(0, navic)) * Math.max(1, rychlost * 0.6)
  }
  function krokPrehravani(dt: number) {
    const p = pr!, u = p.z.udalosti
    p.t = Math.min(p.konec, p.t + dt)
    while (p.i < u.length && u[p.i].t <= p.t + 1e-6) {
      const e = u[p.i++]
      boj.udalost(e, e.t, cas)
      if (e.typ === 'stanice') stanice.nastavDrzitele(e.drzi)
      p.onUdalost?.(e)
      if (pr !== p) return
    }
    p.onCas?.(Math.min(p.z.delka, p.t))
    if (p.t >= p.z.delka && !p.dohra) dohra(p)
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
    if (mapaS?.aktivni) { mapaS.snimek(dt); return }
    const dts = dt * (pr ? rychlost : 1)
    cas += dts; sd.uCas.value = cas; boj.rychlost = pr ? rychlost : 1
    if (pr) krokPrehravani(dts)
    fl.krok(dts, pr ? pr.t : null, cas)
    if (menuBezi) zivoMenu(dt)
    if (!zaberBezi) denNoc()
    if (pr?.film) rezie.snimek(kamera, dt, pr.t, rychlost, boj.otres, boj.otresKde)
    else if (zaberBezi) zabery.snimek(kamera, dt, cas)
    else if (menuBezi) prulet.snimek(kamera, dt)
    else if (doznivani) rezie.odjezd(kamera, dt)
    for (const f of posluchaci) f(dt)
    posunStred(dt)
    kamera.updateMatrixWorld()
    if (pr && kresli) popisky.snimek(kamera, kontejner.clientWidth, kontejner.clientHeight, kontejner.clientWidth < 700 ? 240 : 170, pr.film ? rezie.akteriZaberu().filter((s) => !s || !stitkyL?.maSvaz(s.id)) : null, dt); else if (!pr) popisky.skryj()
    const vyska = renderer.domElement.height
    if (stitkyL && kresli) { if (fl.jmenovite && !menuBezi && !zaberBezi) stitkyL.snimek(kamera, kontejner.clientWidth, kontejner.clientHeight, kontejner.clientWidth < 700 ? 240 : 170, pr?.film ? rezie.hrdinaZaberu() : null, cas); else stitkyL.skryj() }
    sd.uPx.value = (2 * Math.tan((kamera.fov * Math.PI) / 360)) / vyska
    osvetli()
    boj.oko.copy(kamera.position); fyzika.krok(cas, dts); boj.krok(cas, dts); pruchod.snimek(kamera, dts, cas)
    // plánovací pohled (i odjezd k němu a přehrávání bez filmu): cizí planeta ustoupí lodím a mřížce
    { const film = !!pr?.film || zaberBezi || menuBezi; obloha.klid(film || doznivani ? 0 : pr ? 0.5 : 1, film ? 0 : 1, dt, film) }
    obloha.snimek(kamera, cas, px); obloha.planeta.vybuchy(kamera, boj.nejsilnejsi()); prach.snimek(kamera, vyska, !(zaberBezi && zabery.druh === 'mapa')); stanice.snimek(kamera, dts, cas, boj.zablesky)
    if (stiny.zapnuto && kresli) { const d = ohnisko(); stiny.zamer(bod.copy(kamera.position).addScaledVector(smerK, d * 0.92), Math.min(860, Math.max(100, d * 0.62))) }
    jmena?.obnov(); fl.vykresli(kamera, vyska, cas, kvalita)
    if (ztraceno || !kresli) return void (pr && pr.t >= pr.konec - 1e-6 && dohraj(false))
    renderer.info.reset(); snimku++
    opar.sit.visible = opar.jsou && !(kvalita === 2 && EFEKTY.objem); objem.zapnuto = !(zaberBezi && zabery.druh === 'mapa')
    if (kvalita === 2) obloha.planeta.bezTlumu(() => sonda.snimek()); else sd.uSondaS.value = 0
    stiny.vykresli(); nastavOptiku()
    if (primo) { renderer.setRenderTarget(null); renderer.render(scena, kamera) } else post.vykresli(scena, kamera, snimku, dt)
    // až po vykreslení, aby konec kola neviděl nedokreslený stav
    if (pr && pr.t >= pr.konec - 1e-6) dohraj(false)
  }

  // ---- spodní lišta zakrývá kus obrazu: ve filmu se střed záběru posune nad ni ----
  let posunuto = 0
  function posunStred(dt: number) {
    const w = kontejner.clientWidth, h = kontejner.clientHeight, dole = w < 700 ? 240 : 190
    const cil = zaberBezi ? POSUN[zabery.druh] * (w < h ? 1.25 : 1) : pr?.film ? Math.min(0.2, (dole - 45) / 2 / Math.max(1, h)) : doznivani ? 0.15 : 0
    rezie.posun = posunuto
    if (Math.abs(cil - posunuto) < 0.0005 && posunuto === cil) return
    posunuto = Math.abs(cil - posunuto) < 0.002 ? cil : posunuto + (cil - posunuto) * (1 - Math.exp(-dt * 6))
    if (posunuto === 0) kamera.clearViewOffset(); else kamera.setViewOffset(w, h, 0, posunuto * h, w, h)
  }

  // ---- slunce během bitvy: od prvního kola klesá, v rozhodujícím zajde za planetu a na konci zas vyjde ----
  const PRUBEH = [[0, 1], [0.45, 0.42], [0.62, 0.13], [0.72, 0.035], [0.77, -0.05], [0.88, -0.07], [0.94, 0.03], [1, 0.12]]
  let slunceStav: StavBitvy | null = null, barvaPruchodu = new T.Color(1, 1, 1)
  function denNoc() {
    const st = pr?.z.pred ?? slunceStav; if (!st || menuBezi) return
    const k = Math.min(1, (st.kolo - 1 + (pr ? Math.min(1, pr.t / pr.z.delka) : 0)) / Math.max(5, st.maxKol - 1)), z = obloha.zadani
    let i = 0; while (i < PRUBEH.length - 2 && k > PRUBEH[i + 1][0]) i++
    const [a, va] = PRUBEH[i], [b, vb] = PRUBEH[i + 1]
    obloha.nastavSlunce(smerSlunceZ(z, z.s[0] * (va + (vb - va) * T.MathUtils.smoothstep((k - a) / (b - a), 0, 1) * 0.35 + (vb - va) * 0.65 * ((k - a) / (b - a)))))
  }

  // ---- světlo a optika podle místa ----
  /** nechá z barvy jen díl sytosti, jas zůstane */
  const odbarvi = (c: T.Color, sytost: number) => { const j = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; c.setRGB(j + (c.r - j) * sytost, j + (c.g - j) * sytost, j + (c.b - j) * sytost, T.LinearSRGBColorSpace) }
  const smerK = new T.Vector3(), bod = new T.Vector3(), barvaA = new T.Color(), barvaB = new T.Color(0.75, 0.8, 0.85), NEBE = sd.uNebe.value.clone()
  function osvetli() {
    const t = obloha.tema
    sd.uSlunce.value.copy(t.slunce).normalize()
    // teplejší a silnější, než je na obloze: kontrast dělá prostor
    sd.uSlunceBarva.value.setHex(t.barvaSlunce).multiplyScalar((kvalita === 2 ? 3.7 : 4.1) * (t.cizi?.silaSlunce ?? 1)); sd.uSlunceBarva.value.g *= 0.96; sd.uSlunceBarva.value.b *= 0.90
    sd.uNebe.value.copy(NEBE); if (t.cizi?.okoli) sd.uNebe.value.lerp(barvaA.copy(t.cizi.okoli).multiplyScalar(0.07), 0.75)
    obloha.planeta.propousti(barvaPruchodu); sd.uSlunceBarva.value.multiply(barvaPruchodu)
    // v cizím systému svítí hvězda na trupy skoro bíle, ať jsou poznat barvy stran; plný odstín má planeta a okraje lodí
    sd.uHvezda.value.copy(sd.uSlunceBarva.value); sd.uSyt.value = t.cizi ? 0.5 : 1
    if (t.cizi) odbarvi(sd.uSlunceBarva.value, 0.4)
    const tma = 1 - barvaPruchodu.r
    // skutečný odraz osvětlené části planety; dolní mez drží stinnou stranu trupů čitelnou
    sd.uPlanSmer.value.copy(obloha.odraz.smer)
    const p = sd.uPlanBarva.value.copy(obloha.odraz.barva).multiplyScalar(4.1), jas = p.r * 0.3 + p.g * 0.55 + p.b * 0.15
    // za zatmění drží trupy čitelné prstenec světla kolem planety
    const dno = 0.075 + 0.05 * tma + (zaberBezi && (zabery.druh === 'vyhra' || zabery.druh === 'prohra') ? 0.16 : 0)
    if (jas < dno) p.lerp(barvaA.setHex(t.atmosfera).lerp(barvaB, 0.3).multiplyScalar(0.2 + 0.14 * tma + (dno > 0.2 ? 0.8 : 0)), 1 - jas / dno)
    else if (jas > 0.3) p.multiplyScalar(0.3 / jas)
    if (t.cizi) odbarvi(p, 0.5)
    slunce.position.copy(sd.uSlunce.value).multiplyScalar(1000)
  }
  /** Na jakou vzdálenost se kamera dívá (kvůli stínům). */
  function ohnisko() {
    kamera.getWorldDirection(smerK)
    if (pr?.film) return Math.max(60, rezie.vzdalenost)
    if (zaberBezi) return Math.max(40, zabery.vzdalenost)
    const y = smerK.y < -0.12 ? kamera.position.y / -smerK.y : 1e9
    return Math.max(120, Math.min(1250, y > 0 ? y : 1e9, kamera.position.length() + 80))
  }
  function nastavOptiku() {
    const o = post.optika, k = obloha.tema.cizi?.korekce ?? KOREKCE[obloha.misto] ?? KOREKCE.zeme
    o.stiny.setRGB(k[0][0], k[0][1], k[0][2]); o.svetla.setRGB(k[1][0], k[1][1], k[1][2])
    if (kvalita < 2) return
    const f = 2 * Math.tan((kamera.fov * Math.PI) / 360)
    for (let i = 0; i < 3; i++) {
      const w = boj.vlny[boj.vlny.length - 1 - i], v = o.vlny[i]; v.w = 0
      if (!w || cas < w.t0) continue
      const u = (cas - w.t0) / w.trva, d = w.p.distanceTo(kamera.position)
      bod.copy(w.p).project(kamera); if (bod.z > 1 || u > 1) continue
      const R = (w.r * (1 - Math.pow(1 - u, 2.2))) / (d * f)
      v.set(bod.x * 0.5 + 0.5, bod.y * 0.5 + 0.5, R, 0.030 * w.sila * Math.pow(1 - u, 1.3) * Math.min(1, R * 5))
    }
    if (zaberBezi) o.ostrost.set(zabery.vzdalenost, zabery.vzdalenost * 0.55, zabery.hloubka); else o.ostrost.set(rezie.vzdalenost, rezie.vzdalenost * 0.4, pr?.film ? rezie.hloubka : 0)
    // ve tmě (stín planety, příběhové záběry) se oko otevře víc
    const planuje = !pr && !zaberBezi && !menuBezi
    o.oko.set(planuje ? 0.85 : 0.5, (planuje ? 1.15 : 1.3) + (1 - barvaPruchodu.r) * 0.6 + (zaberBezi ? 0.5 : 0)); objem.chci = planuje ? 0.3 : 1
    o.pohyb.set(pr?.film || zaberBezi ? 0.8 : 0, Math.max(5, zaberBezi ? zabery.vzdalenost : rezie.vzdalenost))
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
  platno.addEventListener('webglcontextrestored', () => { ztraceno = false; velikost(); objem.ztraceno(); sonda.znovu(); void obloha.nastav(obloha.misto, kvalita, undefined, obloha.nebeBitvy) })

  async function postav(st: StavBitvy, muj: number, postup?: (p: number) => void, uprava?: Parameters<Obloha['nastav']>[2]) {
    boj.smaz(true); boj.miny.srovnej(st.miny); fyzika.smaz(); slunceStav = null
    const svet = Promise.all([obloha.nastav(st.misto, kvalita, uprava, st.nebe), pruchod.nastav(st), asteroidy.nastav(st.pole, kvalita)])
    prach.nastav(st.nebe ? 'jupiter' : st.misto)
    const zadna = st.stanice.sekce.length === 0 || st.stanice.rezim === 'zadna'
    stanice.viditelna(!zadna); opar.nastav(st.pole, kvalita, true)
    void svet.then(() => { if (muj === beh) { obloha.planeta.osaRotace(objem.rovina); objem.nastav(st.pole, st.misto, obloha.tema.cizi?.prach); prach.nastav(obloha.vzor, objem.rovina); sonda.znovu() } })
    let a = 0, b = 0; const hlas = () => { if (muj === beh) postup?.(0.8 * a + 0.2 * b) }
    await Promise.all([fl.zaloz(st, (p) => { a = p; hlas() }), Promise.all([svet, zadna ? null : stanice.nastav(st)]).then(() => { b = 1; hlas() })])
    if (muj !== beh) return
    const te = obloha.tema; fyzika.misto(obloha.vzor, te.stred); boj.ovzdusi = te.cizi?.ovzdusi ?? (st.misto === 'zeme' || st.misto === 'mars') ? { stred: te.stred, polomer: te.polomer } : null; boj.led = !te.cizi && st.misto === 'saturn'
    await fyzika.priprav(); if (muj !== beh) return
    slunceStav = st; postup?.(1)
  }

  /** Po začátku bitvy se na pozadí dotáhne, co v menu a při nahrávání není potřeba. */
  function dotahni(muj: number) {
    if (muj !== beh) return
    void fl.dotahni(); if (kvalita === 2) { void stanice.dotahni(); void pruchod.dotahni() }
  }
  let modulMapy: typeof import('./system') | null = null

  zadost = requestAnimationFrame(smycka)
  // textury povrchů dojedou na pozadí
  const povrch = (j: string) => new T.TextureLoader().loadAsync((import.meta.env?.BASE_URL ?? '/') + 'povrch/' + j).then((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t }, () => null)
  for (const [s, j] of [['hrac', 'panel-a.jpg'], ['souper', 'panel-b.jpg']] as const) void povrch(j).then((t) => { if (t && zije) { plechy[s].value.dispose(); plechy[s].value = t } })
  void Promise.all([povrch('kamen.jpg'), povrch('kamen-n.jpg')]).then(([b, n]) => { if (b && n && zije) { b.colorSpace = T.SRGBColorSpace; asteroidy.textury(b, n) } })

  /** Konec filmového pozadí; kamera se vrací hře. */
  function konecZaberu() {
    if (!zaberBezi) return
    zaberBezi = false; fl.tah = 0; fl.zvetseni = 2.5; platno.style.opacity = '1'; if (kamera.fov !== 45) { kamera.fov = 45; kamera.updateProjectionMatrix() }
    if (!menuBezi) plan.ovladani(true)
  }
  const kdeUdalost = new T.Vector3(), osaVpravo = new T.Vector3()
  const api: Scena = {
    async zalozit(st, postup) { const muj = ++beh; konecDoznivani(); konecZaberu(); menuBezi = false; fl.tah = 0; if (pr) dohraj(true); await postav(st, muj, postup); dotahni(muj) },
    ukazat(st) {
      if (pr) dohraj(true)
      konecZaberu(); slunceStav = st
      fl.srovnej(st, st.svazy.some((z) => { const s = fl.podle.get(z.id); return !!s && s.vid > 0 && s.poloha.distanceTo(new T.Vector3(...z.poloha)) > 120 }), cas); stanice.srovnej(st, false); boj.miny.srovnej(st.miny)
    },
    prehrat(z, o) {
      if (pr) dohraj(true)
      return new Promise<void>((hotovo) => {
        rychlost = o.rychlost; plan.ukazat(null); konecDoznivani(); konecZaberu()
        boj.smaz(false); fl.nactiZaznam(z, cas); boj.miny.srovnej(z.pred.miny); stanice.srovnej(z.pred, false)
        for (const s of z.po.stanice.sekce) if (s.trup > 0) stanice.cilSekce(s.id, s.trup / s.max)
        jmena?.obnov(); boj.ulomky.uklid((j) => fl.zivy[j] === 1); fyzika.zacatekKola(`${z.pred.seed}|${z.kolo}`, cas, boj.ulomky)
        boj.cile.clear(); for (const x of z.rozkazy) if (x.cil) boj.cile.set(x.svaz, x.cil)
        const od = Math.max(0, Math.min(z.delka - 0.5, o.od ?? 0)), konec = Math.min(z.delka, Math.max(od + 0.5, o.do ?? z.delka)), i = od > 0 ? pretoc(z, od) : 0
        // výsek kola („přehrát tu chvíli“) končí přesně, dohra patří jen k celému kolu
        pr = { z, t: od, i, film: o.film, onUdalost: o.onUdalost, onCas: o.onCas, hotovo, konec: konec + 0.001, dohra: o.do !== undefined && o.do < z.delka }
        plan.ovladani(!o.film)
        if (o.film) { fl.zvetseni = 1.8; rezie.zacni(z, kamera, od > 0 ? [od, konec] : null) } else plan.sleduj?.(stredBoje)
      })
    },
    nastavRychlost(r) { rychlost = Math.max(0, r) },
    preskocit() { if (pr) dohraj(true) },
    tahKridla: (id, x, y, faze, nad) => plan.tahKridla(id, x, y, faze, nad),
    plan(p) { stanice.tlumStit = p ? 0.4 : 1; if (p) { konecDoznivani(); konecZaberu() } plan.ukazat(p) },
    kamera: { naSvaz: (id) => { konecDoznivani(); plan.kamera.naSvaz(id) }, prehled: () => { konecDoznivani(); plan.kamera.prehled() }, zboku: () => { konecDoznivani(); plan.kamera.zboku() }, shora: () => { konecDoznivani(); plan.kamera.shora() } },
    on: (f: (u: UdalostSceny) => void) => plan.on(f),
    menu(zapnout, misto) {
      if (zapnout && zaberBezi) { konecZaberu(); menuBezi = false }
      if (zapnout && menuBezi) { if (misto && misto !== obloha.misto) void obloha.nastav(misto, kvalita); return }
      if (zapnout === menuBezi) return
      konecDoznivani()
      if (zapnout) { const muj = ++beh; if (pr) dohraj(true); plan.ukazat(null); plan.ovladani(false); menuBezi = true; fl.tah = 0.55; void postav({ ...flotilaMenu(kvalita), misto: misto ?? 'zeme' }, muj) } else { menuBezi = false; fl.tah = 0; plan.ovladani(true) }
    },
    zaber(druh: DruhZaberu, st, misto) {
      const kde = misto ?? st?.misto ?? obloha.misto, muj = ++beh
      if (pr) dohraj(true)
      konecDoznivani(); plan.ukazat(null); plan.ovladani(false); menuBezi = false; zaberBezi = true
      fl.tah = druh === 'mapa' ? 0.3 : 0.55; fl.zvetseni = 1
      // střih přes tmu: svět se mezitím přestaví
      platno.style.transition = 'none'; platno.style.opacity = '0'
      const sestava = zabery.priprav(druh, kde, kvalita, st && kde !== st.misto ? { ...st, nebe: undefined } : st), hotovo = () => {
        if (muj !== beh) return
        slunceStav = null; zabery.zacni(cas); if (druh !== 'mapa') dotahni(muj); platno.style.transition = 'opacity .9s ease'; platno.style.opacity = '1'
      }
      const c = sestava.nebe ? zadaniNebe(sestava.nebe) : ZADANI[kde], uhelMapy = c.uhel < 30 ? 11 : 15
      void postav(sestava, muj, undefined, druh === 'mapa' ? { uhel: uhelMapy, slunce: smerSlunceZ(c, 62 - (c.uhel - uhelMapy), -58) } : druh === 'uvod' || druh === 'rozhovor' ? { slunce: smerSlunceZ(c, c.s[0] * (druh === 'uvod' ? 0.5 : 0.8)) } : undefined).then(hotovo, hotovo)
    },
    poslech(u) {
      let p: T.Vector3 | null = null
      if (u.typ === 'sekce' || u.typ === 'stanice') { if (stanice.bod(u.typ === 'sekce' ? u.sekce : 'stanice', kdeUdalost)) p = kdeUdalost } else {
        const id = u.typ === 'palba' || u.typ === 'podelna' ? u.na : u.svaz, s = fl.podle.get(id)
        if (s) p = s.poloha; else if (stanice.bod(id, kdeUdalost)) p = kdeUdalost
      }
      if (!p) return undefined
      osaVpravo.setFromMatrixColumn(kamera.matrixWorld, 0); const o = kamera.position
      return kdeOdKamery([p.x, p.y, p.z], [o.x, o.y, o.z], [osaVpravo.x, osaVpravo.y, osaVpravo.z])
    },
    blizkost() {
      let m = 1e9; for (const s of fl.svazy) if (s.vid > 0.3 && s.zivych > 0) m = Math.min(m, s.poloha.distanceTo(kamera.position) - s.polomer * 0.8)
      return 1 - T.MathUtils.smoothstep(m, 20, 420)
    },
    lode(l) {
      if (!l.length && !jmena) return
      if (!jmena) { jmena = new Jmena(sd, sum, fl, zare); scena.add(jmena.sit); stitkyL = new StitkyLodi(kontejner, fl, jmena) }
      jmena.nastav(l); rezie.jmena = l.length ? jmena : null
    },
    mereni: () => ({ fps: Math.round(fps), volani: renderer.info.render.calls, trojuhelniky: renderer.info.render.triangles, kvalita: `${NAZVY[kvalita]} · ${Math.round(px * 100)} %` }),
    nactiSystem: () => import('./system').then((m) => { modulMapy = m }),
    system: () => (mapaS ??= modulMapy!.vytvorMapuSystemu({ renderer, platno, kontejner, kvalita, modely, prepnuto(a: boolean) {
      if (a) { beh++; if (pr) dohraj(true); konecDoznivani(); konecZaberu(); menuBezi = false; plan.ukazat(null); plan.ovladani(false); popisky.skryj(); platno.style.opacity = '1'; post.uvolni() }
      else { velikost(); plan.ovladani(true) }
    } })),
    znicit() {
      mapaS?.znicit()
      zije = false; cancelAnimationFrame(zadost); ro.disconnect(); if (pr) dohraj(true)
      plan.znicit(); popisky.znicit(); boj.znicit(); castice?.znicit(); jmena?.znicit(); stitkyL?.znicit(); fl.znicit(); zare.znicit(); stanice.znicit(); pruchod.znicit(); prach.znicit(); asteroidy.znicit(); obloha.znicit(); post.znicit(); opar.znicit(); objem.znicit(); sonda.znicit(); stiny.znicit(); plechy.hrac.value.dispose(); plechy.souper.value.dispose(); sum.dispose(); renderer.dispose(); platno.remove()
    },
  }
  // háčky pro zkušební stránku
  Object.assign(api, { zkouska: { jmena: () => jmena, nastavKvalitu, zabery, fyzika, pruchod, fl, boj, post, sd, stiny, rezie, prulet, kamera, obloha, stanice, objem, sonda, renderer, posluchaci, snimek, zastav: () => { zije = false; cancelAnimationFrame(zadost) }, cas: () => cas, prehravani: () => pr } })
  return api
}
