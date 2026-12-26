/** Velení křídlům v hlavní smyčce: tažení, zámeček, vracení, zásah, štáb a přepínač Podrobně. */
import { beforeAll, describe, expect, it } from 'vitest'
import { vytvorHru } from '../src/hra/vytvor'
import { mistoNabidky, popisTransportu, popisZamyslu, procNe, procNeplati, zamyslNaPrazdnu } from '../src/scena/plan/kridla'
import type { PlanZobrazeni, Scena, UdalostSceny } from '../src/scena/smlouva'
import type { Zvuk } from '../src/zvuk/smlouva'
import type { StavBitvy } from '../src/jadro/typy'

beforeAll(() => { globalThis.requestAnimationFrame ??= ((f: FrameRequestCallback) => { f(0); return 0 }) as typeof requestAnimationFrame })
const nic = () => {}
async function bitva(kolo = 1) {
  let posli: (u: UdalostSceny) => void = nic, plan: PlanZobrazeni | null = null
  const scena: Scena = {
    zalozit: async () => {}, ukazat: nic, plan: (p) => { plan = p }, menu: nic, nastavRychlost: nic, preskocit: nic, znicit: nic, prehrat: async () => {},
    kamera: { naSvaz: nic, prehled: nic, zboku: nic, shora: nic }, on: (f) => { posli = f; return nic }, mereni: () => ({ fps: 0, volani: 0, trojuhelniky: 0, kvalita: '' }),
  }
  const zvuk: Zvuk = { faze: nic, udalost: nic, klik: nic, hlasitost: nic }, hra = vytvorHru(scena, zvuk)
  hra.akce.nastavit({ velikost: 'velkobitva', seed: 7 })
  await hra.akce.zacit(); hra.akce.zacitKola()
  for (let i = 1; i < kolo; i++) { await hra.akce.provest(); hra.akce.dalsiKolo() }
  return { hra, posli: (u: UdalostSceny) => posli(u), plan: () => plan, nepritel: () => hra.stav.bitva!.svazy.find((x) => x.strana === 'souper' && x.stav === 'boj')!.id }
}

describe('velení křídlům', () => {
  it('bez zásahu drží místo a každý svaz má rozkaz', async () => {
    const { hra, plan } = await bitva(), v = hra.stav.veleni
    expect(hra.stav.podrobne).toBe(false)
    expect(v.kridla.length).toBeGreaterThanOrEqual(2)
    expect(Object.values(hra.stav.rozkazy).every((r) => !r.kam || r.postoj === 'drzet')).toBe(true)
    expect(v.odhady.map((o) => o.kridlo)).toEqual(v.kridla.map((k) => k.id))
    expect(plan()?.kridla?.kridla).toEqual(v.kridla)
  })
  it('tažení je jeden krok zpět, zrušené nenechá nic a druhým křídlem nehne', async () => {
    const { hra, posli, nepritel } = await bitva(), [a, b] = hra.stav.veleni.kridla, cil = nepritel(), pred = hra.stav.rozkazy
    posli({ typ: 'zamysl', kridlo: a.id, zamysl: { typ: 'drzet', kam: { x: 0, z: 200, hladina: 0 } }, hotovo: false })
    posli({ typ: 'zamysl', kridlo: a.id, zamysl: null, hotovo: false })
    expect(hra.stav.rozkazy).toBe(pred); expect(hra.stav.veleni.zamysly).toEqual({})
    for (const hotovo of [false, false, true]) posli({ typ: 'zamysl', kridlo: a.id, zamysl: { typ: 'uder', cil }, hotovo, kde: { x: 5, y: 5 } })
    expect(a.svazy.some((x) => hra.stav.rozkazy[x].cil === cil)).toBe(true)
    expect(b.svazy.map((x) => hra.stav.rozkazy[x])).toEqual(b.svazy.map((x) => pred[x]))
    expect(hra.stav.veleni).toMatchObject({ zadane: [a.id], vybrane: a.id, volba: { kridlo: a.id } })
    hra.akce.zpet()
    expect(hra.stav.rozkazy).toEqual(pred); expect(hra.stav.veleni.zamysly).toEqual({})
  })
  it('ručně upravený svaz má zámeček, dokud ho hráč nevrátí štábu', async () => {
    const { hra, posli, nepritel } = await bitva(), a = hra.stav.veleni.kridla[0]
    hra.akce.prepniKridlo(a.id); expect(hra.stav.vybrany).toBeNull()
    hra.akce.prepniKridlo(a.id); expect(hra.stav.veleni.otevrene).toBe(true); expect(hra.stav.vybrany).toBe(a.svazy[0])
    hra.akce.formace(a.svazy[0], 'koule')
    expect(hra.stav.veleni.zamcene).toEqual([a.svazy[0]])
    posli({ typ: 'zamysl', kridlo: a.id, zamysl: { typ: 'uder', cil: nepritel() }, hotovo: true })
    expect(hra.stav.rozkazy[a.svazy[0]]).toMatchObject({ formace: 'koule', kam: null })
    hra.akce.odemkni(a.svazy[0])
    expect(hra.stav.veleni.zamcene).toEqual([]); expect(hra.stav.rozkazy[a.svazy[0]].cil).toBe(nepritel())
  })
  it('zásah dostane jedno křídlo, nepřečerpá body a nezamkne svazy', async () => {
    const { hra } = await bitva(2), [a, b] = hra.stav.veleni.kridla
    hra.akce.zasahKridla(a.id, 'soustredit')
    const s = () => Object.values(hra.stav.rozkazy).filter((r) => r.zasah).map((r) => r.svaz)
    expect(s().length).toBeGreaterThan(0); expect(s().every((x) => a.svazy.includes(x))).toBe(true)
    hra.akce.zasahKridla(b.id, 'rozevrit')
    expect(s().every((x) => b.svazy.includes(x))).toBe(true)
    expect(hra.stav.veleniZbyva).toBeGreaterThanOrEqual(0); expect(hra.stav.veleni.zamcene).toEqual([])
    hra.akce.zasahKridla(b.id, null); expect(s()).toEqual([])
  })
  it('štáb doplní jen křídla, kterým hráč nic nezadal; záměry platí i další kolo, zásah ne', async () => {
    const { hra, nepritel } = await bitva(2), [a] = hra.stav.veleni.kridla, z = { typ: 'uder' as const, cil: nepritel() }
    hra.akce.zamysl(a.id, z); hra.akce.poradit()
    for (let i = 0; i < 400 && hra.stav.veleni.premysli; i++) await new Promise((f) => setTimeout(f, 10))
    const v = hra.stav.veleni
    expect(v.zamysly[a.id]).toEqual(z); expect(Object.keys(v.zamysly).length).toBe(v.kridla.length); expect(v.zadane.length).toBe(v.kridla.length)
    expect(hra.stav.veleniZbyva).toBeGreaterThanOrEqual(0)
    await hra.akce.provest(); hra.akce.dalsiKolo()
    expect(hra.stav.veleni).toMatchObject({ zamysly: { [a.id]: z }, zadane: [], zasahy: {}, zamcene: [] })
    expect(Object.values(hra.stav.veleni.zamysly).map((q) => q!.typ)).toEqual(Object.values(v.zamysly).map((q) => q!.typ))
  })
  it('nevyužité body velení: štáb poradí, rada se vejde do bodů a vrátí se jedním krokem', async () => {
    const { hra } = await bitva(), h = hra.akce
    expect(h.rada()).toBeNull() // bez záměrů není co zesílit
    let r = null
    for (let kolo = 1; kolo < 7 && !r; kolo++) {
      const cil = hra.stav.bitva!.svazy.find((x) => x.strana === 'souper' && x.stav === 'boj')!.id
      for (const k of hra.stav.veleni.kridla) h.zamysl(k.id, { typ: 'uder', cil })
      r = h.rada()
      if (!r) { await h.provest(); h.dalsiKolo() }
    }
    expect(r).not.toBeNull(); expect(r!.znicime + r!.ztratime).toBeGreaterThan(0)
    h.pouzijRadu(r!); expect(hra.stav.veleniZbyva).toBeGreaterThanOrEqual(0); expect(hra.stav.veleni.zasahy).toEqual(r!.zasahy); expect(h.rada()).toBeNull()
    h.zpet(); expect(hra.stav.veleni.zasahy).toEqual({})
  })
  it('Provést hned po Štábu počká na jeho návrh', async () => {
    const { hra } = await bitva()
    hra.akce.poradit(); await hra.akce.provest()
    expect(Object.keys(hra.stav.veleni.zamysly).length).toBe(hra.stav.veleni.kridla.length); expect(hra.stav.faze).toBe('shrnuti')
  })
  it('Podrobně převezme přeložené rozkazy a cestou zpět nechá zamčené, co hráč změnil', async () => {
    const { hra, plan, nepritel } = await bitva(), a = hra.stav.veleni.kridla[0]
    hra.akce.zamysl(a.id, { typ: 'uder', cil: nepritel() })
    const r = hra.stav.rozkazy
    hra.akce.podrobne(true)
    expect(hra.stav.rozkazy).toEqual(r); expect(plan()?.kridla).toBeNull()
    hra.akce.postoj(a.svazy[0], 'ustup'); hra.akce.podrobne(false)
    expect(hra.stav.veleni.zamcene).toEqual([a.svazy[0]]); expect(hra.stav.rozkazy[a.svazy[0]].postoj).toBe('ustup')
  })
  it('křídlo na vlastní lidi neútočí, jen svaz, kterému to hráč zadá sám', async () => {
    const { hra, posli, nepritel } = await bitva(), a = hra.stav.veleni.kridla[0], cil = nepritel(), pred = hra.stav.rozkazy
    hra.stav.bitva!.svazy.find((x) => x.id === cil)!.vlastni = true
    for (const hotovo of [false, true]) posli({ typ: 'zamysl', kridlo: a.id, zamysl: { typ: 'uder', cil }, hotovo, kde: { x: 5, y: 5 } })
    expect(hra.stav.veleni.volba?.nasi).toBe(cil); expect(hra.stav.veleni.zamysly[a.id]).toBeUndefined(); expect(hra.stav.rozkazy).toEqual(pred)
    hra.akce.zamysl(a.id, { typ: 'uder', cil }); expect(hra.stav.veleni.zamysly[a.id]).toBeUndefined(); expect(hra.stav.veleni.volba).toBeNull()
    hra.akce.prepniKridlo(a.id); expect(hra.stav.veleni.otevrene).toBe(true)
    hra.akce.cil(hra.stav.vybrany!, cil); expect(hra.stav.rozkazy[a.svazy[0]].cil).toBe(cil); expect(hra.stav.veleni.zamcene).toEqual([a.svazy[0]])
  })
  it('přesun svazu mezi křídly nevyprázdní žádné', async () => {
    const { hra } = await bitva(), k = hra.stav.veleni.kridla.find((x) => x.svazy.length > 1)!, jine = hra.stav.veleni.kridla.find((x) => x !== k)!
    hra.akce.doKridla(k.svazy[1], jine.id)
    expect(hra.stav.veleni.kridla.find((x) => x.id === jine.id)!.svazy).toContain(k.svazy[1])
    for (const x of [...hra.stav.veleni.kridla.find((q) => q.id === k.id)!.svazy]) hra.akce.doKridla(x, jine.id)
    expect(hra.stav.veleni.kridla.every((q) => q.svazy.length > 0)).toBe(true)
  })
})
describe('kam hráč křídlo dotáhl', () => {
  const c = { x: 0, z: 400 }
  it('blízko drží, dozadu se stáhne, jinam se přesune a nevyletí z bojiště', () => {
    expect(zamyslNaPrazdnu(c, { x: 10, z: 410, hladina: 0 }, 0)).toEqual({ typ: 'drzet', kam: null })
    expect(zamyslNaPrazdnu(c, { x: 10, z: 410, hladina: 1 }, 0)).toEqual({ typ: 'drzet', kam: { x: 0, z: 400, hladina: 1 } })
    expect(zamyslNaPrazdnu(c, { x: 40, z: 600, hladina: 0 }, 0)).toEqual({ typ: 'stahnout' })
    expect(zamyslNaPrazdnu(c, { x: 300, z: 500, hladina: 0 }, 0).typ).toBe('drzet')
    const z = zamyslNaPrazdnu(c, { x: 9000, z: -9000, hladina: 0 }, 0)
    expect(z.typ === 'drzet' && Math.abs(z.kam!.x) < 9000).toBe(true)
  })
  it('záměr má česká slova', () => {
    expect(popisZamyslu({ typ: 'obejit', cil: 'a', odkud: 'zboku' }, () => 'Blesk')).toBe('Obejít z boku: Blesk')
    expect(popisZamyslu({ typ: 'kryt', koho: 'linie' }, String)).toBe('Krýt křídlo Linie')
  })
  it('dvě křídla se navzájem nekryjí a hráč ví proč; transporty krýt jde vždycky', () => {
    expect(procNe('uder', { typ: 'kryt', koho: 'linie' }, { linie: { typ: 'kryt', koho: 'uder' } })).toBe('Linie už kryje Úder, navzájem to nejde.')
    expect(procNe('uder', { typ: 'kryt', koho: 'linie' }, {})).toBeNull()
    expect(procNe('uder', { typ: 'kryt', koho: 'transporty' }, { linie: { typ: 'kryt', koho: 'uder' } })).toBeNull()
    expect(popisZamyslu({ typ: 'kryt', koho: 'transporty' }, String)).toBe('Krýt transporty')
  })
  it('transporty bez úkolu řeknou, co udělají samy', () => {
    expect(popisTransportu(undefined, true)).toBe('Letí k průchodu'); expect(popisTransportu(undefined, false)).toBe('Drží se za vlajkovou lodí'); expect(popisTransportu('schovat', true)).toMatch(/poli/)
  })
  it('cíl, který utíká, na kartě neplatí a hráč ví proč', () => {
    const svaz = (id: string, stav: string) => ({ id, jmeno: id, stav, lode: [1, 1] }), b = { svazy: [svaz('Sekera', 'utek'), svaz('Kopí', 'boj')], stanice: { sekce: [] } } as unknown as StavBitvy
    const z = { typ: 'uder' as const, cil: 'Sekera' }
    expect(procNeplati(z, { typ: 'uder', cil: 'Kopí' }, b)).toBe('Svaz Sekera utíká, vyber nový cíl'); expect(procNeplati(z, z, b)).toBeNull()
  })
  it('nabídka směru nezakryje cíl, křídlo ani cestu mezi nimi', () => {
    const v = { x0: 8, y0: 52, x1: 1592, y1: 690 }, w = 260, h = 62
    for (const [cil, od] of [[[980, 260], [745, 390]], [[800, 200], [800, 420]], [[300, 400], [900, 410]], [[1500, 100], [700, 600]]] as const) {
      const m = mistoNabidky(w, h, { x: cil[0], y: cil[1] }, { x: od[0], y: od[1] }, v)
      expect(m.x).toBeGreaterThanOrEqual(v.x0); expect(m.y + h).toBeLessThanOrEqual(v.y1)
      for (let t = 0; t <= 1; t += 0.02) { const x = cil[0] + (od[0] - cil[0]) * t, y = cil[1] + (od[1] - cil[1]) * t; expect(x > m.x - 5 && x < m.x + w + 5 && y > m.y - 5 && y < m.y + h + 5).toBe(false) }
    }
  })
})
