/** Pravidla Výpravy: mapa, skoky, těžba, opravy, stavba lodí, bitvy a jejich následky. */
import { HODNOTY, ODVALY } from '../bitva/data'
import { dohraj } from '../bitva/rychle'
import { STYL, type Styl } from '../bitva/souper'
import { ID_STANICE, postavBitvu, type VolbyBitvy, type Zadani } from '../bitva/svet'
import type { Bitva, BLod, Perk, Povaha } from '../bitva/typy'
import { JMENA_LODI, LODE } from '../pomezi/data'
import { MISTA_MODULU, MODULY, PERKY, POVYSENI, pouzijModuly } from '../pomezi/vyzbroj'
import type { Kapitan, Modul } from '../pomezi/typy'
import { losuj } from './udalosti'
import type { DruhUzlu, IdStartu, Obt, Odmena, StavVypravy, Uzel, VLod, Zapis } from './typy'

export const SKOKU = 9
export const ARCHA_MAX = HODNOTY.kolebka.trupMax
export const MAX_LODI = 7
export const ID_ARCHY = 1
/** loděnice na arše zvládne lodě do těžkého křižníku; větší jde jen zajmout */
export const STAVBA = ['dd-vichr', 'cl-sokol', 'ca-bastion'] as const
export const CENA_OPRAVY = 4
const JMENA = ['Úsvit', 'Tichá voda', 'Kostnice', 'Vrabčí hnízdo', 'Prázdný stůl', 'Zrcadlo', 'Sedmá míle', 'Kovárna', 'Pelyněk', 'Ledová zahrada', 'Křídový kruh', 'Lampář', 'Studna', 'Staré jizvy', 'Bezejmenná', 'Hluboký práh', 'Solný dóm', 'Popelnice', 'Rákosí', 'Zvonice', 'Zimoviště', 'Mlčenlivá', 'Kolovrat', 'Poslední pošta', 'Vinice', 'Holubník', 'Kámen mudrců', 'Rozcestník', 'Šedý přístav', 'Dvojčata']
const KAPITANI = ['Adamec', 'Benešová', 'Čermák', 'Dostál', 'Ehrlichová', 'Farkaš', 'Hrubá', 'Janda', 'Kalina', 'Lišková', 'Marek', 'Nohavica', 'Ondrová', 'Pešek', 'Rybářová', 'Skála', 'Tichá', 'Urban', 'Vlčková', 'Zeman']

export function nahoda(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0
  let t = Math.imul(s.rng ^ (s.rng >>> 15), s.rng | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const zapis = (s: StavVypravy, klic: string, v?: Zapis['v'], ton?: Zapis['ton']): void => { s.denik.push({ den: s.den, klic, ...(v ? { v } : {}), ...(ton ? { ton } : {}) }) }

// ---------- založení ----------

/** čtyři způsoby, jak vyplout: každý učí hrát jinak */
export const STARTY: Record<IdStartu, { lode: [string, Perk?][]; ruda?: number; lide?: number; palivo?: number }> = {
  hlidka: { lode: [['cl-sokol'], ['dd-vichr'], ['dd-vichr']] },
  hradba: { lode: [['ca-bastion'], ['dd-vichr']], palivo: -3 },
  veterani: { lode: [['cl-sokol', 'strelec'], ['dd-vichr', 'kolibka']], lide: 6 },
  dilna: { lode: [['dd-vichr'], ['dd-vichr']], ruda: 75, lide: 8 },
}
export function novaVyprava(seed: number, obt: Obt = 1, start: IdStartu = 'hlidka'): StavVypravy {
  const s: StavVypravy = {
    v: 1, seed, rng: seed >>> 0, obt, den: 1, dalsiId: 10, uzly: [], kde: 0, ruda: [110, 80, 60][obt], palivo: 14, lide: [50, 42, 34][obt], naskok: [4, 3, 3][obt], archa: ARCHA_MAX, start, lode: [], volni: [], stopy: [], bylo: [],
    udalost: null, bitva: null, korist: [], padli: [], lovec: { stav: 'zije', trup: HODNOTY[LOVEC.trida].trupMax, setkani: 0, minule: 'nic' }, denik: [], statistika: { bitev: 0, vyher: 0, velel: 0, zajato: 0, zachranenych: 0 }, konec: null,
  }
  const jmena = [...JMENA], jmeno = (): string => jmena.splice(Math.floor(nahoda(s) * jmena.length), 1)[0]
  const uzel = (sloupec: number, radek: number, druh: DruhUzlu): Uzel => {
    const zivot = Math.floor(nahoda(s) * 4), u: Uzel = { id: s.uzly.length, sloupec, radek, druh, dal: [], jmeno: jmeno(), zivot, plyn: zivot === 0 && nahoda(s) < 0.5, seed: Math.floor(nahoda(s) * 1e5), zasoba: druh === 'tezba' ? 3 : druh === 'mlhovina' ? 1 : 0 }
    s.uzly.push(u)
    return u
  }
  uzel(0, 1, 'start')
  // dvě až tři cesty ve sloupci; třetím, šestým a osmým se bez boje neprojde, jde jen vybrat jakým
  const ZKOUSKY: DruhUzlu[] = ['obrana', 'blokada', 'boj']
  const KLIDNE: DruhUzlu[] = ['tezba', 'signal', 'signal', 'mlhovina', 'tezba'], BOJE: DruhUzlu[] = ['boj', 'boj', 'blokada', 'obrana']
  for (let c = 1; c < SKOKU; c++) {
    const n = 2 + Math.floor(nahoda(s) * 2), druhy: DruhUzlu[] = [c === 5 ? 'pristav' : c === 3 || c === 6 || c === 8 ? ZKOUSKY[Math.floor(nahoda(s) * ZKOUSKY.length)] : KLIDNE[Math.floor(nahoda(s) * KLIDNE.length)], BOJE[Math.floor(nahoda(s) * (c < 3 ? 2 : BOJE.length))]]
    if (n > 2) druhy.push(c === 3 || c === 6 || c === 8 || nahoda(s) < 0.4 ? BOJE[Math.floor(nahoda(s) * BOJE.length)] : KLIDNE[Math.floor(nahoda(s) * KLIDNE.length)])
    for (let i = druhy.length - 1; i > 0; i--) { const j = Math.floor(nahoda(s) * (i + 1)); [druhy[i], druhy[j]] = [druhy[j], druhy[i]] }
    druhy.forEach((d, i) => uzel(c, n === 2 ? i * 2 : i, d))
  }
  uzel(SKOKU, 1, 'brana')
  for (const u of s.uzly) {
    const dalsi = s.uzly.filter(x => x.sloupec === u.sloupec + 1).sort((a, b) => Math.abs(a.radek - u.radek) - Math.abs(b.radek - u.radek))
    u.dal = dalsi.slice(0, 2).map(x => x.id)
  }
  // nikdo nesmí zůstat bez cesty dovnitř
  for (const u of s.uzly) if (u.sloupec && !s.uzly.some(x => x.dal.includes(u.id))) s.uzly.filter(x => x.sloupec === u.sloupec - 1).sort((a, b) => Math.abs(a.radek - u.radek) - Math.abs(b.radek - u.radek))[0].dal.push(u.id)
  const vy = STARTY[start]
  for (const [t, perk] of vy.lode) { const l = pridejLod(s, t); if (perk) { l.kapitan.perky.push(perk); l.kapitan.bitvy = 2 } }
  s.ruda += vy.ruda ?? 0; s.lide += vy.lide ?? 0; s.palivo += vy.palivo ?? 0
  zapis(s, 'start')
  return s
}
/** kolik cesta stála a co zbylo; body slouží jen k porovnání vlastních výprav */
export const skore = (s: StavVypravy): number => Math.round((uzel(s).sloupec * 10 + (s.konec?.vyhra ? 100 + s.lode.length * 12 + s.archa + s.naskok * 3 : 0) + s.statistika.zajato * 6 - s.padli.length * 3) * [1, 1.5, 2][s.obt])
export const uzel = (s: StavVypravy): Uzel => s.uzly[s.kde]
export const novyKapitan = (s: StavVypravy): Kapitan => {
  const cekajici = s.volni.shift()
  if (cekajici) return cekajici
  const maji = new Set(s.lode.map(l => l.kapitan.jmeno)), z = KAPITANI.filter(j => !maji.has(j))
  return { jmeno: z[Math.floor(nahoda(s) * z.length)] ?? 'Novák', perky: [], bitvy: 0 }
}
export function pridejLod(s: StavVypravy, trida: string, o: Partial<VLod> = {}): VLod {
  const maji = new Set([...s.lode.map(l => l.jmeno), ...s.padli]), z = JMENA_LODI.hrac.filter(j => !maji.has(j))
  const l: VLod = { id: s.dalsiId++, trida, jmeno: z[Math.floor(nahoda(s) * z.length)] ?? `Loď ${s.dalsiId}`, trup: HODNOTY[trida].trupMax, bitvy: 0, moduly: [], kapitan: o.kapitan ?? novyKapitan(s), ...o }
  s.lode.push(l)
  return l
}

// ---------- archa: opravy, stavba, moduly ----------

export const cenaOpravy = (l: VLod): number => (HODNOTY[l.trida].trupMax - l.trup) * CENA_OPRAVY
export function oprav(s: StavVypravy, id: number | 'archa'): string | null {
  if (s.ruda < CENA_OPRAVY) return 'ruda'
  if (id === 'archa') { const n = Math.min(ARCHA_MAX - s.archa, Math.floor(s.ruda / CENA_OPRAVY)); if (!n) return 'cela'; s.archa += n; s.ruda -= n * CENA_OPRAVY; return null }
  const l = s.lode.find(a => a.id === id)
  if (!l) return 'lod'
  const n = Math.min(HODNOTY[l.trida].trupMax - l.trup, Math.floor(s.ruda / CENA_OPRAVY))
  if (!n) return 'cela'
  l.trup += n
  s.ruda -= n * CENA_OPRAVY
  return null
}
export function postav(s: StavVypravy, trida: string): string | null {
  const c = LODE[trida]
  if (!STAVBA.includes(trida as typeof STAVBA[number])) return 'lod'
  if (s.lode.length >= MAX_LODI) return 'plno'
  if (s.ruda < c.ruda) return 'ruda'
  if (s.lide < c.lide) return 'lide'
  s.ruda -= c.ruda
  s.lide -= c.lide
  const l = pridejLod(s, trida)
  zapis(s, 'stavba', { l: l.jmeno, k: l.kapitan.jmeno }, 'dobre')
  return null
}
export function modul(s: StavVypravy, id: number, m: Modul): string | null {
  const l = s.lode.find(a => a.id === id)
  if (!l) return 'lod'
  if (l.moduly.includes(m)) { l.moduly = l.moduly.filter(a => a !== m); return null }
  if (l.moduly.length >= MISTA_MODULU[l.trida]) return 'mistoLod'
  if (s.ruda < MODULY[m]) return 'ruda'
  s.ruda -= MODULY[m]
  l.moduly.push(m)
  return null
}
export function sesrotuj(s: StavVypravy, id: number): string | null {
  const l = s.lode.find(a => a.id === id)
  if (!l || s.lode.length < 2) return 'posledni'
  s.lode = s.lode.filter(a => a !== l)
  s.ruda += Math.round(LODE[l.trida].ruda * 0.4)
  s.lide += LODE[l.trida].lide
  if (l.kapitan.perky.length) s.volni.push(l.kapitan)
  return null
}

// ---------- cesta ----------

export const cenaSkoku = (s: StavVypravy): number => 2 + Math.floor(s.lode.length / 3)
export const TEZBA_RUDA = 28
/** jedna směna těžby: ruda a trocha paliva za skok náskoku */
export function tez(s: StavVypravy): string | null {
  const u = uzel(s)
  if (u.zasoba < 1) return 'prazdno'
  u.zasoba--
  const mlha = u.druh === 'mlhovina', r = mlha ? 10 : TEZBA_RUDA, p = mlha ? 7 : 2
  s.ruda += r
  s.palivo += p
  s.den++
  zapis(s, mlha ? 'sber' : 'tezba', { r, p })
  // v mlhovině archu nikdo nevidí, těžba v poli je naopak vidět zdaleka
  if (!mlha) ztrataNaskoku(s)
  return null
}
/** sbírat vodík jde všude, ale stojí čas */
export function sbirej(s: StavVypravy): void { s.palivo += 6; s.den++; zapis(s, 'vodik', { p: 6 }); ztrataNaskoku(s) }
export function ztrataNaskoku(s: StavVypravy, n = 1): void {
  s.naskok -= n
  if (s.naskok > 0 || s.bitva || s.konec) return
  s.naskok = 0
  s.bitva = { druh: 'stihaci' }
  zapis(s, 'dostizeni', undefined, 'zle')
}
export function skoc(s: StavVypravy, kam: number): string | null {
  if (s.bitva || s.udalost || s.konec || s.korist.length || s.vyber) return 'ceka'
  if (!uzel(s).dal.includes(kam)) return 'cesta'
  if (s.palivo < cenaSkoku(s)) return 'palivo'
  s.palivo -= cenaSkoku(s)
  s.den += 3
  uzel(s).hotovo = true
  s.kde = kam
  const u = uzel(s)
  zapis(s, `skok.${u.druh}`, { s: u.jmeno })
  // stíhači letí taky, každý třetí skok kus doženou
  if (u.druh === 'mlhovina') s.naskok++
  else if (u.sloupec % 3 === 0 && s.naskok > 1) s.naskok--
  if (u.druh === 'boj' || u.druh === 'blokada' || u.druh === 'obrana' || u.druh === 'brana') s.bitva = { druh: u.druh }
  else if (u.druh === 'signal' || u.druh === 'pristav' || (u.druh === 'tezba' && nahoda(s) < 0.3)) losuj(s)
  return null
}

// ---------- bitvy ----------

const CENA_NEPR: [string, number][] = [['bc-aragon', 4.6], ['ca-burgos', 3.1], ['cl-sevilla', 1.9], ['cl-korzar', 1.4], ['dd-cadiz', 1], ['dd-korzar', 0.7]]
const JO = ['Toledo', 'Granada', 'León', 'Murcia', 'Navarra', 'Huelva', 'Jaén', 'Almería', 'Zaragoza'], POVAHY: Povaha[] = ['palebna', 'utocna', 'lstiva', 'opatrna']
const seedBitvy = (s: StavVypravy): number => (s.seed ^ (uzel(s).id * 7919) ^ (s.bitva?.druh === 'stihaci' ? s.den * 104729 : 0)) >>> 0

/** Arriagova loď. Poškození si nese dál, mezi setkáními ji zčásti opraví a pokaždé přidá obranu podle toho, co viděl. */
export const LOVEC = { id: 150, trida: 'ca-burgos', jmeno: 'Regulus' }
export const lovecHraje = (s: StavVypravy): boolean => !!s.bitva && s.lovec.stav === 'zije' && (s.bitva.druh === 'stihaci' || s.bitva.druh === 'brana' || uzel(s).sloupec === 3 || uzel(s).sloupec === 6)
/** kdo nám dluží život, u brány přivře oči */
export const lovecPlati = (s: StavVypravy): boolean => s.bitva?.druh === 'brana' && s.lovec.stav === 'dluzi'
/** o kolik je blokáda u brány silnější než běžná hlídka */
const SILA_BRANY = 1.35
/** nepřátelská flotila podle vzdálenosti od startu; stejná pokaždé, když se na ni podíváš */
export function nepritel(s: StavVypravy): Zadani[] {
  const r = { rng: seedBitvy(s) }, c = uzel(s).sloupec, d = s.bitva!.druh, dorada = lovecHraje(s) || d === 'stihaci' || d === 'brana' || d === 'blokada' || c > 4
  let b = (1.5 + c * 0.72) * [0.9, 1.5, 1.75][s.obt] * (d === 'stihaci' ? 1.2 : d === 'brana' ? SILA_BRANY : d === 'obrana' ? 1.15 : 1)
  if (d === 'brana' && s.stopy.includes('klic')) b *= 0.78
  const out: Zadani[] = [], lov = lovecHraje(s)
  if (lov) {
    out.push({ id: LOVEC.id, trida: LOVEC.trida, jmeno: LOVEC.jmeno, povaha: s.lovec.setkani % 2 ? 'lstiva' : 'opatrna', o: { trup: s.lovec.trup, po: HODNOTY[LOVEC.trida].po + Math.min(3, s.lovec.setkani) } })
    b = Math.max(1, b - 3.1)
  }
  while (b >= 0.65 && out.length < 8) {
    const z = CENA_NEPR.filter(([t, k]) => k <= b + 0.12 && (dorada ? !t.endsWith('korzar') || b < 1 : t.endsWith('korzar') || (t === 'cl-sevilla' && c > 2)) && !(t === 'bc-aragon' && c < 5))
    if (!z.length) break
    const [t, k] = z[Math.floor(nahoda(r) ** 1.6 * z.length)]
    b -= k
    out.push({ id: 100 + out.length, trida: t, jmeno: JO[(out.length + uzel(s).id) % JO.length], povaha: POVAHY[Math.floor(nahoda(r) * 4)] })
  }
  if (!out.length) out.push({ id: 100, trida: 'dd-korzar', jmeno: 'Hyena', povaha: 'utocna' })
  return out
}
export const jeDorada = (s: StavVypravy): boolean => nepritel(s).some(l => !l.trida.endsWith('korzar'))
export function doBoje(l: VLod): Partial<BLod> {
  const h = HODNOTY[l.trida], o: Partial<BLod> = { trup: l.trup, salva: h.salva, po: h.po, stit: h.stit, energie: h.energie, pohyb: h.pohyb, senzory: h.senzory + (l.bitvy > 2 ? 1 : 0), plosiny: h.plosiny, opravy: 1, perky: [...l.kapitan.perky], odvaly: ODVALY + (l.kapitan.perky.includes('kolibka') ? 3 : 0) }
  pouzijModuly(o as BLod, l.moduly)
  return o
}
export const stylVypravy = (s: StavVypravy): Styl => [STYL.snadny, STYL.bezny, STYL.tvrdy][s.obt]
export function bitvaVypravy(s: StavVypravy): Bitva {
  const d = s.bitva!.druh, u = uzel(s), my: Zadani[] = [...s.lode].sort((a, b) => HODNOTY[b.trida].trupMax - HODNOTY[a.trida].trupMax).map(l => ({ id: l.id, trida: l.trida, jmeno: l.jmeno, o: doBoje(l) }))
  const sArchou = d === 'obrana' || d === 'brana'
  if (sArchou) my.unshift({ id: ID_ARCHY, trida: 'kolebka', jmeno: 'Kolébka', o: { trup: s.archa, ...(d === 'brana' ? { pohyb: 2 } : {}) } })
  const vsichni = nepritel(s), vlna = d === 'brana' ? vsichni.filter((_, i) => i > 1 && i % 3 === 2) : []
  const v: VolbyBitvy = {
    seed: seedBitvy(s), my, oni: vsichni.filter(l => !vlna.includes(l)), utocnik: d === 'boj' ? 'my' : 'oni', asteroidy: u.druh === 'tezba' || u.seed % 4 === 0, mlha: u.sloupec > 1 && u.seed % 4 === 1, ...(u.sloupec > 1 && u.seed % 4 === 2 ? { boure: d === 'brana' ? [4, 8] : [3, 6] } : {}), bedny: d === 'boj' ? 2 : 1, kol: d === 'brana' ? 10 : 8,
    ...(sArchou ? { ukol: d === 'brana' ? { druh: 'prulom' as const, kolik: 1, lod: ID_ARCHY } : { druh: 'ochrana' as const, lod: ID_ARCHY, kol: 6 }, pozice: { [ID_ARCHY]: { q: -5, r: 0, l: 0, smer: 0 } } } : d === 'blokada' ? { ukol: { druh: 'prulom' as const, kolik: Math.max(1, Math.ceil(s.lode.length * 0.6)) } } : {}),
  }
  // kdo nám dluží, druhou vlnu nepošle
  if (vlna.length && !lovecPlati(s)) v.posily = [{ kolo: 4, strana: 'oni', lode: vlna }]
  if (d === 'brana' && s.stopy.includes('spojenci')) v.posily = [...(v.posily ?? []), { kolo: 2, strana: 'my', lode: [{ id: 900, trida: 'cl-korzar', jmeno: 'Vděčná' }, { id: 901, trida: 'dd-korzar', jmeno: 'Drobná' }] }]
  return postavBitvu(v)
}
export const bezVelitele = (s: StavVypravy): Bitva => dohraj(bitvaVypravy(s), STYL.kapitani, stylVypravy(s))
/** obejít střet: stojí palivo a náskok; stíhačům a bráně se uhnout nedá */
export const CENA_OBEJITI = 4
export function obejdi(s: StavVypravy): string | null {
  const d = s.bitva?.druh
  if (!d || d === 'stihaci' || d === 'brana') return 'nejde'
  if (s.palivo < CENA_OBEJITI) return 'palivo'
  s.palivo -= CENA_OBEJITI
  s.bitva = null
  uzel(s).hotovo = true
  zapis(s, 'obejito', { p: CENA_OBEJITI })
  ztrataNaskoku(s)
  return null
}

export function poBitve(s: StavVypravy, t: Bitva, velel: boolean): { vyhra: boolean; ruda: number; ztraceno: string[]; zajato: string[] } {
  const d = s.bitva!.druh, vyhra = t.vysledek?.vitez === 'my', ztraceno: string[] = [], zajato: string[] = []
  s.bitva = null
  s.statistika.bitev++
  if (vyhra) s.statistika.vyher++
  if (velel) s.statistika.velel++
  for (const l of [...s.lode]) {
    const z = t.lode.find(a => a.id === l.id)
    if (!z) continue
    l.bitvy++
    l.kapitan.bitvy += velel ? 2 : 1
    l.trup = z.trup
    if (z.stav !== 'znicena' && z.stav !== 'zajata') continue
    s.lode = s.lode.filter(a => a !== l)
    s.padli.push(l.jmeno)
    ztraceno.push(l.jmeno)
    // část posádky se dostane na archu, zkušený kapitán také
    const ziv = Math.round(LODE[l.trida].lide * 0.4)
    s.lide += ziv
    s.statistika.zachranenych += ziv
    if (l.kapitan.perky.length) s.volni.push(l.kapitan)
    zapis(s, 'ztrata', { l: l.jmeno, k: l.kapitan.jmeno, n: LODE[l.trida].lide - ziv }, 'zle')
  }
  const archa = t.lode.find(a => a.id === ID_ARCHY)
  if (archa) s.archa = archa.trup
  let ruda = t.sebrano
  if (vyhra) {
    ruda += Math.round((20 + uzel(s).sloupec * 6) * (d === 'blokada' ? 0.5 : 1))
    s.palivo += 3
    for (const l of t.lode) {
      if (l.strana !== 'oni' || l.stanice || l.id === ID_STANICE) continue
      if (l.stav === 'znicena') ruda += 6
      if (l.stav === 'zajata' && l.id !== LOVEC.id && LODE[l.trida]) { s.korist.push({ id: s.dalsiId++, trida: l.trida, jmeno: l.jmeno, trup: Math.max(2, l.trup), bitvy: 0, moduly: [], kapitan: { jmeno: '', perky: [], bitvy: 0 } }); zajato.push(l.jmeno); s.statistika.zajato++ }
    }
    zapis(s, `vyhra.${d}`, { s: uzel(s).jmeno, n: t.kolo - 1 }, 'dobre')
  } else {
    const vzato = Math.round(s.ruda * 0.3)
    ruda -= vzato
    zapis(s, `prohra.${d}`, { s: uzel(s).jmeno, n: vzato }, 'zle')
  }
  s.ruda = Math.max(0, s.ruda + ruda)
  setkani(s, t, vyhra)
  if (d === 'stihaci') s.naskok = vyhra ? 3 : 2
  else { uzel(s).hotovo = true; if (!vyhra) s.naskok = Math.max(1, s.naskok - 1) }
  if (archa && (archa.stav === 'znicena' || archa.stav === 'zajata')) konec(s, false, 'archa')
  else if (d === 'brana' && vyhra) konec(s, true, 'domov')
  else if (d === 'brana') konec(s, false, 'zavreno')
  if (vyhra && !s.konec) s.vyber = nabidkaOdmen(s)
  if (!s.konec && !s.lode.length && !s.korist.length && !(s.ruda >= LODE['dd-vichr'].ruda && s.lide >= LODE['dd-vichr'].lide)) konec(s, false, 'sami')
  return { vyhra, ruda, ztraceno, zajato }
}
/** co si z bitvy odnesl Arriaga */
function setkani(s: StavVypravy, t: Bitva, vyhra: boolean): void {
  const l = t.lode.find(a => a.id === LOVEC.id) ?? t.zaloha.find(a => a.id === LOVEC.id), v = s.lovec
  if (!l) return
  v.setkani++
  v.minule = vyhra ? 'porazen' : 'vyhral'
  if (l.stav === 'znicena') { v.stav = 'padl'; zapis(s, 'lovec.padl', {}, 'dobre'); return }
  if (l.stav === 'zajata') { v.stav = 'zajat'; if (!s.konec) s.udalost = 'zajatec'; zapis(s, 'lovec.zajat', {}, 'dobre'); return }
  const c = HODNOTY[LOVEC.trida].trupMax
  v.trup = Math.min(c, Math.max(4, l.trup) + Math.ceil((c - l.trup) / 2))
  zapis(s, v.setkani === 1 ? 'lovec.prvni' : vyhra ? 'lovec.znovu' : 'lovec.vyhral', { n: v.setkani })
}
/** co jde z bojiště odvézt; víc než jedno se do náskoku nevejde */
export const ODMENY: Record<Odmena, { ruda?: number; palivo?: number; lide?: number; naskok?: number; opravy?: number; bitvy?: number }> = {
  vraky: { ruda: 40 }, nadrze: { palivo: 9 }, trosecnici: { lide: 10 }, mapy: { naskok: 2 }, dily: { opravy: 4 }, zkusenost: { bitvy: 2 },
}
/** tři z nabídky podle místa a dne, ať náhoda nesahá na zbytek cesty */
function nabidkaOdmen(s: StavVypravy): Odmena[] {
  const r = { rng: (seedBitvy(s) ^ (s.den * 31337)) >>> 0 }, poskozena = s.archa < ARCHA_MAX || s.lode.some(l => l.trup < HODNOTY[l.trida].trupMax)
  const z = (Object.keys(ODMENY) as Odmena[]).filter(o => o !== 'dily' || poskozena), out: Odmena[] = []
  while (out.length < 3) out.push(z.splice(Math.floor(nahoda(r) * z.length), 1)[0])
  return out
}
export function vezmi(s: StavVypravy, co: Odmena): boolean {
  if (!s.vyber?.includes(co)) return false
  const o = ODMENY[co]
  delete s.vyber
  s.ruda += o.ruda ?? 0; s.palivo += o.palivo ?? 0; s.lide += o.lide ?? 0; s.naskok += o.naskok ?? 0
  for (const l of s.lode) { l.trup = Math.min(HODNOTY[l.trida].trupMax, l.trup + (o.opravy ?? 0)); l.kapitan.bitvy += o.bitvy ?? 0 }
  s.archa = Math.min(ARCHA_MAX, s.archa + (o.opravy ?? 0))
  zapis(s, `odmena.${co}`, undefined, 'dobre')
  return true
}
function konec(s: StavVypravy, vyhra: boolean, jak: 'domov' | 'archa' | 'sami' | 'zavreno'): void { s.konec = { vyhra, jak }; zapis(s, `konec.${jak}`, { n: s.lode.length, l: s.padli.length }, vyhra ? 'dobre' : 'zle') }

export function korist(s: StavVypravy, id: number, co: 'posadka' | 'srot'): string | null {
  const l = s.korist.find(a => a.id === id)
  if (!l) return 'lod'
  if (co === 'posadka') {
    if (s.lode.length >= MAX_LODI) return 'plno'
    if (s.lide < LODE[l.trida].lide) return 'lide'
    s.lide -= LODE[l.trida].lide
    l.kapitan = novyKapitan(s)
    s.lode.push(l)
    zapis(s, 'korist', { l: l.jmeno, k: l.kapitan.jmeno }, 'dobre')
  } else s.ruda += Math.round(LODE[l.trida].ruda * 0.4)
  s.korist = s.korist.filter(a => a !== l)
  return null
}

export function cekaPovyseni(s: StavVypravy): { lod: VLod; nabidka: Perk[] } | null {
  for (const l of s.lode) {
    const k = l.kapitan
    if (k.perky.length >= POVYSENI.length || k.bitvy < POVYSENI[k.perky.length]) continue
    const z = PERKY.filter(p => !k.perky.includes(p)), i = (s.seed + l.id * 7 + k.perky.length * 13) % z.length
    return { lod: l, nabidka: [z[i], z[(i + 1 + (l.id % (z.length - 1))) % z.length]] }
  }
  return null
}
export function povys(s: StavVypravy, id: number, p: Perk): boolean {
  const c = cekaPovyseni(s)
  if (!c || c.lod.id !== id || !c.nabidka.includes(p)) return false
  c.lod.kapitan.perky.push(p)
  return true
}
