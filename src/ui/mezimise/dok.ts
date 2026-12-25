/**
 * Dok mezi misemi (C3): po vyhrané kampaňové misi dostane hráč pár dní a dílů.
 * Každá volba je jen přídavek do VSTUPU příští mise; kdo nic nevybere, má
 * přesně tu sílu jako dřív. Volby platí, dokud hráč nevyhraje další misi
 * (porážka a opakování je nespotřebuje). Uložení: 'wob-dok' s verzí.
 */
import type { Scenario, ShipBuffs, SimState } from '../../sim/types'
import { SHIP_CLASSES } from '../../data/defs'
import { SOLO } from '../../data/rewards'
import { jizvyLodi, ulozJizvy } from '../bojkamera/jizvy'
import { jePoskozena, poskozeniZeStavu } from '../bojkamera/poskozeni'
import { CREW_IDS, loadCrew, saveCrew, uzdrav } from '../posadka/stav'
import type { CrewId } from '../../data/posadka'

const KLIC = 'wob-dok'
/** „prakticky permanentní" — stejně jako veteránství */
const NAVZDY = 1e12

export const OPRAVY_NASOBEK = 1.25
export const RAKETY_NASOBEK = 1.2
export const OBRANA_NASOBEK = 1.25
export const POSILA = { classId: 'dd-vichr', name: 'ANS Jiskra' } as const
/** posila má vlastní záporné id, aby neposunula čísla lodí, na která míří mise */
export const POSILA_ID = -1
const ROZESTUP = 320_000

export type Volba =
  | `oprava:${string}` | 'rakety' | 'obrana' | 'plosiny' | 'posila' | `volno:${CrewId}`

export interface Poskozena { name: string; classId: string; trup: number }

export interface Dok {
  v: 1
  /** mise, po které dok vznikl */
  po: string
  dny: number
  dily: number
  /** při ztrátách pošle admiralita posilu levněji */
  ztraty: boolean
  poskozene: Poskozena[]
  vybrano: Volba[]
  /** volby, které už se propsaly (oprava, volno) a nejdou vrátit */
  hotovo: Volba[]
}

/** přídel podle výsledku mise; prohrávající nedostane méně, jen jinak */
export function pridel(v: { vsechnyCile: boolean; ztraty: number }): { dny: number; dily: number } {
  return { dny: 2 + (v.vsechnyCile ? 1 : 0), dily: 3 + (v.ztraty === 0 ? 1 : 0) }
}

/** co z přídělu ubraly trasa a sklady (tazeni.ts) a jak vzdálenost skladu mění cenu dílů */
export interface MimoDok { dny: number; dily: number; cenik: -1 | 0 | 1 }
/** hráč, který na mapě nic nezařídil */
export const NIC: Readonly<MimoDok> = { dny: 0, dily: 0, cenik: 0 }

export function cena(volba: Volba, ztraty: boolean, cenik: MimoDok['cenik'] = 0): { dny: number; dily: number } {
  if (volba.startsWith('volno:')) return { dny: 2, dily: 0 }
  // blízký sklad jeden díl ušetří, daleký přidá; zadarmo práce není nikdy
  const dily = (n: number): number => Math.max(1, n + cenik)
  if (volba.startsWith('oprava:')) return { dny: 1, dily: dily(1) }
  if (volba === 'posila') return { dny: 2, dily: dily(ztraty ? 1 : 2) }
  return { dny: 1, dily: dily(volba === 'obrana' ? 1 : 2) }
}

export function zbyva(d: Dok, m: MimoDok = NIC): { dny: number; dily: number } {
  return d.vybrano.reduce((z, v) => {
    const c = cena(v, d.ztraty, m.cenik)
    return { dny: z.dny - c.dny, dily: z.dily - c.dily }
  }, { dny: d.dny - m.dny, dily: d.dily - m.dily })
}

export function lzeVybrat(d: Dok, v: Volba, m: MimoDok = NIC): boolean {
  const z = zbyva(d, m)
  const c = cena(v, d.ztraty, m.cenik)
  return !d.vybrano.includes(v) && c.dny <= z.dny && c.dily <= z.dily
}

/** přidá nebo (nehotovou) odebere volbu */
export function prepni(d: Dok, v: Volba, m: MimoDok = NIC): Dok {
  if (d.hotovo.includes(v)) return d
  if (d.vybrano.includes(v)) return { ...d, vybrano: d.vybrano.filter(x => x !== v) }
  return lzeVybrat(d, v, m) ? { ...d, vybrano: [...d.vybrano, v] } : d
}

/** nový dok z konce vyhrané mise */
export function dokZeStavu(state: SimState, missionId: string): Dok {
  const own = state.ships.filter(s => s.side === 'player')
  const ztraty = own.filter(s => s.destroyed).length
  const poskozene = own
    .filter(s => !s.destroyed && SHIP_CLASSES[s.classId]
      && jePoskozena({ ...poskozeniZeStavu(s), klin: 1 }))
    .map(s => ({
      name: s.name, classId: s.classId,
      trup: Math.round(100 * Math.max(0, s.hull) / SHIP_CLASSES[s.classId].hullPoints),
    }))
    .sort((a, b) => a.trup - b.trup)
    .slice(0, 4)
  const vsechnyCile = state.objectives.every(o => o.state === 'done')
  return {
    v: 1, po: missionId, ...pridel({ vsechnyCile, ztraty }), ztraty: ztraty > 0,
    poskozene, vybrano: [], hotovo: [],
  }
}

const jeVolba = (v: unknown): v is Volba => typeof v === 'string'
  && (/^oprava:./.test(v) || ['rakety', 'obrana', 'plosiny', 'posila'].includes(v)
    || CREW_IDS.some(id => v === `volno:${id}`))

export function parseDok(raw: string | null): Dok | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Partial<Dok> | null
    if (!p || p.v !== 1 || typeof p.po !== 'string') return null
    if (!Number.isFinite(p.dny) || !Number.isFinite(p.dily)) return null
    const volby = (x: unknown): Volba[] => Array.isArray(x) ? [...new Set(x.filter(jeVolba))] : []
    return {
      v: 1, po: p.po, dny: p.dny!, dily: p.dily!, ztraty: p.ztraty === true,
      poskozene: Array.isArray(p.poskozene)
        ? p.poskozene.filter(s => !!s && typeof s.name === 'string' && typeof s.classId === 'string') : [],
      vybrano: volby(p.vybrano), hotovo: volby(p.hotovo),
    }
  } catch { return null }
}

export function nactiDok(): Dok | null {
  try { return parseDok(localStorage.getItem(KLIC)) } catch { return null }
}
export function ulozDok(d: Dok): void {
  try { localStorage.setItem(KLIC, JSON.stringify(d)) } catch { /* noop */ }
}
export function zrusDok(): void {
  try { localStorage.removeItem(KLIC) } catch { /* noop */ }
}

/** odchod z doku: propíše opravy (zmizí jizvy) a volno (zraněný se uzdraví) */
export function potvrdDok(d: Dok): Dok {
  const nove = d.vybrano.filter(v => !d.hotovo.includes(v)
    && (v.startsWith('oprava:') || v.startsWith('volno:')))
  for (const v of nove) {
    const [druh, co] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)]
    if (druh === 'volno') saveCrew(uzdrav(loadCrew(), co as CrewId))
    else {
      const l = d.poskozene.find(s => s.name === co)
      // nepoškozená loď v zápisu jizev = smazání jejích starých stop
      if (l && jizvyLodi(l.name, l.classId)) ulozJizvy({ ships: [celaLod(l)] })
    }
  }
  const out = { ...d, hotovo: [...d.hotovo, ...nove] }
  ulozDok(out)
  return out
}

function celaLod(l: Poskozena): SimState['ships'][number] {
  const subsystems = {
    impellerFwd: 1, impellerAft: 1, sidewallPort: 1, sidewallStbd: 1, tubesPort: 1,
    tubesStbd: 1, energyPort: 1, energyStbd: 1, pdlc: 1, cm: 1, sensors: 1, ecm: 1,
  }
  return {
    side: 'player', name: l.name, classId: l.classId, destroyed: false, subsystems,
    hull: SHIP_CLASSES[l.classId]?.hullPoints ?? 1,
  } as unknown as SimState['ships'][number]
}

/** volby, které do sólové mise neletí: nic, co by přidalo loď nebo plošinu */
export const doSola = (v: Volba): boolean => v !== 'posila' && v !== 'plosiny'
/** volby platné pro danou misi */
export const volbyProMisi = (volby: readonly Volba[], mise: string | null): Volba[] =>
  mise && SOLO.has(mise) ? volby.filter(doSola) : [...volby]

/** vrátí KLON scénáře s volbami z doku; bez voleb je to tentýž scénář */
export function applyDok(scenario: Scenario, dok: Dok | null): Scenario {
  if (!dok) return scenario
  const vybrano = volbyProMisi(dok.vybrano, scenario.id)
  if (vybrano.length === 0) return scenario
  const sc = structuredClone(scenario)
  const own = sc.ships.filter(s => s.side === 'player')
  const vlajka = own[0]
  if (!vlajka) return sc

  if (vybrano.includes('posila') && !sc.ships.some(s => s.name === POSILA.name)) {
    sc.ships.push({
      id: POSILA_ID, classId: POSILA.classId, side: 'player', name: POSILA.name,
      pos: { x: vlajka.pos.x - ROZESTUP, y: vlajka.pos.y + ROZESTUP },
      vel: { ...vlajka.vel }, heading: vlajka.heading ?? 0,
      doctrine: 'player', activeSensors: vlajka.activeSensors ?? false, wedgeOn: vlajka.wedgeOn ?? true,
    })
    // porážka „ztratil jsi N lodí" počítá i posilu: posuň práh, ať neuškodí
    for (const tr of sc.triggers) {
      if (!tr.actions.some(a => a.kind === 'loseMission')) continue
      tr.conditions = tr.conditions.map(c =>
        c.kind === 'shipsDestroyedCount' && c.side === 'player' && c.count !== undefined
          ? { ...c, count: c.count + 1 } : c)
    }
  }

  const lode = sc.ships.filter(s => s.side === 'player')
  for (const spec of lode) {
    const def = SHIP_CLASSES[spec.classId]
    if (!def) continue
    if (vybrano.includes('rakety')) {
      spec.missiles = Math.round((spec.missiles ?? def.magazineMissiles) * RAKETY_NASOBEK)
    }
    if (vybrano.includes('obrana')) {
      spec.cms = Math.round((spec.cms ?? def.magazineCMs) * OBRANA_NASOBEK)
      spec.decoys = Math.round((spec.decoys ?? def.decoyCount) * OBRANA_NASOBEK)
    }
    if (vybrano.includes('plosiny') && (def.podCapacity ?? 0) > 0) {
      spec.pods = (spec.pods ?? def.podCapacity ?? 0) + 1
    }
  }

  for (const v of vybrano) {
    if (!v.startsWith('oprava:')) continue
    // loď v misi nemusí letět: náhradní díly pak dostane vlajková
    const spec = lode.find(s => s.name === v.slice(7)) ?? vlajka
    const b: ShipBuffs = spec.buffs
      ? { ...spec.buffs }
      : { lockBonus: 0, lockUntil: 0, repairBonus: 1, repairUntil: 0 }
    b.repairBonus = (b.repairUntil > 0 ? b.repairBonus : 1) * OPRAVY_NASOBEK
    b.repairUntil = NAVZDY
    spec.buffs = b
  }
  return sc
}
