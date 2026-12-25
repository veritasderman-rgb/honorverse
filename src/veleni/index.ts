/**
 * Velení záměrem (docs/VELENI.md): z tří rozhodnutí o křídlech udělá rozkazy všech svazů.
 * Čisté deterministické funkce. Všechno se počítá jen z toho, co strana vidí (coVidi). Každé křídlo se překládá samo za sebe:
 * změna záměru jednoho křídla nehne rozkazy ostatních.
 */
import { BOJISTE, HLADINY_DATA, TRIDY, UTOK, VYSKA_HLADINY, ZASAHY } from '../jadro/data'
import { delka, dosahLetu, letZaKolo, orizniKam, polomerSvazu } from '../jadro/geometrie'
import { spocti, vBoji } from '../jadro/kolo'
import { odhad } from '../jadro/odhad'
import { coVidi } from '../jadro/videni'
import type { Formace, Hladina, Odhad, Postoj, Rozkaz, StavBitvy, Strana, Svaz, Vec3, Zamer, Zasah } from '../jadro/typy'
import { doprovody } from '../souper/cile'
import { naSekci, sekceNaRade } from '../souper/mise'
import { mimoMiny, priblizuje } from '../souper/priblizeni'
import { cena, druha, hodnota, vzdal, zivych } from '../souper/sila'
import { chut, doktrina, domnenky, prehled, rozkaz, slozit, STYLY, ustup, type Prehled } from '../souper/taktika'
import { dosah, nejdal, tlak } from '../souper/zbrane'
import type { IdKridla, Kridlo, OdhadKridla, Zamysl, Zamysly } from './typy'
export type * from './typy'

export const JMENA_KRIDEL: Record<IdKridla, string> = { linie: 'Linie', uder: 'Úder', clona: 'Clona' }
export const PORADI_KRIDEL: IdKridla[] = ['linie', 'uder', 'clona']
type Misto = { x: number; z: number; hladina: Hladina }
/** Co hráč přidá k záměrům: zásah velení a mistrovské kousky. Dosah letu s nimi překlad počítá. */
export interface Navic { /** co hráč vidí z plánu soupeře: známé rozkazy zpřesní, kam se míří */ zamery?: Zamer[]; zasahy?: Partial<Record<string, Zasah>>; kousky?: string[] }

const bojeschopne = (stav: StavBitvy, strana: Strana) => stav.svazy.filter((s) => s.strana === strana && vBoji(s, stav.kolo))
const SILA: Record<Svaz['trida'], number> = { bitevni: 5, krizniky: 4, torpedovci: 3, fregaty: 2, stihaci: 1, transporty: 0 }
const silnejsi = (a: Svaz, b: Svaz) => Number(b.vlajkova) - Number(a.vlajkova) || SILA[b.trida] - SILA[a.trida] || (a.id < b.id ? -1 : 1)

// ---------------------------------------------------------------- křídla

const kridlo = (id: IdKridla, svazy: Svaz[]): Kridlo => ({ id, jmeno: JMENA_KRIDEL[id], svazy: svazy.map((s) => s.id) })
/** Návrh rozdělení: do čtyř svazů dvě křídla, jinak tři. Transporty v žádném nejsou, letí si svou cestou. */
export function rozdelKridla(stav: StavBitvy, strana: Strana): Kridlo[] {
  const m = stav.svazy.filter((s) => s.strana === strana && s.stav === 'boj' && s.prilet <= stav.kolo && s.trida !== 'transporty').sort(silnejsi)
  if (!m.length) return []
  if (m.length === 1) return [kridlo('linie', m)]
  const je = (...t: Svaz['trida'][]) => m.filter((s) => t.includes(s.trida)), stihaci = je('stihaci')
  let linie = je('bitevni', 'krizniky'), uder = je('torpedovci'), clona = je('fregaty')
  // stíhači: první doprovodí torpéda, další se střídají mezi clonou a úderem
  stihaci.forEach((s, i) => (i % 2 ? clona : uder).push(s))
  if (m.length <= 4) { linie = [...linie, ...clona.filter((s) => s.trida === 'fregaty')]; uder = [...uder, ...clona.filter((s) => s.trida === 'stihaci')]; clona = [] }
  // prázdné křídlo si půjčí od největšího: linie nejsilnější svaz, úder nejrychlejší
  const vse = [linie, uder, clona], chce = m.length <= 4 ? 2 : 3
  for (let i = 0; i < chce; i++) if (!vse[i].length) {
    const od = vse.slice().sort((a, b) => b.length - a.length)[0]
    if (od.length < 2) continue
    const s = i === 0 ? od.slice().sort(silnejsi)[0] : od.filter((x) => !x.vlajkova).sort((a, b) => TRIDY[b.trida].let - TRIDY[a.trida].let || silnejsi(b, a))[0]
    od.splice(od.indexOf(s), 1); vse[i].push(s)
  }
  return PORADI_KRIDEL.flatMap((id, i) => (vse[i].length ? [kridlo(id, vse[i])] : []))
}
/** Vyřadí padlé a posily přidá ke křídlu, kam patří. Ostatní nechá, kde jsou. */
export function doplnKridla(stav: StavBitvy, strana: Strana, kridla: Kridlo[]): Kridlo[] {
  const zive = bojeschopne(stav, strana).filter((s) => s.trida !== 'transporty'), ma = new Set(kridla.flatMap((k) => k.svazy)), novi = zive.filter((s) => !ma.has(s.id))
  if (!novi.length && kridla.every((k) => k.svazy.every((id) => zive.some((s) => s.id === id)))) return kridla
  const v = kridla.map((k) => ({ ...k, svazy: k.svazy.filter((id) => zive.some((s) => s.id === id)) }))
  for (const s of novi) {
    const chci: IdKridla = s.trida === 'fregaty' ? 'clona' : s.trida === 'torpedovci' || s.trida === 'stihaci' ? 'uder' : 'linie'
    const k = v.find((x) => x.id === chci) ?? v.find((x) => x.id === 'linie') ?? v[0]
    if (k) k.svazy.push(s.id); else v.push(kridlo('linie', [s]))
  }
  return v.filter((k) => k.svazy.length)
}
/** Odkud vede šipka křídla: těžiště jeho svazů a hladina toho nejsilnějšího. null = křídlo už nemá nikoho. */
export function stredKridla(stav: StavBitvy, k: Kridlo): Misto | null {
  const m = stav.svazy.filter((s) => k.svazy.includes(s.id) && vBoji(s, stav.kolo))
  return m.length ? stred(m) : null
}
function stred(m: Svaz[]): Misto {
  return { x: m.reduce((a, s) => a + s.poloha[0], 0) / m.length, z: m.reduce((a, s) => a + s.poloha[2], 0) / m.length, hladina: m.slice().sort(silnejsi)[0].hladina }
}

// ---------------------------------------------------------------- co ze záměru platí

/** Odkud jde cíl v jeho hladině obejít. Nad Nahoře ani pod Dole už nic není. */
export function smeryObchvatu(stav: StavBitvy, cil: string): ('shora' | 'zdola' | 'zboku')[] {
  const c = stav.svazy.find((s) => s.id === cil)
  return !c ? [] : c.hladina === 1 ? ['zdola', 'zboku'] : c.hladina === -1 ? ['shora', 'zboku'] : ['shora', 'zdola', 'zboku']
}
/**
 * Záměr, který se v tomhle kole opravdu provede. Padlý cíl nahradí nejbližší vhodný, zaniklé kryté křídlo a chybějící záměr = držet místo.
 * Rozhraní podle toho kreslí šipku, když platí záměr z minulého kola.
 */
export function platnyZamysl(skutecny: StavBitvy, strana: Strana, kridla: Kridlo[], id: IdKridla, z: Zamysl | undefined): Zamysl {
  const stav = coVidi(skutecny, strana)
  return platny(stav, strana, kridla, id, z, () => prehled(stav, strana, null, domnenky(stav, strana)))
}
function platny(stav: StavBitvy, strana: Strana, kridla: Kridlo[], id: IdKridla, z: Zamysl | undefined, p: () => Prehled): Zamysl {
  if (!z) return { typ: 'drzet', kam: null }
  if (z.typ === 'kryt') return z.koho !== id && kridla.some((k) => k.id === z.koho && k.svazy.some((x) => stav.svazy.some((s) => s.id === x && vBoji(s, stav.kolo)))) ? z : { typ: 'drzet', kam: null }
  if (z.typ !== 'uder' && z.typ !== 'obejit') return z
  const c = stav.svazy.find((s) => s.id === z.cil)
  // kdo utíká, z boje vypadl sám; honit ho má smysl jen ručně jedním svazem
  if (c ? c.strana !== strana && vBoji(c, stav.kolo) : stav.stanice.drzi !== strana && stav.stanice.sekce.some((q) => q.id === z.cil && q.trup > 0)) return z
  const pr = p(), m = pr.moji.filter((s) => kridla.find((k) => k.id === id)?.svazy.includes(s.id))
  const n = pr.cizi.map((x) => ({ x, v: m.reduce((a, s) => a + chut(pr, s, x), 0) })).sort((a, b) => b.v - a.v || (a.x.id < b.x.id ? -1 : 1))[0]
  return n ? { ...z, cil: n.x.id } : { typ: 'drzet', kam: null }
}

// ---------------------------------------------------------------- ohodnocení místa bez simulace

const FORMACE_VSE: Formace[] = ['stena', 'kuzel', 'rozptyl', 'koule']
/** Koho nepřítel nejspíš vidí před sebou: natočení, se kterým se počítá. */
function kSobe(z: Vec3, na: Vec3): Vec3 {
  const dx = na[0] - z[0], dz = na[2] - z[2], l = delka(dx, dz) || 1
  return [dx / l, 0, dz / l]
}
interface Bojiste { p: Prehled; /** nepřátelé tam, kde nejspíš skončí, čelem k naší flotile */ oni: Svaz[]; /** titíž tam, kde stojí teď: co když se nehnou */ ted: Svaz[]; n: number[]; nase: Vec3 }
function bojiste(p: Prehled): Bojiste {
  const t = p.moji.reduce((a, s) => { const w = zivych(s) * cena(s); return [a[0] + s.poloha[0] * w, a[1] + s.poloha[2] * w, a[2] + w] }, [0, 0, 0]), nase: Vec3 = [t[0] / (t[2] || 1), 0, t[1] / (t[2] || 1)]
  const oni = p.cizi.map((c): Svaz => { const k = p.kde.get(c.id)!, poloha: Vec3 = [k[0], k[2] * VYSKA_HLADINY, k[1]]; return { ...c, poloha, hladina: k[2], celo: kSobe(poloha, nase) } })
  return { p, oni, ted: p.cizi.map((c) => ({ ...c, celo: kSobe(c.poloha, nase) })), n: p.cizi.map(zivych), nase }
}
export const VAHY_MISTA = { /** palba na zadaný cíl, na nejlepší jiný, co dostanu */ cil: 1, jiny: 0.35, dostanu: 0.4, /** jak moc se věří, že nepřítel přiletí blíž */ priletne: 0.55, /** náskok formace, ve které svaz už letí */ zvyk: 1.06 }
/** Jak dobře se svazu z místa bojuje: co ubere cíli proti tomu, co dostane. Jednotka je cena trupu. */
const skore = (b: Bojiste, s: Svaz, n: number, x: number, z: number, hladina: Hladina, formace: Formace, postoj: Postoj, cil: string | null) =>
  VAHY_MISTA.priletne * skoreProti(b, b.oni, s, n, x, z, hladina, formace, postoj, cil) + (1 - VAHY_MISTA.priletne) * skoreProti(b, b.ted, s, n, x, z, hladina, formace, postoj, cil)
function skoreProti(b: Bojiste, oni: Svaz[], s: Svaz, n: number, x: number, z: number, hladina: Hladina, formace: Formace, postoj: Postoj, cil: string | null): number {
  const poloha: Vec3 = [x, hladina * VYSKA_HLADINY, z]
  const dostrel = dosah(s) || 1
  let ja: Svaz = { ...s, poloha, hladina, formace }, naCil = 0, jiny = 0, dostanu = 0
  const c = cil ? oni.findIndex((o) => o.id === cil) : -1, kam = c >= 0 ? oni[c] : oni.reduce<Svaz | null>((a, o) => (!a || vzdal(o, ja) < vzdal(a, ja) ? o : a), null)
  if (kam) ja = { ...ja, celo: kSobe(poloha, kam.poloha) }
  oni.forEach((o, i) => {
    // tlak() počítá i s příštím doletem; tady jde o to, kdo opravdu dostřelí odtud, s rezervou na drobné uhnutí
    const dal = vzdal(ja, o) / (dostrel * HLADINY_DATA[o.hladina].naMe), rana = (dal > 1 ? 0.25 : dal > 0.94 ? 0.6 : 1) * Math.min(tlak(ja, n, o), b.n[i] * TRIDY[o.trida].trup) * cena(o) / TRIDY[o.trida].trup * (o.vlajkova ? 1.3 : 1)
    if (i === c) naCil = rana; else if (rana > jiny) jiny = rana
    dostanu += tlak(o, b.n[i], ja)
  })
  const u = postoj === 'utok'
  if (c < 0) { naCil = jiny; jiny = 0 }
  return (VAHY_MISTA.cil * naCil + VAHY_MISTA.jiny * jiny) * (u ? UTOK.palba : 1) - VAHY_MISTA.dostanu * dostanu * (u ? UTOK.dostava : 1) * cena(s) / TRIDY[s.trida].trup
}

// ---------------------------------------------------------------- překlad

interface Kdo { b: Bojiste; navic: Navic }
const zasahy = (k: Kdo, s: Svaz) => k.navic.zasahy?.[s.id] ?? null
const sKouskem = (k: Kdo, s: Svaz) => !!s.kousek && !s.kousekPouzit && !!k.navic.kousky?.includes(s.id)
const uprav = (k: Kdo, s: Svaz, z: Partial<Rozkaz>): Rozkaz => slozit(k.b.p, s, rozkaz(s, { ...z, zasah: zasahy(k, s), ...(sKouskem(k, s) ? { kousek: true } : {}) }))
const kouskem = (k: Kdo, s: Svaz) => sKouskem(k, s) && s.kousek === 'prulet'

/** Nejlepší formace a postoj na daném místě. Bez nepřítele na dohled zůstane ta dnešní. */
function postavSe(k: Kdo, s: Svaz, x: number, z: number, hladina: Hladina, cil: string | null, postoje: Postoj[], dolet: number): { formace: Formace; postoj: Postoj } {
  let v = { formace: s.formace, postoj: 'drzet' as Postoj }, nej = -Infinity
  const n = zivych(s)
  for (const formace of [s.formace, ...FORMACE_VSE.filter((f) => f !== s.formace)]) {
    if (dosahLetu(s, formace, zasahy(k, s), hladina, kouskem(k, s)) < dolet - 1) continue
    for (const postoj of postoje) {
      const q = skore(k.b, s, n, x, z, hladina, formace, postoj, cil), w = formace === s.formace ? q + Math.abs(q) * (VAHY_MISTA.zvyk - 1) : q
      if (w > nej + 1e-6) { nej = w; v = { formace, postoj } }
    }
  }
  return v
}

/** Držet: křídlo se posune jako celek, svazy si nechají rozestupy a nikdo nikoho nepředběhne. */
function drzet(k: Kdo, m: Svaz[], kam: Misto | null): Rozkaz[] {
  const c = stred(m), dx = kam ? kam.x - c.x : 0, dz = kam ? kam.z - c.z : 0, dh = kam ? kam.hladina - c.hladina : 0, D = delka(dx, dz)
  const hl = (s: Svaz) => Math.max(-1, Math.min(1, s.hladina + dh)) as Hladina
  // tempo nejpomalejšího
  const t = D < 1 ? 1 : Math.min(1, ...m.map((s) => dosahLetu(s, s.formace, zasahy(k, s), hl(s), kouskem(k, s)) / D))
  const mista = m.map((s) => {
    let ox = s.poloha[0] - c.x, oz = s.poloha[2] - c.z
    const o = delka(ox, oz)
    // kdo se příliš zatoulal, přitáhne se ke křídlu
    if (kam && o > 320) { ox *= 320 / o; oz *= 320 / o }
    return { x: c.x + dx * t + ox, z: c.z + dz * t + oz }
  })
  if (kam && dh) rozestup(m, mista, m.map(hl))
  return m.map((s, i) => {
    const q = mista[i], draha = delka(q.x - s.poloha[0], q.z - s.poloha[2]), stoji = !kam || (draha < 4 && hl(s) === s.hladina), f = postavSe(k, s, q.x, q.z, hl(s), null, ['drzet'], stoji ? 0 : draha)
    return uprav(k, s, { kam: stoji ? null : { ...q, hladina: hl(s) }, formace: f.formace, postoj: 'drzet' })
  })
}
/** Rozsune místa ve stejné hladině, aby se svazy nemačkaly. */
function rozestup(m: Svaz[], mista: { x: number; z: number }[], h: Hladina[]) {
  for (let i = 0; i < 24; i++) {
    let klid = true
    for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) if (h[a] === h[b]) {
      const min = (polomerSvazu(m[a].trida, zivych(m[a])) + polomerSvazu(m[b].trida, zivych(m[b]))) * 0.87
      let dx = mista[b].x - mista[a].x, dz = mista[b].z - mista[a].z, d = delka(dx, dz)
      if (d >= min) continue
      if (d < 1) { dx = m[b].poloha[0] >= m[a].poloha[0] ? 1 : -1; dz = 0; d = 1 }
      const q = (min - d) / d * 0.52
      mista[a].x -= dx * q; mista[a].z -= dz * q; mista[b].x += dx * q; mista[b].z += dz * q
      klid = false
    }
    if (klid) return
  }
}

/** Hladina, do které svaz při obchvatu míří. Kdo do jiné hladiny nedostřelí, jde do boku. */
function hladinaObchvatu(s: Svaz, cil: Hladina, odkud: 'shora' | 'zdola' | 'zboku'): Hladina {
  const h = cil + (odkud === 'shora' ? 1 : odkud === 'zdola' ? -1 : 0)
  return Math.abs(h) > 1 || nejdal(s) < VYSKA_HLADINY * 1.12 ? cil : (h as Hladina)
}
/** Udeřit a obejít: každý svaz na svou vzdálenost, křídlo dorazí pohromadě. */
function najet(k: Kdo, m: Svaz[], cil: string, odkud: 'shora' | 'zdola' | 'zboku' | null): Rozkaz[] {
  const i = k.b.oni.findIndex((o) => o.id === cil), priletne = k.b.oni[i], ted = k.b.ted[i], st = stred(m)
  // míří se doprostřed mezi místo, kde cíl je, a kde nejspíš bude: dostřelí se na něj, ať letí, nebo stojí
  const c: Svaz = { ...priletne, poloha: [(priletne.poloha[0] + ted.poloha[0]) / 2, priletne.poloha[1], (priletne.poloha[2] + ted.poloha[2]) / 2] }
  const ax = st.x - c.poloha[0], az = st.z - c.poloha[2], al = delka(ax, az) || 1
  /** po které straně osy naše flotila – cíl křídlo stojí: odtud jde do boku */
  const strana = Math.sign((k.b.nase[0] - c.poloha[0]) * az - (k.b.nase[2] - c.poloha[2]) * ax) || 1
  const cile = m.map((s) => {
    const n = zivych(s), d = dosah(s), hl = odkud ? hladinaObchvatu(s, c.hladina, odkud) : s.hladina, bok = odkud === 'zboku' || (odkud && hl === c.hladina), dh = Math.abs(hl - c.hladina) * VYSKA_HLADINY
    // vlastní úhel svazu zpola srovnaný s křídlem, ať přijde z jedné strany, ale neseběhne se do bodu
    let ux = (s.poloha[0] - c.poloha[0]) * 0.5 + ax / al * delka(s.poloha[0] - c.poloha[0], s.poloha[2] - c.poloha[2]) * 0.5, uz = (s.poloha[2] - c.poloha[2]) * 0.5 + az / al * delka(s.poloha[0] - c.poloha[0], s.poloha[2] - c.poloha[2]) * 0.5
    const l = delka(ux, uz) || 1
    ux /= l; uz /= l
    if (bok) { const q = c.celo, px = -q[2] * strana, pz = q[0] * strana, w = (ux * px + uz * pz) >= -0.2 ? 1 : -1; ux = px * w * 0.95 + ux * 0.3; uz = pz * w * 0.95 + uz * 0.3; const o = delka(ux, uz); ux /= o; uz /= o }
    let nej = -Infinity, v = { x: s.poloha[0], z: s.poloha[2], formace: s.formace, postoj: 'utok' as Postoj, hl, r: 0 }
    const nejvys = odkud && dh ? 285 : Infinity
    for (const dil of [0.45, 0.6, 0.75, 0.9]) {
      const vod = Math.min(nejvys, Math.max(s.trida === 'stihaci' ? 25 : 60, Math.sqrt(Math.max(0, (d * dil) ** 2 - dh * dh)))), x = c.poloha[0] + ux * vod, z = c.poloha[2] + uz * vod
      for (const formace of FORMACE_VSE) for (const postoj of ['utok', 'drzet'] as Postoj[]) {
        const q = skore(k.b, s, n, x, z, hl, formace, postoj, cil), w = formace === s.formace ? q + Math.abs(q) * (VAHY_MISTA.zvyk - 1) : q
        if (w > nej + 1e-6) { nej = w; v = { x, z, formace, postoj, hl, r: vod } }
      }
    }
    return v
  })
  rozestup(m, cile, cile.map((v) => v.hl))
  // kolik kol k místu zbývá: rychlí počkají na pomalé mimo dostřel, ať křídlo udeří naráz
  const zbyva = m.map((s, i) => delka(cile[i].x - s.poloha[0], cile[i].z - s.poloha[2])), leti = m.map((s, i) => dosahLetu(s, 'kuzel', zasahy(k, s), cile[i].hl, kouskem(k, s)) || 1)
  const kol = Math.max(...m.map((_, i) => Math.ceil(Math.max(0, zbyva[i] - 40) / leti[i])), 1)
  return m.map((s, i) => {
    const v = cile[i], dolet = dosahLetu(s, v.formace, zasahy(k, s), v.hl, kouskem(k, s))
    if (kol === 1 || zbyva[i] <= 1) {
      // dál než dolétne ve své bojové formaci: rozhodne se podle místa, kam opravdu dolétne
      if (dolet >= zbyva[i] - 30) return uprav(k, s, { kam: { x: v.x, z: v.z, hladina: v.hl }, formace: v.formace, postoj: v.postoj, cil })
      const q = orizniKam(s, { x: v.x, z: v.z, hladina: v.hl }, v.formace, zasahy(k, s), kouskem(k, s)), f = postavSe(k, s, q.x, q.z, v.hl, cil, ['utok', 'drzet'], delka(q.x - s.poloha[0], q.z - s.poloha[2]))
      return uprav(k, s, { kam: { x: v.x, z: v.z, hladina: v.hl }, ...f, cil })
    }
    const u = Math.max(0, zbyva[i] - (kol - 1) * letZaKolo(s.trida, 'kuzel', null, s.vylepseni, false, s.vyzbroj) * 0.92) / zbyva[i], x = s.poloha[0] + (v.x - s.poloha[0]) * u, z = s.poloha[2] + (v.z - s.poloha[2]) * u
    const q = orizniKam(s, { x, z, hladina: v.hl }, 'kuzel', zasahy(k, s), kouskem(k, s)), f = postavSe(k, s, q.x, q.z, v.hl, cil, ['drzet', 'utok'], delka(q.x - s.poloha[0], q.z - s.poloha[2]))
    return uprav(k, s, { kam: q, ...f, cil })
  })
}
/** Krýt: nejdřív vlajková, pak nejsilnější svazy krytého křídla, každému nejbližší volný ochránce. */
function kryt(k: Kdo, m: Svaz[], chranene: Svaz[]): Rozkaz[] {
  const volni = m.slice(), kdo = new Map<string, string>(), koho = chranene.slice().sort(silnejsi)
  // flak patří nejdřív; až dojde, stojí i ostatní
  for (let i = 0; volni.length; i++) {
    const c = koho[i % koho.length], v = volni.slice().sort((a, b) => Number(b.trida === 'fregaty') - Number(a.trida === 'fregaty') || vzdal(a, c) - vzdal(b, c) || (a.id < b.id ? -1 : 1))[0]
    kdo.set(v.id, c.id); volni.splice(volni.indexOf(v), 1)
  }
  return m.map((s) => {
    const c = chranene.find((x) => x.id === kdo.get(s.id))!
    // daleko od krytého se letí rychle, u něj stojí koule a její flak
    return uprav(k, s, { postoj: 'kryt', kryje: c.id, formace: vzdal(s, c) > dosahLetu(s, 'koule', null, c.hladina) + 100 ? 'rozptyl' : 'koule' })
  })
}
/** Stáhnout: od nepřítele a k vlastnímu kraji; na kraji už se jen drží v kouli. */
function stahnout(k: Kdo, m: Svaz[]): Rozkaz[] {
  const dom = k.b.p.strana === 'hrac' ? 1 : -1
  return m.map((s) => {
    if (s.poloha[2] * dom > BOJISTE - 40) return uprav(k, s, { formace: 'koule', postoj: 'drzet' })
    const r = ustup(k.b.p, s)
    // v misi bez nepřítele poblízku prostě domů
    return uprav(k, s, { ...r, kam: r.kam && r.kam.z * dom < s.poloha[2] * dom - 60 ? { ...r.kam, z: s.poloha[2] } : r.kam })
  })
}

function prelozKridlo(k: Kdo, kridla: Kridlo[], m: Svaz[], z: Zamysl): Rozkaz[] {
  const p = k.b.p
  if (z.typ === 'drzet') return drzet(k, m, z.kam)
  if (z.typ === 'stahnout') return stahnout(k, m)
  if (z.typ === 'kryt') {
    const ch = p.moji.filter((s) => kridla.find((q) => q.id === z.koho)?.svazy.includes(s.id))
    return ch.length ? kryt(k, m, ch) : drzet(k, m, null)
  }
  const sekce = p.stav.stanice.sekce.find((q) => q.id === z.cil)
  if (sekce) return m.map((s) => uprav(k, s, naSekci(p, s, sekce)))
  return najet(k, m, z.cil, z.typ === 'obejit' ? z.odkud : null)
}
/** Společný základ kola: pohled strany, domněnka o soupeři a rozkazy transportů. Drahé je jen tohle, záměry už ne. */
interface Zaklad { zamery: Zamer[] | undefined; p: Prehled; b: Bojiste; transporty: Rozkaz[] }
const MEZI = new WeakMap<StavBitvy, Partial<Record<Strana, Zaklad>>>()
function zaklad(skutecny: StavBitvy, strana: Strana, zamery?: Zamer[]): Zaklad {
  const uz = MEZI.get(skutecny) ?? {}
  if (!uz[strana] || uz[strana]!.zamery !== zamery) {
    const zname = new Map((zamery ?? []).flatMap((z): [string, Rozkaz][] => (z.znamy && z.rozkaz ? [[z.svaz, z.rozkaz]] : [])))
    const stav = coVidi(skutecny, strana), p = prehled(stav, strana, null, domnenky(stav, strana).map((r) => zname.get(r.svaz) ?? r))
    uz[strana] = { zamery, p, b: bojiste(p), transporty: p.moji.some((s) => s.trida === 'transporty') ? doktrina(p).filter((r) => p.moji.some((s) => s.id === r.svaz && s.trida === 'transporty')) : [] }
    MEZI.set(skutecny, uz)
  }
  return uz[strana]!
}
/**
 * Rozkazy všech bojeschopných svazů strany v pořadí, v jakém jsou ve stavu. `hotove` = svazy se zámečkem, jejich rozkaz projde beze změny.
 * Křídlo bez záměru drží místo. Transporty letí svou cestou.
 */
export function prelozit(stav: StavBitvy, strana: Strana, kridla: Kridlo[], zamysly: Zamysly, hotove: Rozkaz[] = [], navic: Navic = {}): Rozkaz[] {
  const { p, b, transporty } = zaklad(stav, strana, navic.zamery), k: Kdo = { b, navic }, plan = new Map<string, Rozkaz>(), vse = doplnKridla(p.stav, strana, kridla)
  for (const r of transporty) plan.set(r.svaz, r)
  for (const q of vse) {
    const m = p.moji.filter((s) => q.svazy.includes(s.id))
    if (m.length) for (const r of prelozKridlo(k, vse, m, platny(p.stav, strana, vse, q.id, zamysly[q.id], () => p))) { const s = m.find((x) => x.id === r.svaz)!; plan.set(r.svaz, r.postoj === 'kryt' ? r : mimoMiny(p, s, r)) }
  }
  for (const r of hotove) if (plan.has(r.svaz)) plan.set(r.svaz, r)
  return p.moji.map((s) => plan.get(s.id) ?? rozkaz(s, { formace: s.formace }))
}

// ---------------------------------------------------------------- návrh štábu

/** Záměry, které má u křídla smysl zkusit. První je základní. */
function napady(p: Prehled, kridla: Kridlo[], q: Kridlo): Zamysl[] {
  const { stav, strana } = p, m = p.moji.filter((s) => q.svazy.includes(s.id)), ven: Zamysl[] = []
  if (!m.length) return ven
  const cile = p.cizi.map((c) => ({ c, v: m.reduce((a, s) => a + chut(p, s, c), 0) })).sort((a, b) => b.v - a.v || (a.c.id < b.c.id ? -1 : 1)).map((x) => x.c)
  const linie = kridla.find((x) => x.id === 'linie' && x !== q)
  if (q.id === 'clona' && linie) ven.push({ typ: 'kryt', koho: 'linie' })
  for (const c of cile.slice(0, 3)) ven.push({ typ: 'uder', cil: c.id })
  for (const c of cile.slice(0, 2)) for (const odkud of c.hladina === 1 ? ['zdola'] as const : c.hladina === -1 ? ['shora'] as const : ['shora', 'zdola'] as const) if (m.some((s) => nejdal(s) > 230)) ven.push({ typ: 'obejit', cil: c.id, odkud })
  if (cile.length && m.every((s) => nejdal(s) <= 260)) ven.push({ typ: 'obejit', cil: cile[0].id, odkud: 'zboku' })
  ven.push({ typ: 'drzet', kam: null })
  if (q.id === 'uder' && linie && m.some((s) => s.trida === 'stihaci')) ven.push({ typ: 'kryt', koho: 'linie' })
  if (stav.stanice.rezim !== 'zadna' && !(stav.stanice.rezim === 'pevnost' && stav.stanice.drzi !== strana)) { const c = stred(m), l = delka(c.x, c.z) || 1; if (l > 140) ven.push({ typ: 'drzet', kam: { x: c.x / l * 140, z: c.z / l * 140, hladina: 0 } }) }
  if (stav.stanice.rezim === 'pevnost' && stav.stanice.drzi === druha(strana)) { const s = sekceNaRade(p, m.slice().sort(silnejsi)[0]); if (s) ven.unshift({ typ: 'uder', cil: s.id }) }
  // mise: dojít do průchodu, nebo zůstat u transportů
  for (const { d } of doprovody(stav.mise).slice(0, 1)) if (strana === 'hrac') {
    if (m.some((s) => d.svazy.includes(s.id))) ven.push({ typ: 'drzet', kam: { x: d.kam.x, z: d.kam.z, hladina: d.kam.hladina } })
    const t = p.moji.filter((s) => s.trida === 'transporty')
    if (t.length) { const c = stred(t); ven.push({ typ: 'drzet', kam: { ...c, z: c.z - 90 } }) }
  }
  if (cile.length) ven.push({ typ: 'stahnout' })
  return ven
}
/** Jeden krok vpřed celou flotilou, dokud se na sebe nedostřelí: sestava se nerozpadne a křídla nenaletí po jednom. */
function pochod(p: Prehled, kridla: Kridlo[]): Zamysly {
  const zive = p.moji.filter((s) => s.trida !== 'transporty'), v = zive.slice().sort(silnejsi)[0], b = bojiste(p), oni = b.oni.reduce((a, o, i) => [a[0] + o.poloha[0] / b.oni.length, a[1] + o.poloha[2] / b.oni.length * (i < 0 ? 0 : 1)], [0, 0])
  const krok = Math.min(...zive.map((s) => dosahLetu(s, s.formace, null, s.hladina))) * (p.stav.kolo === 1 ? 0.98 : 0.8), dx = oni[0] - v.poloha[0], dz = oni[1] - v.poloha[2], l = delka(dx, dz) || 1, ux = Math.max(-0.4, Math.min(0.4, dx / l)), ven: Zamysly = {}
  for (const q of kridla) { const m = p.moji.filter((s) => q.svazy.includes(s.id)); if (m.length) { const c = stred(m); ven[q.id] = { typ: 'drzet', kam: { x: Math.round(c.x + ux * krok), z: Math.round(c.z + Math.sign(dz) * Math.sqrt(1 - ux * ux) * krok), hladina: c.hladina } } } }
  return ven
}
/** Kolik kol nanečisto smí návrh přehrát. */
export const POKUSU = 26
/** Co by třemi rozhodnutími udělal štáb. Zkouší záměry nanečisto, takže trvá déle než překlad (do 30 přehraných kol). */
export function navrhniZamysly(stav: StavBitvy, strana: Strana, kridla: Kridlo[], pokusu = POKUSU): Zamysly {
  const g = navrhuj(stav, strana, kridla, pokusu)
  for (;;) { const k = g.next(); if (k.done) return k.value }
}
/** Totéž po částech, aby obraz neškubal. Výsledek je stejný. */
export async function navrhniPoCastech(stav: StavBitvy, strana: Strana, kridla: Kridlo[], pokusu = POKUSU, ms = 10): Promise<Zamysly> {
  const g = navrhuj(stav, strana, kridla, pokusu)
  for (let od = performance.now(); ;) {
    const k = g.next()
    if (k.done) return k.value
    if (performance.now() - od > ms) { await new Promise((f) => setTimeout(f, 0)); od = performance.now() }
  }
}
/** Ocenění rozkazů stejnou mírou, jakou se řídí štáb. */
function soudce(p: Prehled): (r: Rozkaz[]) => number {
  const proti = druha(p.strana), model = doktrina(prehled(p.stav, proti, 'utocny', domnenky(p.stav, proti)), STYLY.utocny)
  return (r) => hodnota(spocti(p.stav, [...r, ...model], { zaznam: false, odhad: true }).po, p.strana, p.stav.kolo >= p.stav.maxKol)
}
function* navrhuj(stav: StavBitvy, strana: Strana, kridla0: Kridlo[], pokusu: number): Generator<void, Zamysly> {
  const { p } = zaklad(stav, strana), kridla = doplnKridla(p.stav, strana, kridla0), moznosti = kridla.map((q) => napady(p, kridla, q))
  if (priblizuje(p)) return pochod(p, kridla)
  let plan: Zamysly = Object.fromEntries(kridla.flatMap((q, i) => (moznosti[i][0] ? [[q.id, moznosti[i][0]]] : [])))
  if (!p.cizi.length && p.stav.stanice.rezim !== 'pevnost') return plan
  const soud = soudce(p), zkus = (z: Zamysly) => { pokusu--; return soud(prelozit(stav, strana, kridla, z)) }
  let nej = zkus(plan)
  yield
  // po křídlech dokola, dokud se něco lepší
  for (let kolo = 0, zmena = true; zmena && kolo < 3 && pokusu > 0; kolo++) {
    zmena = false
    for (let i = 0; i < kridla.length; i++) for (const z of moznosti[i]) {
      if (pokusu <= 0 || z === plan[kridla[i].id]) continue
      const q = { ...plan, [kridla[i].id]: z }, v = zkus(q)
      yield
      if (v > nej + 1) { nej = v; plan = q; zmena = true }
    }
  }
  return plan
}
/** Třetí rozhodnutí kola: komu dát zásah velení nebo povolit kousek. Prázdné = nikomu, nevyplatí se. */
export function navrhniNavic(stav: StavBitvy, strana: Strana, kridla: Kridlo[], zamysly: Zamysly, pokusu = 14): Navic {
  const { p } = zaklad(stav, strana)
  if (priblizuje(p) || !p.cizi.length) return {}
  const soud = soudce(p), zkus = (n: Navic) => soud(prelozit(stav, strana, kridla, zamysly, [], n))
  let v: Navic = {}, nej = zkus(v), body = stav.veleni[strana]
  const meritko = p.moji.reduce((a, s) => a + s.lode.length * cena(s), 0), konec = Math.max(0, 1 - (stav.kolo - 1) / 6)
  const m = p.moji.filter((s) => s.trida !== 'transporty' && p.cizi.some((c) => vzdal(s, c) < nejdal(c) + 300)).sort((a, b) => zivych(b) * cena(b) - zivych(a) * cena(a))
  const nabidka: { n: (v: Navic) => Navic; cena: number; prah: number }[] = []
  for (const s of m) if (s.moralka < 35) nabidka.push({ n: (x) => ({ ...x, zasahy: { ...x.zasahy, [s.id]: 'vzpruha' } }), cena: ZASAHY.vzpruha.cena, prah: 0 })
  for (const s of m) if (s.kousek && !s.kousekPouzit) nabidka.push({ n: (x) => ({ ...x, kousky: [...(x.kousky ?? []), s.id] }), cena: 0, prah: meritko * 0.02 * (0.3 + konec) })
  for (const s of m.slice(0, 5)) for (const z of ['soustredit', 'rozevrit'] as Zasah[]) nabidka.push({ n: (x) => ({ ...x, zasahy: { ...x.zasahy, [s.id]: z } }), cena: ZASAHY[z].cena, prah: 0 })
  for (const x of nabidka) {
    if (pokusu-- <= 0) break
    if (x.cena > body) continue
    const q = x.n(v), h = zkus(q)
    if (h > nej + x.prah + 1) { nej = h; body -= x.cena; v = q }
  }
  return v
}

// ---------------------------------------------------------------- odhad po křídlech

/**
 * Dopad kola po křídlech hráče, sečtený z živého odhadu svazů. `hrozba` = id nepřítele, který křídlu nejvíc hrozí ze slabé strany.
 * Úbytek trupu sekcí stanice se do `znicim` nepočítá, není to počet lodí. `svazy` = už spočítaný odhad, ať se kolo nepřehrává dvakrát.
 */
export function odhadKridel(stav: StavBitvy, kridla: Kridlo[], rozkazy: Rozkaz[], zamery: Zamer[], svazy: Record<string, Odhad> = odhad(stav, rozkazy, zamery)): OdhadKridla[] {
  return kridla.map((q) => {
    const o = q.svazy.flatMap((id) => (svazy[id] ? [svazy[id]] : [])), sekce = new Set(stav.stanice.sekce.map((s) => s.id))
    const soucet = (a: [number, number][]): [number, number] => [a.reduce((x, y) => x + y[0], 0), a.reduce((x, y) => x + y[1], 0)]
    const h = o.filter((x) => x.hrozba).sort((a, b) => b.ztratim[1] - a.ztratim[1] || (a.svaz < b.svaz ? -1 : 1))[0]
    return { kridlo: q.id, ztratim: soucet(o.map((x) => x.ztratim)), znicim: soucet(o.map((x) => (x.zasahnu && sekce.has(x.zasahnu.na) ? [0, 0] : x.znicim))), hrozba: h?.hrozba?.od ?? null, vDosahu: o.some((x) => x.vDosahu) }
  })
}
