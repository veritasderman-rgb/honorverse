/**
 * SMLOUVA mezi částmi hry. Mění ji jen hlavní vlákno; kdo potřebuje změnu, řekne si o ni.
 * Souřadnice: x vpravo, y nahoru, z k hráči. Hráč začíná na +z a letí k −z. Jednotka ≈ 1 délka křižníku / 14.
 */
export type Strana = 'hrac' | 'souper'
export type StranaPevnosti = Strana | null
export type Vec3 = [number, number, number]
export type Hladina = -1 | 0 | 1
export type Trida = 'stihaci' | 'fregaty' | 'torpedovci' | 'krizniky' | 'bitevni'
export type Formace = 'stena' | 'kuzel' | 'koule' | 'rozptyl'
/** Odkud přišel zásah vůči natočení svazu. */
export type Smer = 'celo' | 'bok' | 'zad' | 'shora' | 'zdola'
export type Postoj = 'utok' | 'drzet' | 'kryt' | 'ustup'
export type Zasah = 'soustredit' | 'rozevrit' | 'plnyTah' | 'vzpruha'
export type Zbran = 'paprsek' | 'torpedo' | 'delo' | 'flak'
export type Velikost = 'sarvatka' | 'bitva' | 'velkobitva' | 'armagedon'
export type Obtiznost = 'lehka' | 'stredni' | 'tezka'
/** Kde se bojuje: určuje planetu, oblohu a světlo. Na pravidla nemá vliv. */
export type Misto = 'zeme' | 'mars' | 'jupiter' | 'saturn'

export interface Svaz {
  id: string            // 'h1'…, 's1'…
  strana: Strana
  jmeno: string         // Hradba, Jestřábi…
  trida: Trida
  vlajkova: boolean     // nese admirála
  /** Trup každé lodi 0..1; 0 = zničená. Index lodi je stálý, scéna podle něj drží místo ve formaci. */
  lode: number[]
  poloha: Vec3          // střed; y = hladina * VYSKA_HLADINY (za letu mezi hladinami i mezi)
  hladina: Hladina
  celo: Vec3            // jednotkový vektor, kam svaz míří (může mít i složku y)
  formace: Formace
  moralka: number       // 0..100
  stav: 'boj' | 'utek' | 'pryc' // utek = zlomený, letí pryč a neposlouchá; pryc = mimo bitvu nebo zničený
  /** Kolo, ve kterém dorazí (posily); do té doby se nekreslí. 0 = od začátku. */
  prilet: number
}

export interface Rozkaz {
  svaz: string
  /** Kam. null = zůstat. Dosah se ořízne na maximum třídy, viz dosahLetu(). */
  kam: { x: number; z: number; hladina: Hladina } | null
  formace: Formace
  postoj: Postoj
  /** id nepřátelského svazu, id sekce stanice, nebo null = nejlepší cíl v dosahu */
  cil: string | null
  /** Koho kryje při postoji 'kryt' */
  kryje: string | null
  /** Kam natočit čelo: id cíle/svazu nebo null = na cíl, jinak ve směru letu */
  zasah: Zasah | null
}

export interface Sekce { id: string; druh: 'baterie' | 'dok' | 'jadro' | 'reaktor' | 'stit'; jmeno: string; poloha: Vec3; trup: number; max: number }
export interface Stanice {
  poloha: Vec3
  drzi: StranaPevnosti
  /** −100 (soupeř) … +100 (hráč); přetahovaná, drzi se změní při dosažení kraje */
  obsazeni: number
  sekce: Sekce[]
}
/** Kryt: mrak asteroidů. Svaz uvnitř dostává méně zásahů a letí pomaleji. */
export interface Pole { id: string; poloha: Vec3; polomer: number }

export interface StavBitvy {
  verze: 1
  seed: number
  velikost: Velikost
  obtiznost: Obtiznost
  misto: Misto
  kolo: number          // 1…
  maxKol: number
  svazy: Svaz[]
  stanice: Stanice
  pole: Pole[]
  /** Body velení na zásahy v tomto kole */
  veleni: Record<Strana, number>
  konec: null | Vysledek
}
export interface Vysledek {
  vitez: Strana | 'nikdo'
  duvod: 'vlajkova' | 'rozprasen' | 'cas' | 'vzdal'
  ztraty: Record<Strana, number>       // zničené lodě
  celkem: Record<Strana, number>
  body: Record<Strana, number>
}

/** ---- Záznam odehraného kola: jediné, co scéna, zvuk a UI o boji ví. ---- */
export interface SnimekSvazu { poloha: Vec3; celo: Vec3; /** 0..1 přechod z minulé formace na novou */ prechod: number; zivych: number; moralka: number; stav: Svaz['stav'] }
export interface Snimek { t: number; svazy: Record<string, SnimekSvazu>; obsazeni: number }
export type Udalost =
  /** Salva svazu na cíl. pocet = kolik lodí pálí, zasah 0..1 podíl zásahů, smer = kam to cíl dostal. let = doba letu (torpéda). */
  | { typ: 'palba'; t: number; od: string; na: string; zbran: Zbran; pocet: number; zasah: number; smer: Smer; let: number; sestreleno: number }
  | { typ: 'ztrata'; t: number; svaz: string; lod: number; smer: Smer }
  | { typ: 'zlom'; t: number; svaz: string }                       // morálka na nule, svaz utíká
  | { typ: 'vlajkova'; t: number; svaz: string }                   // vlajková loď zničena
  | { typ: 'podelna'; t: number; od: string; na: string; smer: Smer } // zásah do slabé strany, hodí se na hlášku a záběr
  | { typ: 'stanice'; t: number; drzi: StranaPevnosti }
  | { typ: 'sekce'; t: number; sekce: string }
  | { typ: 'posily'; t: number; svaz: string }
  | { typ: 'zasah'; t: number; svaz: string; zasah: Zasah }
export interface ZaznamKola {
  kolo: number
  delka: number         // s (DELKA_KOLA)
  pred: StavBitvy       // stav na začátku kola (neměnit)
  po: StavBitvy         // stav na konci kola
  rozkazy: Rozkaz[]     // obou stran, jak se opravdu provedly
  snimky: Snimek[]      // po KROK sekundách, první t=0, poslední t=delka
  udalosti: Udalost[]   // seřazené podle t
  /** Rozpad: kolik lodí komu svaz zničil a odkud dostával. Pro shrnutí kola a výsledek. */
  bilance: Record<string, { znicil: number; ztratil: number; zeSmeru: Record<Smer, number> }>
}

/** Odhad dopadu rozkazu, ukazuje se živě při plánování. */
export interface Odhad {
  svaz: string
  ztratim: [number, number]   // rozmezí lodí
  znicim: [number, number]
  moralkaPo: number
  /** nejhorší odkrytá strana, null = nic nehrozí */
  hrozba: { smer: Smer; od: string } | null
  /** strana, kterou zasáhnu cíl */
  zasahnu: { smer: Smer; na: string } | null
  vDosahu: boolean
}
/** Co hráč vidí z plánu soupeře (soupeř plánuje dřív a nekouká na rozkazy hráče). */
export interface Zamer { svaz: string; znamy: boolean; rozkaz: Rozkaz | null }

export interface NastaveniBitvy { velikost: Velikost; obtiznost: Obtiznost; seed: number; /** jinak podle seedu */ misto?: Misto; /** sestava hráče, jinak výchozí */ sestava?: Trida[] }
