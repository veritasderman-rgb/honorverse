/**
 * Podpis hlášení posádky v logu událostí: jménem místo funkce.
 * Texty v simulaci zůstávají, funkční předpona se odstraní až tady.
 */
import { CHARACTERS } from '../../data/characters'
import { CREW_IDS } from './stav'

const PREFIX = /^(?:(?:Šéf)?[Ii]nženýr|(?:Chief )?Engineer|Taktický(?: důstojník)?|Taktická(?: důstojnice)?|Tactical(?: officer)?|Spojař|Comms(?: officer)?|První důstojn(?:ík|ice)|XO)\s*:\s*/

/** „Jméno: text" pro člena jádra, jinak null (zpráva se nechá, jak je) */
export function crewLogText(
  speaker: string, text: string, en: boolean, flags: Record<string, boolean> = {},
): string | null {
  if (!(CREW_IDS as readonly string[]).includes(speaker)) return null
  // zraněného šéfinženýra zastupuje Lindqvistová
  const who = speaker === 'engineer' && flags['crew:wounded:engineer'] ? 'lindqvist' : speaker
  const ch = CHARACTERS[who]
  return `${en ? ch.nameEn ?? ch.name : ch.name}: ${text.replace(PREFIX, '')}`
}
