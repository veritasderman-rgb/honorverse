import { afterEach, describe, expect, it, vi } from 'vitest'
import { CENA_LODI, cenaOpravy, hodnota, vytvorTazeni } from '../src/tazeni'
import { KLIC, nacti, smaz, uloz } from '../src/tazeni/uloziste'
import type { StavBitvy, Svaz, ZadaniMise } from '../src/jadro/typy'
import type { MisePribehu, Pribeh, StavTazeni } from '../src/tazeni/typy'

const zadani = (id: string): MisePribehu['zadani'] => (s, v) => ({
  id, nazev: id, misto: 'saturn', obtiznost: 'lehka', seed: s.seed, maxKol: 8,
  hrac: v.map((x, i) => ({ id: x.id, jmeno: x.jmeno, trida: x.trida, lodi: x.lodi, poloha: [i * 100, 300], hladina: 0 })),
  souper: [{ jmeno: 'Dluh', trida: 'krizniky', lodi: 20, poloha: [0, -300], hladina: 0, vlajkova: true }],
  stanice: { rezim: 'zadna', drzi: null }, cile: [], zvraty: [], zamer: 'utok',
})
const mise = (id: string, n: Partial<MisePribehu> = {}): MisePribehu => ({
  id, cislo: 1, kapitola: 'saturn', nazev: id, misto: 'saturn', popisek: '', uvod: [], ukol: [], rada: '', mist: 3,
  zadani: zadani(id), poVyhre: [], poProhre: [], prohraPokracuje: true, odmena: { ocel: 100, zaCil: { setrit: { ocel: 30, priznaky: { duvera: 1 } } } }, ...n,
})
const pribeh: Pribeh = {
  nazev: 'zkouška', prolog: [],
  postavy: { sip: { id: 'sip', jmeno: 'Adam Šíp', funkce: '', strana: 'nasi', portret: null, povaha: '', kousek: 'prulet' } },
  pocatecni: [
    { id: 'hradba', jmeno: 'Hradba', trida: 'bitevni', lodi: 6, velitel: 'varga' },
    { id: 'kovarna', jmeno: 'Meridian', trida: 'krizniky', lodi: 20 },
    { id: 'jestrabi', jmeno: 'Kestrel', trida: 'stihaci', lodi: 50, velitel: 'sip' },
    { id: 'jezci', jmeno: 'Sentry', trida: 'fregaty', lodi: 24, velitel: 'reyes' },
  ],
  mise: [
    mise('a', { po: { id: 'r', otazka: [], volby: [
      { id: 'plat', text: '{osloveni}, zaplatit', naznak: null, nasledek: { ocel: -500 }, odpoved: [] },
      { id: 'vem', text: 'Sebrat', naznak: null, nasledek: { priznaky: { zly: true, duvera: 2 }, moralka: -10, svaz: { id: 'rook', jmeno: 'Pašerák', trida: 'torpedovci', lodi: 8, velitel: 'rook' } }, odpoved: [] },
    ] } }),
    mise('b', { kdyz: { neni: ['zly'] } }),
    mise('c', { prohraPokracuje: false }),
    mise('d'),
  ],
  konce: [
    { id: 'zly', nazev: 'Zlý', kdyz: { je: ['zly'], aspon: { duvera: 2 } }, text: [{ kdo: 'sip', text: '{osloveni}.' }, { kdo: 'vypravec', text: 'Konec.' }], epilog: [] },
    { id: 'jiny', nazev: 'Jiný', text: [], epilog: [] },
  ],
}
const r = vytvorTazeni(pribeh)
const nove = () => r.nove({ obtiznost: 'stredni', osloveni: 'Admirálko', seed: 5 })

/** Napodobená bitva: podíl = kolik lodí každého hráčova svazu zůstane. */
function bitva(z: ZadaniMise, vyhra: boolean, zive: (id: string) => number = () => 1, uprav: (s: Svaz) => Partial<Svaz> = () => ({})): StavBitvy {
  const svaz = (e: ZadaniMise['hrac'][number], strana: 'hrac' | 'souper', i: number): Svaz => {
    const n = strana === 'hrac' ? Math.round(e.lodi * zive(e.id!)) : 0
    const s: Svaz = {
      id: e.id ?? `s${i}`, strana, jmeno: e.jmeno, trida: e.trida, vlajkova: !!e.vlajkova, lode: Array.from({ length: e.lodi }, (_, j) => (j < n ? 1 : 0)),
      poloha: [0, 0, 0], hladina: 0, celo: [0, 0, -1], formace: 'stena', moralka: 90, stav: 'boj', prilet: 0,
    }
    return strana === 'hrac' ? { ...s, ...uprav(s) } : s
  }
  return {
    kolo: 6, svazy: [...z.hrac.map((e, i) => svaz(e, 'hrac', i)), ...z.souper.map((e, i) => svaz(e, 'souper', i))],
    konec: { vitez: vyhra ? 'hrac' : 'souper' },
    mise: { cile: [{ id: 'setrit', text: 'Šetřit', hlavni: false, stav: vyhra ? 'splnen' : 'nesplnen', postup: 1, cil: { druh: 'ztraty', nejvys: 9 } }] },
  } as unknown as StavBitvy
}
const vsechny = (s: StavTazeni) => s.flotila.map((x) => x.id)

describe('tažení', () => {
  it('založí flotilu s jednou vlajkovou a nic nemění na místě', () => {
    const s = nove(), kopie = JSON.stringify(s)
    expect(s.flotila.filter((x) => x.vlajkova).map((x) => x.id)).toEqual(['hradba'])
    expect(r.mise(s)?.id).toBe('a')
    const z = r.zadani(s, ['jestrabi', 'hradba', 'kovarna', 'jezci'])
    expect(z.hrac).toHaveLength(3)
    expect(z.hrac[0]).toMatchObject({ id: 'jestrabi', velitel: 'sip', kousek: 'prulet' })
    expect(z.hrac.filter((x) => x.vlajkova).map((x) => x.id)).toEqual(['hradba'])
    expect(z.obtiznost).toBe('stredni')
    r.uzavri(s, bitva(z, true, () => 0.5), ['jestrabi'], 6)
    expect(JSON.stringify(s)).toBe(kopie)
  })
  it('po bitvě vrátí přeživší, zlomené zmenší, přeběhlíky odepíše', () => {
    const s = nove()
    const z = r.zadani(s, ['jestrabi', 'kovarna', 'jezci'])
    const { stav, zprava } = r.uzavri(s, bitva(z, true, () => 0.5, (x) => x.id === 'kovarna' ? { stav: 'pryc' } : x.id === 'jezci' ? { strana: 'souper' } : {}), ['jestrabi', 'kovarna', 'jezci'], 6)
    const lodi = (id: string) => stav.flotila.find((x) => x.id === id)?.lodi
    expect(lodi('jestrabi')).toBeGreaterThanOrEqual(25)
    expect(zprava.zmeny.find((x) => x.svaz === 'Meridian')?.po).toBe(9)
    expect(lodi('jezci')).toBeUndefined()
    expect(stav.priznaky.odesel_reyes).toBe(true)
    expect(zprava.ocel).toBe(130)
    expect(stav.priznaky.duvera).toBe(1)
    expect(stav.historie.at(-1)).toMatchObject({ id: 'a', vyhra: true, vedlejsi: ['setrit'] })
  })
  it('padlý svaz se zapíše; Varga a Reyes přežijí, ostatní podle seedu', () => {
    let sipPadl = 0
    for (let seed = 0; seed < 60; seed++) {
      const s = r.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed })
      const v = ['hradba', 'jestrabi', 'jezci']
      const { stav } = r.uzavri(s, bitva(r.zadani(s, v), true, () => 0), v, 6)
      expect(stav.padli).toHaveLength(2)
      expect(stav.priznaky.padl_varga).toBeUndefined()
      expect(stav.priznaky.padl_reyes).toBeUndefined()
      if (stav.priznaky.padl_sip) sipPadl++
      else expect(stav.flotila.some((x) => x.velitel === 'sip')).toBe(true)
      expect(stav.flotila.some((x) => x.velitel === 'varga')).toBe(true)
      // pojistka: aspoň tři svazy, jedna vlajková
      expect(stav.flotila.length).toBeGreaterThanOrEqual(3)
      expect(stav.flotila.filter((x) => x.vlajkova)).toHaveLength(1)
    }
    expect(sipPadl).toBeGreaterThan(10)
    expect(sipPadl).toBeLessThan(50)
  })
  it('rozhodnutí platí jednou, na co není ocel se nenabízí, mise a konec podle příznaků', () => {
    let s = nove()
    const prvni = pribeh.mise[0]
    s = r.uzavri(s, bitva(r.zadani(s, vsechny(s)), true), vsechny(s), 4).stav
    expect(r.volby(s, prvni.po).map((v) => v.id)).toEqual(['vem'])
    s = r.rozhodni(s, prvni.po!, 'vem')
    expect(r.rozhodni(s, prvni.po!, 'vem')).toBe(s)
    expect(s.priznaky.duvera).toBe(3)
    expect(s.flotila.find((x) => x.id === 'rook')?.velitel).toBe('rook')
    expect(r.mise(s)?.id).toBe('c')
    expect(r.zadani(s, vsechny(s)).hrac[0].moralka).toBe(80)
    // prohra bez pokračování: stejná mise, stejná flotila, ale zapsaná v historii
    const p = r.uzavri(s, bitva(r.zadani(s, vsechny(s)), false, () => 0.2), vsechny(s), 4).stav
    expect(r.mise(p)?.id).toBe('c')
    expect(p.flotila).toEqual(s.flotila)
    expect(p.historie.at(-1)).toMatchObject({ id: 'c', vyhra: false })
    s = r.uzavri(p, bitva(r.zadani(p, vsechny(p)), true), vsechny(p), 4).stav
    expect(s.moralka).toBe(0)
    expect(r.konec(s)).toBeNull()
    // prohra s pokračováním posune dál a dá náhradu
    const posledni = r.uzavri(s, bitva(r.zadani(s, vsechny(s)), false), vsechny(s), 4)
    expect(posledni.zprava.ocel).toBe(45)
    expect(r.mise(posledni.stav)).toBeNull()
    const k = r.konec(posledni.stav)!
    expect(k.id).toBe('zly')
    expect(k.text[0].text).toBe('Admirálko.')
    expect(r.repliky({ ...posledni.stav, priznaky: { padl_sip: true } }, pribeh.konce[0].text)).toHaveLength(1)
  })
  it('opravy a vylepšení hlídají sklad a meze', () => {
    const s = { ...nove(), ocel: 130 }
    s.flotila[1] = { ...s.flotila[1], lodi: 10 }
    expect(cenaOpravy(s.flotila[1])).toBe(10 * CENA_LODI.krizniky)
    expect(r.oprav(s, 'kovarna', 99)!.ocel).toBe(130 - 10 * CENA_LODI.krizniky)
    expect(r.oprav({ ...s, ocel: 5 }, 'kovarna', 2)).toBeNull()
    expect(r.oprav(s, 'hradba', 1)).toBeNull()
    let t = r.vylepsi(s, 'kovarna', 'motory')!
    expect(t.ocel).toBe(85)
    expect(r.vylepsi(t, 'kovarna', 'motory')).toBeNull()
    expect(r.vylepsi(t, 'kovarna', 'torpeda')).toBeNull()
    t = r.vylepsi(t, 'kovarna', 'hlasnice')!
    expect(r.vylepsi({ ...t, ocel: 999 }, 'kovarna', 'pancir')).toBeNull()
    expect(r.vylepsi(s, 'kovarna', 'toString')).toBeNull()
  })
  it('zkušenost roste a stojí na stupni 3', () => {
    const jedna = vytvorTazeni({ ...pribeh, mise: Array.from({ length: 14 }, (_, i) => mise(`m${i}`)) })
    let s = jedna.nove({ obtiznost: 'lehka', osloveni: 'Admirále', seed: 1 })
    const stupne: number[] = []
    while (jedna.mise(s)) { s = jedna.uzavri(s, bitva(jedna.zadani(s, ['hradba']), true), ['hradba'], 5).stav; stupne.push(s.flotila[0].zkusenost) }
    expect(stupne[0]).toBe(0)
    expect(stupne.indexOf(1)).toBeLessThanOrEqual(2)
    expect(stupne.indexOf(3)).toBeGreaterThanOrEqual(6)
    expect(stupne.at(-1)).toBe(3)
  })
  it('slabá flotila dostane posilu, ale ne pořád', () => {
    let s = nove()
    s.flotila = s.flotila.map((x) => ({ ...x, lodi: 1 }))
    const pred = hodnota(s.flotila)
    s = r.uzavri(s, bitva(r.zadani(s, ['hradba']), true), ['hradba'], 4).stav
    expect(hodnota(s.flotila)).toBeGreaterThan(pred * 3)
    expect(s.priznaky._posila).toBe(1)
  })
})

describe('uložiště', () => {
  const pamet = new Map<string, string>()
  const sklad = { getItem: (k: string) => pamet.get(k) ?? null, setItem: (k: string, v: string) => void pamet.set(k, v), removeItem: (k: string) => void pamet.delete(k) }
  afterEach(() => { vi.unstubAllGlobals(); pamet.clear() })
  it('uloží, načte a smaže; poškozený zápis ignoruje', () => {
    vi.stubGlobal('localStorage', sklad)
    const s = nove()
    s.priznaky['_rozhodnuto-r'] = true
    uloz(s)
    expect(nacti()).toEqual(s)
    uloz(null)
    expect(nacti()).toBeNull()
    for (const spatne of ['{', 'null', '[]', '{"verze":2}', '{"verze":1,"flotila":[{"id":"x","trida":"constructor","lodi":3}]}']) { pamet.set(KLIC, spatne); expect(nacti()).toBeNull() }
    uloz(s); smaz(); expect(pamet.size).toBe(0)
  })
  it('bez localStorage (soukromé okno) nespadne', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('ne') }, setItem() { throw new Error('ne') }, removeItem() { throw new Error('ne') } })
    expect(() => { uloz(nove()); smaz() }).not.toThrow()
    expect(nacti()).toBeNull()
  })
  it('po přeházení misí v příběhu pokračuje od nejbližší platné', () => {
    let s = nove()
    s = r.uzavri(s, bitva(r.zadani(s, vsechny(s)), true), vsechny(s), 4).stav
    expect(r.mise(s)?.id).toBe('b')
    // přibyla mise na začátek
    expect(vytvorTazeni({ ...pribeh, mise: [mise('nula'), ...pribeh.mise] }).mise(s)?.id).toBe('b')
    // očekávaná mise zmizela
    expect(vytvorTazeni({ ...pribeh, mise: pribeh.mise.filter((m) => m.id !== 'b') }).mise(s)?.id).toBe('c')
    // index za koncem
    expect(r.mise({ ...s, priznaky: {}, dalsi: 99 })).toBeNull()
  })
})

describe('vlajkový svaz', () => {
  it('z flotily nikdy nezmizí', () => {
    for (let seed = 0; seed < 20; seed++) {
      const s = r.nove({ obtiznost: 'tezka', osloveni: 'Admirále', seed })
      const { stav, zprava } = r.uzavri(s, bitva(r.zadani(s, ['hradba']), false, () => 0), ['hradba'], 3)
      expect(stav.flotila.find((x) => x.vlajkova)).toMatchObject({ id: 'hradba', velitel: 'varga' })
      expect(stav.flotila.find((x) => x.id === 'hradba')!.lodi).toBeGreaterThanOrEqual(3)
      expect(zprava.ztraceno).toEqual([])
      expect(stav.padli).toEqual([])
    }
  })
})
