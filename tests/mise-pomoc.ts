/** Pomůcky testů misí: malé zadání, které si každý test upraví. */
import { novaMise, provedKolo, vychoziRozkaz, zkontrolujZadani, type Rozkaz, type SestavaSvazu, type StavBitvy, type ZadaniMise, type ZaznamKola } from '../src/jadro'

export const sv = (id: string, trida: SestavaSvazu['trida'], lodi: number, x: number, z: number, o: Partial<SestavaSvazu> = {}): SestavaSvazu => ({ id, jmeno: id, trida, lodi, poloha: [x, z], hladina: 0, ...o })
/** Křižníky hráče a slabší soupeř daleko od sebe; bez stanice. */
export function zadani(o: Partial<ZadaniMise> = {}): ZadaniMise {
  return {
    id: 'zk', nazev: 'Zkouška', misto: 'saturn', obtiznost: 'stredni', seed: 5, maxKol: 8,
    hrac: [sv('nasi', 'krizniky', 30, 0, 500, { vlajkova: true }), sv('druzi', 'krizniky', 20, 300, 500)],
    souper: [sv('cizi', 'fregaty', 20, 0, -500), sv('cizi2', 'krizniky', 20, 300, -500, { vlajkova: true })],
    stanice: { rezim: 'zadna', drzi: null }, cile: [{ id: 'c', text: 'Vydrž', hlavni: true, cil: { druh: 'prezit', kol: 3 } }], zvraty: [], zamer: 'utok', ...o,
  }
}
export function mise(o: Partial<ZadaniMise> = {}): StavBitvy {
  const z = zadani(o), chyby = zkontrolujZadani(z)
  if (chyby.length) throw new Error(chyby.join('; '))
  return novaMise(z)
}
/** Odehraje kola (nejvýš `kol`), rozkazy dodá funkce; vrací záznamy. */
export function hraj(s: StavBitvy, kol: number, rozkazy: (s: StavBitvy) => Rozkaz[] = () => []): ZaznamKola[] {
  const ven: ZaznamKola[] = []
  for (let i = 0; i < kol && !s.konec; i++) { const z = provedKolo(s, rozkazy(s)); ven.push(z); s = z.po }
  return ven
}
export const roz = (s: StavBitvy, id: string, r: Partial<Rozkaz>): Rozkaz => ({ ...vychoziRozkaz(s, id), ...r })
export const cil = (s: StavBitvy, id: string) => s.mise!.cile.find((c) => c.id === id)!
export const naZivu = (s: StavBitvy, id: string) => s.svazy.find((v) => v.id === id)!.lode.filter((l) => l > 0).length
