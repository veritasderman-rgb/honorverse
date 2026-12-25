/**
 * Tři výpravy režimu Průlom, jména a popisy generovaného světa a hlášení štábu na mapě.
 *
 * Svět: Lokálka jsou staré vedlejší Majáky k cizím hvězdám, kde se zkoušelo žít a většinou to nevyšlo.
 * Výpravy se odehrávají v létě a na podzim 2341, kolem tažení, ale nic z něj nemění.
 */
import { nahoda, smichej } from '../jadro/nahoda'
import { je, kdyz, neni, scena } from '../pribeh/pomoc'
import { hodnota, splneno } from '../tazeni'
import type { IdPostavy, KdyzPriznak, NovySvaz, Priznaky, Replika } from '../tazeni/typy'
import { JEN_SE_SVAZEM, priznakyCesty, repliky, type IdVypravy, type StavCesty, type TypSystemu } from './udalosti'

export type { IdVypravy }
/** Čím výprava skončila, spočítané ze stavu. */
export interface Soucet { doslo: boolean; /** díl hodnoty flotily, který se vrátil */ podil: number; /** díl transportů */ podilLidi: number; lide: number; lodi: number; zaklad: number; priznaky: Priznaky }
type Epilog = { kdo: IdPostavy; text: string; kdyz?: KdyzPriznak }[]
export interface KonecVypravy { id: string; nazev: string; plati(x: Soucet): boolean; text: Replika[]; epilog: Epilog }
export interface Vyprava {
  id: IdVypravy; nazev: string
  /** jedna věta na výběr */ popisek: string
  /** proč se letí, jedna věta do přehledu cesty */ duvod: string
  /** jméno domácího Majáku */ cil: string
  pronasleduje: 'krahe' | 'ragna' | 'rada'
  /** první svaz je vlajkový */ flotila: NovySvaz[]
  palivo: number; naboje: number; ocel: number; moralka: number
  /** s čím výprava začíná */ priznaky: Priznaky
  uvod: Replika[]
  /** po prvním a po druhém systému */ mezihry: [Replika[], Replika[]]
  /** zkouší se shora; poslední platí vždycky */ konce: KonecVypravy[]
}
const e = (kdo: IdPostavy, text: string, k?: KdyzPriznak): Epilog[number] => ({ kdo, text, ...(k && { kdyz: k }) })

/** Lidí v konvoji na začátku. Události k nim jen přičítají a odečítají (příznak `lide`). */
export const LIDI_V_KONVOJI = 3108

/* ---- 1: návrat zadního voje ---- */
const zadnivoj: Vyprava = {
  id: 'zadnivoj', nazev: 'Špatná strana dveří',
  popisek: 'Flotila odešla domů a zadní voj za ní zamkl. Zvenku.',
  duvod: 'Nejkratší cesta domů je zavřená. Zbývá ta kolem.',
  cil: 'Maják Saturn', pronasleduje: 'krahe',
  flotila: [
    { id: 'kovarna', jmeno: 'Kovárna', trida: 'krizniky', lodi: 24, velitel: 'varga', zkusenost: 1 },
    { id: 'basta', jmeno: 'Bašta', trida: 'bitevni', lodi: 5, velitel: 'haas', zkusenost: 1 },
    { id: 'krtci', jmeno: 'Krtci', trida: 'torpedovci', lodi: 22, velitel: 'roth', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Ježci', trida: 'fregaty', lodi: 24, velitel: 'reyes', zkusenost: 1 },
  ],
  palivo: 55, naboje: 85, ocel: 25, moralka: 60, priznaky: {},
  uvod: scena(
    ['vypravec', 'Červenec 2341, Lokálka. Tak se říká starým průchodům, na které Rada zapomněla. Prstenec ne.'],
    ['varga', 'Rozkaz zněl: pustit flotilu domů a zamknout za ní. Flotila je doma. Zamčeno je.'],
    ['haas', 'A kde jsme my?'],
    ['varga', 'Venku. Páka je zevnitř.'],
    ['halm', 'Tady Halm. Kovárno, ulomila se mi v ruce. Moc se omlouvám. Budete to muset vzít kolem.'],
    ['varga', 'Kolem znamená tři systémy. Mapa je z roku 2290 a někdo si na ní krájel chleba.'],
    ['roth', 'Za námi letí jejich hlavní flotila. Nespěchá. To se mi na ní nelíbí nejvíc.'],
  ),
  mezihry: [
    scena(
      ['reyes', 'Poslouchám toho, kdo jim velí. Nekřičí. Ptá se po palubách, jestli mají všichni deku.'],
      ['roth', 'Takového nesetřeseme. Kdo myslí na deky, myslel i na palivo.'],
      ['varga', 'Takového nesetřeseme. Kdo myslí na deky, myslel i na palivo.', neni('tu_roth')],
      ['haas', 'Bašta se ptá, jak je to ještě daleko.'],
      ['varga', 'Dva Majáky. Řekněte jí jeden.', je('tu_haas')],
      ['varga', 'Zbývají dva Majáky. Halmovi jsem napsala jeden, ať zbytečně neohřívá večeři.', neni('tu_haas')],
    ),
    scena(
      ['reyes', 'Halm vysílá každý den v šest. Řekne, co bylo k večeři, a pak minutu čeká, jestli odpovíme.'],
      ['varga', 'Můžeme?'],
      ['reyes', 'Můžeme. Uslyší to i ti za námi.'],
      ['varga', 'Tak ať zatím večeří s tou minutou.'],
      ['varga', 'Sůl máme. Padesát kilo a tři pokusy o krádež. Všechny z kuchyně.', je('sul')],
      ['haas', 'Jestli budeme hodně blízko, neťukejte. Bašta se lekne a já taky.'],
    ),
  ],
  konce: [
    {
      id: 'kuna', nazev: 'Zbývalo třicet stran', plati: (x) => x.doslo && !!x.priznaky.kunaZustal,
      text: scena(
        ['halm', 'Vítejte doma. Kdo chybí?'],
        ['varga', 'Strojník Kuna. Zůstal držet páku, abychom prošli.'],
        ['halm', 'S čím?'],
        ['varga', 'Se třemi knížkami.'],
        ['halm', 'Tak máme čas, než je dočte. Kdo letí se mnou?'],
        ['vypravec', 'Přihlásilo se jich sto dvanáct. Rada má tu cestu dodnes vedenou jako zkoušku motorů.'],
        ['vypravec', 'Kunu přivezli za dva týdny a zlobil se. Zbývalo mu třicet stran.'],
      ),
      epilog: [
        e('varga', 'Lin Varga si tu tlustou knížku po Kunovi půjčila. Vrátila mu ji s lístkem: Na těch třiceti stranách nic není.'),
        e('halm', 'Justus Halm dostal důtku za svévolnou zkoušku motorů. Připnul si ji v kajutě vedle ostatních.'),
        e('reyes', 'Inés Reyes vypnula rádio a spala jedenáct hodin. Vzbudilo ji ticho.'),
      ],
    },
    {
      id: 'vecere', nazev: 'Pozdní večeře', plati: (x) => x.doslo && x.podil >= 0.6,
      text: scena(
        ['halm', 'Kovárno? Pojďte dál, je otevřeno. A zavřete za sebou, táhne sem.'],
        ['varga', 'Zadní voj hlásí návrat. Lodí je {lodi}, vyletělo jich {zaklad}.'],
        ['halm', 'Večeři jsme vařili každý den znovu, pro jistotu. Dneska je to konečně k něčemu.'],
        ['varga', 'Vezeme vám tu sůl, pane admirále.', je('sul')],
        ['halm', 'Vidíte? A mně se smáli.', je('sul')],
        ['halm', 'Jen je neslaná. Já vám psal.', neni('sul')],
        ['vypravec', 'Po večeři obešel admirál Halm všechny lodě pěšky, jednu po druhé. Na čtyřech z nich zapomněl hrnek.'],
      ),
      epilog: [
        e('varga', 'Lin Varga odevzdala hlášení na čtyřech stranách. Halm na zadní stranu připsal, co bude zítra k obědu.'),
        e('haas', 'Bruno Haas poslechl každou loď zvlášť. U Bašty zůstal nejdéle. Stýskalo se jí prý.', je('tu_haas')),
        e('haas', 'Bašta se nevrátila. Bruno Haas přiletěl na cizí lodi a týden nepromluvil ani na šroub.', neni('tu_haas')),
        e('roth', 'Kilián Roth si sedl ke dveřím. Halm si k němu přisedl a mlčeli spolu až do zákusku.', je('tu_roth')),
        e('roth', 'Po Krtcích zůstal u stolu kus volné lavice. Kilián Roth večeřel vestoje.', neni('tu_roth')),
        e('reyes', 'Inés Reyes vypnula rádio a spala jedenáct hodin. Vzbudilo ji ticho.'),
      ],
    },
    {
      id: 'prostreno', nazev: 'Prostřeno pro víc', plati: (x) => x.doslo,
      text: scena(
        ['halm', 'Kovárno? Pojďte dál. Kolik vás mám čekat?'],
        ['varga', 'Lodí je {lodi}.'],
        ['halm', 'Prostřel jsem pro {zaklad}.'],
        ['vypravec', 'Nikdo ty talíře nesklidil. Posádky se rozesadily mezi ně a jedly.'],
        ['halm', 'Kdo u stolu chybí, toho mi řekněte jménem. Já nikam nespěchám.'],
        ['varga', 'Vytáhla jsem sešit.'],
      ),
      epilog: [
        e('varga', 'Lin Varga četla jména do půlnoci. Halm u každého řekl, co ten člověk rád jedl. Věděl to u všech.'),
        e('haas', 'Bruno Haas nechal v Baště rozsvíceno i na prázdných palubách. Spotřebu si odečítá z platu.', je('tu_haas')),
        e('haas', 'Bašta zůstala na Lokálce. Bruno Haas s sebou vozí její klíče a u každých dveří je zkouší.', neni('tu_haas')),
        e('roth', 'Kilián Roth napsal devět dopisů rodinám. Hezké nebyly. Přesné ano. Odepsaly mu všechny.', je('tu_roth')),
        e('roth', 'Kilián Roth napsal dopisy za všechny Krtky sám. Ráno je položil Varze na stůl a zeptal se, jestli to tak stačí.', neni('tu_roth')),
        e('reyes', 'Inés Reyes si pustila záznam všech Halmových večeří. Ty, na které nesměla odpovědět, slyšela třikrát.'),
      ],
    },
    {
      id: 'sest', nazev: 'Každý den v šest', plati: () => true,
      text: scena(
        ['vypravec', 'Halm vysílal ještě tři týdny. Každý den v šest řekl, co bylo k večeři, a minutu počkal.'],
        ['halm', 'Kovárno, dneska byl guláš. Kuchař se polepšil. Nechávám vám ho na plotně.'],
        ['vypravec', 'Čtvrtý týden přišla odpověď. Prstenec posílal seznam zajatých a mrtvých, úplný a psaný rukou.'],
        ['vypravec', 'Dole pod ním stálo: Omlouváme se za zpoždění. Ověřovali jsme křestní jména.'],
        ['halm', 'Čtěte mi to. Pomalu.'],
      ),
      epilog: [
        e('halm', 'Justus Halm vysílá dál. Už neříká, co bylo k večeři. Říká, kdo by dneska měl narozeniny.'),
        e('varga', 'Sešit Lin Vargy přišel domů poštou. Poslední stránka je nadepsaná „My“ a je prázdná.'),
      ],
    },
  ],
}

/* ---- 2: konvoj s lidmi ---- */
const konvoj: Vyprava = {
  id: 'konvoj', nazev: 'Kotle, příslušenství',
  popisek: 'Tři tisíce topenářů a rozkaz, který se o nich zapomněl zmínit.',
  duvod: 'Maják kolonie Dno zhasne za devět dní. Kdo tam bude, ten tam zůstane.',
  cil: 'Maják Saturn', pronasleduje: 'ragna',
  flotila: [
    { id: 'kovarna', jmeno: 'Kovárna', trida: 'krizniky', lodi: 22, velitel: 'varga', zkusenost: 1 },
    { id: 'jestrabi', jmeno: 'Jestřábi', trida: 'stihaci', lodi: 60, velitel: 'sip', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Ježci', trida: 'fregaty', lodi: 28, velitel: 'reyes', zkusenost: 1 },
    { id: 'perina', jmeno: 'Peřina', trida: 'transporty', lodi: 8 },
    { id: 'almara', jmeno: 'Almara', trida: 'transporty', lodi: 6 },
    { id: 'kolebka', jmeno: 'Kolébka', trida: 'transporty', lodi: 6 },
  ],
  palivo: 70, naboje: 70, ocel: 25, moralka: 62, priznaky: {},
  uvod: scena(
    ['vypravec', 'Srpen 2341, kolonie Dno. Konečná Lokálky. Dál už nikdo žádný Maják nepostavil.'],
    ['zach', 'Je nás tři tisíce sto osm. Skoro všichni topíme, nebo s někým takovým bydlíme.'],
    ['varga', 'Rozkaz Rady zní: odvézt zařízení. O lidech v něm není nic.'],
    ['sip', 'Tak je zapiš jako zařízení.'],
    ['varga', 'Už se stalo. Jsou v položce „kotle, příslušenství“.'],
    ['reyes', 'Ragna Holt letí pro ně taky. Tvrdí, že patří k Saturnu. Topenářů prý není nikdy dost.'],
    ['zach', 'Půlka nás je od vás a půlka od nich. Doma u stolu to nikdo neřešil.'],
  ),
  mezihry: [
    scena(
      ['zach', 'Lidé na transportech se ptají, jestli by mohli topit. Já vím, že se topí. Oni chtějí sami.'],
      ['varga', 'Proč?'],
      ['zach', 'Nevědí, co s rukama.'],
      ['sip', 'Dal jsem jim ohřívač v hangáru. Je tam čtyřicet stupňů a fronta na lopatu.'],
      ['reyes', 'Ragna jim volá přímo na paluby. Slibuje práci a byt. Zní to poctivě a to je na tom to blbé.'],
    ),
    scena(
      ['varga', 'Rada poslala dotaz, proč příslušenství ke kotlům snědlo dvanáct tisíc porcí.'],
      ['zach', 'Co se na tohle odpovídá?'],
      ['varga', 'Že je to starší typ.'],
      ['zach', 'Děti si na chodbě hrají na honěnou s Ragnou. Všechny chtějí být ona. My prý jen utíkáme.'],
      ['reyes', 'Poslední Maják. Za ním je Saturn a za Saturnem formulář.'],
    ),
  ],
  konce: [
    {
      id: 'adresy', nazev: 'Dvě adresy', plati: (x) => x.doslo && Number(x.priznaky.zustali ?? 0) > 0,
      text: scena(
        ['daniel', 'Tady Maják Saturn. Vítejte! Kolik vás je?'],
        ['varga', 'Lidí vezu {lide}. Další zůstali cestou. Dobrovolně, mám to od nich podepsané.'],
        ['zach', 'Zatím volají každý den. Hlásí, kolik mají stupňů.'],
        ['reyes', 'Dneska dvacet.'],
        ['vypravec', 'Poslední zpráva přišla v únoru: dvaadvacet a do skleníku nám kape. Pak jejich Maják zhasl.'],
        ['vypravec', 'Ondřej Zach si to číslo napsal křídou na kotel. Podle něj topí.'],
      ),
      epilog: [
        e('zach', 'Ondřej Zach nechává v evidenci konvoje dvě kolonky. Do té druhé píše každý rok stejné číslo a k němu otazník.'),
        e('varga', 'Lin Varga si k podepsaným papírům přidala mapu, kde ta kupole je. Průchod k ní nikde na mapě není.'),
        e('sip', 'Adam Šíp jim tam nechal dlužní úpis na dvacku. Prý aby měli důvod ho hledat.', je('tu_sip')),
        e('reyes', 'Inés Reyes má jejich vlnu pořád naladěnou. Šumí.'),
      ],
    },
    {
      id: 'zasilka', nazev: 'Zásilka v pořádku', plati: (x) => x.doslo && x.podilLidi >= 0.8,
      text: scena(
        ['daniel', 'Tady Maják Saturn. Co vezete?'],
        ['varga', 'Kotle. A příslušenství, kusů {lide}.'],
        ['daniel', 'To příslušenství na mě mává.'],
        ['varga', 'To má v popisu.'],
        ['vypravec', 'Rada zásilku převzala, dvakrát přepočítala a nenašla v ní ani jeden kotel.'],
        ['varga', 'Ztratily se cestou. Velice mě to mrzí. Tady to mám podepsané.'],
        ['zach', 'Děkujeme. A kde to tu máte s topením? Já jen, že je tu zima.'],
      ),
      epilog: [
        e('zach', 'Ubytovali je na nákladní rampě, dočasně. V září tam na lodě čekalo šest tisíc lidí a Ondřej Zach jim topil.'),
        e('varga', 'Lin Varga dostala důtku za chybně vedenou kolonku. Dala si ji zarámovat.'),
        e('sip', 'Adam Šíp dluží dvacku šesti topenářům. Jeden z nich ho kvůli ní naučil topit.', je('tu_sip')),
        e('sip', 'Jestřábi zůstali viset někde na Lokálce. Adam Šíp poslal rodinám všechno, co dlužil. Přidal i to, co nedlužil.', neni('tu_sip')),
        e('reyes', 'Inés Reyes dostala deku a na ní vyšité vlny všech lodí konvoje. Jedna je špatně. Neřekla to.'),
      ],
    },
    {
      id: 'neuplna', nazev: 'Neúplná zásilka', plati: (x) => x.doslo,
      text: scena(
        ['daniel', 'Tady Maják Saturn. Čekal jsem vás víc.'],
        ['zach', 'Já taky.'],
        ['varga', 'Lidí je {lide}. Vyletělo jich tři tisíce sto osm.'],
        ['reyes', 'Volala Ragna Holt. Vylovila část člunů a posílá jména. Četla je sama. Nic k tomu neřekla.'],
        ['vypravec', 'Ondřej Zach obešel ubikace, které jim Rada přidělila. V těch prázdných zatopil taky.'],
      ),
      epilog: [
        e('zach', 'Ondřej Zach topí na nákladní rampě. Po směně sedává u kotle a nahlas čte Ragnin seznam. Zatím je u písmene H.'),
        e('varga', 'Lin Varga opravila položku „příslušenství“ na jména. Rada to vrátila, že se jí to nevejde do kolonky.'),
        e('sip', 'Adam Šíp měl na Almaře schovanou krabici s cizími dvackami. Nikomu neřekl, kolik jich bylo.'),
        e('reyes', 'Inés Reyes ten seznam přepsala na čisto. Vedle každého jména je místo, kdyby se ještě někdo ozval.'),
      ],
    },
    {
      id: 'byt', nazev: 'Práce a byt', plati: () => true,
      text: scena(
        ['vypravec', 'Co z konvoje zbylo, k Saturnu doletělo. Jen přistálo u těch druhých.'],
        ['ragna', 'Slíbila jsem jim práci a byt. Mají obojí. Nikdo z nich nemrzne, přijeďte se podívat.'],
        ['zach', 'Dodržela to. Já jen nevím, jestli jí mám poděkovat.'],
        ['halm', 'Kovárno, ozvěte se. Na kotle vám kašlu.'],
        ['vypravec', 'Kovárna se neozvala. Zach si jména jejích lodí vyryl do kotle. Zevnitř, kam nikdo nekouká.'],
      ),
      epilog: [
        e('zach', 'Ondřej Zach má na třetím prstenci byt a dva pokoje navíc. Drží je volné. Pro koho, na to se ho nikdo neptá.'),
        e('ragna', 'Ragna Holt si k topenářům chodí ohřát ruce. Vždycky zaklepe. Oni jí vždycky otevřou.'),
        e('halm', 'Justus Halm napsal Radě, že zařízení se ztratilo i s doprovodem. Slovo „zařízení“ potom třikrát přeškrtl.'),
      ],
    },
  ],
}

/* ---- 3: ukradená loď ---- */
const kamna: Vyprava = {
  id: 'kamna', nazev: 'Kamna',
  popisek: 'Jedna ukradená loď, tři zájemci a štítek, který neměl nikdo číst.',
  duvod: 'Rozkaz zněl potopit ji. Místo toho ji vezeme k Marsu.',
  cil: 'Maják Mars', pronasleduje: 'rada',
  flotila: [
    { id: 'kovarna', jmeno: 'Kovárna', trida: 'krizniky', lodi: 24, velitel: 'varga', zkusenost: 2 },
    { id: 'krtci', jmeno: 'Krtci', trida: 'torpedovci', lodi: 18, velitel: 'roth', zkusenost: 1 },
    { id: 'bezdokladu', jmeno: 'Bez dokladů', trida: 'fregaty', lodi: 18, velitel: 'rook', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Ježci', trida: 'fregaty', lodi: 24, velitel: 'reyes', zkusenost: 1 },
    { id: 'kamna', jmeno: 'Kamna', trida: 'transporty', lodi: 1, velitel: 'haas' },
  ],
  palivo: 60, naboje: 75, ocel: 35, moralka: 60, priznaky: {},
  uvod: scena(
    ['vypravec', 'Říjen 2341, Lokálka. V zapomenutém doku stojí loď s plným nákladem a prázdným deníkem.'],
    ['rook', 'Třicet osm let, jeden majitel, nejeté! Já ji neukradl. Já ji našel. Ukradli jste ji vy.'],
    ['haas', 'Je to teplárna. Dva reaktory, tři sta kilometrů trubek a nikdo v ní nikdy nezatopil.'],
    ['varga', 'Jmenuje se Dobrá vůle. Měla odletět k Saturnu v říjnu 2303. Týden nato přišlo Zimní usnesení.'],
    ['haas', 'Já jí říkám Kamna. Na Dobrou vůli neslyší.'],
    ['reyes', 'Komisařka Moll ji chce zpátky pro Radu. Prstenec ji chce pro Prstenec.'],
    ['rook', 'A já mám kupce.'],
    ['roth', 'Rozkaz byl potopit ji. Ptám se, kdo z nás ho má u sebe.'],
    ['varga', 'Já. Založila jsem ho. Nevím kam.'],
  ),
  mezihry: [
    scena(
      ['haas', 'Zatopil jsem. Trošku. Na zkoušku.'],
      ['varga', 'Kolik je trošku?', je('tu_haas')],
      ['haas', 'Sundejte si kabát.'],
      ['reyes', 'Posádky si na Kamnech suší ponožky. Fronta je přes tři lodě.', je('tu_kamna')],
      ['moll', 'Upozorňuji, že neoprávněné vytápění majetkem Rady je přestupek.', je('tu_kamna')],
      ['varga', 'Kamna jsou pryč. Rozkaz je splněný a nikdo se k tomu nehlásí.', neni('tu_kamna')],
      ['moll', 'Beru na vědomí. Rada vám děkuje.', neni('tu_kamna')],
      ['reyes', 'Vypnula jsem ji uprostřed věty. Můžu za to dostat dopis.', neni('tu_kamna')],
    ),
    scena(
      ['rook', 'Kupec přidal. Nechce topit, chce ji rozebrat na reaktory. Říkám vám to, protože jste se neptali.', je('tu_kamna')],
      ['varga', 'Kolik lidí by vytopila?', je('tu_kamna')],
      ['haas', 'Dvacet tisíc. Počítal jsem to třikrát, aby to vyšlo míň.'],
      ['varga', 'V té zimě jich umřelo dvacet tři. Tisíce. Ta dvě čísla mám teď v sešitě vedle sebe.', je('tu_kamna')],
      ['varga', 'Loď už nemáme a Moll nás honí dál. Odvolat hon chce tři podpisy.', neni('tu_kamna')],
      ['reyes', 'Dva už má. Třetí úředník je na dovolené.', neni('tu_kamna')],
      ['roth', 'Kde?', neni('tu_kamna')],
      ['varga', 'V lázních. Vrátí se v listopadu.', kdyz(['tu_roth'], ['tu_kamna'])],
      ['reyes', 'Prstenec se ptá na všech vlnách, jestli z ní něco zbylo. Neví, komu mají věřit.', neni('tu_kamna')],
    ),
  ],
  konce: [
    {
      id: 'doruceno', nazev: 'Doručeno', plati: (x) => x.doslo && !!x.priznaky.kamnaPredana,
      text: scena(
        ['vypravec', 'K Marsu doletěla flotila bez nákladu. Komisařka Moll čekala na rampě s předávacím protokolem.'],
        ['moll', 'Kde je Dobrá vůle?'],
        ['varga', 'Doručená. Tady je podpis příjemce.'],
        ['moll', 'To je podpis nepřítele.'],
        ['varga', 'Adresáta. Štítek jste lepili vy.'],
        ['vypravec', 'Loď přivázali ke třetímu prstenci a zatopili. Kabáty si lidé nechali ještě hodinu na sobě, než tomu uvěřili.'],
      ),
      epilog: [
        e('haas', 'Bruno Haas se vrátil za týden pašeráckou linkou. Na Saturnu prý každé trubce řekl, kam vede.'),
        e('varga', 'Rozkaz potopit Dobrou vůli se našel. Lin Varga ho měla v krabici „vyřízeno“.'),
        e('ragna', 'Ragna Holt poslala zpátky potvrzený dodací list. Do poznámky napsala: 38 let. Obal nepoškozen.'),
        e('rook', 'Jasper Rook účtuje kupci skladné za loď, kterou nikdy neměl. Kupec platí. Bojí se zeptat.'),
        e('roth', 'Kilián Roth se poprvé po dvou letech vyspal. Řekl to u snídaně, nahlas a trochu vyčítavě.', je('tu_roth')),
      ],
    },
    {
      id: 'skladem', nazev: 'Skladem', plati: (x) => x.doslo && !!x.priznaky.tu_kamna,
      text: scena(
        ['moll', 'Dobrá vůle je majetek Rady. Přebírám ji.'],
        ['varga', 'Jistě. Jen podepište, že ji přebíráte v provozu a s posádkou.'],
        ['moll', 'S jakou posádkou?'],
        ['haas', 'Se mnou. Já z ní nejdu.'],
        ['vypravec', 'Protokol se psal osm dní. Kamna mezitím vytopila půlku loděnic a dělníci si na to zvykli.'],
        ['ragna', 'Já si to zapsala. Adresát Saturn, doručí Kovárna. Budu upomínat.', je('kamnaSlib')],
        ['vypravec', 'O měsíc později obsadila loděnice Ragna Holt. Kamna našla pod plachtou. Štítek na nich pořád držel.'],
      ),
      epilog: [
        e('haas', 'Bruno Haas v Kamnech nechal lístek s návodem. Začíná větou: Nejdřív ji pozdravte.'),
        e('varga', 'Lin Varga dostala za nesplněný rozkaz domácí vězení. Odseděla si ho v kotelně. Bylo tam nejtepleji.'),
        e('rook', 'Jasper Rook vrátil kupci zálohu. Celou. Pak si šel lehnout, že mu není dobře.', neni('kamnaDrazba')),
        e('rook', 'Jasper Rook kupci napsal, že záloha propadla. Kupec se odvolal. Jednání je v plném proudu a vede ho Rook. Za obě strany.', je('kamnaDrazba')),
        e('ragna', 'Ragna Holt v těch loděnicích poprvé od zimy spala bez kabátu. Ráno si ho zase vzala, aby nebyly řeči.'),
      ],
    },
    {
      id: 'splneno', nazev: 'Splněný rozkaz', plati: (x) => x.doslo,
      text: scena(
        ['moll', 'Kde je Dobrá vůle?'],
        ['varga', 'Rozkaz zněl potopit ji. Hlásím splněno.'],
        ['moll', 'Výborně.'],
        ['vypravec', 'Tohle slovo v místnosti nikdo nezopakoval.'],
        ['varga', 'Z trosek máme ten štítek a dvacet metrů trubky. Štítek chce Rada. Trubku ne.'],
        ['vypravec', 'Visí v jídelně na Kovárně, zapojená do rozvodu. Kdo jde kolem, sáhne si.'],
      ),
      epilog: [
        e('haas', 'Bruno Haas vyskočil z Kamen poslední a s popálenýma rukama. Dodnes tvrdí, že ho vyhodila sama.'),
        e('varga', 'Lin Varga napsala do sešitu dvacet tisíc. Jména k tomu nemá. Jsou to lidé, kterým dál bude jenom zima.'),
        e('rook', 'Jasper Rook poslal kupci fakturu za zmařený obchod a peníze dal na dětské boty. Doklad o tom popírá.'),
        e('ragna', 'Ragna Holt poslala upomínku na jednu loď. Do kolonky splatnost napsala: hned. Pak ji přeškrtla.'),
      ],
    },
    {
      id: 'dok', nazev: 'Zpátky v doku', plati: () => true,
      text: scena(
        ['vypravec', 'Co z Dobré vůle zbylo, odtáhli zpátky do doku a dveře zapečetili. Vedle ní teď stojí pár dalších lodí.', neni('kamnaPredana')],
        ['moll', 'Náklad sepsaný. Deník prázdný. Vraťte ji přesně tam, kde byla.', neni('kamnaPredana')],
        ['vypravec', 'Hlídač doku přísahá, že to v ní tiká. Jako kotel, který nechce vychladnout.', neni('kamnaPredana')],
        ['reyes', 'Tady Dobrá vůle, Inés Reyes. Je nás tu sto dvacet a máme jednadvacet stupňů. Kdyby někdo letěl kolem.', neni('kamnaPredana')],
        ['vypravec', 'Flotila k Marsu nedoletěla. Kamna k Saturnu ano.', je('kamnaPredana')],
        ['moll', 'Případ uzavřen. Nemám komu poslat předvolání.', je('kamnaPredana')],
        ['ragna', 'Na dodacím listu je podpis jejich náčelnice štábu. Visí u kotle a nikdo ho nesundá.', je('kamnaPredana')],
        ['vypravec', 'Na třetím prstenci se od té doby přikládá v šest. Kdo má zrovna službu, chvíli u toho postojí.', je('kamnaPredana')],
      ),
      epilog: [
        e('moll', 'Komisařka Moll to volání slyšela první. Tři dny o něm nikomu neřekla. Čtvrtý den poslala jídlo a žádný dopis.', neni('kamnaPredana')),
        e('rook', 'Jasper Rook nabízí exkurzi do zapečetěného doku. Zatím neodjela. Shání k ní klíče a sto dvacet volných míst zpátky.', neni('kamnaPredana')),
        e('varga', 'V deníku Dobré vůle přibyl po třiceti osmi letech první zápis. Rukopis je rovný a psaný tužkou.', neni('kamnaPredana')),
        e('haas', 'Bruno Haas odletěl s Kamny jen na záruční dobu. Topí tam dál. Pokaždé, když u doku něco přistane, jde se podívat.', je('kamnaPredana')),
        e('ragna', 'Ragna Holt založila nový spis. Do kolonky dlužník napsala: my. Do kolonky věřitel: Kovárna.', je('kamnaPredana')),
      ],
    },
  ],
}

export const VYPRAVY: Vyprava[] = [zadnivoj, konvoj, kamna]
export const vyprava = (id: IdVypravy): Vyprava => VYPRAVY.find((v) => v.id === id)!

/** Co dopadlo jak po cestě. V epilogu zazní nejvýš tři, shora. Jen když se flotila vrátila. */
const EPILOG_CESTY: Epilog = [
  e('vranova', 'Dobromila Vránová dostala opis deníku z Jiskry. Pod poslední volání připsala: slyším tě.', je('matkaVi')),
  e('reyes', 'Dobromila Vránová píše Inés každý měsíc. Děkuje, že to bylo rychlé. Inés ty dopisy nosí s sebou.', je('matkaKlid')),
  e('vranova', 'Dobromila Vránová se v přístavu ptá každé lodi. Má prý příslib, že se na syna někdo zeptá.', je('matkaCeka')),
  e('reyes', 'Čtrnáct lidí z Jiskry leží doma. Inés Reyes od té doby nesmí žádné volání uzavřít sama. Vymyslela si to pravidlo ona.', je('jiskraDoma')),
  e('horejsi', 'Holka z Peřiny má v rodném listě místo narození Cestou. Úřad to dvakrát vrátil a potřetí to vzdal.', je('narozena')),
  e('horejsi', 'Kluk z Peřiny nesnáší rovné chodby. Nela Hořejší tvrdí, že za to může kormidelník.', je('narozen')),
  e('pumr', 'Oldřich Pumr dohrál s automatem partii. Prohrál o dvě a hned si vyžádal odvetu.', je('pumrVi')),
  e('pumr', 'Oldřich Pumr je zase na tahu. Od středy.', je('pumrHraje')),
  e('pumr', 'Desátník Srna porazil Oldřicha Pumra jedenáctkrát v řadě. Podvanácté se mu to nepovedlo. Oba dělají, že o tom nevědí.', je('srna')),
  e('vitek', 'Vítek má služební průkaz číslo jedna a každý večer píše mámě. Cenzor mu opravuje jen pravopis.', je('vitekTu')),
  e('ulehla', 'Doktorka Říhová čeká na loď, kterou jsme jí slíbili. V kronice o tom přibyl druhý zápis, stejný jako ten první.', je('lekarka')),
  e('vorel', 'Sigrid Vorel dostala za poruchu věží tři týdny vězení. Technik, který je prohlížel, žádnou závadu nenašel a napsal opak.', je('vorelPorucha')),
  e('vorel', 'Sigrid Vorel letí pořád stejným směrem jako my. Ve výkazech to má jako náhodu.', je('vorelSNami')),
  e('arne', 'Arne Lipský topí na Kovárně dočasně. Když se ho někdo zeptá, na jak dlouho, začne se smát první.', je('topiciTu')),
  e('zelinkova', 'Radka Zelinková zapsala do výkazu úrody první číslo po třech letech. Čočka. Nikdo jí neřekl, co ji čeká.', je('cockaZaseta')),
  e('cisterna', 'Cisterna 9 stojí u přístavní lampy, třetí zleva, a čeká na další konvoj. Zpoždění zatím žádné.', kdyz(['tankerJede', 'tu_cisterna'], ['cisternaPryc'])),
  e('cisterna', 'Na adrese, kam odjela Cisterna 9, dodnes něco svítí. Kdo letí kolem, tomu to popřeje šťastnou cestu.', je('cisternaPryc')),
  e('kvapilova', 'Kovárna je pořád na futrech u Kvapilů. S dlouhým á.', kdyz(['sekyra'], ['futraVyrizena'])),
  e('burianova', 'Sto čtyřicet lidí z ledových dolů dostalo ubytování. Rada od nich chtěla nájem. Dostala ho v sušenkách.', je('nalodeni')),
  e('varga', 'Kos a Vaňková slouží na jedné lodi. Hádají se po služební vlně, ze zvyku. Inés to hlásit nebude.', je('svatba')),
  e('varga', 'Pes má hodnost pozorovatele a nárok na dovolenou. Zatím ji nevyčerpal.', je('pes')),
]

export function soucet(s: StavCesty, doslo: boolean): Soucet {
  const v = vyprava(s.vyprava), pred = v.flotila, lodi = (f: { lodi: number }[]) => f.reduce((a, x) => a + x.lodi, 0)
  const boj = (f: { trida: string; lodi: number }[]) => f.filter((x) => x.trida !== 'transporty')
  const puvodni = pred.filter((x) => x.trida === 'transporty'), zbylo = s.flotila.filter((x) => puvodni.some((y) => y.id === x.id))
  const podilLidi = puvodni.length ? lodi(zbylo) / lodi(puvodni) : 1
  return {
    doslo, podilLidi, podil: hodnota(boj(s.flotila) as never) / Math.max(1, hodnota(boj(pred) as never)),
    lide: Math.max(0, Math.round((LIDI_V_KONVOJI + Number(s.priznaky.lide ?? 0)) * podilLidi)), lodi: lodi(s.flotila), zaklad: lodi(pred), priznaky: priznakyCesty(s),
  }
}
const tisice = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')
/** Zakončení podle toho, kdo a co došlo. Texty jsou hotové k zobrazení. */
export function konecVypravy(s: StavCesty, doslo: boolean): { id: string; nazev: string; text: Replika[]; epilog: { kdo: IdPostavy; text: string }[] } {
  const x = soucet(s, doslo), k = vyprava(s.vyprava).konce.find((y) => y.plati(x))!
  const dopln = (t: string) => t.replace(/\{(lodi|zaklad|lide)\}/g, (_, c: 'lodi' | 'zaklad' | 'lide') => tisice(x[c]))
  const cesta = doslo ? EPILOG_CESTY.filter((y) => splneno(x.priznaky, y.kdyz)).slice(0, 3) : []
  return {
    id: k.id, nazev: k.nazev, text: repliky(s, k.text).map((r) => ({ kdo: r.kdo, text: dopln(r.text) })),
    epilog: [...k.epilog.filter((y) => splneno(x.priznaky, y.kdyz)), ...cesta].map((y) => ({ kdo: y.kdo, text: dopln(y.text) })),
  }
}

/* ---- Generovaný svět ---- */
/** Co to je a čím je to nebezpečné; a jak tam létat. */
export const POPISY_SYSTEMU: Record<TypSystemu, { popis: string; rada: string }> = {
  dvojhvezda: { popis: 'Dvě slunce a mezi nimi stín, do kterého se vejde flotila. I ta druhá.', rada: 'Dostaňte slunce mezi sebe a lovce. Zatočte, až vás neuvidí.' },
  prazdny: { popis: 'Hvězda tu dohořela a nikdo po ní neuklidil: žádný úkryt, vidí na vás z druhého konce.', rada: 'Nechte si náskok a zatočte naposled co nejpozději. Víc tu není o co se opřít.' },
  pas: { popis: 'Bývala to planeta, teď je to kamení, důl a pár min. Kameny jsou na mapě, miny ne.', rada: 'Držte se uvnitř pásu, vidět jste na půlku dálky. Miny leží u krajů.' },
  obr: { popis: 'Obr s pěti měsíci a palivem na třech z nich. Tankovat sem létá každý, i ti za vámi.', rada: 'Od měsíce k měsíci, v zákrytu. Každá hodina u hadice chybí na konci.' },
  kolonie: { popis: 'Lidé odešli a sklady nechali plné. Kdo vás hledá, podívá se nejdřív sem.', rada: 'Berte rychle a dívejte se za stanici. Na zásoby se čeká snadno.' },
  uzel: { popis: 'Celnice Rady, zavřené Majáky a fronta, ve které nikdo nestojí. Bez papírů se tu střílí.', rada: 'Úřad reaguje o hodinu později. Vylákejte hlídku k jednomu Majáku a otevřete druhý.' },
  mlhovina: { popis: 'Prach na tři dny letu. Neuvidí vás nikdo, dokud do vás nevrazí.', rada: 'Vypněte motory a naslouchejte. Kdo tu spěchá, ten svítí.' },
}
/** Zastávky Lokálky. Pojmenovali je první osadníci, většinou dřív, než se tam rozhlédli. */
export const JMENA_SYSTEMU = [
  'Lhota Osmá', 'Novina', 'Slibná', 'Úhor', 'Záhumení', 'Kratochvíle', 'Samota', 'Zkouška', 'Dobrá Voda', 'Poslední Groš', 'Rozcestí', 'Vidina',
  'Pozdní Sběr', 'Bezejmenná', 'Závětří', 'Výminek', 'Mezizastávka', 'Nedohledná', 'Vrchní Konec', 'Ztracená Rukavice', 'Svízel', 'Hluboká', 'Jalovec', 'Babí Léto',
  'Suché Kruhy', 'Veselka', 'Zbytek', 'Stará Cesta', 'Přípojka', 'Prosba', 'Chudobka', 'Na Znamení', 'Pátý Pokus', 'Odklad', 'Mokřina', 'Beze Spěchu',
]
export const JMENA_HVEZD = ['Kolébka', 'Popelka', 'Svíčka', 'Lampář', 'Uhlík', 'Zápraží', 'Hrnčíř', 'Vánice', 'Jeřabina', 'Kostelík', 'Žárovka', 'Pařez', 'Studna', 'Krajka', 'Petrolej', 'Strniště', 'Sirka', 'Louč', 'Doutnák', 'Podvečer', 'Švestka', 'Kamnář', 'Pohasnutá', 'Ponocný']
export const JMENA_TELES = ['Knoflík', 'Pecka', 'Mlýnek', 'Drobek', 'Klubko', 'Náprstek', 'Špunt', 'Kudla', 'Sukno', 'Hrách', 'Kachle', 'Podkova', 'Lžička', 'Oříšek', 'Cihla', 'Rampouch', 'Mince', 'Kolíček', 'Bochník', 'Trdlo', 'Čepec', 'Ponožka', 'Zástěra', 'Kvočna', 'Struhadlo', 'Pantofel', 'Zvonec', 'Kotlík', 'Rukavice', 'Vařečka']
export const JMENA_STANIC = ['U Semaforu', 'Dolní Úhor', 'Horní Úhor', 'Mazárna', 'Překladiště', 'Váha', 'Druhá Směna', 'Noční Příjem', 'Šatna', 'Kantýna Sedm', 'Ztráty a Nálezy', 'Podchod', 'Vrátnice', 'Sušárna', 'Bez Obsluhy', 'Polední Klid']
export const JMENA_MAJAKU = ['Horní Maják', 'Dolní Maják', 'Starý Maják', 'Levý Maják', 'Pravý Maják', 'Hluchý Maják', 'Líný Maják', 'Zadní Maják', 'Maják Na Kopci', 'Kvapilův Maják', 'Tichý Maják', 'Přední Maják']
export const JMENA_LODI = {
  nase: ['Trpělivost', 'Horlivost', 'Straka', 'Vytrvalá', 'Kvasnice', 'Zástrčka', 'Neděle', 'Vrabec', 'Sekyrka', 'Dobrý Den', 'Tetřev', 'Kladívko', 'Prudká', 'Přezůvka', 'Datel', 'Lopuch', 'Teta Marie', 'Lízátko', 'Hrdlička', 'Obrok', 'Náhradní', 'Sýček', 'Vlaštovka', 'Druhá Míza'],
  prstenec: ['Nedoplatek', 'Splatnost', 'Ručitel', 'Protest', 'Zápůjčka', 'Přirážka', 'Dlužní Úpis', 'Obsílka', 'Nájemné', 'Záloha', 'Odklad', 'Kauce', 'Účtenka', 'Pohledávka', 'Kvitance', 'Lichva', 'Sleva', 'Třetí Upomínka', 'Zaokrouhleno', 'Půlroční'],
  rada: ['Podatelna', 'Razítko', 'Příloha B', 'Doložka', 'Souhlas', 'Výjimka', 'Protokol', 'Kopie', 'V Zastoupení', 'Lhůta', 'Oběžník', 'Vyrozumění', 'Rubrika', 'Podací Lístek', 'Úřední Hodiny', 'Bez Závad'],
}
/** Velitelé cizích uskupení: jméno a jedna věta do karty kontaktu. */
export const VELITELE: Record<'prstenec' | 'rada', { jmeno: string; povaha: string }[]> = {
  prstenec: [
    { jmeno: 'Ebba Hronová', povaha: 'Nikdy nestřílí první. Druhá střílí přesně.' }, { jmeno: 'Torben Klíma', povaha: 'Šetří palivem tak, že ho jednou předjel vlastní remorkér.' },
    { jmeno: 'Dagny Pešková', povaha: 'V zimě vařila z tapet. Od té doby jí chutná všechno.' }, { jmeno: 'Ivar Sedlák', povaha: 'Hlídá Maják a píše u toho dceři domácí úkoly.' },
    { jmeno: 'Gudrun Malá', povaha: 'Dva metry vysoká a jméno nepovažuje za vtip.' }, { jmeno: 'Leif Dostál', povaha: 'Honí každého, kdo utíká. Kdo stojí, toho přehlédne.' },
    { jmeno: 'Solvej Kubátová', povaha: 'Čeká potmě tak dlouho, až ostatní rozsvítí sami.' }, { jmeno: 'Knut Beran', povaha: 'Letí rovně. Když to nejde, letí rovně rychleji.' },
    { jmeno: 'Marit Zemanová', povaha: 'Rukojmí vrací najedené a zálohu nechce.' }, { jmeno: 'Olaf Vrba', povaha: 'Návnady staví sám a dává jim jména.' },
  ],
  rada: [
    { jmeno: 'Otakar Lněnička', povaha: 'Pálí až po druhém písemném varování.' }, { jmeno: 'Blanka Svrčková', povaha: 'Zná každý předpis i jeho číslo stránky.' },
    { jmeno: 'Prokop Zíka', povaha: 'Do penze mu zbývá šest dní a chce je dožít.' }, { jmeno: 'Hana Koutská', povaha: 'Každý rozkaz si nechá zopakovat. Aby byl svědek.' },
    { jmeno: 'Emil Drobný', povaha: 'Zavírá Majáky na dvě otočení a zkouší kliku.' }, { jmeno: 'Zdislava Nohová', povaha: 'Ptá se, kam letíte, a odpověď opravdu čeká.' },
  ],
}

/* ---- Hlášení štábu na mapě ---- */
export type DruhHlaseni =
  | 'novyKontakt' | 'ztracenyKontakt' | 'staraZprava' | 'dochaziPalivo' | 'dochazejiNaboje' | 'zavrenyMajak' | 'volnyMajak' | 'klamVysel' | 'klamNevysel' | 'videliNas'
  | 'stretBlizko' | 'prulet' | 'prepadeni' | 'doplneno' | 'miny' | 'zakryt' | 'tise' | 'lhuta' | 'hlavniSily' | 'rozdeleni' | 'spojeni'
type Veta = [kdo: string, text: string]
export const HLASENI: Record<DruhHlaseni, Veta[]> = {
  novyKontakt: [
    ['reyes', 'Nový kontakt. Ještě jim nerozumím, mluví všichni najednou.'], ['varga', 'Někdo tu je. V hlášení nebyl, tak ho dopisuju.'],
    ['sip', 'Vidím světýlka! A mám dojem, že ona vidí mě.'], ['roth', 'Kontakt. Je větší, než bych si přál.'], ['haas', 'Cizí motory. Ty nikdo nemazal od jara.'],
  ],
  ztracenyKontakt: [
    ['reyes', 'Zmizeli. Buď zhasli, nebo jsou za něčím.'], ['varga', 'Ztratili jsme je. Kreslím na mapu kolečko a to kolečko roste.'],
    ['sip', 'Byli tam! Před chvílí tam přece byli.'], ['roth', 'Nevidíme je. Počítejte s tím, že oni nás ano.'], ['reyes', 'Na jejich vlně je ticho. Naposled se tam někdo ptal na oběd.'],
  ],
  staraZprava: [
    ['reyes', 'Tohle je staré světlo. Takhle to tam vypadalo, než k nám doletělo.'], ['varga', 'Zpráva je stará. Vyvěsila jsem ji i tak, ať máme na co koukat.'],
    ['roth', 'Tam, kde je vidím, už dávno nejsou. Mířil bych vedle.'], ['sip', 'Takže se dívám do minulosti? Uvidím tam svoje klíče?'], ['varga', 'Razítko čerstvé, obsah starý. Znám to z Rady.'],
  ],
  dochaziPalivo: [
    ['varga', 'Palivo dochází. Počítala jsem to třikrát a pokaždé vyšlo míň.'], ['haas', 'Nádrže už zvoní. Plná nádrž nezvoní.'],
    ['reyes', 'Strojovny přestaly hlásit palivo v číslech. Teď hlásí „ještě“.'], ['sip', 'Nepůjčil by mi někdo trochu paliva? Vrátím. Jako vždycky.'], ['roth', 'Jedno zrychlení. Pak už poletíme tam, kam zrovna míříme.'],
  ],
  dochazejiNaboje: [
    ['roth', 'Mám víc trubic než torpéd. Má to být naopak.'], ['varga', 'Náboje vydávám na podpis. Ten poslední nechce podepsat nikdo.'],
    ['reyes', 'Dělostřelci se ptají, jestli mají mířit líp, nebo střílet míň. Obojí.'], ['haas', 'Ve skladu munice už je ozvěna.'], ['varga', 'Zbývá tak málo ran, že si je pamatuju.'],
  ],
  zavrenyMajak: [
    ['varga', 'Zavřeli nám Maják. Slušně, i s cedulkou.'], ['reyes', 'Maják zhasl. Obsluha hlásí poruchu a hrozně se omlouvá.'],
    ['roth', 'Zavřeno. A stojí před tím někdo, kdo má čas.'], ['sip', 'Zavřít nám ho před nosem! Takhle to dělají na poště.'], ['varga', 'Průchod nesvítí. Klíč mají oni, musíme si pro něj dojít.'],
  ],
  volnyMajak: [
    ['reyes', 'Maják svítí a nikdo u něj není. Poslouchám ještě jednou, nevěřím tomu.'], ['varga', 'Průchod je volný. Na důvod se zeptáme až z druhé strany.'],
    ['haas', 'Svítí pěkně rovně. Někdo se o něj stará.'], ['roth', 'Volno. Nelíbí se mi to, ale poletím.'], ['sip', 'Otevřeno! Poslední zhasíná.'],
  ],
  klamVysel: [
    ['reyes', 'Zabočili! Letí přesně tam, kde nejsme.'], ['varga', 'Naletěli. Zapisuju si přesný čas. Budu se k tomu vracet.'],
    ['sip', 'Letí úplně jinam! Já je mám skoro rád.'], ['roth', 'Jsou pryč. Hodinu jim potrvá, než se začnou stydět.'], ['reyes', 'Hlásí si, že nás mají. Nechám je při tom.'],
  ],
  klamNevysel: [
    ['varga', 'Nenaletěli. Někdo tam čte hlášení až do konce.'], ['reyes', 'Nikdo z nich nezabočil. Jen se někdo zasmál.'],
    ['roth', 'Nespolkli to. Já bych taky ne.'], ['sip', 'Nic! A já u toho tak hezky kličkoval.'], ['varga', 'Letí dál po nás. Palivo za ten trik nám nikdo nevrátí.'],
  ],
  videliNas: [
    ['reyes', 'Naše světlo k nim právě doletělo. Teď vědí, kudy letíme.'], ['varga', 'Od téhle chvíle nás vidí. Narovnejte se, prosím.'],
    ['roth', 'Vidí nás. Teď je dobrá chvíle zatočit.'], ['sip', 'Už nás mají na obrazovce. Snad z té lepší strany.'], ['haas', 'Všimli si nás. A já ji zrovna nestihl umýt.'],
  ],
  stretBlizko: [
    ['varga', 'Do hodiny se potkáme. Kdo chce jíst, ať jí teď.'], ['roth', 'Budeme na dostřel. Nabíjím.'],
    ['reyes', 'Jsou tak blízko, že slyším, jak zavírají přepážky.'], ['sip', 'Už vidím, jakou mají barvu! Ošklivou.'], ['haas', 'Utahuju, co se utáhnout dá. Zbytek držte rukou.'],
  ],
  prulet: [
    ['sip', 'Průlet! Kdo mrkne, ten to zmešká.'], ['varga', 'Proletíme kolem sebe. Pozdravy prosím krátké.'],
    ['roth', 'Budeme na to mít chvilku. Cíl si vyberte teď.'], ['reyes', 'Míjíme se tak rychle, že se nestihneme ani urazit.'], ['haas', 'Rychle kolem a nic neodřít, jo?'],
  ],
  prepadeni: [
    ['reyes', 'Jsou tady! Měli vypnuté motory a zatajený dech.'], ['varga', 'Přepadli nás. Řadit se budeme za pochodu.'],
    ['roth', 'Čekali tu na nás. Vybral bych si stejné místo.'], ['sip', 'Odkud se vzali?! Tam nic nebylo!'], ['reyes', 'Nic jsem neslyšela. Promiňte. Opravdu vůbec nic.'],
  ],
  doplneno: [
    ['haas', 'Nádrže plné. Slyšíte, jak si odfoukla?'], ['varga', 'Doplněno. Peníze jsem nechala na pultě, kdyby se někdo vrátil.'],
    ['reyes', 'Strojovny zase hlásí palivo v číslech. Hezkých.'], ['roth', 'Sklady plné. Došly výmluvy.'], ['sip', 'Plná! Kam se letí? Mně je to jedno.'],
  ],
  miny: [
    ['roth', 'Miny. Nesahejte na nic kulatého.'], ['reyes', 'Miny. Slyším, jak si potichu tikají.'],
    ['varga', 'Vletěli jsme do min. Čluny ven a ostatní ani o metr vedle.'], ['sip', 'To bouchlo! Kdo to sem položil?'], ['varga', 'Minové pole. Na mapě je v tom místě skvrna od kávy.'],
  ],
  zakryt: [
    ['varga', 'Jsme schovaní. Kdo kýchne, toho zapíšu.'], ['reyes', 'V zákrytu. Neslyším je, takže snad ani oni nás.'],
    ['sip', 'Schováváme se. Jak dlouho se ještě budeme schovávat?'], ['roth', 'Odtud nás neuvidí. My je taky ne.'], ['haas', 'Když už stojíme, promažu jí ložiska.'],
  ],
  tise: [
    ['reyes', 'Motory stojí. Je slyšet, kdo má rýmu.'], ['varga', 'Letíme potichu. Kuchyň podává studené.'],
    ['roth', 'Zhasnuto. Teď jsme další kus tmy.'], ['haas', 'Usnula. Neťukejte.'], ['sip', 'Let bez motorů. Dřív se tomu říkalo padání.'],
  ],
  lhuta: [
    ['varga', 'Čas se krátí. Škrtám z plánu všechno kromě kurzu.'], ['reyes', 'Na okraji systému přibývají hlasy. Zatím daleko.'],
    ['roth', 'Zbývá pár hodin. Jedna na rozmyšlenou, ostatní na let.'], ['haas', 'Tak na ni zatlačte. Já se jí pak omluvím.'], ['varga', 'Hodiny jsem sundala ze zdi. Všichni koukali na ně a nikdo na mapu.'],
  ],
  hlavniSily: [
    ['reyes', 'Jsou tady. Všichni. Už je po hlase nerozeznám.'], ['varga', 'Dorazily jejich hlavní síly. Počítat je nebudu, letíme.'],
    ['roth', 'Tohle neporazíme. Říkám to jen jednou.'], ['sip', 'To je lodí! Kdo jim to všechno platí?'], ['haas', 'Tak, holka. Teď běž.'],
  ],
  rozdeleni: [
    ['varga', 'Rozdělujeme se. Seznamy vedu dva a chci je zase slepit.'], ['reyes', 'Dvě uskupení, dvě vlny. Zkuste si je neplést.'],
    ['sip', 'My tudy, vy tamtudy. Kdo tam bude dřív?'], ['roth', 'Dvě půlky. Teď si musí vybrat oni.'], ['haas', 'Nerad je dávám od sebe. Zvykly si.'],
  ],
  spojeni: [
    ['varga', 'Zase pohromadě. Počítám a zatím to vychází.'], ['reyes', 'Slyším je bez šumu. Zdraví a ptají se, kdo jim snědl oběd.'],
    ['haas', 'Všechny na jednom místě. Takhle je mám nejradši.'], ['sip', 'Čekali jste na nás? Neříkejte, že ne.'], ['roth', 'Jsme celí. Všimněte si toho.'],
  ],
}
/** Ve štábu jsou vždycky; ostatní mluví, jen když je `pritomni` jmenuje. */
const STAB = ['varga', 'reyes']
const vyber = <T>(z: T[], seed: number, sul: number): T => z[Math.floor(nahoda(smichej(seed, sul))() * z.length)]
export function hlaska(druh: DruhHlaseni, seed: number, pritomni: string[] = []): { kdo: string; text: string } {
  const [kdo, text] = vyber(HLASENI[druh].filter(([k]) => STAB.includes(k) || pritomni.includes(k)), seed, Object.keys(HLASENI).indexOf(druh) + 11)
  return { kdo, text }
}
/** Kdo ze známých velitelů je s flotilou, pro `hlaska`. */
export const pritomni = (s: Pick<StavCesty, 'flotila' | 'priznaky'>): string[] => { const p = priznakyCesty(s); return JEN_SE_SVAZEM.filter((k) => p[`tu_${k}`]) }

/* ---- Proč si myslíme, že letí tam, kam letí ---- */
export type DuvodKomentare = 'mirik' | 'zavira' | 'stiha' | 'obchazi' | 'mizi' | 'ceka' | 'navnada' | 'pochyby'
export interface RozborKomentare { duvod: DuvodKomentare; cil?: string | null; cil2?: string | null; hodin?: number; stari?: number; seed: number }
/** {cil} a {cil2} jsou jména v 1. pádě, {za} = „za 3 hodiny“, {pred} = „před 3 hodinami“; velké písmeno na začátku věty. */
export const KOMENTARE: Record<DuvodKomentare | 'miziBezCile', Veta[]> = {
  mirik: [
    ['varga', 'Podle dráhy je jejich cíl {cil}. Doletí tam {za}.'], ['reyes', '{cil}. To jméno dneska na jejich vlně padlo čtyřikrát.'], ['varga', '{cil}, {za}. Kdyby tam nechtěli, dávno by zatočili.'],
    ['sip', 'Kam letí? {cil}. Vsadil bych dvacku, kdybych ji měl.'], ['roth', '{cil}. Budou tam {za}. My tam být nemusíme.'], ['haas', 'Motory naplno a před nimi jediné: {cil}.'],
    ['rook', '{cil}. Tam bych utíkal taky, a já utíkám často.'], ['krahe', 'Drží kurz a před nimi je {cil}. Počkáme na ně tam.'], ['ragna', 'Jejich cíl je {cil}. Budu tam dřív a rozsvítím jim.'],
  ],
  zavira: [
    ['varga', '{cil}: stojí hned vedle a nehýbou se. Někdo tam zamyká.'], ['reyes', 'Hlásí se z jednoho místa pořád dokola: {cil}. Hlídají to tam.'], ['roth', '{cil}. Kdo chce projít, musí přes ně.'],
    ['sip', '{cil}? Stojí tam jak vyhazovači.'], ['krahe', 'Stojí tam, kde je {cil}. Čekají, až se pohneme první.'], ['ragna', 'Zalezli si. {cil}. Tak to tam vyklidíme.'],
  ],
  stiha: [
    ['varga', 'Letí po nás. Když nic neuděláme, máme je tu {za}.'], ['reyes', 'Drží se naší stopy a odpočítávají to nahlas. Dojdou nás {za}.'], ['roth', 'Jsou za námi. {Za} budou na dostřel.'],
    ['sip', 'Honí nás! Dojdou nás {za}. To je skoro urážka.'], ['haas', 'Mají lehčí lodě. {Za} jsou u nás, ať ji ženu, jak chci.'], ['krahe', 'Letí po nás. Budou tu {za}. Připravte se teď, potom bude pozdě.'], ['ragna', 'Oni honí mě? {Za} jim otevřu.'],
  ],
  obchazi: [
    ['varga', 'Letí stranou. Chtějí být dřív tam, kam míříme my.'], ['reyes', 'Letí kolem nás, velkým obloukem. Někdo tam má lepší mapu.'], ['roth', 'Nadbíhají nám. Dělal bych to stejně.'],
    ['sip', 'Předjíždějí nás z boku! To se přece nesmí.'], ['krahe', 'Obcházejí nás. Klidně a v řadě. Kdo je to učil?'], ['ragna', 'Obcházejí nás. Myslí si, že nekoukám do stran.'],
  ],
  mizi: [
    ['varga', 'Zmizeli {pred}. Naposled měli před sebou jediné: {cil}.'], ['reyes', '{Pred} zmlkli. Poslední směr, který mám, je {cil}.'], ['roth', 'Ztratili se. Hledal bych je tam, kde je {cil}.'],
    ['sip', 'Zmizeli mi {pred}! Naposled to vypadalo na jediné: {cil}.'], ['krahe', 'Zhasli {pred}. Hlídejte místo, kam letěli: {cil}.'], ['ragna', 'Schovali se {pred}. {cil}. Začneme tam.'],
  ],
  miziBezCile: [
    ['varga', 'Zmizeli {pred} a nic po sobě nenechali. To nemám ráda.'], ['reyes', '{Pred} vypnuli motory. Od té doby slyším jen sebe.'], ['roth', 'Nevím, kde jsou. Radši to říkám rovnou.'],
    ['krahe', 'Zmizeli {pred}. Nehoňte tmu. Počkáme.'], ['ragna', 'Zhasli. Kdo zhasne, tomu je zima. Vylezou.'],
  ],
  ceka: [
    ['varga', 'Stojí a šetří palivo. Někdo jim slíbil, že přiletíme.'], ['reyes', 'Stojí a hrají karty. Slyším i, kdo prohrává.'], ['roth', 'Čekají. Asi vědí, kudy se tu chodí.'],
    ['sip', 'Proč jen tak stojí? Mně to nedá.'], ['haas', 'Motory mají studené. Chvíli jim potrvá, než je rozhýbou.'], ['krahe', 'Stojí. My jsme čekali celou zimu, počkáme i na ně.'], ['ragna', 'Čekají, až mě to přestane bavit. Nepřestane.'],
  ],
  navnada: [
    ['varga', 'Svítí moc a neuhýbá. Já bych tomu nevěřila.'], ['reyes', 'Vysílá pořád stejně. Živí lidé se občas přeřeknou.'], ['roth', 'Moc světla a žádný strach. Nejspíš tam nikdo není.'],
    ['sip', 'Hezky to svítí a nikam to nespěchá. Já bych na to skočil. Vy radši ne.'], ['rook', 'Prázdné bedny a spousta žárovek. Vlastní zboží poznám.'], ['krahe', 'Světla jako na pouti a ani jeden hlas. Nechte to letět.'], ['ragna', 'Tohle má být flotila? Viděla jsem lepší strašáky.'],
  ],
  pochyby: [
    ['varga', '{cil}, nebo {cil2}. Dráha sedí na obojí.'], ['reyes', '{cil}, nebo {cil2}. Hádají se o tom i mezi sebou.'], ['roth', '{cil}, nebo {cil2}. Dokud nezabočí, neví to nikdo.'],
    ['sip', '{cil}, nebo {cil2}. Hodil bych si mincí, ale dlužím ji.'], ['krahe', '{cil}, nebo {cil2}. Létají tak, aby se to nepoznalo.'], ['ragna', '{cil}, nebo {cil2}. Postavím se mezi.'],
  ],
}
const JEJICH = ['krahe', 'ragna']
/** Věta k rozboru dráhy. Když `kdo` pro ten důvod větu nemá, řekne to štáb. */
export function komentarStabu(r: RozborKomentare, kdo?: string): { kdo: string; text: string } {
  const klic = r.duvod === 'mizi' && !r.cil ? 'miziBezCile' : r.duvod, vse = KOMENTARE[klic]
  const jeho = vse.filter(([k]) => k === kdo), [mluvi, sablona] = vyber(jeho.length ? jeho : vse.filter(([k]) => STAB.includes(k) && !JEJICH.includes(k)), r.seed, 501)
  const h = Math.max(1, Math.round(r.hodin ?? 1)), p = Math.max(1, Math.round(r.stari ?? 1))
  const za = h === 1 ? 'za hodinu' : `za ${h} ${h < 5 ? 'hodiny' : 'hodin'}`, pred = p === 1 ? 'před hodinou' : `před ${p} hodinami`
  const velke = (t: string) => t[0].toUpperCase() + t.slice(1)
  const co: Record<string, string> = { cil: r.cil ?? 'nevíme kam', cil2: r.cil2 ?? 'něco jiného', za, pred, Za: velke(za), Pred: velke(pred) }
  return { kdo: mluvi, text: velke(sablona.replace(/\{(\w+)\}/g, (_, c: string) => co[c])) }
}
