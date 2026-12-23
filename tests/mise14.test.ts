/** Mise 14, Karanténa: sevření bez výstřelu, boj po výzvě zdálky, porážky. */
import { describe, expect, it } from 'vitest'
import { mise14 } from '../src/data/oblouk/mise14'
import { matches, type Kontext } from '../src/ui/posadka/vyber'
import { bojuj, hraj, SEEDY, type Hra } from './dejstvi3.pomucky'

const sc = mise14.scenario
const DD = [1, 2]

const k = (h: Hra, id: number, cil: number, volat: boolean): void => {
  h.order({ kind: 'setThrottle', shipId: id, throttle: 0.8 })
  h.order({ kind: 'intercept', shipId: id, targetId: cil })
  if (volat && h.d(id, cil) < 12e6 && !h.st.flags[`halted:${cil}`] && h.lod(cil)!.side === 'neutral') {
    h.order({ kind: 'demandSurrender', shipId: id, targetId: cil })
  }
}
/** Santa Rita + Argonautka, pak oba na Kolchidu, nakonec Vranka */
const hlidka = (volatKolchidu: boolean, volat = true) => (h: Hra): void => {
  const f = h.st.flags
  if (f['running:5'] && !f['hotovo-5']) { for (const id of DD) bojuj(h, id, h.lod(5), 8e6); return }
  for (const id of DD) h.order({ kind: 'holdFire', shipId: id })
  if (!f['hotovo-4'] || !f['hotovo-3']) {
    k(h, 1, f['hotovo-4'] ? 3 : 4, volat); k(h, 2, f['hotovo-3'] ? 4 : 3, volat)
  } else if (!f['hotovo-5']) {
    k(h, 1, 5, false); k(h, 2, 5, false)
    if (volatKolchidu) h.order({ kind: 'demandSurrender', shipId: 1, targetId: 5 })
  } else for (const id of DD) k(h, id, 6, volat)
}
/** která možnost volby m14 se po misi uloží */
const volba = (h: Hra): string | undefined => {
  const ctx: Kontext = { missionId: sc.id, outcome: 'win', flags: h.st.flags, ships: h.st.ships, volby: {}, wounded: [] }
  return mise14.outcomes![0].options.find(o => matches(o.when, ctx))?.id
}

describe('mise 14: Karanténa', () => {
  it.each(SEEDY)('sevřená Kolchida se vzdá bez výstřelu (seed %i)', seed => {
    const h = hraj(sc, seed, hlidka(false))
    expect(h.st.outcome).toBe('win')
    expect(h.st.objectives.map(o => o.state)).toEqual(['done', 'done'])
    expect(h.lod(1)!.missiles + h.lod(2)!.missiles).toBe(360)
    expect(volba(h)).toBe('zastaven')
  })
  it.each(SEEDY)('výzva zdálky znamená boj, který jde vyhrát (seed %i)', seed => {
    const h = hraj(sc, seed, hlidka(true))
    expect(h.st.outcome).toBe('win')
    expect(volba(h)).toBe(h.lod(5)!.destroyed ? 'znicen' : 'zastaven')
  })
  it('kontrola za letu funguje i bez jediné výzvy', () => {
    const h = hraj(sc, 1, hlidka(false, false))
    expect(h.st.outcome).toBe('win')
    expect(h.st.flags['ok-4'] && h.st.flags['ok-6']).toBe(true)
  })
  it('výstřel na vystrašenou Argonautku misi končí', () => {
    const h = hraj(sc, 1, g => {
      k(g, 1, 3, false)
      if (g.d(1, 3) < 8e6) g.order({ kind: 'launchSalvo', shipId: 1, targetId: 3, count: 1, mode: 'auto' })
    })
    expect(h.st.outcome).toBe('lose')
    expect(h.st.flags['fired-on-neutral']).toBe(true)
  })
  it('opožděná výzva z lodi, která se vzdala, nepřítele neudělá', () => {
    const h = hraj(sc, 1, g => {
      hlidka(false)(g)
      if (g.st.flags.zastaven) g.order({ kind: 'demandSurrender', shipId: 1, targetId: 5 })
    })
    expect(h.st.outcome).toBe('win')
    expect(h.lod(5)!.side).toBe('neutral')
  })
  it('na konvoj z mise 2 si vzpomenou podle tehdejší volby', () => {
    const rekl = (f: string[]) => hraj(sc, 1, hlidka(false), 60_000, f).comm.map(e => e.text).join('\n')
    expect(rekl(['choice:m02:rekni'])).toContain('řekl předem')
    expect(rekl(['choice:m02:mlcet'])).toContain('tehdy o těch pirátech věděl')
    expect(rekl([])).not.toMatch(/řekl předem|pirátech věděl/)
  })
  it.each(SEEDY)('nečinný hráč karanténu neudrží (seed %i)', seed => {
    expect(hraj(sc, seed, () => {}).st.outcome).toBe('lose')
  })
})
