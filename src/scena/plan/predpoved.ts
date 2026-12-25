/** „Co kdyby“: tentýž odhad kola s jednou změnou rozkazu a rozpis, kdo svaz trefí. Jeden výpočet trvá pár milisekund. */
import { dosahLetu, letiPruletem } from '../../jadro/geometrie'
import { SMERY, spocti, vBoji } from '../../jadro/kolo'
import { domnenka, odhad } from '../../jadro/odhad'
import { coVidi } from '../../jadro/videni'
import type { Hladina, Odhad, Rozkaz, Smer, StavBitvy, Zamer } from '../../jadro/typy'

/** odhady jsou nové po každém přepočtu, podle nich se pozná, že výsledek zestárl */
export interface Vstup { stav: StavBitvy; rozkazy: Record<string, Rozkaz>; zamery: Zamer[]; odhady: Record<string, Odhad> }
export interface Utocnik { od: string; smer: Smer; /** poškození v lodích */ lodi: number }

export const stredOdhadu = ([a, b]: [number, number]) => Math.round((a + b) / 2)

/** Míří svaz na sekci stanice? Pak je znicim ubraný trup, ne lodě, a s loděmi se nesmí porovnávat. */
export const naSekci = (stav: StavBitvy, o: Odhad) => !!o.zasahnu && stav.stanice.sekce.some((x) => x.id === o.zasahnu!.na)

/** Odhad svazu po změně jeho rozkazu; ostatní letí podle plánu. */
export function coKdyby(v: Vstup, id: string, zmena: Partial<Rozkaz>): Odhad | null {
  const r = v.rozkazy[id]
  return r ? jednou(v, id + JSON.stringify(zmena), () => odhad(v.stav, Object.values({ ...v.rozkazy, [id]: { ...r, ...zmena } }), v.zamery)[id] ?? null) : null
}
/** Plán i lišta se ptají na totéž, počítá se to jednou. */
const pamet = new WeakMap<object, Map<string, unknown>>()
function jednou<T>(v: Vstup, klic: string, f: () => T): T {
  let m = pamet.get(v.odhady); if (!m) pamet.set(v.odhady, m = new Map())
  if (!m.has(klic)) m.set(klic, f())
  return m.get(klic) as T
}
/** Hladiny, kam svaz v tomto kole doletí, kromě té, kterou má v rozkazu. */
export function jineHladiny(v: Vstup, id: string): { hladina: Hladina; zmena: Partial<Rozkaz> }[] {
  const r = v.rozkazy[id], s = v.stav.svazy.find((x) => x.id === id)
  if (!r || !s || r.postoj === 'kryt') return []
  const ted = r.kam?.hladina ?? s.hladina, x = r.kam?.x ?? s.poloha[0], z = r.kam?.z ?? s.poloha[2]
  return ([1, 0, -1] as Hladina[]).filter((h) => h !== ted && dosahLetu(s, r.formace, r.zasah, h, letiPruletem(s, r)) > 0).map((h) => ({ hladina: h, zmena: { kam: { x, z, hladina: h } } }))
}
/** Kdo svaz v tomto kole trefí a odkud, nejhorší první. */
export const kdoTrefi = (v: Vstup, id: string): Utocnik[] => jednou(v, 'kdo' + id, () => spocitejKdo(v, id))
function spocitejKdo(v0: Vstup, id: string): Utocnik[] {
  const v = { ...v0, stav: coVidi(v0.stav, 'hrac') }
  const i = v.stav.svazy.findIndex((s) => s.id === id)
  if (i < 0 || !v.rozkazy[id]) return []
  const znam = new Map(v.zamery.map((z) => [z.svaz, z])), vse = Object.values(v.rozkazy)
  for (const s of v.stav.svazy) if (s.strana === 'souper' && vBoji(s, v.stav.kolo)) { const z = znam.get(s.id); vse.push(z?.znamy && z.rozkaz ? z.rozkaz : domnenka(v.stav, s)) }
  const q = spocti(v.stav, vse, { zaznam: false, odhad: true }), ven: Utocnik[] = []
  for (let j = 0; j < q.pocet; j++) {
    let lodi = 0, nej = 0, smer: Smer = 'celo'
    for (let k = 0; k < 5; k++) { const d = q.matice[(i * q.pocet + j) * 5 + k]; lodi += d; if (d > nej) { nej = d; smer = SMERY[k] } }
    if (lodi >= 0.3) ven.push({ od: q.ids[j], smer, lodi })
  }
  return ven.sort((a, b) => b.lodi - a.lodi)
}
