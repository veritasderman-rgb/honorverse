/**
 * Balík mise: všechno, co mise 12–30 potřebuje, v jednom souboru. Registry
 * (SCENARIOS, briefingy, příběh, skóre, posádka, mapa) si z něj berou svou část,
 * takže přidat misi = napsat balík a zařadit ho do svého dějství.
 */
import type { Scenario } from '../../sim/types'
import type { CampaignNode } from '../campaign'
import type { MissionOutcomeChoice, MissionScenes } from '../posadka/typy'

export interface PribehMise {
  prolog: string
  epilog: string
  epilogLose?: string
  epilogByFlag?: Record<string, string>
}

export interface BalikMise {
  scenario: Scenario
  /** uzel na hvězdné mapě (id se bere ze scénáře) */
  uzel: Omit<CampaignNode, 'id'>
  /** anglický povrch: název, briefing, texty cílů podle id */
  en: { title: string; briefing: string; objectives: Record<string, string> }
  pribeh: { cs: PribehMise; en: PribehMise }
  /** anglické znění VŠECH textů triggerů (komunikace, zprávy, výhra, porážka): česky → anglicky */
  texty: Record<string, string>
  scenes: MissionScenes
  outcomes?: MissionOutcomeChoice[]
  skore: { par: number; mult: number; maxCilu: number }
}
