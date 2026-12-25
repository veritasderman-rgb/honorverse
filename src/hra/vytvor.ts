/** Hlavní smyčka: drží stav, spojuje jádro, soupeře, scénu a zvuk. */
import { novaBitva, provedKolo, odhad, vychoziRozkaz } from '../jadro'
import { ZASAHY } from '../jadro/data'
import type { Rozkaz, StavBitvy, Udalost, ZaznamKola } from '../jadro/typy'
import { naplanuj, zamery, poradit } from '../souper'
import type { Scena, UdalostSceny } from '../scena/smlouva'
import type { Zvuk } from '../zvuk/smlouva'
import type { Hra, HraAkce, HraStav } from './hra'

const KLIC = 'velkoadmiral-1'
interface Ulozeno { misto?: HraStav['nastaveni']['misto']; velikost?: HraStav['nastaveni']['velikost']; obtiznost?: HraStav['nastaveni']['obtiznost']; zvuk?: HraStav['zvuk']; film?: boolean; pruvodce?: boolean }
const nacti = (): Ulozeno => { try { return JSON.parse(localStorage.getItem(KLIC) ?? '{}') as Ulozeno } catch { return {} } }
const uloz = (u: Ulozeno) => { try { localStorage.setItem(KLIC, JSON.stringify({ ...nacti(), ...u })) } catch { /* soukromé okno */ } }

export function vytvorHru(scena: Scena, zvuk: Zvuk): Hra {
  const u = nacti()
  let s: HraStav = {
    faze: 'menu', nahrano: 0,
    nastaveni: { velikost: u.velikost ?? 'sarvatka', obtiznost: u.obtiznost ?? 'stredni', misto: u.misto ?? 'zeme', seed: nahodnySeed() },
    bitva: null, vybrany: null, najety: null, rozkazy: {}, zamery: [], odhady: {}, veleniZbyva: 0, rezim: 'pohyb',
    zaznam: null, historie: [], cas: 0, rychlost: 1, film: u.film ?? true, hlasky: [], napoveda: null,
    zvuk: u.zvuk ?? { hudba: 0.6, efekty: 0.8, ticho: false },
    tazeni: null, ulozene: null, rozhovor: null, vybrane: [], zprava: null, vysilacka: [],
  }
  const odberatele = new Set<(s: HraStav) => void>()
  let souperovy: Rozkaz[] = []
  let zmenene = new Set<string>()
  let vracet: { rozkazy: Record<string, Rozkaz>; zmenene: Set<string> }[] = []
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
      if (s.faze !== 'planovani' || !s.bitva) return
      scena.plan({ stav: s.bitva, vybrany: s.vybrany, rozkazy: s.rozkazy, zamery: s.zamery, odhady: s.odhady, rezim: s.rezim })
    })
  }
  const prepocti = (rozkazy: Record<string, Rozkaz>) => {
    if (!s.bitva) return
    const cena = Object.values(rozkazy).reduce((a, r) => a + (r.zasah ? ZASAHY[r.zasah].cena : 0), 0)
    zmen({ rozkazy, odhady: odhad(s.bitva, Object.values(rozkazy), s.zamery), veleniZbyva: s.bitva.veleni.hrac - cena })
    kresliPlan()
  }
  /** Změna rozkazu. trvale=false je náhled během tažení: nezapisuje se do vracení. */
  let predTazenim: Record<string, Rozkaz> | null = null
  function uprav(id: string, zmena: Partial<Rozkaz>, trvale = true) {
    const r = s.rozkazy[id]
    if (!r || !vlastni(id) || s.faze !== 'planovani') return
    if (!trvale) { predTazenim ??= s.rozkazy; prepocti({ ...s.rozkazy, [id]: { ...r, ...zmena } }); return }
    vracet.push({ rozkazy: predTazenim ?? s.rozkazy, zmenene: new Set(zmenene) })
    predTazenim = null
    zmenene.add(id)
    zvuk.klik('rozkaz')
    prepocti({ ...s.rozkazy, [id]: { ...r, ...zmena } })
  }

  function zacniPlanovani(bitva: StavBitvy) {
    const rozkazy: Record<string, Rozkaz> = {}
    for (const x of bitva.svazy) if (x.strana === 'hrac' && x.stav === 'boj' && x.prilet <= bitva.kolo) {
      const stary = s.rozkazy[x.id]
      const cil = stary?.cil && bitva.svazy.some((y) => y.id === stary.cil && y.stav === 'boj') ? stary.cil : null
      const kryje = stary?.postoj === 'kryt' && bitva.svazy.some((y) => y.id === stary.kryje && y.stav === 'boj') ? stary.kryje : null
      const v = vychoziRozkaz(bitva, x.id)
      // styl svazu se dědí z minulého kola, let a zásah se zadávají znovu
      rozkazy[x.id] = { ...v, formace: x.formace, cil, kryje, postoj: kryje ? 'kryt' : stary && stary.postoj !== 'kryt' ? stary.postoj : v.postoj }
    }
    souperovy = naplanuj(bitva, 'souper')
    zmenene = new Set(); vracet = []; predTazenim = null
    zmen({ faze: 'planovani', bitva, zamery: zamery(bitva, souperovy), cas: 0, hlasky: [], rezim: 'pohyb', vybrany: rozkazy[s.vybrany ?? ''] ? s.vybrany : null })
    scena.ukazat(bitva)
    prepocti(rozkazy)
    scena.kamera.prehled()
    zvuk.faze('planovani', bitva)
  }

  async function prehraj(z: ZaznamKola, naposled: boolean) {
    const muj = beh
    zmen({ faze: 'prehravani', zaznam: z, cas: 0, hlasky: [], vybrany: null })
    scena.plan(null)
    zvuk.faze('prehravani', z.pred)
    let minuly = -1
    await scena.prehrat(z, {
      rychlost: s.rychlost, film: s.film,
      onUdalost: (e: Udalost) => {
        if (muj !== beh) return
        zvuk.udalost(e, z.pred, s.rychlost)
        if (e.typ !== 'palba' && e.typ !== 'ztrata') zmen({ hlasky: [...s.hlasky.slice(-5), { klic: ++klic, udalost: e }] })
      },
      onCas: (t) => { if (muj === beh && Math.abs(t - minuly) > 0.1) { minuly = t; zmen({ cas: t }) } },
    })
    if (muj !== beh) return
    scena.ukazat(z.po)
    const konec = z.po.konec
    zmen({ faze: konec && naposled ? 'konec' : 'shrnuti', bitva: z.po, cas: z.delka })
    zvuk.faze(s.faze, z.po)
  }

  // TODO tažení: doplní hlavní vlákno, až bude src/tazeni a src/pribeh
  const zatim = { kousek() {}, noveTazeni() {}, pokracovat() {}, dal() {}, rozhodni() {}, naBrifink() {}, naMapu() {}, doLodenice() {}, prepniSvaz() {}, async zacitMisi() {}, oprav() {}, vylepsi() {}, znovuMisi() {} }
  const akce: HraAkce = {
    ...zatim,
    nastavit: (n) => { zmen({ nastaveni: { ...s.nastaveni, ...n } }); uloz({ velikost: s.nastaveni.velikost, obtiznost: s.nastaveni.obtiznost, misto: s.nastaveni.misto }); if (n.misto && s.faze === 'menu') scena.menu(true, n.misto) },
    async zacit() {
      const muj = ++beh
      const poprve = !nacti().pruvodce
      zmen({ faze: 'nahravani', nahrano: 0, historie: [], rozkazy: {}, vybrany: null, zaznam: null })
      const bitva = novaBitva(s.nastaveni)
      scena.menu(false)
      await scena.zalozit(bitva, (p) => { if (muj === beh) zmen({ nahrano: p }) })
      if (muj !== beh) return
      if (poprve) { zmen({ napoveda: 0 }); uloz({ pruvodce: true }) }
      zacniPlanovani(bitva)
    },
    vybrat: (id) => { zmen({ vybrany: vlastni(id)?.id ?? null, rezim: 'pohyb' }); if (id) zvuk.klik('vyber'); kresliPlan() },
    rezim: (rezim) => { zmen({ rezim }); kresliPlan() },
    formace: (id, formace) => uprav(id, { formace }),
    postoj: (id, postoj) => { if (postoj === 'kryt') { akce.rezim('kryt'); return } uprav(id, { postoj, kryje: null }) },
    zasah(id, zasah) {
      const r = s.rozkazy[id]
      if (!r) return
      const zbude = s.veleniZbyva + (r.zasah ? ZASAHY[r.zasah].cena : 0) - (zasah ? ZASAHY[zasah].cena : 0)
      if (zbude < 0) { zvuk.klik('chyba'); return }
      uprav(id, { zasah })
    },
    hladina(id, hladina) {
      const x = vlastni(id), r = s.rozkazy[id]
      if (!x || !r) return
      uprav(id, { kam: { x: r.kam?.x ?? x.poloha[0], z: r.kam?.z ?? x.poloha[2], hladina } })
    },
    cil: (id, cil) => { uprav(id, { cil }); zmen({ rezim: 'pohyb' }); kresliPlan() },
    kryt: (id, kryje) => { if (kryje !== id) uprav(id, { kryje, postoj: kryje ? 'kryt' : 'drzet' }); zmen({ rezim: 'pohyb' }); kresliPlan() },
    zpet() { const v = vracet.pop(); if (v) { zmenene = v.zmenene; prepocti(v.rozkazy) } },
    zrusit: (id) => { if (s.bitva) uprav(id, vychoziRozkaz(s.bitva, id)) },
    poradit() {
      if (!s.bitva || s.faze !== 'planovani') return
      vracet.push({ rozkazy: s.rozkazy, zmenene: new Set(zmenene) })
      const hotove = [...zmenene].map((id) => s.rozkazy[id]).filter((r): r is Rozkaz => !!r)
      const n = { ...s.rozkazy }
      for (const r of poradit(s.bitva, hotove)) if (!zmenene.has(r.svaz) && n[r.svaz]) n[r.svaz] = r
      prepocti(n)
    },
    async provest() {
      if (s.faze !== 'planovani' || !s.bitva) return
      zvuk.klik('provest')
      const z = provedKolo(s.bitva, [...Object.values(s.rozkazy), ...souperovy])
      zmen({ historie: [...s.historie, z] })
      await prehraj(z, true)
    },
    async znovuPrehrat() { if (s.zaznam && (s.faze === 'shrnuti' || s.faze === 'konec')) await prehraj(s.zaznam, true) },
    dalsiKolo() { if (s.faze === 'shrnuti' && s.bitva && !s.bitva.konec) zacniPlanovani(s.bitva) },
    preskocit: () => scena.preskocit(),
    rychlost: (rychlost) => { zmen({ rychlost }); scena.nastavRychlost(rychlost) },
    film: (film) => { zmen({ film }); uloz({ film }) },
    kamera(k) { if (k === 'svaz') { if (s.vybrany) scena.kamera.naSvaz(s.vybrany) } else scena.kamera[k]() },
    vzdat() {
      if (!s.bitva) return
      const celkem = { hrac: 0, souper: 0 }, ztraty = { hrac: 0, souper: 0 }
      for (const x of s.bitva.svazy) { celkem[x.strana] += x.lode.length; ztraty[x.strana] += x.lode.filter((l) => l <= 0).length }
      beh++; scena.preskocit(); scena.plan(null)
      const bitva: StavBitvy = { ...s.bitva, konec: { vitez: 'souper', duvod: 'vzdal', ztraty, celkem, body: { hrac: ztraty.souper, souper: ztraty.hrac } } }
      zmen({ faze: 'konec', bitva }); zvuk.faze('konec', bitva)
    },
    doMenu() {
      beh++; scena.preskocit(); scena.plan(null)
      zmen({ faze: 'menu', bitva: null, vybrany: null, rozkazy: {}, zaznam: null, historie: [], hlasky: [], napoveda: null, nastaveni: { ...s.nastaveni, seed: nahodnySeed() } })
      scena.menu(true, s.nastaveni.misto); zvuk.faze('menu', null)
    },
    napoveda: (napoveda) => zmen({ napoveda }),
    zvuk: (z) => { zmen({ zvuk: { ...s.zvuk, ...z } }); zvuk.hlasitost(s.zvuk); uloz({ zvuk: s.zvuk }) },
  }

  scena.on((e: UdalostSceny) => {
    if (e.typ === 'najeti') { if (e.svaz !== s.najety) zmen({ najety: e.svaz }); return }
    if (s.faze !== 'planovani') return
    if (e.typ === 'vybrat') akce.vybrat(e.svaz)
    else if (e.typ === 'pohyb') { if (s.vybrany !== e.svaz) akce.vybrat(e.svaz); const r = s.rozkazy[e.svaz]; uprav(e.svaz, { kam: e.kam, ...(r?.postoj === 'kryt' ? { postoj: 'drzet' as const, kryje: null } : {}) }, e.hotovo) }
    else if (e.typ === 'cil') akce.cil(e.svaz, e.cil)
    else akce.kryt(e.svaz, e.kryje)
  })
  zvuk.hlasitost(s.zvuk)
  return { get stav() { return s }, akce, odber(f) { odberatele.add(f); return () => { odberatele.delete(f) } } }
}
function nahodnySeed() { return (Math.random() * 2 ** 31) | 0 }
