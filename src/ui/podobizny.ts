/**
 * Ručně kreslené podobizny („přenos se špatným obrazem“) pro ty, kdo nemají fotografii.
 * Obrázky kreslí tools/podobizny.py do public/img/lide/.
 */
import type { Postava } from '../tazeni/typy'

const VLASTNI = new Set([
  'halm', 'tove', 'ragna', 'moll', 'dorn', 'daniel', 'mraz', 'jitka', 'alma',
  'kvapilova', 'kvapil', 'kvapilek', 'cisterna', 'vranova', 'vitek', 'vorel', 'pumr', 'arne', 'moucka', 'zelinkova',
  'burianova', 'chalupa', 'zavora', 'hruby', 'bodlak', 'ticha', 'sova', 'malina', 'ulehla', 'skalova', 'horejsi',
  'linka', 'dvojnik', 'sbormistr', 'exekutor', 'dedic', 'babka', 'zach',
])
/** Kolik variant má kapitán a kapitánka. */
export const VARIANT_KAPITANU = 3

/** Jméno souboru bez přípony, nebo null, když pro postavu nic nakresleného není. */
export function podobizna(p: Pick<Postava, 'id' | 'jmeno' | 'funkce'>): string | null {
  if (p.id === 'kapitan') {
    // stejné jméno = stejný obličej, i po načtení uložené hry
    let h = 0
    for (let i = 0; i < p.jmeno.length; i++) h = (Math.imul(h, 31) + p.jmeno.charCodeAt(i)) >>> 0
    return `kapitan-${p.funkce.startsWith('Kapitánka') ? 'z' : 'm'}${1 + (h % VARIANT_KAPITANU)}`
  }
  return VLASTNI.has(p.id) ? p.id : null
}
