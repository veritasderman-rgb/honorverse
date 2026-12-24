/**
 * Trasy k misím (docs/BITVA_3D.md): kudy flotila přiletí a co to změní na
 * začátku mise. ČISTÝ modul. První trasa každé mise je výchozí: nic nestojí
 * a scénář nechá být. Mise 0–3 jsou výuka a na výběr nemají.
 *
 * Trasa jen posouvá, natáčí nebo poškodí vlastní lodě a prozradí třídy lodí,
 * o kterých mluví briefing. Triggery ani nepřítele nemění a zvrat neprozradí.
 */
import type { Scenario } from '../sim/types'
import { podil } from '../ui/mapa/model'
import { SHIP_CLASSES } from './defs'

export interface Dvoj { cs: string; en: string }

/** nebezpečí cestou; díly se připíšou po vyhrané misi */
export interface Stret {
  /** pravděpodobnost 0–1 */
  sance: number
  /** ztráta trupu a raket (podíl) */
  trup: number
  rakety: number
  dily: number
}

export interface Zmena {
  /** výška nad rovinou (mil. km, záporná = pod ní) */
  vyska?: number
  /** pootočení příletu kolem bodu `stred` (stupně) */
  otoc?: number
  stred?: readonly [number, number]
  /** posun startu (mil. km) a k čemu je to blíž */
  posun?: readonly [number, number]
  smer?: 'nepritel' | 'cil' | 'naskok'
  /** násobek počáteční rychlosti */
  rychlost?: number
  /** čísla lodí, jejichž třídu hráč zná od první detekce */
  znami?: readonly number[]
  stret?: Stret
  /** jen tyhle lodě (čísla); chybí = celý vlastní svaz */
  koho?: readonly number[]
}

export interface Trasa {
  id: string
  nazev: Dvoj
  popis: Dvoj
  dny: number
  dily: number
  /** chybí jen u výchozí trasy */
  zmena?: Zmena
}

const d = (cs: string, en: string): Dvoj => ({ cs, en })
const vychozi = (cs: string, en: string): Trasa => ({
  id: 'koridor', nazev: d('Hlavní koridor', 'Main corridor'), popis: d(cs, en), dny: 0, dily: 0,
})
const trasa = (id: string, nazev: Dvoj, popis: Dvoj, cena: readonly [number, number], zmena: Zmena): Trasa =>
  ({ id, nazev, popis, dny: cena[0], dily: cena[1], zmena })

const SHORA = d('Nad rovinou', 'Above the plane')
const POD = d('Pod rovinou', 'Below the plane')

export const TRASY: Readonly<Record<string, readonly Trasa[]>> = {
  mission04: [
    vychozi('Průlet v rovině soustavy, jak ho spočítala admiralita.', 'A pass in the plane of the system, as the Admiralty plotted it.'),
    trasa('shora', SHORA, d('Aurora vypne klín výš nad hlídkami. Mine je s větší rezervou.', 'Aurora kills her wedge higher above the pickets and passes them with more room to spare.'), [1, 0], { vyska: 2 }),
    trasa('rozjezd', d('Delší rozjezd', 'Longer run-up'), d('Den navíc na rozjezd před hyperlimitem. Průlet bude rychlejší, na opravy dráhy zbude míň času.', 'An extra day of run-up before the hyper limit. The pass is faster and leaves less time for course corrections.'), [1, 0], { rychlost: 1.25 }),
  ],
  mission05: [
    vychozi('Rovnou ke stanici. Bastion čeká u ní.', 'Straight to the station. Bastion waits beside her.'),
    trasa('shora', d('Oblouk nad Zetou IV', 'Arc above Zeta IV'), d('Bastion se postaví nad stanici. Útočníci na ni budou muset stoupat.', 'Bastion takes station overhead. Attackers will have to climb to reach her.'), [1, 0], { vyska: 2, koho: [1] }),
    trasa('pas', d('Pirátským pásem', 'Through the pirate belt'), d('Kratší cesta přes pás, kde se ztrácejí obchodníci. Bastion vyjde hlouběji proti útoku.', 'A shorter way through a belt where merchants go missing. Bastion comes out further forward, facing the attack.'), [0, 0], { posun: [4, 0], smer: 'nepritel', koho: [1], stret: { sance: 0.4, trup: 0.08, rakety: 0.1, dily: 2 } }),
  ],
  mission06: [
    vychozi('Nejkratší čára k hyperlimitu.', 'The shortest line to the hyper limit.'),
    trasa('pod', POD, d('Bastion se od bojiště odlepí dolů. Pronásledovatelé ho musejí dohánět i do hloubky.', 'Bastion breaks away downwards. The pursuers have to chase her in depth as well.'), [1, 0], { vyska: -4 }),
    trasa('trosky', d('Za clonou trosek', 'Behind the debris'), d('Dílna vyrobí klamné odezvy a rozhodí je mezi vraky. Imperiální svaz vyrazí později.', 'The workshop builds false echoes and scatters them among the wrecks. The Imperial force sets off later.'), [1, 1], { posun: [5, 0], smer: 'naskok' }),
  ],
  mission07: [
    vychozi('Přepad zepředu, konvoj letí proti Praporci.', 'An ambush from ahead, with the convoy flying towards Praporec.'),
    trasa('shora', SHORA, d('Praporec čeká nad trasou konvoje.', 'Praporec waits above the convoy lane.'), [1, 0], { vyska: 4 }),
    trasa('bok', d('Od slunce', 'Out of the sun'), d('Přílet z boku. Eskorta čeká nájezd ve směru letu, obchodníci mají obnažené boky.', 'An approach from the flank. The escort expects a raid along the lane and the merchants show their sides.'), [1, 1], { otoc: 30, stred: [0, 0] }),
  ],
  mission08: [
    vychozi('Společná hlídka s Kaledonem na okraji soustavy.', 'A joint patrol with Caledon at the edge of the system.'),
    trasa('shora', SHORA, d('Claymore ví o výšce, ze které je vidět dál. Oba křižníky vyjdou nad imperiální stěnou.', 'Claymore knows a height with a better view. Both cruisers come out above the Imperial wall.'), [1, 0], { vyska: 5 }),
    trasa('hlidka', d('Přes kaledonskou hlídku', 'By way of the Caledonian picket'), d('Zastávka u hlídky, která stěnu zahlédla. Dá ti třídy všech tří lodí.', 'A stop at the picket that sighted the wall. She hands you the classes of all three ships.'), [1, 0], { znami: [3, 4, 5] }),
  ],
  mission09: [
    vychozi('Eskadra stojí u Křižovatky.', 'The squadron stands by the Junction.'),
    trasa('predsun', d('Předsunutá čára', 'Forward line'), d('Eskadra vyjde Armádě naproti. Získáš hloubku obrany, stanice ti ale zpočátku nepomůže.', 'The squadron moves out to meet the Armada. You gain depth, but the station cannot help you at first.'), [1, 0], { posun: [8, 0], smer: 'nepritel' }),
    trasa('shora', SHORA, d('Stěna se postaví nad Křižovatku a bude na útočníky klesat.', 'The wall forms above the Junction and will come down on the attackers.'), [1, 1], { vyska: 2.5 }),
  ],
  mission10: [
    vychozi('Osa z průzkumu Aurory. Obránce ji čeká.', "The axis from Aurora's survey. The defenders expect it."),
    trasa('shora', SHORA, d('Svaz vystoupí z hyperprostoru nad osou, kterou má obránce zaměřenou.', 'The force leaves hyperspace above the axis the defenders have zeroed in.'), [1, 1], { vyska: 10 }),
    trasa('trosky', d('Rovnou od Keravu', 'Straight from Kerav'), d('Kratší skok přes trasu zlatých flotil. Hlídají ji, ale něco se na ní dá i sebrat.', 'A shorter jump along the gold fleet lane. It is patrolled, but there are pickings too.'), [0, 0], { posun: [-20, 0], smer: 'nepritel', stret: { sance: 0.45, trup: 0.08, rakety: 0.1, dily: 3 } }),
  ],
  mission11: [
    vychozi('Rozestavení podle učebnice, stěna proti stěně.', 'The textbook setup, wall against wall.'),
    trasa('shora', d('Rozestavení ve výšce', 'High setup'), d('Rozhodčí tě pustí o patro výš. Den navíc na přípravu simulace.', 'The umpires let you start one level up. It takes an extra day to set up the simulation.'), [1, 0], { vyska: 2.5 }),
    trasa('bok', d('Rozestavení na křídle', 'Flank setup'), d('Stěna nastoupí šikmo na imperiální křídlo.', 'The wall enters at an angle to the Imperial flank.'), [1, 0], { otoc: 20, stred: [40, 0] }),
  ],
  mission12: [
    vychozi('S konvojem k poli, jako každý obchodník.', 'With the convoy to the field, like any merchant.'),
    trasa('shora', d('Aurora nad konvojem', 'Aurora above the convoy'), d('Křižník letí vysoko nad nákladními loděmi a do pole vidí shora.', 'The cruiser flies high above the freighters and looks down into the field.'), [1, 0], { vyska: 5, koho: [1] }),
    trasa('prekladiste', d('Přes pirátské překladiště', 'Past the pirate depot'), d('Opuštěná stanice cestou nemusí být opuštěná. Když tam někdo je, má i zásoby.', 'The abandoned station on the way may not be abandoned. If someone is there, so are supplies.'), [0, 0], { posun: [2, 0], smer: 'cil', koho: [1], stret: { sance: 0.5, trup: 0.1, rakety: 0.15, dily: 3 } }),
  ],
  mission13: [
    vychozi('Vlaštovka vyrazí tak, jak ji Okafor spočítal.', 'Vlaštovka sets off the way Okafor plotted it.'),
    trasa('stin', d('Blíž k Burru', 'Closer to Burro'), d('Den čekání na správnou chvíli. Do stínu zásobovačky to máš skoro o polovinu blíž.', 'A day of waiting for the right moment. The shadow of the supply ship is almost half as far.'), [1, 0], { posun: [0, -1.4], smer: 'cil' }),
    trasa('rozjezd', d('Delší rozjezd', 'Longer run-up'), d('Rychlejší průlet blokádou. Hlídky tě uvidí kratší dobu, na směr zbude míň času.', 'A faster run through the blockade. The pickets see you for less time and you have less time to steer.'), [1, 0], { rychlost: 1.1 }),
  ],
  mission14: [
    vychozi('Dauntless a Konipas čekají u karanténní bóje.', 'Dauntless and Konipas wait by the quarantine buoy.'),
    trasa('vstric', d('Konvoji vstříc', 'Out to meet them'), d('Torpédoborce vyrazí o den dřív a na kontroly bude víc času.', 'The destroyers leave a day early, so there is more time for the inspections.'), [1, 0], { posun: [-6, 0], smer: 'nepritel' }),
    trasa('shora', SHORA, d('Hlídka nad trasou. Nákladní lodě máš všechny pod sebou.', 'A patrol above the lane, with every freighter below you.'), [1, 0], { vyska: 2 }),
  ],
  mission15: [
    vychozi('Rovnou k vrakům.', 'Straight to the wrecks.'),
    trasa('shora', d('Nad hřbitovem', 'Above the graveyard'), d('Křižník přiletí nad pole vraků a může sestoupit ke kterémukoli z nich.', 'The cruiser arrives above the wreck field and can come down to any of them.'), [1, 0], { vyska: 8 }),
    trasa('jih', d('Jižní oblouk', 'Southern arc'), d('Oblet, který loď přivede k druhému okraji pole.', 'A detour that brings the ship to the other edge of the field.'), [1, 0], { otoc: 40, stred: [29, 0] }),
  ],
  mission16: [
    vychozi('Praporec přiletí k osadě chvíli před nimi.', 'Praporec reaches the settlement shortly before they do.'),
    trasa('driv', d('O den dřív', 'A day early'), d('Eskadra bude u Almadénu první a stihne se usadit.', 'The squadron gets to Almadén first and has time to settle in.'), [1, 0], { posun: [4, 0], smer: 'cil' }),
    trasa('shora', d('Nad osadou', 'Above the settlement'), d('Eskadra se postaví nad Almadén. Ze tří milionů kilometrů ho kryje i odtud.', 'The squadron takes station above Almadén. Within three million km it still covers the settlement.'), [1, 0], { vyska: 1.5 }),
  ],
  mission17: [
    vychozi('Eskadra zakotví u stanice jako vždycky.', 'The squadron moors at the station as always.'),
    trasa('shora', d('Horní kotviště', 'Upper anchorage'), d('Křižníky zakotví milion kilometrů nad stanicí, stranou od nahlášených plošin.', 'The cruisers moor a million km above the station, clear of the reported pods.'), [1, 0], { vyska: 1, koho: [1, 2, 3, 4] }),
    trasa('hlidka', d('Přes celní hlídku', 'By way of the customs picket'), d('Celníci viděli lodě na hyperlimitu. Dají ti jejich třídy.', 'Customs saw ships at the hyper limit. They hand you the classes.'), [1, 0], { znami: [10, 11, 12] }),
  ],
  mission18: [
    vychozi('Konvoj letí po trase, kterou zná každý.', 'The convoy follows the lane everyone knows.'),
    trasa('rozjezd', d('Rychlý konvoj', 'Fast convoy'), d('Den navíc na rozjezd, ať má každá loď stejnou rychlost. Ke skokové bóji to bude trvat kratší dobu.', 'An extra day of run-up so that every ship reaches the same speed. The trip to the jump buoy gets shorter.'), [1, 0], { rychlost: 1.15 }),
    trasa('zkratka', d('Zkratka Pomezím', 'Shortcut through the Marches'), d('Konvoj ušetří kus cesty, eskorta si možná zabojuje už předtím.', 'The convoy saves part of the way, but the escort may have to fight earlier.'), [0, 0], { posun: [2, 0], smer: 'cil', stret: { sance: 0.45, trup: 0.05, rakety: 0.08, dily: 2 } }),
  ],
  mission19: [
    vychozi('S rojem, setrvačností a bez klínu.', 'With the swarm, coasting and without a wedge.'),
    trasa('shora', d('Horní okraj roje', 'Upper edge of the swarm'), d('Praporec letí nad doky a stráže ho mají dál.', 'Praporec flies above the docks, further from the guards.'), [1, 0], { vyska: 2.5 }),
    trasa('sonda', d('Napřed sonda', 'Probe first'), d('Sonda v roji vyfotí stráže. Budeš znát jejich třídy.', 'A probe in the swarm photographs the guards, so you know their classes.'), [0, 1], { znami: [5, 6, 7] }),
  ],
  mission20: [
    vychozi('Kaledonská eskadra stojí u opatství.', 'The Caledonian squadron stands by the abbey.'),
    trasa('zdi', d('U zdí opatství', 'Under the abbey walls'), d('Eskadra se stáhne těsně k Ioně. Její protirakety kryjí i tebe, stěna k vám poletí déle.', 'The squadron pulls in close to Iona. Her counter-missiles cover you too and the wall takes longer to arrive.'), [1, 0], { posun: [-2.5, 0], smer: 'cil' }),
    trasa('poutnici', d('S poutníky', 'With the pilgrims'), d('Poutní lodě si imperiální stěnu prohlédly zblízka. Znají třídy čtyř lodí.', 'Pilgrim ships had a close look at the Imperial wall. They know the classes of four ships.'), [0, 1], { znami: [4, 5, 6, 7] }),
  ],
  mission21: [
    vychozi('Nejkratší cesta k hyperlimitu, všichni pohromadě.', 'The shortest way to the hyper limit, everyone together.'),
    trasa('pod', POD, d('Zbytek stěny ustoupí dolů. Imperiální předvoj musí změnit výšku a ztratí čas.', 'What is left of the wall withdraws downwards. The Imperial van has to change height and loses time.'), [1, 0], { vyska: -2.5 }),
    trasa('naskok', d('Klamná záře', 'False glow'), d('Vypuštěné moduly hoří tam, kde už nejsi. Předvoj ztratí kus cesty.', 'Jettisoned modules burn where you no longer are. The van loses ground.'), [1, 1], { posun: [2.5, 0], smer: 'naskok' }),
  ],
  mission22: [
    vychozi('Aurora letí s konvojem k bóji Past.', 'Aurora flies with the convoy towards the Trap buoy.'),
    trasa('rele', d('Aurora napřed', 'Aurora ahead'), d('Křižník se od konvoje oddělí dřív a k bóji Relé to má blíž.', 'The cruiser leaves the convoy early and is closer to the Relay buoy.'), [1, 0], { posun: [-2, 3], smer: 'cil', koho: [1] }),
    trasa('shora', d('Aurora nad konvojem', 'Aurora above the convoy'), d('Křižník letí nad návnadou a do pole vidí shora.', 'The cruiser flies above the bait and has a view from the top.'), [1, 0], { vyska: 2, koho: [1] }),
  ],
  mission23: [
    vychozi('Zepředu přes minové pole. Tak to pevnost čeká.', 'Head-on across the minefield, the way the fortress expects.'),
    trasa('shora', d('Nad minami', 'Above the mines'), d('Miny leží v rovině. Stěna přiletí nad nimi a sestoupí až u pevnosti.', 'The mines lie in the plane. The wall comes in above them and descends only at the fortress.'), [2, 0], { vyska: 6 }),
    trasa('jih', d('Od Guadaíry', 'From Guadaíra'), d('Oblet na jižní konec minového oblouku.', 'A detour to the southern end of the mine arc.'), [1, 1], { otoc: 25, stred: [0, 0] }),
  ],
  mission24: [
    vychozi('Rovnou k měsíci.', 'Straight to the moon.'),
    trasa('shora', d('Nad pólem měsíce', 'Over the lunar pole'), d('Skupina přiletí shora a strážní lodě ji nečekají.', 'The group comes in from above, where the guard ships do not expect it.'), [1, 0], { vyska: 3 }),
    trasa('zasobovac', d('Podle zásobovače', 'Following the supply ship'), d('Zadržený zásobovač tábora prozradí, jaké lodě ho hlídají.', 'A captured supply ship tells you which ships guard the camp.'), [0, 1], { znami: [6, 7, 8] }),
  ],
  mission25: [
    vychozi('Domluvené místo, domluvená vzdálenost.', 'The agreed place at the agreed distance.'),
    trasa('shora', SHORA, d('O výšce v podmínkách souboje nic není. Vladař nastoupí nad Caudillem.', 'The terms of the duel say nothing about height. Vladař enters above Caudillo.'), [1, 0], { vyska: 2 }),
    trasa('bliz', d('O krok blíž', 'One step closer'), d('Vladař přijde na schůzku o kus dál, než se čekalo. Raketové pásmo bude kratší.', 'Vladař comes further forward than agreed. The missile zone gets shorter.'), [1, 0], { posun: [3, 0], smer: 'nepritel' }),
  ],
  mission26: [
    vychozi('Aurora vyčká před minovým polem.', 'Aurora waits in front of the minefield.'),
    trasa('naproti', d('Rigelu naproti', 'Out to meet Rigel'), d('Aurora pole obletí dřív a k přeběhlíkovi to má blíž.', 'Aurora rounds the field early and is closer to the defector.'), [1, 0], { posun: [3, 0], smer: 'cil' }),
    trasa('shora', SHORA, d('Křižník čeká nad polem. Miny v rovině na něj nedosáhnou tak snadno.', 'The cruiser waits above the field. Mines in the plane reach her less easily.'), [1, 0], { vyska: 2 }),
  ],
  mission27: [
    vychozi('Čelem do průchodu, stěna proti stěně.', 'Head-on into the passage, wall against wall.'),
    trasa('shora', SHORA, d('Celá stěna vystoupá nad trpaslíka. Trvá to dva dny.', 'The whole wall climbs above the dwarf star. It takes two days.'), [2, 0], { vyska: 2 }),
    trasa('ticho', d('Odposlech na hranici', 'Listening at the edge'), d('Den poslouchání před průletem. Tři největší lodě poznáš podle klínu.', 'A day of listening before the transit. You recognise the three largest ships by their wedges.'), [1, 0], { znami: [26, 27, 28] }),
  ],
  mission28: [
    vychozi('Nejrychlejší bezpečná cesta k Rosalíi.', 'The fastest safe way to Rosalía.'),
    trasa('zkratka', d('Přes hořící kolonie', 'Past the burning colonies'), d('Kratší cesta ústupovou trasou junty. Kdo se opozdil, bude střílet.', "A shorter way along the junta's line of retreat. Their stragglers will shoot."), [0, 0], { posun: [4, 0], smer: 'nepritel', stret: { sance: 0.45, trup: 0.08, rakety: 0.1, dily: 3 } }),
    trasa('shora', SHORA, d('Eskadra přiletí nad kolonie a uvidí na všechny tři.', 'The squadron arrives above the colonies with a view of all three.'), [1, 0], { vyska: 3 }),
  ],
  mission29: [
    vychozi('Zepředu, přes miny a mezi pevnosti.', 'Head-on, across the mines and between the fortresses.'),
    trasa('shora', d('Nad minami', 'Above the mines'), d('Miny i pevnosti leží v rovině. Svaz přiletí nad ně a sestoupí, kde chce.', 'Mines and fortresses lie in the plane. The force arrives above them and descends where it likes.'), [2, 0], { vyska: 5 }),
    trasa('bok', d('Od Rosalíe', 'From Rosalía'), d('Přílet z boku. Jedna pevnost stíní druhou.', 'An approach from the flank. One fortress masks the other.'), [1, 0], { otoc: 12, stred: [1, 0] }),
  ],
  mission30: [
    vychozi('Dauntless stojí u brány jako tehdy.', 'Dauntless stands at the gate as she did then.'),
    trasa('driv', d('Dřívější služba', 'Early shift'), d('Soames chce být na místě o něco dřív.', 'Soames wants to be there a little early.'), [1, 0], { posun: [2, 0], smer: 'cil' }),
  ],
  side01: [
    vychozi('Petrel letí na signál.', 'Petrel follows the signal.'),
    trasa('napric', d('Napříč polem', 'Across the field'), d('Petrel to vezme kolem kamení a ke kurýrovi bude mít blíž.', 'Petrel cuts past the rocks and ends up closer to the courier.'), [1, 0], { posun: [-2, -5], smer: 'cil' }),
  ],
  side02: [
    vychozi('Obě lodě zamíří k přístavu zepředu.', 'Both ships head for the port from the front.'),
    trasa('shora', SHORA, d('Pole kamení přístav chrání v rovině. Shora je na něj vidět.', 'The rocks protect the port in the plane. From above it lies open.'), [1, 0], { vyska: 5 }),
    trasa('paseraci', d('Pašeráckou cestou', "The smugglers' way"), d('Vyjdeš blíž u skladu, když tě cestou nikdo nepotká.', 'You come out closer to the depot, if nobody meets you on the way.'), [0, 0], { posun: [6, 0], smer: 'nepritel', stret: { sance: 0.5, trup: 0.08, rakety: 0.1, dily: 3 } }),
  ],
  side03: [
    vychozi('Přímo proti hlídce.', 'Straight at the picket.'),
    trasa('shora', SHORA, d('Vanguard a Talon přijdou shora, mimo trasu, kterou hlídka sleduje.', 'Vanguard and Talon come from above, off the lane the picket is watching.'), [1, 0], { vyska: 4 }),
    trasa('odposlech', d('Odposlech hlášení', 'Reading their mail'), d('Hlídka se hlásí každé čtyři hodiny. Po dni poslechu znáš obě lodě.', 'The picket reports every four hours. After a day of listening you know both ships.'), [1, 0], { znami: [3, 4] }),
  ],
}

/** trasy mise, první je výchozí; [] = mise na výběr nemá */
export const trasyMise = (mise: string): readonly Trasa[] => TRASY[mise] ?? []

export const najdiTrasu = (mise: string, id: string | null | undefined): Trasa | null => {
  const t = trasyMise(mise)
  return t.find(x => x.id === id) ?? t[0] ?? null
}

/** potká cestou flotila nepřítele? `postup` = počet vyhraných misí, takže opakování dopadne stejně */
export function dojdeKeStretu(mise: string, t: Trasa | null, postup: number): boolean {
  const s = t?.zmena?.stret
  return !!s && podil(`stret|${mise}|${t!.id}|${postup}`) < s.sance
}

type Lod = Scenario['ships'][number]
const M = 1e6

function presun(l: Lod, z: Zmena): void {
  if (z.otoc) {
    const a = z.otoc * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
    const [sx, sy] = [(z.stred?.[0] ?? 0) * M, (z.stred?.[1] ?? 0) * M]
    const x = l.pos.x - sx, y = l.pos.y - sy
    l.pos = { ...l.pos, x: sx + x * c - y * s, y: sy + x * s + y * c }
    l.vel = { ...l.vel, x: l.vel.x * c - l.vel.y * s, y: l.vel.x * s + l.vel.y * c }
    l.heading = (l.heading ?? 0) + a
  }
  if (z.posun) l.pos = { ...l.pos, x: l.pos.x + z.posun[0] * M, y: l.pos.y + z.posun[1] * M }
  if (z.vyska) l.pos = { ...l.pos, z: (l.pos.z ?? 0) + z.vyska * M }
  if (z.rychlost) l.vel = { ...l.vel, x: l.vel.x * z.rychlost, y: l.vel.y * z.rychlost }
}

/**
 * Vrátí KLON scénáře s následky trasy; výchozí trasa vrací tentýž scénář.
 * Volat jako poslední úpravu: posune i kořistní lodě a posilu z doku.
 */
export function applyTrasa(sc: Scenario, t: Trasa | null, stret = false): Scenario {
  const z = t?.zmena
  if (!z) return sc
  const out = structuredClone(sc)
  // čísla lodí tak, jak je při startu přidělí simulace
  let dalsi = 1
  for (const l of out.ships) {
    const id = l.id ?? dalsi++
    if (l.id !== undefined) dalsi = Math.max(dalsi, l.id + 1)
    const def = SHIP_CLASSES[l.classId]
    if (l.side !== 'player' || !def || def.maxAccelG <= 0) continue
    // lodě navíc (záporná čísla) letí s vlajkovou
    if (z.koho && !z.koho.includes(id < 0 ? 1 : id)) continue
    presun(l, z)
    if (stret && z.stret && def.tubesPerBroadside > 0) {
      l.hull = (l.hull ?? def.hullPoints) * (1 - z.stret.trup)
      l.missiles = Math.round((l.missiles ?? def.magazineMissiles) * (1 - z.stret.rakety))
    }
  }
  // zbytek eskadry, který se v misi 20 staví až triggerem v čase nula
  if (!z.koho) {
    for (const tr of out.triggers) {
      if (!tr.conditions.some(c => c.kind === 'time' && c.t === 0)) continue
      for (const a of tr.actions) if (a.kind === 'spawnShip' && a.ship?.side === 'player') presun(a.ship, z)
    }
  }
  if (z.znami) {
    out.flags = { ...out.flags, ...Object.fromEntries(z.znami.map(id => [`revealed:${id}`, true])) }
  }
  return out
}
