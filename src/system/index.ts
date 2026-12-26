/**
 * Plavba systémem (docs/SYSTEM.md). Čisté funkce: stav se nemění, vrací se nový; stejný stav dá vždy stejnou hodinu.
 *
 * Hodina: soupeř rozhodne z toho, co vidí → 24 kroků letu → po každém kroku světlo, střety, miny, Majáky → doplňování a zavírání Majáků.
 * Když se dvě uskupení střetnou, zbytek hodiny letí setrvačností a stav čeká na výsledek bitvy (`stret`).
 */
import { nahoda, smichej } from '../jadro/nahoda'
import type { Strana, Vec3 } from '../jadro/typy'
import { DT, KROKU, MINY, NABOJE, NAHOZENI, HONIC_PRELETEL, HONIC_SLEPY, HONIC_UHNUL, ODRIZNUTI, PALIVO, RYCHLOST, SOUPER, STRET } from './cisla'
import { noveUskupeni, SESTAVA_PRO, sila, svazySoupere } from './flotily'
import { chciRychlost, jeUTelesa, krok, zrychleni, type Okoli } from './pohyb'
import { predpoved } from './predpoved'
import { najdiSablonu } from './sablony'
import { komentar, premyslej, zalozMysl } from './souper'
import { dalkaStretu, konec, popisStretu, uklid, vyhnoutStretu, vysledekStretu, zadaniStretu } from './stret'
import { odhadPolohy, prectiSvetlo, zapisStopu } from './svetlo'
import type { Kontakt, RizeniSystemu, RozkazPlavby, StavSystemu, Teleso, UdalostPlavby, Uskupeni, ZaznamHodiny } from './typy'
import { delka, minus, nejbliz, odUsecky, plus, vzdal } from './vektor'
import { HLAVNI_SILY, klicKlidu, kopie, type StavPlavby } from './vnitrek'

export * from './cisla'
export { nejpomalejsi, zrychleni } from './pohyb'
export { dalkaVideni, kdyMeUvidi, odhadPolohy, pocetLodi } from './svetlo'
export { RUCNI, TYPY, najdiSablonu, vygeneruj, type Sablona, type TypSystemu } from './sablony'
export { PREDPOVED_HODIN, predpoved, type Predpoved } from './predpoved'
export { dostizeni, lhutaJeKonec, vychodiska, zacaliNasDohanet, type Vychodisko } from './vychodiska'
export { bezBoje, PREVAHA, prevaha, reakceSlabeho } from './stret'
export type { StavPlavby } from './vnitrek'

export const MAX_USKUPENI = 4
/** ocel sebraná v systému; patří do skladu, až flotila projde */
export const sebranaOcel = (s: StavSystemu) => (s as StavPlavby).vnitrek?.ocel ?? 0
export const padliVelitele = (s: StavSystemu) => (s as StavPlavby).vnitrek?.padli ?? []
/** O kolik se morálka hráče posune v každé bitvě tohoto systému. */
export const sMoralkou = (s: StavSystemu, o: number): StavSystemu => { const k = kopie(s); k.vnitrek.moralka = Math.round(o); return k }
/** Kolik lodí se po střetu dá zachránit, když uskupení příští hodinu nesáhne na motory (rozkaz null nebo tiše). */
export const cekajiCluny = (s: StavSystemu, uskupeni: string): number => { const c = (s as StavPlavby).vnitrek?.cluny?.find((x) => x.uskupeni === uskupeni && x.do === s.hodina); return c ? Object.values(c.svazy).reduce((a, n) => a + n, 0) : 0 }
/** Rozhodnutí o člunech hned po střetu: sebrat lodě teď, nebo je nechat být. Podruhé už se nevrátí nic. */
export function poberCluny(s: StavSystemu, uskupeni: string, sebrat: boolean): StavSystemu {
  if (!cekajiCluny(s, uskupeni)) return s
  const n = kopie(s as StavPlavby), c = n.vnitrek.cluny!.find((x) => x.uskupeni === uskupeni && x.do === n.hodina)!
  if (sebrat) for (const x of n.uskupeni.find((u) => u.id === uskupeni)?.svazy ?? []) x.lodi += Math.min(c.svazy[x.id] ?? 0, x.maxLodi - x.lodi)
  n.vnitrek.cluny = n.vnitrek.cluny!.filter((x) => x !== c)
  return n
}
/** Maják, kterým se dá odletět dál; ten, kterým flotila přiletěla, se nepočítá. */
const jeVychod = (s: StavSystemu, t: Teleso) => t.druh === 'majak' && !!t.vede && t.id !== (s as StavPlavby).vnitrek?.vstup
export const vychody = (s: StavSystemu): Teleso[] => s.telesa.filter((t) => jeVychod(s, t))

const ozbrojene = (u: Uskupeni) => u.svazy.some((x) => x.lodi > 0 && x.trida !== 'transporty')
const mezMin = (x: number) => Math.max(0, Math.min(100, x))

function novy(o: Parameters<RizeniSystemu['novy']>[0]): StavSystemu {
  const m = najdiSablonu(o.sablona, o.seed, o.obtiznost), r = nahoda(smichej(o.seed, 5)), ob = SOUPER[o.obtiznost]
  const flotila = o.flotila.filter((x) => x.lodi > 0).map((x) => ({ ...x, vylepseni: x.vylepseni.slice() })), hracova = Math.max(1, sila(flotila))
  const obsazena = new Set(flotila.map((x) => x.jmeno))
  const hlavni = noveUskupeni({ id: 'h1', strana: 'hrac', jmeno: 'Flotila', svazy: flotila, poloha: m.start.poloha, rychlost: m.start.rychlost, palivo: mezMin(o.palivo ?? PALIVO.start), naboje: mezMin(o.naboje ?? NABOJE.start) })
  let zadani = m.souper
  // lehčí obtížnost ubere nejslabší uskupení, těžší přidá obchůzku u hlídaného Majáku
  if (ob.navic < 0 && zadani.length > 2) { const n = zadani.slice().sort((a, b) => a.dil - b.dil)[0]; zadani = zadani.filter((x) => x !== n) }
  const cizi = zadani.map((z): Uskupeni => {
    const svazy = svazySoupere(z.id, z.slozeni, z.dil * hracova * ob.sila, z.kdo, z.zkusenost ?? 1, obsazena, r)
    if (z.velitel) { svazy[0].velitel = z.velitel; svazy[0].jmeno = z.jmeno }
    if (z.vlajkova) svazy[0].vlajkova = true
    return noveUskupeni({ id: z.id, strana: 'souper', jmeno: z.jmeno, svazy, poloha: z.poloha, rychlost: z.rychlost ?? [0, 0, 0], sestava: SESTAVA_PRO[z.slozeni], tise: !!z.tise, rozkaz: z.tise ? { typ: 'tise' } : null })
  })
  const s: StavPlavby = {
    verze: 1, seed: o.seed, obtiznost: o.obtiznost, id: o.sablona, jmeno: m.jmeno, misto: m.misto, hodina: 0, lhuta: m.lhuta,
    telesa: m.telesa, uskupeni: [hlavni, ...cizi], miny: m.miny.map((x, i) => ({ id: `m${i + 1}`, odhalene: false, ...x })),
    kontakty: { hrac: [], souper: [] }, stret: null, proslo: [], konec: null,
    vnitrek: {
      stopy: {}, videnoOd: {}, klid: {}, fronta: [], zaklad: {}, typ: m.typ, dohled: m.dohled, ocel: 0, citac: m.miny.length, vstup: m.vstup, padli: [], hlavniSily: false, moralka: 0, misto: m.misto,
      mysl: { umysl: {}, polozilMiny: [], poslani: Object.fromEntries(zadani.map((z) => [z.id, { povaha: z.povaha, ukol: z.ukol, misto: z.misto ?? null, trasa: z.trasa ?? [], bod: 0 }])) },
    },
  }
  for (const u of s.uskupeni) { s.vnitrek.zaklad[u.id] = sila(u.svazy); zapisStopu(s.vnitrek.stopy, u.id, 0, u.poloha, u.rychlost, u.tise ? -1 : 0) }
  prectiSvetlo(s, 'hrac', 0, true); prectiSvetlo(s, 'souper', 0, true)
  s.vnitrek.mysl = zalozMysl(s, 'souper', Object.fromEntries(zadani.map((z) => [z.id, z.povaha])))
  return s
}

const nahrad = (s: StavSystemu, id: string, f: (u: Uskupeni) => Uskupeni): StavSystemu => ({ ...s, uskupeni: s.uskupeni.map((u) => (u.id === id ? f(u) : u)) })
/** Rozkaz s neznámým cílem nebo tělesem se nezapíše. */
function platny(s: StavSystemu, u: Uskupeni, r: RozkazPlavby): boolean {
  if ('teleso' in r) { const t = s.telesa.find((x) => x.id === r.teleso); return !!t && (r.typ !== 'majak' || jeVychod(s, t)) }
  if (r.typ === 'stret' || r.typ === 'vyhnout') { const id = r.typ === 'stret' ? r.cil : r.koho; return s.kontakty[u.strana].some((k) => k.id === id) }
  if (r.typ === 'miny') return u.naboje >= NABOJE.miny
  return r.typ !== 'let' || r.kam.every(Number.isFinite)
}
function rozkaz(s: StavSystemu, id: string, r: RozkazPlavby | null): StavSystemu {
  const u = s.uskupeni.find((x) => x.id === id)
  if (!u || (r && !platny(s, u, r))) return s
  return nahrad(s, id, (x) => ({ ...x, rozkaz: r, tise: r?.typ === 'tise' }))
}
function rozdel(stav: StavSystemu, id: string, svazy: string[]): StavSystemu | null {
  const puvodni = stav.uskupeni.find((x) => x.id === id), jdou = new Set(svazy)
  if (!puvodni || stav.stret || stav.uskupeni.filter((x) => x.strana === puvodni.strana).length >= MAX_USKUPENI) return null
  const nove = puvodni.svazy.filter((x) => jdou.has(x.id)), zbytek = puvodni.svazy.filter((x) => !jdou.has(x.id))
  if (!nove.length || !zbytek.length) return null
  const s = kopie(stav), u = s.uskupeni.find((x) => x.id === id)!, v = s.vnitrek
  let c = 2
  while (s.uskupeni.some((x) => x.id === (u.strana === 'hrac' ? `h${c}` : `${id}-${c}`))) c++
  const nid = u.strana === 'hrac' ? `h${c}` : `${id}-${c}`
  const vedouci = nove.slice().sort((a, b) => sila([b]) - sila([a]))[0]
  s.uskupeni.splice(s.uskupeni.indexOf(u) + 1, 0, { ...structuredClone(u), id: nid, jmeno: vedouci.jmeno, svazy: structuredClone(nove) })
  u.svazy = u.svazy.filter((x) => !jdou.has(x.id))
  v.stopy[nid] = structuredClone(v.stopy[id])
  if (v.mysl.poslani[id]) v.mysl.poslani[nid] = structuredClone(v.mysl.poslani[id])
  const cely = v.zaklad[id] ?? sila(puvodni.svazy), dil = sila(nove) / Math.max(0.01, sila(puvodni.svazy))
  v.zaklad[id] = cely * (1 - dil); v.zaklad[nid] = cely * dil
  for (const [k, kdy] of Object.entries(v.klid)) { const [h, c2] = k.split('|'); if (h === id) v.klid[klicKlidu(nid, c2)] = kdy; if (c2 === id) v.klid[klicKlidu(h, nid)] = kdy }
  return s
}
function spoj(stav: StavSystemu, a: string, b: string): StavSystemu | null {
  const x = stav.uskupeni.find((u) => u.id === a), y = stav.uskupeni.find((u) => u.id === b)
  if (!x || !y || a === b || x.strana !== y.strana || stav.stret || vzdal(x.poloha, y.poloha) > 0.8 || delka(minus(x.rychlost, y.rychlost)) > 1.5) return null
  const s = kopie(stav), vlajka = y.svazy.some((z) => z.vlajkova), [kam, co] = vlajka ? [b, a] : [a, b]
  const u = s.uskupeni.find((z) => z.id === kam)!, w = s.uskupeni.find((z) => z.id === co)!, k = sila(w.svazy) / Math.max(0.01, sila(w.svazy) + sila(u.svazy))
  u.palivo += (w.palivo - u.palivo) * k; u.naboje = Math.round(u.naboje + (w.naboje - u.naboje) * k); u.rychlost = plus(u.rychlost, minus(w.rychlost, u.rychlost), k)
  u.svazy = [...u.svazy, ...w.svazy]; u.rozhazene = Math.max(u.rozhazene, w.rozhazene)
  s.vnitrek.zaklad[kam] = (s.vnitrek.zaklad[kam] ?? 0) + (s.vnitrek.zaklad[co] ?? 0)
  s.uskupeni = s.uskupeni.filter((z) => z.id !== co)
  uklid(s)
  return s
}

function soupertah(s0: StavPlavby): StavPlavby {
  let s = s0
  const p = premyslej(s, 'souper', s.vnitrek.mysl)
  s.vnitrek.mysl = p.mysl
  for (const [id, sestava] of Object.entries(p.sestavy)) { const u = s.uskupeni.find((x) => x.id === id && x.strana === 'souper'); if (u) u.sestava = sestava }
  for (const d of p.rozdel) s = (rozdel(s, d.uskupeni, d.svazy) as StavPlavby | null) ?? s
  for (const [a, b] of p.spoj) s = (spoj(s, a, b) as StavPlavby | null) ?? s
  for (const u of s.uskupeni) if (u.strana === 'souper') {
    // odštěpek poslouchá rozkaz původního uskupení, dokud nedostane vlastní
    const r = Object.hasOwn(p.rozkazy, u.id) ? p.rozkazy[u.id] : u.rozkaz
    u.rozkaz = r && platny(s, u, r) ? r : null
    if (s.vnitrek.honic?.id === u.id) u.rozkaz = honi(s, u, s.vnitrek.honic)
    u.tise = u.rozkaz?.typ === 'tise'
  }
  return s
}
// vektory se nikdy nepřepisují na místě, takže stačí mělká kopie
const opis = (k: Kontakt[]): Kontakt[] => k.map((x) => ({ ...x }))
/** Pronásledovatel to vzdal: přestane hořet i střílet a letí pryč. */
function pustNas(s: StavPlavby) {
  const h = s.vnitrek.honic, u = s.uskupeni.find((x) => x.id === h?.id), p = h && s.vnitrek.mysl.poslani[h.id]
  if (h) h.vzdal = true
  if (u) u.rozkaz = null
  if (p) p.ukol = 'ustup'
}
/** Pronásledovatel z přeletu nespekuluje: koho vidí, za tím letí naplno; kdo mu za planetou zatočí, zmizí na dvě hodiny nebo kolem koho prosviští, toho nechá být. */
function honi(s: StavPlavby, u: Uskupeni, h: NonNullable<StavPlavby['vnitrek']['honic']>): RozkazPlavby | null {
  if (s.hodina < h.od) return { typ: 'tise' }
  const vidi = s.kontakty.souper.find((k) => !k.ztraceny), ven = vychody(s).at(-1)
  h.slepy = vidi ? 0 : (h.slepy ?? 0) + 1
  // vlastní oči: jak daleko od nás podle posledního světla je
  const d = vidi ? vzdal(odhadPolohy(vidi), u.poloha) : Infinity, preletel = !!h.blizko && d > HONIC_PRELETEL.pryc
  if (d < HONIC_PRELETEL.blizko) h.blizko = true
  if (h.slepy >= HONIC_SLEPY || preletel) pustNas(s)
  if (h.vzdal || u.palivo <= 5) return null
  // koho nevidí, za tím letí dál, jako by se nic nestalo
  const kde = vidi ?? s.kontakty.souper[0]
  return kde ? { typ: 'stret', cil: kde.id } : ven ? { typ: 'let', kam: ven.poloha, rychlost: 6 } : null
}
const chceBoj = (s: StavPlavby, u: Uskupeni) => {
  if (!ozbrojene(u)) return false
  if (u.rozkaz?.typ === 'stret') return true
  // kdo hlídá nebo loví, střílí po každém, kdo mu vlétne do cesty; poražený, návnada a kdo uhýbá, se bijí jen z donucení
  const ukol = u.strana === 'souper' ? s.vnitrek.mysl.poslani[u.id]?.ukol : undefined
  return !!ukol && ukol !== 'ustup' && ukol !== 'navnada' && u.rozkaz?.typ !== 'vyhnout'
}

/** U Majáku a stanice překáží jen ten, kdo se chce bít: poražený ani ten, s kým právě skončil boj, práci nezastaví. */
const nepritel = (s: StavPlavby, u: Uskupeni, p: Vec3) => s.uskupeni.some((x) => x.strana !== u.strana && vzdal(x.poloha, p) < 2 && chceBoj(s, x) && (s.vnitrek.klid[u.strana === 'hrac' ? klicKlidu(u.id, x.id) : klicKlidu(x.id, u.id)] ?? -1) <= s.hodina)

function hodina(stav: StavSystemu): ZaznamHodiny {
  const pred = stav
  let s = kopie(stav)
  if (s.konec || s.stret) return { pred, po: s, drahy: Object.fromEntries(s.uskupeni.map((u) => [u.id, [u.poloha]])), kontakty: [s.kontakty.hrac], udalosti: [] }
  const h0 = s.hodina, udalosti: UdalostPlavby[] = []
  const honil = !s.vnitrek.honic?.vzdal
  s = soupertah(s)
  const vn = s.vnitrek, r = nahoda(smichej(s.seed, h0 * 7919 + 3))
  const drahy: Record<string, Vec3[]> = Object.fromEntries(s.uskupeni.map((u) => [u.id, [u.poloha]])), kontakty: Kontakt[][] = [opis(s.kontakty.hrac)]
  const okoli = (u: Uskupeni): Okoli => ({
    telesa: s.telesa, ostre: vn.mysl.poslani[u.id]?.povaha === 'ragna',
    cil: (id) => { const k = s.kontakty[u.strana].find((x) => x.id === id); return k ? { poloha: odhadPolohy(k), rychlost: k.rychlost } : null },
    hrozby: () => s.kontakty[u.strana].map((k) => ({ poloha: odhadPolohy(k), rychlost: k.rychlost })),
  })
  const stal = new Map(s.uskupeni.map((u) => [u.id, s.telesa.filter((t) => vzdal(t.poloha, u.poloha) <= t.polomer + 0.7 && delka(u.rychlost) <= 1.2).map((t) => t.id)]))
  const hori = new Set<string>(), vBoji = new Set<string>(), uMola: Record<string, number> = {}, vPoli = new Set<string>()

  for (let i = 1; i <= KROKU; i++) {
    const t = h0 + i * DT, odkud = new Map<string, Vec3>()
    for (const u of s.uskupeni) {
      odkud.set(u.id, u.poloha)
      const a = zrychleni(u), tah = krok(u, vBoji.has(u.id) ? null : chciRychlost(u, u.rozkaz, a, okoli(u)), a)
      if (tah > 0.05) hori.add(u.id)
      zapisStopu(vn.stopy, u.id, t, u.poloha, u.rychlost, vBoji.has(u.id) ? 1 : u.tise ? -1 : tah)
      drahy[u.id].push(u.poloha)
      if (u.rozkaz?.typ === 'doplnit') { const x = s.telesa.find((y) => y.id === (u.rozkaz as { teleso: string }).teleso); if (x && jeUTelesa(u, x)) uMola[u.id] = (uMola[u.id] ?? 0) + DT }
      if (i === KROKU / 2 && u.rozkaz?.typ === 'miny' && u.naboje >= NABOJE.miny && !vBoji.has(u.id)) {
        u.naboje -= NABOJE.miny
        s.miny.push({ id: `m${++vn.citac}`, strana: u.strana, poloha: u.poloha, polomer: MINY.polomer, sila: 1, odhalene: false })
        if (u.strana === 'hrac') u.rozkaz = null
      }
    }
    for (const z of prectiSvetlo(s, 'hrac', t)) udalosti.push(z.co === 'ztracen' ? { typ: 'ztracen', t, id: z.id } : { typ: 'kontakt', t, id: z.id, novy: z.co === 'novy' })
    const cekal = vn.honic && !vn.honic.vzdal && h0 >= vn.honic.od ? s.kontakty.souper.map((k) => ({ id: k.id, kde: plus(odhadPolohy(k), k.rychlost, DT) })) : []
    prectiSvetlo(s, 'souper', t)
    for (const c of cekal) { const k = s.kontakty.souper.find((x) => x.id === c.id); if (k && vzdal(odhadPolohy(k), c.kde) > HONIC_UHNUL) pustNas(s) }
    miny(s, odkud, vPoli, r, t, udalosti)
    stretni(s, odkud, vBoji, t, udalosti)
    // Majáky
    for (const u of [...s.uskupeni]) if (u.strana === 'hrac' && u.rozkaz?.typ === 'majak' && !vBoji.has(u.id)) {
      const m = s.telesa.find((x) => x.id === (u.rozkaz as { teleso: string }).teleso)
      if (m?.drzi === 'souper') {
        const u0 = u.id, dela = vzdal(u.poloha, m.poloha) <= m.polomer + 0.7 && delka(u.rychlost) <= 1.2 && ozbrojene(u) && !nepritel(s, u, m.poloha)
        const cas = dela ? (vn.nahazuje?.[u0] ?? 0) + DT : 0
        vn.nahazuje = { ...vn.nahazuje, [u0]: cas }
        if (cas < NAHOZENI) continue
        m.drzi = null
        udalosti.push({ typ: 'zprava', t, kdo: 'varga', text: `${m.jmeno} svítí. Projít se dá hned.` })
      }
      if (!m || !jeVychod(s, m) || vzdal(u.poloha, m.poloha) > m.polomer + 0.4 || delka(u.rychlost) > RYCHLOST.majak * 1.05) continue
      s.proslo.push(u.id)
      ;(vn.prosle ??= []).push(structuredClone(u)); vn.vychod = m.id
      s.uskupeni = s.uskupeni.filter((x) => x !== u)
      udalosti.push({ typ: 'prosel', t, uskupeni: u.id, majak: m.id })
    }
    kontakty.push(opis(s.kontakty.hrac))
  }
  uklid(s)
  s.hodina = h0 + 1
  // kdo hodinu nesáhl na motory, nabere sběrači trochu paliva: na suchu se nezůstává navždy
  for (const u of s.uskupeni) if (!hori.has(u.id) && u.palivo < PALIVO.sberaceDo) u.palivo = Math.min(PALIVO.sberaceDo, u.palivo + PALIVO.sberace)
  for (const c of vn.cluny ?? []) {
    const u = s.uskupeni.find((x) => x.id === c.uskupeni)
    if (!u || c.do !== h0 || hori.has(u.id) || vBoji.has(u.id)) continue
    let n = 0
    for (const x of u.svazy) { const k = Math.min(c.svazy[x.id] ?? 0, x.maxLodi - x.lodi); x.lodi += k; n += k }
    if (n) udalosti.push({ typ: 'zprava', t: s.hodina, kdo: 'haas', text: `Čluny máme uvnitř. K tomu ${n} ${n === 1 ? 'loď' : n < 5 ? 'lodě' : 'lodí'}, které ještě poletí.` })
  }
  vn.cluny = (vn.cluny ?? []).filter((c) => c.do > h0 || c.do === s.hodina)
  if (honil && vn.honic?.vzdal) udalosti.push({ typ: 'zprava', t: s.hodina, kdo: 'reyes', text: 'Ztratili nás a otáčejí to. K Majáku je volno.' })
  poHodine(s, stal, uMola, udalosti)
  return { pred, po: s, drahy, kontakty, udalosti }
}

function stretni(s: StavPlavby, odkud: Map<string, Vec3>, vBoji: Set<string>, t: number, udalosti: UdalostPlavby[]) {
  for (const h of s.uskupeni) if (h.strana === 'hrac' && !vBoji.has(h.id)) for (const c of s.uskupeni) {
    if (c.strana !== 'souper' || vBoji.has(c.id) || vBoji.has(h.id)) continue
    // po střetu se dvojice chvíli míjí; když ale hráč výslovně chce znovu a svazy má srovnané, má po čem střílet
    if ((s.vnitrek.klid[klicKlidu(h.id, c.id)] ?? -1) > s.hodina && !(h.rozkaz?.typ === 'stret' && h.rozkaz.cil === c.id && h.rozhazene === 0)) continue
    const p = minus(odkud.get(h.id)!, odkud.get(c.id)!), v = minus(h.rychlost, c.rychlost), n = nejbliz(p, v, DT)
    if (n.d > dalkaStretu(delka(v)) || (!chceBoj(s, h) && !chceBoj(s, c))) continue
    const st = popisStretu(s, h, c, plus(plus(odkud.get(c.id)!, c.rychlost, n.t), plus(p, v, n.t), 0.5), t)
    vBoji.add(h.id); vBoji.add(c.id)
    if (s.stret) s.vnitrek.fronta.push(st)
    else s.stret = st
    udalosti.push({ typ: 'stret', t, stret: st })
  }
}
function miny(s: StavPlavby, odkud: Map<string, Vec3>, vPoli: Set<string>, r: () => number, t: number, udalosti: UdalostPlavby[]) {
  for (const m of s.miny) for (const u of s.uskupeni) {
    if (u.strana === m.strana) continue
    const { d } = odUsecky(m.poloha, odkud.get(u.id)!, u.poloha)
    if (!m.odhalene && d < m.polomer + MINY.dohled && u.svazy.some((x) => x.trida === 'stihaci' || x.trida === 'fregaty')) { m.odhalene = true; if (u.strana === 'hrac') udalosti.push({ typ: 'zprava', t, kdo: 'reyes', text: 'Před námi je minové pole. Teď o něm víme.' }) }
    const klic = `${m.id}|${u.id}`
    if (d > m.polomer || vPoli.has(klic)) continue
    vPoli.add(klic)
    const kryti = u.svazy.some((x) => x.trida === 'fregaty') ? 0.5 : 1
    let ztraty = 0
    for (const x of u.svazy) {
      const dil = m.sila * MINY.ztraty * kryti * (0.6 + 0.8 * r()), n = Math.min(x.lodi - (x.vlajkova ? 1 : 0), Math.floor(x.lodi * dil + r()))
      x.lodi -= n; ztraty += n
    }
    u.svazy = u.svazy.filter((x) => x.lodi > 0)
    m.sila = +(m.sila * 0.5).toFixed(2); m.odhalene = true
    if (u.strana === 'hrac' || s.kontakty.hrac.some((k) => k.id === u.id && !k.ztraceny)) udalosti.push({ typ: 'miny', t, uskupeni: u.id, ztraty })
  }
  s.miny = s.miny.filter((m) => m.sila >= 0.2)
  if (s.uskupeni.some((u) => !u.svazy.length)) { s.uskupeni = s.uskupeni.filter((u) => u.svazy.length > 0); uklid(s) }
}

function poHodine(s: StavPlavby, stal: Map<string, string[]>, uMola: Record<string, number>, udalosti: UdalostPlavby[]) {
  const t = s.hodina, zprava = (kdo: string, text: string) => udalosti.push({ typ: 'zprava', t, kdo, text })
  for (const u of s.uskupeni) {
    if (u.rozhazene > 0 && s.stret?.hrac !== u.id && s.stret?.souper !== u.id) u.rozhazene--
    const x = u.rozkaz?.typ === 'doplnit' ? s.telesa.find((y) => y.id === (u.rozkaz as { teleso: string }).teleso) : undefined, cas = uMola[u.id] ?? 0
    if (x && cas > 0.05 && !(x.drzi && x.drzi !== u.strana && nepritel(s, u, x.poloha))) {
      if (x.druh === 'stanice' && x.drzi !== u.strana) x.drzi = u.strana
      const z = x.zasoby ?? {}
      const vem = (co: 'palivo' | 'naboje', chybi: number, zaHodinu: number) => { const n = Math.min(z[co] ?? 0, Math.max(0, chybi), zaHodinu * cas); if (z[co]) z[co] = +(z[co]! - n).toFixed(1); return n }
      const p = vem('palivo', u.maxPalivo - u.palivo, PALIVO.zaHodinu), n = vem('naboje', u.maxNaboje - u.naboje, NABOJE.zaHodinu), oceli = u.strana === 'hrac' ? z.ocel ?? 0 : 0
      u.palivo += p; u.naboje += n; s.vnitrek.ocel += oceli
      if (oceli) z.ocel = 0
      if (u.strana === 'hrac' && p + n + oceli > 0) udalosti.push({ typ: 'doplneno', t, uskupeni: u.id, teleso: x.id })
      if (p + n < 0.5) u.rozkaz = null
    }
    for (const m of s.telesa) {
      if (!jeVychod(s, m) || !stal.get(u.id)?.includes(m.id) || vzdal(m.poloha, u.poloha) > m.polomer + 0.7 || delka(u.rychlost) > 1.2 || !ozbrojene(u) || nepritel(s, u, m.poloha)) continue
      if (u.strana === 'souper' && m.drzi !== 'souper') { m.drzi = 'souper'; zprava('reyes', `${m.jmeno} zhasl. Někdo ho zavřel.`) }
    }
  }
  if (s.hodina === s.lhuta && !s.vnitrek.hlavniSily && s.uskupeni.some((u) => u.strana === 'hrac')) hlavniSily(s, zprava)
  for (const u of s.uskupeni) if (u.strana === 'souper') { const kdo = u.svazy.find((x) => x.velitel)?.velitel, text = kdo ? komentar(s, kdo) : null; if (text) { zprava(kdo!, text); break } }
  if (!s.uskupeni.some((u) => u.strana === 'hrac')) konec(s)
  else if (s.hodina >= s.lhuta + ODRIZNUTI && !s.stret) konec(s, 'odrizli')
}
/** Po lhůtě přiletí za hráčem to, čemu se nedá utéct silou. */
function hlavniSily(s: StavPlavby, zprava: (kdo: string, text: string) => void) {
  const v = s.vnitrek, brana = s.telesa.find((t) => t.id === v.vstup) ?? s.telesa[0], id = HLAVNI_SILY
  const nasi = s.uskupeni.filter((u) => u.strana === 'hrac').flatMap((u) => u.svazy), obsazena = new Set(s.uskupeni.flatMap((u) => u.svazy.map((x) => x.jmeno)))
  v.hlavniSily = true
  s.uskupeni.push(noveUskupeni({ id, strana: 'souper', jmeno: 'Hlavní síly', svazy: svazySoupere(id, 'linie', 1.7 * Math.max(1, sila(nasi)) * SOUPER[s.obtiznost].sila, 'prstenec', 2, obsazena, nahoda(smichej(s.seed, 77))), poloha: brana.poloha, sestava: SESTAVA_PRO.linie }))
  v.zaklad[id] = sila(s.uskupeni[s.uskupeni.length - 1].svazy)
  v.mysl.poslani[id] = { povaha: 'krahe', ukol: 'lovi', misto: null, trasa: [], bod: 0 }
  zapisStopu(v.stopy, id, s.hodina, brana.poloha, [0, 0, 0], 1)
  zprava('reyes', 'Za námi se otevřel průchod. Letí hlavní síly a neletí na návštěvu.')
}

export function vytvorSystem(): RizeniSystemu {
  return {
    novy, rozkaz, predpoved, rozdel, spoj, hodina, zadaniStretu, vyhnoutStretu, vysledekStretu,
    sestava: (s, id, sestava) => nahrad(s, id, (u) => ({ ...u, sestava })),
  }
}

