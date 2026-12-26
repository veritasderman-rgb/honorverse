/** Směry, dosahy a poloměry. Čisté funkce, volá je i plánovací vrstva a UI. */
import { BOJISTE, CENA_HLADINY, FORMACE, HLADINY_DATA, KRYT, MEZ_RYSU, PEVNOST, TRANSPORTY_TAH, TRIDY, UCINKY, UCINKY_RYSU, VAHA_VYSKY, VYSKA_HLADINY, VYZBROJ } from './data'
import type { UcinekRysu } from './data'
import type { Formace, Hladina, Rozkaz, Sekce, Smer, Svaz, Trida, Vec3, Zasah } from './typy'

/** Math.hypot je v horkých smyčkách pomalý. */
export function delka(x: number, y: number, z = 0): number { return Math.sqrt(x * x + y * y + z * z) }

/** Směr (dx,dy,dz od svazu ke zdroji) v osách svazu s čelem (cx,cy,cz). Bez alokací. */
export function smerVOsach(cx: number, cy: number, cz: number, dx: number, dy: number, dz: number): Smer {
  const h = delka(cx, cz) || 1e-6
  // vpravo = čelo × nahoru, nahoru svazu = vpravo × čelo
  const px = -cz / h, pz = cx / h
  const nx = -pz * cy, ny = pz * cx - px * cz, nz = px * cy
  const vpred = dx * cx + dy * cy + dz * cz
  const vpravo = Math.abs(dx * px + dz * pz)
  const nahoru = (dx * nx + dy * ny + dz * nz) * VAHA_VYSKY
  const av = Math.abs(vpred), an = Math.abs(nahoru)
  if (an > av && an > vpravo) return nahoru > 0 ? 'shora' : 'zdola'
  if (vpravo > av) return 'bok'
  return vpred >= 0 ? 'celo' : 'zad'
}
/** Kterou stranou je svaz natočený k bodu `odkud`. */
export function urciSmer(cil: { poloha: Vec3; celo: Vec3 }, odkud: Vec3): Smer {
  const p = cil.poloha, c = cil.celo
  return smerVOsach(c[0], c[1], c[2], odkud[0] - p[0], odkud[1] - p[1], odkud[2] - p[2])
}

const BEZ_RYSU: Required<UcinekRysu> = { palba: 1, trup: 1, let: 1, obrat: 1, odboj: 1, moralka: 1, slabina: 1 }
/** Souhrnný účinek rysů ze Svaz.vylepseni, každá vlastnost nejvýš o MEZ_RYSU. Neznámý rys nedělá nic. */
export function ucinekRysu(vylepseni?: string[]): Required<UcinekRysu> {
  if (!vylepseni?.some((x) => x.startsWith('rys:'))) return BEZ_RYSU
  const v = { ...BEZ_RYSU }
  for (const x of vylepseni) if (x.startsWith('rys:')) {
    const pul = x.endsWith(':pul'), id = x.slice(4, pul ? -4 : undefined), u = Object.hasOwn(UCINKY_RYSU, id) ? UCINKY_RYSU[id] : null
    if (u) for (const k of Object.keys(u) as (keyof UcinekRysu)[]) v[k] *= 1 + (u[k]! - 1) * (pul ? 0.5 : 1)
  }
  for (const k of Object.keys(v) as (keyof UcinekRysu)[]) v[k] = Math.max(1 - MEZ_RYSU, Math.min(1 + MEZ_RYSU, v[k]))
  return v
}

/** Celý let svazu za kolo (bez změny hladiny). prulet = kousek Průlet v tomto kole; s Plným tahem se nesčítá. */
export function letZaKolo(trida: Trida, formace: Formace, zasah: Zasah | null, vylepseni?: string[], prulet = false, vyzbroj?: string): number {
  if (trida === 'transporty') return TRIDY.transporty.let * Math.min(1, FORMACE[formace].rychlost) * (zasah === 'plnyTah' ? TRANSPORTY_TAH : 1) * (vylepseni?.includes('motory') ? UCINKY.motoryLet : 1) * ucinekRysu(vylepseni).let
  const v = vyzbroj ? VYZBROJ[trida].find((x) => x.id === vyzbroj)?.let ?? 1 : 1
  return TRIDY[trida].let * v * FORMACE[formace].rychlost * (zasah === 'plnyTah' || prulet ? 2 : 1) * (vylepseni?.includes('motory') ? UCINKY.motoryLet : 1) * ucinekRysu(vylepseni).let
}
/** Letí svaz v tomto kole Průletem? (rozkaz s kouskem a velitel, který ho umí a ještě nepoužil) */
export const letiPruletem = (s: Pick<Svaz, 'kousek' | 'kousekPouzit'>, r: Pick<Rozkaz, 'kousek'>) => !!r.kousek && s.kousek === 'prulet' && !s.kousekPouzit
/** Vodorovný dosah po odečtení změny hladiny: každá hladina spolkne CENA_HLADINY letu. */
export function dosahLetu(svaz: Pick<Svaz, 'trida' | 'poloha' | 'vylepseni'> & Partial<Pick<Svaz, 'vyzbroj' | 'unasi'>>, formace: Formace, zasah: Zasah | null, hladina: Hladina, prulet = false): number {
  const zmena = Math.abs(hladina - svaz.poloha[1] / VYSKA_HLADINY)
  // ve střední hladině se letí volněji, kdo ji opouští nebo do ní vstupuje, výhodu nemá
  const stred = hladina === 0 && Math.abs(svaz.poloha[1]) < 1 ? HLADINY_DATA[0].let : 1
  return stred * letZaKolo(svaz.trida, formace, zasah, svaz.vylepseni, prulet, svaz.vyzbroj) * Math.max(0, 1 - CENA_HLADINY * zmena)
}
/** Ořízne cíl letu na dosah a na bojiště. */
export function orizniKam(svaz: Pick<Svaz, 'trida' | 'poloha' | 'vylepseni'> & Partial<Pick<Svaz, 'vyzbroj' | 'unasi'>>, kam: NonNullable<Rozkaz['kam']>, formace: Formace, zasah: Zasah | null, prulet = false): NonNullable<Rozkaz['kam']> {
  const hladina = (Math.max(-1, Math.min(1, Math.round(kam.hladina))) || 0) as Hladina
  const r = dosahLetu(svaz, formace, zasah, hladina, prulet)
  // setrvačnost průletu posouvá celý kruh, rozkaz se k ní přičítá
  const x0 = svaz.poloha[0] + (svaz.unasi?.[0] ?? 0), z0 = svaz.poloha[2] + (svaz.unasi?.[1] ?? 0)
  const mez = (v: number) => Math.max(-BOJISTE, Math.min(BOJISTE, v))
  let dx = mez(kam.x) - x0, dz = mez(kam.z) - z0
  const d = delka(dx, dz)
  if (d > r) { dx *= r / d; dz *= r / d }
  return { x: x0 + dx, z: z0 + dz, hladina }
}
/** Přibližný poloměr svazu podle počtu lodí. */
export function polomerSvazu(trida: Trida, pocet: number): number {
  return 12 + TRIDY[trida].rozestup * Math.sqrt(Math.max(1, pocet)) * 0.5
}

/** Jak daleko od krytého svazu stojí ochránce, měřeno od středu ke středu: co nejblíž, ale aby se vedle něj vešel. */
export const odstupKryti = (polomerA: number, polomerB: number) => Math.max(Math.min(KRYT.dosah * 0.8, (polomerA + polomerB) * 0.85), (polomerA + polomerB) * 0.87)

/**
 * Pevnost: jakou část rány z místa `odkud` sekce dostane. Každá sekce ven kouká jednou stranou:
 * štít nahoru, reaktory dolů, baterie a doky do boků. Přímo = naplno, šikmo = méně, skrz stanici = skoro nic.
 * Jádro je uprostřed: shora a zdola má tenčí pancíř než z boků.
 */
export function odkrytiSekce(sekce: Pick<Sekce, 'druh' | 'poloha'>, stred: Vec3, odkud: Vec3): number {
  const p = sekce.poloha
  const dx = odkud[0] - p[0], dy = (odkud[1] - p[1]) * VAHA_VYSKY, dz = odkud[2] - p[2], d = delka(dx, dy, dz) || 1
  if (sekce.druh === 'jadro') return Math.abs(dy) > delka(dx, dz) ? PEVNOST.primo : PEVNOST.sikmo
  const nx = p[0] - stred[0], ny = p[1] - stred[1], nz = p[2] - stred[2], n = delka(nx, ny, nz) || 1
  const c = (dx * nx + dy * ny + dz * nz) / d / n
  return c > 0.35 ? PEVNOST.primo : c > -0.15 ? PEVNOST.sikmo : PEVNOST.skrz
}
