import { expect, it } from 'vitest'
import { PRIBEH, rizeni } from '../src/hra/rizeni'
import { poziceMise } from '../src/hra/nahled'
it('náhled umí skočit před každou misi', () => {
  for (const m of PRIBEH.mise.filter((x) => !x.kdyz)) expect(rizeni.mise(poziceMise(m.id))?.id).toBe(m.id)
})
