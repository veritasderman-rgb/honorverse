/** Stav celé hry pro UI. UI čte `hra.stav`, volá akce, přihlásí se přes `hra.odber`. Vlastní hlavní vlákno. */
import type { Replika, Rozhodnuti, StavTazeni, Volba, ZpravaPoMisi } from '../tazeni/typy'
import type { AkcePlavby, PlavbaStav } from './plavba'
import type { Odhad, Rozkaz, StavBitvy, Udalost, Zamer, ZaznamKola, NastaveniBitvy, Formace, Postoj, Zasah } from '../jadro/typy'

/** rozhovor…epilog jsou obrazovky tažení mezi bitvami */
/** rozestaveni = před 1. kolem rychlé bitvy: hráč přesouvá svazy ve svém pásmu a volí výzbroj */
/** vyprava = obrazovky režimu Průlom, plavba = mapa systému */
export type Faze = 'vyprava' | 'plavba' | 'rozestaveni' | 'rozhovor' | 'mapa' | 'brifink' | 'lodenice' | 'zprava' | 'epilog' | 'menu' | 'nahravani' | 'planovani' | 'prehravani' | 'shrnuti' | 'konec'
export interface HraStav {
  faze: Faze
  nahrano: number                       // 0..1 při fázi nahravani
  nastaveni: NastaveniBitvy
  bitva: StavBitvy | null
  vybrany: string | null
  najety: string | null
  /** svaz, jehož kartu hráč čte (i nepřátelský) */
  zkoumany: string | null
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
  /** null = skirmish */
  tazeni: StavTazeni | null
  /** režim Průlom; null = nehraje se */
  plavba: PlavbaStav | null
  /** mapa systému při přeletu v tažení (faze 'plavba') */
  preletMapa: import('../ui/system.ovladac').OvladacSystemu | null
  /** hraje se denní bitva tohoto dne (datum v Praze), jinak null */
  denni: { datum: string } | null
  ulozene: StavTazeni | null            // uložené tažení k pokračování (menu)
  /** co se právě vypráví: pořadí obrazovek řídí hra, UI jen kreslí */
  rozhovor: null | { klic: 'prolog' | 'uvod' | 'pred' | 'poVyhre' | 'poProhre' | 'po' | 'konec'; repliky: Replika[]; volby: Volba[]; rozhodnuti: Rozhodnuti | null }
  vybrane: string[]                     // svazy tažení vybrané do mise
  zprava: ZpravaPoMisi | null
  /** hlášky velitelů v boji: kdo mluví a co */
  vysilacka: { klic: number; kdo: string; text: string; strana: 'hrac' | 'souper' }[]
}
export interface HraAkce {
  /** z menu do výběru výpravy */
  prulom(): void
  plavba: AkcePlavby
  kousek(id: string, ano: boolean): void
  noveTazeni(o: { obtiznost: StavTazeni['obtiznost']; osloveni: StavTazeni['osloveni'] }): void
  pokracovat(): void
  /** další krok vyprávění po přečtení replik (i přeskočení) */
  dal(): void
  rozhodni(volba: string): void
  /** z mapy do brífinku, loděnice a zpět */
  naBrifink(): void
  naMapu(): void
  doLodenice(): void
  prepniSvaz(id: string): void
  zacitMisi(): Promise<void>
  oprav(svaz: string, lodi: number): void
  vylepsi(svaz: string, vylepseni: string): void
  /** výzbroj svazu tažení, volí se na poradě */
  vyzbrojMise(svaz: string, vyzbroj: string): void
  /** po prohrané misi zkusit znovu se stejnou flotilou */
  znovuMisi(): void
  nastavit(n: Partial<NastaveniBitvy>): void
  zacit(): Promise<void>
  /** dnešní denní bitva; `datum` jen pro opakování téže */
  denni(datum?: string): Promise<void>
  vybrat(id: string | null): void
  zkoumat(id: string | null): void
  /** po doletu položit miny (jen svaz s náloží) */
  miny(id: string, ano: boolean): void
  /** rozestavení: přesun svazu ve vlastním pásmu (ořízne se) */
  presun(id: string, x: number, z: number, hladina?: -1 | 0 | 1): void
  vyzbroj(id: string, vyzbroj: string): void
  /** v rozestavení postaví flotilu do sestavy, za boje ji do ní přeřadí (rozkazy na toto kolo) */
  sestava(id: string): void
  stabRozestavi(): void
  /** z rozestavení do prvního kola */
  zacitKola(): void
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
  /** celé kolo znovu, nebo jen výřez v sekundách */
  znovuPrehrat(od?: number, konec?: number): Promise<void>
  dalsiKolo(): void
  preskocit(): void
  rychlost(r: number): void
  film(z: boolean): void
  kamera(k: 'prehled' | 'zboku' | 'shora' | 'svaz'): void
  vzdat(): void
  doMenu(): void
  napoveda(k: number | null): void
  zvuk(z: Partial<HraStav['zvuk']>): void
  /** zvuk psaní v rozhovoru, smí se volat na každý znak */
  psani(): void
}
export interface Hra { readonly stav: HraStav; akce: HraAkce; odber(f: (s: HraStav) => void): () => void }
