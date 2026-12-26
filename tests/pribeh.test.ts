import { describe, expect, it } from 'vitest'
import { novaMise, provedKolo, zkontrolujZadani } from '../src/jadro'
import type { StavBitvy, ZadaniMise } from '../src/jadro'
import { nahoda, type Nahoda } from '../src/jadro/nahoda'
import { PRIBEH } from '../src/pribeh'
import { naplanuj } from '../src/souper'
import { vytvorTazeni } from '../src/tazeni'
import type { KdyzPriznak, Replika, Rozhodnuti, StavTazeni } from '../src/tazeni/typy'

const R = vytvorTazeni(PRIBEH)
const rozhodnuti = PRIBEH.mise.flatMap((m) => [m.pred, m.po].filter((x): x is Rozhodnuti => !!x))
const volby = rozhodnuti.flatMap((r) => r.volby)
const repliky: Replika[] = [
  ...PRIBEH.prolog, ...PRIBEH.mise.flatMap((m) => [...m.uvod, ...m.poVyhre, ...m.poProhre]),
  ...rozhodnuti.flatMap((r) => [...r.otazka, ...r.volby.flatMap((v) => v.odpoved)]), ...PRIBEH.konce.flatMap((k) => [...k.text, ...k.epilog]),
]
const podminky: KdyzPriznak[] = [...repliky.map((r) => r.kdyz), ...PRIBEH.mise.map((m) => m.kdyz), ...rozhodnuti.map((r) => r.kdyz), ...volby.map((v) => v.kdyz), ...PRIBEH.konce.map((k) => k.kdyz)].filter((x): x is KdyzPriznak => !!x)

/** Bitva „nanečisto“: rovnou výsledek, bez počítání kol. */
function vysledek(z: ZadaniMise, vyhra: boolean, r: Nahoda): StavBitvy {
  const b = novaMise(z)
  for (const s of b.svazy) {
    const dil = s.strana === 'hrac' ? r() * (vyhra ? 0.35 : 0.6) : r()
    const zkaza = s.strana === 'hrac' && !s.vlajkova && r() < (vyhra ? 0.04 : 0.15)
    s.lode = s.lode.map((l, i) => (zkaza || i < s.lode.length * dil ? 0 : l))
    if (!s.lode.some((l) => l > 0)) s.stav = 'pryc'
  }
  for (const v of b.mise!.zvraty) for (const a of v.akce) if (a.typ === 'prebeh' && vyhra) { const s = b.svazy.find((x) => x.id === a.svaz); if (s) s.strana = a.ke }
  for (const c of b.mise!.cile) c.stav = c.hlavni ? (vyhra ? 'splnen' : 'nesplnen') : r() < 0.6 ? 'splnen' : 'nesplnen'
  b.kolo = b.maxKol
  b.konec = { vitez: vyhra ? 'hrac' : 'souper', duvod: 'cile', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 1, souper: 1 }, body: { hrac: 0, souper: 0 } }
  return b
}
interface Pruchod { konec: string; sceny: { kde: string; r: Replika[] }[]; zadani: ZadaniMise[]; stav: StavTazeni }
/** Projde celé tažení a u všeho se rozhoduje náhodně. */
function projdi(seed: number, sance = 0.75): Pruchod {
  const r = nahoda(seed), sceny: Pruchod['sceny'] = [], zadani: ZadaniMise[] = []
  let s = R.nove({ obtiznost: (['lehka', 'stredni', 'tezka'] as const)[seed % 3], osloveni: seed % 2 ? 'Admirálko' : 'Admirále', seed })
  const scena = (kde: string, x: Replika[]) => sceny.push({ kde, r: R.repliky(s, x) })
  scena('prolog', PRIBEH.prolog)
  const ptej = (kde: string, x: Rozhodnuti | undefined, pred: Replika[]) => {
    const v = R.volby(s, x)
    if (!v.length) { scena(kde, pred); return }
    scena(kde, [...pred, ...x!.otazka])
    expect(new Set(v.map((y) => y.id)).size, `${kde}: dvě stejné volby`).toBe(v.length)
    expect(v.length, `${kde}: málo voleb`).toBeGreaterThanOrEqual(2)
    const y = v[Math.floor(r() * v.length)]
    s = R.rozhodni(s, x!, y.id)
    scena(`${kde}/${y.id}`, y.odpoved)
  }
  for (let i = 0; i < 40; i++) {
    const m = R.mise(s)
    if (!m) break
    ptej(`${m.id}:uvod`, m.pred, m.uvod)
    // hráč si vybere náhodnou podmnožinu; někdy vezme málo
    const vyber = [...s.flotila].sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * m.mist)).map((x) => x.id)
    const z = R.zadani(s, vyber)
    zadani.push(z)
    const vyhra = r() < sance
    s = R.uzavri(s, vysledek(z, vyhra, r), vyber, 5).stav
    if (vyhra || m.prohraPokracuje) ptej(`${m.id}:${vyhra ? 'vyhra' : 'prohra'}`, m.po, vyhra ? m.poVyhre : m.poProhre)
    else scena(`${m.id}:prohra`, m.poProhre)
  }
  const k = R.konec(s)!
  sceny.push({ kde: `konec:${k.id}`, r: k.text }, { kde: `epilog:${k.id}`, r: k.epilog })
  return { konec: k.id, sceny, zadani, stav: s }
}
const pruchody = Array.from({ length: 1200 }, (_, i) => projdi(i + 1, i % 4 === 0 ? 0.45 : 0.8))

describe('texty', () => {
  it('dvanáct misí ve čtyřech kapitolách', () => {
    expect(PRIBEH.mise.map((m) => m.cislo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(new Set(PRIBEH.mise.map((m) => m.id)).size).toBe(12)
    expect(PRIBEH.konce.map((k) => k.id).sort()).toEqual(['dvere', 'navrat', 'smir', 'vitezstvi'])
  })
  it('mluví jen lidé, kteří existují', () => { for (const r of repliky) if (r.kdo !== 'vypravec') expect(PRIBEH.postavy[r.kdo], r.kdo).toBeDefined() })
  it('repliky do 160 znaků', () => { for (const r of repliky) expect(r.text.length, r.text).toBeLessThanOrEqual(160) })
  it('hlášky: aspoň čtyři na druh, u hlavních šest, do 70 znaků, bez opakování', () => {
    const videne = new Set<string>()
    for (const p of Object.values(PRIBEH.postavy)) for (const [druh, h] of Object.entries(p.hlasky ?? {})) {
      expect(h.length, `${p.id} ${druh}`).toBeGreaterThanOrEqual(p.portret ? 6 : 4)
      for (const t of h) { expect(t.length, t).toBeLessThanOrEqual(70); if (t.split(' ').length > 2) { expect(videne.has(t), t).toBe(false); videne.add(t) } }
    }
    for (const m of ['varga', 'sip', 'haas', 'roth', 'reyes', 'rook', 'krahe']) expect(Object.keys(PRIBEH.postavy[m].hlasky!)).toHaveLength(7)
  })
  it('české uvozovky, žádné dlouhé pomlčky, oslovení jen v pátém pádě za čárkou nebo na začátku', () => {
    for (const r of repliky) {
      expect(r.text, r.text).not.toMatch(/["—–]| - |  /)
      if (r.text.includes('{osloveni}')) expect(r.text).toMatch(/(^|, |\. ){osloveni}[.,?!]/)
    }
  })
  it('o hráči se nemluví v minulém čase s rodem', () => {
    // „jste“ + příčestí v jednotném čísle; množné číslo míří na celou flotilu. Výjimky mluví na někoho jiného.
    const jinemu = ['Kiliáne, vy jste', 'Ten certifikát jste', 'Proč jste to nikomu']
    for (const t of [...repliky.map((r) => r.text), ...volby.flatMap((v) => [v.text, v.naznak ?? ''])]) if (!jinemu.some((x) => t.includes(x))) expect(t, t).not.toMatch(/\b(jste|byste) (\S+ )?\S*[aeiouyáéíěůú]l[a]?\b(?!i)/)
  })
})

describe('příznaky', () => {
  it('každý příznak z podmínek někdo nastavuje', () => {
    const nastavene = new Set([...volby.flatMap((v) => Object.keys(v.nasledek.priznaky ?? {})), ...PRIBEH.mise.flatMap((m) => [...Object.keys(m.odmena.priznaky ?? {}), ...Object.values(m.odmena.zaCil ?? {}).flatMap((c) => Object.keys(c.priznaky ?? {})), `vyhra_${m.id}`, `prohra_${m.id}`])])
    for (const p of Object.keys(PRIBEH.postavy)) nastavene.add(`padl_${p}`)
    for (const p of ['sip', 'haas', 'roth', 'reyes', 'rook', 'dorn']) nastavene.add(`odesel_${p}`)
    for (const x of ['basta', 'jezci', 'krtci', 'jestrabi']) nastavene.add(`ztracen_${x}`)
    for (const k of podminky) for (const p of [...(k.je ?? []), ...(k.neni ?? []), ...Object.keys(k.aspon ?? {})]) expect(nastavene.has(p), p).toBe(true)
  })
  it('odměny za cíle patří cílům, které v misi opravdu jsou', () => {
    for (const m of PRIBEH.mise) {
      const cile = new Set(pruchody.flatMap((p) => p.zadani.filter((z) => z.id === m.id).flatMap((z) => z.cile.map((c) => c.id))))
      for (const id of Object.keys(m.odmena.zaCil ?? {})) expect(cile.has(id), `${m.id}: ${id}`).toBe(true)
    }
  })
})

describe('průchod tažením', () => {
  it('zadání jsou platná při všech volbách a flotilách', () => { for (const p of pruchody) for (const z of p.zadani) expect(zkontrolujZadani(z)).toEqual([]) })
  it('každá scéna má tři až patnáct replik i s otázkou, odpověď aspoň jednu', () => {
    for (const p of pruchody) for (const s of p.sceny) {
      if (s.kde.startsWith('epilog')) { expect(s.r.length, s.kde).toBeGreaterThanOrEqual(10); expect(new Set(s.r.map((x) => x.kdo)).size, s.kde).toBeGreaterThanOrEqual(s.r.length - 1); continue }
      const [min, max] = s.kde.includes('/') ? [1, 6] : s.kde.startsWith('zvoneni:prohra') ? [2, 9] : [3, 15]
      expect(s.r.length, `${s.kde}\n${s.r.map((x) => `${x.kdo}: ${x.text}`).join('\n')}`).toBeGreaterThanOrEqual(min)
      expect(s.r.length, `${s.kde}\n${s.r.map((x) => `${x.kdo}: ${x.text}`).join('\n')}`).toBeLessThanOrEqual(max)
    }
  })
  it('všechny čtyři konce jsou dosažitelné a žádný není výjimka', () => {
    const n: Record<string, number> = {}
    for (const p of pruchody) n[p.konec] = (n[p.konec] ?? 0) + 1
    for (const k of PRIBEH.konce) expect(n[k.id] ?? 0, JSON.stringify(n)).toBeGreaterThan(40)
  })
  it('každá replika a volba někdy zazní', () => {
    const zaznelo = new Set(pruchody.flatMap((p) => p.sceny.flatMap((s) => s.r.map((x) => x.text))))
    const nikdy = [...new Set(repliky.map((r) => r.text))].filter((t) => !['Admirále', 'Admirálko'].some((o) => zaznelo.has(t.replace(/\{osloveni\}/g, o))))
    expect(nikdy).toEqual([])
  })
})

describe('bitvy', () => {
  const lodi = (x: { lodi: number }[]) => x.reduce((a, s) => a + s.lodi, 0)
  const posily = (z: ZadaniMise, strana: 'hrac' | 'souper') => z.zvraty.flatMap((v) => v.akce).flatMap((a) => (a.typ === 'posily' && a.strana === strana ? [a.svaz] : []))
  const plna = (id: string, priznaky: Record<string, boolean>) => {
    const s = R.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 5 }), m = PRIBEH.mise.find((x) => x.id === id)!
    return m.zadani({ ...s, priznaky }, s.flotila.slice(0, m.mist))
  }
  it('poslední bitvy jsou obří, ale svazů hráče je nejvýš dvanáct', () => {
    const vse = { kraheSpojenec: true, slovoDodrzeno: true, rookSplaceno: true, toveVolna: true, lidiVsichni: true, lidiProsli: true, vzpouraOdpustena: true, archivVerejny: true, vyhra_evropa: true }
    for (const p of [{}, vse]) for (const [id, nejmin, c] of [['smena', 380, ''], ['evropa', 650, ''], ['slunovrat', 600, 'cestaRada'], ['slunovrat', 700, 'cestaMezi'], ['slunovrat', 700, 'cestaPrstenec']] as const) {
      const z = plna(id, { ...p, ...(c && { [c]: true }) }), n = lodi([...z.hrac, ...z.souper, ...posily(z, 'hrac'), ...posily(z, 'souper')])
      expect(n, `${id} ${c}`).toBeGreaterThan(nejmin); expect(n, `${id} ${c}`).toBeLessThan(1300)
      expect(z.hrac.length + posily(z, 'hrac').length, `${id} ${c}`).toBeLessThanOrEqual(12)
    }
  })
  it('komu hráč pomohl, ten nad Evropu přiletí', () => {
    const kdo = (p: Record<string, boolean>) => posily(plna('evropa', p), 'hrac').map((x) => x.id)
    expect(kdo({})).toEqual([])
    expect(kdo({ kraheSpojenec: true })).toEqual(['dluh', 'promlceni'])
    expect(kdo({ rookSplaceno: true, toveVolna: true })).toEqual(['celadka', 'svetla'])
    expect(kdo({ vzpouraVolna: true, archivKrahe: true, odesel_roth: true })).toEqual(['zpatky'])
  })
  it('první kolo každé mise jde odehrát', () => {
    const p = pruchody.find((x) => new Set(x.zadani.map((z) => z.id)).size === 12)!
    for (const m of PRIBEH.mise) {
      const b = novaMise({ ...p.zadani.find((z) => z.id === m.id)!, obtiznost: 'lehka' })
      const z = provedKolo(b, [...naplanuj(b, 'hrac'), ...naplanuj(b, 'souper')])
      expect(z.po.kolo > 1 || z.po.konec, m.id).toBeTruthy()
    }
  }, 60_000)
})
