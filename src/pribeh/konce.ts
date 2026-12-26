/** Čtyři konce. Zkouší se shora, poslední je bez podmínky. */
import type { KonecPribehu } from '../tazeni/typy'
import { je, kdyz, neni, scena } from './pomoc'

type Epilog = KonecPribehu['epilog']
const e = (kdo: string, text: string, k?: KonecPribehu['kdyz']): Epilog[number] => ({ kdo, text, ...(k && { kdyz: k }) })

/** Mrtví mají ve všech koncích stejný řádek. */
const PADLI: Epilog = [
  e('sip', 'Adama Šípa pohřbili u Saturnu. Přišlo osmdesát šest lidí, se kterými létal.', je('padl_sip')),
  e('haas', 'Bruno Haas zůstal s Bastionem. Jeho nářadí používá dílna na Měsíci, jméno na bedně nechali.', je('padl_haas')),
  e('roth', 'Kilián Roth napsal, že na náhrobku nechce hodnost ani medaile. Je tam jméno a loď Lantern.', je('padl_roth')),
  e('rook', 'V Rookově kajutě se našel seznam 2 129 lidí, které za patnáct let převezl ze Saturnu. Peníze vzal od šestatřiceti.', je('padl_rook')),
]
const MRAZOVA: Epilog = [
  e('mraz', 'Apolena Mrázová otevřela archiv veřejnosti. Spis 17 si za první měsíc vyžádalo jedenáct tisíc lidí.', je('archivarka')),
]
/** Koho jsme nechali na Io. Za zavřené dveře už se tam nikdo nepodívá. */
const MRAZOVA_NA_IO: Epilog = [
  e('mraz', 'Apolenu Mrázovou našli v lednu ve sklepě archivu. Žila a měla s sebou spis 17. Moll ho nenašla.', je('jenKopie')),
]
/** Co zbylo po Halmovi. */
const halm = (text: string): Epilog => [e('halm', text)]

export const KONCE: KonecPribehu[] = [
  {
    id: 'navrat', nazev: 'Návrat', kdyz: je('vyhra_slunovrat', 'navrat'),
    text: scena(
      ['vypravec', 'Odletěli na Štědrý den. Místo děl vezli kotle, mouku a šest tisíc dek.'],
      ['varga', 'Rada nám zakázala odletět. Zapište, že jsem to četla a že letíme.'],
      ['vypravec', 'Vpředu letěl svaz Drover. Jeho lidé vezli domů svoje vlastní lodě.', je('lidiVsichni', 'lidiProsli')],
      ['daniel', 'Tady Maják Saturn. Vidím vaše světla. Kolik vás letí?'],
      ['sip', 'Všichni, Dane. Letíme pro tebe.'],
      ['daniel', 'To trvalo. Topení mi tu dojde za tři dny.', neni('padl_sip')],
      ['varga', 'Danieli, tady Lin Varga. Adam chtěl letět taky. Ráda bych vám o tom řekla osobně.', je('padl_sip')],
      ['krahe', 'Začneme na třetím prstenci. Je tam nejstarší potrubí, dělal jsem ho já.', neni('kraheMrtev')],
      ['ragna', 'Začneme na třetím prstenci. Krahe tam bydlel a potrubí dělal on.', je('kraheMrtev')],
    ),
    epilog: [
      e('varga', 'Lin Varga přečetla na Saturnu dvacet tři tisíc sto čtrnáct jmen. Trvalo to dva dny. Pak opravila svoje hlášení o Lantern.'),
      e('sip', 'Adam Šíp zůstal na Majáku s bratrem. Střídají se po dvanácti hodinách.', neni('padl_sip')),
      e('haas', 'Bruno Haas přestavěl Bastion na teplárnu. Jitka za ním přiletěla další lodí.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Bruno Haas přestavěl Bastion na teplárnu. Řekl, že na Zemi už se nevrátí.', neni('padl_haas', 'posledniSmena', 'ztracen_basta')),
      e('haas', 'Z Bastionu zbyl jeden reaktor. Bruno Haas s ním vytápí čtyři ubikace. Jitka za ním přiletěla další lodí.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Z Bastionu zbyl jeden reaktor. Bruno Haas s ním vytápí čtyři ubikace. Na Zemi už se nevrátil.', kdyz(['ztracen_basta'], ['padl_haas', 'posledniSmena'])),
      e('roth', 'Kilián Roth řekl Tove Sahl, že torpédo na Lantern odpálil on. Mluvili spolu tři hodiny.', neni('padl_roth')),
      e('reyes', 'Inés Reyes vede na Saturnu spojovací stanici. Na každé volání odpovídá do minuty, i v noci.'),
      e('rook', 'Jasper Rook má na Saturnu obchod. Platí daně a pořád hlídá, kde jsou zadní dveře.', kdyz(['rookSplaceno'], ['padl_rook'])),
      e('rook', 'Jasper Rook poslal na Saturn loď s dětskými botami. Účet nepřišel.', neni('padl_rook', 'rookSplaceno')),
      e('krahe', 'Osvald Krahe odevzdal velení a vrátil se k topení. Nahrávky své dcery dal do archivu.', neni('kraheMrtev')),
      e('krahe', 'Osvalda Kraheho uložili na třetím prstenci vedle dcery. Lin Varga tam šla sama.', je('kraheMrtev')),
      e('tove', 'Tove Sahl vozí poštu mezi Saturnem a Zemí. Jednou za měsíc letí jako vyjednavačka.'),
      e('ragna', 'Ragna Holt přišla na schůzi o rozdělení tepla a tři hodiny se hádala. Přišla i na další.'),
      e('brandl', 'Viktor Brandl odstoupil a píše rodinám mrtvých ze Saturnu. Odpovědělo mu zatím čtyřicet lidí.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      ...halm('Halmův poslední vzkaz Krahemu je v záznamu Majáku Saturn. Daniel Šíp ho pustí každému, kdo si o něj řekne.'),
    ],
  },
  {
    id: 'smir', nazev: 'Smír', kdyz: je('vyhra_slunovrat', 'stul'),
    text: scena(
      ['vypravec', 'Jednali na Lávce, v jídelně, protože jinde nešlo topení. Trvalo to devatenáct hodin.'],
      ['krahe', 'Než začneme, přečtu jména. Je jich dvacet tři tisíc sto čtrnáct. Kdo nechce, nemusí tu být.', neni('kraheMrtev')],
      ['ragna', 'Krahe by začal jmény mrtvých. Mám je tady, ale já to číst nedokážu.', je('kraheMrtev')],
      ['varga', 'Dejte mi je. Přečtu je já.', je('kraheMrtev')],
      ['vypravec', 'Nikdo neodešel. Střídali se ve čtení a skončili druhý den večer.'],
      ['brandl', 'Zimní usnesení ruším. Ten výpočet jsem dělal já a podepíšu to i s tím.'],
      ['ragna', 'To je papír. Kdy přiletí první loď s topením?'],
      ['varga', 'Je to v bodě jedna. Odlétá pozítří a poletíte s ní, ať na to dohlédnete.'],
      ['vypravec', 'První loď s topením odletěla k Saturnu na Štědrý den. Doletěla včas a naložená.'],
    ),
    epilog: [
      e('varga', 'Lin Varga opravila svoje hlášení o Lantern a podepsala ho podruhé. Velení si nechala.'),
      e('sip', 'Adam Šíp letěl k Saturnu první lodí. Daniel mu vynadal, že jde pozdě.', neni('padl_sip')),
      e('haas', 'Bruno a Jitka Haasovi vedou opravu Lávky. Hádají se o každou trubku.', kdyz(['posledniSmena'], ['padl_haas'])),
      e('haas', 'Bruno Haas opravuje Lávku. Nechal na vratech cedulku se jménem Jitky a hlídá, aby ji nikdo nesundal.', neni('padl_haas', 'posledniSmena')),
      e('roth', 'Kilián Roth vypovídal osm hodin. Tove Sahl seděla celou dobu v první řadě.', neni('padl_roth')),
      e('reyes', 'Inés Reyes prosadila, že značka „neodpovídat“ zmizela ze spojovacího řádu. Na každé volání se musí odpovědět.'),
      e('rook', 'Jasper Rook dostal vyznamenání a prodal ho. Za ty peníze převezl dalších devadesát lidí.', kdyz(['rookSplaceno'], ['padl_rook'])),
      e('rook', 'Jasper Rook dostal amnestii. Za měsíc ho zavřeli znovu, tentokrát za cigarety.', neni('padl_rook', 'rookSplaceno')),
      e('krahe', 'Osvald Krahe odletěl domů s nahrávkami své dcery. Poslouchá jednu denně.', neni('kraheMrtev')),
      e('krahe', 'Místo Osvalda Kraheho nechali u stolu volné. O jeho smrti mluví první bod dohody.', je('kraheMrtev')),
      e('tove', 'Tove Sahl vyjednává za Saturn. Je jí devatenáct a obě strany ji poslouchají.'),
      e('ragna', 'Ragna Holt kontroluje dodávky. Když se loď zpozdí o hodinu, volá kancléři osobně.'),
      e('brandl', 'Viktora Brandla čeká soud. Obhájce odmítl a výpočet přinesl sám.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      ...halm('Halmův dotaz, zda má opravdu střílet, je teď v učebnicích. I s odpovědí, kterou dostal.'),
    ],
  },
  {
    id: 'vitezstvi', nazev: 'Vítězství', kdyz: kdyz(['vyhra_slunovrat', 'cestaPrstenec'], ['zhasnuto']),
    text: scena(
      ['vypravec', 'Prstenec odlétal tři dny. Nikdo na něj nestřílel a nikdo s ním nemluvil.'],
      ['krahe', 'Přiletěli jsme si pro topení. Letíme domů bez něj. Do jara umřou další lidé.', neni('kraheMrtev', 'kraheZajat')],
      ['ragna', 'Přiletěli jsme si pro topení. Letíme domů bez něj. Do jara umřou další lidé.', je('kraheZajat')],
      ['ragna', 'Přiletěli jsme si pro topení. Letíme domů bez něj. Do jara umřou další lidé.', je('kraheMrtev')],
      ['brandl', 'Rada vám uděluje medaili. Předám ji zítra na náměstí.'],
      ['varga', 'A dodávky k Saturnu? O těch bude Rada jednat kdy?'],
      ['brandl', 'Po svátcích.'],
      ['vypravec', 'V Evropě se na Štědrý den topilo i svítilo. U Saturnu svítil jeden Maják.'],
      ['daniel', 'Tady Maják Saturn. Vrátilo se jich málo a nemají topení. Pošlete někoho, prosím.'],
      ['varga', 'Slyšela jsem to. Zimní usnesení pořád platí. Rada na něj zatím neměla čas.'],
    ),
    epilog: [
      e('varga', 'Lin Varga četla na náměstí jména padlých, naše i jejich. Rada jí to vytkla. Odevzdala velení.'),
      e('sip', 'Adam Šíp odletěl o Vánocích stíhačkou k Saturnu, bez povolení. Zůstal tam s bratrem.', neni('padl_sip')),
      e('haas', 'Haasovi bydlí na Lávce. Bruno opravuje Bastion a s Radou nemluví.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Haasovi bydlí na Lávce. Z Bastionu Bruno nic nezachránil a novou loď odmítl.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Bruno Haas odmítl medaili. Chtěl jen, aby Jitku zapsali mezi padlé. Trvalo to čtyři měsíce.', neni('padl_haas', 'posledniSmena')),
      e('roth', 'Kilián Roth vrátil medaili a přiložil výpověď o Lantern. Novináři ji otiskli celou.', neni('padl_roth')),
      e('reyes', 'Inés Reyes dál poslouchá vlnu Saturnu. Každý týden předává Radě hlášení. Odpověď zatím nedostala.'),
      e('rook', 'Jasper Rook létá k Saturnu dvakrát měsíčně. Vozí topná tělesa a Rada o tom ví.', neni('padl_rook')),
      e('krahe', 'Osvald Krahe dovezl domů každého, koho mohl, a odevzdal velení Ragně.', neni('kraheMrtev', 'kraheZajat')),
      e('krahe', 'Osvald Krahe je ve vězení na Zemi. Vyměnit ho Rada odmítla.', kdyz(['kraheZajat'], ['kraheMrtev'])),
      e('krahe', 'Kdo dal rozkaz zabít Osvalda Kraheho, se Prstenec dozvěděl za týden. Od té doby neodpovídá.', je('kraheMrtev')),
      e('tove', 'Tove Sahl odletěla domů. Jednat přestala a přihlásila se ke stíhačům.'),
      e('brandl', 'Viktor Brandl byl znovu zvolen. O příloze C se ho na žádném mítinku nikdo nezeptal.'),
      ...PADLI, ...MRAZOVA, ...MRAZOVA_NA_IO,
      e('halm', 'Halm dostal státní pohřeb. O tom, že se třikrát ptal, v projevu nepadlo slovo.', neni('jednani')),
      e('halm', 'Halm dostal státní pohřeb. Lin Varga tam přečetla, na co se Rady třikrát ptal a co mu odpověděla.', je('jednani')),
    ],
  },
  {
    id: 'dvere', nazev: 'Zavřené dveře',
    text: scena(
      ['vypravec', 'Majáky zhasínaly od nejvzdálenějšího. Saturn, Jupiter, Mars a nakonec Země.'],
      ['daniel', 'Průchod se zavírá. Zůstanu tady s ostatními. Řekněte to prosím bráchovi, pokud mě slyšíte.'],
      ['brandl', 'Je hotovo. Prstenec už k nám nedoletí. Lodě vraťte do doků.'],
      ['varga', 'Na druhé straně zůstali naši lidé. Kolik jich tam je, nevíte, a já taky ne.'],
      ['krahe', 'Moji lidé zůstali na vaší straně a domů se nedostanou. Kam s nimi?', neni('kraheMrtev', 'zhasnuto')],
      ['vypravec', 'Bez Majáku trvá cesta k Saturnu devět let. Rádiová zpráva tam letí osmdesát minut.'],
      ['reyes', 'Tady Země, Inés Reyes. Volám Saturn. Slyší mě někdo?'],
    ),
    epilog: [
      e('varga', 'Lin Varga hledá seznam všech, kdo zůstali za Majáky. Zatím má čtyři tisíce jmen.'),
      e('sip', 'Adam Šíp mluví s bratrem jednou týdně. Na každou odpověď čeká skoro tři hodiny.', neni('padl_sip')),
      e('haas', 'Bruno a Jitka Haasovi přestavují Bastion na cestu k Saturnu. Potrvá devět let. Přihlásilo se dvě stě lidí.', kdyz(['posledniSmena'], ['padl_haas', 'ztracen_basta'])),
      e('haas', 'Bruno a Jitka Haasovi stavějí loď na cestu k Saturnu. Potrvá devět let. Přihlásilo se dvě stě lidí.', kdyz(['posledniSmena', 'ztracen_basta'], ['padl_haas'])),
      e('haas', 'Bruno Haas přestavuje Bastion na cestu k Saturnu. Potrvá devět let. Je mu jednašedesát a poletí.', neni('padl_haas', 'posledniSmena', 'ztracen_basta')),
      e('haas', 'Bruno Haas staví loď na cestu k Saturnu. Potrvá devět let. Je mu jednašedesát a poletí.', kdyz(['ztracen_basta'], ['padl_haas', 'posledniSmena'])),
      e('roth', 'Kilián Roth poslal Radě výpověď o Lantern. Když ji odložila, přečetl ji ve vysílání.', neni('padl_roth')),
      e('rook', 'Jasper Rook přišel o všechny trasy. Hledá lidi, kteří by uměli postavit nový Maják.', neni('padl_rook')),
      e('krahe', 'Osvald Krahe opravuje topení v ubytovně, kde žijí jeho lidé. Rada jim odmítla dát papíry.', neni('kraheMrtev', 'zhasnuto')),
      e('krahe', 'Osvald Krahe zůstal na druhé straně. Naposledy se ozval v lednu, že jim dochází palivo.', kdyz(['zhasnuto'], ['kraheMrtev'])),
      e('krahe', 'O smrti Osvalda Kraheho se u Saturnu dozvěděli až po zavření. Odpověděli jedním slovem: „Přijato.“', je('kraheMrtev')),
      e('tove', 'Tove Sahl byla u Saturnu, když se průchod zavřel. Každý den se ptá, kdy ho otevřeme.', je('zhasnuto', 'toveVolna')),
      e('tove', 'Tove Sahl zůstala na Zemi a domů nemůže. S Radou odmítá mluvit.', neni('zhasnuto')),
      e('tove', 'Tove Sahl zůstala na Zemi a domů nemůže. S Radou odmítá mluvit.', kdyz(['zhasnuto'], ['toveVolna'])),
      e('brandl', 'Viktor Brandl podepsal Opatření dvanáct jako dočasné, na tři roky.'),
      ...PADLI, ...MRAZOVA,
      ...halm('Vyšetřování Lantern Rada zastavila. Hlavní svědek, admirál Halm, je po smrti.'),
      e('reyes', 'Inés Reyes volá Saturn každý den v poledne. Sedmnáctý den se ozvalo dvojí zaťukání.'),
    ],
  },
]
