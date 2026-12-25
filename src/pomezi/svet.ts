/** Založení nové hry: mapa ze seedu, domovy stran, stráže, první loď. */
import { JMENA_LODI, JMENA_SOUSTAV, POCET_SOUSTAV, PREDPONA, SOUPERI, TRIDY } from './data'
import type { Frakce, Lod, Majitel, Modul, Obtiznost, Soustava, StavPomezi, Strana, Velikost } from './typy'
import { MISTA_MODULU, novyKapitan } from './vyzbroj'

/** mulberry32 nad stavem hry */
export function nahoda(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0
  let t = Math.imul(s.rng ^ (s.rng >>> 15), s.rng | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const cele = (s: { rng: number }, a: number, b: number): number => a + Math.floor(nahoda(s) * (b - a + 1))

export const SIRKA = 1000
export const VYSKA = 620

/** Gabrielův graf: spojí blízké body, trasy se nekříží a mapa je vždy souvislá */
function trasy(b: { x: number; y: number }[]): number[][] {
  const d2 = (i: number, j: number): number => (b[i].x - b[j].x) ** 2 + (b[i].y - b[j].y) ** 2
  return b.map((_, i) => b.map((_, j) => j).filter(j => j !== i
    && b.every((_, k) => k === i || k === j || d2(i, k) + d2(j, k) >= d2(i, j))))
}

/** počty skoků z jedné soustavy do všech */
export function skoky(soustavy: readonly Pick<Soustava, 'sousedi'>[], z: number): number[] {
  const d = soustavy.map(() => Infinity)
  d[z] = 0
  const fronta = [z]
  for (const i of fronta) for (const j of soustavy[i].sousedi) if (d[j] === Infinity) { d[j] = d[i] + 1; fronta.push(j) }
  return d
}

const MODUL_SOUPERE: Record<string, Modul[]> = { dorada: ['sachty', 'plosiny', 'stity', 'laser'], korzari: ['pohon', 'laser', 'vysadek', 'sachty'], liga: ['protirakety', 'stity', 'senzory', 'dilna'] }

export function novaLod(s: StavPomezi, strana: Majitel, trida: string, kde: number, o: Partial<Lod> = {}): Lod {
  const zasobnik = JMENA_LODI[strana]
  const obsazena = new Set(s.lode.map(l => l.jmeno))
  let jmeno = ''
  for (let i = 0; !jmeno; i++) {
    const j = PREDPONA[strana] + zasobnik[(s.dalsiId + i) % zasobnik.length] + (i >= zasobnik.length ? ` ${Math.floor(i / zasobnik.length) + 1}` : '')
    if (!obsazena.has(j)) jmeno = j
  }
  const lod: Lod = { id: s.dalsiId++, strana, trida, jmeno, kde, odkud: null, cil: null, trup: 1, zasoby: 1, bitvy: 0, ...o }
  if (strana === 'hrac') lod.kapitan ??= s.volni?.shift() ?? novyKapitan(s, () => nahoda(s))
  // pozdější lodě soupeřů už nevyplouvají holé
  else if (strana !== 'nikdo' && !lod.moduly) {
    const n = Math.min(MISTA_MODULU[trida] ?? 0, Math.floor((s.kolo - 1) / { lehka: 14, stredni: 9, tezka: 6 }[s.obtiznost])), z = MODUL_SOUPERE[strana]
    if (n > 0) lod.moduly = Array.from({ length: n }, (_, i) => z[(lod.id + i) % z.length])
  }
  s.lode.push(lod)
  return lod
}

function body(r: { rng: number }, n: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  let mez = 1.05 * Math.sqrt((SIRKA * VYSKA) / n)
  for (let pokus = 0; out.length < n; pokus++) {
    if (pokus > 60) { mez *= 0.93; pokus = 0 }
    const p = { x: 55 + nahoda(r) * (SIRKA - 110), y: 50 + nahoda(r) * (VYSKA - 110) }
    if (out.every(q => Math.hypot(p.x - q.x, p.y - q.y) >= mez)) out.push(p)
  }
  return out
}

/** domovy co nejdál od sebe; každý aspoň se dvěma sousedy */
function domovy(sousedi: number[][], n: number): number[] {
  const g = sousedi.map(s => ({ sousedi: s }))
  const d = g.map((_, i) => skoky(g, i))
  let nej: number[] = []
  let skore = -1
  const zkus = (v: number[], od: number): void => {
    if (v.length === n) {
      const m = v.flatMap((a, i) => v.slice(i + 1).map(b => d[a][b]))
      // hlavně nejkratší vzdálenost, pak ať mají všichni podobný výchozí prostor
      const st = v.map(i => sousedi[i].length)
      const x = Math.min(...m) * 100 + m.reduce((a, b) => a + b, 0) - 6 * (Math.max(...st) - Math.min(...st))
      if (x > skore) { skore = x; nej = v }
      return
    }
    for (let i = od; i < sousedi.length; i++) if (sousedi[i].length >= 2) zkus([...v, i], i + 1)
  }
  zkus([], 0)
  return nej
}

export function novaHra(seed: number, obtiznost: Obtiznost = 'stredni', velikost: Velikost = 'mala'): StavPomezi {
  const r = { rng: seed >>> 0 }
  const n = POCET_SOUSTAV[velikost]
  const strany: Strana[] = ['hrac', ...SOUPERI[velikost]]
  let b = body(r, n)
  let sousedi = trasy(b)
  let doma = domovy(sousedi, strany.length)
  // domovy nesmějí sousedit
  for (let i = 0; i < 40 && doma.some((a, k) => doma.slice(k + 1).some(c => sousedi[a].includes(c))); i++) {
    b = body(r, n); sousedi = trasy(b); doma = domovy(sousedi, strany.length)
  }
  // hráč dostane domov nejvíc vlevo, ať mapu čte od kraje
  doma.sort((p, q) => b[p].x - b[q].x)
  const jmena = [...JMENA_SOUSTAV]
  const soustavy: Soustava[] = b.map((p, id) => {
    const jmeno = jmena.splice(cele(r, 0, jmena.length - 1), 1)[0]
    const i = doma.indexOf(id)
    const s: Soustava = {
      id, jmeno, x: Math.round(p.x), y: Math.round(p.y), sousedi: sousedi[id], vlastnik: null,
      ruda: cele(r, 1, 3), plyn: cele(r, 1, 3), zivot: Math.max(0, cele(r, -1, 2)), mista: cele(r, 2, 4),
      asteroidy: nahoda(r) < 0.4, budovy: {}, nalez: cele(r, 0, 5) * 10,
    }
    if (i >= 0) {
      Object.assign(s, {
        vlastnik: strany[i], domov: strany[i], ruda: 2, plyn: 2, zivot: 3, mista: 5, nalez: 0,
        budovy: { dul: 1, rafinerie: 1, habitat: 1, lodenice: 1 },
      })
    }
    return s
  })
  const s: StavPomezi = {
    v: 1, seed: seed >>> 0, rng: r.rng, obtiznost, velikost, kolo: 1, dalsiId: 1,
    soustavy, lode: [], stavby: [], znam: [], mir: {}, faze: 'tah', bitva: null, korist: [],
    frakce: strany.map((strana): Frakce => ({
      strana, ruda: 60, palivo: 40, lide: 30, vyzkum: 0,
      tech: { rakety: 0, obrana: 0, pohon: 0, tezba: 0, pruzkum: 0 }, porazena: false,
    })),
    udalost: null, bylyUdalosti: [], zpravy: [], konec: null, historie: [],
    statistika: { bitev: 0, vyhranych: 0, velenych: 0, zajatych: 0, ztracenych: 0 },
  }
  for (const x of soustavy) {
    if (!x.domov) continue
    novaLod(s, x.domov, TRIDY[x.domov][0], x.id)
    // bohatší soupeři mají i loď navíc
    if (obtiznost === 'tezka' && x.domov !== 'hrac') novaLod(s, x.domov, TRIDY[x.domov][0], x.id)
  }
  for (const x of soustavy) {
    if (x.domov) continue
    const daleko = Math.min(...doma.map(h => skoky(soustavy, h)[x.id]))
    if (daleko < 2 || nahoda(s) > 0.6) continue
    const tezka = nahoda(s) < 0.35
    novaLod(s, 'nikdo', tezka ? 'cl-korzar' : 'dd-korzar', x.id)
    if (nahoda(s) < 0.5) novaLod(s, 'nikdo', 'dd-korzar', x.id)
    x.nalez += 30 // co stojí za to hlídat
  }
  return s
}

/** s kým hráč přiletěl: každý první krok je jiný a odpadne čekání na první kolonii */
export const KONCESE = ['osadnici', 'namornici', 'inzenyri'] as const
export type Koncese = typeof KONCESE[number]
export function udelKoncesi(s: StavPomezi, k: Koncese): void {
  const doma = s.soustavy.find(x => x.domov === 'hrac')!, f = s.frakce.find(x => x.strana === 'hrac')!
  // soupeři nepřiletěli s prázdnou
  for (const x of s.frakce) if (x !== f) { x.ruda += 45; x.palivo += 10 }
  if (k === 'osadnici') {
    // nejlepší volný soused, kterého nikdo nehlídá
    const c = doma.sousedi.map(i => s.soustavy[i]).filter(x => !x.vlastnik && !s.lode.some(l => l.kde === x.id))
      .sort((a, b) => b.ruda + b.plyn + b.zivot - (a.ruda + a.plyn + a.zivot))[0]
    if (c) { c.vlastnik = 'hrac'; f.lide += 4 } else f.ruda += 40
  } else if (k === 'namornici') {
    novaLod(s, 'hrac', TRIDY.hrac[0], doma.id)
    f.lide += 8; f.palivo += 10
  } else {
    doma.budovy.laborator = 1
    f.tech.tezba = 1; f.lide += 6
  }
}
