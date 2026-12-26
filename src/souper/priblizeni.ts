/** Začátek volné bitvy: rozestavení soupeře, průzkum, výšky a miny, než flotily doletí na dostřel. */
import { TRIDY, VYSKA_HLADINY, VYZBROJ } from '../jadro/data'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
import { orizniKam } from '../jadro/geometrie'
import { rozestav, type Rozestaveni } from '../jadro/rozestaveni'
import { rozestavPodle, rozkazySestavy } from '../jadro/sestavy'
import type { Hladina, Rozkaz, StavBitvy, Strana, Svaz, Trida } from '../jadro/typy'
import { majiMiny } from '../jadro/vyzbroj'
import { cena, vzdal, zivych } from './sila'
import { rozkaz, slozit, type Prehled } from './taktika'
import { letoraFlotily, type Povaha } from './velitele'
import { zbraneSvazu } from './zbrane'

/** Které sestavy a výzbroj má kdo rád. Čísla jsou váhy losu, žádná volba není vyloučená. */
const SESTAVY_POVAHY: Record<Povaha, [string, number][]> = {
  utocny: [['kladivo', 3], ['pulmesic', 2], ['klin', 1], ['schodiste', 1]],
  opatrny: [['stit', 3], ['schodiste', 2], ['zadnivoj', 1], ['kladivo', 1]],
  obchvatny: [['kleste', 3], ['schodiste', 2], ['pulmesic', 2], ['klin', 1]],
}
const VYZBROJ_POVAHY: Record<Povaha, Partial<Record<Trida, number[]>>> = {
  utocny: { stihaci: [3, 3, 1], fregaty: [2, 3, 1], torpedovci: [2, 3, 1], krizniky: [3, 2, 2], bitevni: [3, 2, 1] },
  opatrny: { stihaci: [2, 1, 3], fregaty: [3, 1, 3], torpedovci: [2, 1, 3], krizniky: [2, 3, 1], bitevni: [3, 1, 3] },
  obchvatny: { stihaci: [2, 2, 2], fregaty: [2, 2, 2], torpedovci: [3, 2, 1], krizniky: [2, 1, 3], bitevni: [1, 3, 2] },
}
function los<T>(a: [T, number][], r: Nahoda): T { let v = r() * a.reduce((x, y) => x + y[1], 0); for (const [t, w] of a) if ((v -= w) < 0) return t; return a[0][0] }

/** Rozestavení jedné strany podle povahy velitele: sestava a výzbroj. O protivníkovi nic neví. */
export function volbaRozestaveni(stav: StavBitvy, strana: Strana, pevna?: string): { sestava: string; presuny: Rozestaveni[] } {
  const styl = letoraFlotily(stav, strana).styl, r = nahoda(smichej(stav.seed, strana === 'hrac' ? 1201 : 1301)), losovana = los(SESTAVY_POVAHY[styl], r), sestava = pevna ?? losovana
  const mista = new Map(rozestavPodle(stav, strana, sestava).map((x) => [x.svaz, x])), pouzite = new Set<string>()
  const presuny = stav.svazy.filter((s) => s.strana === strana && s.prilet <= 1 && s.trida !== 'transporty').map((s): Rozestaveni => {
    const v = VYZBROJ[s.trida], w = VYZBROJ_POVAHY[styl][s.trida] ?? v.map(() => 1)
    // druhý svaz téže třídy bere spíš něco jiného, ať je flotila pestrá
    const id = los(v.map((x, i): [string, number] => [x.id, (w[i] ?? 1) * (pouzite.has(x.id) ? 0.3 : 1)]), r)
    pouzite.add(id)
    return { ...(mista.get(s.id) ?? { svaz: s.id, x: s.poloha[0], z: s.poloha[2], hladina: s.hladina }), vyzbroj: id }
  })
  return { sestava, presuny }
}
/** Soupeř se rozestaví a vyzbrojí před prvním kolem. Mise mají místa daná, tam se nemění nic. */
export function rozestavSoupere(stav: StavBitvy): StavBitvy {
  if (stav.kolo !== 1 || stav.konec || stav.mise) return stav
  const v = volbaRozestaveni(stav, 'souper')
  return { ...rozestav(stav, v.presuny), sestavy: { ...stav.sestavy, souper: v.sestava } }
}

/** Je ještě klid před bojem? První dvě kola volné bitvy, dokud na sebe linie nedostřelí. */
export const priblizuje = (p: Prehled) => !p.stav.mise && p.stav.kolo <= 3 && p.cizi.length > 0 && !p.moji.some((s) => s.trida !== 'stihaci' && p.cizi.some((c) => vzdal(s, c) < 520))

const teziste = (a: Svaz[]) => { let x = 0, z = 0, v = 0; for (const s of a) { const w = zivych(s) * cena(s); x += s.poloha[0] * w; z += s.poloha[2] * w; v += w } return { x: x / (v || 1), z: z / (v || 1) } }

/** Přetíná let svazu pole v jeho hladině? Vrací nejbližší takové. Kdo v poli stojí, jen ať odletí. */
function vCeste(p: Prehled, s: Svaz, x: number, z: number, h: Hladina) {
  let nej: { m: NonNullable<StavBitvy['miny']>[number]; u: number } | null = null
  for (const m of p.stav.miny ?? []) {
    // i kdo jen klesá skrz hladinu pole, ho protíná
    if (m.sila < 0.1 || m.poloha[1] < Math.min(s.poloha[1], h * VYSKA_HLADINY) - 60 || m.poloha[1] > Math.max(s.poloha[1], h * VYSKA_HLADINY) + 60) continue
    const r = m.polomer + 25, dx = x - s.poloha[0], dz = z - s.poloha[2], l2 = dx * dx + dz * dz || 1, ax = m.poloha[0] - s.poloha[0], az = m.poloha[2] - s.poloha[2]
    if (Math.hypot(ax, az) < m.polomer && Math.hypot(m.poloha[0] - x, m.poloha[2] - z) > r) continue
    const u = Math.max(0, Math.min(1, (ax * dx + az * dz) / l2))
    if (Math.hypot(ax - dx * u, az - dz * u) < r && (!nej || u < nej.u)) nej = { m, u }
  }
  return nej
}
/** Vede let mimo známá minová pole: nejdřív kolem, a když to nejde, zastaví před nimi. */
export function mimoMiny(p: Prehled, s: Svaz, r: Rozkaz): Rozkaz {
  if (!p.stav.miny?.length) return r
  // kdo v poli stojí, má sedm vteřin: rovně ven nejkratší cestou, která nevede do středu
  const pod = p.stav.miny.find((m) => m.sila >= 0.1 && Math.abs(m.poloha[1] - s.poloha[1]) < 60 && Math.hypot(m.poloha[0] - s.poloha[0], m.poloha[2] - s.poloha[2]) < m.polomer + 5)
  if (pod) {
    const ox = s.poloha[0] - pod.poloha[0], oz = s.poloha[2] - pod.poloha[2], cx = (r.kam?.x ?? s.poloha[0]) - s.poloha[0], cz = (r.kam?.z ?? s.poloha[2] + (p.strana === 'hrac' ? 50 : -50)) - s.poloha[2], c = Math.hypot(cx, cz) || 1, o = Math.hypot(ox, oz) / pod.polomer
    let ux = cx / c + ox / pod.polomer * 2, uz = cz / c + oz / pod.polomer * 2
    const l = Math.hypot(ux, uz) || 1
    ux /= l; uz /= l
    const dal = Math.max(c, pod.polomer * (2.1 - o)), v = { ...r, miny: undefined, kryje: null, postoj: r.postoj === 'kryt' ? 'drzet' as const : r.postoj, formace: 'kuzel' as const, kam: { x: s.poloha[0] + ux * dal, z: s.poloha[2] + uz * dal, hladina: s.hladina } }
    delete v.miny
    return slozit(p, s, v)
  }
  if (r.postoj === 'kryt') {
    // krytí letí samo: když vede přes miny, svaz radši zůstane stát vedle
    const c = p.moji.find((x) => x.id === r.kryje)
    return c && vCeste(p, s, c.poloha[0], c.poloha[2], c.hladina) ? { ...r, postoj: 'drzet', kryje: null } : r
  }
  const kam = r.kam ?? { x: s.poloha[0], z: s.poloha[2], hladina: s.hladina }, k = vCeste(p, s, kam.x, kam.z, kam.hladina)
  if (!k) return r
  const dx = kam.x - s.poloha[0], dz = kam.z - s.poloha[2], l = Math.hypot(dx, dz) || 1, rr = k.m.polomer + 45
  const kousky: [number, number][] = []
  for (const st of [1, -1]) for (const o of [1.05, 1.6]) kousky.push([k.m.poloha[0] - dz / l * rr * o * st + dx / l * 20, k.m.poloha[2] + dx / l * rr * o * st + dz / l * 20])
  kousky.sort((a, b) => Math.hypot(a[0] - kam.x, a[1] - kam.z) - Math.hypot(b[0] - kam.x, b[1] - kam.z))
  const pred = Math.max(0, k.u - (rr + 10) / l)
  kousky.push([s.poloha[0] + dx * pred, s.poloha[2] + dz * pred])
  // nejde-li to v cílové hladině, zůstane svaz zatím v té své
  for (const hladina of [kam.hladina, s.hladina]) for (const [x, z] of hladina === kam.hladina ? kousky : [[kam.x, kam.z], ...kousky]) { const q = slozit(p, s, { ...r, kam: { x, z, hladina } }); if (!vCeste(p, s, q.kam!.x, q.kam!.z, q.kam!.hladina)) return q }
  return r
}

/** Pole do cesty: mezi nepřítele a vlastní linii, kam se dá doletět a další kolo zase uletět. */
export function kladeMiny(p: Prehled, s: Svaz, r: Nahoda): Rozkaz | null {
  if (!majiMiny(s) || !p.terce.length) return null
  for (let k = 0; k < 6; k++) { const x = zkusPole(p, s, r); if (x) return x }
  return null
}
function zkusPole(p: Prehled, s: Svaz, r: Nahoda): Rozkaz | null {
  const linie = p.moji.filter((x) => x !== s && x.trida !== 'stihaci'), my = teziste(linie.length ? linie : [s]), c = p.terce.slice().sort((a, b) => zivych(b) * cena(b) / (300 + Math.hypot(b.poloha[0] - my.x, b.poloha[2] - my.z)) - zivych(a) * cena(a) / (300 + Math.hypot(a.poloha[0] - my.x, a.poloha[2] - my.z)))[Math.floor(r() * r() * Math.min(3, p.terce.length))]
  const [cx, cz, ch] = p.kde.get(c.id) ?? [c.poloha[0], c.poloha[2], c.hladina], k = 0.45 + r() * 0.35
  const chci = { x: my.x + (cx - my.x) * k + (r() - 0.5) * 260, z: my.z + (cz - my.z) * k, hladina: r() < 0.75 ? ch : s.hladina }, kam = orizniKam(s, chci, 'kuzel', null)
  // blíž k nám než k nim by překážela hlavně nám
  if (Math.hypot(kam.x - cx, kam.z - cz) > 820 || Math.hypot(kam.x - s.poloha[0], kam.z - s.poloha[2]) < 120 && p.stav.kolo === 1) return null
  if (p.cizi.some((x) => !p.terce.includes(x) && Math.hypot(x.poloha[0] - kam.x, x.poloha[2] - kam.z) < 380)) return null // pole nerozliší vzbouřence
  // vlastní svazy musí mít kudy: pole patří před linii, do cizí hladiny nebo na křídlo, ne pod sebe
  if (p.moji.some((x) => x !== s && x.hladina === kam.hladina && Math.hypot(x.poloha[0] - kam.x, x.poloha[2] - kam.z) < 210)) return null
  if ((p.stav.miny ?? []).some((m) => Math.hypot(m.poloha[0] - kam.x, m.poloha[2] - kam.z) < m.polomer * 1.6 && Math.round(m.poloha[1] / VYSKA_HLADINY) === kam.hladina)) return null
  return slozit(p, s, rozkaz(s, { kam, formace: 'kuzel', postoj: 'drzet', miny: true }))
}

/** Přiblížení: sestava letí pohromadě, stíhači hledají, minonoši zavírají cestu, dlouhé zbraně stoupají. */
export function priblizeni(p: Prehled, zaklad: Map<string, Rozkaz>, r: Nahoda): Map<string, Rozkaz> {
  const { stav, strana, moji, cizi } = p, plan = new Map(zaklad), znak = strana === 'hrac' ? -1 : 1, vlajka = moji.find((s) => s.vlajkova) ?? moji[0], oni = teziste(cizi)
  const utok = p.letory.get(vlajka.id)?.utok ?? 0
  // opatrný nechá soupeře přijít, útočný jde naproti
  const krok = TRIDY[vlajka.trida].let * (stav.kolo === 1 ? (utok < 0 ? 0.55 : 0.9) : utok < 0 ? 0.35 : 0.75), sestava = stav.sestavy?.[strana]
  if (sestava) for (const x of rozkazySestavy(stav, strana, sestava, { x: vlajka.poloha[0] + Math.max(-krok * 0.4, Math.min(krok * 0.4, oni.x - vlajka.poloha[0])), z: vlajka.poloha[2] + znak * krok })) plan.set(x.svaz, x)
  else for (const s of moji) {
    if (s.trida === 'stihaci' || s.trida === 'transporty') continue
    // děla a paprsky výš, torpéda a fregaty radši tam, kde se do nich hůř trefuje
    const dela = zbraneSvazu(s).some((w) => w.zbran === 'tezke'), h = (dela ? Math.min(1, s.hladina + 1) : s.hladina) as Hladina, rychle = s.trida === 'bitevni' ? 'kuzel' as const : s.formace
    plan.set(s.id, slozit(p, s, rozkaz(s, { kam: { x: s.poloha[0], z: s.poloha[2] + znak * krok * (s.trida === 'torpedovci' ? 0.8 : 1), hladina: h }, formace: rychle, postoj: 'drzet' })))
  }
  const nezname = cizi.filter((c) => c.urceny === false)
  let zvedu = 0
  for (const s of moji) {
    if (s.trida === 'stihaci' && nezname.length && zvedu < 2) {
      // zvěd nahoru a do strany: vidět dál, ale zůstat mimo flak
      const bok = (zvedu++ ? -1 : 1) * (s.poloha[0] >= 0 ? 1 : -1) * 260, d = Math.hypot(oni.x - s.poloha[0], oni.z - s.poloha[2]), dal = Math.max(0, Math.min(1, (d - 560) / (d || 1)))
      plan.set(s.id, slozit(p, s, rozkaz(s, { kam: { x: s.poloha[0] + (oni.x + bok - s.poloha[0]) * dal, z: s.poloha[2] + (oni.z - s.poloha[2]) * dal, hladina: 1 }, formace: 'kuzel', postoj: 'drzet' })))
    } else if (stav.kolo >= 1 && majiMiny(s) && s.trida !== 'stihaci') { const m = kladeMiny(p, s, r); if (m) plan.set(s.id, m) }
  }
  return plan
}
