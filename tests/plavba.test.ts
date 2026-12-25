import { beforeEach, describe, expect, it } from 'vitest'
import { KLIC, popisPrulomu, sinPrulomu, ulozenyPrulom, vytvorPlavbu, zasoby, type PlavbaStav } from '../src/hra/plavba'
import type { StavBitvy } from '../src/jadro/typy'
import { vychody, vytvorSystem } from '../src/system'
import { volbyUdalosti, udalost } from '../src/system/udalosti'
import { stavCesty } from '../src/system/pruloma'
import type { StavSystemu } from '../src/system/typy'
import type { VstupOvladace } from '../src/ui/system.ovladac'

const R = vytvorSystem()
const sklad = new Map<string, string>()
beforeEach(() => {
  sklad.clear()
  globalThis.localStorage = { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => void sklad.set(k, v), removeItem: (k: string) => void sklad.delete(k) } as Storage
})

function hra() {
  let stav!: PlavbaStav, faze = '', mapa: Omit<VstupOvladace, 'mapa'>, otevrena = false, bitva: StavBitvy | null = null
  const p = vytvorPlavbu({
    ukaz: (f, s) => { faze = f; stav = s },
    zahraj: async (b) => { bitva = b },
    vytvorOvladac: (v) => { mapa = v; return { otevri: async () => { otevrena = true }, zavri: () => { otevrena = false } } as never },
    pozadi() {}, menu() { faze = 'menu' },
  })
  return { p, a: p.akce, get s() { return stav }, get faze() { return faze }, get mapa() { return mapa }, get otevrena() { return otevrena }, get bitva() { return bitva! }, get m() { return p.stav.v!.stavSystemu! } }
}
type Hra = ReturnType<typeof hra>
/** jako znovu načtená stránka */
function nacti(): Hra { const h = hra(); h.p.otevrit(); h.a.pokracovat(); return h }
const otisk = (h: Hra) => { const s = h.p.stav; return JSON.stringify([s.obrazovka, s.v, s.udalost, s.hlaseni, s.porada, s.pribeh]) }

/** Jedna hodina bez soupeře a min k prvnímu východu. */
function hodina(h: Hra) {
  let m: StavSystemu = { ...h.m, uskupeni: h.m.uskupeni.filter((u) => u.strana === 'hrac'), miny: [], lhuta: 999, telesa: h.m.telesa.map((t) => (t.druh === 'majak' ? { ...t, drzi: null } : t)) }
  if (m.uskupeni[0].rozkaz?.typ !== 'majak') m = R.rozkaz(m, m.uskupeni[0].id, { typ: 'majak', teleso: vychody(m)[0].id })
  h.mapa.uloz(m)
  h.mapa.prehrano(R.hodina(m))
}
/** Jeden krok, ať je na obrazovce cokoli. */
function dal(h: Hra) {
  const o = h.s.obrazovka
  if (o === 'pribeh' || o === 'hlaseni') h.a.dal()
  else if (o === 'cesta') h.a.zvol(h.s.v!.nabidka[0].id)
  else if (o === 'plavba') hodina(h)
  else if (o === 'udalost') {
    if (h.s.udalost!.vysledek) h.a.dal()
    else h.a.volba(volbyUdalosti(stavCesty(h.s.v!), udalost(h.s.udalost!.id)!).find((v) => v.jde)!.id)
  }
}
/** Dovede čerstvou výpravu na mapu prvního systému. */
function naMape(): Hra {
  const h = hra()
  h.p.otevrit(); h.a.nova('zadnivoj', 'stredni'); h.a.dal(); h.a.zvol(h.s.v!.nabidka[0].id)
  while (h.s.obrazovka !== 'plavba') dal(h)
  return h
}
/** Postaví soupeře hráči před nos a letí, dokud nevznikne střet. */
function kestretu(h: Hra): Hra {
  const m = h.m, nas = m.uskupeni.find((u) => u.strana === 'hrac')!, cizi = m.uskupeni.find((u) => u.strana === 'souper')!
  h.mapa.uloz({ ...m, miny: [], telesa: m.telesa.map((t) => ({ ...t, udalost: undefined })), uskupeni: [nas, { ...cizi, poloha: [nas.poloha[0] + 0.2, nas.poloha[1], nas.poloha[2]], rychlost: nas.rychlost }] })
  for (let i = 0; i < 10 && !h.m.stret; i++) h.mapa.prehrano(R.hodina(h.m))
  h.mapa.doBoje(h.m.stret!)
  return h
}
const vyhra = (b: StavBitvy): StavBitvy => ({ ...b, kolo: 3, konec: { vitez: 'hrac', duvod: 'zniceni' } as never, svazy: b.svazy.map((x, i) => (x.strana === 'souper' ? { ...x, lode: x.lode.map(() => 0) } : i === 0 ? { ...x, lode: x.lode.map((l, j) => (j < 4 ? 0 : l)) } : x)) })

describe('průběh Průlomu', () => {
  it('od výběru přes tři systémy na konec; po každém kroku jde stránku zavřít', () => {
    let h = hra()
    h.p.otevrit()
    expect(h.s.obrazovka).toBe('vyber'); expect(h.s.ulozena).toBeNull()
    h.a.nova('zadnivoj', 'lehka')
    expect(h.s.obrazovka).toBe('pribeh'); expect(h.s.v!.faze).toBe('cesta')
    const videne = new Set<string>()
    for (let i = 0; i < 1500 && h.s.obrazovka !== 'konec'; i++) {
      videne.add(h.s.obrazovka)
      const pred = otisk(h)
      h = nacti()
      expect(otisk(h)).toBe(pred)
      dal(h)
    }
    expect(h.s.obrazovka).toBe('konec')
    expect([...videne]).toEqual(expect.arrayContaining(['pribeh', 'cesta', 'plavba', 'udalost']))
    expect(h.otevrena).toBe(false)
    expect(sinPrulomu()).toHaveLength(1)
    const stale = JSON.parse(sklad.get(KLIC)!).navstiveno as string[]
    for (let n = 1; n <= 3; n++) {
      const udalosti = stale.filter((k) => k.startsWith(`${n}:!`)).length
      expect(udalosti).toBeGreaterThanOrEqual(1); expect(udalosti).toBeLessThanOrEqual(2)
    }
    // konec se do síně nezapíše podruhé
    h = hra(); h.p.otevrit(); expect(h.s.ulozena).toBeNull(); expect(popisPrulomu()).toContain('domů')
    expect(sinPrulomu()).toHaveLength(1)
  })

  it('střet: porada, bitva, hlášení, čluny jen jednou', () => {
    const h = kestretu(naMape())
    expect(h.s.obrazovka).toBe('porada'); expect(h.faze).toBe('vyprava'); expect(h.otevrena).toBe(false)
    expect(nacti().s.obrazovka).toBe('porada')
    h.a.boj()
    // zavřená stránka uprostřed bitvy: zpátky na poradu
    expect(nacti().s.obrazovka).toBe('porada')
    h.p.bitvaSkoncila(vyhra(h.bitva))
    const po = nacti()
    expect(po.s.obrazovka).toBe('hlaseni')
    h.p.poBitve(vyhra(h.bitva))
    const x = h.s.hlaseni!
    expect(x.znicili).toBeGreaterThan(0)
    expect(h.s.v!.stretu).toBe(po.s.v!.stretu)
    if (x.cluny) {
      const lode = () => h.m.uskupeni.filter((u) => u.strana === 'hrac').flatMap((u) => u.svazy).reduce((a, s) => a + s.lodi, 0)
      const pred = lode()
      h.a.dal(); expect(h.s.obrazovka).toBe('hlaseni')
      h.a.cluny(true); expect(lode()).toBe(pred + x.cluny.lodi)
      h.a.cluny(true); expect(lode()).toBe(pred + x.cluny.lodi)
    }
    h.a.dal()
    expect(['plavba', 'udalost', 'pribeh', 'konec']).toContain(h.s.obrazovka)
  })

  it('spodní řádek bere lodě, palivo a náboje z mapy, ne ze stavu před vstupem', () => {
    const h = naMape()
    const pred = zasoby(h.p.stav.v!)
    for (let i = 0; i < 2; i++) if (h.p.stav.obrazovka === 'plavba') hodina(h)
    const u = h.m.uskupeni.find((x) => x.strana === 'hrac')!
    expect(zasoby(h.p.stav.v!, u.id).palivo).toBe(Math.round(u.palivo))
    expect(zasoby(h.p.stav.v!, u.id).palivo).toBeLessThan(pred.palivo)
    h.a.vzdat()
    const d = naMape(), start = zasoby(d.p.stav.v!)
    d.mapa.uloz({ ...d.m, uskupeni: d.m.uskupeni.map((x) => (x.strana === 'hrac' ? { ...x, palivo: 41 } : x)) })
    kestretu(d); d.a.boj(); d.p.poBitve(vyhra(d.bitva))
    const x = d.s.hlaseni!, ztraty = x.svazy.reduce((a, s) => a + s.pred - s.po, 0)
    const po = zasoby(d.p.stav.v!, d.s.porada!.hrac), n = d.m.uskupeni.find((x) => x.strana === 'hrac')!
    expect(ztraty).toBeGreaterThan(0)
    expect(po.lode).toBe(start.lode - ztraty)
    expect([po.palivo, po.naboje]).toEqual([Math.round(n.palivo), Math.round(n.naboje)])
    expect(po.palivo).toBeLessThanOrEqual(41)
    expect(po.naboje).toBeLessThan(start.naboje)
  })

  it('výsledek cizí nebo nedohrané bitvy nic nezmění', () => {
    const h = kestretu(naMape())
    h.a.boj()
    h.p.bitvaSkoncila({ ...h.bitva, konec: null })
    h.p.bitvaSkoncila({ ...vyhra(h.bitva), mise: { ...h.bitva.mise!, id: 'jina' } })
    expect(h.p.stav.obrazovka).toBe('porada')
  })

  it('rozkazy z mapy po odchodu do menu nic nepřepíšou; vzdání smaže uloženou', () => {
    const h = naMape()
    const mapa = h.mapa, pred = sklad.get(KLIC)
    h.a.doMenu(); h.p.odejit()
    mapa.uloz({ ...h.s.v!.stavSystemu!, hodina: 99 })
    expect(sklad.get(KLIC)).toBe(pred)
    expect(popisPrulomu()).toContain('1. systém')
    const z = nacti()
    expect(z.s.obrazovka).toBe('plavba'); expect(z.otevrena).toBe(true)
    z.a.vzdat(); expect(z.s.obrazovka).toBe('vyber'); expect(ulozenyPrulom()).toBeNull()
  })

  it('poškozený zápis se nenabízí', () => {
    for (const t of ['{', 'null', '{"verze":1}', '{"verze":1,"v":{"verze":1}}']) { sklad.set(KLIC, t); expect(ulozenyPrulom()).toBeNull() }
  })
})
