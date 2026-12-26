/** To málo, co o Průlomu potřebuje menu; pravidla a obrazovky se nahrávají, až když do něj hráč vstoupí. */
export const KLIC = 'velkoadmiral-prulom-1'
/** kopie záznamu v paměti pro soukromé okno */
export const pamet: { t: string | null } = { t: null }

/** Podtitul tlačítka v menu. */
export function popisPrulomu(): string {
  try {
    const x = JSON.parse(pamet.t ?? globalThis.localStorage?.getItem(KLIC) ?? 'null')
    if (x?.verze === 1 && x.obrazovka !== 'konec' && x.v?.faze !== 'konec' && Number.isInteger(x.v?.system)) return `Rozehraná: ${x.v.system}. systém ze 3`
  } catch { /* poškozený záznam nebo zakázané úložiště */ }
  return 'Proveď flotilu třemi systémy domů'
}
