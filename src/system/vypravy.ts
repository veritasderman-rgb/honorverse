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
  /** násobek sil soupeře v systémech: s transporty se manévruje hůř. Bez pole 1. */ tlak?: number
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
    { id: 'kovarna', jmeno: 'Meridian', trida: 'krizniky', lodi: 24, velitel: 'varga', zkusenost: 1 },
    { id: 'basta', jmeno: 'Bastion', trida: 'bitevni', lodi: 5, velitel: 'haas', zkusenost: 1 },
    { id: 'krtci', jmeno: 'Halberd', trida: 'torpedovci', lodi: 22, velitel: 'roth', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Sentry', trida: 'fregaty', lodi: 24, velitel: 'reyes', zkusenost: 1 },
  ],
  palivo: 55, naboje: 85, ocel: 25, moralka: 60, priznaky: {},
  uvod: scena(
    ['vypravec', 'Červenec 2341, Lokálka. Tak se říká starým průchodům, na které Rada zapomněla. Prstenec ne.'],
    ['varga', 'Rozkaz zněl: pustit flotilu domů a zamknout za ní. Flotila je doma. Zamčeno je.'],
    ['haas', 'A kde jsme my?'],
    ['varga', 'Venku. Páka je zevnitř.'],
    ['halm', 'Tady Halm. Meridiane, ulomila se mi v ruce. Moc se omlouvám. Budete to muset vzít kolem.'],
    ['varga', 'Kolem znamená tři systémy. Mapa je z roku 2290 a někdo si na ní krájel chleba.'],
    ['roth', 'Za námi letí jejich hlavní flotila. Nespěchá. To se mi na ní nelíbí nejvíc.'],
  ),
  mezihry: [
    scena(
      ['reyes', 'Poslouchám toho, kdo jim velí. Nekřičí. Ptá se po palubách, jestli mají všichni deku.'],
      ['roth', 'Takového nesetřeseme. Kdo myslí na deky, myslel i na palivo.'],
      ['varga', 'Takového nesetřeseme. Kdo myslí na deky, myslel i na palivo.', neni('tu_roth')],
      ['haas', 'Bastion se ptá, jak je to ještě daleko.'],
      ['varga', 'Dva Majáky. Řekněte jí jeden.', je('tu_haas')],
      ['varga', 'Zbývají dva Majáky. Halmovi jsem napsala jeden, ať zbytečně neohřívá večeři.', neni('tu_haas')],
    ),
    scena(
      ['reyes', 'Halm vysílá každý den v šest. Řekne, co bylo k večeři, a pak minutu čeká, jestli odpovíme.'],
      ['varga', 'Můžeme?'],
      ['reyes', 'Můžeme. Uslyší to i ti za námi.'],
      ['varga', 'Tak mlčíme. Zapněte mi ho aspoň nahlas.'],
      ['varga', 'Sůl máme. Padesát kilo a tři pokusy o krádež. Všechny z kuchyně.', je('sul')],
      ['haas', 'Až tam budeme, nebušte na vrata. Bastion by se lekl. Já taky.'],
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
        ['halm', 'Meridiane? Pojďte dál, je otevřeno. A zavřete za sebou, táhne sem.'],
        ['varga', 'Zadní voj hlásí návrat. Lodí je {lodi}, vyletělo jich {zaklad}.'],
        ['halm', 'Večeři jsme vařili každý den znovu, pro jistotu. Dneska je to konečně k něčemu.'],
        ['varga', 'Vezeme vám tu sůl, pane admirále.', je('sul')],
        ['halm', 'Vidíte? A mně se smáli.', je('sul')],
        ['halm', 'Jen je neslaná. Já vám psal.', neni('sul')],
        ['vypravec', 'Po večeři obešel admirál Halm všechny lodě pěšky, jednu po druhé. Na čtyřech z nich zapomněl hrnek.'],
      ),
      epilog: [
        e('varga', 'Lin Varga odevzdala hlášení na čtyřech stranách. Halm na zadní stranu připsal, co bude zítra k obědu.'),
        e('haas', 'Bruno Haas poslechl každou loď zvlášť. U Bastionu zůstal nejdéle. Prý se té lodi stýskalo.', je('tu_haas')),
        e('haas', 'Bastion se nevrátil. Bruno Haas přiletěl na cizí lodi a týden nepromluvil ani na šroub.', neni('tu_haas')),
        e('roth', 'Kilián Roth si sedl ke dveřím. Halm si k němu přisedl a mlčeli spolu až do zákusku.', je('tu_roth')),
        e('roth', 'Po lidech z Halberdu zůstal u stolu kus volné lavice. Kilián Roth večeřel vestoje.', neni('tu_roth')),
        e('reyes', 'Inés Reyes vypnula rádio a spala jedenáct hodin. Vzbudilo ji ticho.'),
      ],
    },
    {
      id: 'prostreno', nazev: 'Prostřeno pro víc', plati: (x) => x.doslo,
      text: scena(
        ['halm', 'Meridiane? Pojďte dál. Kolik vás mám čekat?'],
        ['varga', 'Lodí je {lodi}.'],
        ['halm', 'Prostřel jsem pro {zaklad}.'],
        ['vypravec', 'Nikdo ty talíře nesklidil. Posádky se rozesadily mezi ně a jedly.'],
        ['halm', 'Kdo u stolu chybí, toho mi řekněte jménem. Já nikam nespěchám.'],
        ['varga', 'Vytáhla jsem sešit.'],
      ),
      epilog: [
        e('varga', 'Lin Varga četla jména do půlnoci. Halm u každého řekl, co ten člověk rád jedl. Věděl to u všech.'),
        e('haas', 'Bruno Haas nechal v Bastionu rozsvíceno i na prázdných palubách. Spotřebu si odečítá z platu.', je('tu_haas')),
        e('haas', 'Bastion zůstal na Lokálce. Bruno Haas s sebou vozí klíče od té lodi a u každých dveří je zkouší.', neni('tu_haas')),
        e('roth', 'Kilián Roth psal rodinám do rána. Přesně, jak to bylo, a nic nepřikrášlil. Odepsaly mu všechny.', je('tu_roth')),
        e('roth', 'Kilián Roth napsal dopisy za všechny z Halberdu sám. Ráno je položil Varze na stůl a zeptal se, jestli to tak stačí.', neni('tu_roth')),
        e('reyes', 'Inés Reyes si pustila záznam všech Halmových večeří. Ty, na které nesměla odpovědět, slyšela třikrát.'),
      ],
    },
    {
      id: 'sest', nazev: 'Každý den v šest', plati: () => true,
      text: scena(
        ['vypravec', 'Halm vysílal ještě tři týdny. Každý den v šest řekl, co bylo k večeři, a minutu počkal.'],
        ['halm', 'Meridiane, dneska byl guláš. Kuchař se polepšil. Nechávám vám ho na plotně.'],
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
    { id: 'kovarna', jmeno: 'Meridian', trida: 'krizniky', lodi: 26, velitel: 'varga', zkusenost: 1 },
    { id: 'jestrabi', jmeno: 'Kestrel', trida: 'stihaci', lodi: 60, velitel: 'sip', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Sentry', trida: 'fregaty', lodi: 30, velitel: 'reyes', zkusenost: 1 },
    { id: 'perina', jmeno: 'Harbor', trida: 'transporty', lodi: 8 },
    { id: 'almara', jmeno: 'Haven', trida: 'transporty', lodi: 6 },
    { id: 'kolebka', jmeno: 'Cradle', trida: 'transporty', lodi: 6 },
  ],
  palivo: 70, naboje: 80, ocel: 25, moralka: 62, tlak: 0.82, priznaky: {},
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
      ['reyes', 'Ragna jim volá přímo na paluby. Slibuje práci a byt. A nejhorší je, že to myslí vážně.'],
    ),
    scena(
      ['varga', 'Rada poslala dotaz, proč příslušenství ke kotlům snědlo dvanáct tisíc porcí.'],
      ['zach', 'Co se na tohle odpovídá?'],
      ['varga', 'Že je to starší typ.'],
      ['zach', 'Děti si na chodbě hrají na honěnou s Ragnou. Všechny chtějí být ona. My prý jen utíkáme.'],
      ['reyes', 'Poslední Maják. Za ním je Saturn. V ubikacích už balí. Potichu, aby to nezakřikli.'],
    ),
  ],
  konce: [
    {
      id: 'adresy', nazev: 'Dvě adresy', plati: (x) => x.doslo && Number(x.priznaky.zustali ?? 0) > 0,
      text: scena(
        ['daniel', 'Tady Maják Saturn. Vítejte! Kolik vás je?'],
        ['varga', 'Lidí vezu {lide}. Další zůstali cestou. Chtěli. Ptala jsem se jich dvakrát.'],
        ['zach', 'Zatím volají každý den. Hlásí, kolik mají stupňů.'],
        ['reyes', 'Dneska dvacet.'],
        ['vypravec', 'Poslední zpráva přišla v únoru: dvaadvacet a do skleníku nám kape. Pak jejich Maják zhasl.'],
        ['vypravec', 'Ondřej Zach si to číslo napsal křídou na kotel. Podle něj topí.'],
      ),
      epilog: [
        e('zach', 'Ondřej Zach si každý rok napíše, kolik jich v kupoli zůstalo. Pořád stejné číslo a za ním otazník.'),
        e('varga', 'Lin Varga má v kajutě mapu a v ní špendlík. K tomu místu už žádný průchod nevede.'),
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
        ['varga', 'Ztratily se cestou. Všechny. Velice mě to mrzí.'],
        ['zach', 'Děkujeme. A kde to tu máte s topením? Já jen, že je tu zima.'],
      ),
      epilog: [
        e('zach', 'Ubytovali je na nákladní rampě, dočasně. V září tam na lodě čekalo šest tisíc lidí a Ondřej Zach jim topil.'),
        e('varga', 'Lin Varga dostala důtku, že si spletla lidi s kotli. Opravila v ní dvě čárky a poslala ji zpátky.'),
        e('sip', 'Adam Šíp dluží dvacku šesti topenářům. Jeden z nich ho kvůli ní naučil topit.', je('tu_sip')),
        e('sip', 'Kestrel zůstal viset někde na Lokálce. Adam Šíp poslal rodinám všechno, co dlužil. Přidal i to, co nedlužil.', neni('tu_sip')),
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
        e('sip', 'Adam Šíp měl na lodi Haven schovanou krabici s cizími dvackami. Nikomu neřekl, kolik jich bylo.'),
        e('reyes', 'Inés Reyes ten seznam přepsala na čisto. Vedle každého jména je místo, kdyby se ještě někdo ozval.'),
      ],
    },
    {
      id: 'byt', nazev: 'Práce a byt', plati: () => true,
      text: scena(
        ['vypravec', 'Co z konvoje zbylo, k Saturnu doletělo. Jen přistálo u těch druhých.'],
        ['ragna', 'Slíbila jsem jim práci a byt. Mají obojí. Nikdo z nich nemrzne, přijeďte se podívat.'],
        ['zach', 'Dodržela to. Já jen nevím, jestli jí mám poděkovat.'],
        ['halm', 'Meridiane, ozvěte se. Na kotle vám kašlu.'],
        ['vypravec', 'Meridian se neozval. Zach si jména jeho lodí vyryl do kotle. Zevnitř, kam nikdo nekouká.'],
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
    { id: 'kovarna', jmeno: 'Meridian', trida: 'krizniky', lodi: 24, velitel: 'varga', zkusenost: 2 },
    { id: 'krtci', jmeno: 'Halberd', trida: 'torpedovci', lodi: 18, velitel: 'roth', zkusenost: 1 },
    { id: 'bezdokladu', jmeno: 'Unregistered', trida: 'fregaty', lodi: 18, velitel: 'rook', zkusenost: 1 },
    { id: 'jezci', jmeno: 'Sentry', trida: 'fregaty', lodi: 24, velitel: 'reyes', zkusenost: 1 },
    { id: 'kamna', jmeno: 'Kamna', trida: 'transporty', lodi: 1, velitel: 'haas' },
  ],
  palivo: 60, naboje: 75, ocel: 35, moralka: 60, priznaky: {},
  uvod: scena(
    ['vypravec', 'Říjen 2341, Lokálka. V zapomenutém doku stojí loď s plným nákladem a prázdným deníkem.'],
    ['rook', 'Třicet osm let, jeden majitel, nejeté! Já ji neukradl. Já ji našel. Ukradli jste ji vy.'],
    ['haas', 'Je to teplárna. Dva reaktory, tři sta kilometrů trubek a nikdo v ní nikdy nezatopil.'],
    ['varga', 'Jmenuje se Goodwill. Měla odletět k Saturnu v říjnu 2303. Týden nato přišlo Zimní usnesení.'],
    ['haas', 'Já jí říkám Kamna. Na Goodwill neslyší.'],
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
      ['varga', 'Loď už nemáme a Moll nás honí dál. Aby toho nechala, musí jí to prý podepsat tři lidi.', neni('tu_kamna')],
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
        ['moll', 'Kde je Goodwill?'],
        ['varga', 'Doručená. Tady je podpis příjemce.'],
        ['moll', 'To je podpis nepřítele.'],
        ['varga', 'Adresáta. Štítek jste lepili vy.'],
        ['vypravec', 'Loď přivázali ke třetímu prstenci a zatopili. Kabáty si lidé nechali ještě hodinu na sobě, než tomu uvěřili.'],
      ),
      epilog: [
        e('haas', 'Bruno Haas se vrátil za týden pašeráckou linkou. Na Saturnu prý každé trubce řekl, kam vede.'),
        e('varga', 'Rozkaz potopit Goodwill se našel. Lin Varga ho měla v krabici „vyřízeno“.'),
        e('ragna', 'Ragna Holt poslala zpátky potvrzený dodací list. Do poznámky napsala: 38 let. Obal nepoškozen.'),
        e('rook', 'Jasper Rook účtuje kupci skladné za loď, kterou nikdy neměl. Kupec platí. Bojí se zeptat.'),
        e('roth', 'Kilián Roth se poprvé po dvou letech vyspal. Řekl to u snídaně, nahlas a trochu vyčítavě.', je('tu_roth')),
      ],
    },
    {
      id: 'skladem', nazev: 'Skladem', plati: (x) => x.doslo && !!x.priznaky.tu_kamna,
      text: scena(
        ['moll', 'Goodwill je majetek Rady. Přebírám ji.'],
        ['varga', 'Jistě. Jen podepište, že ji přebíráte v provozu a s posádkou.'],
        ['moll', 'S jakou posádkou?'],
        ['haas', 'Se mnou. Já z ní nejdu.'],
        ['vypravec', 'Protokol se psal osm dní. Kamna mezitím vytopila půlku loděnic a dělníci si na to zvykli.'],
        ['ragna', 'Já si to zapsala. Adresát Saturn, doručí Meridian. Budu upomínat.', je('kamnaSlib')],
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
        ['moll', 'Kde je Goodwill?'],
        ['varga', 'Rozkaz zněl potopit ji. Hlásím splněno.'],
        ['moll', 'Výborně.'],
        ['vypravec', 'Tohle slovo v místnosti nikdo nezopakoval.'],
        ['varga', 'Z trosek máme ten štítek a dvacet metrů trubky. Štítek chce Rada. Trubku ne.'],
        ['vypravec', 'Visí v jídelně na Meridianu, zapojená do rozvodu. Kdo jde kolem, sáhne si.'],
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
        ['vypravec', 'Co z lodi Goodwill zbylo, odtáhli zpátky do doku a dveře zapečetili. Vedle ní teď stojí pár dalších lodí.', neni('kamnaPredana')],
        ['moll', 'Náklad sepsaný. Deník prázdný. Vraťte ji přesně tam, kde byla.', neni('kamnaPredana')],
        ['vypravec', 'Hlídač doku přísahá, že to v ní tiká. Jako kotel, který nechce vychladnout.', neni('kamnaPredana')],
        ['reyes', 'Tady Goodwill, Inés Reyes. Je nás tu sto dvacet a máme jednadvacet stupňů. Kdyby někdo letěl kolem.', neni('kamnaPredana')],
        ['vypravec', 'Flotila k Marsu nedoletěla. Kamna k Saturnu ano.', je('kamnaPredana')],
        ['moll', 'Případ uzavřen. Nemám komu poslat předvolání.', je('kamnaPredana')],
        ['ragna', 'Na dodacím listu je podpis jejich náčelnice štábu. Visí u kotle a nikdo ho nesundá.', je('kamnaPredana')],
        ['vypravec', 'Na třetím prstenci se od té doby přikládá v šest. Kdo má zrovna službu, chvíli u toho postojí.', je('kamnaPredana')],
      ),
      epilog: [
        e('moll', 'Komisařka Moll to volání slyšela první. Tři dny o něm nikomu neřekla. Čtvrtý den poslala jídlo a žádný dopis.', neni('kamnaPredana')),
        e('rook', 'Jasper Rook nabízí exkurzi do zapečetěného doku. Zatím neodjela. Shání k ní klíče a sto dvacet volných míst zpátky.', neni('kamnaPredana')),
        e('varga', 'V deníku lodi Goodwill přibyl po třiceti osmi letech první zápis. Rukopis je rovný a psaný tužkou.', neni('kamnaPredana')),
        e('haas', 'Bruno Haas odletěl s Kamny jen na záruční dobu. Topí tam dál. Pokaždé, když u doku něco přistane, jde se podívat.', je('kamnaPredana')),
        e('ragna', 'Ragna Holt založila nový spis. Do kolonky dlužník napsala: my. Do kolonky věřitel: Meridian.', je('kamnaPredana')),
      ],
    },
  ],
}

export const VYPRAVY: Vyprava[] = [zadnivoj, konvoj, kamna]
export const vyprava = (id: IdVypravy): Vyprava => VYPRAVY.find((v) => v.id === id)!

/** Co dopadlo jak po cestě. V epilogu zazní nejvýš tři, shora. Jen když se flotila vrátila. */
const EPILOG_CESTY: Epilog = [
  e('vranova', 'Dobromila Vránová dostala opis deníku z fregaty Ember. Pod poslední volání připsala: slyším tě.', je('matkaVi')),
  e('reyes', 'Dobromila Vránová píše Inés každý měsíc. Děkuje, že to bylo rychlé. Inés ty dopisy nosí s sebou.', je('matkaKlid')),
  e('vranova', 'Dobromila Vránová se v přístavu ptá každé lodi. Má prý příslib, že se na syna někdo zeptá.', je('matkaCeka')),
  e('reyes', 'Čtrnáct lidí z fregaty Ember leží doma. Inés Reyes od té doby nesmí žádné volání uzavřít sama. Vymyslela si to pravidlo ona.', je('jiskraDoma')),
  e('horejsi', 'Holka z lodi Harbor má v rodném listě místo narození Cestou. Úřad to dvakrát vrátil a potřetí to vzdal.', je('narozena')),
  e('horejsi', 'Kluk z lodi Harbor nesnáší rovné chodby. Nela Hořejší tvrdí, že za to může kormidelník.', je('narozen')),
  e('pumr', 'Oldřich Pumr dohrál s automatem partii. Prohrál o dvě a hned si vyžádal odvetu.', je('pumrVi')),
  e('pumr', 'Oldřich Pumr je zase na tahu. Od středy.', je('pumrHraje')),
  e('pumr', 'Desátník Srna porazil Oldřicha Pumra jedenáctkrát v řadě. Podvanácté se mu to nepovedlo. Oba dělají, že o tom nevědí.', je('srna')),
  e('vitek', 'Vítek má služební průkaz číslo jedna a každý večer píše mámě. Cenzor mu opravuje jen pravopis.', je('vitekTu')),
  e('ulehla', 'Doktorka Říhová čeká na loď, kterou jsme jí slíbili. V kronice o tom přibyl druhý zápis, stejný jako ten první.', je('lekarka')),
  e('vorel', 'Sigrid Vorel dostala za poruchu věží tři týdny vězení. Technik, který je prohlížel, žádnou závadu nenašel a napsal opak.', je('vorelPorucha')),
  e('vorel', 'Sigrid Vorel letí pořád stejným směrem jako my. Ve výkazech to má jako náhodu.', je('vorelSNami')),
  e('arne', 'Arne Lipský topí na Meridianu dočasně. Když se ho někdo zeptá, na jak dlouho, začne se smát první.', je('topiciTu')),
  e('zelinkova', 'Radka Zelinková zapsala do výkazu úrody první číslo po třech letech. Čočka. Nikdo jí neřekl, co ji čeká.', je('cockaZaseta')),
  e('cisterna', 'Cisterna 9 stojí u přístavní lampy, třetí zleva, a čeká na další konvoj. Zpoždění zatím žádné.', kdyz(['tankerJede', 'tu_cisterna'], ['cisternaPryc'])),
  e('cisterna', 'Na adrese, kam odjela Cisterna 9, dodnes něco svítí. Kdo letí kolem, tomu to popřeje šťastnou cestu.', je('cisternaPryc')),
  e('kvapilova', 'Meridian je pořád napsaný na futrech u Kvapilů.', kdyz(['sekyra'], ['futraVyrizena'])),
  e('babka', 'Ludvika Hromová koupila na podzim další pytel mouky. Pro jistotu, kdyby ten první nedošel.', je('moukaSnedena')),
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
  dvojhvezda: { popis: 'Dvě slunce a mezi nimi stín, do kterého se vejde flotila. I ta druhá.', rada: 'Dostaň slunce mezi sebe a lovce. Zatoč, až tě neuvidí.' },
  prazdny: { popis: 'Vyhaslá hvězda a kolem nic. Schovat se není za co a vidět je z jednoho konce na druhý.', rada: 'Drž si náskok a naposled zatoč co nejpozději. Nic jiného tu nepomůže.' },
  pas: { popis: 'Bývala to planeta, teď je to kamení, důl a pár min. Kameny jsou na mapě, miny ne.', rada: 'Drž se uvnitř pásu, uvidí tě jen na půlku dálky. Miny leží u krajů.' },
  obr: { popis: 'Obr s pěti měsíci, na třech z nich je palivo. Tankovat sem létá každý, i ti za tebou.', rada: 'Leť v zákrytu od měsíce k měsíci. Každá hodina u hadice ti bude na konci chybět.' },
  kolonie: { popis: 'Lidé odešli a sklady nechali plné. Kdo tě hledá, podívá se nejdřív sem.', rada: 'Ber rychle a dívej se za stanici. U plných skladů se dobře číhá.' },
  uzel: { popis: 'Celnice Rady, zavřené Majáky a fronta, ve které nikdo nestojí. Bez papírů se tu střílí.', rada: 'Úřad reaguje o hodinu později. Vylákej hlídku k jednomu Majáku a otevři druhý.' },
  mlhovina: { popis: 'Prach na tři dny letu. Neuvidí tě nikdo, dokud do tebe nevrazí.', rada: 'Vypni motory a poslouchej. Kdo tu spěchá, ten svítí.' },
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
    ['reyes', 'Nový kontakt. Zjišťuju, čí to je.'],
    ['varga', 'Máme cizí lodě. Kurz a rychlost, prosím.'],
    ['sip', 'Vidím je! Cizí lodě před námi.'],
    ['roth', 'Kontakt. Na torpéda je to zatím daleko.'],
    ['haas', 'Cizí motory na senzorech.'],
  ],
  ztracenyKontakt: [
    ['reyes', 'Zmizeli mi. Buď vypnuli motory, nebo jsou za planetou.'],
    ['varga', 'Ztratili jsme je. Na mapě je oblast, kde můžou být.'],
    ['sip', 'Už je nevidím, před chvílí tam byli!'],
    ['roth', 'Nevidíme je. Oni nás možná ano.'],
    ['reyes', 'Přestali vysílat. Hledám je dál.'],
  ],
  staraZprava: [
    ['reyes', 'Tohle je starý obraz. Světlo k nám letělo několik hodin.'],
    ['varga', 'Ta zpráva je stará. Od té doby se mohli otočit.'],
    ['roth', 'Tam, kde je vidíme, už nejsou. Mířit podle toho nemůžu.'],
    ['sip', 'Vidím je, ale se zpožděním. Kde jsou teď?'],
    ['varga', 'Počítejte s tím, že jsou mezitím jinde.'],
  ],
  dochaziPalivo: [
    ['varga', 'Dochází palivo. Potřebujeme stanici.'],
    ['haas', 'Paliva je málo. Větší zrychlení už ne.'],
    ['reyes', 'Svazy hlásí málo paliva.'],
    ['sip', 'Stíhači jsou skoro na suchu.'],
    ['roth', 'Zbývá na jedno zrychlení. Dobře ho rozmyslete.'],
  ],
  dochazejiNaboje: [
    ['roth', 'Torpéda dochází. Máme je na jednu salvu.'],
    ['varga', 'Máme málo munice. Dalšímu boji se vyhněte.'],
    ['reyes', 'Svazy žádají o munici. Nemám jim co poslat.'],
    ['haas', 'Sklady munice jsou skoro prázdné.'],
    ['varga', 'Munice je na jeden krátký boj, na víc ne.'],
  ],
  zavrenyMajak: [
    ['varga', 'Maják je zavřený. Musíme ho dobýt, nebo letět jinam.'],
    ['reyes', 'Maják nás nepustí. Obsluha neodpovídá.'],
    ['roth', 'Je zavřeno a hlídají to.'],
    ['sip', 'Zavřeli nám průchod! Co teď?'],
    ['varga', 'Průchod je zavřený. Otevřít jde jen ze stanice.'],
  ],
  volnyMajak: [
    ['reyes', 'Maják je volný. Nikdo ho nehlídá.'],
    ['varga', 'Průchod je volný. Můžeme letět.'],
    ['haas', 'Maják běží normálně, projdeme.'],
    ['roth', 'Volno. Leťme, než se to změní.'],
    ['sip', 'Máme volno, letíme!'],
  ],
  klamVysel: [
    ['reyes', 'Zabočili! Letí za naší návnadou.'],
    ['varga', 'Naletěli. Využijme to, dlouho jim to nevydrží.'],
    ['sip', 'Letí úplně jinam!'],
    ['roth', 'Jsou pryč. Asi za hodinu na to přijdou.'],
    ['reyes', 'Hlásí si, že nás mají. Jsou u návnady.'],
  ],
  klamNevysel: [
    ['varga', 'Nenaletěli. Letí dál za námi.'],
    ['reyes', 'Návnady si nevšímají.'],
    ['roth', 'Poznali to. Musíme jinak.'],
    ['sip', 'Nevyšlo to, drží se nás!'],
    ['varga', 'Letí po nás dál. To palivo jsme ztratili.'],
  ],
  videliNas: [
    ['reyes', 'Už nás vidí. Vědí, kam letíme.'],
    ['varga', 'Zahlédli nás. Počítejte s tím.'],
    ['roth', 'Vidí nás. Změnil bych kurz.'],
    ['sip', 'Všimli si nás!'],
    ['haas', 'Vědí o nás. Zachytili naše motory.'],
  ],
  stretBlizko: [
    ['varga', 'Do hodiny se potkáme. Všichni na stanoviště.'],
    ['roth', 'Brzy budou na dostřel. Nabíjím.'],
    ['reyes', 'Jsou blízko. Chystají se k boji.'],
    ['sip', 'Už je vidím. Stíhači jsou připravení.'],
    ['haas', 'Do hodiny jsou tu. Zavírám přepážky.'],
  ],
  prulet: [
    ['sip', 'Proletíme kolem nich! Připravte se.'],
    ['varga', 'Mineme se ve velké rychlosti. Bude čas na jednu salvu.'],
    ['roth', 'Budeme mít jednu salvu. Vyberte cíl.'],
    ['reyes', 'Míjíme se. Za chvíli budou zase daleko.'],
    ['haas', 'Mineme je těsně. Držte se.'],
  ],
  prepadeni: [
    ['reyes', 'Jsou tady! Měli vypnuté motory.'],
    ['varga', 'Přepadli nás. Seřaďte se, jak to půjde!'],
    ['roth', 'Čekali tu na nás.'],
    ['sip', 'Odkud se vzali? Tam nic nebylo!'],
    ['reyes', 'Vůbec jsem je neslyšela. Promiňte.'],
  ],
  doplneno: [
    ['haas', 'Nádrže jsou plné. Můžeme letět.'],
    ['varga', 'Palivo i munice jsou doplněné.'],
    ['reyes', 'Svazy hlásí plné nádrže.'],
    ['roth', 'Torpéda máme zase všechna.'],
    ['sip', 'Máme plno. Kam letíme?'],
  ],
  miny: [
    ['roth', 'Miny. Zastavte, než je zmapujeme.'],
    ['reyes', 'Miny kolem nás. Slyším jejich spínače.'],
    ['varga', 'Vletěli jsme do min. Čluny pro posádky, ostatní držte směr.'],
    ['sip', 'Miny! Jedna nám bouchla přímo pod nosem.'],
    ['varga', 'Jsme v minovém poli. V mapě nebylo.'],
  ],
  zakryt: [
    ['varga', 'Jsme v zákrytu. Tady nás nevidí.'],
    ['reyes', 'V zákrytu. Neslyším je a oni nás taky ne.'],
    ['sip', 'Schovali jsme se. Jak dlouho tu budeme?'],
    ['roth', 'Odtud nás neuvidí. My je taky ne.'],
    ['haas', 'Jsme schovaní. Mám čas na opravy.'],
  ],
  tise: [
    ['reyes', 'Motory stojí. Teď nás najdou těžko.'],
    ['varga', 'Letíme potichu. Nikdo nevysílá.'],
    ['roth', 'Motory vypnuté. Zpozorují nás až zblízka.'],
    ['haas', 'Motory jsou vypnuté. Rozběh trvá pár minut.'],
    ['sip', 'Letíme bez motorů. Snad si nás nevšimnou.'],
  ],
  lhuta: [
    ['varga', 'Dochází nám čas. Brzy tu budou jejich hlavní síly.'],
    ['reyes', 'Na okraji systému se hlásí další lodě. Je jich hodně.'],
    ['roth', 'Zbývá pár hodin. Musíme k průchodu.'],
    ['haas', 'Můžu z motorů dostat víc, ale stojí to palivo.'],
    ['varga', 'Už žádné zastávky. Leťme k průchodu.'],
  ],
  hlavniSily: [
    ['reyes', 'Hlavní síly jsou tady. Celá flotila.'],
    ['varga', 'Dorazily jejich hlavní síly. Musíme pryč.'],
    ['roth', 'Tohle neporazíme. Leťme k průchodu.'],
    ['sip', 'Je jich strašně moc! Mizíme.'],
    ['haas', 'Motory naplno. Víc už z nich nedostanu.'],
  ],
  rozdeleni: [
    ['varga', 'Rozdělujeme se. Hlaste se každou hodinu.'],
    ['reyes', 'Máme dvě uskupení. Spojení držím s oběma.'],
    ['sip', 'Letíme svou cestou. Uvidíme se u průchodu.'],
    ['roth', 'Jsme rozdělení. Každá půlka je teď slabší.'],
    ['haas', 'Rozdělili jsme se. Dejte na sebe pozor.'],
  ],
  spojeni: [
    ['varga', 'Jsme zase pohromadě. Kdo chybí?'],
    ['reyes', 'Obě uskupení jsou spolu.'],
    ['haas', 'Jsme spolu. Můžu začít s opravami.'],
    ['sip', 'Jsme zpátky. Co jsme zmeškali?'],
    ['roth', 'Jsme spojení. Takhle se dá i bojovat.'],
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
    ['varga', 'Podle dráhy je jejich cíl {cil}. Doletí tam {za}.'],
    ['reyes', 'Letí rovně. Cíl je {cil}, budou tam {za}.'],
    ['varga', '{cil}, {za}. Kurz nemění.'],
    ['sip', 'Jejich cíl? {cil}. Budou tam {za}.'],
    ['roth', '{cil}. Budou tam {za}.'],
    ['haas', 'Motory naplno a směr {cil}.'],
    ['rook', '{cil}. Letěl bych tam taky.'],
    ['krahe', 'Drží kurz. Cíl je {cil}, tam je počkáme.'],
    ['ragna', 'Jejich cíl je {cil}. Budu tam dřív.'],
  ],
  zavira: [
    ['varga', '{cil}: stojí hned vedle a hlídají.'],
    ['reyes', 'Vysílají pořád z jednoho místa: {cil}. Hlídají to tam.'],
    ['roth', '{cil}. Kdo chce projít, musí přes ně.'],
    ['sip', '{cil}? Stojí přímo u toho a čekají.'],
    ['krahe', 'Stojí tam, kde je {cil}. Čekají, co uděláme.'],
    ['ragna', '{cil}. Stojí tam. Vyženeme je.'],
  ],
  stiha: [
    ['varga', 'Letí za námi. Když nezměníme kurz, dohoní nás {za}.'],
    ['reyes', 'Jdou po naší stopě. Dohoní nás {za}.'],
    ['roth', 'Jsou za námi. {Za} budou na dostřel.'],
    ['sip', 'Honí nás! Dohoní nás {za}.'],
    ['haas', 'Jsou rychlejší. {Za} jsou u nás.'],
    ['krahe', 'Letí za námi. Budou tu {za}. Připravte se.'],
    ['ragna', 'Letí na nás. {Za} začneme.'],
  ],
  obchazi: [
    ['varga', 'Letí stranou. Chtějí být na místě dřív než my.'],
    ['reyes', 'Obcházejí nás velkým obloukem.'],
    ['roth', 'Nadbíhají nám. Udělal bych to stejně.'],
    ['sip', 'Předhánějí nás z boku!'],
    ['krahe', 'Obcházejí nás. Zatím je nechte.'],
    ['ragna', 'Obcházejí nás. Jdeme jim naproti.'],
  ],
  mizi: [
    ['varga', 'Zmizeli {pred}. Naposled mířili sem: {cil}.'],
    ['reyes', '{Pred} jsem je ztratila. Poslední směr byl {cil}.'],
    ['roth', 'Zmizeli. Hledal bych je tam, kde je {cil}.'],
    ['sip', 'Zmizeli mi {pred}! Mířili tam, kde je {cil}.'],
    ['krahe', 'Zmizeli {pred}. Hlídejte místo, kam letěli: {cil}.'],
    ['ragna', 'Schovali se {pred}. {cil}. Začneme tam.'],
  ],
  miziBezCile: [
    ['varga', 'Zmizeli {pred}. Nevíme kam.'],
    ['reyes', '{Pred} vypnuli motory. Od té doby je neslyším.'],
    ['roth', 'Nevím, kde jsou.'],
    ['krahe', 'Zmizeli {pred}. Nehoňte je naslepo.'],
    ['ragna', 'Zmizeli. Dlouho to nevydrží, najdeme je.'],
  ],
  ceka: [
    ['varga', 'Stojí na místě. Nejspíš čekají na nás.'],
    ['reyes', 'Stojí. Mluví spolu, ale motory nemají zapnuté.'],
    ['roth', 'Čekají. Asi tuší, kudy poletíme.'],
    ['sip', 'Proč tam jen tak stojí? Nelíbí se mi to.'],
    ['haas', 'Motory mají studené. Rozběh jim chvíli potrvá.'],
    ['krahe', 'Stojí. Počkáme taky.'],
    ['ragna', 'Čekají. Tak na ně půjdeme sami.'],
  ],
  navnada: [
    ['varga', 'Svítí moc a neuhýbají. Nejspíš je to návnada.'],
    ['reyes', 'Vysílají pořád dokola totéž. To nebudou lidé.'],
    ['roth', 'Vypadá to jako návnada.'],
    ['sip', 'Neuhýbají a nic nehlásí. Není to podvod?'],
    ['rook', 'To je návnada. Podobné jsem prodával.'],
    ['krahe', 'Je to návnada. Nechte ji být.'],
    ['ragna', 'Návnada. Hledejte dál.'],
  ],
  pochyby: [
    ['varga', '{cil}, nebo {cil2}. Podle dráhy je možné obojí.'],
    ['reyes', '{cil}, nebo {cil2}. Z vysílání to nepoznám.'],
    ['roth', '{cil}, nebo {cil2}. Poznáme to, až zabočí.'],
    ['sip', '{cil}, nebo {cil2}. Nevím, co si vybrat.'],
    ['krahe', '{cil}, nebo {cil2}. Tají to dobře.'],
    ['ragna', '{cil}, nebo {cil2}. Postavím se mezi.'],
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
