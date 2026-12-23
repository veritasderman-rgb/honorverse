/**
 * Bojová kamera — události mimo běžnou salvu: zničení, kapitulace, těžký zásah
 * vlastní lodi. ČISTÝ modul. Kdo loď dorazil, se bere z poslední salvy, která
 * ji zasáhla; u energetických zbraní ze střelce, když ho jde určit.
 */
import { SHIP_CLASSES } from '../../data/defs'
import type { SimEvent, SimState, ShipState } from '../../sim/types'
import { strelecEnergie } from './energie'
import { poskozeniZeStavu, type Poskozeni } from './poskozeni'
import { portret, type LodVZaberu } from './salvy'

export type DruhUdalosti = 'zniceni' | 'kapitulace' | 'tezkyZasah'

export interface UdalostLodi {
  druh: DruhUdalosti
  lod: LodVZaberu
  /** loď, která to způsobila */
  kdo: LodVZaberu | null
  /** směr, odkud zásah přišel (rad, od střelce k lodi) */
  smer: number | null
  raket: number
  zasahu: number
  /** ránu zasadily energetické zbraně, ne rakety */
  energie?: boolean
  /** stav lodi těsně před ranou */
  pred: Poskozeni
}

/** jaká ztráta trupu v krátkém okně je „těžký zásah" (podíl trupu třídy) */
export const TEZKY_ZASAH = 0.16
/** okno, ve kterém se ztráty sčítají (s simulace) */
const OKNO = 20
/** jak dlouho se zásah počítá za příčinu zničení (s simulace) */
const PRICINA = 90

interface Salva { strelec: number; raket: number }
interface Utok { salvoId: number; t: number; zasahu: number; strelec?: number }
interface Minulost { t: number; hull: number; stav: Poskozeni }

export class SberacUdalosti {
  private salvy = new Map<number, Salva>()
  private utoky = new Map<number, Utok>()
  private trupy = new Map<number, Minulost[]>()
  private vzdala = new Set<number>()
  private prvni = true

  zpracuj(udalosti: readonly SimEvent[], stav: SimState): UdalostLodi[] {
    const lod = (id: number | undefined): ShipState | undefined => stav.ships.find(s => s.id === id)
    const znicene: number[] = []
    for (const u of udalosti) {
      if (u.kind === 'launch' && u.salvoId != null && u.shipId != null) {
        this.salvy.set(u.salvoId, { strelec: u.shipId, raket: u.count ?? 0 })
      } else if (u.kind === 'missileHit' && u.salvoId != null && u.shipId != null) {
        const a = this.utoky.get(u.shipId)
        if (a?.salvoId === u.salvoId) { a.zasahu++; a.t = u.t } else {
          this.utoky.set(u.shipId, { salvoId: u.salvoId, t: u.t, zasahu: 1 })
        }
      } else if (u.kind === 'energyHit' && u.shipId != null) {
        const s = strelecEnergie(u, stav)
        if (s) this.utoky.set(u.shipId, { salvoId: -1, t: u.t, zasahu: 0, strelec: s.id })
        else this.utoky.delete(u.shipId)
      } else if (u.kind === 'shipDestroyed' && u.shipId != null) znicene.push(u.shipId)
    }

    const ven: UdalostLodi[] = []
    const popis = (druh: DruhUdalosti, s: ShipState): UdalostLodi => {
      const a = this.utoky.get(s.id)
      const plati = a && stav.t - a.t <= PRICINA
      const salva = plati ? this.salvy.get(a.salvoId) : undefined
      const kdo = lod(plati && a.strelec != null ? a.strelec : salva?.strelec)
      return {
        druh, lod: portret(s), kdo: kdo ? portret(kdo) : null,
        smer: kdo ? Math.atan2(s.pos.y - kdo.pos.y, s.pos.x - kdo.pos.x) : null,
        raket: kdo ? salva?.raket ?? 0 : 0, zasahu: kdo ? a!.zasahu : 0,
        ...(kdo && !salva ? { energie: true } : {}),
        pred: this.trupy.get(s.id)?.[0]?.stav ?? poskozeniZeStavu(s),
      }
    }
    for (const id of znicene) {
      const s = lod(id)
      if (s) ven.push(popis('zniceni', s))
    }
    for (const s of stav.ships) {
      // loď, která se vzdala už před začátkem sledování, novinka není
      if (s.surrendered && !this.vzdala.has(s.id)) {
        this.vzdala.add(s.id)
        if (!this.prvni) ven.push(popis('kapitulace', s))
      }
      if (s.destroyed) { this.trupy.delete(s.id); continue }
      const plny = SHIP_CLASSES[s.classId]?.hullPoints ?? 1
      const h = (this.trupy.get(s.id) ?? []).filter(x => stav.t - x.t <= OKNO)
      if (h.length > 0 && (h[0].hull - s.hull) / plny >= TEZKY_ZASAH) {
        this.trupy.set(s.id, h)
        ven.push(popis('tezkyZasah', s))
        h.length = 0
      }
      // drží se jen vrcholy okna: beze změny trupu stačí poslední záznam
      if (h.length === 0 || h[h.length - 1].hull !== s.hull) h.push({ t: stav.t, hull: s.hull, stav: poskozeniZeStavu(s) })
      else h[h.length - 1].t = stav.t
      this.trupy.set(s.id, h)
    }
    this.prvni = false
    return ven
  }
}
