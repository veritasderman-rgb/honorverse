import type { StavBitvy, Udalost } from '../jadro/typy'
import type { Faze } from '../hra/hra'
/** Kde se to stalo vůči kameře: dalka 0 (zblízka) … 1 (druhý konec bojiště), pan −1 (vlevo) … 1 (vpravo). */
export interface Kde { dalka: number; pan: number }
/** Nálada obrazovky tažení, když ji hra zná lépe než zvuk. */
export type Nalada = 'klid' | 'napeti' | 'smutek' | 'nadeje'
/** Efekty, které si hra volá sama (nejsou to události záznamu). */
export type Efekt = 'odlet' | 'stitZap' | 'stitPad' | 'sekce' | 'jadro' | 'posily' | 'prebeh' | 'cilSplnen' | 'cilNesplnen' | 'povyseni' | 'nakup' | 'psani' | 'radio' | 'radioSouper'
/** Implementuje src/zvuk/index.ts → vytvorZvuk(). Nic nehraje před prvním dotykem (pravidla prohlížečů). */
export interface Zvuk {
  // efekt, vysilacka a motory jsou nepovinné jen kvůli náhražkám v testech; vytvorZvuk() je má vždy
  faze(f: Faze, bitva: StavBitvy | null, o?: { nalada?: Nalada }): void   // hudba podle fáze a průběhu
  udalost(u: Udalost, bitva: StavBitvy, rychlost: number, kde?: Kde): void
  klik(druh: 'vyber' | 'rozkaz' | 'chyba' | 'provest'): void
  hlasitost(h: { hudba: number; efekty: number; ticho: boolean }): void
  /** jednorázový efekt; 'psani' se smí volat na každý znak */
  efekt?(druh: Efekt): void
  /** klik a šum vysílačky; hudba na chvíli ustoupí, ať se text dá číst */
  vysilacka?(strana: 'hrac' | 'souper'): void
  /** jak blízko je kamera flotile (0 daleko … 1 u trupu); hlasitost motorů při přehrávání */
  motory?(blizkost: number): void
}
