"""Karty tříd (public/img/ship-*.png): nové lodě vyfocené v Cycles proti planetě.

Do složky K dej glb z public/models a velké textury z public/img/povrch; karty se uloží tamtéž jako k-<loď>.png.
Vznikly na grafické kartě (RTX, asi 5 s na obrázek). Skript pracuje ve vlastní scéně WOB.

Spuštění:  blender -b -P tools/blender/karty.py -- <složka K> [sokol toledo ...]
"""
import bpy, math, os, sys
from mathutils import Vector
K, *VYBER = sys.argv[sys.argv.index('--') + 1:]
OCEL, CERN, LAK, RUDE = (.62, .70, .80), (.74, .77, .82), (.78, .80, .84), (1, .85, .7)
# loď: (povrch, směr kamery, nátěr, jas, planeta, hvězda, odstup)
KARTY = {
    'sokol': ('avalon', (1, 1.2, .5), OCEL, 1.5, (.10, .18, .32), (1, .93, .82), 1.02),
    'praporec': ('avalon', (1.1, .95, .55), OCEL, 1.5, (.06, .14, .28), (1, .93, .82), 1.08),
    'vladar': ('avalon', (1, 1.05, .42), OCEL, 1.5, (.06, .14, .30), (1, .93, .82), 1.02),
    'burgos': ('imperium', (1, 1.2, .28), CERN, 1.7, (.34, .12, .05), RUDE, 1.02),
    'aragon': ('imperium', (1, 1.15, .4), CERN, 1.7, (.30, .18, .09), RUDE, 1.12),
    'toledo': ('imperium', (1.15, .9, .42), CERN, 1.7, (.32, .08, .05), RUDE, 1.05),
    'runner': ('civil', (1, 1.2, .42), LAK, 1.25, (.07, .2, .2), (1, .93, .82), 1.12),
}
SVETLA = {
    'avalon': dict(okna=((1, .8, .52), 5), uzly=((.35, .7, 1), 9), pohon=((.4, .72, 1), 28), sachta=((1, .22, .1), 6), svetla=((1, .12, .05), 14)),
    'imperium': dict(okna=((1, .35, .12), 4), uzly=((1, .25, .08), 7), pohon=((1, .42, .15), 24), sachta=((1, .1, .03), 8), svetla=((1, .06, .02), 16)),
    'civil': dict(okna=((1, .8, .52), 5), uzly=((1, .85, .6), 6), pohon=((.55, .8, 1), 24), sachta=((1, .6, .2), 5), svetla=((1, .12, .05), 12)),
}


def material(jmeno):
    m = bpy.data.materials.new('WOB-' + jmeno); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def nasob(N, L, a, b, rezim='MULTIPLY'):
    x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = rezim; x.inputs[0].default_value = 1; L.new(a, x.inputs[6])
    if hasattr(b, 'node'): L.new(b, x.inputs[7])
    else: x.inputs[7].default_value = (*b, 1)
    return x.outputs[2]


def plech(styl, nater, jas):
    m, N, L, b = material(styl); mp = N.new('ShaderNodeMapping'); k = 1 / (1024 * (10 if styl == 'avalon' else 13)); mp.inputs['Scale'].default_value = (k, k, 1)
    L.new(N.new('ShaderNodeUVMap').outputs[0], mp.inputs[0])
    def t(druh):
        n = N.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(K, f'{styl}-{druh}.webp'), check_existing=True)
        n.image.colorspace_settings.name = 'sRGB' if druh == 'barva' else 'Non-Color'; L.new(mp.outputs[0], n.inputs[0]); return n.outputs[0]
    v = N.new('ShaderNodeVertexColor'); v.layer_name = 'Color'
    L.new(nasob(N, L, nasob(N, L, t('barva'), v.outputs[0]), [c * jas for c in nater]), b.inputs['Base Color'])
    s = N.new('ShaderNodeSeparateColor'); L.new(t('hmota'), s.inputs[0]); L.new(s.outputs[1], b.inputs['Roughness'])
    kov = N.new('ShaderNodeMath'); kov.operation = 'MULTIPLY'; kov.inputs[1].default_value = .55; L.new(s.outputs[2], kov.inputs[0]); L.new(kov.outputs[0], b.inputs['Metallic'])
    n = N.new('ShaderNodeNormalMap'); n.inputs[0].default_value = .8; L.new(t('normala'), n.inputs[1]); L.new(n.outputs[0], b.inputs['Normal']); return m


def prechod(N, L, zdroj, a, b, od, do):
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = od, do; e[0].color, e[1].color = (*a, 1), (*b, 1); L.new(zdroj, r.inputs[0]); return r.outputs[0]


def slunce(sc, sila, barva, odkud):
    l = bpy.data.lights.new('WOB', 'SUN'); l.energy, l.color, l.angle = sila, barva, .01
    o = bpy.data.objects.new('WOB', l); o.rotation_euler = (-Vector(odkud)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)


def karta(lod):
    styl, smer, nater, jas, planeta, hvezda, odstup = KARTY[lod]
    sc = bpy.data.scenes.get('WOB') or bpy.data.scenes.new('WOB'); bpy.context.window.scene = sc
    for o in list(sc.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(K, lod + '.glb')); trupy = [o for o in sc.collection.objects if o.type == 'MESH']
    mats = {'trup': plech(styl, nater, jas)}
    m, N, L, b = material('tma'); v = N.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; L.new(v.outputs[0], b.inputs['Base Color']); b.inputs['Metallic'].default_value = .6; b.inputs['Roughness'].default_value = .45; mats['tma'] = m
    for jm, (c, s) in SVETLA[styl].items():
        m, N, L, b = material(jm); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = s; mats[jm] = m
    for o in trupy:
        for sl in o.material_slots: sl.material = mats.get(sl.material.name.split('.')[0], mats['trup'])
    bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in trupy for c in o.bound_box]; mn, mx = (Vector([f(p[i] for p in P) for i in range(3)]) for f in (min, max)); stred, D = (mn + mx) / 2, (mx - mn).length
    v = Vector(smer).normalized(); q = (-v).to_track_quat('-Z', 'Y'); k = bpy.data.cameras.new('WOB'); k.lens, k.clip_end = 62, 5000
    ko = bpy.data.objects.new('WOB', k); ko.location = stred + v * D * 1.5 * odstup; ko.rotation_euler = q.to_euler(); sc.collection.objects.link(ko); sc.camera = ko
    slunce(sc, 4.6, hvezda, (.9, .35, .75)); slunce(sc, 3.2, (.45, .65, 1), (-.6, -.9, .25))
    # obloha: mlhovina a hvězdy
    w = bpy.data.worlds.new('WOB'); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; g = N.new('ShaderNodeTexCoord').outputs['Generated']
    sum_ = N.new('ShaderNodeTexNoise'); sum_.inputs['Scale'].default_value = 1.6; sum_.inputs['Detail'].default_value = 8; L.new(g, sum_.inputs[0])
    mlha = prechod(N, L, sum_.outputs[0], (.0015, .002, .004), [x * .35 + .004 for x in planeta], .42, .78)
    vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 260; L.new(g, vo.inputs[0])
    mat = []
    for op, vstup, h in (('LESS_THAN', vo.outputs['Distance'], .055), ('POWER', vo.outputs['Color'], 6), ('MULTIPLY', None, 0)):
        n = N.new('ShaderNodeMath'); n.operation = op; n.inputs[1].default_value = h; mat.append(n)
        if vstup: L.new(vstup, n.inputs[0])
    L.new(mat[0].outputs[0], mat[2].inputs[0]); L.new(mat[1].outputs[0], mat[2].inputs[1]); L.new(nasob(N, L, mlha, mat[2].outputs[0], 'ADD'), N['Background'].inputs[0]); N['Background'].inputs[1].default_value = 1
    # planeta s tenkou atmosférou
    vpravo, nahoru = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=80, radius=D * 6, location=stred - v * D * 7 + vpravo * D * 1.6 - nahoru * D * 7.1); koule = bpy.context.object; bpy.ops.object.shade_smooth()
    m, N, L, b = material('planeta'); n = N.new('ShaderNodeTexNoise'); L.new(N.new('ShaderNodeTexCoord').outputs['Generated'], n.inputs[0])
    for jm, h in (('Scale', 3.2), ('Detail', 14), ('Distortion', .6)): n.inputs[jm].default_value = h
    L.new(prechod(N, L, n.outputs[0], [x * .12 for x in planeta], [x * .9 for x in planeta], .4, .68), b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1
    f = N.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .3; e = N.new('ShaderNodeMath'); e.operation = 'POWER'; e.inputs[1].default_value = 14; L.new(f.outputs['Facing'], e.inputs[0]); L.new(e.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (.3, .55, 1, 1); koule.data.materials.append(m)
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples, sc.cycles.use_denoising = 200, True; r.resolution_x, r.resolution_y, r.resolution_percentage = 1024, 683, 100
    if bpy.context.preferences.addons['cycles'].preferences.compute_device_type != 'NONE': sc.cycles.device = 'GPU'
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .35
    r.image_settings.file_format = 'PNG'; r.filepath = os.path.join(K, f'k-{lod}.png'); bpy.ops.render.render(write_still=True, scene=sc.name)


for lod in VYBER or KARTY: karta(lod)
