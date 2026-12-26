/** Chyby nalezené nezávislou revizí: ať se nevrátí. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PRIBEH, rizeni as R } from '../src/hra/rizeni'
import { vytvorHru } from '../src/hra/vytvor'
import { novaMise } from '../src/jadro'
import { uzavriMisi } from '../src/jadro/mise'
import type { Scena } from '../src/scena/smlouva'
import { KLIC, zkontroluj } from '../src/tazeni/uloziste'
import type { Replika, StavTazeni } from '../src/tazeni/typy'
import type { Zvuk } from '../src/zvuk/smlouva'

const nic = () => {}
const nove = (p: StavTazeni['priznaky'] = {}): StavTazeni => { const s = R.nove({ obtiznost: 'lehka', osloveni: 'Admirálko', seed: 5 }); return { ...s, priznaky: { ...s.priznaky, ...p } } }
const mise = (id: string) => PRIBEH.mise.find((m) => m.id === id)!
const mluvci = (p: StavTazeni['priznaky'], r: Replika[]) => R.repliky(nove(p), r).map((x) => x.kdo)
const texty = (p: StavTazeni['priznaky'], r: Replika[]) => R.repliky(nove(p), r).map((x) => x.text).join('\n')

describe('padlí v příběhu', () => {
  it('o mrtvém se nemluví jako o živém a nikdo mu neodpovídá', () => {
    expect(texty({ padl_haas: true }, mise('smena').poProhre)).not.toContain('Brunovi')
    expect(texty({ padl_haas: true }, mise('smena').poProhre)).toContain('Jitka')
    const spojenec = mise('vlajky').po!.volby.find((v) => v.id === 'spojenec')!.odpoved
    expect(texty({ padl_sip: true }, spojenec)).not.toContain('Adam')
    expect(mluvci({ rookSlib: true }, mise('smena').pred!.otazka)).toContain('rook')
    expect(mluvci({ rookSlib: true, padl_rook: true }, mise('smena').pred!.otazka)).not.toContain('rook')
    // mrtvého nikdo neoslovuje a mrtvý nemluví
    for (const klic of ['poVyhre', 'poProhre'] as const) {
      expect(mluvci({ padl_sip: true, cestaRada: true }, mise('slunovrat')[klic])).not.toContain('sip')
      expect(texty({ padl_sip: true, cestaRada: true }, mise('slunovrat')[klic])).not.toContain('Dane,')
    }
  })
  it('Rookova loď po jeho smrti nezůstane bez vysvětlení', () => {
    const p = { rookSnami: true, rookSlib: true, padl_rook: true }, pred = mise('smena').pred!
    expect(texty(p, pred.otazka)).toContain('Rookova loď')
    for (const v of R.volby(nove(p), pred).filter((x) => x.id === 'rook')) expect(mluvci(p, v.odpoved)).not.toContain('rook')
  })
  it('lhůta v úkolu sedí s délkou bitvy', () => {
    for (const m of PRIBEH.mise) for (const u of m.ukol) {
      const n = /dojde (\d+) kol/.exec(u)?.[1]
      if (n) expect(m.zadani(nove(), nove().flotila).maxKol, m.id).toBe(+n)
    }
  })
  it('vzbouřenci se vrátí i tehdy, když se Rada rozprchne a Dohled ještě stojí', () => {
    const s = nove({ archivTajny: true })
    const z = mise('veleni').zadani(s, s.flotila), b = novaMise(z)
    for (const x of b.svazy) if (x.strana === 'souper') {
      if (x.id === 'dohled') x.lode = x.lode.map((l, i) => (i < 1 ? l : 0))
      else x.stav = 'utek'
    }
    uzavriMisi(b, { udalosti: [], snimky: [], ztratil: new Float64Array(b.svazy.length) })
    expect(b.konec?.vitez).toBe('hrac')
    expect(b.svazy.find((x) => x.id === 'jezci')?.strana).toBe('hrac')
  })
})

describe('uložená hra', () => {
  it('dva svazy se stejným id nebo dvě vlajky se srovnají', () => {
    const s = nove(), v = zkontroluj({ ...s, flotila: [...s.flotila, s.flotila[1], { ...s.flotila[2], id: 'x', vlajkova: true }] })!
    expect(new Set(v.flotila.map((x) => x.id)).size).toBe(v.flotila.length)
    expect(v.flotila.filter((x) => x.vlajkova)).toHaveLength(1)
    expect(() => novaMise(R.zadani(v, v.flotila.map((x) => x.id)))).not.toThrow()
  })
})

describe('hra', () => {
  const sklad = new Map<string, string>()
  beforeEach(() => {
    sklad.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => void sklad.set(k, v), removeItem: (k: string) => void sklad.delete(k) })
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { f(0); return 0 })
    return () => vi.unstubAllGlobals()
  })
  const hra = () => vytvorHru({
    zalozit: async () => {}, ukazat: nic, plan: nic, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic, prehrat: async () => {},
    kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic }, on: () => nic, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }),
  } as Scena, { faze: nic, udalost: nic, klik: nic, hlasitost: nic } as Zvuk)
  async function vMisi() {
    const h = hra()
    h.akce.noveTazeni({ obtiznost: 'lehka', osloveni: 'Admirálko' })
    for (let i = 0; i < 60 && h.stav.faze !== 'planovani'; i++) {
      if (h.stav.faze === 'rozhovor') { if (h.stav.rozhovor!.rozhodnuti) h.akce.rozhodni(h.stav.rozhovor!.volby[0]!.id); else h.akce.dal() }
      else if (h.stav.faze === 'mapa') h.akce.naBrifink()
      else await h.akce.zacitMisi()
    }
    expect(h.stav.faze).toBe('planovani')
    return h
  }
  it('vyhranou bitvu nejde z nabídky vzdát', async () => {
    const h = await vMisi()
    for (let i = 0; i < 10 && !h.stav.bitva?.konec; i++) { if (h.stav.faze === 'shrnuti') h.akce.dalsiKolo(); h.akce.poradit(); await h.akce.provest() }
    const vitez = h.stav.bitva!.konec!.vitez
    h.akce.vzdat()
    expect(h.stav.faze).toBe('zprava'); expect(h.stav.zprava!.vyhra).toBe(vitez === 'hrac')
  })
  it('vzdát dvakrát za sebou nesežere další misi', async () => {
    const h = await vMisi()
    h.akce.vzdat(); h.akce.vzdat()
    expect(h.stav.tazeni!.historie).toHaveLength(1)
  })
  it('z loděnice otevřené z mapy se do brífinku jde přes úvod a s výběrem svazů', () => {
    const h = hra()
    h.akce.noveTazeni({ obtiznost: 'lehka', osloveni: 'Admirálko' }); h.akce.dal()
    h.akce.doLodenice(); h.akce.naBrifink(); expect(h.stav.faze).toBe('rozhovor')
    h.akce.dal(); expect(h.stav.faze).toBe('brifink'); expect(h.stav.vybrane.length).toBeGreaterThan(0)
    const v = h.stav.vybrane.slice(1); h.akce.prepniSvaz(h.stav.vybrane.at(-1)!)
    h.akce.doLodenice(); h.akce.naBrifink(); expect(h.stav.faze).toBe('brifink'); expect(h.stav.vybrane).toHaveLength(v.length)
  })
  it('poškozené nastavení nezabrání startu', () => {
    for (const x of ['null', '5', '{', '{"misto":"venuse","velikost":"obri","obtiznost":7,"zvuk":{"hudba":"x"}}']) {
      sklad.set('velkoadmiral-1', x)
      const h = hra()
      expect(h.stav.nastaveni).toMatchObject({ misto: 'zeme', velikost: 'sarvatka', obtiznost: 'stredni' })
      expect(h.stav.zvuk.hudba).toBe(0.6)
    }
  })
  it('po návratu do menu se nabídne novější tažení z druhého okna', async () => {
    const h = hra()
    h.akce.noveTazeni({ obtiznost: 'lehka', osloveni: 'Admirálko' })
    sklad.set(KLIC, JSON.stringify({ ...h.stav.tazeni!, ocel: 777 }))
    h.akce.doMenu()
    expect(h.stav.ulozene!.ocel).toBe(777)
  })
})
