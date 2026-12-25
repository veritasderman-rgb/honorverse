/**
 * Výzva odkazem: stejná mapa, stejné podmínky a body, které má druhý překonat.
 * Všechno je v odkazu, server o tom neví. Body jdou v odkazu přepsat, je to hra mezi kamarády.
 */
export type Vyzva =
  | { rezim: 'v'; seed: number; obt: 0 | 1 | 2; start: 'hlidka' | 'hradba' | 'veterani' | 'dilna'; skore: number }
  | { rezim: 'p'; seed: number; obt: 'lehka' | 'stredni' | 'tezka'; vel: 'mala' | 'velka'; skore: number }

const VZOR = /^#vyzva=(?:v\.(\d{1,10})\.([012])\.(hlidka|hradba|veterani|dilna)|p\.(\d{1,10})\.(lehka|stredni|tezka)\.(mala|velka))\.(\d{1,5})$/

export function prectiVyzvu(hash: string): Vyzva | null {
  const m = VZOR.exec(hash)
  if (!m) return null
  const skore = Number(m[7])
  return m[1] !== undefined
    ? { rezim: 'v', seed: Number(m[1]), obt: Number(m[2]) as 0 | 1 | 2, start: m[3] as 'hlidka', skore }
    : { rezim: 'p', seed: Number(m[4]), obt: m[5] as 'stredni', vel: m[6] as 'mala', skore }
}
export const zapisVyzvu = (v: Vyzva): string =>
  `#vyzva=${v.rezim}.${v.seed}.${v.obt}.${v.rezim === 'v' ? v.start : v.vel}.${Math.max(0, Math.min(99999, Math.round(v.skore)))}`

/** pošle odkaz: telefon nabídne sdílení, počítač ho dá do schránky; když nejde ani jedno, ukáže ho k opsání */
export async function posliVyzvu(v: Vyzva, text: string, tlacitko: HTMLElement, hotovo: string): Promise<void> {
  const url = `${location.origin}${location.pathname}${zapisVyzvu(v)}`
  const ukaz = (): void => {
    const i = document.createElement('input')
    i.readOnly = true
    i.value = url
    i.className = 'vyzva-odkaz'
    tlacitko.replaceWith(i)
    i.select()
  }
  if (document.body.classList.contains('phone') && navigator.share) {
    try { await navigator.share({ text, url }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); tlacitko.textContent = hotovo } catch { ukaz() }
}
