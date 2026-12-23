"""Asteroidy pro bojovou kameru z cizího modelu (CC BY 4.0, viz docs/ZASLUHY.md).

Zdrojový soubor v repozitáři není. Skript z něj vybere pět tvarů, srovná je na
poloměr 1 se středem v těžišti, zjednoduší síť, zmenší textury a uloží jeden glb
o pěti meshích „kamen0“ až „kamen4“. Barvu podle místa dodává až hra.

Spuštění:  python3 -I tools/blender/asteroidy.py <zdroj.glb> public/models
"""
import os, sys
import bpy

ZDROJ, VYSTUP = sys.argv[1:3]
VYBER = ('no_1_', 'no_3_', 'no_9_', 'no_8_', 'no_10_')      # kulatý, hranatý, dlouhý, s kráterem, úlomek

for pripona, tvar, tex, kvalita in (('', .8, 1024, 78), ('-mala', .16, 384, 62)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(ZDROJ))
    lode = [next(o for o in bpy.data.objects if o.type == 'MESH' and v in o.name) for v in VYBER]
    for i, o in enumerate(lode):
        o.parent = None
        bpy.context.view_layer.objects.active = o
        for x in bpy.data.objects: x.select_set(x is o)
        o.modifiers.new('m', 'DECIMATE').ratio = tvar
        bpy.ops.object.modifier_apply(modifier='m')
        v = o.data.vertices; n = len(v)
        stred = [sum(q.co[k] for q in v) / n for k in range(3)]
        r = max(sum((q.co[k] - stred[k]) ** 2 for k in range(3)) ** .5 for q in v)
        for q in v: q.co = [(q.co[k] - stred[k]) / r for k in range(3)]
        o.matrix_world.identity(); o.location = (0, 0, 0); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1)
        o.name = o.data.name = f'kamen{i}'
    for o in list(bpy.data.objects):
        if o not in lode: bpy.data.objects.remove(o)
    m = lode[0].data.materials[0]; m.name = 'kamen'; bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for vstup in ('Roughness', 'Metallic') + (('Normal',) if pripona else ()):
        for l in list(bsdf.inputs[vstup].links): m.node_tree.links.remove(l)
    for g in [n for n in m.node_tree.nodes if n.type == 'GROUP']: m.node_tree.nodes.remove(g)      # zapečené stínění: svítí se jinak
    bsdf.inputs['Roughness'].default_value = .95; bsdf.inputs['Metallic'].default_value = 0
    for im in bpy.data.images:
        normala = im.colorspace_settings.name != 'sRGB'
        n = min(im.size[0], tex // 2 if normala else tex)
        if n and im.size[0] > n: im.scale(n, n)
    cesta = os.path.join(VYSTUP, f'asteroidy{pripona}.glb')
    bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_image_format='JPEG', export_image_quality=kvalita,
                              export_animations=False, export_yup=True, export_tangents=False, export_extras=False)
    print(os.path.basename(cesta), sum(len(o.data.polygons) for o in lode), 'trojúhelníků', os.path.getsize(cesta) // 1000, 'kB')
