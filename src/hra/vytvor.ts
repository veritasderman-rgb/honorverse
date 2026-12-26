/** Hlavní smyčka: drží stav, spojuje jádro, soupeře, scénu a zvuk. */
import { novaBitva, novaMise, provedKolo, odhad, vychoziRozkaz } from '../jadro'
import { MISTA, VELIKOSTI, ZASAHY } from '../jadro/data'
import type { Rozkaz, StavBitvy, Zasah, Zvrat, Udalost, ZaznamKola, Odhad } from '../jadro/typy'
import { naplanujPoCastech, zamery, poradit, rozestavSoupere } from '../souper'
import type { Scena, UdalostSceny } from '../scena/smlouva'
import type { Zvuk } from '../zvuk/smlouva'
import { PRIBEH, rizeni } from './rizeni'
import { datumPraha, denniBitva, denniZadani } from './denni'
import { prekryv, rozestav, stabRozestavi, type Rozestaveni } from '../jadro'
import { sestavaPodleId, zapamatovane, zapamatuj, zapamatujSestavu } from './rozestaveni'
import { rozestavPodle, rozkazySestavy } from '../jadro/sestavy'
import { majiMiny } from '../jadro/vyzbroj'
import { KLIC as KLIC_TAZENI, nacti as nactiTazeni, uloz as ulozTazeni } from '../tazeni/uloziste'
import { vytvorHlasky } from './hlasky'
import type { Plavba } from './plavba'
import { vytvorOvladacSystemu } from '../ui/system.ovladac'
import { vytvorKampan } from './kampan'
import { SYSTEM } from '../tazeni/plavba'
import { doplnKridla, navrhniNavic, navrhniPoCastech, odhadKridel, prelozit, rozdelKridla, stredKridla, type Kridlo, type Zamysly } from '../veleni'
import { vytvorDalku } from './dalka'
import type { Prostredi } from '../souboj/klient'
import type { Hra, HraAkce, HraStav, StavVeleni } from './hra'
import { svazySkupiny } from './veleni'

const KLIC = 'velkoadmiral-1'
interface Ulozeno { misto?: HraStav['nastaveni']['misto']; velikost?: HraStav['nastaveni']['velikost']; obtiznost?: HraStav['nastaveni']['obtiznost']; zvuk?: HraStav['zvuk']; film?: boolean; pruvodce?: boolean; podrobne?: boolean }
const nacti = (): Ulozeno => { try { return zkontroluj(JSON.parse(localStorage.getItem(KLIC) ?? '{}')) } catch { return {} } }
/** Neznámé nebo poškozené hodnoty se zahodí, ať starý zápis neshodí menu ani scénu. */
function zkontroluj(x: unknown): Ulozeno {
  const u = (typeof x === 'object' && x !== null ? x : {}) as Ulozeno, v: Ulozeno = {}
  if (u.misto && Object.hasOwn(MISTA, u.misto)) v.misto = u.misto
  if (u.velikost && Object.hasOwn(VELIKOSTI, u.velikost)) v.velikost = u.velikost
  if (u.obtiznost === 'lehka' || u.obtiznost === 'stredni' || u.obtiznost === 'tezka') v.obtiznost = u.obtiznost
  const mira = (n: unknown, jinak: number) => (typeof n === 'number' && n >= 0 && n <= 1 ? n : jinak)
  if (typeof u.zvuk === 'object' && u.zvuk) v.zvuk = { hudba: mira(u.zvuk.hudba, 0.6), efekty: mira(u.zvuk.efekty, 0.8), ticho: u.zvuk.ticho === true }
  if (typeof u.film === 'boolean') v.film = u.film
  if (u.pruvodce === true) v.pruvodce = true
  if (u.podrobne === true) v.podrobne = true
  return v
}
const uloz = (u: Ulozeno) => { try { localStorage.setItem(KLIC, JSON.stringify({ ...nacti(), ...u })) } catch { /* soukromé okno */ } }

/** Přesun, který už doletěl, je dál jen držení místa. */
const dorazene = (b: StavBitvy, kridla: Kridlo[], z: Zamysly): Zamysly => Object.fromEntries(kridla.flatMap((k) => {
  const q = z[k.id], c = q?.typ === 'drzet' && q.kam && stredKridla(b, k)
  return q ? [[k.id, c && c.hladina === q.kam!.hladina && Math.hypot(c.x - q.kam!.x, c.z - q.kam!.z) < 45 ? { typ: 'drzet', kam: null } : q]] : []
}))
const BEZ_VELENI: StavVeleni = { kridla: [], zamysly: {}, zadane: [], vybrane: null, transporty: null, otevrene: false, zamcene: [], zasahy: {}, kousky: [], odhady: [], volba: null, premysli: false }

/** `sit` = náhradní prostředí souboje na dálku, jen pro testy */
export function vytvorHru(scena: Scena, zvuk: Zvuk, sit: Partial<Prostredi> = {}): Hra {
  const u = nacti()
  let s: HraStav = {
    faze: 'menu', nahrano: 0,
    nastaveni: { velikost: u.velikost ?? 'sarvatka', obtiznost: u.obtiznost ?? 'stredni', misto: u.misto ?? 'zeme', seed: nahodnySeed() },
    bitva: null, vybrany: null, najety: null, zkoumany: null, rozkazy: {}, zamery: [], odhady: {}, veleniZbyva: 0, veleni: BEZ_VELENI, podrobne: u.podrobne ?? false, rezim: 'pohyb',
    zaznam: null, historie: [], cas: 0, rychlost: 1, film: u.film ?? true, hlasky: [], napoveda: null,
    zvuk: u.zvuk ?? { hudba: 0.6, efekty: 0.8, ticho: false },
    tazeni: null, plavba: null, preletMapa: null, denni: null, ulozene: nactiTazeni(), rozhovor: null, vybrane: [], zprava: null, vysilacka: [],
    dalka: { rezim: 'nic', pracuje: false, hlaska: null, pozvanka: null, souboj: null, kPrehrani: null, nevidel: 0, posun: 0, ulozene: [] },
  }
  const odberatele = new Set<(s: HraStav) => void>()
  let soupereCekej: Promise<void> = Promise.resolve()
  /** Provést počká, až štáb dopočítá návrh, o který si hráč řekl */
  let stabCekej: Promise<void> = Promise.resolve()
  let souperovy: Rozkaz[] = []
  let zmenene = new Set<string>()
  interface Krok { rozkazy: Record<string, Rozkaz>; zmenene: Set<string>; sestava: string | null; veleni: StavVeleni }
  let vracet: Krok[] = []
  /** roste s každou změnou od hráče; návrh štábu, který ji nestihl, se zahodí */
  let zmenaPlanu = 0
  /** sestava, do které se flotila v tomto kole přeřazuje */
  let novaSestava: string | null = null
  let klic = 0
  let zakresPlanu = 0
  /** Roste s každou novou bitvou nebo odchodem do menu; staré async kroky se podle něj zahodí. */
  let beh = 0

  const zmen = (n: Partial<HraStav>) => { s = { ...s, ...n }; for (const f of odberatele) f(s) }
  const vlastni = (id: string | null) => s.bitva?.svazy.find((x) => x.id === id && x.strana === 'hrac' && x.stav === 'boj' && x.prilet <= s.bitva!.kolo) ?? null

  function kresliPlan() {
    if (zakresPlanu) return
    zakresPlanu = requestAnimationFrame(() => {
      zakresPlanu = 0
      if (s.faze === 'rozestaveni' && s.bitva) { scena.plan({ stav: s.bitva, vybrany: s.vybrany, rozkazy: {}, zamery: [], odhady: {}, rezim: 'pohyb', rozestaveni: true }); return }
      if (s.faze !== 'planovani' || !s.bitva) return
      scena.plan({ stav: s.bitva, vybrany: s.vybrany, rozkazy: s.rozkazy, zamery: s.zamery, odhady: s.odhady, rezim: s.rezim,
        kridla: s.podrobne ? null : { kridla: s.veleni.kridla, zamysly: s.veleni.zamysly, vybrane: s.veleni.vybrane, otevrene: s.veleni.otevrene, transporty: s.veleni.transporty } })
    })
  }
  const prepocti = (rozkazy: Record<string, Rozkaz>) => {
    if (!s.bitva) return
    const cena = Object.values(rozkazy).reduce((a, r) => a + (r.zasah ? ZASAHY[r.zasah].cena : 0), 0)
    const r = Object.values(rozkazy), odhady = odhad(s.bitva, r, s.zamery)
    zmen({ rozkazy, odhady, veleniZbyva: s.bitva.veleni.hrac - cena, veleni: { ...s.veleni, zamcene: [...zmenene], odhady: odhadKridel(s.bitva, s.veleni.kridla, r, s.zamery, odhady) } })
    kresliPlan()
  }
  /** Záměry křídel → rozkazy svazů. Ručně upravené svazy si svůj rozkaz nechají. */
  const preloz = () => {
    if (!s.bitva) return
    const { kridla, zamysly, zasahy, kousky, transporty } = s.veleni
    const hotove = [...zmenene].flatMap((id) => s.rozkazy[id] ?? [])
    prepocti(Object.fromEntries(prelozit(s.bitva, 'hrac', kridla, zamysly, hotove, { zamery: s.zamery, zasahy, kousky, transporty: transporty?.zamysl }).map((r) => [r.svaz, r])))
  }
  const veleni = (n: Partial<StavVeleni>) => zmen({ veleni: { ...s.veleni, ...n } })
  /** Zapíše krok pro Vrátit. Po tažení se vrací stav před ním. */
  const zapisKrok = () => {
    zmenaPlanu++
    vracet.push({ ...(predTazenim ?? { rozkazy: s.rozkazy, veleni: s.veleni }), zmenene: new Set(zmenene), sestava: novaSestava })
    predTazenim = null
  }
  /** Změna rozkazu. trvale=false je náhled během tažení: nezapisuje se do vracení. */
  let predTazenim: { rozkazy: Record<string, Rozkaz>; veleni: StavVeleni } | null = null
  function uprav(id: string, zmena: Partial<Rozkaz>, trvale = true) {
    const r = s.rozkazy[id]
    if (!r || !vlastni(id) || s.faze !== 'planovani') return
    if (!trvale) { predTazenim ??= { rozkazy: s.rozkazy, veleni: s.veleni }; prepocti({ ...s.rozkazy, [id]: { ...r, ...zmena } }); return }
    zapisKrok()
    zmenene.add(id)
    zvuk.klik('rozkaz')
    prepocti({ ...s.rozkazy, [id]: { ...r, ...zmena } })
  }

  function zacniPlanovani(bitva: StavBitvy) {
    const rozkazy: Record<string, Rozkaz> = {}
    for (const x of bitva.svazy) if (x.strana === 'hrac' && x.stav === 'boj' && x.prilet <= bitva.kolo) {
      const stary = s.rozkazy[x.id]
      // cíl platí dál, dokud je nepřítel v boji nebo sekce stojí; přeběhlík už cílem není
      const cil = stary?.cil && (bitva.svazy.some((y) => y.id === stary.cil && y.strana === 'souper' && y.stav === 'boj') || (bitva.stanice.drzi !== 'hrac' && bitva.stanice.sekce.some((y) => y.id === stary.cil && y.trup > 0))) ? stary.cil : null
      const kryje = stary?.postoj === 'kryt' && bitva.svazy.some((y) => y.id === stary.kryje && y.strana === 'hrac' && y.stav === 'boj') ? stary.kryje : null
      const v = vychoziRozkaz(bitva, x.id)
      // styl svazu se dědí z minulého kola, let a zásah se zadávají znovu
      rozkazy[x.id] = { ...v, formace: x.formace, cil, kryje, postoj: kryje ? 'kryt' : stary && stary.postoj !== 'kryt' ? stary.postoj : v.postoj }
    }
    // soupeř přemýšlí po částech, obraz mezitím neškube; záměry naskočí, až je hotový
    souperovy = []
    const muj = beh
    // na dálku plánuje živý soupeř a o jeho plánech se neví nic
    if (!dalka.bezi()) soupereCekej = naplanujPoCastech(bitva, 'souper').then((x) => {
      if (muj !== beh || s.bitva !== bitva) return
      souperovy = x
      const z = zamery(bitva, x), mlha = !!s.denni && !!denniZadani(s.denni.datum).pravidlo.skryto
      zmen({ zamery: mlha ? z.map((y) => ({ ...y, znamy: false, rozkaz: null })) : z }); if (s.podrobne) prepocti(s.rozkazy); else preloz()
    })
    zmenene = new Set(); vracet = []; predTazenim = null; novaSestava = null; zmenaPlanu++
    // křídla se rozdělí jednou za bitvu; dál se jen vyřazují padlí a přidávají posily, záměry platí z minula
    const nova = !s.historie.length || !s.veleni.kridla.length, kridla = nova ? rozdelKridla(bitva, 'hrac') : doplnKridla(bitva, 'hrac', s.veleni.kridla)
    const naklad = bitva.svazy.filter((x) => rozkazy[x.id] && x.trida === 'transporty').map((x) => x.id), transporty = naklad.length ? { svazy: naklad, zamysl: nova ? undefined : s.veleni.transporty?.zamysl } : null
    zmen({ faze: 'planovani', bitva, zamery: [], cas: 0, hlasky: [], rezim: 'pohyb', zkoumany: null, vybrany: s.podrobne && rozkazy[s.vybrany ?? ''] ? s.vybrany : null, veleni: { ...BEZ_VELENI, transporty, kridla, zamysly: nova ? {} : dorazene(bitva, kridla, s.veleni.zamysly) } })
    scena.ukazat(bitva)
    if (s.podrobne) prepocti(rozkazy); else preloz()
    scena.kamera.prehled()
    zvuk.faze('planovani', bitva)
  }

  /** Štáb navrhne záměry křídlům, kterým hráč ještě nic neřekl; když mají zadáno všechna, navrhne je znovu. */
  async function navrhStabu() {
    const bitva = s.bitva!, muj = beh, { kridla, zadane } = s.veleni
    if (s.veleni.premysli) return
    veleni({ premysli: true, volba: null })
    const pri = ++zmenaPlanu, z = await navrhniPoCastech(bitva, 'hrac', kridla)
    if (muj !== beh || s.bitva !== bitva) return
    if (pri !== zmenaPlanu || s.faze !== 'planovani') { veleni({ premysli: false }); return }
    const nechat = zadane.length < kridla.length ? zadane : [], zamysly = { ...z, ...Object.fromEntries(nechat.map((k) => [k, s.veleni.zamysly[k]])) }
    const { zasahy = {}, kousky = [] } = Object.keys(s.veleni.zasahy).length || s.veleni.kousky.length ? s.veleni : navrhniNavic(bitva, 'hrac', kridla, zamysly)
    zapisKrok(); zvuk.klik('rozkaz')
    veleni({ zamysly, zasahy, kousky, zadane: kridla.map((k) => k.id), premysli: false }); preloz()
  }

  /** Před 1. kolem rychlé a denní bitvy: začíná se od poslední volby. */
  function zacniRozestaveni(bitva: StavBitvy) {
    // soupeř se rozestaví jako první a o hráči nic neví
    // u střetu na mapě stojí soupeř tak, jak ho zastihl: nové rozestavení by mu vrátilo ztracenou výhodu
    const souper = bitva.mise?.id.startsWith('system-') ? bitva : rozestavSoupere(bitva), volba = zapamatovane(bitva)
    let b = rozestav(souper, volba)
    // poslední místa z jiné sestavy by se mohla křížit: pak platí jen výzbroj a formace
    if (prekryv(b, 'hrac').length) b = rozestav(souper, volba.map((p) => { const x = souper.svazy.find((q) => q.id === p.svaz)!; return { ...p, x: x.poloha[0], z: x.poloha[2], hladina: x.hladina } }))
    zvuk.efekt?.('sestava')
    zmen({ faze: 'rozestaveni', bitva: b, vybrany: null, zkoumany: null, rozkazy: {}, zamery: [], odhady: {}, rezim: 'pohyb', cas: 0, hlasky: [] })
    scena.ukazat(b)
    scena.kamera.prehled()
    kresliPlan()
    zvuk.faze('rozestaveni', b)
  }
  function postav(presuny: Rozestaveni[]) {
    if (s.faze !== 'rozestaveni' || !s.bitva) return
    const b = rozestav(s.bitva, presuny)
    zmen({ bitva: b })
    scena.ukazat(b)
    kresliPlan()
  }

  /** kolo bez jediného výstřelu se přehraje dvakrát rychleji */
  let klidne = 1
  async function prehraj(z: ZaznamKola, od?: number, konec?: number) {
    const muj = beh
    klidne = z.udalosti.some((e) => e.typ === 'palba') ? 1 : 2
    zmen({ faze: 'prehravani', zaznam: z, cas: od ?? 0, hlasky: [], vybrany: null })
    scena.plan(null)
    zvuk.faze('prehravani', z.pred)
    let minuly = -1
    hlasky.noveKolo()
    await scena.prehrat(z, {
      rychlost: s.rychlost * klidne, film: s.film, od, do: konec,
      onUdalost: (e: Udalost) => {
        if (muj !== beh) return
        zvuk.udalost(e, z.pred, s.rychlost, scena.poslech?.(e))
        const v = hlasky.nabidni(e, z.pred)
        if (v) { zmen({ vysilacka: [...s.vysilacka.slice(-3), { klic: ++klic, ...v }] }); zvuk.vysilacka?.(v.strana) }
        if (e.typ !== 'palba' && e.typ !== 'ztrata') zmen({ hlasky: [...s.hlasky.slice(-5), { klic: ++klic, udalost: e }] })
      },
      onCas: (t) => { if (muj === beh && Math.abs(t - minuly) > 0.1) { minuly = t; zmen({ cas: t }); if (scena.blizkost) zvuk.motory?.(scena.blizkost()) } },
    })
    if (muj !== beh) return
    scena.ukazat(z.po)
    const novaRec = reci(z.zvraty, z.po)
    const vitez = od === undefined && z.po.konec ? hlasky.vitez(z.po) : null
    if (vitez) novaRec.push({ klic: ++klic, ...vitez })
    // následky výpravy se zapíšou hned, i kdyby hráč stránku zavřel
    if (z.po.konec && s.plavba && od === undefined) plavba?.bitvaSkoncila(z.po, s.historie)
    zmen({ faze: z.po.konec && !s.tazeni && !s.plavba ? 'konec' : 'shrnuti', bitva: z.po, cas: z.delka, vysilacka: [...s.vysilacka, ...novaRec].slice(-6) })
    zvuk.faze(s.faze, z.po)
    if (novaRec.length) zvuk.vysilacka?.(novaRec[0]!.strana)
  }

  const hlasky = vytvorHlasky(PRIBEH.postavy)
  /** Kdo v bitvě velí svazu, mluví za jeho stranu (Krahe může letět s námi, Rook proti nám), ostatní podle příběhu. */
  const reci = (z: Zvrat[] | undefined, b: StavBitvy) => (z ?? []).flatMap((x) => x.akce).flatMap((a) => (a.typ === 'rec' ? [{ klic: ++klic, kdo: a.kdo, text: a.text, strana: b.svazy.find((x) => x.velitel === a.kdo)?.strana ?? (PRIBEH.postavy[a.kdo]?.strana === 'jejich' ? 'souper' as const : 'hrac' as const) }] : []))
  let mapaTazeni: ReturnType<typeof vytvorOvladacSystemu> | null = null
  const kampan = vytvorKampan(PRIBEH, rizeni, {
    stav: () => s, zmen, uloz: ulozTazeni, klik: (d) => zvuk.klik(d), efekt: (d) => zvuk.efekt?.(d), zvukFaze: () => zvuk.faze(s.faze, s.bitva),
    zaber: (d, misto, bitva) => { scena.plan(null); if (scena.zaber) scena.zaber(d, bitva, misto); else scena.menu(true, misto) },
    zahraj: (z, rozestavit) => spust(novaMise(z), null, rozestavit),
    mapaPreletu: function preletet(v) {
      if (!v) { if (mapaTazeni) { mapaTazeni.zavri(); mapaTazeni = null; zmen({ preletMapa: null }) } return }
      beh++
      if (!mapaPripravena) { const muj = beh; void pripravMapu().then(() => { if (muj === beh) preletet(v) }, nestazeno); return }
      mapaTazeni ??= vytvorOvladacSystemu({ rizeni: SYSTEM, uloz: v.uloz, prehrano: v.prehrano, doBoje: v.doBoje, menu: () => akce.doMenu(), mapa: scena.system!(), zvuk })
      zmen({ faze: 'plavba', preletMapa: mapaTazeni, rozhovor: null, bitva: null, vybrany: null, zkoumany: null, zaznam: null, historie: [], rozkazy: {}, hlasky: [], vysilacka: [], napoveda: null })
      void mapaTazeni.otevri(v.system)
    },
  })
  /** Kód mapy systému a Průlomu se stahuje, až když je poprvé potřeba. */
  let mapaPripravena = !scena.nactiSystem
  const pripravMapu = () => Promise.all([scena.nactiSystem!(), import('../ui/system')]).then(() => { mapaPripravena = true })
  const nestazeno = (e: unknown) => console.warn('část hry se nestáhla', e)
  let plavba: Plavba | null = null, stahuje: Promise<void> | null = null
  const pripravPrulom = () => (stahuje ??= Promise.all([import('./plavba'), mapaPripravena ? null : pripravMapu(), mapaPripravena ? null : import('../ui/prulom')]).then(([m]) => { plavba = m.vytvorPlavbu({
      ukaz(faze, stav) {
        beh++
        zmen({ faze, plavba: stav, tazeni: null, denni: null, bitva: null, vybrany: null, zkoumany: null, zaznam: null, historie: [], rozkazy: {}, hlasky: [], vysilacka: [], napoveda: null })
        if (faze === 'vyprava') { zvuk.system?.(null); zvuk.faze(s.faze, null) }
      },
      zahraj: (b, rozestavit) => spust(b, null, rozestavit),
      vytvorOvladac: (v) => vytvorOvladacSystemu({ ...v, mapa: scena.system!(), zvuk }),
      pozadi(misto) { scena.plan(null); scena.menu(true, misto) },
      menu: () => akce.doMenu(),
      klik: (d) => zvuk.klik(d),
    })
  }).catch((e) => { stahuje = null; nestazeno(e) }))
  /** akce Průlomu volají jen jeho obrazovky, takže v tu chvíli už je nahraný */
  const akcePlavby = new Proxy({} as HraAkce['plavba'], { get: (_, k) => (...a: unknown[]) => (plavba?.akce[k as keyof HraAkce['plavba']] as ((...a: unknown[]) => void) | undefined)?.(...a) })
  /** společný začátek bitvy: skirmish i mise */
  async function spust(bitva: StavBitvy, denni: HraStav['denni'] = null, rozestavit = false) {
    const muj = ++beh
    zmen({ denni, faze: 'nahravani', nahrano: 0, historie: [], rozkazy: {}, vybrany: null, zaznam: null, rozhovor: null, vysilacka: [], bitva: null })
    scena.menu(false)
    await scena.zalozit(bitva, (p) => { if (muj === beh) zmen({ nahrano: p }) })
    if (muj !== beh) return
    // jmenovité lodě zná jen Průlom, jinde se značky z minula smažou
    scena.lode?.(s.plavba && plavba ? plavba.lodeBitvy(bitva) : [])
    if (rozestavit) zacniRozestaveni(bitva); else zacniPlanovani(bitva)
  }

  const dalka = vytvorDalku({
    stav: () => s, zmen,
    async nahraj(b) {
      const muj = ++beh
      zmen({ faze: 'nahravani', nahrano: 0, vybrany: null, zaznam: null, rozhovor: null, vysilacka: [], bitva: null })
      scena.menu(false)
      await scena.zalozit(b, (p) => { if (muj === beh) zmen({ nahrano: p }) })
      if (muj !== beh) return false
      scena.lode?.([])
      zmen({ faze: 'dalka' })
      return true
    },
    rozestaveni(b) { zmen({ faze: 'rozestaveni', bitva: b, vybrany: null, zkoumany: null, rozkazy: {}, zamery: [], odhady: {}, rezim: 'pohyb', cas: 0, hlasky: [] }); scena.ukazat(b); scena.kamera.prehled(); kresliPlan(); zvuk.faze('rozestaveni', b) },
    planovani: zacniPlanovani,
    ukaz(b) { zmen({ faze: 'dalka', bitva: b, vybrany: null, zkoumany: null, hlasky: [] }); scena.plan(null); scena.ukazat(b); scena.kamera.prehled(); zvuk.faze('planovani', b) },
    pozadi() { beh++; scena.preskocit(); scena.plan(null); scena.menu(true, s.dalka.souboj?.nastaveni.misto ?? s.nastaveni.misto) },
    prehraj,
    konec(b) { beh++; scena.preskocit(); scena.plan(null); zmen({ faze: 'konec', bitva: b }); zvuk.faze('konec', b) },
    doMenu: () => akce.doMenu(),
  }, sit)

  const akce: HraAkce = {
    plavba: akcePlavby,
    dalka: dalka.akce,
    prulom() {
      if (s.faze !== 'menu') return
      zvuk.klik('vyber')
      const muj = beh
      void pripravPrulom().then(() => { if (muj === beh && s.faze === 'menu') plavba?.otevrit() })
    },
    ...kampan.akce,
    nastavit: (n) => { zmen({ nastaveni: { ...s.nastaveni, ...n } }); uloz({ velikost: s.nastaveni.velikost, obtiznost: s.nastaveni.obtiznost, misto: s.nastaveni.misto }); if (n.misto && s.faze === 'menu') scena.menu(true, n.misto) },
    async zacit() {
      zmen({ tazeni: null, plavba: null })
      await spust(novaBitva(s.nastaveni), null, true)
    },
    zacitKola() {
      if (s.faze !== 'rozestaveni' || !s.bitva) return
      if (dalka.bezi()) { zvuk.klik('provest'); dalka.odesliRozestaveni(s.bitva); return }
      const poprve = !nacti().pruvodce
      zapamatuj(s.bitva)
      zvuk.klik('provest')
      zacniPlanovani(s.bitva)
      if (poprve) { zmen({ napoveda: 0 }); uloz({ pruvodce: true }) }
    },
    presun(id, x, z, hladina) {
      const sv = vlastni(id)
      if (sv) postav([{ svaz: id, x, z, hladina: hladina ?? sv.hladina }])
    },
    vyzbroj(id, vyzbroj) {
      const sv = vlastni(id)
      if (!sv) return
      zvuk.klik('rozkaz'); zvuk.efekt?.('vyzbroj')
      postav([{ svaz: id, x: sv.poloha[0], z: sv.poloha[2], hladina: sv.hladina, vyzbroj }])
    },
    sestava(id) {
      const d = sestavaPodleId(id)
      if (!d || !s.bitva) return
      zvuk.klik('rozkaz'); zvuk.efekt?.('sestava')
      if (s.faze === 'rozestaveni') {
        postav(rozestavPodle(s.bitva, 'hrac', d))
        zmen({ bitva: { ...s.bitva, sestavy: { ...s.bitva.sestavy, hrac: id } } })
        zapamatujSestavu(id)
        kresliPlan()
        return
      }
      if (s.faze !== 'planovani') return
      zapisKrok()
      novaSestava = id
      const n = { ...s.rozkazy }
      for (const r of rozkazySestavy(s.bitva, 'hrac', d, null)) {
        const stary = n[r.svaz]
        if (stary) { n[r.svaz] = { ...r, cil: stary.cil, zasah: stary.zasah, kousek: stary.kousek }; zmenene.add(r.svaz) }
      }
      prepocti(n)
    },
    stabRozestavi() {
      if (s.faze !== 'rozestaveni' || !s.bitva) return
      zvuk.klik('rozkaz')
      postav(stabRozestavi(s.bitva, 'hrac'))
    },
    zkoumat: (zkoumany) => zmen({ zkoumany }),
    miny(id, miny) { const x = vlastni(id); if (x && majiMiny(x)) uprav(id, { miny }); else zvuk.klik('chyba') },
    async denni(datum = datumPraha()) {
      zmen({ tazeni: null, plavba: null })
      await spust(denniBitva(datum), { datum }, true)
    },
    async zacitMisi() {
      const prvni = s.tazeni?.dalsi === 0
      await kampan.akce.zacitMisi()
      if (prvni && s.faze === 'planovani') { zmen({ napoveda: 0 }); uloz({ pruvodce: true }) }
    },
    kousek(id, kousek) {
      const x = vlastni(id)
      if (!x?.kousek || x.kousekPouzit) { zvuk.klik('chyba'); return }
      if (s.podrobne || zmenene.has(id)) { uprav(id, { kousek }); return }
      if (s.faze !== 'planovani') return
      zapisKrok(); zvuk.klik('rozkaz')
      veleni({ kousky: [...s.veleni.kousky.filter((y) => y !== id), ...(kousek ? [id] : [])] }); preloz()
    },
    vybrat: (id) => { zmen({ vybrany: vlastni(id)?.id ?? null, rezim: 'pohyb', ...(vlastni(id) ? { zkoumany: null } : {}) }); if (id) zvuk.klik('vyber'); kresliPlan() },
    rezim: (rezim) => { zmen({ rezim }); kresliPlan() },
    formace: (id, formace) => uprav(id, { formace }),
    postoj: (id, postoj) => { if (postoj === 'kryt') { akce.rezim('kryt'); return } uprav(id, { postoj, kryje: null }) },
    zasah(id, zasah) {
      const r = s.rozkazy[id]
      if (!r) return
      const zbude = s.veleniZbyva + (r.zasah ? ZASAHY[r.zasah].cena : 0) - (zasah ? ZASAHY[zasah].cena : 0)
      if (zbude < 0) { zvuk.klik('chyba'); return }
      if (s.podrobne || zmenene.has(id)) { uprav(id, { zasah }); return }
      if (s.faze !== 'planovani') return
      zapisKrok(); zvuk.klik('rozkaz')
      veleni({ zasahy: { ...s.veleni.zasahy, [id]: zasah ?? undefined } }); preloz()
    },
    rada() {
      const b = s.bitva, v = s.veleni
      if (!b || s.podrobne || s.faze !== 'planovani' || v.premysli || Object.values(v.zasahy).some(Boolean) || v.kousky.length || !v.kridla.some((k) => v.zamysly[k.id])) return null
      const n = navrhniNavic(b, 'hrac', v.kridla, v.zamysly), zasahy = n.zasahy ?? {}, kousky = n.kousky ?? []
      if (!Object.keys(zasahy).length && !kousky.length) return null
      const hotove = [...zmenene].flatMap((id) => s.rozkazy[id] ?? [])
      const po = odhad(b, prelozit(b, 'hrac', v.kridla, v.zamysly, hotove, { zamery: s.zamery, zasahy, kousky, transporty: v.transporty?.zamysl }), s.zamery)
      const sekce = new Set(b.stanice.sekce.map((x) => x.id)), soucet = (o: Record<string, Odhad>, k: 'ztratim' | 'znicim') => Object.values(o).reduce((a, x) => a + (k === 'znicim' && x.zasahnu && sekce.has(x.zasahnu.na) ? 0 : (x[k][0] + x[k][1]) / 2), 0)
      return { zasahy, kousky, znicime: Math.round(soucet(po, 'znicim') - soucet(s.odhady, 'znicim')), ztratime: Math.round(soucet(s.odhady, 'ztratim') - soucet(po, 'ztratim')) }
    },
    pouzijRadu({ zasahy, kousky }) {
      if (s.faze !== 'planovani' || s.podrobne) return
      zapisKrok(); zvuk.klik('rozkaz'); veleni({ zasahy, kousky }); preloz()
    },
    hladina(id, hladina) {
      const x = vlastni(id), r = s.rozkazy[id]
      if (x && s.faze === 'rozestaveni') { akce.presun(id, x.poloha[0], x.poloha[2], hladina); return }
      if (!x || !r) return
      uprav(id, { kam: { x: r.kam?.x ?? x.poloha[0], z: r.kam?.z ?? x.poloha[2], hladina } })
    },
    cil: (id, cil) => { uprav(id, { cil }); zmen({ rezim: 'pohyb' }); kresliPlan() },
    kryt: (id, kryje) => { if (kryje !== id) uprav(id, { kryje, postoj: kryje ? 'kryt' : 'drzet' }); zmen({ rezim: 'pohyb' }); kresliPlan() },
    zamysl(kridlo, z, hotovo = true, kde = null) {
      if (s.faze !== 'planovani' || !s.veleni.kridla.some((k) => k.id === kridlo)) return
      if (!z) { const p = predTazenim; if (p) { predTazenim = null; zmen({ veleni: p.veleni }); prepocti(p.rozkazy) } return }
      if (hotovo && !predTazenim && JSON.stringify(z) === JSON.stringify(s.veleni.zamysly[kridlo]) && s.veleni.zadane.includes(kridlo)) { veleni({ volba: kde && { kridlo, ...kde } }); return }
      // vlastní lidé na druhé straně: křídlo na ně neútočí, jen svaz, kterému to hráč zadá sám
      const cil = z.typ === 'uder' || z.typ === 'obejit' ? z.cil : null
      if (hotovo && cil && s.bitva!.svazy.some((x) => x.id === cil && x.vlastni)) {
        akce.zamysl(kridlo, null, false); zvuk.klik('chyba')
        veleni({ vybrane: kridlo, otevrene: false, volba: kde && { kridlo, ...kde, nasi: cil } }); kresliPlan(); return
      }
      if (hotovo) { zapisKrok(); zvuk.klik('rozkaz') } else predTazenim ??= { rozkazy: s.rozkazy, veleni: s.veleni }
      veleni({ zamysly: { ...s.veleni.zamysly, [kridlo]: z }, vybrane: kridlo, ...(kridlo !== s.veleni.vybrane ? { otevrene: false } : {}), volba: kde && { kridlo, ...kde }, ...(hotovo ? { zadane: [...s.veleni.zadane.filter((x) => x !== kridlo), kridlo] } : {}) })
      preloz()
    },
    prepniKridlo(id) {
      if (s.faze !== 'planovani') return
      const v = s.veleni, k = svazySkupiny(v, id), znovu = k.length > 0 && id === v.vybrane, otevrene = znovu && !v.otevrene
      zmen({ vybrany: otevrene ? k.find((x) => s.rozkazy[x]) ?? null : null, zkoumany: null, rezim: 'pohyb', veleni: { ...v, vybrane: k.length ? id : null, otevrene, volba: null } })
      if (k.length) zvuk.klik('vyber')
      kresliPlan()
    },
    transporty(zamysl) {
      const t = s.veleni.transporty
      if (!t || s.faze !== 'planovani') return
      zapisKrok(); zvuk.klik('rozkaz'); veleni({ transporty: { ...t, zamysl }, vybrane: 'transporty', volba: null }); preloz()
    },
    tahKridla: (id, x, y, faze, nad) => { if (s.faze === 'planovani') scena.tahKridla?.(id, x, y, faze, nad) },
    zasahKridla(id, z) {
      const k = s.veleni.kridla.find((x) => x.id === id), b = s.bitva
      if (!k || !b || s.faze !== 'planovani') return
      // body, které už drží ručně upravené svazy, se nepřerozdělují
      let zbyva = b.veleni.hrac - [...zmenene].reduce((a, x) => a + (s.rozkazy[x]?.zasah ? ZASAHY[s.rozkazy[x].zasah!].cena : 0), 0)
      const zasahy: Partial<Record<string, Zasah>> = {}, moje = b.svazy.filter((x) => k.svazy.includes(x.id) && s.rozkazy[x.id] && !zmenene.has(x.id))
      // vzpruha patří tomu, kdo ji potřebuje nejvíc, ostatní zásahy nejsilnějším v dostřelu
      const rada = z === 'vzpruha' ? moje.sort((x, y) => x.moralka - y.moralka).slice(0, 1) : k.svazy.flatMap((x) => moje.filter((y) => y.id === x)).sort((x, y) => Number(s.odhady[y.id]?.vDosahu ?? false) - Number(s.odhady[x.id]?.vDosahu ?? false))
      if (z) for (const x of rada) if (ZASAHY[z].cena <= zbyva) { zasahy[x.id] = z; zbyva -= ZASAHY[z].cena }
      if (z && !Object.keys(zasahy).length) { zvuk.klik('chyba'); return }
      zapisKrok(); zvuk.klik('rozkaz'); veleni({ zasahy, volba: null }); preloz()
    },
    odemkni(id) { if (!zmenene.has(id) || s.faze !== 'planovani') return; zapisKrok(); zmenene.delete(id); zvuk.klik('rozkaz'); preloz() },
    doKridla(svaz, kridlo) {
      const v = s.veleni
      if (s.faze !== 'planovani' || !v.kridla.some((k) => k.id === kridlo) || v.kridla.find((k) => k.svazy.includes(svaz))?.svazy.length === 1) { zvuk.klik('chyba'); return }
      zapisKrok(); zvuk.klik('rozkaz')
      veleni({ kridla: v.kridla.map((k) => ({ ...k, svazy: [...k.svazy.filter((x) => x !== svaz), ...(k.id === kridlo ? [svaz] : [])] })), vybrane: kridlo }); preloz()
    },
    podrobne(podrobne) {
      if (podrobne === s.podrobne) return
      uloz({ podrobne }); zvuk.klik('vyber')
      zmen({ podrobne, vybrany: null, rezim: 'pohyb', veleni: { ...s.veleni, vybrane: null, otevrene: false, volba: null } })
      // do podrobna se jde s přeloženými rozkazy; zpátky ke křídlům zůstane zamčené, co hráč změnil
      if (s.faze === 'planovani') { if (podrobne) prepocti(s.rozkazy); else preloz() }
    },
    zpet() { const v = vracet.pop(); if (v) { zmenaPlanu++; zmenene = v.zmenene; novaSestava = v.sestava; const { vybrane, otevrene } = s.veleni; zmen({ veleni: { ...v.veleni, vybrane, otevrene, volba: null, premysli: false } }); prepocti(v.rozkazy) } },
    zrusit: (id) => { if (!s.bitva) return; if (s.podrobne) uprav(id, vychoziRozkaz(s.bitva, id)); else akce.odemkni(id) },
    poradit() {
      if (!s.bitva || s.faze !== 'planovani') return
      if (!s.podrobne) { stabCekej = navrhStabu(); return }
      zapisKrok()
      const hotove = [...zmenene].map((id) => s.rozkazy[id]).filter((r): r is Rozkaz => !!r)
      const n = { ...s.rozkazy }
      for (const r of poradit(s.bitva, hotove, s.zamery)) if (!zmenene.has(r.svaz) && n[r.svaz]) n[r.svaz] = r
      prepocti(n)
    },
    async provest() {
      if (s.faze !== 'planovani' || !s.bitva) return
      zvuk.klik('provest')
      if (dalka.bezi()) { dalka.odesliRozkazy(Object.values(s.rozkazy), novaSestava); return }
      const muj = beh, bitva = s.bitva
      await soupereCekej; await stabCekej
      if (muj !== beh || s.faze !== 'planovani' || s.bitva !== bitva) return
      const stavKola = novaSestava ? { ...s.bitva, sestavy: { ...s.bitva.sestavy, hrac: novaSestava } } : s.bitva
      const z = provedKolo(stavKola, [...Object.values(s.rozkazy), ...souperovy])
      zmen({ historie: [...s.historie, z] })
      await prehraj(z)
    },
    async znovuPrehrat(od, konec) { if (s.zaznam && (s.faze === 'shrnuti' || s.faze === 'konec')) await prehraj(s.zaznam, od, konec) },
    dalsiKolo() {
      if (s.faze === 'zprava') { kampan.pokracujPoZprave(); return }
      if (s.faze !== 'shrnuti' || !s.bitva) return
      if (dalka.bezi()) { dalka.poKole(s.zaznam); return }
      if (!s.bitva.konec) zacniPlanovani(s.bitva)
      else if (s.plavba) plavba?.poBitve(s.bitva, s.historie)
      else if (s.tazeni) kampan.poBitve(s.bitva)
    },
    preskocit: () => scena.preskocit(),
    rychlost: (rychlost) => { zmen({ rychlost }); scena.nastavRychlost(rychlost * klidne) },
    film: (film) => { zmen({ film }); uloz({ film }) },
    kamera(k) { if (k === 'svaz') { if (s.vybrany) scena.kamera.naSvaz(s.vybrany) } else scena.kamera[k]() },
    vzdat() {
      if (!s.bitva || (s.faze !== 'planovani' && s.faze !== 'prehravani' && s.faze !== 'shrnuti')) return
      // dohranou bitvu už vzdát nejde: platí její výsledek
      if (s.bitva.konec) {
        const bitva = s.bitva
        beh++; scena.preskocit(); scena.plan(null)
        if (s.plavba) plavba?.poBitve(bitva, s.historie); else if (s.tazeni) kampan.poBitve(bitva); else { zmen({ faze: 'konec' }); zvuk.faze('konec', bitva) }
        return
      }
      if (dalka.bezi()) { void dalka.vzdat(); return }
      const celkem = { hrac: 0, souper: 0 }, ztraty = { hrac: 0, souper: 0 }
      for (const x of s.bitva.svazy) { celkem[x.strana] += x.lode.length; ztraty[x.strana] += x.lode.filter((l) => l <= 0).length }
      beh++; scena.preskocit(); scena.plan(null)
      const bitva: StavBitvy = { ...s.bitva, konec: { vitez: 'souper', duvod: 'vzdal', ztraty, celkem, body: { hrac: ztraty.souper, souper: ztraty.hrac } } }
      if (s.plavba) { plavba?.poBitve(bitva, s.historie); return }
      if (s.tazeni) { zmen({ bitva }); kampan.poBitve(bitva); return }
      zmen({ faze: 'konec', bitva }); zvuk.faze('konec', bitva)
    },
    doMenu() {
      dalka.odejit(); beh++; scena.preskocit(); scena.plan(null); plavba?.odejit(); kampan.odejit(); zvuk.system?.(null)
      zmen({ faze: 'menu', plavba: null, bitva: null, vybrany: null, zkoumany: null, rozkazy: {}, zaznam: null, historie: [], hlasky: [], napoveda: null, tazeni: null, denni: null, ulozene: nactiTazeni() ?? s.ulozene, rozhovor: null, zprava: null, vysilacka: [], nastaveni: { ...s.nastaveni, seed: nahodnySeed() } })
      scena.menu(true, s.nastaveni.misto); zvuk.faze('menu', null)
    },
    napoveda: (napoveda) => zmen({ napoveda }),
    psani: () => zvuk.efekt?.('psani'),
    zvuk: (z) => { zmen({ zvuk: { ...s.zvuk, ...z } }); zvuk.hlasitost(s.zvuk); uloz({ zvuk: s.zvuk }) },
  }

  scena.on((e: UdalostSceny) => {
    if (e.typ === 'najeti') { if (e.svaz !== s.najety) zmen({ najety: e.svaz }); return }
    if (s.faze !== 'planovani' && s.faze !== 'rozestaveni') return
    if (e.typ === 'zkoumat') { const k = s.bitva?.svazy.find((x) => x.id === e.svaz); if (k && k.strana === 'souper' && k.urceny === false) zvuk.kontakt?.(k.hladina); akce.zkoumat(e.svaz); return }
    if (s.faze === 'rozestaveni') {
      if (e.typ === 'vybrat') akce.vybrat(e.svaz)
      else if (e.typ === 'pohyb' && e.kam) { if (s.vybrany !== e.svaz) akce.vybrat(e.svaz); akce.presun(e.svaz, e.kam.x, e.kam.z, e.kam.hladina); if (e.hotovo) zvuk.efekt?.('polozit') }
      return
    }
    if (e.typ === 'kridlo') akce.prepniKridlo(e.kridlo)
    else if (e.typ === 'zamysl') akce.zamysl(e.kridlo, e.zamysl, e.hotovo, e.kde)
    else if (e.typ === 'vybrat') akce.vybrat(e.svaz)
    else if (e.typ === 'pohyb') { if (s.vybrany !== e.svaz) akce.vybrat(e.svaz); const r = s.rozkazy[e.svaz]; uprav(e.svaz, { kam: e.kam, ...(r?.postoj === 'kryt' ? { postoj: 'drzet' as const, kryje: null } : {}) }, e.hotovo) }
    else if (e.typ === 'utok') { if (s.vybrany !== e.svaz) akce.vybrat(e.svaz); uprav(e.svaz, { cil: e.cil, kam: e.kam, postoj: 'utok', kryje: null }); zmen({ rezim: 'pohyb' }) }
    else if (e.typ === 'cil') akce.cil(e.svaz, e.cil)
    else akce.kryt(e.svaz, e.kryje)
  })
  // druhé okno mezitím hrálo dál: menu nabídne novější tažení, ne to z doby načtení stránky
  if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KLIC_TAZENI && s.faze === 'menu') zmen({ ulozene: nactiTazeni() }) })
  zmen({ dalka: dalka.klient.stav })
  zvuk.hlasitost(s.zvuk)
  return { get stav() { return s }, akce, odber(f) { odberatele.add(f); return () => { odberatele.delete(f) } } }
}
function nahodnySeed() { return (Math.random() * 2 ** 31) | 0 }
