/**
 * Hvězdná mapa — rozmístění popisků. ČISTÝ modul. Slibuje jediné: dva zobrazené
 * popisky se nikdy nepřekryjí a žádný neleží přes cizí soustavu. Komu se nevejde
 * název, zůstane číslo; komu ani číslo, nezobrazí se nic (název je v detailu).
 */
export interface Zadost {
  id: string
  /** střed soustavy na obrazovce a poloměr, který má zůstat volný */
  x: number
  y: number
  r: number
  /** rozměr celého popisku a jeho zkratky (jen číslo); 0 = tahle velikost není k mání */
  w: number
  kratke: number
  h: number
  /** vyšší vybírá místo dřív */
  prednost: number
}

export interface Umisteni {
  /** levý horní roh vůči středu soustavy */
  dx: number
  dy: number
  tvar: 'cely' | 'kratky'
  /** pořadí použité pozice (pro ustálení mezi snímky) */
  misto: number
}

interface R { x: number; y: number; w: number; h: number }
export interface Meze { l: number; t: number; r: number; b: number }

const kryje = (a: R, b: R, okraj: number): boolean =>
  a.x < b.x + b.w + okraj && b.x < a.x + a.w + okraj && a.y < b.y + b.h + okraj && b.y < a.y + a.h + okraj

/** možná místa kolem soustavy: pod, nad, vpravo, vlevo, šikmo, pod a nad zarovnané
 * k jejímu kraji; další řádky totéž o kus dál (důležité popisky smějí nejdál) */
const MIST = 12
const RADKU = 2
const RADKU_DULEZITE = 4
const DULEZITE = 4
function misto(z: Zadost, w: number, i: number): R {
  const m = z.r + 3 + Math.floor(i / MIST) * z.h * 0.75, s = z.r * 0.6
  const [x, y] = [
    [-w / 2, m], [-w / 2, -m - z.h], [m, -z.h / 2], [-m - w, -z.h / 2],
    [s, s], [-s - w, s], [s, -s - z.h], [-s - w, -s - z.h],
    [-s, m], [s - w, m], [-s, -m - z.h], [s - w, -m - z.h],
  ][i % MIST]
  return { x: z.x + x, y: z.y + y, w, h: z.h }
}

export function rozmisti(
  zadosti: readonly Zadost[], meze: Meze, minule: ReadonlyMap<string, Umisteni> = new Map(),
): Map<string, Umisteni> {
  const vysl = new Map<string, Umisteni>()
  const zabrano: R[] = []
  const disky = zadosti.map(z => ({ id: z.id, x: z.x - z.r, y: z.y - z.r, w: 2 * z.r, h: 2 * z.r }))
  const poradi = [...zadosti].sort((a, b) => b.prednost - a.prednost || (a.id < b.id ? -1 : 1))
  for (const z of poradi) {
    const minuly = minule.get(z.id)
    // co drželo minule, zkusí se první: popisky při pohybu neposkakují
    const mista = Array.from({ length: MIST * (z.prednost >= DULEZITE ? RADKU_DULEZITE : RADKU) }, (_, i) => i)
    if (minuly) mista.sort((a, b) => Number(b === minuly.misto) - Number(a === minuly.misto))
    hledej: for (const tvar of ['cely', 'kratky'] as const) {
      const w = tvar === 'cely' ? z.w : z.kratke
      if (w <= 0) continue
      for (const i of mista) {
        const r = misto(z, w, i)
        if (r.x < meze.l || r.y < meze.t || r.x + r.w > meze.r || r.y + r.h > meze.b) continue
        if (zabrano.some(o => kryje(r, o, 4))) continue
        if (disky.some(o => o.id !== z.id && kryje(r, o, 1))) continue
        zabrano.push(r)
        vysl.set(z.id, { dx: r.x - z.x, dy: r.y - z.y, tvar, misto: i })
        break hledej
      }
    }
  }
  return vysl
}
