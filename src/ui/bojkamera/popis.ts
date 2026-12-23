/** Bojová kamera — titulek záběru (kdo → koho, kolik raket, kolik prošlo). ČISTÝ modul. */
import { getLang, t, tf } from '../i18n'
import { kolik, type VysledekSalvy } from './salvy'

/** tvar pro počet: čeština rozlišuje 1 / 2–4 / 5 a víc, angličtina 1 / ostatní */
export function tvarPoctu(n: number, jazyk: 'cs' | 'en' = getLang()): 1 | 2 | 5 {
  if (n === 1) return 1
  return jazyk === 'cs' && n >= 2 && n <= 4 ? 2 : 5
}

export interface Titulek {
  kdo: string
  raket: string
  proslo: string
  /** rozpad obrany, např. „protirakety 3 · bodová obrana 2" */
  obrana: string
}

export function titulek(v: VysledekSalvy): Titulek {
  const zasahu = kolik(v, 'zasah')
  const casti: [string, number][] = [
    ['kamera.cm', kolik(v, 'cm')],
    ['kamera.pdlc', kolik(v, 'pdlc')],
    ['kamera.klin', kolik(v, 'klin')],
    ['kamera.ruseni', kolik(v, 'svedena', 'navnada')],
    ['kamera.mimo', kolik(v, 'mimo')],
  ]
  return {
    kdo: `${v.strelec.jmeno} → ${v.cil.jmeno}`,
    raket: tf(`kamera.raket${tvarPoctu(v.raket)}`, { n: v.raket }),
    proslo: zasahu === 0 ? t('kamera.proslo0') : tf(`kamera.proslo${tvarPoctu(zasahu)}`, { n: zasahu }),
    obrana: casti.filter(([, n]) => n > 0).map(([k, n]) => `${t(k)} ${n}`).join(' · '),
  }
}
