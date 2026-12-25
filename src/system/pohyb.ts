/** Let se setrvačností: co rozkaz chce, co motory dovolí a kolik to stojí. Stejná pravidla pro obě strany i pro předpověď. */
import { TRIDY, UCINKY } from '../jadro/data'
import type { Vec3 } from '../jadro/typy'
import type { SvazTazeni } from '../tazeni/typy'
import { DT, MEZ, MEZ_VYSKY, PALIVO, RYCHLOST, ZRYCHLENI } from './cisla'
import { vZakrytu } from './svetlo'
import type { RozkazPlavby, Teleso, Uskupeni } from './typy'
import { delka, krat, minus, nejbliz, nejvys, odUsecky, plus, skal, smer, vzdal } from './vektor'

export type Pohyb = Pick<Uskupeni, 'poloha' | 'rychlost' | 'palivo' | 'rozhazene' | 'svazy'>
/** Kde cizí uskupení asi je teď, podle posledního světla. */
export interface Domnenka { poloha: Vec3; rychlost: Vec3 }
export interface Okoli {
  telesa: Teleso[]
  /** odhad polohy cíle; null = nic o něm nevíme */ cil(id: string): Domnenka | null
  /** všechny cizí kontakty jako odhady, pro zákryt */ hrozby(): Domnenka[]
  /** stíhá bez brzdění a proletí */ ostre?: boolean
}

const zrychleniSvazu = (s: Pick<SvazTazeni, 'trida' | 'vylepseni'>) =>
  ZRYCHLENI.zaklad * (TRIDY[s.trida].let / ZRYCHLENI.let) ** ZRYCHLENI.mocnina * (s.vylepseni.includes('motory') ? UCINKY.motoryLet : 1)
/** Celé uskupení zrychluje jako jeho nejpomalejší svaz. */
export function zrychleni(u: Pick<Uskupeni, 'svazy' | 'rozhazene'>): number {
  let a = Infinity
  for (const s of u.svazy) if (s.lodi > 0) a = Math.min(a, zrychleniSvazu(s))
  return (Number.isFinite(a) ? a : ZRYCHLENI.zaklad) * (u.rozhazene > 0 ? ZRYCHLENI.rozhazene : 1)
}
/** Který svaz ostatní brzdí. */
export const nejpomalejsi = (u: Pick<Uskupeni, 'svazy'>): SvazTazeni | null => u.svazy.reduce<SvazTazeni | null>((a, s) => (!a || zrychleniSvazu(s) < zrychleniSvazu(a) ? s : a), null)

export const vMapy = (p: Vec3): Vec3 => [Math.max(-MEZ, Math.min(MEZ, p[0])), Math.max(-MEZ_VYSKY, Math.min(MEZ_VYSKY, p[1])), Math.max(-MEZ, Math.min(MEZ, p[2]))]

/** Slunci a planetám se dráha vyhne: místo skrz ně míří na jejich okraj. */
function obleti(z: Vec3, kam: Vec3, telesa: Teleso[]): Vec3 {
  for (const t of telesa) {
    if (t.druh !== 'slunce' && t.druh !== 'planeta') continue
    const okraj = t.polomer + 0.5
    if (vzdal(kam, t.poloha) < okraj || vzdal(z, t.poloha) < okraj) continue
    const { d, k } = odUsecky(t.poloha, z, kam)
    if (k <= 0 || k >= 1 || d >= okraj) continue
    const bod = plus(z, minus(kam, z), k), ven = smer(minus(bod, t.poloha), smer([-(kam[2] - z[2]), 0, kam[0] - z[0]]))
    return plus(t.poloha, ven, okraj * 1.15)
  }
  return kam
}
/** Rychlost, se kterou se ještě stihne zabrzdit na `konec` do vzdálenosti d. */
const brzdna = (d: number, a: number, konec = 0) => Math.sqrt(konec * konec + 2 * 0.8 * a * Math.max(0, d))

function naMisto(u: Pohyb, a: number, kam: Vec3, o: Okoli, tempo: number, konec = 0): Vec3 | null {
  const d = vzdal(u.poloha, kam)
  if (d < 0.06 && delka(u.rychlost) < 0.12 && !konec) return delka(u.rychlost) > 0.01 ? [0, 0, 0] : null
  // rozletět se jen tak, aby zbylo palivo na zabrzdění: 2 × rychlost − co už letí ≤ zásoba
  const strop = Math.max(0.5, (u.palivo / PALIVO.zaRychlost + delka(u.rychlost) + konec) / 2)
  return krat(smer(minus(obleti(u.poloha, kam, o.telesa), u.poloha)), Math.min(tempo, strop, brzdna(d, a, konec), konec ? Infinity : d / DT))
}
/** Místo u tělesa na straně, odkud přilétáme. */
export const uTelesa = (t: Teleso, odkud: Vec3): Vec3 => (t.druh === 'majak' || t.druh === 'vrak' ? t.poloha : t.druh === 'pas' ? (vzdal(odkud, t.poloha) < t.polomer * 0.7 ? odkud : plus(t.poloha, smer(minus(odkud, t.poloha)), t.polomer * 0.6)) : plus(t.poloha, smer(minus(odkud, t.poloha)), t.polomer + 0.25))
export const jeUTelesa = (u: Pick<Uskupeni, 'poloha' | 'rychlost'>, t: Teleso) =>
  vzdal(u.poloha, t.poloha) <= (t.druh === 'pas' ? t.polomer : t.polomer + 0.7) && delka(u.rychlost) <= RYCHLOST.stoji

/**
 * Průlet: nejkratší doba, za kterou se dá cíl trefit jedním zážehem a zbytkem cesty setrvačností, aniž padnou víc než tři čtvrtiny paliva nebo se překročí
 * nejvyšší rychlost. Míří se napřed a boční rychlost se ruší tím samým zážehem, takže se dráha trefí napoprvé.
 */
function doPruletu(u: Pohyb, a: number, c: Domnenka): Vec3 {
  const k = minus(c.poloha, u.poloha), v = minus(u.rychlost, c.rychlost), zasoba = (u.palivo / PALIVO.zaRychlost) * 0.75, tah = a * 0.95
  for (let T = 0.04; T < 40; T *= 1.05) {
    // chybějící cesta D = Δv·T − Δv²/2a: část času se ještě zrychluje
    const chybi = minus(k, krat(v, T)), D = delka(chybi), dis = T * T - (2 * D) / tah
    if (dis < 0) continue
    const chci = plus(u.rychlost, smer(chybi), tah * (T - Math.sqrt(dis)))
    if (tah * (T - Math.sqrt(dis)) <= zasoba && delka(chci) <= RYCHLOST.max) return chci
  }
  // nedá se to stihnout: aspoň srovnat dráhu k němu
  return nejvys(plus(c.rychlost, smer(k), Math.max(2, delka(v))), RYCHLOST.max)
}
/** Jakou rychlost rozkaz v tuhle chvíli chce. null = motory mlčí. */
export function chciRychlost(u: Pohyb, r: RozkazPlavby | null, a: number, o: Okoli): Vec3 | null {
  if (!r || r.typ === 'tise') return null
  const podle = (id: string) => o.telesa.find((t) => t.id === id)
  switch (r.typ) {
    case 'let': return naMisto(u, a, vMapy(r.kam), o, Math.max(0.3, Math.min(RYCHLOST.max, r.rychlost ?? RYCHLOST.let)))
    case 'majak': { const t = podle(r.teleso); return t ? naMisto(u, a, t.poloha, o, Math.max(RYCHLOST.let, Math.min(RYCHLOST.max, (r as { rychlost?: number }).rychlost ?? delka(u.rychlost))), t.drzi === undefined || t.drzi === null || t.drzi === 'hrac' ? RYCHLOST.majak * 0.95 : 0) : null }
    case 'doplnit': { const t = podle(r.teleso); return t ? naMisto(u, a, uTelesa(t, u.poloha), o, RYCHLOST.let) : null }
    // miny se sypou za letu
    case 'miny': return null
    case 'zakryt': {
      const t = podle(r.teleso)
      if (!t) return null
      const h = o.hrozby().sort((p, q) => vzdal(p.poloha, u.poloha) - vzdal(q.poloha, u.poloha))[0]
      if (t.druh === 'pas') return naMisto(u, a, uTelesa(t, u.poloha), o, RYCHLOST.let)
// dokud nás těleso kryje, jen zastavit; za stínem se nehoní, to by stálo víc paliva než celý let
      if (h && vZakrytu(h.poloha, u.poloha, [t]) && vzdal(u.poloha, t.poloha) < t.polomer + 2.5) return delka(u.rychlost) > 0.1 ? [0, 0, 0] : null
      return naMisto(u, a, plus(t.poloha, smer(minus(t.poloha, h ? h.poloha : [0, 0, 0])), t.polomer + 0.3), o, RYCHLOST.let)
    }
    case 'stret': {
      const c = o.cil(r.cil)
      if (!c) return null
      if (r.prulet) return doPruletu(u, a, c)
      const k = minus(c.poloha, u.poloha), d = delka(k)
      // ostrý stíhač brzdit nehodlá, trpělivý srovná rychlost, aby se bojovalo naplno
      const naskok = o.ostre ? RYCHLOST.max : Math.max(1.2, Math.min(RYCHLOST.max, brzdna(d, a * 0.75, 1)))
      return nejvys(plus(c.rychlost, smer(k), naskok), RYCHLOST.max)
    }
    case 'vyhnout': {
      const c = o.cil(r.koho)
      if (!c) return null
      const p = minus(u.poloha, c.poloha), v = minus(u.rychlost, c.rychlost), { t, d } = nejbliz(p, v, 8)
      if (d > 3.5 || (t === 0 && d > 2)) return null
      let stranou = plus(p, v, t)
      if (delka(stranou) < 0.15) stranou = [-v[2], 0.6 * delka(v), v[0]]
      // kolmo k vlastní dráze: směr k cíli cesty se nemění, jen se uhne
      const w = smer(u.rychlost), bok = plus(stranou, w, -skal(stranou, w))
      return nejvys(plus(u.rychlost, smer(delka(bok) > 0.05 ? bok : stranou), a * 0.5), RYCHLOST.max)
    }
  }
}
/** Posune uskupení o jeden krok. Vrací tah motorů 0..1 (podle něj je vidět záblesk). */
export function krok(u: Pohyb, chci: Vec3 | null, a: number): number {
  let tah = 0
  if (chci && u.palivo > 0) {
    let dv = minus(chci, u.rychlost), m = delka(dv)
    if (m > 0.02) {
      const nejvic = Math.min(a * DT, u.palivo / PALIVO.zaRychlost)
      if (m > nejvic) { dv = krat(dv, nejvic / m); m = nejvic }
      u.rychlost = plus(u.rychlost, dv)
      u.palivo = Math.max(0, u.palivo - m * PALIVO.zaRychlost)
      tah = Math.min(1, m / (a * DT))
    }
  }
  u.poloha = plus(u.poloha, u.rychlost, DT)
  return tah
}
