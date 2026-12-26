/** Taktické vzory: z role svazu a rozestavení dělají konkrétní rozkazy. Nevědí nic o rozkazech protivníka. */
import { STANICE, TRIDY, VYSKA_HLADINY } from '../jadro/data'
import { dosahLetu, letiPruletem, orizniKam } from '../jadro/geometrie'
import { domnenka } from '../jadro/odhad'
import { vBoji, vychoziRozkaz } from '../jadro/kolo'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
import type { Formace, Hladina, Rozkaz, StavBitvy, Strana, Svaz, Zasah } from '../jadro/typy'
import { doprovody, klicove, kruhSvazu } from './cile'
import { kladeMiny, mimoMiny, priblizeni, priblizuje } from './priblizeni'
import { doKruhu, domu, kotva, moznostMise, podleMise, uKotvy } from './mise'
import { dosah, nejdal, ucinnost } from './zbrane'
import { cena, druha, vzdal, zivych } from './sila'
import { letora, letoraFlotily, obecna, type Letora, type Povaha } from './velitele'
export type { Povaha }

export interface Prehled {
  stav: StavBitvy; strana: Strana; moji: Svaz[]; cizi: Svaz[]
  /** na koho se smí mířit: hráč nikdy na vzbouřené vlastní lidi, i když po něm pálí */ terce: Svaz[]
  /** kde nepřítel nejspíš skončí (domněnka, ne znalost) */ kde: Map<string, [number, number, Hladina]>
  povaha: Povaha
  /** povaha svazu podle jeho velitele */ letory: Map<string, Letora>
  /** o kolik víc než jinak stojí za to na tenhle svaz jít (cíle mise) */ vaha: Map<string, number>
}
export function prehled(stav: StavBitvy, strana: Strana, povaha: Povaha | null, cizi: Rozkaz[]): Prehled {
  const kde: Prehled['kde'] = new Map(), vaha: Prehled['vaha'] = new Map(), flotily = povaha ? obecna(povaha) : letoraFlotily(stav, strana)
  const cizinci = stav.svazy.filter((s) => s.strana !== strana && vBoji(s, stav.kolo))
  const p: Prehled = {
    stav, strana, cizi: cizinci, terce: strana === 'hrac' ? cizinci.filter((s) => !s.vlastni) : cizinci, povaha: flotily.styl, kde, vaha, letory: new Map(),
    moji: stav.svazy.filter((s) => s.strana === strana && vBoji(s, stav.kolo)),
  }
  for (const s of p.moji) p.letory.set(s.id, letora(s, flotily))
  mista(p, cizi)
  const m = stav.mise
  if (m) {
    const { chranit, znicit } = klicove(m), doprovazim = p.moji.filter((s) => s.trida === 'transporty')
    for (const c of p.cizi) {
      let v = 1
      if (strana === 'souper') { if (chranit.has(c.id)) v = c.trida === 'transporty' ? (m.zamer === 'lov' ? 4 : 2.5) : 1.15 } else {
        if (znicit.has(c.id)) v = 1.7
        // doprovod se stará hlavně o ty, kdo se dostanou k transportům
        if (doprovazim.length) v *= 1 + 1.2 * Math.max(0, 1 - Math.min(...doprovazim.map((t) => vzdal(t, c))) / 600)
      }
      if (v !== 1) vaha.set(c.id, v)
    }
  }
  return p
}
/** Zapíše, kde protivník podle daných rozkazů nejspíš skončí. */
export function mista(p: Prehled, cizi: Rozkaz[]) {
  for (const r of cizi) {
    const s = p.stav.svazy.find((x) => x.id === r.svaz)!
    p.kde.set(r.svaz, r.kam ? [r.kam.x * 0.8 + s.poloha[0] * 0.2, r.kam.z * 0.8 + s.poloha[2] * 0.2, r.kam.hladina] : [s.poloha[0] + (s.unasi?.[0] ?? 0), s.poloha[2] + (s.unasi?.[1] ?? 0), s.hladina])
  }
}
/** Domněnka o protivníkovi; v misi je vidět, že transporty míří do průchodu a zadní voj domů. */
export function domnenky(stav: StavBitvy, strana: Strana): Rozkaz[] {
  const p = { stav, strana: druha(strana) } as Prehled
  return stav.svazy.filter((s) => s.strana === p.strana && vBoji(s, stav.kolo)).map((s) => {
    const kruh = p.strana === 'hrac' ? kruhSvazu(stav.mise, s.id) : null
    if (s.trida === 'transporty') return kruh ? doKruhu(p, s, kruh.kam) : vychoziRozkaz(stav, s.id)
    if (p.strana === 'souper' && stav.mise?.zamer === 'ustup') return domu(p, s)
    return domnenka(stav, s)
  })
}

const FORMACE_ROLE: Record<Svaz['trida'], Formace> = { bitevni: 'stena', krizniky: 'stena', fregaty: 'koule', torpedovci: 'rozptyl', stihaci: 'kuzel', transporty: 'rozptyl' }
const HL: Hladina[] = [-1, 0, 1]

/** Jak moc se svazu vyplatí daný cíl. */
export function chut(p: Prehled, s: Svaz, c: Svaz): number {
  const d = vzdal(s, c), daleko = Math.max(0, d - dosah(s)) / TRIDY[s.trida].let
  const zbyva = zivych(c) / c.lode.length
  return ucinnost(s, c.trida) * Math.sqrt(cena(c) * c.lode.length) * (1.25 - 0.35 * zbyva) * (1.2 - 0.3 * c.moralka / 100) * (c.vlajkova ? 1.35 : 1) / (1 + daleko * 1.1)
    * (p.vaha.get(c.id) ?? 1) * (1 + Math.max(-0.3, (p.letory.get(s.id)?.slabe ?? 1) - 1) * Math.max(1 - zbyva, 1 - c.moralka / 90))
}
export const cile = (p: Prehled, s: Svaz) => p.terce.map((c) => ({ c, v: chut(p, s, c) })).sort((a, b) => b.v - a.v).map((x) => x.c)

export const rozkaz = (s: Svaz, z: Partial<Rozkaz>): Rozkaz => ({ svaz: s.id, kam: null, formace: FORMACE_ROLE[s.trida], postoj: 'drzet', cil: null, kryje: null, zasah: null, ...z })
export const slozit = (_p: Prehled, s: Svaz, r: Rozkaz) => { if (r.kam) r.kam = orizniKam(s, r.kam, r.formace, r.zasah, letiPruletem(s, r)); return r }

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
  const { moji, cizi, terce, stav } = p
  const plan = new Map<string, Rozkaz>(), bezStanice = stav.stanice.rezim === 'zadna' || (stav.stanice.rezim === 'pevnost' && stav.stanice.drzi !== p.strana)
  const hotovo = () => {
    podleMise(p, plan)
    if (!stav.mise || stav.mise.prulet) chranVlajku(p, plan)
    if (priblizuje(p)) { const n = priblizeni(p, plan, nahoda(smichej(stav.seed, stav.kolo * 7 + (p.strana === 'hrac' ? 3 : 4)))); for (const [k, v] of n) plan.set(k, v) }
    return moji.map((s) => mimoMiny(p, s, plan.get(s.id)!))
  }
  if (!terce.length) {
    for (const s of moji) plan.set(s.id, s.vlajkova || bezStanice || s.trida === 'transporty' ? vychoziRozkaz(stav, s.id) : keStanici(p, s))
    return hotovo()
  }
  const kZasahu = new Set<string>()           // svazy, které v tomto kole doletí na dostřel
  const vlajka = moji.find((s) => s.vlajkova)
  const linie = moji.filter((s) => s.trida === 'krizniky' || s.trida === 'bitevni')
  const spolecny = terce.map((c) => ({ c, v: linie.reduce((a, s) => a + chut(p, s, c), 0) + moji.filter((s) => s.trida === 'torpedovci').reduce((a, s) => a + chut(p, s, c) * 0.5, 0) })).sort((a, b) => b.v - a.v)[0].c
  const vyska = (s: Svaz) => Math.abs(s.hladina - spolecny.hladina)
  const krizniky = linie.filter((s) => s.trida === 'krizniky' && !s.vlajkova)
  const kridla = new Set(krizniky.slice().sort((a, b) => vyska(b) - vyska(a) || Math.abs(b.poloha[0]) - Math.abs(a.poloha[0])).slice(0, Math.min(styl.kridel, krizniky.length)).map((s) => s.id))
  const znak = p.strana === 'hrac' ? 1 : -1
  const jista = stav.stanice.drzi === p.strana && stav.stanice.obsazeni * znak > 70 && !cizi.some((c) => Math.hypot(c.poloha[0], c.poloha[2]) < 420)
  const naStanici = jista || bezStanice ? undefined : moji.filter((s) => !s.vlajkova && !kridla.has(s.id) && s.moralka > 40 && (s.trida === 'krizniky' || s.trida === 'fregaty')).sort((a, b) => Math.hypot(a.poloha[0], a.poloha[2]) - Math.hypot(b.poloha[0], b.poloha[2]))[0]
  const cizTorp = cizi.some((c) => c.trida === 'torpedovci')
  let krytych = 0
  const uder = (s: Svaz, c: Svaz, uhel: number, odstup: number, h: Hladina, z: Partial<Rozkaz> = {}) => {
    const r = najezd(p, s, c, uhel, odstup, h, z)
    const [cx, cz, ch] = p.kde.get(c.id)!
    const konec = Math.hypot(r.kam!.x - cx, r.kam!.z - cz, (r.kam!.hladina - ch) * VYSKA_HLADINY)
    if (konec <= dosah(s) * 0.95) kZasahu.add(s.id)
    // na pochodu rychlejší formace, stěna se staví až na dostřel
    else if (r.formace === 'stena') { const k = najezd(p, s, c, uhel, odstup, h, { ...z, formace: 'kuzel', postoj: 'drzet' }); plan.set(s.id, k); return }
    plan.set(s.id, r)
  }
  for (const s of moji) {
    const d = { dosah: dosah(s), let: TRIDY[s.trida].let }, cl = cile(p, s)
    if (s.trida === 'transporty') { plan.set(s.id, vychoziRozkaz(stav, s.id)); kZasahu.add(s.id); continue }
    if ((s.moralka < 20 || raneny(p, s)) && !(s.vlajkova && moji.length < 3)) { plan.set(s.id, ustup(p, s)); continue }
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
      const roj = terce.filter((c) => c.trida === 'stihaci').sort((a, b) => vzdal(a, s) - vzdal(b, s))[0]
      if (kryt && cizTorp && (!roj || vzdal(roj, s) > 420)) { krytych++; plan.set(s.id, rozkaz(s, { postoj: 'kryt', kryje: kryt.id })); kZasahu.add(s.id) }
      else uder(s, roj ?? cl[0], 0, d.dosah * 0.5, (roj ?? cl[0]).hladina, { formace: 'rozptyl' })
      continue
    }
    if (s.trida === 'torpedovci') { uder(s, cl[0], 0, d.dosah * 0.8, vedlejsi(s, p.kde.get(cl[0].id)![2])); continue }
    const korist = terce.filter((c) => c.trida === 'torpedovci').sort((a, b) => vzdal(a, s) - vzdal(b, s))[0] ?? cl[0]
    uder(s, korist, 0, 60, korist.hladina, { formace: 'kuzel' })
  }
  // sevřený postup: dokud nedoletí na dostřel většina síly, nikdo se necpe pod palbu sám
  // v druhé půlce bitvy se už nečeká: na čas nevyhrává nikdo rád
  if (styl.tempo !== 'utok' && (stav.mise || stav.kolo <= stav.maxKol / 2)) {
    const bojovni = moji.filter((s) => s.moralka >= 20 && s.trida !== 'transporty' && !s.vlajkova && s.id !== naStanici?.id && plan.get(s.id)!.postoj !== 'kryt')
    const sila = (a: Svaz[]) => a.reduce((x, s) => x + zivych(s) * cena(s), 0)
    const uz = sila(bojovni.filter((s) => kZasahu.has(s.id))), vse = sila(bojovni)
    const tlaci = cizi.some((c) => bojovni.some((s) => vzdal(s, c) < nejdal(c) * 0.8))
    if (!tlaci && (styl.tempo === 'cekat' || uz < vse * 0.6)) for (const s of bojovni) {
      const r = plan.get(s.id)!
      if (r.kam) plan.set(s.id, { ...r, kam: predDostrel(p, s, r.kam, styl.tempo === 'cekat' ? 620 : 470), postoj: 'drzet', zasah: null })
    }
  }
  return hotovo()
}
/** Místo za vlastní linií, dál od nepřítele. Sem patří načatá vlajková loď a svaz, který by jinak letěl na smrt. */
export function zaOstatni(p: Prehled, s: Svaz, z: Partial<Rozkaz> = {}, odstup = 190): Rozkaz {
  const vaha = (a: Svaz[]) => { let x = 0, y = 0, v = 0; for (const c of a) { const w = zivych(c) * cena(c); x += c.poloha[0] * w; y += c.poloha[2] * w; v += w } return v ? { x: x / v, z: y / v } : null }
  const jini = p.moji.filter((x) => x !== s && x.trida !== 'transporty'), my = vaha(jini.filter((x) => x.trida !== 'stihaci')) ?? vaha(jini) ?? { x: s.poloha[0], z: s.poloha[2] }, oni = vaha(p.cizi) ?? { x: 0, z: 0 }
  const l = Math.hypot(my.x - oni.x, my.z - oni.z) || 1, blizko = p.cizi.some((c) => vzdal(c, s) < nejdal(c) + 60)
  return mimoMiny(p, s, slozit(p, s, rozkaz(s, { kam: { x: my.x + (my.x - oni.x) / l * odstup, z: my.z + (my.z - oni.z) / l * odstup, hladina: s.hladina }, formace: blizko ? 'rozptyl' : 'koule', postoj: blizko ? 'ustup' : 'drzet', ...z })))
}
/** Padne vlajková, padne bitva: od poloviny lodí jde za ostatní, a dokud je celá, neletí první. */
function chranVlajku(p: Prehled, plan: Map<string, Rozkaz>) {
  const v = p.moji.find((s) => s.vlajkova), r = v && plan.get(v.id)
  if (!v || !r || p.moji.length < 3 || !p.cizi.length) return
  if (zivych(v) < v.lode.length * 0.5 || v.moralka < 40) { plan.set(v.id, zaOstatni(p, v)); return }
  if (!r.kam) return
  const linie = p.moji.filter((s) => s !== v && (s.trida === 'krizniky' || s.trida === 'bitevni' || s.trida === 'fregaty'))
  if (!linie.length) return
  // jak blízko k nejbližšímu nepříteli kdo skončí; vlajka má být až za nejpřednějším z linie
  const blizko = (s: Svaz, k: { x: number; z: number }) => Math.min(...p.cizi.map((c) => { const q = p.kde.get(c.id); return Math.hypot((q?.[0] ?? c.poloha[0]) - k.x, (q?.[1] ?? c.poloha[2]) - k.z) }))
  const prvni = Math.min(...linie.map((s) => blizko(s, plan.get(s.id)?.kam ?? { x: s.poloha[0], z: s.poloha[2] }))), ja = blizko(v, r.kam), chci = prvni + 70
  if (ja >= chci) return
  const doma = blizko(v, { x: v.poloha[0], z: v.poloha[2] }), k = doma <= chci ? 0 : (doma - chci) / (doma - ja || 1)
  plan.set(v.id, { ...r, kam: { x: v.poloha[0] + (r.kam.x - v.poloha[0]) * k, z: v.poloha[2] + (r.kam.z - v.poloha[2]) * k, hladina: r.kam.hladina } })
}
/** Svaz, který by jeho velitel už stáhl z linie. */
export const raneny = (p: Prehled, s: Svaz) => zivych(s) < s.lode.length * (p.letory.get(s.id)?.stahuje ?? 0) && p.moji.length > 2 && p.cizi.some((c) => vzdal(c, s) < nejdal(c) + 60)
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
  const zMise = moznostMise(p, s, ted, r)
  if (zMise) return mimoMiny(p, s, naUzde(p, zMise))
  if (s.trida === 'transporty') return ted
  return mimoMiny(p, s, naUzde(p, moznostBoje(p, s, ted, r)))
}
/** Kdo brání, nelítá daleko od toho, co brání. */
function naUzde(p: Prehled, r: Rozkaz): Rozkaz {
  if (p.stav.mise?.zamer !== 'obrana' || p.strana !== 'souper' || !r.kam) return r
  const k = kotva(p)
  return k ? { ...r, kam: uKotvy(r.kam, k) } : r
}
function moznostBoje(p: Prehled, s: Svaz, ted: Rozkaz, r: Nahoda): Rozkaz {
  if (r() < 0.15) { const m = kladeMiny(p, s, r); if (m) return m }
  const cl = cile(p, s)
  if (!cl.length) return ted
  const c = cl[Math.min(cl.length - 1, Math.floor(r() * r() * Math.min(5, cl.length)))], d = { dosah: dosah(s), let: TRIDY[s.trida].let }
  const vyber = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const los = r()
  if (los < 0.36) {
    const h = vyber(HL), blizko = s.trida === 'stihaci' ? 0.4 : 0.35
    const formace: Formace = s.trida === 'stihaci' ? vyber(['kuzel', 'kuzel', 'rozptyl']) : s.trida === 'torpedovci' ? vyber(['rozptyl', 'stena']) : vyber(['stena', 'stena', 'kuzel', 'rozptyl', 'koule'])
    return najezd(p, s, c, vyber([0, 0, 0.6, -0.6, 1.3, -1.3, 2.4]), d.dosah * (blizko + r() * 0.6), h, { formace, postoj: r() < 0.65 ? 'utok' : 'drzet' })
  }
  // Plný tah: přelet nad cíl nebo za něj, střílet se bude příští kolo
  if (los < 0.4) return najezd(p, s, c, vyber([1.6, -1.6, 2.6, Math.PI]), d.dosah * (0.35 + r() * 0.3), vyber(HL), { formace: 'kuzel', postoj: 'drzet', zasah: 'plnyTah' })
  if (los < 0.48) return { ...ted, cil: r() < 0.3 ? null : c.id }
  if (los < 0.58) return slozit(p, s, { ...ted, formace: vyber(['stena', 'kuzel', 'koule', 'rozptyl']) })
  if (los < 0.68) return { ...ted, postoj: ted.postoj === 'utok' ? 'drzet' : 'utok', kryje: null }
  if (los < 0.75) return s.vlajkova || r() < 0.4 ? zaOstatni(p, s, {}, 80 + r() * 160) : ustup(p, s)
  if (los < 0.82 && p.stav.stanice.rezim !== 'zadna') return keStanici(p, s, { formace: vyber(['stena', 'koule', 'rozptyl']), postoj: vyber(['utok', 'drzet']) })
  if (los < 0.92) {
    const k = p.moji.filter((x) => x !== s && x.trida !== 'stihaci')
    if (k.length && (s.trida === 'fregaty' || r() < 0.25)) return rozkaz(s, { postoj: 'kryt', kryje: vyber(k).id, formace: vyber(['koule', 'rozptyl']) })
  }
  return slozit(p, s, { ...ted, kam: ted.kam ? { x: ted.kam.x + (r() - 0.5) * 200, z: ted.kam.z + (r() - 0.5) * 200, hladina: r() < 0.4 ? vyber(HL) : ted.kam.hladina } : { x: s.poloha[0] + (r() - 0.5) * 160, z: s.poloha[2] + (r() - 0.5) * 160, hladina: r() < 0.6 ? vyber(HL) : s.hladina } })
}
export const ZASAHY_ZKUS: Zasah[] = ['soustredit', 'rozevrit', 'plnyTah', 'vzpruha']

/** Nápad s mistrovským kouskem: rozkaz, ve kterém dává kousek smysl. null = teď ne. */
export function sKouskem(p: Prehled, s: Svaz, ted: Rozkaz, r: Nahoda): Rozkaz | null {
  if (!s.kousek || s.kousekPouzit || !p.terce.length) return null
  const d = { dosah: dosah(s), let: TRIDY[s.trida].let }, blizko = (x: number) => p.cizi.filter((c) => vzdal(c, s) < x), vyber = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const z = { ...ted, kousek: true }
  if (s.kousek === 'prulet') {
    const c = cile(p, s).find((x) => vzdal(x, s) < d.let * 1.6)
    return c ? najezd(p, s, c, Math.PI + (r() - 0.5) * 1.2, 80 + r() * 120, r() < 0.7 ? c.hladina : vyber(HL), { formace: 'kuzel', kousek: true }) : null
  }
  if (s.kousek === 'salva') {
    const c = cile(p, s).find((x) => vzdal(x, s) < d.dosah + d.let * 0.4)
    if (!c) return null
    return r() < 0.5 ? slozit(p, s, { ...z, cil: c.id, postoj: 'utok', kryje: null, zasah: r() < 0.6 ? 'soustredit' : z.zasah }) : najezd(p, s, c, vyber([0, 0.6, -0.6]), d.dosah * (0.4 + r() * 0.4), vyber(HL), { kousek: true, zasah: r() < 0.6 ? 'soustredit' : null })
  }
  if (s.kousek === 'lov') {
    const c = p.terce.filter((x) => (x.moralka < 55 || zivych(x) < x.lode.length * 0.6 || x.trida === 'transporty') && vzdal(x, s) < d.dosah + d.let).sort((a, b) => a.moralka + 50 * zivych(a) / a.lode.length - b.moralka - 50 * zivych(b) / b.lode.length)[0]
    return c ? najezd(p, s, c, vyber([0, 0, 0.7, -0.7]), d.dosah * (0.35 + r() * 0.4), vyber([c.hladina, vyber(HL)]), { kousek: true }) : null
  }
  if (s.kousek === 'oprava') return zivych(s) < s.lode.length * 0.85 || p.moji.some((x) => vzdal(x, s) < 220 && x.lode.some((l) => l > 0 && l < 0.6)) ? slozit(p, s, z) : null
  if (s.kousek === 'slib') return p.moji.some((x) => x.moralka < 70) ? slozit(p, s, z) : null
  // zeď, rušení a návnada mají cenu jen v dosahu nepřítele
  if (!blizko(s.kousek === 'ruseni' ? 330 + d.let * 0.5 : 560).length) return null
  if (s.kousek === 'zed') return slozit(p, s, r() < 0.5 ? { ...z, formace: 'stena', postoj: 'utok', kryje: null } : z)
  if (s.kousek === 'ruseni' && r() < 0.5) { const c = vyber(blizko(330 + d.let * 0.5)); return najezd(p, s, c, vyber([0, 0.8, -0.8]), 180, c.hladina, { formace: 'koule', postoj: 'drzet', kousek: true }) }
  return slozit(p, s, r() < 0.5 ? { ...z, formace: 'koule' } : z)
}
export const jeDoprovod = (stav: StavBitvy) => doprovody(stav.mise).length > 0
