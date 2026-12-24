/**
 * Tažení mezi misemi: kde flotila stojí, kudy poletí a kde má sklady
 * (docs/BITVA_3D.md). Všechno se platí z přídělu doku. Kdo se mapy ani
 * nedotkne, má dnešní ceny, dnešní sílu a dnešní začátek mise.
 *
 * Sklad má dvě polohy: v závěsu za flotilou (výchozí: nic nestojí, nic
 * nepřidá a nic mu nehrozí), nebo ve vyčištěné soustavě. Náhoda se počítá
 * z postupu, takže opakování dopadne stejně. Uložení: 'wob-tazeni' s verzí.
 */
import { CAMPAIGN_NODES, shipRewards, STRANA_UZLU } from '../../data/campaign'
import { applyTrasa, dojdeKeStretu, najdiTrasu, trasyMise, type Trasa } from '../../data/trasy'
import type { Scenario, SimState } from '../../sim/types'
import { cisloMise, podil } from '../mapa/model'
import {
  dokZeStavu, nactiDok, POSILA, ulozDok, zbyva, type Dok, type MimoDok,
} from './dok'

const KLIC = 'wob-tazeni'

export const KAPACITA = 4
/** přesun skladu do soustavy (dny) */
export const PRESUN_DNY = 1
/** do kolika skoků sklad šetří díly a od kolika je naopak prodražuje */
export const BLIZKO = 1
export const DALEKO = 4
/** šance na přepad nehlídaného předsunutého skladu po každé vyhrané misi */
export const PREPAD = 0.35

export interface Sklad {
  /** soustava (id mise); null = v závěsu za flotilou */
  kde: string | null
  dily: number
  /** jméno lodi, která sklad hlídá a do mise neletí */
  straz: string | null
}

export interface Tazeni {
  v: 1
  sklady: [Sklad, Sklad]
  /** jak sklady vypadaly na začátku tohoto doku: z rozdílu se počítá cena */
  vychozi: [Sklad, Sklad]
  trasa: { mise: string; id: string } | null
  /** s čím flotila naposled opravdu vyplula */
  vyplulo: { mise: string; id: string } | null
  /**
   * Soustavy, jejichž sklad při vyplutí opravdu někdo hlídal. O přepadu rozhoduje
   * tohle, ne pozdější přehození: rozehraná mise se načítá i se svými loděmi.
   */
  hlidane?: { mise: string; kde: string[] }
  /** přepadené sklady po poslední misi */
  prepady: { kde: string; dily: number }[]
}

const zaves = (): Sklad => ({ kde: null, dily: 0, straz: null })
export const prazdne = (): Tazeni => ({
  v: 1, sklady: [zaves(), zaves()], vychozi: [zaves(), zaves()], trasa: null, vyplulo: null, prepady: [],
})

// ---------- uložení ----------

const UZLY = new Map(CAMPAIGN_NODES.map(n => [n.id, n]))

function ctiSklad(x: unknown): Sklad {
  const s = x as Partial<Sklad> | null
  if (!s || typeof s !== 'object' || typeof s.kde !== 'string' || !UZLY.has(s.kde)) return zaves()
  const dily = Number.isInteger(s.dily) ? Math.min(KAPACITA, Math.max(0, s.dily!)) : 0
  return { kde: s.kde, dily, straz: typeof s.straz === 'string' ? s.straz : null }
}
const ctiDvojici = (x: unknown): [Sklad, Sklad] => {
  const p = Array.isArray(x) ? x : []
  return [ctiSklad(p[0]), ctiSklad(p[1])]
}
const ctiVolbu = (x: unknown): Tazeni['trasa'] => {
  const s = x as { mise?: unknown; id?: unknown } | null
  return s && typeof s.mise === 'string' && trasyMise(s.mise).some(t => t.id === s.id)
    ? { mise: s.mise, id: s.id as string } : null
}

const ctiHlidane = (x: unknown): Pick<Tazeni, 'hlidane'> => {
  const h = x as Tazeni['hlidane'] | null
  return h && typeof h.mise === 'string' && Array.isArray(h.kde)
    ? { hlidane: { mise: h.mise, kde: h.kde.filter(k => UZLY.has(k)) } } : {}
}

/** poškozený nebo cizí záznam = tažení, na které nikdo nesáhl */
export function parseTazeni(raw: string | null): Tazeni {
  if (!raw) return prazdne()
  try {
    const p = JSON.parse(raw) as Partial<Tazeni> | null
    if (!p || p.v !== 1) return prazdne()
    return {
      v: 1, sklady: ctiDvojici(p.sklady), vychozi: ctiDvojici(p.vychozi),
      trasa: ctiVolbu(p.trasa), vyplulo: ctiVolbu(p.vyplulo), ...ctiHlidane(p.hlidane),
      prepady: Array.isArray(p.prepady) ? p.prepady.filter(x => !!x && UZLY.has(x.kde) && Number.isInteger(x.dily)) : [],
    }
  } catch { return prazdne() }
}
export function nactiTazeni(): Tazeni {
  try { return parseTazeni(localStorage.getItem(KLIC)) } catch { return prazdne() }
}
export function ulozTazeni(t: Tazeni): void {
  try { localStorage.setItem(KLIC, JSON.stringify(t)) } catch { /* noop */ }
}
export function zrusTazeni(): void {
  try { localStorage.removeItem(KLIC) } catch { /* noop */ }
}

// ---------- mapa ----------

/** kde flotila stojí: poslední vyhraná soustava (starší postup bez doku: nejdál splněná) */
export function polohaFlotily(cleared: readonly string[], dok: Dok | null): string {
  if (dok && UZLY.has(dok.po)) return dok.po
  const hlavni = cleared.filter(id => UZLY.has(id) && cisloMise(id) !== null)
  return hlavni.sort((a, b) => cisloMise(b)! - cisloMise(a)!)[0] ?? CAMPAIGN_NODES[0].id
}

/** počet skoků mezi soustavami po trasách mapy */
export function skoky(a: string, b: string): number {
  const cesta = (id: string): string[] => {
    const c: string[] = []
    for (let n = UZLY.get(id); n && !c.includes(n.id); n = n.requires ? UZLY.get(n.requires) : undefined) c.push(n.id)
    return c
  }
  const ca = cesta(a), cb = cesta(b)
  const spolecny = ca.findIndex(x => cb.includes(x))
  return spolecny < 0 ? ca.length + cb.length : spolecny + cb.indexOf(ca[spolecny])
}

/** soustava mimo území Avalonu a Kaledonu; dobyté soustavy druhé války už jsou naše */
export function jePredsunuta(id: string): boolean {
  const strana = STRANA_UZLU[id] ?? 'pomezi'
  return strana === 'pomezi' || (strana === 'dorada' && (cisloMise(id) ?? 0) < 17)
}

// ---------- rozpočet ----------

/** nejbližší sklad rozhoduje; sklad v závěsu drží dnešní ceny */
export function cenik(t: Tazeni, kde: string): { cenik: MimoDok['cenik']; sklad: Sklad | null; skoku: number } {
  const venku = t.sklady.filter(s => s.kde !== null)
    .map(s => ({ sklad: s, skoku: skoky(s.kde!, kde) })).sort((a, b) => a.skoku - b.skoku)
  const n = venku[0]
  if (!n) return { cenik: 0, sklad: null, skoku: 0 }
  if (n.skoku <= BLIZKO) return { cenik: -1, ...n }
  return { cenik: n.skoku >= DALEKO && venku.length === t.sklady.length ? 1 : 0, ...n }
}

const soucet = (s: readonly Sklad[]): number => s.reduce((a, x) => a + x.dily, 0)

/** co z přídělu doku ubrala mapa: trasa, přesuny a díly uložené ve skladech */
export function mimoDok(t: Tazeni, kde: string): MimoDok {
  const tr = t.trasa ? najdiTrasu(t.trasa.mise, t.trasa.id) : null
  const presunu = t.sklady.filter((s, i) => s.kde !== null && s.kde !== t.vychozi[i].kde).length
  return {
    dny: (tr?.dny ?? 0) + presunu * PRESUN_DNY,
    dily: (tr?.dily ?? 0) + soucet(t.sklady) - soucet(t.vychozi),
    cenik: cenik(t, kde).cenik,
  }
}

/** zbytek přídělu po doku i mapě; bez doku není z čeho platit */
export function zbytek(dok: Dok | null, t: Tazeni): { dny: number; dily: number } {
  return dok ? zbyva(dok, mimoDok(t, dok.po)) : (({ dny, dily }) => ({ dny: -dny, dily: -dily }))(mimoDok(t, ''))
}
const zaplati = (dok: Dok | null, t: Tazeni): boolean => {
  const z = zbytek(dok, t)
  return z.dny >= 0 && z.dily >= 0
}
/** změna platí, jen když na ni příděl stačí; jinak null */
const kdyzStaci = (dok: Dok | null, t: Tazeni): Tazeni | null => (zaplati(dok, t) ? t : null)

// ---------- volby hráče ----------

export function zvolTrasu(t: Tazeni, dok: Dok | null, mise: string, id: string): Tazeni | null {
  const tr = trasyMise(mise).find(x => x.id === id)
  if (!tr) return null
  return kdyzStaci(dok, { ...t, trasa: tr.zmena ? { mise, id } : null })
}
/** zvolená trasa mise (výchozí, když hráč nevybral) */
export const trasaMise = (t: Tazeni, mise: string): Trasa | null =>
  najdiTrasu(mise, t.trasa?.mise === mise ? t.trasa.id : null)

const zmenSklad = (t: Tazeni, i: number, z: Partial<Sklad>): Tazeni =>
  ({ ...t, sklady: t.sklady.map((s, n) => (n === i ? { ...s, ...z } : s)) as [Sklad, Sklad] })

/** přesune sklad do vyčištěné soustavy, nebo (null) zpět do závěsu, kde se díly vrátí do doku */
export function presunSklad(t: Tazeni, dok: Dok | null, i: number, kam: string | null, cleared: readonly string[]): Tazeni | null {
  if (kam !== null && (!cleared.includes(kam) || t.sklady.some((s, n) => n !== i && s.kde === kam))) return null
  if (kam !== null && !dok) return null
  return kdyzStaci(dok, zmenSklad(t, i, kam === null ? zaves() : { kde: kam }))
}

/** uloží (+1) nebo vyzvedne (−1) díl */
export function prevedDil(t: Tazeni, dok: Dok | null, i: number, o: 1 | -1): Tazeni | null {
  const s = t.sklady[i]
  if (!dok || s.kde === null || s.dily + o < 0 || s.dily + o > KAPACITA) return null
  return kdyzStaci(dok, zmenSklad(t, i, { dily: s.dily + o }))
}

/** lodě, které jdou poslat na stráž: kořist z bočních operací a posila povolaná z doku */
export function eskorty(cleared: readonly string[], dok: Dok | null): string[] {
  return [...shipRewards(cleared).map(s => s.name), ...(dok?.vybrano.includes('posila') ? [POSILA.name] : [])]
}
export function postavStraz(t: Tazeni, i: number, lod: string | null, k: readonly string[]): Tazeni | null {
  if (t.sklady[i].kde === null || (lod !== null && !k.includes(lod))) return null
  // jedna loď hlídá jen jeden sklad
  return zmenSklad({ ...t, sklady: t.sklady.map(s => (lod && s.straz === lod ? { ...s, straz: null } : s)) as [Sklad, Sklad] }, i, { straz: lod })
}
/** stráže, které opravdu slouží (loď mezitím mohla z přídělu zmizet) */
export const straze = (t: Tazeni, k: readonly string[]): string[] =>
  t.sklady.flatMap(s => (s.kde !== null && s.straz && k.includes(s.straz) ? [s.straz] : []))

/** může o díly přijít? */
export const jeOhrozeny = (s: Sklad, k: readonly string[]): boolean =>
  s.kde !== null && jePredsunuta(s.kde) && !(s.straz !== null && k.includes(s.straz))

// ---------- start a konec mise ----------

/** posila, která hlídá sklad, do mise neletí (a neposouvá tím ani práh ztrát) */
export function dokProMisi(dok: Dok | null, t: Tazeni): Dok | null {
  return dok && straze(t, [POSILA.name]).length && dok.vybrano.includes('posila')
    ? { ...dok, vybrano: dok.vybrano.filter(v => v !== 'posila') } : dok
}

/** flotila vyplouvá: strážní lodě zůstanou u skladů a zbytek přiletí po zvolené trase */
export function vyprav(sc: Scenario, t: Tazeni, cleared: readonly string[], dok: Dok | null): Scenario {
  const pryc = straze(t, eskorty(cleared, dok))
  const bez = pryc.length && sc.ships.some(s => (s.id ?? 0) < 0 && pryc.includes(s.name))
    ? { ...sc, ships: sc.ships.filter(s => !((s.id ?? 0) < 0 && pryc.includes(s.name))) } : sc
  const tr = trasaMise(t, sc.id)
  return applyTrasa(bez, tr, dojdeKeStretu(sc.id, tr, cleared.length))
}

/**
 * Po vyhrané misi: kořist ze střetu cestou, přepady nehlídaných skladů a čistý
 * list pro nový dok. `cleared` je stav PŘED zápisem této výhry.
 */
export function poVyhre(t: Tazeni, mise: string, cleared: readonly string[], dok: Dok | null): { t: Tazeni; dily: number } {
  const tr = t.vyplulo?.mise === mise ? najdiTrasu(mise, t.vyplulo.id) : null
  const dily = dojdeKeStretu(mise, tr, cleared.length) ? tr!.zmena!.stret!.dily : 0
  const k = eskorty(cleared, dok)
  const vHrozbe = (s: Sklad): boolean => (t.hlidane?.mise === mise
    ? s.kde !== null && jePredsunuta(s.kde) && !t.hlidane.kde.includes(s.kde) : jeOhrozeny(s, k))
  const prepady: Tazeni['prepady'] = []
  const sklady = t.sklady.map(s => {
    // povolaná posila odplouvá s koncem mise, stráž z ní dál nebude
    const dal = { ...s, straz: s.straz && s.straz !== POSILA.name ? s.straz : null }
    if (!vHrozbe(s) || s.dily === 0 || podil(`prepad|${mise}|${s.kde}|${cleared.length}`) >= PREPAD) return dal
    const ztrata = Math.ceil(s.dily / 2)
    prepady.push({ kde: s.kde!, dily: ztrata })
    return { ...dal, dily: s.dily - ztrata }
  }) as [Sklad, Sklad]
  return { t: { v: 1, sklady, vychozi: structuredClone(sklady), trasa: null, vyplulo: null, prepady }, dily }
}

/** zapíše nový dok i tažení po vyhrané misi */
export function uzavriMisi(state: SimState, mise: string, cleared: readonly string[]): void {
  const { t, dily } = poVyhre(nactiTazeni(), mise, cleared, nactiDok())
  const dok = dokZeStavu(state, mise)
  ulozDok({ ...dok, dily: dok.dily + dily })
  ulozTazeni(t)
}

/** zapíše, s jakou trasou se vyplouvá (po výhře podle ní přijde kořist), a vrátí stav tažení */
export function vypluj(mise: string, cleared: readonly string[] = [], dok: Dok | null = null): Tazeni {
  const t = nactiTazeni()
  const tr = trasaMise(t, mise)
  const { hlidane: _, ...bez } = t
  const venku = t.sklady.filter(s => s.kde !== null)
  const k = eskorty(cleared, dok)
  const nove: Tazeni = {
    ...bez, vyplulo: tr?.zmena ? { mise, id: tr.id } : null,
    ...(venku.length ? { hlidane: { mise, kde: venku.filter(s => s.straz && k.includes(s.straz)).map(s => s.kde!) } } : {}),
  }
  // hráč, který na mapu nesáhl, nemá v úložišti nic navíc
  if (nove.vyplulo || t.vyplulo || nove.hlidane || t.hlidane) ulozTazeni(nove)
  return nove
}
