/** Bitva bez hráče: obě strany vedou velitelé podle stejných pravidel. */
import { proved } from './pravidla'
import { naplanuj, poslatProtiSobe, STYL, type Styl } from './souper'
import type { Bitva } from './typy'

export type Hrac = Styl | 'naivni' | 'necinny'
export function dohraj(s0: Bitva, my: Hrac = STYL.kapitani, oni: Styl = STYL.bezny, vidiPlan = false): Bitva {
  let s = s0
  for (let i = 0; i < 40 && !s.vysledek; i++) {
    const po = naplanuj(s, 'oni', oni)
    const pm = my === 'necinny' ? {} : my === 'naivni' ? poslatProtiSobe(s, 'my') : naplanuj(s, 'my', my, vidiPlan ? po : null)
    s = proved(s, { ...po, ...pm }).s
  }
  return s
}
