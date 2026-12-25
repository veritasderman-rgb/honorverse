/**
 * Operace: ručně postavené bitvy za sebou. Každá stojí na jedné věci, kterou
 * hráč musí pochopit, a poslat lodě proti sobě v ní nestačí (hlídá to test).
 */
import { STYL, type Styl } from './souper'
import { postavBitvu, type VolbyBitvy } from './svet'
import type { Akce, Bitva, Pole, Velitel } from './typy'

export interface Operace {
  id: string
  /** kdo z posádky ji uvádí */
  mluvci: 'xo' | 'tactical' | 'engineer' | 'comms'
  styl: Styl
  bitva: VolbyBitvy
  vzhled: { hvezda: string; planeta: string; plyn: boolean; zivot: number; seed: number }
  zarOni: 'imperium' | 'civil'
  /** hvězdička za rychlost: do kolika kol */
  doKol: number
  /** kolik rad ukázat na začátku */
  rad: number
  /** co hráč ještě nemusí znát: tlačítka se objeví až v dalších bitvách */
  skryj?: readonly (Akce['a'] | Velitel)[]
}
const mesic = (q: number, r: number): Pole => ({ q, r, t: 'planeta' }), kameni = (...p: [number, number][]): Pole[] => p.map(([q, r]) => ({ q, r, t: 'asteroidy' }))
const mlhy = (...p: [number, number][]): Pole[] => p.map(([q, r]) => ({ q, r, t: 'mlha' }))
const OCEAN = { hvezda: '#fff1d6', planeta: '#2f6f9f', plyn: false, zivot: 3 }

export const OPERACE: Operace[] = [
  {
    id: 'bok', mluvci: 'tactical', styl: STYL.snadny, vzhled: { ...OCEAN, seed: 5 }, zarOni: 'civil', doKol: 6, rad: 3,
    skryj: ['plosiny', 'navnada', 'rusit', 'vyzva', 'odlet', 'xo', 'tactical', 'engineer', 'comms'],
    bitva: {
      seed: 11, utocnik: 'my', kol: 9, my: [{ id: 1, trida: 'cl-sokol', jmeno: 'Rorýs', o: { opravy: 2, plosiny: 0, navnady: 0 } }], oni: [{ id: 50, trida: 'cl-korzar', jmeno: 'Křivák', povaha: 'utocna', o: { trup: 6, munice: 4, odvaly: 0 } }, { id: 51, trida: 'dd-korzar', jmeno: 'Hyena', povaha: 'opatrna', o: { trup: 3, munice: 3, odvaly: 0 } }],
      teren: [mesic(1, 2)], stred: { q: 0, r: 0 }, pozice: { 1: { q: -4, r: 1, l: 0, smer: 0 }, 50: { q: 4, r: -1, l: 0, smer: 3 }, 51: { q: 3, r: 1, l: 0, smer: 3 } },
    },
  },
  {
    id: 'vlny', mluvci: 'tactical', styl: STYL.bezny, vzhled: { hvezda: '#ffd9a0', planeta: '#8f5f43', plyn: false, zivot: 1, seed: 9 }, zarOni: 'imperium', doKol: 7, rad: 2,
    skryj: ['navnada', 'vyzva', 'odlet', 'engineer', 'comms'],
    bitva: {
      seed: 23, utocnik: 'my', kol: 9, my: [{ id: 1, trida: 'cl-sokol', jmeno: 'Rorýs' }, { id: 2, trida: 'dd-vichr', jmeno: 'Kormorán' }, { id: 3, trida: 'dd-vichr', jmeno: 'Ledňáček' }],
      oni: [{ id: 50, trida: 'ca-burgos', jmeno: 'Toledo', povaha: 'palebna', o: { po: 6, stit: 3, odvaly: 1 } }, { id: 51, trida: 'dd-cadiz', jmeno: 'León', povaha: 'utocna' }], teren: [mesic(-1, 3), ...kameni([2, -4], [3, -4], [2, -3])], stred: { q: 0, r: 0 },
    },
  },
  {
    id: 'klin', mluvci: 'engineer', styl: STYL.bezny, vzhled: { hvezda: '#ffd9a0', planeta: '#7d7468', plyn: false, zivot: 0, seed: 30 }, zarOni: 'imperium', doKol: 5, rad: 2,
    bitva: {
      seed: 31, utocnik: 'oni', kol: 8, my: [{ id: 1, trida: 'dd-vichr', jmeno: 'Ledňáček', o: { trup: 5, navnady: 2 } }, { id: 2, trida: 'dd-vichr', jmeno: 'Kormorán' }],
      oni: [{ id: 50, trida: 'ca-burgos', jmeno: 'Granada', povaha: 'palebna' }, { id: 51, trida: 'dd-cadiz', jmeno: 'León', povaha: 'utocna' }], teren: [mesic(-3, 2), ...kameni([-2, -2], [-1, -2])], stred: { q: 0, r: 0 },
      ukol: { druh: 'ochrana', lod: 1, kol: 5 },
    },
  },
  {
    id: 'konvoj', mluvci: 'comms', styl: STYL.bezny, vzhled: { hvezda: '#ffb070', planeta: '#b98a55', plyn: true, zivot: 0, seed: 7 }, zarOni: 'civil', doKol: 7, rad: 2,
    bitva: {
      seed: 47, utocnik: 'oni', kol: 9, my: [{ id: 1, trida: 'cl-sokol', jmeno: 'Rorýs' }, { id: 2, trida: 'dd-vichr', jmeno: 'Kormorán' }, { id: 3, trida: 'merch-freighter', jmeno: 'Slavnost', o: { trup: 14, trupMax: 14, po: 3, stit: 1, navnady: 1, odvaly: 2 } }],
      oni: [{ id: 50, trida: 'cl-korzar', jmeno: 'Zubatá', povaha: 'utocna' }, { id: 51, trida: 'dd-korzar', jmeno: 'Kudla', povaha: 'utocna' }, { id: 52, trida: 'dd-korzar', jmeno: 'Šidlo', povaha: 'lstiva' }],
      teren: [mesic(1, 0), ...kameni([-1, 3], [0, 3], [2, -3], [1, -3])], stred: { q: 0, r: 0 }, ukol: { druh: 'ochrana', lod: 3, kol: 6 },
      pozice: { 3: { q: -5, r: 0, l: 0, smer: 0 }, 1: { q: -4, r: -1, l: 0, smer: 0 }, 2: { q: -5, r: 2, l: 0, smer: 0 } },
    },
  },
  {
    id: 'mlha', mluvci: 'comms', styl: STYL.bezny, vzhled: { hvezda: '#c8b0ff', planeta: '#4b7a78', plyn: false, zivot: 2, seed: 41 }, zarOni: 'imperium', doKol: 7, rad: 2,
    bitva: {
      seed: 101, utocnik: 'my', kol: 9, my: [{ id: 1, trida: 'cl-sokol', jmeno: 'Rorýs', o: { perky: ['dravec'] } }, { id: 2, trida: 'dd-vichr', jmeno: 'Kormorán' }, { id: 3, trida: 'dd-vichr', jmeno: 'Ledňáček' }],
      oni: [{ id: 50, trida: 'ca-burgos', jmeno: 'Toledo', povaha: 'palebna' }, { id: 51, trida: 'cl-sevilla', jmeno: 'Murcia', povaha: 'palebna' }],
      teren: [mesic(3, -4), ...mlhy([-2, 0], [-1, 0], [0, 0], [1, 0], [-2, 1], [-1, 1], [0, 1], [-1, -1], [0, -1], [1, -1], [2, -1])], stred: { q: 1, r: 0 },
    },
  },
  {
    id: 'zajeti', mluvci: 'xo', styl: STYL.bezny, vzhled: { hvezda: '#bcd4ff', planeta: '#8f5f43', plyn: false, zivot: 1, seed: 30 }, zarOni: 'imperium', doKol: 6, rad: 2,
    bitva: {
      seed: 59, utocnik: 'my', kol: 9, my: [{ id: 1, trida: 'ca-bastion', jmeno: 'Naděje' }, { id: 2, trida: 'cl-sokol', jmeno: 'Rorýs', o: { vysadek: true } }, { id: 3, trida: 'dd-vichr', jmeno: 'Kormorán' }],
      oni: [{ id: 50, trida: 'cl-sevilla', jmeno: 'Huelva', povaha: 'opatrna' }, { id: 51, trida: 'dd-cadiz', jmeno: 'León', povaha: 'utocna' }, { id: 52, trida: 'dd-cadiz', jmeno: 'Jaén', povaha: 'palebna' }],
      teren: [mesic(0, -3), ...kameni([1, 3], [2, 2])], stred: { q: 0, r: 0 }, ukol: { druh: 'zajeti', lod: 50 },
    },
  },
  {
    id: 'pruchod', mluvci: 'engineer', styl: STYL.bezny, vzhled: { ...OCEAN, seed: 30, hvezda: '#ffd9a0' }, zarOni: 'imperium', doKol: 6, rad: 2,
    bitva: {
      seed: 67, utocnik: 'my', kol: 8, my: [{ id: 1, trida: 'cl-sokol', jmeno: 'Rorýs' }, { id: 2, trida: 'dd-vichr', jmeno: 'Kormorán' }, { id: 3, trida: 'dd-vichr', jmeno: 'Ledňáček' }, { id: 4, trida: 'dd-vichr', jmeno: 'Bludička' }],
      oni: [{ id: 50, trida: 'bc-aragon', jmeno: 'Zaragoza', povaha: 'palebna' }, { id: 51, trida: 'cl-sevilla', jmeno: 'Granada', povaha: 'utocna' }],
      teren: [mesic(0, 0), mesic(1, -4), ...kameni([-1, 3], [0, 3], [1, 2], [-1, -2])], stred: { q: 0, r: 0 }, ukol: { druh: 'prulom', kolik: 3 },
    },
  },
  {
    id: 'erupce', mluvci: 'engineer', styl: STYL.bezny, vzhled: { hvezda: '#ffb45a', planeta: '#8f5f43', plyn: false, zivot: 0, seed: 55 }, zarOni: 'imperium', doKol: 7, rad: 2,
    bitva: {
      seed: 113, utocnik: 'my', kol: 9, boure: [2, 4, 6, 8], my: [{ id: 1, trida: 'ca-bastion', jmeno: 'Naděje' }, { id: 2, trida: 'cl-sokol', jmeno: 'Rorýs' }, { id: 3, trida: 'dd-vichr', jmeno: 'Kormorán' }],
      oni: [{ id: 50, trida: 'bc-aragon', jmeno: 'Zaragoza', povaha: 'palebna' }, { id: 51, trida: 'cl-sevilla', jmeno: 'Granada', povaha: 'utocna' }],
      teren: [mesic(-1, 3), ...kameni([1, -3], [2, -3], [2, -4])], stred: { q: 0, r: 0 },
    },
  },
  {
    id: 'pevnost', mluvci: 'xo', styl: STYL.bezny, vzhled: { hvezda: '#ff9a78', planeta: '#7d7468', plyn: false, zivot: 0, seed: 22 }, zarOni: 'imperium', doKol: 8, rad: 1,
    bitva: {
      seed: 73, utocnik: 'my', kol: 10, my: [{ id: 1, trida: 'ca-bastion', jmeno: 'Naděje' }, { id: 5, trida: 'ca-bastion', jmeno: 'Hradba' }, { id: 2, trida: 'cl-sokol', jmeno: 'Rorýs' }, { id: 3, trida: 'dd-vichr', jmeno: 'Kormorán' }],
      oni: [{ id: 50, trida: 'cl-sevilla', jmeno: 'Granada', povaha: 'utocna' }, { id: 51, trida: 'dd-cadiz', jmeno: 'León', povaha: 'lstiva' }], pevnost: 1.3, asteroidy: true,
      posily: [{ kolo: 4, strana: 'oni', lode: [{ id: 60, trida: 'ca-burgos', jmeno: 'Navarra', povaha: 'utocna' }] }],
    },
  },
  {
    id: 'presila', mluvci: 'xo', styl: STYL.tvrdy, vzhled: { ...OCEAN, seed: 11 }, zarOni: 'imperium', doKol: 9, rad: 1,
    bitva: {
      seed: 89, utocnik: 'oni', kol: 10, my: [{ id: 6, trida: 'bc-praporec', jmeno: 'Vytrvalá', o: { perky: ['strelec'] } }, { id: 1, trida: 'ca-bastion', jmeno: 'Naděje', o: { perky: ['otacka'] } }, { id: 2, trida: 'cl-sokol', jmeno: 'Rorýs', o: { perky: ['dravec'] } }, { id: 3, trida: 'dd-vichr', jmeno: 'Kormorán', o: { perky: ['hlidka'] } }],
      oni: [{ id: 50, trida: 'bc-aragon', jmeno: 'Zaragoza', povaha: 'palebna' }, { id: 51, trida: 'ca-burgos', jmeno: 'Toledo', povaha: 'utocna' }, { id: 52, trida: 'ca-burgos', jmeno: 'Murcia', povaha: 'opatrna' }, { id: 53, trida: 'cl-sevilla', jmeno: 'Granada', povaha: 'utocna' }, { id: 54, trida: 'dd-cadiz', jmeno: 'León', povaha: 'lstiva' }],
      asteroidy: true, posily: [{ kolo: 4, strana: 'my', lode: [{ id: 7, trida: 'cl-sokol', jmeno: 'Severka' }] }],
    },
  },
]
export const bitvaOperace = (o: Operace): Bitva => postavBitvu(o.bitva)

/** hvězdy: splněno, nikdo z našich neztracen, včas */
export function hvezdy(o: Operace, s: Bitva): number {
  if (s.vysledek?.vitez !== 'my') return 0
  const cele = !s.lode.some(l => l.strana === 'my' && (l.stav === 'znicena' || l.stav === 'zajata'))
  return 1 + (cele ? 1 : 0) + (s.kolo - 1 <= o.doKol ? 1 : 0)
}
