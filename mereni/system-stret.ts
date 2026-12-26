/**
 * Střet z mapy sehraný skutečným jádrem (štáb proti soupeři) a rychlý odhad podle něj.
 *   npx esbuild mereni/system-stret.ts --bundle --platform=node --format=esm --outfile=/tmp/system-stret.mjs && nice node /tmp/system-stret.mjs [běhů=3]
 */
import { novaMise, provedKolo } from '../src/jadro'
import { TRIDY } from '../src/jadro/data'
import { nahoda, smichej } from '../src/jadro/nahoda'
import type { StavBitvy, Strana, ZadaniMise, ZaznamKola } from '../src/jadro/typy'
import { POCATECNI } from '../src/pribeh/postavy'
import { naplanuj, poradit } from '../src/souper'
import { sila } from '../src/system/flotily'
import { vytvorSystem } from '../src/system'
import type { Stret, StavSystemu } from '../src/system/typy'
import type { SvazTazeni } from '../src/tazeni/typy'

export const vychoziFlotila = (): SvazTazeni[] => POCATECNI.map((x, i) => ({ id: x.id, jmeno: x.jmeno, trida: x.trida, lodi: x.lodi, maxLodi: x.lodi, velitel: x.velitel ?? null, zkusenost: x.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: i === 0 }))
export function odehraj(z: ZadaniMise): ZaznamKola[] {
  const kola: ZaznamKola[] = []
  let b = novaMise(z)
  while (!b.konec) { const k = provedKolo(b, [...poradit(b, []), ...naplanuj(b, 'souper')]); kola.push(k); b = k.po }
  return kola
}
export const skutecnaBitva = (z: ZadaniMise): StavBitvy => odehraj(z).at(-1)!.po
/** Podíl bojového trupu, který strana v bitvě ztratila. */
export function ztraceno(b: StavBitvy, strana: Strana): number {
  let c = 0, z = 0
  for (const s of b.svazy) if (s.strana === strana) { const t = TRIDY[s.trida].trup; c += s.lode.length * t; z += s.lode.filter((l) => l <= 0).length * t }
  return c ? z / c : 0
}
/** Proloženo výsledky skutečného jádra (štáb proti soupeři, viz výpis skriptu): ztracený díl trupu podle p = síla soupeře / naše. Přesila se platí strmě. */
export const RYCHLE = {
  souboj: { hrac: (p: number) => 0.07 + 0.9 * p ** 5, souper: (p: number) => 0.85 - 0.4 * p ** 3 },
  prulet: { hrac: (p: number) => 0.1 + 0.2 * p ** 3, souper: (p: number) => 0.8 - 0.5 * p ** 2 },
}
/** Rychlý výsledek střetu bez hraní kol: stejný tvar jako odehraná bitva, takže jde rovnou do vysledekStretu(). */
export function rychlaBitva(z: ZadaniMise): StavBitvy {
  const b = novaMise(z), r = nahoda(smichej(z.seed, 11)), c = z.prulet ? RYCHLE.prulet : RYCHLE.souboj
  const nasi = sila(z.hrac), cizi = sila(z.souper), p = Math.max(0.1, cizi / Math.max(0.05, nasi))
  // překvapení počítá jako o osm procent silnější soupeř
  const q = p * (z.prekvapeny === 'hrac' ? 1.08 : z.prekvapeny === 'souper' ? 0.92 : 1), mez = (x: number) => Math.max(0.04, Math.min(0.97, x * (0.75 + 0.5 * r())))
  const ztraty = { hrac: mez(c.hrac(q)), souper: mez(c.souper(q)) }
  for (const s of b.svazy) {
    // vlajkovou loď flotila chrání, ztráty se do ní počítají z poloviny
    const n = Math.round(s.lode.length * Math.min(1, ztraty[s.strana] * (s.vlajkova ? 0.6 : 1.08) * (0.7 + 0.6 * r())))
    s.lode.fill(0, 0, n)
  }
  b.kolo = z.prulet ? 4 : Math.min(b.maxKol, 8)
  b.konec = { vitez: ztraty.hrac < ztraty.souper ? 'hrac' : 'souper', duvod: 'cile', ztraty: { hrac: 0, souper: 0 }, celkem: { hrac: 0, souper: 0 }, body: { hrac: 0, souper: 0 } }
  return b
}

if (process.argv[1]?.includes('system-stret')) {
  const N = Number(process.argv[2]) || 3, S = vytvorSystem()
  for (const druh of ['souboj', 'prulet', 'prepadeni'] as const) for (const sablona of ['saturn', 'mars', 'gen:uzel']) {
    const s = S.novy({ seed: 1, obtiznost: 'stredni', sablona, flotila: vychoziFlotila(), naboje: 100 })
    for (const c of s.uskupeni.filter((u) => u.strana === 'souper')) {
      const v: number[][] = [], t0 = performance.now()
      for (let i = 0; i < N; i++) {
        const st: Stret = { id: `b${i + 1}`, hrac: 'h1', souper: c.id, poloha: [0, 0, 0], druh, rychlost: druh === 'prulet' ? 7 : 1, uhel: 'celne', prekvapeny: druh === 'prepadeni' ? 'hrac' : null, teleso: null, miny: [] }
        const z = S.zadaniStretu(s as StavSystemu, st), a = skutecnaBitva(z), q = rychlaBitva(z)
        v.push([ztraceno(a, 'hrac'), ztraceno(a, 'souper'), a.kolo, ztraceno(q, 'hrac'), ztraceno(q, 'souper'), a.konec!.vitez === 'hrac' ? 1 : 0])
      }
      const p = (i: number) => v.reduce((a, x) => a + x[i], 0) / N
      console.log(`${druh.padEnd(9)} síla ${sila(s.uskupeni[0].svazy).toFixed(1)}:${sila(c.svazy).toFixed(1)}  jádro ${(p(0) * 100).toFixed(0)}/${(p(1) * 100).toFixed(0)} %  kol ${p(2).toFixed(1)} výher ${p(5).toFixed(2)} | rychle ${(p(3) * 100).toFixed(0)}/${(p(4) * 100).toFixed(0)} %  (${((performance.now() - t0) / N / 1000).toFixed(1)} s)`)
    }
  }
}
