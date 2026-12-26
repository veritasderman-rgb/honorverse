/** Kam to povede: tatáž pravidla letu jako v hodině, jen cizí uskupení letí rovně, jak je naposled vidíme. */
import type { Vec3 } from '../jadro/typy'
import { DT, HONIC_PRELETEL, HONIC_SLEPY, HONIC_UHNUL, KROKU, PALIVO, RYCHLOST, STRET } from './cisla'
import { chciRychlost, jeUTelesa, krok, zrychleni, type Okoli, type Pohyb } from './pohyb'
import { dalkaStretu, druhPodle } from './stret'
import { dalkaVideni, odhadPolohy, pocetLodi, vZakrytu } from './svetlo'
import type { PredpovedPlavby, RozkazPlavby, StavSystemu } from './typy'
import { delka, minus, nejbliz, plus, vzdal } from './vektor'
import { HLAVNI_SILY, type StavPlavby } from './vnitrek'

export const PREDPOVED_HODIN = 3
const NEJDAL = 40
/** Předpověď s údaji navíc; všechno počítá jen z toho, co hráč ví. */
export interface Predpoved extends PredpovedPlavby {
  /** přílet vyjde až po lhůtě; bez příletu false */ poLhute: boolean
  /** za kolik hodin nás s tímhle rozkazem dostihne pronásledovatel nebo hlavní síly (i ty, které teprve přiletí). null = nedostihnou, ztratí nás z očí, nebo dřív proletíme Majákem */ dostihnou: number | null
  /** palivo za 1, 2 a 3 hodiny, i s tím, co naberou sběrače */ palivoZa: number[]
  /** kolik z toho naberou sběrače za tři hodiny letu bez motorů */ sberace: number
  /** po průletu: kde budeme dvě hodiny po něm, když nesáhneme na motory */ vynese: Vec3 | null
  /** jen s navazujícím rozkazem: v kolik hodin nás pronásledovatel pustí a kolik paliva do té doby stojí úkryt */ ztrati: { hodin: number; palivo: number } | null
}

/** draha = 3 hodiny po 1/24 (73 bodů, první je teď). palivo = spotřeba motorů do příletu, bez cíle za 3 hodiny. dosah = za hodinu.
 * pak = kam se poletí, až nás pronásledovatel ztratí; přílet, spotřeba i lhůta jsou potom za celou cestu dohromady. */
export function predpoved(s: StavSystemu, id: string, r: RozkazPlavby | null, pak?: RozkazPlavby): Predpoved {
  const u = s.uskupeni.find((x) => x.id === id)
  if (!u) return { draha: [], dosah: { stred: [0, 0, 0], polomer: 0 }, palivo: 0, prilet: null, setkani: null, poLhute: false, dostihnou: null, palivoZa: [], sberace: 0, vynese: null, ztrati: null }
  const p: Pohyb = { poloha: u.poloha, rychlost: u.rychlost, palivo: u.palivo, rozhazene: u.rozhazene, svazy: u.svazy }
  const cizi = s.kontakty[u.strana].map((k) => ({ id: k.id, poloha: odhadPolohy(k), rychlost: k.rychlost, nejistota: k.nejistota }))
  let t = 0
  const ted = (c: (typeof cizi)[number]) => ({ poloha: plus(c.poloha, c.rychlost, t), rychlost: c.rychlost })
  const kam = (x: RozkazPlavby | null) => (x && 'teleso' in x ? s.telesa.find((y) => y.id === x.teleso) : undefined), sCilem = (x: RozkazPlavby | null) => !!x && (x.typ === 'let' || x.typ === 'majak' || x.typ === 'doplnit' || x.typ === 'stret')
  let teleso = kam(r), maCil = sCilem(r), ztrati: Predpoved['ztrati'] = null
  const chcePrulet = r?.typ === 'stret' && !!r.prulet, draha: Vec3[] = [u.poloha], palivoZa: number[] = []
  let prilet: number | null = null, spotreba = 0, sberace = 0, setkani: PredpovedPlavby['setkani'] = null, horelo = false, vynese: Vec3 | null = null
  // hlavní síly: kde je tušíme, nebo Maják za námi v hodinu, kdy vyprší lhůta
  const v = (s as StavPlavby).vnitrek, honic = cizi.find((c) => c.id === HLAVNI_SILY) ? undefined : cizi.find((c) => c.id === v?.honic?.id), hlavni = cizi.find((c) => c.id === HLAVNI_SILY) ?? honic, brana = s.telesa.find((x) => x.id === v?.vstup)
  const h: Pohyb | null = u.strana !== 'hrac' || (!hlavni && !brana) ? null : { poloha: hlavni?.poloha ?? brana!.poloha, rychlost: hlavni?.rychlost ?? [0, 0, 0], palivo: 1000, rozhazene: 0, svazy: [{ ...u.svazy[0], trida: honic ? 'krizniky' : 'bitevni', lodi: 1, vylepseni: [] }] }
  const o: Okoli = { telesa: s.telesa, cil: (x) => { const c = cizi.find((y) => y.id === x); return c ? (c === honic && h ? h : ted(c)) : null }, hrozby: () => cizi.map((c) => (c === honic && h ? h : ted(c))) }
  const vyrazi = hlavni ? 0 : Math.max(0, s.lhuta - s.hodina), ah = h ? zrychleni(h) : 0
  let dostihnou: number | null = null, pryc = false
  // honí jen to, co vidí: za planetou nebo potichu mu zmizíme a letí, kam jsme letěli naposled
  const vidina = { poloha: p.poloha, rychlost: p.rychlost }, lodi = pocetLodi(u)
  /** kdo oslepl nebo nás přeletěl, otočí to na začátku hodiny, a my to uvidíme až na jejím konci */ let dozvime = 0
  let slepy = 0, slepych = 0, blizko = !!v?.honic?.blizko

  for (let i = 1; i <= NEJDAL * KROKU; i++) {
    const konci = ((maCil || (!!pak && dostihnou === null)) && prilet === null && !(p.palivo <= 0 && i > 12 * KROKU)) || i <= PREDPOVED_HODIN * KROKU
    if (!konci && (!h || dostihnou !== null || pryc)) break
    if (i === KROKU + 1 && p.rozhazene > 0) p.rozhazene = 0
    // po střetu rozkaz zaniká a letí se setrvačností
    const a = zrychleni(p), pred = p.poloha, predT = t, bylo = p.palivo, chci = r?.typ === 'stret' && setkani ? null : chciRychlost(p, r, a, o)
    const tah = krok(p, chci, a)
    if (tah > 0.05) horelo = true
    if (prilet === null && (maCil || !!pak || i <= PREDPOVED_HODIN * KROKU)) spotreba += bylo - p.palivo
    if (!setkani && t < 14) for (const c of cizi) {
      if (r?.typ === 'stret' ? c.id !== r.cil : t > 6) continue
      // kdo nás honí, nám letí vstříc: potkáme ho tam, kam doletí za námi, ne kam by doletěl rovně
      const on = c === honic && h && r?.typ === 'stret' ? h : null, c0 = on ? on.poloha : plus(c.poloha, c.rychlost, predT), v = minus(p.rychlost, on ? on.rychlost : c.rychlost), n = nejbliz(minus(pred, c0), v, DT), rychlost = delka(v), dalka = dalkaStretu(rychlost)
      if (n.d > (r?.typ === 'stret' ? dalka : dalka + Math.min(0.5, c.nejistota))) continue
      setkani = { hodin: +(predT + n.t).toFixed(2), poloha: plus(pred, p.rychlost, n.t), rychlost, druh: druhPodle(rychlost, chcePrulet) }
      if (setkani.druh === 'prulet' && r?.typ === 'stret') vynese = plus(p.poloha, p.rychlost, 2)
      break
    }
    t = i * DT
    if (i <= PREDPOVED_HODIN * KROKU) draha.push(p.poloha)
    if (maCil && prilet === null) {
      const tam = r!.typ === 'stret' ? !!setkani : r!.typ === 'let' ? vzdal(p.poloha, r!.kam) < 0.2 && delka(p.rychlost) < 0.4
        : !!teleso && (r!.typ === 'majak' ? vzdal(p.poloha, teleso.poloha) < teleso.polomer + 0.4 && delka(p.rychlost) <= RYCHLOST.majak * 1.05 : jeUTelesa(p, teleso))
      if (tam) { prilet = r!.typ === 'stret' ? setkani!.hodin : +t.toFixed(2); if (r!.typ === 'majak') pryc = true }
    }
    if (h && !pryc && dostihnou === null && t > vyrazi) {
      if (vzdal(h.poloha, p.poloha) < dalkaVideni(r?.typ === 'tise' ? -1 : tah, lodi, v?.dohled ?? 1) && !vZakrytu(h.poloha, p.poloha, s.telesa)) { if (honic && vzdal(plus(vidina.poloha, vidina.rychlost, DT), p.poloha) > HONIC_UHNUL) pryc = true; vidina.poloha = p.poloha; vidina.rychlost = p.rychlost; slepy = 0 } else { vidina.poloha = plus(vidina.poloha, vidina.rychlost, DT); slepy += DT }
      if (honic && i % KROKU === 0) { slepych = slepy > 0.25 ? slepych + 1 : 0; if (slepych >= HONIC_SLEPY) { pryc = true; dozvime = i + KROKU } }
      krok(h, chciRychlost(h, { typ: 'stret', cil: '' }, ah, { telesa: s.telesa, cil: () => vidina, hrozby: () => [], ostre: !!honic }), ah)
      const dalka = vzdal(h.poloha, p.poloha)
      // pronásledovatel, který nás nevidí nebo kolem nás prosvištěl, nás nechytí
      if (!pryc && dalka < STRET.dalka && (!honic || slepy === 0)) dostihnou = +t.toFixed(1)
      else if (honic && !pryc && i % KROKU === 0) { const vidi = slepy <= 0.25; if (blizko && (!vidi || dalka > HONIC_PRELETEL.pryc)) { pryc = true; dozvime = i + KROKU } else if (vidi && dalka < HONIC_PRELETEL.blizko) blizko = true }
    } else if (h && honic) h.poloha = plus(h.poloha, h.rychlost, DT)
    // nový rozkaz jde vydat až na začátku hodiny
    if (pak && pryc && !ztrati && i >= dozvime && i % KROKU === 0) { ztrati = { hodin: i / KROKU, palivo: +spotreba.toFixed(1) }; r = pak; teleso = kam(r); maCil = sCilem(r) }
    if (i % KROKU === 0) {
      if (!horelo && p.palivo < PALIVO.sberaceDo) { const n = Math.min(PALIVO.sberaceDo - p.palivo, PALIVO.sberace); p.palivo += n; if (i <= PREDPOVED_HODIN * KROKU) sberace += n }
      if (i <= PREDPOVED_HODIN * KROKU) palivoZa.push(+p.palivo.toFixed(1))
      horelo = false
    }
  }
  const a = zrychleni(u)
  return {
    draha, dosah: { stred: plus(u.poloha, u.rychlost), polomer: 0.5 * Math.min(a, u.palivo / PALIVO.zaRychlost) }, palivo: +spotreba.toFixed(1), prilet, setkani,
    poLhute: prilet !== null && s.hodina + prilet > s.lhuta, dostihnou, palivoZa, sberace: +sberace.toFixed(1), vynese, ztrati,
  }
}
