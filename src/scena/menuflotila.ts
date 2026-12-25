import type { Formace, StavBitvy, Strana, Svaz, Trida, Vec3 } from '../jadro/typy'

/** Umělá sestava pro pozadí menu: vlastní flotila v popředí, soupeř v dálce. */
export function flotilaMenu(kvalita: number): StavBitvy {
  const k = [0.55, 0.8, 1][kvalita]
  const s = (id: string, strana: Strana, trida: Trida, n: number, poloha: Vec3, formace: Formace, celo: Vec3 = [0, 0, strana === 'hrac' ? -1 : 1]): Svaz => ({
    id, strana, jmeno: id, trida, vlajkova: false, lode: new Array(Math.round(trida === 'bitevni' ? n : n * k)).fill(1), poloha, hladina: 0, celo, formace, moralka: 100, stav: 'boj', prilet: 0,
  })
  return {
    verze: 1, seed: 0, velikost: 'bitva', obtiznost: 'stredni', misto: 'zeme', kolo: 1, maxKol: 1, konec: null, veleni: { hrac: 0, souper: 0 },
    stanice: { poloha: [0, 0, 0], drzi: null, obsazeni: 0, sekce: [] }, pole: [{ id: 'm', poloha: [470, -90, -380], polomer: 150 }],
    svazy: [
      s('h1', 'hrac', 'bitevni', 13, [0, 0, 120], 'kuzel'), s('h2', 'hrac', 'krizniky', 54, [-150, 40, 20], 'stena'), s('h3', 'hrac', 'krizniky', 40, [190, -20, 40], 'stena'),
      s('h4', 'hrac', 'fregaty', 44, [20, 110, 40], 'rozptyl'), s('h5', 'hrac', 'torpedovci', 40, [40, -90, 60], 'kuzel'), s('h6', 'hrac', 'stihaci', 90, [-40, 30, -180], 'kuzel'), s('h7', 'hrac', 'stihaci', 70, [250, 60, -110], 'kuzel'),
      s('s1', 'souper', 'bitevni', 8, [-80, -10, -1180], 'stena'), s('s2', 'souper', 'krizniky', 60, [150, 40, -1050], 'stena'), s('s3', 'souper', 'krizniky', 50, [-330, 10, -1040], 'koule'), s('s4', 'souper', 'fregaty', 40, [0, 120, -980], 'rozptyl'),
    ],
  }
}
