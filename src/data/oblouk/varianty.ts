/**
 * Úpravy mise podle volby z dřívějška (vstup scénáře, simulace o nich neví).
 * Mise 15: přežil-li Bastion obranu Křižovatky (m09b:zije), letí místo
 * sesterské Hradby on. Bez záznamu zůstává Hradba.
 * Texty triggerů a scén se větví přímo v misi; tady jen to, co čte příprava
 * (jména lodí, briefing, prolog).
 */
import type { Scenario } from '../../sim/types'

export const BASTION = 'choice:m09b:zije'

const PREPISY: Record<string, [string, string][]> = {
  mission15: [
    ['ANS Hradba', 'ANS Bastion'],
    ['s Hradbou, sesterskou lodí Bastionu,', 's Bastionem, který obranu Křižovatky přežil,'],
    ['with Hradba, Bastion\'s sister ship,', 'with Bastion, who came through the defence of the Junction,'],
  ],
}

export function upravText(missionId: string, text: string, flags: Record<string, boolean> | undefined): string {
  if (!flags?.[BASTION]) return text
  return (PREPISY[missionId] ?? []).reduce((s, [od, na]) => s.split(od).join(na), text)
}

/** přepíše jména lodí a briefing přímo v (naklonovaném) scénáři */
export function upravScenar(clone: Scenario, flags: Record<string, boolean> | undefined): void {
  clone.briefing = upravText(clone.id, clone.briefing, flags)
  for (const ship of clone.ships) ship.name = upravText(clone.id, ship.name, flags)
}
