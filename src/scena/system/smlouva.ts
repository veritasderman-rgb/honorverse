/** Smlouva mezi mapou systému a zbytkem hry. Mapa nic nepočítá: kreslí stav, předpovědi a záznam hodiny. */
import type * as T from 'three'
import type { Vec3 } from '../../jadro/typy'
import type { PredpovedPlavby, StavSystemu, UdalostPlavby, ZaznamHodiny } from '../../system/typy'

/** světelných minut za hodinu */
export const SVETLO = 60
/** jednotek scény na světelnou minutu */
export const M = 30

export interface ZobrazeniSystemu {
  stav: StavSystemu
  /** naše uskupení, kterému se velí */
  vybrane: string | null
  /** vybraný soupeř nebo těleso */
  kontakt: string | null
  teleso: string | null
  /** podle zadaných rozkazů, klíč = naše uskupení */
  predpovedi: Record<string, PredpovedPlavby>
  /** id Majáků, které vedou dál */
  vychody?: string[]
  /** za kolik hodin tam vybrané uskupení doletí; klíč = těleso */
  prilety?: Record<string, number | null>
  /** celá cesta k cíli za tříhodinovou předpovědí */
  trasy?: Record<string, Vec3[]>
  /** za kolik hodin který kontakt uvidí náš manévr */
  uvidi?: Record<string, number>
  /** při přehrávání se plán schová */
  plan: boolean
}
export type UdalostMapy =
  | { typ: 'uskupeni'; id: string }
  | { typ: 'kontakt'; id: string }
  | { typ: 'teleso'; id: string }
  | { typ: 'prazdno' }
  /** tažení nebo ťuknutí na cíl letu; hotovo = false, dokud prst drží */
  | { typ: 'kam'; uskupeni: string; kam: Vec3; hotovo: boolean }
export interface MapaSystemu {
  /** mapa má obrazovku pro sebe; host v té době volá jen snimek() */
  readonly aktivni: boolean
  /** Postaví systém a převezme obraz. Hotovo = planety a modely nahrané. */
  otevrit(stav: StavSystemu, postup?: (podil: number) => void): Promise<void>
  /** Vrátí obraz hostovi a uvolní velké textury. */
  zavrit(): void
  ukazat(z: ZobrazeniSystemu): void
  /** Přehraje hodinu. Vrací se po dohrání nebo přeskočení. */
  prehrat(z: ZaznamHodiny, o: { rychlost: number; onUdalost?: (u: UdalostPlavby) => void; onCas?: (podil: number) => void }): Promise<void>
  nastavRychlost(r: number): void
  preskocit(): void
  pozastav(ano: boolean): void
  kamera: { cely(): void; /** kontakt i naše flotila v jednom záběru */ ramec(kontakt: string): void; na(co: { uskupeni?: string; kontakt?: string; teleso?: string; bod?: Vec3 }, blizko?: boolean): void }
  on(f: (u: UdalostMapy) => void): () => void
  /** volá host každý snímek místo svého vykreslení */
  snimek(dt: number): void
  velikost(): void
  nastavKvalitu(q: 0 | 1 | 2): void
  mereni(): { volani: number; trojuhelniky: number }
  znicit(): void
}
export interface OkoliMapy {
  renderer: T.WebGLRenderer
  platno: HTMLCanvasElement
  kontejner: HTMLElement
  kvalita: 0 | 1 | 2
  /** hostovy modely, ať se nenahrávají dvakrát */
  modely?: import('../lode/modely').Modely
  /** mapa převzala nebo vrátila obraz: host vypne své ovládání a uvolní, resp. obnoví své cíle */
  prepnuto?(aktivni: boolean): void
}
