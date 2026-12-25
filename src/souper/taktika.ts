/** Taktické vzory: z role svazu a rozestavení dělají konkrétní rozkazy. Nevědí nic o rozkazech protivníka. */
import { STANICE, TRIDY, UCINNOST, VYSKA_HLADINY } from '../jadro/data'
import { dosahLetu, orizniKam } from '../jadro/geometrie'
import { domnenka } from '../jadro/odhad'
import { vBoji, vychoziRozkaz } from '../jadro/kolo'
import type { Nahoda } from '../jadro/nahoda'
import type { Formace, Hladina, Rozkaz, StavBitvy, Strana, Svaz, Zasah } from '../jadro/typy'
import { cena, druha, vzdal, zivych } from './sila'

export type Povaha = 'utocny' | 'opatrny' | 'obchvatny'
export interface Prehled {
  stav: StavBitvy; strana: Strana; moji: Svaz[]; cizi: Svaz[]
  /** kde nepřítel nejspíš skončí (domněnka, ne znalost) */ kde: Map<string, [number, number, Hladina]>
  povaha: Povaha
}
export function prehled(stav: StavBitvy, strana: Strana, povaha: Povaha, cizi: Rozkaz[]): Prehled {
  const kde: Prehled['kde'] = new Map()
  for (const r of cizi) {
    const s = stav.svazy.find((x) => x.id === r.svaz)!
    kde.set(r.svaz, r.kam ? [r.kam.x * 0.8 + s.poloha[0] * 0.2, r.kam.z * 0.8 + s.poloha[2] * 0.2, r.kam.hladina] : [s.poloha[0], s.poloha[2], s.hladina])
  }
  return { stav, strana, povaha, kde, moji: stav.svazy.filter((s) => s.strana === strana && vBoji(s, stav.kolo)), cizi: stav.svazy.filter((s) => s.strana !== strana && vBoji(s, stav.kolo)) }
}
export const domnenky = (stav: StavBitvy, strana: Strana) => stav.svazy.filter((s) => s.strana === druha(strana) && vBoji(s, stav.kolo)).map((s) => domnenka(stav, s))

const FORMACE_ROLE: Record<Svaz['trida'], Formace> = { bitevni: 'stena', krizniky: 'stena', fregaty: 'koule', torpedovci: 'rozptyl', stihaci: 'kuzel', transporty: 'rozptyl' }
const HL: Hladina[] = [-1, 0, 1]

/** Jak moc se svazu vyplatí daný cíl. */
export function chut(p: Prehled, s: Svaz, c: Svaz): number {
  const d = vzdal(s, c), daleko = Math.max(0, d - TRIDY[s.trida].dosah) / TRIDY[s.trida].let
  const zbyva = zivych(c) / c.lode.length
  return UCINNOST[s.trida][c.trida] * Math.sqrt(cena(c) * c.lode.length) * (1.25 - 0.35 * zbyva) * (1.2 - 0.3 * c.moralka / 100) * (c.vlajkova ? 1.35 : 1) / (1 + daleko * 1.1)
}
export const cile = (p: Prehled, s: Svaz) => p.cizi.map((c) => ({ c, v: chut(p, s, c) })).sort((a, b) => b.v - a.v).map((x) => x.c)

const rozkaz = (s: Svaz, z: Partial<Rozkaz>): Rozkaz => ({ svaz: s.id, kam: null, formace: FORMACE_ROLE[s.trida], postoj: 'drzet', cil: null, kryje: null, zasah: null, ...z })
const slozit = (p: Prehled, s: Svaz, r: Rozkaz) => { if (r.kam) r.kam = orizniKam(s, r.kam, r.formace, r.zasah); return r }

/** Postaví se na vzdálenost `odstup` od cíle; uhel 0 = ze své strany, ±90° = z boku, 180° = za ním. */
export function najezd(p: Prehled, s: Svaz, c: Svaz, uhel: number, odstup: number, hladina: Hladina, z: Partial<Rozkaz> = {}): Rozkaz {
  const [cx, cz] = p.kde.get(c.id) ?? [c.poloha[0], c.poloha[2]]
  let ux = s.poloha[0] - cx, uz = s.poloha[2] - cz
  const l = Math.hypot(ux, uz) || 1
  ux /= l; uz /= l
  const co = Math.cos(uhel), si = Math.sin(uhel)
  const v = Math.max(20, Math.sqrt(Math.max(0, odstup * odstup - ((hladina - (p.kde.get(c.id)?.[2] ?? c.hladina)) * VYSKA_HLADINY) ** 2)))
  return slozit(p, s, rozkaz(s, { kam: { x: cx + (ux * co - uz * si) * v, z: cz + (ux * si + uz * co) * v, hladina }, postoj: 'utok', cil: c.id, ...z }))
}
export function keStanici(p: Prehled, s: Svaz, z: Partial<Rozkaz> = {}): Rozkaz {
  const q = p.stav.stanice.poloha, l = Math.hypot(s.poloha[0] - q[0], s.poloha[2] - q[2]) || 1, k = STANICE.polomer * 0.8
  const uvnitr = l < STANICE.polomer && s.hladina === 0
  return slozit(p, s, rozkaz(s, { kam: uvnitr ? null : { x: q[0] + (s.poloha[0] - q[0]) / l * k, z: q[2] + (s.poloha[2] - q[2]) / l * k, hladina: 0 }, postoj: 'drzet', ...z }))
}
export function ustup(p: Prehled, s: Svaz): Rozkaz {
  let ux = 0, uz = p.strana === 'hrac' ? 0.4 : -0.4
  for (const c of p.cizi) { const d = vzdal(s, c) || 1, v = 1 / (d * d) * 4e4; ux += (s.poloha[0] - c.poloha[0]) / d * v; uz += (s.poloha[2] - c.poloha[2]) / d * v }
  const l = Math.hypot(ux, uz) || 1, R = dosahLetu(s, 'rozptyl', null, s.hladina)
  return slozit(p, s, rozkaz(s, { formace: 'rozptyl', kam: { x: s.poloha[0] + ux / l * R, z: s.poloha[2] + uz / l * R, hladina: s.hladina }, postoj: 'ustup' }))
}

/** Styl celého kola. sevrene = počkat na sebe před dostřelem a udeřit naráz, utok = každý hned, cekat = nechat nepřítele přijít. */
export interface Styl { tempo: 'sevrene' | 'utok' | 'cekat'; kridel: 0 | 1 | 2 | 3; odstup: number }
export const STYLY: Record<Povaha, Styl> = {
  utocny: { tempo: 'utok', kridel: 1, odstup: 0.5 },
  opatrny: { tempo: 'cekat', kridel: 1, odstup: 0.8 },
  obchvatny: { tempo: 'sevrene', kridel: 2, odstup: 0.62 },
}
/** Hladina, ze které se do cíle střílí shora nebo zdola; přednost má ta, kde už svaz je. */
function vedlejsi(s: Svaz, hc: Hladina): Hladina {
  if (s.hladina !== hc) return s.hladina
  return hc === 0 ? (s.poloha[0] > 0 ? 1 : -1) : 0
}

/** Základní plán podle rolí a stylu. */
export function doktrina(p: Prehled, styl: Styl = STYLY[p.povaha]): Rozkaz[] {
  const { moji, cizi, stav } = p
  if (!cizi.length) return moji.map((s) => (s.vlajkova ? vychoziRozkaz(stav, s.id) : keStanici(p, s)))
  const plan = new Map<string, Rozkaz>()
  const kZasahu = new Set<string>()           // svazy, které v tomto kole doletí na dostřel
  const vlajka = moji.find((s) => s.vlajkova)
  const linie = moji.filter((s) => s.trida === 'krizniky' || s.trida === 'bitevni')
  const spolecny = cizi.map((c) => ({ c, v: linie.reduce((a, s) => a + chut(p, s, c), 0) + moji.filter((s) => s.trida === 'torpedovci').reduce((a, s) => a + chut(p, s, c) * 0.5, 0) })).sort((a, b) => b.v - a.v)[0].c
  const vyska = (s: Svaz) => Math.abs(s.hladina - spolecny.hladina)
  const krizniky = linie.filter((s) => s.trida === 'krizniky' && !s.vlajkova)
  const kridla = new Set(krizniky.slice().sort((a, b) => vyska(b) - vyska(a) || Math.abs(b.poloha[0]) - Math.abs(a.poloha[0])).slice(0, Math.min(styl.kridel, krizniky.length)).map((s) => s.id))
  const znak = p.strana === 'hrac' ? 1 : -1
  const jista = stav.stanice.drzi === p.strana && stav.stanice.obsazeni * znak > 70 && !cizi.some((c) => Math.hypot(c.poloha[0], c.poloha[2]) < 420)
  const naStanici = jista ? undefined : moji.filter((s) => !s.vlajkova && !kridla.has(s.id) && s.moralka > 40 && (s.trida === 'krizniky' || s.trida === 'fregaty')).sort((a, b) => Math.hypot(a.poloha[0], a.poloha[2]) - Math.hypot(b.poloha[0], b.poloha[2]))[0]
  const cizTorp = cizi.some((c) => c.trida === 'torpedovci')
  let krytych = 0
  const uder = (s: Svaz, c: Svaz, uhel: number, odstup: number, h: Hladina, z: Partial<Rozkaz> = {}) => {
    const r = najezd(p, s, c, uhel, odstup, h, z)
    const [cx, cz, ch] = p.kde.get(c.id)!
    const konec = Math.hypot(r.kam!.x - cx, r.kam!.z - cz, (r.kam!.hladina - ch) * VYSKA_HLADINY)
    if (konec <= TRIDY[s.trida].dosah * 0.95) kZasahu.add(s.id)
    // na pochodu rychlejší formace, stěna se staví až na dostřel
    else if (r.formace === 'stena') { const k = najezd(p, s, c, uhel, odstup, h, { ...z, formace: 'kuzel', postoj: 'drzet' }); plan.set(s.id, k); return }
    plan.set(s.id, r)
  }
  for (const s of moji) {
    const d = TRIDY[s.trida], cl = cile(p, s)
    if (s.moralka < 20 && !(s.vlajkova && moji.length < 3)) { plan.set(s.id, ustup(p, s)); continue }
    if (s.id === naStanici?.id) { plan.set(s.id, keStanici(p, s, { formace: s.trida === 'fregaty' ? 'koule' : 'rozptyl' })); kZasahu.add(s.id); continue }
    if (s.trida === 'bitevni') { uder(s, spolecny, 0, d.dosah * styl.odstup, s.hladina); continue }
    if (s.trida === 'krizniky') {
      if (kridla.has(s.id)) {
        const c = chut(p, s, spolecny) > chut(p, s, cl[0]) * 0.5 ? spolecny : cl[0]
        uder(s, c, (s.poloha[0] - c.poloha[0]) * znak > 0 ? -0.5 : 0.5, 290, vedlejsi(s, p.kde.get(c.id)![2]), { formace: 'rozptyl' })
      } else uder(s, s.vlajkova ? cl[0] : spolecny, 0, d.dosah * (s.vlajkova ? 0.9 : styl.odstup), s.hladina, { postoj: s.vlajkova ? 'drzet' : 'utok' })
      continue
    }
    if (s.trida === 'fregaty') {
      const kryt = krytych === 0 ? vlajka : linie.filter((x) => !x.vlajkova).sort((a, b) => vzdal(a, s) - vzdal(b, s))[0]
      const roj = cizi.filter((c) => c.trida === 'stihaci').sort((a, b) => vzdal(a, s) - vzdal(b, s))[0]
      if (kryt && cizTorp && (!roj || vzdal(roj, s) > 420)) { krytych++; plan.set(s.id, rozkaz(s, { postoj: 'kryt', kryje: kryt.id })); kZasahu.add(s.id) }
      else uder(s, roj ?? cl[0], 0, d.dosah * 0.5, (roj ?? cl[0]).hladina, { formace: 'rozptyl' })
      continue
    }
    if (s.trida === 'torpedovci') { uder(s, cl[0], 0, d.dosah * 0.8, vedlejsi(s, p.kde.get(cl[0].id)![2])); continue }
    const korist = cizi.filter((c) => c.trida === 'torpedovci').sort((a, b) => vzdal(a, s) - vzdal(b, s))[0] ?? cl[0]
    uder(s, korist, 0, 60, korist.hladina, { formace: 'kuzel' })
  }
  // sevřený postup: dokud nedoletí na dostřel většina síly, nikdo se necpe pod palbu sám
  if (styl.tempo !== 'utok') {
    const bojovni = moji.filter((s) => s.moralka >= 20 && !s.vlajkova && s.id !== naStanici?.id && plan.get(s.id)!.postoj !== 'kryt')
    const sila = (a: Svaz[]) => a.reduce((x, s) => x + zivych(s) * cena(s), 0)
    const uz = sila(bojovni.filter((s) => kZasahu.has(s.id))), vse = sila(bojovni)
    const tlaci = cizi.some((c) => bojovni.some((s) => vzdal(s, c) < TRIDY[c.trida].dosah * 0.8))
    if (!tlaci && (styl.tempo === 'cekat' || uz < vse * 0.6)) for (const s of bojovni) {
      const r = plan.get(s.id)!
      if (r.kam) plan.set(s.id, { ...r, kam: predDostrel(p, s, r.kam, styl.tempo === 'cekat' ? 620 : 470), postoj: 'drzet', zasah: null })
    }
  }
  return moji.map((s) => plan.get(s.id)!)
}
/** Zkrátí let tak, aby svaz zůstal aspoň `mez` od nejbližšího nepřítele. */
function predDostrel(p: Prehled, s: Svaz, kam: NonNullable<Rozkaz['kam']>, mez: number): Rozkaz['kam'] {
  for (let k = 1; k > 0.05; k -= 0.15) {
    const x = s.poloha[0] + (kam.x - s.poloha[0]) * k, z = s.poloha[2] + (kam.z - s.poloha[2]) * k, y = kam.hladina * VYSKA_HLADINY
    if (p.cizi.every((c) => c.trida === 'stihaci' || Math.hypot(c.poloha[0] - x, c.poloha[1] - y, c.poloha[2] - z) > mez)) return { x, z, hladina: kam.hladina }
  }
  return kam.hladina !== s.hladina ? { x: s.poloha[0], z: s.poloha[2], hladina: kam.hladina } : null
}

/** Jiné, taktikou podložené možnosti pro jeden svaz; plánovač z nich losuje a zkouší je. */
export function moznost(p: Prehled, s: Svaz, ted: Rozkaz, r: Nahoda): Rozkaz {
  const cl = cile(p, s)
  if (!cl.length) return ted
  const c = cl[Math.min(cl.length - 1, Math.floor(r() * r() * Math.min(5, cl.length)))], d = TRIDY[s.trida]
  const vyber = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const los = r()
  if (los < 0.36) {
    const h = vyber(HL), blizko = s.trida === 'stihaci' ? 0.4 : 0.35
    const formace: Formace = s.trida === 'stihaci' ? vyber(['kuzel', 'kuzel', 'rozptyl']) : s.trida === 'torpedovci' ? vyber(['rozptyl', 'stena']) : vyber(['stena', 'stena', 'kuzel', 'rozptyl', 'koule'])
    return najezd(p, s, c, vyber([0, 0, 0.6, -0.6, 1.3, -1.3, 2.4]), d.dosah * (blizko + r() * 0.6), h, { formace, postoj: r() < 0.65 ? 'utok' : 'drzet' })
  }
  if (los < 0.46) return { ...ted, cil: r() < 0.3 ? null : c.id }
  if (los < 0.58) return slozit(p, s, { ...ted, formace: vyber(['stena', 'kuzel', 'koule', 'rozptyl']) })
  if (los < 0.68) return { ...ted, postoj: ted.postoj === 'utok' ? 'drzet' : 'utok', kryje: null }
  if (los < 0.75) return ustup(p, s)
  if (los < 0.82) return keStanici(p, s, { formace: vyber(['stena', 'koule', 'rozptyl']), postoj: vyber(['utok', 'drzet']) })
  if (los < 0.92) {
    const k = p.moji.filter((x) => x !== s && x.trida !== 'stihaci')
    if (k.length && (s.trida === 'fregaty' || r() < 0.25)) return rozkaz(s, { postoj: 'kryt', kryje: vyber(k).id, formace: vyber(['koule', 'rozptyl']) })
  }
  return slozit(p, s, { ...ted, kam: ted.kam ? { x: ted.kam.x + (r() - 0.5) * 200, z: ted.kam.z + (r() - 0.5) * 200, hladina: r() < 0.4 ? vyber(HL) : ted.kam.hladina } : { x: s.poloha[0] + (r() - 0.5) * 160, z: s.poloha[2] + (r() - 0.5) * 160, hladina: r() < 0.6 ? vyber(HL) : s.hladina } })
}
export const ZASAHY_ZKUS: Zasah[] = ['soustredit', 'rozevrit', 'plnyTah', 'vzpruha']
