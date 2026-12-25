/**
 * Volná bitva (skirmish, E1): hráč složí obě flotily a spustí vlastní střet.
 * Scénář se generuje deterministicky z konfigurace a posílá workeru přímo
 * (bridge.startScenario) — vítězství/porážka přes shipsDestroyedCount.
 */
import { vyberDne } from './denniVyber'
import type { Personality, Scenario, Side } from '../sim/types'
import { SHIP_CLASSES } from './defs'
import { getLang } from '../ui/i18n'

/** třídy nabízené ve stavbě bitvy — každá strana svou řadu (viz defs:
 *  Avalon = obrana a elektronika, Impérium = šířka salvy a zásobníky) */
export const SKIRMISH_CLASSES = [
  'dd-vichr', 'cl-sokol', 'ca-bastion', 'bc-praporec', 'dn-vladar',
] as const
export const SKIRMISH_CLASSES_ENEMY = [
  'dd-cadiz', 'cl-sevilla', 'ca-burgos', 'bc-aragon', 'dn-ural',
] as const

/** předvolby počáteční vzdálenosti flotil */
export const RANGE_PRESETS: { label: string; km: number }[] = [
  { label: 'Blízko · 1,5 M km', km: 1_500_000 },
  { label: 'Střed · 6 M km', km: 6_000_000 },
  { label: 'Daleko · 18 M km', km: 18_000_000 },
]

export interface SkirmishConfig {
  /** classId → počet lodí */
  player: Record<string, number>
  enemy: Record<string, number>
  /** počáteční vzdálenost flotil (km) */
  rangeKm: number
  /** seed simulace (determinismus) */
  seed: number
  /** povaha nepřátelského velitele; podle ní se vyplatí jiný plán */
  povaha?: Personality
}

/** povahy, které se ve volné bitvě hrají znatelně jinak */
export const VOLITELE_POVAHY = ['aggressive', 'cautious', 'cunning'] as const satisfies readonly Personality[]

/** jmenné zásobníky stran — kódová jména (DD-1) měly obě flotily stejná
 *  a na plotu splývaly; vlastní jména strany odliší na první pohled */
const ROYAL_NAMES = [
  'Dauntless', 'Vigilant', 'Resolute', 'Krahujec', 'Ostříž', 'Bouře',
  'Břitva', 'Hradba', 'Koruna', 'Polednice', 'Vichřice', 'Meč',
]
const IMPERIAL_NAMES = [
  'Toledo', 'Sevilla', 'Córdoba', 'Granada', 'Aragon', 'Castilla',
  'Navarra', 'León', 'Murcia', 'Salamanca', 'Zaragoza', 'Burgos',
]

/** postaví jednu flotilu do stěny podél osy y na daném boku */
function fleet(side: Side, counts: Record<string, number>, xSign: number, rangeKm: number): Scenario['ships'] {
  const ships: Scenario['ships'] = []
  const entries = Object.entries(counts).filter(([, n]) => n > 0)
  const total = entries.reduce((s, [, n]) => s + n, 0)
  const x = xSign * rangeKm / 2
  const spacing = 240_000
  const y0 = -((total - 1) * spacing) / 2
  const prefix = side === 'player' ? 'ANS' : 'IDS'
  const pool = side === 'player' ? ROYAL_NAMES : IMPERIAL_NAMES
  const heading = xSign > 0 ? Math.PI : 0 // pravá strana míří vlevo a naopak
  let slot = 0
  let idx = 0
  for (const [classId, n] of entries) {
    for (let i = 0; i < n; i++) {
      const base = pool[idx % pool.length]
      const cycle = Math.floor(idx / pool.length)
      idx++
      ships.push({
        classId, side, name: `${prefix} ${base}${cycle > 0 ? ` ${cycle + 1}` : ''}`,
        pos: { x, y: y0 + slot * spacing }, vel: { x: 0, y: 0 },
        heading, doctrine: side === 'player' ? 'player' : 'hunter',
        activeSensors: true, wedgeOn: true, throttle: 0.6,
      })
      slot++
    }
  }
  return ships
}

/** součet lodí ve flotile */
export const fleetTotal = (counts: Record<string, number>): number =>
  Object.values(counts).reduce((s, n) => s + Math.max(0, n | 0), 0)

/** vygeneruje scénář volné bitvy z konfigurace */
export function buildSkirmish(cfg: SkirmishConfig): Scenario {
  const playerShips = fleet('player', cfg.player, -1, cfg.rangeKm)
  const enemyShips = fleet('enemy', cfg.enemy, 1, cfg.rangeKm)
  if (cfg.povaha) for (const s of enemyShips) s.personality = cfg.povaha
  // nepřítel přilétá ve dvou výškách: každá druhá loď je nad rovinou, nebo pod ní
  const vyska = Math.min(2_500_000, cfg.rangeKm * 0.2)
  enemyShips.forEach((s, i) => { if (i % 2 === 1) s.pos = { ...s.pos, z: (i + (cfg.seed >>> 0)) % 4 < 2 ? vyska : -vyska } })
  const enemyTotal = enemyShips.length
  const playerTotal = playerShips.length
  const en = getLang() === 'en'
  return {
    id: 'skirmish',
    title: en ? 'Skirmish' : 'Volná bitva',
    briefing: en
      ? `Training engagement: ${playerTotal} vs ${enemyTotal} ${enemyTotal === 1 ? 'ship' : 'ships'}.\n\n`
        + 'Build a fleet, pick the range and destroy the opponent. You command your own '
        + 'ships (squadron doctrines work as in the campaign); the enemy attacks on his own.'
      : `Cvičný střet: ${playerTotal} vs ${enemyTotal} ${enemyTotal === 1 ? 'loď' : 'lodí'}.\n\n`
        + 'Slož flotilu, zvol vzdálenost a znič protivníka. Ovládáš vlastní lodě '
        + '(doktríny eskadry funguje jako v kampani); nepřítel útočí sám.',
    seed: cfg.seed >>> 0,
    rules: { crossingT: true, asteroidCover: true, vyska: true },
    // pole stranou osy střetu: kdo k němu uhne, může se schovat
    decor: [{
      kind: 'asteroids', radius: Math.max(900_000, cfg.rangeKm * 0.22), count: 60, seed: (cfg.seed >>> 0) % 997,
      center: { x: 0, y: (cfg.seed & 1 ? 1 : -1) * Math.max(1_800_000, cfg.rangeKm * 0.45) },
    }],
    ships: [...playerShips, ...enemyShips],
    objectives: [{ id: 'win', text: en ? 'Destroy the enemy fleet' : 'Znič nepřátelskou flotilu', state: 'open' }],
    triggers: [
      {
        id: 'win', once: true,
        conditions: [{ kind: 'shipsOutCount', side: 'enemy', count: enemyTotal }],
        actions: [
          { kind: 'objectiveComplete', objectiveId: 'win' },
          { kind: 'winMission', text: en ? 'Enemy fleet destroyed. Skirmish won.' : 'Nepřátelská flotila zničena. Volná bitva vyhrána.' },
        ],
      },
      {
        id: 'lose', once: true,
        conditions: [{ kind: 'shipsDestroyedCount', side: 'player', count: playerTotal }],
        actions: [{ kind: 'loseMission', text: en ? 'Your fleet is destroyed. Skirmish lost.' : 'Vaše flotila zničena. Volná bitva prohrána.' }],
      },
    ],
    ambient: '#12243a',
  }
}

// ---------- denní bitva (E4) ----------

/** bojová váha trupu (stavba denní bitvy, přesila, ukazatel převahy) */
export const HODNOTA_TRUPU: Record<string, number> = {
  LAC: 0.5, DD: 1, CL: 2, CA: 3.5, BC: 5, DN: 8, SD: 10, STN: 5,
}

export const hodnotaFlotily = (counts: Record<string, number>): number =>
  Object.entries(counts).reduce((s, [id, n]) => s + n * (HODNOTA_TRUPU[SHIP_CLASSES[id]?.hullCode ?? ''] ?? 0), 0)

/** meze denní bitvy: počet lodí na stranu a poměr síly nepřítele k hráči.
 *  Poměr je pod paritou až lehká přesila: imperiální trupy nesou stejnou váhu
 *  s širší salvou, takže 1 : 1 už je těžký boj. */
export const DENNI_MAX_LODI = 8
export const DENNI_POMER = { min: 0.8, max: 1.1 } as const
/** vybírané denní bitvy (viz denniVyber) smí být těžší: aspoň jeden plán je prokazatelně vyhrál */
export const DENNI_POMER_VYBER = { min: 1, max: 1.35 } as const

export interface DenniBitva {
  /** datum UTC „RRRR-MM-DD" */
  datum: string
  cfg: SkirmishConfig
  /** povahy velitelů (dodá src/sim); dokud žádné nejsou, chybí */
  povahy?: { nepritel: Personality }
  /** pořadí výzvy dne (vybírá ui/mezimise/vyzvy) */
  vyzvaCislo: number
  /** kolik ze čtyř bojových plánů bitvu při zkušebním přehrání vyhrálo */
  planu?: number
}

export const datumUTC = (ted: Date): string => ted.toISOString().slice(0, 10)

/** FNV-1a: z data udělá seed */
export function seedZData(datum: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < datum.length; i++) h = Math.imul(h ^ datum.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** mulberry32 — vlastní proud pro stavbu bitvy, simulace má svůj ze seedu */
function proud(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hodnotaTridy = (id: string): number => hodnotaFlotily({ [id]: 1 })

/** náhodně doplní flotilu k cílové váze; nepřestřelí `strop` */
function sloz(
  r: () => number, tridy: readonly string[], cil: number, strop: number,
): Record<string, number> {
  const out: Record<string, number> = {}
  let soucet = 0
  let lodi = 0
  while (soucet < cil && lodi < DENNI_MAX_LODI) {
    const zbyva = strop - soucet
    const volne = tridy.filter(id => hodnotaTridy(id) <= zbyva
      // nejvýš jeden dreadnought na stranu
      && !(SHIP_CLASSES[id].hullCode === 'DN' && out[id]))
    if (volne.length === 0) break
    // ke konci už jen to, čím se do cíle dá dostat (jinak dojdou místa)
    const nutne = (cil - soucet) / (DENNI_MAX_LODI - lodi)
    const velke = volne.filter(id => hodnotaTridy(id) >= nutne)
    const z = velke.length > 0 ? velke : volne
    const id = z[Math.floor(r() * z.length)]
    out[id] = (out[id] ?? 0) + 1
    soucet += hodnotaTridy(id)
    lodi++
  }
  return out
}

const POVAHY: readonly Personality[] = ['cautious', 'aggressive', 'spammer', 'cunning']

/** bitva dne: čistá funkce data (stejná pro všechny). Tabulka `denniVyber` říká,
 *  kolikátý pokus o složení se bere, aby o výhře rozhodoval plán, ne los. */
export function denniBitva(datum: string, povahy: readonly Personality[] = POVAHY): DenniBitva {
  const v = vyberDne(datum)
  const b = slozDenni(datum, v?.pokus ?? 0, v !== null, povahy)
  return v ? { ...b, planu: v.planu } : b
}

/** jeden pokus o složení bitvy dne; `daleko`: začíná se na střední vzdálenosti, aby byl čas něco rozhodnout */
export function slozDenni(datum: string, pokus: number, daleko: boolean, povahy: readonly Personality[] = POVAHY): DenniBitva {
  const seed = seedZData(pokus > 0 ? `${datum}#${pokus}` : datum)
  const r = proud(seed)
  const player = sloz(r, SKIRMISH_CLASSES, 6 + Math.floor(r() * 9), 16)
  const sila = hodnotaFlotily(player)
  const pomer = daleko ? DENNI_POMER_VYBER : DENNI_POMER
  const strop = sila * pomer.max
  const enemy = sloz(r, SKIRMISH_CLASSES_ENEMY, sila * ((daleko ? 1.05 : 0.85) + r() * 0.2), strop)
  // pojistka spodní meze (torpédoborec má váhu 1)
  while (hodnotaFlotily(enemy) < sila * pomer.min) enemy['dd-cadiz'] = (enemy['dd-cadiz'] ?? 0) + 1
  const los = r()
  const rangeKm = RANGE_PRESETS[!daleko && los < 0.6 ? 0 : 1].km
  const vyber = (): Personality => povahy[Math.floor(r() * povahy.length)]
  const vyzvaCislo = Math.floor(r() * 1000)
  return {
    datum, vyzvaCislo,
    cfg: { player, enemy, rangeKm, seed },
    ...(povahy.length > 0 ? { povahy: { nepritel: vyber() } } : {}),
  }
}
