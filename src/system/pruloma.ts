/**
 * Průlom: tři systémy za sebou, domů s tím, co zbylo. Kostra výpravy: cesta, zásoby, skóre, uložitelný stav.
 * Události a výpravy samotné jsou v udalosti.ts a vypravy.ts; tady se jen spojují s mapou.
 *
 * Průběh: novaVyprava → faze 'cesta' (nabídka prvního systému) → zvolCestu → faze 'system' (stavSystemu, hraje se přes RizeniSystemu)
 *   → poSystemu → faze 'cesta' (další systém si hráč vybral Majákem, kterým proletěl; tady opraví, vylepší, přijde událost) → … → 'konec'.
 * Všechno jsou čisté funkce nad JSON stavem.
 */
import { TRIDY } from '../jadro/data'
import { nahoda, smichej } from '../jadro/nahoda'
import type { Obtiznost } from '../jadro/typy'
import { CENA_LODI, hodnota, vytvorTazeni } from '../tazeni'
import type { Pribeh, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { NABOJE, PALIVO } from './cisla'
import { sebranaOcel, sMoralkou, vychody, vytvorSystem } from './index'
import { TYPY, type TypSystemu } from './sablony'
import type { StavSystemu } from './typy'
import type { StavCesty } from './udalosti'
import { kopie, type StavPlavby } from './vnitrek'
import type { Vyprava } from './vypravy'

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
  vysledek: null | 'doma' | 'zniceni' | 'odrizli'
}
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

export function novaVyprava(v: Vyprava, o: { seed: number; obtiznost: Obtiznost }): StavVypravy {
  const flotila = v.flotila.map((n, i): SvazTazeni => ({ id: n.id, jmeno: n.jmeno, trida: n.trida, lodi: n.lodi, maxLodi: n.lodi, velitel: n.velitel ?? null, zkusenost: n.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
  const typy = nabidni(o.seed, 1, [], 2)
  return {
    verze: 1, seed: o.seed, obtiznost: o.obtiznost, vyprava: v.id, faze: 'cesta', system: 1, typ: typy[0], nabidka: typy.map(cesta), stavSystemu: null,
    palivo: v.palivo, naboje: v.naboje, ocel: v.ocel ?? 0, moralka: v.moralka ?? STRED_MORALKY, zdrzeni: 0, mapa: [], flotila, priznaky: {}, videne: {},
    zacatek: hodnota(flotila), zniceno: 0, stretu: 0, useky: [], vysledek: null,
  }
}
/** Jak silný je soupeř v prvním, druhém a třetím systému: flotila cestou slábne a hráč se učí. */
export const TLAK = [0.45, 0.55, 0.65]
const doBitvy = (moralka: number) => Math.round(Math.max(-12, Math.min(8, (moralka - STRED_MORALKY) / 4)))

/** Vletí do vybraného systému a založí jeho mapu. */
export function zvolCestu(s: StavVypravy, id: string): StavVypravy {
  const c = s.nabidka.find((x) => x.id === id)
  if (s.faze !== 'cesta' || !c || !s.flotila.length) return s
  const dal = s.system >= SYSTEMU ? ['domu', 'domu'] : nabidni(s.seed, s.system + 1, [...s.useky.map((u) => u.typ), c.typ], 2)
  const m = sMoralkou(RIZENI.novy({ seed: smichej(s.seed, s.system * 97), obtiznost: s.obtiznost, sablona: `gen:${c.typ}:${dal.join(',')}:${TLAK[Math.min(SYSTEMU, s.system) - 1]}`, flotila: s.flotila, palivo: s.palivo, naboje: s.naboje }), doBitvy(s.moralka))
  m.lhuta = Math.max(8, m.lhuta - Math.round(s.zdrzeni))
  // co hráč ví předem z událostí
  if (s.mapa.includes('miny')) for (const x of m.miny) x.odhalene = true
  if (s.mapa.includes('hlidky')) for (const u of m.uskupeni) if (u.strana === 'souper' && !m.kontakty.hrac.some((k) => k.id === u.id)) {
    const n = u.svazy.reduce((a, x) => a + x.lodi, 0)
    m.kontakty.hrac.push({ id: u.id, videno: u.poloha, rychlost: u.rychlost, stari: 1.5, lodi: [Math.round(n * 0.7), Math.round(n * 1.3)], nejistota: 2.5, ztraceny: true })
  }
  return { ...s, faze: 'system', typ: c.typ, nabidka: [], stavSystemu: m, zdrzeni: 0, mapa: [] }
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
  return { ...po, zdrzeni: s.zdrzeni, stavSystemu: m }
}
/** Po vysledekStretu(): uloží nový stav mapy a připočte, kolik lodí soupeře padlo. */
export const poStretu = (s: StavVypravy, po: StavSystemu, zniceno: number): StavVypravy => ({ ...s, stavSystemu: po, zniceno: s.zniceno + zniceno, stretu: s.stretu + 1 })

/** Zavolat, když stavSystemu.konec není null: posbírá, co prošlo, a připraví další úsek nebo konec. */
export function poSystemu(s: StavVypravy): StavVypravy {
  const m = s.stavSystemu as StavPlavby | null
  if (s.faze !== 'system' || !m?.konec) return s
  const prosli = m.vnitrek.prosle ?? [], proslo = prosli.flatMap((u) => u.svazy), vychod = vychody(m).find((t) => t.id === m.vnitrek.vychod)
  // bez vlajkové lodi se dál neletí: flotilu nemá kdo vést
  const doslo = m.konec.vysledek === 'prosli' && proslo.some((x) => x.vlajkova)
  const ztraty = Math.max(0, pocet(s.flotila) - pocet(proslo)), trup = (z: SvazTazeni[]) => z.reduce((a, x) => a + x.lodi * TRIDY[x.trida].trup, 0), vse = trup(proslo) || 1
  const prumer = (co: 'palivo' | 'naboje') => prosli.reduce((a, u) => a + (u[co] * trup(u.svazy)) / vse, 0)
  const n: StavVypravy = {
    ...s, stavSystemu: null, flotila: proslo,
    useky: [...s.useky, { typ: s.typ, jmeno: m.jmeno, hodin: m.hodina, lhuta: m.lhuta, ztraty, vychod: doslo ? vychod?.id ?? null : null }],
    // mezi systémy se flotila přečerpá, ať další mapa nezačíná na suchu
    palivo: Math.round(Math.min(PALIVO.max, Math.max(prumer('palivo') + 25, 65))), naboje: Math.round(Math.min(NABOJE.max, Math.max(prumer('naboje') + 15, 40))),
    ocel: s.ocel + (doslo ? sebranaOcel(m) : 0), moralka: Math.max(0, Math.min(100, s.moralka + (ztraty > pocet(s.flotila) * 0.25 ? -8 : 4))),
  }
  if (!doslo) return { ...n, faze: 'konec', vysledek: m.konec.vysledek === 'odrizli' ? 'odrizli' : 'zniceni' }
  if (s.system >= SYSTEMU) return { ...n, faze: 'konec', vysledek: 'doma' }
  const dal = vychod?.vede && Object.hasOwn(TYPY, vychod.vede) ? (vychod.vede as TypSystemu) : nabidni(s.seed, s.system + 1, n.useky.map((u) => u.typ), 1)[0]
  return { ...n, faze: 'cesta', system: s.system + 1, typ: dal, nabidka: [cesta(dal)] }
}

/* ---- Dílna mezi systémy: ceny a meze jsou z tažení ---- */
const DILNA = vytvorTazeni({ nazev: '', prolog: [], postavy: {}, pocatecni: [], mise: [], konce: [] } satisfies Pribeh)
const jakoTazeni = (s: StavVypravy): StavTazeni => ({ verze: 1, seed: s.seed, obtiznost: s.obtiznost, osloveni: 'Admirále', dalsi: 0, flotila: s.flotila, padli: [], ocel: s.ocel, moralka: 0, priznaky: {}, historie: [], konec: null })
const zTazeni = (s: StavVypravy, t: StavTazeni | null): StavVypravy | null => t && { ...s, flotila: t.flotila, ocel: t.ocel }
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
  return s.faze === 'cesta' && !s.nabidka.length ? null : s
}
