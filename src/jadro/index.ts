/** Veřejné rozhraní jádra: čisté deterministické funkce bez DOM a bez three.js. */
export * from './typy'
export * from './data'
export { novaBitva, novaMise, pocetLodi } from './nova'
export { zkontrolujZadani } from './mise'
export { provedKolo, vychoziRozkaz, srovnejRozkazy, sectiVysledek, vBoji } from './kolo'
export { odhad, domnenka } from './odhad'
export { dosahLetu, letZaKolo, letiPruletem, odkrytiSekce, orizniKam, polomerSvazu, urciSmer } from './geometrie'
export { nahoda, smichej } from './nahoda'
