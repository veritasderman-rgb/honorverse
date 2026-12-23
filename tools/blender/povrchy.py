"""Povrchy lodí pro bojovou kameru: navazující dlaždice ze skutečné 3D geometrie.

Pro každý styl (avalon, imperium, civil) postaví kus pláště o straně STRANA
(kolik jednotek lodi pokryje, určuje DLAZDICE v materialy.ts), obloží ho vlastními kopiemi (proto stíny i hrany navazují přes
okraj), vyfotí kolmo shora a složí tři mapy:
  <styl>-barva.webp    světlost plechu se zastíněním spár; násobí barvy z modelu
  <styl>-normala.webp  normála (OpenGL, +Y nahoru)
  <styl>-hmota.webp    R = velké skvrny špíny a rzi, G = drsnost, B = kovovost
a jejich poloviční verze (<styl>-*-mala.webp) pro telefon.
V obraze je vodorovně podélná osa lodi, svisle nahoru. Čte je src/ui/bojkamera/materialy.ts.

Spuštění:  pip install bpy==5.3.0 numpy pillow   (Python 3.13)
           python3 tools/blender/povrchy.py public/img/povrch [avalon imperium civil]
"""
import math, os, random, sys, tempfile, time
import bpy, bmesh
import numpy as np
from mathutils import Vector
from PIL import Image

STRANA = 16.0            # strana kusu pláště v jednotkách stavby
N, NAD = 1024, 2         # rozlišení a kolikrát větší se renderuje
PLECH, HLOUBKA, KOV, TMAVY = 0, 1, 2, 3


# ---- geometrie ----

class Plast:
    def __init__(s, seed):
        s.r = random.Random(seed); s.bm = bmesh.new()
        s.ton = s.bm.faces.layers.float.new('ton'); s.druh = s.bm.faces.layers.float.new('druh')

    def plocha(s, v, ton, druh):
        f = s.bm.faces.new(v); f[s.ton] = ton; f[s.druh] = druh; return f

    def deska(s, obrys, dno, vrch, zkos, ton=.5, druh=PLECH):
        """Hranol nad konvexním obrysem; `vrch` je výška, nebo funkce (x, y) → výška. Hrana je zkosená."""
        z = vrch if callable(vrch) else (lambda x, y: vrch)
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(obrys, obrys[1:] + obrys[:1])) < 0: obrys = obrys[::-1]
        uvnitr = zmensi(obrys, zkos)
        a, b, c = ([s.bm.verts.new((x, y, h(x, y))) for x, y in o] for o, h in
                   ((obrys, lambda x, y: dno), (obrys, lambda x, y: z(x, y) - zkos), (uvnitr, z)))
        n = len(obrys); s.plocha(c, ton, druh)
        for i in range(n):
            j = (i + 1) % n; s.plocha((a[i], a[j], b[j], b[i]), ton, druh); s.plocha((b[i], b[j], c[j], c[i]), ton, druh)

    def dno(s, z):
        """Podklad pod deskami: spára a seříznutý roh mají mělké dno, ne černou díru."""
        s.plocha([s.bm.verts.new((x, y, z)) for x, y in ctver(0, 0, STRANA, STRANA)], .35, PLECH)

    def cocka(s, x, y, z, r, vyska, ton=.5, druh=PLECH, n=10, kruhu=3, pomer=1.0):
        """Vypouklá hlava nýtu nebo kapka sváru."""
        pred = None
        for k in range(kruhu):
            u = k / kruhu * math.pi / 2
            kruh = [s.bm.verts.new((x + r * pomer * math.cos(u) * math.cos(a), y + r * math.cos(u) * math.sin(a), z + vyska * math.sin(u)))
                    for a in (i * 2 * math.pi / n for i in range(n))]
            if pred: [s.plocha((pred[i], pred[(i + 1) % n], kruh[(i + 1) % n], kruh[i]), ton, druh) for i in range(n)]
            pred = kruh
        s.plocha(pred, ton, druh)

    def trubka(s, x0, x1, y, z, r, ton=.5, druh=KOV, n=8):
        a, b = ([s.bm.verts.new((x, y + r * math.cos(i * math.pi / n), z + r * math.sin(i * math.pi / n))) for i in range(n + 1)] for x in (x0, x1))
        for i in range(n): s.plocha((a[i], b[i], b[i + 1], a[i + 1]), ton, druh)

    # ---- drobné díly na desce ----

    def ram(s, x0, y0, x1, y1, z, t, vys, zkos, ton=.5, druh=PLECH):
        for o in ((x0, y0, x1, y0 + t), (x0, y1 - t, x1, y1), (x0, y0 + t * .6, x0 + t, y1 - t * .6), (x1 - t, y0 + t * .6, x1, y1 - t * .6)):
            s.deska(ctver(*o), z - .02, z + vys, zkos, ton, druh)

    def mrizka(s, x0, y0, x1, y1, z, svisle=False):
        """Větrací mřížka: rám, tmavé dno a šikmé lamely."""
        s.ram(x0, y0, x1, y1, z, .05, .05, .015, .45)
        s.deska(ctver(x0 + .04, y0 + .04, x1 - .04, y1 - .04), z - .02, z + .004, .001, .5, HLOUBKA)
        d, k = ((x0, x1), (y0, y1)) if svisle else ((y0, y1), (x0, x1))
        for i in range(max(2, int((d[1] - d[0] - .1) / .1))):
            q = d[0] + .09 + i * .1; o = (q, k[0] + .05, q + .05, k[1] - .05) if svisle else (k[0] + .05, q, k[1] - .05, q + .05)
            s.deska(ctver(*o), z - .01, z + .038, .012, .4)

    def poklop(s, x0, y0, x1, y1, z, sroub=.035):
        """Servisní poklop: zapuštěná spára, zkosené víko, šrouby a madlo."""
        s.deska(ctver(x0, y0, x1, y1), z - .02, z + .006, .002, .5, HLOUBKA)
        v = .05; o = [(x0 + v, y0 + v + .1), (x0 + v + .1, y0 + v), (x1 - v - .1, y0 + v), (x1 - v, y0 + v + .1), (x1 - v, y1 - v - .1), (x1 - v - .1, y1 - v), (x0 + v + .1, y1 - v), (x0 + v, y1 - v - .1)]
        s.deska(o, z, z + .045, .022, .5 + s.r.uniform(-.3, .3))
        for a in (x0 + .17, x1 - .17):
            for b in (y0 + .17, y1 - .17): s.cocka(a, b, z + .044, sroub, .016, .7, KOV, 8, 2)
        if x1 - x0 > .8: s.deska(ctver((x0 + x1) / 2 - .13, (y0 + y1) / 2 - .035, (x0 + x1) / 2 + .13, (y0 + y1) / 2 + .035), z + .04, z + .085, .015, .3, TMAVY)

    def zlab(s, x0, x1, y0, y1, z, hustota):
        """Pás odkrytých rozvodů: trubky, skřínky, příčky. Sem patří drobnosti, okolí zůstává klidné."""
        s.deska(ctver(x0, y0, x1, y1), z - .3, z - .07, .001, .5, HLOUBKA)
        y = y0 + .08
        while y < y1 - .08:
            r = s.r.uniform(.025, .06); s.trubka(x0, x1, y, z - .07, r, s.r.uniform(.2, .8), s.r.choice((KOV, TMAVY, TMAVY))); y += 2 * r + s.r.uniform(.02, .09)
        x = x0
        while x < x1 - .5:
            d = s.r.uniform(.15, .8)
            if s.r.random() < hustota:
                a = s.r.uniform(y0, (y0 + y1) / 2); s.deska(ctver(x, a, x + d, min(y1, a + s.r.uniform(.2, .6) * (y1 - y0))), z - .2, z + s.r.uniform(-.02, .05), .02, s.r.uniform(.2, .8), s.r.choice((PLECH, PLECH, TMAVY)))
            x += d + s.r.uniform(.05, .5)


def ctver(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def zmensi(o, d):
    """Konvexní obrys proti směru hodin posunutý o d dovnitř."""
    n = len(o); ven = []
    for i in range(n):
        p, q, t = Vector(o[i - 1]), Vector(o[i]), Vector(o[(i + 1) % n]); a, b = (q - p).normalized(), (t - q).normalized()
        na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x)); ven.append(tuple(q + (na + nb) * (d / max(.2, 1 + na.dot(nb)))))
    return ven


def rozdel(r, celek, mn, mx):
    """Náhodné dílky v mezích mn–mx, dohromady přesně `celek`."""
    d = []
    while sum(d) < celek - mn: d.append(r.uniform(mn, mx))
    return [x * celek / sum(d) for x in d]


def srez(r, x0, y0, x1, y1, c, sance=.35):
    """Obdélník, kterému občas chybí roh: přesné desky do sebe zapadají šikmo."""
    o = []
    for (x, y), (a, b) in zip(ctver(x0, y0, x1, y1), ((1, 1), (-1, 1), (-1, -1), (1, -1))):
        if r.random() < sance:
            p, q = (x + a * c, y), (x, y + b * c); o += [q, p] if a * b > 0 else [p, q]
        else: o.append((x, y))
    return o


def avalon(s):
    r = s.r; D = STRANA; y = 0.0; s.dno(-.075)
    vysky = [1.5, .5, 1.1, .32, 1.9, .75, .42, 1.35, .6, 1.7, .34, 1.0, .85, 1.45, .55, 1.2]; k = D / sum(vysky)
    for i, h in enumerate(v * k for v in vysky):
        x = r.uniform(0, 4)
        if i in (3, 10):           # dva pásy rozvodů, jinak klid
            kon = x + D
            while x < kon - .1:
                d = min(kon - x, r.uniform(1.6, 4.5)); d = kon - x if kon - x - d < 1.2 else d
                if r.random() < .6: s.zlab(x, x + d, y, y + h, 0, .55)
                else: s.deska(ctver(x + .02, y + .02, x + d - .02, y + h - .02), -.3, .0, .02, r.random())
                x += d
        else:
            for d in rozdel(r, D, 2.2 if h < .8 else 2.6, 6.8):
                z = r.choice((0, 0, .018, .035)); g = .016
                pul = h > 1.05 and r.random() < .55
                casti = [(y, y + h)] if not pul else [(y, y + h * .38), (y + h * .38, y + h)]
                for a, b in casti:
                    e = [x, x + d] if b - a > .6 or r.random() < .5 else [x, x + d * r.uniform(.3, .7), x + d]
                    for p, q in zip(e, e[1:]): s.deska(srez(r, p + g, a + g, q - g, b - g, min(.22, (b - a) * .35), .16), -.3, z, .016, r.random())
                a, b = casti[-1]; w = b - a; u = r.random()
                if w > .7 and d > 2.6:
                    m = x + r.uniform(.3, d - 1.9)
                    if u < .22: s.poklop(m, a + w * .2, m + min(1.3, w * 1.1), b - w * .2, z)
                    elif u < .36: s.mrizka(m, a + w * .25, m + r.uniform(.7, 1.5), b - w * .25, z)
                    elif u < .5: s.deska(srez(r, m, a + w * .16, m + r.uniform(1, 1.6), b - w * .16, .16, .6), z - .02, z + .05, .03, r.random())
                    elif u < .6: [s.deska(ctver(m + j * .2, a + w * .3, m + j * .2 + .1, b - w * .3), z - .02, z + .03, .014, .3, TMAVY) for j in range(r.randint(3, 6))]
                x += d
        y += h


def imperium(s):
    r = s.r; D = STRANA; y = 0.0; s.dno(-.16); vysky = [2.7, 1.5, 3.1, 2.0, 1.25, 2.9, 2.55]; k = D / sum(vysky)
    for i, h in enumerate(v * k for v in vysky):
        x = r.uniform(0, 5)
        for d in rozdel(r, D, 3.0, 7.2):
            zdvih = r.uniform(.12, .2); zak = r.uniform(-.03, .03)
            # deska se dole zvedá přes sousedku pod sebou a nahoře se zasouvá pod další
            def z(px, py, y=y, h=h, zdvih=zdvih, zak=zak): return zak + zdvih * (1 - (py - y) / h) ** 1.0
            dily = [(x, x + d, y - .06, y + h + .1)]
            if h > 2.4 and d > 3.4 and r.random() < .55: m = x + d * r.uniform(.35, .65); dily = [(x, m, y - .06, y + h + .1), (m, x + d, y - .06, y + h + .1)]
            for a, b, c, e in dily:
                s.deska(srez(r, a + .02, c, b - .02, e, .4, .12), -.4, z, .045, r.random())
                n = max(2, int((b - a - .3) / .42))
                if r.random() < .7:
                    for j in range(n + 1): q = a + .16 + (b - a - .32) * j / n; s.cocka(q, y + .13, z(q, y + .13) - .004, .062, .045, .5, PLECH, 10, 3)
                if r.random() < .6:                                      # svislý svár na styku
                    q = y + .08; 
                    while q < y + h - .05: s.cocka(b + r.uniform(-.012, .012), q, z(b, q) - .035, .058, .065, .62, KOV, 8, 3, r.uniform(.85, 1.15)); q += .068
            u = r.random(); m = x + r.uniform(.4, max(.5, d - 2.0)); w = r.uniform(.9, 1.6); a = y + h * .3; e = min(y + h * .82, a + r.uniform(.8, 1.4))
            if u < .3:                                                     # přivařená záplata
                s.deska(srez(r, m, a, m + w, e, .2, .5), -.1, lambda px, py, z=z: z(px, py) + .075, .035, r.random())
                for j in range(int(w / .07)): s.cocka(m + j * .07, a - .01, z(m, a) - .01, .05, .06, .6, KOV, 8, 2)
                for j in range(int((e - a) / .07)): [s.cocka(q, a + j * .07, z(q, a + j * .07) - .01, .05, .06, .6, KOV, 8, 2) for q in (m, m + w)]
            elif u < .42:
                zz = z(m, a); s.ram(m, a, m + w, e, zz, .12, .1, .03, .4); s.deska(ctver(m + .1, a + .1, m + w - .1, e - .1), zz - .1, zz + .01, .001, .5, HLOUBKA)
                for j in range(int((w - .3) / .2)): s.deska(ctver(m + .17 + j * .2, a + .1, m + .27 + j * .2, e - .1), zz, zz + .06, .025, .4, TMAVY)
            elif u < .55:                                                  # žebro přes desku
                s.deska(ctver(x + .15, a, x + d - .15, a + .2), -.05, lambda px, py, z=z: z(px, py) + .11, .05, r.random())
            x += d
        y += h


def civil(s):
    r = s.r; D = STRANA; y = 0.0; s.dno(-.1); vysky = [2.6, .5, 2.5, 2.9, 2.0, .45, 2.45, 2.6]; k = D / sum(vysky)
    for i, h in enumerate(v * k for v in vysky):
        x = r.uniform(0, 5)
        for d in rozdel(r, D, 2.6, 5.8):
            if h > 1 and r.random() < .24:                              # vlnitý plech v rámu, jako bok kontejneru
                s.deska(ctver(x + .01, y + .01, x + d - .01, y + h - .01), -.4, -.088, .001, .5)
                s.ram(x + .015, y + .015, x + d - .015, y + h - .015, -.08, .13, .1, .025, .5)
                n = round((d - .3) / .36); q = (d - .3) / n
                for j in range(n):
                    a = x + .15 + j * q; o = ctver(a + q * .12, y + .12, a + q * .72, y + h - .12); s.deska(o, -.2, -.02, .06, .5)
            else:
                z = r.choice((0, .012, .025)); g = .012; s.deska(ctver(x + g, y + g, x + d - g, y + h - g), -.4, z, .012, r.random())
                if h > 1:
                    n = max(3, int((d - .2) / .33))
                    for j in range(n + 1): [s.cocka(x + .1 + (d - .2) * j / n, q, z - .002, .028, .018, .5, PLECH, 8, 2) for q in (y + .1, y + h - .1)]
                    u = r.random(); m = x + r.uniform(.4, max(.5, d - 1.9))
                    if u < .22: s.poklop(m, y + h * .25, m + 1.1, y + h * .75, z)
                    elif u < .36: s.mrizka(m, y + h * .35, m + 1.2, y + h * .7, z)
                    elif u < .5: s.deska(ctver(m, y + h * .2, m + r.uniform(.7, 1.3), y + h * .62), z - .02, z + .035, .015, r.random())
                    elif u < .62: s.trubka(x + .1, x + d - .1, y + h * .3, z + .02, .05, .5, TMAVY); s.trubka(x + .1, x + d - .1, y + h * .3 + .14, z + .02, .035, .5, PLECH)
            x += d
        y += h


STYLY = {'avalon': (avalon, 12), 'imperium': (imperium, 29), 'civil': (civil, 41)}


# ---- focení ----

def vyfot(s):
    """Vrátí mapy normála, zastínění, (tón, druh, výška) v rozlišení N × NAD; řádek 0 je nahoře."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s.bm.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces)
    me = bpy.data.meshes.new('plast'); s.bm.to_mesh(me); s.bm.free(); sc = bpy.context.scene
    for i in (-1, 0, 1, ):
        for j in (-1, 0, 1):
            o = bpy.data.objects.new('k', me); o.location = (i * STRANA, j * STRANA, 0); sc.collection.objects.link(o)
    k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; k.ortho_scale = STRANA; ko = bpy.data.objects.new('k', k); ko.location = (STRANA / 2, STRANA / 2, 20); sc.collection.objects.link(ko); sc.camera = ko
    m = bpy.data.materials.new('m'); m.use_nodes = True; me.materials.append(m); t = m.node_tree; U = t.nodes; L = t.links; U.clear()
    em, ven = U.new('ShaderNodeEmission'), U.new('ShaderNodeOutputMaterial'); L.new(em.outputs[0], ven.inputs[0])
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
    sc.cycles.max_bounces = 0; sc.render.resolution_x = sc.render.resolution_y = N * NAD; sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGB'

    def snimek(vystup, vzorku):
        od = time.time(); L.new(vystup, em.inputs[0]); sc.cycles.samples = vzorku
        with tempfile.TemporaryDirectory() as d:
            sc.render.filepath = os.path.join(d, 'x.exr'); bpy.ops.render.render(write_still=True)
            i = bpy.data.images.load(sc.render.filepath); i.colorspace_settings.name = 'Non-Color'
            a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i)
        print(f'  snímek {time.time() - od:.0f} s', flush=True)
        return a.reshape(N * NAD, N * NAD, -1)[::-1, :, :3]

    zk = U.new('ShaderNodeBevel'); zk.samples = 4; zk.inputs['Radius'].default_value = .014
    p = U.new('ShaderNodeVectorMath'); p.operation = 'MULTIPLY_ADD'; p.inputs[1].default_value = p.inputs[2].default_value = (.5, .5, .5); L.new(zk.outputs[0], p.inputs[0])
    normala = snimek(p.outputs[0], 6) * 2 - 1
    ao = U.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .45; stin = snimek(ao.outputs['AO'], 10)[..., 0]
    a, b, g, o = U.new('ShaderNodeAttribute'), U.new('ShaderNodeAttribute'), U.new('ShaderNodeNewGeometry'), U.new('ShaderNodeSeparateXYZ')
    a.attribute_name, b.attribute_name = 'ton', 'druh'; sl = U.new('ShaderNodeCombineXYZ'); L.new(g.outputs['Position'], o.inputs[0])
    L.new(a.outputs['Fac'], sl.inputs[0]); L.new(b.outputs['Fac'], sl.inputs[1]); L.new(o.outputs[2], sl.inputs[2]); sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01
    # vzdálenost výšky od nuly je i záporná; emise ji ořízne, proto posun
    pos = U.new('ShaderNodeVectorMath'); pos.operation = 'ADD'; pos.inputs[1].default_value = (0, 0, 1); L.new(sl.outputs[0], pos.inputs[0])
    return normala, stin, snimek(pos.outputs[0], 1)


# ---- skládání map (vše periodické, aby dlaždice navazovala) ----

def zmensi2(a, k): return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, *a.shape[2:]).mean((1, 3))


def sum_(rng, n, nejnizsi, sklon, pomer=(1, 1)):
    """Periodický šum přes FFT: `sklon` = jak rychle ubývá jemných vln, `pomer` ho natáhne do šmouh. Vrací 0–1."""
    f = np.fft.fft2(rng.standard_normal((n, n))); q = np.fft.fftfreq(n) * n
    d = np.hypot(q[None, :] * pomer[0], q[:, None] * pomer[1]); d[0, 0] = 1
    f *= np.where(d < nejnizsi, 0, 1 / d ** sklon); a = np.real(np.fft.ifft2(f)); return np.clip((a - a.mean()) / a.std() * .22 + .5, 0, 1)


def rozmaz(a, s, smer=(1, 1)):
    q = np.fft.fftfreq(a.shape[0]); return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (math.pi * s) ** 2 * ((q[None, :] * smer[0]) ** 2 + (q[:, None] * smer[1]) ** 2))))


def skrabance(rng, n, kolik, delka, podel):
    """Vlasové rysky; `podel` = nakolik se drží podélné osy. Kreslí se modulo okraj."""
    a = np.zeros((n, n))
    for _ in range(kolik):
        u = rng.normal(0, podel) + (math.pi if rng.random() < .5 else 0); d = rng.uniform(*delka); m = int(d); t = np.arange(m)
        x, y = rng.uniform(0, n) + t * math.cos(u), rng.uniform(0, n) + t * math.sin(u); s = np.sin(np.pi * t / m) * rng.uniform(.25, 1)
        np.maximum.at(a, (np.round(y).astype(int) % n, np.round(x).astype(int) % n), s)
    return a


def hladce(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)


def sloz(styl, normala, stin, data):
    n = N * NAD; rng = np.random.default_rng({'avalon': 1, 'imperium': 2, 'civil': 3}[styl])
    ton, druh = data[..., 0], np.round(data[..., 1]); hl, kov, tm = (druh == HLOUBKA), (druh == KOV), (druh == TMAVY)
    d = lambda a, o: np.roll(a, -1, o) - np.roll(a, 1, o)
    # vypouklé hrany: normála se od sebe rozbíhá; tam se nátěr odírá nejdřív
    hrana = np.clip(rozmaz(np.clip(d(normala[..., 0], 1) - d(normala[..., 1], 0), 0, 1.2), 1.6), 0, 1)
    jemny, stredni = sum_(rng, n, 40, .9), sum_(rng, n, 4, 1.5); podel = sum_(rng, n, 3, 1.35, (6, 1)); dolu = sum_(rng, n, 3, 1.35, (1, 7))
    # špína se drží spár a stéká od nich dolů
    spara = np.clip(1 - stin, 0, 1); stek = np.zeros_like(spara); q = spara.copy()
    for i in range(7): q = np.roll(q, 2 ** i, 0) * .5 + q * .5; stek += q / 7
    ryhy = skrabance(rng, n, {'avalon': 520, 'imperium': 700, 'civil': 420}[styl], (20 * NAD, 130 * NAD), {'avalon': .09, 'imperium': .9, 'civil': .5}[styl])
    vyska = np.zeros((n, n)); C = np.ones((n, n, 3)); st = np.clip(stin, 0, 1)
    if styl == 'avalon':
        L = (1 + (ton - .5) * .26) * (.93 + .14 * stredni) * (.95 + .1 * podel) * (.985 + .03 * jemny) * st ** 1.5
        odrene = hladce(.18, .6, hrana * (.45 + 1.1 * stredni)); L *= 1 + .34 * odrene; L *= 1 + .16 * ryhy; L *= 1 - .22 * hladce(.12, .55, stek * (.4 + 1.2 * podel))
        C = np.stack([L * .985, L, L * 1.02], -1); R = .47 + (ton - .5) * .2 + (podel - .5) * .16 + (1 - st) * .3 - .12 * odrene - .1 * ryhy; M = .62 + .3 * odrene + (ton - .5) * .15
        vyska += jemny * .10 - ryhy * .5
    elif styl == 'imperium':
        L = (1 + (ton - .5) * .4) * (.8 + .4 * stredni) * (.93 + .14 * jemny) * st ** 1.55
        odrene = hladce(.2, .7, hrana * (.35 + 1.3 * stredni)); L *= 1 + .6 * odrene; L *= 1 + .16 * ryhy; L *= 1 - .3 * hladce(.15, .6, stek * (.4 + 1.2 * dolu))
        rez = hladce(.33, .72, stek * (.2 + 1.5 * dolu) * (.4 + 1.2 * stredni)) * .5
        namodrala = kov * .0 + rozmaz(kov.astype(float), 7 * NAD) * 1.6     # plech u sváru zmodral žárem
        C = np.stack([L * (1 + .5 * rez - .10 * namodrala), L * (1 - .22 * rez - .02 * namodrala), L * (1 - .5 * rez + .12 * namodrala)], -1)
        R = .56 + (ton - .5) * .16 + (stredni - .5) * .3 + (1 - st) * .25 + .22 * rez - .16 * odrene; M = .55 + .35 * odrene - .4 * rez
        vyska += sum_(rng, n, 16, 1.4) * .6 + jemny * .16 - ryhy * .5             # kovaný, zvlněný plech
    else:
        L = (1 + (ton - .5) * .14) * (.92 + .16 * stredni) * (.985 + .03 * jemny) * st ** 1.35
        L *= 1 - .26 * hladce(.12, .5, stek * (.3 + 1.4 * dolu))
        # odřený lak: pod ním tmavý základ a trocha rzi, v místech, kam se naráží
        lak = hladce(.62, .7, hrana * .55 + stredni * .55 + jemny * .24 - .16); lak = np.maximum(lak, hladce(.35, .8, ryhy * (stredni * 1.7 - .2)))
        z = sum_(rng, n, 10, 1.1); podklad = np.stack([.42 + .2 * z, .33 + .08 * z, .28 + .02 * z], -1)
        C = np.stack([L * 1.0, L, L * .985], -1) * (1 - lak[..., None]) + podklad * lak[..., None] * st[..., None]
        R = .5 + (stredni - .5) * .18 + (1 - st) * .3 + .2 * lak; M = .12 + .3 * lak; vyska += jemny * .06 - lak * .8 + sum_(rng, n, 14, 1.4) * .5
    for maska, c, r_, m_ in ((hl, .3, .8, .3), (tm, .5, .5, .5), (kov, {'avalon': .8, 'imperium': 1.15, 'civil': .7}[styl], .4, .85)):
        C = np.where(maska[..., None], C * c, C); R = np.where(maska, r_ + (1 - st) * .2, R); M = np.where(maska, m_, M)
    # velké skvrny: fbm natažený ve směru stékání, materiál ho čte i v hrubším měřítku
    skvrny = hladce(.3, .78, .55 * sum_(rng, n, 2, 1.7) + .45 * sum_(rng, n, 2, 1.5, (1, 3)))

    v = zmensi2(vyska, NAD); nm = zmensi2(normala, NAD); k = {'avalon': .5, 'imperium': .55, 'civil': .5}[styl]
    nm = np.stack([nm[..., 0] - d(v, 1) * k, nm[..., 1] + d(v, 0) * k, np.maximum(nm[..., 2], .25)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    C = zmensi2(C, NAD)
    # průměrná světlost je u všech stylů stejná: odstín a sytost řídí nátěr v materialy.ts
    for _ in range(6): C *= .58 / np.clip(C, 0, 1).mean()
    return C, nm, np.stack([zmensi2(skvrny, NAD), zmensi2(np.clip(R, .12, 1), NAD), zmensi2(np.clip(M, 0, 1), NAD)], -1)


def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def uloz(ven, styl, C, nm, H):
    for pul in (1, 2):
        for jm, a, kval in (('barva', srgb(zmensi2(C, pul)), 82), ('normala', zmensi2(nm, pul), 88), ('hmota', zmensi2(H, pul), 78)):
            if jm == 'normala': a = a / np.linalg.norm(a, axis=-1, keepdims=True) * .5 + .5
            f = os.path.join(ven, f'{styl}-{jm}{"" if pul == 1 else "-mala"}.webp')
            Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=kval, method=6); print(f'{os.path.basename(f)}: {os.path.getsize(f) / 1000:.0f} kB', flush=True)


if __name__ == '__main__':
    ven, *vyber = sys.argv[1:]; os.makedirs(ven, exist_ok=True)
    for styl in vyber or STYLY:
        stavba, seed = STYLY[styl]; s = Plast(seed); stavba(s); print(styl, len(s.bm.faces), 'ploch', flush=True); uloz(ven, styl, *sloz(styl, *vyfot(s)))
