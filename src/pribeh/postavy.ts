/**
 * Lidé tažení. Hlášky do vysílačky: zasah = svaz dostává palbu, uspech = ničí soupeře,
 * ztraty = přišel o hodně lodí, zlom = láme se, kousek = mistrovský kousek, rozkaz = potvrzení.
 */
import type { NovySvaz, Postava } from '../tazeni/typy'

const varga: Postava = {
  id: 'varga', jmeno: 'Lin Varga', funkce: 'Náčelnice štábu', strana: 'nasi', portret: 'varga', kousek: 'zed',
  povaha: 'Lodě vede podle předpisu a mrtvé si píše jménem. Admirálovi Halmovi dělala náčelnici štábu šest let.',
  hlasky: {
    zasah: ['Meridian má zásah. Loď je pohyblivá.', 'Protržený trup na levoboku, uzavíráme sekci.', 'Míří na nás. Potřebujeme krytí.', 'Druhý zásah do stejného místa.', 'Meridian drží, ale dlouho to nevydrží.', 'Přišli jsme o věž, střílíme dál.'],
    uspech: ['Cíl zničen. Přecházíme na další.', 'Potvrzuji zásah, loď je vyřazená.', 'Rozpadá se jim řada.', 'Jejich křižník hoří a odpadává.', 'Funguje to. Pokračujeme stejně.', 'Mají o loď míň, vracejí palbu slaběji.'],
    ztraty: ['Ztrácíme lodě. Stáhněte nás, nebo pomozte.', 'Ztratili jsme další lodě. Posílám pro ně čluny.', 'Takhle z nás za chvíli nic nezbude.', 'Další loď se neozývá.', 'Potřebuju vystřídat, řada je prořídlá.', 'Máme velké ztráty. Chci to hlásit jasně.'],
    zlom: ['Posádky už neposlouchají. Ustupujeme.', 'Meridian ustupuje, kryjte nás.', 'Řadu neudržím, stahuju se.', 'Lodě se obracejí samy. Nezastavím je.', 'Odcházíme, dokud máme čím letět.', 'Ústup. Pořadí podle čísel, žádný zmatek.'],
    kousek: ['Uzavřít řadu, štíty dopředu.', 'Všechny křižníky bok po boku. Tady stojíme.', 'Zavřete mezery, nic neprojde.', 'Meridian drží linii. Schovejte se za nás.', 'Obranné postavení. Věže na torpéda.', 'Vydržíme jedno kolo proti komukoli.'],
    vitezstvi: ['Boj skončil. Sečteme lodě a lidi.', 'Soupeř odlétá. Nepronásledovat.', 'Zastavte palbu a vyšlete záchranné čluny.', 'Máme to za sebou. Chci hlášení od všech svazů.', 'Pole je naše. Raněné na Meridian.', 'Hotovo. Půl hodiny a letíme dál.'],
    rozkaz: ['Rozumím.', 'Provedu.', 'Meridian potvrzuje.', 'Obracíme.', 'Jdeme na místo.', 'Ano, hned.'],
  },
}

const sip: Postava = {
  id: 'sip', jmeno: 'Adam Šíp', funkce: 'Velitel stíhačů, svaz Kestrel', strana: 'nasi', portret: 'sip', kousek: 'prulet',
  povaha: 'Nejlepší pilot flotily a ví to. Od chvíle, kdy se starší bratr upsal na Maják, za něj domů píše on.',
  hlasky: {
    zasah: ['Dostal jsem to do křídla, letím dál.', 'Mám někoho za zadkem, sundejte ho!', 'Kestrel pod palbou, uhýbáme.', 'Tady je moc hustá palba!', 'Schytala to celá dvojka!', 'Jsou rychlejší, než jsme čekali.'],
    uspech: ['Mám ho!', 'Sestřel, jdu po dalším.', 'Zezadu nás vůbec nečekali.', 'Je dole. Kdo je nejblíž?', 'Trefili jsme motory, už se nehne.', 'Rozbili jsme je, utíkají.'],
    ztraty: ['Trojko, ozvi se. Trojko!', 'Je po celé jedné letce.', 'Kluci padají, musíme odsud.', 'Je nás málo, potřebuju pomoct!', 'Petr to dostal. Nestihl se katapultovat.', 'Takhle tu všichni zůstaneme.'],
    zlom: ['Kestrel to balí, letíme zpátky!', 'Nejde to, stahuju je.', 'Všichni pryč, každý po svém!', 'Už nemám s kým útočit.', 'Končíme, kryjte nás při návratu.', 'Obracíme to, je jich moc!'],
    kousek: ['Proletíme jim středem, držte se mě!', 'Plný plyn, skrz ně a ven.', 'Letím přímo na ně. Za mnou!', 'Než se otočí, jsme za nimi.', 'Kestrel útočí, uvolněte nám cestu.', 'Mezera mezi křižníky, tam to vezmu.'],
    vitezstvi: ['Kestrel se vrací. Kdo chybí?', 'Mají dost, odlétají!', 'Přistáváme. Připravte záchranku, vezeme raněné.', 'Vyhráli jsme. Teď najít ty, co se katapultovali.', 'Dobrá práce, všichni. Fakt dobrá.', 'Hotovo, letíme domů.'],
    rozkaz: ['Jasně.', 'Už letíme.', 'Beru si to.', 'Kestrel rozumí.', 'Jdu na to.', 'Za chvíli jsme tam.'],
  },
}

const haas: Postava = {
  id: 'haas', jmeno: 'Bruno Haas', funkce: 'Hlavní mechanik a velitel svazu Bastion', strana: 'nasi', portret: 'haas', kousek: 'oprava',
  povaha: 'Bastion opravuje dvaadvacet let a velet mu začal, když nebylo komu jinému. Žena Jitka slouží na stanici Lávka.',
  hlasky: {
    zasah: ['Bastion má zásah, pancíř to vzal.', 'Protržená palivová přepážka, hasíme.', 'Vypadla nám pravá strojovna.', 'Pancíř vpředu dlouho nevydrží.', 'Druhá věž neotáčí, zkusíme ji ručně.', 'Hoří na třetí palubě, zvládneme to.'],
    uspech: ['Zásah. Tu loď už nikdo neopraví.', 'Zlomili jsme jí kýl.', 'Reaktor jim jde ven, držte se od nich dál.', 'Děla střílejí přesně, pokračujeme.', 'Vyřazená. Otáčíme na další.', 'Dostala to naplno.'],
    ztraty: ['Ztratili jsme sesterskou loď.', 'Tohle za letu neopravím.', 'Mám mrtvé ve strojovně.', 'Přišli jsme o reaktor.', 'Pošlete někoho pro lidi, ta loď se rozpadá.', 'Víc zásahů už nevydržíme.'],
    zlom: ['Bastion musí pryč, nejedou nám motory.', 'Stahuju se, nemám čím střílet.', 'Couváme. Bude to trvat, kryjte nás.', 'Loď se láme, ustupuju.', 'Dál to nejde. Vezu je zpátky.', 'Potřebujeme do doku, ne do boje.'],
    kousek: ['Opravárenské čety ven, máme minutu.', 'Nahodím druhý reaktor, vydržte.', 'Přesuňte pancíř dopředu a svařte to.', 'Všichni volní do strojovny!', 'Dám to dohromady, jen mě kryjte.', 'Hasicí tým na trojku, ostatní na motory.'],
    vitezstvi: ['Motory na minimum, ať vychladnou.', 'Bastion doletí. Do Marsu bych s ním ale nespěchal.', 'Začneme opravovat, dokud je klid.', 'Vydržela to. Teď potřebuju deset hodin v doku.', 'Sepište škody, projdu to loď po lodi.', 'Máme raněné, pošlete doktora.'],
    rozkaz: ['Dobře.', 'Bude chvíli trvat, než se otočíme.', 'Bastion se obrací.', 'Rozumím, pomalu jedeme.', 'Přidám, co půjde.', 'Tak jo.'],
  },
}

const roth: Postava = {
  id: 'roth', jmeno: 'Kilián Roth', funkce: 'Velitel torpédovců, svaz Halberd', strana: 'nasi', portret: 'roth', kousek: 'salva',
  povaha: 'Velitel torpédovců. O oko přišel v první bitvě téhle války a nikdy neřekl jak.',
  hlasky: {
    zasah: ['Halberd má zásah.', 'Našli nás dřív, než jsme čekali.', 'Jsme pod palbou, vzdálenost klesá.', 'Dva trupy poškozené, torpéda v pořádku.', 'Jestli máme střílet, tak brzo.', 'Pancíř na tohle nemáme.'],
    uspech: ['Torpéda zasáhla.', 'Cíl je zničený.', 'Tři ze čtyř v cíli.', 'Dostal to zezadu. Je po něm.', 'Vlajková loď hoří.', 'Zásah do strojovny, stojí na místě.'],
    ztraty: ['Přišel jsem o další lodě.', 'Halberd má velké ztráty.', 'Jejich fregaty nás vybíjejí.', 'Posádka sedmičky je mrtvá.', 'Další přiblížení nepřežijeme.', 'Potřebujeme krytí, nebo nás stáhněte.'],
    zlom: ['Halberd ustupuje.', 'Nemám torpéda ani lodě. Končím.', 'Odlétáme. Útok se nepovedl.', 'Už není s čím útočit.', 'Stahuju zbytek.', 'Obracím je, dokud to jde.'],
    kousek: ['Všechny trubice naráz.', 'Pustíme je z minimální vzdálenosti.', 'Zaměřeno. Odpaluju všechno.', 'Jedna plná salva a pryč.', 'Halberd střílí, nepleťte se nám do dráhy.', 'Připravit trubice. Teď.'],
    vitezstvi: ['Je po boji.', 'Torpéda nám skoro došla.', 'Odlétají. Mohli bychom je dohnat, ale nechtěl bych.', 'Splněno. Ztráty nahlásím osobně.', 'Dobíjíme trubice a čekáme.', 'Vyhráli jsme. Spočítejte čluny.'],
    rozkaz: ['Ano.', 'Rozumím.', 'Halberd potvrzuje.', 'Provedeme.', 'Jdeme blíž.', 'Mám cíl.'],
  },
}

const reyes: Postava = {
  id: 'reyes', jmeno: 'Inés Reyes', funkce: 'Spojení a rušení, fregaty Sentry', strana: 'nasi', portret: 'reyes', kousek: 'ruseni',
  povaha: 'Spojařka. Umí šest nářečí Prstence a pozná posádky po hlase, vlastní i cizí.',
  hlasky: {
    zasah: ['Sentry je pod palbou.', 'Přišli jsme o hlavní anténu, jedu na záložní.', 'Zásah do můstku na dvojce!', 'Zaměřili nás podle vysílání.', 'Tady Sentry, máme poškozené štíty.', 'Letí na nás další salva.'],
    uspech: ['Jejich velitel přestal vysílat.', 'Slyším, že opouštějí loď.', 'Zásah potvrzuju, volají o pomoc.', 'Sestřelili jsme jim torpéda.', 'Ta loď už neodpovídá ani svým.', 'Hlásí ztrátu motorů.'],
    ztraty: ['Sentry čtyři, ozvěte se.', 'Několik lodí mi neodpovídá.', 'Volá o pomoc trojka, kdo je nejblíž?', 'Fregat rychle ubývá.', 'Někdo z nich ještě vysílá, pošlete tam člun!', 'Ztrácím s nimi spojení, jednu po druhé.'],
    zlom: ['Sentry ustupuje, opakuji, ustupuje.', 'Neslyší mě, lodě se rozlétají.', 'Stahujeme se, vysílejte na záložní vlně.', 'Už je nedokážu svolat.', 'Odlétáme, kdo mě slyší, za mnou.', 'Přerušuji rušení, letíme pryč.'],
    kousek: ['Zapínám rušení na všech vlnách.', 'Odteď neuslyší ani jeden druhého.', 'Beru jim zaměřování, máte minutu.', 'Pouštím jim do vysílání jejich vlastní rozkazy.', 'Ruším je. Teď útočte.', 'Jejich velitel mluví do prázdna, využijte to.'],
    vitezstvi: ['Hlásí ústup, slyším to od několika lodí.', 'Volají o pomoc jejich čluny. Mám odpovědět?', 'Boj skončil. Sentry, ohlaste se po řadě.', 'Vlna je volná, předávám hlášení o raněných.', 'Vypínám rušení.', 'Rozlétají se, žádný další rozkaz nedostali.'],
    rozkaz: ['Rozumím.', 'Předávám.', 'Sentry potvrzuje.', 'Slyším, letíme.', 'Přijato.', 'Mám to, měním kurz.'],
  },
}

const rook: Postava = {
  id: 'rook', jmeno: 'Jasper Rook', funkce: 'Pašerák, majitel tankovací stanice', strana: 'sami', portret: 'rook', kousek: 'navnada',
  povaha: 'Dvacet let vozí zboží kolem celních hlídek. Drží tankovací stanici, na kterou nemá papíry.',
  hlasky: {
    zasah: ['Trefili mi nákladový prostor!', 'Tahle loď není stavěná na boj!', 'Střílejí po nás, dělejte něco!', 'Přišel jsem o kus zádi.', 'Štíty mám civilní, dlouho nevydrží!', 'Kdo mi to zaplatí?'],
    uspech: ['Ten už nikoho nezastaví.', 'Dostali jsme celníka!', 'Vida, ono to střílí.', 'Jeden je hotový, mizím mu z dohledu.', 'Nečekali, že máme děla.', 'Trefa. A teď honem jinam.'],
    ztraty: ['Přišel jsem o posádku. O celou.', 'S těmi lidmi létám dvacet let!', 'Moje lodě hoří, pomozte jim!', 'Tohle jsem s vámi nedomluvil.', 'Další stroj pryč. Dost.', 'Vytáhněte je odtamtud, zaplatím cokoli!'],
    zlom: ['Já mizím, tohle nemá cenu.', 'Moji lidi letí pryč a já s nimi.', 'Končím. Umřít jsem neslíbil.', 'Berte to, jak chcete, odlétám.', 'Znám odsud cestu ven, letíme tudy.', 'Zpátky, všichni zpátky!'],
    kousek: ['Pustím jim falešný signál, půjdou po mně.', 'Na radaru teď vypadám jako bitevní loď.', 'Poletí za mnou. Vždycky letí.', 'Shazuju kontejnery s vysílači.', 'Odlákám je, máte chvíli klid.', 'Tenhle trik mi prošel i u Marsu.'],
    vitezstvi: ['Jsou pryč? Určitě?', 'Chci zpátky palivo, které jsem spálil.', 'Projdu ty vraky, něco se bude hodit.', 'Tak a teď si promluvíme o ceně.', 'Přežili jsme. Jdu spočítat lodě.', 'Moje posádka chce domů a já taky.'],
    rozkaz: ['Budiž.', 'Letíme.', 'Vaše admirálstvo si přeje.', 'Platí.', 'Zkusíme to.', 'Dobře, ale opatrně.'],
  },
}

const krahe: Postava = {
  id: 'krahe', jmeno: 'Osvald Krahe', funkce: 'Velitel flotily Prstence', strana: 'jejich', portret: 'krahe', kousek: 'slib',
  povaha: 'Velitel flotily Prstence. Zimu po zastavení dodávek přežil, jeho dcera ne. Co slíbí, to udělá.',
  hlasky: {
    zasah: ['Máme zásah. Držte kurz.', 'Uzavřete přepážku a pokračujte.', 'Zatím nic, co bychom nespravili.', 'Střílejí dobře. Zvětšete rozestupy.', 'Old Debt drží, starejte se o ostatní.', 'Přesuňte raněné na druhou palubu.'],
    uspech: ['Loď je vyřazená, dál na ni nestřílejte.', 'Spouštějí čluny. Nechte je odletět.', 'To stačilo. Vyberte další cíl.', 'Ustupují vpravo, přitlačte je.', 'Dobrá palba. Pokračujte.', 'Nemají motory, obleťte je.'],
    ztraty: ['Kdo se neozval? Chci čísla lodí.', 'Ztrácíme víc, než můžeme.', 'Pošlete čluny, hned.', 'Zpomalte, takhle je pobijí.', 'Byli to skoro samí nováčci.', 'Dost. Přeskupte se za mnou.'],
    zlom: ['Ustupte. Beru to na sebe.', 'Končíme, stáhněte se v řadě.', 'Nikoho tu nenechávejte.', 'Dnes to nepůjde. Zpátky.', 'Kryju váš ústup, leťte.', 'Přerušte útok a odlétejte.'],
    kousek: ['Tady Krahe. Zůstávám s vámi, vydržte.', 'Všem lodím: držte řadu, posily letí.', 'Slíbil jsem, že vás odvezu domů. Odvezu.', 'Dívejte se na Old Debt a leťte za ním.', 'Nikdo neustupuje sám. Držte se u sebe.', 'Ještě jedno kolo. Pak vás vystřídám.'],
    vitezstvi: ['Zastavte palbu. Hodina na záchranu lidí.', 'Je konec. Pomozte i jejich člunům.', 'Nepronásledujte je.', 'Vypněte věže a spočítejte raněné.', 'Vyhráli jsme. Neslavte to na otevřené vlně.', 'Sepište ztráty, projdu to sám.'],
    rozkaz: ['Dobře.', 'Provedeme to.', 'Rozumím.', 'Budeme tam včas.', 'Souhlasím.', 'Splníme.'],
  },
}

const brandl: Postava = {
  id: 'brandl', jmeno: 'Viktor Brandl', funkce: 'Kancléř Rady', strana: 'sami', portret: 'brandl',
  povaha: 'Kancléř Rady. Flotile nařídil ústup od Saturnu a chce mít všechny lodě u Země.',
}

/* ---- Vedlejší hlasy ---- */
const halm: Postava = {
  id: 'halm', jmeno: 'Justus Halm', funkce: 'Admirál flotily, loď Bellwether', strana: 'nasi', portret: null,
  povaha: 'Admirál, flotile velel devět let. Rozkaz k ústupu odkládal, dokud se nevrátí poslední hlídka.',
  hlasky: {
    zasah: ['Bellwether má zásah, letíme dál.', 'Nic vážného. Pokračujte.', 'Chladicí okruh klesá, hlídejte ho.', 'Držíme se, dívejte se dopředu.'],
    uspech: ['Dobře. Další vlevo.', 'Zásah, teď je nechte přijít blíž.', 'Tak je to správně.', 'Mají o jednu míň.'],
    ztraty: ['Která to byla?', 'Spusťte čluny.', 'Zůstaňte u mě.', 'Moc nás to stojí.'],
    zlom: ['Leťte pryč, já vás kryju.', 'Od Bellwetheru se držte dál!', 'Nečekejte na mě.', 'Posádka do člunů.'],
    kousek: ['Všichni za mnou.', 'Ještě jednou, stejně jako u Titanu.', 'Pusťte je na dostřel. Teď.', 'Bellwether jde první.'],
    vitezstvi: ['Dobrá práce. Spočítejte lidi.', 'Odlétají. Nechte je.', 'Tak, a teď domů.', 'Vraťte se pro čluny.'],
    rozkaz: ['Rozumím.', 'Dobře.', 'Už se otáčíme.', 'Ano.'],
  },
}
const tove: Postava = {
  id: 'tove', jmeno: 'Tove Sahl', funkce: 'Průzkumnice Prstence', strana: 'jejich', portret: null,
  povaha: 'Průzkumnice Prstence, devatenáct let. Matka jí zahynula hned první den války, když letěla vyjednávat.',
  hlasky: {
    zasah: ['Trefili mě, ale letím!', 'Mám díru v kabině, zavírám helmu.', 'Střílejí po mně dva!', 'Přišla jsem o jeden motor.'],
    uspech: ['Mám ho! Trefila jsem ho!', 'Ten už se nevrátí.', 'Zasáhla jsem mu křídlo.', 'Je pryč, kdo další?'],
    ztraty: ['Kde jsou všichni?', 'Oni ho sestřelili. On hořel.', 'Už je nás strašně málo.', 'Prosím, ozvěte se někdo.'],
    zlom: ['Já už nemůžu.', 'Letím pryč, promiňte.', 'Zpátky, všichni!', 'Je jich moc!'],
    kousek: ['Znám to tady, leťte za mnou.', 'Vypněte motory, proplujeme kolem nich.', 'Tady zatočte, hned!', 'Za tím kamenem nás neuvidí.'],
    vitezstvi: ['Už je konec?', 'Můžu zapnout světla?', 'Žijeme. My fakt žijeme.', 'Chci domů.'],
    rozkaz: ['Jo.', 'Dobře.', 'Letím.', 'Zkusím to.'],
  },
}
const ragna: Postava = {
  id: 'ragna', jmeno: 'Ragna Holt', funkce: 'Velitelka svazu Vendetta', strana: 'jejich', portret: null, kousek: 'lov',
  povaha: 'Velitelka svazu Vendetta. Zimu bez dodávek zažila ve čtyřech letech a s nikým od Rady nemluví.',
  hlasky: {
    zasah: ['Nic to není, pokračujte!', 'Škrábnutí. Přidejte.', 'Zásah do pravoboku, letíme dál.', 'Kdo střílel? Toho chci.'],
    uspech: ['Dole. Další.', 'Nenechte je utéct!', 'Hoří jim záď, dorazte je.', 'Jeden míň, tlačte dál.'],
    ztraty: ['Nezastavujte, střílejte!', 'Za tohle zaplatí.', 'Doplňte mezeru, honem!', 'Ztráty mi hlaste potom.'],
    zlom: ['Zpátky! Ještě si to vyřídíme.', 'Ustupte, jinak nás pobijí všechny.', 'Dnes ne. Obracíme.', 'Vendetta odlétá. Zapamatujte si je.'],
    kousek: ['Ten poškozený, všichni na něj!', 'Odřízněte je od průchodu.', 'Vybrali jsme si cíl, nepouštějte ho.', 'Lovte ty, co zůstali vzadu.'],
    vitezstvi: ['Konečně jsme je dostali.', 'Utíkají. Mám letět za nimi?', 'Tohle je za tu zimu.', 'Zajistěte vraky a dál.'],
    rozkaz: ['Hned.', 'Jdeme.', 'Konečně.', 'Beru si je.'],
  },
}
const moll: Postava = {
  id: 'moll', jmeno: 'Edita Moll', funkce: 'Komisařka Rady, svaz Overseer', strana: 'sami', portret: null,
  povaha: 'Komisařka Rady. Dohlíží na to, aby flotila plnila rozkazy, a smí odvolat každého velitele.',
  hlasky: {
    zasah: ['Střílíte na loď Rady. Zastavte palbu.', 'Zapište čas a kdo střílel.', 'Poškození je přijatelné.', 'Štíty drží. Pokračujte podle rozkazu.'],
    uspech: ['Odpor na té lodi skončil.', 'Loď zajištěna.', 'Postupujeme podle plánu.', 'Vyzvěte zbytek, ať se vzdá.'],
    ztraty: ['S takovým odporem se nepočítalo.', 'Vyžádejte si posily.', 'Kolik lodí nám zbývá?', 'Tohle budu muset vysvětlit Radě.'],
    zlom: ['Zásah přerušuji.', 'Stáhněte se, vrátíme se s posilami.', 'Rozkaz teď nelze splnit.', 'Odlétáme. Ponesete následky.'],
    kousek: ['Podle článku dvanáct přebírám velení.', 'Máte rozkaz Rady. Vykonejte ho.', 'Zapněte dálkové řízení zbraní.', 'Námitky písemně, teď střílejte.'],
    vitezstvi: ['Rozkaz byl splněn.', 'Zajistěte velitele, ostatní propusťte.', 'Odesílám hlášení Radě.', 'Lodě převezme posádka Rady.'],
    rozkaz: ['Souhlasím.', 'Provedeme.', 'Je to v souladu s rozkazem.', 'Zahajuji přesun.'],
  },
}
const dorn: Postava = {
  id: 'dorn', jmeno: 'Aleš Dorn', funkce: 'Kapitán marsovské domobrany', strana: 'nasi', portret: null,
  povaha: 'Vedoucí přístavu na Marsu. Domobraně velí proto, že jako jediný zná všechny její kapitány.',
  hlasky: {
    zasah: ['Dostali jsme zásah, je to vážné?', 'Oni po nás opravdu střílejí!', 'Remorkér dva hoří!', 'Držte se u sebe, prosím vás!'],
    uspech: ['Trefili jsme ho? Trefili!', 'Uhýbá, pusťte ho pryč.', 'Ten už sem nepoletí.', 'Přesně tak, a znovu.'],
    ztraty: ['To byli chlapi z mola tři.', 'Nejsou to vojáci, stáhněte je!', 'Pomoc pro remorkéry, rychle!', 'Znám jejich rodiny.'],
    zlom: ['Domobrana končí, leťte do přístavu.', 'Je mi líto, víc po nich chtít nemůžu.', 'Zpátky ke stanici, všichni!', 'Tohle neumíme, odlétáme.'],
    kousek: ['Remorkéry do řady, zablokujte jim cestu.', 'Postavíme se jim do průletu.', 'Znám ten koridor, neprojedou.', 'Vlečná lana ven, držte je!'],
    vitezstvi: ['Je to za námi? Opravdu?', 'Přístav drží. Otevřete ošetřovnu.', 'Zavolejte domů, že žijeme.', 'Posbírejte lidi, lodě počkají.'],
    rozkaz: ['Dobře.', 'Jasně, letíme.', 'Kam přesně?', 'Pokusíme se.'],
  },
}
const hlas = (id: string, jmeno: string, funkce: string, strana: Postava['strana'], povaha: string): Postava => ({ id, jmeno, funkce, strana, portret: null, povaha })

export const POSTAVY: Record<string, Postava> = {
  varga, sip, haas, roth, reyes, rook, brandl, krahe,
  halm, tove, ragna, moll, dorn,
  daniel: hlas('daniel', 'Daniel Šíp', 'Technik saturnského Majáku', 'nasi', 'Adamův starší bratr. Na Majáku slouží sám.'),
  mraz: hlas('mraz', 'Apolena Mrázová', 'Archivářka na Io', 'sami', 'Archiv na Io spravuje dvaadvacet let a nikdo si pro nic nepřijel.'),
  jitka: hlas('jitka', 'Jitka Haasová', 'Vedoucí směny, stanice Lávka', 'nasi', 'Brunova žena. Vede směnu na stanici Lávka nad Evropou.'),
  alma: hlas('alma', 'Alma', 'Hlas na staré nahrávce', 'jejich', 'Dětský hlas ze záznamu starého třicet osm let.'),
}

/** Flotila po Halmově smrti. První svaz je vlajkový a tažením projde vždycky. */
export const POCATECNI: NovySvaz[] = [
  { id: 'kovarna', jmeno: 'Meridian', trida: 'krizniky', lodi: 26, velitel: 'varga', zkusenost: 1 },
  { id: 'jestrabi', jmeno: 'Kestrel', trida: 'stihaci', lodi: 52, velitel: 'sip', zkusenost: 1 },
  { id: 'basta', jmeno: 'Bastion', trida: 'bitevni', lodi: 4, velitel: 'haas', zkusenost: 1 },
  { id: 'krtci', jmeno: 'Halberd', trida: 'torpedovci', lodi: 22, velitel: 'roth', zkusenost: 1 },
  { id: 'jezci', jmeno: 'Sentry', trida: 'fregaty', lodi: 26, velitel: 'reyes', zkusenost: 1 },
]
/** Kdo z hrdinů má v tažení svůj svaz (kvůli odchodu ze flotily). */
export const SVAZ_HRDINY: Record<string, string> = { sip: 'jestrabi', haas: 'basta', roth: 'krtci', reyes: 'jezci', rook: 'bezdokladu' }
