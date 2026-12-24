/**
 * Co flotila ví o nepříteli před misí. Jen to, co říká briefing: žádné zvraty,
 * žádné lodě, které se objeví až za běhu. Ukazuje prohlídka soustavy na mapě.
 */
import type { Dvoj } from './trasy'

const d = (cs: string, en: string): Dvoj => ({ cs, en })

export const ZPRAVODAJSTVI: Readonly<Record<string, Dvoj>> = {
  mission00: d('Žádný nepřítel. Jen navigační bóje a cvičný vrak.', 'No enemy. Just a nav buoy and a training hulk.'),
  mission01: d('Nákladní loď Cygnus s podezřelým manifestem. Když má co skrývat, poletí k hyperlimitu.', 'The freighter Cygnus with a suspicious manifest. If she has something to hide, she will run for the hyper limit.'),
  mission02: d('V oblasti jsou nájezdníci. Kolik jich je, nikdo neví.', 'Raiders in the area. Nobody knows how many.'),
  mission03: d('O obchodní lodi Mercator nemá rozvědka žádné záznamy.', 'Intelligence has no records on the merchantman Mercator.'),
  mission04: d('Imperiální hlídky v soustavě Cádiz. Pod 4 mil. km uvidí i loď bez klínu.', 'Imperial pickets in the Cádiz system. Under 4 M km they see even a ship without a wedge.'),
  mission05: d('Velký pirátský svaz. Útok přijde v několika vlnách.', 'A large pirate force. The attack will come in several waves.'),
  mission06: d('Imperiální svaz za zádí. Je rychlejší než poškozený Bastion.', 'An Imperial force astern, faster than the damaged Bastion.'),
  mission07: d('Čtyři obchodníci s palivovými izotopy. Eskorta: dva torpédoborce a lehký křižník.', 'Four merchantmen with fuel isotopes. Escort: two destroyers and a light cruiser.'),
  mission08: d('Imperiální stěna v tiché formaci: dva těžké křižníky a lehký křižník.', 'An Imperial wall running silent: two heavy cruisers and a light cruiser.'),
  mission09: d('Velká armáda. V čele poprvé pluje dreadnought třídy Toledo.', 'The Grand Armada, led for the first time by a Toledo-class dreadnought.'),
  mission10: d('Zástěna dvou těžkých a dvou lehkých křižníků. U nedostavěné základny čeká dreadnought Sevilla.', 'A screen of two heavy and two light cruisers. The dreadnought Sevilla waits at the unfinished base.'),
  mission11: d('Simulace: dvacet lodí, z toho čtyři dreadnoughty třídy Toledo. Za stěnou zásobovací základna.', 'A simulation: twenty ships, four of them Toledo-class dreadnoughts. A supply base lies behind the wall.'),
  mission12: d('Pirátský křižník Kraken a jeho šalupy se schovávají v poli asteroidů.', 'The pirate cruiser Kraken and her sloops hide in the asteroid field.'),
  mission13: d('Imperiální blokáda osady Almadén. Bez klínu tě hlídka uvidí až pod 2,5 mil. km.', 'An Imperial blockade of Almadén. Without a wedge a picket sees you only under 2.5 M km.'),
  mission14: d('Čtyři nákladní lodě. Jedna z nich je ozbrojená a neřekne ti která.', 'Four freighters. One of them is armed and will not tell you which.'),
  mission15: d('Odposlechová stanice, která se tváří jako vrak. Pro záznamy si přiletí kurýr.', 'A listening station posing as a wreck. A courier will come for the recordings.'),
  mission16: d('Imperiální eskadra na „cvičení“ u demarkační čáry. Střílet první nesmíš.', 'An Imperial squadron on "exercise" at the demarcation line. You must not fire first.'),
  mission17: d('Tři cizí raketové plošiny v kotvišti a nájezd od hyperlimitu.', 'Three foreign missile pods inside the anchorage and a raid coming from the hyper limit.'),
  mission18: d('Imperiální nájezdníci. Přijdou víckrát a pokaždé odjinud.', 'Imperial raiders. They will come more than once, each time from a different side.'),
  mission19: d('Tři doky a stráže, které se probudí až zblízka. Po útoku přiletí reakční svaz.', 'Three docks and guards that wake only at close range. A reaction force arrives after the attack.'),
  mission20: d('Imperiální stěna o čtyřech lodích, za ní dva tankery.', 'An Imperial wall of four ships, with two tankers behind it.'),
  mission21: d('Předvoj, který je rychlejší než vy. Za ním jde dreadnought.', 'A van that is faster than you are, with a dreadnought behind it.'),
  mission22: d('Bitevní křižníky, které loví konvoje a před bitvou utíkají k hyperlimitu.', 'Battlecruisers that hunt convoys and run for the hyper limit when it comes to a fight.'),
  mission23: d('Pevnost s velkou zásobou protiraket, minové pole, dreadnought a dva křižníky. Vedle stojí civilní doky.', 'A fortress deep in counter-missiles, a minefield, a dreadnought and two cruisers. Civilian docks stand beside it.'),
  mission24: d('Tři strážní lodě u měsíce. Reakční eskadra dorazí asi za osmdesát minut po poplachu.', 'Three guard ships at the moon. A reaction squadron arrives about eighty minutes after the alarm.'),
  mission25: d('IDS Caudillo sám. Na salvu má o dvě rakety víc a něco si nechává v záloze.', 'IDS Caudillo, alone. She fires two more missiles per salvo and keeps something in reserve.'),
  mission26: d('Tři pronásledovatelé v patách přeběhlíka a minové pole před hyperlimitem.', 'Three pursuers behind the defector and a minefield before the hyper limit.'),
  mission27: d('Pětadvacet lodí stěny. Vidět je jich patnáct, zbylých deset vystoupí jinde.', 'Twenty-five ships of the wall. Fifteen are in sight, the other ten will come out elsewhere.'),
  mission28: d('Tři bombardéry s doprovodem, každý nad jednou kolonií.', 'Three bombarding ships with escorts, one above each colony.'),
  mission29: d('Miny, pevnosti Alcázar a Giralda a za nimi poslední stěna junty.', "Mines, the fortresses Alcázar and Giralda, and behind them the junta's last wall."),
  mission30: d('Žádný nepřítel. Tři nákladní lodě ke kontrole.', 'No enemy. Three freighters to inspect.'),
  side01: d('Dva pirátští nájezdníci ženou kurýra Wren.', 'Two pirate raiders are chasing the courier Wren.'),
  side02: d('Pirátský sklad a dvě lehké strážní lodě.', 'A pirate depot and two light guard ships.'),
  side03: d('Hlídka dvou torpédoborců na trase k Cádizu.', 'A picket of two destroyers on the route to Cádiz.'),
}
