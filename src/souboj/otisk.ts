/** Otisk stavu a herních dat. Rychlý a stejný v prohlížeči i na serveru; není to ochrana, jen kontrola shody. */
import * as data from '../jadro/data'
import { SESTAVY } from '../jadro/sestavy'

/** JSON se seřazenými klíči: databáze si pořadí klíčů mění. */
export function kanon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map((v) => kanon(v ?? null)).join()}]`
  if (typeof x !== 'object' || x === null) return JSON.stringify(x) ?? 'null'
  const o = x as Record<string, unknown>
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${kanon(o[k])}`).join()}}`
}
export function otisk(x: unknown): string {
  const s = kanon(x)
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0')
}

/** Zvýšit, když se změní výpočet kola (kolo.ts, nova.ts) a čísla v datech zůstanou stejná. */
export const VYPOCET = 1
/** Texty na pravidla nemají vliv: opravený překlep nesmí ukončit rozehrané souboje. */
const TEXTY = new Set(['jmeno', 'jednotne', 'popis', 'silna', 'slaba', 'kCemu', 'vyhoda', 'slabina', 'porazi', 'prohrava', 'model', 'HODNOSTI', 'KOUSKY'])
export function bezTextu(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(bezTextu)
  if (typeof x !== 'object' || x === null) return x
  return Object.fromEntries(Object.entries(x).filter(([k, v]) => !TEXTY.has(k) && !k.startsWith('JMENA') && typeof v !== 'function').map(([k, v]) => [k, bezTextu(v)]))
}
let pamet = ''
/** Verze pravidel = otisk čísel z data.ts a sestavy.ts. */
export const verzePravidel = () => (pamet ||= `${VYPOCET}-${otisk(bezTextu({ ...data, SESTAVY }))}`)
