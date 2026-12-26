/** Kapitola 1: Saturn. Ústup začíná. */
import type { MisePribehu, Replika } from '../tazeni/typy'
import { bezHrdiny, bitva, hlavni, je, ma, nebo, neni, nLodi, pocet, rada, reci, sHrdinou, scena, silaSoupere, soupere, svaz, vedlejsi, zvrat } from './pomoc'

export const PROLOG: Replika[] = scena(
  ['vypravec', 'Saturn, září 2341, druhý rok války. Ze čtyř set lodí, které sem Rada poslala, jich zbývá sto třicet.'],
  ['varga', 'Rozkaz k ústupu máme tři týdny, pane admirále. Flotila je připravená a čeká se jen na vás.'],
  ['halm', 'Čeká se na tři hlídky. Když odletíme, zůstanou tady.'],
  ['varga', 'Mají zpoždění šest hodin. Prstenec už o nás ví a my stojíme s vypnutými motory.'],
  ['halm', 'Nenechal jsem u vás na můstku hrnek?'],
  ['varga', 'Ne. Jak dlouho ještě chcete čekat?'],
  ['halm', 'Dokud se nevrátí, nebo dokud nás odsud nevyženou. Motory klidně nahoďte.'],
)

const zvoneni: MisePribehu = {
  id: 'zvoneni', cislo: 1, kapitola: 'saturn', nazev: 'Poslední hlídka', misto: 'saturn', mist: 5,
  popisek: 'Průzkum Prstence nás zastihl před odletem. Jedna naše hlídka se ještě vrací.',
  uvod: scena(
    ['reyes', 'Kontakt od prstenců. Tři svazy a za nimi čtvrtý. Je to průzkum, vede ho Reckoning.'],
    ['varga', 'Zjistí, že odlétáme, a do večera je tu celá jejich flotila. Pane admirále, musíme hned.'],
    ['halm', 'Inés, ozvala se některá z hlídek?'],
    ['reyes', 'Jedna. Je dvě minuty odsud a letí na jeden motor.'],
    ['halm', 'Tak jim ty dvě minuty dáme. Řadu povede Meridian, já budu s Bellwetherem za vámi.'],
    ['haas', 'Bellwetheru běží chlazení na jedno čerpadlo. Do boje bych s ním neletěl.'],
    ['halm', 'Vím o tom, Bruno.'],
    ['varga', '{osloveni}, řadu vedete vy. Pět kol a jsme pryč.'],
  ),
  ukol: ['Vydržet do konce 5. kola.', 'Meridian je vlajková loď. Nesmí padnout.'],
  rada: 'Meridian kryjte fregatami. Jejich křižníky mají silný pancíř vpředu, útočte na ně shora nebo z boku.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 250])
    const celkem = silaSoupere(s, nasi, 3.2, 1.05)
    return bitva(s, {
      id: 'zvoneni', nazev: 'Poslední hlídka', misto: 'saturn', maxKol: 5, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: [...nasi, svaz('zvonice', 'Bellwether', 'bitevni', 2, [90, 0, 430], { velitel: 'halm', zkusenost: 3 })],
      souper: soupere(celkem, [
        { id: 'upominka', jmeno: 'Reckoning', trida: 'krizniky', dil: 0.3, kde: [40, 0, -200], vlajkova: true },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.2, kde: [-330, 0, -200] },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.2, kde: [190, -1, -270] },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.3, kde: [-260, 0, -640], prilet: 4 },
      ]),
      pole: [{ poloha: [-230, 60], hladina: 0, polomer: 95 }, { poloha: [260, -40], hladina: 0, polomer: 95 }],
      cile: [
        hlavni('vydrzet', 'Vydržet do konce 5. kola', { druh: 'prezit', kol: 5 }),
        vedlejsi('zahnat', 'Zničit nebo zahnat svaz Reckoning', { druh: 'znicit', svazy: ['upominka'] }),
        vedlejsi('ztraty', 'Ztratit nejvýš 25 lodí', { druh: 'ztraty', nejvys: 25 }),
      ],
      zvraty: [
        zvrat('kibic', { kolo: 1 }, reci(s, ['halm', 'Nechte je přiletět. Hlídejte si boky a hladinu nad sebou.'])),
        zvrat('zvonice', { kolo: 2 },
          reci(s, ['reyes', 'Torpéda zespodu, míří na Bellwether!'], ['halm', 'Nestihneme uhnout. Posádka do člunů, hned.'], ['varga', 'Bellwether přestal vysílat. Velení přechází na Meridian.'], ['varga', '{osloveni}, flotila čeká na váš rozkaz.']),
          { typ: 'zkaza', svaz: 'zvonice', podil: 1 }, { typ: 'moralka', strana: 'hrac', o: -8 }),
        zvrat('kdodal', { kolo: 3 }, reci(s, ['ragna', 'Vlajková loď je dole. Teď ten, kdo velí místo ní.'], ['varga', 'Mluví o nás. Zleva navíc přiletí Retribution, druhé křižníky.'])),
        zvrat('posledni', { kolo: 4 }, reci(s, ['reyes', 'Hlídka přistála. Ještě tohle a příští kolo a můžeme letět.'])),
      ],
    })
  },
  poVyhre: scena(
    ['reyes', 'Průzkum se stáhl. Z Bellwetheru máme devět lidí. Admirál mezi nimi není.'],
    ['varga', 'Kolik jich bylo na palubě?'],
    ['reyes', 'Čtyři sta dvanáct.'],
    ['varga', 'Pošlete tam čluny ještě jednou.'],
    ['reyes', 'Byly tam dvakrát.'],
    ['varga', 'Tak potřetí.'],
    ['reyes', 'Ještě něco. Minutu před zásahem volal Krahemu. Řekl mu jen: „Ptal jsem se třikrát.“'],
    ['varga', 'Na co se ptal?'],
    ['reyes', 'Nevím. Krahe neodpověděl.'],
    ['varga', 'Zatím o tom s nikým nemluvte.'],
  ),
  poProhre: scena(
    ['vypravec', 'Meridian byl ztracen. Zbytek flotily se u Saturnu vzdal ještě ten den.'],
    ['varga', 'Znovu. Nejdřív přiletí tři svazy, čtvrtý ve čtvrtém kole zleva. Tentokrát o něm víme.'],
  ),
  prohraPokracuje: false,
  po: {
    id: 'pilotka',
    otazka: scena(
      ['reyes', 'Čluny přivezly i jejich pilotku. Tove Sahl, devatenáct let. S nikým od Rady prý mluvit nebude.'],
      ['tove', 'Zastřelili jste mi mámu. Letěla k vám vyjednávat a měla rozsvícená světla.'],
      ['varga', 'První vystřelili vaši. To hlášení jsem psala já.'],
      ['tove', 'Byla jste u toho?'],
      ['varga', 'Ne.'],
    ),
    volby: [
      {
        id: 'nechat', text: 'Dát jí člun a pustit ji domů', naznak: 'Řekne Prstenci, kudy letíme.',
        nasledek: { priznaky: { toveVolna: true } },
        odpoved: scena(['tove', 'Vy mě pouštíte? Jen tak?'], ['varga', 'Zapněte si nouzové světlo, ať vás vaši nesestřelí.'], ['reyes', 'Odletěla. Světlo má zapnuté.']),
      },
      {
        id: 'vzit', text: 'Nechat si ji na palubě', naznak: 'Zná prstence zpaměti. A uvidí všechno, co děláme.',
        nasledek: { priznaky: { toveZajata: true } },
        odpoved: scena(['tove', 'Nic vám neřeknu.'], sHrdinou('haas', ['haas', 'Já se tě na nic neptám. Jedla jsi dneska?'], ['tove', 'Ne.'], ['haas', 'Tak pojď.']), bezHrdiny('haas', ['varga', 'Nemusíte. Stráž vám ukáže kajutu a kde se jí.'])),
      },
    ],
  },
  odmena: { ocel: 60, zaCil: { zahnat: { ocel: 20 }, ztraty: { ocel: 15 } } },
}

const majak: MisePribehu = {
  id: 'majak', cislo: 2, kapitola: 'saturn', nazev: 'Zhasnutý Maják', misto: 'saturn', mist: 5,
  popisek: 'Jediná cesta k Jupiteru vede skrz Maják. Je vypnutý a na rampě čeká šest tisíc lidí.',
  uvod: scena(
    ['daniel', 'Tady Maják Saturn, technik Šíp. Průchod vám otevřu, ale automatika je rozbitá. Musím ho držet ručně.'],
    ['varga', 'A jak potom projdete vy?'],
    ['daniel', 'Neprojdu. Když to pustím, zavře se.'],
    sHrdinou('sip',
      ['sip', 'Dane, to ne. Ať to drží někdo jiný.'],
      ['daniel', 'Kdo? Nikdo jiný to tady neumí.'],
      ['sip', 'Tak pro tebe přiletím.'],
      ['daniel', 'Nepřiletíš, Adame. Máš na starosti transporty.']),
    bezHrdiny('sip',
      ['varga', 'Danieli, váš bratr…'],
      ['daniel', 'Já vím. Poslouchám vaši vlnu. Kdy vyrážíte?']),
    ['varga', 'Průchod je na druhém konci pole, hladina Nahoře. Prstenec poletí celou cestu za námi.'],
  ),
  pred: {
    id: 'lidi',
    otazka: scena(
      ['varga', 'Na rampě čeká šest tisíc lidí. Skoro polovina je ve starých nákladních lodích a s těmi nás Prstenec dožene.'],
      sHrdinou('roth',
        ['roth', 'Bez nich projdeme skoro jistě.'],
        ['varga', 'Mluvíte o dvou tisících devíti stech lidech.'],
        ['roth', 'Vím, kolik jich je. Ptali jste se na šance.']),
      bezHrdiny('roth', ['varga', 'Bez těch pomalých bychom prošli skoro jistě. Zůstalo by jich tu dva tisíce devět set.']),
      ['reyes', 'Rampa se ptá, v jakém pořadí mají nastupovat.'],
    ),
    volby: [
      {
        id: 'vsichni', text: 'Vezmeme všechny', naznak: 'Poletíme pomalu a déle pod palbou.',
        nasledek: { priznaky: { lidiVsichni: true } },
        odpoved: scena(['varga', 'Ať nastupují všichni. Rychlost určí nejpomalejší loď.'], ['reyes', 'Dva kapitáni hlásí, že mají na palubě víc lidí, než smějí.'], ['varga', 'Ať letí.']),
      },
      {
        id: 'rychli', text: 'Vezmeme jen rychlé lodě', naznak: 'Krátký let. Na rampě zůstane 2 900 lidí.',
        nasledek: { priznaky: { lidiNechani: true }, ocel: 25, moralka: -6 },
        odpoved: scena(['reyes', 'Co jim mám říct?'], ['varga', 'Nic. Přepojte mě, řeknu jim to sama.']),
      },
    ],
  },
  ukol: ['Dovést transporty k průchodu: vpravo na druhém konci pole, hladina Nahoře.', 'Transporty jsou neozbrojené. Někdo je musí doprovázet.'],
  rada: 'Veďte transporty ledovými poli, střely je tam hůř najdou. Někoho nechte za nimi, Prstenec přiletí i zezadu.',
  zadani(s, vybrane) {
    const vsichni = !ma(s, 'lidiNechani')
    const nasi = rada(vybrane, [-40, 270])
    const karavana = vsichni
      ? [svaz('karavana', 'Caravan', 'transporty', 12, [-150, 0, 420]), svaz('archa', 'Ark', 'transporty', 10, [30, 0, 470]), svaz('koza', 'Drover', 'transporty', 8, [-60, -1, 540])]
      : [svaz('karavana', 'Caravan', 'transporty', 10, [-120, 0, 330], { vylepseni: ['motory'] }), svaz('archa', 'Ark', 'transporty', 8, [40, 0, 360], { vylepseni: ['motory'] })]
    const idKaravany = karavana.map((x) => x.id!)
    const lidi = pocet(karavana), staci = Math.ceil(lidi * 0.5)
    const kam = { x: 240, z: -480, hladina: 1 as const, polomer: 130 }
    const celkem = silaSoupere(s, nasi, 3.2, 1 * (ma(s, 'toveZajata') ? 0.8 : 1))
    const driv = ma(s, 'toveVolna') ? 1 : 0
    return bitva(s, {
      id: 'majak', nazev: 'Zhasnutý Maják', misto: 'saturn', maxKol: vsichni ? 11 : 9, zamer: 'lov', stanice: { rezim: 'zadna', drzi: null },
      hrac: [...nasi, ...karavana],
      souper: soupere(celkem, [
        { id: 'upominka', jmeno: 'Second Reckoning', trida: 'krizniky', dil: 0.26, kde: [-120, 0, -330], vlajkova: true },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.2, kde: [-640, 0, -60], prilet: 2 },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.28, kde: [-120, 0, 700], prilet: 4 - driv },
        // Tove na palubě ví o mezeře v ledu: torpédovci tam na nikoho nečekají
        ...(ma(s, 'toveZajata') ? [] : [{ id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci' as const, dil: 0.22, kde: [620, -1, -160] as [number, -1, number], prilet: 5 }]),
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
        zvrat('sviti', { kolo: 1 }, reci(s, ['daniel', `Průchod je otevřený. Udržím ho ${vsichni ? 'jedenáct' : 'devět'} kol.`])),
        zvrat('vzadu', { kolo: 3 - driv }, reci(s, ['reyes', 'Další svaz za námi! Schovávali se v prstenci s vypnutými motory.'], ma(s, 'toveVolna') && ['varga', 'Ví o nás od Tove. S tím jsme počítali.'])),
        zvrat('zespoda', { kolo: 4 }, reci(s, ma(s, 'toveZajata') ? ['tove', 'Vpravo dole v ledu bývají torpédovci. Držte se vlevo, odtamtud vás neuvidí.'] : ['roth', 'Torpédovci zprava zespodu. Jdou po transportech.'])),
        zvrat('lzicky', { kolo: 6 }, reci(s, ['daniel', 'Přehřívá se mi ovládání. Pospěšte si.'])),
        zvrat('prosli', { cil: 'dovest' }, reci(s, ['daniel', 'Transporty jsou v průchodu. Teď vy.'])),
      ],
    })
  },
  poVyhre: scena(
    ['varga', 'Transporty jsou na druhé straně. Flotila půjde za nimi.', je('vetsinaLidi')],
    ['varga', 'Část transportů neprošla a na volání neodpovídá. Flotila půjde za těmi, co prošly.', neni('vetsinaLidi')],
    sHrdinou('sip',
      ['sip', 'Dane, dobrý, jsou tam. Můžeš to pustit.'],
      ['daniel', 'Ještě jste neprošli vy.']),
    ['haas', 'V hangáru Bastionu spí čtyřicet dětí. Potřebuju deky a někoho, kdo na ně dohlédne.', je('lidiVsichni')],
    ['reyes', 'Rampa už nevolá nás. Hlásí Prstenci, že se vzdává.', je('lidiNechani')],
    ['tove', 'O těch torpédovcích jsem vám řekla kvůli lidem na transportech. Kvůli vám ne.', je('toveZajata')],
    ['reyes', 'Tove Sahl je zpátky u svých. Řekla jim, že jsme ji pustili.', je('toveVolna')],
    ['reyes', 'Prstenec se sbírá kolem Majáku. Tentokrát je jich mnohem víc.'],
  ),
  poProhre: scena(
    ['varga', 'Většina transportů neprošla.'],
    ['reyes', 'Dva z nich pořád vysílají. Vracíme se pro ně?'],
    ['varga', 'Ne. Přišli bychom i o ty, kteří už jsou v průchodu.'],
    sHrdinou('sip', ['sip', 'Daniel to pořád drží otevřené.']),
    sHrdinou('roth', ['roth', 'Tak leťme, ať s tím může přestat.', neni('padl_sip')]),
    ['reyes', 'Rampa hlásí Prstenci, že se vzdává.', je('lidiNechani')],
  ),
  prohraPokracuje: true,
  odmena: { ocel: 70, priznaky: { lidiProsli: true }, zaCil: { vic: { ocel: 30, priznaky: { vetsinaLidi: true } } } },
}

const zadnivoj: MisePribehu = {
  id: 'zadnivoj', cislo: 3, kapitola: 'saturn', nazev: 'Zadní voj', misto: 'saturn', mist: 5,
  popisek: 'Průchod je plný transportů. Než ho vyklidí, musíme zdržet celou Kraheho flotilu.',
  uvod: scena(
    ['varga', 'Přiletěl Krahe osobně a s ním všechno, co má. Je jich víc a nikam nespěchají.'],
    nebo('roth', 'V průchodu jsou ještě transporty. Nás pustí až po třetím kole.'),
    ['haas', 'Bitevní lodě se obracejí dlouho. Jestli mají projít, pošlete je dozadu jako první.'],
    sHrdinou('sip',
      ['sip', 'Až odletíme, zůstane jim tam Daniel. Co s ním udělají?'],
      ['varga', 'Je to civilista. Nic.'],
      ['sip', 'To víte, nebo si to myslíte?'],
      ['varga', 'Myslím si to.']),
    ['reyes', 'Krahe mluví ke svým. Zakázal jim střílet na záchranné čluny.'],
  ),
  ukol: ['Vydržet, než se průchod po 3. kole otevře.', 'Pak stáhnout svazy do průchodu za námi: střed pole, hladina Střed.'],
  rada: 'Neútočte, jen držte řadu. Bitevní lodě pošlete k průchodu první, jsou nejpomalejší.',
  zadani(s, vybrane) {
    const nasi = rada(vybrane, [0, 200])
    const celkem = silaSoupere(s, nasi, 3.2, 1.5)
    const vsech = pocet(nasi), staci = Math.ceil(vsech * 0.55)
    return bitva(s, {
      id: 'zadnivoj', nazev: 'Zadní voj', misto: 'saturn', maxKol: 9, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem, [
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.16, kde: [-130, 0, -260] },
        { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.1, kde: [130, 0, -260] },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.12, kde: [420, 1, -240] },
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.17, kde: [-560, 1, 300], velitel: 'ragna', zkusenost: 2, prilet: 2 },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.14, kde: [600, -1, 240], prilet: 2 },
        { id: 'dluh', jmeno: 'Old Debt', trida: 'bitevni', dil: 0.17, kde: [0, 0, -420], velitel: 'krahe', vlajkova: true, zkusenost: 3, prilet: 4 },
        { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.14, kde: [220, 0, -460], prilet: 4 },
      ]),
      pole: [{ poloha: [-200, 90], hladina: 0, polomer: 100 }, { poloha: [250, 330], hladina: 0, polomer: 90 }],
      cile: [
        hlavni('drzet', 'Vydržet do konce 4. kola', { druh: 'prezit', kol: 4 }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(vsech * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(vsech * 0.4) }),
      ],
      zvraty: [
        zvrat('ragna', { kolo: 2 }, reci(s, ['ragna', 'Ten poslední letí na půl motoru. Všichni na něj.'], ['varga', 'Vendettě velí Ragna Holt. Jde po opožděných, nikoho nenechávejte samotného.'])),
        zvrat('otevreno', { kolo: 3 }, reci(s, ['daniel', 'Průchod je volný. Leťte, dlouho to neudržím.']),
          { typ: 'cil', cil: hlavni('ustup', `Stáhnout do průchodu aspoň ${nLodi(staci)}`, { druh: 'dovest', svazy: nasi.map((x) => x.id!), kam: { x: 0, z: 640, hladina: 0, polomer: 150 }, lodi: staci }) }),
        zvrat('krahe', { kolo: 5 }, reci(s, ['reyes', 'Krahe nařídil Ragně zpomalit. Hádají se na otevřené vlně.'])),
      ],
    })
  },
  poVyhre: scena(
    ['krahe', 'Tady Osvald Krahe. S kým mluvím?'],
    ['varga', 'Lin Varga, náčelnice štábu. Admirál Halm padl.'],
    ['krahe', 'Slyšel jsem. Je mi to líto.'],
    ['varga', 'Proč vám před smrtí volal?'],
    ['krahe', 'O tom teď ne. V ledu je sedm vašich záchranných člunů a jeden ztrácí vzduch.'],
    ['krahe', 'Dávám vám hodinu, abyste je posbírali. Nikdo na vás nevystřelí.'],
    ['krahe', 'Lidi z rampy máme u sebe, všech dva tisíce devět set. Nic se jim nestane.', je('lidiNechani')],
    ['krahe', 'Pustili jste Tove Sahl. Proto vám tu hodinu dávám.', je('toveVolna')],
    ['krahe', 'Vím, že máte Tove Sahl. Vyřiďte jí, že se po ní doma ptají.', je('toveZajata')],
    ['krahe', 'Technik na Majáku je v pořádku. Zůstane tam, potřebujeme ho.'],
    sHrdinou('sip', ['sip', 'Dejte mi ho na vlnu.'], ['krahe', 'Až budete na druhé straně.']),
  ),
  poProhre: scena(
    ['varga', 'Řada se rozpadla. Do průchodu letíme jen proto, že za námi přestali střílet.'],
    ['krahe', 'Tady Osvald Krahe. Palbu jsem zastavil já.'],
    ['krahe', 'V ledu jsou vaše záchranné čluny a tři ztrácejí vzduch. Dávám vám hodinu, abyste je posbírali.'],
    ['krahe', 'Technik na Majáku je v pořádku. Zůstane tam, potřebujeme ho.'],
    sHrdinou('sip', ['sip', 'Dejte mi ho na vlnu.'], ['krahe', 'Až budete na druhé straně.']),
  ),
  prohraPokracuje: true,
  po: {
    id: 'hodina',
    otazka: scena(
      ['krahe', 'Něco za to chci. Moje lazaretní lodě létají bez doprovodu. Až je potkáte, nechte je projet. Dáte mi na to slovo?'],
      sHrdinou('roth',
        ['roth', 'Stojí před námi s vypnutými motory. Stačila by jedna salva.'],
        ['varga', 'Dal nám příměří.'],
        ['roth', 'On nám. My jsme mu nic neslíbili.']),
      bezHrdiny('roth', ['varga', 'Stojí před námi s vypnutými motory. Kdybychom chtěli střílet, tak teď.']),
    ),
    volby: [
      {
        id: 'slibit', text: 'Přijmout příměří a dát mu slovo', naznak: 'Jednou se na to zeptá.',
        nasledek: { priznaky: { slibKrahe: true }, moralka: 4 },
        odpoved: scena(['krahe', 'Děkuju. Začněte tím člunem u velké kry, má nejmíň vzduchu.'], ['varga', 'Čluny máme všechny. Zbývalo ještě dvacet minut a nikdo nevystřelil.']),
      },
      {
        id: 'neslibit', text: 'Přijmout příměří a nic neslibovat', naznak: 'Krahe si to zapamatuje.',
        nasledek: { priznaky: { bezSlibu: true } },
        odpoved: scena(['krahe', 'Dobře. Aspoň to říkáte rovnou. Hodina platí.'], ['varga', 'Čluny jsou uvnitř. Dodržel to.']),
      },
      {
        id: 'vystrelit', text: 'Vystřelit na stojící lodě', naznak: 'Oslabí to jeho flotilu. Naše posádky u toho budou.',
        nasledek: { priznaky: { hodinaPorusena: true }, ocel: 40, moralka: -12 },
        odpoved: scena(
          ['reyes', 'Devět zásahů. Volají na nás, že je příměří. Mám jim odpovědět?'],
          ['varga', 'Ne.'],
          ['krahe', 'Lidi z toho netěsného člunu jsme vytáhli my. Posílám vám je. Příště už nezavolám.'],
        ),
      },
    ],
  },
  odmena: { ocel: 70, zaCil: { ztraty: { ocel: 30 } } },
}

export const SATURN: MisePribehu[] = [zvoneni, majak, zadnivoj]
