/** Směry, dosahy a poloměry. Čisté funkce, volá je i plánovací vrstva a UI. */
import { BOJISTE, CENA_HLADINY, FORMACE, TRIDY, VAHA_VYSKY, VYSKA_HLADINY } from './data'
import type { Formace, Hladina, Rozkaz, Smer, Svaz, Trida, Vec3, Zasah } from './typy'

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

/** Celý let svazu za kolo (bez změny hladiny). */
export function letZaKolo(trida: Trida, formace: Formace, zasah: Zasah | null): number {
  return TRIDY[trida].let * FORMACE[formace].rychlost * (zasah === 'plnyTah' ? 2 : 1)
}
/** Vodorovný dosah po odečtení změny hladiny: každá hladina spolkne CENA_HLADINY letu. */
export function dosahLetu(svaz: Pick<Svaz, 'trida' | 'poloha'>, formace: Formace, zasah: Zasah | null, hladina: Hladina): number {
  const zmena = Math.abs(hladina - svaz.poloha[1] / VYSKA_HLADINY)
  return letZaKolo(svaz.trida, formace, zasah) * Math.max(0, 1 - CENA_HLADINY * zmena)
}
/** Ořízne cíl letu na dosah a na bojiště. */
export function orizniKam(svaz: Pick<Svaz, 'trida' | 'poloha'>, kam: NonNullable<Rozkaz['kam']>, formace: Formace, zasah: Zasah | null): NonNullable<Rozkaz['kam']> {
  const hladina = (Math.max(-1, Math.min(1, Math.round(kam.hladina))) || 0) as Hladina
  const r = dosahLetu(svaz, formace, zasah, hladina)
  const x0 = svaz.poloha[0], z0 = svaz.poloha[2]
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
