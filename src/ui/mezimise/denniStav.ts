/**
 * Místní historie denní bitvy ('wob-denni', verze 1): jeden započítaný pokus
 * denně (utratí se startem), zkušebních libovolně, série dní za sebou.
 */
const KLIC = 'wob-denni'
const NEJVIC_DNU = 90

export interface Vysledek { win: boolean; score: number; t: number; losses: number; vyzva: boolean }
/** vysledek null = pokus začal, ale nedohrál se */
export interface Den { vysledek: Vysledek | null; zkusebnich: number }
export interface Historie { v: 1; dny: Record<string, Den> }

export const prazdna = (): Historie => ({ v: 1, dny: {} })

export function parseHistorie(raw: string | null): Historie {
  if (!raw) return prazdna()
  try {
    const p = JSON.parse(raw) as Partial<Historie> | null
    if (!p || p.v !== 1 || !p.dny || typeof p.dny !== 'object') return prazdna()
    const out = prazdna()
    for (const [datum, d] of Object.entries(p.dny)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || !d || typeof d !== 'object') continue
      const v = d.vysledek
      out.dny[datum] = {
        vysledek: v && Number.isFinite(v.score) && Number.isFinite(v.t)
          ? { win: v.win === true, score: v.score, t: v.t, losses: v.losses || 0, vyzva: v.vyzva === true }
          : null,
        zkusebnich: Number.isFinite(d.zkusebnich) ? d.zkusebnich : 0,
      }
    }
    return out
  } catch { return prazdna() }
}

/** má dnešek ještě započítaný pokus? (den se založí až jeho startem) */
export const lzeZapocitany = (h: Historie, datum: string): boolean => !h.dny[datum]

/** start pokusu; vrací, zda se počítá */
export function zahaj(h: Historie, datum: string, zapocitany: boolean): { h: Historie; zapocitany: boolean } {
  const pocita = zapocitany && lzeZapocitany(h, datum)
  const out = structuredClone(h)
  const den = out.dny[datum]
  if (pocita) out.dny[datum] = { vysledek: null, zkusebnich: 0 }
  else if (den) den.zkusebnich++
  for (const stary of Object.keys(out.dny).sort().slice(0, -NEJVIC_DNU)) delete out.dny[stary]
  return { h: out, zapocitany: pocita }
}

export function zapis(h: Historie, datum: string, v: Vysledek): Historie {
  const out = structuredClone(h)
  const den = out.dny[datum]
  if (den && !den.vysledek) den.vysledek = v
  return out
}

const predchozi = (datum: string): string =>
  new Date(Date.parse(`${datum}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

/** dny za sebou se započítaným pokusem; dnešek ještě smí chybět */
export function serie(h: Historie, dnes: string): number {
  let d = h.dny[dnes] ? dnes : predchozi(dnes)
  let n = 0
  while (h.dny[d]) { n++; d = predchozi(d) }
  return n
}

export function nactiHistorii(): Historie {
  try { return parseHistorie(localStorage.getItem(KLIC)) } catch { return prazdna() }
}
export function ulozHistorii(h: Historie): void {
  try { localStorage.setItem(KLIC, JSON.stringify(h)) } catch { /* noop */ }
}
