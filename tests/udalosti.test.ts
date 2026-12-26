import { describe, expect, it } from 'vitest'
import { nahoda, type Nahoda } from '../src/jadro/nahoda'
import type { KdyzPriznak, Replika, SvazTazeni } from '../src/tazeni/typy'
import { novaVyprava, zmenVSystemu, zvolCestu } from '../src/system/pruloma'
import { ODMENY_TEXTY } from '../src/flotila/texty'
import { TYPY, type TypSystemu } from '../src/system/sablony'
import {
  dostupne, LIDE_CESTY, popisNasledku, postavaCesty, repliky, udalost, UDALOSTI, uplatni, volbyUdalosti, vyberUdalost,
  type KdeUdalost, type Nasledek, type StavCesty, type UdalostCesty,
} from '../src/system/udalosti'
import {
  HLASENI, hlaska, JMENA_HVEZD, JMENA_MAJAKU, JMENA_STANIC, JMENA_SYSTEMU, JMENA_TELES, KOMENTARE, komentarStabu, konecVypravy, POPISY_SYSTEMU, pritomni, VELITELE, VYPRAVY,
  type DruhHlaseni, type DuvodKomentare, type IdVypravy, type Vyprava,
} from '../src/system/vypravy'

const TYPY_SYSTEMU = Object.keys(TYPY) as TypSystemu[]
const KDE: KdeUdalost[] = ['cesta', 'stanice', 'vrak', 'mesic', 'pas', 'majak']
const flotila = (v: Vyprava): SvazTazeni[] => v.flotila.map((n, i) => ({ id: n.id, jmeno: n.jmeno, trida: n.trida, lodi: n.lodi, maxLodi: n.lodi, velitel: n.velitel ?? null, zkusenost: n.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
const novy = (v: Vyprava, o: Partial<StavCesty> = {}): StavCesty => ({ vyprava: v.id, system: 1, typ: 'pas', palivo: v.palivo, naboje: v.naboje, ocel: v.ocel, moralka: v.moralka, zdrzeni: 0, mapa: [], flotila: flotila(v), priznaky: { ...v.priznaky }, videne: {}, ...o })
const volby = UDALOSTI.flatMap((u) => u.volby.map((v) => ({ u, v })))

interface Pruchod { zaznelo: Set<string>; videne: string[]; volby: string[]; konec: ReturnType<typeof konecVypravy>; vyprava: IdVypravy; s: StavCesty }
/** Projede výpravu nanečisto: v každém systému událost na cestě a dvě u těles, mezi tím ztráty a doplňování. */
function projed(v: Vyprava, r: Nahoda): Pruchod {
  let s = novy(v)
  if (r() < 0.4) s.priznaky[r() < 0.5 ? 'odemceno_hlasy' : 'odemceno_dluhy'] = true
  const smula = r() < 0.3 ? 0.05 : r() * 0.6
  const p: Omit<Pruchod, 'konec' | 's'> = { zaznelo: new Set(), videne: [], volby: [], vyprava: v.id }
  const slys = (kde: string, x: Replika[], min: number, max: number, stav = s) => {
    const y = repliky(stav, x)
    expect(y.length, `${kde}: ${y.map((z) => z.text).join(' / ')}`).toBeGreaterThanOrEqual(min); expect(y.length, kde).toBeLessThanOrEqual(max)
    for (const z of y) p.zaznelo.add(z.text)
  }
  slys(`${v.id} úvod`, v.uvod, 6, 9)
  for (let system = 1; system <= 3; system++) {
    s = { ...s, system, typ: TYPY_SYSTEMU[Math.floor(r() * 7)] }
    for (const kde of ['cesta', KDE[Math.floor(r() * 6)], KDE[Math.floor(r() * 6)]] as KdeUdalost[]) {
      const u = vyberUdalost(s, kde, Math.floor(r() * 1e9))
      if (!u) continue
      slys(u.id, u.text, 2, 5)
      expect([2, 3], u.id).toContain(volbyUdalosti(s, u).length)
      const jde = volbyUdalosti(s, u).filter((x) => x.jde), w = jde[Math.floor(r() * jde.length)], pred = s
      s = uplatni(s, u, w.id)
      slys(`${u.id}/${w.id}`, w.odpoved, 1, 4, pred)
      p.videne.push(u.id); p.volby.push(`${u.id}/${w.id}`)
    }
    // střety po cestě: každá flotila má jiné štěstí a občas přijde o celý svaz
    s = { ...s, palivo: Math.min(100, s.palivo + 15), ocel: s.ocel + Math.floor(r() * 30), flotila: s.flotila.map((x) => ({ ...x, lodi: !x.vlajkova && r() < smula * 0.4 ? 0 : Math.max(1, Math.round(x.lodi * (1 - smula * r()))) })).filter((x) => x.lodi > 0) }
    if (system < 3) slys(`${v.id} mezihra ${system}`, v.mezihry[system - 1], 3, 6)
  }
  const konec = konecVypravy(s, r() < 0.8)
  expect(konec.text.length, `${v.id} ${konec.id}`).toBeGreaterThanOrEqual(4); expect(konec.text.length).toBeLessThanOrEqual(8)
  expect(konec.epilog.length, `${v.id} ${konec.id}`).toBeGreaterThanOrEqual(2); expect(konec.epilog.length).toBeLessThanOrEqual(9)
  return { ...p, konec, s }
}
const PRUCHODY = Array.from({ length: 9000 }, (_, i) => projed(VYPRAVY[i % 3], nahoda(i * 7919 + 1)))

const texty: Replika[] = [
  ...UDALOSTI.flatMap((u) => [...u.text, ...u.volby.flatMap((v) => v.odpoved)]),
  ...VYPRAVY.flatMap((v) => [...v.uvod, ...v.mezihry.flat(), ...v.konce.flatMap((k) => [...k.text, ...k.epilog])]),
]
const cisty = (t: string) => {
  expect(t, t).not.toMatch(/["—–]| - |  |\.\.\./)
  expect(t, t).not.toMatch(/\b(jste|byste) (\S+ )?\S*[aeiouyáéíěůú]l[a]?\b(?!i)/)
}

describe('události: data', () => {
  it('čtyřicet událostí a šest odemykaných, každá zvlášť pojmenovaná', () => {
    expect(UDALOSTI).toHaveLength(46)
    expect(new Set(UDALOSTI.map((u) => u.id)).size).toBe(46); expect(new Set(UDALOSTI.map((u) => u.nazev)).size).toBe(46)
  })
  it('mluví jen lidé, kteří existují, a nikdo z cesty není zbytečný', () => {
    for (const r of texty) if (r.kdo !== 'vypravec') expect(postavaCesty(r.kdo), r.kdo).toBeDefined()
    for (const id of Object.keys(LIDE_CESTY)) expect(texty.some((r) => r.kdo === id), id).toBe(true)
  })
  it('délky a typografie', () => {
    for (const r of texty) { expect(r.text.length, r.text).toBeLessThanOrEqual(160); cisty(r.text) }
    for (const { v } of volby) {
      expect(v.text.length, v.text).toBeLessThanOrEqual(48); cisty(v.text)
      if (v.naznak) { expect(v.naznak.length, v.naznak).toBeLessThanOrEqual(80); cisty(v.naznak) }
    }
    for (const u of UDALOSTI) expect(u.nazev.length, u.nazev).toBeLessThanOrEqual(28)
  })
  it('žádná věta se neopakuje', () => {
    const t = texty.map((r) => r.text).filter((x) => x.split(' ').length > 5), dvakrat = t.filter((x, i) => t.indexOf(x) !== i)
    // jediné dvě výjimky: tu samou repliku řekne jiný člověk nebo zazní ve dvou koncích téže výpravy
    expect([...new Set(dvakrat)].length, dvakrat.join('\n')).toBeLessThanOrEqual(2)
  })
  it('každý příznak z podmínek někdo nastavuje', () => {
    const nastavene = new Set(volby.flatMap(({ v }) => Object.keys(v.nasledek.priznaky ?? {})))
    const svazy = new Set([...VYPRAVY.flatMap((v) => v.flotila.flatMap((f) => [f.id, f.velitel ?? ''])), ...volby.flatMap(({ v }) => (v.nasledek.svaz ? [v.nasledek.svaz.id] : []))])
    const podminky = [...texty.map((r) => r.kdyz), ...UDALOSTI.map((u) => u.kdyz), ...volby.map(({ v }) => v.kdyz)].filter((x): x is KdyzPriznak => !!x)
    for (const k of podminky) for (const p of [...(k.je ?? []), ...(k.neni ?? [])]) expect(p.startsWith('tu_') ? svazy.has(p.slice(3)) : p.startsWith('odemceno_') ? p.slice(9) in ODMENY_TEXTY : nastavene.has(p), p).toBe(true)
  })
})

describe('události: následky', () => {
  const bohaty = (u: UdalostCesty): StavCesty => novy(VYPRAVY.find((v) => !u.vypravy || u.vypravy.includes(v.id))!, { palivo: 50, naboje: 50, ocel: 60, moralka: 50, flotila: [...flotila(VYPRAVY[0]), ...flotila(VYPRAVY[2])] })
  it('každá volba něco opravdu změní a UI to umí říct', () => {
    for (const { u, v } of volby) {
      const s = bohaty(u), otisk = JSON.stringify(s)
      const z = { ...s, priznaky: Object.fromEntries([...(v.kdyz?.je ?? []), ...(u.kdyz?.je ?? [])].filter((p) => !p.startsWith('tu_')).map((p) => [p, true])) }
      const po = uplatni(z, u, v.id)
      expect(JSON.stringify(s), 'stav se nesmí měnit na místě').toBe(otisk)
      expect({ ...po, videne: {}, priznaky: {} }, `${u.id}/${v.id}`).not.toEqual({ ...z, videne: {}, priznaky: {} })
      expect(po.videne[u.id]).toBe(1); expect(popisNasledku(v.nasledek).length, `${u.id}/${v.id}`).toBeGreaterThan(0)
      for (const k of ['palivo', 'naboje', 'ocel', 'moralka'] as const) expect(po[k]).toBe(z[k] + (v.nasledek[k] ?? 0))
      expect(po.zdrzeni).toBe(v.nasledek.cas ?? 0)
      if (v.nasledek.lode) expect(po.flotila.reduce((a, x) => a + x.lodi, 0)).toBe(z.flotila.reduce((a, x) => a + x.lodi, 0) + v.nasledek.lode.o)
      if (v.nasledek.svaz) expect(po.flotila.some((x) => x.id === v.nasledek.svaz!.id)).toBe(true)
    }
  })
  it('žádná volba není ve všem lepší než jiná', () => {
    const osy = (n: Nasledek) => [n.palivo ?? 0, n.naboje ?? 0, n.ocel ?? 0, n.moralka ?? 0, -(n.cas ?? 0), n.lode?.o ?? 0, n.svaz ? 1 : 0, n.ztrati ? -1 : 0, n.mapa?.length ?? 0, Number(n.priznaky?.lide ?? 0)]
    const spatne: string[] = []
    for (const u of UDALOSTI) for (const a of u.volby) for (const b of u.volby) if (a !== b && JSON.stringify(a.kdyz) === JSON.stringify(b.kdyz) && osy(a.nasledek).every((x, i) => x >= osy(b.nasledek)[i])) spatne.push(`${u.id}: ${a.id} poráží ${b.id}`)
    expect(spatne).toEqual([])
  })
  it('i úplně vybrakovaná flotila má u nabídnuté události aspoň jednu možnost', () => {
    for (const v of VYPRAVY) for (const system of [1, 2, 3]) for (const typ of TYPY_SYSTEMU) for (const kde of KDE) {
      const s = novy(v, { system, typ, palivo: 0, naboje: 0, ocel: 0, moralka: 0, flotila: [{ ...flotila(v)[0], lodi: 1 }], priznaky: Object.fromEntries(volby.flatMap(({ v: w }) => Object.keys(w.nasledek.priznaky ?? {})).map((p) => [p, true])), videne: system > 1 ? Object.fromEntries(UDALOSTI.filter((u) => !u.po).map((u) => [u.id, 1])) : {} })
      for (const u of dostupne(s, kde)) expect(volbyUdalosti(s, u).filter((x) => x.jde).length, u.id).toBeGreaterThan(0)
    }
  })
  it('na co nemáme, to nejde, a je vidět proč', () => {
    const s = novy(VYPRAVY[0], { ocel: 5 }), v = volbyUdalosti(s, udalost('sekyra')!)
    expect(v.find((x) => x.id === 'hotove')).toMatchObject({ jde: false, proc: 'Na tohle nemáme ocel.' })
    expect(() => uplatni(s, udalost('sekyra')!, 'hotove')).toThrow()
  })
  it('následek se propíše i na mapu systému', () => {
    const s0 = novaVyprava(VYPRAVY[0], { seed: 5, obtiznost: 'stredni' }), s = zvolCestu(s0, s0.nabidka[0].id)
    const kdo = s.stavSystemu!.uskupeni.find((u) => u.strana === 'hrac')!, po = zmenVSystemu(s, kdo.id, (x) => uplatni(x, udalost('tanker')!, 'konvoj'))
    const n = po.stavSystemu!.uskupeni.find((u) => u.id === kdo.id)!
    expect(n.palivo).toBe(kdo.palivo + 15); expect(n.svazy.some((x) => x.id === 'cisterna')).toBe(true); expect(po.stavSystemu!.lhuta).toBe(s.stavSystemu!.lhuta - 1)
  })
})

describe('události: cesta', () => {
  it('aspoň osm navazujících a vždycky až o systém dál', () => {
    expect(UDALOSTI.filter((u) => u.po).length).toBeGreaterThanOrEqual(8)
    for (const u of UDALOSTI) if (u.po) expect(udalost(u.po), u.po).toBeDefined()
    for (const p of PRUCHODY) for (const id of p.videne) { const po = udalost(id)!.po; if (po) { expect(p.videne).toContain(po); expect(p.s.videne[po]).toBeLessThan(p.s.videne[id]) } }
  })
  it('každá událost a volba se dá potkat, nic se neopakuje', () => {
    const v = new Set(PRUCHODY.flatMap((p) => p.volby))
    expect(volby.map((x) => `${x.u.id}/${x.v.id}`).filter((x) => !v.has(x))).toEqual([])
    for (const p of PRUCHODY) expect(new Set(p.videne).size).toBe(p.videne.length)
  })
  it('na navázání dojde aspoň ve dvou výpravách ze tří', () => {
    expect(PRUCHODY.filter((p) => p.videne.some((x) => udalost(x)!.po)).length / PRUCHODY.length).toBeGreaterThan(0.66)
  })
  it('rozhodnutí, na kterém stojí konec, potká hráč skoro vždycky', () => {
    for (const [v, id] of [[VYPRAVY[0], 'paka'], [VYPRAVY[1], 'kupole'], [VYPRAVY[2], 'stitek']] as const) {
      let n = 0
      for (let i = 0; i < 400; i++) if (vyberUdalost(novy(v, { system: 3, videne: { sekyra: 1, tanker: 1, jiskra: 2 }, priznaky: { sekyra: true } }), 'cesta', i)?.id === id) n++
      expect(n, id).toBeGreaterThan(240)
    }
  })
  it('stejný seed, stejná událost', () => { const s = novy(VYPRAVY[1]); expect(vyberUdalost(s, 'cesta', 9)).toBe(vyberUdalost(s, 'cesta', 9)) })
})

describe('výpravy', () => {
  it('tři, každá s jinou flotilou, důvodem a pronásledovatelem', () => {
    expect(VYPRAVY).toHaveLength(3)
    for (const co of ['pronasleduje', 'duvod', 'nazev'] as const) expect(new Set(VYPRAVY.map((v) => v[co])).size).toBe(3)
    for (const v of VYPRAVY) { expect(v.konce).toHaveLength(4); expect(v.flotila[0].id).toBe('kovarna'); expect(v.popisek.length).toBeLessThanOrEqual(90); expect(new Set(v.flotila.map((f) => f.id)).size).toBe(v.flotila.length) }
  })
  it('všech dvanáct konců je dosažitelných a nezůstala v nich nevyplněná místa', () => {
    const n: Record<string, number> = {}
    for (const p of PRUCHODY) { n[`${p.vyprava}/${p.konec.id}`] = (n[`${p.vyprava}/${p.konec.id}`] ?? 0) + 1; for (const r of [...p.konec.text, ...p.konec.epilog]) expect(r.text).not.toMatch(/[{}]|NaN|undefined/) }
    for (const v of VYPRAVY) for (const k of v.konce) expect(n[`${v.id}/${k.id}`] ?? 0, `${v.id}/${k.id} ${JSON.stringify(n)}`).toBeGreaterThan(20)
  })
  it('každá replika a řádek epilogu někdy zazní', () => {
    const slyseno = new Set(PRUCHODY.flatMap((p) => [...p.zaznelo, ...p.konec.text.map((r) => r.text), ...p.konec.epilog.map((r) => r.text)]))
    expect([...new Set(texty.map((r) => r.text))].filter((t) => !t.includes('{') && !slyseno.has(t))).toEqual([])
  })
  it('konec odpovídá tomu, co došlo', () => {
    const [z, k, t] = VYPRAVY
    expect(konecVypravy(novy(z), true).id).toBe('vecere'); expect(konecVypravy(novy(z), false).id).toBe('sest')
    expect(konecVypravy(novy(z, { priznaky: { kunaZustal: true } }), true).id).toBe('kuna')
    expect(konecVypravy(novy(k), true).text.some((r) => r.text.includes('3\u00a0108'))).toBe(true)
    expect(konecVypravy(novy(k, { flotila: flotila(k).filter((x) => x.id !== 'perina') }), true).id).toBe('neuplna')
    expect(konecVypravy(novy(k, { priznaky: { lide: -400, zustali: 400 } }), true)).toMatchObject({ id: 'adresy' })
    expect(konecVypravy(novy(t), true).id).toBe('skladem'); expect(konecVypravy(novy(t, { flotila: flotila(t).slice(0, 4) }), true).id).toBe('splneno')
    expect(konecVypravy(novy(t, { flotila: flotila(t).slice(0, 4), priznaky: { kamnaPredana: true } }), true).id).toBe('doruceno')
  })
})

describe('jména, systémy a hlášení', () => {
  it('jména se v seznamech neopakují a nejsou dlouhá', () => {
    for (const s of [JMENA_SYSTEMU, JMENA_HVEZD, JMENA_TELES, JMENA_STANIC, JMENA_MAJAKU, ...Object.values(VELITELE).map((v) => v.map((x) => x.jmeno))]) { expect(new Set(s).size).toBe(s.length); for (const j of s) expect(j.length, j).toBeLessThanOrEqual(18) }
    expect(Object.keys(POPISY_SYSTEMU).sort()).toEqual([...TYPY_SYSTEMU].sort())
    for (const p of Object.values(POPISY_SYSTEMU)) for (const t of [p.popis, p.rada]) { expect(t.length, t).toBeLessThanOrEqual(110); cisty(t) }
  })
  it('aspoň dvanáct druhů hlášení po pěti větách do 90 znaků, bez opakování', () => {
    expect(Object.keys(HLASENI).length).toBeGreaterThanOrEqual(12)
    const vse = Object.values(HLASENI).flat().map((x) => x[1])
    expect(new Set(vse).size).toBe(vse.length)
    for (const [d, h] of Object.entries(HLASENI)) { expect(h.length, d).toBeGreaterThanOrEqual(5); expect(new Set(h.map((x) => x[0])).size, d).toBeGreaterThanOrEqual(3); for (const [kdo, t] of h) { expect(postavaCesty(kdo)).toBeDefined(); expect(t.length, t).toBeLessThanOrEqual(90); cisty(t) } }
  })
  it('mluví jen ti, kdo jsou s flotilou', () => {
    for (const d of Object.keys(HLASENI) as DruhHlaseni[]) for (let i = 0; i < 40; i++) { expect(['varga', 'reyes']).toContain(hlaska(d, i).kdo); expect(['varga', 'reyes', 'sip']).toContain(hlaska(d, i, ['sip']).kdo) }
    expect(pritomni(novy(VYPRAVY[0]))).toEqual(['haas', 'roth']); expect(pritomni(novy(VYPRAVY[2]))).toEqual(['haas', 'roth', 'rook'])
  })
  it('komentáře k dráze se vejdou i s nejdelšími jmény', () => {
    for (const duvod of Object.keys(KOMENTARE).filter((x) => x !== 'miziBezCile') as DuvodKomentare[]) for (const kdo of [undefined, 'varga', 'reyes', 'sip', 'haas', 'roth', 'rook', 'krahe', 'ragna']) for (const cil of duvod === 'mizi' ? ['Loděnice nad kaňonem', null] : ['Loděnice nad kaňonem']) for (const hodin of [1, 3, 12]) for (let seed = 0; seed < 12; seed++) {
      const { text, kdo: mluvi } = komentarStabu({ duvod, cil, cil2: 'Přístav domobrany', hodin, stari: hodin, seed }, kdo)
      expect(text.length, text).toBeLessThanOrEqual(90); expect(text).not.toMatch(/[{}]|undefined|null/); cisty(text)
      if (!kdo) expect(['varga', 'reyes']).toContain(mluvi)
      if (kdo === 'krahe' || kdo === 'ragna') expect(mluvi).toBe(kdo)
    }
  })
})
