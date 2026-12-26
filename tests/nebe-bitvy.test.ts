/** Pozadí bitvy v generovaném systému: stejné těleso jako na mapě a žádný vliv na výpočet kola. */
import { describe, expect, it } from 'vitest'
import { novaBitva, novaMise, provedKolo, vychoziRozkaz, zkontrolujZadani, type StavBitvy, type Trida, type ZadaniMise } from '../src/jadro'
import { vzhled } from '../src/scena/system/vzhled'
import { vytvorSystem } from '../src/system'
import { TYPY, type TypSystemu } from '../src/system/sablony'
import { nebeStretu, popisStretu } from '../src/system/stret'
import type { StavPlavby } from '../src/system/vnitrek'

const R = vytvorSystem()
const flotila = (['bitevni', 'krizniky', 'fregaty', 'stihaci'] as Trida[]).map((trida, i) => ({ id: 'z' + i, jmeno: 'Svaz ' + i, trida, lodi: 12, maxLodi: 12, velitel: null, zkusenost: 1 as const, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
const system = (sablona: string, seed: number) => R.novy({ seed, obtiznost: 'stredni', sablona, flotila }) as StavPlavby
/** Zadání střetu hráče s prvním soupeřem v daném systému. */
function zadani(sablona: string, seed: number): ZadaniMise {
  const s = system(sablona, seed), h = s.uskupeni.find((u) => u.strana === 'hrac')!, c = s.uskupeni.find((u) => u.strana === 'souper')!
  h.poloha = [c.poloha[0] + 0.5, c.poloha[1], c.poloha[2]]
  return R.zadaniStretu(s, popisStretu(s, h, c, c.poloha, s.hodina))
}
const rozkazy = (s: StavBitvy) => s.svazy.filter((x) => x.stav === 'boj' && x.prilet <= s.kolo).map((x) => vychoziRozkaz(s, x.id))
const bezNebe = <X extends { nebe?: unknown }>(s: X): X => { const { nebe: _, ...z } = s; return z as X }
const TYPY_S = Object.keys(TYPY) as TypSystemu[]

describe('nebe bitvy', () => {
  it('kolo vyjde bit po bitu stejně s nebem i bez něj', () => {
    for (const typ of TYPY_S) {
      const z = zadani(`gen:${typ}`, 11); expect(z.nebe, typ).toBeDefined()
      let a = novaMise(z), b = novaMise(bezNebe(z)); expect(b.nebe).toBeUndefined()
      for (let kolo = 0; kolo < 3 && !a.konec; kolo++) {
        const ra = provedKolo(a, rozkazy(a)), rb = provedKolo(b, rozkazy(b)), cisty = (r: typeof ra) => JSON.stringify({ ...r, pred: bezNebe(r.pred), po: bezNebe(r.po) })
        expect(cisty(ra), `${typ} ${kolo}`).toBe(cisty(rb)); expect(ra.po.nebe).toEqual(z.nebe); a = ra.po; b = rb.po
      }
    }
  })
  it('uložená bitva s nebem i bez něj pokračuje stejně', () => {
    const a = novaMise(zadani('gen:obr', 3)), ulozena = JSON.parse(JSON.stringify(a)) as StavBitvy
    expect(ulozena).toEqual(a); expect(provedKolo(ulozena, rozkazy(ulozena)).po).toEqual(provedKolo(a, rozkazy(a)).po)
    expect(zkontrolujZadani(bezNebe(zadani('gen:obr', 3)))).toEqual([])
  })
  it('tažení a skirmish nebe nemají', () => {
    for (const id of ['saturn', 'jupiter', 'mars', 'zeme']) expect(zadani(id, 5).nebe, id).toBeUndefined()
    expect(novaBitva({ velikost: 'sarvatka', obtiznost: 'stredni', seed: 1 })).not.toHaveProperty('nebe')
  })
  it('hlavní těleso, měsíce i hvězda jsou ty z mapy', () => {
    const druhy = new Set<string>(), hvezdy = new Set<string>()
    for (const typ of TYPY_S) for (let seed = 1; seed <= 60; seed++) {
      const s = system(`gen:${typ}`, seed), n = nebeStretu(s, s.uskupeni[1].poloha)
      expect(n, `${typ} ${seed}`).toBeDefined(); druhy.add(n!.druh); if (n!.slunce) hvezdy.add(n!.slunce.druh)
      if (n!.druh === 'pas') { expect(s.telesa.some((t) => t.druh === 'pas')).toBe(true); continue }
      const t = s.telesa.find((x) => `${seed}-${x.id}` === n!.id)!, [v, id] = vzhled(t, s)
      expect(id).toBe(n!.id); expect(v === 'mesic' ? 'mrtvy' : v).toBe(n!.druh)
      if (s.telesa.some((x) => x.druh === 'planeta')) expect(t.druh).toBe('planeta')
      for (const m of n!.mesice ?? []) { expect(m.id).not.toBe(n!.id); expect(s.telesa.some((x) => x.druh === 'mesic' && `${seed}-${x.id}` === m.id)).toBe(true) }
      expect(!!n!.mlhovina).toBe(typ === 'mlhovina')
    }
    expect([...druhy].sort()).toEqual(['lavovy', 'ledovy', 'mrtvy', 'oceansky', 'pas', 'plynny', 'poustni']); expect(hvezdy.size).toBe(4)
  })
  it('mlhovina se pozná podle typu, ne podle toho, kam vede Maják', () => {
    const s = system('gen:obr:mlhovina,uzel:0.7', 2); expect(nebeStretu(s, [5, 0, 5])!.mlhovina).toBeUndefined()
  })
  it('stejné místo dá vždycky stejné nebe', () => { expect(zadani('gen:uzel', 9).nebe).toEqual(zadani('gen:uzel', 9).nebe) })
})
