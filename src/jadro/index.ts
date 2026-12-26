/** Veřejné rozhraní jádra: čisté deterministické funkce bez DOM a bez three.js. */
export * from './typy'
export * from './data'
export { novaBitva, novaMise, pocetLodi } from './nova'
export { zkontrolujZadani } from './mise'
export { provedKolo, vychoziRozkaz, srovnejRozkazy, sectiVysledek, vBoji } from './kolo'
export { odhad, domnenka } from './odhad'
export { dosahLetu, letZaKolo, letiPruletem, odkrytiSekce, odstupKryti, orizniKam, polomerSvazu, ucinekRysu, urciSmer } from './geometrie'
export { nahoda, smichej } from './nahoda'
export {
  dohled, dostrelNa, dostrelZbrane, dostrely, hladinaVyska, hrozby, jeRychly, kamDoleti, majiMiny, proti, silneProti, slabeProti, vodorovne, vyzbrojSvazu, zbrane, zbyvaZasoby,
  type Dolet, type Dostrel, type Hrozba, type Proti, type ZbranPlna,
} from './vyzbroj'
export { coVidi, kontakt, znama, vidiMiny, JMENA_VELIKOSTI, type Kontakt, type VelikostKontaktu, type VidenyStav } from './videni'
export { doPasma, jdeRozestavit, prekryv, rozestav, stabRozestavi, type Rozestaveni } from './rozestaveni'
export * from './sestavy'
