/** Čísla hry na jednom místě. Ladí je jádro/vyvážení, ostatní jen čtou. */
import type { Formace, Hladina, Smer, Trida, Velikost, Zasah, Zbran, Postoj } from './typy'

export const DELKA_KOLA = 20
export const KROK = 0.5
export const VYSKA_HLADINY = 200
export const BOJISTE = 720                 // |x|, |z| nejvýš
export const JMENA_HLADIN: Record<string, string> = { '-1': 'Dole', '0': 'Střed', '1': 'Nahoře' }

export interface DataTridy {
  jmeno: string; jednotne: string; popis: string
  let: number          // dosah letu za kolo
  dosah: number        // dostřel
  zbran: Zbran
  sila: number         // poškození jedné lodi za sekundu
  trup: number         // výdrž jedné lodi
  odboj: number        // sestřelování torpéd kolem sebe
  delka: number        // délka lodi ve scéně
  rozestup: number     // rozestup ve formaci
  model: Record<'hrac' | 'souper', string>
}
export const TRIDY: Record<Trida, DataTridy> = {
  stihaci:    { jmeno: 'Stíhači', jednotne: 'stíhač', popis: 'Rychlý roj. Zaměstná torpédovce a dobije zlomené, fregaty ho sundají.', let: 430, dosah: 150, zbran: 'delo', sila: 0.5, trup: 3, odboj: 0.5, delka: 5, rozestup: 9, model: { hrac: 'salupa', souper: 'korzar' } },
  fregaty:    { jmeno: 'Fregaty', jednotne: 'fregata', popis: 'Štít flotily. Kosí stíhače a sestřeluje torpéda svazu, který kryje.', let: 330, dosah: 250, zbran: 'flak', sila: 0.9, trup: 9, odboj: 3, delka: 9, rozestup: 14, model: { hrac: 'vichr', souper: 'cadiz' } },
  torpedovci: { jmeno: 'Torpédovci', jednotne: 'torpédovec', popis: 'Křehcí zabijáci velkých lodí. Salva letí několik sekund a dá se sestřelit.', let: 300, dosah: 400, zbran: 'torpedo', sila: 2.2, trup: 6, odboj: 0.2, delka: 9, rozestup: 14, model: { hrac: 'sokol', souper: 'sevilla' } },
  krizniky:   { jmeno: 'Křižníky', jednotne: 'křižník', popis: 'Páteř linie. Umí všechno, nic nejlíp.', let: 230, dosah: 420, zbran: 'paprsek', sila: 1.8, trup: 22, odboj: 1, delka: 16, rozestup: 21, model: { hrac: 'praporec', souper: 'burgos' } },
  bitevni:    { jmeno: 'Bitevní lodě', jednotne: 'bitevní loď', popis: 'Pomalé pevnosti s největším dostřelem. Boky a záda musí někdo hlídat.', let: 140, dosah: 640, zbran: 'paprsek', sila: 9, trup: 110, odboj: 3, delka: 34, rozestup: 46, model: { hrac: 'vladar', souper: 'aragon' } },
}

/** útočník → cíl */
export const UCINNOST: Record<Trida, Record<Trida, number>> = {
  stihaci:    { stihaci: 1.0, fregaty: 0.6, torpedovci: 2.0, krizniky: 0.5, bitevni: 0.35 },
  fregaty:    { stihaci: 2.4, fregaty: 1.0, torpedovci: 1.3, krizniky: 0.5, bitevni: 0.25 },
  torpedovci: { stihaci: 0.1, fregaty: 0.6, torpedovci: 0.7, krizniky: 1.4, bitevni: 2.4 },
  krizniky:   { stihaci: 0.5, fregaty: 1.3, torpedovci: 1.3, krizniky: 1.0, bitevni: 0.8 },
  bitevni:    { stihaci: 0.15, fregaty: 1.0, torpedovci: 0.9, krizniky: 1.5, bitevni: 1.0 },
}

export interface DataFormace { jmeno: string; popis: string; rychlost: number; palba: Record<Smer, number>; dostava: Record<Smer, number>; /** odstrašení: úbytek morálky cíle při útoku zblízka */ prulom: number }
/** palba = kolik svaz pálí tím směrem, dostava = násobek poškození z toho směru */
export const FORMACE: Record<Formace, DataFormace> = {
  stena:    { jmeno: 'Stěna',    popis: 'Nejvíc palby dopředu. Shora, zdola a z boku jde střela podél celé řady.', rychlost: 0.8, palba: { celo: 1.35, bok: 0.4, zad: 0.1, shora: 0.35, zdola: 0.35 }, dostava: { celo: 0.9, bok: 1.7, zad: 1.8, shora: 2.0, zdola: 2.0 }, prulom: 0 },
  kuzel:    { jmeno: 'Kužel',    popis: 'Rychlý průraz. Zblízka láme morálku, ale záda má holá.', rychlost: 1.25, palba: { celo: 1.1, bok: 0.6, zad: 0.1, shora: 0.6, zdola: 0.6 }, dostava: { celo: 0.75, bok: 1.2, zad: 2.1, shora: 1.2, zdola: 1.2 }, prulom: 1 },
  koule:    { jmeno: 'Koule',    popis: 'Nemá slabou stranu a kryje sousedy. Pálí slabě.', rychlost: 0.75, palba: { celo: 0.65, bok: 0.65, zad: 0.65, shora: 0.65, zdola: 0.65 }, dostava: { celo: 0.85, bok: 0.85, zad: 0.85, shora: 0.85, zdola: 0.85 }, prulom: 0 },
  rozptyl:  { jmeno: 'Rozptyl',  popis: 'Salvy prolétají mezerami. Svaz se ale hůř drží pohromadě.', rychlost: 1.0, palba: { celo: 0.75, bok: 0.75, zad: 0.45, shora: 0.75, zdola: 0.75 }, dostava: { celo: 0.6, bok: 0.6, zad: 0.75, shora: 0.6, zdola: 0.6 }, prulom: 0 },
}
export const POSTOJE: Record<Postoj, { jmeno: string; popis: string }> = {
  utok:   { jmeno: 'Útok',   popis: 'Pálí, co to jde. O čtvrtinu víc rozdá i dostane.' },
  drzet:  { jmeno: 'Držet',  popis: 'Drží místo, morálka klesá pomaleji.' },
  kryt:   { jmeno: 'Krýt',   popis: 'Stojí u vybraného svazu, sestřeluje mu torpéda a bere na sebe část palby.' },
  ustup:  { jmeno: 'Ústup',  popis: 'Couvá čelem k nepříteli. Skoro nepálí, ale málo ztrácí.' },
}
export const ZASAHY: Record<Zasah, { jmeno: string; popis: string; cena: number }> = {
  soustredit: { jmeno: 'Soustředit palbu', popis: '+60 % poškození na vybraný cíl.', cena: 1 },
  rozevrit:   { jmeno: 'Rozevřít řady',    popis: 'Polovina zásahů proletí naprázdno, vlastní palba klesne na polovinu.', cena: 1 },
  plnyTah:    { jmeno: 'Plný tah',         popis: 'Dvojnásobný let, ale bez palby.', cena: 1 },
  vzpruha:    { jmeno: 'Vzpruha',          popis: '+30 morálky, v tomto kole se svaz nezlomí.', cena: 2 },
}
export const VELENI_ZA_KOLO = 3
export const JMENA_SMERU: Record<Smer, string> = { celo: 'zepředu', bok: 'z boku', zad: 'zezadu', shora: 'shora', zdola: 'zdola' }

/** Lodí v jednom svazu podle velikosti bitvy. */
export const VELIKOSTI: Record<Velikost, { jmeno: string; popis: string; maxKol: number; sestava: Trida[]; nasobek: number }> = {
  sarvatka:   { jmeno: 'Šarvátka',   popis: '5 svazů na stranu, deset minut', maxKol: 8,  nasobek: 0.6, sestava: ['krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci'] },
  bitva:      { jmeno: 'Bitva',      popis: '7 svazů na stranu', maxKol: 10, nasobek: 1.0, sestava: ['bitevni', 'krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'stihaci'] },
  velkobitva: { jmeno: 'Velkobitva', popis: '9 svazů na stranu', maxKol: 12, nasobek: 1.3, sestava: ['bitevni', 'krizniky', 'krizniky', 'krizniky', 'fregaty', 'fregaty', 'torpedovci', 'torpedovci', 'stihaci'] },
  armagedon:  { jmeno: 'Armagedon',  popis: '9 svazů na stranu a tisíce lodí na obloze', maxKol: 12, nasobek: 2.6, sestava: ['bitevni', 'bitevni', 'krizniky', 'krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'stihaci'] },
}
export const LODI_VE_SVAZU: Record<Trida, number> = { stihaci: 80, fregaty: 36, torpedovci: 36, krizniky: 30, bitevni: 8 }
export const HLADINY: Hladina[] = [-1, 0, 1]
