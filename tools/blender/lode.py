"""Modely lodí pro bojovou kameru: postaví je v Blenderu bez okna a uloží jako glb.

Každá loď má dvě verze: zblízka (public/models/<lod>.glb) a zjednodušenou pro
telefon a dálku (<lod>-mala.glb). Stíny v záhybech se pečou do barev vrcholů,
textury pancéřování dodává až hra (src/ui/bojkamera/materialy.ts), takže glb
nese jen geometrii. Formát píšeme ručně kvůli velikosti: kvantované polohy,
normály i UV (KHR_mesh_quantization, three.js ji umí bez dekodéru).

Osy při stavbě: X = příď, Y = levobok, Z = nahoru. V glb je Y nahoru a levobok -Z.
Poměry délky a šířky vycházejí z HULL_GEOM v src/ui/hull3d.ts (obchodníci a stanice
jsou proti mapě zvětšení podle tonáže), počty šachet, protiraket, bodové obrany
a paprsků ze src/data/defs.ts. Dvojice loď/třída je v MODELY v pravidla.ts.

Soubory: stavebnice.py (tvary), avalon.py, imperium.py, ostatni.py (lodě), zapis.py (glb).

Spuštění:  pip install bpy==5.3.0   (Python 3.13)
           python3 tools/blender/lode.py public/models [bastion burgos]
"""
import os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stavebnice import Lod
from zapis import slouci, uloz_glb, zastin
from avalon import bastion, kuryr, praporec, sokol, vichr, vladar
from imperium import aragon, burgos, cadiz, sevilla, toledo
from ostatni import freighter, korzar, qship, runner, salupa, stanice

VYSTUP, *VYBER = sys.argv[1:]
os.makedirs(VYSTUP, exist_ok=True)

LODE = {
    'bastion': (bastion, 11), 'vichr': (vichr, 31), 'sokol': (sokol, 32), 'praporec': (praporec, 33), 'vladar': (vladar, 34), 'kuryr': (kuryr, 35),
    'burgos': (burgos, 23), 'cadiz': (cadiz, 41), 'sevilla': (sevilla, 42), 'aragon': (aragon, 43), 'toledo': (toledo, 44),
    'salupa': (salupa, 51), 'korzar': (korzar, 52), 'freighter': (freighter, 61), 'runner': (runner, 62), 'qship': (qship, 63), 'stanice': (stanice, 71),
}
UCHYTY = ('sachty-l', 'sachty-p', 'cm-l', 'cm-p', 'pdlc-l', 'pdlc-p', 'trysky', 'uzly')
# větší loď smí mít hrubší síť i práh drobností, jinak by se nevešla do limitu
MERITKO = {'praporec': 1.15, 'vladar': 1.7, 'aragon': 1.5, 'toledo': 2.2, 'freighter': 1.5, 'qship': 1.4, 'stanice': 2.3}
for jmeno in VYBER or LODE:
    stavba, seed = LODE[jmeno]
    for blizko in (True, False):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s = Lod(blizko, seed); s.meritko = MERITKO.get(jmeno, 1.0); stavba(s); ob, meta = slouci(s, jmeno)
        for u in UCHYTY: s.body.setdefault(u, [])
        ao = zastin(ob, 2.6, 64 if blizko else 96)
        uloz_glb(os.path.join(VYSTUP, jmeno + ('' if blizko else '-mala') + '.glb'), jmeno, ob, meta, ao, s.body)
