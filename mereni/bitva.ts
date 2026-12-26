/** Jedna simulovaná bitva mezi dvěma veliteli. */
import { novaBitva, provedKolo, vychoziRozkaz } from '../src/jadro'
import { vBoji } from '../src/jadro/kolo'
import type { NastaveniBitvy, Rozkaz, StavBitvy, Strana, Svaz, Trida, Vec3, ZaznamKola } from '../src/jadro/typy'
import { poradit, promysli, volbaRozestaveni, zamery, type Volby } from '../src/souper'
import { rozestav, stabRozestavi } from '../src/jadro'

/** stab = hráč, který jen mačká Poradit štábem: vidí záměry soupeře stejně jako ve hře */
export type Velitel = 'pasivni' | 'stab' | Volby | ((s: StavBitvy, strana: Strana) => Rozkaz[])
export const rozkazy = (s: StavBitvy, strana: Strana, v: Velitel): Rozkaz[] =>
  v === 'pasivni' ? s.svazy.filter((x) => x.strana === strana && vBoji(x, s.kolo)).map((x) => vychoziRozkaz(s, x.id))
  : v === 'stab' ? poradit(s, []) : typeof v === 'function' ? v(s, strana) : promysli(s, strana, v)

export function zmensi(s: StavBitvy, strana: Strana, dil: number): StavBitvy {
  return { ...s, svazy: s.svazy.map((x) => (x.strana === strana ? { ...x, lode: x.lode.slice(0, Math.max(2, Math.round(x.lode.length * dil))) } : x)) }
}
/** Jádro umí jinou sestavu jen u hráče; pro soupeře se vezme hráčova a otočí o 180°. */
function sestavaSoupere(s: StavBitvy, n: NastaveniBitvy, sestava: Trida[]): StavBitvy {
  const jina = novaBitva({ ...n, sestava }).svazy.filter((x) => x.strana === 'hrac').map((x) => ({
    ...x, id: 's' + x.id.slice(1), strana: 'souper' as const, poloha: [-x.poloha[0], x.poloha[1], -x.poloha[2]] as Vec3, celo: [-x.celo[0], x.celo[1], -x.celo[2]] as Vec3,
  }))
  return { ...s, svazy: [...s.svazy.filter((x) => x.strana === 'hrac'), ...jina] }
}
export function bitva(n: NastaveniBitvy, hrac: Velitel, souper: Velitel, o: { sestava?: Partial<Record<Strana, Trida[]>>; dil?: Partial<Record<Strana, number>>; kazdeKolo?: (z: ZaznamKola) => void; rozestavit?: boolean; obtiznost?: NastaveniBitvy['obtiznost']; zrcadlo?: boolean; /** sestava, ve které strana letí */ sestavaLetu?: Partial<Record<Strana, string>>; stab?: boolean; /** pro měření: výzbroj svazu, undefined = podle velitele */ vyzbroj?: (strana: Strana, s: Svaz) => string | undefined } = {}): StavBitvy {
  let s = novaBitva({ ...n, sestava: o.sestava?.hrac ?? n.sestava })
  if (o.sestava?.souper) s = sestavaSoupere(s, n, o.sestava.souper)
  // obě strany se rozestaví a vyzbrojí samy, pokud měření neurčí výzbroj
  if (o.rozestavit !== false) for (const k of ['hrac', 'souper'] as const) {
    const jeho = k === 'hrac' && o.zrcadlo ? volbaRozestaveni(s, 'souper') : null
    // zrcadlo = hráč stojí i letí přesně jako soupeř otočený o 180°; stab = tak, jak mu to postaví tlačítko ve hře
    const v = jeho ? { sestava: jeho.sestava, presuny: jeho.presuny.map((x) => ({ ...x, svaz: 'h' + x.svaz.slice(1), x: -x.x, z: -x.z, celo: x.celo && ([-x.celo[0], x.celo[1], -x.celo[2]] as Vec3) })) }
      : k === 'hrac' && o.stab ? { sestava: '', presuny: stabRozestavi(s, 'hrac') } : volbaRozestaveni(s, k, o.sestavaLetu?.[k])
    s = { ...rozestav(s, v.presuny.map((x) => ({ ...x, ...(o.vyzbroj?.(k, s.svazy.find((y) => y.id === x.svaz)!) && { vyzbroj: o.vyzbroj(k, s.svazy.find((y) => y.id === x.svaz)!)! }) }))), ...(v.sestava && { sestavy: { ...s.sestavy, [k]: v.sestava } }) }
  }
  for (const k of ['hrac', 'souper'] as const) if (o.dil?.[k]) s = zmensi(s, k, o.dil[k]!)
  while (!s.konec) { const p = rozkazy(s, 'souper', souper), z = provedKolo(s, [...(hrac === 'stab' ? poradit(s, [], zamery(s, p)) : rozkazy(s, 'hrac', hrac)), ...p]); o.kazdeKolo?.(z); s = z.po }
  return s
}
export interface Souhrn { n: number; vyhry: number; remizy: number; kol: number[]; duvody: Record<string, number> }
export function serie(n: number, vel: NastaveniBitvy['velikost'], hrac: Velitel, souper: Velitel, o: Parameters<typeof bitva>[3] = {}, od = 1): Souhrn {
  const v: Souhrn = { n, vyhry: 0, remizy: 0, kol: [], duvody: {} }
  for (let i = 0; i < n; i++) {
    const s = bitva({ velikost: vel, obtiznost: o.obtiznost ?? 'stredni', seed: od + i }, hrac, souper, o), k = s.konec!
    if (k.vitez === 'hrac') v.vyhry++; else if (k.vitez === 'nikdo') v.remizy++
    v.kol.push(s.kolo); v.duvody[k.duvod] = (v.duvody[k.duvod] ?? 0) + 1
  }
  return v
}
export const pct = (a: number, b: number) => `${Math.round((100 * a) / Math.max(1, b))} %`
export function kolik(v: { kol: number[] }) { const k = v.kol.slice().sort((a, b) => a - b), q = (p: number) => k[Math.floor(p * (k.length - 1))]; return `${q(0.1)}–${q(0.5)}–${q(0.9)}` }
export const radek = (v: Souhrn) => `výhry ${pct(v.vyhry, v.n)} remízy ${pct(v.remizy, v.n)} kola ${kolik(v)} ${JSON.stringify(v.duvody)}`
