/** Kapitola 4: Země. Všechno, co se cestou slíbilo, tu někdo připomene. */
import { LODI_VE_SVAZU } from '../jadro/data'
import type { AkceZvratu, SestavaSvazu, Trida, ZadaniMise, Zvrat } from '../jadro/typy'
import type { MisePribehu, Replika, StavTazeni, SvazTazeni, Volba } from '../tazeni/typy'
import { VZPOURA } from './mars'
import { bezHrdiny, bitva, hlavni, je, kdyz, kdyzVse, ma, neni, nLodi, pocet, rada, reci, sHrdinou, scena, sila, silaSoupere, soupere, svaz, vedlejsi, zije, zvrat, type Nepritel } from './pomoc'

/** Krahe je volný a velí Prstenci (nechali jsme ho letět, nebo nás porazil). */
const kraheVede = (s: StavTazeni) => !ma(s, 'kraheSpojenec') && !ma(s, 'kraheZajat') && !ma(s, 'kraheMrtev')
const maTechniky = (s: StavTazeni) => ma(s, 'prvniTechnici') || ma(s, 'posledniSmena')

/* ---- 10: Poslední směna ---- */
/** Každý, kdo nejde první, to vidí. Nesplněný slib Rookovi stojí i jeho svaz. */
function prvni(id: 'rodiny' | 'technici', text: string, naznak: string, priznak: string, moralka: number, ...odpoved: Parameters<typeof scena>): Volba[] {
  return [
    { id, text, naznak, kdyz: kdyz([], ['rookSlib']), nasledek: { priznaky: { [priznak]: true }, moralka }, odpoved: scena(...odpoved) },
    { id, text, naznak: `${naznak} A slib Rookovi padá.`, kdyz: je('rookSlib'), nasledek: { priznaky: { [priznak]: true, rookZrazen: true, odesel_rook: true }, moralka, ztrati: 'rook' },
      odpoved: scena(...odpoved, ['rook', 'Rozumím. Jen jsem si neuvědomil, že slib byl taky na splátky. Loď odvezu sám.', je('odesel_rook')]) },
  ]
}
const smena: MisePribehu = {
  id: 'smena', cislo: 10, kapitola: 'zeme', nazev: 'Poslední směna', misto: 'zeme', mist: 6,
  popisek: 'Stanice Lávka nad Evropou. Čtyřicet tisíc lidí a jeden výtah, který je v opravě.',
  uvod: scena(
    ['jitka', 'Stanice Lávka, vedoucí směny Haasová. Evakuujeme podle plánu B. V plánu A byl výtah.'],
    kdyzVse(kdyz([], ['padl_haas', 'odesel_haas']), scena(
      ['haas', 'Jitko, sedni do první lodi a padej odtamtud.'],
      ['jitka', 'Bruno, mám směnu do šesti.'])),
    ['jitka', 'O Brunovi vím. Budu s vámi o něm chtít mluvit, ale ne teď. Teď potřebuju lodě.', je('padl_haas')],
    ['jitka', 'Bruno psal, že jste ho nechali odletět. To bylo hezké. Teď potřebuju lodě.', je('odesel_haas')],
    ['varga', 'Ragna Holt letí tři dny napřed. Nikdo jí to nenařídil. Lodě musí projít Majákem k Měsíci.'],
    ['krahe', 'Na transporty nikdo z mých nevystřelí. Ragna už ale není z mých.', neni('kraheSpojenec', 'kraheZajat', 'kraheMrtev')],
    ['krahe', 'Old Debt letí s vámi. Budu stát mezi Ragnou a těmi loděmi.', je('kraheSpojenec')],
    ['jitka', 'Lidi nejdou na palubu. Stojí u obrazovek a čtou ten váš spis. Chtějí nejdřív vysvětlení.', je('archivVerejny')],
    ['brandl', 'Říkal jsem vám to. Nechtěl jsem mít pravdu.', je('archivVerejny')],
  ),
  pred: {
    id: 'prvni',
    otazka: scena(
      ['jitka', 'První loď odletí v klidu. Na další už budou střílet. Kdo půjde první?'],
      ['varga', 'Obsluha Majáku říká, že jim na něj Rada něco montuje. Co to je, vědí jen oni.'],
      ['rook', 'Vaše admirálstvo. Ten průchod bez otázek. Říkám si o něj teď.', je('rookSlib')],
      ['rook', 'Mám tu loď a žádný slib. Prosit neumím, tak to berte jako nabídku. Bez ceny.', neni('rookSlib')],
      ['rook', 'Dvě stě čtyřicet lidí z prstenců. Vozím je sem patnáct let. Rada je vrací, já ne.'],
      bezHrdiny('rook',
        ['varga', 'U rampy stojí ještě loď po Rookovi. Dvě stě čtyřicet lidí z prstenců, bez papírů. Rada je vrací, on ne.'],
        ['varga', 'Slíbili jsme mu jeden průchod bez otázek. Že umřel, na tom slibu nic nemění.', je('rookSlib')]),
    ),
    volby: [
      ...prvni('rodiny', 'Rodiny z dolních palub', 'Nejvíc lidí. Obsluha Majáku počká na poslední loď.', 'prvniRodiny', 5,
        ['jitka', 'Dolní paluby jdou. Berou si s sebou květiny a já jim to nerozmluvím.']),
      ...prvni('technici', 'Obsluhu Majáku', 'Dvě stě lidí, kteří vědí, co Rada staví. Rodiny se budou dívat.', 'prvniTechnici', -4,
        ['jitka', 'Dolním palubám řeknu, že jdou až druzí. Proč, to po mně nechtějte.']),
      { id: 'rook', text: 'Rookovu loď. Slib je slib', naznak: '240 lidí bez papírů. Celá Lávka se bude dívat.', kdyz: je('rookSlib'),
        nasledek: { priznaky: { prvniRook: true, rookSplaceno: true }, moralka: -3 },
        odpoved: scena(sHrdinou('rook', ['rook', 'Vy jste to… Já s tím vůbec nepočítal. Měl jsem připravenou celou urážku.'], ['varga', 'Schovejte si ji. Budete mít příležitost.']), bezHrdiny('rook', ['varga', 'Jeden průchod, jedna loď, nikdo nekoukal do nákladu. Splněno, Jaspere.'])) },
      { id: 'rook', text: 'Rookovu loď s lidmi bez papírů', naznak: 'Nic jsme neslíbili a Rada to zakázala.', kdyz: neni('rookSlib'),
        nasledek: { priznaky: { prvniRook: true, rookSplaceno: true }, moralka: -3 },
        odpoved: scena(['rook', 'Zadarmo? Vy mi kazíte obor.'], ['varga', 'Boty z toho skladu. Dětské. Mohlo mi to dojít už u Jupiteru.']) },
    ],
  },
  ukol: ['Dovést lodě s lidmi do průchodu za námi, hladina Dole. Startují od stanice postupně.', 'Dokud držíme stanici, její baterie pálí za nás.'],
  rada: 'Transporty posílejte hned pryč. Jednu rychlou skupinu nechte u průchodu, přijdou i tam.',
  zadani(s, vybrane) {
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, -60], 0.9, 150), svaz('zeme', 'Domobrana Země', 'krizniky', ma(s, 'radaKlidna') ? 60 : 44, [260, 0, -40], { zkusenost: 0 })]
    if (ma(s, 'kraheSpojenec')) nasi.push(svaz('dluh', 'Old Debt', 'bitevni', 8, [-250, 0, -110], { velitel: 'krahe', zkusenost: 3 }))
    const posun = ma(s, 'archivVerejny') ? 1 : 0, navic = ma(s, 'radaKlidna') ? 4 : 0
    const jmeno1 = ma(s, 'prvniRook') ? 'Undocumented' : ma(s, 'prvniTechnici') ? 'Obsluha Majáku' : 'Lower Decks'
    const lode: SestavaSvazu[] = [
      svaz('prvni', jmeno1, 'transporty', 10, [-60, 0, 170]),
      svaz('kantyna', 'Galley', 'transporty', 10 + navic, [80, 0, 130], { prilet: 2 + posun }),
      svaz('jizni', 'South Arm', 'transporty', 10, [-100, 0, 120], { prilet: 3 + posun }),
      svaz('posledni', 'Last Shift', 'transporty', 8, [60, 0, 110], { prilet: 4 + posun }),
    ]
    const ids = lode.map((x) => x.id!), lidi = pocet(lode), staci = Math.ceil(lidi * 0.5)
    const kam = { x: -120, z: 600, hladina: -1 as const, polomer: 140 }
    const celkem = silaSoupere(s, nasi, 6.2, 1.85 * (kraheVede(s) ? 0.88 : 1))
    return bitva(s, {
      id: 'smena', nazev: 'Poslední směna', misto: 'zeme', maxKol: 9 + posun, zamer: 'lov', stanice: { rezim: 'sporna', drzi: 'hrac' },
      hrac: [...nasi, ...lode],
      souper: soupere(celkem, [
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.2, kde: [-80, 0, -480], velitel: 'ragna', vlajkova: true, zkusenost: 2 },
        { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.16, kde: [430, 1, -420] },
        { id: 'urok', jmeno: 'Toll', trida: 'fregaty', dil: 0.1, kde: [180, 0, -480] },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.16, kde: [-420, -1, -500], prilet: 2 },
        { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.2, kde: [640, -1, 300], prilet: 4 },
        { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.18, kde: [0, 0, -680], prilet: 4 },
      ]),
      cile: [
        hlavni('lidi', `Dovést do průchodu aspoň ${staci} lodí z ${lidi}`, { druh: 'dovest', svazy: ids, kam, lodi: staci }),
        vedlejsi('smena', 'Dovést aspoň polovinu lodí Last Shift', { druh: 'dovest', svazy: ['posledni'], kam, lodi: 4 }),
        vedlejsi('vsichni', `Dovést aspoň ${Math.ceil(lidi * 0.8)} lodí`, { druh: 'dovest', svazy: ids, kam, lodi: Math.ceil(lidi * 0.8) }),
      ],
      zvraty: [
        zvrat('prvni', { kolo: 1 }, reci(s, ['jitka', 'První letí. Zpívají si. Řekla jsem jim, ať šetří vzduchem.'])),
        zvrat('ragna', { kolo: 2 }, reci(s, ['ragna', 'Jedna stanice, čtyřicet tisíc lidí a všichni mají loď. Tak to má vypadat, vidíte?'])),
        zvrat('bok', { kolo: 3 }, reci(s, ['varga', 'Hammerfall nám jde k průchodu, zprava a zdola. Někdo se musí vrátit.'])),
        zvrat('posledni', { kolo: 4 + posun }, reci(s, ['jitka', 'Nastupuje poslední směna. Já jdu až za nimi, to je v řádu.'], ['haas', 'Já ti dám řád!'])),
      ],
    })
  },
  poVyhre: scena(
    ['jitka', 'Směna skončila v šest nula čtyři. Ty čtyři minuty si píšu jako přesčas.', je('posledniSmena')],
    ['haas', 'Čtyři minuty. Víš, co se dá stihnout za čtyři minuty?', je('posledniSmena')],
    ['varga', 'Lodě Last Shift nedoletěly. Jitka Haasová zavřela vrata zvenku a zamávala.', neni('posledniSmena')],
    ['haas', 'Poletím napřed. Chvíli na mě nemluvte.', neni('posledniSmena')],
    ['rook', 'Dvě stě čtyřicet lidí a nikdo nic neplatil. Jestli to někomu řeknete, jsem v oboru vyřízený.', je('prvniRook')],
    ['varga', 'Obsluha Majáku mi na ubrousek nakreslila, co tam Rada montuje. Říkají tomu Zhášedlo.', je('prvniTechnici')],
    ['varga', 'Lávka je prázdná. Kolik lidí doletělo, ještě počítáme. V kantýně stál Halmův hrnek. Už se ani neptám.'],
    ['ragna', 'Pusťte si je domů. Já počkám na zbytek flotily a přijdu znovu. Pořádně.'],
  ),
  poProhre: scena(
    ['varga', 'Lávka se láme napůl. Kdo nastoupil, nastoupil.'],
    ['jitka', 'Směna skončila v šest nula čtyři. Dojelo nás málo. Kolik, to mi zatím nikdo nechce říct.', je('posledniSmena')],
    ['varga', 'Jitka Haasová zavřela vrata zvenku a zamávala. Mám to na kameře. Nepouštějte to Brunovi.', neni('posledniSmena', 'padl_haas')],
    ['varga', 'Jitka Haasová zavřela vrata zvenku a zamávala. Mám to na kameře. Uložila jsem to k Brunovým věcem.', kdyz(['padl_haas'], ['posledniSmena'])],
    ['ragna', 'Proti vám nic nemám. Jen ať víte, jak dlouho se čte dvacet tři tisíc jmen.'],
    ['varga', 'Začala jsem číst. Pomozte mi někdo, prosím. Je jich moc na jeden hlas.'],
  ),
  prohraPokracuje: true,
  odmena: { ocel: 120, priznaky: { lavka: true }, zaCil: { smena: { priznaky: { posledniSmena: true } }, vsichni: { ocel: 40 } } },
}

/* ---- Kdo přiletí na pomoc ---- */
/** Víc svazů se za minutu velet nedá. */
const KARET = 12
interface Pomoc { svazy: SestavaSvazu[]; reci: AkceZvratu[] }
/** Komu hráč cestou pomohl, ten se ukáže. Pořadí = kdo dorazí dřív. */
export function pomoc(s: StavTazeni): Pomoc[] {
  const ven: Pomoc[] = []
  if (ma(s, 'kraheSpojenec')) ven.push({
    svazy: [svaz('dluh', 'Old Debt', 'bitevni', 14, [-420, 0, 480], { velitel: 'krahe', zkusenost: 3 }), svaz('promlceni', 'Null and Void', 'krizniky', 70, [-300, 0, 600], { zkusenost: 2 })],
    reci: reci(s, ['krahe', 'Tady Krahe. Přivedl jsem ty, kdo chtěli. Je jich víc, než jsem čekal.'], ['varga', 'Ten druhý svaz se hlásí jako Null and Void.']),
  })
  if (ma(s, 'vzpouraVolna')) {
    const v = VZPOURA.find((x) => ma(s, x.archiv)) ?? VZPOURA[0], kdo = ma(s, `padl_${v.kdo}`) ? 'dorn' : v.kdo
    const co: Record<string, [string, Trida, number, string]> = {
      reyes: ['Sentry', 'fregaty', 80, 'Slyšíte ten šum? To jsem já. Omlouvám se za zpoždění.'],
      haas: ['Bastion', 'bitevni', 17, 'Meridian vrže až na Měsíc. Kdo mu mazal to čerpadlo?'],
      roth: ['Halberd', 'torpedovci', 76, 'Říkal jsem, že si to pamatuju.'],
      dorn: ['Domobrana Marsu', 'krizniky', 66, 'Omlouvám zpoždění, byla zácpa. Udělal jsem ji já. Jim.'],
    }
    const [jmeno, trida, lodi, text] = co[kdo]
    if (!ma(s, `padl_${kdo}`)) ven.push({ svazy: [svaz('zpatky', jmeno, trida, lodi, [430, 0, 520], { velitel: kdo, zkusenost: 2 })], reci: [{ typ: 'rec', kdo, text }] })
  }
  if (ma(s, 'rookSplaceno') && !ma(s, 'padl_rook')) ven.push({
    svazy: [svaz('celadka', 'Homestead', 'fregaty', 90, [560, 1, 380], { zkusenost: 2, ...(ma(s, 'rookSnami') ? {} : { velitel: 'rook' }) })],
    reci: reci(s, ['rook', 'Devadesát pašeráků, vaše admirálstvo. Platím je ze svého. Tohle nikde neříkejte.']),
  })
  if (ma(s, 'toveVolna')) ven.push({
    svazy: [svaz('svetla', 'Running Lights', 'stihaci', 140, [-560, 1, 360], { velitel: 'tove', zkusenost: 1 })],
    reci: reci(s, ['tove', 'Je nás sto čtyřicet a všichni jsme neposlechli. Kde nás chcete?']),
  })
  if (ma(s, 'vzpouraOdpustena')) ven.push({
    svazy: [svaz('sedma', 'Seventh Shift', 'krizniky', 56, [120, 0, 640], { zkusenost: 1 })],
    reci: reci(s, ['varga', 'Seventh Shift. Ptají se, kam si mají stoupnout. Řekla jsem jim, že pořád k nám.']),
  })
  return ven
}
const pomocnych = (s: StavTazeni) => Math.min(4, pomoc(s).reduce((a, x) => a + x.svazy.length, 0))
/** Kdo stojí u Země od začátku. */
function domaci(s: StavTazeni): SestavaSvazu[] {
  const klid = ma(s, 'radaKlidna')
  // čím víc lidí přiletí na pomoc, tím míň musí Domobrana posbírat; pomoc je ale vždycky víc
  const ven = [svaz('zeme', 'Domobrana Země', 'krizniky', (klid ? 200 : 185) - 22 * pomocnych(s), [250, 0, 260], { zkusenost: 0 })]
  if (klid) ven.push(svaz('straz', 'Stráž Majáku', 'bitevni', 18, [-230, 0, 440], { zkusenost: 1 }))
  if (ma(s, 'lidiVsichni') && ma(s, 'lidiProsli')) ven.push(svaz('koza', 'Drover', 'fregaty', 56, [-280, 0, 260], { zkusenost: 0, moralka: 96 }))
  return ven
}

/* ---- 11: Noční Evropa ---- */
const evropa: MisePribehu = {
  id: 'evropa', cislo: 11, kapitola: 'zeme', nazev: 'Noční Evropa', misto: 'zeme', mist: 6,
  popisek: 'Noc před slunovratem. Dole svítí města a Rada je nechce zhasnout, aby nevypukla panika.',
  uvod: scena(
    ['vypravec', 'Země, dvacátý prosinec, tři hodiny ráno. Pod flotilou svítí Evropa od Lisabonu po Oděsu.'],
    ['ragna', 'Vidíte ta světla? Každé z nich mohlo tři roky svítit o trochu míň.'],
    ['brandl', 'Dávám vám všechno, co umí létat. Vyšli jste mi vstříc a já to nezapomenu.', je('radaKlidna')],
    ['brandl', 'Část domobrany si nechávám u Majáku. Po tom všem jistě chápete proč.', neni('radaKlidna')],
    ['reyes', 'Hlásí se lodě ze Saturnu, padesát šest. Přivařili si na ně děla. Na trupu mají namalovanou kozu.', je('lidiVsichni', 'lidiProsli')],
    ['reyes', 'Svaz Left Behind ze Saturnu. Lidi, co jsme tam nechali. Letí s Ragnou. Poznávám hlasy.', je('lidiNechani')],
    ['varga', 'Ragna zná naše rozestavení. Koupila si ho. Bylo prý ve slevě.', kdyz(['rookOkraden'], ['rookSplaceno'])],
    ['krahe', 'Letím mluvit se svými. Do tří hodin jsem zpátky. Kdyby ne, mluvil jsem špatně.', je('kraheSpojenec')],
    sHrdinou('sip', ['sip', 'Kolik jich je?'], ['varga', 'U osmi set jsem přestala počítat. Přibývaly dál.']),
    bezHrdiny('sip', ['varga', 'Počítala jsem je. U osmi set jsem přestala. Přibývaly dál.']),
    ['roth', 'Nemusíme vyhrát. Ráno tu musíme být.'],
  ),
  ukol: ['Vydržet do konce 8. kola.', 'Útočí ve třech vlnách: zepředu, shora a zezadu zespodu.'],
  rada: 'Nechte si v záloze jeden rychlý svaz. Druhá vlna přiletí shora na místo, kde nikdo nestojí.',
  zadani(s, vybrane) {
    const nasi: SestavaSvazu[] = [...rada(vybrane, [0, 200], 1.1, 190), ...domaci(s)]
    // nejvýš dvanáct karet: kdo dorazí dřív, má přednost
    let mista = KARET - nasi.length
    const pomocnici = pomoc(s).filter((x) => x.svazy.length <= mista && (mista -= x.svazy.length) >= 0).slice(0, 3)
    const celkem = silaSoupere(s, nasi, 4.2 + sila(domaci(s)), 1.6) + 0.5 * sila(pomocnici.flatMap((x) => x.svazy))
    const okraden = ma(s, 'rookOkraden') && !ma(s, 'rookSplaceno')
    return bitva(s, {
      id: 'evropa', nazev: 'Noční Evropa', misto: 'zeme', maxKol: 8, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
      hrac: nasi,
      souper: soupere(celkem * (okraden ? 1.06 : 1), [
        { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.13, kde: [0, 0, -430], zkusenost: 1 },
        { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.13, kde: [-240, 0, -300], zkusenost: 1 },
        { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.13, kde: [240, 0, -300], zkusenost: 1 },
        { id: 'splatka', jmeno: ma(s, 'lidiNechani') ? 'Left Behind' : 'Levy', trida: 'stihaci', dil: 0.1, kde: [500, 0, -340] },
        { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.13, kde: [-140, 1, -160], velitel: 'ragna', vlajkova: true, zkusenost: 3, prilet: okraden ? 2 : 3 },
        { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.13, kde: [160, 1, -200], prilet: 3 },
        { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.13, kde: [-560, -1, 480], prilet: 5 },
        { id: 'poplatek', jmeno: 'Toll', trida: 'stihaci', dil: 0.12, kde: [560, -1, 480], prilet: 5 },
      ]),
      cile: [
        hlavni('vydrzet', 'Vydržet do konce 8. kola', { druh: 'prezit', kol: 8 }),
        vedlejsi('ragna', 'Zničit nebo zahnat svaz Vendetta', { druh: 'znicit', svazy: ['exekuce'] }),
        vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.45))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.45) }),
      ],
      zvraty: [
        zvrat('shora', { kolo: 2 }, reci(s, ['reyes', 'Druhá vlna, shora! Letí potichu, ale nadává nahlas.'], !zije(s, 'reyes') && ['varga', 'Druhá vlna, shora. Kdo je volný, ať letí nahoru.'])),
        ...pomocnici.map((p, i) => zvrat(`pomoc${i + 1}`, { kolo: 3 + i }, p.reci, p.svazy.map((x): AkceZvratu => ({ typ: 'posily', strana: 'hrac', svaz: x })), i === 0 && { typ: 'moralka', strana: 'hrac', o: 10 })),
        !pomocnici.length && zvrat('nikdo', { kolo: 3 }, reci(s, ['varga', 'Volali jsme všem. Nikdo neletí. A já se jim nedivím.']), { typ: 'moralka', strana: 'hrac', o: -5 }),
        zvrat('zezadu', { kolo: 4 }, reci(s, ['varga', 'Třetí vlna! Za námi a zespodu. Otočit, celá řada!'])),
        ma(s, 'vzpouraZapsana') && zvrat('sedma', { kolo: 6 }, reci(s, ['varga', 'Seventh Shift nestřílí. Čekají na písemný rozkaz. Podle řádu, jak jsme po nich chtěli.'])),
        zvrat('svita', { kolo: 7 }, reci(s, ['varga', 'Ještě jedno kolo. Nad Kavkazem se rozednívá.'])),
      ],
    })
  },
  poVyhre: scena(
    ['varga', 'Udrželi jsme se. Ragna couvla k Měsíci a čeká tam na zbytek flotily.'],
    ['brandl', 'Děkuji vám. Teď prosím ustupte od Majáku. Spouštíme Opatření dvanáct.'],
    ['varga', 'To je to z ubrousku.', je('prvniTechnici')],
    ['varga', 'Obsluha tomu říká Zhášedlo. Zavře průchody. Všechny a napořád.'],
    ['brandl', 'Nikdo už nepřiletí se zbraní. Zase vybírám, kdo přežije zimu. Tentokrát to aspoň říkám nahlas.'],
    ['roth', 'Minule říkal na tři roky.'],
    ['sip', 'Daniel je na druhém konci.'],
    bezHrdiny('sip', ['varga', 'Na druhém konci drží páku Daniel Šíp. Bratra už jsme mu vzali.']),
  ),
  poProhre: scena(
    ['varga', 'Prorazili nás nad Balkánem. Pak se zastavili. Ragna čeká na zbytek flotily, aby u toho byli všichni.'],
    ['brandl', 'Udělali jste, co šlo. Zbytek udělám já. Spouštíme Opatření dvanáct.'],
    ['varga', 'To je to z ubrousku.', je('prvniTechnici')],
    ['varga', 'Obsluha tomu říká Zhášedlo. Zavře průchody. Všechny a napořád.'],
    ['roth', 'Minule říkal na tři roky.'],
    ['sip', 'Daniel je na druhém konci.'],
    bezHrdiny('sip', ['varga', 'Na druhém konci drží páku Daniel Šíp. Bratra už jsme mu vzali.']),
  ),
  prohraPokracuje: true,
  po: {
    id: 'pozde', kdyz: neni('archivVerejny'),
    otazka: scena(
      ['varga', 'Spis z Io má pořád jen pár lidí. Za devět hodin už může být jedno, kdo ho četl.'],
      ['brandl', 'Jestli to chcete pustit, pusťte to. Já už to nikomu nezakážu.', je('archivTajny')],
    ),
    volby: [
      { id: 'pustit', text: 'Pustit ho všem, teď', naznak: 'Posádky Rady ho budou číst za letu.', nasledek: { priznaky: { archivPozde: true }, moralka: -3 },
        odpoved: scena(['varga', 'Odesláno. Dole se rozsvěcují okna. Lidi vstali a čtou.']) },
      { id: 'mlcet', text: 'Mlčet. Před bitvou to nikomu nepomůže', naznak: 'Řady zůstanou pohromadě. Naše i jejich.', nasledek: { priznaky: { archivPohrben: true }, moralka: 3 },
        odpoved: scena(['varga', 'Dobře. Přijato, neodpovídat. Už aspoň vím, jak se to tenkrát stalo.']) },
    ],
  },
  odmena: { ocel: 140, zaCil: { ragna: { ocel: 30, priznaky: { ragnaOtresena: true } }, ztraty: { ocel: 40 } } },
}

/* ---- 12: Slunovrat ---- */
type Vysek = Pick<ZadaniMise, 'maxKol' | 'zamer' | 'stanice' | 'hrac' | 'souper' | 'cile' | 'pole'> & { zvraty: (Zvrat | false)[] }

/** Spojenci v poslední bitvě: stejní lidé, co se ukázali nad Evropou, hned na místě. */
function druhove(s: StavTazeni, vynech: string[] = [], kolik = 3): SestavaSvazu[] {
  const mista: [number, number][] = [[-330, 330], [330, 340], [-150, 470], [160, 480]]
  return pomoc(s).flatMap((p) => p.svazy).filter((x) => !vynech.includes(x.id!)).slice(0, kolik).map((x, i) => ({ ...x, poloha: mista[i % mista.length], hladina: 0 }))
}

/** Kdo s námi v noci držel Evropu, nestřílí v poledne na nás. */
const nocniHlidka = (s: StavTazeni): SestavaSvazu[] => [
  svaz('nocni', 'Night Watch', 'krizniky', (ma(s, 'vyhra_evropa') ? 220 : 195) - 22 * pomocnych(s), [240, 0, 290], { zkusenost: 1 }),
  svaz('letka', 'Daybreak', 'stihaci', ma(s, 'vyhra_evropa') ? 210 : 185, [-280, 1, 300], { zkusenost: 0 }),
]
/** Porazit Prstenec. Zhášedlo je za námi a pálí s námi. */
function protiPrstenci(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const ragnaVede = ma(s, 'kraheZajat') || ma(s, 'kraheMrtev')
  const nasi = [...rada(vybrane, [0, 260], 1.1, 230), ...domaci(s), nocniHlidka(s)[1], ...druhove(s, ['dluh', 'promlceni', 'svetla'], 2)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.91 * (ma(s, 'ragnaOtresena') ? 0.95 : 1))
  const vudce: Partial<Nepritel> = ragnaVede ? { velitel: 'ragna' } : { velitel: 'krahe' }
  return {
    maxKol: 12, zamer: 'utok', stanice: { rezim: 'sporna', drzi: 'hrac' }, hrac: nasi,
    souper: soupere(celkem, [
      { id: 'dluh', jmeno: ragnaVede ? 'Legacy' : 'Old Debt', trida: 'bitevni', dil: 0.17, kde: [0, 0, -400], vlajkova: true, zkusenost: 3, ...vudce },
      { id: 'zernov', jmeno: 'Millstone', trida: 'bitevni', dil: 0.1, kde: [-240, 0, -420], zkusenost: 2 },
      { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.14, kde: [-170, 0, -200], zkusenost: 2 },
      { id: 'jistina', jmeno: 'Bondsman', trida: 'krizniky', dil: 0.14, kde: [170, 0, -200], zkusenost: 2 },
      { id: 'urok', jmeno: 'Tithe', trida: 'fregaty', dil: 0.1, kde: [0, 0, -310] },
      { id: 'srazka', jmeno: 'Forfeit', trida: 'torpedovci', dil: 0.12, kde: [260, -1, -390], zkusenost: 1 },
      { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.11, kde: [-520, 1, -400] },
      { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.12, kde: [560, 1, -560], prilet: 4, zkusenost: 2, ...(ragnaVede ? {} : { velitel: 'ragna' }) },
    ]),
    cile: [
      hlavni('vudce', `Zničit nebo zahnat vlajkový svaz ${ragnaVede ? 'Legacy' : 'Old Debt'}`, { druh: 'znicit', svazy: ['dluh'] }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      ma(s, 'kraheSpojenec') && zvrat('krahe', { kolo: 1 }, reci(s, ['krahe', 'Slíbil jsem vám sebe. Své lidi vám dát nemůžu, a střílet do nich taky ne. Letím k nim.'])),
      kraheVede(s) && zvrat('krahe', { kolo: 1 }, reci(s, ['krahe', 'Je poledne. Přiletěl jsem včas a kvůli všem, kdo už nemůžou.'])),
      zvrat('zhasedlo', { kolo: 3 }, reci(s, ['brandl', 'Zhášedlo je připravené. Počkám s ním, dokud to půjde. Tohle vám slibuji.'])),
      zvrat('exekuce', { kolo: 3 }, reci(s, ['ragna', 'Zprava shora. Říkám to předem, ať si nestěžujete, že jsme nezvonili.'])),
      zvrat('zlom', { pryc: 'jistina' }, reci(s, ['varga', 'Bondsman je pryč. Střed mají otevřený. Teď!'])),
    ],
  }
}
/** Zničit Zhášedlo dřív, než ho Rada spustí. Hodiny jsou soupeř. */
function protiRade(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const technici = maTechniky(s), cteno = ma(s, 'archivVerejny') || ma(s, 'archivPozde'), verohodne = cteno && ma(s, 'archivarka')
  const nasi = [...rada(vybrane, [0, 340], 1.1, 200), ...nocniHlidka(s), ...druhove(s, [], 4)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.31 * (ma(s, 'radaKlidna') ? 1.1 : 1))
  const vpad = !ma(s, 'slovoDodrzeno') && !ma(s, 'kraheSpojenec')
  const kol = technici ? 14 : 12
  return {
    maxKol: kol, zamer: 'obrana', stanice: { rezim: 'pevnost', drzi: 'souper' }, hrac: nasi,
    souper: soupere(celkem, [
      { id: 'dohled', jmeno: 'Overseer', trida: 'bitevni', dil: 0.2, kde: [0, 0, -260], velitel: 'moll', vlajkova: true, zkusenost: 2 },
      { id: 'pecet', jmeno: 'Great Seal', trida: 'krizniky', dil: 0.2, kde: [-250, 0, -80], zkusenost: 1 },
      { id: 'domobrana-zeme', jmeno: 'Domobrana Země', trida: 'krizniky', dil: 0.2, kde: [250, 0, -80], moralka: 70 },
      { id: 'eskorta', jmeno: 'Eskorta', trida: 'fregaty', dil: 0.13, kde: [0, -1, -160] },
      { id: 'razitko', jmeno: 'Mandate', trida: 'stihaci', dil: 0.2, kde: [-460, 1, -240] },
      { id: 'lhuta', jmeno: 'Deadline', trida: 'torpedovci', dil: 0.14, kde: [380, 0, -620], prilet: 3 },
    ]),
    cile: [
      hlavni('reaktory', `Zničit oba reaktory Zhášedla do konce ${kol}. kola`, { druh: 'sekce', sekce: ['reaktor-1', 'reaktor-2'] }),
      vedlejsi('dohled', 'Zničit nebo zahnat svaz Overseer', { druh: 'znicit', svazy: ['dohled'] }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      zvrat('cas', { kolo: 1 }, reci(s, technici
        ? ['varga', 'Obsluha Majáku zná Zhášedlo zpaměti. Tvrdí, že ho o dvě kola zdrží. Prý ucpaným záchodem.']
        : ['varga', 'Nevíme, kdy ho spustí. Obsluha, která by to věděla, zůstala na Lávce.'])),
      cteno && zvrat('domobrana', { kolo: verohodne ? 2 : 4 }, reci(s, ['varga', verohodne ? 'Domobrana Země otáčí věže. Paní Mrázová jim to přečetla. Celé, i s přílohami.' : 'Domobrana Země otáčí věže. Hádali se, jestli je ten spis padělek. Dohádali se.']), { typ: 'prebeh', svaz: 'domobrana-zeme', ke: 'hrac' }),
      zvrat('jadro', { cil: 'reaktory' }, reci(s, ['varga', 'Zhášedlo je bez proudu. Teď jádro, ať ho nikdo nenahodí.']),
        { typ: 'cil', cil: hlavni('jadro', `Zničit jádro do konce ${kol}. kola`, { druh: 'sekce', sekce: ['jadro'] }) }),
      vpad && zvrat('vpad', { kolo: 4 }, reci(s, ['ragna', 'Vy se tu mlátíte mezi sebou? To si nenechám ujít.']),
        { typ: 'posily', strana: 'souper', svaz: svaz('exekuce', 'Vendetta', 'krizniky', Math.max(12, Math.round(celkem * 0.12 * LODI_VE_SVAZU.krizniky)), [-300, 0, 690], { velitel: 'ragna', zkusenost: 3 }) }),
      !vpad && zvrat('stoji', { kolo: 4 }, reci(s, ['krahe', 'Prstenec stojí a dívá se. Nikdo z nás dneska nevystřelí. Máte na to moje slovo.'], !zije(s, 'krahe') && ['varga', 'Prstenec stojí a dívá se. Nevím proč, ale děkuju.'])),
      zvrat('brandl', { kolo: 6 }, reci(s, ['brandl', 'Zastavte to, prosím. Já… už nevím, komu to říkám.'])),
    ],
  }
}
/** Stoupnout si mezi ně. Lantern musí doletět, tentokrát s doprovodem. */
function meziNimi(s: StavTazeni, vybrane: SvazTazeni[]): Vysek {
  const slovo = ma(s, 'slovoDodrzeno') || ma(s, 'kraheSpojenec'), cteno = ma(s, 'archivVerejny') || ma(s, 'archivPozde')
  const nasi = [...rada(vybrane, [0, 230], 0.9, 180), ...nocniHlidka(s), ...druhove(s, ['svetla'], 3)]
  const celkem = silaSoupere(s, nasi, 4.2 + sila(nasi.slice(vybrane.length)), 0.84 * (ma(s, 'ragnaOtresena') ? 0.95 : 1))
  const kam = { x: 0, z: -20, hladina: 0 as const, polomer: 120 }
  return {
    maxKol: 10, zamer: 'utok', stanice: { rezim: 'zadna', drzi: null },
    hrac: [...nasi, svaz('lucerna', 'Lantern', 'transporty', 7, [0, 0, 520], { velitel: 'tove', moralka: 100, vylepseni: ['pancir', 'clony'], prilet: 3 })],
    souper: soupere(celkem, [
      { id: 'exekuce', jmeno: 'Vendetta', trida: 'krizniky', dil: 0.17, kde: [-400, 0, -200], velitel: 'ragna', vlajkova: true, zkusenost: 3 },
      { id: 'penale', jmeno: 'Retribution', trida: 'krizniky', dil: 0.14, kde: [-390, 0, 20], zkusenost: 1 },
      { id: 'splatka', jmeno: 'Levy', trida: 'stihaci', dil: 0.1, kde: [-460, 1, -100] },
      { id: 'dohled', jmeno: 'Overseer', trida: 'bitevni', dil: 0.17, kde: [430, 0, -220], velitel: 'moll', zkusenost: 2 },
      { id: 'domobrana-zeme', jmeno: 'Domobrana Země', trida: 'krizniky', dil: 0.15, kde: [390, 0, 20], moralka: 75 },
      { id: 'lhuta', jmeno: 'Deadline', trida: 'torpedovci', dil: 0.13, kde: [600, 1, -420], prilet: 3 },
      { id: 'drazba', jmeno: 'Hammerfall', trida: 'krizniky', dil: 0.14, kde: [-560, -1, -500], prilet: 3 },
    ]),
    pole: [{ poloha: [-190, 60], hladina: 0, polomer: 85 }, { poloha: [190, 60], hladina: 0, polomer: 85 }],
    cile: [
      hlavni('lucerna', 'Dovést Lantern na místo setkání před námi', { druh: 'dovest', svazy: ['lucerna'], kam, lodi: 1 }),
      hlavni('stat', 'Vydržet mezi flotilami do konce 7. kola', { druh: 'prezit', kol: 7 }),
      vedlejsi('ztraty', `Ztratit nejvýš ${nLodi(Math.ceil(pocet(nasi) * 0.4))}`, { druh: 'ztraty', nejvys: Math.ceil(pocet(nasi) * 0.4) }),
    ],
    zvraty: [
      zvrat('uklid', { kolo: 1 }, reci(s, ['tove', 'Letím za vámi, budu tam za chvilku. Udělejte mi tam, prosím, místo.'])),
      zvrat('svetla', { kolo: 2 }, reci(s, ['tove', 'Máma měla rozsvíceno všechno. Já mám rozsvíceno taky. Akorát se víc bojím.'], ['varga', 'Zleva Prstenec, zprava Rada. Lantern doprostřed. Nikdo ji nepustí z očí.'])),
      slovo && zvrat('penale', { kolo: 2 }, reci(s, ['krahe', 'Retribution, stát. Ti lidé před vámi drží slovo. Zkoušel jsem to.'], !zije(s, 'krahe') && ['varga', 'Retribution zastavuje. Někdo jim řekl o tom lazaretu.']), { typ: 'prebeh', svaz: 'penale', ke: 'hrac' }),
      cteno && zvrat('domobrana', { kolo: ma(s, 'archivarka') ? 2 : 3 }, reci(s, ['varga', 'Domobrana Země zastavila motory. Dočetli.']), { typ: 'prebeh', svaz: 'domobrana-zeme', ke: 'hrac' }),
      zvrat('stul', { cil: 'lucerna' }, reci(s, ['tove', 'Jsem na místě. Žiju. Hej, slyšíte? Já žiju!'], ['varga', 'Všem lodím: loď Lantern dosedla. Tentokrát dosedla.']), { typ: 'moralka', strana: 'hrac', o: 15 }, { typ: 'moralka', strana: 'souper', o: -15 }),
      zvrat('ragna', { kolo: 5 }, reci(s, ['ragna', 'Já u stolu sedět neumím. Nikdo mě to neučil!'])),
    ],
  }
}

const zavreno: Replika[] = scena(
  ['brandl', 'Spouštíme. Odpusťte mi to. Nebo ne, na tom už nezáleží.'],
  ['daniel', 'Haló? Něco mi tahá páčku z ruky. To děláte vy?'],
  sHrdinou('sip', ['sip', 'Dane, pusť to a běž od toho!'], ['daniel', 'Jasně, hned. Jen dokud vidím, že tam ještě někdo letí. Tu dvacku si nech, brácho.']),
  bezHrdiny('sip', ['varga', 'Danieli, pusťte to a běžte od toho!'], ['daniel', 'Jasně, hned. Jen dokud vidím, že tam ještě někdo letí. Brácha by taky nešel.']),
  ['vypravec', 'Maják Saturn zhasl ve dvanáct čtyřicet jedna. Ostatní do večera.'],
)
const slunovrat: MisePribehu = {
  id: 'slunovrat', cislo: 12, kapitola: 'zeme', nazev: 'Slunovrat', misto: 'zeme', mist: 6,
  popisek: 'Jedenadvacátého prosince v poledne. Nejkratší den v roce a všichni přiletěli včas.',
  uvod: scena(
    ['krahe', 'Je poledne. Říkal jsem, že přiletím včas.', neni('kraheSpojenec', 'kraheZajat', 'kraheMrtev')],
    ['krahe', 'Moji lidé jsou tam naproti. Ti, co se mnou nešli. Znám je všechny jménem.', je('kraheSpojenec')],
    ['ragna', 'Krahe sedí u vás v kajutě s oknem. Takže dneska budete mluvit se mnou.', je('kraheZajat')],
    ['ragna', 'Krahe svítil až do konce. Já svítit nebudu.', je('kraheMrtev')],
    ['brandl', 'Zhášedlo bude hotové během hodiny. Prosím vás jen, abyste je do té doby zdrželi.'],
    ['varga', 'Vlevo Prstenec, vpravo Rada, uprostřed my. Komu dneska ustoupíme, ten rozhodne za všechny.'],
    ['sip', 'A Daniel pořád svítí. Volal ráno. Došly mu lžičky, jede na vidličky.'],
    ['roth', 'Tentokrát chci vědět, na koho střílím, dřív než vystřelím.'],
    ['varga', 'Ten spis mám pořád u sebe. Kdybyste si to rozmysleli.', je('archivPohrben')],
    ['varga', 'Jaký je rozkaz, {osloveni}?'],
  ),
  pred: {
    id: 'cesta',
    otazka: [],
    volby: [
      { id: 'prstenec', text: 'Zastavit Prstenec. Země je za námi', naznak: 'Zhášedlo zůstane Radě. Co s ním, to se rozhodne potom.',
        nasledek: { priznaky: { cestaPrstenec: true } }, odpoved: scena(['varga', 'Rozumím. Všem svazům: čelem k Prstenci. A doufám, že naposled.'], ['krahe', 'Tak je to tedy. Děkuju, že jste to řekli rovnou.', neni('kraheMrtev', 'kraheZajat')]) },
      { id: 'rada', text: 'Zničit Zhášedlo, než ho Rada spustí', naznak: 'Budeme střílet do vlastních. Času je málo.',
        nasledek: { priznaky: { cestaRada: true } }, odpoved: scena(['moll', 'Komisařka Moll. Tohle je vlastizrada, paragraf dvanáct.'], ['varga', 'Paragraf dvanáct je o parkování, paní komisařko. Dorn mi to ukazoval.'], ['varga', 'Night Watch letí s námi. Kdo s nimi byl v noci nad Evropou, na toho v poledne nevystřelí.']) },
      { id: 'mezi', text: 'Stoupnout si mezi ně a dovést je ke stolu', naznak: 'Krahovi lidé nám věří. Rada ne. Střílet budou obě strany.', kdyz: je('slovoDodrzeno'),
        nasledek: { priznaky: { cestaMezi: true } }, odpoved: scena(['tove', 'Někdo tam musí letět první, neozbrojený a s rozsvícenými světly. Tak já.'], ['varga', 'Dáme vám doprovod. To minule nikoho nenapadlo.']) },
      { id: 'mezi', text: 'Stoupnout si mezi ně a dovést je ke stolu', naznak: 'Nevěří nám ani jedni. Střílet budou obě strany.', kdyz: neni('slovoDodrzeno'),
        nasledek: { priznaky: { cestaMezi: true } }, odpoved: scena(['tove', 'Někdo tam musí letět první, neozbrojený a s rozsvícenými světly. Tak já.'], ['varga', 'Dáme vám doprovod. To minule nikoho nenapadlo.']) },
    ],
  },
  // úkol záleží na volbě, porada ho bere z cílů bitvy
  ukol: [],
  rada: 'Dneska už není co šetřit. Kousky velitelů použijte hned, jak se hodí.',
  zadani(s, vybrane) {
    const v = ma(s, 'cestaRada') ? protiRade(s, vybrane) : ma(s, 'cestaMezi') ? meziNimi(s, vybrane) : protiPrstenci(s, vybrane)
    return bitva(s, { id: 'slunovrat', nazev: 'Slunovrat', misto: 'zeme', ...v })
  },
  poVyhre: scena(
    kdyzVse(je('cestaPrstenec'), scena(
      ['varga', 'Jejich vlajkový svaz se rozpadl. Ostatní vypínají motory. Jeden po druhém, v řadě.'],
      ['krahe', 'Konec. Nestřílejte, prosím. Spouštíme čluny.', neni('kraheMrtev', 'kraheZajat')],
      ['ragna', 'Tak už to zhasněte. Já jsem zvyklá.', je('kraheMrtev')],
      ['ragna', 'Tak už to zhasněte. Já jsem zvyklá.', je('kraheZajat')],
      ['brandl', 'Vyhráli jsme. Zhášedlo stojí připravené. Bez vašeho souhlasu ho nespustím.'],
      ['roth', 'Poprvé se někdo ptá předem.'])),
    kdyzVse(je('cestaRada'), scena(
      ['varga', 'Zhášedlo je na dvě půlky. Průchody svítí dál.'],
      ['moll', 'Sepíšu o tom protokol.'],
      ['brandl', 'Nechte to být, Edito. Je konec. Já… Děkuji. Netušil jsem, že to řeknu.'],
      ['daniel', 'Tady Maják Saturn. Něco tu bliklo a pak to přestalo. Dobré ráno. Je tam ještě někdo?'],
      ['sip', 'Jsme. Skoro všichni.'], bezHrdiny('sip', ['varga', 'Jsme, Danieli. Ne všichni.']))),
    kdyzVse(je('cestaMezi'), scena(
      ['varga', 'Je ticho. Dvě flotily, jedna loď uprostřed a svítí i na záchodech.'],
      ['ragna', 'Já jsem jí neublížila. Zapište to. Mohla jsem a neublížila.'],
      ['brandl', 'Přiletím sám. Bez Zhášedla a bez komisařky.'],
      ['krahe', 'Já přiletím taky. Kvůli tomu hrnku.', neni('kraheMrtev', 'kraheZajat')],
      ['varga', 'Krahe už je na cestě. Odemkla jsem mu sama.', kdyz(['kraheZajat'], ['kraheMrtev'])],
      ['tove', 'Pospěšte si. Je tu zima a mám jen jednu čokoládu.'])),
  ),
  poProhre: zavreno,
  prohraPokracuje: true,
  po: {
    id: 'konec', kdyz: je('vyhra_slunovrat'),
    otazka: scena(
      ['varga', 'Prstenec nemá čím střílet a Zhášedlo čeká na jedno zmáčknutí. Ještě jeden rozkaz, {osloveni}.', je('cestaPrstenec')],
      ['varga', 'Zimní usnesení pořád platí. Nikdo ho za třicet osm let nezrušil. Jak to uděláme?', neni('cestaPrstenec')],
    ),
    volby: [
      { id: 'rozebrat', text: 'Rozebrat Zhášedlo a nechat je odletět domů', naznak: 'Vyhráli jsme. Oni odletí s prázdnou.', kdyz: je('cestaPrstenec'),
        nasledek: { priznaky: { rozebrano: true } }, odpoved: scena(['varga', 'Rozumím. Strojníci už u toho stojí s klíči. Prý se z toho dají udělat kamna.']) },
      { id: 'zhasnout', text: 'Spustit Zhášedlo. Ať už nikdo nepřiletí', naznak: 'Nikdy. Ani oni k nám, ani my k nim.', kdyz: je('cestaPrstenec'),
        nasledek: { priznaky: { zhasnuto: true } }, odpoved: scena(['varga', 'Ptám se na ten rozkaz. A ptám se podruhé. A potřetí.'], ['varga', 'Rozumím.'], ['daniel', 'Haló? Něco mi tahá páčku z ruky. To děláte vy?']) },
      { id: 'stul', text: 'Posadit Radu a Prstenec k jednomu stolu', naznak: 'Dluh se spočítá a začne splácet.', kdyz: neni('cestaPrstenec'),
        nasledek: { priznaky: { stul: true } }, odpoved: scena(['varga', 'Stůl je jen jeden, z kantýny na Lávce. Kýve se.']) },
      { id: 'saturn', text: 'Naložit, co Země má, a vést lodě k Saturnu', naznak: 'Bez rozkazu a bez podpisu. Hned.', kdyz: neni('cestaPrstenec'),
        nasledek: { priznaky: { navrat: true } }, odpoved: scena(['varga', 'Kolik lodí?'], ['varga', 'Všechny. Samozřejmě. Jdu shánět kotle.']) },
    ],
  },
  odmena: { ocel: 0 },
}

export const ZEME: MisePribehu[] = [smena, evropa, slunovrat]
