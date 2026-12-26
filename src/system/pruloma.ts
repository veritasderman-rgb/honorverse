/**
 * Průlom: tři systémy za sebou, domů s tím, co zbylo. Kostra výpravy: cesta, zásoby, skóre, uložitelný stav.
 * Události a výpravy samotné jsou v udalosti.ts a vypravy.ts; tady se jen spojují s mapou.
 *
 * Průběh: novaVyprava → faze 'cesta' (nabídka prvního systému) → zvolCestu → faze 'system' (stavSystemu, hraje se přes RizeniSystemu)
 *   → poSystemu → faze 'cesta' (další systém si hráč vybral Majákem, kterým proletěl; tady opraví, vylepší, přijde událost) → … → 'konec'.
 * Všechno jsou čisté funkce nad JSON stavem.
 */
import {
  doplnLode, poBitve, pridejVeterana, rysySvazu, srovnejLode, upravFlotilu, VELITELE_NAVIC, zachranLode, zalozLode, zasluhy, zkontrolujLode, type Lod, type Postup, type ZpravaLodi,
} from '../flotila'
import { TRIDY } from '../jadro/data'
import { nahoda, smichej } from '../jadro/nahoda'
import type { Obtiznost, ZaznamKola } from '../jadro/typy'
import { CENA_LODI, hodnota, vytvorTazeni } from '../tazeni'
import type { Pribeh, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { NABOJE, PALIVO } from './cisla'
import { sebranaOcel, sMoralkou, vychody, vytvorSystem } from './index'
import { sila } from './flotily'
import { TYPY, type TypSystemu } from './sablony'
import { ROZBITE } from './stret'
import type { StavSystemu, Stret } from './typy'
import type { StavCesty } from './udalosti'
import { kopie, type StavPlavby } from './vnitrek'
import { VYPRAVY, type Vyprava } from './vypravy'

export const SYSTEMU = 3
/** Morálka výpravy, při které flotila bojuje normálně. */
const STRED_MORALKY = 60
export interface Cesta { id: string; typ: TypSystemu; jmeno: string; popis: string; rada: string; nebezpeci: 1 | 2 | 3; zasoby: 0 | 1 | 2 | 3 }
export interface UsekVypravy { typ: TypSystemu; jmeno: string; hodin: number; lhuta: number; ztraty: number; /** id Majáku, null = neprošlo se */ vychod: string | null }
export interface RadekSkore { text: string; body: number }
export interface StavVypravy extends StavCesty {
  verze: 1; seed: number; obtiznost: Obtiznost
  faze: 'cesta' | 'system' | 'konec'
  /** kam se dá letět; po průchodu Majákem je to jediná možnost */ nabidka: Cesta[]
  stavSystemu: StavSystemu | null
  /** hodnota flotily na začátku, pro skóre */ zacatek: number
  /** zničené lodě soupeře a počet střetů, hlásí poStretu() */ zniceno: number; stretu: number
  useky: UsekVypravy[]
  /** jmenovité lodě i s padlými (docs/FLOTILA.md); starší uložení je doplní zkontrolujVypravu */ lode?: Lod[]
  /** kolik uskupení soupeře flotila rozbila a kolikrát skrz ně jen proletěla */ porazeno?: number; pruletu?: number
  /** kolik lodí do systému vletělo a kolik se jich v něm přidalo, pro součet ztrát */ vletelo?: number; pridalo?: number
  /** co přinesl poslední střet, pro hlášení */ posledniStret?: PosledniStret
  vysledek: null | 'doma' | 'zniceni' | 'odrizli'
}
/** Za poražené uskupení: kořist z vraků a hodiny, o které se zpozdí hlavní síly. */
export interface Korist { kdo: string; palivo: number; naboje: number; ocel: number; hodin: number }
export interface PosledniStret { zpravy: ZpravaLodi[]; korist: Korist | null; /** padlé jmenovité lodě, které se vrátí, když se posbírají čluny */ zachranitelne: string[] }
const RIZENI = vytvorSystem()
const VSECHNY = Object.keys(TYPY) as TypSystemu[]
const cesta = (typ: TypSystemu): Cesta => ({ id: typ, typ, ...TYPY[typ] })

/** Jaké systémy přicházejí v úvahu v prvním, druhém a třetím úseku; první bývá mírnější, poslední hlídaný. */
const USEKY: TypSystemu[][] = [['kolonie', 'mlhovina', 'pas', 'obr', 'dvojhvezda'], VSECHNY, ['uzel', 'obr', 'dvojhvezda', 'prazdny', 'pas']]
function nabidni(seed: number, system: number, byly: TypSystemu[], kolik: number): TypSystemu[] {
  const r = nahoda(smichej(seed, 400 + system)), z = USEKY[Math.min(SYSTEMU, system) - 1].filter((t) => !byly.includes(t)), v: TypSystemu[] = []
  while (v.length < kolik && z.length) v.push(z.splice(Math.floor(r() * z.length), 1)[0])
  // blízký východ je hlídaný a vede za větším nebezpečím, vzdálený za menším
  return v.sort((a, b) => TYPY[b].nebezpeci - TYPY[a].nebezpeci)
}

/** Co si hráč na výpravu vybral z odemčeného; neodemčené se tiše vynechá. */
export interface VolbyVypravy { /** id odměny druhu flotila */ flotila?: string; velitel?: string; veteran?: boolean }
export function novaVyprava(v: Vyprava, o: { seed: number; obtiznost: Obtiznost; postup?: Postup; volby?: VolbyVypravy }): StavVypravy {
  const ma = new Set(o.postup?.odemceno ?? []), w = o.volby ?? {}
  const navrh = w.flotila && ma.has(w.flotila) ? upravFlotilu(v.flotila, w.flotila) : v.flotila, novy = w.velitel && ma.has(w.velitel) ? w.velitel : null
  const kam = novy ? navrh.findIndex((n, i) => i > 0 && n.trida === VELITELE_NAVIC[novy]) : -1
  const flotila = navrh.map((n, i): SvazTazeni => ({ id: n.id, jmeno: n.jmeno, trida: n.trida, lodi: n.lodi, maxLodi: n.lodi, velitel: i === kam ? novy : n.velitel ?? null, zkusenost: n.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
  const typy = nabidni(o.seed, 1, [], 2)
  let lode = zalozLode(flotila, o.seed)
  if (w.veteran && ma.has('veteran') && o.postup?.veteran) lode = pridejVeterana(lode, o.postup.veteran) ?? lode
  return {
    verze: 1, seed: o.seed, obtiznost: o.obtiznost, vyprava: v.id, faze: 'cesta', system: 1, typ: typy[0], nabidka: typy.map(cesta), stavSystemu: null,
    palivo: v.palivo, naboje: v.naboje, ocel: v.ocel ?? 0, moralka: v.moralka ?? STRED_MORALKY, zdrzeni: 0, mapa: [], flotila,
    priznaky: { ...v.priznaky, ...Object.fromEntries([...ma].map((id) => [`odemceno_${id}`, true])) }, videne: {},
    zacatek: hodnota(flotila), zniceno: 0, stretu: 0, useky: [], lode, porazeno: 0, pruletu: 0, vysledek: null,
  }
}

/* ---- Jmenovité lodě ---- */
const kdeJe = (s: StavVypravy) => ({ misto: s.stavSystemu?.jmeno ?? 'mezi systémy', seed: smichej(s.seed, s.stretu * 53 + s.system) })
/** Rysy lodí platí v bitvách: mapa si je nese s sebou, střet je předá jádru. */
function rysyNaMapu(s: StavVypravy): StavVypravy {
  if (!s.stavSystemu) return s
  const m = s.stavSystemu as StavPlavby, rysy = Object.fromEntries([...new Set((s.lode ?? []).map((l) => l.svaz))].map((id) => [id, rysySvazu(s.lode!, id)]).filter(([, x]) => x.length))
  return { ...s, stavSystemu: { ...m, vnitrek: { ...m.vnitrek, rysy } } as StavSystemu }
}
/** Srovná jména s tím, co flotila opravdu má. `odesle` = chybějící svaz odletěl, ne zahynul. */
function srovnat(s: StavVypravy, svazy: SvazTazeni[], odesle: boolean): StavVypravy {
  if (!s.lode) return s
  const lode = srovnejLode(s.lode, svazy, kdeJe(s), odesle).lode, znama = new Set(lode.map((l) => l.svaz))
  return rysyNaMapu({ ...s, lode: doplnLode(lode, svazy.filter((x) => !znama.has(x.id)), s.seed) })
}

/** Jak silný je soupeř v prvním, druhém a třetím systému: flotila cestou slábne a hráč se učí. */
export const TLAK = [0.58, 0.75, 1]
const doBitvy = (moralka: number) => Math.round(Math.max(-12, Math.min(8, (moralka - STRED_MORALKY) / 4)))

/** Vletí do vybraného systému a založí jeho mapu. */
export function zvolCestu(s: StavVypravy, id: string): StavVypravy {
  const c = s.nabidka.find((x) => x.id === id)
  if (s.faze !== 'cesta' || !c || !s.flotila.length) return s
  const dal = s.system >= SYSTEMU ? ['domu', 'domu'] : nabidni(s.seed, s.system + 1, [...s.useky.map((u) => u.typ), c.typ], 2)
  const m = sMoralkou(RIZENI.novy({ seed: smichej(s.seed, s.system * 97), obtiznost: s.obtiznost, sablona: `gen:${c.typ}:${dal.join(',')}:${+(TLAK[Math.min(SYSTEMU, s.system) - 1] * (VYPRAVY.find((x) => x.id === s.vyprava)?.tlak ?? 1)).toFixed(3)}`, flotila: s.flotila, palivo: s.palivo, naboje: s.naboje }), doBitvy(s.moralka))
  m.lhuta = Math.max(8, m.lhuta - Math.round(s.zdrzeni))
  // co hráč ví předem z událostí
  if (s.mapa.includes('miny')) for (const x of m.miny) x.odhalene = true
  if (s.mapa.includes('hlidky')) for (const u of m.uskupeni) if (u.strana === 'souper' && !m.kontakty.hrac.some((k) => k.id === u.id)) {
    const n = u.svazy.reduce((a, x) => a + x.lodi, 0)
    m.kontakty.hrac.push({ id: u.id, videno: u.poloha, rychlost: u.rychlost, stari: 1.5, lodi: [Math.round(n * 0.7), Math.round(n * 1.3)], nejistota: 2.5, ztraceny: true })
  }
  return rysyNaMapu({ ...s, faze: 'system', typ: c.typ, nabidka: [], stavSystemu: m, vletelo: pocet(s.flotila), pridalo: 0, zdrzeni: 0, mapa: [], ...(s.lode ? { lode: doplnLode(srovnejLode(s.lode, s.flotila, kdeJe(s)).lode, s.flotila, smichej(s.seed, s.system)) } : {}) })
}

const vsechnyLode = (m: StavPlavby) => [...(m.vnitrek.prosle ?? []), ...m.uskupeni.filter((u) => u.strana === 'hrac')]
const pocet = (f: { lodi: number }[]) => f.reduce((a, x) => a + x.lodi, 0)
/** Uprostřed systému: jak na tom výprava právě je. Zásoby podle uskupení s vlajkovou lodí. */
export function stavCesty(s: StavVypravy): StavVypravy {
  const m = s.stavSystemu as StavPlavby | null
  if (s.faze !== 'system' || !m) return s
  const u = vsechnyLode(m), v = u.find((x) => x.svazy.some((y) => y.vlajkova)) ?? u[0]
  return v ? { ...s, palivo: Math.round(v.palivo), naboje: Math.round(v.naboje), flotila: u.flatMap((x) => x.svazy) } : s
}
/**
 * Událost uprostřed systému: `zmen` dostane skutečný stav (stavCesty) a co změní, propíše se na mapu do uskupení `kdo`.
 * Mezi systémy stačí volat uplatni() přímo.
 */
export function zmenVSystemu(s: StavVypravy, kdo: string, zmen: (s: StavVypravy) => StavVypravy): StavVypravy {
  const pred = stavCesty(s), po = zmen(pred)
  if (s.faze !== 'system' || !s.stavSystemu || po === pred) return s
  const m = kopie(s.stavSystemu), cil = m.uskupeni.find((u) => u.id === kdo && u.strana === 'hrac') ?? m.uskupeni.find((u) => u.strana === 'hrac')
  if (!cil) return po
  const mez = (x: number) => Math.max(0, Math.min(100, x))
  cil.palivo = mez(cil.palivo + po.palivo - pred.palivo); cil.naboje = mez(cil.naboje + po.naboje - pred.naboje)
  m.lhuta = Math.max(m.hodina + 1, m.lhuta - Math.round(po.zdrzeni - pred.zdrzeni))
  const nove = new Map(po.flotila.map((x) => [x.id, x]))
  for (const u of m.uskupeni) if (u.strana === 'hrac') u.svazy = u.svazy.flatMap((x) => { const n = nove.get(x.id); nove.delete(x.id); return n && n.lodi > 0 ? [{ ...n }] : [] })
  for (const u of m.vnitrek.prosle ?? []) for (const x of u.svazy) nove.delete(x.id)
  cil.svazy.push(...[...nove.values()].filter((x) => x.lodi > 0))
  m.uskupeni = m.uskupeni.filter((u) => u.strana !== 'hrac' || u.svazy.length > 0)
  m.vnitrek.moralka = doBitvy(po.moralka)
  // posily z události nesmějí zakrýt lodě, které padly
  const bylo = new Map(pred.flotila.map((x) => [x.id, x.lodi])), posily = po.flotila.reduce((a, x) => a + Math.max(0, x.lodi - (bylo.get(x.id) ?? 0)), 0)
  return srovnat({ ...po, zdrzeni: s.zdrzeni, stavSystemu: m, vletelo: s.vletelo ?? pocet(s.flotila), pridalo: (s.pridalo ?? 0) + posily }, vsechnyLode(m).flatMap((u) => u.svazy), true)
}
export const KORIST = { palivo: 15, naboje: 25, /** díl hodnoty zničených lodí */ ocel: 0.3, hodin: 2, moralka: 4, /** za lovce, který šel přímo po nás */ hodinLovec: 3 }
/** Co přinese střet, po kterém se soupeřovo uskupení rozpadlo; podruhé za totéž uskupení už nic. */
function korist(pred: StavPlavby, po: StavPlavby, st: Stret, vzdaliSe: boolean): Korist | null {
  const a = pred.uskupeni.find((u) => u.id === st.souper), b = po.uskupeni.find((u) => u.id === st.souper), plna = pred.vnitrek.zaklad[st.souper] ?? 0
  if (!a || !plna) return null
  // zbytek už jednou rozbitého uskupení, který složí zbraně, odevzdá aspoň to, co veze
  const zbytek = sila(a.svazy) < plna * ROZBITE
  if (zbytek ? !(vzdaliSe && !b) : b && sila(b.svazy) >= plna * ROZBITE) return null
  const zbylo = new Map((b?.svazy ?? []).map((x) => [x.id, x.lodi])), ocel = a.svazy.reduce((n, x) => n + (x.lodi - (zbylo.get(x.id) ?? 0)) * CENA_LODI[x.trida], 0) * KORIST.ocel
  const lovec = pred.vnitrek.mysl.poslani[st.souper]?.povaha === 'ragna' || pred.vnitrek.mysl.poslani[st.souper]?.ukol === 'lovi'
  if (zbytek) return { kdo: a.jmeno, palivo: Math.round(KORIST.palivo / 2), naboje: Math.round(KORIST.naboje / 3), ocel: Math.round(ocel), hodin: 0 }
  return { kdo: a.jmeno, palivo: KORIST.palivo, naboje: KORIST.naboje, ocel: Math.round(ocel), hodin: lovec ? KORIST.hodinLovec : KORIST.hodin }
}
/**
 * Po vysledekStretu(): uloží nový stav mapy, připočte zničené lodě a kořist a zapíše bitvu do pamětí lodí.
 * Bez záznamů kol (starší volání) se lodě jen srovnají podle počtů.
 */
export function poStretu(s: StavVypravy, po: StavSystemu, zniceno: number, o: { zaznamy?: ZaznamKola[]; stret?: Stret; /** soupeř se vzdal nebo prchl, nestřílelo se */ bezBoje?: boolean } = {}): StavVypravy {
  const pred = s.stavSystemu as StavPlavby | null, m = kopie(po), st = o.stret, zisk = pred && st && !m.konec ? korist(pred, m, st, !!o.bezBoje) : null
  if (zisk) {
    const u = m.uskupeni.find((x) => x.id === st!.hrac)
    if (u) { u.palivo = Math.min(u.maxPalivo, u.palivo + zisk.palivo); u.naboje = Math.min(u.maxNaboje, u.naboje + zisk.naboje) }
    m.vnitrek.ocel += zisk.ocel
    if (!m.vnitrek.hlavniSily) m.lhuta += zisk.hodin
  }
  if (zisk?.hodin) m.vnitrek.moralka = doBitvy(Math.min(100, s.moralka + KORIST.moralka))
  let n: StavVypravy = { ...s, stavSystemu: m, moralka: Math.min(100, s.moralka + (zisk?.hodin ? KORIST.moralka : 0)), zniceno: s.zniceno + zniceno, stretu: s.stretu + Number(!o.bezBoje), porazeno: (s.porazeno ?? 0) + Number(!!zisk?.hodin), pruletu: (s.pruletu ?? 0) + Number(!o.bezBoje && st?.druh === 'prulet') }
  const zpravy: ZpravaLodi[] = [], zachranitelne: string[] = []
  if (s.lode && !o.bezBoje) {
    const kde = kdeJe(s), b = o.zaznamy?.length ? poBitve(s.lode, o.zaznamy, kde) : { lode: s.lode, zpravy: [] }, svazy = vsechnyLode(m).flatMap((u) => u.svazy), c = srovnejLode(b.lode, svazy, kde, false)
    zpravy.push(...b.zpravy, ...c.zpravy)
    // z každého svazu, na který čekají čluny, jde zachránit nejzasloužilejší z těch, co dnes padly
    const cluny = m.vnitrek.cluny?.find((x) => x.uskupeni === st?.hrac && x.do === m.hodina)?.svazy ?? {}
    for (const id of Object.keys(cluny)) { const l = c.lode.filter((x) => x.svaz === id && zpravy.some((z) => z.typ === 'padla' && z.lod === x.id)).sort((x, y) => zasluhy(y) - zasluhy(x))[0]; if (l) zachranitelne.push(l.id) }
    n = rysyNaMapu({ ...n, lode: c.lode })
  }
  return { ...n, posledniStret: { zpravy, korist: zisk, zachranitelne } }
}
/** Po poberCluny(): lodě, na které se počkalo, se vrátí i se jménem. */
export function vratZeClunu(s: StavVypravy): StavVypravy {
  const ids = s.posledniStret?.zachranitelne ?? [], m = s.stavSystemu as StavPlavby | null
  if (!s.lode || !m) return s
  return srovnat({ ...s, lode: zachranLode(s.lode, ids), ...(s.posledniStret ? { posledniStret: { ...s.posledniStret, zachranitelne: [] } } : {}) }, vsechnyLode(m).flatMap((u) => u.svazy), true)
}

/** Zavolat, když stavSystemu.konec není null: posbírá, co prošlo, a připraví další úsek nebo konec. */
export function poSystemu(s: StavVypravy): StavVypravy {
  const m = s.stavSystemu as StavPlavby | null
  if (s.faze !== 'system' || !m?.konec) return s
  const prosli = m.vnitrek.prosle ?? [], proslo = prosli.flatMap((u) => u.svazy), vychod = vychody(m).find((t) => t.id === m.vnitrek.vychod)
  // bez vlajkové lodi se dál neletí: flotilu nemá kdo vést
  const doslo = m.konec.vysledek === 'prosli' && proslo.some((x) => x.vlajkova)
  // miny, boje i události dohromady; koho vylovily čluny, ten Majákem prošel. s.flotila nestačí, událost v ní nechá už jen živé.
  const vletelo = s.vletelo ?? pocet(s.flotila), ztraty = Math.max(0, vletelo + (s.pridalo ?? 0) - pocet(proslo)), trup = (z: SvazTazeni[]) => z.reduce((a, x) => a + x.lodi * TRIDY[x.trida].trup, 0), vse = trup(proslo) || 1
  const prumer = (co: 'palivo' | 'naboje') => prosli.reduce((a, u) => a + (u[co] * trup(u.svazy)) / vse, 0)
  const n: StavVypravy = {
    ...s, stavSystemu: null, flotila: proslo,
    useky: [...s.useky, { typ: s.typ, jmeno: m.jmeno, hodin: m.hodina, lhuta: m.lhuta, ztraty, vychod: doslo ? vychod?.id ?? null : null }],
    // mezi systémy se flotila přečerpá, ať další mapa nezačíná na suchu
    palivo: Math.round(Math.min(PALIVO.max, Math.max(prumer('palivo') + 25, 65))), naboje: Math.round(Math.min(NABOJE.max, Math.max(prumer('naboje') + 15, 40))),
    ocel: s.ocel + (doslo ? sebranaOcel(m) : 0), moralka: Math.max(0, Math.min(100, s.moralka + (ztraty > vletelo * 0.25 ? -8 : 4))),
  }
  // kdo Majákem neprošel, zůstal tam i se jménem
  if (s.lode) n.lode = srovnejLode(s.lode, proslo, kdeJe(s), false).lode
  if (!doslo) return { ...n, faze: 'konec', vysledek: m.konec.vysledek === 'odrizli' ? 'odrizli' : 'zniceni' }
  if (s.system >= SYSTEMU) return { ...n, faze: 'konec', vysledek: 'doma' }
  const dal = vychod?.vede && Object.hasOwn(TYPY, vychod.vede) ? (vychod.vede as TypSystemu) : nabidni(s.seed, s.system + 1, n.useky.map((u) => u.typ), 1)[0]
  return { ...n, faze: 'cesta', system: s.system + 1, typ: dal, nabidka: [cesta(dal)] }
}

/* ---- Dílna mezi systémy: ceny a meze jsou z tažení ---- */
const DILNA = vytvorTazeni({ nazev: '', prolog: [], postavy: {}, pocatecni: [], mise: [], konce: [] } satisfies Pribeh)
const jakoTazeni = (s: StavVypravy): StavTazeni => ({ verze: 1, seed: s.seed, obtiznost: s.obtiznost, osloveni: 'Admirále', dalsi: 0, flotila: s.flotila, padli: [], ocel: s.ocel, moralka: 0, priznaky: {}, historie: [], konec: null })
const zTazeni = (s: StavVypravy, t: StavTazeni | null): StavVypravy | null => t && { ...s, flotila: t.flotila, ocel: t.ocel, ...(s.lode ? { lode: doplnLode(s.lode, t.flotila.filter((x) => x.lodi > (s.flotila.find((y) => y.id === x.id)?.lodi ?? 0)), smichej(s.seed, s.system * 7 + 3)) } : {}) }
export const opravVypravu = (s: StavVypravy, svaz: string, lodi: number) => (s.faze === 'cesta' ? zTazeni(s, DILNA.oprav(jakoTazeni(s), svaz, lodi)) : null)
export const vylepsiVypravu = (s: StavVypravy, svaz: string, vylepseni: string) => (s.faze === 'cesta' ? zTazeni(s, DILNA.vylepsi(jakoTazeni(s), svaz, vylepseni)) : null)
export { CENA_LODI }

/* ---- Skóre ---- */
const OBTIZNOST: Record<Obtiznost, number> = { lehka: 0.7, stredni: 1, tezka: 1.4 }
export function skore(s: StavVypravy): { celkem: number; radky: RadekSkore[] } {
  const radky: RadekSkore[] = [], pridej = (text: string, body: number) => { if (Math.round(body)) radky.push({ text, body: Math.round(body) }) }
  const secti = () => radky.reduce((a, x) => a + x.body, 0), projeto = s.useky.filter((u) => u.vychod).length
  pridej('Projeté systémy', projeto * 150)
  if (s.vysledek === 'doma') {
    pridej('Lodě, které se vrátily', (hodnota(s.flotila) / Math.max(1, s.zacatek)) * 500)
    pridej('Lidé na transportech', pocet(s.flotila.filter((x) => x.trida === 'transporty')) * 12)
    pridej('Hodiny k dobru', s.useky.reduce((a, u) => a + Math.max(0, u.lhuta - u.hodin), 0) * 12)
    pridej('Ocel v nákladu', s.ocel * 0.5)
  }
  pridej('Zničené lodě', Math.min(300, s.zniceno))
  pridej('Rozbitá uskupení', (s.porazeno ?? 0) * 40)
  if (s.vysledek === 'doma' && s.stretu === 0) pridej('Ani jeden výstřel', 200)
  const k = OBTIZNOST[s.obtiznost]
  if (k !== 1) pridej(k < 1 ? 'Lehká obtížnost' : 'Těžká obtížnost', secti() * (k - 1))
  return { celkem: Math.max(0, secti()), radky }
}

/** Uložený stav zpátky do hry; null = nedá se použít. */
export function zkontrolujVypravu(x: unknown): StavVypravy | null {
  const s = x as StavVypravy | null
  if (typeof s !== 'object' || !s || s.verze !== 1 || !['cesta', 'system', 'konec'].includes(s.faze) || !Array.isArray(s.flotila) || !Array.isArray(s.nabidka) || !Array.isArray(s.useky) || !Number.isFinite(s.seed)) return null
  if (s.flotila.some((f) => !f?.id || !Object.hasOwn(TRIDY, f.trida) || !(f.lodi > 0)) || s.nabidka.some((c) => !Object.hasOwn(TYPY, c?.typ))) return null
  if (s.faze === 'system' && !((s.stavSystemu as StavPlavby | null)?.vnitrek && Array.isArray(s.stavSystemu!.uskupeni))) return null
  if (s.faze === 'cesta' && !s.nabidka.length) return null
  const lode = zkontrolujLode(s.lode)
  return lode ? { ...s, lode } : rysyNaMapu({ ...s, lode: zalozLode(stavCesty(s).flotila, s.seed) })
}
