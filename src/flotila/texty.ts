/**
 * Texty živé flotily (docs/FLOTILA.md): jména lodí, kapitáni, rysy, jizvy, poslední věty, dědictví jména, síň padlých a události kolem jedné lodi.
 *
 * Náhrady v textech: {lod} jméno lodi v 1. pádě, {kapitan} celé jméno v 1. pádě, {a|b} tvar pro kapitána | kapitánku.
 * O lodi se v minulém čase mluví jen se slovem „loď“ („loď Heron doletěla“). Jména lodí jsou anglická (docs/JMENA.md) a neskloňují se, rod ani pád se tak nepletou.
 */
import { smichej } from '../jadro/nahoda'
import type { Smer, Trida } from '../jadro/typy'
import type { UdalostCesty, VolbaUdalosti } from '../system/udalosti'
import type { KdyzPriznak, Postava, Replika } from '../tazeni/typy'
import type { Lod } from './typy'

/* ---- Jména lodí ---- */
export const JMENA_NASE: Record<Trida, string[]> = {
  stihaci: [
    'Wren', 'Swift', 'Merlin', 'Shrike', 'Plover', 'Lapwing', 'Starling', 'Jackdaw', 'Magpie', 'Sparrowhawk', 'Goshawk', 'Martlet', 'Nightjar', 'Kingfisher', 'Dragonfly', 'Hornet', 'Gadfly',
    'Mayfly', 'Skylark', 'Tern', 'Curlew', 'Whippet', 'Dart', 'Sprint', 'Nimble', 'Zephyr', 'Squall', 'Tailwind', 'Crosswind', 'Slipstream', 'Quickstep', 'Flint', 'Spark', 'Hobby',
  ],
  fregaty: [
    'Watchful', 'Vigilant', 'Heron', 'Otter', 'Badger', 'Outrider', 'Lookout', 'Courier', 'Ranger', 'Warden', 'Steward', 'Herald', 'Lamplighter', 'Nightingale', 'Bramble', 'Hawthorn', 'Thistle',
    'Juniper', 'Foxglove', 'Larkspur', 'Northwind', 'Halfway', 'Long Reach', 'Keen', 'Alert', 'Candid', 'Patience', 'Prudence', 'Constance', 'Good Neighbour', 'Open Door', 'Early Warning', 'Whisper', 'Far Signal',
  ],
  torpedovci: [
    'Broadhead', 'Crossbow', 'Longbow', 'Javelin', 'Caltrop', 'Poleaxe', 'Stiletto', 'Rapier', 'Flintlock', 'Ballista', 'Barracuda', 'Moray', 'Stingray', 'Adder', 'Mamba', 'Nettle', 'Nightshade',
    'Hemlock', 'Wolfsbane', 'Last Word', 'Final Offer', 'Plain Speaking', 'Quiet Water', 'Undertow', 'Riptide', 'Deadfall', 'Thunderhead', 'Hard Truth', 'Short Fuse', 'Parting Shot', 'Black Frost', 'Cold Iron',
  ],
  krizniky: [
    'Resolute', 'Perseverance', 'Fortitude', 'Constancy', 'Tenacity', 'Integrity', 'Concord', 'Accord', 'Candour', 'Diligence', 'Assurance', 'Northern Cross', 'Cardinal', 'Equinox', 'Solstice', 'Argent', 'Ironside',
    'Redoubt', 'Rampart', 'Hallmark', 'Keystone', 'Cornerstone', 'Landfall', 'Safe Harbour', 'Homeward', 'Long Way Home', 'Far Shore', 'True North', 'High Water', 'Winter Sun', 'Morning Watch', 'Second Wind', 'Promise Kept', 'Open Sea',
  ],
  bitevni: [
    'Colossus', 'Monolith', 'Stronghold', 'Granite', 'Basalt', 'Goliath', 'Atlas', 'Immovable', 'Unyielding', 'Unbroken', 'Monarch', 'Majestic', 'Magnificent', 'Thunderer', 'Conqueror', 'Old Guard', 'High Ground',
    'Last Rampart', 'Iron Winter', 'Bedrock', 'Mountain Ash', 'Grand Old Lady', 'Bulwark', 'Oakheart', 'Big Quiet', 'Standing Stone',
  ],
  transporty: [
    'Good Hope', 'Lifeline', 'Hearth', 'Packhorse', 'Carter', 'Bread Basket', 'Warm Blankets', 'Long Haul', 'Full House', 'Open Arms', 'Common Ground', 'Next of Kin', 'Provider', 'Samaritan', 'Shepherd', 'Milk Run', 'Ferryman',
    'Safe Passage',
  ],
}
/** Prstenec: dluhy a zima. Rada: úřad. */
export const JMENA_CIZI: Record<'prstenec' | 'rada', string[]> = {
  prstenec: [
    'Hard Winter', 'Black Ice', 'Long Night', 'Whiteout', 'Hoarfrost', 'Rime', 'Permafrost', 'Cold Hearth', 'Last Candle', 'Thin Blanket', 'Half Ration', 'Snowblind', 'Frostbite', 'Northern Lights', 'Late Thaw', 'Thirty-Eight Winters', 'Unpaid',
    'Overdue', 'Past Due', 'In Arrears', 'Paid in Full', 'Compound Interest', 'Final Notice', 'Blood Price', 'Balance Due', 'Collateral', 'Bad Faith', 'Broken Promise', 'Ledger', 'Usury', 'Restitution', 'Redress', 'Remembrance', 'Nobody Came',
    'Sleet', 'Avalanche', 'Icebound', 'Bitter Cold', 'Pale Morning', 'Ash and Snow', 'Lean Year', 'Hunger', 'Grey Dawn', 'Glacier', 'Iceblink', 'Cold Front', 'Snowdrift', 'Winterkill', 'Deep Frost', 'Silent Snow', 'Empty Table',
    'Second Winter', 'Unforgiven',
  ],
  rada: [
    'Authority', 'Jurisdiction', 'Precedent', 'Due Diligence', 'Quorum', 'Edict', 'Decree', 'Charter', 'Compact', 'Order of Council', 'By Appointment', 'Good Standing', 'Compliance', 'Continuity', 'Stability', 'Consensus', 'Prerogative',
    'Proclamation', 'Public Trust', 'Common Good', 'Civic Duty', 'Lawful Order', 'Necessary Measures', 'Proper Channels', 'Official Secret', 'Rule of Law', 'Term of Office', 'Writ', 'Oversight', 'Ratified', 'Countersigned', 'Standing Orders', 'Special Session',
  ],
}

/* ---- Kapitáni ---- */
export interface Kapitan { jmeno: string; zena: boolean; povaha: string }
const M = (jmeno: string, povaha: string): Kapitan => ({ jmeno, zena: false, povaha })
const Z = (jmeno: string, povaha: string): Kapitan => ({ jmeno, zena: true, povaha })
export const KAPITANI: Kapitan[] = [
  Z('Alžběta Koudelná', 'Před bitvou si obuje čisté ponožky. Po bitvě taky.'), M('Bořek Tesárek', 'Mapy skládá špatně a pokaždé jinak.'),
  Z('Cecílie Vlachová', 'Hraje šachy sama se sebou a podvádí.'), M('Dominik Hrabě', 'Mluví potichu. Posádka se kvůli tomu naučila poslouchat.'),
  Z('Emílie Sekaninová', 'Zná jménem každý ventil. Polovinu lidí taky.'), M('Ferdinand Loukota', 'Nosí deštník. Na lodi. Zatím nepršelo.'),
  Z('Gita Marešová', 'Přistává vždycky napoprvé a vždycky trochu křivě.'), M('Hugo Zelenka', 'Kaktus na můstku má vyšší hodnost než kuchař.'),
  Z('Ida Pospíchalová', 'Nikdy nespěchá. Za jméno se omlouvá předem.'), M('Jeroným Kadlec', 'Čte si návody. I k věcem, které fungují.'),
  Z('Klára Bystrá', 'Rozkaz si nechá zopakovat, když se jí nelíbí.'), M('Lubor Matějka', 'Dvakrát rozvedený, obakrát s touž ženou.'),
  Z('Magda Štěrbová', 'Píská si. Podle melodie posádka pozná, jak zle je.'), M('Norbert Ptáček', 'Bojí se výšek. Ve vesmíru mu to nevadí.'),
  Z('Olga Rybářová', 'Peče chleba o půlnoci. Střídání stráží se tím velmi zpřesnilo.'), M('Pankrác Holub', 'Za kariéru ztratil tři čepice a jednu stíhačku.'),
  Z('Radmila Čermáková', 'Hádá se s navigací a mívá pravdu.'), M('Servác Bouda', 'Mrzne od května do května. Létá v rukavicích.'),
  Z('Táňa Vojířová', 'Pozná typ lodi podle toho, jak se třese podlaha.'), M('Urban Skalický', 'Stříhá vlasy celé posádce. Jedním způsobem.'),
  Z('Vilma Hrušková', 'V penzi už byla. Nelíbilo se jí tam.'), M('Zikmund Pokorný', 'Skromný člověk. Řekne vám to několikrát denně.'),
  Z('Žofie Kratochvílová', 'Směje se nahlas a v nevhodnou chvíli.'), M('Albín Sedlář', 'Chce mít kozu. Žádost podal už sedmkrát.'),
  Z('Barbora Nečesaná', 'Kázeň vyžaduje, hřeben nevlastní.'), M('Cyril Vaněček', 'Zapisuje si sny. Navigace je radši nečte.'),
  Z('Drahomíra Suchá', 'Vtip poznáte podle toho, že se nesměje.'), M('Evžen Tichý', 'Volá na posádku přes tři paluby bez vysílačky.'),
  Z('Františka Jírová', 'Schovává čokoládu a zapomíná kam. Posádka nezapomíná.'), M('Gustav Provazník', 'Každý uzel uváže. Rozvázat ho musí někdo jiný.'),
  Z('Helena Mourková', 'Adoptovala jednoho kocoura a po něm celou strojovnu.'), M('Ignác Dolejší', 'Neřekne ne. Řekne „uvidíme“ a pak ne.'),
  Z('Jindřiška Lánská', 'Doma má šest dětí. Tady si prý odpočine.'), M('Kryštof Merta', 'Nejmladší kapitán flotily. Knír to měl zakrýt.'),
  Z('Leopolda Brožová', 'Bitvu popisuje jako počasí. Většinou zataženo.'), M('Metoděj Kučera', 'Modlí se před odletem i před obědem. Před obědem déle.'),
  Z('Nora Vašková', 'U kormidla neřekne slovo. Jinde ji nezastavíte.'), M('Oskar Hejduk', 'Počítá záchranné čluny pokaždé, když jde kolem.'),
  Z('Pavlína Drozdová', 'Nahlas čte cizí poštu, když je veselá. Smutnou jen doručí.'), M('Radovan Šefl', 'Vaří líp než kuchař. Oba to vědí a nemluví o tom.'),
  Z('Sabina Kolářová', 'Nesnáší zelenou. Přelakovala i hasicí přístroj.'), M('Tibor Hanák', 'Slíbil ženě, že nebude nic riskovat. Neřekl jí, co dělá.'),
  Z('Uršula Benešovská', 'Tvrdí, že loď má duši a ta duše má rýmu.'), M('Václav Obruča', 'Bubnuje prsty. Dělostřelci podle něj nabíjejí.'),
  Z('Xenie Bártlová', 'Sbírá cizí přízvuky a zkouší je na dispečerech.'), M('Zbyněk Koura', 'Kouřit přestal před devíti lety. Každý den to připomene.'),
  Z('Anežka Šafářová', 'Ze všech lidí na palubě nejvíc věří kladivu.'), M('Benjamin Hlas', 'Zpíval v opeře. Poplach u něj zní draze.'),
  Z('Diana Ryšavá', 'Vyhrává v kartách a vrací to. Pak vyhraje znovu.'), M('Eduard Lomnický', 'Oblékne se do uniformy i na noční hlídku. Pod ní má pyžamo.'),
  Z('Filoména Hájková', 'Nikdo neví, kolik jí je. Spis má slepené stránky.'), M('Hynek Tomášek', 'Umí se omluvit cizímu velení tak, že mu poděkují.'),
  Z('Irma Kosinová', 'Když se nudí, přerovnává sklad. Sklad se bojí ticha.'), M('Josef Dudek', 'O velení nestál. Zůstal na něj, když se rozdávalo.'),
  Z('Karla Podzimková', 'Jezdila s cirkusem. Tady prý chybí jen sloni.'), M('Lumír Bříza', 'Popisuje všechno barvami. „Tohle je dneska takové hnědé.“'),
  Z('Matylda Vrzalová', 'Pantofle nosí v ruce, aby nebyla slyšet. Slyšet je i tak.'), M('Nikodém Šebesta', 'Všechno ví. Neřekne to, dokud se nezeptáte dvakrát.'),
  Z('Otýlie Fuksová', 'Z kadetky kapitánkou za jedno odpoledne. Bylo to špatné odpoledne.'), M('Přemysl Oráč', 'Na jméno si zvykl. Na vtipy o něm ne.'),
  Z('Rozálie Tesaříková', 'Zdraví každou loď zvlášť. Proto létá v konvoji poslední.'), M('Silvestr Novotný', 'Narozeniny má na Nový rok a nikdy je neoslavil střízlivý.'),
  Z('Terezie Mládková', 'Učí posádku plavat. Suchem. Na chodbě.'), M('Vavřinec Stránský', 'Pohřbil dvě lodě a z obou si vzal vypínač.'),
  Z('Viola Krejčová', 'Zašívá si uniformu za letu. Podle stehů se dá číst deník.'), M('Vít Hromádka', 'Papíry má na jedné. Jmenuje se podle ní.'),
  Z('Zora Pelikánová', 'Věří, že za každou poruchou je konkrétní člověk.'), M('Arnošt Kvíčala', 'Učil zeměpis. Teď mu stanice mizí z mapy a bere to osobně.'),
  Z('Běla Ouředníková', 'Do hlášení píše i to, co se nestalo. „Pro úplnost.“'), M('Dalibor Struna', 'Housle má na můstku. Hrát neumí a nezkouší to.'),
  Z('Elvíra Janoušková', 'Nemá ráda hrdiny. Dělají jí nepořádek ve výkazech.'), M('Gabriel Roubíček', 'Kreslí na okraje map příšery. Dvě se potvrdily.'),
  Z('Hedvika Slámová', 'Budí ji ticho, ne poplach.'), M('Isidor Vomáčka', 'Hlady je nepříjemný. Posádka má na to svačinovou hlídku.'),
  Z('Justýna Hořínková', 'Klíče nosí na krku. Od domu, který už nestojí.'), M('Konrád Petřík', 'Měří dva metry a na každé lodi zná jedno nízké místo.'),
  Z('Ludmila Zahrádková', 'Rajčata jí na lodi nerostou. Přivezla si aspoň hlínu.'), M('Marian Kadeřábek', 'Holohlavý. Na jméno se ho ptají jen nováčci.'),
  Z('Naděžda Olivová', 'Matematička. Přežití flotily jí vychází, jen to nechce ukázat.'), M('Otmar Závodný', 'Chodí pomalu. Létá jinak.'),
  Z('Petronela Hrdá', 'Pomoc odmítne dvakrát. Napotřetí už drží dveře.'), M('Rostislav Kudrna', 'Dlouho slouží, málo mluví, moc solí.'),
]
const PODLE_JMENA = new Map(KAPITANI.map((k) => [k.jmeno, k]))
/** Neznámé jméno (staré uložení) se skloňuje podle koncovky. */
const jeZena = (jmeno: string) => PODLE_JMENA.get(jmeno)?.zena ?? /[áa]$/.test(jmeno)
/** Karta mluvčího `kapitan` v událostech kolem lodi. */
export const postavaKapitana = (lod: Pick<Lod, 'jmeno' | 'kapitan'>): Postava => ({
  id: 'kapitan', jmeno: lod.kapitan, funkce: `${jeZena(lod.kapitan) ? 'Kapitánka' : 'Kapitán'}, loď ${lod.jmeno}`, strana: 'nasi', portret: null, povaha: PODLE_JMENA.get(lod.kapitan)?.povaha ?? 'O sobě nemluví.',
})
/** Doplní {lod}, {kapitan} a tvary {on|ona}. */
export const dosadText = (t: string, lod: Pick<Lod, 'jmeno' | 'kapitan'>): string =>
  t.replace(/\{lod\}/g, lod.jmeno).replace(/\{kapitan\}/g, lod.kapitan).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, on: string, ona: string) => (jeZena(lod.kapitan) ? ona : on))

/* ---- Rysy a jizvy ---- */
/** Bez čísel: větu s účinkem drží pravidla. */
export const TEXTY_RYSU: Record<string, { jmeno: string; zaCo: string; stin?: string }> = {
  sama: { jmeno: 'Vydržela sama', zaCo: 'Z celého svazu zbyla jediná a řadu držela dál.' },
  lovkyne: { jmeno: 'Lovkyně', zaCo: 'Zničila osm lodí. Počítá je posádka i ti druzí.', stin: 'Posádka špatně spí a ticho snáší ještě hůř.' },
  stitkonvoje: { jmeno: 'Štít konvoje', zaCo: 'Transporty prošly bez ztráty. Zaplatil za to její svaz.' },
  pohrbena: { jmeno: 'Dvakrát pohřbená', zaCo: 'Dvakrát doletěla v kusech, které držely spolu jen ze zvyku.', stin: 'Něco v ní od té doby drhne. Neví se co.' },
  proklouzla: { jmeno: 'Proklouzla', zaCo: 'Tři průlety a na laku nic.' },
  srazilavlajku: { jmeno: 'Srazila vlajku', zaCo: 'Její svaz sundal cizí vlajkovou loď.', stin: 'Teď ji znají jménem a míří na ni první.' },
  destnik: { jmeno: 'Deštník', zaCo: 'Její svaz sestřelil čtyřicet torpéd. Pod ní se dá stát.' },
  sesivana: { jmeno: 'Sešívaná', zaCo: 'Čtyři jizvy a na každé silnější plech, než byl ten původní.', stin: 'S tolika záplatami se špatně otáčí.' },
  nedotknutelna: { jmeno: 'Nedotknutelná', zaCo: 'Čtyři bitvy bez škrábnutí.', stin: 'Posádka zapomněla, jaké to je. Až to přijde, lekne se.' },
  sestry: { jmeno: 'Po sestrách', zaCo: 'Přežila dvě sesterské lodě. Jejich zvonky má na můstku.' },
}
/** Kde na trupu jizva je, 1. pád. */
export const KDE_JIZVA: Record<Smer, string[]> = {
  celo: ['příď, vedle jména', 'levá líc', 'okno na můstku', 'přední sklad, hned za dveřmi'],
  bok: ['bok u kuchyně', 'třetí paluba, dvoje dveře', 'pravý bok, pod číslem', 'chodba k ubikacím'],
  zad: ['záď, vedle motoru', 'zadní světlo', 'strojovna, horní lávka', 'záď, tam, kde býval poklop'],
  shora: ['hřbet, u antény', 'strop jídelny', 'horní věž', 'kryt ventilace'],
  zdola: ['břicho, u nádrže', 'podlaha skladu', 'spodní věž', 'kýl, celá délka'],
}

/* ---- Poslední věty ---- */
export type Okolnost = 'zezadu' | 'sama' | 'konvoj' | 'vlajkova' | 'veteran' | 'prvni' | 'nezvestna'
/** Poslední hlášení do vysílačky. Mluví posádka v množném čísle, takže na rodu nezáleží. */
export const POSLEDNI_VETY: Record<Okolnost | 'obecna', string[]> = {
  zezadu: [
    'Zadní světlo jsme spravili včera.', 'Přišlo to zezadu. Slušný člověk zaklepe.', 'Kdo měl koukat dozadu? Aha. My.', 'Otočit jsme se chtěli. Bylo to v plánu na teď.',
    'Vzadu nám táhne. Moc.', 'Do hlášení napište, že jsme letěli správným směrem.', 'Vzadu nic není, hlásili jsme. Oprava: bylo.',
  ],
  sama: [
    'Svaz hlásí plný počet. Jednu.', 'Držíme řadu. Je krátká.', 'Aspoň se nemáme s kým hádat o kurz.', 'Volali jsme ostatní podle abecedy. Jsme na konci.',
    'Velení svazu přebíráme my. Hlasování bylo rychlé.', 'V řadě je dost místa. Kdyby někdo chtěl.', 'Světla po ostatních jsme zhasli. Naše už zhasnou samy.',
  ],
  konvoj: [
    'Prošli? Tak dobře.', 'Kolik jich je venku? Počítejte nahlas, ať to slyšíme.', 'Stoupli jsme si do dveří. Vešlo se jich za nás dost.', 'Vyřiďte té paní z transportu, že deku vracet nemusí.',
    'Konvoj ať nezpomaluje. Máváme i tak.', 'Namalovaly nás děti. Na tom obrázku jsme větší.', 'Transporty mají přednost. Stojí to v předpisu, bod jedna.',
  ],
  vlajkova: [
    'Předáváme velení. Rozkazy jsou v druhé zásuvce, klíč ve třetí.', 'Štáb je ve člunech. Kávovar ne.', 'Mapu posíláme. Naše poloha na ní už neplatí.', 'Tady vlajková loď. Najděte si novou.',
    'Všem lodím: dál to znáte.', 'Vlajku jsme sundali. Propálená byla už předtím.',
  ],
  veteran: [
    'Tenhle zvuk neznáme. To už se nám dlouho nestalo.', 'Na trupu už stejně nebylo kam psát.', 'Do opravy jsme měli jít v úterý. Kolikátého je?', 'Nováčkům vyřiďte, že ta horní páka se tahá k sobě.',
    'Tolik bitev a to těsnění nám nikdo nesehnal.', 'Vždycky jsme mysleli, že nás doma sešrotují.', 'Loď {lod} zdraví. Přezdívky už znáte.',
  ],
  prvni: [
    'V příručce je to na další straně.', 'Z přístrojů jsme ještě nesundali fólii.', 'Jmenujeme se {lod}. Nevíme, jestli si to už někdo zapsal.', 'Na výcviku bylo víc času.',
    'Voní to tu novotou. A trochu kouřem.', 'Komu se hlásí, že nejdou otevřít dveře?', 'Posádka se zná tři dny. Dobrá parta.',
  ],
  obecna: [
    'Čluny jsou venku. Přepočítejte je, prosím, dvakrát.', 'Kocour je ve třetím člunu. Nemá rád, když se na něj mluví.', 'Zapište, že kafe bylo ještě teplé.', 'Zrovna jsme vymalovali jídelnu.',
    'Na tohle bude lepicí páska málo.', 'Končíme vysílání. Vlna je volná.', 'Tu opravu na čtvrtek zrušte.', 'Kdo půjde kolem, ať nám zhasne na chodbě.',
    'Dluh v kantýně platí {kapitan}. Říkáme to dost nahlas?', 'Kormidlo táhne doleva. Napište to té další.', 'Topení jde. Všechno ostatní ne.', 'Hlásíme závadu. Větší.',
  ],
  nezvestna: [
    'Loď {lod} se neozvala. Vlnu jí necháváme otevřenou.', 'Loď {lod} chybí. Trosky žádné, člun žádný.', 'Naposled hlásili, že se jen podívají za kámen.', 'Jméno {lod} jsme volali do půlnoci. Pak ještě jednou.',
    'V seznamu má {lod} otazník. Tužkou.', '{kapitan} neodpovídá. Jindy tou dobou nadává na oběd.', 'Místo v řadě jim držíme. Zatím to nikdo nezrušil.', 'Poslední zpráva byla „hned jsme zpátky“.',
  ],
}
const zeSeznamu = (z: string[], seed: number): string => z[smichej(seed, z.length * 131 + 7) % z.length]
/** Poslední věta padlé lodi. Okolnosti seřaďte od nejdůležitější; `uz` = věty, které v téhle výpravě už zazněly (po dosazení). */
export function posledniVeta(okolnosti: Okolnost[], lod: Pick<Lod, 'jmeno' | 'kapitan'>, seed: number, uz: string[] = []): string {
  const hotove = (k: Okolnost | 'obecna') => POSLEDNI_VETY[k].map((t) => dosadText(t, lod))
  // nezvěstná loď nikdy nevysílá něco, co by znělo jako jistý konec
  const druhy: (Okolnost | 'obecna')[] = okolnosti.includes('nezvestna') ? ['nezvestna'] : [...okolnosti, 'obecna']
  for (const k of druhy) { const z = hotove(k).filter((t) => !uz.includes(t)); if (z.length) return zeSeznamu(z, seed) }
  return zeSeznamu(hotove(druhy[0]), seed)
}

/* ---- Když se jméno dědí ---- */
/** {stary} = kapitán padlé lodi, v 1. pádě. */
export const VETY_DEDICTVI = [
  'Jméno {lod} dostala nová loď. Štítek je původní, šrouby ne.', 'Na příď napsali {lod}. Písmo je jiné. Všiml si toho každý, kdo pamatuje to staré.', 'Nová loď se jmenuje {lod}. V deníku nechali první stranu volnou.',
  '{kapitan} přebírá loď {lod}. O té první se v kajutě nemluví, má tam ale fotku.', 'Loď {lod} už jednou byla. Tahle má lepší topení a horší pověst.', 'Jméno {lod} je zpátky v řadě. Strojovny kvůli tomu hodinu nic nehlásily.',
  'Zvonek z první lodi {lod} se nenašel. Nový zní o půl tónu výš.', 'V jídelně na lodi {lod} visí obrázek. Je na něm {stary} a cizí pes.', 'Dvě lodě, jedno jméno. {lod} je v sešitě Lin Vargy na jednom řádku.',
  'Losovalo se o jméno. Všechny lístky byly stejné: {lod}.', 'Loď {lod} letí poprvé. Pozdravit ji přiletělo víc lodí, než bylo v rozkazu.', 'Kdo na lodi {lod} zatápí, přiloží dvakrát. Dělalo se to tak na té první.',
]
export function dedictvi(lod: Pick<Lod, 'jmeno' | 'kapitan'>, stara: Pick<Lod, 'kapitan'>, seed: number): string {
  const z = VETY_DEDICTVI.filter((t) => !(t.includes('{kapitan}') && lod.kapitan === stara.kapitan))
  return dosadText(zeSeznamu(z, seed).replace('{stary}', stara.kapitan), lod)
}

/* ---- Síň padlých ---- */
export const TRIDA_LODI: Record<Trida, string> = { stihaci: 'stíhací loď', fregaty: 'fregata', torpedovci: 'torpédová loď', krizniky: 'křižník', bitevni: 'bitevní loď', transporty: 'transport' }
const sklon = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n > 1 && n < 5 ? b : c)
/** Co se o lodi v síni ještě řekne. První, co platí; poslední platí vždycky. */
const DOVETKY: [plati: (l: Lod) => boolean, text: string][] = [
  [(l) => l.vlajkova, 'Velelo se z ní. Rozkazy z posledního dne nikdo neopravil.'],
  [(l) => !!l.po && l.bitev > 0, 'Jméno nesla po jiné lodi a nikdo si nestěžoval.'],
  [(l) => l.bitev <= 1, 'Lak na ní byl ještě cítit.'],
  [(l) => l.rysy.some((r) => r.startsWith('stitkonvoje')), 'Na transportech po ní pojmenovali dvě děti a jeden kávovar.'],
  [(l) => l.rysy.some((r) => r.startsWith('pohrbena')), 'Pohřbená potřetí. Tentokrát to sedí.'],
  [(l) => l.rysy.some((r) => r.startsWith('nedotknutelna')), 'Do té doby na ní nebyl jediný škrábanec.'],
  [(l) => l.jizvy.length >= 3, 'Původního plechu na ní zbývala asi polovina.'],
  [(l) => l.znicila >= 5, 'Na boku měla čárky. Poslední byla nedokreslená.'],
  [(l) => l.znicila === 0, 'Nikoho nezničila. Také to je v hlášení zapsané, jen drobně.'],
  [() => true, 'V kantýně po ní zůstal nezaplacený účet. Rozebrali si ho ostatní.'],
]
/** Zápis do síně: kdo, co má za sebou, kde skončila a jedna věta navíc. Její poslední větu ukazuje UI zvlášť. */
export function zapisSine(lod: Lod): string {
  const k = lod.konec, zena = jeZena(lod.kapitan)
  const sluzba = `${lod.bitev} ${sklon(lod.bitev, 'bitva', 'bitvy', 'bitev')}, ${lod.znicila ? `${lod.znicila} ${sklon(lod.znicila, 'zničená loď', 'zničené lodě', 'zničených lodí')}` : 'žádná zničená loď'}`
  const konec = k ? ` Místo: ${k.kde}, ${k.kolo}. kolo${k.kdo ? `. Proti ní: ${k.kdo}` : ''}.` : ''
  return `${lod.jmeno}, ${TRIDA_LODI[lod.trida]}, ${zena ? 'kapitánka' : 'kapitán'} ${lod.kapitan}. ${sluzba}.${konec} ${DOVETKY.find(([p]) => p(lod))![1]}`
}

/* ---- Trvalý postup ---- */
export const ODMENY_TEXTY: Record<string, { jmeno: string; zaCo: string; popis: string }> = {
  lehka: { jmeno: 'Lehká flotila', zaCo: 'Návrat s nejvýš dvěma střety.', popis: 'Žádné bitevní lodě, víc stíhačů a fregat. Kdo tě nedožene, ten tě netrefí.' },
  tezka: { jmeno: 'Těžká flotila', zaCo: 'Tři poražená uskupení v jedné výpravě.', popis: 'Bitevní lodě místo lehkých. Letí pomalu. Kdo jim jednou neuhnul, podruhé uhne.' },
  minova: { jmeno: 'Minová flotila', zaCo: 'Návrat na střední obtížnost.', popis: 'Víc torpédovců a fregat. Co po sobě necháš ležet, to za tebe bojuje dál.' },
  tove: { jmeno: 'Tove Sahl', zaCo: 'Čtyři průlety v jedné výpravě.', popis: 'Velí stíhačům. Mapy má v hlavě a světla rozsvícená.' },
  dorn: { jmeno: 'Aleš Dorn', zaCo: 'Návrat, při kterém nepadla žádná pojmenovaná loď.', popis: 'Velí fregatám. Bitvu bere jako parkování a zatím nikoho neodřel.' },
  veteran: { jmeno: 'Veterán', zaCo: 'První návrat domů.', popis: 'Jedna loď z minulé výpravy letí znovu, i s jizvami. Přihlásila se sama.' },
  hlasy: { jmeno: 'Hlasy na vlně', zaCo: 'Tři odehrané výpravy.', popis: 'Nové události. Na Lokálce vysílá víc lidí, než se zdálo.' },
  dluhy: { jmeno: 'Staré dluhy', zaCo: 'Návrat na těžkou obtížnost.', popis: 'Nové události. Někdo našel seznam a ty na něm jsi.' },
}

/* ---- Události kolem jedné lodi ---- */
/** Na kterou loď událost sedí. Všechno uvedené musí platit; z `rysy` stačí jeden, zděděný napůl (`:pul`) se počítá. */
export interface VyberLodi { rysy?: string[]; jizevAspon?: number; jizvaSmer?: Smer; bitevAspon?: number; bitevNejvys?: number; znicilaAspon?: number; zdedila?: true }
export interface NasledekLodi { rys?: string; ztratiRys?: string; /** poslední jizva se zavaří */ zhojit?: true; /** flotilu opustí právě tahle loď */ odejde?: true }
export interface VolbaLodi extends VolbaUdalosti { naLodi?: NasledekLodi }
export interface UdalostLodi extends UdalostCesty { koho: VyberLodi; volby: VolbaLodi[] }

type Radek = [kdo: string, text: string, kdyz?: KdyzPriznak]
const scena = (...r: Radek[]): Replika[] => r.map(([kdo, text, k]) => ({ kdo, text, ...(k && { kdyz: k }) }))
const LETOVE: UdalostCesty['kde'] = ['cesta', 'stanice', 'mesic', 'vrak', 'pas']

export const UDALOSTI_LODI: UdalostLodi[] = [
  {
    id: 'lod-policka', nazev: 'Polička', kde: LETOVE, koho: { jizevAspon: 1 },
    text: scena(
      ['varga', 'Loď {lod} odmítla opravu. Třetí den po sobě a čím dál zdvořileji.'],
      ['kapitan', 'Ta díra v boku už netáhne. Máme v ní poličku.'],
      ['varga', 'A co je na té poličce?'],
      ['kapitan', 'To, co tu díru udělalo.'],
    ),
    volby: [
      { id: 'nechat', text: 'Nechat jim ji a zpevnit okolí', naznak: 'Pět oceli za poličku.', nasledek: { ocel: -5, moralka: 5 },
        odpoved: scena(['varga', 'Unese dvacet kilo. Zkusila jsem to loktem. Dál o té poličce nechci slyšet.']) },
      { id: 'zavarit', text: 'Zavařit to', naznak: 'Trup bude celý. Nálada ne.', nasledek: { moralka: -3 }, naLodi: { zhojit: true },
        odpoved: scena(['kapitan', 'Rozumím. Ten kus železa si nechám v kapse.']) },
    ],
  },
  {
    id: 'lod-carky', nazev: 'O jednu víc', kde: LETOVE, koho: { znicilaAspon: 4 },
    text: scena(
      ['reyes', 'Loď {lod} si na bok maluje čárky. Za každou zničenou loď jednu.'],
      ['varga', 'Srovnala jsem to s hlášením. O jednu je jich víc.'],
      ['kapitan', 'To byl člun. Vletěl nám do palby. Nechtěl{|a} jsem, aby se na něj zapomnělo.'],
    ),
    volby: [
      { id: 'nechat', text: 'Nechat ji tam', naznak: 'Budou se ptát všichni. Hodinu o ničem jiném.', nasledek: { cas: 1, moralka: 3 },
        odpoved: scena(['varga', 'Opravila jsem hlášení podle boku. Obráceně to nešlo.']) },
      { id: 'vse', text: 'Přetřít všechny', naznak: 'Bok bude čistý.', nasledek: { cas: -1, moralka: -1 }, naLodi: { ztratiRys: 'lovkyne' },
        odpoved: scena(['kapitan', 'Hotovo. Barvy zbylo přesně na jednu čárku.']) },
      { id: 'jednu', text: 'Přetřít jen tu jednu', naznak: 'Čísla budou sedět a posádka si dá na dalších záležet.', nasledek: { moralka: -4 }, naLodi: { rys: 'lovkyne' },
        odpoved: scena(['varga', 'Souhlasí to s hlášením. Pod barvou je pořád vidět.']) },
    ],
  },
  {
    id: 'lod-prostreno', nazev: 'Prostřeno pro svaz', kde: LETOVE, koho: { rysy: ['sama'] },
    text: scena(
      ['varga', 'Na lodi {lod} se každý večer prostírá pro celý svaz. Zbyla z něj jediná.'],
      ['kapitan', 'Kuchař to dělá ze zvyku. My mu to neříkáme, taky ze zvyku.'],
      ['reyes', 'Nové lodě by se k nim rády přidaly. Nikdo tam nechce zaklepat.'],
    ),
    volby: [
      { id: 'pozvat', text: 'Poslat k nim nováčky na večeři', naznak: 'Nebudou tam sami. Něco se tím skončí.', nasledek: { cas: 1, moralka: 7 }, naLodi: { ztratiRys: 'sama' },
        odpoved: scena(['kapitan', 'Snědli všechno. Kuchař se ptá, kolik jich přijde zítra.']) },
      { id: 'nechat', text: 'Nechat je večeřet po svém', naznak: 'Vydrželi už horší věci.', nasledek: { cas: -1, moralka: -2 },
        odpoved: scena(['varga', 'Porce jim posílám pro celý svaz. Kuchař se neptal a já taky ne.']) },
    ],
  },
  {
    id: 'lod-kominy', nazev: 'Tři komíny', kde: LETOVE, koho: { rysy: ['stitkonvoje'] },
    text: scena(
      ['reyes', 'Přišel balík pro loď {lod}. Od dětí z transportu.'],
      ['varga', 'Je v něm kresba. Loď na ní má tři komíny a drží transport za ruku.'],
      ['kapitan', 'Máme jen jeden. Ale kdyby šly dodělat další dva…'],
    ),
    volby: [
      { id: 'dodelat', text: 'Dodělat ty dva komíny', naznak: 'Osm oceli a hodina. Nebude z nich nic lézt.', nasledek: { ocel: -8, cas: 1, moralka: 10 },
        odpoved: scena(['kapitan', 'Z jednoho něco leze. Rozhodli jsme se to nezkoumat.']) },
      { id: 'mustek', text: 'Pověsit kresbu na můstek', naznak: 'Nestojí to nic.', nasledek: { moralka: 4 },
        odpoved: scena(['varga', 'Visí přes mapu. Zakrývá kus systému, ale jen ten prázdný.']) },
      { id: 'fotka', text: 'Poslat jim zpátky fotku', naznak: 'Hodina. Pošta jde přes tři stanice a stanice mluví.', nasledek: { cas: 1, moralka: 3, mapa: ['hlidky'] },
        odpoved: scena(['reyes', 'Odepsaly. Loď je prý hezká, jen jí chybí komíny. A u příštího Majáku stojí cizí, píše pošťák.']) },
    ],
  },
  {
    id: 'lod-vyplatnice', nazev: 'Podle výplatnice', kde: LETOVE, koho: { rysy: ['pohrbena'] },
    text: scena(
      ['kapitan', 'Podle Rady jsme padli. Dvakrát. Nechodí nám výplata a doma po nás zasadili strom.'],
      ['varga', 'Mám tu na loď {lod} úmrtní list. Razítko je v pořádku.'],
      ['kapitan', 'Ten strom se prý ujal.'],
    ),
    volby: [
      { id: 'opravit', text: 'Opravit to v papírech', naznak: 'Dvě hodiny formulářů.', nasledek: { cas: 2, moralka: 5 },
        odpoved: scena(['varga', 'Rada uznala, že žijí. Strom doma nechají růst. Prý co kdyby.']) },
      { id: 'mrtvi', text: 'Nechat je mrtvé', naznak: 'Kdo není, tomu se nepočítá palivo.', nasledek: { palivo: 12, moralka: -3 },
        odpoved: scena(['kapitan', 'Tankujeme a nikdo to nikam nepíše. Zvykáme si na to. Až moc rychle.']) },
      { id: 'pohrebne', text: 'Vybrat pohřebné', naznak: 'Rada zaplatí dvakrát. Za dva pohřby.', nasledek: { ocel: 18, moralka: -5 },
        odpoved: scena(['varga', 'Rada zaplatila a přidala věnec. Stojí v jídelně a nikdo vedle něj nechce sedět.']) },
    ],
  },
  {
    id: 'lod-sazka', nazev: 'Tři ku jedné', kde: LETOVE, koho: { bitevNejvys: 1 },
    text: scena(
      ['reyes', 'Posádky se sázejí, jestli loď {lod} dojede domů. Kurz je tři ku jedné, že ne.'],
      ['varga', 'Vede to kuchař. Má na to tabuli.'],
      ['kapitan', 'Chtěl{|a} jsem si vsadit taky. Prý bych ovlivňoval{|a} výsledek.'],
    ),
    volby: [
      { id: 'smazat', text: 'Smazat tabuli', naznak: 'Pořádek. Asi na hodinu.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['varga', 'Smazáno. Ve strojovně už visí jiná, větší.']) },
      { id: 'vsadit', text: 'Vsadit na ni za celý štáb', naznak: 'Deset oceli do kuchařovy pokladny.', nasledek: { ocel: -10, moralka: 8 },
        odpoved: scena(['kapitan', 'Děkujeme. Teď už se bez té lodě opravdu nemůžeme vrátit.']) },
      { id: 'vedle', text: 'Postavit ji vedle vlajkové', naznak: 'Hodina přerovnávání. Kurz klesne.', nasledek: { cas: 1, moralka: 4 },
        odpoved: scena(['moucka', 'Sázky pozastavuju. Takhle to není žádný sport.']) },
    ],
  },
  {
    id: 'lod-posta', nazev: 'Pro ty předchozí', kde: LETOVE, koho: { zdedila: true },
    text: scena(
      ['reyes', 'Pro loď {lod} přišel pytel pošty. Je pro posádku té první, co se tak jmenovala.'],
      ['kapitan', 'Dvacet šest dopisů. Razítka jsou z doby, kdy ještě letěli.'],
      ['varga', 'Předpis zná jen „adresát neznámý“. Jenže my je známe.'],
    ),
    volby: [
      { id: 'odepsat', text: 'Odepsat na každý', naznak: 'Tři hodiny a dvacet šest odpovědí.', nasledek: { cas: 3, moralka: 7 },
        odpoved: scena(['kapitan', 'V jednom stálo jen: Krmíš kocoura? Odepsali jsme, že ano. Už ho máme.']) },
      { id: 'vratit', text: 'Poslat je zpátky', naznak: 'Podle předpisu.', nasledek: { cas: -1, moralka: -5 },
        odpoved: scena(['reyes', 'To razítko nechtěl nikdo držet. Tak jsem razítkovala já.']) },
      { id: 'kosik', text: 'Nechat je na lodi neotevřené', naznak: 'Nic se tím nevyřeší.', nasledek: { moralka: -1 },
        odpoved: scena(['varga', 'Leží v jídelně v košíku. Posádka kolem něj chodí po špičkách.']) },
    ],
  },
  {
    id: 'lod-otocka', nazev: 'Slyšeli i ten člun', kde: LETOVE, koho: { jizvaSmer: 'zad', bitevAspon: 1 },
    text: scena(
      ['varga', 'Loď {lod} se v bitvě bez rozkazu vrátila pro člun. Má za to díru vzadu a devět lidí navíc.'],
      ['kapitan', 'Rozkaz zněl letět dál. Slyšel{|a} jsem ho. Slyšel{|a} jsem i ten člun.'],
    ),
    volby: [
      { id: 'pochvalit', text: 'Pochválit je před celou flotilou', naznak: 'Příště se otočí i další.', nasledek: { cas: 2, moralka: 8 },
        odpoved: scena(['varga', 'Od oběda mám čtyři žádosti o povolení neposlechnout. Všechny písemně.']) },
      { id: 'dutka', text: 'Dát jim důtku', naznak: 'Rozkazy budou zase platit.', nasledek: { cas: -2, moralka: -5 },
        odpoved: scena(['kapitan', 'Beru na vědomí. Ti z toho člunu se ptají, jestli ji můžou podepsat se mnou.']) },
      { id: 'nezapsat', text: 'Nezapsat to', naznak: 'Nic se nestalo.', nasledek: { moralka: 2 },
        odpoved: scena(['varga', 'V hlášení stojí, že loď {lod} měla devět potíží s kormidlem. Spí na chodbě.']) },
    ],
  },
  {
    id: 'lod-barva', nazev: 'Drží ji barva', kde: LETOVE, koho: { jizevAspon: 3 },
    text: scena(
      ['haas', 'Loď {lod} drží pohromadě už jen barva a slušné vychování.', { je: ['tu_haas'] }],
      ['varga', 'Strojníci hlásí, že loď {lod} drží pohromadě už jen barva a slušné vychování.', { neni: ['tu_haas'] }],
      ['kapitan', 'Barva je nová.'],
      ['varga', 'Otázka je, jestli se má ještě řadit do boje.'],
    ),
    volby: [
      { id: 'rozebrat', text: 'Posádku jinam a loď rozebrat', naznak: 'Ocel. Loď skončí tady, lidé ne.', nasledek: { ocel: 22, moralka: -5 }, naLodi: { odejde: true },
        odpoved: scena(['kapitan', 'Dveře od kajuty si beru s sebou. Ještě nevím, na co je dám.']) },
      { id: 'svarit', text: 'Svařit ji pořádně', naznak: 'Hodina a šestnáct oceli.', nasledek: { ocel: -16, cas: 1, moralka: 3 }, naLodi: { zhojit: true },
        odpoved: scena(['varga', 'Je na ní tolik nového plechu, že by měla dostat i nové papíry. Nechce je.']) },
      { id: 'letet', text: 'Nechat ji letět, jak je', naznak: null, nasledek: { moralka: -1 }, naLodi: { rys: 'sesivana' },
        odpoved: scena(['reyes', 'Letí. Posádka si zpívá, aby neslyšela, jak to vrže. Vrže to do rytmu.']) },
    ],
  },
  {
    id: 'lod-sestra', nazev: 'Po každé bitvě', kde: LETOVE, koho: { bitevAspon: 3 },
    text: scena(
      ['reyes', 'Na vlně Prstence se někdo ptá, jestli je loď {lod} celá. Jménem a slušně.'],
      ['kapitan', 'To je sestra. Topí u nich na křižníku. Po každé bitvě se zeptá. Já taky.'],
      ['varga', 'Tohle mělo být v osobním spise.'],
      ['kapitan', 'Je to tam. Kolonka sourozenci, zaměstnavatel.'],
    ),
    volby: [
      { id: 'odpovedet', text: 'Dovolit odpověď', naznak: 'Uslyší ji i jiní.', nasledek: { cas: 2, moralka: 6 },
        odpoved: scena(['kapitan', 'Řekl{|a} jsem jí, že žiju. Ona na to, že máme příšerné rádio.']) },
      { id: 'mlcet', text: 'Zakázat to', naznak: 'Ticho na vlně.', nasledek: { cas: -1, moralka: -4 },
        odpoved: scena(['reyes', 'Ptala se ještě hodinu. Naposled chtěla, ať aspoň zaťukáme.']) },
      { id: 'vyptat', text: 'Ať z ní dostane, kde hlídají', naznak: 'Řekne to. Nebude vědět proč.', nasledek: { moralka: -4, mapa: ['hlidky'] },
        odpoved: scena(['kapitan', 'Řekla mi to hned. A že na sebe mám dávat pozor.']) },
    ],
  },
  {
    id: 'lod-stesti', nazev: 'Pro štěstí', kde: LETOVE, koho: { rysy: ['nedotknutelna'] },
    text: scena(
      ['varga', 'Loď {lod} nemá jediný škrábanec. Posádky si na ni chodí sahat pro štěstí.'],
      ['kapitan', 'Nevadí nám to. Jen je to pokaždé před bitvou a příď pak lepí.'],
      ['reyes', 'Už se vedle ní řadí i lodě, které tam nemají co dělat.'],
    ),
    volby: [
      { id: 'poradnik', text: 'Zavést na to pořadník', naznak: 'Hodina a jeden další seznam.', nasledek: { cas: 1, moralka: 6 },
        odpoved: scena(['varga', 'Dvě stě jmen. Já jsem sto čtrnáctá. Někdo na to musí dohlédnout.']) },
      { id: 'skrabnout', text: 'Schválně ji škrábnout', naznak: 'Přestanou věřit na štěstí a začnou uhýbat.', nasledek: { cas: -1, moralka: 1 }, naLodi: { ztratiRys: 'nedotknutelna' },
        odpoved: scena(['kapitan', 'Udělal{|a} jsem to lžící. Posádka u toho stála v pozoru.']) },
    ],
  },
  {
    id: 'lod-napred', nazev: 'Letět napřed', kde: LETOVE, koho: { rysy: ['lovkyne', 'srazilavlajku'] },
    text: scena(
      ['kapitan', 'Žádáme o svolení letět napřed. Vidíme je první a trefíme je první. Zbytek nás zdržuje.'],
      ['varga', 'Na té lodi se třetí den nespí. Leští se zbraně.'],
      ['reyes', 'Na cizí vlně už jméno {lod} znají. Říkají ho potichu.'],
    ),
    volby: [
      { id: 'pustit', text: 'Pustit je', naznak: 'Něco přivezou. Příště si řeknou o víc.', nasledek: { naboje: -10, ocel: 22, moralka: -3 },
        odpoved: scena(['kapitan', 'Dvě hlídky. Čluny jsme nespočítali. Nenapadlo nás se dívat.']) },
      { id: 'spat', text: 'Zamknout zbraně a poslat je spát', naznak: 'Dvě hodiny a uražené ticho.', nasledek: { cas: 2, moralka: 4 },
        odpoved: scena(['varga', 'Spali jedenáct hodin. {kapitan} se pak přiš{el|la} zeptat, jestli něco nezmeškal{|a}.']) },
      { id: 'jmeno', text: 'Vyslat jejich jméno na cizí vlnu', naznak: 'Kdo ho zná, uhne. Kdo ho hledá, přiletí.', nasledek: { cas: -2, naboje: -5 },
        odpoved: scena(['reyes', 'Dvě hlídky uhnuly. Třetí chtěla vědět, kde přesně jsme. Tak jsme jí to ukázali.']) },
    ],
  },
  {
    id: 'lod-zvonky', nazev: 'Dva kusy, zvučné', kde: LETOVE, koho: { rysy: ['sestry'] },
    text: scena(
      ['varga', 'Loď {lod} má na můstku tři zvonky. Svůj a dva po sesterských lodích.'],
      ['kapitan', 'Na poplach zvoníme všemi. Je to hlasitější.'],
      ['varga', 'Rada chce ty dva vrátit. Vede je jako majetek padlých.'],
    ),
    volby: [
      { id: 'nenasly', text: 'Odpovědět, že se nenašly', naznak: 'Rada nám je strhne z přídělu.', nasledek: { ocel: -6, moralka: 6 },
        odpoved: scena(['varga', 'Zaplaceno. Na účtence stojí: dva kusy, zvučné.']) },
      { id: 'vratit', text: 'Vrátit je', naznak: 'V evidenci bude pořádek.', nasledek: { cas: -1, moralka: -6 },
        odpoved: scena(['kapitan', 'Odnesli je. Zkusili jsme poplach s jedním. Polovina posádky se neprobudila.']) },
    ],
  },
  {
    id: 'lod-zapalovace', nazev: 'Čtyřicet a dva', kde: LETOVE, koho: { rysy: ['destnik'] },
    text: scena(
      ['kapitan', 'Na lodi {lod} sbíráme zapalovače ze sestřelených torpéd. Je jich přes čtyřicet. U dvou si nejsme jistí.'],
      ['varga', 'Čím si nejste jistí?'],
      ['kapitan', 'Jestli jsou zhasnuté.'],
    ),
    volby: [
      { id: 'ven', text: 'Všechny přes palubu', naznak: 'Hned.', nasledek: { cas: -1, moralka: -3 },
        odpoved: scena(['reyes', 'Dva bouchly. Ty dva měl kuchař jako těžítko na recepty.']) },
      { id: 'vratit', text: 'Vrátit je odesílateli', naznak: 'Hodina práce. Velmi opatrné.', nasledek: { cas: 1, naboje: 14 },
        odpoved: scena(['kapitan', 'Namontováno. Na každé torpédo jsme napsali zpáteční adresu.']) },
    ],
  },
]
export const udalostLodi = (id: string): UdalostLodi | undefined => UDALOSTI_LODI.find((u) => u.id === id)

const maRys = (l: Lod, id: string) => l.rysy.some((r) => r === id || r === `${id}:pul`)
/** Na které lodě událost sedí. Vlajková nikdy nedostane událost, ve které by mohla odejít. */
export function kandidati(u: UdalostLodi, lode: Lod[]): Lod[] {
  const k = u.koho, odchod = u.volby.some((v) => v.naLodi?.odejde)
  return lode.filter((l) => l.stav === 'slouzi' && !(odchod && l.vlajkova)
    && (!k.rysy || k.rysy.some((r) => maRys(l, r))) && l.jizvy.length >= (k.jizevAspon ?? 0) && (!k.jizvaSmer || l.jizvy.some((j) => j.smer === k.jizvaSmer))
    && l.bitev >= (k.bitevAspon ?? 0) && l.bitev <= (k.bitevNejvys ?? Infinity) && l.znicila >= (k.znicilaAspon ?? 0) && (!k.zdedila || !!l.po))
}
/** Hotová událost pro jednu loď. Mluvčí `kapitan` má kartu z postavaKapitana(lod). */
export function dosadLod(u: UdalostLodi, lod: Pick<Lod, 'jmeno' | 'kapitan'>): UdalostLodi {
  const t = (x: string) => dosadText(x, lod), r = (z: Replika[]) => z.map((x) => ({ ...x, text: t(x.text) }))
  return { ...u, nazev: t(u.nazev), text: r(u.text), volby: u.volby.map((v) => ({ ...v, text: t(v.text), naznak: v.naznak && t(v.naznak), odpoved: r(v.odpoved) })) }
}
