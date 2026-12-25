"""Seznam lodí: jméno modelu → (stavba, seed). Sdílí ho lode.py a mapa.py."""
from avalon import bastion, kuryr, praporec, sokol, vichr, vladar
from imperium import aragon, burgos, cadiz, sevilla, toledo
from ostatni import freighter, korzar, qship, runner, salupa, stanice
from kulisy import krizovatka, lodenice, mina, plosina, tabor, vrak, vrak2, zakladna
from stavby import brana, dul, habitat, kolebka, laborator, pevnost, rafinerie

LODE = {
    'bastion': (bastion, 11), 'vichr': (vichr, 31), 'sokol': (sokol, 32), 'praporec': (praporec, 33), 'vladar': (vladar, 34), 'kuryr': (kuryr, 35),
    'burgos': (burgos, 23), 'cadiz': (cadiz, 41), 'sevilla': (sevilla, 42), 'aragon': (aragon, 43), 'toledo': (toledo, 44),
    'salupa': (salupa, 51), 'korzar': (korzar, 52), 'freighter': (freighter, 61), 'runner': (runner, 62), 'qship': (qship, 63), 'stanice': (stanice, 71),
}
# nejsou to lodě hry: jen rekvizity záběrů (seznam v src/ui/bojkamera/mista.ts)
KULISY = {
    'plosina': (plosina, 81), 'vrak': (vrak, 82), 'vrak2': (vrak2, 83), 'krizovatka': (krizovatka, 84),
    'zakladna': (zakladna, 85), 'lodenice': (lodenice, 86), 'tabor': (tabor, 87), 'mina': (mina, 88),
    'dul': (dul, 91), 'rafinerie': (rafinerie, 92), 'habitat': (habitat, 93), 'laborator': (laborator, 94), 'pevnost': (pevnost, 95), 'kolebka': (kolebka, 96), 'brana': (brana, 97),
}
# větší loď smí mít hrubší síť i práh drobností, jinak by se nevešla do limitu
MERITKO = {'praporec': 1.15, 'vladar': 1.7, 'aragon': 1.5, 'toledo': 2.2, 'freighter': 1.5, 'qship': 1.4, 'stanice': 2.3,
          'vrak': 1.3, 'vrak2': 1.3, 'krizovatka': 6.5, 'zakladna': 2.4, 'lodenice': 2.4, 'tabor': 1.6,
          'dul': 1.6, 'rafinerie': 1.6, 'habitat': 1.8, 'laborator': 1.4, 'pevnost': 1.4, 'kolebka': 2.6, 'brana': 2.4}
ZMENSENI = {'brana': 0.5, 'krizovatka': .33, 'zakladna': .68, 'lodenice': .85, 'tabor': .95}
