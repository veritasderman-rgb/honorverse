/** Stav celé hry pro UI. UI čte `hra.stav`, volá akce, přihlásí se přes `hra.odber`. Vlastní hlavní vlákno. */
import type { Odhad, Rozkaz, StavBitvy, Udalost, Zamer, ZaznamKola, NastaveniBitvy, Formace, Postoj, Zasah } from '../jadro/typy'

export type Faze = 'menu' | 'nahravani' | 'planovani' | 'prehravani' | 'shrnuti' | 'konec'
export interface HraStav {
  faze: Faze
  nahrano: number                       // 0..1 při fázi nahravani
  nastaveni: NastaveniBitvy
  bitva: StavBitvy | null
  vybrany: string | null
  najety: string | null
  rozkazy: Record<string, Rozkaz>       // rozkazy hráče na toto kolo (vždy kompletní)
  zamery: Zamer[]
  odhady: Record<string, Odhad>
  veleniZbyva: number
  rezim: 'pohyb' | 'cil' | 'kryt'
  zaznam: ZaznamKola | null             // poslední odehrané kolo
  historie: ZaznamKola[]
  cas: number                           // čas přehrávání 0..DELKA_KOLA
  rychlost: number                      // 1, 2, 4
  film: boolean                         // filmová kamera
  hlasky: { klic: number; udalost: Udalost }[] // čerstvé události, UI z nich dělá hlášky
  napoveda: number | null               // krok průvodce, null = vypnuto
  zvuk: { hudba: number; efekty: number; ticho: boolean }
}
export interface HraAkce {
  nastavit(n: Partial<NastaveniBitvy>): void
  zacit(): Promise<void>
  vybrat(id: string | null): void
  rezim(r: HraStav['rezim']): void
  formace(id: string, f: Formace): void
  postoj(id: string, p: Postoj): void
  zasah(id: string, z: Zasah | null): void
  hladina(id: string, h: -1 | 0 | 1): void
  cil(id: string, cil: string | null): void
  kryt(id: string, koho: string | null): void
  zpet(): void                          // vrátí poslední změnu rozkazu
  zrusit(id: string): void              // výchozí rozkaz
  poradit(): void                       // štáb vyplní rozkazy všem, kdo ještě žádný nemají
  provest(): Promise<void>
  znovuPrehrat(): Promise<void>
  dalsiKolo(): void
  preskocit(): void
  rychlost(r: number): void
  film(z: boolean): void
  kamera(k: 'prehled' | 'zboku' | 'shora' | 'svaz'): void
  vzdat(): void
  doMenu(): void
  napoveda(k: number | null): void
  zvuk(z: Partial<HraStav['zvuk']>): void
}
export interface Hra { readonly stav: HraStav; akce: HraAkce; odber(f: (s: HraStav) => void): () => void }
