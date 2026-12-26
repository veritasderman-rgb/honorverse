import { describe, expect, it } from 'vitest'
import { BOJISTE, PASMO, VYSKA_HLADINY, novaBitva, polomerSvazu, provedKolo, vychoziRozkaz, type StavBitvy, type Strana, type Trida } from '../src/jadro'
import { DRZENI, PORADI_SESTAV, SESTAVY, bonusySestav, drziSestavu, obsad, overVlastni, rozestavPodle, rozkazySestavy, schema, ulozVlastni, type DataSestavy } from '../src/jadro/sestavy'

const TRIDY: Trida[] = ['krizniky', 'stihaci', 'fregaty', 'torpedovci', 'bitevni', 'transporty']
const bitva = (o: Partial<Parameters<typeof novaBitva>[0]> = {}): StavBitvy => ({ ...novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 3, ...o }), pole: [] })
function postav(s: StavBitvy, strana: Strana, sestava: string | DataSestavy): StavBitvy {
  const m = new Map(rozestavPodle(s, strana, sestava).map((r) => [r.svaz, r]))
  return { ...s, sestavy: { ...s.sestavy, ...(typeof sestava === 'string' ? { [strana]: sestava } : {}) }, svazy: s.svazy.map((x) => { const r = m.get(x.id); return r ? { ...x, poloha: [r.x, r.hladina * VYSKA_HLADINY, r.z], hladina: r.hladina, formace: r.formace!, celo: r.celo! } : x }) }
}
const zabij = (s: StavBitvy, ...id: string[]): StavBitvy => ({ ...s, svazy: s.svazy.map((x) => (id.includes(x.id) ? { ...x, stav: 'pryc', lode: x.lode.map(() => 0) } : x)) })

describe('hotové sestavy', () => {
  it('je jich osm a každá má popis, výhodu do 15 % a místa', () => {
    expect(PORADI_SESTAV).toHaveLength(8)
    for (const [id, d] of Object.entries(SESTAVY)) {
      expect(d.id).toBe(id); expect(d.mista[0]).toMatchObject({ role: 'vlajka', x: 0, z: 0 }); expect(d.mista.length).toBeGreaterThanOrEqual(12)
      for (const t of [d.kCemu, d.vyhoda, d.slabina]) expect(t.length).toBeGreaterThan(10)
      const b = d.bonus!, vse = [b.odboj ?? 1, b.moralka ?? 1, ...Object.values(b.rana ?? {}), ...Object.values(b.dostava ?? {})]
      for (const x of vse) expect(Math.abs(x - 1)).toBeLessThanOrEqual(0.1501)
    }
  })
  it('každá má koho porazit i kdo porazí ji, a oba popisy se shodují', () => {
    for (const d of Object.values(SESTAVY)) {
      expect(d.porazi.length).toBeGreaterThan(0); expect(d.prohrava.length).toBeGreaterThan(0)
      for (const x of d.porazi) expect(SESTAVY[x].prohrava, `${d.id} > ${x}`).toContain(d.id)
      for (const x of d.prohrava) expect(SESTAVY[x].porazi, `${x} > ${d.id}`).toContain(d.id)
    }
  })
  it('zvládnou 1 až 14 svazů jakéhokoli složení: bez překryvu a v pásmu', () => {
    let h = 7
    const los = (n: number) => (h = (h * 1103515245 + 12345) & 0x7fffffff) % n
    for (const id of PORADI_SESTAV) for (let n = 1; n <= 14; n++) for (let k = 0; k < 12; k++) {
      const c = Array.from({ length: n }, (_, i) => { const trida = TRIDY[los(6)]; return { id: 'x' + i, trida, vlajkova: k % 3 ? i === n - 1 : false, lodi: { krizniky: 30, stihaci: 80, fregaty: 36, torpedovci: 36, bitevni: 8, transporty: 12 }[trida] } })
      const u = obsad(c, id)
      expect(u.map((x) => x.id)).toEqual(c.map((x) => x.id))
      const zs = u.map((x) => x.z), xs = u.map((x) => x.x)
      expect(Math.max(...zs) - Math.min(...zs)).toBeLessThanOrEqual(PASMO.do - PASMO.od + 1)
      if (n <= 12) expect(Math.max(...xs) - Math.min(...xs), `${id} ${n}`).toBeLessThanOrEqual(2 * PASMO.x + 1)
      u.forEach((a, i) => u.slice(i + 1).forEach((b) => { if (a.hladina === b.hladina && n <= 12) expect(Math.hypot(a.x - b.x, a.z - b.z) / (a.polomer + b.polomer), `${id} ${c.map((x) => x.trida)}`).toBeGreaterThan(0.7) }))
    }
  })
  it('sedm svazů volné bitvy dá osm opravdu různých tvarů', () => {
    const s = bitva(), tvary = PORADI_SESTAV.map((id) => rozestavPodle(s, 'hrac', id))
    for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) {
      const jinak = tvary[a].filter((p, i) => { const q = tvary[b][i]; return p.hladina !== q.hladina || Math.hypot(p.x - q.x, p.z - q.z) > 80 }).length
      expect(jinak, `${PORADI_SESTAV[a]} × ${PORADI_SESTAV[b]}`).toBeGreaterThanOrEqual(2)
    }
  })
  it('transporty jsou v Karavaně uvnitř', () => {
    const u = obsad((['bitevni', 'transporty', 'krizniky', 'krizniky', 'fregaty', 'stihaci', 'transporty'] as Trida[]).map((trida, i) => ({ id: 'x' + i, trida, vlajkova: i === 0, lodi: 12 })), 'karavana')
    for (const t of u.filter((x) => x.trida === 'transporty')) expect(t.role).toBe('zaloha')
  })
})

describe('rozestavení a let', () => {
  it('leží v pásmu své strany a soupeř ho má otočené o 180°', () => {
    const s = bitva()
    for (const id of PORADI_SESTAV) {
      const h = rozestavPodle(s, 'hrac', id), c = rozestavPodle(s, 'souper', id)
      h.forEach((p, i) => {
        expect(p.z).toBeGreaterThanOrEqual(PASMO.od - 1); expect(p.z).toBeLessThanOrEqual(PASMO.do + 1); expect(Math.abs(p.x)).toBeLessThanOrEqual(PASMO.x + 1)
        expect(Math.abs(c[i].x + p.x)).toBeLessThanOrEqual(1); expect(Math.abs(c[i].z + p.z)).toBeLessThanOrEqual(1); expect(p.celo![2]).toBeLessThan(0)
      })
    }
  })
  it('po rozestavení sestava drží a nejvíc sedí ta zvolená', () => {
    for (const velikost of ['sarvatka', 'bitva', 'velkobitva', 'armagedon'] as const) for (const id of PORADI_SESTAV) {
      const s = postav(bitva({ velikost }), 'hrac', id)
      expect(drziSestavu(s, 'hrac')).toBe(1)
      expect(bonusySestav(s).size).toBe(s.svazy.filter((x) => x.strana === 'hrac').length)
    }
  })
  it('flotila letí společně a sestava drží po celou cestu', () => {
    for (const id of PORADI_SESTAV) {
      let s = postav(bitva(), 'hrac', id)
      // soupeř daleko a nehybně, jde jen o let
      s = { ...s, svazy: s.svazy.map((x) => (x.strana === 'souper' ? { ...x, poloha: [x.poloha[0], x.poloha[1], -700] } : x)) }
      const v = s.svazy.find((x) => x.vlajkova)!.id, z0 = s.svazy.find((x) => x.id === v)!.poloha[2]
      for (let k = 0; k < 2; k++) {
        const r = rozkazySestavy(s, 'hrac', id, { x: 0, z: 100 })
        s = { ...provedKolo(s, [...r, ...s.svazy.filter((x) => x.strana === 'souper').map((x) => vychoziRozkaz(s, x.id))]).po, sestavy: s.sestavy }
        expect(drziSestavu(s, 'hrac'), `${id} kolo ${k + 1}`).toBeGreaterThan(0.85)
      }
      expect(z0 - s.svazy.find((x) => x.id === v)!.poloha[2], id).toBeGreaterThan(130)
    }
  })
  it('přeřazení na místě: do dvou kol stojí jiná sestava', () => {
    for (const id of PORADI_SESTAV) {
      let s = postav(bitva(), 'hrac', id === 'stit' ? 'kleste' : 'stit')
      for (let k = 0; k < 2; k++) s = provedKolo(s, [...rozkazySestavy(s, 'hrac', id, null), ...s.svazy.filter((x) => x.strana === 'souper').map((x) => vychoziRozkaz(s, x.id))]).po
      expect(drziSestavu(s, 'hrac', id), id).toBeGreaterThanOrEqual(DRZENI.od)
    }
  })
  it('rozkazy nevedou mimo bojiště a zvládnou zbylé svazy i flotilu bez vlajkové', () => {
    const s = zabij(postav(bitva(), 'hrac', 'pulmesic'), 'h1', 'h4')
    for (const id of PORADI_SESTAV) for (const kam of [null, { x: 700, z: -700 }, { x: 0, z: 0, hladina: 1 as const }]) {
      const r = rozkazySestavy(s, 'hrac', id, kam)
      expect(r).toHaveLength(5)
      for (const x of r) if (x.kam) { expect(Math.abs(x.kam.x)).toBeLessThanOrEqual(BOJISTE); expect(Math.abs(x.kam.z)).toBeLessThanOrEqual(BOJISTE) }
    }
  })
})

describe('kdy sestava drží', () => {
  it('rozpadne se rozletem, ztrátami, a po srovnání zase platí', () => {
    const s = postav(bitva(), 'hrac', 'stit')
    const rozlet = { ...s, svazy: s.svazy.map((x, i) => (x.strana === 'hrac' && i % 2 ? { ...x, poloha: [x.poloha[0] + 300, x.poloha[1], x.poloha[2]] as [number, number, number] } : x)) }
    expect(drziSestavu(rozlet, 'hrac')).toBeLessThan(DRZENI.od); expect(bonusySestav(rozlet).size).toBe(0)
    const v = s.svazy.find((x) => x.strana === 'hrac' && x.vlajkova)!.id, ostatni = s.svazy.filter((x) => x.strana === 'hrac' && x.id !== v).map((x) => x.id)
    expect(drziSestavu(zabij(s, v), 'hrac')).toBeLessThan(1)
    const poZtratach = zabij(s, ostatni[0], ostatni[2], ostatni[3], ostatni[4])
    const znovu = postav(poZtratach, 'hrac', 'stit')
    expect(drziSestavu(znovu, 'hrac')).toBe(1)
  })
  it('bez sestavy nebo s vlastní není výhoda', () => {
    expect(bonusySestav(bitva()).size).toBe(0)
    expect(bonusySestav({ ...bitva(), sestavy: { hrac: 'vlastni-1' } }).size).toBe(0)
    expect(drziSestavu({ ...bitva(), sestavy: { hrac: 'nesmysl' } }, 'hrac')).toBe(0)
  })
})

describe('vlastní sestavy a obrázek', () => {
  it('uložená sestava se po cestě přes JSON postaví stejně', () => {
    for (const strana of ['hrac', 'souper'] as const) {
      const s = postav(bitva(), strana, 'schodiste'), d = overVlastni(JSON.parse(JSON.stringify(ulozVlastni(s, strana, ' Moje  ', 'vlastni-2'))))!
      expect(d).toMatchObject({ id: 'vlastni-2', jmeno: 'Moje', vlastni: true })
      const p = postav(bitva(), strana, d)
      s.svazy.forEach((x, i) => { for (const k of [0, 1, 2]) expect(Math.abs(x.poloha[k] - p.svazy[i].poloha[k])).toBeLessThan(6); expect(p.svazy[i].celo[0]).toBeCloseTo(x.celo[0], 1) })
      expect(drziSestavu(s, strana, d)).toBe(1)
    }
  })
  it('vlastní sestava poslouží i jiné flotile a poškozená se odmítne', () => {
    const d = ulozVlastni(postav(bitva(), 'hrac', 'kladivo'), 'hrac', 'A')
    expect(rozestavPodle(bitva({ velikost: 'velkobitva' }), 'hrac', d)).toHaveLength(9)
    for (const x of [null, 1, {}, { ...d, mista: [] }, { ...d, mista: [{ ...d.mista[0], x: NaN }] }, { ...d, id: 'stit' }]) expect(overVlastni(x)).toBeNull()
  })
  it('schéma je v rámečku a vlajková je jedna', () => {
    for (const id of PORADI_SESTAV) for (const sv of [['krizniky', 'fregaty', 'stihaci'] as Trida[], bitva().svazy.filter((x) => x.strana === 'hrac')]) {
      const b = schema(id, sv)
      expect(b.filter((x) => x.vlajkova)).toHaveLength(1)
      for (const x of b) for (const c of [...x.shora, ...x.bok]) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1) }
    }
  })
  it('poloměr svazu je tentýž jako ve hře', () => { expect(obsad([{ id: 'a', trida: 'krizniky', lodi: 30 }], 'stit')[0].polomer).toBe(polomerSvazu('krizniky', 30)) })
})
