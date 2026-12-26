/**
 * Události na cestě (režim Průlom). Data a čisté funkce, bez DOM; náhoda jen ze seedu.
 *
 * Jak se to používá: `vyberUdalost(s, kde, seed)` → ukázat `repliky(s, u.text)` a `volbyUdalosti(s, u)`
 * → `uplatni(s, u, idVolby)` → ukázat `repliky(s, volba.odpoved)` a `popisNasledku(volba.nasledek)`.
 * Odpověď se filtruje podle stavu PŘED volbou: kdo při ní odchází, má ještě poslední slovo.
 *
 * Navazování: událost s `po` přijde nejdřív o systém dál, než se odehrála ta před ní. Pamatuje si to `videne`.
 * Příznaky `tu_<kdo>` se nikam neukládají, počítají se z flotily: kdo nemá svaz, ten tu není a mlčí.
 */
import { nahoda, smichej } from '../jadro/nahoda'
import type { Trida } from '../jadro/typy'
import { je, neni, scena } from '../pribeh/pomoc'
import { POSTAVY } from '../pribeh/postavy'
import { splneno } from '../tazeni'
import type { KdyzPriznak, NovySvaz, Postava, Priznaky, Replika, SvazTazeni } from '../tazeni/typy'
import type { TypSystemu } from './sablony'
import type { DruhTelesa } from './typy'

export type { TypSystemu }
export type IdVypravy = 'zadnivoj' | 'konvoj' | 'kamna'
/** cesta = kdekoli za letu nebo mezi systémy */
export type KdeUdalost = 'cesta' | DruhTelesa
/** Co hráč zná předem o příštím systému. */
export type ZnalostMapy = 'majak' | 'hlidky' | 'zasoby' | 'miny'

/** Co události čtou a mění. Skutečný stav výpravy smí mít polí víc, `uplatni` je nechá být. */
export interface StavCesty {
  vyprava: IdVypravy
  /** kolikátý systém, 1 až 3 */ system: number
  typ: TypSystemu
  /** 0..100 */ palivo: number
  /** 0..100 */ naboje: number
  ocel: number
  /** 0..100 */ moralka: number
  /** součet hodin: kladné ztraceno (lhůta je blíž), záporné získáno */ zdrzeni: number
  mapa: ZnalostMapy[]
  flotila: SvazTazeni[]
  priznaky: Priznaky
  /** id události → číslo systému, kde se odehrála */ videne: Record<string, number>
}
export interface Nasledek {
  palivo?: number; naboje?: number; ocel?: number; moralka?: number
  /** hodiny: kladné ztratíme, záporné získáme */ cas?: number
  /** nejvetsi = bojový svaz s nejvíc loděmi; svaz takhle nikdy nezmizí celý */ lode?: { kde: 'nejvetsi' | Trida; o: number }
  svaz?: NovySvaz
  /** id svazu, který odchází */ ztrati?: string
  mapa?: ZnalostMapy[]
  /** čísla se přičítají, ano/ne nastavují */ priznaky?: Priznaky
}
export interface VolbaUdalosti { id: string; text: string; /** co se dá tušit předem */ naznak: string | null; kdyz?: KdyzPriznak; nasledek: Nasledek; odpoved: Replika[] }
export interface UdalostCesty {
  id: string; nazev: string
  kde: KdeUdalost[]
  /** jen v těchto typech systémů */ typy?: TypSystemu[]
  systemy?: number[]
  vypravy?: IdVypravy[]
  kdyz?: KdyzPriznak
  /** přijde nejdřív v dalším systému po téhle události */ po?: string
  text: Replika[]
  volby: VolbaUdalosti[]
}

/* ---- Lidé po cestě ---- */
const hlas = (id: string, jmeno: string, funkce: string, strana: Postava['strana'], povaha: string): [string, Postava] => [id, { id, jmeno, funkce, strana, portret: null, povaha }]
/** Hlasy, které v tažení nejsou. Všichni jen s monogramem. */
export const LIDE_CESTY: Record<string, Postava> = Object.fromEntries([
  hlas('kvapilova', 'Hedvika Kvapilová', 'Čerpací stanice U Semaforu', 'sami', 'Dlužníky píše na futra. Má dvoje a druhé jsou skoro plné.'),
  hlas('kvapil', 'Tadeáš Kvapil', 'Čerpací stanice, bratr Hedviky', 'sami', 'Cizí účty zná zpaměti, narozeniny vlastních dětí ne.'),
  hlas('kvapilek', 'Kvapil nejmladší', 'Obsluha Majáku', 'sami', 'Dostal po rodičích páku a po sourozencích seznam.'),
  hlas('cisterna', 'Cisterna 9', 'Autopilot tankeru', 'sami', 'Na konvoj čeká devatenáct let a pořád ho nazývá zpožděným.'),
  hlas('vranova', 'Dobromila Vránová', 'Matka radisty z Jiskry', 'sami', 'Každý večer nechává zapnutý přijímač. Potichu, aby nebudila sousedy.'),
  hlas('vitek', 'Vítek', 'Technik, podle vlastních slov', 'nasi', 'Tvrdí, že je mu šestnáct. Je mu deset.'),
  hlas('vorel', 'Sigrid Vorel', 'Velitelka hlídky Prstence', 'jejich', 'Rozkazy čte nahlas a pak dodá, co si o nich myslí.'),
  hlas('pumr', 'Oldřich Pumr', 'Technik Majáku', 'sami', 'Čtrnáct let sám u páky. Dámu hraje po drátě.'),
  hlas('arne', 'Arne Lipský', 'Topič Prstence', 'jejich', 'Studené trubky ho budí ze spaní.'),
  hlas('moucka', 'Vendelín Moučka', 'Šéfkuchař na Kovárně', 'nasi', 'Vařil pro tři admirály. Dva pochválili polévku.'),
  hlas('zelinkova', 'Radka Zelinková', 'Starostka kolonie', 'sami', 'Třetí rok píše do výkazu úrody nulu a pokaždé ji podtrhne.'),
  hlas('burianova', 'Lea Burianová', 'Mluví za lidi ve člunu', 'sami', 'Byla skladnice. Všechno, co s sebou mají, má i v seznamu.'),
  hlas('chalupa', 'Bohdan Chalupa', 'Velitel ledové stanice Rady', 'sami', 'Hlídá led od roku 2322. Zatím ho nikdo nechtěl.'),
  hlas('zavora', 'Závora číslo dvě', 'Celní automat', 'sami', 'Zdvořilá, neúplatná a bez dozoru.'),
  hlas('hruby', 'Matouš Hrubý', 'Kapitán lodi Straka', 'nasi', 'Ve službě nechyběl ani den. Doma čtrnáct měsíců.'),
  hlas('bodlak', 'Kašpar Bodlák', 'Pastevec sběračů rudy', 'sami', 'Strojům říká ovce a počítá je před spaním.'),
  hlas('ticha', 'Josefína Tichá', 'Horní osada', 'sami', 'Učí dvacet dětí a jednu kozu, ta sedí vzadu.'),
  hlas('sova', 'Marek Sova', 'Dolní osada', 'sami', 'Ošetřovatel. Teploměr nosí za uchem.'),
  hlas('malina', 'Ctibor Malina', 'Věřitel', 'sami', 'Sedm let ho drží při životě jedna dvacka.'),
  hlas('ulehla', 'Blažej Úlehla', 'Starosta', 'sami', 'Kroniku po dědečkovi umí nazpaměť i s chybami.'),
  hlas('skalova', 'Miluše Skálová', 'Hlasatelka stanice', 'sami', 'Devět let ohlašuje spoje, které nejezdí. Bez jediného přeřeknutí.'),
  hlas('horejsi', 'Nela Hořejší', 'Porodní bába konvoje', 'sami', 'Válku považuje za špatně zvolenou dobu.'),
  hlas('linka', 'Noční linka', 'Hlas po půlnoci', 'sami', 'Zdvihne to každému. Na jména se neptá, na počasí ano.'),
  hlas('dvojnik', 'Štěpán Ozvěna', 'Imitátor', 'sami', 'Pětadvacet hlasů a žádný z nich není jeho.'),
  hlas('sbormistr', 'Alois Tenora', 'Sbor osady Sedm Oken', 'sami', 'Diriguje do mikrofonu. Říká, že je to slyšet.'),
  hlas('exekutor', 'Vilém Stach', 'Vykonavatel Prstence', 'jejich', 'Vždycky zaklepe a vždycky se zuje.'),
  hlas('dedic', 'Horymír Lada', 'Spolumajitel flotily', 'sami', 'Podíl zdědil po dědovi, je to jedna dvoutisícina. Opatruje ho v pytlíku.'),
  hlas('babka', 'Ludvika Hromová', 'Poslední dům na stanici', 'sami', 'V zimě jí bylo devatenáct. Půjčené věci si pamatuje všechny.'),
  hlas('zach', 'Ondřej Zach', 'Mluvčí kolonie Dno', 'sami', 'Topenář ve třetí generaci. Ruce si ohřívá i v létě, ze zvyku.'),
])
export const postavaCesty = (id: string): Postava | undefined => LIDE_CESTY[id] ?? POSTAVY[id]

/* ---- Zápis scén ---- */
/** Varga a Reyes jsou ve štábu vždycky. Ostatní, jen když mají ve flotile svaz. */
export const JEN_SE_SVAZEM = ['sip', 'haas', 'roth', 'rook'] as const
type Hrdina = (typeof JEN_SE_SVAZEM)[number]
/** Řekne to hrdina; když tu není, poví totéž po svém štáb. */
const nebo = (kdo: Hrdina, text: string, jiny: string, jinak: string): Replika[] => scena([kdo, text, je(`tu_${kdo}`)], [jiny, jinak, neni(`tu_${kdo}`)])
const jen = (kdo: Hrdina, text: string): Replika[] => scena([kdo, text, je(`tu_${kdo}`)])

/* ---- Navazující řetězy ---- */
const RETEZY: UdalostCesty[] = [
  /* Dluh na futrech: sekyra → futra → kvapilek */
  {
    id: 'sekyra', nazev: 'Na futra', kde: ['stanice', 'cesta'], systemy: [1, 2],
    text: scena(
      ['kvapilova', 'Tankujete, nebo jen koukáte? Za koukání neberu, ale dělá mi to průvan.'],
      ['varga', 'Kolik stojí plná?'],
      ['kvapilova', 'Dvacet oceli. Nebo na futra. Tam píšu ty, co se vrátí zaplatit. Zatím se vrátili tři.'],
      ['varga', 'Z kolika?'],
      ['kvapilova', 'Futra mám dvoje.'],
    ),
    volby: [
      { id: 'hotove', text: 'Zaplatit ocelí', naznak: 'Dvacet oceli a nikdo nás nikde nečeká.', nasledek: { ocel: -20, palivo: 25, mapa: ['miny'] },
        odpoved: scena(['kvapilova', 'Hotově? Tak to dostanete i mapu min. Tu dávám jen lidem, o které bych nerada přišla.']) },
      { id: 'dluh', text: 'Napsat nás na futra', naznak: 'Víc paliva a dneska zadarmo.', nasledek: { palivo: 35, priznaky: { sekyra: true } },
        odpoved: scena(['kvapilova', 'Jméno? Kovárna. S dlouhým á. To se bude v rodině líbit.'], ['varga', 'Proč v rodině?'], ['kvapilova', 'To se jen tak říká.']) },
      { id: 'dal', text: 'Letět dál', naznak: 'Nádrže zůstanou, jak jsou. Ušetříme hodinu.', nasledek: { cas: -1 },
        odpoved: scena(['varga', 'Aspoň nikomu nic nedlužíme.'], ['kvapilova', 'To říkali ti na druhých futrech.']) },
    ],
  },
  {
    id: 'futra', nazev: 'Sestra psala', kde: ['stanice', 'mesic', 'cesta'], po: 'sekyra', kdyz: je('sekyra'),
    text: scena(
      ['kvapil', 'Kovárna? S dlouhým á? Sestra psala. Pětatřicet dílů paliva a průvan.'],
      ['varga', 'Jak to, že její zpráva letěla rychleji než my?'],
      ['kvapil', 'Zprávu nikdo nehonil.'],
      ['kvapil', 'Dejte mi třicet oceli, nebo mi spravte přechodovou komoru. Vrže a já mám malé dítě.'],
    ),
    volby: [
      { id: 'zaplatit', text: 'Zaplatit i s úrokem', naznak: 'Třicet oceli. U sestry to bylo dvacet.', nasledek: { ocel: -30, mapa: ['hlidky'], priznaky: { futraVyrizena: true } },
        odpoved: scena(['kvapil', 'Škrtám vás. A k tomu grátis: hlídky u příštího Majáku střídají v šest a pak se jde na polévku.']) },
      { id: 'odpracovat', text: 'Opravit mu komoru', naznak: 'Tři hodiny práce.', nasledek: { cas: 3, moralka: 4, priznaky: { futraVyrizena: true } },
        odpoved: nebo('haas', 'Komora nevrzala. Vrzala kolébka. Spravil jsem oboje.', 'varga', 'Komora nevrzala. Vrzala kolébka. Spravili jsme oboje.') },
      { id: 'zaprit', text: 'Tvrdit, že jsme jiná Kovárna', naznak: 'Nestojí to nic. Kvapilovi jsou prý tři.', nasledek: { moralka: -4, priznaky: { zapreli: true } },
        odpoved: scena(['varga', 'To bude omyl. My se píšeme s krátkým a.'], ['kvapil', 'Jasně. Napíšu bráchovi, ať vás hledá pod krátkým.']) },
    ],
  },
  {
    id: 'kvapilek', nazev: 'Nejmladší z Kvapilů', kde: ['majak', 'stanice', 'cesta'], po: 'futra', kdyz: je('zapreli'),
    text: scena(
      ['kvapilek', 'Tady obsluha Majáku, Kvapil. Hledám Kovárnu s krátkým a.'],
      ['varga', 'Ten má v ruce páku od průchodu.'],
      ['kvapilek', 'Zavírám v pět. Nebo v šest. Podle toho, co mi řeknete.'],
    ),
    volby: [
      { id: 'vse', text: 'Zaplatit celý dluh', naznak: 'Pětačtyřicet oceli. Rodina si mezitím přirazila.', nasledek: { ocel: -45, moralka: 3, priznaky: { futraVyrizena: true } },
        odpoved: scena(['kvapilek', 'Děkuju. Máma bude ráda. Ta je z nás nejhorší.']) },
      { id: 'zastava', text: 'Nechat mu dvě lodě do zástavy', naznak: 'Dvě lodě. Vrátí je, až zaplatíme.', nasledek: { lode: { kde: 'nejvetsi', o: -2 }, priznaky: { futraVyrizena: true } },
        odpoved: scena(['kvapilek', 'Budu na ně hodný. V pondělí je vždycky umyju.'], ['varga', 'Potvrzení nám napsal na kus futer.']) },
      { id: 'paka', text: 'Vzít si páku sami', naznak: 'Otevřeme si i tak. On ji ale bude držet taky.', nasledek: { cas: 1, moralka: -7 },
        odpoved: scena(['varga', 'Přetahovali se s ním hodinu. Pak se rozbrečel a pustil. Je mu osmnáct.'], ['reyes', 'Popřál nám šťastnou cestu. Asi to má v předpisu.']) },
    ],
  },

  /* Tanker bez pilota: tanker → tanker2 */
  {
    id: 'tanker', nazev: 'Spoj číslo devět', kde: ['vrak', 'pas', 'cesta'], systemy: [1, 2],
    text: scena(
      ['reyes', 'Tanker. Nádrže plné, posádka nikde. A někdo nás z něj zdraví.'],
      ['cisterna', 'Dobrý den. Doprava paliva, spoj devět. Čekám na konvoj. Zpoždění činí devatenáct let.'],
      ['varga', 'Ten konvoj už nepřiletí.'],
      ['cisterna', 'Děkuji za informaci. Počkám. Mohu vás zatím obsloužit? Potřebuji jen podpis příjemce.'],
    ),
    volby: [
      { id: 'vypnout', text: 'Vypnout ho a vzít všechno palivo', naznak: 'Nejvíc paliva. Bude se u toho loučit.', nasledek: { palivo: 35, moralka: -5 },
        odpoved: scena(['cisterna', 'Rozumím. Vypínám topení v kabině řidiče. Nikdo v ní není, jen jsem si zvykl.'], ['varga', 'Podepsala jsem mu to. Čitelně.']) },
      { id: 'konvoj', text: 'Říct mu, že konvoj jsme my', naznak: 'Poletí s námi. Pomalu a zdvořile.', nasledek: { palivo: 15, cas: 1, moralka: 3, svaz: { id: 'cisterna', jmeno: 'Cisterna 9', trida: 'transporty', lodi: 1 }, priznaky: { tankerJede: true } },
        odpoved: scena(['cisterna', 'Vítejte, konvoji. Zařazuji se na konec. Prosím, nepředjíždějte mě vpravo.']) },
      { id: 'podpis', text: 'Podepsat dvacet dílů a nechat ho čekat', naznak: 'Slušný příděl a čisté papíry.', nasledek: { palivo: 20 },
        odpoved: scena(['cisterna', 'Na shledanou. Kdybyste konvoj potkali, vyřiďte mu, že stojím u třetí lampy.'], ['reyes', 'Žádná lampa tu není.']) },
    ],
  },
  {
    id: 'tanker2', nazev: 'Bod čtyři', kde: ['cesta', 'stanice', 'majak'], po: 'tanker', kdyz: je('tankerJede', 'tu_cisterna'),
    text: scena(
      ['reyes', 'Už vím, proč je pořád máme za zády. Cisterna 9 hlásí, kde jsme. Na všech vlnách a s pozdravem.'],
      ['cisterna', 'Bezpečnost provozu, bod čtyři. Bylo by nezodpovědné nesvítit.'],
      ['varga', 'Může hlásit jinou polohu?'],
      ['cisterna', 'Lhát neumím. Pojedu ale, kam mě pošlete. Adresu si neověřuji.'],
    ),
    volby: [
      { id: 'poslat', text: 'Poslat ho na druhý konec systému', naznak: 'Poletí za ním všichni. Daleko nedojede.', nasledek: { cas: -4, moralka: -4, ztrati: 'cisterna', priznaky: { cisternaPryc: true } },
        odpoved: scena(['cisterna', 'Vyrážím na adresu. Děkuji, že jste jeli s námi.'], ['reyes', 'Hlásil polohu ještě tři hodiny. Naposled se omluvil, že bude mít zpoždění.']) },
      { id: 'odpojit', text: 'Odpojit mu vysílačku', naznak: 'Zůstane s námi. Bude ticho.', nasledek: { cas: 1, moralka: -2, palivo: 10 },
        odpoved: nebo('haas', 'Bliká na mě směrovkami. Asi nadává. Slušně.', 'varga', 'Bliká na nás směrovkami. Strojovna to přeložila. Je to prý slušná nadávka.') },
      { id: 'svitit', text: 'Nechat ho svítit', naznak: 'Posádky ho mají rády. Pronásledovatelé taky.', nasledek: { cas: 3, moralka: 6 },
        odpoved: scena(['varga', 'Prozrazuje nás vlastní cisterna a strojovna jí za to pověsila na příď věneček.']) },
    ],
  },

  /* Vrak vlastní lodi: jiskra → vranova */
  {
    id: 'jiskra', nazev: 'Jiskra', kde: ['vrak', 'cesta'], systemy: [1, 2],
    text: scena(
      ['reyes', 'Ten vrak je náš. Fregata Jiskra. V dubnu jsem ji odepsala jako ztracenou.'],
      ['varga', 'Topili jen na jedné palubě a spali tam všichni. Čtrnáct lidí. Stůl mají sklizený.'],
      ['varga', 'Deník končí jedenáct dní po bitvě. Každou hodinu nás volali.'],
      ['reyes', 'Já je slyšela. Zapsala jsem to jako šum.'],
    ),
    volby: [
      { id: 'domu', text: 'Vzít je všechny domů', naznak: 'Tři hodiny. A bude to vědět celá flotila.', nasledek: { cas: 3, moralka: 3, priznaky: { jiskraDoma: true } },
        odpoved: scena(['varga', 'V sešitě už ta jména mám. Opravila jsem u nich datum.'], ['reyes', 'Ten deník nechte u mě, prosím.']) },
      { id: 'munice', text: 'Vzít munici a letět dál', naznak: 'Zásobníky mají plné.', nasledek: { naboje: 20, moralka: -6 },
        odpoved: scena(nebo('roth', 'Nevystřelili ani ránu. Šetřili to pro nás, až přiletíme.', 'varga', 'Nevystřelili ani ránu. V deníku stojí, že to šetří pro nás.'), ['reyes', 'Nechala jsem tam puštěný příjem. Já vím, že je to hloupost.']) },
      { id: 'spalit', text: 'Spálit deník a nikomu nic neříct', naznak: 'Posádky se to nedozví. Štáb ano.', nasledek: { cas: -1, moralka: -2, priznaky: { jiskraZamlcena: true } },
        odpoved: scena(['varga', 'Shořel rychle. Byl to tenký sešit.'], ['reyes', 'Bylo v něm dvě stě šedesát čtyři zápisů. Tak tenký zase nebyl.']) },
    ],
  },
  {
    id: 'vranova', nazev: 'Nepíše', kde: ['stanice', 'planeta', 'mesic', 'cesta'], po: 'jiskra',
    text: scena(
      ['vranova', 'Promiňte, vy máte na boku stejný znak jako Jiskra. Syn na ní dělá radistu. Od jara nepíše.'],
      ['reyes', 'To byl on. Ten, co každou hodinu volal.'],
      ['vranova', 'On vždycky zavolá, když se zdrží. Už od školky.'],
    ),
    volby: [
      { id: 'pravda', text: 'Říct jí všechno, i těch jedenáct dní', naznak: 'Zeptá se, proč nikdo nepřiletěl.', nasledek: { moralka: -5, mapa: ['hlidky'], priznaky: { matkaVi: true } },
        odpoved: scena(['vranova', 'Jedenáct dní. A někdo z vás to slyšel.'], ['reyes', 'Já.'], ['vranova', 'Děkuju, že jste přišla sama. Teď prosím běžte. Vezměte to zadem, vepředu stojí hlídka.']) },
      { id: 'rychle', text: 'Říct jí, že to bylo rychlé', naznak: 'Uleví se jí. Inés ne.', nasledek: { palivo: 15, moralka: -2, priznaky: { matkaKlid: true } },
        odpoved: scena(['vranova', 'To jsem ráda. On by to nevydržel, čekat. To nikdy neuměl.'], ['varga', 'Natankovala nás a nechtěla nic. Inés poděkovala a celou cestu na loď nepromluvila.']) },
      { id: 'zeptame', text: 'Slíbit, že se na něj zeptáme', naznak: 'Nebudeme lhát. Skoro.', nasledek: { moralka: -3, cas: -1, priznaky: { matkaCeka: true } },
        odpoved: scena(['vranova', 'Zeptejte se, prosím. Já tu budu. Bývám tu pořád.']) },
    ],
  },

  /* Černý pasažér: vitek → vitek2 */
  {
    id: 'vitek', nazev: 'Technik ze skladu', kde: ['cesta', 'stanice'], systemy: [1, 2],
    text: scena(
      ['varga', 'Ve skladu torpéd bydlí kluk. Podle drobků asi týden.'],
      ['vitek', 'Je mi šestnáct a jsem technik.'],
      ['varga', 'Je mu deset. Ale to světlo, co od jara blikalo, už nebliká.'],
      ['vitek', 'Máma je v příštím systému. Nebo v tom za ním. Topí na lodi.'],
    ),
    volby: [
      { id: 'vratit', text: 'Vysadit ho na nejbližší stanici', naznak: 'Dvě hodiny. Bude v bezpečí a bude nám to vyčítat.', nasledek: { cas: 2, palivo: 10, moralka: -2 },
        odpoved: scena(['vitek', 'Já vám spravil světlo!'], ['varga', 'Dispečerka ho zapsala do školy a nás natankovala. Bylo ho slyšet až na rampu.']) },
      { id: 'zapsat', text: 'Zapsat ho jako technika', naznak: 'Zůstane na válečné lodi. Se vším, co k tomu patří.', nasledek: { moralka: 5, priznaky: { vitekTu: true } },
        odpoved: nebo('haas', 'Klíč drží správně. Víc po nikom nechci.', 'varga', 'Dostal služební průkaz. Hned se s ním šel legitimovat do strojovny.') },
      { id: 'kuchyn', text: 'Dát ho do kuchyně, než se rozhodne', naznak: 'Hodina na přestěhování. Rozhodnutí počká.', nasledek: { moralka: 2, cas: 1, naboje: 3, priznaky: { vitekTu: true } },
        odpoved: scena(['varga', 'V kuchyni spravil myčku a šel zpátky do skladu. Našel nám tam tři torpéda, o kterých nikdo nevěděl.']) },
    ],
  },
  {
    id: 'vitek2', nazev: 'Co bylo k jídlu', kde: ['cesta', 'majak', 'stanice'], po: 'vitek', kdyz: je('vitekTu'),
    text: scena(
      ['reyes', 'Od nás někdo každý večer vysílá. Půl minuty, slabá anténa, sklad torpéd.'],
      ['vitek', 'To je jenom mámě. Kde jsme a co bylo k jídlu.'],
      ['varga', 'Jeho máma topí na lodi Prstence.'],
      ['vitek', 'Vy jste se neptali, na jaké.'],
    ),
    volby: [
      { id: 'dobrounoc', text: 'Nechat ho říct mámě dobrou noc, naposled', naznak: 'Uslyší to i ti, kdo jdou po nás.', nasledek: { cas: 3, moralka: 5 },
        odpoved: scena(['vitek', 'Mami, byla čočka. Teď budu chvíli zticha, ale nic mi není.'], ['reyes', 'Odpověděla. Celou dobu jen poslouchala a dneska odpověděla.']) },
      { id: 'lhat', text: 'Nadiktovat mu, že letíme jinam', naznak: 'Zabočí špatně. Kluk bude lhát mámě.', nasledek: { cas: -3, moralka: -5 },
        odpoved: scena(['vitek', 'Mami, letíme na druhou stranu. K jídlu byla čočka. Ta čočka je pravda.'], ['reyes', 'Zabočili.']) },
      { id: 'vzit', text: 'Vzít mu vysílačku', naznak: 'Bude ticho.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['varga', 'Položil ji na stůl sám. Ještě ji srovnal podle hrany.']) },
    ],
  },

  /* Hlídka Prstence se stejným problémem: hlidka → hlidka2 */
  {
    id: 'hlidka', nazev: 'Čekárna', kde: ['majak', 'stanice', 'cesta'], systemy: [1, 2],
    text: scena(
      ['vorel', 'Tady hlídka Prstence, Sigrid Vorel. Vyzývám vás, ať se vzdáte. Nebo nám půjčte palivo.'],
      ['varga', 'V tomhle pořadí?'],
      ['vorel', 'To první mám v rozkazu.'],
      ['reyes', 'Osm fregat, motory studené. Stojí tu aspoň týden. Maják se jim nedaří nahodit.'],
    ),
    volby: [
      { id: 'pujcit', text: 'Dát jim palivo a nahodit Maják společně', naznak: 'Osm cizích lodí poletí domů. Třeba i proti nám.', nasledek: { palivo: -15, moralka: 2, mapa: ['hlidky'], priznaky: { hlidkaSpolu: true } },
        odpoved: scena(['vorel', 'Nahlásím, že jste nám utekli. Bude to znít líp oběma.'], ['varga', 'Já píšu: nepřítel zahnán patnácti díly paliva.']) },
      { id: 'vymenit', text: 'Vyměnit palivo za torpéda', naznak: 'Budou se moct hnout, ale ne bránit.', nasledek: { palivo: -10, naboje: 22, priznaky: { hlidkaObchod: true } },
        odpoved: scena(['vorel', 'Berte. A neříkejte, prosím, nikomu, že jsme prázdní. Jsou tu i horší než vy.']) },
      { id: 'zahnat', text: 'Vystřelit, dokud mají studené motory', naznak: 'Laciné vítězství. Nestihnou se ani otočit.', nasledek: { naboje: -8, ocel: 20, moralka: -6, priznaky: { hlidkaStrelba: true } },
        odpoved: nebo('roth', 'Stříleli jsme do čekárny.', 'varga', 'Stříleli jsme do čekárny. Zapisuju to přesně takhle.') },
    ],
  },
  {
    id: 'hlidka2', nazev: 'Znovu Vorel', kde: ['cesta', 'majak', 'stanice'], po: 'hlidka',
    text: scena(
      ['vorel', 'Tady Vorel. Mám rozkaz vás zastavit. Moje věže budou mít ještě šest hodin poruchu. Víc neumím.', je('hlidkaSpolu')],
      ['varga', 'Co vás to bude stát?', je('hlidkaSpolu')],
      ['vorel', 'To se dozvím doma.', je('hlidkaSpolu')],
      ['vorel', 'Tady Vorel. Stojím vám v cestě a nemám čím střílet. Víme to jen vy a já.', je('hlidkaObchod')],
      ['reyes', 'Za ní letí někdo, kdo čím střílet má. A ptá se jí, na co čeká.', je('hlidkaObchod')],
      ['vorel', 'Čtyři lodě. Měli jsme je zaparkované.', je('hlidkaStrelba')],
      ['reyes', 'Letí za námi a hlásí, kam míříme. Nestřílí. Jen to pořád hlásí.', je('hlidkaStrelba')],
    ),
    volby: [
      { id: 'proletet', text: 'Proletět kolem ní a poděkovat', naznak: 'Získáme náskok. Ona dostane otázky.', kdyz: je('hlidkaSpolu'), nasledek: { cas: -3, priznaky: { vorelPorucha: true } },
        odpoved: scena(['reyes', 'Volají ji shora. Říká, že má poruchu. Říká to už popáté a pokaždé pomaleji.']) },
      { id: 'pribrat', text: 'Nabídnout jí, ať letí s námi', naznak: 'Osm fregat navíc. Domů už se nevrátí.', kdyz: je('hlidkaSpolu'), nasledek: { cas: 1, moralka: -2, svaz: { id: 'cekarna', jmeno: 'Čekárna', trida: 'fregaty', lodi: 8, zkusenost: 1 }, priznaky: { vorelSNami: true } },
        odpoved: scena(['vorel', 'Nejsem zběh. Jen letím stejným směrem. Zapište to takhle.'], ['varga', 'Zapsáno. Když přišla na oběd, půlka jídelny vstala a půlka odešla.']) },
      { id: 'vratit', text: 'Vrátit jí část torpéd', naznak: 'Bude se mít čím bránit. Vlastním i nám.', kdyz: je('hlidkaObchod'), nasledek: { naboje: -12, cas: -2, moralka: 3 },
        odpoved: scena(['vorel', 'Výrobní čísla musím překontrolovat. Všechna a dvakrát. Dvě hodiny se od nich nehnu.']) },
      { id: 'tesne', text: 'Proletět těsně kolem ní', naznak: 'Ona nevystřelí. Ti za ní ano.', kdyz: je('hlidkaObchod'), nasledek: { cas: -1, lode: { kde: 'nejvetsi', o: -2 } },
        odpoved: scena(['varga', 'Dvě lodě. Vorel si stoupla mezi nás a ty druhé. Tvrdí, že jen špatně zatočila.']) },
      { id: 'dokoncit', text: 'Otočit se a dokončit to', naznak: 'Hlášení přestanou.', kdyz: je('hlidkaStrelba'), nasledek: { naboje: -12, cas: -1, moralka: -7 },
        odpoved: scena(['reyes', 'Už nic nehlásí.']) },
      { id: 'omluva', text: 'Zavolat jí, že to byla chyba', naznak: 'Nic to nespraví.', kdyz: je('hlidkaStrelba'), nasledek: { cas: 2, moralka: 2 },
        odpoved: scena(['vorel', 'Ano. Byla.'], ['varga', 'Letí za námi dál. Ale zhasla reflektor.']) },
    ],
  },

  /* Dáma po drátě: pumr → betuse */
  {
    id: 'pumr', nazev: 'Jsem na tahu', kde: ['majak', 'cesta'], systemy: [1, 2],
    text: scena(
      ['pumr', 'Pustím vás, hned jak dohraju. Jsem na tahu od středy.'],
      ['varga', 'S kým hrajete?'],
      ['pumr', 'S Bětuší z vedlejšího Majáku. Dáma po drátě. Vede o dvě partie a dělá, že o tom neví.'],
      ['pumr', 'Jenže mi spadlo spojení. Vezměte jí ten tah s sebou a máte to bez fronty.'],
    ),
    volby: [
      { id: 'vzit', text: 'Vzít tah s sebou', naznak: 'Jeden papírek. Bětuše je při cestě.', nasledek: { cas: -1, priznaky: { tah: true } },
        odpoved: scena(['pumr', 'F6 na E5. Nečtěte to nahlas. Bětuše má uši všude.']) },
      { id: 'zahrat', text: 'Sednout si a zahrát si s ním', naznak: 'Dvě hodiny. Posádky by si daly říct.', nasledek: { cas: 2, moralka: 6 },
        odpoved: scena(['varga', 'Prohráli jsme. Celý štáb, popořadě.'], ['pumr', 'Přijďte zas. Kdykoli. Zítra mám třeba volno.']) },
      { id: 'zamek', text: 'Otevřít si násilím', naznak: 'Zámek vydrží minutu.', nasledek: { cas: -2, moralka: -4 },
        odpoved: scena(['pumr', 'Nemuseli jste to lámat. Já bych vás pustil. Chtěl jsem jen, aby tu se mnou chvíli někdo čekal.']) },
    ],
  },
  {
    id: 'betuse', nazev: 'Vede o dvě partie', kde: ['majak', 'stanice', 'cesta'], po: 'pumr', kdyz: je('tah'),
    text: scena(
      ['reyes', 'Vedlejší Maják odpovídá, ale je to automat. Obsluha umřela před šesti lety. Srdce.'],
      ['varga', 'Tak kdo s ním hraje tu dámu?'],
      ['reyes', 'Ten automat. Naučila ho to, aby Olda nečekal, kdyby se zdržela u kotle.'],
    ),
    volby: [
      { id: 'rict', text: 'Zavolat Pumrovi pravdu', naznak: 'Má na ni právo. Je tam sám.', nasledek: { cas: 1, moralka: -3, mapa: ['hlidky'], priznaky: { pumrVi: true } },
        odpoved: scena(['pumr', 'Já to vím. Bětuše by nikdy netáhla na E3.'], ['pumr', 'Dejte tomu automatu ten tah. Nerad bych, aby čekal.']) },
      { id: 'predat', text: 'Předat tah automatu a mlčet', naznak: 'Partie poběží dál.', nasledek: { moralka: 2, priznaky: { pumrHraje: true } },
        odpoved: scena(['reyes', 'Táhl hned. A připsal: zase dlouho přemýšlíš, Oldo.']) },
      { id: 'srna', text: 'Nechat tu někoho, kdo umí dámu', naznak: 'Přijdeme o loď a dobrého člověka. Maják bude mít obsluhu.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, cas: -2, moralka: 3, priznaky: { srna: true } },
        odpoved: scena(['varga', 'Přihlásil se desátník Srna. Umí dámu i topení. Zeptal se jen, kdo je na tahu.']) },
    ],
  },

  /* Čluny Prstence: cluny → topici */
  {
    id: 'cluny', nazev: 'Špatná vlna', kde: ['cesta', 'pas', 'vrak'], systemy: [1, 2],
    text: scena(
      ['reyes', 'Čtyři záchranné čluny Prstence, jednatřicet lidí. Volají vlastní, jenže na špatné vlně.'],
      ['varga', 'Vzduchu mají na devět hodin. Ptají se, jestli jsme jejich.'],
      jen('roth', 'Devět hodin, když nikdo nebude mluvit. Já to počítal.'),
    ),
    volby: [
      { id: 'nabrat', text: 'Nabrat je', naznak: 'Hodina a jednatřicet krků navíc.', nasledek: { cas: 1, moralka: 3, priznaky: { zajatci: true } },
        odpoved: scena(['varga', 'Nastupují po jednom a utírají si boty. Rohožku si k tomu přinesli vlastní.']) },
      { id: 'preladit', text: 'Zavolat Prstenec, ať si pro ně přiletí', naznak: 'Přiletí si. A uvidí, kde jsme.', nasledek: { cas: 3, moralka: 5 },
        odpoved: scena(['reyes', 'Poděkovali. Pak začali nabíjet věže. V tomhle pořadí, to se jim musí nechat.']) },
      { id: 'dal', text: 'Letět dál', naznak: 'Neztratíme nic. Vzduchu mají na devět hodin.', nasledek: { cas: -1, moralka: -7 },
        odpoved: scena(['reyes', 'Přelaďuju jinam. Už deset minut přelaďuju jinam.']) },
    ],
  },
  {
    id: 'topici', nazev: 'Jednadvacet stupňů', kde: ['cesta', 'stanice', 'mesic'], po: 'cluny', kdyz: je('zajatci'),
    text: scena(
      ['varga', 'Zajatci nám bez dovolení opravili topení. Na třetí palubě je jednadvacet stupňů.'],
      ['arne', 'Nedalo se na to dívat. Promiňte. Vy tu trubku držíte provázkem.'],
      ['varga', 'A ptají se, co s nimi bude.'],
    ),
    volby: [
      { id: 'pustit', text: 'Dát jim člun a pustit je', naznak: 'Stojí to palivo. Znají naše paluby i tu trubku.', nasledek: { palivo: -6, moralka: 4, mapa: ['hlidky', 'miny'] },
        odpoved: scena(['arne', 'Ventil na trojce nedotahujte. A tady máte nakreslené, kde stojíme. Teda kde jsme stáli.']) },
      { id: 'mytne', text: 'Vyměnit je za volný průlet', naznak: 'Čtyři hodiny náskoku. Zaplatíme lidmi.', nasledek: { cas: -4, moralka: -4 },
        odpoved: scena(['reyes', 'Prstenec souhlasil hned. Na podmínky se nezeptali. Jen na jména.']) },
      { id: 'nechat', text: 'Nechat si je na topení', naznak: 'Umějí to líp než my. Domů pojedou, až pojedeme my.', nasledek: { ocel: 20, moralka: -1, priznaky: { topiciTu: true } },
        odpoved: scena(['arne', 'Na jak dlouho?'], ['varga', 'Dočasně.'], ['arne', 'Aha. To slovo u nás známe.']) },
    ],
  },

  /* Čočka: kuchyn → cocka */
  {
    id: 'kuchyn', nazev: 'Devatenáctý den', kde: ['cesta', 'stanice'], systemy: [1, 2],
    text: scena(
      ['moucka', 'Kuchyň stávkuje! Devatenáctý den čočka. Já už se na ni nemůžu dívat a ona na mě taky ne.'],
      ['varga', 'Máme jí čtyřicet tun. Chtěli jsme čtyři. Někomu ujela ruka.'],
      ['moucka', 'Dveře jsou zatarasené zmrzlými bochníky. Nezkoušejte to.'],
    ),
    volby: [
      { id: 'sklad', text: 'Otevřít admirálské zásoby', naznak: 'Jedna pořádná večeře za osm oceli. Čočka zůstane.', nasledek: { ocel: -8, moralka: 8, priznaky: { cocka: true } },
        odpoved: scena(['varga', 'Byla svíčková. Barikádu snědli jako přílohu.']) },
      { id: 'vyhodit', text: 'Vyhodit čočku z přechodové komory', naznak: 'Velká úleva a velká stopa.', nasledek: { moralka: 5, cas: 1 },
        odpoved: scena(['moucka', 'Sbohem. Nebylo to tebou.'], ['reyes', 'Táhne se za námi na půl minuty letu. Kdo nás dosud neviděl, ten nás vidí.']) },
      { id: 'rozkaz', text: 'Nařídit čočku', naznak: 'Nestojí to nic. V jídelně bude ticho.', nasledek: { moralka: -6, cas: -1, priznaky: { cocka: true } },
        odpoved: scena(['moucka', 'Rozkaz beru na vědomí. Koření bude na žádost. Písemnou.']) },
    ],
  },
  {
    id: 'cocka', nazev: 'Něco, co klíčí', kde: ['planeta', 'mesic', 'stanice', 'cesta'], po: 'kuchyn', kdyz: je('cocka'),
    text: scena(
      ['zelinkova', 'Nemáte něco na setí? Tři roky nám nevzešlo nic. Stačí cokoli, co klíčí.'],
      ['varga', 'Čtyřicet tun čočky a někdo o ni stojí. Dejte mi chvilku, chci si to užít.'],
      ['moucka', 'Neříkejte jí, jak chutná.'],
    ),
    volby: [
      { id: 'darovat', text: 'Dát jim ji všechnu', naznak: 'Zadarmo. Vykládání potrvá hodinu.', nasledek: { cas: 1, moralka: 8, priznaky: { cockaZaseta: true } },
        odpoved: scena(['varga', 'Moučka u toho plakal. Tvrdí, že z cibule. Cibuli nemáme měsíc.']) },
      { id: 'palivo', text: 'Vyměnit ji za palivo', naznak: 'Mají ho málo a řeknou, že dost.', nasledek: { palivo: 25, moralka: -3, priznaky: { cockaZaseta: true } },
        odpoved: scena(['zelinkova', 'To je v pořádku. V zimě se stejně stahujeme všichni do jednoho domu.']) },
      { id: 'pul', text: 'Půlku si pro jistotu nechat', naznak: 'Něco dáme, něco dostaneme.', nasledek: { palivo: 10, moralka: -1, priznaky: { cockaZaseta: true } },
        odpoved: scena(['moucka', 'Pro jistotu čeho?']) },
    ],
  },
]

/* ---- Odemykané události: příznak nastaví trvalý postup ---- */
const ODEMYKANE: UdalostCesty[] = [
  {
    id: 'linka', nazev: 'Noční linka', kde: ['cesta', 'stanice', 'vrak'], kdyz: je('odemceno_hlasy'),
    text: scena(
      ['reyes', 'Mezi jednou a druhou v noci tu někdo vysílá poradnu. Volají tam naši. A jejich taky.'],
      ['linka', 'Dobrý večer, Noční linka. Zbraně neřešíme. Co vás trápí?'],
      ['varga', 'Včera hodinu radili někomu, kdo nemůže spát kvůli tomu, že honí nás.'],
    ),
    volby: [
      { id: 'volat', text: 'Nechat posádky volat', naznak: 'Vyspí se líp. Druhá strana uslyší, odkud volají.', nasledek: { cas: 2, moralka: 9 },
        odpoved: scena(['reyes', 'Volalo dvacet šest lidí. Skoro všichni chtěli vědět, jestli mají na druhé straně taky čočku.']) },
      { id: 'poslouchat', text: 'Jen poslouchat, co říkají ti druzí', naznak: 'Kdo si stěžuje, řekne i kde stojí.', nasledek: { moralka: -3, mapa: ['hlidky'] },
        odpoved: scena(['varga', 'Jejich hlídka u Majáku má mokré boty a tchyni. Víc jsem poslouchat nechtěla.']) },
      { id: 'pocasi', text: 'Poprosit Linku o falešné hlášení', naznak: 'Věří jí všichni. Zatím.', nasledek: { cas: -4, moralka: -6 },
        odpoved: scena(['linka', 'Dobře. Řeknu jim, že jste letěli zpátky.'], ['reyes', 'Zítra v jednu už nevysílala.']) },
    ],
  },
  {
    id: 'dvojnik', nazev: 'Docela rozumné rozkazy', kde: ['cesta', 'stanice'], kdyz: je('odemceno_hlasy'),
    text: scena(
      ['reyes', 'Někdo na naší vlně vydává rozkazy vaším hlasem.'],
      ['varga', 'Jsou docela rozumné. Dva už jsme splnili.'],
      ['dvojnik', 'Omlouvám se. Umím pětadvacet hlasů a nikdo mě tu nemá komu pustit.'],
    ),
    volby: [
      { id: 'najmout', text: 'Najmout ho', naznak: 'Deset oceli. Bude vydávat rozkazy cizím.', nasledek: { ocel: -10, cas: -3, moralka: 1 },
        odpoved: scena(['reyes', 'Řekl jim hlasem jejich velitele, ať se vyspí. Poslechli okamžitě.']) },
      { id: 'vecer', text: 'Udělat s ním večer pro posádky', naznak: 'Dvě hodiny. Dojde i na štáb.', nasledek: { cas: 2, moralka: 9 },
        odpoved: scena(['varga', 'Mě předváděl čtvrt hodiny. Smáli se u toho až moc ochotně.']) },
      { id: 'umlcet', text: 'Zabavit mu vysílačku', naznak: 'Rozkazy bude zase dávat jen jeden člověk.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['dvojnik', 'Berte. Mám ještě pusu.'], ['varga', 'Tu poslední větu řekl mým hlasem.']) },
    ],
  },
  {
    id: 'sbor', nazev: 'Chybí nám bas', kde: ['cesta', 'planeta', 'mesic', 'stanice'], kdyz: je('odemceno_hlasy'),
    text: scena(
      ['sbormistr', 'Tady sbor osady Sedm Oken. Zpíváme po drátě, každý ze svého domu. Neměli byste bas?'],
      ['varga', 'Kolik vás zpívá?'],
      ['sbormistr', 'Šest. Dřív sedm. Ten bas bydlel nejdál a na jaře mu přestalo svítit okno.'],
    ),
    volby: [
      { id: 'zazpivat', text: 'Zazpívat s nimi, celá flotila', naznak: 'Dvě hodiny. Basů máme dost.', nasledek: { cas: 2, moralka: 9 },
        odpoved: scena(['reyes', 'Tisíc osm set lidí a nikdo neznal druhou sloku. Osada nám ji předříkávala.']) },
      { id: 'dojit', text: 'Zaletět k tomu sedmému oknu', naznak: 'Hodina. Někdo se tam podívat má.', nasledek: { cas: 1, moralka: -2, ocel: 14 },
        odpoved: scena(['varga', 'Odešel v noci ve spánku. Pohřbili jsme ho. Sbor nám za to poslal jeho nářadí a jednu stranu not.']) },
      { id: 'dal', text: 'Popřát jim hodně štěstí', naznak: 'Neztratíme nic.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['reyes', 'Zpívají dál. Když přijde na bas, vždycky tři vteřiny počkají.']) },
    ],
  },
  {
    id: 'vykonavatel', nazev: 'Přiměřený předmět', kde: ['cesta', 'stanice', 'majak'], kdyz: je('odemceno_dluhy'),
    text: scena(
      ['exekutor', 'Vykonavatel Stach, dobrý den. Přišel jsem zabavit jeden předmět. Můžu se zout?'],
      ['varga', 'Jste sám na člunu proti celé flotile.'],
      ['exekutor', 'Ano. Předpis říká jeden vykonavatel a přiměřený předmět. Vybral jsem ten kávovar.'],
    ),
    volby: [
      { id: 'kavovar', text: 'Vydat mu kávovar', naznak: 'Hned odletí a řekne svým, že jste zaplatili.', nasledek: { cas: -3, moralka: -7 },
        odpoved: scena(['exekutor', 'Tady je potvrzení. Splaceno: jedna miliontina.'], ['varga', 'Zarámovala jsem ho. Visí tam, kde stál kávovar.']) },
      { id: 'ocel', text: 'Zaplatit ocelí', naznak: 'Patnáct oceli. Kávovar zůstane.', nasledek: { ocel: -15, moralka: 4 },
        odpoved: scena(['exekutor', 'Děkuji. Jste první, kdo zaplatil. Nevím teď, co se dělá dál.']) },
      { id: 'vyprovodit', text: 'Vyprovodit ho ven', naznak: 'Nic nedostane. Jenže on si to zapíše.', nasledek: { cas: 2, moralka: 2 },
        odpoved: scena(['varga', 'Odešel slušně a boty si obul až venku. Za hodinu jich přiletělo dvanáct. Ti už se nezouvali.']) },
    ],
  },
  {
    id: 'podil', nazev: 'Jedna dvoutisícina', kde: ['stanice', 'planeta', 'mesic', 'cesta'], kdyz: je('odemceno_dluhy'),
    text: scena(
      ['dedic', 'Dobrý den. Děda si v roce 2299 koupil podíl na téhle flotile. Patří mi z ní jedna dvoutisícina.'],
      ['varga', 'Ten papír je pravý. Rada je tenkrát prodávala, když neměla na šrouby.'],
      ['dedic', 'Nic nechci. Jen bych rád viděl, co mi patří.'],
    ),
    volby: [
      { id: 'ukazat', text: 'Provést ho', naznak: 'Dvě hodiny a hodně schodů.', nasledek: { cas: 2, moralka: 6 },
        odpoved: scena(['varga', 'Spočítali jsme mu to na jedny dveře ve skladu. Pohladil je a poprosil, ať se nebouchají.']) },
      { id: 'vykoupit', text: 'Vykoupit ten podíl zpátky', naznak: 'Dvanáct oceli. Má prý plnou garáž paliva.', nasledek: { ocel: -12, palivo: 20 },
        odpoved: scena(['dedic', 'Tak dobře. Děda říkal, ať to držím, že to jednou poletí nahoru.']) },
      { id: 'nabor', text: 'Vysvětlit mu, že majitel ručí i za dluhy', naznak: 'Přestane se ptát. A něco dá.', nasledek: { ocel: 16, moralka: -5 },
        odpoved: scena(['dedic', 'Aha. A kolik dělá jedna dvoutisícina?'], ['varga', 'Zaplatil hned a v drobných.']) },
    ],
  },
  {
    id: 'mouka', nazev: 'Půjčená mouka', kde: ['stanice', 'mesic', 'planeta', 'cesta'], kdyz: je('odemceno_dluhy'),
    text: scena(
      ['babka', 'Vy letíte k těm ze Saturnu? Dlužím jim pytel mouky. Půjčili mi ho v zimě, než sami neměli.'],
      ['varga', 'Paní Hromová, my s nimi máme válku.'],
      ['babka', 'Já ne. Tak kdo to vezme?'],
    ),
    volby: [
      { id: 'dorucit', text: 'Doručit ji', naznak: 'Dvě hodiny a bílá vlajka z ubrusu.', nasledek: { cas: 2, moralka: 5, mapa: ['hlidky'] },
        odpoved: scena(['reyes', 'Převzali ji. Podepsali. A řekli nám, kudy zpátky, ať na nás jejich hlídky nestřílejí, dokud neseme mouku.']) },
      { id: 'upect', text: 'Vzít ji a upéct z ní chleba', naznak: 'Posádky chleba neviděly měsíc. Paní Hromová to neuvidí.', nasledek: { moralka: 4, priznaky: { moukaSnedena: true } },
        odpoved: scena(['varga', 'Nejlepší chleba za celou cestu. Nikdo neřekl z čeho a nikdo si nepřidal.']) },
      { id: 'odmitnout', text: 'Říct jí, že to nejde', naznak: 'Palivo nám dá i tak.', nasledek: { palivo: 12, moralka: -4 },
        odpoved: scena(['babka', 'Nevadí. Já ji tu mám připravenou. Každý rok kupuju čerstvou.']) },
    ],
  },
]

/* ---- Samostatné události ---- */
const JEDNOTLIVE: UdalostCesty[] = [
  {
    id: 'svatba', nazev: 'Dnes v šest', kde: ['cesta', 'stanice'],
    text: scena(
      ['varga', 'Poručík Kos a strojnice Vaňková se berou. Dnes v šest. Zvou všechny.'],
      ['reyes', 'Od března si volají po služební vlně. Měla jsem to hlásit. Měla jsem to hlásit dvě stě třikrát.'],
      ['varga', 'Slouží každý na jiné lodi. Aby stáli vedle sebe, musíme zpomalit.'],
    ),
    volby: [
      { id: 'zpomalit', text: 'Zpomalit', naznak: 'Tři hodiny náskoku za jeden večer.', nasledek: { cas: 3, moralka: 12, priznaky: { svatba: true } },
        odpoved: scena(['varga', 'Kytici svázali z kabelů. Chytila jsem ji já. Nechci o tom mluvit.']) },
      { id: 'radiem', text: 'Oddat je rádiem za letu', naznak: 'Nestojí to nic. Líbat se budou jindy.', nasledek: { moralka: 5, priznaky: { svatba: true } },
        odpoved: scena(['reyes', 'Řekli to oba naráz. Jsou od sebe půl světelné vteřiny, takže jeden musel začít dřív. Neřekli mi který.']) },
      { id: 'doma', text: 'Odložit to, až budeme doma', naznak: 'Rozumné.', nasledek: { cas: -1, moralka: -5 },
        odpoved: scena(['varga', 'Vaňková řekla, že chápe. Kos se zeptal, kolikátého to asi bude.']) },
    ],
  },
  {
    id: 'kasel', nazev: 'Každých čtyřicet vteřin', kde: ['cesta', 'pas', 'vrak'],
    text: scena(
      ['reyes', 'Nouzové volání. Žena, dvě děti, dochází jim vzduch. Každých čtyřicet vteřin zakašle. Pokaždé stejně.'],
      ['varga', 'Nahrávka.'],
      ['reyes', 'Nahrávka. Ale ten kašel je opravdový. Nevím jen, ze kterého roku.'],
    ),
    volby: [
      { id: 'past', text: 'Přiletět do pasti odjinud, než čekají', naznak: 'Někdo tam čeká potmě. Má plné sklady a nabito.', nasledek: { naboje: -12, ocel: 32, lode: { kde: 'nejvetsi', o: -2 } },
        odpoved: scena(['varga', 'Lupiči, pět lodí. Nahrávku koupili na trhu. Kdo na ní je, nevědí a nikdy se neptali.']) },
      { id: 'mlcet', text: 'Proletět a neodpovídat', naznak: 'Je to skoro jistě past.', nasledek: { cas: -1, moralka: -4 },
        odpoved: scena(['reyes', 'Skoro.']) },
      { id: 'odpovedet', text: 'Odpovědět jim vlastní nahrávkou', naznak: 'Inés má jednu připravenou.', nasledek: { cas: 1, moralka: 4 },
        odpoved: scena(['reyes', 'Pustila jsem jim loňské hlášení flotily. Bylo nás tam čtyři sta.'], ['varga', 'Lupiči zhasli a letí pryč. Kašel jede dál.']) },
    ],
  },
  {
    id: 'susenky', nazev: 'Jídlo máme', kde: ['cesta', 'stanice', 'majak'],
    text: scena(
      ['reyes', 'Nákladní člun, sto čtyřicet lidí. Letí z ledových dolů, tam přestali topit.'],
      ['burianova', 'Jídlo nepotřebujeme, byl to sklad. Máme devět tun sušenek. Nemáme motor.'],
      ['varga', 'Spočítala jsem místa. Vejdou se, když si nikdo nebude chtít sednout.'],
    ),
    volby: [
      { id: 'vzit', text: 'Vzít je na palubu', naznak: 'Sto čtyřicet lidí, hodina a trochu paliva.', nasledek: { cas: 1, palivo: -5, moralka: 4, priznaky: { nalodeni: true } },
        odpoved: scena(['burianova', 'Kam letíme?'], ['varga', 'Domů.'], ['burianova', 'Ke komu domů?'], ['varga', 'To se ještě uvidí.']) },
      { id: 'motor', text: 'Dát jim motor z jedné naší lodi', naznak: 'Oni poletí. Jedna naše loď už ne.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, moralka: 3 },
        odpoved: nebo('haas', 'Dal jsem jim ten z osmičky. A řekl jim, jak se jmenuje.', 'varga', 'Dostali ten z osmičky. Posádka mu na kryt napsala, ať se nestydí.') },
      { id: 'smer', text: 'Ukázat jim cestu na stanici', naznak: 'Neztratíme nic. Poletí devět dní na setrvačnost.', nasledek: { cas: -1, moralka: -6 },
        odpoved: scena(['burianova', 'Devět dní. Topení nám vydrží šest, ale to už budeme blízko.']) },
    ],
  },
  {
    id: 'domky', nazev: 'Klíč pod rohožkou', kde: ['planeta', 'mesic', 'stanice'],
    text: scena(
      ['varga', 'Šedesát domků a nikde nikdo. Na stolech prostřeno. Klíče mají pod rohožkou.'],
      ['varga', 'Na tabuli stojí: Vrátíme se po zimě. Rok nenapsali.'],
      nebo('haas', 'Kotel jede sám. Dvanáct let. Nikdo mu neřekl, že už může přestat.', 'reyes', 'Kotel jede sám. Dvanáct let hlásí každé ráno teplotu a nikdo to neodhlásil.'),
    ),
    volby: [
      { id: 'kotel', text: 'Vypnout kotel a vzít palivo', naznak: 'Třicet dílů. Domky do rána vymrznou.', nasledek: { palivo: 30, moralka: -5 },
        odpoved: nebo('haas', 'Řekl jsem mu to.', 'varga', 'Ještě hodinu tikal, jak chladl. Strojníci u něj stáli s čepicí v ruce.') },
      { id: 'prespat', text: 'Přespat v domcích', naznak: 'Čtyři hodiny v opravdových postelích.', nasledek: { cas: 4, moralka: 12 },
        odpoved: scena(['varga', 'Ráno po sobě ustlali. Všech šedesát domků. Nařízené to neměli.']) },
      { id: 'listek', text: 'Vzít nářadí a nechat lístek', naznak: 'Trochu oceli a podpis.', nasledek: { ocel: 16 },
        odpoved: scena(['varga', 'Napsala jsem: Vrátíme po válce. Rok jsem radši vynechala taky.']) },
    ],
  },
  {
    id: 'heslo', nazev: 'Heslo', kde: ['mesic', 'cesta'],
    text: scena(
      ['chalupa', 'Stát! Ledová stanice Rady, sedm lidí. Heslo?'],
      ['varga', 'Od kdy ho máte?'],
      ['chalupa', 'Od roku 2322. Nikdo nepřiletěl, tak se neměnilo.'],
      ['reyes', 'Oni nevědí, že je válka.'],
      ['chalupa', 'Jaká válka?'],
    ),
    volby: [
      { id: 'rict', text: 'Říct jim to a nabrat led', naznak: 'Palivo bude. Večer budou mít těžký.', nasledek: { palivo: 24, cas: 1, moralka: -2 },
        odpoved: scena(['chalupa', 'S Prstencem? Vždyť si s nimi každé Vánoce posíláme přání.'], ['varga', 'I loni?'], ['chalupa', 'Loni poslali dvě.']) },
      { id: 'hadat', text: 'Zkusit heslo uhodnout', naznak: 'Sedm lidí v ledu. Kolik hesel je mohlo napadnout.', nasledek: { palivo: 14, moralka: 4 },
        odpoved: scena(['varga', 'Zkusila jsem „teplo“.'], ['chalupa', 'Proboha. To už to víte všichni?']) },
      { id: 'vzit', text: 'Vzít je s sebou', naznak: 'Dvě hodiny balení. Nářadí mají dobré.', nasledek: { cas: 2, ocel: 18, moralka: 3 },
        odpoved: scena(['chalupa', 'Hned jsme tam, jen zhasnu. Devatenáct let. A já zrovna objednal novou lampu.']) },
    ],
  },
  {
    id: 'clo', nazev: 'Něco k proclení', kde: ['majak', 'stanice'],
    text: scena(
      ['zavora', 'Dobrý den, celní závora číslo dvě. Máte něco k proclení?'],
      ['varga', 'Válečnou flotilu.'],
      ['zavora', 'Rozumím. Dárek, vzorek, nebo osobní potřeba?'],
    ),
    volby: [
      { id: 'potreba', text: 'Osobní potřeba', naznak: 'Formulář má sedm listů.', nasledek: { cas: 1, moralka: 4 },
        odpoved: scena(['varga', 'Ptala se, kolik nás je v domácnosti. Řekla jsem dva tisíce. Prošlo to.'], ['zavora', 'Přeji příjemné používání.']) },
      { id: 'vzorek', text: 'Vzorek bez ceny', naznak: 'Rychlé. Vzorek se nechává na přepážce.', nasledek: { cas: -2, lode: { kde: 'nejvetsi', o: -1 } },
        odpoved: scena(['zavora', 'Děkuji. Vzorek bude zařazen do sbírky.'], ['varga', 'Vzala si celou loď. Posádku nám vrátila s účtenkou.']) },
      { id: 'ustrelit', text: 'Závoru ustřelit', naznak: 'Taky rychlé. A hlasité.', nasledek: { naboje: -6, cas: -1, moralka: 1 },
        odpoved: scena(['zavora', 'Děkuji za zpětnou vazbu. Vaši spokojenost hodnotím jako nízkou.']) },
    ],
  },
  {
    id: 'spanek', nazev: 'Čtyřicet hodin', kde: ['cesta'],
    text: scena(
      ['varga', 'Pilot ráno přistál na cizí lodi. Nasnídal se tam a šel si lehnout. Nikdo nic nepoznal, ani on.'],
      ['varga', 'Posádky jsou vzhůru čtyřicet hodin. Já taky. Před chvílí jsem pozdravila skříň.'],
      ['reyes', 'To jsem byla já.'],
    ),
    volby: [
      { id: 'spat', text: 'Vypnout motory a spát', naznak: 'Čtyři hodiny ticha. Náskok se zkrátí.', nasledek: { cas: 4, moralka: 10 },
        odpoved: scena(['varga', 'Spí celá flotila. Hlídku drží kuchař. S naběračkou.']) },
      { id: 'kava', text: 'Vydat poslední kávu', naznak: 'Do večera to vydrží. Pak už nebude co vydat.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['varga', 'Káva došla. Poslední hrnek nesl kuchař přes celou loď a všichni se za ním otáčeli.']) },
      { id: 'dal', text: 'Přidat, ať to máme za sebou', naznak: 'Získáme dvě hodiny. Někdo usne u řízení.', nasledek: { cas: -2, lode: { kde: 'nejvetsi', o: -2 } },
        odpoved: scena(['varga', 'Dvě lodě do sebe ťukly a dál nepoletí. Posádky jsou v pořádku. Jedna to zaspala.']) },
    ],
  },
  {
    id: 'horlivost', nazev: 'Horlivost', kde: ['cesta', 'stanice'],
    text: scena(
      nebo('haas', 'Na Horlivosti leze teplota reaktoru nahoru a já nevím proč. Šedesát lidí. Dejte mi dvě hodiny.', 'varga', 'Na Horlivosti leze teplota reaktoru nahoru. Šedesát lidí. Strojníci chtějí dvě hodiny.'),
      ['reyes', 'Kapitán hlásí, že je u nich příjemně. To není dobře. Nikdy u nich příjemně nebylo.'],
    ),
    volby: [
      { id: 'opravit', text: 'Dát strojníkům ty dvě hodiny', naznak: 'Celá flotila bude stát kolem a dívat se.', nasledek: { cas: 2, moralka: 4 },
        odpoved: nebo('haas', 'Drží. Spálila mi ruku a pak se omluvila. Slyšel jsem to.', 'varga', 'Drží. Jedna spálená ruka a jeden strojník tvrdí, že se mu loď omluvila.') },
      { id: 'opustit', text: 'Posádku pryč a loď nechat být', naznak: 'Jistota. O jednu loď míň.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, moralka: -1 },
        odpoved: scena(['varga', 'Kapitán šel poslední a ještě se vrátil. Pro lodní zvonek. Má ho pod kabátem a cinká.']) },
      { id: 'rozebrat', text: 'Rychle ji rozebrat na díly', naznak: 'Pětadvacet oceli. Posádka bude u toho.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, ocel: 25, moralka: -4 },
        odpoved: scena(['varga', 'Rozdali jsme ji po kusech. Kormidlo chtěly čtyři lodě, topení žádná.']) },
    ],
  },
  {
    id: 'straka', nazev: 'Žádost o propuštění', kde: ['planeta', 'stanice', 'mesic'],
    text: scena(
      ['hruby', 'Dole mi žije žena. Čtrnáct měsíců si myslí, že jsem mrtvý. Žádám o propuštění. I s lodí, jestli to jde.'],
      ['varga', 'Nejde to. Ale je první, kdo se zeptal.'],
      ['reyes', 'Poslouchá nás celá jeho posádka. A šest dalších lodí.'],
    ),
    volby: [
      { id: 'slodi', text: 'Pustit ho i se Strakou', naznak: 'O loď míň. Ostatní si spočítají, kdo jim kde žije.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, moralka: 3 },
        odpoved: scena(['reyes', 'Zazvonil u dveří a nechal zapnutý mikrofon. Vypnula jsem ho. Do tohohle nám nic není.']) },
      { id: 'sam', text: 'Pustit jen jeho. Loď letí dál', naznak: 'Hodina na předání velení.', nasledek: { cas: 1, moralka: 1 },
        odpoved: scena(['hruby', 'Rozumím. Řekněte novému, že kormidlo táhne doleva. Já už si toho nevšímal.']) },
      { id: 'ne', text: 'Nepustit nikoho', naznak: 'Flotila zůstane celá.', nasledek: { cas: -1, moralka: -7 },
        odpoved: scena(['hruby', 'Rozumím.'], ['varga', 'Stojí u okénka. Ta planeta bude vidět ještě tři hodiny.']) },
    ],
  },
  {
    id: 'ovce', nazev: 'Dvě stě ovcí', kde: ['pas', 'cesta'],
    text: scena(
      ['bodlak', 'Hej! To jsou moje sběrače, co se vám lepí na trup! Dvě stě kusů!'],
      ['varga', 'Proč zrovna na nás?'],
      ['bodlak', 'Vrčíte jako jejich dok. Oni si myslí, že je večer.'],
    ),
    volby: [
      { id: 'dovest', text: 'Dovést mu stádo do doku', naznak: 'Dvě hodiny. Pastevec platí rudou.', nasledek: { cas: 2, ocel: 22, moralka: 2 },
        odpoved: scena(['bodlak', 'Sto devadesát devět, dvě stě. Všechny doma. Vezměte si vlnu. Teda rudu.']) },
      { id: 'kryti', text: 'Nechat si je na trupu jako krytí', naznak: 'Na cizích obrazovkách nás bude o dvě stě víc.', nasledek: { cas: -3, moralka: -2 },
        odpoved: scena(['bodlak', 'A vrátíte mi je?'], ['varga', 'Řekla jsem mu, že ano. Už při tom mi bylo trapně.']) },
      { id: 'setrast', text: 'Setřást je a letět', naznak: 'Bude to drncat a stát palivo.', nasledek: { palivo: -5, moralka: 3 },
        odpoved: scena(['reyes', 'Jeden se drží pořád. Posádky mu říkají Rohlík a střídají se u okénka.']) },
    ],
  },
  {
    id: 'boje', nazev: 'S pozdravem domobrana', kde: ['pas', 'majak', 'cesta'],
    text: scena(
      ['reyes', 'Bóje před námi vysílá: Pozor, miny. S pozdravem domobrana.'],
      ['varga', 'Která domobrana?'],
      ['reyes', 'To už se jim tam nevešlo.'],
      jen('roth', 'Nevidím ani jednu. Buď tam nejsou, nebo je kladl někdo dobrý.'),
    ),
    volby: [
      { id: 'rovne', text: 'Proletět rovně', naznak: null, nasledek: { cas: -2, lode: { kde: 'nejvetsi', o: -3 } },
        odpoved: scena(['varga', 'Byly tam tři. Našli jsme všechny.']) },
      { id: 'obletet', text: 'Obletět to', naznak: 'Palivo a dvě hodiny.', nasledek: { cas: 2, palivo: -6 },
        odpoved: scena(['reyes', 'Z druhé strany je další bóje. Píše: Děkujeme za ohleduplnost.']) },
      { id: 'posbirat', text: 'Posbírat je pro sebe', naznak: 'Tři hodiny. Kdo je najde, tomu patří.', nasledek: { cas: 3, naboje: 20 },
        odpoved: nebo('roth', 'Třicet kusů. Naše výroba, loňská. Někdo si je tu schoval na horší časy.', 'varga', 'Třicet kusů. Naše výroba, loňská. Ve skladu je vedu jako „na cestě“.') },
    ],
  },
  {
    id: 'mince', nazev: 'Dvě hlavy', kde: ['planeta', 'mesic', 'stanice'],
    text: scena(
      ['ticha', 'Osady jsou dvě a kotel jeden. Losovali jsme a Sova tvrdí, že ta mince byla falešná.'],
      ['sova', 'Měla dvě hlavy!'],
      ['ticha', 'Tak ať to rozhodne někdo s děly. My nahoře máme školu.'],
      ['sova', 'My dole špitál.'],
    ),
    volby: [
      { id: 'skola', text: 'Kotel patří nahoru, ke škole', naznak: 'Horní osada zaplatí palivem.', nasledek: { palivo: 14, moralka: -3 },
        odpoved: scena(['sova', 'Dobře. Půjdu jim to říct. Aspoň je zastihnu všechny, jsou v posteli.']) },
      { id: 'spital', text: 'Kotel patří dolů, do špitálu', naznak: 'Dolní osada zaplatí ocelí.', nasledek: { ocel: 20, moralka: -3 },
        odpoved: scena(['ticha', 'Děti tleskaly, že nebude škola. Pak se jedna zeptala, kde budou spát.']) },
      { id: 'nas', text: 'Dát jim druhý kotel. Náš', naznak: 'Patnáct oceli a jedna studená paluba.', nasledek: { ocel: -15, moralka: 4 },
        odpoved: scena(['varga', 'Druhá paluba spí v kabátech. Stížnost přišla jen jedna. Na toho, kdo chrápe.']) },
    ],
  },
  {
    id: 'ozvena', nazev: 'Cizí flotila', kde: ['cesta', 'pas', 'vrak'], typy: ['mlhovina', 'pas'],
    text: scena(
      ['reyes', 'Mám tu cizí flotilu. Stejně velká, stejný kurz. Jejich náčelnice štábu zrovna nadává na kávu.'],
      ['varga', 'To jsem já. Včera.'],
      ['reyes', 'Prach nám vrací vlastní hlas. O den později. A vrací ho každému, kdo poslouchá.'],
    ),
    volby: [
      { id: 'ticho', text: 'Zakázat vysílání', naznak: 'Nikdo nás neuslyší. My sebe taky ne.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['varga', 'Domlouváme se rukama. Strojovna pro mě vymyslela nový posunek.']) },
      { id: 'divadlo', text: 'Namluvit ozvěně flotilu navíc', naznak: 'Trochu paliva na anténu. Zítra to uslyší všichni.', nasledek: { cas: -2, moralka: 2, palivo: -6 },
        odpoved: scena(['reyes', 'Půlka Ježků hraje bitevní lodě. Mluví hluboko a pomalu. Je to příšerné a zabírá to.']) },
      { id: 'poslech', text: 'Poslouchat, co se vrací po druhých', naznak: 'Prach si nevybírá, čí hlas vrátí.', nasledek: { cas: 1, mapa: ['hlidky', 'miny'] },
        odpoved: scena(['reyes', 'Mám jejich včerejšek. Stojí u Majáku a hádají se, kdo umyje nádobí.']) },
    ],
  },
  {
    id: 'zablesk', nazev: 'Počasí', kde: ['slunce', 'planeta', 'cesta'], typy: ['dvojhvezda'],
    text: scena(
      ['reyes', 'Menší z těch dvou sluncí za hodinu vyšlehne. Bóje to hlásí od rána, jen jí nikdo nevěřil.'],
      ['varga', 'Co to s námi udělá?'],
      ['reyes', 'Oslepne to všechny, nás i je. Jenom my to víme o hodinu dřív.'],
    ),
    volby: [
      { id: 'stin', text: 'Schovat se do stínu planety', naznak: 'Dvě hodiny čekání. Nikomu se nic nestane.', nasledek: { cas: 2, moralka: 2 },
        odpoved: scena(['varga', 'Stojíme ve stínu ve dvou řadách a čekáme, až to přejde. Jako lidi pod stříškou na zastávce.']) },
      { id: 'potme', text: 'Letět dál, dokud nikdo nevidí', naznak: 'Čtyři hodiny náskoku. Něco se usmaží.', nasledek: { cas: -4, lode: { kde: 'nejvetsi', o: -2 } },
        odpoved: scena(['varga', 'Dvě lodě bez řízení, lidi jsme vzali k sobě. A na druhé palubě se rozsvítila zářivka mrtvá od jara.']) },
      { id: 'nabrat', text: 'Roztáhnout sběrače a nabrat energii', naznak: 'Palivo zadarmo. Sběrače to nepřežijí.', nasledek: { palivo: 24, ocel: -8 },
        odpoved: nebo('haas', 'Nádrže plné. Sběrače smrdí jako zapomenutá žehlička.', 'varga', 'Nádrže plné. Celá Kovárna smrdí jako zapomenutá žehlička.') },
    ],
  },
  {
    id: 'dvacka', nazev: 'Od roku 2334', kde: ['stanice', 'mesic', 'planeta', 'cesta'], kdyz: je('tu_sip'),
    text: scena(
      ['malina', 'Hledám Adama Šípa. Dluží mi dvacku. Od roku 2334.'],
      ['sip', 'Ctibore! Ty žiješ? To mám radost. Skoro celou.'],
      ['malina', 'S úroky je to dneska cisterna paliva.'],
      ['varga', 'Má to spočítané správně. Přepočítala jsem to dvakrát, protože jsem doufala.'],
    ),
    volby: [
      { id: 'dvacka', text: 'Dát mu tu dvacku', naznak: 'Bez úroků. Bude o tom chtít hodinu mluvit.', nasledek: { cas: 1, moralka: 7 },
        odpoved: scena(['malina', 'Já na ni čekal sedm let. Co budu teď dělat?'], ['sip', 'Tak mi ji půjč.']) },
      { id: 'cisterna', text: 'Dát mu cisternu', naznak: 'Dluh i s úroky. Třeba nám za to něco poví.', nasledek: { palivo: -10, moralka: 2, mapa: ['hlidky'], naboje: 10 },
        odpoved: scena(['malina', 'To jsem nečekal. Tak vám aspoň řeknu, kdo tudy letěl včera. A co mu vypadlo z náklaďáku.']) },
      { id: 'utect', text: 'Odletět, než to dopočítá', naznak: 'Adam bude dlužit dál. Prý ho to drží naživu.', nasledek: { cas: -1, moralka: 1 },
        odpoved: scena(['sip', 'Mávejte mu! Když se mává, vypadá to, že se vrátíme.']) },
    ],
  },
  {
    id: 'pes', nazev: 'Jeden přeživší', kde: ['vrak', 'cesta'],
    text: scena(
      ['reyes', 'Záchranný člun, jeden živý. Neodpovídá. Jen dýchá do mikrofonu, strašně rychle.'],
      ['varga', 'Je to pes.'],
      ['varga', 'Na obojku má: Stanice Dolní Úhor, vraťte za odměnu.'],
    ),
    volby: [
      { id: 'nechat', text: 'Nechat si ho', naznak: 'Posádka už mu nese deku.', nasledek: { moralka: 7, naboje: -4, priznaky: { pes: true } },
        odpoved: scena(['varga', 'Spí mi pod stolem. První noc rozkousal těsnění na třetí trubici a přišel mi to ohlásit.']) },
      { id: 'vratit', text: 'Vrátit ho na Dolní Úhor', naznak: 'Dvě hodiny. Odměna je palivo.', nasledek: { cas: 2, palivo: 18, moralka: 1 },
        odpoved: scena(['reyes', 'Přebíral ho kluk. Neřekl ani slovo. Jen dýchal do mikrofonu, strašně rychle.']) },
    ],
  },
  {
    id: 'kronika', nazev: 'Vrátili jste se', kde: ['planeta', 'mesic', 'stanice'],
    text: scena(
      ['ulehla', 'Vrátili jste se! Děda říkal, že se vrátíte. Upekli jsme.'],
      ['varga', 'Nikdy jsme tu nebyli.'],
      ['reyes', 'Před čtyřiceti lety tudy letěla zemská flotila a slíbila, že hned pošle lékaře. Mají to v kronice.'],
    ),
    volby: [
      { id: 'priznat', text: 'Říct, že to nejsme my', naznak: 'Koláče vystydnou.', nasledek: { moralka: 2, mapa: ['miny'] },
        odpoved: scena(['ulehla', 'Aha. A nevíte, kde jsou ti druzí?'], ['ulehla', 'No nic. Koláče si vezměte. A k Majáku berte vnější cestu, vnitřní je zaminovaná.']) },
      { id: 'hostina', text: 'Nechat je při tom a zůstat na večeři', naznak: 'Nakrmí nás i natankují. A budou se ptát.', nasledek: { palivo: 20, moralka: -2 },
        odpoved: scena(['ulehla', 'A na které lodi je ten lékař?'], ['varga', 'Řekla jsem, že na té další. Vařili tři dny.']) },
      { id: 'lekarka', text: 'Nechat jim lékařku', naznak: 'Máme dvě. Odletí s ní i jedna loď.', nasledek: { lode: { kde: 'nejvetsi', o: -1 }, moralka: 5, priznaky: { lekarka: true } },
        odpoved: scena(['varga', 'Doktorka Říhová si vzala kufr. Slíbili jsme jí, že se pro ni vrátíme.'], ['ulehla', 'Zapíšu to do kroniky.']) },
    ],
  },
  {
    id: 'rozhlas', nazev: 'Na druhou kolej', kde: ['stanice'],
    text: scena(
      ['skalova', 'Vážení cestující, na druhou kolej přijíždí… promiňte, kolik vás vlastně je?'],
      ['varga', 'Nejsme v jízdním řádu.'],
      ['skalova', 'V jízdním řádu není nic. Devět let hlásím zpoždění zrušených spojů. Nechte mě ohlásit jeden, co přijel.'],
    ),
    volby: [
      { id: 'ohlasit', text: 'Ať nás ohlásí', naznak: 'Uslyší to celý systém. Opravdu celý.', nasledek: { cas: 2, moralka: 8 },
        odpoved: scena(['skalova', 'Na druhou kolej přijela flotila. Přijela! Vystupujte, prosím, vpravo.'], ['reyes', 'Pustila si to ještě jednou. Ze záznamu, jen pro sebe.']) },
      { id: 'jinam', text: 'Ať nás ohlásí na jinou kolej', naznak: 'Pronásledovatelé pojedou jinam. Ona poprvé v práci zalže.', nasledek: { cas: -3, moralka: -5 },
        odpoved: scena(['skalova', 'Flotila odjíždí z páté koleje.'], ['skalova', 'Vážení cestující, pátou kolej nemáme. Omlouvám se vám.']) },
      { id: 'mlcet', text: 'Požádat ji, ať mlčí', naznak: 'Projedeme bez hlášení.', nasledek: { cas: -1, moralka: -2 },
        odpoved: scena(['skalova', 'Rozumím. Vážení cestující, nic nejede.']) },
    ],
  },
  {
    id: 'paka', nazev: 'Devadesát vteřin', kde: ['majak', 'cesta'], systemy: [3],
    text: scena(
      ['varga', 'Obsluha Majáku je pryč. Páka se musí držet rukou a sama padá každých devadesát vteřin.'],
      ['reyes', 'Takže projdou všichni kromě toho, kdo ji drží.'],
      ['varga', 'Přihlásilo se jedenáct lidí. Ještě jsem se ani nezeptala.'],
    ),
    volby: [
      { id: 'kuna', text: 'Vybrat jednoho z nich', naznak: 'Projdeme všichni a hned. On zůstane venku.', nasledek: { cas: -2, moralka: -6, priznaky: { kunaZustal: true } },
        odpoved: scena(['varga', 'Strojník Pavel Kuna, dvaadvacet let. Chtěl s sebou knížku, hlavně tlustou. Snesli mu tři.']) },
      { id: 'zaklinit', text: 'Zaklínit páku jednou z lodí', naznak: 'Dvě hodiny a dvě lodě. Lidé půjdou s námi.', nasledek: { cas: 2, lode: { kde: 'nejvetsi', o: -2 } },
        odpoved: nebo('haas', 'Zaklínil jsem ji Trpělivostí. Napodruhé. Ta první loď byla Prudká.', 'varga', 'Páku drží Trpělivost. To je loď. Ta první, co jsme zkusili, byla Prudká a taky podle toho dopadla.') },
      { id: 'poskupinach', text: 'Procházet po skupinách, než páka spadne', naznak: 'Devadesát vteřin na skupinu. Někdo to nestihne.', nasledek: { lode: { kde: 'nejvetsi', o: -4 }, moralka: -3 },
        odpoved: scena(['varga', 'Čtyři lodě to nestihly. Zůstaly na druhé straně, úplně celé. Mávají a my jim taky.']) },
    ],
  },
  {
    id: 'porod', nazev: 'Nehoupejte', kde: ['cesta', 'stanice', 'majak'], vypravy: ['konvoj'], kdyz: je('tu_perina'),
    text: scena(
      ['horejsi', 'Na Peřině se rodí. Nemohli byste s tím na chvíli přestat?'],
      ['varga', 'S čím přesně?'],
      ['horejsi', 'S válkou.'],
    ),
    volby: [
      { id: 'zastavit', text: 'Vypnout motory', naznak: 'Dvě hodiny. Celá flotila bude sedět u vysílačky.', nasledek: { cas: 2, moralka: 10, priznaky: { lide: 1, narozena: true } },
        odpoved: scena(['horejsi', 'Holka, tři kila dvacet. Co mám napsat do kolonky místo narození?'], ['varga', 'Cestou.']) },
      { id: 'letet', text: 'Letět dál', naznak: 'Rodí se i v horším.', nasledek: { cas: -1, moralka: 2, priznaky: { lide: 1, narozen: true } },
        odpoved: scena(['horejsi', 'Kluk. Narodil se v zatáčce. Maminka vzkazuje, že si vás doma najde.']) },
    ],
  },
  {
    id: 'kupole', nazev: 'Tisíc jich vystupuje', kde: ['planeta', 'mesic', 'stanice', 'cesta'], vypravy: ['konvoj'], systemy: [2, 3],
    text: scena(
      ['zach', 'Dole je prázdná kolonie. Kupole drží a kotel půjde nahodit. Tisíc našich chce vystoupit.'],
      ['varga', 'Zdejší Maják zhasne do roka. Potom už pro ně nikdo nepřiletí.'],
      ['zach', 'To jim říkám. A oni na to, že k nim nikdo nelétal ani předtím.'],
    ),
    volby: [
      { id: 'vystoupit', text: 'Nechat je vystoupit', naznak: 'Tisíc lidí zůstane tady. Napořád.', nasledek: { cas: 1, palivo: 8, moralka: -2, priznaky: { lide: -1000, zustali: 1000 } },
        odpoved: scena(['zach', 'Stojí na rampě a mávají. Vypadají, jako když přijeli domů. Zkoušel jsem se na ně zlobit.']) },
      { id: 'nedovolit', text: 'Nikdo nevystoupí', naznak: 'Dovezeme všechny. I proti jejich vůli.', nasledek: { cas: -1, moralka: -7 },
        odpoved: scena(['zach', 'Rozumím. Jdu jim vysvětlit, že je zachraňujeme.']) },
      { id: 'hlasovat', text: 'Nechat je o tom hlasovat', naznak: 'Potrvá to. Spokojený nebude nikdo.', nasledek: { cas: 3, moralka: 3, priznaky: { lide: -400, zustali: 400 } },
        odpoved: scena(['zach', 'Zůstává jich čtyři sta. Jeden pán hlasoval dvakrát, pokaždé jinak.']) },
    ],
  },
  {
    id: 'stitek', nazev: 'Adresát', kde: ['cesta', 'majak', 'stanice'], vypravy: ['kamna'], systemy: [3], kdyz: je('tu_kamna'),
    text: scena(
      ['ragna', 'Tady Ragna Holt. Ta loď má na zádi štítek. Adresát Saturn, rok 2303. Vezete naši poštu.'],
      ['varga', 'Ten štítek jsem viděla. Rez pod ním není. Byl tam od začátku.'],
      jen('roth', 'Má pravdu. Říkám to teď, abych to neříkal až potom.'),
      jen('rook', 'Kupec na příjmu dává dvojnásobek. Jen to hlásím. Hlásit se to musí.'),
    ),
    volby: [
      { id: 'vydat', text: 'Vydat jí zásilku', naznak: 'Kamna doletí, kam měla. Rada nám to nezapomene.', nasledek: { cas: -6, moralka: 3, ztrati: 'kamna', priznaky: { kamnaPredana: true } },
        odpoved: scena(['ragna', 'Kde to mám podepsat?'], ['varga', 'Tady dole. A datum. To dnešní, prosím.'], ['haas', 'Letím s nimi. Nikdo tam neumí zatopit tak, aby jí to nebolelo.', je('tu_haas')]) },
      { id: 'slib', text: 'Slíbit, že ji doručíme sami', naznak: 'Kamna zůstanou s námi. Slib si Ragna zapamatuje.', nasledek: { cas: 2, moralka: 1, priznaky: { kamnaSlib: true } },
        odpoved: scena(['ragna', 'Tohle už nám jednou někdo řekl. Prý na tři roky.']) },
      { id: 'drazba', text: 'Nechat Rooka dražit', naznak: 'Záloha hned. Přihazovat bude i Saturn.', kdyz: je('tu_rook'), nasledek: { ocel: 25, moralka: -8, priznaky: { kamnaDrazba: true } },
        odpoved: scena(['ragna', 'Dávám čtyřicet kabátů. Víc jich nemáme.'], ['rook', 'Čtyřicet kabátů poprvé. Čtyřicet… Víte co? Dražba se ruší. Kupci řekněte, že záloha propadla.']) },
    ],
  },
  {
    id: 'sul', nazev: 'Strategická surovina', kde: ['cesta', 'stanice'], vypravy: ['zadnivoj'], systemy: [1, 2],
    text: scena(
      ['reyes', 'Zpráva od admirála Halma. Tři dny stará, přišla oklikou.'],
      ['halm', 'Kovárno, večeříme bez vás a mně to nechutná. A kdybyste šli kolem obchodu, došla nám sůl.'],
      ['varga', 'Obchod je dvě hodiny stranou. Jen připomínám, že po nás jdou.'],
    ),
    volby: [
      { id: 'sul', text: 'Zaletět pro sůl', naznak: 'Dvě hodiny. Kvůli soli.', nasledek: { cas: 2, moralka: 7, priznaky: { sul: true } },
        odpoved: scena(['varga', 'Padesát kilo. V deníku stojí „strategická surovina“ a stráž u ní je dvojitá.']) },
      { id: 'bez', text: 'Letět rovnou', naznak: 'Admirál to pochopí. Bude jíst neslané.', nasledek: { cas: -1, moralka: -2 },
        odpoved: scena(['reyes', 'Odpovídám mu: rozumíme, bez soli. Dorazí to den po nás. Když si pospíšíme.']) },
    ],
  },
]

export const UDALOSTI: UdalostCesty[] = [...RETEZY, ...ODEMYKANE, ...JEDNOTLIVE]
const PODLE_ID = new Map(UDALOSTI.map((u) => [u.id, u]))
export const udalost = (id: string): UdalostCesty | undefined => PODLE_ID.get(id)

/* ---- Pravidla ---- */
type Kdo = Pick<StavCesty, 'flotila' | 'priznaky'>
/** Příznaky doplněné o to, kdo je s námi: `tu_sip`, `tu_kamna`… */
export function priznakyCesty(s: Kdo): Priznaky {
  const p: Priznaky = { ...s.priznaky }
  for (const x of s.flotila) if (x.lodi > 0) { p[`tu_${x.id}`] = true; if (x.velitel && !p[`padl_${x.velitel}`]) p[`tu_${x.velitel}`] = true }
  return p
}
/** Co z napsaných replik opravdu zazní. Kdo tu není, mlčí. */
export function repliky(s: Kdo, r: Replika[]): Replika[] {
  const p = priznakyCesty(s)
  return r.filter((x) => splneno(p, x.kdyz) && ((JEN_SE_SVAZEM as readonly string[]).includes(x.kdo) ? !!p[`tu_${x.kdo}`] : true))
}
/** Které události se teď a tady smějí stát. */
export function dostupne(s: StavCesty, kde: KdeUdalost): UdalostCesty[] {
  const p = priznakyCesty(s)
  return UDALOSTI.filter((u) =>
    !(u.id in s.videne) && u.kde.includes(kde)
    && (!u.typy || u.typy.includes(s.typ)) && (!u.systemy || u.systemy.includes(s.system)) && (!u.vypravy || u.vypravy.includes(s.vyprava))
    && (!u.po || s.videne[u.po] < s.system) && splneno(p, u.kdyz) && volbyUdalosti(s, u).some((v) => v.jde))
}
/** Co navazuje nebo patří jen sem, má přednost, aby se to stihlo. */
const vaha = (s: StavCesty, u: UdalostCesty): number => {
  // rozhodnutí, na kterém stojí konec výpravy, přijde v posledním systému skoro jistě
  if (s.system === 3 && u.id === { zadnivoj: 'paka', konvoj: 'kupole', kamna: 'stitek' }[s.vyprava]) return 60
  // co si hráč odemkl, má taky vidět; začátky řetězů patří dopředu, ať mají kam pokračovat
  return u.po ? 9 : u.vypravy || u.typy ? 4 : ODEMYKANE.includes(u) ? 3 : RETEZY.includes(u) ? (s.system === 1 ? 4 : 2) : 1
}
export function vyberUdalost(s: StavCesty, kde: KdeUdalost, seed: number): UdalostCesty | null {
  const d = dostupne(s, kde)
  if (!d.length) return null
  let x = nahoda(smichej(seed, s.system * 97 + Object.keys(s.videne).length))() * d.reduce((a, u) => a + vaha(s, u), 0)
  for (const u of d) if ((x -= vaha(s, u)) < 0) return u
  return d[d.length - 1]
}
export interface NabidnutaVolba extends VolbaUdalosti { /** máme na to? */ jde: boolean; proc: string | null }
/** Volby, které hráč uvidí. Na co nemáme, to zůstane vidět, ale nejde zvolit. */
export function volbyUdalosti(s: StavCesty, u: UdalostCesty): NabidnutaVolba[] {
  const p = priznakyCesty(s)
  return u.volby.filter((v) => splneno(p, v.kdyz)).map((v) => {
    const chybi = (['palivo', 'naboje', 'ocel'] as const).find((k) => s[k] + (v.nasledek[k] ?? 0) < 0 && (v.nasledek[k] ?? 0) < 0)
    const o = v.nasledek.lode?.o ?? 0
    const proc = chybi ? { palivo: 'Na tohle nemáme palivo.', naboje: 'Na tohle nemáme náboje.', ocel: 'Na tohle nemáme ocel.' }[chybi]
      : o < 0 && !cilLodi(s.flotila, v.nasledek.lode!.kde, -o) ? 'Na tohle nemáme dost lodí.' : null
    return { ...v, jde: !proc, proc }
  })
}
/** Svaz, ze kterého se bere. Aspoň jedna loď mu musí zbýt. */
function cilLodi(f: SvazTazeni[], kde: 'nejvetsi' | Trida, kolik: number): SvazTazeni | undefined {
  return f.filter((x) => x.lodi > kolik && (kde === 'nejvetsi' ? x.trida !== 'transporty' : x.trida === kde)).sort((a, b) => b.lodi - a.lodi)[0]
}
const mez = (x: number, od: number, po: number) => Math.max(od, Math.min(po, x))

/** Provede volbu. Vrací nový stav, starý nechá být. */
export function uplatni<S extends StavCesty>(s: S, u: UdalostCesty, volba: string): S {
  const v = volbyUdalosti(s, u).find((x) => x.id === volba)
  if (!v?.jde) throw new Error(`Událost ${u.id}: volba ${volba} teď nejde.`)
  return { ...uplatniNasledek(s, v.nasledek), videne: { ...s.videne, [u.id]: s.system } }
}
export function uplatniNasledek<S extends StavCesty>(s: S, n: Nasledek): S {
  const priznaky = { ...s.priznaky }
  for (const [k, x] of Object.entries(n.priznaky ?? {})) priznaky[k] = typeof x === 'number' ? Number(priznaky[k] ?? 0) + x : x
  let flotila = s.flotila
  if (n.lode) {
    const c = cilLodi(flotila, n.lode.kde, Math.max(0, -n.lode.o)), o = n.lode.o
    flotila = flotila.map((x) => (x === c ? { ...x, lodi: Math.min(x.lodi + o, x.maxLodi) } : x))
  }
  if (n.ztrati) flotila = flotila.filter((x) => x.id !== n.ztrati)
  const z = n.svaz
  if (z && !flotila.some((x) => x.id === z.id)) flotila = [...flotila, { id: z.id, jmeno: z.jmeno, trida: z.trida, lodi: z.lodi, maxLodi: z.lodi, velitel: z.velitel ?? null, zkusenost: z.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: false }]
  return {
    ...s, flotila, priznaky,
    palivo: mez(s.palivo + (n.palivo ?? 0), 0, 100), naboje: mez(s.naboje + (n.naboje ?? 0), 0, 100), moralka: mez(s.moralka + (n.moralka ?? 0), 0, 100),
    ocel: Math.max(0, s.ocel + (n.ocel ?? 0)), zdrzeni: s.zdrzeni + (n.cas ?? 0), mapa: [...new Set([...s.mapa, ...(n.mapa ?? [])])],
  }
}

const MAPA: Record<ZnalostMapy, string> = { majak: 'víme, kde je příští Maják', hlidky: 'známe příští hlídky', zasoby: 'víme, kde nabrat zásoby', miny: 'známe příští miny' }
const ODLETEL: Record<string, string> = { kamna: 'Kamna', cisterna: 'Cisterna 9' }
/** Krátké štítky pro UI po rozhodnutí: „palivo +25“, „ztraceno 2 h“. */
export function popisNasledku(n: Nasledek): string[] {
  const ven: string[] = [], z = (x: number) => (x > 0 ? `+${x}` : `−${-x}`)
  if (n.palivo) ven.push(`palivo ${z(n.palivo)}`)
  if (n.naboje) ven.push(`náboje ${z(n.naboje)}`)
  if (n.ocel) ven.push(`ocel ${z(n.ocel)}`)
  if (n.lode) { const k = Math.abs(n.lode.o); ven.push(`${z(n.lode.o)} ${k === 1 ? 'loď' : k < 5 ? 'lodě' : 'lodí'}`) }
  if (n.svaz) ven.push(`přibyl svaz ${n.svaz.jmeno}`)
  if (n.ztrati) ven.push(`odletěl svaz ${ODLETEL[n.ztrati] ?? n.ztrati}`)
  if (n.cas) ven.push(n.cas > 0 ? `ztraceno ${n.cas} h` : `získáno ${-n.cas} h`)
  if (n.moralka) ven.push(`morálka ${z(n.moralka)}`)
  for (const m of n.mapa ?? []) ven.push(MAPA[m])
  return ven
}
