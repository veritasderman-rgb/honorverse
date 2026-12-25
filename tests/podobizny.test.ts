import { existsSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { KAPITANI, postavaKapitana } from '../src/flotila/texty'
import { POSTAVY } from '../src/pribeh/postavy'
import { LIDE_CESTY } from '../src/system/udalosti'
import { podobizna, VARIANT_KAPITANU } from '../src/ui/podobizny'

const soubor = (j: string) => new URL(`../public/img/lide/${j}.webp`, import.meta.url)

describe('podobizny', () => {
  it('každá pojmenovaná postava má portrét nebo podobiznu a soubor existuje', () => {
    for (const p of Object.values({ ...LIDE_CESTY, ...POSTAVY })) {
      const j = p.portret ?? podobizna(p)
      expect(j, p.id).toBeTruthy()
      expect(existsSync(soubor(j!)), p.id).toBe(true)
      if (!p.portret) expect(statSync(soubor(j!)).size, p.id).toBeLessThanOrEqual(25000)
    }
  })
  it('kapitáni dostanou stálou variantu podle jména a rodu', () => {
    const vyuzite = new Set<string>()
    for (const k of KAPITANI) {
      const p = postavaKapitana({ jmeno: 'Tetřev', kapitan: k.jmeno })
      const j = podobizna(p)!
      expect(j).toBe(podobizna(postavaKapitana({ jmeno: 'Vydra', kapitan: k.jmeno })))
      expect(j.startsWith(k.zena ? 'kapitan-z' : 'kapitan-m'), k.jmeno).toBe(true)
      expect(existsSync(soubor(j)), j).toBe(true)
      vyuzite.add(j)
    }
    expect(vyuzite.size).toBe(2 * VARIANT_KAPITANU)
  })
})
