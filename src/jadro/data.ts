/** Čísla hry na jednom místě. Ladí je jádro/vyvážení, ostatní jen čtou. */
import type { Formace, Hladina, Kousek, Misto, Smer, Trida, Velikost, Zasah, Zbran, Postoj } from './typy'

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
  otaceni: number      // stupňů za sekundu
  interval: number     // sekund mezi salvami
  model: Record<'hrac' | 'souper', string>
}
export const TRIDY: Record<Trida, DataTridy> = {
  stihaci:    { jmeno: 'Stíhači', jednotne: 'stíhač', popis: 'Rychlý roj. Zaměstná torpédovce a dobije zlomené, fregaty ho sundají.', let: 430, dosah: 150, zbran: 'delo', sila: 1.85, trup: 10, odboj: 0.5, delka: 5, rozestup: 9, otaceni: 30, interval: 1, model: { hrac: 'salupa', souper: 'korzar' } },
  fregaty:    { jmeno: 'Fregaty', jednotne: 'fregata', popis: 'Štít flotily. Kosí stíhače a sestřeluje torpéda svazu, který kryje.', let: 330, dosah: 250, zbran: 'flak', sila: 1.6, trup: 16, odboj: 3, delka: 9, rozestup: 14, otaceni: 15, interval: 1, model: { hrac: 'vichr', souper: 'cadiz' } },
  torpedovci: { jmeno: 'Torpédovci', jednotne: 'torpédovec', popis: 'Křehcí zabijáci velkých lodí. Salva letí několik sekund a dá se sestřelit.', let: 300, dosah: 400, zbran: 'torpedo', sila: 5.5, trup: 13, odboj: 0.2, delka: 9, rozestup: 14, otaceni: 12, interval: 5.5, model: { hrac: 'sokol', souper: 'sevilla' } },
  krizniky:   { jmeno: 'Křižníky', jednotne: 'křižník', popis: 'Páteř linie. Umí všechno, nic nejlíp.', let: 230, dosah: 420, zbran: 'paprsek', sila: 1.6, trup: 19, odboj: 1, delka: 16, rozestup: 21, otaceni: 9, interval: 1.5, model: { hrac: 'praporec', souper: 'burgos' } },
  bitevni:    { jmeno: 'Bitevní lodě', jednotne: 'bitevní loď', popis: 'Pomalé pevnosti s největším dostřelem. Boky a záda musí někdo hlídat.', let: 140, dosah: 560, zbran: 'paprsek', sila: 5.7, trup: 80, odboj: 3, delka: 34, rozestup: 46, otaceni: 5, interval: 2, model: { hrac: 'vladar', souper: 'aragon' } },
  transporty: { jmeno: 'Transporty', jednotne: 'transport', popis: 'Neozbrojené lodě s lidmi a nákladem. Samy se neubrání a ani Plný tah z nich závodníky neudělá.', let: 170, dosah: 0, zbran: 'delo', sila: 0, trup: 34, odboj: 0, delka: 26, rozestup: 34, otaceni: 6, interval: 2, model: { hrac: 'transport', souper: 'tanker' } },
}

/** ---- Výzbroj (docs/ZBRANE.md). Hodnoty ladí jádro, tvar je smlouva. ---- */
export interface DataZbrane { jmeno: string; popis: string; /** na co je dobrá a co jí vadí, po jedné krátké větě */ silna: string; slaba: string }
export const ZBRANE: Record<Zbran, DataZbrane> = {
  paprsek: { jmeno: 'Paprsky', popis: 'Zasáhnou hned a skoro neminou. S dálkou rychle slábnou.', silna: 'Lehké a střední lodě.', slaba: 'Silný pancíř.' },
  tezke:   { jmeno: 'Těžká děla', popis: 'Největší dostřel, ale míří jen dopředu.', silna: 'Bitevní lodě a křižníky.', slaba: 'Rychle letící svazy, půlka ran mine.' },
  torpedo: { jmeno: 'Torpéda', popis: 'Letí několik sekund a hledají nejslabší stranu. Zásoba je omezená.', silna: 'Velké lodě.', slaba: 'Flak je sestřelí.' },
  flak:    { jmeno: 'Flak', popis: 'Clona zblízka. Chrání i sousedy.', silna: 'Stíhači, torpéda a miny.', slaba: 'Na velké lodě nestačí.' },
  delo:    { jmeno: 'Kanóny', popis: 'Lehká palba z bezprostřední blízkosti.', silna: 'Souboj stíhačů, dobíjení oslabených.', slaba: 'Krátký dostřel.' },
  miny:    { jmeno: 'Miny', popis: 'Zavřou kus prostoru v jedné hladině. Vlastní svazy nešetří.', silna: 'Kdo musí projít právě tudy.', slaba: 'Flak a stíhači je odstřelí.' },
}
/** Zbraň ve výzbroji svazu: díl síly třídy, násobek dostřelu, zásoba (bez ní neomezená). */
export interface ZbranSvazu { zbran: Zbran; sila: number; dosah: number; zasoba?: number }
export interface DataVyzbroje { id: string; jmeno: string; popis: string; zbrane: ZbranSvazu[]; let?: number; rozhled?: number }

/** ---- Tempo a pravidla boje ---- */
export const TEMPO = 0.13                   // společný násobek veškerého poškození
/** Šarvátka má málo svazů: pomalejší palba, ať se stihne manévrovat. Jen volná bitva, mise mají tempo základní. */
export const TEMPO_VELIKOST: Record<Velikost, number> = { sarvatka: 0.8, bitva: 1, velkobitva: 1, armagedon: 1 }
/** Naložené transporty: kolikrát dál letí s Plným tahem; formace je nezrychlí. */
export const TRANSPORTY_TAH = 1.4
export const UTOK = { palba: 1.3, dostava: 1.2 }  // postoj Útok
export const USTUP = { palba: 0.35, dostava: 0.5, moralka: 1.2 }  // postoj Ústup; morálka za sekundu
export const TAH = { dostava: 0.5 }         // Plný tah: kolik zásahů projde, dokud svaz letí
export const SOUSTREDIT = 1.45
export const VAHA_VYSKY = 1.8              // jak snadno se rána z jiné hladiny počítá jako shora/zdola (zhruba do 290 vodorovně)
export const SKLON_CELA = 0.15             // jak moc se čelo naklání k cíli v jiné hladině
export const CENA_HLADINY = 0.35           // díl letu, který spolkne změna o jednu hladinu
export const DALKA = { blizko: 0.35, nejmin: 0.5 } // plná palba do 35 % dostřelu, na kraji polovina
export const POLE = { zasah: 0.6, let: 0.65 }      // svaz v asteroidech: kolik zásahů projde, jak rychle letí
export const KRYT = { dosah: 170, podil: 0.35 }    // kryjící svaz přebírá díl palby
export const TORPEDO = { rychlost: 85, odpor: 2.7 }
export const HONBA = 1.8                   // stíhači proti utíkajícím
export const PRULOM = { dosah: 170, moralka: 2.0 } // kužel zblízka, morálka za sekundu
export const MORALKA = { start: 90, ztraty: 145, slabina: 1.5, drzet: 0.75, soused: 10, vlajkova: 25, vlajkovySvaz: 0.3, stanice: 0.7, uVlajky: 0.6, klid: 0.5, /** posádky transportů panikaří pomaleji: nemají kam utéct */ transporty: 0.6 }
export const STANICE = { polomer: 180, tempo: 3.5, dosah: 260, sila: 6, oprava: 0.004, posily: 2, posilyDil: 0.25, body: 0.05 }

/** Pevnost (mise): dostřel a síla baterií, kolik rány projde podle směru, co pohltí živý štít. */
export const PEVNOST = {
  /** velikost pevnosti na jeden plný svaz hráče a nejmenší možná */ naSvaz: 0.19, nejmin: 0.3, /** od kolikátého svazu roste pomaleji a o kolik */ zlom: 5, dal: 0.055,
  jadro: 2200, dosah: 340, sila: 7, jinaHladina: 0.5, primo: 1, sikmo: 0.6, skrz: 0.25, stitJadro: 0.9, stitOstatni: 0.3, odstup: 60, posilyPo: 3,
  ucinnost: { stihaci: 0.4, fregaty: 0.5, torpedovci: 1.5, krizniky: 1, bitevni: 1.3, transporty: 0 } as Record<Trida, number>,
}
/** Flotila hráče v misi vydrží větší ztráty než ve volné bitvě, než se rozprchne. */
export const ROZPRASENI_MISE = 0.15
/** Účinky kousků, zkušenosti a vylepšení. Popisy níž musí sedět s čísly tady. */
export const UCINKY = {
  zkusenostPalba: 0.04, zkusenostMoralka: 0.08,
  pancir: 1.15, motoryLet: 1.15, motoryObrat: 1.3, zamerovace: 1.12, clony: 0.75, hlasnice: 0.8, torpeda: 4 / 3,
  zed: 0.8, salva: 2, salvaDoba: 5, navnadaDosah: 300, navnada: 0.5, opravaTrup: 0.5, opravaSoused: 0.25, opravaDosah: 220, opravaLodi: 6,
  ruseniDosah: 320, ruseni: 0.5, lov: 2, lovUtek: 0.3, lovMoralka: 45, lovLode: 0.5, slib: 20,
}

/** Flotila, které v boji zbývá méně než tenhle díl původního trupu, se rozprchne a bitva končí. */
export const ROZPRASENI = 0.25

/** útočník → cíl */
export const UCINNOST: Record<Trida, Record<Trida, number>> = {
  stihaci:    { stihaci: 1.0, fregaty: 0.6, torpedovci: 2.5, krizniky: 0.65, bitevni: 0.8, transporty: 1.6 },
  fregaty:    { stihaci: 2.4, fregaty: 1.0, torpedovci: 1.3, krizniky: 0.5, bitevni: 0.25, transporty: 1.0 },
  torpedovci: { stihaci: 0.1, fregaty: 0.6, torpedovci: 0.7, krizniky: 1.4, bitevni: 2.4, transporty: 1.6 },
  krizniky:   { stihaci: 0.4, fregaty: 1.1, torpedovci: 1.2, krizniky: 1.0, bitevni: 0.8, transporty: 1.2 },
  bitevni:    { stihaci: 0.15, fregaty: 0.8, torpedovci: 0.8, krizniky: 1.3, bitevni: 1.0, transporty: 1.0 },
  transporty: { stihaci: 0, fregaty: 0, torpedovci: 0, krizniky: 0, bitevni: 0, transporty: 0 },
}

export interface DataFormace { jmeno: string; popis: string; rychlost: number; palba: Record<Smer, number>; dostava: Record<Smer, number>; /** odstrašení: úbytek morálky cíle při útoku zblízka */ prulom: number; /** násobek sestřelování torpéd */ odboj: number; /** násobek ztráty morálky */ drzi: number }
/** palba = kolik svaz pálí tím směrem, dostava = násobek poškození z toho směru */
export const FORMACE: Record<Formace, DataFormace> = {
  stena:    { jmeno: 'Stěna',    popis: 'Nejvíc palby dopředu. Shora, zdola a z boku jde střela podél celé řady.', rychlost: 0.9, palba: { celo: 1.6, bok: 0.4, zad: 0.1, shora: 0.35, zdola: 0.35 }, dostava: { celo: 0.75, bok: 1.7, zad: 1.9, shora: 2.2, zdola: 2.2 }, prulom: 0, odboj: 1, drzi: 1 },
  kuzel:    { jmeno: 'Kužel',    popis: 'Rychlý průraz. Zblízka láme morálku, ale záda má holá.', rychlost: 1.25, palba: { celo: 1.05, bok: 0.6, zad: 0.1, shora: 0.6, zdola: 0.6 }, dostava: { celo: 0.78, bok: 1.3, zad: 2.1, shora: 1.35, zdola: 1.35 }, prulom: 1.2, odboj: 0.8, drzi: 1 },
  koule:    { jmeno: 'Koule',    popis: 'Nemá slabou stranu a kryje sousedy. Pálí slabě.', rychlost: 0.75, palba: { celo: 0.73, bok: 0.73, zad: 0.73, shora: 0.73, zdola: 0.73 }, dostava: { celo: 0.8, bok: 0.8, zad: 0.8, shora: 0.8, zdola: 0.8 }, prulom: 0, odboj: 1.6, drzi: 0.8 },
  rozptyl:  { jmeno: 'Rozptyl',  popis: 'Salvy prolétají mezerami. Svaz se ale hůř drží pohromadě.', rychlost: 1.0, palba: { celo: 0.7, bok: 0.7, zad: 0.45, shora: 0.7, zdola: 0.7 }, dostava: { celo: 0.7, bok: 0.7, zad: 0.9, shora: 0.7, zdola: 0.7 }, prulom: 0, odboj: 0.8, drzi: 1.25 },
}
export const POSTOJE: Record<Postoj, { jmeno: string; popis: string }> = {
  utok:   { jmeno: 'Útok',   popis: 'Pálí, co to jde. O 30 % víc rozdá, o 20 % víc dostane.' },
  drzet:  { jmeno: 'Držet',  popis: 'Drží místo, morálka klesá pomaleji.' },
  kryt:   { jmeno: 'Krýt',   popis: 'Stojí u vybraného svazu, sestřeluje mu torpéda a bere na sebe část palby.' },
  ustup:  { jmeno: 'Ústup',  popis: 'Couvá čelem k nepříteli. Skoro nepálí, dostane polovinu a posádkám se vrací morálka.' },
}
export const ZASAHY: Record<Zasah, { jmeno: string; popis: string; cena: number }> = {
  soustredit: { jmeno: 'Soustředit palbu', popis: '+45 % poškození na vybraný cíl.', cena: 1 },
  rozevrit:   { jmeno: 'Rozevřít řady',    popis: 'Polovina zásahů proletí naprázdno, vlastní palba klesne na polovinu.', cena: 1 },
  plnyTah:    { jmeno: 'Plný tah',         popis: 'Dvojnásobný let bez palby. Dokud svaz letí, polovina zásahů mine.', cena: 1 },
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
export const LODI_VE_SVAZU: Record<Trida, number> = { stihaci: 80, fregaty: 36, torpedovci: 36, krizniky: 30, bitevni: 8, transporty: 12 }
export const HLADINY: Hladina[] = [-1, 0, 1]

export const MISTA: Record<Misto, { jmeno: string; popis: string }> = {
  zeme:    { jmeno: 'Země',    popis: 'Nad noční Evropou, za úsvitu' },
  mars:    { jmeno: 'Mars',    popis: 'Nad Údolími Marineru' },
  jupiter: { jmeno: 'Jupiter', popis: 'Ve stínu Velké skvrny' },
  saturn:  { jmeno: 'Saturn',  popis: 'Mezi prstenci' },
}

export const KOUSKY: Record<Kousek, { jmeno: string; popis: string }> = {
  prulet:  { jmeno: 'Průlet',        popis: 'Svaz proletí skrz nepřítele: dvojnásobný let a celou dobu pálí.' },
  zed:     { jmeno: 'Zeď',           popis: 'V tomto kole nemá svaz slabou stranu a dostane o pětinu míň.' },
  salva:   { jmeno: 'Jedna rána',    popis: 'Prvních pět sekund palby dá dvojnásobek.' },
  navnada: { jmeno: 'Návnada',       popis: 'Strhne na sebe palbu určenou sousedům a polovina jí mine.' },
  oprava:  { jmeno: 'Za letu',       popis: 'Opraví trupy, sousedům zpola, a vrátí do boje každou šestou loď svazu.' },
  ruseni:  { jmeno: 'Ticho v éteru', popis: 'Nepřátelé poblízku míří naslepo: jejich palba klesne na polovinu.' },
  lov:     { jmeno: 'Lov',           popis: 'Zlomený nebo oslabený cíl neuteče a dostane dvojnásob.' },
  slib:    { jmeno: 'Slib',          popis: 'Flotila slyší hlas velitele: +20 morálky všem svazům.' },
}
/** Velitelé ve volné bitvě: kolik na každé straně a které kousky se ke které třídě hodí. Obě strany mají totéž. */
export const VELITELE: { zapnuto: boolean; pocet: Record<Velikost, number>; kousky: Record<Trida, Kousek[]> } = {
  zapnuto: true,
  pocet: { sarvatka: 2, bitva: 3, velkobitva: 4, armagedon: 4 },
  kousky: { stihaci: ['prulet', 'lov'], fregaty: ['ruseni', 'navnada'], torpedovci: ['salva', 'ruseni'], krizniky: ['zed', 'navnada', 'oprava'], bitevni: ['slib', 'oprava', 'zed'], transporty: [] },
}
export const HODNOSTI = ['Nováčci', 'Ostřílení', 'Veteráni', 'Legendy'] as const
/** Trvalá vylepšení svazu v tažení; účinek počítá jádro. */
export const VYLEPSENI: Record<string, { jmeno: string; popis: string; cena: number; tridy?: Trida[] }> = {
  pancir:  { jmeno: 'Silnější pláty',  popis: 'Trup vydrží o 15 % víc.', cena: 60 },
  motory:  { jmeno: 'Nové motory',     popis: 'Let o 15 % delší, obrat rychlejší.', cena: 45 },
  zamerovace: { jmeno: 'Zaměřovače',   popis: 'Palba o 12 % silnější.', cena: 60 },
  clony:   { jmeno: 'Clony',           popis: 'Slabá strana dostane o čtvrtinu míň.', cena: 70 },
  hlasnice: { jmeno: 'Vlastní frekvence', popis: 'Morálka klesá o pětinu pomaleji.', cena: 40 },
  torpeda: { jmeno: 'Rychlá torpéda',  popis: 'Torpéda letí o třetinu rychleji.', cena: 50, tridy: ['torpedovci'] },
}
