/**
 * Velitel, který hledá nejlepší tah. Hraje za nepřítele (nezná odpověď hráče)
 * i za kapitány, kterým hráč bitvu svěří. Každý tah hodnotí stejnými pravidly
 * jako skutečné kolo.
 */
import { DOLET } from './data'
import { bokK, daleko, klic, SMERY, vzdal } from './hex'
import {
  dopad, dosah, klin, letKol, lodId, lzeAkce, lzeNatocit, naOkraji, naOrbite, Obrana, pohybLodi, prekazka, prekazkaRaket, raketNa, ranaEnergie, shori, vzdaSe, zive,
  type Krok,
} from './pravidla'
import { nahoda } from './svet'
import type { Akce, Bitva, BLod, Bod, Povaha, Str, Tahy } from './typy'

export interface Styl {
  /** 0 = jen letí dopředu a střílí, 1 = využívá natočení, klín, výšku i souběh */
  um: number
  /** kolik náhody přidat k hodnocení, ať není čitelný */
  sum: number
}
export const STYL: Record<'kapitani' | 'snadny' | 'bezny' | 'tvrdy', Styl> = {
  kapitani: { um: 0.7, sum: 0.6 }, snadny: { um: 0.45, sum: 1.6 }, bezny: { um: 0.8, sum: 0.7 }, tvrdy: { um: 1, sum: 0.15 },
}

/** hodnota lodi pro toho, kdo ji má zničit */
const cena = (c: BLod): number => (c.salva + c.po + c.energie) / Math.max(2, c.trup) + (c.trup <= 4 ? 1.2 : 0)
const DALKA: Record<Povaha, number> = { utocna: 2, lstiva: 3, opatrna: 6, palebna: 6 }

/** postaví plán strany; `znamy` = kde budou lodě druhé strany (plán, který už vidíme) */
export function naplanuj(s: Bitva, k: Str, styl: Styl, znamy: Tahy | null = null): Tahy {
  const r = nahoda(s.seed ^ (s.kolo * 7919) ^ (k === 'my' ? 5 : 11))
  // svět po pohybu soupeře, pokud ho známe
  const w: Bitva = { ...s, lode: s.lode.map(l => ({ ...l, odvalena: false, clona: false })) }
  if (znamy) for (const l of zive(w)) {
    const t = l.strana !== k ? znamy[l.id] : undefined
    if (t) { Object.assign(l, t.kam, { smer: t.smer, odvalena: t.akce.a === 'odval', clona: t.akce.a === 'clona' }) }
  }
  const nasi = zive(w, k).sort((a, b) => Number(!!a.civil) - Number(!!b.civil) || b.trupMax - a.trupMax)
  const oni = zive(w).filter(l => l.strana !== k)
  const plan: Tahy = {}
  if (!oni.length) {
    // nikdo před námi, ale posily jsou na cestě: archa využije klid
    const a = s.ukol.druh === 'prulom' && k === 'my' && s.ukol.lod !== undefined ? nasi.find(l => 'lod' in s.ukol && l.id === s.ukol.lod) : undefined
    if (a) {
      const kr = [...dosah(w, a).values()].sort((x, y) => (y.b.q + y.b.r / 2) - (x.b.q + x.b.r / 2) || Math.abs(x.b.r) - Math.abs(y.b.r))[0]
      plan[a.id] = { kam: kr.b, smer: kr.smer, akce: lzeAkce(s, a, { kam: kr.b, smer: kr.smer, akce: { a: 'odlet' } }) === null ? { a: 'odlet' } : { a: 'nic' } }
    }
    return plan
  }
  // společný cíl: na koho dosáhne nejvíc raket s nejmenším odporem
  const naCil = (c: BLod): number => nasi.filter(l => !l.civil && daleko(l, c) <= DOLET + 1).reduce((n, l) => n + l.salva, 0)
  const bojovi = oni.filter(c => !c.civil)
  const hlidana = 'lod' in s.ukol && s.ukol.lod !== undefined && s.ukol.druh !== 'zajeti' ? lodId(w, s.ukol.lod) : undefined
  /** jen tahle loď má projít, ostatní ji kryjí */
  const jedina = s.ukol.druh === 'prulom' ? s.ukol.lod : undefined
  const cile = [...(bojovi.length ? bojovi : oni)].sort((a, b) => hodnotaCile(b) - hodnotaCile(a))
  function hodnotaCile(c: BLod): number {
    const u = Math.max(0, naCil(c) - c.po - c.stit) / c.trup
    return Math.min(1.5, u) * 3 + cena(c) + (hlidana === c ? 5 : 0) - (c.stanice ? 1 : 0)
  }
  const hlavni = hlidana && hlidana.strana !== k ? hlidana : cile[0]
  const zbyvaKol = s.kol - s.kolo
  /** salva odpálená teď vyrazí až po dnešní erupci, zítřejší ji spálí */
  const shoriOdpal = (kol: number): boolean => !!s.boure?.some(a => a > s.kolo && a <= s.kolo + kol)
  /** kolik polí za kolo musí archa ujet, aby to stihla; čím méně zbývá, tím méně kličkuje */
  const spech = jedina !== undefined && hlidana ? ((5.5 - hlidana.q - hlidana.r / 2) / Math.max(1, zbyvaKol) > 1 ? 9 : 3) : 0
  const naArchu = hlidana && hlidana.strana === k ? s.salvy.filter(v => v.cil === hlidana.id && v.strana !== k && v.zbyva === 1).reduce((n, v) => n + v.n, 0) : 0
  /** po arše jdou všichni kromě lstivých, ti berou doprovod */
  const lov = (l: BLod, c: BLod): number => (c === hlidana && c.strana !== k && !c.civil && l.povaha !== 'lstiva' ? 2.4 : 1)
  /** rakety, které na cíl dopadnou v daném kole (letící i právě plánované) */
  const vlna = new Map<string, number>()
  const vk = (id: number, kolo: number): string => `${id}:${kolo}`
  for (const v of s.salvy) if (v.strana === k) vlna.set(vk(v.cil, v.zbyva), (vlna.get(vk(v.cil, v.zbyva)) ?? 0) + v.n)
  const obsazeno = new Set(zive(w).filter(l => l.stanice).map(klic))
  const naDraze = (kdo: typeof oni): number => kdo.filter(c => !c.civil && naOrbite(s, c)).length
  const jejichOrbita = naDraze(oni)
  const poOrbite = { n: 0 }
  const druhaStr: Str = k === 'my' ? 'oni' : 'my'

  for (const l of nasi) {
    const po = l.povaha ?? 'utocna', moje = s.salvy.filter(v => v.cil === l.id && v.strana !== k)
    const ted = moje.filter(v => v.zbyva === 1 && !shori(s, 1)), pak = moje.filter(v => v.zbyva === 2 && !shori(s, 2))
    const kroky = [...dosah(w, l).values()].filter(a => !obsazeno.has(klic(a.b)))
    if (!kroky.length) kroky.push({ b: { q: l.q, r: l.r, l: l.l }, cena: 0, smer: l.smer, z: null })
    const slaba = l.trup <= l.trupMax * 0.3
    const utika = !l.stanice && k === 'oni' && slaba && (po === 'opatrna' || po === 'lstiva') && nasi.length > 1
    let nej: { h: number; k: Krok; smer: number; akce: Akce; n?: [string, number] } | null = null

    const skody = (t: BLod, vl: typeof moje, clona = false): number => {
      if (!vl.length) return 0
      const o = new Obrana({ ...w, lode: w.lode.map(a => (a.id === l.id ? { ...t, clona } : a)) })
      return [...vl].sort((a, b) => b.n - a.n).reduce((n, v) => n + dopad(w, v, { ...t, clona }, o).poskozeni, 0)
    }
    // hrubý výběr míst, ať se podrobně počítá jen s těmi rozumnými
    const p = s.stred
    const misto = (b: Bod): number => {
      let h = 0
      const d = daleko(b, hlavni)
      h -= Math.abs(d - (l.civil ? 9 : utika ? 9 : DALKA[po])) * (l.civil || utika ? 0.8 : 0.35)
      if (!l.civil && naOrbite(s, b)) {
        // stačí jedna loď, aby ji druhá strana neměla sama
        h += poOrbite.n === 0 ? 1.2 + s.orbita[k] * 0.9 + s.orbita[druhaStr] * 2 + (k === s.utocnik ? 0.6 : 0) + (jejichOrbita ? 0.4 : 0) : 0.35
      }
      if (k === s.utocnik && zbyvaKol < 5) h -= vzdal(b, p) * 0.3
      if (l.civil || utika) h += vzdal(b, { q: 0, r: 0 }) * 0.5 * (k === 'my' ? (b.q + b.r / 2 < 0 ? 1 : 0) : (b.q + b.r / 2 > 0 ? 1 : 0))
      if (s.ukol.druh === 'prulom' && k === 'my') h += jedina === undefined ? (b.q + b.r / 2) * 0.8 : jedina === l.id ? Math.min(5, b.q + b.r / 2) * spech : -Math.max(0, vzdal(b, plan[jedina]?.kam ?? hlidana ?? b) - 2) * 0.6
      if (k === 'my' && s.bedny.some(a => a.q === b.q && a.r === b.r && a.l === b.l)) h += 1
      // vlastní výška proti cíli: tvrdší velitel hledá kleště
      if (styl.um > 0.7 && !l.civil) { const jini = nasi.filter(a => a !== l && plan[a.id]).map(a => plan[a.id].kam.l); if (jini.length && !jini.includes(b.l)) h += 0.35 }
      for (const a of nasi) if (a !== l && plan[a.id] && vzdal(plan[a.id].kam, b) === 0) h -= 1
      return h
    }
    const tlak = k === s.utocnik ? 1 + Math.max(0, 5 - zbyvaKol) * 0.08 : 1
    const uzky = kroky.map(a => ({ a, h: misto(a.b) - (styl.um > 0.5 ? skody({ ...l, ...a.b, smer: a.smer }, ted) * 0.5 : 0) })).sort((x, y) => y.h - x.h).slice(0, 16)
    for (const { a: kr } of uzky) {
      const zakladMista = misto(kr.b)
      for (let smer = 0; smer < 6; smer++) {
        if (!lzeNatocit(l, kr, smer)) continue
        const t: BLod = { ...l, ...kr.b, smer }
        const d1 = skody(t, ted), d2 = skody(t, pak)
        // energie: kdo na nás dosáhne
        let e = 0
        for (const c of oni) {
          if (c.civil || c.odvalena) continue
          const plani = znamy?.[c.id]?.akce
          if (plani) { if (plani.a === 'energie' && plani.cil === l.id) e += ranaEnergie(w, c, t).n; continue }
          const dd = daleko(c, t)
          if (dd <= 2) e += ranaEnergie(w, c, t).n * 0.7
          else if (dd <= 2 + pohybLodi(c)) e += c.energie * 0.18 * (['prid', 'zad'].includes(bokK(t, c)) ? 1 : 0.5)
        }
        // příď k silnému nepříteli je pozvánka
        let hrdlo = 0
        for (const c of oni) if (!c.civil && daleko(c, t) <= DOLET && ['prid', 'zad'].includes(bokK(t, c)) && !prekazka(w, c, t)) hrdlo += c.salva * 0.07
        const cenaRany = (n: number): number => n * (1.1 + 3 / Math.max(2, l.trup)) + (n >= l.trup ? 9 : 0)
        const obr = styl.um * (cenaRany(d1) + cenaRany(d2) * 0.35 + e + hrdlo)
        const base = zakladMista - obr + styl.sum * (r() - 0.5)
        const zkus = (akce: Akce, bonus: number, n?: [string, number]): void => {
          const h = base + bonus
          if ((!nej || h > nej.h) && lzeAkce(w, l, { kam: kr.b, smer, akce }) === null) nej = { h, k: kr, smer, akce, n }
        }
        zkus({ a: 'nic' }, 0)
        if (utika && naOkraji(s, kr.b)) zkus({ a: 'odlet' }, 4)
        if (l.civil) { if (s.ukol.druh === 'prulom' && kr.b.q + kr.b.r / 2 > 0 && naOkraji(s, kr.b)) zkus({ a: 'odlet' }, 20); continue }
        if (s.ukol.druh === 'prulom' && k === 'my' && (jedina === undefined || jedina === l.id) && kr.b.q + kr.b.r / 2 > 0 && naOkraji(s, kr.b)) zkus({ a: 'odlet' }, jedina === undefined ? 9 : 40)
        if (styl.um >= 0.4) {
          const ohrozeni = d1 + e
          if (ohrozeni > 0 && !l.stanice && l.odvaly > 0) {
            const od = { ...t, odvalena: true }, z1 = skody(od, ted)
            let z2 = 0
            for (const c of oni) if (znamy?.[c.id]?.akce.a === 'energie' || (!znamy && daleko(c, t) <= 2)) z2 += klin(od, c) === 'kryje' ? 0 : ranaEnergie(w, c, od).n * 0.7
            zkus({ a: 'odval' }, styl.um * (cenaRany(d1) - cenaRany(z1) + e - z2 - cenaRany(d2) * 0.4) - (l.odvaly > 1 ? 1 : 1.6))
          }
          // stít se vedle archy a přidat jí svou obranu
          if (naArchu > 0 && hlidana && l !== hlidana && daleko(plan[hlidana.id]?.kam ?? hlidana, kr.b) <= 1) zkus({ a: 'clona' }, styl.um * (Math.min(naArchu, l.po * 1.5) * 1.1 + cenaRany(d1) - cenaRany(skody(t, ted, true))))
          if (d1 > 0) {
            const sousede = nasi.filter(a => a !== l && plan[a.id] && daleko(plan[a.id].kam, kr.b) <= 1).length
            zkus({ a: 'clona' }, styl.um * (cenaRany(d1) - cenaRany(skody(t, ted, true))) + sousede * 0.3)
            if (l.navnady > 0) zkus({ a: 'navnada' }, styl.um * (cenaRany(d1) - cenaRany(skody(t, [...ted].sort((a, b) => b.n - a.n).slice(1)))) - 0.6)
          }
          // rušení pro kamaráda, na kterého něco letí
          for (const c of nasi) {
            const na = s.salvy.filter(v => v.cil === c.id && v.strana !== k && v.zbyva === 1).sort((a, b) => b.n - a.n)[0]
            const kde = plan[c.id]?.kam ?? c
            if (na && (c !== l) && daleko(kr.b, kde) <= 3) zkus({ a: 'rusit', koho: c.id }, styl.um * Math.min(3, na.n * 0.35))
          }
          if (l.opravy > 0 && (l.trup <= l.trupMax * 0.6 || l.poruchy.length > 1)) zkus({ a: 'oprava' }, l.trupMax * 0.2 * 0.55 + l.poruchy.length * 0.8)
        }
        for (const c of oni) {
          if (c.civil && bojovi.length && hlidana !== c) continue
          // loď, kterou máme dostat celou, se nedorazí: od půlky trupu už jen výzva
          const setrit = k === 'my' && s.ukol.druh === 'zajeti' && s.ukol.lod === c.id
          const dd = daleko(kr.b, c)
          if (dd <= DOLET && l.munice > 0 && !(setrit && c.trup <= c.trupMax * 0.55)) {
            const n = raketNa(t, c), kol = letKol(kr.b, c), je = vlna.get(vk(c.id, kol)) ?? 0
            const cizi = nasi.filter(a => a !== l && !plan[a.id] && c === hlavni).reduce((m, a) => m + a.salva * 0.6, 0)
            const pr = prekazkaRaket(w, kr.b, c), kl = klin({ ...c, odvalena: false }, kr.b)
            const u = shoriOdpal(kol) || pr === 'planeta' || kl === 'kryje' ? 0 : pr ? 0.5 : 1
            const bk = bokK(c, kr.b), krat = bk === 'levy' || bk === 'pravy' ? 1 : 1 + styl.um * 0.7
            const celkem = (je + cizi + n) * u, projde = Math.max(0, celkem - c.po - (krat > 1 ? 0 : c.stit))
            const podil = projde / Math.max(1, celkem)
            const bezKlinu = kol === 1 && (c.odvaly < 1) ? 1.35 : 1
            const h = bezKlinu * tlak * n * u * (0.12 + podil * krat) * (0.7 + cena(c) * 0.35) * (c === hlavni ? 1.25 : 1) * (kol === 2 ? 0.8 : 1) * (l.munice <= 2 ? 0.8 : 1) * (lov(l, c))
            zkus({ a: 'salva', cil: c.id }, h, [vk(c.id, kol), n])
            if (l.plosiny > 0 && je + n + l.salva > c.po) zkus({ a: 'plosiny', cil: c.id }, h * 1.6 - 0.5, [vk(c.id, kol), n + l.salva])
          }
          const re = ranaEnergie(w, t, c)
          if (re.n > 0 && !(setrit && re.n * 2 >= c.trup)) zkus({ a: 'energie', cil: c.id }, re.n * (znamy ? 1.25 : 0.95) * (0.7 + cena(c) * 0.3) + (re.n >= c.trup ? 5 : 0))
          if (styl.um > 0.5 && vzdaSe({ ...w, lode: w.lode.map(a => (a.id === l.id ? t : a)) }, t, c)) zkus({ a: 'vyzva', cil: c.id }, setrit ? 30 : k === 'my' ? 6 : 4)
        }
      }
    }
    const n = nej as { k: Krok; smer: number; akce: Akce; n?: [string, number] } | null
    if (!n) continue
    plan[l.id] = { kam: n.k.b, smer: n.smer, akce: n.akce }
    obsazeno.add(klic(n.k.b))
    if (n.n) vlna.set(n.n[0], (vlna.get(n.n[0]) ?? 0) + n.n[1])
    if (naOrbite(s, n.k.b)) poOrbite.n++
  }
  return plan
}

/** nejjednodušší hráč: každá loď letí k nejbližšímu nepříteli a střílí, co má */
export function poslatProtiSobe(s: Bitva, k: Str): Tahy {
  const plan: Tahy = {}, obs = new Set(zive(s).filter(l => l.stanice).map(klic))
  for (const l of zive(s, k)) {
    const c = zive(s).filter(a => a.strana !== k).sort((a, b) => daleko(l, a) - daleko(l, b))[0]
    if (!c) break
    const kr = [...dosah(s, l).values()].filter(a => !obs.has(klic(a.b))).sort((a, b) => daleko(a.b, c) - daleko(b.b, c) || a.cena - b.cena)[0]
    if (!kr) continue
    obs.add(klic(kr.b))
    const t = { ...l, ...kr.b, smer: kr.smer }, blizko = daleko(kr.b, c) <= 2
    const akce: Akce = l.civil ? { a: 'nic' } : blizko ? { a: 'energie', cil: c.id } : l.munice > 0 && daleko(t, c) <= DOLET ? { a: 'salva', cil: c.id } : { a: 'nic' }
    plan[l.id] = { kam: kr.b, smer: kr.smer, akce }
  }
  return plan
}
export { SMERY }
