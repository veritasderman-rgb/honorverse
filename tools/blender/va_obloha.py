"""Mlhoviny hry Velkoadmirál: procedurální svět, panoramatická kamera Cycles.

    g = {'VYBER': [1], 'SIRKA': 1024}; exec(open(r'...va_obloha.py').read(), g)
Zapíše obloha-N.png; hvězdy, zrno a JPG doplní tools/svet.py. Osy: Z nahoru, střed obrazu +Y.
"""
import bpy, math, os
from mathutils import Vector

VEN = globals().get('VEN', r'D:\Data\velkoadmiral')
SIRKA = globals().get('SIRKA', 4096)
VYBER = globals().get('VYBER', [1, 2, 3])

def smer(az, el):
    a, e = math.radians(az), math.radians(el)
    return (math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))

# barvy lineárně: tma, plyn, vlákna, žár, druhý tón
NALADY = {
    1: dict(seed=(3.1, 7.7, 1.9), tma=(.0022, .0046, .0075), plyn=(.004, .05, .056), vlakna=(.035, .25, .21), zar=(.62, .9, .72), druhy=(.006, .018, .07),
            slunce=smer(25, 6), osa=(.25, -.15, 1), meritko=1.35),
    2: dict(seed=(11.3, 2.2, 8.4), tma=(.0062, .0038, .0034), plyn=(.062, .019, .007), vlakna=(.34, .13, .04), zar=(1.0, .72, .38), druhy=(.006, .022, .04),
            slunce=smer(-40, -4), osa=(-.3, .35, 1), meritko=1.6),
    3: dict(seed=(5.9, 13.1, 4.4), tma=(.0026, .0018, .0052), plyn=(.028, .008, .062), vlakna=(.20, .045, .20), zar=(.82, .62, 1.0), druhy=(.05, .006, .022),
            slunce=smer(55, 10), osa=(.45, .2, 1), meritko=1.5),
}


class Uzly:
    def __init__(s, nt):
        s.nt = nt

    def uzel(s, typ, **kw):
        n = s.nt.nodes.new(typ)
        for k, v in kw.items(): setattr(n, k, v)
        return n

    def dej(s, vstup, v):
        if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, vstup)
        else: vstup.default_value = v

    def m(s, op, a, b=None, c=None):
        n = s.uzel('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is not None: s.dej(n.inputs[i], v)
        return n.outputs[0]

    def v(s, op, a, b=None, meritko=None):
        n = s.uzel('ShaderNodeVectorMath', operation=op)
        s.dej(n.inputs[0], a)
        if b is not None: s.dej(n.inputs[1], b)
        if meritko is not None: s.dej(n.inputs['Scale'], meritko)
        return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else n.outputs[0]

    def sum(s, vec, scale, detail=8, hrubost=.55, barva=False):
        n = s.uzel('ShaderNodeTexNoise')
        s.dej(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = hrubost
        return n.outputs[1] if barva else n.outputs[0]

    def rozsah(s, x, a, b, c=0.0, d=1.0, hladce=True):
        n = s.uzel('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP' if hladce else 'LINEAR', clamp=True)
        s.dej(n.inputs[0], x)
        for i, val in enumerate((a, b, c, d)): n.inputs[i + 1].default_value = val
        return n.outputs[0]

    def mix(s, a, b, f):
        """a + (b − a) * f na barvách/vektorech."""
        return s.v('ADD', a, s.v('SCALE', s.v('SUBTRACT', b, a), meritko=f))


def svet(n):
    c = NALADY[n]
    w = bpy.data.worlds.get('va-obloha%d' % n) or bpy.data.worlds.new('va-obloha%d' % n)
    w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); u = Uzly(nt)
    tc = u.uzel('ShaderNodeTexCoord'); d = u.v('NORMALIZE', tc.outputs['Generated'])
    p = u.v('ADD', d, c['seed']); k = c['meritko']
    # dvojité pokřivení prostoru: z kulatých chuchvalců se stanou proudy a záhyby
    q1 = u.v('SUBTRACT', u.sum(p, 1.1 * k, 5, .6, barva=True), (.5, .5, .5))
    p1 = u.v('ADD', p, u.v('SCALE', q1, meritko=.95))
    q2 = u.v('SUBTRACT', u.sum(p1, 2.6 * k, 6, .6, barva=True), (.5, .5, .5))
    p2 = u.v('ADD', p1, u.v('SCALE', q2, meritko=.38))

    # pás mlhoviny kolem nakloněné roviny a jedno jasné ložisko
    osa = Vector(c['osa']).normalized()
    od_pasu = u.m('ABSOLUTE', u.m('ADD', u.v('DOT_PRODUCT', d, tuple(osa)), u.m('MULTIPLY', u.m('SUBTRACT', u.sum(p1, 1.3, 4), .5), .9)))
    pas = u.rozsah(od_pasu, .75, .02)
    ke_slunci = u.v('DOT_PRODUCT', d, c['slunce'])
    okoli = u.m('POWER', u.m('MAXIMUM', ke_slunci, 0.0), 5.0)
    jadro = u.m('POWER', u.m('MAXIMUM', ke_slunci, 0.0), 45.0)

    mraky = u.rozsah(u.sum(p2, 1.7 * k, 12, .62), .40, .74)
    hustota = u.m('MULTIPLY', mraky, u.m('MINIMUM', u.m('ADD', u.m('ADD', u.m('MULTIPLY', pas, .85), u.m('MULTIPLY', okoli, .7)), .14), 1.0))
    # velké prázdnoty: mlhovina má tvar, mezi oblaky je čisté tmavé nebe
    velke = u.rozsah(u.sum(u.v('ADD', p1, (2.0, 8.0, 5.0)), .85 * k, 3, .5), .42, .60)
    hustota = u.m('MULTIPLY', hustota, u.m('MINIMUM', u.m('ADD', u.m('ADD', u.m('MULTIPLY', velke, 1.15), .12), okoli), 1.25))
    druhy_maska = u.m('SUBTRACT', 1.15, velke)
    hrb = u.m('SUBTRACT', 1.0, u.m('ABSOLUTE', u.m('SUBTRACT', u.m('MULTIPLY', u.sum(p2, 3.1 * k, 10, .6), 2.0), 1.0)))
    vlakna = u.m('MULTIPLY', u.m('POWER', hrb, 9.0), u.rozsah(u.sum(p1, 2.2 * k, 5), .42, .68))
    druhy = u.rozsah(u.sum(u.v('ADD', p1, (4.0, 1.0, 9.0)), 1.5 * k, 9, .6), .48, .75)
    prach = u.rozsah(u.sum(u.v('ADD', p2, (9.0, 3.0, 2.0)), 2.4 * k, 11, .66), .47, .63)
    jemne = u.rozsah(u.sum(p2, 14.0, 6, .7), .3, .72, .72, 1.25, False)

    barva = u.mix(c['tma'], c['plyn'], u.m('MINIMUM', u.m('MULTIPLY', hustota, 1.35), 1.0))
    barva = u.v('ADD', barva, u.v('SCALE', c['druhy'], meritko=u.m('MULTIPLY', u.m('MULTIPLY', druhy, druhy_maska), u.m('SUBTRACT', 1.0, u.m('MULTIPLY', hustota, .6)))))
    barva = u.v('ADD', barva, u.v('SCALE', c['vlakna'], meritko=u.m('MULTIPLY', vlakna, u.m('ADD', u.m('MULTIPLY', hustota, 1.25), u.m('MULTIPLY', okoli, .25)))))
    svit = u.m('POWER', u.m('MULTIPLY', hustota, u.m('ADD', okoli, u.m('MULTIPLY', pas, .12))), 1.8)
    barva = u.v('ADD', barva, u.v('SCALE', c['vlakna'], meritko=u.m('MULTIPLY', svit, .75)))
    barva = u.v('SCALE', barva, meritko=jemne)
    # tmavé prachové pruhy přes světlá místa
    barva = u.mix(barva, c['tma'], u.m('MULTIPLY', prach, .86))
    # jediné nejjasnější místo: žár za plynem
    zar = u.m('MULTIPLY', jadro, u.m('ADD', u.m('MULTIPLY', mraky, .65), .12))
    zar = u.m('MULTIPLY', zar, u.m('SUBTRACT', 1.0, u.m('MULTIPLY', prach, .8)))
    barva = u.v('ADD', barva, u.v('SCALE', c['zar'], meritko=u.m('MULTIPLY', zar, .62)))
    # pod obzorem klidněji, ať jsou lodě čitelné
    dole = u.rozsah(u.v('DOT_PRODUCT', d, (0.0, 0.0, 1.0)), -.75, .05, .6, 1.0)
    barva = u.v('SCALE', barva, meritko=dole)

    bg = u.uzel('ShaderNodeBackground'); u.dej(bg.inputs['Color'], barva)
    out = u.uzel('ShaderNodeOutputWorld'); nt.links.new(bg.outputs[0], out.inputs['Surface'])
    return w


sc = bpy.data.scenes.get('Velkoadmiral-svet') or bpy.data.scenes.new('Velkoadmiral-svet')
kam = bpy.data.objects.get('va-pano')
if kam is None:
    cam = bpy.data.cameras.new('va-pano'); kam = bpy.data.objects.new('va-pano', cam); sc.collection.objects.link(kam)
kam.data.type = 'PANO'; kam.data.panorama_type = 'EQUIRECTANGULAR'; kam.rotation_euler = (math.pi / 2, 0, 0); sc.camera = kam
sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 12; sc.cycles.use_denoising = False
sc.cycles.filter_width = 1.2
sc.render.resolution_x = SIRKA; sc.render.resolution_y = SIRKA // 2; sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.dither_intensity = 1.0
sc.view_settings.view_transform = 'Standard'
for n in VYBER:
    sc.world = svet(n)
    sc.render.filepath = os.path.join(VEN, 'obloha-%d.png' % n)
    bpy.ops.render.render(write_still=True, scene=sc.name)
result = 'ok'
