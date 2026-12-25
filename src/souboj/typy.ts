/** Souboj na dálku: co si posílá prohlížeč se serverem. Hráč je v datech vždy 'hrac', soupeř 'souper'. */
import type { Rozestaveni } from '../jadro/rozestaveni'
import type { Misto, Rozkaz, StavBitvy, Velikost, ZaznamKola } from '../jadro/typy'

/** 10 minut, den, tři dny */
export const LHUTY = [600, 86400, 259200] as const
export type Lhuta = (typeof LHUTY)[number]
export interface NastaveniSouboje { velikost: Velikost; misto: Misto; lhuta: Lhuta }
export type FazeSouboje = 'ceka' | 'rozestaveni' | 'rozkazy' | 'konec'
/** bitva = dohráno; pravidla = hra se mezitím změnila; zruseno = vyzývatel to vzal zpátky, než se někdo přidal */
export type DuvodKonce = 'bitva' | 'vzdal' | 'zmeskani' | 'pravidla' | 'zruseno'

/** Co hráč odevzdá na jedno kolo; kolo 0 = rozestavení. */
export interface Odevzdane { presuny?: Rozestaveni[]; rozkazy?: Rozkaz[]; /** id sestavy, do které flotila letí */ sestava?: string }

/** Pro toho, kdo otevřel odkaz a ještě nehraje. */
export interface Pozvanka { id: string; vyzyvatel: string; nastaveni: NastaveniSouboje; volno: boolean }
/** Volné zprávy nejsou, posílá se jen číslo věty. Pořadí neměnit, nové přidávat na konec. */
export const VETY = ['Hodně štěstí', 'Pěkný tah', 'Tohle bolelo', 'Potřebuju chvilku', 'Dobrá bitva'] as const
/** kolo = ve kterém kole zazněla */
export interface Veta { veta: number; kolo: number }

export interface PohledSouboje {
  id: string
  verze: string
  faze: FazeSouboje
  /** 0 = rozestavení, jinak číslo kola, na které se zadává; po konci poslední kolo */ kolo: number
  /** kolik kol je spočítaných a jde přehrát */ odehrano: number
  jmeno: string
  souper: string | null
  nastaveni: NastaveniSouboje
  /** ms od 1970 podle hodin serveru; null = neběží */ termin: number | null
  ted: number
  odevzdano: boolean
  souperOdevzdal: boolean
  /** kolik kol po sobě kdo zmeškal; druhé znamená prohru */ zmeskal: { ja: number; souper: number }
  /** stav očima hráče. V rozestavení v něm soupeř vůbec není. */ bitva: StavBitvy
  /** otisk `bitva` */ otisk: string
  /** co už hráč na toto kolo odevzdal */ moje: Odevzdane | null
  vysledek: null | { vitez: 'ja' | 'souper' | 'nikdo'; duvod: DuvodKonce }
  /** id odvety, když ji někdo založil */ odveta: string | null
  /** poslední věta každého */ vety: { ja: Veta | null; souper: Veta | null }
  /** značka změny pro levné dotazy */ rev: string
}
export interface BezeZmeny { bezeZmeny: true; rev: string; ted: number }
export interface PohledKola { zaznam: ZaznamKola; /** otisk `zaznam.po` */ otisk: string }
export interface ChybaServeru { chyba: string; text: string }
