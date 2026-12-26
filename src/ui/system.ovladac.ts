/** Ovládání plavby: drží výběr, živou předpověď a přehrávání, volá pravidla a mapu. Rozhraní jen čte stav a volá akce. */
import type { Vec3 } from '../jadro/typy'
import type { MapaSystemu, UdalostMapy, ZobrazeniSystemu } from '../scena/system/smlouva'
import { dostizeni, lhutaJeKonec, vychodiska, vychody, zacaliNasDohanet, type Predpoved, type Vychodisko } from '../system'
import { kdyMeUvidi } from '../system/svetlo'
import type { Kontakt, PredpovedPlavby, RizeniSystemu, RozkazPlavby, StavSystemu, Stret, UdalostPlavby, Uskupeni, ZaznamHodiny } from '../system/typy'
import { celaCesta, odnese, pruchodMinami, zbude, rozborLetu, smerKVychodu, type Cesta } from './system.draha'
import { delka, hlaseni, pozde, zaHodin, type HlavniSily, vzdal, type Hlaseni } from './system.texty'

type ZvukPlavby = Pick<import('../zvuk/smlouva').Zvuk, 'efekt' | 'system' | 'plavba'>
export interface VstupOvladace {
  zvuk?: ZvukPlavby
  mapa: MapaSystemu; rizeni: RizeniSystemu
  uloz(s: StavSystemu): void
  /** hodina dohrála a stav je uložený */ prehrano(z: ZaznamHodiny): void
  doBoje(st: Stret): void
  menu(): void
}
export interface Nabidka {
  rozkaz: RozkazPlavby; predpoved: PredpovedPlavby
  /** za kolik hodin tam budeme nebo se s nimi potkáme */ hodin: number | null
  /** proč to nestihneme; prázdné = stihneme */ pozde: string
  /** u střetu: naše dráha a kam nás to pak ponese */ cesta: Cesta; vynese: string
}
export interface StavOvladace {
  faze: 'zavreno' | 'nahravani' | 'plan' | 'prehravani' | 'pauza' | 'stret'
  nahrano: number
  system: StavSystemu | null
  vybrane: string | null; kontakt: string | null; teleso: string | null
  predpovedi: Record<string, PredpovedPlavby>
  /** rozkazy, které karta nabízí, i s předpovědí */ nabidka: Nabidka[]
  /** kdy který kontakt uvidí, že vybrané uskupení zatočilo */ uvidi: { id: string; zaHodin: number; uvidi: boolean }[]
  /** s kým se dá vybrané uskupení spojit */ spojit: string[]
  /** podíl přehrané hodiny */ cas: number; rychlost: number
  /** kontakty tak, jak jsou vidět v přehrávaném okamžiku */ kontakty: Kontakt[]
  hlaseni: Hlaseni[]
  /** kolik kroků jde vrátit */ zpet: number
  smiUhnout: boolean
  /** pronásledovatel: za kolik hodin a koho dostihne; null = nikdo nás nehoní nebo nestíhá */ honi: { uskupeni: string; hodin: number } | null
  /** otevřené rozhodnutí: dohánějí nás (tři cesty ven), nebo nás ztratili a k Majáku je volno */
  rozhodnuti: null | { typ: 'dohaneji'; volby: Vychodisko[] } | { typ: 'volno'; teleso: string; predpoved: PredpovedPlavby; /** proč to nestihneme */ pozde: string }
  hlavni: HlavniSily
  /** dráha vybraného uskupení vede přes známé miny */ miny: { pole: string[]; ztraty: [number, number] } | null
  /** kolik paliva zbude po provedení rozkazu, když je to pod rezervou; jinak null */ dojde: number | null
  /** letí se hodina za hodinou, dokud se něco nestane */ dokud: boolean
  /** za kolik hodin dorazíme ke kterému východu; null = palivo nestačí */ prilety: Record<string, number | null>
  /** východy, které nestihneme, a proč */ pozde: Record<string, string>
}
export interface OvladacSystemu {
  readonly stav: StavOvladace
  odber(f: () => void): () => void
  otevri(s: StavSystemu): Promise<void>
  /** nový stav bez otvírání mapy */ nastav(s: StavSystemu): void
  zavri(): void
  akce: {
    vybrat(id: string | null): void; kontakt(id: string): void; teleso(id: string): void; zavritKartu(): void
    /** vybere těleso nebo kontakt a přiletí k němu kamerou */ ukaz(id: string): void
    rozkaz(r: RozkazPlavby | null): void; tempo(rychlost: number): void; vyska(o: number): void
    zpet(): void; sestava(id: string): void; rozdel(svazy: string[]): boolean; spoj(s: string): void
    hodina(): void; /** letět, dokud se něco nestane */ dokud(): void; pokracovat(): void; preskocit(): void; rychlost(r: number): void
    uhnout(): void; doBoje(): void
    /** otevře nebo zavře panel pronásledování */ rozhodnuti(ano: boolean): void
    cely(): void; posun(dx: number, dy: number): void; na(id: string): void; menu(): void
  }
}
const HISTORIE = 20

export function vytvorOvladacSystemu(o: VstupOvladace): OvladacSystemu {
  const { mapa, rizeni } = o
  const s: StavOvladace = { faze: 'zavreno', nahrano: 0, system: null, vybrane: null, kontakt: null, teleso: null, predpovedi: {}, nabidka: [], uvidi: [], spojit: [], cas: 0, rychlost: 1, kontakty: [], hlaseni: [], zpet: 0, smiUhnout: false, honi: null, rozhodnuti: null, dokud: false, prilety: {}, pozde: {}, miny: null, dojde: null, hlavni: { zbyva: 99, dostihnou: null } }
  const posluchaci = new Set<() => void>(), hlas = () => { for (const f of posluchaci) f() }
  let cesty: Record<string, Cesta> = {}
  /** Maják, ke kterému jsme letěli, než jsme se šli schovat */ let puvodni: string | null = null
  let historie: StavSystemu[] = [], klic = 0, zaznam: ZaznamHodiny | null = null, odhlas: (() => void) | null = null, beh = 0
  /** stav před tažením prstem, aby šel vrátit jedním krokem */ let predTahem: StavSystemu | null = null
  const nasi = () => s.system?.uskupeni.filter(u => u.strana === 'hrac') ?? [], vybrane = () => nasi().find(u => u.id === s.vybrane), jePlan = () => s.faze === 'plan'

  function kresli() {
    const r = vybrane()?.rozkaz, manevr = !!r && r.typ !== 'tise'
    if (s.system) mapa.ukazat({ vychody: vychody(s.system).map(t => t.id), prilety: s.prilety, trasy: Object.fromEntries(Object.entries(cesty).map(([id, c]) => [id, c.body.slice(72).filter((_, i, a) => i % 3 === 0 || i === a.length - 1)])), pozde: s.pozde, let: popisLetu(), minyCestou: s.miny?.pole, moznosti: jePlan() ? moznosti() : undefined, uvidi: manevr ? Object.fromEntries(s.uvidi.filter(x => x.uvidi).map(x => [x.id, x.zaHodin])) : undefined, stav: s.system, vybrane: s.vybrane, kontakt: s.kontakt, teleso: s.teleso, predpovedi: s.predpovedi, plan: jePlan() })
  }
  /** jen = přepočítat jen vybrané uskupení, při tažení prstem */
  function spocti(jen = false) {
    const st = s.system, v = vybrane(); if (!st) return
    if (jen) { s.nabidka = []; if (v) { const p = rizeni.predpoved(st, v.id, v.rozkaz); s.predpovedi = { ...s.predpovedi, [v.id]: p }; cesty = { ...cesty, [v.id]: celaCesta(rizeni, st, v, v.rozkaz, p) }; pozor() } return }
    s.predpovedi = Object.fromEntries(nasi().map(u => [u.id, rizeni.predpoved(st, u.id, u.rozkaz)])); s.kontakty = st.kontakty.hrac
    cesty = Object.fromEntries(nasi().map(u => [u.id, celaCesta(rizeni, st, u, u.rozkaz, s.predpovedi[u.id])])); s.hlavni = hlavniSily(st, v && s.predpovedi[v.id])
    pozor(); s.honi = dostizeni(st)
    s.prilety = {}; s.pozde = {}
    if (v) for (const t of vychody(st)) { const p = rizeni.predpoved(st, v.id, { typ: 'majak', teleso: t.id }), po = pozde(p.prilet, hlavniSily(st, p), 'majak'); s.prilety[t.id] = p.prilet; if (po) s.pozde[t.id] = po }
    s.uvidi = v ? kdyMeUvidi(st, v.id) : []; s.spojit = v ? nasi().filter(u => u.id !== v.id && rizeni.spoj(st, v.id, u.id)).map(u => u.id) : []
    nabidka()
  }
  /** Proč přestat letět hodinu za hodinou. null = nic se neděje. */
  function duvod(z: ZaznamHodiny): Omit<Hlaseni, 'klic'> | null {
    if (z.po.stret || z.po.konec || !nasi().length) return { druh: 'nic', text: '' }
    if (z.udalosti.some(u => (u.typ === 'kontakt' && u.novy) || u.typ === 'prosel' || u.typ === 'miny' || u.typ === 'doplneno')) return { druh: 'nic', text: '' }
    for (const u of nasi()) {
      const pred = z.pred.uskupeni.find(x => x.id === u.id), r = u.rozkaz
      if (pred && pred.palivo >= 15 && u.palivo < 15) return { druh: 'jejich', text: `${u.jmeno}: dochází palivo.` }
      if ((pred?.rozkaz && !r) || (r?.typ === 'let' && vzdal(u.poloha, r.kam) < 0.3)) return { druh: 'nasi', text: `${u.jmeno} je na místě.` }
    }
    if (s.miny && !nasi().some(u => pruchodMinami(z.pred, u, cesty[u.id].body))) return { druh: 'jejich', text: 'Před námi jsou miny. Obleť je, nebo počítej se ztrátou.' }
    for (const k of z.po.kontakty.hrac) {
      const p = z.pred.kontakty.hrac.find(x => x.id === k.id); if (!p) continue
      if (k.ztraceny && !p.ztraceny) return { druh: 'nic', text: '' }
      if (p.ztraceny) continue
      const a = delka(p.rychlost), b = delka(k.rychlost), c = a > 0.5 && b > 0.5 ? p.rychlost.reduce((q, x, i) => q + x * k.rychlost[i], 0) / a / b : 1
      if (!k.ztraceny && (c < 0.8 || Math.abs(a - b) > 2.5)) { s.kontakt = k.id; return { druh: 'jejich', text: 'Soupeř změnil kurz.' } }
    }
    return null
  }
  /** Čím rozkaz vybraného uskupení hrozí: miny v cestě a skoro prázdné nádrže. */
  function pozor() {
    const v = vybrane(), p = v && s.predpovedi[v.id]; s.miny = null; s.dojde = null; if (!v || !p) return
    s.miny = pruchodMinami(s.system!, v, cesty[v.id].body); s.dojde = zbude(v, p)
  }
  /** Kdy nás hlavní síly dostihnou, ví předpověď každého rozkazu zvlášť. */
  const hlavniSily = (st: StavSystemu, p: PredpovedPlavby | undefined): HlavniSily => ({ zbyva: st.lhuta - st.hodina, dostihnou: (p as Partial<Predpoved> | undefined)?.dostihnou ?? null, konec: lhutaJeKonec(st) })
  /** Co mapa řekne o letu vybraného uskupení: brzdění, přestřel a jestli to stihneme. */
  function popisLetu(): ZobrazeniSystemu['let'] {
    const v = vybrane(), r = v?.rozkaz, c = v && cesty[v.id]; if (!jePlan() || !c || !r || (r.typ !== 'let' && r.typ !== 'doplnit' && r.typ !== 'majak')) return null
    const z = rozborLetu(c, r.typ === 'let' ? r.kam : null), po = pozde(c.hodin, s.hlavni, r.typ)
    return { brzdeni: z.brzda === null ? [] : c.body.slice(z.brzda), brzdaZa: (z.brzda ?? 0) / 24, otocka: z.otocka === null ? null : c.body[z.otocka], cil: c.hodin === null ? 'Sem míříme' : `Zastavíme tady ${zaHodin(c.hodin)}${po ? `, ${po}` : ''}`, pozor: !!po || c.hodin === null, bezKonce: r.typ !== 'majak' && c.hodin === null ? c.body.at(-1)! : null }
  }
  function moznosti(): ZobrazeniSystemu['moznosti'] {
    const k = s.system?.kontakty.hrac.find(x => x.id === s.kontakt), v = vybrane(); if (!k || !v) return undefined
    return s.nabidka.flatMap(n => (n.rozkaz.typ === 'stret' && n.hodin !== null ? [{ popis: `${n.rozkaz.prulet ? 'Průlet' : 'Souboj'} ${zaHodin(n.hodin)}`, draha: n.cesta.body, ven: odnese(n.cesta, !!n.rozkaz.prulet, k.rychlost), vybrana: JSON.stringify(v.rozkaz) === JSON.stringify(n.rozkaz) }] : []))
  }
  function nabidka() {
    const v = vybrane(), st = s.system, r: RozkazPlavby[] = []; s.nabidka = []; if (!v || !st) return
    if (s.kontakt) r.push({ typ: 'stret', cil: s.kontakt, prulet: true }, { typ: 'stret', cil: s.kontakt }, { typ: 'vyhnout', koho: s.kontakt })
    const t = s.teleso ? st.telesa.find(x => x.id === s.teleso) : undefined
    if (t) {
      if (vychody(st).includes(t)) r.push({ typ: 'majak', teleso: t.id })
      if (t.zasoby && Object.values(t.zasoby).some(x => (x ?? 0) >= 1)) r.push({ typ: 'doplnit', teleso: t.id })
      if (t.druh === 'planeta' || t.druh === 'mesic' || t.druh === 'pas' || t.druh === 'slunce') r.push({ typ: 'zakryt', teleso: t.id })
    }
    const k = st.kontakty.hrac.find(x => x.id === s.kontakt), ven = vychody(st).map(x => x.poloha)
    s.nabidka = r.map(rozkaz => {
      const predpoved = rizeni.predpoved(st, v.id, rozkaz), cesta = celaCesta(rizeni, st, v, rozkaz, predpoved), hodin = rozkaz.typ === 'stret' ? predpoved.setkani?.hodin ?? null : predpoved.prilet
      return { rozkaz, predpoved, cesta, hodin, pozde: pozde(hodin, hlavniSily(st, predpoved), rozkaz.typ), vynese: rozkaz.typ === 'stret' && k && cesta.hodin !== null ? smerKVychodu(cesta.body.at(-1)!, odnese(cesta, !!rozkaz.prulet, k.rychlost), ven) : '' }
    })
  }
  function srovnejVyber() {
    const z = nasi(); if (!z.some(u => u.id === s.vybrane)) s.vybrane = (z.find(u => u.svazy.some(x => x.vlajkova)) ?? z[0])?.id ?? null
    if (s.kontakt && !s.system!.kontakty.hrac.some(k => k.id === s.kontakt)) s.kontakt = null
  }
  function zmena(n: StavSystemu, pamet = true) {
    if (!s.system || n === s.system) return
    if (pamet) { historie.push(s.system); if (historie.length > HISTORIE) historie.shift() }
    s.zpet = historie.length; s.system = n; o.uloz(n); srovnejVyber(); spocti(); kresli(); hlas()
  }
  const rekni = (h: Omit<Hlaseni, 'klic'> | null) => { if (h) s.hlaseni = [...s.hlaseni.slice(-3), { ...h, klic: ++klic }] }
  const vOkamziku = (z: ZaznamHodiny, t: number) => z.kontakty[Math.min(z.kontakty.length - 1, Math.round(t * (z.kontakty.length - 1)))] ?? s.kontakty

  function udalost(u: UdalostPlavby) {
    const z = zaznam; if (!z) return
    o.zvuk?.plavba?.(u, z.po)
    s.kontakty = vOkamziku(z, s.cas); rekni(hlaseni(u, z.po, s.kontakty.concat(z.po.kontakty.hrac)))
    // nový kontakt a střet zastaví čas, ostatní se jen ohlásí
    if (u.typ === 'kontakt' && u.novy) { s.faze = 'pauza'; s.kontakt = u.id; mapa.pozastav(true); mapa.kamera.ramec(u.id) }
    if (u.typ === 'stret' && u.stret.id === z.po.stret?.id) {
      s.faze = 'pauza'; s.kontakt = null; mapa.pozastav(true); mapa.kamera.na({ bod: u.stret.poloha })
      setTimeout(() => { if (zaznam === z && s.faze === 'pauza') { mapa.pozastav(false); mapa.preskocit() } }, 900)
    }
    hlas()
  }
  async function hodina() {
    if (!s.system || !jePlan() || s.system.stret || s.system.konec) return
    const muj = ++beh, z = rizeni.hodina(s.system); zaznam = z
    Object.assign(s, { faze: 'prehravani', cas: 0, hlaseni: [], kontakt: null, teleso: null, rozhodnuti: null }); kresli(); hlas(); o.uloz(z.po); o.zvuk?.efekt?.('hodina')
    await mapa.prehrat(z, { rychlost: s.rychlost, onUdalost: udalost, onCas: t => { const krok = Math.floor(s.cas * 24) !== Math.floor(t * 24); s.cas = t; if (krok) { s.kontakty = vOkamziku(z, t); hlas() } } })
    if (muj !== beh) return
    zaznam = null; historie = []; Object.assign(s, { zpet: 0, system: z.po, faze: 'plan', cas: 0, kontakt: null })
    dosad(); rozhodni(z); o.prehrano(z)
    if (!s.dokud || muj !== beh) return
    if (s.rozhodnuti) { s.dokud = false; return hlas() }
    const proc = s.faze === 'plan' ? duvod(z) : { druh: 'nic' as const, text: '' }
    if (!proc) return void hodina()
    s.dokud = false; if (proc.text) rekni(proc); if (s.kontakt) { nabidka(); kresli() }
    const pole = s.miny && s.system.miny.find(m => m.id === s.miny!.pole[0]); if (s.faze === 'plan') mapa.kamera.ramec(s.kontakt, pole ? { bod: pole.poloha } : undefined); hlas()
  }
  /** Začali nás dohánět, nebo nás naopak ztratili: obojí chce rozhodnutí hráče. */
  function rozhodni(z: ZaznamHodiny) {
    if (s.faze !== 'plan' || !s.system) return
    if (zacaliNasDohanet(z.pred, z.po)) { if (s.honi && nasi().some(u => u.id === s.honi!.uskupeni)) s.vybrane = s.honi.uskupeni; spocti(); otevriRozhodnuti() } else if (s.vybrane && z.pred.uskupeni.some(u => u.id === s.vybrane) && vychodiska(z.pred, s.vybrane).length && !vychodiska(z.po, s.vybrane).length) {
      const v = vybrane(), ven = vychody(s.system), t = ven.find(x => x.id === puvodni) ?? ven[0]; if (!v || !t || v.rozkaz?.typ === 'majak') return
      const predpoved = rizeni.predpoved(s.system, v.id, { typ: 'majak', teleso: t.id }); s.rozhodnuti = { typ: 'volno', teleso: t.id, predpoved, pozde: pozde(predpoved.prilet, hlavniSily(s.system, predpoved), 'majak') }; kresli(); mapa.kamera.ramec(null, { teleso: t.id }); hlas()
    }
  }
  function otevriRozhodnuti() {
    const v = vybrane(), volby = v && s.system ? vychodiska(s.system, v.id) : []; if (!v || !volby.length) return
    if (v.rozkaz?.typ === 'majak') puvodni = v.rozkaz.teleso
    s.kontakt = s.teleso = null; s.rozhodnuti = { typ: 'dohaneji', volby }; nabidka(); kresli(); const k = volby.find(x => x.id === 'bit')?.rozkaz; if (k?.typ === 'stret') mapa.kamera.ramec(k.cil); hlas()
  }
  /** Stav přišel odjinud než z rozkazu: srovnat výběr, případně ukázat čekající střet. */
  function dosad() {
    o.zvuk?.system?.(s.system); srovnejVyber(); const st = s.system?.stret; s.smiUhnout = !!st && !!rizeni.vyhnoutStretu(s.system!, st); if (st) { s.vybrane = st.hrac; s.faze = 'stret' }
    spocti(); kresli(); if (st) mapa.kamera.na({ bod: st.poloha }); hlas()
  }

  const akce: OvladacSystemu['akce'] = {
    vybrat(id) { if (id && nasi().some(u => u.id === id)) s.vybrane = id; s.kontakt = s.teleso = null; spocti(); kresli(); hlas() },
    kontakt(id) { s.rozhodnuti = null; s.kontakt = s.kontakt === id ? null : id; s.teleso = null; nabidka(); kresli(); hlas() },
    teleso(id) { s.rozhodnuti = null; s.teleso = s.teleso === id ? null : id; s.kontakt = null; nabidka(); kresli(); hlas() },
    ukaz(id) { const t = s.system?.telesa.some(x => x.id === id); s.kontakt = t ? null : id; s.teleso = t ? id : null; nabidka(); kresli(); if (t) mapa.kamera.na({ teleso: id }); else mapa.kamera.ramec(id); hlas() },
    zavritKartu() { s.kontakt = s.teleso = null; nabidka(); kresli(); hlas() },
    rozhodnuti(ano) { if (ano) otevriRozhodnuti(); else { s.rozhodnuti = null; kresli(); hlas() } },
    rozkaz(r) { const v = vybrane(); if (!v || !jePlan()) return; s.kontakt = s.teleso = null; s.rozhodnuti = null; const n = rizeni.rozkaz(s.system!, v.id, r); if (n === s.system) { nabidka(); kresli(); hlas() } else { if (r) o.zvuk?.efekt?.(r.typ === 'tise' ? 'tise' : 'zazeh'); zmena(n) } },
    tempo(x) { const v = vybrane(); if (v?.rozkaz?.typ === 'let' && jePlan()) zmena(rizeni.rozkaz(s.system!, v.id, { ...v.rozkaz, rychlost: x })) },
    vyska(x) {
      const v = vybrane(); if (!v || !jePlan()) return
      const r = v.rozkaz?.typ === 'let' ? v.rozkaz : { typ: 'let' as const, kam: v.poloha }
      zmena(rizeni.rozkaz(s.system!, v.id, { ...r, kam: [r.kam[0], Math.max(-8, Math.min(8, Math.round((r.kam[1] + x) * 2) / 2)), r.kam[2]] }))
    },
    zpet() { if (!jePlan()) return; const n = historie.pop(); if (n) zmena(n, false) },
    sestava(id) { const v = vybrane(); if (v && jePlan()) zmena(rizeni.sestava(s.system!, v.id, id)) },
    rozdel(svazy) {
      const v = vybrane(); if (!v || !jePlan()) return false
      const pred = new Set(nasi().map(u => u.id)), n = rizeni.rozdel(s.system!, v.id, svazy); if (!n) return false
      s.vybrane = n.uskupeni.find(u => u.strana === 'hrac' && !pred.has(u.id))?.id ?? s.vybrane; zmena(n); return true
    },
    spoj(b) { const v = vybrane(), n = v && jePlan() ? rizeni.spoj(s.system!, v.id, b) : null; if (n) zmena(n) },
    hodina() { s.dokud = false; void hodina() },
    dokud() { s.dokud = true; void hodina() },
    pokracovat() { if (s.faze !== 'pauza') return; s.faze = 'prehravani'; s.kontakt = null; kresli(); mapa.pozastav(false); hlas() },
    preskocit() { if (s.faze !== 'prehravani' && s.faze !== 'pauza') return; s.dokud = false; s.faze = 'prehravani'; mapa.pozastav(false); mapa.preskocit() },
    rychlost(r) { s.rychlost = r; mapa.nastavRychlost(r); hlas() },
    uhnout() { const st = s.system?.stret, n = st && rizeni.vyhnoutStretu(s.system!, st); if (!n) return; s.system = n; s.faze = 'plan'; o.uloz(n); rekni({ druh: 'nasi', text: 'Uhnuli jsme jim. Stálo to palivo.' }); dosad() },
    doBoje() { const st = s.system?.stret; if (st) o.doBoje(st) },
    cely() { mapa.kamera.cely() },
    posun(dx, dy) { mapa.kamera.posun?.(dx, dy) },
    na(id) { mapa.kamera.na(nasi().some(u => u.id === id) ? { uskupeni: id } : s.system?.telesa.some(t => t.id === id) ? { teleso: id } : { kontakt: id }, true) },
    menu: () => o.menu(),
  }
  function zMapy(u: UdalostMapy) {
    if (s.faze === 'nahravani' || s.faze === 'zavreno') return
    if (u.typ === 'uskupeni') akce.vybrat(u.id)
    else if (u.typ === 'kontakt') akce.kontakt(u.id)
    else if (u.typ === 'teleso') akce.teleso(u.id)
    else if (u.typ === 'prazdno') { if (s.kontakt || s.teleso) akce.zavritKartu() } else if (jePlan() && s.system) {
      const v = vybrane(), n = rizeni.rozkaz(predTahem ?? s.system, u.uskupeni, { typ: 'let', kam: u.kam, ...(v?.rozkaz?.typ === 'let' && v.rozkaz.rychlost ? { rychlost: v.rozkaz.rychlost } : {}) })
      if (!u.hotovo) { predTahem ??= s.system; s.system = n; spocti(true); kresli(); hlas(); return }
      if (predTahem) { s.system = predTahem; predTahem = null }
      s.kontakt = s.teleso = null; s.rozhodnuti = null; zmena(n)
    }
  }
  return {
    stav: s, akce,
    odber(f) { posluchaci.add(f); return () => posluchaci.delete(f) },
    async otevri(n) {
      const muj = ++beh; odhlas ??= mapa.on(zMapy); historie = []; zaznam = predTahem = null
      Object.assign(s, { faze: 'nahravani', rozhodnuti: null, nahrano: 0, system: n, kontakt: null, teleso: null, zpet: 0, cas: 0, hlaseni: [] }); srovnejVyber(); hlas()
      await mapa.otevrit(n, p => { s.nahrano = p; hlas() })
      if (muj !== beh) return
      s.faze = 'plan'; dosad()
      // teprve teď je vidět spodní lišta, záběr se srovná podle ní
      if (!n.stret) setTimeout(() => { if (muj === beh) mapa.kamera.cely() }, 60)
    },
    nastav(n) { if (s.faze === 'zavreno') return; historie = []; s.zpet = 0; s.system = n; s.faze = 'plan'; dosad() },
    zavri() { beh++; s.faze = 'zavreno'; s.dokud = false; zaznam = null; odhlas?.(); odhlas = null; mapa.zavrit(); hlas() },
  }
}
