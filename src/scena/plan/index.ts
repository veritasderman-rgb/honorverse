/** Plánování ve 3D: hladiny, svazy, rozkazy jedním tahem, linie palby, záměry soupeře a kamera. */
import * as T from 'three'
import { BOJISTE, DELKA_KOLA, FORMACE, HLADINY_DATA, MINY, PASMO, POLE_BITVY, JMENA_HLADIN, JMENA_SMERU, SKLON_CELA, TRIDY, VYSKA_HLADINY } from '../../jadro/data'
import { dosahLetu, letiPruletem, odstupKryti, orizniKam, polomerSvazu, urciSmer } from '../../jadro/geometrie'
import { doPasma } from '../../jadro/rozestaveni'
import { coVidi, JMENA_VELIKOSTI, type VidenyStav } from '../../jadro/videni'
import { dostrely, hladinaVyska, hrozby, kamDoleti, type Dostrel } from '../../jadro/vyzbroj'
import type { Formace, Hladina, Odhad, Rozkaz, Sekce, Smer, StavBitvy, Svaz, Vec3 } from '../../jadro/typy'
import { kolDoletu, odhadKridel, platnyZamysl, stredKridla, type IdKridla, type Zamysl } from '../../veleni'
import { svazySkupiny, type IdSkupiny } from '../../hra/veleni'
import { mistaFormace, polomerFormace } from '../lode/formace'
import type { Jeviste, PlanVrstva, PlanZobrazeni, UdalostSceny } from '../smlouva'
import { cisty, IK_FORMACE, IK_TRIDY, svg, znakKousku } from './ikony'
import { Rizeni, UZKY } from './kamera'
import { popisZamyslu, procNe, sipka, zamyslNaPrazdnu } from './kridla'
import { coKdyby, jineHladiny, kdoTrefi, naSekci, stredOdhadu, type Utocnik } from './predpoved'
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

  /** Stav je tu vždy očima hráče; skutečný má jen `vstup` pro odhady. */
  let plan: (Omit<PlanZobrazeni, 'stav'> & { stav: VidenyStav }) | null = null, vstup: PlanZobrazeni | null = null
  const stavi = () => !!plan?.rozestaveni
  /** přiblížení: v 1. kole volné bitvy se nestřílí */
  const klid = () => !!plan && !plan.stav.mise && plan.stav.kolo === 1
  let zapnuto = false, rucne = false      // ručně = ovladani() už někdo zavolal
  let spinavy = true, uzVidel = false, seed: number | null = null
  let cekaPohled: 'prehled' | 'zboku' | 'shora' | null = null
  let najety: string | null = null        // pod myší
  let zkoumany: string | null = null      // nepřítel, na kterého hráč ťukl
  let sekceNajeta: string | null = null, sekceZkoumana: string | null = null   // totéž pro sekce stanice
  type Tah = { svaz: string; druh: 'rovina' | 'tahlo'; kam: Kam | null; puvodne: Kam | null; x: number; y: number; zmena: boolean; /** o kolik px je uchopené místo vedle svazu */ dx: number; dy: number }
  let tah: Tah | null = null
  let podPrstem: { svaz: string; druh: Tah['druh']; dotyk: boolean } | null = null
  /** Tažení celého křídla, i když začalo na jeho kartě mimo plátno. */
  let tahK: { id: IdKridla; z: Zamysl | null; x: number; y: number; hl: Hladina; dotyk: boolean; /** proč tady pustit nejde */ ne: string | null; /** pod prstem jsou vlastní lidé: po puštění se nabídne, co dál */ nasi: Zamysl | null } | null = null
  /** Prst drží kartu nebo křídlo: kamera stojí, ať cíl neujede; dolétne až po puštění. */
  let drziKridlo = false
  let podKridlem: { id: IdKridla; dotyk: boolean } | null = null
  /** Lístek u prstu po změně záměru křídla. */
  let listekK: { id: IdKridla; x: number; y: number; do: number; dotyk: boolean; ne?: string } | null = null
  /** Vyslaný rozkaz, než se vrátí v ukazat(); bez něj by duch na snímek skočil zpět. */
  const docasne = new Map<string, Kam | null>()
  let cekaEmise = false, emise = 0, emiseTrva = 0
  /** Lístek „před → po“ u kurzoru: při tažení a změně hladiny proti stavu před ní. */
  let listek: { svaz: string; pred: Odhad | undefined; x: number; y: number; do: number; dotyk: boolean } | null = null
  /** Kde hráč naposled pustil svaz: dokud tam kurzor zůstane, kolečko mu mění hladinu. */
  let pusteno: { svaz: string; x: number; y: number } | null = null
  /** Totéž nad nepřítelem: co by se stalo, kdyby si ho svaz vybral za cíl. */
  let nadCilem: { klic: unknown; svaz: string; cil: string; o: Odhad | null; x: number; y: number } | null = null
  /** Výhled vybraného svazu: jiné hladiny a kdo ho trefí. Počítá se, až se rozkaz chvíli nemění. */
  let vyhled: { klic: unknown; svaz: string; hladiny: Map<Hladina, Odhad | null>; utoci: Utocnik[]; /** kolik lodí by zničil, kdyby mířil na tenhle svaz */ cile: Map<string, number> } | null = null, vyhledZa = 0
  /** Nepřátelé, na které vybraný svaz po přeletu dostřelí. */
  let vDostrelu = new Set<string>()
  /** Kde na obrazovce stojí svazy se štítky a už umístěné nápisy ploch (px): jim se další nápis vyhne. */
  let obsazeno: { x: number; y: number; w: number; h: number }[] = []
  /** Kolik nepřátel na který náš svaz v tomto kole dostřelí; přepočítá se s odhadem. */
  let ohrozeniVse: { klic: unknown; n: Map<string, number> } | null = null
  const kresleno = new Map<string, { x: number; y: number; z: number; r: number }>()

  const zBoku = () => Math.abs(rizeni.je.sklon) < 0.2

  // ---------- velikost a volná plocha ----------
  let zmerenoStavi = false, zmerenoKridla = false
  let uzka = false // telefon: štítky bez jmen, menší hroty
  let posledniPohled: 'prehled' | 'zboku' | 'shora' | null = null // null = kameru vede hráč
  const zmer = () => {
    const w = platno.clientWidth || 1, h = platno.clientHeight || 1
    if (w === rizeni.sirka && h === rizeni.vyska && zmerenoStavi === stavi() && zmerenoKridla === !!plan?.kridla) return
    zmerenoStavi = stavi(); zmerenoKridla = !!plan?.kridla
    rizeni.sirka = w; rizeni.vyska = h
    const nizka = h < 500
    uzka = w < 700 || nizka
    rizeni.okraje = stavi() ? { nahore: 10, dole: nizka ? h * 0.5 : Math.min(h * 0.42, 310), bok: uzka ? 10 : 24 } : plan?.kridla ? { nahore: nizka ? 74 : 84, dole: nizka ? Math.min(206, h * 0.42) : w >= 2000 && h >= 900 ? 246 : 206, bok: uzka ? 10 : 24 } : { nahore: nizka ? 44 : 50, dole: nizka ? Math.min(166, h * 0.5) : w < 700 ? 244 : 194, bok: uzka ? 10 : 24 }
    cary.rozliseni.value.set(w, h); cary.hroty = uzka ? 0.76 : 1
    spinavy = true
    if (plan && posledniPohled && zapnuto) pohled(posledniPohled, true)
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
  // ---------- křídla ----------
  const krid = () => (plan?.kridla && !stavi() ? plan.kridla : null)
  const kridloSvazu = (id: string): IdSkupiny | null => { const k = krid(); return k?.kridla.find((q) => q.svazy.includes(id))?.id ?? (k?.transporty?.svazy.includes(id) ? 'transporty' : null) }
  const cleni = (id: IdSkupiny) => { const k = krid(); return k ? svazySkupiny(k, id).map(svaz).filter(velim) : [] }
  const jmenoCile = (id: string) => svaz(id)?.jmeno ?? plan?.stav.stanice.sekce.find((k) => k.id === id)?.jmeno ?? 'cíl'
  /** svaz otevřeného křídla: na něm platí ovládání jednotlivého svazu */
  const otevreny = (id: string) => { const k = krid(); return !k || (k.otevrene && kridloSvazu(id) === k.vybrane) }
  /** Křídlo pod prstem: jeho štítek nebo některý jeho svaz. */
  function kridloPod(x: number, y: number, dotyk: boolean): { id: IdSkupiny; svaz: Svaz | null } | null {
    const l = krid() && stitky.klicPod(x, y, 'kr-', dotyk ? 7 : 2)
    if (l) return { id: l.slice(3) as IdSkupiny, svaz: null }
    const s = krid() && svazPod(x, y, dotyk, () => true), id = s && velim(s) ? kridloSvazu(s.id) : null
    return id && { id, svaz: s }
  }
  /** Co by křídlo dělalo, kdyby hráč pustil tady; ne = proč to nejde. */
  function zamyslPod(id: IdKridla, x: number, y: number, dotyk: boolean, hl?: Hladina): { z: Zamysl; ne: string | null; nasi?: boolean } | null {
    const k = krid()?.kridla.find((q) => q.id === id), c = k && stredKridla(plan!.stav, k), prvni = cleni(id)[0]
    if (!c || !prvni) return null
    // nepřítel přitahuje: do 40 px od něj je to útok, ne přesun vedle
    const s = svazPod(x, y, dotyk, (q) => (q.strana === 'souper' ? zivych(q) > 0 : velim(q) && kridloSvazu(q.id) !== id), 40), o = s && naObraz(kde(s).p), q = sekcePod(x, y, dotyk)
    // štítek nepřítele má přednost před stanicí, která je pod ním
    const naStitku = !!s && stitky.podBodem(x, y, dotyk ? 7 : 2) === s.id
    const cil = q && !naStitku && !(o && Math.hypot(o.x - x, o.y - y) < q.d) ? q.id : s?.strana === 'souper' ? s.id : null
    if (cil && cil === s?.id && s.stav !== 'boj') return { z: { typ: 'uder', cil }, ne: `Svaz ${s.jmeno} už utíká, z boje vypadl sám.` }
    if (cil && s?.vlastni && cil === s.id) return { z: { typ: 'uder', cil }, ne: 'Jsou to naši lidé.', nasi: true }
    if (cil) {
      const ted = krid()!.zamysly[id]
      return { z: ted?.typ === 'obejit' && ted.cil === cil ? ted : { typ: 'uder', cil }, ne: null }
    }
    const l = stitky.klicPod(x, y, 'kr-', dotyk ? 7 : 2)?.slice(3) as IdSkupiny | undefined, koho = l && l !== id ? l : s ? kridloSvazu(s.id) : null
    if (koho) return kryti(id, koho)
    const b = bodPod(x, y, prvni, hl ?? c.hladina)
    return { z: zamyslNaPrazdnu(c, b, c.hladina), ne: null }
  }
  const kryti = (id: IdKridla, koho: IdSkupiny): { z: Zamysl; ne: string | null } => { const z: Zamysl = { typ: 'kryt', koho }; return { z, ne: procNe(id, z, krid()!.zamysly) } }
  function zacniTahK(id: IdKridla, x: number, y: number, dotyk: boolean) {
    const k = krid()?.kridla.find((q) => q.id === id), c = k && stredKridla(plan!.stav, k)
    if (!c) return
    zkoumany = null; najed(null); nadCilem = null; listek = null
    tahK = { id, z: null, x, y, hl: c.hladina, dotyk, ne: null, nasi: null }; drziKridlo = true; spinavy = true
    platno.style.cursor = 'grabbing'
  }
  function tahniK(x: number, y: number, nad?: IdSkupiny) {
    if (!tahK) return
    tahK.x = x; tahK.y = y
    const p = nad ? kryti(tahK.id, nad) : zamyslPod(tahK.id, x, y, tahK.dotyk, tahK.hl), n = p && !p.ne ? p.z : null
    tahK.ne = p?.ne ?? null; tahK.nasi = p && 'nasi' in p && p.nasi ? p.z : null
    listekK = p && { id: tahK.id, x, y, do: Infinity, dotyk: tahK.dotyk, ...(p.ne ? { ne: p.ne } : {}) }
    if (JSON.stringify(n) !== JSON.stringify(tahK.z)) { tahK.z = n; cekaEmise = true; spinavy = true }
  }
  function vysliZamysl(id: IdKridla, z: Zamysl | null, hotovo: boolean, x?: number, y?: number) {
    const t = performance.now(), r = platno.getBoundingClientRect(), sKam = !!z && x !== undefined && (z.typ === 'drzet' ? !!z.kam : (z.typ === 'uder' || z.typ === 'obejit') && !!svaz(z.cil))
    const stred = cleni(id).reduce((a, s, _, m) => a.addScaledVector(kde(s).p, 1 / m.length), new T.Vector3()), o = naObraz(stred)
    const plno = !sKam || !hotovo ? [] : [...stitky.obdelniky(), ...plan!.stav.svazy.filter(naScene).flatMap((s) => { const k = kde(s), q = naObraz(k.p), m = q ? Math.min(60, Math.min(k.r, 170) * q.mer * 0.7) : 0; return q ? [{ x0: q.x - m, y0: q.y - m * 0.6, x1: q.x + m, y1: q.y + m * 0.6 }] : [] })]
      .map((q) => ({ x0: q.x0 + r.left, y0: q.y0 + r.top, x1: q.x1 + r.left, y1: q.y1 + r.top }))
    vysli({ typ: 'zamysl', kridlo: id, zamysl: z, hotovo, ...(sKam ? { kde: { x: r.left + x!, y: r.top + y!, plno, ...(o ? { od: { x: r.left + o.x, y: r.top + o.y } } : {}) } } : {}) })
    if (sKam && hotovo) listekK = null // čísla ukáže nabídka směru u prstu
    emise = performance.now(); emiseTrva = emise - t
  }
  function konecTahuK(zrusit: boolean) {
    const t = tahK
    tahK = null; podKridlem = null; drziKridlo = false; cekaEmise = false; platno.style.cursor = ''; spinavy = true
    if (!t) return
    // neplatné místo odpoví větou, zrušené tažení mlčí
    if (t.nasi && !zrusit) { listekK = null; vysliZamysl(t.id, t.nasi, true, t.x, t.y) }
    else if (zrusit || !t.z) { listekK = zrusit ? null : { id: t.id, x: t.x, y: t.y, do: performance.now() + 2600, dotyk: t.dotyk, ne: t.ne ?? 'Tady nic. Pusť kartu nad bojištěm nebo na jiné křídlo.' }; vysliZamysl(t.id, null, false) } else { if (listekK) listekK.do = performance.now() + 1600; vysliZamysl(t.id, t.z, true, t.x, t.y) }
  }
  /** Ťuk, když se velí křídlům. true = vyřízeno. */
  function tukKridla(x: number, y: number, dotyk: boolean): boolean {
    const k = krid()
    if (!k || plan!.rezim !== 'pohyb') return false
    const n = kridloPod(x, y, dotyk)
    if (n) {
      zkoumany = null; spinavy = true
      if (n.svaz && k.otevrene && n.id === k.vybrane) vyber(n.svaz.id); else vysli({ typ: 'kridlo', kridlo: n.id })
      return true
    }
    if (vybrany() || !k.vybrane || k.vybrane === 'transporty') return false
    const z = zamyslPod(k.vybrane, x, y, dotyk)
    if (!z) return true
    if (z.nasi) { vysliZamysl(k.vybrane, z.z, true, x, y); return true }
    if (z.ne) { listekK = { id: k.vybrane, x, y, do: performance.now() + 2600, dotyk, ne: z.ne }; return true }
    if (z.z.typ !== 'uder' && z.z.typ !== 'obejit') {
      if (zkoumany) { zkoumany = null; spinavy = true; vysli({ typ: 'najeti', svaz: null }); return true }
      const s = cleni(k.vybrane)[0], b = s && bodPod(x, y, s, s.hladina)
      if (!b || Math.max(Math.abs(b.x), Math.abs(b.z)) > BOJISTE * 1.25) { vysli({ typ: 'kridlo', kridlo: null }); return true }
    }
    listekK = { id: k.vybrane, x, y, do: performance.now() + 1600, dotyk }
    vysliZamysl(k.vybrane, z.z, true, x, y); spinavy = true
    return true
  }
  /** Tři šipky místo devíti: kam jde které křídlo, kde jeho svazy skončí a kam vybrané nejdál doletí. */
  function kresliKridla() {
    const k = krid()!
    const pole = [...k.kridla, ...(k.transporty ? [{ id: 'transporty' as const, jmeno: 'Transporty' }] : [])]
    const stredy = new Map(pole.map((q) => { const m = cleni(q.id).map((s) => kde(s).p), c = new T.Vector3(); for (const p of m) c.add(p); if (m.length) { c.divideScalar(m.length); c.y = m[0].y /* výška podle nejsilnějšího svazu, stejně počítá překlad */ } return [q.id as IdSkupiny, m.length ? { c, m } : null] as const }))
    // při tažení je vidět, kam se dá pustit: nepřátelé, ostatní křídla a transporty
    if (tahK) {
      for (const s of plan!.stav.svazy) if (naScene(s) && s.strana === 'souper' && !s.vlastni && s.stav === 'boj') { const { p, r } = kde(s); cary.kruh(p.x, p.y, p.z, Math.min(r, 170) + 14, ZLATA, 1, 2.4, 40, 0, (u) => (Math.sin(u * 8) > -0.2 ? 1 : 0)) }
      for (const q of pole) if (q.id !== tahK.id) for (const p of stredy.get(q.id)?.m ?? []) cary.kruh(p.x, p.y, p.z, 58, LED, 0.95, 2.4, 40, 0, (u) => (Math.sin(u * 8) > -0.2 ? 1 : 0))
    }
    for (const q of pole) {
      const o = stredy.get(q.id); if (!o) continue
      const naklad = q.id === 'transporty', z = naklad || !k.zamysly[q.id as IdKridla] ? undefined : platnyZamysl(plan!.stav, 'hrac', k.kridla, q.id as IdKridla, k.zamysly[q.id as IdKridla]), vyb = q.id === k.vybrane, moji = cleni(q.id), t = z && (z.typ === 'uder' || z.typ === 'obejit') ? cilPalby(z.cil) : null
      const konce = moji.map((s) => konecLetu(s).p), konec = konce.reduce((a, p) => a.add(p), new T.Vector3()).divideScalar(konce.length)
      const kryte = z?.typ === 'kryt' ? stredy.get(z.koho) : null
      const na = t ? t.p : kryte ? kryte.c : z?.typ === 'drzet' && z.kam ? bodKam(z.kam) : z?.typ === 'stahnout' || (naklad && moji.some((s) => konecLetu(s).leti)) ? konec : null
      const kol = !naklad && na && z && z.typ !== 'kryt' && z.typ !== 'stahnout' ? kolDoletu(plan!.stav, k.kridla.find((x) => x.id === q.id)!, Object.values(plan!.rozkazy), z) : 1
      const zamceno = vyb && !!vybrany()
      const napis = zamceno ? null : sipka(cary, { id: q.id, zamysl: z, kol, od: o.c, cleni: o.m, na, okraj: t ? (t.svaz ? Math.min(kde(t.svaz).r, 170) + 10 : 30) : kryte ? 40 : 0, vybrane: vyb, tlumit: !!vybrany() })
      if (napis && kol > 1 && !vybrany()) popis('kol-' + q.id, `dorazí za ${kol} ${kol < 5 ? 'kola' : 'kol'}`, 'vp-c' + (vyb ? ' vp-zlato' : ''), napis, 88, 6)
      const n = moji.reduce((a, s) => a + zivych(s), 0)
      popis('kr-' + q.id, `<span>${q.jmeno}</span><span>${n}</span>`, `vp-sv vp-hrac vp-kr${vyb ? ' vyb' : ''}`, o.c, vyb ? 99 : 97, 26)
      Object.assign(seznam[seznam.length - 1], { drz: true, daleko: true })
      if (!vyb || vybrany() ) continue
      // kam křídlo za kolo doletí tempem nejpomalejšího
      const h = tahK?.id === q.id ? tahK.hl : z?.typ === 'drzet' && z.kam ? z.kam.hladina : hladinaVyska(konec.y), r = Math.min(...moji.map((s) => dosahLetu(s, s.formace, rozkaz(s.id)?.zasah ?? null, h, prulet(s))))
      if (r > 20) { cary.kruh(o.c.x, h * VYSKA_HLADINY, o.c.z, r, MODRA, 0.8, 1.8, 72, BOJISTE); popisPlochy('sem', 'Sem doletí za kolo', 'vp-modra', o.c.x, h * VYSKA_HLADINY, o.c.z, r * 0.9, rizeni.je.az, Math.PI, 93) }
    }
  }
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
    if (stavi()) return { ...doPasma('hrac', k.x, k.z), hladina: k.hladina }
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
      return { p: c.addScaledVector(d.normalize(), odstupKryti(polomerSvazu(q.trida, q.lode.length), polomerSvazu(s.trida, s.lode.length))), leti: true }
    }
    const k = kamLeti(s), u = s.unasi
    if (!k && u && Math.hypot(u[0], u[1]) > 10) return { p: kde(s).p.clone().add(new T.Vector3(u[0], 0, u[1])), leti: true }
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
    obsazeno = []
    for (const q of stav.svazy) if (naScene(q)) { const { p, r: R } = kde(q), o = naObraz(p); if (o) obsazeno.push({ x: o.x, y: o.y - Math.min(R, 170) * o.mer * 0.6, w: 34, h: Math.min(R, 170) * o.mer * 0.6 + 12 }) }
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
    if (my && rezim === 'pohyb' && !kryty && !stavi()) {
      const d = kamDoleti(my, r); dosah = { x: d.stred.x, z: d.stred.z, r: Math.max(0.1, d.polomer[hladina!]) }
      cary.kruh(dosah.x, hladina! * VYSKA_HLADINY, dosah.z, dosah.r, MODRA, tah ? 0.95 : 0.45, tah ? 2 : 1.2, 72, BOJISTE)
    }
    const zkoumam = tah ? null : svaz(najety)?.strana === 'souper' ? najety : zkoumany
    const cizi = svaz(zkoumam), cteCiziho = !!cizi && naScene(cizi) && cizi.stav === 'boj'
    const kon = my && konecLetu(my).p
    // čte-li hráč nepřítele, vlastní plocha ustoupí jeho červené
    roviny.nastav(hladina, cteCiziho ? null : dosah, kon && { x: kon.x, z: kon.z, r: 330 })
    const vPoli = my && kon && stav.pole.find((p) => Math.hypot(kon.x - p.poloha[0], kon.y - p.poloha[1], kon.z - p.poloha[2]) < p.polomer)
    if (vPoli && kon) popis('kryt', 'v krytu asteroidů', 'vp-c vp-nic', kon, 60, 30)

    const zameryPodle = new Map(plan.zamery.map((z) => [z.svaz, z]))
    const cilId = my ? r?.cil ?? plan.odhady[my.id]?.zasahnu?.na ?? null : null

    if (dosah && !cteCiziho && dosah.r > 20) popisPlochy('sem', 'Sem doletí', 'vp-modra', dosah.x, hladina! * VYSKA_HLADINY, dosah.z, dosah.r * 0.86, rizeni.je.az, Math.PI, 93)
    vDostrelu = new Set()
    const mojeZbrane = my && !klid() && r?.zasah !== 'plnyTah' ? zbraneSvazu(my) : null
    if (mojeZbrane) for (const q of stav.svazy) if (q.strana === 'souper' && !q.vlastni && q.stav === 'boj' && naScene(q) && mojeZbrane.some((w) => dosahneNa(w, kdeBude(q)))) vDostrelu.add(q.id)
    const ohrozeni = cteCiziho ? plochyNepritele(cizi!) : new Set<string>()
    const kr = krid(), prehled = !my && !cteCiziho && rezim === 'pohyb' && !stavi() && !klid(), pocetHrozeb = prehled && !kr ? kolikHrozi() : null
    if (prehled) hrozbaCelku()
    if (my && (tah || listek || stavi())) patra(hladina!)
    if (tahK) patra(tahK.hl)
    if (stavi()) pasmo(hladina ?? 0)
    miny(my, r, kon)
    if (!stav.mise && !stavi() && stav.kolo >= stav.maxKol - 2) {
      cary.kruh(0, 0, 0, POLE_BITVY.polomer, ZELENA, 0.7, 1.6, 90)
      popisPlochy('pole', 'Na konci body tomu, kdo je tu silnější', 'vp-zelena', 0, 0, 0, POLE_BITVY.polomer, rizeni.je.az, Math.PI, 60)
    }

    // bez výběru klidný přehled; s výběrem jen svaz, jeho cíl a kdo mu hrozí, zbytek ztlumený, dokud na něj hráč nenajede
    const dulezite = new Set<string | null | undefined>([my?.id, cilId, najety, zkoumany, kryty?.id])
    if (my) {
      const o = plan.odhady[my.id]
      dulezite.add(o?.hrozba?.od).add(o?.zasahnu?.na)
      for (const z of plan.zamery) if (z.znamy && z.rozkaz?.cil === my.id) dulezite.add(z.svaz)
      if (vyhled?.svaz === my.id) for (const u of vyhled.utoci.slice(0, 3)) dulezite.add(u.od)
      for (const q of stav.svazy) if (rozkaz(q.id)?.postoj === 'kryt' && rozkaz(q.id)?.kryje === my.id) dulezite.add(q.id)
    }
    if (kr && !my) for (const id of Object.keys(kr.zamysly) as IdKridla[]) { const q = kr.zamysly[id]; if (q && (q.typ === 'uder' || q.typ === 'obejit') && kr.vybrane === id) dulezite.add(q.cil) }
    const hodne = stav.svazy.filter(naScene).length > 11
    const skupiny: Clen[] = []

    for (const s of stav.svazy) {
      if (!naScene(s)) continue
      const zasah = vDostrelu.has(s.id), ohrozeny = ohrozeni.has(s.id), kontakt = !znamy(s)
      const st = dulezite.has(s.id) || zasah || ohrozeny ? 2 : my || rezim !== 'pohyb' ? 0 : 1, vCili = rezim === 'cil' && s.strana === 'souper'
      const { p, r: R } = kde(s), nas = s.strana === 'hrac', c = nas ? MODRA : barvaCizich(s), jeVyb = s === my, jeCil = s.id === cilId, vKridle = kr && nas ? kridloSvazu(s.id) : null, vybK = !!vKridle && vKridle === kr!.vybrane && !my
      kresleno.set(s.id, { x: p.x, y: p.y, z: p.z, r: R })
      const utika = s.stav === 'utek', sl = utika ? 0.45 : 1, prsten = Math.min(R, 170) + 6

      // svislá čára ke střední rovině a kroužek na ní
      if (Math.abs(p.y) > 4 && st) {
        const a = (st === 2 ? 0.6 : 0.2) * sl
        cary.usek(p.x, p.y, p.z, p.x, 0, p.z, c, a, 1.2, a * 0.5, 1.2)
        if (st === 2) cary.kruh(p.x, 0, p.z, 13, c, 0.7 * sl, 1.4, 20)
      }
      cary.kruh(p.x, p.y, p.z, prsten, jeVyb || vybK ? ZLATA : c, (jeVyb || vybK ? 1 : st === 2 || vCili ? 0.6 : st ? 0.34 : 0.14) * sl, jeVyb ? 2.4 : 1.2, 40)
      if (zasah && !cteCiziho) cary.kruh(p.x, p.y, p.z, prsten + 6, ZELENA, 0.85, 1.8, 40)
      if (ohrozeny) cary.kruh(p.x, p.y, p.z, prsten + 6, CERVENA, 0.9, 1.8, 40)
      if (s.id === najety && !jeVyb) cary.kruh(p.x, p.y, p.z, prsten + 7, LED, 0.8, 1.4, 40)
      // čelo
      osy.z(s.celo)
      A.copy(p).addScaledVector(osy.f, prsten); B.copy(p).addScaledVector(osy.f, prsten + Math.max(30, prsten * 0.4))
      if (st) { const a = st === 2 ? sl : 0.6 * sl; usecka(A, B, jeVyb ? ZLATA : c, 0.45 * a, 1.6, 0.8 * a); cary.hrot(A, B, jeVyb ? ZLATA : c, 0.9 * a, jeVyb ? 13 : 8) }

      // režimy: na co se dá ťuknout
      if ((rezim === 'cil' && !nas && !utika) || (rezim === 'kryt' && velim(s) && !jeVyb)) for (let i = 0; i < 4; i++) {
        const u = (i / 4) * Math.PI * 2 + 0.4, d = prsten + 12
        cary.kruh(p.x, p.y, p.z, d, ZLATA, 1, 2.6, 48, 0, (q) => (Math.cos((q - u) * 1) > 0.88 ? 1 : 0))
      }

      const o = rozkaz(s.id), z = zameryPodle.get(s.id)
      const vyska = s.hladina === 1 ? '<span class="hl">▲</span>' : s.hladina === -1 ? '<span class="hl">▼</span>' : ''
      const tlumit = st === 0 && !vCili, jmenem = jeVyb || jeCil || s.id === zkoumam || s.id === najety || (!uzka && !tlumit && (nas || st === 2 || !hodne))
      const kou = s.kousek ? znakKousku(s.kousek, !!s.kousekPouzit, !!o?.kousek) : ''
      const zisk = zasah && vyhled?.svaz === my!.id ? vyhled.cile.get(s.id) : 0
      const hrozi = pocetHrozeb?.get(s.id) ?? 0
      const navic = `${zisk ? `<span class="zas">−${zisk}</span>` : ''}${ohrozeny ? VAROVANI : ''}${hrozi ? `${VAROVANI}<span class="hro">${hrozi}</span>` : ''}`
      // neurčený kontakt: jen to, co je vidět z dálky
      const telo = (jm: boolean) => kontakt ? `<span class="ot">?</span>${jm ? `<span>${cisty(s.jmeno)}</span>` : ''}<span>${velikostKontaktu(s)}</span>${vyska}${navic}` : `${s.vlastni ? svg(STIT, 'zn') : ''}${s.vlajkova ? '<span class="hv">★</span>' : ''}${svg(IK_TRIDY[s.trida])}${jm ? `<span>${cisty(s.jmeno)}</span>` : ''}${s.vlastni ? '<b class="ns">naši</b>' : ''}${jm ? svg(IK_FORMACE[nas && o ? o.formace : s.formace], 'f') : ''}<span>${zivych(s)}</span>${vyska}${kou}${utika ? '<span>prchá</span>' : ''}${!nas && z && !z.znamy && !utika ? '<span class="ot">?</span>' : ''}${navic}`
      const stitek: Stitek = {
        klic: s.id, svaz: s.id, bod: p.clone(), polomer: Math.min(R, 170) * 0.9, dulezitost: jeVyb ? 100 : s.id === najety ? 95 : jeCil ? 80 : tlumit ? 20 : st === 2 ? 70 : s.vlajkova ? 60 : nas ? 50 : 45,
        trida: `vp-sv vp-${s.strana}${s.vlastni ? ' vp-vlastni' : ''}${jeVyb ? ' vyb' : ''}${jeCil ? ' cil' : ''}${utika ? ' utek' : ''}${tlumit ? ' tlum' : ''}${zasah && !jeCil ? ' dostrel' : ''}${ohrozeny ? ' ohrozeny' : ''}`, html: telo(jmenem), kratky: jeVyb || !jmenem ? undefined : telo(false),
      }
      // vedlejší svazy, které by se štítky kryly, půjdou do společného
      // u křídel stačí jeden štítek za křídlo; jména svazů ukáže otevřené křídlo a najetí
      if (vKridle && !jeVyb && s.id !== najety && !otevreny(s.id)) { /* nic */ } else if (!jeVyb && !jeCil && s.id !== najety && s.id !== zkoumam && !ohrozeny && !vCili && st < 2 && !utika) skupiny.push({ s, p: p.clone(), stitek, clen: `<span class="cl">${kontakt ? '<span class="ot">?</span>' : svg(IK_TRIDY[s.trida]) + zivych(s)}${vyska}${hrozi ? VAROVANI : ''}</span>`, tlumit, plny: jmenem })
      else seznam.push(stitek)

      // plán ostatních vlastních svazů
      if (velim(s) && !jeVyb && o) {
        const { p: konec, leti: k } = konecLetu(s), t = cilPalby(o.cil ?? plan.odhady[s.id]?.zasahnu?.na)
        if (vKridle && !(my && otevreny(s.id))) {
          // za křídlo mluví jeho šipka, svaz ukáže jen místo, kde skončí
          if (k && !my) duch(s, o.formace, konec, celoPo(s, konec, t?.p ?? null, k), vybK ? ZLATA : MODRA, vybK ? 0.7 : 0.35, 50)
          continue
        }
        if (k) {
          draha(p, konec, MODRA, st === 2 ? 0.7 : st ? 0.55 : 0.2, 1.4, 14, 0, st ? 9 : 6)
          if (st) duch(s, o.formace, konec, celoPo(s, konec, t?.p ?? null, k), MODRA, st === 2 ? 0.45 : 0.22, 50)
          if (st === 2 && Math.abs(konec.y) > 4) cary.usek(konec.x, konec.y, konec.z, konec.x, 0, konec.z, MODRA, 0.3, 1, 0.12, 1)
        }
        const q = koho(s)
        if (q) { if (st) usecka(konec, cilLetu(q), LED, 0.4, 1.4, 0.4, 16) }
        else if (st === 2 && t && plan.odhady[s.id]?.vDosahu !== false) usecka(konec, t.p, SEDA, 0.05, 1, 0.28)
      }
      // záměry soupeře
      if (!nas && z?.znamy && z.rozkaz && !utika) {
        const k = z.rozkaz.kam
        const konec = k ? bodKam(k) : p.clone()
        if (k) {
          draha(p, konec, c, st === 2 ? 0.9 : st ? (kr ? 0.38 : 0.55) : 0.2, st === 2 ? 2 : 1.4, 18, 0, st === 2 ? 13 : st ? 9 : 6)
          if (st === 2) cary.kruh(konec.x, konec.y, konec.z, prsten * 0.55, c, 0.55, 1.2, 28)
          if (st === 2 && Math.abs(konec.y) > 4) cary.usek(konec.x, konec.y, konec.z, konec.x, 0, konec.z, CERVENA, 0.35, 1, 0.12, 1)
        }
        const t = st === 2 ? cilPalby(z.rozkaz.cil) : null
        if (t) usecka(konec, t.p, CERVENA, 0.5, 1.1, 0.12, 22)
      }
    }

    seskup(skupiny)
    stitky.lode = kr ? stav.svazy.filter(naScene).map((s) => { const { p, r: R } = kde(s); return { bod: p.clone(), polomer: Math.min(R, 170) } }) : []
    if (kr) kresliKridla()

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
      popis('pruchod', `${/setkání/.test(c.text) ? 'Místo setkání' : 'Průchod'}${c.postup > 0 ? ` ${Math.round(c.postup * 100)} %` : ''}`, 'vp-c vp-dobre', A.set(k.x, y, k.z), 85, k.polomer * 0.7)
    }

    if (my) vybranySvaz(my, r, kam, cilId)

    // slabé strany nepřítele pod myší / po ťuknutí
    const n = svaz(zkoumam)
    if (n && naScene(n) && znamy(n)) {
      const { p } = kde(n), z = zameryPodle.get(n.id)
      const f = z?.znamy && z.rozkaz ? z.rozkaz.formace : n.formace
      const h = polorozmery(n, f), oc = new Osy().z(n.celo)
      obrys(C.copy(p).addScaledVector(oc.f, h.z), oc.r.multiplyScalar(h.x), oc.u.multiplyScalar(h.y), SEDA, 0.6)
      if (!slabeStrany(n, p, n.celo, f, ZELENA, 'sl', 'vp-dobre', null, true)) popis('sl-nic', 'nemá slabou stranu', 'vp-c vp-nic', p, 30)
    }
    cary.hotovo(); plochy.hotovo(); stitky.nastav(seznam)
  }
  interface Clen { s: Svaz; p: T.Vector3; stitek: Stitek; clen: string; tlumit: boolean; plny: boolean }
  /** Štítky svazů jedné strany, které jsou na obrazovce u sebe, spojí do jednoho: ikona a počet za každý svaz. Jméno ukáže najetí. */
  function seskup(vse: Clen[]) {
    const kup: { x: number; y: number; cl: Clen[] }[] = []
    for (const c of vse) {
      const o = naObraz(c.p)
      if (!o || o.x < 0 || o.x > rizeni.sirka || o.y < 0 || o.y > rizeni.vyska) { seznam.push(c.stitek); continue }
      const dx = c.plny ? 92 : 66, dy = c.plny ? 30 : 40
      const k = kup.find((q) => q.cl[0].s.strana === c.s.strana && !q.cl[0].s.vlastni && !c.s.vlastni && q.cl.length < 5 && Math.abs(q.x - o.x) < dx && Math.abs(q.y - o.y) < dy)
      if (k) { k.x = (k.x * k.cl.length + o.x) / (k.cl.length + 1); k.y = (k.y * k.cl.length + o.y) / (k.cl.length + 1); k.cl.push(c) } else kup.push({ x: o.x, y: o.y, cl: [c] })
    }
    for (const { cl } of kup) {
      if (cl.length === 1) { seznam.push(cl[0].stitek); continue }
      const b = new T.Vector3(); for (const c of cl) b.add(c.p)
      // drží se nejvyššího svazu, ať čárka neukazuje do prázdna
      const nej = cl.reduce((a, c) => (c.p.distanceTo(b.clone().divideScalar(cl.length)) < a.p.distanceTo(b.clone().divideScalar(cl.length)) ? c : a))
      seznam.push({ klic: 'sk' + cl.map((c) => c.s.id).sort().join(), svaz: nej.s.id, bod: nej.p.clone(), polomer: nej.stitek.polomer, dulezitost: Math.max(...cl.map((c) => c.stitek.dulezitost)) + 1, trida: `vp-sv vp-${nej.s.strana} skup${cl.every((c) => c.tlumit) ? ' tlum' : ''}`, html: cl.map((c) => c.clen).join('') })
    }
  }
  const znamy = (s: Svaz) => s.strana === 'hrac' || s.urceny !== false
  const velikostKontaktu = (s: Svaz) => { const k = plan!.stav.kontakty[s.id]; return k ? JMENA_VELIKOSTI[k.velikost] : 'neurčený' }
  /** Výseče zbraní z místa a směru, kde svaz podle rozkazu skončí. */
  function zbraneSvazu(s: Svaz): Dostrel[] {
    const { p, leti } = konecLetu(s), t = cilPalby(rozkaz(s.id)?.cil ?? plan!.odhady[s.id]?.zasahnu?.na), c = celoPo(s, p, t?.p ?? null, leti)
    return dostrely(s, [p.x, p.y, p.z], hladinaVyska(p.y), [c.x, c.y, c.z])
  }
  function dosahneNa(w: Dostrel, p: T.Vector3): boolean {
    const dx = p.x - w.stred[0], dz = p.z - w.stred[2], d = Math.hypot(dx, dz)
    if (!w.nabito || d > w.vHladine[hladinaVyska(p.y)]) return false
    let u = Math.abs(Math.atan2(dx, dz) - Math.atan2(w.celo[0], w.celo[2])); if (u > Math.PI) u = 2 * Math.PI - u
    return u <= (w.uhel * Math.PI) / 360 + 0.05
  }
  /** Kde nepřítel skončí: podle známého záměru, jinak kde je teď. */
  function kdeBude(s: Svaz): T.Vector3 {
    const z = plan!.zamery.find((x) => x.svaz === s.id)
    return z?.znamy && z.rozkaz?.kam ? bodKam(z.rozkaz.kam) : bod(s.poloha)
  }
  /** Nápis přímo na ploše: na kraji kruhu nebo výseče, v místě, které je v obraze a co nejblíž zadanému úhlu. */
  function popisPlochy(klic: string, html: string, trida: string, x: number, y: number, z: number, r: number, uhel: number, rozsah: number, dulezitost: number) {
    const o = rizeni.okraje, sir = Math.min(120, html.length * 4 + 10)
    let nej = uhel, nr = r, nc = Infinity
    for (const k of [1, 0.72]) for (let i = 0; i < 25; i++) {
      const d = Math.ceil(i / 2) * (i % 2 ? 0.26 : -0.26); if (Math.abs(d) > rozsah * 0.86) continue
      const q = naObraz(A.set(x + Math.sin(uhel + d) * r * k, y, z + Math.cos(uhel + d) * r * k))
      if (!q || q.x < sir || q.x > rizeni.sirka - sir || q.y < o.nahore + 22 || q.y > rizeni.vyska - o.dole - 8) continue
      // čím dál od svazů (a tedy i jejich štítků) a od jiných nápisů, tím líp; od kraje plochy se odchází nerado
      let c = Math.abs(d) * 14 + (k < 1 ? 60 : 0)
      for (const m of obsazeno) { const dx = Math.max(0, Math.abs(m.x - q.x) - sir - m.w), dy = Math.max(0, Math.abs(m.y - q.y) - 14 - m.h); if (!dx && !dy) c += 90; else if (Math.hypot(dx, dy) < 26) c += 25 }
      if (c < nc) { nc = c; nej = uhel + d; nr = r * k }
    }
    const kam = naObraz(A.set(x + Math.sin(nej) * nr, y, z + Math.cos(nej) * nr)); if (kam) obsazeno.push({ x: kam.x, y: kam.y, w: sir, h: 12 })
    popis(klic, html, 'vp-plocha ' + trida, A.set(x + Math.sin(nej) * nr, y, z + Math.cos(nej) * nr), dulezitost)
  }
  function vysecZbrane(klic: string, w: Dostrel, c: Barva, sila: number, napis: string, trida: string) {
    const [x, y, z] = w.stred, uhel = Math.atan2(w.celo[0], w.celo[2]), p = (Math.min(360, w.uhel) * Math.PI) / 360, dokola = w.uhel >= 359
    if (w.hlavni) plochy.vysec(x, y, z, w.dosah, uhel - p, uhel + p, c, 0.02 * sila, 0.16 * sila)
    cary.kruh(x, y, z, w.dosah, c, (w.hlavni ? 0.9 : 0.4) * sila, w.hlavni ? 1.8 : 1.1, 90, 0, dokola ? undefined : (u) => { let d = Math.abs(u - uhel) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return d <= p ? 1 : 0 })
    if (!dokola && w.hlavni) for (const k of [-p, p]) cary.usek(x, y, z, x + Math.sin(uhel + k) * w.dosah, y, z + Math.cos(uhel + k) * w.dosah, c, 0.05 * sila, 1.2, 0.8 * sila)
    if (napis) popisPlochy(klic, napis, trida, x, y, z, w.dosah * 0.93, uhel, p, 92)
  }
  /** Nepřítel, kterého hráč čte: kam za kolo doletí a kam odtamtud dostřelí. Vrací naše svazy, které tam budou. */
  function plochyNepritele(n: Svaz): Set<string> {
    const zam = plan!.zamery.find((x) => x.svaz === n.id), r = zam?.znamy ? zam.rozkaz : null, zn = znamy(n), d = kamDoleti(n, r)
    const h = d.hladina, let_ = zn ? d.polomer[h] : 330, y = h * VYSKA_HLADINY, { x, z } = d.stred, ven = new Set<string>()
    if (let_ > 10) {
      plochy.vysec(x, y, z, let_, 0, Math.PI * 2, CERVENA, 0.10, 0.22, BOJISTE); cary.kruh(x, y, z, let_, CERVENA, 0.95, 2, 80, BOJISTE)
      popisPlochy('n-let', 'Kam doletí příští kolo', 'vp-cerv', x, y, z, let_ * 0.8, rizeni.je.az, Math.PI, 97)
    }
    if (r?.zasah === 'plnyTah') return ven
    if (r) {
      // záměr známe: výseč z místa, kam opravdu míří
      const p = bodKam(d.konec), c = celoPo(n, p, cilPalby(r.cil)?.p ?? null, !!r.kam), zb = dostrely(n, [p.x, p.y, p.z], h, [c.x, c.y, c.z])
      for (const w of zb) vysecZbrane('n-' + w.zbran, w, CERVENA, 0.95, w.hlavni ? 'Kam pak dostřelí' : '', 'vp-cerv')
      for (const s of plan!.stav.svazy) if (s.strana === 'hrac' && s.stav === 'boj' && naScene(s) && zb.some((w) => dosahneNa(w, konecLetu(s).p))) ven.add(s.id)
    } else {
      // záměr neznáme: všechno, kam by mohl po letu dosáhnout
      const dosah = let_ + (zn ? Math.max(0, ...dostrely(n, n.poloha, h, n.celo).filter((w) => w.nabito).map((w) => w.dosah)) : 420)
      cary.kruh(x, y, z, dosah, CERVENA, 0.7, 1.8, 120, 0, (u) => (Math.sin(u * 40) > 0 ? 1 : 0.1))
      popisPlochy('n-dos', 'Kam pak nejdál dostřelí', 'vp-cerv', x, y, z, dosah * 0.97, Math.atan2(kamera.position.x - x, kamera.position.z - z), Math.PI, 96)
      for (const s of plan!.stav.svazy) if (s.strana === 'hrac' && s.stav === 'boj' && naScene(s)) {
        const k = konecLetu(s).p; if (hrozby(vstup!.stav, s, { x: k.x, z: k.z, hladina: hladinaVyska(k.y) }).some((q) => q.svaz === n.id)) ven.add(s.id)
      }
    }
    return ven
  }
  /** Kam nepřítel po letu dosáhne: ze známého záměru výseče, jinak kruh kolem místa, kde je. */
  function dosahNepritele(n: Svaz): { vysece: Dostrel[] } | { x: number; y: number; z: number; r: number } {
    const zam = plan!.zamery.find((x) => x.svaz === n.id), r = zam?.znamy ? zam.rozkaz : null, d = kamDoleti(n, r)
    if (r) { const p = bodKam(d.konec), c = celoPo(n, p, cilPalby(r.cil)?.p ?? null, !!r.kam); return { vysece: r.zasah === 'plnyTah' ? [] : dostrely(n, [p.x, p.y, p.z], d.hladina, [c.x, c.y, c.z]).filter((w) => w.nabito) } }
    return { x: d.stred.x, y: d.hladina * VYSKA_HLADINY, z: d.stred.z, r: znamy(n) ? d.polomer[d.hladina] + Math.max(0, ...dostrely(n, n.poloha, d.hladina, n.celo).filter((w) => w.nabito).map((w) => w.dosah)) : 750 }
  }
  /** vzbouřené vlastní svazy: patří druhé straně, ale jsou to naši lidé */
  const barvaCizich = (s: Svaz) => (s.vlastni ? ZLATA : CERVENA)
  const nepratele = () => plan!.stav.svazy.filter((s) => s.strana === 'souper' && s.stav === 'boj' && naScene(s))
  /** Bez vybraného svazu: jemná červená mapa, kam celá jejich flotila v tomto kole dostřelí. Kde se překrývají, je sytější. */
  function hrozbaCelku() {
    let kraj: { x: number; y: number; z: number; r: number; u: number } | null = null, nz = -Infinity
    for (const n of nepratele()) {
      const d = dosahNepritele(n)
      const casti = 'vysece' in d ? d.vysece.filter((w) => w.hlavni).map((w) => ({ x: w.stred[0], y: w.stred[1], z: w.stred[2], r: w.dosah, u: Math.atan2(w.celo[0], w.celo[2]), p: (Math.min(360, w.uhel) * Math.PI) / 360 })) : [{ x: d.x, y: d.y, z: d.z, r: d.r, u: 0, p: Math.PI }]
      const barva = barvaCizich(n), sila = n.vlastni ? 0.35 : 1
      for (const c of casti) {
        plochy.vysec(c.x, c.y, c.z, c.r, c.u - c.p, c.u + c.p, barva, 0.012 * sila, 0.055 * sila, BOJISTE * 1.2)
        cary.kruh(c.x, c.y, c.z, c.r, barva, 0.32 * sila, 1.1, 72, 0, c.p > 3.1 ? undefined : (u) => { let q = Math.abs(u - c.u) % (2 * Math.PI); if (q > Math.PI) q = 2 * Math.PI - q; return q <= c.p ? 1 : 0 })
        if (!n.vlastni && c.z + c.r > nz) { nz = c.z + c.r; kraj = c }
      }
    }
    if (kraj) popisPlochy('hrozi', 'Až sem dostřelí oni', 'vp-cerv', kraj.x, kraj.y, kraj.z, kraj.r, 0, 1.3, 61)
  }
  function kolikHrozi(): Map<string, number> {
    if (ohrozeniVse?.klic === plan!.odhady) return ohrozeniVse.n
    const n = new Map<string, number>(), oni = nepratele().map((q) => [q.id, dosahNepritele(q)] as const)
    for (const s of plan!.stav.svazy) if (s.strana === 'hrac' && s.stav === 'boj' && naScene(s)) {
      const p = konecLetu(s).p, mozne = new Set(hrozby(vstup!.stav, s, { x: p.x, z: p.z, hladina: hladinaVyska(p.y) }).map((h) => h.svaz))
      n.set(s.id, oni.filter(([id, d]) => ('vysece' in d ? d.vysece.some((w) => dosahneNa(w, p)) : mozne.has(id))).length)
    }
    ohrozeniVse = { klic: plan!.odhady, n }
    return n
  }
  /** Rozestavení: kam smí hráč svazy postavit. */
  function pasmo(h: Hladina) {
    const y = h * VYSKA_HLADINY, z = (PASMO.od + PASMO.do) / 2
    plochy.ctverec(C.set(0, y, z), new T.Vector3(PASMO.x, 0, 0), new T.Vector3(0, 0, (PASMO.do - PASMO.od) / 2), MODRA, 0.13)
    obrys(C, new T.Vector3(PASMO.x, 0, 0), new T.Vector3(0, 0, (PASMO.do - PASMO.od) / 2), MODRA, 0.9)
    popis('pasmo', 'Tady stavíš flotilu', 'vp-plocha vp-modra', A.set(0, y, PASMO.od), 90)
  }
  /** Minová pole, která hráč zná, a místo, kam je vybraný svaz položí. */
  function miny(my: Svaz | null, r: Rozkaz | null, kon: T.Vector3 | null | undefined) {
    for (const m of plan!.stav.miny ?? []) {
      const [x, y, z] = m.poloha, nase = m.strana === 'hrac', c = nase ? MODRA : CERVENA
      plochy.vysec(x, y, z, m.polomer, 0, Math.PI * 2, c, 0.1, 0.24); cary.kruh(x, y, z, m.polomer, c, 0.9, 1.8, 48, 0, (u) => (Math.sin(u * 16) > -0.3 ? 1 : 0.1))
      const v = (p: T.Vector3) => Math.abs(p.y - y) < VYSKA_HLADINY / 2 && Math.hypot(p.x - x, p.z - z) < m.polomer
      const stoji = !!my && v(bod(my.poloha)), vleti = !!my && !!kon && v(kon)
      popis('mi' + m.id, `${nase ? 'Naše' : 'Jejich'} miny${stoji && !vleti ? `<small>odleť, bouchnou za ${MINY.naOdlet} s</small>` : vleti ? '<small>svaz tu bude stát v minách</small>' : nase ? '<small>vybuchují i pod našimi</small>' : ''}`, `vp-plocha ${nase && !stoji && !vleti ? 'vp-modra' : 'vp-cerv'}`, A.set(x, y, z), stoji || vleti ? 95 : 65)
    }
    if (my && r?.miny && kon) {
      cary.kruh(kon.x, kon.y, kon.z, MINY.polomer, ZLATA, 1, 2, 48, 0, (u) => (Math.sin(u * 16) > -0.3 ? 1 : 0.1))
      popis('kladu', 'Sem položí miny<small>ožijí příští kolo</small>', 'vp-plocha vp-zlata', A.set(kon.x, kon.y, kon.z + MINY.polomer), 91)
    }
  }
  /** Tři patra na kraji pole: jméno a k čemu hladina je. Kreslí se, když se svaz posouvá nebo mění výšku. */
  function patra(ted: Hladina) {
    const m = BOJISTE; let nej: [number, number, number, number] | null = null, nx = Infinity
    for (const e of [[-m, -m, -m, m], [m, -m, m, m], [-m, -m, m, -m], [-m, m, m, m]] as [number, number, number, number][]) {
      const o = naObraz(A.set((e[0] + e[2]) / 2, 0, (e[1] + e[3]) / 2)); if (o && o.x < nx) { nx = o.x; nej = e }
    }
    if (!nej) return
    for (const h of [1, 0, -1] as Hladina[]) {
      const y = h * VYSKA_HLADINY, zde = h === ted, d = HLADINY_DATA[h]
      cary.usek(nej[0], y, nej[1], nej[2], y, nej[3], zde ? ZLATA : SEDA, zde ? 0.9 : 0.45, zde ? 2 : 1.2)
      seznam.push({ klic: 'patro' + h, html: `<b>${d.jmeno}</b>${d.kCemu.toLowerCase()}${zde && !uzka ? `<small>${d.popis}</small>` : ''}`, trida: 'vp-patro' + (zde ? ' vyb' : ''), bod: new T.Vector3((nej[0] + nej[2]) / 2, y, (nej[1] + nej[3]) / 2), polomer: 0, dulezitost: 94, drz: true })
    }
  }
  const cilLetu = (s: Svaz) => konecLetu(s).p
  /** Ztráty a zásahy v jiné hladině; barva říká, jestli je to lepší než teď. */
  function vyhledHladiny(s: Svaz, h: Hladina, ted: Odhad | undefined): string {
    const o = vyhled?.svaz === s.id ? vyhled.hladiny.get(h) : null
    if (!o || !ted) return ''
    const z = stredOdhadu(o.ztratim), n = stredOdhadu(o.znicim), z0 = stredOdhadu(ted.ztratim), n0 = stredOdhadu(ted.znicim), sek = naSekci(plan!.stav, o)
    if (sek !== naSekci(plan!.stav, ted)) return `<i class="${z < z0 ? 'lep' : z > z0 ? 'hor' : 'nic'}">−${z}</i><i class="nic">${sek ? '◆' : '+'}${n}</i>`
    return `<i class="${z < z0 ? 'lep' : z > z0 ? 'hor' : 'nic'}">−${z}</i><i class="${n > n0 ? 'lep' : n < n0 ? 'hor' : 'nic'}">${sek ? '◆' : '+'}${n}</i>`
  }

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
        const dojde = stavi() || dosahLetu(s, f, r?.zasah ?? null, h, prulet(s)) > 0
        cary.kruh(z.x, h * V, z.z, zde ? 14 : 17, dojde ? ZLATA : SEDA, zde ? 1 : 0.85, zde ? 3 : 2, 24)
        if (!zde && plan!.rezim === 'pohyb') popis('th' + h, `${h > (kam?.hladina ?? s.hladina) ? '▲' : '▼'} ${JMENA_HLADIN[String(h)]}${stavi() || klid() ? `<i class="nic">${HLADINY_DATA[h].kCemu.toLowerCase()}</i>` : dojde ? vyhledHladiny(s, h, o) : '<i class="nic">nedoletí</i>'}`, 'vp-c vp-zlato vp-uzel', A.set(z.x, h * V, z.z), 96, 16, false, 2)
      }
    }

    // kam dostřelí z místa, kde svaz skončí: hlavní zbraň vyplněná výseč s nápisem, vedlejší jen obrys
    if (r?.zasah !== 'plnyTah') {
      const cteCiziho = !tah && (svaz(najety)?.strana === 'souper' || !!zkoumany)
      for (const w of zbraneSvazu(s)) vysecZbrane('dz-' + w.zbran, w, ZLATA, cteCiziho ? 0.25 : 1, w.hlavni && !cteCiziho ? w.nabito ? w.popis + (klid() ? '<small>střílí se až od 2. kola</small>' : '') : 'Došly náboje' : '', 'vp-zlata')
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
  /** `aspon` = o kolik px stačí svaz minout */
  function svazPod(x: number, y: number, dotyk: boolean, ber: (s: Svaz) => boolean, aspon = dotyk ? 26 : 17): Svaz | null {
    if (!plan) return null
    const ze = svaz(stitky.podBodem(x, y, dotyk ? 7 : 2))
    if (ze && ber(ze)) return ze
    // při tažení přitahuje i okolí štítku
    if (aspon >= 40) { const q = svaz(stitky.podBodem(x, y, 32, (id) => { const c = svaz(id); return !!c && c.strana === 'souper' && ber(c) })); if (q) return q }
    const strop = Math.min(rizeni.sirka, rizeni.vyska) * 0.2
    let nej: Svaz | null = null, cena = 1
    for (const s of plan.stav.svazy) {
      if (!naScene(s) || !ber(s)) continue
      const { p, r } = kde(s), o = naObraz(p)
      if (!o) continue
      const d = Math.hypot(o.x - x, o.y - y) / Math.max(aspon, Math.min(strop, r * o.mer * 0.85))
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
    if (!stavi() && h !== s.hladina && dosahLetu(s, rozkaz(s.id)?.formace ?? s.formace, rozkaz(s.id)?.zasah ?? null, h, prulet(s)) <= 0) return
    const n = orez(s, { ...k, hladina: h })
    if (tah) { tah.kam = n; tah.zmena = true; cekaEmise = true } else {
      const o = naObraz(bodKam({ ...k, hladina: h }))
      if (!listek || listek.svaz !== s.id) listek = { svaz: s.id, pred: plan.odhady[s.id], x: 0, y: 0, do: 0, dotyk: false }
      Object.assign(listek, { x: (o?.x ?? rizeni.sirka / 2) + 24, y: (o?.y ?? rizeni.vyska / 2), do: performance.now() + 1800 })
      vysliPohyb(s.id, n, true)
    }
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

  /** Dvojklik: přiletět na účinný dostřel a pálit. Hladinu nechá, jak ji hráč zvolil; lepší bok si najde sám. */
  function utok(my: Svaz, cil: string, x: number, y: number, dotyk: boolean) {
    const t = cilPalby(cil); if (!t || !plan) return
    const zam = t.svaz ? plan.zamery.find((z) => z.svaz === cil) : null
    const c = zam?.znamy && zam.rozkaz?.kam ? bodKam(zam.rozkaz.kam) : t.p, r = rozkaz(my.id), h = r?.kam?.hladina ?? my.hladina
    const chci = Math.max(t.svaz ? 60 : 190, TRIDY[my.trida].dosah * 0.55), dy = c.y - h * VYSKA_HLADINY, vod = Math.sqrt(Math.max(40 * 40, chci * chci - dy * dy))
    const dx = my.poloha[0] - c.x, dz = my.poloha[2] - c.z, d = Math.hypot(dx, dz) || 1
    const kam = d <= vod && h === my.hladina ? null : orez(my, d <= vod ? { ...vBode(my), hladina: h } : { x: c.x + dx / d * vod, z: c.z + dz / d * vod, hladina: h })
    listek = { svaz: my.id, pred: listek?.svaz === my.id ? listek.pred : plan.odhady[my.id], x, y, do: performance.now() + 2200, dotyk }; nadCilem = null
    zkoumany = t.svaz ? cil : null; docasne.set(my.id, kam); spinavy = true
    vysli({ typ: 'utok', svaz: my.id, cil, kam: kam && { x: Math.round(kam.x), z: Math.round(kam.z), hladina: kam.hladina } })
  }
  /** Štítek jiné hladiny na táhle je taky tlačítko. */
  const stitekHladiny = (x: number, y: number): Hladina | null => {
    const s = vybrany(), k = s && plan?.rezim === 'pohyb' && !koho(s) ? stitky.klicPod(x, y, 'th', 5) : null
    return k ? (Number(k.slice(2)) as Hladina) : null
  }
  /** Je kurzor nad vybraným svazem, jeho cílem letu nebo táhlem? Tam kolečko mění hladinu, jinde přibližuje. */
  function nadVybranym(x: number, y: number): boolean {
    const my = vybrany(); if (!my || plan?.rezim !== 'pohyb' || koho(my)) return false
    if (tah || (listek && listek.svaz === my.id) || (pusteno?.svaz === my.id && Math.hypot(pusteno.x - x, pusteno.y - y) < 40) || uzelPod(x, y, false) !== null || stitekHladiny(x, y) !== null || svazPod(x, y, false, () => true) === my) return true
    const k = konecLetu(my), o = naObraz(k.p); return !!o && Math.hypot(o.x - x, o.y - y) < Math.max(22, Math.min(80, kde(my).r * o.mer))
  }
  /** Na co šel poslední ťuk. Druhý ťuk dvojťuku platí pro totéž, i když se mezitím štítek přejmenoval nebo posunul. */
  let prvniTuk: string | null = null
  const smi = () => zapnuto
  const odpojVstup = pripojVstup(platno, {
    stisk(x, y, dotyk) {
      podPrstem = null; podKridlem = null
      if (!plan || plan.rezim !== 'pohyb') return 'nic'
      const my = vybrany()
      if (my) {
        if (uzelPod(x, y, dotyk) !== null || stitekHladiny(x, y) !== null) { podPrstem = { svaz: my.id, druh: 'tahlo', dotyk }; return 'tahni' }
        const k = konecLetu(my), o = k.leti ? naObraz(k.p) : null
        if (o && Math.hypot(o.x - x, o.y - y) < Math.max(dotyk ? 30 : 20, Math.min(70, polomerFormace(rozkaz(my.id)?.formace ?? my.formace, my.lode.length, TRIDY[my.trida].rozestup) * o.mer * 0.7))) { podPrstem = { svaz: my.id, druh: 'rovina', dotyk }; return 'tahni' }
      }
      if (krid()) {
        const n = kridloPod(x, y, dotyk)
        if (n && !(my && n.svaz && otevreny(n.svaz.id))) { if (n.id === 'transporty') return 'nic'; podKridlem = { id: n.id, dotyk }; return 'tahni' }
      }
      const s = svazPod(x, y, dotyk, () => true)
      if (velim(s)) { podPrstem = { svaz: s.id, druh: 'rovina', dotyk }; return 'tahni' }
      return 'nic'
    },
    tahZacal(x, y) {
      if (podKridlem) { zacniTahK(podKridlem.id, x, y, podKridlem.dotyk); return }
      if (!podPrstem || !plan) return
      const s = svaz(podPrstem.svaz)
      if (!velim(s)) return
      if (plan.vybrany !== s.id) vyber(s.id)
      zkoumany = null; najed(null)
      const puvodne = rozkaz(s.id)?.kam ?? null, k0 = puvodne ?? vBode(s), o = naObraz(bodKam(k0))
      // svaz se nesmí utrhnout: táhne se o tolik, o kolik se pohne prst, i když hráč vezme štítek
      tah = { svaz: s.id, druh: podPrstem.druh, kam: puvodne, puvodne, x, y, zmena: false, dx: o ? o.x - x : 0, dy: o ? o.y - y : 0 }
      listek = { svaz: s.id, pred: plan.odhady[s.id], x, y, do: Infinity, dotyk: podPrstem.dotyk }; nadCilem = null
      platno.style.cursor = 'grabbing'
    },
    tah(x, y) { if (tahK) tahniK(x, y); else if (tah) { tah.x = x; tah.y = y; if (listek) { listek.x = x; listek.y = y } tahni() } },
    tahKonec(zrusit) {
      if (tahK) { konecTahuK(zrusit); return }
      const t = tah
      tah = null; podPrstem = null; cekaEmise = false; platno.style.cursor = ''; spinavy = true
      if (listek) listek.do = performance.now() + 1500
      if (!t || !t.zmena) { listek = null; return }
      if (zrusit) listek = null; else pusteno = { svaz: t.svaz, x: t.x, y: t.y }
      if (zrusit) vysliPohyb(t.svaz, t.puvodne, false)
      else vysliPohyb(t.svaz, t.kam, true)
    },
    tuk(x, y, dotyk) {
      prvniTuk = null
      if (!plan || tukKridla(x, y, dotyk)) return
      const h = uzelPod(x, y, dotyk) ?? stitekHladiny(x, y)
      if (tukRezimu(x, y, dotyk)) return
      if (h !== null) { zmenHladinu(h); return }
      const s = svazPod(x, y, dotyk, () => true), my = vybrany()
      prvniTuk = s?.id ?? null
      if (s?.strana === 'hrac') { zkoumany = null; if (velim(s)) vyber(s.id); spinavy = true; return }
      if (s) {
        // s vybraným svazem je ťuknutí rovnou volba cíle; slabé strany nepřítele zůstanou ukázané
        zkoumany = s.id; if (najety !== s.id) vysli({ typ: 'najeti', svaz: s.id })
        vysli({ typ: 'zkoumat', svaz: s.id })
        if (my && !stavi() && s.stav === 'boj' && rozkaz(my.id)?.cil !== s.id) {
          listek = { svaz: my.id, pred: plan.odhady[my.id], x, y, do: performance.now() + 1800, dotyk }; nadCilem = null
          vysli({ typ: 'cil', svaz: my.id, cil: s.id })
        }
        spinavy = true; return
      }
      // sekce stanice: první ťuk ukáže stav, druhý z ní udělá cíl
      const k = sekcePod(x, y, dotyk)
      if (k && !zkoumany) {
        prvniTuk = k.id
        if (my) { sekceZkoumana = null; vysli({ typ: 'cil', svaz: my.id, cil: k.id }) } else sekceZkoumana = k.id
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
      // druhé ťuknutí na křídlo otevře jeho svazy, i když přišlo rychle
      if (krid() && (!vybrany() || kridloPod(x, y, dotyk)?.svaz !== vybrany())) { this.tuk(x, y, dotyk); return }
      const s = prvniTuk ? svaz(prvniTuk) : svazPod(x, y, dotyk, () => true)
      if (s?.strana === 'hrac' && plan?.rezim === 'pohyb') { if (velim(s)) vyber(s.id); naSvaz(s.id); return }
      const my = vybrany(), k = s ? null : prvniTuk ? { id: prvniTuk } : sekcePod(x, y, dotyk)
      if (my && !stavi() && plan?.rezim === 'pohyb' && (s?.stav === 'boj' || k)) utok(my, s?.id ?? k!.id, x, y, dotyk)
      else this.tuk(x, y, dotyk)
    },
    pravyTuk(x, y) {
      if (stavi()) return
      const my = vybrany(), s = svazPod(x, y, false, (q) => q !== my), vk = krid()?.vybrane
      if (vk && vk !== 'transporty' && !my) { const z = zamyslPod(vk, x, y, false); if (z?.nasi) vysliZamysl(vk, z.z, true, x, y); else if (z) { listekK = { id: vk, x, y, do: performance.now() + (z.ne ? 2600 : 1600), dotyk: false, ...(z.ne ? { ne: z.ne } : {}) }; if (!z.ne) vysliZamysl(vk, z.z, true, x, y) } return }
      if (my && s?.strana === 'souper' && s.stav === 'boj') vysli({ typ: 'cil', svaz: my.id, cil: s.id })
      else if (my && velim(s)) vysli({ typ: 'kryt', svaz: my.id, kryje: s.id })
      else if (my) { const k = sekcePod(x, y, false); if (k) vysli({ typ: 'cil', svaz: my.id, cil: k.id }) }
    },
    najeti(x, y) {
      if (!plan) return
      const uzel = uzelPod(x, y, false) ?? stitekHladiny(x, y), s = svazPod(x, y, false, () => true)
      najed(uzel === null ? s?.id ?? null : null)
      const kn = uzel === null && !s && plan.rezim !== 'kryt' ? sekcePod(x, y, false)?.id ?? null : null
      if (kn !== sekceNajeta) { sekceNajeta = kn; spinavy = true }
      const my = vybrany(), cil = uzel === null && plan.rezim !== 'kryt' ? (s?.strana === 'souper' && s.stav === 'boj' ? s.id : kn) : null
      if (my && cil && !stavi() && rozkaz(my.id)?.cil !== cil) {
        if (nadCilem?.svaz !== my.id || nadCilem.cil !== cil || nadCilem.klic !== plan.odhady) nadCilem = { klic: plan.odhady, svaz: my.id, cil, o: coKdyby(vstup!, my.id, { cil }), x, y }
        nadCilem.x = x; nadCilem.y = y
      } else nadCilem = null
      const jde = kn ? true : plan.rezim === 'cil' ? s?.strana === 'souper' : plan.rezim === 'kryt' ? velim(s) && s.id !== plan.vybrany : !!s
      platno.style.cursor = uzel !== null ? 'ns-resize' : jde ? (velim(s) && plan.rezim === 'pohyb' ? 'grab' : 'pointer') : krid() && stitky.klicPod(x, y, 'kr-', 2) ? 'grab' : plan.rezim === 'cil' ? 'crosshair' : ''
    },
    odjeti() { nadCilem = null; najed(null); if (sekceNajeta) { sekceNajeta = null; spinavy = true } },
    otoc(dx, dy) { sleduje = null; posledniPohled = null; rizeni.otoc(dx, dy) },
    posun(dx, dy) { sleduje = null; posledniPohled = null; rizeni.posun(dx, dy) },
    natoc(u) { sleduje = null; posledniPohled = null; rizeni.natoc(u) },
    pribliz(k, x, y) { sleduje = null; posledniPohled = null; rizeni.priblizK(k, x, y) },
    nadVybranym: (x, y) => !!tahK || nadVybranym(x, y),
    hladina(o) { if (tahK) { tahK.hl = T.MathUtils.clamp(tahK.hl + o, -1, 1) as Hladina; tahniK(tahK.x, tahK.y); return true } const s = vybrany(); if (s) zmenHladinu(T.MathUtils.clamp((kamLeti(s) ?? vBode(s)).hladina + o, -1, 1) as Hladina) },
  }, smi)

  function tahni() {
    const s = svaz(tah!.svaz)
    if (!tah || !velim(s)) return
    const k = tah.kam ?? vBode(s)
    let n: Kam | null
    if (tah.druh === 'tahlo') {
      let h = k.hladina, d0 = Infinity
      for (const q of [-1, 0, 1] as Hladina[]) {
        if (!stavi() && dosahLetu(s, rozkaz(s.id)?.formace ?? s.formace, rozkaz(s.id)?.zasah ?? null, q, prulet(s)) <= 0 && q !== s.hladina) continue
        const o = naObraz(A.set(k.x, q * VYSKA_HLADINY, k.z)), d = o ? Math.hypot(o.x - tah.x, o.y - tah.y) : Infinity
        if (d < d0) { d0 = d; h = q }
      }
      n = h === k.hladina ? tah.kam : orez(s, { ...k, hladina: h })
    } else n = orez(s, bodPod(tah.x + tah.dx, tah.y + tah.dy, s, k.hladina))
    if ((tah.zmena || tah.druh === 'tahlo') && stejne(n, tah.kam)) return
    tah.kam = n; tah.zmena = true; cekaEmise = true; spinavy = true
  }

  // ---------- kamera ----------
  const koule = () => {
    if (!plan) return []
    const v = plan.stav.svazy.filter(naScene).map((s) => { const k = kde(s); return { p: k.p.clone(), r: Math.min(k.r, 170) * 0.85 } })
    // pevnost je cíl mise: musí být celá v obraze i se štítky nad ní
    if (plan.stav.stanice.rezim === 'pevnost') for (const s of plan.stav.stanice.sekce) { const m = mistoSekce(s); v.push({ p: m.p.clone().setY(m.p.y + m.h.y), r: 34 }) }
    for (const c of plan.stav.mise?.cile ?? []) if (c.stav === 'bezi' && c.cil.druh === 'dovest') v.push({ p: new T.Vector3(c.cil.kam.x, c.cil.kam.hladina * VYSKA_HLADINY, c.cil.kam.z), r: c.cil.kam.polomer })
    return v
  }
  const jeVysoky = () => rizeni.sirka < rizeni.vyska
  function pohled(druh: 'prehled' | 'zboku' | 'shora', hned = false) {
    if (!plan) { cekaPohled = druh; return }
    cekaPohled = null; posledniPohled = druh
    const [az, sklon] = druh === 'prehled' ? (jeVysoky() ? [0.1, 0.92] : [0.34, 0.4]) : druh === 'zboku' ? [Math.PI / 2, 0] : [0, MAX_SHORA]
    let k = koule()
    const my = vybrany()
    if (druh === 'zboku' && my && jeVysoky()) { // na úzkém displeji jen okolí vybraného svazu, jinak by hladiny splynuly
      const p = kde(my).p, z = konecLetu(my).p
      k = k.filter((q) => Math.min(Math.abs(q.p.z - p.z), Math.abs(q.p.z - z.z)) < 330); k.push({ p: z.clone(), r: 60 })
    }
    if (druh === 'zboku') for (const h of [-1, 1]) k.push({ p: new T.Vector3(k[0]?.p.x ?? 0, h * VYSKA_HLADINY, k[0]?.p.z ?? 0), r: 34 })
    let z = rizeni.zaramuj(k, az, sklon, druh === 'prehled' ? undefined : UZKY)
    // hodně široký obraz (telefon naležato, 21:9): pohled šikmo z boku využije šířku a lodě jsou větší
    const o = rizeni.okraje
    if (druh === 'prehled' && rizeni.sirka / Math.max(1, rizeni.vyska - o.nahore - o.dole) > 2.6) for (const a of [0.65, 0.95]) { const q = rizeni.zaramuj(k, a, 0.42); if (q.vzdal < z.vzdal * 0.93) z = q }
    rizeni.leti(z, hned)
  }
  function naSvaz(id: string) {
    const s = svaz(id)
    if (!s) return
    posledniPohled = null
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
    if (zapnuto && !drziKridlo && !tah) { ramuj(dt); rizeni.snimek(dt) }
    if (!plan) return
    cary.cas.value = (cary.cas.value + Math.min(dt, 0.1)) % 3600
    if (cekaEmise && tah && performance.now() - emise > Math.max(33, emiseTrva * 2.5)) {
      cekaEmise = false
      vysliPohyb(tah.svaz, tah.kam, false)
    }
    if (cekaEmise && tahK && performance.now() - emise > Math.max(33, emiseTrva * 2.5)) { cekaEmise = false; vysliZamysl(tahK.id, tahK.z, false) }
    if (!spinavy) for (const s of plan.stav.svazy) {
      const o = kresleno.get(s.id)
      if (!o || !naScene(s)) continue
      const { p, r } = kde(s)
      if (Math.abs(p.x - o.x) + Math.abs(p.y - o.y) + Math.abs(p.z - o.z) + Math.abs(r - o.r) > 1.5) { spinavy = true; break }
    }
    tma.nastav(rizeni.je.vzdal + 1500, dt)
    const ctvrt = Math.round(rizeni.je.az * 4) + (zBoku() ? 0.5 : 0) + 1000 * Math.round(Math.log2(rizeni.je.vzdal) * 5)
    if (ctvrt !== minulyAz) { minulyAz = ctvrt; spinavy = true }
    if (!tah && performance.now() > vyhledZa) dopocitej()
    if (spinavy) postav()
    kamera.updateMatrixWorld()
    const o = rizeni.okraje
    stitky.snimek(kamera, rizeni.sirka, rizeni.vyska, { x0: 6, y0: o.nahore - 6, x1: rizeni.sirka - 6, y1: rizeni.vyska - o.dole + 4 }, dt)
    ukazListek()
  })

  /** Po chvíli klidu dopočítá výhled vybraného svazu, po jednom výpočtu na snímek. */
  function dopocitej() {
    const my = vybrany()
    if (!plan || !my || plan.rezim !== 'pohyb' || stavi()) return
    if (!vyhled || vyhled.klic !== plan.odhady || vyhled.svaz !== my.id) {
      vyhled = { klic: plan.odhady, svaz: my.id, hladiny: new Map(), utoci: [], cile: new Map() }
      if (Object.keys(plan.rozkazy).length) { vyhled.utoci = kdoTrefi(vstup!, my.id); spinavy = true }
      return
    }
    const dalsi = jineHladiny(vstup!, my.id).find((x) => !vyhled!.hladiny.has(x.hladina))
    if (dalsi) { vyhled.hladiny.set(dalsi.hladina, coKdyby(vstup!, my.id, dalsi.zmena)); spinavy = true; return }
    const cil = [...vDostrelu].find((id) => !vyhled!.cile.has(id))
    if (cil) { const o = coKdyby(vstup!, my.id, { cil }); vyhled.cile.set(cil, o?.zasahnu?.na === cil ? stredOdhadu(o.znicim) : 0); spinavy = true }
  }
  /** U prstu: co záměr znamená a co křídlo bude stát. */
  function ukazListekK(): boolean {
    const l = listekK, k = l && krid()?.kridla.find((q) => q.id === l.id)
    if (!l || !k || !plan || performance.now() > l.do) { listekK = null; return false }
    const v = rizeni.okraje, vyrez = { x0: 6, y0: v.nahore - 4, x1: rizeni.sirka - 6, y1: rizeni.vyska - v.dole + 4 }
    if (l.ne) { stitky.listek({ html: `<div class="hor">${cisty(l.ne)}</div>`, x: l.x, y: l.y, dotyk: l.dotyk, vyrez }); return true }
    const z = tahK ? tahK.z : krid()!.zamysly[l.id], [o] = odhadKridel(plan.stav, [k], Object.values(plan.rozkazy), plan.zamery, plan.odhady)
    if (!z || !o) return false
    let html = `<p>${cisty(popisZamyslu(z, jmenoCile))}</p>`
    if ((z.typ === 'uder' || z.typ === 'obejit') && svaz(z.cil)?.vlastni) html += '<div class="hor">Jsou to naši lidé</div>'
    if (klid()) html += '<div class="nic">v 1. kole se nestřílí</div>'
    else html += `${o.vDosahu ? `<div><span>Zničíme</span><b class="lep">${o.znicim[0] === o.znicim[1] ? o.znicim[0] : o.znicim.join('–')}</b></div>` : `<div class="nic">${z.typ === 'uder' || z.typ === 'obejit' ? 'tohle kolo ještě nedostřelí' : 'nikoho nedostřelí'}</div>`}<div><span>Ztratíme</span><b${o.ztratim[1] ? ' class="hor"' : ''}>${o.ztratim[0] === o.ztratim[1] ? o.ztratim[0] : o.ztratim.join('–')}</b></div>`
    stitky.listek({ html, x: l.x, y: l.y, dotyk: l.dotyk, vyrez })
    return true
  }
  function ukazListek() {
    if (listekK && ukazListekK()) return
    const l = listek
    if (l && (performance.now() > l.do || (tah && !tah.zmena))) { if (!tah) { listek = null; spinavy = true } stitky.listek(null); return }
    const n = l ? null : nadCilem, id = l?.svaz ?? n?.svaz, my = svaz(id ?? null)
    if (!plan || !id || !my || (!l && !n)) { stitky.listek(null); return }
    const po = l ? plan.odhady[id] : n!.o, pred = l ? l.pred : plan.odhady[id]
    if (!po) { stitky.listek(null); return }
    const radek = (jm: string, a: number | null, b: number, lepsiVic: boolean) => {
      const c = a === null || a === b ? '' : (b > a) === lepsiVic ? 'lep' : 'hor'
      return `<div><span>${jm}</span>${a !== null && a !== b ? `<s>${a}</s><em>→</em>` : ''}<b class="${c}">${b}</b></div>`
    }
    const f = rozkaz(id)?.formace ?? my.formace, h = po.hrozba, odkud = h && h.smer !== 'celo' ? `${JMENA_SMERU[h.smer]} ${krat(FORMACE[f].dostava[h.smer])}` : ''
    const na = po.zasahnu && po.vDosahu ? svaz(po.zasahnu.na) : null, sekce = po.zasahnu && !na ? plan.stav.stanice.sekce.find((k) => k.id === po.zasahnu!.na) : null
    let html = n ? `<p>Cíl ${cisty(svaz(n.cil)?.jmeno ?? plan.stav.stanice.sekce.find((k) => k.id === n.cil)?.jmeno ?? '')}</p>${svaz(n.cil)?.vlastni ? '<div class="hor">Jsou to naši lidé</div>' : ''}` : ''
    const dostreli = po.vDosahu && (!n || po.zasahnu?.na === n.cil)
    if (dostreli) html += radek(sekce ? 'Ubereš' : 'Zničíš', pred?.zasahnu && !!sekce === naSekci(plan.stav, pred) ? stredOdhadu(pred.znicim) : null, stredOdhadu(po.znicim), true)
    else html += `<div class="nic">${n ? 'Odsud nedostřelíš' : 'Nikoho nedostřelíš'}</div>`
    html += radek('Ztratíš', pred ? stredOdhadu(pred.ztratim) : null, stredOdhadu(po.ztratim), false)
    if (na && dostreli) html += `<div class="${FORMACE[planFormace(na)].dostava[po.zasahnu!.smer] >= SLABA ? 'lep' : 'nic'}">Trefíš ${n ? '' : 'svaz ' + cisty(na.jmeno) + ' '}${JMENA_SMERU[po.zasahnu!.smer]} ${krat(FORMACE[planFormace(na)].dostava[po.zasahnu!.smer])}</div>`
    if (!n) html += odkud ? `<div class="hor">Trefí tě ${cisty(svaz(h!.od)?.jmeno ?? '')} ${odkud}</div>` : h ? '<div class="lep">Slabá strana krytá</div>' : ''
    else html += '<div class="nic">klik cíl, dvojklik útok</div>'
    const o = rizeni.okraje
    stitky.listek({ html, x: l?.x ?? n!.x, y: l?.y ?? n!.y, dotyk: l?.dotyk ?? false, vyrez: { x0: 6, y0: o.nahore - 4, x1: rizeni.sirka - 6, y1: rizeni.vyska - o.dole + 4 } })
  }

  function zapni(ano: boolean) {
    if (ano === zapnuto) return
    zapnuto = ano
    if (ano) { if (uzVidel) rizeni.prevezmi() } else {
      tah = null; tahK = null; drziKridlo = false; listekK = null; podPrstem = null; podKridlem = null; cekaEmise = false; najed(null); platno.style.cursor = ''
      if (kamera.fov !== rizeni.zaklad) { kamera.fov = rizeni.zaklad; kamera.updateProjectionMatrix() }
    }
  }

  return {
    ukazat(p) {
      if (p?.odhady !== plan?.odhady || p?.vybrany !== plan?.vybrany) vyhledZa = performance.now() + 140
      if (p?.vybrany !== plan?.vybrany && listek?.svaz !== p?.vybrany) listek = null
      if (nadCilem && (nadCilem.klic !== p?.odhady || nadCilem.svaz !== p?.vybrany)) nadCilem = null
      vstup = p; plan = p && { ...p, stav: coVidi(p.stav, 'hrac') }; spinavy = true; docasne.clear()
      skupina.visible = !!p; stitky.ukaz(!!p)
      if (!p) { tah = null; tahK = null; drziKridlo = false; listekK = null; listek = null; nadCilem = null; vyhled = null; stitky.listek(null); najety = null; zkoumany = null; sekceNajeta = sekceZkoumana = null; cekaEmise = false; kresleno.clear(); tma.zhasni(); return }
      if (tah && !velim(svaz(tah.svaz))) tah = null
      if (zkoumany && !svaz(zkoumany)) zkoumany = null
      if (!rucne) zapni(true)
      if (zmerenoStavi !== stavi() || zmerenoKridla !== !!plan?.kridla) zmer()
      const nova = p.stav.seed !== seed
      seed = p.stav.seed
      if (!uzVidel || nova) { uzVidel = true; pohled(cekaPohled ?? 'prehled', true) } else if (cekaPohled) pohled(cekaPohled)
    },
    tahKridla(id, x, y, faze, nad) {
      const r = platno.getBoundingClientRect(), X = x - r.left, Y = y - r.top
      if (!krid()) { tahK = null; drziKridlo = false; return }
      if (faze === 'stisk') { drziKridlo = true; return }
      if (faze === 'konec' || faze === 'zrusit') { if (tahK) konecTahuK(faze === 'zrusit'); drziKridlo = false; return }
      if (!tahK) zacniTahK(id, X, Y, matchMedia('(pointer: coarse)').matches)
      if (faze === 'tah') tahniK(X, Y, nad)
      else if (tahK) { if (tahK.z) { cekaEmise = true; spinavy = true } Object.assign(tahK, { z: null, ne: null, nasi: null, x: X, y: Y }); listekK = null }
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
const STIT = 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z'
const VAROVANI = '<svg class="ohr" viewBox="0 0 24 24"><path d="M12 2l11 20H1zM11 9v6h2V9zM11 17v2h2v-2z" fill-rule="evenodd"/></svg>'
const MIN_POLO = new T.Vector3(24, 24, 24), MAX_SHORA = 1.53
