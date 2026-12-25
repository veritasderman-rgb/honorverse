/** Zpoždění světla: každá strana vidí cizí uskupení tam, kde bylo, když od něj světlo odešlo. */
import type { Strana, Vec3 } from '../jadro/typy'
import { DOHLED, DT, KROKU, NEJISTOTA_MAX, ODHAD_ZRYCHLENI, SVETLO } from './cisla'
import type { Kontakt, StavSystemu, Teleso, Uskupeni } from './typy'
import { odUsecky, plus, vzdal } from './vektor'
import { type StavPlavby, type Stopa } from './vnitrek'

const N = 7, KROKU_PAMETI = 40
export const pocetLodi = (u: Pick<Uskupeni, 'svazy'>) => u.svazy.reduce((a, s) => a + s.lodi, 0)
const cas = (t: number) => Math.round(t * KROKU)

/** Zapíše, kde uskupení je. t v hodinách od začátku plavby. */
export function zapisStopu(stopy: Record<string, Stopa>, id: string, t: number, p: Vec3, v: Vec3, tah: number) {
  const k = cas(t), r = (x: number) => Math.round(x * 1e4) / 1e4
  let s = stopy[id]
  if (!s) s = stopy[id] = { od: k, data: [] }
  const i = (k - s.od) * N
  if (i > s.data.length) { s.od = k; s.data = [] }
  const na = Math.min(i, s.data.length)
  s.data.length = na
  s.data.push(r(p[0]), r(p[1]), r(p[2]), r(v[0]), r(v[1]), r(v[2]), Math.round(tah * 100) / 100)
  const navic = s.data.length / N - KROKU_PAMETI - 24
  if (navic > 0) { s.data.splice(0, (navic + 24) * N); s.od += navic + 24 }
}
interface Obraz { t: number; p: Vec3; v: Vec3; tah: number }
/** Stav uskupení v čase t (mezi vzorky plynule); před začátkem záznamu letělo rovně. */
export function kdeBylo(s: Stopa, t: number): Obraz {
  const n = s.data.length / N, x = t * KROKU - s.od, d = s.data
  const cti = (i: number, o: number): Vec3 => [d[i * N + o], d[i * N + o + 1], d[i * N + o + 2]]
  if (x <= 0) { const v = cti(0, 3); return { t, p: plus(cti(0, 0), v, x * DT), v, tah: d[6] } }
  if (x >= n - 1) { const v = cti(n - 1, 3); return { t, p: plus(cti(n - 1, 0), v, (x - n + 1) * DT), v, tah: d[(n - 1) * N + 6] } }
  const i = Math.floor(x), k = x - i, a = cti(i, 0), b = cti(i + 1, 0)
  // tah i rychlost patří k úseku, který končí vzorkem i + 1
  return { t, p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], v: cti(i + 1, 3), tah: d[(i + 1) * N + 6] }
}
/** Obraz cizího uskupení, který do místa `oko` dorazí právě teď. */
export function svetloZ(s: Stopa, oko: Vec3, t: number): Obraz & { dalka: number } {
  let o = kdeBylo(s, t), te = t
  for (let i = 0; i < 4; i++) { te = t - vzdal(o.p, oko) / SVETLO; o = kdeBylo(s, te) }
  return { ...o, t: te, dalka: vzdal(o.p, oko) }
}

/** Na jakou dálku je uskupení vidět při daném tahu motorů. Velká flotila svítí víc. */
export function dalkaVideni(tah: number, lodi: number, dohled: number): number {
  const velikost = Math.max(0.75, Math.min(1.25, (Math.max(1, lodi) / 90) ** 0.2))
  return (tah < 0 ? DOHLED.tise : DOHLED.klid + (DOHLED.zablesk - DOHLED.klid) * Math.sqrt(tah)) * velikost * dohled
}
const stini = (t: Teleso) => t.druh === 'slunce' || t.druh === 'planeta' || t.druh === 'mesic'
/** Těsně kolem okraje planety a slunce není proti záři nic vidět, takže kryjí o kus víc, než jak jsou velké. */
const stin = (t: Teleso) => t.polomer * (t.druh === 'mesic' ? 1 : DOHLED.okraj)
export function vZakrytu(oko: Vec3, cil: Vec3, telesa: Teleso[]): Teleso | null {
  for (const t of telesa) if (stini(t)) {
    const { d, k } = odUsecky(t.poloha, oko, cil)
    if (d < stin(t) && k > 0 && k < 1 && vzdal(oko, t.poloha) > stin(t)) return t
  }
  return null
}
const vPasu = (p: Vec3, telesa: Teleso[]) => telesa.some((t) => t.druh === 'pas' && vzdal(t.poloha, p) < t.polomer)
/** Odkud se strana dívá: vlastní uskupení a tělesa, která drží. */
export const oci = (s: Pick<StavSystemu, 'uskupeni' | 'telesa'>, strana: Strana): Vec3[] => [...s.uskupeni.filter((u) => u.strana === strana).map((u) => u.poloha), ...s.telesa.filter((t) => t.drzi === strana).map((t) => t.poloha)]

const haz = (id: string, sul: number) => { let h = sul; for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000 }
/** Odhad počtu lodí podle dálky: zdálky nic, zblízka přesně. */
export function odhadLodi(id: string, lodi: number, dalka: number): [number, number] | null {
  if (dalka > 20) return null
  if (dalka < 4) return [lodi, lodi]
  const sirka = dalka < 10 ? 0.2 : 0.45, posun = (haz(id, 7) - 0.5) * sirka
  return [Math.max(1, Math.round(lodi * (1 - sirka + posun))), Math.max(1, Math.round(lodi * (1 + sirka + posun)))]
}
export const nejistota = (stari: number) => Math.min(NEJISTOTA_MAX, 0.05 + 0.5 * ODHAD_ZRYCHLENI * stari * stari)

export interface ZmenaKontaktu { id: string; co: 'novy' | 'znovu' | 'ztracen' }
/** Přečte světlo, které straně právě dorazilo. Mění kontakty ve stavu. */
export function prectiSvetlo(s: StavPlavby, strana: Strana, t: number, prvni = false): ZmenaKontaktu[] {
  const zmeny: ZmenaKontaktu[] = [], oka = oci(s, strana), kontakty = s.kontakty[strana], v = s.vnitrek
  const zivi = new Set<string>()
  for (const u of s.uskupeni) {
    if (u.strana === strana) continue
    zivi.add(u.id)
    const stopa = v.stopy[u.id], n = pocetLodi(u)
    let nej: (Obraz & { dalka: number }) | null = null
    // dál než na záblesk plných motorů (a hodinu letu k tomu) nemá smysl světlo počítat
    const nejdal = dalkaVideni(1, n, v.dohled) + 7
    if (stopa) for (const oko of oka) {
      if (vzdal(oko, u.poloha) > nejdal) continue
      const o = svetloZ(stopa, oko, t)
      if (nej && o.t <= nej.t) continue
      if (o.dalka > dalkaVideni(o.tah, n, v.dohled) * (vPasu(o.p, s.telesa) ? DOHLED.pas : 1)) continue
      if (vZakrytu(oko, o.p, s.telesa)) continue
      nej = o
    }
    const klic = `${strana}:${u.id}`
    let k = kontakty.find((x) => x.id === u.id)
    if (nej && (!k || nej.t >= t - k.stari - 1e-6)) {
      const poslani = v.mysl.poslani[u.id], vypada = poslani?.ukol === 'navnada' && nej.dalka > 5 ? n * 9 : n
      const lodi = odhadLodi(u.id, vypada, nej.dalka)
      if (poslani?.ukol === 'navnada' && nej.dalka <= 5) poslani.odhalena = true
      const stary = k && !k.ztraceny
      if (!k) { k = { id: u.id, videno: nej.p, rychlost: nej.v, stari: 0, lodi: null, nejistota: 0, ztraceny: false }; kontakty.push(k); zmeny.push({ id: u.id, co: 'novy' }) }
      else if (!stary) zmeny.push({ id: u.id, co: 'znovu' })
      if (!stary || v.videnoOd[klic] === undefined) v.videnoOd[klic] = prvni ? t - 1 : t
      k.videno = nej.p; k.rychlost = nej.v; k.stari = Math.max(0, t - nej.t); k.ztraceny = false
      // jednou přesně spočítané lodě se nezapomenou, dokud se nezmění
      if (lodi && (!k.lodi || lodi[1] - lodi[0] <= k.lodi[1] - k.lodi[0] || k.lodi[0] > lodi[1] || k.lodi[1] < lodi[0])) k.lodi = lodi
    } else if (k) {
      k.stari += prvni ? 0 : DT
      const cesta = Math.min(...oka.map((o) => vzdal(o, k!.videno))) / SVETLO
      if (!k.ztraceny && k.stari > cesta + DOHLED.ztrata) { k.ztraceny = true; delete v.videnoOd[klic]; zmeny.push({ id: u.id, co: 'ztracen' }) }
    }
    if (k) k.nejistota = nejistota(k.stari)
  }
  s.kontakty[strana] = kontakty.filter((k) => zivi.has(k.id) && k.stari < DOHLED.zapomenout)
  return zmeny
}
/** Kde kontakt asi je teď, když letí pořád stejně. */
export const odhadPolohy = (k: Kontakt): Vec3 => plus(k.videno, k.rychlost, k.stari)

/** Kdy k jednotlivým známým nepřátelům dorazí světlo z uskupení, které právě teď zatočí, a jestli ho uvidí. Počítá jen z toho, co hráč ví. */
export function kdyMeUvidi(s: StavSystemu, uskupeni: string, tah = 1): { id: string; zaHodin: number; uvidi: boolean }[] {
  const u = s.uskupeni.find((x) => x.id === uskupeni)
  if (!u) return []
  const dohled = (s as StavPlavby).vnitrek?.dohled ?? 1, dalka = dalkaVideni(u.tise ? -1 : tah, pocetLodi(u), dohled) * (vPasu(u.poloha, s.telesa) ? DOHLED.pas : 1)
  return s.kontakty[u.strana].map((k) => {
    const p = odhadPolohy(k), d = vzdal(p, u.poloha)
    return { id: k.id, zaHodin: d / SVETLO, uvidi: d <= dalka && !vZakrytu(p, u.poloha, s.telesa) }
  })
}
