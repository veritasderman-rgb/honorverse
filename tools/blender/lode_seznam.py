"""Seznam lodí: jméno modelu → (stavba, seed). Sdílí ho lode.py a mapa.py."""
from avalon import bastion, kuryr, praporec, sokol, vichr, vladar
from imperium import aragon, burgos, cadiz, sevilla, toledo
from ostatni import freighter, korzar, qship, runner, salupa, stanice
from kulisy import plosina

LODE = {
    'bastion': (bastion, 11), 'vichr': (vichr, 31), 'sokol': (sokol, 32), 'praporec': (praporec, 33), 'vladar': (vladar, 34), 'kuryr': (kuryr, 35),
    'burgos': (burgos, 23), 'cadiz': (cadiz, 41), 'sevilla': (sevilla, 42), 'aragon': (aragon, 43), 'toledo': (toledo, 44),
    'salupa': (salupa, 51), 'korzar': (korzar, 52), 'freighter': (freighter, 61), 'runner': (runner, 62), 'qship': (qship, 63), 'stanice': (stanice, 71),
}
# nejsou to lodě hry: jen rekvizity záběrů (seznam v src/ui/bojkamera/mista.ts)
KULISY = {'plosina': (plosina, 81)}
# větší loď smí mít hrubší síť i práh drobností, jinak by se nevešla do limitu
MERITKO = {'praporec': 1.15, 'vladar': 1.7, 'aragon': 1.5, 'toledo': 2.2, 'freighter': 1.5, 'qship': 1.4, 'stanice': 2.3}
