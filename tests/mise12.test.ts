/** Mise 12, Lov na Krakena: obě cesty k výhře, nečinnost prohrává. */
import { describe, expect, it } from 'vitest'
import { mise12 } from '../src/data/oblouk/mise12'
import { bojuj, hraj, kurz, SEEDY, videni, type Hra } from './dejstvi3.pomucky'

const sc = mise12.scenario

const navnada = (h: Hra): void => {
  if (!h.st.flags.navnada) { kurz(h, 1, 6e6, 0, true); return } // lodě doplachtí k poli samy
  for (const id of [2, 3]) kurz(h, id, h.st.flags['kraken-tu'] ? 0 : -60e6, h.st.flags['kraken-tu'] ? 70e6 : 8e6)
  bojuj(h, 1, videni(h, 1)[0])
}
const vtrhnout = (h: Hra): void => {
  for (const id of [2, 3]) kurz(h, id, -60e6, 0)
  if (!h.st.flags.vtrhnuti) kurz(h, 1, 28e6, 4e6, true)
  else bojuj(h, 1, videni(h, 1)[0])
}

describe('mise 12: Lov na Krakena', () => {
  it.each(SEEDY)('návnada vyhrává a nákladní lodě se vrátí (seed %i)', seed => {
    const h = hraj(sc, seed, navnada)
    expect(h.st.outcome).toBe('win')
    expect(h.st.flags.vtrhnuti).toBeUndefined()
    expect(h.st.objectives.map(o => o.state)).toEqual(['done', 'done'])
    // Kraken nečekal v poli, přiletěl z boku až po šalupách
    expect(h.comm.some(e => e.speaker === 'soames' && e.text.includes('tam, kde ho hledáme'))).toBe(true)
  })
  it.each(SEEDY)('přímý útok do pole jde taky vyhrát (seed %i)', seed => {
    const h = hraj(sc, seed, vtrhnout)
    expect(h.st.outcome).toBe('win')
    expect(h.st.flags.navnada).toBeUndefined()
  })
  it.each(SEEDY)('nečinný hráč o konvoj přijde (seed %i)', seed => {
    expect(hraj(sc, seed, () => {}).st.outcome).toBe('lose')
  })
})
