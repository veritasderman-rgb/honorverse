/** Čísla hry na jednom místě. Ladí je jádro/vyvážení, ostatní jen čtou. */
import type { Formace, Hladina, Kousek, Misto, Smer, Trida, Velikost, Zasah, Zbran, Postoj } from './typy'

export const DELKA_KOLA = 20
export const KROK = 0.5
export const VYSKA_HLADINY = 200
export const BOJISTE = 880                 // |x|, |z| nejvýš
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
  stihaci:    { jmeno: 'Stíhači', jednotne: 'stíhač', popis: 'Rychlý roj. Loví torpédovce a dobíjí zlomené. Na fregaty nestačí.', let: 430, dosah: 150, zbran: 'delo', sila: 1.85, trup: 10, odboj: 0.5, delka: 5, rozestup: 9, otaceni: 30, interval: 1, model: { hrac: 'salupa', souper: 'korzar' } },
  fregaty:    { jmeno: 'Fregaty', jednotne: 'fregata', popis: 'Štít flotily. Kosí stíhače a sestřeluje torpéda svazu, který kryje.', let: 330, dosah: 250, zbran: 'flak', sila: 1.6, trup: 16, odboj: 3, delka: 9, rozestup: 14, otaceni: 15, interval: 1, model: { hrac: 'vichr', souper: 'cadiz' } },
  torpedovci: { jmeno: 'Torpédovci', jednotne: 'torpédovec', popis: 'Křehcí zabijáci velkých lodí. Salva letí několik sekund a dá se sestřelit.', let: 300, dosah: 400, zbran: 'torpedo', sila: 5.5, trup: 13, odboj: 0.2, delka: 9, rozestup: 14, otaceni: 12, interval: 5.5, model: { hrac: 'sokol', souper: 'sevilla' } },
  krizniky:   { jmeno: 'Křižníky', jednotne: 'křižník', popis: 'Páteř linie. Umí všechno, nic nejlíp.', let: 230, dosah: 420, zbran: 'paprsek', sila: 1.6, trup: 19, odboj: 1, delka: 16, rozestup: 21, otaceni: 9, interval: 1.5, model: { hrac: 'praporec', souper: 'burgos' } },
  bitevni:    { jmeno: 'Bitevní lodě', jednotne: 'bitevní loď', popis: 'Pomalé pevnosti s největším dostřelem. Boky a záda musí někdo hlídat.', let: 140, dosah: 560, zbran: 'tezke', sila: 5.7, trup: 80, odboj: 3, delka: 34, rozestup: 46, otaceni: 5, interval: 2, model: { hrac: 'vladar', souper: 'aragon' } },
  transporty: { jmeno: 'Transporty', jednotne: 'transport', popis: 'Neozbrojené lodě s lidmi a nákladem. Samy se neubrání a neutečou ani s Plným tahem.', let: 170, dosah: 0, zbran: 'delo', sila: 0, trup: 34, odboj: 0, delka: 26, rozestup: 34, otaceni: 6, interval: 2, model: { hrac: 'transport', souper: 'tanker' } },
}

/** ---- Výzbroj (docs/ZBRANE.md). Hodnoty ladí jádro, tvar je smlouva. ---- */
export interface DataZbrane { jmeno: string; popis: string; /** na co je dobrá a co jí vadí, po jedné krátké větě */ silna: string; slaba: string }
export const ZBRANE: Record<Zbran, DataZbrane> = {
  paprsek: { jmeno: 'Paprsky', popis: 'Zasáhnou hned a skoro neminou. S dálkou rychle slábnou.', silna: 'Lehké a střední lodě.', slaba: 'Silný pancíř.' },
  tezke:   { jmeno: 'Těžká děla', popis: 'Největší dostřel, ale míří jen dopředu.', silna: 'Bitevní lodě a křižníky.', slaba: 'Rychlé svazy mine každá druhá rána.' },
  torpedo: { jmeno: 'Torpéda', popis: 'Letí několik sekund a hledají nejslabší stranu. Zásoba je omezená.', silna: 'Velké lodě.', slaba: 'Flak je sestřelí.' },
  flak:    { jmeno: 'Flak', popis: 'Clona zblízka. Chrání i sousedy.', silna: 'Stíhači, torpéda a miny.', slaba: 'Na velké lodě nestačí.' },
  delo:    { jmeno: 'Kanóny', popis: 'Lehká palba úplně zblízka.', silna: 'Souboj stíhačů, dobíjení oslabených.', slaba: 'Krátký dostřel.' },
  miny:    { jmeno: 'Miny', popis: 'Zavřou kus prostoru v jedné hladině. Vlastní svazy nešetří.', silna: 'Kdo musí projít právě tudy.', slaba: 'Flak a stíhači je odstřelí.' },
}
/** Zbraň ve výzbroji svazu: díl síly třídy, násobek dostřelu, zásoba (bez ní neomezená). */
export interface ZbranSvazu { zbran: Zbran; sila: number; dosah: number; zasoba?: number; /** torpéda: jak těžko se sestřelují (1 = běžně) */ odpor?: number; /** pálí na všechny strany skoro stejně */ dokola?: boolean }
export interface DataVyzbroje { id: string; jmeno: string; popis: string; zbrane: ZbranSvazu[]; let?: number; rozhled?: number; /** násobek sestřelování torpéd */ odboj?: number }
/** První zbraň je hlavní, další vedlejší. První výzbroj je výchozí. */
export const VYZBROJ: Record<Trida, DataVyzbroje[]> = {
  stihaci: [
    { id: 'prepadova', jmeno: 'Přepadová', popis: 'Kanóny naplno. Nejlepší na torpédovce a jiné stíhače.', zbrane: [{ zbran: 'delo', sila: 1, dosah: 1 }] },
    { id: 'bombardovaci', jmeno: 'Bombardovací', popis: 'Tři salvy lehkých torpéd na velké lodě. Letí pomaleji a v souboji stíhačů tahá za kratší konec.', zbrane: [{ zbran: 'torpedo', sila: 0.55, dosah: 1.7, zasoba: 3, odpor: 0.35 }, { zbran: 'delo', sila: 0.5, dosah: 1 }], let: 0.85 },
    { id: 'pruzkumna', jmeno: 'Průzkumná', popis: 'Vidí o polovinu dál a letí o pětinu dál. Kanóny má slabší.', zbrane: [{ zbran: 'delo', sila: 0.8, dosah: 1 }], let: 1.2, rozhled: 1.5 },
  ],
  fregaty: [
    { id: 'clona', jmeno: 'Clona', popis: 'Samý flak. Nejlepší deštník proti stíhačům a torpédům.', zbrane: [{ zbran: 'flak', sila: 0.86, dosah: 1 }], odboj: 0.93 },
    { id: 'lovecka', jmeno: 'Lovecká', popis: 'Paprsky na lehké lodě, k tomu slabší flak.', zbrane: [{ zbran: 'paprsek', sila: 0.85, dosah: 1.3 }, { zbran: 'flak', sila: 0.4, dosah: 0.9 }], odboj: 0.55 },
    { id: 'minonosna', jmeno: 'Minonosná', popis: 'Dvě minová pole na bitvu a slabší flak.', zbrane: [{ zbran: 'flak', sila: 0.84, dosah: 1 }, { zbran: 'miny', sila: 1, dosah: 0, zasoba: 2 }], odboj: 0.9 },
  ],
  torpedovci: [
    { id: 'tezka', jmeno: 'Těžká torpéda', popis: 'Málo torpéd, ale každé bolí. Hustý flak jich hodně sestřelí.', zbrane: [{ zbran: 'torpedo', sila: 1.1, dosah: 1, zasoba: 4, odpor: 0.72 }] },
    { id: 'rojova', jmeno: 'Rojová torpéda', popis: 'Mnoho torpéd naráz. Slabší rána, ale flak zahltí.', zbrane: [{ zbran: 'torpedo', sila: 0.84, dosah: 0.95, zasoba: 4, odpor: 2.1 }] },
    { id: 'zadni-voj', jmeno: 'Zadní voj', popis: 'Dvě minová pole a tři salvy torpéd. Na couvání a zavírání cest.', zbrane: [{ zbran: 'torpedo', sila: 1.12, dosah: 1, zasoba: 3 }, { zbran: 'miny', sila: 1, dosah: 0, zasoba: 2 }] },
  ],
  krizniky: [
    { id: 'paprskova', jmeno: 'Paprsková', popis: 'Kosí lehké a střední lodě. Na pancíř nestačí.', zbrane: [{ zbran: 'paprsek', sila: 1.08, dosah: 1 }] },
    { id: 'delova', jmeno: 'Dělová', popis: 'Těžká děla dostřelí daleko a prorážejí pancíř. Pálí jen dopředu a rychlé cíle často mine.', zbrane: [{ zbran: 'tezke', sila: 0.64, dosah: 1.2 }, { zbran: 'paprsek', sila: 0.2, dosah: 0.7 }] },
    { id: 'smisena', jmeno: 'Smíšená', popis: 'Paprsky a tři salvy torpéd. Něco na každého, nic naplno.', zbrane: [{ zbran: 'paprsek', sila: 0.8, dosah: 0.95 }, { zbran: 'torpedo', sila: 0.75, dosah: 0.9, zasoba: 3 }] },
  ],
  bitevni: [
    { id: 'ostrelovaci', jmeno: 'Ostřelovací', popis: 'Těžká děla s největším dostřelem ve hře. Pálí jen dopředu.', zbrane: [{ zbran: 'tezke', sila: 0.92, dosah: 1.1 }, { zbran: 'paprsek', sila: 0.15, dosah: 0.6 }] },
    { id: 'baterie', jmeno: 'Paprskové baterie', popis: 'Paprsky na všechny strany. Kratší dostřel, zato ji nejde obejít.', zbrane: [{ zbran: 'paprsek', sila: 1.1, dosah: 0.8, dokola: true }] },
    { id: 'pevnostni', jmeno: 'Pevnostní', popis: 'Slabší děla a k nim flak. Ubrání se torpédům i stíhačům sama.', zbrane: [{ zbran: 'tezke', sila: 0.75, dosah: 1 }, { zbran: 'flak', sila: 0.45, dosah: 0.5 }], odboj: 2.4 },
  ],
  transporty: [{ id: 'bez', jmeno: 'Beze zbraní', popis: 'Náklad a lidé. Zbraně žádné.', zbrane: [] }],
}
/**
 * Jak která zbraň pálí. interval = s mezi salvami, doba = kolik sekund síly jedna salva nese, uhel = celá výseč ve stupních (360 dokola),
 * blizko/nejmin = do jakého dílu dostřelu pálí naplno a kolik zbude na kraji.
 */
export const PALBA: Record<Exclude<Zbran, 'miny'>, { interval: number; doba: number; uhel: number; blizko: number; nejmin: number }> = {
  paprsek: { interval: 1.5, doba: 1.5, uhel: 270, blizko: 0.35, nejmin: 0.4 },
  tezke:   { interval: 4, doba: 4, uhel: 100, blizko: 0.6, nejmin: 0.7 },
  torpedo: { interval: 99, doba: 5.5, uhel: 360, blizko: 1, nejmin: 1 },   // jedna salva za kolo
  flak:    { interval: 1, doba: 1, uhel: 360, blizko: 0.5, nejmin: 0.5 },
  delo:    { interval: 1, doba: 1, uhel: 270, blizko: 0.4, nejmin: 0.5 },
}
/** Po svazu, který za kolo uletí víc než `let`, projde jen díl ran z těžkých děl. */
export const RYCHLY_CIL = { let: 200, projde: 0.5 }
/** Zbraň dokola: nejméně tolik z čelní palby má i do boku a dozadu. */
export const DOKOLA = 0.8
/** rana = trup za výbuch, kazdych = s mezi výbuchy, ubyva = díl pole za výbuch, odklid = díl pole za sekundu na plný svaz s flakem, naOdlet = s, po které pole nezraní toho, kdo v něm začal, videt = z jakého dílu dohledu je pole vidět */
export const MINY = { polomer: 95, rana: 60, kazdych: 2, ubyva: 0.1, odklid: 0.07, naOdlet: 7, videt: 0.3, dosahStihacu: 150 }
/** Dohled: na jakou dálku svaz určí kontakt. */
export const DOHLED: Record<Trida, number> = { stihaci: 620, fregaty: 520, torpedovci: 430, krizniky: 430, bitevni: 430, transporty: 430 }
export interface DataHladiny { jmeno: string; kCemu: string; popis: string; slabina: string; rozhled: number; /** dostřel vlastních paprsků a těžkých děl */ dostrel: number; let: number; /** nepřátelský dostřel na svaz v této hladině */ naMe: number }
export const HLADINY_DATA: Record<Hladina, DataHladiny> = {
  1:  { jmeno: 'Nahoře', kCemu: 'Rozhled a dostřel', popis: 'Vidíš o 30 % dál a paprsky i těžká děla dostřelí o 12 % dál.', slabina: 'Je tě vidět odkudkoli.', rozhled: 1.3, dostrel: 1.12, let: 1, naMe: 1 },
  0:  { jmeno: 'Střed', kCemu: 'Rychlost a kryt', popis: 'Letíš o 12 % dál. Jen tady je stanice a asteroidy.', slabina: 'Mimo asteroidy se není kam schovat.', rozhled: 1, dostrel: 1, let: 1.12, naMe: 1 },
  [-1]: { jmeno: 'Dole', kCemu: 'Úkryt', popis: 'Proti planetě se hůř zaměřuje: nepřátelé na tebe dostřelí o 15 % míň.', slabina: 'Žádný rozhled ani rychlost navíc.', rozhled: 1, dostrel: 1, let: 1, naMe: 0.85 },
}
/** Pásmo rozestavení hráče; soupeř má totéž na druhé straně. Flotily začínají asi 1 200 od sebe: 1. kolo je na přípravu, ve 2. si vymění první rány na dálku, od 3. se bojuje naplno. */
export const PASMO = { od: 470, do: 720, x: 700 }
/** Mise, kde soupeř ustupuje: za touhle čarou (−z) je pryč. */
export const KRAJ_USTUPU = 690
/** Průlet: o kolik za kolo unáší setrvačnost každou stranu při nejvyšší rychlosti, při nejnižší, kolik trvá kol a oč klesne přesnost v nejrychlejším. */
export const PRULET = { unasi: 270, nejmin: 130, kol: 4, presnost: 0.7 }

/** ---- Tempo a pravidla boje ---- */
export const TEMPO = 0.13                   // společný násobek veškerého poškození
/** Násobek palby podle velikosti, jen pro volnou bitvu. Delší přiblížení ukrajuje kola, tak se pak pálí o něco víc, ať bitva nekončí na čas. */
export const TEMPO_VELIKOST: Record<Velikost, number> = { sarvatka: 1.18, bitva: 1.15, velkobitva: 1.18, armagedon: 1.1 }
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
/** Na konci bitvy dostane body ten, kdo má víc síly blízko středu. */
export const POLE_BITVY = { polomer: 380, body: 0.06 }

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
/** Co rys lodi dělá s celým svazem: násobky, chybějící = 1. */
export interface UcinekRysu {
  palba?: number; trup?: number; let?: number; /** rychlost otáčení */ obrat?: number; /** sestřelování torpéd */ odboj?: number
  /** ztráta morálky */ moralka?: number; /** rány do slabé strany formace */ slabina?: number
}
/** Rysy jmenovitých lodí. Ve Svaz.vylepseni jsou jako `rys:<id>`, zděděný napůl `rys:<id>:pul`. Věty k nim má src/flotila/rysy.ts. */
export const UCINKY_RYSU: Record<string, UcinekRysu> = {
  sama: { moralka: 0.92 }, lovkyne: { palba: 1.06, moralka: 1.04 }, stitkonvoje: { trup: 1.06 }, pohrbena: { slabina: 0.93, let: 0.97 },
  proklouzla: { let: 1.06 }, srazilavlajku: { palba: 1.05, trup: 0.97 }, destnik: { odboj: 1.08 }, sesivana: { trup: 1.07, obrat: 0.95 },
  nedotknutelna: { slabina: 0.94, moralka: 1.04 }, sestry: { moralka: 0.95, palba: 1.03 },
}
/** Víc rysů jednoho svazu dohromady nikdy nepohne žádnou vlastností o víc. */
export const MEZ_RYSU = 0.08

/** Flotila, které v boji zbývá méně než tenhle díl původního trupu, se rozprchne a bitva končí. */
export const ROZPRASENI = 0.25

/** zbraň → třída cíle. Tohle rozhoduje, kdo je proti komu silný. */
export const UCINNOST_ZBRANI: Record<Zbran, Record<Trida, number>> = {
  paprsek: { stihaci: 0.75, fregaty: 1.2, torpedovci: 1.35, krizniky: 1.1, bitevni: 0.65, transporty: 1.2 },
  tezke:   { stihaci: 0.1, fregaty: 0.7, torpedovci: 0.75, krizniky: 1.3, bitevni: 1.4, transporty: 1.0 },
  torpedo: { stihaci: 0.1, fregaty: 0.55, torpedovci: 0.6, krizniky: 0.9, bitevni: 1.8, transporty: 1.6 },
  flak:    { stihaci: 3.4, fregaty: 0.95, torpedovci: 1.3, krizniky: 0.5, bitevni: 0.2, transporty: 1.0 },
  delo:    { stihaci: 1.0, fregaty: 0.45, torpedovci: 2.5, krizniky: 0.4, bitevni: 0.35, transporty: 1.6 },
  miny:    { stihaci: 0.5, fregaty: 1, torpedovci: 1, krizniky: 1, bitevni: 1, transporty: 1 },
}
/** útočník → cíl s výchozí výzbrojí; pro orientaci, boj počítá se zbraněmi */
export const UCINNOST = Object.fromEntries((Object.keys(TRIDY) as Trida[]).map((a) => [a, Object.fromEntries((Object.keys(TRIDY) as Trida[]).map((c) =>
  [c, VYZBROJ[a][0].zbrane.reduce((x, z) => x + (z.zbran === 'miny' ? 0 : z.sila * UCINNOST_ZBRANI[z.zbran][c]), 0)]))])) as Record<Trida, Record<Trida, number>>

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
  sarvatka:   { jmeno: 'Šarvátka',   popis: '5 svazů na stranu, deset minut', maxKol: 10, nasobek: 0.6, sestava: ['krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci'] },
  bitva:      { jmeno: 'Bitva',      popis: '7 svazů na stranu', maxKol: 12, nasobek: 1.0, sestava: ['bitevni', 'krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'stihaci'] },
  velkobitva: { jmeno: 'Velkobitva', popis: '9 svazů na stranu', maxKol: 14, nasobek: 1.3, sestava: ['bitevni', 'krizniky', 'krizniky', 'krizniky', 'fregaty', 'fregaty', 'torpedovci', 'torpedovci', 'stihaci'] },
  armagedon:  { jmeno: 'Armagedon',  popis: '9 svazů na stranu a tisíce lodí na obloze', maxKol: 14, nasobek: 2.6, sestava: ['bitevni', 'bitevni', 'krizniky', 'krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'stihaci'] },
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
  salva:   { jmeno: 'Jedna rána',    popis: 'Prvních pět sekund pálí svaz dvojnásobnou silou.' },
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
  motory:  { jmeno: 'Nové motory',     popis: 'Doletí o 15 % dál a rychleji se otáčí.', cena: 45 },
  zamerovace: { jmeno: 'Zaměřovače',   popis: 'Pálí o 12 % silněji.', cena: 60 },
  clony:   { jmeno: 'Clony',           popis: 'Slabá strana dostane o čtvrtinu míň.', cena: 70 },
  hlasnice: { jmeno: 'Vlastní frekvence', popis: 'Morálka klesá o pětinu pomaleji.', cena: 40 },
  torpeda: { jmeno: 'Rychlá torpéda',  popis: 'Torpéda letí o třetinu rychleji.', cena: 50, tridy: ['torpedovci'] },
}
