/** Čtyři konce. Zkouší se shora, poslední je bez podmínky. */
import type { KonecPribehu } from '../tazeni/typy'
import { je, kdyz, neni, scena } from './pomoc'

type Epilog = KonecPribehu['epilog']
const e = (kdo: string, text: string, k?: KonecPribehu['kdyz']): Epilog[number] => ({ kdo, text, ...(k && { kdyz: k }) })

/** Mrtví mají ve všech koncích stejný řádek. */
const PADLI: Epilog = [
  e('sip', 'Adam Šíp dlužil osmdesáti šesti lidem. Všechny jeho dluhy někdo potichu zaplatil. Písmo na obálkách bylo rovné a úsporné, psané tužkou.', je('padl_sip')),
  e('haas', 'Po Brunu Haasovi a po Bastionu zbyla bedna nářadí. Na Lávce si z ní půjčují. Všechno se vrací na stejné místo.', je('padl_haas')),
  e('roth', 'Na pomníku Kiliána Rotha jsou dvě slova, přesně podle jeho přání: Ptejte se.', je('padl_roth')),
  e('rook', 'Po Jasperu Rookovi zbylo dvojí účetnictví. V tom druhém bylo 2 129 jmen lidí, které převezl. U každého stálo: zaplaceno.', je('padl_rook')),
]
const MRAZOVA: Epilog = [
  e('mraz', 'Apolena Mrázová otevřela archiv veřejnosti. Úřední hodiny jsou do pěti. Žádanka se vyplňuje dál, ale už se neptá proč.', je('archivarka')),
]
/** Koho jsme nechali na Io. Za zavřené dveře už se tam nikdo nepodívá. */
const MRAZOVA_NA_IO: Epilog = [
  e('mraz', 'Apolenu Mrázovou našli v lednu ve sklepě archivu. Seděla na krabicích a ptala se, kdo jí spraví dveře.', je('jenKopie')),
]
/** Halmových hrnků bylo jedenáct. */
const hrnky = (text: string): Epilog => [e('halm', text)]

export const KONCE: KonecPribehu[] = [
  {
    id: 'navrat', nazev: 'Návrat', kdyz: je('vyhra_slunovrat', 'navrat'),
    text: scena(
      ['vypravec', 'Odletěli na Štědrý den. Tam cestou vezli děla, zpátky kotle, mouku a šest tisíc vypůjčených dek.'],
      ['varga', 'Rozkaz nemáme. Kdyby se někdo ptal, vracíme se pro hrnek.'],
      ['vypravec', 'Svaz Drover letěl vpředu. Nikdo neřekl nahlas, že je vlajkový.', je('lidiVsichni', 'lidiProsli')],
      ['daniel', 'Tady Maják Saturn. Vidím světla. Moc světel. Lidi, to je vás nějak hodně.'],
      ['sip', 'Nesu ti dvacku, brácho.'],
      ['daniel', 'Takže přiznáváš, že jsi dlužil!', neni('padl_sip')],
      ['varga', 'Danieli, tady Lin Varga. Nesu vám dvacku. Od Adama.', je('padl_sip')],
      ['krahe', 'Topení nejdřív do ubikací na třetím prstenci. Znám tam každou trubku. Ukážu vám to.', neni('kraheMrtev')],
      ['ragna', 'Topení nejdřív na třetí prstenec. Tam bydlel Krahe. Tam to začneme.', je('kraheMrtev')],
    ),
    epilog: [
      e('varga', 'Lin Varga přečetla na Saturnu dvacet tři tisíc sto čtrnáct jmen. Trvalo jí to dva dny. Ke konci jí nosili čaj lidé, které neznala.'),
      e('sip', 'Bratři Šípovi se o dvacku přou dodnes. Rozsoudit je chodí každý pátek půlka kantýny. Zatím bez výsledku.', neni('padl_sip')),
      e('haas', 'Bruno Haas přestavěl Bastion na teplárnu. Říká, že ta loď je na sebe pyšná. Jitka dojela další lodí, po směně.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Bruno Haas přestavěl Bastion na teplárnu. První ubikaci, kterou vytopila, pojmenoval Lávka.', neni('padl_haas', 'posledniSmena', 'ztracen_basta')),
      e('haas', 'Z Bastionu zbyl jeden kotel. Bruno Haas ho přivezl na Saturn a topí s ním čtyřem ubikacím. Jitka dojela další lodí, po směně.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Z Bastionu zbyl jeden kotel. Bruno Haas ho přivezl na Saturn. První ubikaci, kterou vytopil, pojmenoval Lávka.', kdyz(['ztracen_basta'], ['padl_haas', 'posledniSmena'])),
      e('roth', 'Kilián Roth našel dveře Tove Sahl a zaklepal. Byl uvnitř tři hodiny. Co řekl, neví nikdo, ale ptala se ho ona.', neni('padl_roth')),
      e('reyes', 'Inés Reyes chodí vysílat každý večer v osm. Hlásí teplotu v ubikacích. Jednadvacet stupňů, dvaadvacet, jednadvacet.'),
      e('rook', 'Jasper Rook otevřel na Saturnu obchod. Má otevřeno, prodává boty, dává účtenky. Tvrdí, že je to jeho nejhorší převlek.', kdyz(['rookSplaceno'], ['padl_rook'])),
      e('rook', 'Jasper Rook poslal na Saturn loď s botami a bez vzkazu. Účet přišel zvlášť. Byl na nulu a podepsaný přes celou stránku.', neni('padl_rook', 'rookSplaceno')),
      e('krahe', 'Osvald Krahe zasadil na třetím prstenci rajčata. Dvě sazenice. Pak se nechal přemluvit na třetí.', neni('kraheMrtev')),
      e('krahe', 'Osvald Krahe má na třetím prstenci kámen vedle dcery. Lin Varga k němu postavila květináč. Rajče cestou uzrálo.', je('kraheMrtev')),
      e('tove', 'Tove Sahl vozí poštu mezi Saturnem a Zemí. Létá s rozsvícenými světly. Všemi, i těmi zbytečnými.'),
      e('ragna', 'Ragna Holt přišla na první vytopenou schůzi v kabátě. Na třetí už si ho sundala.'),
      e('brandl', 'Viktor Brandl napsal na Saturn dvacet tři tisíc dopisů. Vlastní rukou. Je u čtyřtisícího.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      ...hrnky('Hrnků bylo jedenáct. Všechny stojí na polici v Majáku u Saturnu a z každého už někdo pil.'),
    ],
  },
  {
    id: 'smir', nazev: 'Smír', kdyz: je('vyhra_slunovrat', 'stul'),
    text: scena(
      ['vypravec', 'Stůl přivezli z kantýny na Lávce. Kýval se. Jednu nohu podložili Zimním usnesením.'],
      ['krahe', 'Dvacet tři tisíce sto čtrnáct. Přečtu je všechny. Kdo nechce poslouchat, může jít.', neni('kraheMrtev')],
      ['ragna', 'Krahe by vám je četl pomalu. Já to neumím. Dejte to někomu, kdo umí.', je('kraheMrtev')],
      ['varga', 'Já.', je('kraheMrtev')],
      ['vypravec', 'Neodešel nikdo. Skončilo to až ráno a kancléř Brandl celou dobu stál.'],
      ['brandl', 'Podepisuju se jako ten, kdo to počítal. Kancléřem už od včerejška nejsem.'],
      ['ragna', 'A kdo zaplatí to topení?'],
      ['varga', 'Je to v bodě jedna. Podívejte se. Napsali jsme to tam jako první.'],
      ['vypravec', 'První loď s topením odletěla k Saturnu na Štědrý den. Prstenec si v přístavu připravil razítko: ZAPLACENO, 1. splátka.'],
    ),
    epilog: [
      e('varga', 'Lin Varga dopsala sešit a koupila si nový. Zatím je v něm nákup a jedno telefonní číslo.'),
      e('sip', 'Adam Šíp letěl k Saturnu první lodí. Dvacku s sebou neměl. Půjčil si ji cestou od pilota.', neni('padl_sip')),
      e('haas', 'Bruno Haas sedí každý den v šest u vrat Lávky a čeká, až Jitce skončí směna. Skončí vždycky o čtyři minuty později.', kdyz(['posledniSmena'], ['padl_haas'])),
      e('haas', 'Bruno Haas opravuje na Lávce výtah. Není to potřeba, stanice je zavřená. Nikdo mu to neřekl a on to ví.', neni('padl_haas', 'posledniSmena')),
      e('roth', 'Kilián Roth vypovídal osm hodin. Na konci se ho Tove Sahl zeptala, jestli si nechce sednout. Ptala se první.', neni('padl_roth')),
      e('reyes', 'Inés Reyes vyškrtla ze spojovacího řádu značku „neodpovídat“. Sama, červenou tužkou. Dole byla pod papírem díra do stolu.'),
      e('rook', 'Jasper Rook dostal od Rady vyznamenání a hned ho prodal. Kupec ho druhý den našel ve schránce i s penězi.', kdyz(['rookSplaceno'], ['padl_rook'])),
      e('rook', 'Jasper Rook dostal od nové Rady amnestii. Vrátil ji s tím, že na ní chybí datum spotřeby.', neni('padl_rook', 'rookSplaceno')),
      e('krahe', 'Osvald Krahe odletěl domů s krabicí nahrávek. Pouští si jednu denně. Vystačí mu na dva roky a kousek.', neni('kraheMrtev')),
      e('krahe', 'Křeslo Osvalda Kraheho u stolu zůstalo volné. Někdo na něj postavil květináč. Rajče dozrálo při osmém bodu.', je('kraheMrtev')),
      e('tove', 'Tove Sahl je nejmladší vyjednavačka v dějinách obou vlád. Do jednací síně nosí čokoládu a nenabízí.'),
      e('ragna', 'Ragna Holt kontroluje splátky. Přišla jednou o hodinu dřív, zazvonila a řekla: „Upomínka.“ Pak se prý i zasmála.'),
      e('brandl', 'Viktor Brandl učí ve škole počty. Na první hodině rozdává jednu tabulku a ptá se, co v ní chybí.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      ...hrnky('Jedenáctý hrnek se našel u toho stolu. Je v něm zasazené rajče. Zalévá ho, kdo jde zrovna kolem.'),
    ],
  },
  {
    id: 'vitezstvi', nazev: 'Vítězství', kdyz: kdyz(['vyhra_slunovrat', 'cestaPrstenec'], ['zhasnuto']),
    text: scena(
      ['vypravec', 'Prstenec odlétal tři dny. V řadě a po jednom, jak se patří.'],
      ['krahe', 'Dlužili jste nám zimu. Zaplatili jsme si ji sami, podruhé. Víc u vás nemáme.', neni('kraheMrtev', 'kraheZajat')],
      ['ragna', 'Dlužili jste nám zimu. Zaplatili jsme si ji sami, podruhé. Víc u vás nemáme.', je('kraheZajat')],
      ['ragna', 'Dlužili jste nám zimu. Zaplatili jsme si ji sami, podruhé. Víc u vás nemáme.', je('kraheMrtev')],
      ['brandl', 'Rada vám uděluje medaili. Je na ní slunce. Nevybíral jsem to já.'],
      ['varga', 'Meridian má v boku díru, zrovna takhle velkou. Děkuju. Dám ji tam.'],
      ['vypravec', 'V Evropě se na Štědrý den svítilo celou noc. U Saturnu taky, v jednom Majáku.'],
      ['daniel', 'Tady Maják Saturn. Přiletěli zpátky. Je jich málo. Pošlete, prosím, někoho, kdo umí topení.'],
      ['varga', 'Zimní usnesení nikdo nezrušil. Dívala jsem se. Je pořád dočasné.'],
    ),
    epilog: [
      e('varga', 'Lin Varga přečetla jména na náměstí. Naše i jejich, podle abecedy. Rada ji požádala, ať je příště čte odděleně.'),
      e('sip', 'Adam Šíp si o Vánocích půjčil stíhačku. Nevrátil ji. Z Majáku Saturn pak přišla zpráva o jednom slově: dvacka.', neni('padl_sip')),
      e('haas', 'Haasovi mají na Lávce garsonku. Bruno si od medaile odlomil špendlík, hodil se na jedno relé v Bastionu.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Haasovi mají na Lávce garsonku. Na poličce leží šroub, jediný kus, který se z Bastionu našel. Medaile je pod ním, aby se neviklal.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Bruno Haas odmítl medaili a chtěl místo ní vrata z Lávky. Má je v dílně. Jsou zavřená zvenku.', neni('padl_haas', 'posledniSmena')),
      e('roth', 'Kilián Roth dal medaili ke spisu Lantern, příloha D. V archivu se ptali proč. Řekl jim to celé.', neni('padl_roth')),
      e('reyes', 'Inés Reyes pořád poslouchá vlnu Prstence. Hlásí teploty. Každý den o stupeň míň. Nemá to komu říct.'),
      e('rook', 'Jasper Rook jezdí k Saturnu dvakrát měsíčně. Oficiálně tam prodává led.', neni('padl_rook')),
      e('krahe', 'Osvald Krahe dovezl domů každého, koho mohl. Pak odevzdal klíče od lodi Old Debt a šel spát. Spal prý dva dny.', neni('kraheMrtev', 'kraheZajat')),
      e('krahe', 'Osvald Krahe má na Zemi kajutu s oknem a tři keře rajčat. Dozorci je jedí. On jim říká, kdy jsou zralá.', kdyz(['kraheZajat'], ['kraheMrtev'])),
      e('krahe', 'Po Osvaldu Krahem zbyl květináč. Lin Varga ho zalévá ráno. Večer ne.', je('kraheMrtev')),
      e('tove', 'Tove Sahl odletěla domů. Ve svém hlášení má jedinou větu: „Zase měli zhasnuto oni i my.“'),
      e('brandl', 'Viktor Brandl byl zvolen znovu. Dostal od voličů dort. Doma otevřel zásuvku a tu tabulku tentokrát nechal ležet na stole.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      e('halm', 'Hrnků se našlo deset. Jedenáctý zůstal u Prstence a nikdo si o něj neřekl.', neni('jednani')),
      e('halm', 'Hrnků se našlo všech jedenáct. Jsou v muzeu, za sklem, a nikdo z nich už nepije.', je('jednani')),
    ],
  },
  {
    id: 'dvere', nazev: 'Zavřené dveře',
    text: scena(
      ['vypravec', 'Majáky zhasínaly od nejvzdálenějšího. Saturn, Jupiter, Mars. Naposledy Země.'],
      ['daniel', 'Drží to už jen na jedné vidličce. Kdyby mě ještě někdo slyšel, já tu zůstanu. Něco vymyslím.'],
      ['brandl', 'Je to hotové. Devět miliard lidí je v bezpečí. Nikdo už na nás nedosáhne. Ani když bude volat.'],
      ['varga', 'Zapsáno. Do kolonky důvod jsem nenapsala nic.'],
      ['krahe', 'Zůstali jsme na vaší straně dveří. Rozdělte nás, kam chcete. Umíme topit.', neni('kraheMrtev', 'zhasnuto')],
      ['vypravec', 'Bez Majáku trvá cesta k Saturnu devět let. Rádiová zpráva tam doletí za osmdesát minut.'],
      ['reyes', 'Tady Země, Inés Reyes. Je den tři. Na můstku je jednadvacet stupňů. Když nás slyšíte, ozvěte se, prosím. Stačí zaťukat.'],
    ),
    epilog: [
      e('varga', 'Lin Varga vede dva sešity. V jednom jsou mrtví. V druhém ti, o kterých se to už nikdy nedozví.'),
      e('sip', 'Adam Šíp dává každý měsíc stranou dvacku. Má jich plnou krabici od bot a nikomu nesmí půjčit.', neni('padl_sip')),
      e('haas', 'Bruno a Jitka Haasovi předělávají Bastion na dlouhou cestu. Devět let tam. Jitka si už napsala směny.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Bruno a Jitka Haasovi stavějí loď na dlouhou cestu. Devět let tam. Jméno dostane po Bastionu. Jitka si už napsala směny.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Bruno Haas předělává Bastion na dlouhou cestu. Devět let tam. Říká té lodi, že to zvládne. Neříká, kdo z nich.', neni('padl_haas', 'posledniSmena', 'ztracen_basta')),
      e('haas', 'Bruno Haas staví loď na dlouhou cestu. Devět let tam. Jméno dostane po Bastionu. Mluví na ni už teď, i když zatím nemá stěny.', kdyz(['ztracen_basta'], ['padl_haas', 'posledniSmena'])),
      e('roth', 'Kilián Roth napsal domů k Sahlovým dopis. Doručit se dá za devět let. Přihlásil se, že ho odveze.', neni('padl_roth')),
      e('rook', 'Jasper Rook prodává mapy zadních východů. U Majáků žádný zadní východ není. Lidé je kupují stejně.', neni('padl_rook')),
      e('krahe', 'Osvald Krahe topí v ubytovně na okraji Brna. Lidé tam říkají, že nikde není v zimě tak teplo.', neni('kraheMrtev', 'zhasnuto')),
      e('krahe', 'Osvald Krahe zůstal na druhé straně dveří. Rajčata prý má nad hlavou, u jediné lampy.', kdyz(['zhasnuto'], ['kraheMrtev'])),
      e('krahe', 'Květináč Osvalda Kraheho stojí na můstku Meridianu. Rajče dozrálo v únoru. Nikdo ho neutrhl.', je('kraheMrtev')),
      e('tove', 'Tove Sahl měla při tom světla rozsvícená. Zpráva od ní letí osmdesát minut a začíná slovem „Hej“.', je('zhasnuto', 'toveVolna')),
      e('tove', 'Tove Sahl zůstala u Země. Učí létat děti, které neviděly prstence. Pokaždé jim rozsvítí.', neni('zhasnuto')),
      e('tove', 'Tove Sahl zůstala u Země. Učí létat děti, které neviděly prstence. Pokaždé jim rozsvítí.', kdyz(['zhasnuto'], ['toveVolna'])),
      e('brandl', 'Viktor Brandl podepsal Opatření dvanáct jako dočasné. Na tři roky. Obsluha se smála tak dlouho, až přestala.'),
      ...PADLI, ...MRAZOVA,
      ...hrnky('Hrnků se našlo deset. Jedenáctý je u Saturnu a pijí z něj dva technici na střídačku.'),
      e('reyes', 'Inés Reyes volá každý den v poledne. Den šest set jedenáct, jednadvacet stupňů. Osmdesát minut nato někdo dvakrát zaťukal.'),
    ],
  },
]
