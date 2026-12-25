/** Soupeř a hráčův štáb. Čisté deterministické funkce: stejný stav = stejný plán. */
import { TRIDY, ZASAHY } from '../jadro/data'
import { orizniKam } from '../jadro/geometrie'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
import { novaBitva } from '../jadro/nova'
import { spocti, vBoji, vychoziRozkaz } from '../jadro/kolo'
import type { Obtiznost, Rozkaz, StavBitvy, Strana, Svaz, Zamer } from '../jadro/typy'
import { cena, hodnota, VAHY, vzdal } from './sila'
import { doktrina, domnenky, moznost, prehled, ZASAHY_ZKUS, type Povaha, type Styl } from './taktika'

const POVAHY: Povaha[] = ['utocny', 'opatrny', 'obchvatny']
export const povaha = (seed: number, strana: Strana): Povaha => POVAHY[smichej(seed, strana === 'hrac' ? 311 : 733) % 3]

/** pokusu = kolik nanečisto přehraných kol; chyby = podíl svazů s náhodným nápadem */
export interface Usili { pokusu: number; zasahy: boolean; chyby: number; styly: boolean }
export const USILI: Record<Obtiznost, Usili> = {
  lehka: { pokusu: 0, zasahy: false, chyby: 0.25, styly: false },
  stredni: { pokusu: 45, zasahy: true, chyby: 0, styly: true },
  tezka: { pokusu: 110, zasahy: true, chyby: 0, styly: true },
}
const VSECHNY_STYLY: Styl[] = [
  { tempo: 'utok', kridel: 1, odstup: 0.5 }, { tempo: 'sevrene', kridel: 2, odstup: 0.62 }, { tempo: 'cekat', kridel: 1, odstup: 0.8 },
  { tempo: 'utok', kridel: 3, odstup: 0.62 }, { tempo: 'sevrene', kridel: 0, odstup: 0.7 },
]

export interface Volby { usili?: Partial<Usili>; obtiznost?: Obtiznost; povaha?: Povaha; pevne?: Rozkaz[]; /** pro měření: upraví nebo zakáže nápad */ filtr?: (r: Rozkaz, s: Svaz) => Rozkaz; vahy?: Partial<typeof VAHY> }
/** Společné jádro soupeře i štábu: vybere styl, pak zlepšuje plán po jednom svazu na nečisto. */
export function promysli(stav: StavBitvy, strana: Strana, o: Volby = {}): Rozkaz[] {
  const u = { ...USILI[o.obtiznost ?? stav.obtiznost], ...o.usili }, f = (x: Rozkaz) => (o.filtr ? o.filtr(x, stav.svazy.find((s) => s.id === x.svaz)!) : x)
  const r = nahoda(smichej(smichej(stav.seed, stav.kolo * 31 + 5), strana === 'hrac' ? 1 : 2))
  const ciziA = domnenky(stav, strana), moje = o.povaha ?? povaha(stav.seed, strana)
  const p = prehled(stav, strana, moje, ciziA)
  if (!p.moji.length) return []
  const pevne = new Map((o.pevne ?? []).map((x) => [x.svaz, x]))
  const uprav = (a: Rozkaz[]) => a.map((x) => pevne.get(x.svaz) ?? f(x))
  let plan = uprav(doktrina(p))
  if (!p.cizi.length) return plan
  const volne = p.moji.map((_, i) => i).filter((i) => !pevne.has(p.moji[i].id))
  if (u.chyby) plan = plan.map((x, i) => (volne.includes(i) && r() < u.chyby ? f(moznost(p, p.moji[i], x, r)) : x))
  if (!volne.length || !u.pokusu) return plan

  const posledni = stav.kolo >= stav.maxKol, vahy = { ...VAHY, ...o.vahy }
  // jak se nejspíš zachová protivník: kdo dosud stál, bude stát, jinak půjde po svém nejlepším cíli
  const proti = strana === 'hrac' ? 'souper' : 'hrac'
  const model = stojiNaMiste(stav, proti) ? p.cizi.map((s) => vychoziRozkaz(stav, s.id)) : doktrina(prehled(stav, proti, 'utocny', domnenky(stav, proti)), VSECHNY_STYLY[0])
  p.kde = prehled(stav, strana, moje, model).kde
  plan = uprav(doktrina(p))
  const nadseni = p.moji.reduce((a, s) => a + s.lode.length * cena(s), 0) / 100
  let zbyva = u.pokusu
  const ohodnot = (x: Rozkaz[]) => { zbyva--; return hodnota(spocti(stav, [...x, ...model], { zaznam: false, odhad: true }).po, strana, posledni, vahy) + sklon(moje, p.moji, x) * nadseni }
  const cenaPlanu = (x: Rozkaz[]) => x.reduce((a, y) => a + (y.zasah ? ZASAHY[y.zasah].cena : 0), 0)
  let nej = ohodnot(plan)
  // povaha má malý náskok, aby se velitelé lišili, ale zjevně lepší styl zvítězí
  if (u.styly) for (const st of VSECHNY_STYLY) {
    const zkus = uprav(doktrina(p, st)), v = ohodnot(zkus) - 150
    if (v > nej) { nej = v; plan = zkus }
  }
  for (let k = 0; zbyva > 0 && k < 400; k++) {
    const i = volne[k % volne.length], zkus = plan.slice()
    zkus[i] = f(u.zasahy && r() < 0.25 ? sZasahem(p.moji[i].moralka, plan[i], r) : moznost(p, p.moji[i], plan[i], r))
    if (cenaPlanu(zkus) > stav.veleni[strana]) continue
    if (zkus[i].kam) zkus[i] = { ...zkus[i], kam: orizniKam(p.moji[i], zkus[i].kam!, zkus[i].formace, zkus[i].zasah) }
    const v = ohodnot(zkus)
    if (v > nej) { nej = v; plan = zkus }
  }
  return plan
}
/** Osobitost: o kolik procent flotily si velitel nadhodnotí plán, který je mu po chuti. */
function sklon(kdo: Povaha, moji: Svaz[], plan: Rozkaz[]): number {
  let v = 0
  plan.forEach((r, i) => {
    if (kdo === 'obchvatny') v += r.kam && r.kam.hladina !== 0 && moji[i].trida !== 'bitevni' ? 0.8 : 0
    else if (kdo === 'utocny') v += r.postoj === 'utok' ? 0.8 : r.postoj === 'ustup' ? -1 : 0
    else v += r.postoj === 'drzet' || r.postoj === 'kryt' ? 0.6 : r.formace === 'koule' ? 0.4 : 0
  })
  return (v / plan.length) * 6
}
/** Pozoruje protivníka: když se od začátku bitvy skoro nehnul, bere ho jako stojící terč. */
function stojiNaMiste(stav: StavBitvy, strana: Strana): boolean {
  if (stav.kolo < 2) return false
  const sestava = stav.svazy.filter((s) => s.strana === 'hrac' && s.prilet === 0).map((s) => s.trida)
  const start = new Map(novaBitva({ velikost: stav.velikost, obtiznost: stav.obtiznost, seed: stav.seed, sestava }).svazy.map((s) => [s.id, s]))
  let uslo = 0, mohlo = 0
  for (const s of stav.svazy) {
    const z = start.get(s.id)
    if (!z || s.strana !== strana || s.stav !== 'boj' || s.prilet > 0) continue
    uslo += vzdal(s, z); mohlo += TRIDY[s.trida].let
  }
  return mohlo > 0 && uslo < mohlo * 0.2
}
function sZasahem(moralka: number, r0: Rozkaz, r: Nahoda): Rozkaz {
  if (r0.zasah && r() < 0.5) return { ...r0, zasah: null }
  const z = moralka < 40 && r() < 0.5 ? 'vzpruha' : ZASAHY_ZKUS[Math.floor(r() * (moralka < 65 ? 4 : 3))]
  return { ...r0, zasah: z }
}

/** Rozkazy pro všechny bojeschopné svazy strany. Nezná rozkazy protivníka, jen se dohaduje. */
export function naplanuj(stav: StavBitvy, strana: Strana): Rozkaz[] { return promysli(stav, strana) }

/** Návrh štábu: rozkazy hráče platí, zbytek se jim přizpůsobí. */
export function poradit(stav: StavBitvy, hotove: Rozkaz[]): Rozkaz[] {
  return promysli(stav, 'hrac', { obtiznost: 'stredni', pevne: hotove })
}

const UTAJENI: Record<Obtiznost, (n: number) => number> = { lehka: () => 0, stredni: (n) => (n >= 7 ? 2 : n >= 3 ? 1 : 0), tezka: (n) => Math.max(n > 1 ? 1 : 0, Math.round(n / 3)) }
/** Co hráč vidí z plánu soupeře. Utajený bývá spíš obchvat než hlavní linie. */
export function zamery(stav: StavBitvy, rozkazy: Rozkaz[]): Zamer[] {
  const r = nahoda(smichej(smichej(stav.seed, stav.kolo * 53 + 11), 9))
  const moji = stav.svazy.filter((s) => s.strana === 'souper' && vBoji(s, stav.kolo))
  const podle = new Map(rozkazy.map((x) => [x.svaz, x]))
  const zajimavost = (id: string) => {
    const s = moji.find((x) => x.id === id)!, x = podle.get(id)
    let v = r() * 0.9
    if (x?.kam) v += Math.min(1, Math.hypot(x.kam.x - s.poloha[0], x.kam.z - s.poloha[2]) / 300) * 0.6 + (x.kam.hladina !== s.hladina ? 0.9 : 0)
    if (x?.kam && x.kam.hladina !== 0) v += 0.4
    if (x?.zasah === 'plnyTah') v += 0.6
    if (s.trida === 'bitevni') v -= 0.8
    if (s.vlajkova) v -= 0.5
    if (x?.postoj === 'ustup') v -= 0.4
    return v
  }
  const tajne = new Set(moji.map((s) => ({ id: s.id, v: zajimavost(s.id) })).sort((a, b) => b.v - a.v).slice(0, UTAJENI[stav.obtiznost](moji.length)).map((x) => x.id))
  return moji.map((s) => ({ svaz: s.id, znamy: !tajne.has(s.id) && podle.has(s.id), rozkaz: tajne.has(s.id) ? null : podle.get(s.id) ?? null }))
}
