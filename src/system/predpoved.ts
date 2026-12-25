/** Kam to povede: tatáž pravidla letu jako v hodině, jen cizí uskupení letí rovně, jak je naposled vidíme. */
import type { Vec3 } from '../jadro/typy'
import { DT, KROKU, PALIVO, RYCHLOST, STRET } from './cisla'
import { chciRychlost, jeUTelesa, krok, zrychleni, type Okoli, type Pohyb } from './pohyb'
import { odhadPolohy } from './svetlo'
import type { PredpovedPlavby, RozkazPlavby, StavSystemu } from './typy'
import { delka, minus, nejbliz, plus, vzdal } from './vektor'

export const PREDPOVED_HODIN = 3
const NEJDAL = 40

/** draha = 3 hodiny po 1/24 (73 bodů, první je teď). palivo = spotřeba do příletu, bez cíle za 3 hodiny. dosah = za hodinu. */
export function predpoved(s: StavSystemu, id: string, r: RozkazPlavby | null): PredpovedPlavby {
  const u = s.uskupeni.find((x) => x.id === id)
  if (!u) return { draha: [], dosah: { stred: [0, 0, 0], polomer: 0 }, palivo: 0, prilet: null, setkani: null }
  const p: Pohyb = { poloha: u.poloha, rychlost: u.rychlost, palivo: u.palivo, rozhazene: u.rozhazene, svazy: u.svazy }
  const cizi = s.kontakty[u.strana].map((k) => ({ id: k.id, poloha: odhadPolohy(k), rychlost: k.rychlost, nejistota: k.nejistota }))
  let t = 0
  const ted = (c: (typeof cizi)[number]) => ({ poloha: plus(c.poloha, c.rychlost, t), rychlost: c.rychlost })
  const o: Okoli = { telesa: s.telesa, cil: (x) => { const c = cizi.find((y) => y.id === x); return c ? ted(c) : null }, hrozby: () => cizi.map(ted) }
  const teleso = r && 'teleso' in r ? s.telesa.find((x) => x.id === r.teleso) : undefined, maCil = !!r && (r.typ === 'let' || r.typ === 'majak' || r.typ === 'doplnit' || r.typ === 'stret')
  const draha: Vec3[] = [u.poloha]
  let prilet: number | null = null, palivo = u.palivo, setkani: PredpovedPlavby['setkani'] = null
  for (let i = 1; i <= NEJDAL * KROKU && (i <= PREDPOVED_HODIN * KROKU || (maCil && prilet === null && !(p.palivo <= 0 && i > 12 * KROKU))); i++) {
    if (i === KROKU + 1 && p.rozhazene > 0) p.rozhazene = 0
    const a = zrychleni(p), pred = p.poloha, predT = t
    krok(p, chciRychlost(p, r, a, o), a)
    if (!setkani && t < 14) for (const c of cizi) {
      if (r?.typ === 'stret' ? c.id !== r.cil : t > 6) continue
      const c0 = plus(c.poloha, c.rychlost, predT), v = minus(p.rychlost, c.rychlost), n = nejbliz(minus(pred, c0), v, DT)
      if (n.d > (r?.typ === 'stret' ? STRET.dalka : STRET.dalka + Math.min(0.5, c.nejistota))) continue
      const rychlost = delka(v)
      setkani = { hodin: +(predT + n.t).toFixed(2), poloha: plus(pred, p.rychlost, n.t), rychlost, druh: rychlost >= STRET.prulet ? 'prulet' : 'souboj' }
      break
    }
    t = i * DT
    if (i <= PREDPOVED_HODIN * KROKU) { draha.push(p.poloha); if (prilet === null) palivo = p.palivo }
    if (maCil && prilet === null) {
      palivo = p.palivo
      const tam = r!.typ === 'stret' ? !!setkani : r!.typ === 'let' ? vzdal(p.poloha, r!.kam) < 0.2 && delka(p.rychlost) < 0.4
        : !!teleso && (r!.typ === 'majak' ? vzdal(p.poloha, teleso.poloha) < teleso.polomer + 0.4 && delka(p.rychlost) <= RYCHLOST.majak * 1.05 : jeUTelesa(p, teleso))
      if (tam) prilet = r!.typ === 'stret' ? setkani!.hodin : +t.toFixed(2)
    }
  }
  const a = zrychleni(u)
  return { draha, dosah: { stred: plus(u.poloha, u.rychlost), polomer: 0.5 * Math.min(a, u.palivo / PALIVO.zaRychlost) }, palivo: +(u.palivo - palivo).toFixed(1), prilet, setkani }
}
