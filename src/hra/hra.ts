/** Stav celé hry pro UI. UI čte `hra.stav`, volá akce, přihlásí se přes `hra.odber`. Vlastní hlavní vlákno. */
import type { Replika, Rozhodnuti, StavTazeni, Volba, ZpravaPoMisi } from '../tazeni/typy'
import type { AkcePlavby, PlavbaStav } from './plavba'
import type { AkceDalky } from './dalka'
import type { StavKlienta } from '../souboj/klient'
import type { IdKridla, Kridlo, OdhadKridla, Zamysl, ZamyslTransportu, Zamysly } from '../veleni/typy'
import type { IdSkupiny } from './veleni'
import type { FazeTahu, MistoPusteni } from '../scena/smlouva'
import type { Odhad, Rozkaz, StavBitvy, Udalost, Zamer, ZaznamKola, NastaveniBitvy, Formace, Postoj, Zasah } from '../jadro/typy'

/** rozhovor…epilog jsou obrazovky tažení mezi bitvami */
/** rozestaveni = před 1. kolem rychlé bitvy: hráč přesouvá svazy ve svém pásmu a volí výzbroj */
/** vyprava = obrazovky režimu Průlom, plavba = mapa systému */
/** dalka = souboj na dálku mimo vlastní tah: pozvánka, výzva, čekání na soupeře (s bitvou i bez ní) */
export type Faze = 'dalka' | 'vyprava' | 'plavba' | 'rozestaveni' | 'rozhovor' | 'mapa' | 'brifink' | 'lodenice' | 'zprava' | 'epilog' | 'menu' | 'nahravani' | 'planovani' | 'prehravani' | 'shrnuti' | 'konec'
/** Velení záměrem (docs/VELENI.md): co hráč řekl křídlům. Rozkazy svazů se z toho překládají do `rozkazy`. */
export interface StavVeleni {
  kridla: Kridlo[]
  /** platí i z minulého kola; chybějící = drží místo */
  zamysly: Zamysly
  /** křídla, kterým záměr dal hráč nebo štáb v tomto kole */
  zadane: IdKridla[]
  vybrane: IdSkupiny | null
  /** transporty nejsou křídlo: mají svou kartu a jen tři úkoly; bez úkolu se řídí misí */
  transporty: { svazy: string[]; zamysl?: ZamyslTransportu } | null
  /** vybrané křídlo ukazuje své svazy a jejich rozkazy */
  otevrene: boolean
  /** ručně upravené svazy: štáb na ně do konce kola nesahá */
  zamcene: string[]
  zasahy: Partial<Record<string, Zasah>>
  kousky: string[]
  odhady: OdhadKridla[]
  /** po puštění na nepříteli: kde na obrazovce nabídnout přímo / shora / zdola, po přesunu hladinu */
  volba: MistoPusteni & { kridlo: IdKridla; /** cíl jsou vzbouření vlastní lidé: křídlo na ně neútočí */ nasi?: string } | null
  /** štáb zrovna přemýšlí */
  premysli: boolean
}
export interface RadaStabu { zasahy: Partial<Record<string, Zasah>>; kousky: string[]; /** o kolik lodí víc zničíme a míň ztratíme */ znicime: number; ztratime: number }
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
  veleni: StavVeleni
  /** velí se jednotlivým svazům místo křídel; pamatuje se */
  podrobne: boolean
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
  /** souboj na dálku; hraje se, když je `dalka.souboj` */
  dalka: StavKlienta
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
  dalka: AkceDalky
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
  /** kam štáb radí dát nevyužité body velení a o kolik to podle odhadu pomůže; null = nikam. Počítá desítky milisekund. */
  rada(): RadaStabu | null
  pouzijRadu(r: RadaStabu): void
  hladina(id: string, h: -1 | 0 | 1): void
  cil(id: string, cil: string | null): void
  kryt(id: string, koho: string | null): void
  /** záměr křídla; hotovo=false je náhled během tažení (null ho zruší), `kde` = místo puštění na obrazovce (nabídka směru) */
  zamysl(kridlo: IdKridla, z: Zamysl | null, hotovo?: boolean, kde?: MistoPusteni | null): void
  /** první volání křídlo vybere, druhé otevře jeho svazy, třetí zavře; null = nic */
  prepniKridlo(id: IdSkupiny | null): void
  /** úkol transportům; platí, dokud ho hráč nezmění */
  transporty(z: ZamyslTransportu): void
  /** tažení začaté na kartě křídla pokračuje ve scéně; souřadnice okna, 'stisk' = prst je na kartě a kamera má stát, 'zpet' = vrátil se nad lištu, `nad` = je na kartě této skupiny */
  tahKridla(id: IdKridla, x: number, y: number, faze: FazeTahu, nad?: IdSkupiny): void
  /** jeden zásah velení pro celé křídlo, nejsilnějším svazům, kolik stačí body; null = žádný */
  zasahKridla(id: IdKridla, z: Zasah | null): void
  /** ručně upravený svaz zase dostane rozkaz podle záměru křídla */
  odemkni(svaz: string): void
  doKridla(svaz: string, kridlo: IdKridla): void
  podrobne(ano: boolean): void
  zpet(): void                          // vrátí poslední změnu rozkazu
  zrusit(id: string): void              // výchozí rozkaz
  poradit(): void                       // štáb doplní, co hráč ještě nezadal: záměry křídel, v podrobném režimu rozkazy svazů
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
