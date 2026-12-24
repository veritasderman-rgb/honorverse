/** Tažení mezi misemi: sklady, ceny v doku, stráže, přepady a uložení. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CAMPAIGN_NODES } from '../src/data/campaign'
import { SCENARIOS } from '../src/data/missions'
import { applyBonusRewards } from '../src/data/rewards'
import { dojdeKeStretu, najdiTrasu, trasyMise } from '../src/data/trasy'
import { sim } from '../src/sim/engine'
import { applyDok, cena, nactiDok, POSILA, prepni, ulozDok, zbyva, type Dok, type Volba } from '../src/ui/mezimise/dok'
import {
  cenik, dokProMisi, eskorty, jeOhrozeny, jePredsunuta, KAPACITA, mimoDok, nactiTazeni, parseTazeni, polohaFlotily, postavStraz, poVyhre, prazdne,
  presunSklad, prevedDil, skoky, ulozTazeni, uzavriMisi, vypluj, vyprav, zbytek, zrusTazeni, zvolTrasu, type Tazeni,
} from '../src/ui/mezimise/tazeni'
import { nactiTrosky, parseTrosky, troskyZeStavu, zapisTrosky } from '../src/ui/mapa/trosky'

let ulozeno: Map<string, string>
beforeEach(() => {
  ulozeno = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => ulozeno.get(k) ?? null,
    setItem: (k: string, v: string) => { ulozeno.set(k, String(v)) },
    removeItem: (k: string) => { ulozeno.delete(k) },
  })
})

const id = (n: number): string => `mission${String(n).padStart(2, '0')}`
const prvnich = (n: number): string[] => Array.from({ length: n + 1 }, (_, i) => id(i))
const dok = (o: Partial<Dok> = {}): Dok => ({
  v: 1, po: 'mission09', dny: 3, dily: 4, ztraty: false, poskozene: [], vybrano: [], hotovo: [], ...o,
})
const CLEARED = [...prvnich(9), 'side01', 'side02']
const VOLBY: Volba[] = ['oprava:X', 'rakety', 'obrana', 'plosiny', 'posila', 'volno:xo']

describe('kdo nic nezvolí, má dnešek', () => {
  it('scénář je tentýž objekt, ceny i příděl beze změny a do úložiště se nic nepíše', () => {
    for (const [mise, sc] of Object.entries(SCENARIOS)) {
      const t = vypluj(mise)
      expect(vyprav(sc, t, CLEARED, dok())).toBe(sc)
      expect(dokProMisi(dok(), t)).toEqual(dok())
    }
    expect([...ulozeno.keys()]).toEqual([])
    const m = mimoDok(prazdne(), 'mission09')
    expect(m).toEqual({ dny: 0, dily: 0, cenik: 0 })
    for (const v of VOLBY) for (const z of [true, false]) expect(cena(v, z, m.cenik)).toEqual(cena(v, z))
    expect(zbyva(dok(), m)).toEqual({ dny: 3, dily: 4 })
  })

  it('platí to i po celé kampani: žádný přepad, žádná penalizace, žádné zaseknutí', () => {
    let t = prazdne()
    for (let n = 0; n <= 30; n++) {
      const r = poVyhre(t, id(n), prvnich(n - 1), dok({ po: id(Math.max(0, n - 1)) }))
      expect(r).toEqual({ t: prazdne(), dily: 0 })
      t = r.t
      expect(cenik(t, id(n)).cenik).toBe(0)
    }
  })

  it('výchozí trasa jde zvolit vždycky, i bez doku', () => {
    for (const n of CAMPAIGN_NODES) {
      const [v] = trasyMise(n.id)
      if (v) expect(zvolTrasu(prazdne(), null, n.id, v.id)).toEqual(prazdne())
    }
  })
})

describe('trasa se platí z přídělu', () => {
  it('ubere dny a díly dokovým volbám a po přepnutí zpět je vrátí', () => {
    const t = zvolTrasu(prazdne(), dok(), 'mission10', 'shora')!
    expect(zbytek(dok(), t)).toEqual({ dny: 2, dily: 3 })
    const m = mimoDok(t, 'mission09')
    let d = prepni(dok(), 'rakety', m)
    d = prepni(d, 'plosiny', m)
    expect(d.vybrano).toEqual(['rakety']) // na plošiny už chybí díl
    expect(zbytek(dok(), zvolTrasu(t, dok(), 'mission10', 'koridor')!)).toEqual({ dny: 3, dily: 4 })
  })
  it('na co příděl nestačí, to zvolit nejde; riskantní trasa zdarma jde i bez doku', () => {
    expect(zvolTrasu(prazdne(), dok({ dny: 1 }), 'mission23', 'shora')).toBeNull()
    expect(zvolTrasu(prazdne(), dok({ vybrano: ['posila', 'obrana'] }), 'mission10', 'shora')).toBeNull()
    expect(zvolTrasu(prazdne(), null, 'mission10', 'shora')).toBeNull()
    expect(zvolTrasu(prazdne(), null, 'mission10', 'trosky')?.trasa?.id).toBe('trosky')
    expect(zvolTrasu(prazdne(), dok(), 'mission01', 'shora')).toBeNull()
  })
})

describe('sklady', () => {
  const venku = (kde: string, dily = 0, o: Partial<Tazeni> = {}): Tazeni => {
    const t = prazdne()
    t.sklady[0] = { kde, dily, straz: null }
    t.vychozi = structuredClone(t.sklady)
    return { ...t, ...o }
  }

  it('skoky se počítají po trasách mapy', () => {
    expect(skoky('mission09', 'mission09')).toBe(0)
    expect(skoky('mission05', 'mission09')).toBe(4)
    expect(skoky('side02', 'mission09')).toBe(4)
    expect(skoky('side01', 'side02')).toBe(5)
  })

  it('vzdálenost mění cenu: blízko levněji, dál běžně, oba daleko dráž', () => {
    expect(cenik(venku('mission09'), 'mission09').cenik).toBe(-1)
    expect(cenik(venku('mission08'), 'mission09').cenik).toBe(-1)
    expect(cenik(venku('mission07'), 'mission09').cenik).toBe(0)
    expect(cenik(venku('mission02'), 'mission09').cenik).toBe(0) // druhý sklad jede v závěsu
    const t = venku('mission02')
    t.sklady[1] = { kde: 'mission05', dily: 0, straz: null }
    expect(cenik(t, 'mission09')).toMatchObject({ cenik: 1, skoku: 4 })
    expect(cena('rakety', false, -1).dily).toBe(1)
    expect(cena('oprava:X', false, -1).dily).toBe(1) // zadarmo práce není
    expect(cena('rakety', false, 1).dily).toBe(3)
    expect(cena('volno:xo', false, 1)).toEqual({ dny: 2, dily: 0 })
  })

  it('přesun stojí den, jen do vyčištěné soustavy; návrat do závěsu den i díly vrátí', () => {
    const t = presunSklad(prazdne(), dok(), 0, 'mission09', CLEARED)!
    expect(zbytek(dok(), t).dny).toBe(2)
    expect(presunSklad(prazdne(), dok(), 0, 'mission10', CLEARED)).toBeNull()
    expect(presunSklad(t, dok(), 1, 'mission09', CLEARED)).toBeNull() // jeden sklad na soustavu
    expect(presunSklad(prazdne(), null, 0, 'mission09', CLEARED)).toBeNull()
    expect(presunSklad(prazdne(), dok({ dny: 0 }), 0, 'mission09', CLEARED)).toBeNull()
    const plny = prevedDil(prevedDil(t, dok(), 0, 1)!, dok(), 0, 1)!
    expect(zbytek(dok(), plny)).toEqual({ dny: 2, dily: 2 })
    expect(presunSklad(plny, dok(), 0, null, CLEARED)).toEqual(prazdne())
  })

  it('díly se nedají vyrobit ani přeplnit', () => {
    const t = presunSklad(prazdne(), dok(), 0, 'mission09', CLEARED)!
    expect(prevedDil(prazdne(), dok(), 0, 1)).toBeNull() // v závěsu se neskladuje
    expect(prevedDil(t, dok(), 0, -1)).toBeNull()
    let x = t
    for (let i = 0; i < KAPACITA; i++) x = prevedDil(x, dok({ dily: 9 }), 0, 1)!
    expect(prevedDil(x, dok({ dily: 9 }), 0, 1)).toBeNull()
    expect(prevedDil(prevedDil(t, dok({ dily: 1 }), 0, 1)!, dok({ dily: 1 }), 0, 1)).toBeNull()
  })

  it('uložené díly přežijí výhru a jdou utratit v dalším doku', () => {
    let t = presunSklad(prazdne(), dok(), 0, 'mission08', CLEARED)! // Kaledon je bezpečný
    t = prevedDil(prevedDil(t, dok(), 0, 1)!, dok(), 0, 1)!
    t = poVyhre(t, 'mission10', CLEARED, dok()).t
    expect(t.sklady[0]).toEqual({ kde: 'mission08', dily: 2, straz: null })
    const novy = dok({ po: 'mission10' })
    expect(zbytek(novy, t)).toEqual({ dny: 3, dily: 4 })
    expect(zbytek(novy, prevedDil(t, novy, 0, -1)!).dily).toBe(5)
  })

  it('přepad: jen nehlídaný předsunutý sklad, vezme polovinu a je předem daný', () => {
    expect(['mission05', 'mission09', 'mission13', 'side02'].map(jePredsunuta)).toEqual([true, true, true, true])
    expect(['mission01', 'mission08', 'mission19', 'mission21', 'mission27'].map(jePredsunuta)).toEqual([false, false, false, false, false])
    const zkus = (kde: string, straz: string | null) => Array.from({ length: 27 }, (_, i) => {
      const t = venku(kde, 3)
      t.sklady[0].straz = straz
      return poVyhre(t, id(4 + i), [...prvnich(3 + i), 'side02'], dok()).t
    })
    const a = zkus('mission05', null)
    const n = a.filter(t => t.prepady.length).length
    expect(n).toBeGreaterThan(3)
    expect(n).toBeLessThan(18)
    for (const t of a) expect(t.sklady[0].dily).toBe(t.prepady.length ? 1 : 3)
    expect(zkus('mission05', null)).toEqual(a)
    expect(zkus('mission05', 'ANS Kaper').some(t => t.prepady.length)).toBe(false)
    expect(zkus('mission08', null).some(t => t.prepady.length)).toBe(false)
    // stráž, kterou hráč nemá, nic nehlídá
    expect(zkus('mission05', 'ANS Vymyšlená').some(t => t.prepady.length)).toBe(true)
  })

  it('stráž zůstane u skladu a do mise neletí', () => {
    const sc = structuredClone(SCENARIOS.mission10)
    applyBonusRewards(sc, CLEARED)
    expect(sc.ships.some(s => s.name === 'ANS Kaper')).toBe(true)
    const k = eskorty(CLEARED, dok())
    expect(k).toEqual(['ANS Kaper'])
    const t = postavStraz(venku('mission05', 2), 0, 'ANS Kaper', k)!
    expect(jeOhrozeny(t.sklady[0], k)).toBe(false)
    expect(vyprav(sc, t, CLEARED, dok()).ships.some(s => s.name === 'ANS Kaper')).toBe(false)
    expect(postavStraz(prazdne(), 0, 'ANS Kaper', k)).toBeNull()
    expect(postavStraz(venku('mission05'), 0, 'ANS Vladař', k)).toBeNull()
  })

  it('hlídat může i posila z doku: do mise neletí, práh ztrát se neposune a po výhře odplouvá', () => {
    const d = dok({ vybrano: ['posila', 'obrana'] })
    const t = postavStraz(venku('mission05', 2), 0, POSILA.name, eskorty(CLEARED, d))!
    const pro = dokProMisi(d, t)
    expect(pro!.vybrano).toEqual(['obrana'])
    const sc = applyDok(SCENARIOS.mission09, pro)
    expect(sc.triggers).toEqual(SCENARIOS.mission09.triggers)
    expect(sc.ships.some(s => s.name === POSILA.name)).toBe(false)
    const po = poVyhre(t, 'mission10', CLEARED, d).t
    expect(po.prepady).toEqual([])
    expect(po.sklady[0].straz).toBeNull()
  })
})

describe('průběh a uložení', () => {
  it('flotila stojí v poslední vyhrané soustavě', () => {
    expect(polohaFlotily(CLEARED, dok({ po: 'side02' }))).toBe('side02')
    expect(polohaFlotily(CLEARED, null)).toBe('mission09')
    expect(polohaFlotily([], null)).toBe('mission00')
  })

  it('stráž přehozená po uložení rozehrané mise o přepadu nerozhoduje', () => {
    // [stráž při vyplutí, stráž po načtení] → přepaden aspoň v jednom postupu?
    const zkus = (pred: string | null, po: string | null): boolean => Array.from({ length: 27 }, (_, i) => {
      const mise = id(4 + i), cleared = [...prvnich(3 + i), 'side02']
      const t = venku('mission05', 3)
      t.sklady[0].straz = pred
      ulozTazeni(t)
      vypluj(mise, cleared, dok())
      const n = nactiTazeni()
      n.sklady[0].straz = po
      ulozTazeni(n)
      return poVyhre(nactiTazeni(), mise, cleared, dok()).t.prepady.length > 0
    }).some(Boolean)
    expect(zkus(null, 'ANS Kaper')).toBe(true) // Kaper bojuje, sklad nikdo nehlídal
    expect(zkus('ANS Kaper', null)).toBe(false) // Kaper zůstal u skladu
    expect(zkus('ANS Kaper', 'ANS Kaper')).toBe(false)
    zrusTazeni()
  })

  it('výhra zapíše nový dok, kořist ze střetu a zruší trasu', () => {
    const tr = najdiTrasu('mission10', 'trosky')!
    // postup, při kterém ke střetu dojde, a postup, při kterém ne
    const sady = [CLEARED, CLEARED.slice(1), CLEARED.slice(2), CLEARED.slice(3), CLEARED.slice(4), CLEARED.slice(5)]
    for (const ano of [true, false]) {
      const cleared = sady.find(c => dojdeKeStretu('mission10', tr, c.length) === ano)!
      ulozDok(dok())
      ulozTazeni(zvolTrasu(prazdne(), dok(), 'mission10', 'trosky')!)
      vypluj('mission10')
      const st = sim.create(SCENARIOS.mission10)
      st.outcome = 'win'
      uzavriMisi(st, 'mission10', cleared)
      expect(nactiDok()!.po).toBe('mission10')
      expect(nactiDok()!.dily).toBe(4 + (ano ? tr.zmena!.stret!.dily : 0))
      expect(nactiTazeni()).toEqual(prazdne())
    }
  })

  it('trasa zvolená k jiné misi se při vyplutí nepoužije', () => {
    ulozTazeni(zvolTrasu(prazdne(), dok(), 'mission10', 'shora')!)
    const t = vypluj('side03')
    expect(t.vyplulo).toBeNull()
    expect(vyprav(SCENARIOS.side03, t, CLEARED, dok())).toBe(SCENARIOS.side03)
  })

  it('poškozený záznam je tažení, na které nikdo nesáhl', () => {
    for (const raw of [null, '', 'x', 'null', '{}', '{"v":2}', '{"v":1}', '{"v":1,"sklady":7,"trasa":"a","prepady":{}}',
      '{"v":1,"sklady":[{"kde":"nikde","dily":3}],"trasa":{"mise":"mission10","id":"nic"}}']) {
      expect(parseTazeni(raw), String(raw)).toEqual(prazdne())
    }
    const t = parseTazeni('{"v":1,"sklady":[{"kde":"mission05","dily":99,"straz":5}]}')
    expect(t.sklady[0]).toEqual({ kde: 'mission05', dily: KAPACITA, straz: null })
    const cele: Tazeni = { ...prazdne(), trasa: { mise: 'mission10', id: 'shora' }, prepady: [{ kde: 'mission05', dily: 1 }] }
    ulozTazeni(cele)
    expect(nactiTazeni()).toEqual(cele)
  })

  it('úložiště, které nejde číst ani psát, nic neshodí', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('ne') }, setItem: () => { throw new Error('ne') } })
    expect(nactiTazeni()).toEqual(prazdne())
    expect(() => ulozTazeni(prazdne())).not.toThrow()
    expect(nactiTrosky()).toEqual({})
  })
})

describe('trosky po misi', () => {
  it('zapíší třídu, stranu a počet zničených, nejtěžší napřed', () => {
    const st = sim.create(SCENARIOS.mission08)
    for (const s of st.ships) if (s.id >= 2) s.destroyed = true
    expect(troskyZeStavu(st)).toEqual([
      { trida: 'ca-burgos', strana: 'enemy', pocet: 2 },
      { trida: 'cl-sevilla', strana: 'enemy', pocet: 1 }, { trida: 'cl-sokol', strana: 'player', pocet: 1 },
    ])
    zapisTrosky(st, 'mission08')
    expect(nactiTrosky().mission08).toHaveLength(3)
  })
  it('poškozený zápis vynechá', () => {
    expect(parseTrosky('{x')).toEqual({})
    expect(parseTrosky('[1]')).toEqual({})
    expect(parseTrosky('{"mission01":[{"trida":"nic","strana":"enemy","pocet":1},{"trida":"dd-vichr","strana":"enemy","pocet":2}],"a":3}'))
      .toEqual({ mission01: [{ trida: 'dd-vichr', strana: 'enemy', pocet: 2 }] })
  })
})
