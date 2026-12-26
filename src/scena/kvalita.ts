/** Kvalita podle grafiky: integrované čipy v noteboocích začínají níž, ať hra od první bitvy běží plynule. Bez DOM, kvůli testům. */

/** Kolik bodů nejvýš kreslí nejnižší kvalita (zhruba 1680×945): ve 1920×1080 se obraz mírně zvětší, rozhraní zůstává ostré. */
export const STROP_BODU = 1.6e6

/** Nejvyšší rozumná kvalita pro daný čip podle jména z WEBGL_debug_renderer_info; null = čip nic neprozradil, rozhodne procesor a paměť. */
export function kvalitaGrafiky(cip: string): 0 | 1 | null {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(cip)) return 0
  // starší a základní integrované: Intel HD a UHD, malé Vegy a řada R od AMD
  if (/intel.*\bu?hd graphics|vega (3|6|8)\b|radeon r[2-7] graphics/i.test(cip)) return 0
  // novější integrované: Iris, Arc bez čísla, Radeon Graphics a mobilní 6xxM a 7xxM
  if (/iris|arc(\(tm\))? graphics|radeon(\(tm\))? graphics|radeon (\(tm\) )?[678]\d0m|vega/i.test(cip)) return 1
  return null
}

/** Poměr bodů plátna k bodům stránky v nejnižší kvalitě. */
export function bodyNizke(sirka: number, vyska: number, dpr: number): number {
  return Math.min(dpr || 1, 1.25, Math.sqrt(STROP_BODU / Math.max(1, sirka * vyska)))
}
