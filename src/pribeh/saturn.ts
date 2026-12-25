/** Kapitola 1: Saturn. Ústup začíná. */
import type { MisePribehu, Replika } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, ma, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zvrat } from './pomoc'

export const PROLOG: Replika[] = scena(
  ['vypravec', 'Saturn, září 2341. Druhý rok války. Ke kruhům odletělo čtyři sta lodí, domů se jich chystá sto třicet.'],
  ['varga', 'Rozkaz od kancléře Brandla: ustoupit k Zemi. Šel tři týdny. Kdyby ho poslal poštou, stihl by to líp.'],
  ['halm', 'Tak pojedeme. A neviděl někdo můj hrnek? Ten s prasklým uchem.'],
  ['varga', 'Po flotile jich máte rozházených jedenáct, pane admirále. Vedu si seznam.'],
  ['halm', 'Výborně. Aspoň mám na každé lodi důvod k návštěvě.'],
)

const zvoneni: MisePribehu = {
  id: 'zvoneni', cislo: 1, kapitola: 'saturn', nazev: 'První zvonění', misto: 'saturn', mist: 5,
  popisek: 'Průzkum Prstence si přišel sáhnout. Flotila se teprve balí.',
  uvod: scena(
    ['halm', 'Kovárno, dneska povedete řadu vy. Já si sednu dozadu a budu do toho mluvit.'],
    ['varga', 'Průzkum Prstence, tři svazy. V čele letí Upomínka.'],
    ['sip', 'Oni si lodě pojmenovali po poště?'],
    ['varga', 'Po dluzích. Za Upomínkou letí Penále. Dál jsem raději nečetla.'],
    ['haas', 'Zvonici teče chladič, pane admirále. Říkám to od pondělka.'],
    ['halm', 'Mně taky, Bruno, a taky létám. Pět kol, děti. Pak máme sbaleno a jedeme domů.'],
  ),
  ukol: ['Vydržte do konce 5. kola.', 'Kovárna je vlajková. Nesmí padnout.'],
  rada: 'Fregaty nechte krýt Kovárnu a do řady nepřítele palte shora nebo z boku.',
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
          reci(s, ['reyes', 'Torpéda zespodu! Zvonice, uhněte!'], ['halm', 'Už ne. Řekněte Krahemu, že jsem se ptal třikrát.'], ['varga', 'Zvonice neodpovídá. Velení přechází na Kovárnu.'], ['varga', '{osloveni}. Zvykejte si, teď to patří vám.']),
          { typ: 'zkaza', svaz: 'zvonice', podil: 1 }, { typ: 'moralka', strana: 'hrac', o: -8 }),
        zvrat('kdodal', { kolo: 3 }, reci(s, ['ragna', 'Zvonice dozvonila. Kdo je na řadě?'], ['varga', 'Odpovídat budeme věžemi. Penále se blíží zleva.'])),
        zvrat('posledni', { kolo: 4 }, reci(s, ['reyes', 'Flotila hlásí sbaleno. Ještě jedno kolo.'])),
      ],
    })
  },
  poVyhre: scena(
    ['reyes', 'Průzkum se obrací. Ze Zvonice jsme vytáhli devět lidí. Admirál mezi nimi není.'],
    ['varga', 'Justus Halm. Dalších čtyřicet jedna jmen budu číst večer v hangáru.'],
    sHrdinou('roth',
      ['varga', 'Ptal se třikrát. Kiliáne, vy jste s ním sloužil. Na co se ptal?'],
      ['roth', 'Zeptejte se mě znovu, až budete chtít slyšet odpověď.']),
    sHrdinou('haas',
      ['haas', 'V Baště jsem našel jeho hrnek. Ten s prasklým uchem. Co s ním?'],
      ['varga', 'Nechte ho stát. On si pro něj… Nechte ho stát.']),
  ),
  poProhre: scena(
    ['varga', 'Kovárna to nevydržela a za námi nikdo nestojí. Takhle to skončit nesmí.'],
    ['varga', 'Znovu. Od chvíle, kdy se hledal hrnek.'],
  ),
  prohraPokracuje: false,
  po: {
    id: 'pilotka',
    otazka: scena(
      ['reyes', 'Máme ještě jednu. Stíhačka Prstence, motor nikde. Pilotce je devatenáct a kousla záchranáře.'],
      ['tove', 'Vaši zabili mámu! Letěla vyjednávat, měla rozsvícená světla!'],
      ['varga', 'Tohle jim doma říkají. První výstřel padl od nich, mám to v hlášení.'],
    ),
    volby: [
      {
        id: 'nechat', text: 'Dát jí kyslík, zapnout nouzové světlo a nechat ji jejím', naznak: 'Prozradí Prstenci, kudy letíme.',
        nasledek: { priznaky: { toveVolna: true } },
        odpoved: scena(['reyes', 'Dostala i čokoládu. Ptala se, jestli je otrávená.'], ['tove', 'Proč to děláte?'], ['varga', 'To si zrovna taky říkám.']),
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
      ['daniel', 'Když odejdu, zhasne to, zrovna když budete uvnitř. Musí se to držet ručně.'],
      ['sip', 'Dlužíš mi dvacku!'],
      ['daniel', 'Ty dlužíš mně. Proto tu svítím.']),
    bezHrdiny('sip',
      ['varga', 'Danieli, váš bratr…'],
      ['daniel', 'Vím. Slyšel jsem to na vlně. Pojďte, ať to za něco stojí.']),
    ['varga', 'Průchod je na druhém konci pole a o patro výš. Po cestě led, za námi Prstenec.'],
  ),
  pred: {
    id: 'lidi',
    otazka: scena(
      ['varga', 'Rychlé transporty projdou skoro jistě. S těmi pomalými poletíme jak s nákupem v obou rukou.'],
      ['roth', 'Všichni, nebo polovina. Nic mezi tím není, počítal jsem to.'],
    ),
    volby: [
      {
        id: 'vsichni', text: 'Vezmeme všechny a poletíme rychlostí nejpomalejšího', naznak: 'Tři pomalé konvoje, dlouhá cesta pod palbou.',
        nasledek: { priznaky: { lidiVsichni: true } },
        odpoved: scena(['varga', 'Šest tisíc sto osm lidí. A jedna koza, tu do seznamu nedávám.'], ['reyes', 'Rampa tleská. Mám jim říct, ať s tím počkají?']),
      },
      {
        id: 'rychli', text: 'Jen rychlé lodě. Ostatním necháme jídlo a vysílačku', naznak: 'Krátký let. Na rampě zůstane 2 900 lidí.',
        nasledek: { priznaky: { lidiNechani: true }, ocel: 25, moralka: -6 },
        odpoved: scena(['reyes', 'Volají z rampy, jestli to není omyl.'], ['varga', 'Řeknu jim to sama. Tohle se nedá nechat na spojaři.']),
      },
    ],
  },
  ukol: ['Doveďte transporty k průchodu: vpravo na druhém konci pole, hladina Nahoře.', 'Transporty se neubrání. Někdo musí letět s nimi.'],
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
    const celkem = silaSoupere(s, nasi, 3.2, 1.1 * (ma(s, 'toveZajata') ? 0.8 : 1))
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
        zvrat('sviti', { kolo: 1 }, reci(s, ['daniel', 'Pojistky jsem vyrobil z lžiček. Svítíme!'])),
        zvrat('vzadu', { kolo: 3 - driv }, reci(s, ['reyes', 'Za námi! Schovávali se v prstenci s vypnutým topením.'], ma(s, 'toveVolna') && ['varga', 'Letěli za Toviným světlem. Počítali jsme s tím.'])),
        zvrat('zespoda', { kolo: 4 }, reci(s, ma(s, 'toveZajata') ? ['tove', 'Vpravo dole je díra v ledu. Tam nikdo není, vsaďte se.'] : ['roth', 'Torpédovci zprava zespodu. Mířit umí, učil jsem se od stejných lidí.'])),
        zvrat('lzicky', { kolo: 6 }, reci(s, ['daniel', 'Zbývají mi dvě lžičky. Nechci vás honit, ale honím.'])),
        zvrat('prosli', { cil: 'dovest' }, reci(s, ['daniel', 'Vidím je v průchodu. Šťastnou cestu a neotáčejte se, oslepilo by vás to.'])),
      ],
    })
  },
  poVyhre: scena(
    ['varga', 'Civilisté jsou v průchodu. Teď ještě my.'],
    ['sip', 'On tam fakt zůstal. S pytlem lžiček.'],
    ['haas', 'V Baště spí na chodbě čtyřicet dětí. Kreslí mi po přepážkách. Lodě, a všechny křivé.', je('lidiVsichni')],
    ['varga', 'Koza je na můstku. Ptát se nebudu.', je('lidiVsichni')],
    ['reyes', 'Rampa ještě vysílá. Nás už nevolají. Volají Prstenci, že se vzdávají.', je('lidiNechani')],
    ['tove', 'Kdybyste letěli o kousek níž, jste mrtví. To máte zadarmo, víc neřeknu.', je('toveZajata')],
    ['reyes', 'Zachytila jsem tu pilotku. Hlásí svým, že jsme ji nakrmili. Zní uraženě.', je('toveVolna')],
  ),
  poProhre: scena(
    ['varga', 'Prošlo jich málo.'],
    ['varga', 'Seznam ostatních zůstal na palubách, takže je ani nemůžu přečíst.'],
    ['sip', 'Daniel drží světlo pro lodě, které už nepřiletí.'],
    bezHrdiny('sip', ['reyes', 'Daniel drží světlo pro lodě, které už nepřiletí.']),
    ['roth', 'Pro naše přiletí. Pohněte se, jsme na řadě.'],
    bezHrdiny('roth', ['varga', 'Pro naše přiletí. Za chvíli jsme na řadě my.']),
    ['reyes', 'Na rampě zapnuli hudbu. Čekají na Prstenec a hrají si k tomu.', je('lidiNechani')],
  ),
  prohraPokracuje: true,
  odmena: { ocel: 70, priznaky: { lidiProsli: true }, zaCil: { vic: { ocel: 30, priznaky: { vetsinaLidi: true } } } },
}

const zadnivoj: MisePribehu = {
  id: 'zadnivoj', cislo: 3, kapitola: 'saturn', nazev: 'Zadní voj', misto: 'saturn', mist: 5,
  popisek: 'Všichni ostatní jsou pryč. Někdo musí zamknout.',
  uvod: scena(
    ['varga', 'Proti nám stojí Osvald Krahe osobně. Má dvakrát víc lodí a žádný důvod spěchat.'],
    ['roth', 'Průchod pustí válečné lodě až po třetím kole. Do té doby stojíme.'],
    ['reyes', 'Poslouchám jejich vlnu. Nikdo nekřičí. Hlásí si teploty na palubách, pořád dokola.'],
    ['haas', 'Bašta couvá pomalu. Říkám to předem, ať se pak nikdo nediví.'],
    ['sip', 'Daniel tam pořád drží světlo. Tak ať ho nedrží zbytečně.'],
  ),
  ukol: ['Vydržte, než se průchod otevře po 3. kole.', 'Pak stáhněte svazy do průchodu za vámi (střed, hladina Střed).'],
  rada: 'Neútočte. Držte řadu a pomalé bitevní lodě pošlete dozadu jako první.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 200])
    const celkem = silaSoupere(s, nasi, 3.2, 2.12)
    const vsech = pocet(nasi), staci = Math.ceil(vsech * 0.4)
    return bitva(s, {
      id: 'zadnivoj', nazev: 'Zadní voj', misto: 'saturn', maxKol: 9, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem, [
        { id: 'penale', jmeno: 'Penále', trida: 'krizniky', dil: 0.16, kde: [-130, 0, -260] },
        { id: 'urok', jmeno: 'Úrok', trida: 'fregaty', dil: 0.1, kde: [130, 0, -260] },
        { id: 'splatka', jmeno: 'Splátka', trida: 'stihaci', dil: 0.12, kde: [420, 1, -240] },
        { id: 'exekuce', jmeno: 'Exekuce', trida: 'krizniky', dil: 0.17, kde: [-420, 1, -480], velitel: 'ragna', zkusenost: 2, prilet: 2 },
        { id: 'srazka', jmeno: 'Srážka', trida: 'torpedovci', dil: 0.14, kde: [300, -1, -560], prilet: 3 },
        { id: 'dluh', jmeno: 'Dluh', trida: 'bitevni', dil: 0.17, kde: [0, 0, -600], velitel: 'krahe', vlajkova: true, zkusenost: 3, prilet: 4 },
        { id: 'jistina', jmeno: 'Jistina', trida: 'krizniky', dil: 0.14, kde: [220, 0, -620], prilet: 5 },
      ]),
      pole: [{ poloha: [-200, 90], hladina: 0, polomer: 100 }, { poloha: [250, 330], hladina: 0, polomer: 90 }],
      cile: [
        hlavni('drzet', 'Vydržet do konce 4. kola', { druh: 'prezit', kol: 4 }),
        vedlejsi('ztraty', `Ztratit nejvýš ${Math.ceil(vsech * 0.4)} lodí`, { druh: 'ztraty', nejvys: Math.ceil(vsech * 0.4) }),
      ],
      zvraty: [
        zvrat('ragna', { kolo: 2 }, reci(s, ['ragna', 'Utíkáte? Ještě jste neviděli účet.'], ['varga', 'Ragna Holt. Lov je její koníček. Nenechávejte nikoho kulhat vzadu.'])),
        zvrat('otevreno', { kolo: 3 }, reci(s, ['daniel', 'Průchod drží i pro velké. Padejte, dokud mám lžičky!']),
          { typ: 'cil', cil: hlavni('ustup', `Stáhnout do průchodu aspoň ${staci} lodí`, { druh: 'dovest', svazy: nasi.map((x) => x.id!), kam: { x: 0, z: 640, hladina: 0, polomer: 150 }, lodi: staci }) }),
        zvrat('krahe', { kolo: 5 }, reci(s, ['reyes', 'Jejich velitel dal Ragně rozkaz zpomalit. Nadává mu do otevřené vlny.'])),
      ],
    })
  },
  poVyhre: scena(
    ['krahe', 'Tady Osvald Krahe, flotila Prstence. Mluvím s někým, kdo sedí na Halmově místě?'],
    ['varga', 'Na to, že nás honí, je strašně slušný.'],
    ['krahe', 'Vidím jedenáct vašich záchranných člunů. Jeden netěsní. Dávám vám hodinu, abyste je posbírali.'],
    ['krahe', 'Šedesát minut. Nikdo z mých nevystřelí. Potom začnu znovu.'],
    ['krahe', 'Tove Sahl se vrátila živá. Neměli jste proč to udělat. Proto volám já, a ne Ragna.', je('toveVolna')],
    ['krahe', 'Tove Sahl je u vás. Vyřiďte jí, ať jí. Je hubená.', je('toveZajata')],
    ['krahe', 'Váš člověk na Majáku žije. Dostal deku a polévku. Stěžuje si na obojí.'],
    ['sip', 'To je on.'],
  ),
  poProhre: scena(
    ['varga', 'Rozebrali nás. Průchodem projdeme jen proto, že za námi nikdo nestřílí. Proč nestřílí?'],
    ['krahe', 'Tady Osvald Krahe, flotila Prstence. Vyhrál jsem a nemusím to dokazovat dvakrát.'],
    ['krahe', 'Vidím dvacet tři vašich člunů. Tři netěsní. Dávám vám hodinu, abyste je posbírali.'],
    ['krahe', 'Váš člověk na Majáku žije. Dostal deku a polévku. Stěžuje si na obojí.'],
    ['sip', 'To je on.'],
  ),
  prohraPokracuje: true,
  po: {
    id: 'hodina',
    otazka: scena(
      ['krahe', 'Chci za to jediné. Až potkáte moje lazaretní lodě, nechte je letět. Slibte to, nebo neslibujte. Jen nelžete.'],
      ['roth', 'Stojí před námi s vypnutými motory. Takovou ránu už nedostaneme. Říkám, co vidím, neříkám, co chci.'],
      bezHrdiny('roth', ['varga', 'Jeho lodě stojí s vypnutými motory. Někdo by to měl říct nahlas, tak jsem to řekla.']),
    ),
    volby: [
      {
        id: 'slibit', text: 'Přijmout hodinu a slíbit to', naznak: 'Jednou se ukáže, co to slovo stojí.',
        nasledek: { priznaky: { slibKrahe: true }, moralka: 4 },
        odpoved: scena(['krahe', 'Zapsáno. My si slova píšeme do ledu. U nás to vydrží déle než papír.'], ['varga', 'Máme všechny za osmatřicet minut. Zbylých dvaadvacet nám nechal taky.']),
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
          ['haas', 'Baště o tom neříkejte. Ona za to nemůže.'],
          ['krahe', 'Tohle bych čekal od Rady. Poslední člun jsem vám přesto poslal. Jsou v něm vaši.'],
        ),
      },
    ],
  },
  odmena: { ocel: 70, zaCil: { ztraty: { ocel: 30 } } },
}

export const SATURN: MisePribehu[] = [zvoneni, majak, zadnivoj]
