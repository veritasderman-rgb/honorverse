/** Nejlepší skóre misí v tomhle prohlížeči; mapa ho ukazuje v detailu soustavy. */
const KLIC = 'wob-mapa-skore-v1'

export function nactiSkore(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KLIC) ?? '{}')
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    return Object.fromEntries(Object.entries(v).filter((e): e is [string, number] =>
      typeof e[1] === 'number' && Number.isFinite(e[1])))
  } catch { return {} }
}

/** zapíše výsledek vyhrané mise, jen když je lepší než dosavadní */
export function zapisSkore(id: string, skore: number): void {
  const v = nactiSkore()
  if (!Number.isFinite(skore) || (id in v && v[id] >= skore)) return
  try { localStorage.setItem(KLIC, JSON.stringify({ ...v, [id]: Math.round(skore) })) } catch { /* noop */ }
}
