/**
 * Lidé tažení. Hlášky do vysílačky: zasah = svaz dostává palbu, uspech = ničí soupeře,
 * ztraty = přišel o hodně lodí, zlom = láme se, kousek = mistrovský kousek, rozkaz = potvrzení.
 */
import type { NovySvaz, Postava } from '../tazeni/typy'

const varga: Postava = {
  id: 'varga', jmeno: 'Lin Varga', funkce: 'Náčelnice štábu', strana: 'nasi', portret: 'varga', kousek: 'zed',
  povaha: 'Mrtvé si píše jménem, tužkou, do sešitu. Číslo podle ní nikdo nepohřbil.',
  hlasky: {
    zasah: ['Zásah. Káva přežila.', 'Trup drží. Mně se třesou ruce, toho si nevšímejte.', 'Zavřít trojku. Kdo je uvnitř, ven zadem!', 'Tohle bylo blízko. Blízko nemám ráda.', 'Třetí paluba netěsní. Dýchejte úsporně.', 'Pálí po nás. Všimla jsem si.'],
    uspech: ['O jednoho míň. Nezastavovat.', 'Podle plánu. To je podezřelé.', 'Hezky. Dál.', 'Viděli jste to? Já zrovna mrkla.', 'Cíl je pryč. Kdo je nejblíž dalšímu?', 'Přesně. Víc k tomu nemám.'],
    ztraty: ['Chci jména. Všechna.', 'Kolik jich bylo na palubě? Přesně.', 'Čluny ven. Hned.', 'Dneska budu psát dlouho.', 'Přicházíme o lidi. Dělejte s tím něco.', 'Došla mi stránka.'],
    zlom: ['Ustupujeme. Popořadě, prosím.', 'Už je neudržím.', 'Řada se trhá. Sbírám, co zbylo.', 'Couváme. Neradi, ale couváme.', 'Stahuju je. Vynadáte mi potom.', 'Kovárna končí. Kryjte nám záda.'],
    kousek: ['Zeď. Nikdo neprojde.', 'Zavřít řady. Úplně.', 'Ať si vyberou stranu. Je to jedno.', 'Boky, záda, strop. Všechno zavřít.', 'Stojíme. Od toho zeď je.', 'Teď nás můžou obcházet do rána.'],
    vitezstvi: ['Hotovo. Podá mi někdo vodu?', 'Vyhráli jsme. Jdu se podívat, kdo chybí.', 'Konec palby. Sebrat všechny. I jejich.', 'Dobrá práce. Víckrát to neřeknu.', 'Je ticho. Nechte mi ho chvilku.', 'Vyhráli jsme. Sednu si, až budou všichni uvnitř.'],
    rozkaz: ['Rozumím.', 'Provedu.', 'Jdeme na to.', 'To půjde.', 'Dobře. Letíme.', 'Mám to.'],
  },
}

const sip: Postava = {
  id: 'sip', jmeno: 'Adam Šíp', funkce: 'Velitel stíhačů, Jestřábi', strana: 'nasi', portret: 'sip', kousek: 'prulet',
  povaha: 'Dluží dvacku skoro každému ve flotile. Tvrdí, že je to pojistka: dlužníka nikdo nenechá umřít.',
  hlasky: {
    zasah: ['Au. To byl můj oblíbený motor!', 'Střílejí po mně! Drzost.', 'Křídlo pryč. Mám ještě jedno.', 'Uhnul jsem. Skoro.', 'Někdo tu umí mířit. Nelíbí se mi to.', 'Bliká mi tu všechno. Je to hezké.'],
    uspech: ['Mám ho! Komu dlužím o dvacku míň?', 'Dole je. Další, prosím.', 'Viděl to někdo? Řekněte, že jo.', 'Dobré ráno! Teda dobrou noc.', 'Jestřábi, bodujeme!', 'Ani nevěděl, odkud jsem přiletěl.'],
    ztraty: ['Kluci, držte se u mě. Slyšíte?', 'Kde je dvojka? Dvojko, ozvi se.', 'Je nás tu nějak málo.', 'Těm jsem dlužil. Sakra.', 'To byl špatný nápad. Můj, já vím.', 'Přestaňte padat! To je rozkaz!'],
    zlom: ['Jestřábi, pryč odsud!', 'Nemám s kým letět. Couvám.', 'Dneska hrdina nejsem. Mizíme.', 'Zdrhám. Ano, slyšíte dobře.', 'Došlo nám štěstí. Domů!', 'Rozletět se! Sejdeme se doma.'],
    kousek: ['Skrz ně. Rovně a bez brzdění.', 'Zavřete oči, projedu prostředkem.', 'Tohle mi Lin zakázala. Jdeme na to.', 'Držte si čepice!', 'Mezi nimi je díra. Teda bude.', 'Kdo bude na druhé straně poslední, platí.'],
    vitezstvi: ['A teď se jdu vyspat. Na týden.', 'Vyhráli jsme? Já vím. Byl jsem tam.', 'Všichni zpátky? Spočítejte to ještě jednou.', 'Tohle se bude vyprávět. Postarám se o to.', 'Jestřábi, domů! Kdo nemá motor, ať zamává.', 'Brácha tomu neuvěří.'],
    rozkaz: ['Už tam jsem.', 'Konečně něco rychlého.', 'S radostí.', 'Letím. Nečekejte s večeří.', 'Jasně!', 'Tak jo, držte mi místo.'],
  },
}

const haas: Postava = {
  id: 'haas', jmeno: 'Bruno Haas', funkce: 'Hlavní mechanik, bitevní loď Bašta', strana: 'nasi', portret: 'haas', kousek: 'oprava',
  povaha: 'S loděmi mluví hezky, s lidmi když musí. Jeho žena Jitka slouží na stanici Lávka nad Evropou.',
  hlasky: {
    zasah: ['Neboj, holka, to zacelím.', 'Kdo ti to udělal? Ukaž.', 'Plát sedm prasklý. Mám ještě osm.', 'Čtyřicet let v provozu. Tohle nic není.', 'Slyším, jak vrže. Vrže zdravě.', 'Klid, Bašto. Klid.'],
    uspech: ['Vidíš, že to umíš.', 'Dobrá rána. Hodná.', 'Tamten už nedojede.', 'Pomalu, ale pořádně.', 'Škoda té lodi. Byla pěkná.', 'To byl reaktor. Ten už nikdo neposkládá.'],
    ztraty: ['Tohle nespravím.', 'Měl jsem ji od kýlu. Od kýlu.', 'Neumírej mi tady, slyšíš?', 'Dejte mi hodinu. Nemáte hodinu, že.', 'Další vrak. Znal jsem její zvuk.', 'Nemám z čeho brát. Došlo to.'],
    zlom: ['Stroje stojí. Táhneme ji pryč.', 'Dost. Víc z ní nedostanu.', 'Vezu je zpátky. Nadávejte si.', 'Došla jí pára. Couvám.', 'Holka, jde se domů.', 'Nezlobte se na ni. Snažila se.'],
    kousek: ['Klíče ven. Spravíme to za letu.', 'Kdo má ruce, ten svařuje.', 'Vydrž, holka. Minutu.', 'Vrak? To poznám já, až to bude vrak.', 'Páska a drát. Kladivo až nakonec.', 'Tahle ještě poletí. A tamta taky.'],
    vitezstvi: ['Tak pojďte, holky. Jdu vás poslechnout.', 'Nic nemačkejte, než to projdu.', 'Hodná. Hodná holka.', 'Vyhráli. Kdo to bude spravovat, to víme.', 'Nechte je vychladnout.', 'Jitce napíšu, že nic nebylo.'],
    rozkaz: ['Jedem, holka.', 'Pomalu, ale jede.', 'Slyšela jsi. Kupředu.', 'Dobře.', 'Když musíme.', 'Přidám, ale bude vrzat.'],
  },
}

const roth: Postava = {
  id: 'roth', jmeno: 'Kilián Roth', funkce: 'Velitel torpédovců, Krtci', strana: 'nasi', portret: 'roth', kousek: 'salva',
  povaha: 'O oko přišel první den války. Řekne vám všechno, na co se zeptáte. Na tohle se nikdo nezeptal.',
  hlasky: {
    zasah: ['Zásah. Žijeme.', 'Zažil jsem horší.', 'Nestojí to za řeč.', 'Pálí krátce. Zatím.', 'Přišli jsme o světla. Nevadí.', 'Našli nás. Trvalo jim to.'],
    uspech: ['Cíl nemá záď.', 'Trefa.', 'Tam už nikdo není.', 'Stačila jedna rána. Druhá byla ze zvyku.', 'Hoří. Pokračuju.', 'Na tohle mi jedno oko stačí.'],
    ztraty: ['Umírají mi lidi. Víte o tom?', 'Tohle byla chyba. Ne jejich.', 'Trubice jsou nabité a není kdo vystřelí.', 'Zapište to. Přesně, ne hezky.', 'Měl jsem je dostat domů.', 'Krtci krvácejí.'],
    zlom: ['Končíme. Nemá to smysl.', 'Utíkáme. Jiné slovo na to nemám.', 'Tady jsme prohráli. Jdu pryč.', 'Nemám čím střílet.', 'Stahuju je, dokud je co.', 'Jestli chcete zázrak, volejte jinam.'],
    kousek: ['Jedna rána. Pak budu mlčet.', 'Všechno do trubic. Všechno.', 'Dýchat. Mířit. Teď.', 'Tohle uslyší až doma.', 'Nadechli se. Pal.', 'Vidím přesně, kam to chci.'],
    vitezstvi: ['Vyhráli jsme. Radost mít nemusím.', 'Konec. Vypněte mi někdo to oko.', 'Přežili jsme. Dál to nerozebírejte.', 'Neslavte, dokud nesebereme čluny.', 'Trubice prázdné. Hlava taky.', 'Stačí.'],
    rozkaz: ['Ano.', 'Chápu.', 'Jdeme blíž.', 'Budete to mít.', 'Dá se.', 'Je to riziko. Letím.'],
  },
}

const reyes: Postava = {
  id: 'reyes', jmeno: 'Inés Reyes', funkce: 'Spojení a rušení, fregaty Ježci', strana: 'nasi', portret: 'reyes', kousek: 'ruseni',
  povaha: 'Usíná s rádiem v uchu. Slyší i to, co se vysílat nemělo, a neumí to neslyšet.',
  hlasky: {
    zasah: ['Slyšela jsem to dřív, než to přišlo.', 'Praská mi levý kanál. A levý bok.', 'Anténa pryč! Druhou nedám.', 'Zvenku to znělo hůř.', 'Ježci drží. Trochu nás ohnuli.', 'Bouchlo to v e moll. Fakt.'],
    uspech: ['Jeden hlas míň na jejich vlně.', 'Zmlkli. Uprostřed slova.', 'Chytili jsme je při řeči.', 'Kosíme to! Slyším, jak si uhýbají.', 'Nadávají nám. To je dobré znamení.', 'Na jejich vlně je najednou místo.'],
    ztraty: ['Volám Ježek čtyři. Volám Ježek čtyři.', 'Svítí jim mikrofon. Nikdo nemluví.', 'Pusťte mě k nim, někdo klepe na trup!', 'Těch prázdných kanálů je moc.', 'Slyším je. Prosím, pošlete tam někoho.', 'Znám jejich hlasy. Všechny.'],
    zlom: ['Ježci se stahují. Opakuju, stahují.', 'Není koho svolávat.', 'Máme jen šum. Couvám.', 'Ztrácím je po jednom. Pryč!', 'Nikdo neodpovídá. Letíme zpátky.', 'Vypínám. Nechte mi otevřenou záložní vlnu.'],
    kousek: ['Pšššt.', 'Beru jim zvuk.', 'Teď slyší jen sami sebe.', 'Zpívám jim do přijímače. Nahlas.', 'Vypínám jim rádio. I s večerním pořadem.', 'Nechte je volat. Nikdo to nezvedne.'],
    vitezstvi: ['Slyšíte to? Nic. Krása.', 'Všem na vlně: můžete dýchat.', 'Volají o pomoc. Smím jim odpovědět?', 'Vypínám rušičku. Zapínám písničky.', 'Ježci, ozvěte se mi. Po jednom, prosím.', 'Zpráva letí domů. Chvíli jí to potrvá.'],
    rozkaz: ['Příjem.', 'Slyším vás čistě.', 'Potvrzuji, letím.', 'Předám. Už to vědí.', 'Beru. Jdu na druhý kanál.', 'Rozumím, bez šumu.'],
  },
}

const rook: Postava = {
  id: 'rook', jmeno: 'Jasper Rook', funkce: 'Pašerák, majitel tankovací stanice', strana: 'sami', portret: 'rook', kousek: 'navnada',
  povaha: 'Prodá vám cokoli, někdy i dvakrát. Lidi ne. Kdo se na to zeptá, dostane účet za otázku.',
  hlasky: {
    zasah: ['Tohle bylo pojištěné! Myslím.', 'Účtuju si škodu na laku.', 'Střílejí na zboží. Barbaři.', 'Zase ten samý bok. Je na splátky.', 'Vaše admirálstvo, tohle nebylo v ceně!', 'Uhýbám. Za uhýbání se připlácí.'],
    uspech: ['Prodáno.', 'Reklamace nebereme.', 'Dva za cenu jednoho!', 'Ten mi stejně dlužil.', 'Vrak je můj. Jen říkám.', 'Zákazník odešel nespokojen.'],
    ztraty: ['Ne. Tuhle posádku ne.', 'Tohle nedokážu nikomu vyúčtovat.', 'Znali jsme se dvacet let. Dvacet.', 'Přestávám vydělávat. A nejen peníze.', 'Moji lidi nejsou v ceně, slyšíte?', 'Kdo to teď řekne jejich mámám?'],
    zlom: ['Obchod je u konce. Zavíráme!', 'Sbalit krám, mizíme.', 'Smlouva mluví o letu, ne o pohřbu.', 'Tady se nedá vydělat. Pryč.', 'Znám zadní východ. Vždycky ho znám.', 'Můj nejlepší trik? Útěk.'],
    kousek: ['Hej, chlapi! Tady mám všechno zadarmo!', 'Vyvěšuju ceduli VÝPRODEJ.', 'Přesně tak, honte toho nejhezčího.', 'Pojďte za mnou. Už šli i chytřejší.', 'Prázdné kontejnery, plné světel. Berou.', 'Dívejte se na mě. Na mě se kouká dobře.'],
    vitezstvi: ['Fakturu pošlu zítra. Dneska piju.', 'Vyhrálo se. Kdo bere stříbro z vraků?', 'Lidi tomu řeknou hrdinství. Já přesčas.', 'Přežil jsem i tuhle spolupráci.', 'Vidíte? A přitom jsem levný.', 'Nikomu neříkejte, že jsem pomáhal.'],
    rozkaz: ['Za tuhle cenu? Budiž.', 'Připisuju na účet.', 'Pro vás vždycky. Tedy dnes.', 'Dohodnuto.', 'Znám zkratku.', 'Vaše přání, moje provize.'],
  },
}

const krahe: Postava = {
  id: 'krahe', jmeno: 'Osvald Krahe', funkce: 'Velitel flotily Prstence', strana: 'jejich', portret: 'krahe', kousek: 'slib',
  povaha: 'Drží slovo na minutu přesně. Na můstku pěstuje rajčata a nikomu neřekne proč.',
  hlasky: {
    zasah: ['Beru na vědomí.', 'V zimě bylo hůř.', 'Zavřete přepážku. Potichu, prosím.', 'Drží. Svařovali jsme to sami.', 'Rajčata v pořádku? Dobře.', 'Připište to k jistině.'],
    uspech: ['Nemá motory. Nechte ji být.', 'Nestřílejte, spouštějí čluny.', 'Dobrá posádka. Zapište jméno lodi.', 'To stačí. Další.', 'Nehlaste mi to radostně.', 'Ta už nám neublíží. Dál.'],
    ztraty: ['Čtěte mi jména. Pomalu.', 'Ti kluci se narodili po zimě.', 'Zaplatili za mě. To se dělat nemá.', 'Kdo zůstal, ať mluví. Poslouchám.', 'Řeknu to jejich rodičům sám.', 'Dost. Tohle je moc.'],
    zlom: ['Stáhněte se. Tentokrát to nařizuju.', 'Dneska platíme my.', 'Nikdo tu nezůstane. Ani mrtví.', 'Couváme. V řadě, jak se patří.', 'Věděl jsem, že ten den přijde.', 'Zhasněte. Odlétáme.'],
    kousek: ['Tady Krahe. Slíbil jsem vás dovézt zpátky.', 'Poslouchejte. Jsem s vámi na vlně.', 'Přešli jsme zimu. Přejdeme i tohle.', 'Moje slovo znáte. Platí.', 'Držte řadu. Já se nehnu první.', 'Dívejte se na moji loď. Svítí.'],
    vitezstvi: ['Konec. Hodina na raněné, na obou stranách.', 'Dnešek je splacený.', 'Nejásejte. Slyší nás.', 'Vypněte věže. Topení nechte.', 'Přepočítejte se. Já počkám.', 'Tohle jsem nechtěl vyhrát.'],
    rozkaz: ['Dobře.', 'Na minutu přesně.', 'Máte moje slovo.', 'Budu tam.', 'Tak to bude.', 'Splním.'],
  },
}

const brandl: Postava = {
  id: 'brandl', jmeno: 'Viktor Brandl', funkce: 'Kancléř Rady', strana: 'sami', portret: 'brandl',
  povaha: 'Na dopisy odpovídá vlastní rukou a spí čtyři hodiny. V zásuvce má třicet osm let jednu tabulku.',
}

/* ---- Vedlejší hlasy ---- */
const halm: Postava = {
  id: 'halm', jmeno: 'Justus Halm', funkce: 'Admirál flotily, loď Zvonice', strana: 'nasi', portret: null,
  povaha: 'Zapomíná hrnky po celé flotile. Jména lidí nikdy.',
  hlasky: {
    zasah: ['Dobrý. Aspoň vím, že jste vzhůru.', 'Kdo mi rozlil čaj?', 'Zvonice drží.', 'Jen poklepali.'],
    uspech: ['Tak. A teď pomalu.', 'Dobře mířeno, děti.', 'Vidíte? Žádný spěch.', 'Jeden je pryč.'],
    ztraty: ['Kdo to byl? Ptám se, kdo to byl.', 'Spusťte čluny.', 'Tohle mám na svědomí já.', 'Držte se u mě.'],
    zlom: ['Leťte domů. Já to tu dozvoním.', 'Pryč od Zvonice!', 'To nic. To nic.', 'Nečekejte na mě.'],
    kousek: ['Ještě jednou, děti.', 'Všichni za mnou.', 'Tohle ještě umím.', 'Dívejte se a učte se.'],
    vitezstvi: ['Uvařte čaj.', 'Domů.', 'Dobře to dopadlo. Tentokrát.', 'Spočítejte lidi.'],
    rozkaz: ['Rád poslechnu někoho mladšího.', 'Dobře, dobře.', 'Už se šourám.', 'Jak je libo.'],
  },
}
const tove: Postava = {
  id: 'tove', jmeno: 'Tove Sahl', funkce: 'Průzkumnice Prstence', strana: 'jejich', portret: null,
  povaha: 'Devatenáct let, hvězdné mapy z hlavy. Matka jí letěla vyjednávat a nevrátila se.',
  hlasky: {
    zasah: ['Trefili nás. Podruhé už ne!', 'To nic, to nic, letím dál.', 'Mám díru v křídle a nic v kapsách.', 'Doma nás to učili bez štítu.'],
    uspech: ['Mám ho. Fakt ho mám!', 'Uhněte, strejdo!', 'Sundala jsem ho. Nikomu to neříkejte.', 'Tak tohle bylo za mámu.'],
    ztraty: ['Kde jsou ostatní?', 'Nevidím jejich světla.', 'Byli mladší než já.', 'Prosím, ať se někdo ozve.'],
    zlom: ['Nemůžu. Nemůžu dál.', 'Letím pryč, nezlobte se.', 'Zpátky! Všichni zpátky!', 'Já nechci být poslední.'],
    kousek: ['Znám tenhle kus tmy. Za mnou.', 'Teď zhasnout. A zatočit.', 'Doma tomu říkáme kluzák.', 'Koukejte.'],
    vitezstvi: ['Ono to skončilo?', 'Můžu rozsvítit?', 'Žijeme. To se bude Osvald zlobit.', 'Chci domů. Kterýmkoli směrem.'],
    rozkaz: ['Jo.', 'Dobře, zkusím to.', 'Letím.', 'Vím kudy.'],
  },
}
const ragna: Postava = {
  id: 'ragna', jmeno: 'Ragna Holt', funkce: 'Velitelka svazu Exekuce', strana: 'jejich', portret: null, kousek: 'lov',
  povaha: 'V zimě jí byly čtyři. Pamatuje si hlad a nic předtím.',
  hlasky: {
    zasah: ['Aspoň mě to zahřálo.', 'Škrábnutí. Vraťte to i s úroky.', 'Zima bolela víc.', 'Míří jako úředníci.'],
    uspech: ['Zabaveno.', 'Vyklizeno.', 'Další dlužník.', 'Doručeno do vlastních rukou.'],
    ztraty: ['Tak ať to má cenu!', 'Nezastavujte. Kdo stojí, umrzne.', 'Tohle mi zaplatí dvakrát.', 'Nečtěte mi jména. Teď ne.'],
    zlom: ['Nekončíme. Jen odcházíme.', 'Přijdu znovu. Vždycky přijdu.', 'Zpátky, a zapamatovat si je.', 'Tohle nebyla poslední upomínka.'],
    kousek: ['Vidíte toho kulhavého? Ten je náš.', 'Neutečete. Nemáte kam.', 'Lov začíná.', 'Držte se jich. Až do konce.'],
    vitezstvi: ['Tak takhle chutná teplo.', 'Kdo se dneska směje, úředníci?', 'Zapečetit a dál.', 'Konečně.'],
    rozkaz: ['Rychle.', 'Bez řečí.', 'Hotovo dřív, než dořeknete.', 'Jdeme jim vypnout topení.'],
  },
}
const moll: Postava = {
  id: 'moll', jmeno: 'Edita Moll', funkce: 'Komisařka Rady, svaz Dohled', strana: 'sami', portret: null,
  povaha: 'Mluví v paragrafech a nikdy nezvýšila hlas. Zatím nemusela.',
  hlasky: {
    zasah: ['Poškozujete majetek Rady.', 'Zaprotokolujte to.', 'Za tohle dostanete dopis.', 'Přitěžující okolnost.'],
    uspech: ['V souladu s nařízením.', 'Věc uzavřena.', 'Odpor pominul.', 'Příště si přečtěte rozkaz.'],
    ztraty: ['Vyžádejte si náhradu. Za loď i posádku.', 'Tohle v plánu nebylo.', 'Kdo za to nese odpovědnost?', 'Pokračujte podle bodu dvě.'],
    zlom: ['Přerušuji jednání.', 'Odcházím z úřední moci.', 'Tohle nepodepíšu.', 'Zásah se odkládá.'],
    kousek: ['Podle paragrafu dvanáct.', 'Mám na to razítko.', 'Vykonejte.', 'Bez odkladu.'],
    vitezstvi: ['Pořádek je obnoven.', 'Podepište se tady dole.', 'Hlášení odesílám.', 'Případ se odkládá.'],
    rozkaz: ['Vzato na vědomí.', 'Provedeme.', 'V mezích předpisu.', 'Orazítkováno.'],
  },
}
const dorn: Postava = {
  id: 'dorn', jmeno: 'Aleš Dorn', funkce: 'Kapitán marsovské domobrany', strana: 'nasi', portret: null,
  povaha: 'Dřív řídil přístav. Bitvu bere jako velmi špatně zvládnuté parkování.',
  hlasky: {
    zasah: ['Kdo to tu zaparkoval?!', 'Nárazník ulítl. Zbytek jede.', 'Tady je zákaz střelby!', 'Plaší mi to lodě.'],
    uspech: ['Odtaženo.', 'Tak. A je místo.', 'Tenhle už stát nebude.', 'Botička nasazena.'],
    ztraty: ['Stáli v řadě. V řadě mělo být bezpečno.', 'Znám jejich maminky.', 'Pomoc na molo tři! Kdokoli!', 'To nejsou vojáci, proboha.'],
    zlom: ['Přístav zavírá!', 'Vyklidit! Všichni vyklidit!', 'Já na tohle neměl školení.', 'Couvat, couvat, stop, couvat!'],
    kousek: ['Všichni na svá místa. Přesně na čáru.', 'Průjezd zakázán.', 'Teď hvízdnu a pojede to.', 'Takhle se dělá zácpa.'],
    vitezstvi: ['Přístav otevřen.', 'Dneska nikdo parkovné neplatí.', 'Odjíždějte prosím po jednom.', 'My jsme to fakt zvládli?'],
    rozkaz: ['Kam to mám postavit?', 'Couváme. Ehm, letíme.', 'Jasně.', 'Uvolňuju kotviště.'],
  },
}
const hlas = (id: string, jmeno: string, funkce: string, strana: Postava['strana'], povaha: string): Postava => ({ id, jmeno, funkce, strana, portret: null, povaha })

export const POSTAVY: Record<string, Postava> = {
  varga, sip, haas, roth, reyes, rook, brandl, krahe,
  halm, tove, ragna, moll, dorn,
  daniel: hlas('daniel', 'Daniel Šíp', 'Technik saturnského Majáku', 'nasi', 'Adamův starší bratr. Opraví všechno kromě Adama.'),
  mraz: hlas('mraz', 'Apolena Mrázová', 'Archivářka na Io', 'sami', 'Dvacet dva let sama s krabicemi. Bez žádanky vám nedá ani dobrý den.'),
  jitka: hlas('jitka', 'Jitka Haasová', 'Vedoucí směny, stanice Lávka', 'nasi', 'Brunova žena. Ze směny ještě nikdy neodešla dřív.'),
  alma: hlas('alma', 'Alma', 'Hlas na staré nahrávce', 'jejich', 'Hlásí teplotu, protože táta spí.'),
}

/** Flotila po Halmově smrti. První svaz je vlajkový a tažením projde vždycky. */
export const POCATECNI: NovySvaz[] = [
  { id: 'kovarna', jmeno: 'Kovárna', trida: 'krizniky', lodi: 26, velitel: 'varga', zkusenost: 1 },
  { id: 'jestrabi', jmeno: 'Jestřábi', trida: 'stihaci', lodi: 52, velitel: 'sip', zkusenost: 1 },
  { id: 'basta', jmeno: 'Bašta', trida: 'bitevni', lodi: 4, velitel: 'haas', zkusenost: 1 },
  { id: 'krtci', jmeno: 'Krtci', trida: 'torpedovci', lodi: 22, velitel: 'roth', zkusenost: 1 },
  { id: 'jezci', jmeno: 'Ježci', trida: 'fregaty', lodi: 26, velitel: 'reyes', zkusenost: 1 },
]
/** Kdo z hrdinů má v tažení svůj svaz (kvůli odchodu ze flotily). */
export const SVAZ_HRDINY: Record<string, string> = { sip: 'jestrabi', haas: 'basta', roth: 'krtci', reyes: 'jezci', rook: 'bezdokladu' }
