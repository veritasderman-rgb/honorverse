/** Skutečné mise příběhu jádrem naskrz: záznam sedí se stavem, cíle a konec dávají smysl. */
import { expect, test } from 'vitest'
import { novaMise, odhad, provedKolo, zkontrolujZadani } from '../src/jadro'
import { PRIBEH } from '../src/pribeh'
import { naplanuj } from '../src/souper'
import { vytvorTazeni } from '../src/tazeni'

const r = vytvorTazeni(PRIBEH)
const nove = { ...r.nove({ obtiznost: 'lehka', osloveni: 'Admirále', seed: 11 }), ocel: 0 }
const vypis: string[] = []
PRIBEH.mise.forEach((m, i) => test(`${m.cislo}. ${m.nazev}`, () => {
  const t = { ...nove, dalsi: i }, z = m.zadani(t, t.flotila.slice(0, Math.max(m.mist, 1)))
  expect(zkontrolujZadani(z)).toEqual([])
  let s = novaMise(z); const hotove = new Set<string>(), start = new Map(z.cile.map((c) => [c.id, c]))
  const casy: number[] = []
  while (!s.konec) {
    const h = naplanuj(s, 'hrac'), p = naplanuj(s, 'souper'), t0 = performance.now()
    odhad(s, h, []); casy.push(performance.now() - t0)
    const k = provedKolo(s, [...h, ...p]), po = k.po
    expect(JSON.stringify(k)).not.toMatch(/NaN|null,null,null/)
    for (let j = 1; j < k.udalosti.length; j++) expect(k.udalosti[j].t).toBeGreaterThanOrEqual(k.udalosti[j - 1].t)
    const zive = (q: typeof s, id: string) => q.svazy.find((v) => v.id === id)!.lode.filter((l) => l > 0).length
    for (const id in k.bilance) {
      expect(k.snimky.at(-1)!.svazy[id].zivych, id).toBe(zive(po, id))
      const oprava = k.udalosti.some((u) => u.typ === 'kousek' && u.svaz === id && u.kousek === 'oprava')
      if (!oprava) expect(k.bilance[id].ztratil, id).toBe(zive(s, id) - zive(po, id))
      expect(k.udalosti.filter((u) => u.typ === 'ztrata' && u.svaz === id).length, id).toBe(k.bilance[id].ztratil)
    }
    for (const v of k.zvraty ?? []) { expect(hotove.has(v.id)).toBe(false); hotove.add(v.id) }
    expect(new Set(po.svazy.map((v) => v.id)).size).toBe(po.svazy.length)
    for (const c of po.mise!.cile) { expect(c.postup).toBeGreaterThanOrEqual(0); expect(c.postup).toBeLessThanOrEqual(1); start.set(c.id, c) }
    for (const st of ['hrac', 'souper'] as const) expect(po.svazy.filter((v) => v.strana === st && v.vlajkova && v.stav === 'boj').length).toBeLessThanOrEqual(1)
    s = po
    expect(s.kolo).toBeLessThanOrEqual(s.maxKol)
  }
  const hl = s.mise!.cile.filter((c) => c.hlavni)
  expect(s.mise!.cile.every((c) => c.stav !== 'bezi')).toBe(true)
  if (s.konec.vitez === 'hrac') expect(hl.every((c) => c.stav === 'splnen')).toBe(true)
  casy.sort((a, b) => a - b)
  vypis.push(`${m.cislo}. ${m.nazev}: ${s.konec.vitez}/${s.konec.duvod}, kol ${s.kolo}/${s.maxKol}, ztráty ${s.konec.ztraty.hrac}:${s.konec.ztraty.souper}, zvraty ${[...hotove].join(' ')}, cíle ${s.mise!.cile.map((c) => c.id + ':' + c.stav).join(' ')}, odhad ${casy[casy.length >> 1].toFixed(1)} ms`)
  if (i === PRIBEH.mise.length - 1) console.log(vypis.join('\n'))
}, 60_000))
