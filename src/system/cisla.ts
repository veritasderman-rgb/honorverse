/** Čísla plavby na jednom místě. Délka = světelná minuta, čas = hodina, rychlost = sv. min. za hodinu. */
import type { Obtiznost } from '../jadro/typy'

export const KROKU = 24
export const DT = 1 / KROKU
/** světlo za hodinu */
export const SVETLO = 60
/** polovina mapy vodorovně a svisle; dál už žádný rozkaz nevede */
export const MEZ = 32
export const MEZ_VYSKY = 8

export const RYCHLOST = { /** běžný let */ let: 4.6, /** víc motory nedají */ max: 7, /** rychleji Majákem projít nejde */ majak: 3.5, /** stojí */ stoji: 0.4 }
/** Zrychlení nejpomalejšího svazu: tolik má křižník, ostatní podle dosahu letu v bitvě. */
export const ZRYCHLENI = { zaklad: 1.6, let: 230, mocnina: 0.5, /** seřazuje se po střetu */ rozhazene: 0.5 }
export const PALIVO = { max: 100, start: 70, /** za změnu rychlosti o jedna */ zaRychlost: 3.5, /** za hodinu doplňování */ zaHodinu: 30, /** sběrače za hodinu bez motorů a kam až naplní */ sberace: 4, sberaceDo: 24 }
export const NABOJE = { max: 100, start: 80, zaHodinu: 25, miny: 15, /** plná bitva spotřebuje */ souboj: 40, prulet: 15 }

/** Na jakou dálku je co vidět. */
export const DOHLED = { /** motory naplno */ zablesk: 45, /** letí setrvačností */ klid: 16, tise: 5, /** v pásu kamení */ pas: 0.5, /** jak rychle se kontakt ztratí, hodin */ ztrata: 0.3, zapomenout: 12 }
/** S jakým zrychlením se počítá u cizích, když je nevidíme. */
export const ODHAD_ZRYCHLENI = 2
export const NEJISTOTA_MAX = 14

export const STRET = {
  dalka: 0.5, /** od téhle vzájemné rychlosti je to jen průlet */ prulet: 3,
  /** kdo druhého uviděl teprve před chvílí, je překvapený; hodin */ prekvapeni: 0.2,
  klidPrulet: 3, klidSouboj: 5, kolPrulet: 4, kolSouboj: 11, kolPrepadeni: 10,
  /** odmítnutí průletu */ uhybPalivo: 8, uhybDalka: 0.25,
}
export const MINY = { polomer: 0.9, /** díl lodí při plné síle pole */ ztraty: 0.1, dohled: 1.5 }
/** Jak dlouho musí hráč u zavřeného Majáku stát, než ho nahodí; hodin. Nikdo ozbrojený u toho nesmí překážet. */
export const NAHOZENI = 0.5
/** Díl ztracených lodí, které se dají po střetu posbírat a spravit, když se hodinu počká bez motorů. */
export const CLUNY = 0.2
/** o kolik hodin po lhůtě je flotila odříznutá */
export const ODRIZNUTI = 14
/** Soupeř podle obtížnosti: násobek síly, kolik uskupení navíc, jak daleko vidí do budoucna (0..1). */
export const SOUPER: Record<Obtiznost, { sila: number; navic: number; predvida: number }> = {
  lehka: { sila: 0.8, navic: -1, predvida: 0.25 }, stredni: { sila: 1.2, navic: 0, predvida: 0.55 }, tezka: { sila: 1.4, navic: 1, predvida: 0.85 },
}
