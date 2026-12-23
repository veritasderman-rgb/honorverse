/**
 * Bojová kamera — sběr salv z událostí simulace. ČISTÝ modul (bez DOM a three.js).
 *
 * Osud salvy je znám až po doletu: odpal (launch) založí záznam, zásahy, minutí
 * a sestřely ho plní a ve chvíli, kdy je po poslední raketě, vrátíme hotový
 * výsledek i s geometrií (kdo pálil, odkud, kterým bokem, jak stál cíl).
 */
import type { LossCause, Side, SimEvent, SimState, ShipState, Vec2 } from '../../sim/types'
import { poskozeniZeStavu, type Poskozeni } from './poskozeni'

/** co se stalo s jednou raketou */
export type Osud = 'zasah' | 'mimo' | 'cm' | 'pdlc' | 'klin' | 'navnada' | 'svedena'

export interface LodVZaberu {
  id: number
  trida: string
  jmeno: string
  strana: Side
  /** kurz přídě (rad, matematicky, y nahoru — jako v simu) */
  kurz: number
  klin: boolean
  /** odvalená loď: směr, ke kterému obrací klín (rad), jinak null */
  odval: number | null
  /** co je na lodi rozbité; chybí = nepoškozená */
  poskozeni?: Poskozeni
}

export interface VysledekSalvy {
  salvoId: number
  strelec: LodVZaberu
  cil: LodVZaberu
  /** směr střelec → cíl při odpalu (rad) */
  smer: number
  /** směr příletu raket k cíli při dopadu (rad) */
  prilet: number
  /** vzdálenost při odpalu (km) — do záběru jde zkrácená, tady skutečná */
  dalka: number
  bok: 'levobok' | 'pravobok'
  raket: number
  /** rakety letěly z tažených plošin, ne z boku lodi */
  plosiny?: boolean
  /** osud každé rakety, seřazený podle času */
  osudy: Osud[]
  /** cíl touto salvou zanikl */
  znicen: boolean
  /** poškození cíle před dopadem (v `cil` je stav po něm) */
  cilPred?: Poskozeni
}

interface Rozdelana {
  id: number
  raket: number
  plosiny: boolean
  strelec: LodVZaberu
  odkud: Vec2
  smer: number | null
  dalka: number
  cilId: number | null
  cilPred?: Poskozeni
  osudy: Osud[]
  videna: boolean
}

const OSUD_PRICINY: Record<LossCause, Osud> = {
  cm: 'cm', pdlc: 'pdlc', wedge: 'klin', dud: 'mimo', decoy: 'navnada',
  ecm: 'svedena', link: 'svedena', expired: 'svedena', lost: 'svedena',
}

const uhel = (z: Vec2, k: Vec2): number => Math.atan2(k.y - z.y, k.x - z.x)

/** rozdíl úhlů v rozsahu (−π, π⟩ */
export const rozdilUhlu = (a: number, b: number): number => {
  const d = (a - b) % (2 * Math.PI)
  return d > Math.PI ? d - 2 * Math.PI : d <= -Math.PI ? d + 2 * Math.PI : d
}

/** bok, kterým loď pálí na cíl: strana přivrácená k cíli (y nahoru → kladný úhel = levobok) */
export function palebnyBok(kurz: number, smer: number): 'levobok' | 'pravobok' {
  return rozdilUhlu(smer, kurz) >= 0 ? 'levobok' : 'pravobok'
}

export const portret = (s: ShipState): LodVZaberu => ({
  id: s.id, trida: s.classId, jmeno: s.name, strana: s.side,
  kurz: s.heading, klin: s.wedgeOn, odval: s.rolledTo,
  poskozeni: poskozeniZeStavu(s),
})

export class SberacSalv {
  private bezi = new Map<number, Rozdelana>()

  /** dávka událostí + stav po nich → salvy, které se právě vyřídily */
  zpracuj(udalosti: readonly SimEvent[], stav: SimState): VysledekSalvy[] {
    const lod = (id: number | null | undefined): ShipState | undefined =>
      stav.ships.find(s => s.id === id)
    const znicene = new Set<number>()

    for (const u of udalosti) {
      if (u.kind === 'shipDestroyed' && u.shipId != null) znicene.add(u.shipId)
      if (u.salvoId == null) continue
      if (u.kind === 'launch') {
        const s = lod(u.shipId)
        if (!s || !u.count) continue
        this.bezi.set(u.salvoId, {
          // odpal, u kterého má čas zpomalit, je jedině salva z plošin
          id: u.salvoId, raket: u.count, plosiny: u.slowdown === true, strelec: portret(s), odkud: { ...s.pos },
          smer: null, dalka: 0, cilId: null, osudy: [], videna: false,
        })
        continue
      }
      const z = this.bezi.get(u.salvoId)
      if (!z) continue
      if (u.kind === 'missileHit') z.osudy.push('zasah')
      else if (u.kind === 'missileKilled' || u.kind === 'missileMiss') {
        z.osudy.push(OSUD_PRICINY[u.cause ?? 'link'])
      } else continue
      // u protirakety je shipId loď, která střílela — může krýt někoho jiného;
      // 'lost' zase ukazuje na dávno zničený cíl
      if (u.cause !== 'cm' && u.cause !== 'lost') z.cilId = u.shipId ?? z.cilId
    }

    const hotove: VysledekSalvy[] = []
    for (const z of this.bezi.values()) {
      const leti = stav.missiles.filter(m => m.salvoId === z.id && m.phase !== 'dead')
      if (leti.length > 0) { z.videna = true; z.cilId = leti[0].targetId }
      const cil = lod(z.cilId)
      if (cil && z.smer == null) {
        z.smer = uhel(z.odkud, cil.pos)
        z.dalka = Math.hypot(cil.pos.x - z.odkud.x, cil.pos.y - z.odkud.y)
      }
      // dokud nepadl první zásah, je to stav před dopadem
      if (cil && !z.osudy.includes('zasah')) z.cilPred = poskozeniZeStavu(cil)
      const vyrizeno = z.osudy.length >= z.raket || (leti.length === 0 && (z.videna || z.osudy.length > 0))
      if (!vyrizeno) continue
      this.bezi.delete(z.id)
      if (!cil || z.smer == null) continue // nevíme, na koho letěla → raději nic
      while (z.osudy.length < z.raket) z.osudy.push('svedena')
      hotove.push({
        salvoId: z.id, strelec: z.strelec, cil: portret(cil),
        smer: z.smer, prilet: uhel(z.odkud, cil.pos), dalka: z.dalka,
        bok: palebnyBok(z.strelec.kurz, z.smer),
        raket: z.raket, osudy: z.osudy.slice(0, z.raket),
        znicen: znicene.has(cil.id), cilPred: z.cilPred, ...(z.plosiny ? { plosiny: true } : {}),
      })
    }
    return hotove
  }
}

/** kolik raket potkal daný osud */
export const kolik = (v: VysledekSalvy, ...o: Osud[]): number =>
  v.osudy.filter(x => o.includes(x)).length
