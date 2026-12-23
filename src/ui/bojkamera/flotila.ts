/**
 * Bojová kamera — celkový záběr velké bitvy. ČISTÝ modul: kdy je bitva dost
 * velká, která salva ji zahajuje a které lodě se do obrazu vejdou.
 */
import type { SimEvent, SimState } from '../../sim/types'
import { SHIP_CLASSES } from '../../data/defs'
import { MODELY } from './pravidla'
import { portret, type LodVZaberu } from './salvy'

export interface Flotila {
  nase: LodVZaberu[]
  jejich: LodVZaberu[]
  /** rakety zahajovací salvy */
  raket: number
}

/** nejmenší počet bojových lodí na každé straně */
export const MIN_LODI = 4
/** kolik raket hráčovy strany v krátkém okně je „velká salva" */
export const VELKA_SALVA = 16
/** okno, ve kterém se odpaly sčítají (s simulace) */
const OKNO = 25
/** strop lodí v obraze podle zařízení */
export const STROP_LODI = { telefon: 10, slabsi: 14, pocitac: 26 } as const

/** silueta za kontakt, jehož třídu hráč nezná */
const NEZNAMY = 'ca-burgos'

const bojova = (trida: string): boolean => trida in MODELY && !/^(merch|disp|station)-/.test(trida)

/** živé bojové lodě obou stran; u nepřítele jen to, co hráč na senzorech opravdu vidí */
export function sestava(stav: SimState): Pick<Flotila, 'nase' | 'jejich'> {
  const podleVahy = (a: LodVZaberu, b: LodVZaberu): number =>
    SHIP_CLASSES[b.trida].hullPoints - SHIP_CLASSES[a.trida].hullPoints || a.id - b.id
  const nase = stav.ships.filter(s => s.side === 'player' && !s.destroyed && !s.surrendered && bojova(s.classId)).map(portret)
  const jejich = stav.contacts.player.flatMap(c => {
    const s = stav.ships.find(x => x.id === c.shipId)
    if (!s || s.side !== 'enemy' || s.destroyed || s.surrendered || c.memory) return []
    // nezařazený kontakt se počítá, ale jeho třídu záběr neprozradí
    const trida = c.classGuess in SHIP_CLASSES ? c.classGuess : NEZNAMY
    return bojova(trida) ? [{ ...portret(s), trida }] : []
  })
  return { nase: nase.sort(podleVahy), jejich: jejich.sort(podleVahy) }
}

export const jeVelka = (f: Pick<Flotila, 'nase' | 'jejich'>): boolean =>
  f.nase.length >= MIN_LODI && f.jejich.length >= MIN_LODI

/** výběr do obrazu: nejtěžší napřed, strany spravedlivě půl na půl */
export function vyberLode(f: Flotila, strop: number): Pick<Flotila, 'nase' | 'jejich'> {
  const pul = Math.floor(strop / 2)
  const n = Math.min(f.nase.length, Math.max(pul, strop - f.jejich.length))
  return { nase: f.nase.slice(0, n), jejich: f.jejich.slice(0, strop - n) }
}

/** hlídá odpaly hráčovy strany; velkou bitvu ohlásí při každé velké salvě, „jednou" hlídá režie */
export class SledovacFlotily {
  private odpaly: { t: number; raket: number }[] = []

  zpracuj(udalosti: readonly SimEvent[], stav: SimState): Flotila | null {
    const nove = udalosti.filter(u => u.kind === 'launch' && u.side === 'player')
    if (nove.length === 0) return null
    this.odpaly = this.odpaly.filter(o => stav.t - o.t <= OKNO)
    for (const u of nove) this.odpaly.push({ t: u.t, raket: u.count ?? 0 })
    const raket = this.odpaly.reduce((a, o) => a + o.raket, 0)
    if (raket < VELKA_SALVA) return null
    const s = sestava(stav)
    return jeVelka(s) ? { ...s, raket } : null
  }
}
