/** Vzory pro mise: doprovod, lov, obrana, ústup a dobývání pevnosti. Upravují základní plán, plánovač je pak ladí. */
import { BOJISTE, PEVNOST, POLE, TRIDY, VYSKA_HLADINY } from '../jadro/data'
import { letZaKolo, odkrytiSekce } from '../jadro/geometrie'
import type { Nahoda } from '../jadro/nahoda'
import type { Formace, Hladina, Rozkaz, Sekce, Svaz, Vec3 } from '../jadro/typy'
import { chteneSekce, doprovody, kolDoKruhu, kruhSvazu, type Dovest } from './cile'
import { cena, vzdal, zivych } from './sila'
import { najezd, rozkaz, slozit, ustup, type Prehled } from './taktika'

/** Let do kruhu průchodu, nejkratší cestou. */
export function doKruhu(p: Prehled, s: Svaz, kam: Dovest['kam'], z: Partial<Rozkaz> = {}): Rozkaz {
  const l = Math.hypot(s.poloha[0] - kam.x, s.poloha[2] - kam.z) || 1, k = Math.min(1, kam.polomer * 0.5 / l)
  return slozit(p, s, rozkaz(s, { kam: { x: kam.x + (s.poloha[0] - kam.x) * k, z: kam.z + (s.poloha[2] - kam.z) * k, hladina: kam.hladina }, formace: 'kuzel', postoj: s.trida === 'transporty' ? 'drzet' : 'ustup', ...z }))
}
/** K vlastnímu kraji a pryč. */
export const domu = (p: Prehled, s: Svaz, z: Partial<Rozkaz> = {}): Rozkaz =>
  slozit(p, s, rozkaz(s, { kam: { x: s.poloha[0] * 0.9, z: p.strana === 'hrac' ? BOJISTE : -BOJISTE, hladina: s.hladina }, formace: 'kuzel', postoj: 'ustup', ...z }))

/** Kde bude transport za `t` kol, když poletí rovnou do kruhu. */
function naCeste(s: Svaz, kam: Dovest['kam'], t: number): Vec3 {
  const l = Math.hypot(kam.x - s.poloha[0], kam.z - s.poloha[2]) || 1, u = Math.min(1, TRIDY[s.trida].let * t / l)
  return [s.poloha[0] + (kam.x - s.poloha[0]) * u, s.poloha[1] + (kam.hladina * VYSKA_HLADINY - s.poloha[1]) * Math.min(1, u * 2), s.poloha[2] + (kam.z - s.poloha[2]) * u]
}
/** Odříznout: místo na trase, kam lovec doletí dřív než kořist. Marné honičky nahradí číhání u průchodu. */
export function odriznout(p: Prehled, s: Svaz, c: Svaz, kam: Dovest['kam'], z: Partial<Rozkaz> = {}): Rozkaz {
  const t = TRIDY[s.trida], formace: Formace = s.trida === 'krizniky' || s.trida === 'bitevni' ? 'kuzel' : s.trida === 'stihaci' ? 'kuzel' : 'rozptyl'
  for (let k = 1; k <= 4; k++) {
    const m = naCeste(c, kam, k), d = Math.hypot(m[0] - s.poloha[0], m[2] - s.poloha[2]) + Math.abs(m[1] - s.poloha[1]) * 0.4
    if (d - t.dosah * 0.55 > letZaKolo(s.trida, formace, null, s.vylepseni) * k) continue
    // stoupne si mezi kořist a průchod
    const l = Math.hypot(kam.x - m[0], kam.z - m[2]) || 1, o = Math.min(l, t.dosah * (s.trida === 'stihaci' ? 0.3 : 0.5)), h = Math.round(m[1] / VYSKA_HLADINY) as Hladina
    return slozit(p, s, rozkaz(s, { kam: { x: m[0] + (kam.x - m[0]) / l * o, z: m[2] + (kam.z - m[2]) / l * o, hladina: h }, formace: k === 1 && t.dosah > 380 ? 'stena' : formace, postoj: 'utok', cil: c.id, ...z }))
  }
  const l = Math.hypot(s.poloha[0] - kam.x, s.poloha[2] - kam.z) || 1, o = kam.polomer * 0.8
  return slozit(p, s, rozkaz(s, { kam: { x: kam.x + (s.poloha[0] - kam.x) / l * o, z: kam.z + (s.poloha[2] - kam.z) / l * o, hladina: kam.hladina }, formace, postoj: 'drzet', ...z }))
}
/** Poloha, odkud je sekce celá odkrytá: štít shora, reaktory zdola, zbytek z jejího boku. */
export function naSekci(p: Prehled, s: Svaz, q: Sekce, z: Partial<Rozkaz> = {}, odstup = 0.6): Rozkaz {
  const st = p.stav.stanice.poloha, d = TRIDY[s.trida].dosah
  const hladina: Hladina = q.druh === 'stit' ? 1 : q.druh === 'reaktor' ? -1 : q.druh === 'jadro' ? (s.hladina || (s.poloha[0] > 0 ? 1 : -1)) as Hladina : 0
  let nx = q.poloha[0] - st[0], nz = q.poloha[2] - st[2]
  if (q.druh === 'stit' || q.druh === 'jadro' || Math.hypot(nx, nz) < 60) { nx = s.poloha[0] - st[0]; nz = s.poloha[2] - st[2] }
  const l = Math.hypot(nx, nz) || 1, vyska = Math.abs(hladina * VYSKA_HLADINY - q.poloha[1])
  const nejmin = hladina === 0 ? 150 + PEVNOST.odstup : 40, v = Math.max(nejmin, Math.min(d * odstup, Math.sqrt(Math.max(0, (d * 0.9) ** 2 - vyska * vyska)) * (hladina ? 0.6 : 1)))
  return slozit(p, s, rozkaz(s, { kam: { x: st[0] + nx / l * v, z: st[2] + nz / l * v, hladina }, formace: s.trida === 'torpedovci' ? 'rozptyl' : 'stena', postoj: 'utok', cil: q.id, ...z }))
}
/** Která sekce je pro svaz na řadě: nejdřív štít (nebo proud k němu), pak baterie v cestě, pak zbytek. */
export function sekceNaRade(p: Prehled, s: Svaz): Sekce | null {
  const chci = chteneSekce(p.stav)
  let nej: Sekce | null = null, nv = 0
  for (const q of p.stav.stanice.sekce) if (chci.has(q.id)) {
    const duleziste = q.druh === 'stit' ? 3 : q.druh === 'jadro' ? (chci.has('stit') ? 0.3 : 2) : q.druh === 'baterie' ? 1.4 : 1
    const d = Math.hypot(q.poloha[0] - s.poloha[0], q.poloha[1] - s.poloha[1], q.poloha[2] - s.poloha[2])
    const v = duleziste * (1.3 - 0.5 * q.trup / q.max) * (0.5 + 0.5 * odkrytiSekce(q, p.stav.stanice.poloha, s.poloha)) / (1 + Math.max(0, d - TRIDY[s.trida].dosah) / TRIDY[s.trida].let)
    if (v > nv) { nv = v; nej = q }
  }
  return nej
}

/** Úprava základního plánu podle toho, co kdo v misi chce. */
export function podleMise(p: Prehled, plan: Map<string, Rozkaz>) {
  const m = p.stav.mise
  if (!m) return
  const hrac = p.strana === 'hrac', vlajka = p.moji.find((s) => s.vlajkova)
  for (const s of p.moji) {
    // neozbrojení: do průchodu, jinak za záda vlajkové lodi
    if (s.trida === 'transporty') {
      const d = hrac ? kruhSvazu(m, s.id) : null
      if (d) { plan.set(s.id, doKruhu(p, s, d.kam)); continue }
      const blizko = p.cizi.some((c) => vzdal(c, s) < TRIDY[c.trida].dosah + TRIDY[c.trida].let)
      plan.set(s.id, blizko && vlajka && vlajka !== s ? slozit(p, s, rozkaz(s, { kam: { x: vlajka.poloha[0], z: Math.max(-700, Math.min(700, vlajka.poloha[2] + (hrac ? 170 : -170))), hladina: vlajka.hladina }, formace: 'koule' })) : rozkaz(s, { formace: 'koule' }))
    }
  }
  if (hrac) {
    // vlastní svazy, které se mají stáhnout: nejpomalejší jdou včas, rychlí kryjí
    const zbyva = p.stav.maxKol - p.stav.kolo + 1
    const cekaNaCil = m.cile.some((c) => c.hlavni && c.stav === 'bezi' && c.cil.druh !== 'dovest' && c.cil.druh !== 'ztraty' && c.cil.druh !== 'prezit')
    for (const s of p.moji) if (s.trida !== 'transporty') {
      const d = kruhSvazu(m, s.id)
      if (!d) continue
      const k = kolDoKruhu(s, d.kam), slaby = zivych(s) < s.lode.length * 0.4 || s.moralka < 45
      if (!cekaNaCil || k > zbyva - 2 || slaby) plan.set(s.id, doKruhu(p, s, d.kam, { formace: s.trida === 'bitevni' || s.trida === 'krizniky' ? 'kuzel' : 'rozptyl' }))
    }
    const chci = chteneSekce(p.stav)
    if (chci.size) for (const s of p.moji) if (s.trida === 'torpedovci' || s.trida === 'bitevni' || s.trida === 'krizniky') {
      if (plan.get(s.id)?.postoj === 'ustup') continue
      // kdo má nepřítele na krku, řeší nejdřív jeho; polovina linie jde vždycky na pevnost
      const tlaci = p.cizi.some((c) => vzdal(c, s) < TRIDY[c.trida].dosah && zivych(c) * cena(c) > zivych(s) * cena(s) * 0.5)
      if (tlaci && s.trida === 'krizniky' && !s.vlajkova) continue
      const q = sekceNaRade(p, s)
      if (q) plan.set(s.id, naSekci(p, s, q))
    }
    return
  }
  if (m.zamer === 'ustup') {
    // rychlí kryjí pomalé; jakmile jsou pomalí blízko kraje, jdou všichni
    const dal = (s: Svaz) => (s.poloha[2] + BOJISTE - 30) / letZaKolo(s.trida, 'kuzel', null, s.vylepseni)
    const nejpomalejsi = Math.max(...p.moji.map(dal))
    for (const s of p.moji) {
      const zaloha = (s.trida === 'stihaci' || s.trida === 'fregaty') && dal(s) < nejpomalejsi - 0.5 && s.moralka > 45
      if (!zaloha) plan.set(s.id, domu(p, s, { formace: dal(s) > 0.8 ? 'kuzel' : 'rozptyl' }))
    }
    return
  }
  const lovne = doprovody(m).flatMap(({ d }) => d.svazy.map((id) => ({ d, c: p.cizi.find((x) => x.id === id) }))).filter((x): x is { d: Dovest; c: Svaz } => !!x.c && x.c.trida === 'transporty')
  if (lovne.length) {
    // na každý transport jdou nejbližší lovci; bitevní lodě a jeden štít drží doprovod v šachu
    for (const s of p.moji) {
      if (s.trida === 'bitevni' || plan.get(s.id)?.postoj === 'ustup') continue
      if (m.zamer !== 'lov' && s.trida !== 'stihaci' && s.trida !== 'torpedovci') continue
      const nej = lovne.map((x) => ({ ...x, v: vzdal(x.c, s) })).sort((a, b) => a.v - b.v)[0]
      const v_dosahu = nej.v < TRIDY[s.trida].dosah * 0.9 + TRIDY[s.trida].let
      plan.set(s.id, v_dosahu ? najezd(p, s, nej.c, 0, s.trida === 'stihaci' ? 60 : TRIDY[s.trida].dosah * 0.55, s.trida === 'stihaci' ? nej.c.hladina : (p.kde.get(nej.c.id)?.[2] ?? nej.c.hladina), { formace: s.trida === 'stihaci' ? 'kuzel' : s.trida === 'krizniky' ? 'stena' : 'rozptyl' }) : odriznout(p, s, nej.c, nej.d.kam))
    }
  }
  if (m.zamer === 'obrana') {
    // nikdo se nenechá vylákat dál, než odkud se stihne vrátit
    const k = kotva(p)
    if (k) for (const s of p.moji) {
      const r = plan.get(s.id)
      if (r?.kam) plan.set(s.id, { ...r, kam: uKotvy(r.kam, k) })
    }
  }
}
export interface Kotva { x: number; z: number; r: number }
/** Co soupeř brání: stanice, jinak těžiště svazů, které má uchránit. */
export function kotva(p: Prehled): Kotva | null {
  const st = p.stav.stanice
  if (st.rezim !== 'zadna') return { x: st.poloha[0], z: st.poloha[2], r: st.rezim === 'pevnost' ? 380 : 320 }
  const chce = new Set((p.stav.mise?.cile ?? []).flatMap((c) => (c.stav === 'bezi' && c.cil.druh === 'znicit' && Array.isArray(c.cil.svazy) ? c.cil.svazy : [])))
  const s = p.moji.filter((x) => chce.has(x.id)), z = s.length ? s : p.moji.filter((x) => x.vlajkova)
  return z.length ? { x: z.reduce((a, x) => a + x.poloha[0], 0) / z.length, z: z.reduce((a, x) => a + x.poloha[2], 0) / z.length, r: 360 } : null
}
export function uKotvy(kam: NonNullable<Rozkaz['kam']>, k: Kotva): NonNullable<Rozkaz['kam']> {
  const d = Math.hypot(kam.x - k.x, kam.z - k.z)
  return d <= k.r ? kam : { x: k.x + (kam.x - k.x) / d * k.r, z: k.z + (kam.z - k.z) / d * k.r, hladina: kam.hladina }
}

/** Nápady navíc, které v obyčejné bitvě nemají smysl. null = pro tenhle svaz nic. */
export function moznostMise(p: Prehled, s: Svaz, ted: Rozkaz, r: Nahoda): Rozkaz | null {
  const m = p.stav.mise
  if (!m) return null
  const vyber = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const kruh = p.strana === 'hrac' ? kruhSvazu(m, s.id) : null
  if (s.trida === 'transporty') {
    const los = r()
    if (kruh && los < 0.3) return doKruhu(p, s, kruh.kam, { formace: vyber(['kuzel', 'rozptyl', 'koule']), zasah: r() < 0.5 ? 'plnyTah' : r() < 0.2 ? 'rozevrit' : null })
    if (kruh && los < 0.6) { const x = doKruhu(p, s, kruh.kam, { formace: vyber(['kuzel', 'rozptyl']) }); return slozit(p, s, { ...x, kam: { x: x.kam!.x + (r() - 0.5) * 260, z: x.kam!.z + (r() - 0.5) * 160, hladina: r() < 0.5 ? s.hladina : vyber([-1, 0, 1]) } }) }
    if (los < 0.75) { const a = p.stav.pole.map((x) => ({ x, d: Math.hypot(x.poloha[0] - s.poloha[0], x.poloha[2] - s.poloha[2]) })).sort((q, w) => q.d - w.d)[0]; if (a && a.d < TRIDY.transporty.let * 1.3 / POLE.let) return slozit(p, s, rozkaz(s, { kam: { x: a.x.poloha[0], z: a.x.poloha[2], hladina: Math.round(a.x.poloha[1] / VYSKA_HLADINY) as Hladina }, formace: 'koule' })) }
    if (los < 0.85) return ustup(p, s)
    return rozkaz(s, { formace: vyber(['koule', 'rozptyl']), zasah: ted.zasah })
  }
  if (r() > 0.4) return null
  if (kruh && r() < 0.6) return doKruhu(p, s, kruh.kam, { formace: vyber(['kuzel', 'rozptyl', 'koule', 'stena']), postoj: vyber(['ustup', 'drzet', 'utok']), zasah: r() < 0.25 ? 'plnyTah' : null })
  if (p.strana === 'souper') {
    if (m.zamer === 'ustup') return domu(p, s, { formace: vyber(['kuzel', 'rozptyl', 'koule']), postoj: vyber(['ustup', 'ustup', 'drzet']), zasah: r() < 0.3 ? 'plnyTah' : null })
    const l = doprovody(m).flatMap(({ d }) => d.svazy.map((id) => ({ d, c: p.cizi.find((x) => x.id === id) }))).filter((x): x is { d: Dovest; c: Svaz } => !!x.c)
    if (l.length) { const x = vyber(l); return r() < 0.5 ? odriznout(p, s, x.c, x.d.kam, { postoj: vyber(['utok', 'drzet']) }) : najezd(p, s, x.c, vyber([0, 0.7, -0.7, 2]), TRIDY[s.trida].dosah * (0.35 + r() * 0.5), vyber([-1, 0, 1])) }
  } else {
    const chci = chteneSekce(p.stav), q = p.stav.stanice.sekce.filter((x) => chci.has(x.id))
    if (q.length) return naSekci(p, s, vyber(q), { formace: vyber(['stena', 'stena', 'rozptyl', 'koule']), postoj: vyber(['utok', 'utok', 'drzet']) }, 0.4 + r() * 0.5)
    // doprovod: přímo k transportu
    const t = p.moji.filter((x) => x.trida === 'transporty')
    if (t.length) return rozkaz(s, { postoj: 'kryt', kryje: vyber(t).id, formace: vyber(['koule', 'rozptyl']) })
  }
  return null
}
