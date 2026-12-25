/** Kapitola 1: Saturn. Ústup začíná. */
import type { MisePribehu, Replika } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, ma, nebo, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zvrat } from './pomoc'

export const PROLOG: Replika[] = scena(
  ['vypravec', 'Saturn, září 2341. Druhý rok války. K prstencům odletělo čtyři sta lodí. Domů se jich chystá sto třicet.'],
  ['varga', 'Kancléř Brandl nařizuje ústup k Zemi. Rozkaz šel tři týdny. Šedesát lodí na něj nepočkalo.'],
  ['halm', 'Tak pojedeme. A neviděl někdo můj hrnek? Ten s prasklým uchem.'],
  ['varga', 'Po flotile jich máte rozházených jedenáct, pane admirále. V tom u mě na můstku už něco roste.'],
  ['halm', 'To nechte růst. Aspoň mám na každé lodi důvod k návštěvě.'],
)

const zvoneni: MisePribehu = {
  id: 'zvoneni', cislo: 1, kapitola: 'saturn', nazev: 'První zvonění', misto: 'saturn', mist: 5,
  popisek: 'Průzkum Prstence si přišel sáhnout. Flotila se teprve balí.',
  uvod: scena(
    ['halm', 'Kovárno, dneska povedete řadu vy. Já si sednu dozadu a budu do toho mluvit.'],
    ['varga', 'Tři svazy Prstence, vede je Upomínka. Chtějí vidět, že se balíme. Když to uvidí, přiletí všichni.'],
    ['sip', 'Upomínka? Oni si lodě pojmenovali po poště?'],
    ['varga', 'Po dluzích. Za ní letí Penále. Prý jim něco dlužíme.'],
    ['haas', 'Zvonici teče chladič, pane admirále. Říkám to od pondělka.'],
    ['halm', 'Mně taky, Bruno, a taky létám. Pět kol, děti. Pak máme sbaleno a jedeme domů.'],
  ),
  ukol: ['Vydržet do konce 5. kola.', 'Kovárna je vlajková. Nesmí padnout.'],
  rada: 'Fregaty ať kryjí Kovárnu. Jejich řada je zepředu jak zeď. Vezměte ji shora nebo z boku.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 250])
    const celkem = silaSoupere(s, nasi, 3.2, 1.05)
    return bitva(s, {
      id: 'zvoneni', nazev: 'První zvonění', misto: 'saturn', maxKol: 5, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: [...nasi, svaz('zvonice', 'Zvonice', 'bitevni', 2, [90, 0, 430], { velitel: 'halm', zkusenost: 3 })],
      souper: soupere(celkem, [
        { id: 'upominka', jmeno: 'Upomínka', trida: 'krizniky', dil: 0.3, kde: [40, 0, -200], vlajkova: true },
        { id: 'splatka', jmeno: 'Splátka', trida: 'stihaci', dil: 0.2, kde: [-330, 0, -200] },
        { id: 'srazka', jmeno: 'Srážka', trida: 'torpedovci', dil: 0.2, kde: [190, -1, -270] },
        { id: 'penale', jmeno: 'Penále', trida: 'krizniky', dil: 0.3, kde: [-260, 0, -640], prilet: 4 },
      ]),
      pole: [{ poloha: [-230, 60], hladina: 0, polomer: 95 }, { poloha: [260, -40], hladina: 0, polomer: 95 }],
      cile: [
        hlavni('vydrzet', 'Vydržet do konce 5. kola', { druh: 'prezit', kol: 5 }),
        vedlejsi('zahnat', 'Zničit nebo zahnat Upomínku', { druh: 'znicit', svazy: ['upominka'] }),
        vedlejsi('ztraty', 'Ztratit nejvýš 25 lodí', { druh: 'ztraty', nejvys: 25 }),
      ],
      zvraty: [
        zvrat('kibic', { kolo: 1 }, reci(s, ['halm', 'Vidíte? Nic na tom není. Jen si hlídejte boky a strop.'])),
        zvrat('zvonice', { kolo: 2 },
          reci(s, ['reyes', 'Torpéda zespodu! Zvonice, uhněte!'], ['halm', 'Už ne. Řekněte Krahemu, že jsem se ptal třikrát.'], ['varga', 'Zvonice neodpovídá. Zvonice… Všem: velení přebírá Kovárna.'], ['varga', '{osloveni}, čekají na váš rozkaz. Já taky.']),
          { typ: 'zkaza', svaz: 'zvonice', podil: 1 }, { typ: 'moralka', strana: 'hrac', o: -8 }),
        zvrat('kdodal', { kolo: 3 }, reci(s, ['ragna', 'Zvonice dozvonila. Kdo je na řadě?'], ['varga', 'Neodpovídejte jí. Zleva letí Penále.'])),
        zvrat('posledni', { kolo: 4 }, reci(s, ['reyes', 'Flotila hlásí sbaleno. Ještě jedno kolo.'])),
      ],
    })
  },
  poVyhre: scena(
    ['reyes', 'Průzkum se obrací. Ze Zvonice jsme vytáhli devět lidí. Admirál mezi nimi není.'],
    ['varga', 'Justus Halm. Se Zvonicí odešlo dalších čtyřicet jedna. Večer je budu číst v hangáru.'],
    sHrdinou('roth',
      ['varga', 'Ptal se třikrát. Kiliáne, vy jste s ním sloužil. Na co se ptal?'],
      ['roth', 'Zeptejte se mě znovu, až budete chtít slyšet odpověď.']),
    sHrdinou('haas',
      ['haas', 'Našel jsem u sebe jeho hrnek. Ten s prasklým uchem. Co s ním?'],
      ['varga', 'Nechte ho stát. On si pro něj… Nechte ho stát.']),
  ),
  poProhre: scena(
    ['varga', 'Kovárna to nevydržela a za námi už nikdo nestojí. Tady ta cesta končí.'],
    ['varga', 'Znovu. Od chvíle, kdy se hledal hrnek.'],
  ),
  prohraPokracuje: false,
  po: {
    id: 'pilotka',
    otazka: scena(
      ['reyes', 'Máme ještě jednu. Stíhačka Prstence, motor nikde. Pilotce je devatenáct a kousla záchranáře.'],
      ['tove', 'Vaši zabili mámu! Letěla vyjednávat, měla rozsvícená světla!'],
      ['varga', 'Tohle jim doma říkají. První výstřel padl od nich. To hlášení jsem psala já.'],
    ),
    volby: [
      {
        id: 'nechat', text: 'Dát jí kyslík, zapnout nouzové světlo a nechat ji jejím', naznak: 'Prozradí Prstenci, kudy letíme.',
        nasledek: { priznaky: { toveVolna: true } },
        odpoved: scena(['reyes', 'Dostala i čokoládu. Ptala se, jestli je otrávená.'], ['tove', 'Proč to děláte?'], ['varga', 'Protože je vám devatenáct. Zapněte si pás.']),
      },
      {
        id: 'vzit', text: 'Vzít ji na palubu. Mapu prstenců má v hlavě', naznak: 'Může se hodit. A všechno uvidí.',
        nasledek: { priznaky: { toveZajata: true } },
        odpoved: scena(['tove', 'Nic vám neřeknu.'], sHrdinou('haas', ['haas', 'Polévku chceš?'], ['tove', 'Jakou?'], ['haas', 'Hrachovou.'], ['tove', '…Tak jo.']), bezHrdiny('haas', ['varga', 'Nemusíte. Najezte se.'])),
      },
    ],
  },
  odmena: { ocel: 60, zaCil: { zahnat: { ocel: 20 }, ztraty: { ocel: 15 } } },
}

const majak: MisePribehu = {
  id: 'majak', cislo: 2, kapitola: 'saturn', nazev: 'Zhasnutý Maják', misto: 'saturn', mist: 5,
  popisek: 'Jediná cesta k Jupiteru vede skrz Maják. Nesvítí a na rampě čeká šest tisíc lidí.',
  uvod: scena(
    ['daniel', 'Tady Maják Saturn, technik Daniel Šíp. Někdo mi ukradl pojistky. Dejte mi chvilku.'],
    sHrdinou('sip',
      ['sip', 'Brácho, sbal se. Letíš s námi.'],
      ['daniel', 'Když odejdu, zhasne to a vy budete zrovna uvnitř. Musí to někdo držet ručně.'],
      ['sip', 'Dlužíš mi dvacku!'],
      ['daniel', 'Ty mně! Tak koukej doletět.']),
    bezHrdiny('sip',
      ['varga', 'Danieli, váš bratr…'],
      ['daniel', 'Vím. Slyšel jsem to na vlně. Pojďte, ať to za něco stojí.']),
    ['varga', 'Průchod je na druhém konci pole, hladina Nahoře. Po cestě led, za námi Prstenec. Podruhé už nám nikdo nerozsvítí.'],
  ),
  pred: {
    id: 'lidi',
    otazka: scena(
      ['varga', 'Rychlé transporty projdou skoro jistě. S těmi pomalými to bude jako s kočárkem do schodů.'],
      ['roth', 'Všichni, nebo polovina. Nic mezi tím není, počítal jsem to.'],
    ),
    volby: [
      {
        id: 'vsichni', text: 'Vezmeme všechny a poletíme rychlostí nejpomalejšího', naznak: 'Tři pomalé konvoje, dlouhá cesta pod palbou.',
        nasledek: { priznaky: { lidiVsichni: true } },
        odpoved: scena(['varga', 'Šest tisíc sto osm lidí. A jedna koza. Na tu se mě, prosím, neptejte.'], ['reyes', 'Rampa tleská. Mám jim říct, ať s tím počkají?']),
      },
      {
        id: 'rychli', text: 'Jen rychlé lodě. Ostatním necháme jídlo a vysílačku', naznak: 'Krátký let. Na rampě zůstane 2 900 lidí.',
        nasledek: { priznaky: { lidiNechani: true }, ocel: 25, moralka: -6 },
        odpoved: scena(['reyes', 'Volají z rampy, jestli to není omyl.'], ['varga', 'Dejte mi je sem. Řeknu jim to sama.']),
      },
    ],
  },
  ukol: ['Dovést transporty k průchodu: vpravo na druhém konci pole, hladina Nahoře.', 'Transporty se neubrání. Někdo musí letět s nimi.'],
  rada: 'Transporty veďte ledovými poli a zadek jim kryjte: Prstenec přiletí i zezadu.',
  zadani(s, vybrane) {
    const vsichni = !ma(s, 'lidiNechani')
    const nasi = rada(vybrane, [-40, 270])
    const karavana = vsichni
      ? [svaz('karavana', 'Karavana', 'transporty', 12, [-150, 0, 420]), svaz('archa', 'Archa', 'transporty', 10, [30, 0, 470]), svaz('koza', 'Koza', 'transporty', 8, [-60, -1, 540])]
      : [svaz('karavana', 'Karavana', 'transporty', 10, [-120, 0, 330], { vylepseni: ['motory'] }), svaz('archa', 'Archa', 'transporty', 8, [40, 0, 360], { vylepseni: ['motory'] })]
    const idKaravany = karavana.map((x) => x.id!)
    const lidi = pocet(karavana), staci = Math.ceil(lidi * 0.5)
    const kam = { x: 240, z: -480, hladina: 1 as const, polomer: 130 }
    const celkem = silaSoupere(s, nasi, 3.2, 1 * (ma(s, 'toveZajata') ? 0.8 : 1))
    const driv = ma(s, 'toveVolna') ? 1 : 0
    return bitva(s, {
      id: 'majak', nazev: 'Zhasnutý Maják', misto: 'saturn', maxKol: vsichni ? 11 : 9, zamer: 'lov', stanice: { rezim: 'zadna', drzi: null },
      hrac: [...nasi, ...karavana],
      souper: soupere(celkem, [
        { id: 'upominka', jmeno: 'Druhá upomínka', trida: 'krizniky', dil: 0.26, kde: [-120, 0, -330], vlajkova: true },
        { id: 'splatka', jmeno: 'Splátka', trida: 'stihaci', dil: 0.2, kde: [-640, 0, -60], prilet: 2 },
        { id: 'penale', jmeno: 'Penále', trida: 'krizniky', dil: 0.28, kde: [-120, 0, 700], prilet: 4 - driv },
        // Tove na palubě ví o mezeře v ledu: torpédovci tam na nikoho nečekají
        ...(ma(s, 'toveZajata') ? [] : [{ id: 'srazka', jmeno: 'Srážka', trida: 'torpedovci' as const, dil: 0.22, kde: [620, -1, -160] as [number, -1, number], prilet: 5 }]),
      ]),
      pole: [
        { poloha: [40, 230], hladina: 0, polomer: 120 }, { poloha: [150, -40], hladina: 0, polomer: 115 },
        { poloha: [230, -270], hladina: 1, polomer: 105 }, { poloha: [-290, -60], hladina: 0, polomer: 130 },
      ],
      cile: [
        hlavni('dovest', `Dovést k průchodu aspoň ${staci} transportů z ${lidi}`, { druh: 'dovest', svazy: idKaravany, kam, lodi: staci }),
        vedlejsi('vic', `Dovést jich aspoň ${Math.ceil(lidi * 0.8)}`, { druh: 'dovest', svazy: idKaravany, kam, lodi: Math.ceil(lidi * 0.8) }),
      ],
      zvraty: [
        zvrat('sviti', { kolo: 1 }, reci(s, ['daniel', 'Místo pojistek jsem tam dal lžičky. Svítíme!'])),
        zvrat('vzadu', { kolo: 3 - driv }, reci(s, ['reyes', 'Za námi! Schovávali se v prstenci s vypnutým topením.'], ma(s, 'toveVolna') && ['varga', 'Letěli za Toviným světlem. Počítali jsme s tím.'])),
        zvrat('zespoda', { kolo: 4 }, reci(s, ma(s, 'toveZajata') ? ['tove', 'Vpravo dole je díra v ledu. Nikdo tam nečeká. Přísahám.'] : ['roth', 'Torpédovci zprava zespodu. Mířit umějí. Učili nás stejní lidé.'])),
        zvrat('lzicky', { kolo: 6 }, reci(s, ['daniel', 'Zbývají mi dvě lžičky. Nechci vás honit, ale honím.'])),
        zvrat('prosli', { cil: 'dovest' }, reci(s, ['daniel', 'Vidím je v průchodu. Šťastnou cestu a neotáčejte se, oslepilo by vás to.'])),
      ],
    })
  },
  poVyhre: scena(
    ['varga', 'Civilisté jsou v průchodu. Teď ještě my.', je('vetsinaLidi')],
    ['varga', 'Kdo doletěl, je v průchodu. Ostatní už neodpovídají. Teď ještě my.', neni('vetsinaLidi')],
    ['sip', 'On tam fakt zůstal. S pytlem lžiček.'],
    ['haas', 'Na chodbě mi spí čtyřicet dětí. Pokreslily přepážky. Lodi namalovaly oči. Sluší jí.', je('lidiVsichni')],
    ['varga', 'Koza je na můstku. Stojí mi na mapě.', je('lidiVsichni')],
    ['reyes', 'Rampa ještě vysílá. Nás už nevolají. Volají Prstenci, že se vzdávají.', je('lidiNechani')],
    ['tove', 'O kousek níž by vás dostali. To máte zadarmo. Víc neřeknu.', je('toveZajata')],
    ['reyes', 'Zachytila jsem tu pilotku. Hlásí svým, že jsme ji nakrmili. Zní uraženě.', je('toveVolna')],
  ),
  poProhre: scena(
    ['varga', 'Prošlo jich málo.'],
    ['varga', 'Jména těch ostatních zůstala na palubách. Nemám co číst.'],
    ['sip', 'Daniel drží světlo pro lodě, které už nepřiletí.'],
    bezHrdiny('sip', ['reyes', 'Daniel drží světlo pro lodě, které už nepřiletí.']),
    ['roth', 'Pro nás ho drží taky. Pohněte se.'],
    bezHrdiny('roth', ['varga', 'Pro nás ho drží taky. Jsme na řadě.']),
    ['reyes', 'Na rampě zapnuli hudbu. Čekají na Prstenec a hrají si k tomu.', je('lidiNechani')],
  ),
  prohraPokracuje: true,
  odmena: { ocel: 70, priznaky: { lidiProsli: true }, zaCil: { vic: { ocel: 30, priznaky: { vetsinaLidi: true } } } },
}

const zadnivoj: MisePribehu = {
  id: 'zadnivoj', cislo: 3, kapitola: 'saturn', nazev: 'Zadní voj', misto: 'saturn', mist: 5,
  popisek: 'Všichni ostatní jsou pryč. Někdo musí zamknout.',
  uvod: scena(
    ['varga', 'Proti nám stojí Osvald Krahe osobně. Má víc lodí než my a žádný důvod spěchat.'],
    nebo('roth', 'V průchodu jsou ještě transporty. Nás pustí až po třetím kole. Do té doby za ně stojíme tady.'),
    ['reyes', 'Poslouchám jejich vlnu. Nikdo nekřičí. Hlásí si teploty na palubách, pořád dokola.'],
    ['haas', 'Velké holky couvají pomalu. Říkám to předem, ať na ně pak nikdo nekřičí.'],
    ['sip', 'Daniel tam pořád drží světlo. Tak ať ho nedrží zbytečně.'],
  ),
  ukol: ['Vydržet, než se průchod po 3. kole otevře.', 'Pak stáhnout svazy do průchodu za námi: střed pole, hladina Střed.'],
  rada: 'Neútočte. Držte řadu a pomalé bitevní lodě pošlete dozadu jako první.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 200])
    const celkem = silaSoupere(s, nasi, 3.2, 1.58)
    const vsech = pocet(nasi), staci = Math.ceil(vsech * 0.55)
    return bitva(s, {
      id: 'zadnivoj', nazev: 'Zadní voj', misto: 'saturn', maxKol: 9, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem, [
        { id: 'penale', jmeno: 'Penále', trida: 'krizniky', dil: 0.16, kde: [-130, 0, -260] },
        { id: 'urok', jmeno: 'Úrok', trida: 'fregaty', dil: 0.1, kde: [130, 0, -260] },
        { id: 'splatka', jmeno: 'Splátka', trida: 'stihaci', dil: 0.12, kde: [420, 1, -240] },
        { id: 'exekuce', jmeno: 'Exekuce', trida: 'krizniky', dil: 0.17, kde: [-560, 1, 300], velitel: 'ragna', zkusenost: 2, prilet: 2 },
        { id: 'srazka', jmeno: 'Srážka', trida: 'torpedovci', dil: 0.14, kde: [600, -1, 240], prilet: 2 },
        { id: 'dluh', jmeno: 'Dluh', trida: 'bitevni', dil: 0.17, kde: [0, 0, -420], velitel: 'krahe', vlajkova: true, zkusenost: 3, prilet: 4 },
        { id: 'jistina', jmeno: 'Jistina', trida: 'krizniky', dil: 0.14, kde: [220, 0, -460], prilet: 4 },
      ]),
      pole: [{ poloha: [-200, 90], hladina: 0, polomer: 100 }, { poloha: [250, 330], hladina: 0, polomer: 90 }],
      cile: [
        hlavni('drzet', 'Vydržet do konce 4. kola', { druh: 'prezit', kol: 4 }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(vsech * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(vsech * 0.4) }),
      ],
      zvraty: [
        zvrat('ragna', { kolo: 2 }, reci(s, ['ragna', 'Utíkáte? Ještě jste neviděli účet.'], ['varga', 'To je Ragna Holt. Jde po těch, kdo kulhají. Nikoho nenechávejte vzadu.'])),
        zvrat('otevreno', { kolo: 3 }, reci(s, ['daniel', 'Průchod drží i pro velké. Padejte, dokud mám lžičky!']),
          { typ: 'cil', cil: hlavni('ustup', `Stáhnout do průchodu aspoň ${nLodi(staci)}`, { druh: 'dovest', svazy: nasi.map((x) => x.id!), kam: { x: 0, z: 640, hladina: 0, polomer: 150 }, lodi: staci }) }),
        zvrat('krahe', { kolo: 5 }, reci(s, ['reyes', 'Jejich velitel dal Ragně rozkaz zpomalit. Nadává mu do otevřené vlny.'])),
      ],
    })
  },
  poVyhre: scena(
    ['krahe', 'Tady Osvald Krahe, flotila Prstence. Mluvím s někým, kdo sedí na Halmově místě?'],
    ['varga', 'Halmova židle je prázdná. Posloucháme vás.'],
    ['krahe', 'Mezi ledem svítí vaše záchranné čluny. Ze včerejška i z dneška. Jeden netěsní. Máte hodinu, posbírejte je.'],
    ['krahe', 'Šedesát minut. Nikdo z mých nevystřelí. Potom začnu znovu.'],
    ['krahe', 'Na rampě jsme našli vaše lidi. Dva tisíce devět set. Spí u nás a ptají se, co udělali špatně.', je('lidiNechani')],
    ['krahe', 'Tove Sahl se vrátila živá. Neměli jste proč to udělat. Proto volám já, a ne Ragna.', je('toveVolna')],
    ['krahe', 'Tove Sahl je u vás. Vyřiďte jí, ať jí. Je hubená.', je('toveZajata')],
    ['krahe', 'Váš člověk na Majáku žije. Dostal deku a polévku. Stěžuje si na obojí.'],
    ['sip', 'To je on.'],
  ),
  poProhre: scena(
    ['varga', 'Neudrželi jsme to. Průchodem projdeme jen proto, že za námi nikdo nestřílí. Proč nestřílí?'],
    ['krahe', 'Tady Osvald Krahe, flotila Prstence. Vyhrál jsem a nemusím to dokazovat dvakrát.'],
    ['krahe', 'Mezi ledem svítí vaše záchranné čluny. Tři netěsní. Dávám vám hodinu, abyste je posbírali.'],
    ['krahe', 'Váš člověk na Majáku žije. Dostal deku a polévku. Stěžuje si na obojí.'],
    ['sip', 'To je on.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'hodina',
    otazka: scena(
      ['krahe', 'Chci za to jediné. Až potkáte moje lazaretní lodě, nechte je letět. Slibte to, nebo neslibujte. Jen nelžete.'],
      ['roth', 'Stojí před námi s vypnutými motory. Takovou ránu už nedostaneme. Někdo to říct musí.'],
      bezHrdiny('roth', ['varga', 'Jeho lodě stojí s vypnutými motory. Kilián by to řekl nahlas. Tak to říkám za něj.']),
    ),
    volby: [
      {
        id: 'slibit', text: 'Přijmout hodinu a slíbit to', naznak: 'Jednou se ukáže, co to slovo stojí.',
        nasledek: { priznaky: { slibKrahe: true }, moralka: 4 },
        odpoved: scena(['krahe', 'Slyšel jsem. U nás se slova píšou do ledu. Vydrží tam déle než papír.'], ['varga', 'Máme všechny za osmatřicet minut. Zbylých dvaadvacet nám nechal taky.']),
      },
      {
        id: 'neslibit', text: 'Vzít hodinu a nic neslíbit', naznak: 'Poctivé. A studené.',
        nasledek: { priznaky: { bezSlibu: true } },
        odpoved: scena(['krahe', 'Rovné ne. Od vaší Rady jsme za třicet osm let nedostali ani to.'], ['varga', 'Čluny jsou uvnitř. On opravdu kouká na hodinky.']),
      },
      {
        id: 'vystrelit', text: 'Vystřelit do stojících lodí', naznak: 'Jeho flotilu to oslabí. Naši se budou dívat.',
        nasledek: { priznaky: { hodinaPorusena: true }, ocel: 40, moralka: -12 },
        odpoved: scena(
          ['reyes', 'Devět lodí. Nikdo nestihl nahodit motor. Poslouchám to celé, víte o tom?'],
          ['haas', 'Lodím o tom neříkejte. Ony za to nemůžou.'],
          ['krahe', 'Tohle bych čekal od Rady. Poslední člun jsem vám přesto poslal. Jsou v něm vaši.'],
        ),
      },
    ],
  },
  odmena: { ocel: 70, zaCil: { ztraty: { ocel: 30 } } },
}

export const SATURN: MisePribehu[] = [zvoneni, majak, zadnivoj]
