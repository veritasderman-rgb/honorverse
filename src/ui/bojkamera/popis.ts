/** Bojová kamera — titulek záběru (kdo → koho, kolik raket, kolik prošlo). ČISTÝ modul. */
import { getLang, t, tf } from '../i18n'
import { kolik, type VysledekSalvy } from './salvy'
import type { UdalostLodi } from './udalosti'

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

const proslo = (n: number): string => tf(`kamera.proslo${tvarPoctu(n)}`, { n })

/** titulek události; `raket` je první řádek, `proslo` přibude s výsledkem */
export function titulekUdalosti(u: UdalostLodi): Titulek {
  const kdo = u.kdo ? `${u.kdo.jmeno} → ${u.lod.jmeno}` : u.lod.jmeno
  const trup = tf('kamera.trup', { n: Math.round(100 * (u.lod.poskozeni?.trup ?? 1)) })
  if (u.druh === 'kapitulace') {
    return { kdo: u.lod.jmeno, raket: t('kamera.kapitulace'), proslo: t('kamera.klinZhasl'), obrana: trup }
  }
  const salva = u.zasahu > 0
    ? `${tf(`kamera.raket${tvarPoctu(u.raket)}`, { n: u.raket })} · ${proslo(u.zasahu)}` : ''
  return u.druh === 'zniceni'
    ? { kdo, raket: t('kamera.zniceni'), proslo: t('kamera.lodZnicena'), obrana: salva }
    : { kdo, raket: t('kamera.tezkyZasah'), proslo: trup, obrana: salva }
}
