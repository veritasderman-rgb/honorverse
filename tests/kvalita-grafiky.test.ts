import { describe, expect, it } from 'vitest'
import { bodyNizke, kvalitaGrafiky, STROP_BODU } from '../src/scena/kvalita'

const angle = (c: string) => `ANGLE (Vendor, ${c} Direct3D11 vs_5_0 ps_5_0, D3D11)`
describe('kvalita podle grafiky', () => {
  it('slabé integrované a softwarové vykreslování začínají na nízké', () => {
    for (const c of ['Intel(R) UHD Graphics 620', 'Intel(R) HD Graphics 4000', 'Mesa Intel(R) UHD Graphics', 'AMD Radeon(TM) Vega 8 Graphics', 'SwiftShader Device', 'llvmpipe (LLVM 15.0)', 'Microsoft Basic Render Driver'])
      expect(kvalitaGrafiky(angle(c)), c).toBe(0)
  })
  it('novější integrované na střední, samostatné karty beze změny', () => {
    for (const c of ['Intel(R) Iris(R) Xe Graphics', 'Intel(R) Arc(TM) Graphics', 'AMD Radeon(TM) Graphics', 'AMD Radeon 780M']) expect(kvalitaGrafiky(angle(c)), c).toBe(1)
    for (const c of ['NVIDIA GeForce RTX 5070', 'AMD Radeon RX 7800 XT', 'Intel(R) Arc(TM) A770 Graphics', 'Apple M2', '']) expect(kvalitaGrafiky(c), c).toBeNull()
  })
  it('nejnižší kvalita nekreslí víc než strop bodů', () => {
    expect(bodyNizke(1366, 768, 1)).toBe(1)
    for (const [w, h, d] of [[1920, 1080, 1], [1536, 864, 1.25], [2560, 1440, 1]]) {
      const p = bodyNizke(w!, h!, d!)
      expect(w! * h! * p * p).toBeLessThanOrEqual(STROP_BODU + 1)
    }
  })
})
