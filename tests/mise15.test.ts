/** Mise 15, Hřbitov u Tharsis: hledání, čekání na kurýra, rozhovor Havla a Soamese. */
import { describe, expect, it } from 'vitest'
import { mise15 } from '../src/data/oblouk/mise15'
import { lineIndexes, pickScene, type Kontext } from '../src/ui/posadka/vyber'
import { bojuj, hraj, kurz, SEEDY, videni, type Hra } from './dejstvi3.pomucky'

const sc = mise15.scenario
const KURYR = 9001
const SKRYS = [35.6e6, -8.5e6] as const

/** co hoří, má přednost; vrací true, když se bojuje */
const boj = (h: Hra): boolean => {
  const f = h.st.flags
  const doprovod = videni(h, 1).find(s => s.id === 9002 && h.d(1, s.id) < 12e6)
  if (f.predano && !f[`out-${KURYR}`]) bojuj(h, 1, h.lod(KURYR), 9e6)
  else if (doprovod && !f['echo:7']) bojuj(h, 1, doprovod)
  else if (f['echo:7'] && !f['out-7']) bojuj(h, 1, h.lod(7))
  else return false
  return true
}
const tah = (h: Hra, throttle: number): void => h.order({ kind: 'setThrottle', shipId: 1, throttle })
/** dva vraky, nápověda, Vytrvalá */
const hledej = (h: Hra): void => {
  if (boj(h)) return
  const f = h.st.flags
  tah(h, f['dva-vraky'] ? 1 : 0.5)
  if (!f['echo:2']) kurz(h, 1, 15e6, 3e6)
  else if (!f['echo:6']) kurz(h, 1, 24e6, -4.5e6)
  else kurz(h, 1, ...SKRYS, true)
}
/** rovnou k Vytrvalé */
const rovnou = (h: Hra): void => {
  if (boj(h)) return
  tah(h, 0.9); kurz(h, 1, ...SKRYS, true)
}
/** počkat uprostřed, kurýra sestřelit při brzdění */
const cekej = (h: Hra): void => {
  const f = h.st.flags
  if (f['kuryr-tu'] && !f[`out-${KURYR}`] && (h.d(1, KURYR) < 14e6 || f.predano)) { bojuj(h, 1, h.lod(KURYR), 9e6); return }
  if (boj(h)) return
  tah(h, 0.8)
  if (!f[`out-${KURYR}`]) kurz(h, 1, 33e6, -5e6, true)
  else kurz(h, 1, ...SKRYS, true)
}

describe('mise 15: Hřbitov u Tharsis', () => {
  it.each(SEEDY)('po dvou vracích poradí Soames a stanice padne (seed %i)', seed => {
    const h = hraj(sc, seed, hledej)
    expect(h.st.outcome).toBe('win')
    expect(h.comm.some(e => e.speaker === 'soames' && e.text.includes('o čtyři stupně teplejší'))).toBe(true)
  })
  it.each(SEEDY)('kdo jde rovnou k Vytrvalé, stihne to před kurýrem (seed %i)', seed => {
    const h = hraj(sc, seed, rovnou)
    expect(h.st.outcome).toBe('win')
    expect(h.st.flags.predano).toBeUndefined()
  })
  it.each(SEEDY)('kurýr ukáže cestu a jde sestřelit (seed %i)', seed => {
    expect(hraj(sc, seed, cekej).st.outcome).toBe('win')
  })
  it.each(SEEDY)('nečinný hráč prohrává (seed %i)', seed => {
    expect(hraj(sc, seed, () => {}).st.outcome).toBe('lose')
  })
  it('rozhodnutí z misí 13 a 14 zazní, bez nich mise mlčí', () => {
    const rekl = (f: string[]) => hraj(sc, 1, () => {}, 900, f).comm.map(e => e.text).join('\n')
    expect(rekl(['choice:m13:posta', 'choice:m14:zastaven'])).toMatch(/za hodinu a půl[^]*od zubu/)
    expect(rekl(['choice:m13:nalehko', 'choice:m14:znicen'])).toMatch(/My to nevíme[^]*devět pytlů/)
    expect(rekl([])).not.toMatch(/pytlů|od zubu|Kolchid/)
  })
  it('po misi mluví jen Havel a Soames, osm replik v každé větvi', () => {
    for (const volby of [{}, { m06: 'jdi' }, { m06: 'nikdo' }] as Record<string, string>[]) {
      const ctx: Kontext = { missionId: sc.id, outcome: 'win', flags: {}, ships: [], volby, wounded: [] }
      const scena = pickScene(mise15.scenes.after, ctx)!
      const repliky = lineIndexes(scena, ctx).map(i => scena.lines[i])
      expect(repliky).toHaveLength(8)
      expect(new Set(repliky.map(l => l.who))).toEqual(new Set(['engineer', 'soames']))
    }
  })
})
