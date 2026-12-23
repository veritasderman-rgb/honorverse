/**
 * Hvězdná mapa kampaně: mise nejsou jen položky v seznamu, ale soustavy na
 * trase války mezi Avalonskou křižovatkou a imperiálním kotvištěm v Cádizu.
 * Každá soustava se odemkne až vyčištěním té předchozí (`requires`); volitelné
 * „boční operace" (`optional`) leží mimo hlavní hyperkoridor a nikdy neblokují
 * postup — nic na ně neukazuje přes `requires`.
 *
 * Souřadnice jsou v prostoru mapy 1000×600 (viewBox SVG). Data jsou čistá a
 * deterministická; mapu kreslí src/ui/mapa.
 */

export interface CampaignNode {
  /** id mise = klíč v SCENARIOS */
  id: string
  /** pozice na mapě (0..1000, 0..600) */
  x: number
  y: number
  /** id mise, kterou je nutné vyčistit, aby se tahle odemkla (undefined = start) */
  requires?: string
  /** volitelná boční operace (mimo hlavní linii; neblokuje postup) */
  optional?: boolean
}

/**
 * Hlavní hyperkoridor kampaně (mission01 → mission11) plus boční operace.
 * Trasa se vine mapou od dolního levého rohu (Křižovatka, celní hlídka) do
 * pravého horního (Cádiz, finále). Pořadí `requires` = kampaňová posloupnost.
 */
import { OBLOUK } from './oblouk'

export const CAMPAIGN_NODES: CampaignNode[] = [
  // akademie: výcvik úplných začátků — startovní uzel kampaně
  // (y tak, aby popisek uzlu na y+32 zůstal uvnitř viewBoxu 600)
  { id: 'mission00', x: 45, y: 555 },
  { id: 'mission01', x: 80, y: 520, requires: 'mission00' },
  { id: 'mission02', x: 195, y: 445, requires: 'mission01' },
  { id: 'mission03', x: 300, y: 505, requires: 'mission02' },
  { id: 'mission04', x: 415, y: 410, requires: 'mission03' },
  { id: 'mission05', x: 520, y: 470, requires: 'mission04' },
  { id: 'mission06', x: 615, y: 360, requires: 'mission05' },
  { id: 'mission07', x: 705, y: 430, requires: 'mission06' },
  { id: 'mission08', x: 785, y: 300, requires: 'mission07' },
  { id: 'mission09', x: 855, y: 355, requires: 'mission08' },
  { id: 'mission10', x: 910, y: 200, requires: 'mission09' },
  { id: 'mission11', x: 945, y: 85, requires: 'mission10' },
  // boční operace mimo hlavní koridor — po každých ~3 misích jedna; nic na ně
  // neukazuje přes `requires`, takže nikdy neblokují postup kampaně
  { id: 'side01', x: 255, y: 585, requires: 'mission03', optional: true },
  { id: 'side02', x: 560, y: 235, requires: 'mission06', optional: true },
  { id: 'side03', x: 800, y: 480, requires: 'mission09', optional: true },
  // mise 12–30 (docs/OBLOUK_12_30.md)
  ...OBLOUK.map(b => ({ id: b.scenario.id, ...b.uzel })),
]

/** odměna za dokončenou boční operaci: plošiny NEBO kořistní loď do flotily */
export interface BonusReward {
  /** trvalé navýšení raketových plošin flotily pro další kampaňové mise */
  pods: number
  /** popis odměny do UI */
  label: string
  /** kořistní loď přidaná do flotily pro další kampaňové mise (jednou) */
  ship?: { classId: string; name: string }
}

/**
 * Odměny za boční operace (aplikuje se z `wob-cleared`). side01/side03 dávají
 * raketové plošiny; side02 (dobytý pirátský přístav) přidá do flotily kořistní
 * lehký křižník ANS Kaper — nese se pak do dalších kampaňových misí.
 */
export const BONUS_REWARD: Record<string, BonusReward> = {
  side01: { pods: 2, label: '+2 raketové plošiny pro flotilu' },
  side02: { pods: 0, label: 'kořistní křižník ANS Kaper do flotily', ship: { classId: 'cl-korzar', name: 'ANS Kaper' } },
  side03: { pods: 4, label: '+4 raketové plošiny pro flotilu' },
}

/** součet plošinové odměny za všechny dokončené boční operace */
export function podReward(cleared: readonly string[]): number {
  let n = 0
  for (const id of cleared) n += BONUS_REWARD[id]?.pods ?? 0
  return n
}

/** kořistní lodě za dokončené boční operace (do flotily dalších kampaňových misí) */
export function shipRewards(cleared: readonly string[]): { classId: string; name: string }[] {
  const out: { classId: string; name: string }[] = []
  for (const id of cleared) {
    const ship = BONUS_REWARD[id]?.ship
    if (ship) out.push(ship)
  }
  return out
}

// ---------- vzhled mapy (pozice a odemykání misí řeší CAMPAIGN_NODES) ----------

/** strana, které patří okolí soustavy; na mapě určuje barvu oblasti */
export type Strana = 'avalon' | 'pomezi' | 'kaledon' | 'dorada'

export const BARVY_STRAN: Record<Strana, string> = {
  avalon: '#4f9dff', pomezi: '#a58be0', kaledon: '#5fcf86', dorada: '#ff5a3c',
}

export interface Dejstvi {
  /** klíč textů mapa.dejstvi.<id> */
  id: string
  /** římské číslo na přepínači */
  cislo: string
  /** rozsah čísel misí včetně */
  od: number
  do: number
  /** výška vrstvy nad rovinou mapy: válka stoupá sektorem */
  vyska: number
}

export const DEJSTVI: readonly Dejstvi[] = [
  { id: 'd12', cislo: 'I–II', od: 0, do: 11, vyska: 0 },
  { id: 'd3', cislo: 'III', od: 12, do: 16, vyska: 70 },
  { id: 'd4', cislo: 'IV', od: 17, do: 23, vyska: 140 },
  { id: 'd5', cislo: 'V', od: 24, do: 30, vyska: 210 },
]

/** čí je okolí soustavy (docs/OBLOUK_12_30.md); neuvedené patří Pomezí */
export const STRANA_UZLU: Record<string, Strana> = {
  mission00: 'avalon', mission01: 'avalon', mission11: 'avalon', mission17: 'avalon',
  mission21: 'avalon', mission30: 'avalon',
  mission08: 'kaledon', mission20: 'kaledon', mission27: 'kaledon',
  mission07: 'dorada', mission09: 'dorada', mission10: 'dorada', side03: 'dorada',
  mission13: 'dorada', mission16: 'dorada', mission19: 'dorada', mission23: 'dorada',
  mission24: 'dorada', mission25: 'dorada', mission26: 'dorada', mission28: 'dorada', mission29: 'dorada',
}

/** výjimky z výšky vrstvy: poslední hlídka se vrací dolů ke Strážné bráně */
export const VYSKA_UZLU: Record<string, number> = { mission30: 40 }

/** je mise odemčená? (start nebo splněný požadavek); vyčištěné zůstávají hratelné */
export function isMissionUnlocked(id: string, cleared: readonly string[]): boolean {
  const n = CAMPAIGN_NODES.find(node => node.id === id)
  if (!n) return false
  // už vyčištěná mise zůstává hratelná i kdyby se řetěz požadavků změnil
  // (např. veterán z dob, kdy kampaň začínala misí 1, ne akademií)
  if (cleared.includes(id)) return true
  return !n.requires || cleared.includes(n.requires)
}
