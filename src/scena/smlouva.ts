import type * as T from 'three'
import type { MapaSystemu } from './system/smlouva'
import type { IdKridla, Kridlo, Zamysl, ZamyslTransportu, Zamysly } from '../veleni/typy'
import type { IdSkupiny } from '../hra/veleni'
import type { Misto, Rozkaz, StavBitvy, Udalost, Zamer, ZaznamKola, Odhad } from '../jadro/typy'

/** tažení křídla z karty; při 'stisk' se zastaví kamera, 'zrusit' ho ukončí beze změny */
export type FazeTahu = 'stisk' | 'tah' | 'zpet' | 'konec' | 'zrusit'
/** Co hlavní smyčka chce po scéně. Implementuje src/scena/index.ts → vytvorScenu(). */
export interface Scena {
  /** Nová bitva: postaví svět, lodě, stanici. Hotovo = modely nahrané. */
  zalozit(stav: StavBitvy, postup?: (podil: number) => void): Promise<void>
  /** Klidový stav na začátku plánování. */
  ukazat(stav: StavBitvy): void
  /** Přehraje kolo. onUdalost se volá přesně v čase události (UI hlášky, zvuk). Vrací se po dohrání nebo přeskočení. */
  prehrat(z: ZaznamKola, o: { rychlost: number; film: boolean; /** výřez záznamu v sekundách; události před `od` se jen tiše promítnou do stavu */ od?: number; do?: number; onUdalost?: (u: Udalost) => void; onCas?: (t: number) => void }): Promise<void>
  nastavRychlost(r: number): void
  preskocit(): void
  /** Plánovací vrstva; null ji schová (při přehrávání). */
  plan(p: PlanZobrazeni | null): void
  /** tažení křídla začaté mimo plátno (z karty); souřadnice okna, `nad` = prst je na kartě této skupiny */
  tahKridla?(id: IdKridla, x: number, y: number, faze: FazeTahu, nad?: IdSkupiny): void
  kamera: { naSvaz(id: string): void; prehled(): void; zboku(): void; shora(): void }
  on(f: (u: UdalostSceny) => void): () => void
  /** Pozadí do menu: hezký pomalý záběr na flotilu. */
  menu(zapnout: boolean, misto?: Misto): void
  /** Filmové pozadí pro příběh; dolní třetina obrazu zůstává volná pro text. Další volání menu/zalozit/ukazat ho ukončí. */
  zaber?(druh: 'uvod' | 'rozhovor' | 'mapa' | 'vyhra' | 'prohra', stav?: StavBitvy, misto?: Misto): void
  /** Odkud je událost slyšet vůči kameře: dalka 0 u trupu … 1 na kraji bojiště, pan −1 vlevo … 1 vpravo. U palby bere cíl. */
  poslech?(u: Udalost): { dalka: number; pan: number } | undefined
  /** jak blízko je kamera nejbližšímu svazu, 0 daleko … 1 u trupu (hlasitost motorů) */
  blizkost?(): number
  /** živá flotila: jména na trupech, jizvy, štítky; prázdné pole = nic */
  lode?(l: import('../flotila/typy').Lod[]): void
  /** mapa systému; sdílí plátno, vznikne až napoprvé */
  /** kód mapy se nahrává zvlášť: nejdřív počkat na nactiSystem() */
  nactiSystem?(): Promise<void>
  system?(): MapaSystemu
  mereni(): { fps: number; volani: number; trojuhelniky: number; kvalita: string }
  znicit(): void
}
export interface PlanZobrazeni {
  stav: StavBitvy
  vybrany: string | null
  rozkazy: Record<string, Rozkaz>
  zamery: Zamer[]
  odhady: Record<string, Odhad>
  /** režim výběru cíle po kliknutí na tlačítko v UI */
  rezim: 'pohyb' | 'cil' | 'kryt'
  /** fáze rozestavení: pásmo hráče a tažení svazů, bez letu a odhadů */
  rozestaveni?: boolean
  /** velení záměrem: místo svazů tři křídla a jejich šipky; null = podrobný režim */
  kridla?: { kridla: Kridlo[]; zamysly: Zamysly; vybrane: IdSkupiny | null; otevrene: boolean; transporty: { svazy: string[]; zamysl?: ZamyslTransportu } | null } | null
}
/** Kde na obrazovce (souřadnice okna) hráč křídlo pustil a čemu se má nabídka směru vyhnout. */
export interface MistoPusteni { x: number; y: number; /** střed křídla */ od?: { x: number; y: number }; /** svazy a štítky */ plno?: { x0: number; y0: number; x1: number; y1: number }[] }
export type UdalostSceny =
  | { typ: 'vybrat'; svaz: string | null }
  | { typ: 'najeti'; svaz: string | null }
  /** ťuknutí na svaz (i nepřátelský): hráč si chce přečíst jeho kartu */
  | { typ: 'zkoumat'; svaz: string | null }
  /** Tažení nebo ťuknutí na rovinu hladiny. hotovo=false během tažení (živý odhad). */
  | { typ: 'pohyb'; svaz: string; kam: Rozkaz['kam']; hotovo: boolean }
  | { typ: 'cil'; svaz: string; cil: string }
  | { typ: 'kryt'; svaz: string; kryje: string }
  /** dvojklik na nepřítele: cíl, kurz a postoj útok najednou, jeden krok zpět */
  | { typ: 'utok'; svaz: string; cil: string; kam: Rozkaz['kam'] }
  /** ťuknutí na křídlo */
  | { typ: 'kridlo'; kridlo: IdSkupiny | null }
  /** záměr křídla; hotovo=false během tažení, null = náhled zrušen, `kde` = místo puštění v souřadnicích okna (nabídka směru nebo hladiny) */
  | { typ: 'zamysl'; kridlo: IdKridla; zamysl: Zamysl | null; hotovo: boolean; kde?: MistoPusteni }

/** ---- uvnitř scény: jeviště vlastní část „lode“, plánovací vrstva se k němu připojí ---- */
export interface Jeviste {
  scena: T.Scene
  kamera: T.PerspectiveCamera
  renderer: T.WebGLRenderer
  platno: HTMLCanvasElement
  /** volá se každý snímek před vykreslením; dt v sekundách reálného času */
  kazdySnimek(f: (dt: number) => void): () => void
  /** aktuální vykreslená poloha a poloměr formace svazu */
  svazVeScene(id: string): { poloha: T.Vector3; polomer: number; viditelny: boolean } | null
  /** sekce stanice: střed, poloviční rozměry a zbývající díl trupu 0..1 */
  sekceVeScene?(id: string): { poloha: T.Vector3; pul: T.Vector3; podil: number } | null
  /** průchod, kam se vede doprovod */
  pruchod?(): { poloha: T.Vector3; polomer: number; osa: T.Vector3; kruh: number } | null
  /** kvalita: 0 slabý telefon … 2 stolní */
  kvalita: 0 | 1 | 2
}
/** Implementuje src/scena/plan/index.ts → vytvorPlan(jeviste). Vlastní i ovládání kamery při plánování. */
export interface PlanVrstva {
  ukazat(p: PlanZobrazeni | null): void
  tahKridla: NonNullable<Scena['tahKridla']>
  on(f: (u: UdalostSceny) => void): () => void
  kamera: Scena['kamera']
  /** přehrávání bez filmu: drž v záběru tohle, dokud hráč kamerou sám nepohne; null = konec */
  sleduj?(koule: (() => { p: T.Vector3; r: number }[]) | null): void
  /** při přehrávání kolo řídí filmová kamera, ovládání se vypne */
  ovladani(zapnuto: boolean): void
  znicit(): void
}
