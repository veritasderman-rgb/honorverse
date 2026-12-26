/**
 * Soupeř na mapě systému. Rozhoduje VÝHRADNĚ z toho, co jeho strana vidí: první krok je `pohled()`, který ze stavu vybere
 * vlastní uskupení, kontakty a mapu; nic dalšího se dál nedostane. Domněnky si nese v `Mysl.pamet` (čistý JSON).
 * Jak uvažuje: 1) z každého nového světla přepočítá, kam kontakt nejspíš míří, 2) rozdělí úkoly (jeden tlačí, druhý zavírá, třetí obchází),
 * 3) každé uskupení letí tam, kde kontakt podle odhadu bude. Kdo ho jednou napálí, podruhé stejným trikem nepochodí.
 */
import { smichej } from '../jadro/nahoda'
import type { Obtiznost, Strana, Vec3 } from '../jadro/typy'
import { MEZ, MINY, NABOJE, PALIVO, SOUPER } from './cisla'
import { sila } from './flotily'
import { jeUTelesa, uTelesa, zrychleni } from './pohyb'
import type { Kontakt, PoleMinSystemu, RozkazPlavby, StavSystemu, Teleso, Uskupeni } from './typy'
import { delka, krat, minus, odUsecky, plus, skal, smer, vzdal } from './vektor'
import type { Mysl, Poslani } from './vnitrek'
import { komentarStabu } from './vypravy'

// ---------------------------------------------------------------- povahy
export type PovahaPlavby = 'krahe' | 'ragna' | 'rada' | 'rook'
interface Letora {
  /** do boje jde, když má aspoň tolik lodí na jednu cizí */ odvaha: number
  /** pod kolika palivy letí doplnit */ nadrz: number
  /** pod jakým dílem původní síly se stahuje */ ustup: number
  /** chuť zavřít Maják proti chuti honit */ zavira: number; honi: number
  /** jak rychle letí za kořistí */ tempo: number
  /** jak moc bere světlo doslova, místo aby čekal úskok */ veri: number
}
/** Krahe počká, šetří lidi a zavírá cesty. Ragna žene i bez paliva a do boje jde proti jakékoli přesile, dokud není rozbitá. Rada hlídkuje podle předpisu. Rook číhá na oslabené. */
export const LETORY: Record<PovahaPlavby, Letora> = {
  krahe: { odvaha: 0.7, nadrz: 26, ustup: 0.45, zavira: 1.5, honi: 0.7, tempo: 4.5, veri: 0.2 },
  ragna: { odvaha: 0, nadrz: 14, ustup: 0.4, zavira: 0.35, honi: 1.8, tempo: 7, veri: 0.9 },
  rada: { odvaha: 0.55, nadrz: 30, ustup: 0.35, zavira: 1, honi: 0.5, tempo: 4, veri: 0.5 },
  rook: { odvaha: 1.05, nadrz: 22, ustup: 0.6, zavira: 0.6, honi: 0.8, tempo: 5, veri: 0.3 },
}
/** Obtížnost: kolik hodin dopředu počítá setkání a jak uskupení spolupracují. Pravidla ani znalosti nemění. */
export interface Umeni { hodin: number; /** 0 každý sám, 1 dělí si práci, 2 navíc léčky, návnady a čekání na posilu */ spoluprace: 0 | 1 | 2 }
export const UMENI: Record<Obtiznost, Umeni> = {
  lehka: { hodin: 2 + 6 * SOUPER.lehka.predvida, spoluprace: 0 }, stredni: { hodin: 2 + 6 * SOUPER.stredni.predvida, spoluprace: 1 }, tezka: { hodin: 2 + 6 * SOUPER.tezka.predvida, spoluprace: 2 },
}
const POVAHY: PovahaPlavby[] = ['krahe', 'rada', 'ragna', 'rook']

// ---------------------------------------------------------------- paměť
export type Role = 'tlaci' | 'zavira' | 'obchazi' | 'zaloha' | 'navnada' | 'hlidkuje' | 'doplnuje' | 'ustup' | 'stinuje'
/** Co si strana pamatuje o jednom cizím uskupení. */
export interface Sledovani {
  /** poslední světlo: hodina, kdy odešlo, poloha, rychlost */ t: number; p: Vec3; v: Vec3
  /** logaritmus věrohodnosti každého cíle */ cile: Record<string, number>
  /** cíl, kterému jsme uvěřili */ veril: string | null
  /** nejvíc a naposled odhadnuté lodě */ nejvic: number; lodi: number | null
  mizi: null | 'zakryt' | 'ticho'
  /** kolik paliva jsme ho viděli spálit */ spalil: number
  /** kde jsme ho viděli poprvé */ odkud: Vec3
}
export interface Ukol { role: Role; cil: string | null; misto: string | null; /** kam letí; drží se, aby nepálil palivo za drobnosti */ kam: Vec3 | null; od: number }
export interface Pamet {
  hodina: number; sledovani: Record<string, Sledovani>
  /** kolikrát nás čím napálil: falešný kurz, tiché plutí, zákryt, návnada */ triky: { kurz: number; ticho: number; zakryt: number; navnada: number }
  /** cíle, které už jednou předstíral */ klam: Record<string, number>
  role: Record<string, Ukol>
  /** lodí na začátku */ zaklad: Record<string, number>; /** síla na začátku; stejná míra, podle které plavba pozná rozbité uskupení */ silaZ?: Record<string, number>
  /** od kdy Rada ví o kontaktu ve svém okrsku */ hlaseno: Record<string, number>
  /** z kterého uskupení jsme poslali oddělit návnadu */ navnadaZ: string | null
  /** do které hodiny kdo nechá motory vypnuté, aby sběrači něco nabrali */ sbira: Record<string, number>
}
export type MyslSoupere = Mysl & { pamet?: Pamet }
export interface RozhodnutiSoupere {
  rozkazy: Record<string, RozkazPlavby | null>; mysl: MyslSoupere
  /** id ze SESTAVY; jen uskupení, která ji mají změnit */ sestavy: Record<string, string>
  /** oddělit svazy do vlastního uskupení (návnada) */ rozdel: { uskupeni: string; svazy: string[] }[]
  /** dvě uskupení u sebe spojit v jedno */ spoj: [string, string][]
}

// ---------------------------------------------------------------- co strana ví
export interface Pohled { strana: Strana; seed: number; obtiznost: Obtiznost; hodina: number; telesa: Teleso[]; moje: Uskupeni[]; kontakty: Kontakt[]; miny: PoleMinSystemu[] }
/** Jediné místo, kde soupeř sahá na stav. Zásoby a držení těles vidí jen tam, kde má lodě, nebo co drží sám. */
export function pohled(s: StavSystemu, strana: Strana): Pohled {
  const moje = s.uskupeni.filter((u) => u.strana === strana)
  const telesa = s.telesa.map((t) => {
    if (t.drzi === strana || moje.some((u) => vzdal(u.poloha, t.poloha) < 5)) return t
    return { ...t, drzi: null, zasoby: t.zasoby ? { palivo: 100, naboje: 100 } : undefined }
  })
  return { strana, seed: s.seed, obtiznost: s.obtiznost, hodina: s.hodina, telesa, moje, kontakty: s.kontakty[strana], miny: s.miny.filter((m) => m.strana === strana || m.odhalene) }
}
const lodiU = (u: Pick<Uskupeni, 'svazy'>) => u.svazy.reduce((a, x) => a + x.lodi, 0)
const stred = (x: [number, number]) => (x[0] + x[1]) / 2
const jeZdroj = (t: Teleso) => !!t.zasoby && (t.zasoby.palivo ?? 0) > 0 && t.druh !== 'vrak'
const stini = (t: Teleso) => t.druh === 'slunce' || t.druh === 'planeta' || t.druh === 'mesic'
const myslZe = (s: StavSystemu) => (s as StavSystemu & { vnitrek?: { mysl?: MyslSoupere } }).vnitrek?.mysl

const novaPamet = (): Pamet => ({ hodina: -1, sledovani: {}, triky: { kurz: 0, ticho: 0, zakryt: 0, navnada: 0 }, klam: {}, role: {}, zaklad: {}, hlaseno: {}, navnadaZ: null, sbira: {} })
function vychoziPovaha(p: Pohled, u: Uskupeni): PovahaPlavby {
  const v = u.svazy.map((x) => x.velitel).find((x) => x && (POVAHY as string[]).includes(x))
  return (v as PovahaPlavby) ?? POVAHY[(smichej(p.seed, 91) + p.moje.indexOf(u)) % 4]
}
/** Výchozí mysl: kdo co hlídá, než se kdokoli objeví. Co už šablona do poslání napsala, platí; doplní se jen chybějící. */
export function zalozMysl(s: StavSystemu, strana: Strana, povahy: Record<string, PovahaPlavby> = {}): MyslSoupere {
  const p = pohled(s, strana), hotova = strana === 'souper' ? myslZe(s) : undefined, poslani: Record<string, Poslani> = structuredClone(hotova?.poslani ?? {})
  for (const u of p.moje) poslani[u.id] ??= vychoziPoslani(p, u, poslani, povahy[u.id])
  return { umysl: {}, poslani, polozilMiny: [], pamet: novaPamet() }
}
function vychoziPoslani(p: Pohled, u: Uskupeni, poslani: Record<string, Poslani>, pov = vychoziPovaha(p, u)): Poslani {
  const obsazene = new Set(Object.values(poslani).map((x) => x.misto))
  const t = p.telesa.filter((x) => x.druh === 'majak' && !obsazene.has(x.id) && vzdal(x.poloha, u.poloha) < 14).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
  const m = t?.poloha ?? u.poloha
  return { povaha: pov as Poslani['povaha'], ukol: pov === 'rada' ? 'hlidkuje' : t ? 'hlida' : 'lovi', misto: t?.id ?? null, trasa: pov === 'rada' ? [plus(m, [-6, 0, 0]), plus(m, [0, 1, 6]), plus(m, [0, -1, -6])] : [], bod: 0 }
}

// ---------------------------------------------------------------- úsudek
/** Místa, kam má cizí uskupení proč letět. Maják, kterým přiletělo, mezi ně nepatří. */
const cileKontaktu = (p: Pohled, odkud: Vec3) => p.telesa.filter((t) => (t.druh === 'majak' && vzdal(t.poloha, odkud) > 6) || jeZdroj(t))
/** Dráha, která k cíli vede, mu váhu přidá; stará svědectví postupně blednou. */
function vazCile(p: Pohled, stare: Record<string, number>, odkud: Vec3, kde: Vec3, v: Vec3): Record<string, number> {
  const w = delka(v), cile: Record<string, number> = {}
  for (const g of cileKontaktu(p, odkud)) {
    const d = vzdal(g.poloha, kde), shoda = w > 0.6 && d > 0.8 ? skal(smer(minus(g.poloha, kde)), krat(v, 1 / w)) - 1 : 0
    cile[g.id] = 0.7 * (stare[g.id] ?? 0) + 5 * shoda
  }
  return cile
}
/** Kolik lodí asi soupeř má celkem, podle toho, co jsme kdy spočítali. */
const celkem = (p: Pohled, m: Pamet) => Math.max(1, ...Object.values(m.sledovani).map((z) => z.nejvic), 1.3 * p.moje.reduce((a, u) => a + lodiU(u), 0) / Math.max(1, p.moje.length))
/** Nové světlo: přepočítá věrohodnost cílů a všimne si úskoků. */
function precti(p: Pohled, m: Pamet) {
  for (const k of p.kontakty) {
    const t = p.hodina - k.stari, L = k.lodi ? stred(k.lodi) : null, z = m.sledovani[k.id]
    if (!z) {
      m.sledovani[k.id] = { t, p: k.videno, v: k.rychlost, cile: vazCile(p, {}, k.videno, k.videno, k.rychlost), veril: null, nejvic: L ?? 0, lodi: L, mizi: null, spalil: 0, odkud: k.videno }
      continue
    }
    if (L !== null) {
      // honili jsme velké světlo a byla to hrstka lodí
      if (z.lodi === null && L < 0.35 * celkem(p, m) && Object.values(m.role).some((r) => r.cil === k.id)) m.triky.navnada++
      z.lodi = L; z.nejvic = Math.max(z.nejvic, L)
    }
    if (t > z.t + 0.2) {
      const dt = t - z.t, cekal = plus(z.p, z.v, dt), zatocil = delka(k.rychlost) > 0.6 && delka(z.v) > 0.6 && skal(smer(k.rychlost), smer(z.v)) < 0.86
      if (z.mizi) { if (dt > 1 && (vzdal(cekal, k.videno) > 1.5 + 0.8 * dt || zatocil)) m.triky[z.mizi]++ }
      else if (zatocil && z.veril) {
        const g = p.telesa.find((x) => x.id === z.veril)
        if (g && vzdal(g.poloha, k.videno) > 2 && skal(smer(minus(g.poloha, k.videno)), smer(k.rychlost)) < 0.6) { m.triky.kurz++; m.klam[g.id] = (m.klam[g.id] ?? 0) + 1 }
      }
      z.spalil += delka(minus(k.rychlost, z.v)) * PALIVO.zaRychlost
      z.t = t; z.p = k.videno; z.v = k.rychlost; z.mizi = null
      z.cile = vazCile(p, z.cile, z.odkud, z.p, z.v)
    }
    if (k.ztraceny && !z.mizi) z.mizi = p.telesa.some((x) => stini(x) && vzdal(x.poloha, plus(z.p, z.v, 0.5)) < x.polomer + 2.5) ? 'zakryt' : 'ticho'
  }
  for (const id of Object.keys(m.sledovani)) if (!p.kontakty.some((k) => k.id === id)) delete m.sledovani[id]
}

export interface Domneni { id: string; /** kde asi je teď */ ted: Vec3; rychlost: Vec3; /** kolik lodí tam čekáme */ lodi: number; /** pravděpodobnosti cílů, od nejvyšší */ cile: { id: string; p: number }[]; mizi: Sledovani['mizi']; stari: number }
/** Co si o kontaktu myslíme: kde je a kam míří. `veri` = velitel, který bere světlo doslova. */
function domnenka(p: Pohled, m: Pamet, k: Kontakt, veri = 0): Domneni {
  const z = m.sledovani[k.id], tr = m.triky, rovne = plus(k.videno, k.rychlost, k.stari), opatrne = 1 - 0.6 * veri
  const podezreni = Math.min(0.85, (1 - 0.55 ** tr.kurz) * opatrne + (z.mizi ? 0.25 * opatrne : 0)), hledame = z.mizi ? (1 - 0.5 ** tr[z.mizi]) * opatrne : 0
  const g = cileKontaktu(p, z.odkud), nej = Math.min(...g.filter((t) => t.druh === 'majak').map((t) => vzdal(t.poloha, rovne)))
  let s1 = 0, s2 = 0
  const vahy = g.map((t) => {
    // co by bylo rozumné, i kdyby dráha lhala: blízké Majáky, zásoby jen když mu dochází palivo
    const r = (t.druh === 'majak' ? 1 : z.spalil > 45 ? 0.6 : 0.2) * Math.exp(-Math.max(0, vzdal(t.poloha, rovne) - nej) / 14), v = r * Math.exp(z.cile[t.id] ?? 0) * 0.55 ** ((m.klam[t.id] ?? 0) * (1 - veri))
    s1 += v; s2 += r
    return { t, v, r }
  })
  const cile = vahy.map(({ t, v, r }) => ({ id: t.id, p: (1 - podezreni) * v / (s1 || 1) + podezreni * r / (s2 || 1) })).sort((a, b) => b.p - a.p)
  let ted = rovne
  if (hledame > 0 && cile[0]) {
    // minule při téhle příležitosti zatočil: hledáme ho i na cestě k nejpravděpodobnějšímu cíli
    const t = p.telesa.find((x) => x.id === cile[0].id)!, tam = vzdal(t.poloha, k.videno)
    ted = plus(rovne, minus(plus(k.videno, smer(minus(t.poloha, k.videno)), Math.min(tam, Math.max(3, delka(k.rychlost)) * k.stari)), rovne), hledame)
  }
  // neznámé světlo může být cokoli; po zkušenosti s návnadou mu věříme míň
  return { id: k.id, ted, rychlost: k.rychlost, lodi: z.lodi ?? celkem(p, m) * 0.8 * 0.6 ** tr.navnada, cile, mizi: z.mizi, stari: k.stari }
}

// ---------------------------------------------------------------- počítání setkání
/** Tempo, na které stačí palivo i s brzděním na konci. */
const tempoNaPalivo = (u: Uskupeni, chce: number, brzdit = true) => { const m = u.palivo / PALIVO.zaRychlost + delka(u.rychlost); return Math.max(1, Math.min(chce, brzdit ? m / 2 : m)) }
/** Za kolik hodin tam uskupení asi doletí (setrvačnost a boční rychlost v ceně). */
export function casLetu(u: Pick<Uskupeni, 'poloha' | 'rychlost'>, a: number, kam: Vec3, tempo: number): number {
  const d = minus(kam, u.poloha), l = delka(d)
  if (l < 0.4) return delka(u.rychlost) / a
  const s = krat(d, 1 / l), podel = skal(u.rychlost, s), bok = delka(minus(u.rychlost, krat(s, podel)))
  return l / tempo + 0.5 * Math.max(0, tempo - podel) / a + 0.5 * bok / a
}
/** Kde bude kontakt za τ hodin, když míří k cíli g (null = letí pořád stejně). */
function kdeBude(d: Domneni, g: Vec3 | null, tau: number): Vec3 {
  if (!g) return plus(d.ted, d.rychlost, tau)
  const w = delka(d.rychlost)
  return plus(d.ted, smer(minus(g, d.ted)), Math.min(vzdal(g, d.ted), (w < 0.8 ? 3 : w) * tau))
}
/** Nejbližší chvíle, kdy tam uskupení může být dřív než kontakt. */
function setkani(u: Uskupeni, a: number, d: Domneni, g: Vec3 | null, tempo: number, hodin: number, naskok = 0): { t: number; bod: Vec3 } | null {
  for (let t = 0.5; t <= hodin; t += 0.5) { const bod = kdeBude(d, g, t); if (casLetu(u, a, bod, tempo) <= t - naskok) return { t, bod } }
  return null
}
/** Místo na jeho cestě, kde se stihne zastavit a počkat. Kdo letí rovně, narazí na něj sám; kdo zatočí, mine ho. */
function vCeste(u: Uskupeni, a: number, d: Domneni, g: Vec3 | null, tempo: number, hodin: number): Vec3 | null {
  for (let t = 0.25; t <= hodin; t += 0.25) { const bod = kdeBude(d, g, t), l = vzdal(bod, u.poloha); if (casLetu(u, a, bod, tempo) + (l < 0.4 ? 0 : 0.5 * Math.min(tempo, Math.sqrt(a * l)) / a) <= t) return bod }
  return null
}
const jehoCas = (d: Domneni, kam: Vec3) => vzdal(d.ted, kam) / Math.max(3, delka(d.rychlost))

// ---------------------------------------------------------------- rozhodnutí
interface Ctx { p: Pohled; m: Pamet; mysl: MyslSoupere; um: Umeni; pov(u: Uskupeni): PovahaPlavby; teleso(id: string | null | undefined): Teleso | undefined; /** domněnka očima velitele uskupení */ ocima(u: Uskupeni, d: Domneni): Domneni; /** stojí v cestě a bojovat chtějí i bez rozkazu ke střetu */ cekaji: Set<string> }

/** Hlavní vstup: rozkazy všech uskupení strany a nová mysl. Stav nemění. */
export function premyslej(stav: StavSystemu, strana: Strana, stara?: MyslSoupere): RozhodnutiSoupere {
  const p = pohled(stav, strana), mysl: MyslSoupere = structuredClone(stara ?? zalozMysl(stav, strana)), m = (mysl.pamet ??= novaPamet())
  for (const u of p.moje) {
    mysl.poslani[u.id] ??= vychoziPoslani(p, u, mysl.poslani)
    if (m.zaklad[u.id] === undefined && m.navnadaZ && u.id.startsWith(m.navnadaZ + '-')) { mysl.poslani[u.id].ukol = 'navnada'; delete mysl.poslani[u.id].odhalena; m.navnadaZ = null }
    m.zaklad[u.id] = Math.max(m.zaklad[u.id] ?? 0, lodiU(u))
    ;(m.silaZ ??= {})[u.id] = Math.max(m.silaZ[u.id] ?? 0, sila(u.svazy))
  }
  for (const id of Object.keys(m.role)) if (!p.moje.some((u) => u.id === id)) delete m.role[id]
  const pov = (u: Uskupeni) => mysl.poslani[u.id].povaha as PovahaPlavby
  const c: Ctx = {
    p, m, mysl, um: UMENI[p.obtiznost], cekaji: new Set(), pov, teleso: (id) => p.telesa.find((t) => t.id === id),
    ocima: (u, d) => { const v = LETORY[pov(u)].veri; return v > 0.4 ? domnenka(p, m, p.kontakty.find((k) => k.id === d.id)!, v) : d },
  }
  precti(p, m)
  m.hodina = p.hodina
  const dom = p.kontakty.map((k) => domnenka(p, m, k)).sort((a, b) => b.lodi / (1 + b.stari / 4) - a.lodi / (1 + a.stari / 4))
  for (const d of dom) m.sledovani[d.id].veril = d.cile[0]?.p > 0.45 ? d.cile[0].id : null
  mysl.umysl = dom[0] ? Object.fromEntries(dom[0].cile.map((x) => [x.id, Math.round(x.p * 1000) / 1000])) : {}
  rozdelUkoly(c, dom)
  const rozkazy: Record<string, RozkazPlavby | null> = {}
  for (const u of p.moje) {
    rozkazy[u.id] = hlidejNadrz(c, u, rozkazPro(c, u, dom))
    const r = m.role[u.id].role, po = mysl.poslani[u.id]
    po.ukol = r === 'navnada' || r === 'hlidkuje' || r === 'ustup' ? r : r === 'zavira' || r === 'zaloha' || c.cekaji.has(u.id) ? 'hlida' : 'lovi'
  }
  const sestavy = Object.fromEntries(p.moje.map((u) => [u.id, SESTAVA_ROLE[m.role[u.id].role]] as const).filter(([id, x]) => x && x !== p.moje.find((u) => u.id === id)!.sestava)) as Record<string, string>
  return { rozkazy, mysl, sestavy, ...delba(c, dom) }
}
/** Kdo žene, letí v klínu; kdo zavírá, staví štít; kdo číhá, drží kladivo z boku. Ostatní nechají, co mají. */
const SESTAVA_ROLE: Partial<Record<Role, string>> = { tlaci: 'klin', zavira: 'stit', obchazi: 'kladivo', zaloha: 'kladivo' }
export const planujSoupere = (stav: StavSystemu, strana: Strana): Record<string, RozkazPlavby | null> => premyslej(stav, strana, strana === 'souper' ? myslZe(stav) : undefined).rozkazy

/** Kolik hodin před Majákem se k němu začnou stahovat i ostatní. */
const SHROMAZDIT = 4
/** Kdo tlačí, kdo zavírá, kdo obchází. Drží se minulého rozdělení, dokud není nové zřetelně lepší. */
function rozdelUkoly(c: Ctx, dom: Domneni[]) {
  const { p, m, mysl, um } = c, volni: Uskupeni[] = []
  const dej = (u: Uskupeni, role: Role, cil: string | null, misto: string | null) => {
    const s = m.role[u.id]
    m.role[u.id] = s && s.role === role && s.cil === cil && s.misto === misto ? s : { role, cil, misto, kam: null, od: p.hodina }
  }
  const zdroj = p.telesa.some(jeZdroj)
  for (const u of p.moje) {
    const l = LETORY[c.pov(u)], po = mysl.poslani[u.id], stara = m.role[u.id], v = delka(u.rychlost), nej = Math.min(...dom.filter((d) => d.stari < 2).map((d) => vzdal(d.ted, u.poloha)))
    if (po.ukol === 'navnada' && !po.odhalena) dej(u, 'navnada', null, po.misto)
    else if (c.pov(u) === 'ragna' ? sila(u.svazy) < l.ustup * m.silaZ![u.id] : lodiU(u) < l.ustup * m.zaklad[u.id]) dej(u, 'ustup', null, null)
    else if (zdroj && (nej > 7 || (nej > 2.5 && u.palivo < PALIVO.zaRychlost * v + 2)) && (u.palivo < Math.max(l.nadrz, (l.veri > 0.8 ? 0.8 : 1.4) * PALIVO.zaRychlost * v) || (stara?.role === 'doplnuje' && u.palivo < 70))) dej(u, 'doplnuje', null, stara?.role === 'doplnuje' ? stara.misto : nejblizsiZdroj(c, u))
    else if (c.pov(u) === 'rada' && !radaSmi(c, u, dom)) dej(u, po.misto && !po.trasa.length ? 'zavira' : 'hlidkuje', null, po.misto)
    else volni.push(u)
  }
  const hlavni = dom[0]
  if (!hlavni) { for (const u of volni) { const po = mysl.poslani[u.id], stoji = po.misto && !po.trasa.length; dej(u, stoji ? 'zavira' : 'hlidkuje', null, po.misto) } return }
  const brany = p.telesa.filter((t) => t.druh === 'majak'), obsazeno = new Map<string, number>(), hotovo = new Set<string>()
  for (const u of p.moje) { const r = m.role[u.id]; if (!volni.includes(u) && (r.role === 'hlidkuje' || r.role === 'zavira') && r.misto) obsazeno.set(r.misto, lodiU(u)) }
  const navrhy: { u: Uskupeni; role: Role; cil: string; misto: string | null; v: number; /** kolik lodí má na tom místě smysl shromáždit */ dost: number }[] = []
  for (const u of volni) {
    const pov = c.pov(u), l = LETORY[pov], a = zrychleni(u), stara = m.role[u.id], drzi = (r: Role, x: string | null) => (stara && stara.role === r && stara.misto === x ? 0.15 : 0)
    for (const d0 of dom) {
      if (d0.lodi < 0.3 * hlavni.lodi) continue
      const d = c.ocima(u, d0), vaha = Math.min(1, d.lodi / hlavni.lodi)
      const prvni = c.teleso(d.cile.find((x) => brany.some((b) => b.id === x.id))?.id), zbyvaMu = prvni ? jehoCas(d, prvni.poloha) : 99
      for (const b of brany) {
        const pg = d.cile.find((x) => x.id === b.id)?.p
        if (pg === undefined) continue
        const eta = casLetu(u, a, b.poloha, tempoNaPalivo(u, 6))
        navrhy.push({ u, role: 'zavira', cil: d.id, misto: b.id, dost: pg > 0.55 && zbyvaMu < SHROMAZDIT ? 1.4 * d.lodi : 1, v: vaha * l.zavira * pg * (eta + 0.2 < jehoCas(d, b.poloha) ? 1 : 0.25) - 0.012 * eta + drzi('zavira', b.id) + (mysl.poslani[u.id].misto === b.id ? 0.1 : 0)
          // druhý východ nezůstane prázdný, dokud mu k prvnímu zbývá cesta a může zatočit
          + (um.spoluprace && b !== prvni && zbyvaMu > 2 && pov !== 'ragna' && vzdal(u.poloha, b.poloha) < 12 ? 0.35 : 0) })
      }
      const s = setkani(u, a, d, c.teleso(d.cile[0]?.id)?.poloha ?? null, tempoNaPalivo(u, l.tempo, pov !== 'ragna'), um.hodin)
      navrhy.push({ u, role: 'tlaci', cil: d.id, misto: null, dost: 0, v: vaha * l.honi * (0.25 + 0.6 * (s ? 1 - s.t / (um.hodin + 1) : 0.12)) + (pov === 'ragna' ? 0.3 : 0) + drzi('tlaci', null) })
      if (um.spoluprace || pov === 'rook') navrhy.push({ u, role: 'obchazi', cil: d.id, misto: null, dost: 0, v: (s && s.t >= 1 ? 1 : 0.3) * vaha * (pov === 'rook' ? 1.1 : 0.42) + (stara?.role === 'zaloha' ? 0.15 : drzi('obchazi', null)) })
    }
  }
  navrhy.sort((x, y) => y.v - x.v || (x.u.id < y.u.id ? -1 : 1))
  const lovi = new Set<string>(), obchazi = new Set<string>()
  for (const n of navrhy) {
    if (hotovo.has(n.u.id)) continue
    if (um.spoluprace) {
      // někdo ho musí hnát, jinak by na sebe jen čekali; dva na jednu práci neposílají
      const zbyva = volni.length - hotovo.size
      if (n.role === 'zavira' && ((obsazeno.get(n.misto!) ?? 0) >= n.dost || (zbyva === 1 && volni.length > 1 && !lovi.size && !obchazi.size))) continue
      if (n.role === 'tlaci' && lovi.has(n.cil) && c.pov(n.u) !== 'ragna') continue
      if (n.role === 'obchazi' && obchazi.has(n.cil)) continue
    }
    hotovo.add(n.u.id)
    if (n.role === 'zavira') obsazeno.set(n.misto!, (obsazeno.get(n.misto!) ?? 0) + lodiU(n.u))
    if (n.role === 'tlaci') lovi.add(n.cil)
    if (n.role === 'obchazi') obchazi.add(n.cil)
    const s = m.role[n.u.id]
    // záloha je obchvat, který už našel úkryt; stínování je tlak, který čeká na posilu
    if (!(n.role === 'obchazi' && s?.role === 'zaloha' && s.cil === n.cil)) dej(n.u, n.role, n.cil, n.misto)
  }
  for (const u of volni) if (!hotovo.has(u.id)) dej(u, 'tlaci', hlavni.id, null)
}
/** Jak daleko od obchůzky sahá okrsek Rady. */
const OKRSEK = 14
/** Rada se nehne z okrsku, dokud hlášení neprojde stolem, a za hranici okrsku nepronásleduje. */
function radaSmi({ p, m, mysl, teleso }: Ctx, u: Uskupeni, dom: Domneni[]): boolean {
  const po = mysl.poslani[u.id], hlida = teleso(po.misto), okrsek = [...po.trasa, ...(hlida ? [hlida.poloha] : [])]
  if (!okrsek.length) okrsek.push(u.poloha)
  if (!dom.some((x) => !x.mizi && okrsek.some((b) => vzdal(x.ted, b) < OKRSEK))) { delete m.hlaseno[u.id]; return false }
  m.hlaseno[u.id] ??= p.hodina
  po.razitko = m.hlaseno[u.id] + 2
  return p.hodina >= po.razitko
}
const nejblizsiZdroj = (c: Ctx, u: Uskupeni) => c.p.telesa.filter(jeZdroj).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]?.id ?? null

/** Poslední slovo má strojovna: s prázdnou nádrží se tři hodiny jen sbírá palivo a z mapy se nevylétá, ani za kořistí. */
function hlidejNadrz({ p, m }: Ctx, u: Uskupeni, r: RozkazPlavby | null): RozkazPlavby | null {
  const sbira = (m.sbira ??= {}), za = plus(u.poloha, u.rychlost, 1.5), ven = Math.abs(za[0]) > MEZ || Math.abs(za[2]) > MEZ, tahne = r && r.typ !== 'tise' && r.typ !== 'miny'
  if (sbira[u.id] > p.hodina) { if (tahne) { m.role[u.id].kam = null; return null } return r }
  delete sbira[u.id]
  if (u.palivo < 5 && tahne && !(r.typ === 'let' && vzdal(r.kam, u.poloha) < 0.5 && delka(u.rychlost) < 0.3) && !(r.typ === 'doplnit' && p.telesa.some((t) => t.id === r.teleso && jeUTelesa(u, t)))) { sbira[u.id] = p.hodina + (ven ? 2 : 3); return null }
  if (!ven) return r
  const uvnitr = (x: number) => Math.max(4 - MEZ, Math.min(MEZ - 4, x))
  return { typ: 'let', kam: [uvnitr(u.poloha[0]), u.poloha[1], uvnitr(u.poloha[2])], rychlost: 3 }
}
type Let = (kam: Vec3, chce: number, brzdit?: boolean, presne?: boolean) => RozkazPlavby | null
function rozkazPro(c: Ctx, u: Uskupeni, dom: Domneni[]): RozkazPlavby | null {
  const { p, m, mysl, um } = c, r = m.role[u.id], pov = c.pov(u), l = LETORY[pov], a = zrychleni(u), po = mysl.poslani[u.id]
  const d0 = dom.find((x) => x.id === r.cil), d = d0 && c.ocima(u, d0)
  /** Drobná oprava kurzu nestojí za palivo: starý bod platí, dokud se nový moc neliší. */
  const let_: Let = (kam, chce, brzdit = true, presne = false) => {
    const l0 = vzdal(kam, u.poloha)
    if (r.kam && vzdal(r.kam, kam) < (presne ? Math.max(0.1, 0.05 * l0) : Math.max(0.5, 0.08 * l0))) kam = r.kam
    else r.kam = kam = kam.map((x) => Math.round(x * 100) / 100 + 0) as Vec3
    return !presne && l0 < 0.5 && delka(u.rychlost) < 0.3 ? null : { typ: 'let', kam, rychlost: Math.round(tempoNaPalivo(u, chce, brzdit) * 10) / 10 }
  }
  const nejbl = dom.filter((x) => x.stari < 2).sort((x, y) => vzdal(x.ted, u.poloha) - vzdal(y.ted, u.poloha))[0]
  /** Lodí na jednu cizí, i s těmi, kdo tam brzy doletí. */
  const pomer = (x: Domneni) => {
    let n = lodiU(u)
    if (um.spoluprace) for (const v of p.moje) if (v !== u && !v.rozhazene && casLetu(v, zrychleni(v), x.ted, 6) < (um.spoluprace > 1 ? 2 : 1.2)) n += lodiU(v)
    return n / Math.max(1, x.lodi)
  }
  const slaby = (x: Domneni) => { const z = m.sledovani[x.id]; return z.lodi !== null && z.lodi < 0.65 * z.nejvic }
  const chce = (x: Domneni) => pomer(x) >= l.odvaha || (pov === 'rook' && slaby(x) && pomer(x) > 0.6)
  if (u.rozhazene > 0 && r.role !== 'ustup' && r.role !== 'zavira') return null
  switch (r.role) {
    case 'ustup': {
      if (nejbl && vzdal(nejbl.ted, u.poloha) < 5) return { typ: 'vyhnout', koho: nejbl.id }
      const skore = (t: Teleso) => vzdal(t.poloha, u.poloha) - (nejbl ? 0.6 * vzdal(t.poloha, nejbl.ted) : 0), t = p.telesa.filter(jeZdroj).sort((x, y) => skore(x) - skore(y))[0]
      return t ? { typ: 'doplnit', teleso: t.id } : null
    }
    case 'doplnuje': return r.misto ? { typ: 'doplnit', teleso: r.misto } : null
    case 'navnada': {
      if (nejbl && vzdal(nejbl.ted, u.poloha) < 6) return { typ: 'vyhnout', koho: nejbl.id }
      // svítí: jezdí sem a tam kolem svého místa
      const kolem = c.teleso(r.misto)?.poloha ?? po.trasa[0] ?? (r.kam ??= u.poloha)
      return u.palivo > 12 ? { typ: 'let', kam: plus(kolem, [0, 0, p.hodina % 8 < 4 ? 3 : -3]), rychlost: 1.5 } : null
    }
    case 'hlidkuje': {
      const tr = po.trasa
      if (nejbl && vzdal(nejbl.ted, u.poloha) < 3 && chce(nejbl)) return { typ: 'stret', cil: nejbl.id }
      if (!tr.length) return null
      if (vzdal(u.poloha, tr[po.bod % tr.length]) < 1.5) po.bod = (po.bod + 1) % tr.length
      return u.palivo > 12 ? let_(tr[po.bod % tr.length], 2.5) : null
    }
    case 'zavira': return zavri(c, u, c.teleso(r.misto), d ?? nejbl, let_, a)
    case 'obchazi': case 'zaloha': {
      if (!d) return null
      if (vzdal(d.ted, u.poloha) < 4.5 && d.stari < 1.5) return chce(d) ? honit(c, u, d, a, l, let_) : { typ: 'tise' }
      const g = c.teleso(d.cile[0]?.id)?.poloha ?? null, tempo = tempoNaPalivo(u, l.tempo), s = setkani(u, a, d, g, tempo, um.hodin + 2, 0.5)
      // za co se dá schovat poblíž jeho cesty a být tam dřív než on
      const kryt = g && (um.spoluprace > 1 || pov === 'rook') ? p.telesa.filter((t) => (t.druh === 'mesic' || t.druh === 'pas') && odUsecky(t.poloha, d.ted, g).d < t.polomer + 3 && casLetu(u, a, t.poloha, tempo) + 0.5 < jehoCas(d, t.poloha)).sort((x, y) => vzdal(x.poloha, u.poloha) - vzdal(y.poloha, u.poloha))[0] : undefined
      if (kryt) {
        r.role = 'zaloha'; r.misto = kryt.id
        return vzdal(u.poloha, kryt.poloha) < kryt.polomer + 1 && delka(u.rychlost) < 0.5 ? { typ: 'tise' } : { typ: 'zakryt', teleso: kryt.id }
      }
      r.role = 'obchazi'; r.misto = null
      if (!s) return honit(c, u, d, a, l, let_)
      const bod = plus(s.bod, [0, s.bod[1] > 0 ? -1 : 1, 0])
      return vzdal(u.poloha, bod) < 0.8 && delka(u.rychlost) < 0.4 ? { typ: 'tise' } : let_(bod, l.tempo)
    }
    default: {
      if (!d) return null
      // sám na něj nestačí: drží se za ním a čeká na posilu
      const u2 = c.um.spoluprace ? p.telesa.find((t) => t.druh === 'majak' && t.drzi === p.strana && vzdal(t.poloha, d.ted) < 2) : undefined
      // stačí být u zavřeného Majáku a cizí ho nenahodí; vyhnat ho musí bojem
      if (u2 && !chce(d) && vzdal(d.ted, u.poloha) < 9 && lodiU(u) > 0.6 * m.zaklad[u.id]) return let_(plus(u2.poloha, smer(minus(u.poloha, u2.poloha)), 1.6), 3)
      if (vzdal(d.ted, u.poloha) < 7 && !chce(d)) return vzdal(u.poloha, d.ted) < 3 ? { typ: 'vyhnout', koho: d.id } : let_(plus(plus(d.ted, d.rychlost, 1), smer(minus(u.poloha, d.ted)), 6), 4.5)
      return honit(c, u, d, a, l, let_)
    }
  }
}
/** Letí na místo setkání; zblízka přejde na stíhání. */
function honit(c: Ctx, u: Uskupeni, d: Domneni, a: number, l: Letora, let_: Let): RozkazPlavby | null {
  const ostre = l.veri > 0.8, tempo = tempoNaPalivo(u, l.tempo, !ostre), g = d.cile[0]?.p > 0.4 ? c.teleso(d.cile[0].id)!.poloha : null, blizko = vzdal(d.ted, u.poloha)
  // předletět ho a stoupnout si mu do cesty; Ragna na to má trpělivost jen kousek před ním
  const cesta = d.mizi || delka(d.rychlost) < 0.8 ? null : vCeste(u, a, d, g, tempoNaPalivo(u, l.tempo), Math.min(c.um.hodin, ostre ? 3 : 9))
  if (cesta) { c.cekaji.add(u.id); return let_(cesta, l.tempo, true, true) }
  // kdo u Majáku brzdí nebo stojí, toho nejde přeletět: dobrzdit přímo k němu
  const stoji = delka(d.rychlost) < 1.5
  if (!d.mizi && !stoji && blizko > 1.2 && delka(u.rychlost) > 1.5 && g && jehoCas(d, g) < 1.7) { c.cekaji.add(u.id); return let_(g, 5) }
  // kdo se skoro nehýbe, k tomu se jde rovnou, ať stojí kdekoli; dobrzdění řeší rozkaz ke střetu
  if (!d.mizi && stoji && blizko < 9) return { typ: 'stret', cil: d.id }
  const s = setkani(u, a, d, g, tempo, c.um.hodin)
  if (!d.mizi && (blizko < (d.stari < 0.5 ? 6 : 4.5) || (s && s.t <= 1))) return { typ: 'stret', cil: d.id }
  return let_(s ? s.bod : kdeBude(d, g, Math.min(c.um.hodin, blizko / tempo)), l.tempo, !ostre)
}
/** U Majáku: doletět, zavřít ho, položit miny a vyrazit proti cizímu, až když je na dosah. Rozkaz k letu platí i na místě, jinak Maják zůstane otevřený. */
function zavri({ p, mysl }: Ctx, u: Uskupeni, b: Teleso | undefined, d: Domneni | undefined, let_: Let, a: number): RozkazPlavby | null {
  if (!b) return null
  const jeho = d ? jehoCas(d, b.poloha) : 99, k = d ? vzdal(d.ted, u.poloha) : 99
  if (d && d.stari < 1.5 && ((k < 4 && jeho < 1.2) || k < 1.5)) return { typ: 'stret', cil: d.id }
  const kam = uTelesa(b, u.poloha)
  if (vzdal(u.poloha, kam) > 0.6) return let_(kam, casLetu(u, a, kam, 4) + 0.7 < jeho ? 4 : 6.5)
  const klic = `${u.id}:${b.id}`
  if (b.drzi === p.strana && u.naboje >= NABOJE.miny + 25 && jeho > 0.6 && !mysl.polozilMiny.includes(klic) && !p.miny.some((x) => x.strana === p.strana && vzdal(x.poloha, b.poloha) < MINY.polomer)) { mysl.polozilMiny.push(klic); return { typ: 'miny' } }
  return { typ: 'let', kam, rychlost: 1 }
}
/** Kdo je u sebe a má proč, spojí se; na nejtěžší se od velkého oddělí návnada, která láká jinam. */
function delba({ p, m, mysl, um, pov }: Ctx, dom: Domneni[]): Pick<RozhodnutiSoupere, 'rozdel' | 'spoj'> {
  const spoj: [string, string][] = [], rozdel: RozhodnutiSoupere['rozdel'] = [], navnada = (id: string) => mysl.poslani[id].ukol === 'navnada'
  // u jednoho Majáku se spojí v pěst, oslabení se spojí kdekoli
  const slaby = (u: Uskupeni) => lodiU(u) < 0.65 * m.zaklad[u.id], uBrany = (u: Uskupeni) => (m.role[u.id].role === 'zavira' ? m.role[u.id].misto : null)
  const muze = p.moje.filter((u) => !navnada(u.id))
  if (um.spoluprace) for (const x of muze) for (const y of muze) if (x.id < y.id && !spoj.length && vzdal(x.poloha, y.poloha) < 0.8 && x.svazy.length + y.svazy.length <= 9 && delka(minus(x.rychlost, y.rychlost)) < 1.5 && ((slaby(x) && slaby(y)) || (uBrany(x) && uBrany(x) === uBrany(y)))) spoj.push(lodiU(x) >= lodiU(y) ? [x.id, y.id] : [y.id, x.id])
  if (um.spoluprace > 1 && !dom.length && p.hodina === 1 && !p.moje.some((u) => navnada(u.id))) {
    const u = p.moje.find((x) => pov(x) === 'krahe' && x.svazy.length >= 4), s = u && u.svazy.filter((x) => !x.vlajkova).sort((x, y) => x.lodi - y.lodi)[0]
    if (u && s) { rozdel.push({ uskupeni: u.id, svazy: [s.id] }); m.navnadaZ = u.id }
  }
  return { spoj, rozdel }
}

// ---------------------------------------------------------------- komentář štábu
export type DuvodRozboru = 'mirik' | 'zavira' | 'stiha' | 'mizi' | 'ceka' | 'pochyby'
/** Proč si strana myslí, že kontakt letí tam, kam letí. Jen z kontaktů. */
export interface RozborKontaktu { id: string; duvod: DuvodRozboru; /** těleso */ cil: string | null; cil2: string | null; hodin: number; stari: number }
/** Rozebere kontakt, který je pro stranu zrovna nejdůležitější (nejblíž v čase), nebo ten zadaný. */
export function rozbor(stav: StavSystemu, strana: Strana, id?: string): RozborKontaktu | null {
  const p = pohled(stav, strana), kde = (k: Kontakt) => plus(k.videno, k.rychlost, k.stari), blizko = (x: Vec3) => Math.min(...p.moje.map((u) => vzdal(u.poloha, x)))
  const k = id ? p.kontakty.find((x) => x.id === id) : [...p.kontakty].sort((a, b) => blizko(kde(a)) - blizko(kde(b)))[0]
  if (!k || !p.moje.length) return null
  const ted = kde(k), w = delka(k.rychlost), jm = (x?: string) => (x ? p.telesa.find((t) => t.id === x)?.jmeno ?? null : null)
  const mira = p.telesa.filter((t) => t.druh === 'majak' || jeZdroj(t)).map((t) => ({ t, d: vzdal(t.poloha, ted), v: w > 0.6 ? skal(smer(minus(t.poloha, k.videno)), smer(k.rychlost)) : 0 }))
  const u = [...p.moje].sort((a, b) => vzdal(a.poloha, ted) - vzdal(b.poloha, ted))[0], zaNami = w > 0.6 ? skal(smer(minus(plus(u.poloha, u.rychlost, vzdal(u.poloha, ted) / Math.max(3, w)), ted)), smer(k.rychlost)) : 0
  const o = (duvod: DuvodRozboru, cil?: string, hodin = 0, cil2?: string): RozborKontaktu => ({ id: k.id, duvod, cil: jm(cil), cil2: jm(cil2), hodin: Math.max(1, Math.round(hodin)), stari: Math.round(k.stari) })
  const podle = mira.filter((x) => x.v > 0.9).sort((a, b) => b.v - a.v)
  if (k.ztraceny) return o('mizi', podle[0]?.t.id)
  if (w < 0.6) { const b = mira.find((x) => x.t.druh === 'majak' && x.d < 2.5); return b ? o('zavira', b.t.id) : o('ceka') }
  if (zaNami > 0.93 && zaNami >= (podle[0]?.v ?? 0) - 0.02) { const pribliz = skal(smer(minus(u.poloha, ted)), minus(k.rychlost, u.rychlost)); return pribliz > 0.3 ? o('stiha', undefined, vzdal(u.poloha, ted) / pribliz) : null }
  if (!podle.length) return null
  if (podle[1] && podle[0].v - podle[1].v < 0.012) return o('pochyby', podle[0].t.id, 0, podle[1].t.id)
  return o('mirik', podle[0].t.id, podle[0].d / w)
}
const JEJICH = new Set(['krahe', 'ragna', 'tove', 'moll', 'halm', 'dorn'])
/** Kdo co řekne o kontaktu, který je pro jeho stranu nejdůležitější. Velitelé Prstence mluví z kontaktů soupeře, ostatní z našich. Slova dodává vypravy.ts. */
export function komentarOd(stav: StavSystemu, kdo: string): { kdo: string; text: string } | null {
  const r = rozbor(stav, JEJICH.has(kdo) ? 'souper' : 'hrac')
  return r && komentarStabu({ duvod: r.duvod, cil: r.cil, cil2: r.cil2, hodin: r.hodin, stari: r.stari, seed: smichej(stav.seed, stav.hodina) }, kdo)
}
/** Zhruba jednou za tři hodiny věta od `kdo`; jindy, nebo když k tomu nemá co říct, null. */
export function komentar(stav: StavSystemu, kdo: string): string | null {
  let h = 7
  for (const c of kdo) h = (h * 31 + c.charCodeAt(0)) | 0
  if (smichej(stav.seed + stav.hodina, h) % 3) return null
  const x = komentarOd(stav, kdo)
  return x?.kdo === kdo ? x.text : null
}
