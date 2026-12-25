/** Začátek volné bitvy: rozestavení soupeře, průzkum, výšky a miny, než flotily doletí na dostřel. */
import { TRIDY, VYSKA_HLADINY, VYZBROJ } from '../jadro/data'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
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
export function volbaRozestaveni(stav: StavBitvy, strana: Strana): { sestava: string; presuny: Rozestaveni[] } {
  const styl = letoraFlotily(stav, strana).styl, r = nahoda(smichej(stav.seed, strana === 'hrac' ? 1201 : 1301)), sestava = los(SESTAVY_POVAHY[styl], r)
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
export const priblizuje = (p: Prehled) => !p.stav.mise && p.stav.kolo <= 2 && p.cizi.length > 0 && !p.moji.some((s) => s.trida !== 'stihaci' && p.cizi.some((c) => vzdal(s, c) < 520))

const teziste = (a: Svaz[]) => { let x = 0, z = 0, v = 0; for (const s of a) { const w = zivych(s) * cena(s); x += s.poloha[0] * w; z += s.poloha[2] * w; v += w } return { x: x / (v || 1), z: z / (v || 1) } }

/** Pole do cesty: mezi nepřítele a vlastní linii, kam se dá doletět a další kolo zase uletět. */
export function kladeMiny(p: Prehled, s: Svaz, r: Nahoda): Rozkaz | null {
  if (!majiMiny(s) || !p.cizi.length) return null
  const linie = p.moji.filter((x) => x !== s && x.trida !== 'stihaci'), my = teziste(linie.length ? linie : [s]), c = p.cizi.slice().sort((a, b) => zivych(b) * cena(b) / (300 + Math.hypot(b.poloha[0] - my.x, b.poloha[2] - my.z)) - zivych(a) * cena(a) / (300 + Math.hypot(a.poloha[0] - my.x, a.poloha[2] - my.z)))[Math.floor(r() * r() * Math.min(3, p.cizi.length))]
  const [cx, cz, ch] = p.kde.get(c.id) ?? [c.poloha[0], c.poloha[2], c.hladina], k = 0.35 + r() * 0.35
  const kam = { x: my.x + (cx - my.x) * k, z: my.z + (cz - my.z) * k, hladina: r() < 0.75 ? ch : s.hladina }
  if ((p.stav.miny ?? []).some((m) => Math.hypot(m.poloha[0] - kam.x, m.poloha[2] - kam.z) < m.polomer * 1.6 && Math.round(m.poloha[1] / VYSKA_HLADINY) === kam.hladina)) return null
  return slozit(p, s, rozkaz(s, { kam, formace: 'koule', postoj: 'drzet', miny: true }))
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
