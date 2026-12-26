/** Odkaz na souboj v adrese stránky. Zvlášť od klienta, protože ho potřebuje i vstupní skript a obrazovka pro telefon. */
export const ID = /^[a-z0-9]{10,16}$/, KLIC = /^[A-Za-z0-9_-]{43}$/
/** Co je v adrese stránky. Klíč z odkazu pro návrat se hned smaže: volat dřív než cokoli, co adresu někam posílá (statistiky). */
export function zAdresy(l: Pick<Location, 'pathname' | 'search' | 'hash'> = location, h: Pick<History, 'replaceState'> = history): { id: string; klic: string | null } | null {
  const id = new URLSearchParams(l.search).get('souboj') ?? '', klic = new URLSearchParams(l.hash.replace(/^#/, '')).get('klic')
  if (klic !== null) try { h.replaceState(null, '', l.pathname + l.search) } catch { /* vložená stránka */ }
  return ID.test(id) ? { id, klic: klic && KLIC.test(klic) ? klic : null } : null
}
