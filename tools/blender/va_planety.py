"""Povrchy planet hry Velkoadmirál: stejná panoramatická kamera jako obloha, takže bez švu a bez sevření u pólů.
Zapíše planeta-N.png a planeta-N-mraky.png (bílé mraky na černé = alfa mapa); JPG dělá tools/svet.py.
"""
import bpy, math, os

VEN = globals().get('VEN', r'D:\Data\velkoadmiral')
SIRKA = globals().get('SIRKA', 2048)
g = {'VYBER': [], 'VEN': VEN, 'SIRKA': SIRKA}
exec(open(os.path.join(VEN, 'va_obloha.py'), encoding='utf-8').read(), g)     # pomůcky pro uzly a kamera
Uzly, sc = g['Uzly'], g['sc']
Z = (0.0, 0.0, 1.0)


def lin(h):
    return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4))


def zaklad(jmeno):
    w = bpy.data.worlds.get(jmeno) or bpy.data.worlds.new(jmeno)
    w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); u = Uzly(nt)
    tc = u.uzel('ShaderNodeTexCoord'); d = u.v('NORMALIZE', tc.outputs['Generated'])
    return w, nt, u, d


def hotovo(w, nt, u, barva):
    bg = u.uzel('ShaderNodeBackground'); u.dej(bg.inputs['Color'], barva)
    out = u.uzel('ShaderNodeOutputWorld'); nt.links.new(bg.outputs[0], out.inputs['Surface'])
    return w


def pokriv(u, p, meritko, sila, detail=5):
    q = u.v('SUBTRACT', u.sum(p, meritko, detail, .6, barva=True), (.5, .5, .5))
    return u.v('ADD', p, u.v('SCALE', q, meritko=sila))


def morska():
    w, nt, u, d = zaklad('va-p1')
    p = pokriv(u, u.v('ADD', d, (7.0, 2.0, 5.0)), 2.0, .7)
    vyska = u.sum(p, 1.55, 14, .6)
    sirka = u.m('ABSOLUTE', u.v('DOT_PRODUCT', d, Z))
    pevnina = u.rozsah(vyska, .535, .542)
    more = u.mix(lin('061a33'), lin('0d3a5e'), u.rozsah(vyska, .40, .53))
    more = u.mix(more, lin('1f7d86'), u.rozsah(vyska, .512, .537))             # mělčiny
    vlhko = u.rozsah(u.sum(u.v('ADD', p, (3.0, 3.0, 3.0)), 3.0, 8, .6), .44, .58)
    pas_pousti = u.m('MULTIPLY', u.rozsah(sirka, .12, .3), u.rozsah(sirka, .55, .38))
    zeme = u.mix(lin('2f4a2a'), lin('57703a'), u.rozsah(u.sum(p, 9.0, 6), .4, .62))
    zeme = u.mix(zeme, lin('a98a5a'), u.m('MULTIPLY', pas_pousti, u.m('SUBTRACT', 1.0, vlhko)))
    hory = u.m('SUBTRACT', 1.0, u.m('ABSOLUTE', u.m('SUBTRACT', u.m('MULTIPLY', u.sum(p, 6.0, 10, .62), 2.0), 1.0)))
    hreben = u.m('MULTIPLY', u.m('POWER', hory, 5.0), u.rozsah(vyska, .55, .66))
    zeme = u.mix(zeme, lin('5d5146'), u.m('MINIMUM', u.m('MULTIPLY', hreben, 1.6), 1.0))
    zeme = u.mix(zeme, lin('e8edf0'), u.rozsah(u.m('ADD', vyska, u.m('MULTIPLY', hreben, .06)), .665, .70))
    zeme = u.mix(lin('b8a57c'), zeme, u.rozsah(vyska, .540, .550))             # pobřeží
    barva = u.mix(more, zeme, pevnina)
    cepice = u.rozsah(u.m('ADD', sirka, u.m('MULTIPLY', u.m('SUBTRACT', u.sum(p, 5.0, 9, .65), .5), .55)), .80, .85)
    return hotovo(w, nt, u, u.mix(barva, lin('dfe9ef'), cepice))


def obr():
    w, nt, u, d = zaklad('va-p2')
    z = u.v('DOT_PRODUCT', d, Z)
    # víry: šířka pásu se ohýbá šumem, který je protažený podél rovníku
    p = u.v('ADD', u.v('MULTIPLY', d, (1.0, 1.0, 3.2)), (1.0, 9.0, 4.0))
    p1 = pokriv(u, p, 1.6, .55)
    p2 = pokriv(u, p1, 4.5, .22, 6)
    skvrna_smer = g['smer'](12, -22)
    od = u.v('LENGTH', u.v('MULTIPLY', u.v('SUBTRACT', d, skvrna_smer), (1.0, 1.0, 1.9)))
    skvrna = u.rozsah(od, .27, .10)
    vir = u.m('MULTIPLY', skvrna, u.m('SINE', u.m('MULTIPLY', od, 85.0)))
    sir = u.m('ADD', z, u.m('MULTIPLY', u.m('SUBTRACT', u.sum(p2, 2.0, 9, .62), .5), .26))
    sir = u.m('ADD', sir, u.m('MULTIPLY', vir, .035))
    ramp = u.uzel('ShaderNodeValToRGB'); r = ramp.color_ramp
    pasy = [(0, '2c3a46'), (.09, '4f6167'), (.16, '8b7c6c'), (.22, 'c9b595'), (.28, '8f5a3c'), (.34, 'd8c6a2'), (.40, 'b98a5e'), (.45, 'e9dcc0'),
            (.50, 'c2a57c'), (.56, '7d4632'), (.61, 'caa677'), (.67, 'eadfc6'), (.73, '9a7356'), (.79, 'b9a88c'), (.85, '6c6a66'), (.92, '45545d'), (1, '26333f')]
    r.elements[0].position, r.elements[0].color = 0, (*lin(pasy[0][1]), 1)
    r.elements[1].position, r.elements[1].color = 1, (*lin(pasy[-1][1]), 1)
    for poz, h in pasy[1:-1]:
        e = r.elements.new(poz); e.color = (*lin(h), 1)
    u.dej(ramp.inputs[0], u.m('ADD', u.m('MULTIPLY', sir, .52), .5))
    barva = ramp.outputs[0]
    jemne = u.rozsah(u.sum(u.v('MULTIPLY', p2, (1.0, 1.0, 2.2)), 5.0, 10, .65), .32, .68, .72, 1.22, False)
    barva = u.v('SCALE', barva, meritko=jemne)
    barva = u.mix(barva, lin('a4472c'), u.m('MULTIPLY', skvrna, u.rozsah(u.m('ADD', vir, u.sum(p2, 7.0, 6)), .1, .9, .45, 1.0)))
    bile = u.m('MULTIPLY', u.rozsah(u.sum(u.v('ADD', p2, (5.0, 5.0, 5.0)), 3.6, 8, .6), .60, .72), .6)
    return hotovo(w, nt, u, u.mix(barva, lin('f1ead9'), bile))


def ledova():
    w, nt, u, d = zaklad('va-p3')
    p = pokriv(u, u.v('ADD', d, (2.0, 14.0, 8.0)), 2.4, .5)
    velke = u.sum(p, 1.7, 12, .62)
    barva = u.mix(lin('7b98ad'), lin('dbe6ec'), u.rozsah(velke, .40, .60))
    # holá kamenitá poušť v pásu kolem rovníku
    sirka = u.m('ABSOLUTE', u.v('DOT_PRODUCT', d, Z))
    hola = u.m('MULTIPLY', u.rozsah(u.m('ADD', sirka, u.m('MULTIPLY', u.m('SUBTRACT', u.sum(p, 3.0, 10, .65), .5), 1.1)), .42, .22), u.rozsah(velke, .56, .46))
    kamen = u.mix(lin('5a4a41'), lin('a2846a'), u.rozsah(u.sum(p, 6.0, 10, .65), .38, .64))
    barva = u.mix(barva, kamen, hola)
    # praskliny v ledu: hřebeny šumu ve dvou velikostech
    for meritko, ostrost, sila in ((3.2, 38.0, .75), (8.0, 26.0, .45)):
        q = pokriv(u, p, 3.0, .25)
        h = u.m('SUBTRACT', 1.0, u.m('ABSOLUTE', u.m('SUBTRACT', u.m('MULTIPLY', u.sum(q, meritko, 4, .5), 2.0), 1.0)))
        prask = u.m('MULTIPLY', u.m('POWER', h, ostrost), sila)
        barva = u.mix(barva, lin('27546e'), u.m('MULTIPLY', prask, u.m('SUBTRACT', 1.0, hola)))
    jemne = u.rozsah(u.sum(p, 22.0, 6, .7), .3, .7, .84, 1.12, False)
    return hotovo(w, nt, u, u.v('SCALE', barva, meritko=jemne))


def mraky(seed, hustota):
    w, nt, u, d = zaklad('va-mraky%d' % seed)
    p = u.v('ADD', u.v('MULTIPLY', d, (1.0, 1.0, 1.7)), (seed * 3.7, 1.0, 2.0))
    p1 = pokriv(u, p, 1.5, .9)
    p2 = pokriv(u, p1, 4.0, .25, 7)
    a = u.rozsah(u.sum(p2, 2.0, 14, .66), .50 - hustota, .72)
    b = u.rozsah(u.sum(u.v('ADD', p1, (8.0, 8.0, 8.0)), 1.0, 6, .55), .42, .62)
    m = u.m('MINIMUM', u.m('MULTIPLY', a, u.m('ADD', u.m('MULTIPLY', b, 1.1), .12)), 1.0)
    return hotovo(w, nt, u, u.v('SCALE', (1.0, 1.0, 1.0), meritko=m))


ukoly = [('planeta-1', morska), ('planeta-1-mraky', lambda: mraky(1, .03)), ('planeta-2', obr), ('planeta-3', ledova), ('planeta-3-mraky', lambda: mraky(3, -.02))]
for jmeno, stavba in ukoly:
    sc.world = stavba()
    sc.render.filepath = os.path.join(VEN, jmeno + '.png')
    bpy.ops.render.render(write_still=True, scene=sc.name)
result = 'ok'
