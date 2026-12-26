/** Umělá hra pro vývoj rozhraní. Nic nepočítá doopravdy. */
import { pripojUI } from '../src/ui'
import { vytvorKampan } from '../src/hra/kampan'
import { PRIBEH, rizeni } from '../src/hra/rizeni'
import type { ZadaniMise } from '../src/jadro/typy'
import type { Faze, Hra, HraStav } from '../src/hra/hra'
import { DELKA_KOLA, KROK, LODI_VE_SVAZU, VELIKOSTI, ZASAHY } from '../src/jadro/data'
import type { NastaveniBitvy, Odhad, Rozkaz, StavBitvy, Svaz, Udalost, Velikost, ZaznamKola } from '../src/jadro/typy'

const JMENA = { hrac: ['Hradba', 'Jestřábi', 'Krtci', 'Sršni', 'Vlci', 'Kovadlina', 'Racci', 'Jezevci', 'Ohaři'], souper: ['Kladiva', 'Kosti', 'Havrani', 'Štíři', 'Stíny', 'Trny', 'Zmije', 'Rysi', 'Draci'] }

function bitva(n: NastaveniBitvy): StavBitvy {
  const v = VELIKOSTI[n.velikost]
  const svazy: Svaz[] = []
  for (const strana of ['hrac', 'souper'] as const) {
    const sestava = strana === 'hrac' && n.sestava ? n.sestava : v.sestava
    sestava.forEach((t, i) => svazy.push({
      id: strana[0] + (i + 1), strana, jmeno: JMENA[strana][i], trida: t, vlajkova: i === 0,
      lode: Array(Math.round(LODI_VE_SVAZU[t] * v.nasobek)).fill(1), poloha: [0, 0, 0], hladina: 0, celo: [0, 0, strana === 'hrac' ? -1 : 1],
      formace: 'stena', moralka: 90 - i * 4, stav: 'boj', prilet: 0,
    }))
  }
  return {
    verze: 1, seed: 1, velikost: n.velikost, obtiznost: n.obtiznost, kolo: 1, maxKol: v.maxKol, svazy, pole: [],
    stanice: { poloha: [0, 0, 0], drzi: null, obsazeni: 0, sekce: [{ id: 'x1', druh: 'baterie', jmeno: 'Baterie', poloha: [0, 0, 0], trup: 10, max: 10 }, { id: 'x2', druh: 'reaktor', jmeno: 'Reaktor', poloha: [0, 0, 0], trup: 10, max: 10 }] },
    veleni: { hrac: 3, souper: 3 }, konec: null,
  }
}
const rozkaz = (id: string): Rozkaz => ({ svaz: id, kam: null, formace: 'stena', postoj: 'utok', cil: null, kryje: null, zasah: null })
const odhadPro = (b: StavBitvy, r: Rozkaz, i: number): Odhad => ({
  svaz: r.svaz, ztratim: [i % 3 + 1, i % 3 * 2 + 3], znicim: [4 + i % 4, 7 + i % 5], moralkaPo: 70,
  hrozba: i % 3 === 1 ? { smer: 'shora', od: 's2' } : i % 3 === 2 ? { smer: 'zad', od: 's5' } : null,
  zasahnu: i === 4 ? null : { smer: r.kam?.hladina === 1 ? 'shora' : 'celo', na: r.cil ?? 's1' }, vDosahu: i !== 4,
})

let posluchaci: ((s: HraStav) => void)[] = []
const s: HraStav = {
  faze: 'menu', nahrano: 0.62, nastaveni: { velikost: 'bitva', obtiznost: 'stredni', seed: 1 }, bitva: null, vybrany: null, najety: null,
  rozkazy: {}, zamery: [], odhady: {}, veleniZbyva: 3, rezim: 'pohyb', zaznam: null, historie: [], cas: 0, rychlost: 1, film: true, hlasky: [], napoveda: null,
  zvuk: { hudba: 0.6, efekty: 0.8, ticho: false },
  tazeni: null, ulozene: null, rozhovor: null, vybrane: [], zprava: null, vysilacka: [],
}
const zmena = () => posluchaci.forEach(f => f(s))
const zpetne: string[] = []

function spocitat() {
  const b = s.bitva!
  b.svazy.filter(x => x.strana === 'hrac').forEach((x, i) => { s.odhady[x.id] = odhadPro(b, s.rozkazy[x.id], i) })
}
function uprav(id: string, zm: Partial<Rozkaz>) {
  zpetne.push(JSON.stringify(s.rozkazy))
  s.rozkazy = { ...s.rozkazy, [id]: { ...s.rozkazy[id], ...zm } }
  s.veleniZbyva = 3 - Object.values(s.rozkazy).reduce((a, r) => a + (r.zasah ? ZASAHY[r.zasah].cena : 0), 0)
  spocitat(); zmena()
}

/** Bitva ze zadání mise, jen aby bylo co ukazovat. */
function zMise(z: ZadaniMise): StavBitvy {
  const svazy: Svaz[] = (['hrac', 'souper'] as const).flatMap(strana => z[strana].map((x, i) => ({
    id: x.id ?? strana[0] + i, strana, jmeno: x.jmeno, trida: x.trida, vlajkova: i === 0, lode: Array(x.lodi).fill(1),
    poloha: [0, 0, 0] as [number, number, number], hladina: 0 as const, celo: [0, 0, 1] as [number, number, number], formace: 'stena' as const,
    moralka: 85, stav: 'boj' as const, prilet: 0, velitel: x.velitel, kousek: x.kousek, zkusenost: x.zkusenost, vylepseni: x.vylepseni,
  })))
  const b = bitva(s.nastaveni)
  const sekce = z.stanice.rezim !== 'pevnost' ? b.stanice.sekce : (['jadro', 'stit', 'reaktor-1', 'baterie-1', 'baterie-2', 'baterie-3', 'baterie-4', 'dok-1'].map((id, i) => ({
    id, druh: 'baterie' as const, jmeno: ['Jádro', 'Štít', 'Reaktor 1', 'Baterie 1', 'Baterie 2', 'Baterie 3', 'Baterie 4', 'Dok 1'][i], poloha: [0, 0, 0] as [number, number, number], trup: i === 3 ? 0 : 60 - i * 5, max: 60,
  })))
  return { ...b, misto: z.misto, maxKol: z.maxKol, svazy, stanice: { ...b.stanice, rezim: z.stanice.rezim, drzi: z.stanice.drzi, sekce },
    mise: { id: z.id, nazev: z.nazev, zamer: z.zamer, zvraty: [], hotove: [], cile: z.cile.map((c, i) => ({ ...c, stav: i === 1 ? 'splnen' as const : 'bezi' as const, postup: i === 1 ? 1 : 0.3 })) } }
}
const RECI = [
  { kdo: 'varga', text: 'Bašta hlásí, že drží. Zní to, jako by si tím nebyla jistá.', strana: 'hrac' as const },
  { kdo: 'krahe', text: 'Máte hodinu na raněné. Dávám slovo.', strana: 'souper' as const },
]

function zaznam(b: StavBitvy): ZaznamKola {
  const pred = structuredClone(b), po = structuredClone(b)
  const bilance: ZaznamKola['bilance'] = {}
  po.svazy.forEach((x, i) => {
    const ztr = Math.min(x.lode.filter(t => t > 0).length, (i * 7) % 11)
    let k = ztr
    x.lode = x.lode.map(t => (t > 0 && k-- > 0 ? 0 : t))
    bilance[x.id] = { znicil: (i * 5) % 13, ztratil: ztr, zeSmeru: { celo: 1, bok: 0, zad: 0, shora: i % 4, zdola: 0 } }
  })
  po.kolo++
  po.stanice.drzi = 'hrac'
  const snimky = []
  for (let t = 0; t <= DELKA_KOLA; t += KROK) snimky.push({
    t, obsazeni: 0, svazy: Object.fromEntries(pred.svazy.map((x, i) => [x.id, {
      poloha: x.poloha, celo: x.celo, prechod: 1, moralka: x.moralka - t, stav: x.stav,
      zivych: x.lode.length - Math.round(bilance[x.id].ztratil * t / DELKA_KOLA),
    }])),
  })
  const udalosti: Udalost[] = [
    { typ: 'podelna', t: 2, od: 'h2', na: 's1', smer: 'shora' },
    { typ: 'zlom', t: 6, svaz: 's3' },
    { typ: 'stanice', t: 9, drzi: 'hrac' },
  ]
  return { kolo: b.kolo, delka: DELKA_KOLA, pred, po, rozkazy: Object.values(s.rozkazy), snimky, udalosti, bilance }
}

let casovac = 0
function hraj() {
  s.faze = 'prehravani'; s.cas = 0; s.hlasky = []; let klic = 0, i = 0
  s.vysilacka = RECI.map((r, k) => ({ klic: performance.now() + k, ...r }))
  clearInterval(casovac)
  casovac = window.setInterval(() => {
    s.cas += 0.1 * s.rychlost
    const u = s.zaznam!.udalosti
    while (i < u.length && u[i].t <= s.cas) s.hlasky = [...s.hlasky, { klic: ++klic, udalost: u[i++] }]
    if (s.cas >= DELKA_KOLA) konecPrehravani()
    zmena()
  }, 100)
  zmena()
}
function konecPrehravani() {
  clearInterval(casovac); s.cas = DELKA_KOLA; s.faze = 'shrnuti'; s.hlasky = []
  // mise v umělé hře končí po druhém kole
  if (s.tazeni && s.zaznam && s.zaznam.po.kolo > 2) {
    const po = s.zaznam.po
    po.konec = { vitez: 'hrac', duvod: 'cile', ztraty: { hrac: 30, souper: 60 }, celkem: { hrac: 100, souper: 100 }, body: { hrac: 0, souper: 0 } }
    po.mise?.cile.forEach(c => { c.stav = 'splnen' })
    s.bitva = po
  }
  zmena()
}

function zacit() {
  s.bitva = bitva(s.nastaveni); s.rozkazy = {}; s.odhady = {}; s.veleniZbyva = 3; s.vybrany = null; s.historie = []; s.zaznam = null
  s.bitva.svazy.filter(x => x.strana === 'hrac').forEach(x => { s.rozkazy[x.id] = rozkaz(x.id) })
  spocitat(); s.faze = 'planovani'; zmena()
}

const kampan = vytvorKampan(PRIBEH, rizeni, {
  stav: () => s, zmen: (n) => { Object.assign(s, n); zmena() }, uloz() {}, klik() {}, zvukFaze() {}, zaber() {},
  async zahraj(z) {
    s.bitva = zMise(z); s.rozkazy = {}; s.odhady = {}; s.veleniZbyva = 3; s.vybrany = null; s.historie = []; s.zaznam = null; s.vysilacka = []
    s.bitva.svazy.filter(x => x.strana === 'hrac').forEach(x => { s.rozkazy[x.id] = rozkaz(x.id) })
    spocitat(); s.faze = 'planovani'; zmena()
  },
})

const hra: Hra = {
  stav: s,
  odber(f) { posluchaci.push(f); return () => { posluchaci = posluchaci.filter(x => x !== f) } },
  akce: {
    ...kampan.akce,
    psani() {},
    kousek(id, ano) { uprav(id, { kousek: ano }) },
    nastavit(n) { s.nastaveni = { ...s.nastaveni, ...n }; zmena() },
    async zacit() { zacit() },
    vybrat(id) { s.vybrany = id; zmena() },
    rezim(r) { s.rezim = r; zmena() },
    formace(id, f) { uprav(id, { formace: f }) },
    postoj(id, p) { uprav(id, { postoj: p }) },
    zasah(id, z) { uprav(id, { zasah: z }) },
    hladina(id, h) { uprav(id, { kam: { x: 0, z: 0, ...s.rozkazy[id].kam, hladina: h } }) },
    cil(id, cil) { uprav(id, { cil }) },
    kryt(id, kryje) { uprav(id, { kryje }) },
    zpet() { const p = zpetne.pop(); if (p) { s.rozkazy = JSON.parse(p); spocitat(); zmena() } },
    zrusit(id) { uprav(id, rozkaz(id)) },
    poradit() { for (const id in s.rozkazy) s.rozkazy[id] = { ...s.rozkazy[id], cil: 's1' }; spocitat(); zmena() },
    async provest() { s.zaznam = zaznam(s.bitva!); s.historie.push(s.zaznam); hraj() },
    async znovuPrehrat() { hraj() },
    dalsiKolo() {
      if (s.faze === 'zprava') { kampan.pokracujPoZprave(); return }
      if (s.tazeni && s.bitva?.konec) { kampan.poBitve(s.bitva); return }
      s.bitva = structuredClone(s.zaznam!.po); s.faze = 'planovani'; s.vybrany = null; spocitat(); zmena() },
    preskocit: konecPrehravani,
    rychlost(r) { s.rychlost = r; zmena() },
    film(z) { s.film = z; zmena() },
    kamera() {},
    vzdat() { konec('souper', 'vzdal') },
    doMenu() { clearInterval(casovac); s.faze = 'menu'; s.bitva = null; s.tazeni = null; s.vysilacka = []; zmena() },
    napoveda(k) { s.napoveda = k; zmena() },
    zvuk(z) { s.zvuk = { ...s.zvuk, ...z }; zmena() },
  },
}

function konec(vitez: 'hrac' | 'souper', duvod: 'vlajkova' | 'vzdal') {
  clearInterval(casovac)
  const b = s.bitva!
  const z = (str: string) => b.svazy.filter(x => x.strana === str).reduce((a, x) => a + x.lode.filter(t => t <= 0).length, 0)
  const c = (str: string) => b.svazy.filter(x => x.strana === str).reduce((a, x) => a + x.lode.length, 0)
  b.konec = { vitez, duvod, ztraty: { hrac: z('hrac'), souper: z('souper') }, celkem: { hrac: c('hrac'), souper: c('souper') }, body: { hrac: 0, souper: 0 } }
  s.faze = 'konec'; zmena()
}

/** Skok rovnou do fáze, pro přepínač a snímky. */
export function skok(f: Faze, velikost?: Velikost) {
  clearInterval(casovac); s.napoveda = null
  s.tazeni = null; s.vysilacka = []
  if (velikost) s.nastaveni = { ...s.nastaveni, velikost }
  if (f === 'menu') return hra.akce.doMenu()
  if (f === 'nahravani') { s.faze = f; zmena(); return }
  zacit()
  if (f === 'planovani') return
  for (let i = 0; i < (f === 'konec' ? 5 : 1); i++) {
    s.zaznam = zaznam(s.bitva!); s.historie.push(s.zaznam)
    if (f === 'konec') s.bitva = structuredClone(s.zaznam.po)
  }
  if (f === 'prehravani') { hraj(); return }
  if (f === 'konec') return konec('hrac', 'vlajkova')
  s.faze = f; zmena()
}

const koren = document.getElementById('ui')!
pripojUI(koren, hra)
Object.assign(window, { hra, skok })
const q = new URLSearchParams(location.search)
const prep = document.getElementById('prepinac') as HTMLSelectElement
if (q.has('bez')) prep.remove()
prep.onchange = () => skok(prep.value as Faze)
if (q.get('faze')) skok(q.get('faze') as Faze)

/** Skok do obrazovky tažení: 'mapa', 'brifink', 'lodenice', 'rozhovor', 'volby', 'zprava', 'prohra', 'epilog', 'mise', 'pevnost'. */
export function tazeni(kam: string, poradi = 2) {
  hra.akce.doMenu(); s.napoveda = null
  const t = rizeni.nove({ obtiznost: 'stredni', osloveni: 'Admirálko', seed: 5 })
  t.ocel = 190; t.flotila = t.flotila.map((x, i) => ({ ...x, lodi: Math.max(1, x.lodi - [2, 9, 31, 0, 12, 4][i]), praxe: 5, vylepseni: i === 0 ? ['pancir'] : [] }))
  const i = kam === 'epilog' ? 12 : kam === 'pevnost' ? 6 : poradi
  t.dalsi = i; t.priznaky = i < 12 ? { ['_dalsi:m' + (i + 1)]: true } : { '_dalsi:x': true }
  t.historie = PRIBEH.mise.slice(0, i).map((m, k) => ({ id: m.id, vyhra: k !== 2, kol: 5, ztraty: 12 + k * 7, zniceno: 40, vedlejsi: [] }))
  if (i > 2) t.padli = [{ jmeno: 'Krtci', velitel: 'novak', mise: 'm3' }]
  Object.assign(s, { tazeni: t, ulozene: t })
  if (kam === 'menu') { Object.assign(s, { tazeni: null, faze: 'menu' }); zmena(); return }
  if (kam === 'epilog') { t.konec = 'smir'; s.faze = 'epilog'; zmena(); return }
  s.faze = 'mapa'; zmena()
  if (kam === 'mapa') return
  if (kam === 'lodenice') { hra.akce.doLodenice(); return }
  if (kam === 'rozhovor' || kam === 'prolog') { hra.akce.naBrifink(); return }
  s.vybrane = t.flotila.slice(0, 5).map(x => x.id)
  if (kam === 'volby') { const m = PRIBEH.mise[1]; t.dalsi = 1; t.priznaky = { '_dalsi:m2': true }; s.faze = 'rozhovor'; s.rozhovor = { klic: 'pred', repliky: rizeni.repliky(t, m.pred!.otazka), volby: rizeni.volby(t, m.pred), rozhodnuti: m.pred! }; zmena(); return }
  s.faze = 'brifink'; zmena()
  if (kam === 'brifink') return
  void hra.akce.zacitMisi()
  if (kam === 'mise' || kam === 'pevnost') return
  const po = structuredClone(s.bitva!)
  po.konec = { vitez: kam === 'prohra' ? 'souper' : 'hrac', duvod: 'cile', ztraty: { hrac: 30, souper: 60 }, celkem: { hrac: 100, souper: 100 }, body: { hrac: 0, souper: 0 } }
  po.svazy.forEach((x, k) => { if (x.strana === 'hrac') x.lode = x.lode.map((v, j) => (j < [1, 6, 14, 36, 3][k % 5] ? 0 : v)) })
  po.mise!.cile.forEach((c, k) => { c.stav = k === 2 || kam === 'prohra' ? 'nesplnen' : 'splnen' })
  kampan.poBitve(po)
}
Object.assign(window, { tazeni })
