/**
 * Bojová kamera a hangár — zvládne to zařízení? Ptá se jednou, výsledek platí
 * do konce návštěvy (každý dotaz stojí jeden WebGL kontext).
 */

/** ověřování bez grafické karty: '1' pustí i softwarové vykreslování a nic nevzdává */
const KLIC_VYNUTIT = 'wob-bojkamera-vynutit'

let vysledek: boolean | null = null

/** WebGL 2 s opravdovou grafikou; softwarové vykreslování by hru jen brzdilo */
export function maGrafiku(): boolean {
  return vysledek ??= zjisti()
}

maGrafiku.vynutit = (): boolean => {
  try { return localStorage.getItem(KLIC_VYNUTIT) === '1' } catch { return false }
}

function zjisti(): boolean {
  const vynutit = maGrafiku.vynutit()
  const pamet = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (!vynutit && pamet !== undefined && pamet <= 2) return false
  try {
    const gl = document.createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: !vynutit })
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl != null
  } catch { return false }
}

export const jeTelefon = (): boolean =>
  document.body.classList.contains('phone') || Math.min(innerWidth, innerHeight) < 500
