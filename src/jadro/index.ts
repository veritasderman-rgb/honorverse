/** Veřejné rozhraní jádra: čisté deterministické funkce bez DOM a bez three.js. */
export * from './typy'
export * from './data'
export { novaBitva, pocetLodi } from './nova'
export { provedKolo, vychoziRozkaz, srovnejRozkazy, sectiVysledek, vBoji } from './kolo'
export { odhad, domnenka } from './odhad'
export { dosahLetu, letZaKolo, orizniKam, polomerSvazu, urciSmer } from './geometrie'
export { nahoda, smichej } from './nahoda'
