"""Pohledy shora pro taktickou mapu: tytéž lodě jako v lode.py, nasvícené a zmenšené.

Obrázek je průhledný, příď míří doprava a střed lodi je ve středu obrázku, takže
mapa nepotřebuje žádná metadata: délku bere z HULL_GEOM a poměr stran z obrázku.
Světlo jde skoro kolmo shora, protože se obrázek na mapě otáčí s lodí; směrový
odlesk podle hvězdy soustavy a barvu strany přidává až src/ui/mapaLode.ts.

Spuštění:  python3 tools/blender/mapa.py public/img/mapa [bastion ...]   (bpy a Pillow)
"""
import math, os, sys
import bpy
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lode_seznam import LODE, MERITKO
from stavebnice import Lod, OKNA, POHON, SACHTA, SVITI, TMA, UZLY, lin
from zapis import slouci

VYSTUP, *VYBER = sys.argv[1:]
os.makedirs(VYSTUP, exist_ok=True)
SIRKA = 320                                    # px na délku lodi; na mapě mívá 30 až 300
SVIT = {OKNA: (1, .8, .5, 1.2), UZLY: (.8, .95, 1, 3), POHON: (.8, .9, 1, 3), SACHTA: (.7, 1, .85, 2.5)}


def material(jmeno, svit=None):
    m = bpy.data.materials.new(jmeno); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']
    if svit:
        b.inputs['Emission Color'].default_value = (*svit[:3], 1); b.inputs['Emission Strength'].default_value = svit[3]; b.inputs['Base Color'].default_value = (0, 0, 0, 1); return m
    a = n.new('ShaderNodeAttribute'); a.attribute_name = 'barva'; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62; b.inputs['Metallic'].default_value = .15; return m


def vyrovnej(o):
    """Stejný jas světlých ploch u všech lodí, ať je na mapě nerozlišuje barva nátěru."""
    r, g, b, a = o.split(); h = Image.merge('RGB', (r, g, b)).convert('L').histogram(a.point(lambda v: 255 if v > 200 else 0)); cil = sum(h) * .9; s = 0
    for i, n in enumerate(h):
        s += n
        if s >= cil: break
    k = min(2.2, 222 / max(1, i)); return Image.merge('RGBA', [c.point(lambda v: min(255, round(v * k))) for c in (r, g, b)] + [a])


for jmeno in VYBER or LODE:
    stavba, seed = LODE[jmeno]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Lod(True, seed); s.meritko = MERITKO.get(jmeno, 1.0); stavba(s); ob, meta = slouci(s, jmeno); me = ob.data
    mat = {None: 0}; me.materials.append(material('trup'))
    for k, v in SVIT.items(): mat[k] = len(me.materials); me.materials.append(material(k, v))
    ca = me.color_attributes.new('barva', 'FLOAT_COLOR', 'CORNER'); dil = me.attributes['dil'].data
    for p in me.polygons:
        druh, barva = meta[dil[p.index].value]; p.material_index = mat.get(druh, 0)
        # tmavé díly se na mapě slévají s pozadím: zvednout, ať drží kresba paluby
        c = [min(1, x * 1.35 + (.02 if druh == TMA else .05)) for x in lin(barva)]
        for li in p.loop_indices: ca.data[li].color = (*c, 1)
    x = max(abs(v.co.x) for v in me.vertices) * 1.01; y = max(abs(v.co.y) for v in me.vertices) * 1.02
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    sc.render.film_transparent = True; sc.render.resolution_x = SIRKA * 2; sc.render.resolution_y = round(SIRKA * 2 * y / x); sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .85, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
    kam = bpy.data.cameras.new('k'); kam.type = 'ORTHO'; kam.ortho_scale = 2 * max(x, y); ko = bpy.data.objects.new('k', kam); ko.location = (0, 0, 60); sc.collection.objects.link(ko); sc.camera = ko
    sl = bpy.data.lights.new('s', 'SUN'); sl.energy = 2.0; sl.angle = .25; so = bpy.data.objects.new('s', sl); so.rotation_euler = (0, -.55, 0); sc.collection.objects.link(so)
    cesta = os.path.join('/tmp', f'mapa-{jmeno}.png'); sc.render.filepath = cesta; bpy.ops.render.render(write_still=True)
    o = Image.open(cesta).convert('RGBA'); o = vyrovnej(o).resize((SIRKA, round(o.height / 2)), Image.LANCZOS); ven = os.path.join(VYSTUP, jmeno + '.webp'); o.save(ven, quality=80, method=6); os.remove(cesta)
    print(f'{jmeno}.webp: {o.width}x{o.height}, {os.path.getsize(ven) / 1000:.1f} kB', flush=True)
