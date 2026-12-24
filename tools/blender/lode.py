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

Soubory: stavebnice.py (tvary), avalon.py, imperium.py, ostatni.py (lodě), kulisy.py (prostředí a plošiny), stavby.py (Dobývání Pomezí), lode_seznam.py (seznam), zapis.py (glb).
Obrázky pro taktickou mapu z týchž modelů dělá mapa.py.

Spuštění:  pip install bpy==5.3.0   (Python 3.13)
           python3 tools/blender/lode.py public/models [bastion burgos]
"""
import os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stavebnice import Lod
from zapis import slouci, uloz_glb, zastin
from lode_seznam import KULISY, LODE, MERITKO, ZMENSENI

VYSTUP, *VYBER = sys.argv[1:]
os.makedirs(VYSTUP, exist_ok=True)

UCHYTY = ('sachty-l', 'sachty-p', 'cm-l', 'cm-p', 'pdlc-l', 'pdlc-p', 'trysky', 'uzly')
VSE = {**LODE, **KULISY}
for jmeno in VYBER or VSE:
    stavba, seed = VSE[jmeno]
    for blizko in (True, False):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s = Lod(blizko, seed); s.meritko = MERITKO.get(jmeno, 1.0); stavba(s); ob, meta = slouci(s, jmeno)
        for u in UCHYTY: s.body.setdefault(u, [])
        ao = zastin(ob, 2.6, 64 if blizko else 96)
        # UV jsou 16bitové a končí na 32 jednotkách: větší kulisa se uloží zmenšená, hra ji zase zvětší
        for v in ob.data.vertices: v.co *= ZMENSENI.get(jmeno, 1.0)
        uloz_glb(os.path.join(VYSTUP, jmeno + ('' if blizko else '-mala') + '.glb'), jmeno, ob, meta, ao, s.body)
