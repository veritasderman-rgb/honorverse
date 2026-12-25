/** Soupeř a hráčův štáb. Čisté deterministické funkce: stejný stav = stejný plán. */
import { PASMO, TRIDY, ZASAHY } from '../jadro/data'
import { letiPruletem, orizniKam } from '../jadro/geometrie'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
import { spocti, vBoji, vychoziRozkaz } from '../jadro/kolo'
import { coVidi } from '../jadro/videni'
import type { Obtiznost, Rozkaz, StavBitvy, Strana, Svaz, Zamer } from '../jadro/typy'
import { cena, hodnota, VAHY, vzdal, zivych } from './sila'
import { drziSestavu, rozkazySestavy } from '../jadro/sestavy'
import { dosah } from './zbrane'
import { cile, doktrina, domnenky, mista, moznost, prehled, raneny, sKouskem, ustup, zaOstatni, ZASAHY_ZKUS, type Povaha, type Prehled, type Styl } from './taktika'
import { letoraFlotily, obecna, povaha } from './velitele'
export { povaha }
import { mimoMiny, priblizuje } from './priblizeni'
export { rozestavSoupere, volbaRozestaveni } from './priblizeni'

/** pokusu = kolik nanečisto přehraných kol; chyby = podíl svazů s náhodným nápadem */
export interface Usili { pokusu: number; zasahy: boolean; chyby: number; styly: boolean }
export const USILI: Record<Obtiznost, Usili> = {
  lehka: { pokusu: 16, zasahy: true, chyby: 0.1, styly: false },
  stredni: { pokusu: 55, zasahy: true, chyby: 0, styly: true },
  tezka: { pokusu: 160, zasahy: true, chyby: 0, styly: true },
}
const VSECHNY_STYLY: Styl[] = [
  { tempo: 'utok', kridel: 1, odstup: 0.5 }, { tempo: 'sevrene', kridel: 2, odstup: 0.62 }, { tempo: 'cekat', kridel: 1, odstup: 0.8 },
  { tempo: 'utok', kridel: 3, odstup: 0.62 }, { tempo: 'sevrene', kridel: 0, odstup: 0.7 },
]

export interface Volby {
  usili?: Partial<Usili>; obtiznost?: Obtiznost; povaha?: Povaha; pevne?: Rozkaz[]
  /** pro měření: upraví nebo zakáže nápad */ filtr?: (r: Rozkaz, s: Svaz) => Rozkaz; vahy?: Partial<typeof VAHY>
  /** záměry protivníka, které strana opravdu vidí (hráč u známých svazů): poslední kontrola plánu počítá s nimi */ zname?: Rozkaz[]
  /** smí používat kousky velitelů (výchozí ano) */ kousky?: boolean
}
/** Společné jádro soupeře i štábu: vybere styl, pak zlepšuje plán po jednom svazu na nečisto. */
export function promysli(stav: StavBitvy, strana: Strana, o: Volby = {}): Rozkaz[] {
  const g = uvazuj(stav, strana, o)
  for (;;) { const k = g.next(); if (k.done) return k.value }
}
/** Totéž po částech, aby obraz neškubal: po `ms` práce pustí ke slovu prohlížeč. Výsledek je stejný jako z promysli(). */
export async function promysliPoCastech(stav: StavBitvy, strana: Strana, o: Volby = {}, ms = 10): Promise<Rozkaz[]> {
  const g = uvazuj(stav, strana, o)
  for (let od = performance.now(); ;) {
    const k = g.next()
    if (k.done) return k.value
    if (performance.now() - od > ms) { await new Promise((f) => setTimeout(f, 0)); od = performance.now() }
  }
}
/** Plán bez rozkazu střílet do vlastních: na vzbouřené svazy štáb nikdy nemíří. Co hráč zadal sám, zůstává. */
function* uvazuj(stav: StavBitvy, strana: Strana, o: Volby): Generator<void, Rozkaz[]> {
  const plan = yield* rozvaz(stav, strana, o)
  if (strana !== 'hrac') return plan
  const nasi = new Set(stav.svazy.filter((s) => s.vlastni && s.strana !== strana).map((s) => s.id)), pevne = new Set((o.pevne ?? []).map((x) => x.svaz))
  return nasi.size ? plan.map((x) => (x.cil && nasi.has(x.cil) && !pevne.has(x.svaz) ? { ...x, cil: null } : x)) : plan
}
/** Plánování po krocích: každé `yield` je jedno kolo přehrané nanečisto. */
function* rozvaz(skutecny: StavBitvy, strana: Strana, o: Volby): Generator<void, Rozkaz[]> {
  // plánuje se jen z toho, co strana opravdu vidí
  const stav = coVidi(skutecny, strana)
  const u = { ...USILI[o.obtiznost ?? stav.obtiznost], ...o.usili }, f = (x: Rozkaz) => (o.filtr ? o.filtr(x, stav.svazy.find((s) => s.id === x.svaz)!) : x)
  const r = nahoda(smichej(smichej(stav.seed, stav.kolo * 31 + 5), strana === 'hrac' ? 1 : 2))
  const vudce = o.povaha ? obecna(o.povaha) : letoraFlotily(stav, strana)
  const p = prehled(stav, strana, o.povaha ?? null, domnenky(stav, strana))
  if (!p.moji.length) return []
  const pevne = new Map((o.pevne ?? []).map((x) => [x.svaz, x]))
  const uprav = (a: Rozkaz[]) => a.map((x) => pevne.get(x.svaz) ?? f(x))
  let plan = uprav(doktrina(p))
  const pevnost = stav.stanice.rezim === 'pevnost' && stav.stanice.drzi !== null && stav.stanice.drzi !== strana
  if (!p.terce.length && !pevnost) return plan
  const volne = p.moji.map((_, i) => i).filter((i) => !pevne.has(p.moji[i].id))
  if (u.chyby) plan = plan.map((x, i) => (volne.includes(i) && r() < u.chyby ? f(moznost(p, p.moji[i], x, r)) : x))
  if (!volne.length || !u.pokusu) return plan
  // než se na sebe dostřelí, platí nacvičený postup: jednokolový odhad by jen hnal svazy dopředu po jednom
  if (priblizuje(p) && plan.some((x) => x.kam)) return plan

  const sestava = stav.mise ? undefined : stav.sestavy?.[strana]
  const posledni = stav.kolo >= stav.maxKol, vahy = { ...VAHY, ...o.vahy }
  // jak se nejspíš zachová protivník: kdo dosud stál, bude stát, jinak půjde po svém nejlepším cíli
  const proti = strana === 'hrac' ? 'souper' : 'hrac'
  const zname = new Map((o.zname ?? []).map((x) => [x.svaz, x]))
  const model = (schovaniVzadu(stav, proti) ? p.cizi.map((s): Rozkaz => ({ ...vychoziRozkaz(stav, s.id), postoj: 'ustup', kam: { x: s.poloha[0], z: s.poloha[2], hladina: s.hladina } })) : stojiNaMiste(stav, proti) ? p.cizi.map((s) => vychoziRozkaz(stav, s.id)) : doktrina(prehled(stav, proti, 'utocny', domnenky(stav, proti)), VSECHNY_STYLY[0]))
  // plán vzniká z dohadů; viditelné záměry slouží jen ke kontrole, ať štáb nepošle nikoho tam, kde odhad hráči ukazuje zkázu
  const skutecnost = zname.size ? model.map((x) => zname.get(x.svaz) ?? x) : model
  mista(p, model)
  const start = plan
  plan = uprav(doktrina(p))
  const procento = p.moji.reduce((a, s) => a + s.lode.length * cena(s), 0) / 100, cenik = p.moji.map((s) => cenaKousku(stav, p, s) * procento)
  let zbyva = u.pokusu
  const ohodnot = (x: Rozkaz[]) => {
    zbyva--
    const c = spocti(stav, [...x, ...model], { zaznam: false, odhad: true })
    let v = hodnota(c.po, strana, posledni, vahy, vudce.setri) + sklon(p, x) * procento
    for (const o of obeti(c)) v -= (o.ztrata - o.zisk) * vahy.zly * Math.min(1, (o.dil - 0.3) / 0.3)
    if (sestava && stav.kolo <= 5) v += drziSestavu(c.po, strana, sestava) * vahy.sestava * procento * 200 * (1 - (stav.kolo - 1) / 6)
    x.forEach((y, i) => { if (y.kousek) v -= cenik[i] })
    return v
  }
  /** Svazy, které plán posílá na porážku: přijdou o hodně lodí a skoro nic za to nevezmou. */
  const cislo = new Map(stav.svazy.map((s, i) => [s.id, i]))
  function obeti(c: ReturnType<typeof spocti>) {
    const ven: { i: number; dil: number; ztrata: number; zisk: number }[] = []
    p.moji.forEach((s, i) => {
      const a = cislo.get(s.id)!, dil = c.ztratil[a] / zivych(s)
      if (dil <= 0.3 || s.trida === 'transporty') return
      let zisk = 0
      for (let b = 0; b < c.pocet; b++) for (let k = 0; k < 5; k++) if (strana !== 'hrac' || !stav.svazy[b].vlastni) zisk += c.matice[(b * c.pocet + a) * 5 + k] * cena(stav.svazy[b])
      const ztrata = c.ztratil[a] * cena(s)
      if (ztrata > zisk * 1.5) ven.push({ i, dil, ztrata, zisk })
    })
    return ven
  }
  const cenaPlanu = (x: Rozkaz[]) => x.reduce((a, y) => a + (y.zasah ? ZASAHY[y.zasah].cena : 0), 0)
  let nej = ohodnot(plan)
  yield
  if (u.chyby) { const v = ohodnot(start); yield; if (v > nej || r() < u.chyby) { nej = v; plan = start } }
  // dokud sestava drží, zkusí se letět dál společně: vpřed, na místě i zpátky
  if (sestava && drziSestavu(stav, strana, sestava) >= 0.5) for (const krok of stav.kolo <= 3 ? [0.9, 0.45, 0, -0.5] : [1, 0.5]) {
    const zkus = uprav(vSestave(p, sestava, krok)), v = ohodnot(zkus)
    yield
    if (v > nej) { nej = v; plan = zkus }
  }
  // povaha má malý náskok, aby se velitelé lišili, ale zjevně lepší styl zvítězí
  if (u.styly) for (const st of VSECHNY_STYLY) {
    const zkus = uprav(doktrina(p, st)), v = ohodnot(zkus) - 150
    yield
    if (v > nej) { nej = v; plan = zkus }
  }
  // kousky: každé kolo se zkusí, jestli už přišla jejich chvíle
  const umi = o.kousky === false || (stav.kolo === 1 && stav.maxKol > 3) ? [] : volne.filter((i) => p.moji[i].kousek && !p.moji[i].kousekPouzit)
  for (let j = 0; j < umi.length && j < Math.max(2, u.pokusu / 12) && zbyva > 0; j++) {
    const i = umi[(j + stav.kolo) % umi.length], x = sKouskem(p, p.moji[i], plan[i], r)
    if (!x) continue
    const zkus = plan.slice()
    zkus[i] = f(x)
    if (cenaPlanu(zkus) > stav.veleni[strana]) zkus[i] = { ...zkus[i], zasah: null }
    const v = ohodnot(zkus)
    yield
    if (v > nej) { nej = v; plan = zkus }
  }
  for (let k = 0; zbyva > 0 && k < 400; k++) {
    const i = volne[k % volne.length], zkus = plan.slice(), s = p.moji[i]
    const kousek = umi.includes(i) && r() < 0.2 ? sKouskem(p, s, plan[i], r) : null
    zkus[i] = f(kousek ?? (u.zasahy && r() < 0.25 ? sZasahem(s.moralka, plan[i], r) : moznost(p, s, plan[i], r)))
    if (cenaPlanu(zkus) > stav.veleni[strana]) continue
    zkus[i] = mimoMiny(p, s, zkus[i])
    if (zkus[i].kam) zkus[i] = { ...zkus[i], kam: orizniKam(s, zkus[i].kam!, zkus[i].formace, zkus[i].zasah, letiPruletem(s, zkus[i])) }
    const v = ohodnot(zkus)
    yield
    if (v > nej) { nej = v; plan = zkus }
  }
  // poslední kontrola: nikdo neletí na smrt, když se může držet u svých
  for (let k = 0; k < 3; k++) {
    const c = spocti(stav, [...plan, ...skutecnost], { zaznam: false, odhad: true }), x = obeti(c).filter((y) => y.dil > 0.4 && y.zisk < y.ztrata * 0.45 && !pevne.has(p.moji[y.i].id)).sort((a, b) => b.ztrata - a.ztrata)[0]
    yield
    if (!x) break
    const s = p.moji[x.i], a = cislo.get(s.id)!
    let nejmin = c.ztratil[a] * 0.7, misto: Rozkaz | null = null
    for (const y of [zaOstatni(p, s), zaOstatni(p, s, { formace: 'kuzel', postoj: 'ustup' }, 60), ustup(p, s)]) {
      const zkus = plan.slice(); zkus[x.i] = f(y)
      const z = spocti(stav, [...zkus, ...skutecnost], { zaznam: false, odhad: true }).ztratil[a]
      yield
      if (z < nejmin) { nejmin = z; misto = zkus[x.i] }
    }
    if (!misto) break
    plan = plan.slice(); plan[x.i] = misto
  }
  return plan
}
/** Celá flotila letí v sestavě směrem k nepříteli; kdo má koho trefit, dostane cíl. */
function vSestave(p: Prehled, sestava: string, krok: number): Rozkaz[] {
  const { stav, strana, moji, cizi } = p, v = moji.find((s) => s.vlajkova) ?? moji[0]
  let ox = 0, oz = 0, w = 0
  for (const c of cizi) { const k = zivych(c) * cena(c); ox += c.poloha[0] * k; oz += c.poloha[2] * k; w += k }
  const dx = ox / (w || 1) - v.poloha[0], dz = oz / (w || 1) - v.poloha[2], l = Math.hypot(dx, dz) || 1, dal = Math.min(TRIDY[v.trida].let, Math.max(0, l - 250)) * krok
  const letka = new Map(rozkazySestavy(stav, strana, sestava, krok ? { x: v.poloha[0] + dx / l * dal, z: v.poloha[2] + dz / l * dal } : null).map((x) => [x.svaz, x]))
  return moji.map((s): Rozkaz => {
    const x = letka.get(s.id) ?? vychoziRozkaz(stav, s.id), c = cile(p, s).find((y) => vzdal(y, s) < dosah(s) + 60)
    return mimoMiny(p, s, c ? { ...x, cil: c.id, postoj: krok >= 0 && s.vlajkova === false ? 'utok' : 'drzet' } : x)
  })
}
/** Kolik procent flotily musí kousek vynést: na začátku hodně, ke konci bitvy a u svazu, který už nevydrží, skoro nic. */
function cenaKousku(stav: StavBitvy, p: Prehled, s: Svaz): number {
  if (!s.kousek || s.kousekPouzit) return 0
  const l = p.letory.get(s.id)!, konec = Math.max(0, 1 - (stav.kolo - 1) / Math.max(3, Math.min(6, stav.maxKol - 1)))
  const dozniva = zivych(s) < s.lode.length * 0.45 || s.moralka < 35 ? 0.35 : 1
  return (0.3 + 2.4 * konec) * l.trpelivost * dozniva
}
/** Osobitost: o kolik procent flotily si velitelé nadhodnotí plán, který je jim po chuti. */
function sklon(p: Prehled, plan: Rozkaz[]): number {
  let v = 0
  plan.forEach((r, i) => {
    const s = p.moji[i], l = p.letory.get(s.id)!
    if (r.postoj === 'utok') v += l.utok
    else if (r.postoj === 'ustup') v -= Math.max(0, l.utok) + (raneny(p, s) ? -1.5 : 0)
    else if (l.utok < 0) v -= l.utok
    if (l.styl === 'obchvatny' && r.kam && r.kam.hladina !== 0 && s.trida !== 'bitevni') v += 0.8
    if (l.slabe > 1.3 && r.cil) { const c = p.cizi.find((x) => x.id === r.cil); if (c) v += (l.slabe - 1) * (1 - Math.min(zivych(c) / c.lode.length, c.moralka / 90)) }
  })
  return (v / plan.length) * 6
}
/** Mise: hráč se stáhl ke svému kraji a couvá. Nečekat, že vyrazí; jít za ním. */
function schovaniVzadu(stav: StavBitvy, strana: Strana): boolean {
  if (!stav.mise || stav.kolo < 2 || strana !== 'hrac') return false
  let vzadu = 0, vse = 0
  for (const s of stav.svazy) if (s.strana === 'hrac' && s.trida !== 'transporty' && vBoji(s, stav.kolo)) { const c = zivych(s) * cena(s); vse += c; if (s.poloha[2] > 520) vzadu += c }
  return vse > 0 && vzadu > vse * 0.6
}
/** Pozoruje protivníka: když je ve 3. kole pořád ve svém pásmu, bere ho jako stojící terč. */
function stojiNaMiste(stav: StavBitvy, strana: Strana): boolean {
  if (stav.kolo < 3 || stav.mise) return false
  let doma = 0, vse = 0
  for (const s of stav.svazy) if (s.strana === strana && s.prilet === 0 && vBoji(s, stav.kolo)) { const c = zivych(s) * cena(s); vse += c; if (s.poloha[2] * (strana === 'hrac' ? 1 : -1) > PASMO.od + 20) doma += c }
  return vse > 0 && doma > vse * 0.6
}
function sZasahem(moralka: number, r0: Rozkaz, r: Nahoda): Rozkaz {
  if (r0.zasah && r() < 0.5) return { ...r0, zasah: null }
  const z = moralka < 40 && r() < 0.5 ? 'vzpruha' : ZASAHY_ZKUS[Math.floor(r() * (moralka < 65 ? 4 : 3))]
  return { ...r0, zasah: z }
}

/** Rozkazy pro všechny bojeschopné svazy strany. Nezná rozkazy protivníka, jen se dohaduje. */
export function naplanuj(stav: StavBitvy, strana: Strana): Rozkaz[] { return promysli(stav, strana) }
export const naplanujPoCastech = (stav: StavBitvy, strana: Strana, ms?: number) => promysliPoCastech(stav, strana, {}, ms)

/** Jak pečlivě přemýšlí hráčův štáb, bez ohledu na obtížnost. Podle něj se měří, jak těžké bitvy jsou. */
export const STAB: Volby = { usili: { pokusu: 45, zasahy: true, chyby: 0, styly: true } }
/** Návrh štábu: rozkazy hráče platí, zbytek se jim přizpůsobí. Rozumí cílům mise a kousky nabídne, až se vyplatí. `videt` = záměry, které hráč vidí. */
export function poradit(stav: StavBitvy, hotove: Rozkaz[], videt: Zamer[] = []): Rozkaz[] {
  return promysli(stav, 'hrac', { ...STAB, pevne: hotove, zname: videt.flatMap((x) => (x.znamy && x.rozkaz ? [x.rozkaz] : [])) })
}

const UTAJENI: Record<Obtiznost, (n: number) => number> = { lehka: () => 0, stredni: (n) => (n >= 7 ? 2 : n >= 3 ? 1 : 0), tezka: (n) => Math.max(n > 1 ? 1 : 0, Math.round(n / 3)) }
/** Kdo ještě není určený, o tom se ví míň: jaký díl kontaktů navíc letí bez známého záměru. */
const UTAJENI_KONTAKTU: Record<Obtiznost, number> = { lehka: 0, stredni: 0.3, tezka: 0.6 }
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
    if (x?.kousek) v += 0.5
    if (x?.miny) v += 1.5
    if (s.trida === 'bitevni') v -= 0.8
    if (s.vlajkova) v -= 0.5
    if (x?.postoj === 'ustup') v -= 0.4
    return v
  }
  const tajne = new Set(moji.map((s) => ({ id: s.id, v: zajimavost(s.id) })).sort((a, b) => b.v - a.v).slice(0, UTAJENI[stav.obtiznost](moji.length) + Math.round(moji.filter((s) => s.urceny === false).length * UTAJENI_KONTAKTU[stav.obtiznost])).map((x) => x.id))
  return moji.map((s) => ({ svaz: s.id, znamy: !tajne.has(s.id) && podle.has(s.id), rozkaz: tajne.has(s.id) ? null : podle.get(s.id) ?? null }))
}
