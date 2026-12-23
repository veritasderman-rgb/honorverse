"""Modely lodí pro bojovou kameru: postaví je v Blenderu bez okna a uloží jako glb.

Každá loď má dvě verze: zblízka (public/models/<lod>.glb) a zjednodušenou pro
telefon a dálku (<lod>-mala.glb). Stíny v záhybech se pečou do barev vrcholů,
textury pancéřování dodává až hra (src/ui/bojkamera/materialy.ts), takže glb
nese jen geometrii. Formát píšeme ručně kvůli velikosti: kvantované polohy,
normály i UV (KHR_mesh_quantization, three.js ji umí bez dekodéru).

Osy při stavbě: X = příď, Y = levobok, Z = nahoru. V glb je Y nahoru a levobok -Z.
Rozměry vycházejí z HULL_GEOM.CA v src/ui/hull3d.ts (L 15, W 2.8, E 4.6), počty
šachet, protiraket, bodové obrany a paprsků ze src/data/defs.ts.

Spuštění:  pip install bpy==5.3.0   (Python 3.13)
           python3 tools/blender/lode.py public/models [bastion burgos]
"""
import json, math, os, random, struct, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise

VYSTUP, *VYBER = sys.argv[1:]
os.makedirs(VYSTUP, exist_ok=True)

TRUP, TMA, OKNA, UZLY, POHON, SVETLA, SACHTA = 'trup', 'tma', 'okna', 'uzly', 'pohon', 'svetla', 'sachta'
SVITI = {OKNA, UZLY, POHON, SVETLA, SACHTA}
UV_KROK = 1024   # UV v glb = pozice v jednotkách lodi × 1024 (dělí se až v materiálu)


def lin(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


class Lod:
    """Sběr dílů; `blizko` = plná verze, jinak se drobnosti vynechají."""

    def __init__(s, blizko, seed):
        s.blizko, s.r, s.dily = blizko, random.Random(seed), []
        s.body = {}      # úchyty pro hru: šachty, obrana, uzly, trysky

    def bod(s, druh, p):
        s.body.setdefault(druh, []).append([round(p[0], 3), round(p[2], 3), round(-p[1], 3)])

    def dej(s, bm, mat, barva, zkos=0.0, deleni=True):
        s.dily.append((bm, mat, barva, zkos if s.blizko else 0.0, deleni))

    # ---- základní tvary ----

    def hranol(s, a, b, mat, barva, zkos=.03, y=0.0):
        """Komolý hranol: a = (x0, x1, šířka, z) dole, b totéž nahoře. Základ nástaveb."""
        bm = bmesh.new()
        v = [bm.verts.new((x, y + k * w / 2, z)) for x0, x1, w, z in (a, b) for x, k in ((x0, -1), (x1, -1), (x1, 1), (x0, 1))]
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            bm.faces.new([v[i] for i in f])
        s.dej(bm, mat, barva, zkos)

    def kvadr(s, p, rozmer, mat, barva, zkos=0.0, baze=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=rozmer, verts=bm.verts)
        m = Matrix.Translation(Vector(p)) @ (baze.to_4x4() if baze else Matrix())
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        s.dej(bm, mat, barva, zkos, max(rozmer) > 1.5)

    def valec(s, a, b, r, mat, barva, n=12, r2=None, zkos=0.0):
        a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new()
        if not s.blizko: n = max(5, min(9, n // 2))
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ q, verts=bm.verts)
        s.dej(bm, mat, barva, zkos, False)

    def prstenec(s, x, y, z, r, r2, delka, mat, barva, n=20):
        """Tryska: dutý kužel od x směrem k zádi."""
        if not s.blizko: n = 10
        bm = bmesh.new(); t = .1 * r; kruhy = []
        for xx, rr in ((x, r), (x - delka, r2), (x - delka, r2 - t * 1.6), (x - .1, r - t * 1.6)):
            kruhy.append([bm.verts.new((xx, y + math.cos(i * 2 * math.pi / n) * rr, z + math.sin(i * 2 * math.pi / n) * rr)) for i in range(n)])
        for k in range(3):
            for i in range(n): bm.faces.new((kruhy[k][i], kruhy[k + 1][i], kruhy[k + 1][(i + 1) % n], kruhy[k][(i + 1) % n]))
        s.dej(bm, mat, barva, 0, False)

    def trup(s, stanice, profil, barva, krok, spara=.05, hloubka=.045, mat=TRUP):
        """Trup tažený přes stanice (x, w, nahoru, dolů); desky oddělené skutečnou spárou."""
        st = [stanice[0]]
        for a, b in zip(stanice, stanice[1:]):
            n = max(1, round(abs(b[0] - a[0]) / krok)) if s.blizko else 1
            st += [tuple(p + (q - p) * i / n for p, q in zip(a, b)) for i in range(1, n + 1)]
        bm = bmesh.new()
        rezy = [[bm.verts.new((x, y * w, z * (h if z > 0 else d))) for y, z in profil] for x, w, h, d in st]
        n = len(profil); desky = []
        for a, b in zip(rezy, rezy[1:]):
            for k in range(n): desky.append(bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n])))
        cela = [bm.faces.new(rezy[0]), bm.faces.new(list(reversed(rezy[-1])))]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        plochy = [(f.calc_center_median().copy(), f.normal.copy(), f.calc_area(),
                   max(v.co.x for v in f.verts) - min(v.co.x for v in f.verts)) for f in desky]
        if s.blizko and spara:
            for f in desky:                      # každá deska jinak vysoká, ať na nich světlo láme
                h = -hloubka * s.r.choice((.4, 1, 1, 1.6))
                bmesh.ops.inset_individual(bm, faces=[f], thickness=min(spara, math.sqrt(f.calc_area()) * .12), depth=-h, use_even_offset=True)
        s.dej(bm, mat, barva, 0)
        return plochy

    # ---- drobnosti ----

    def drobnosti(s, plochy, kolik, barvy, velikost, kde=lambda c, n: True, podel=.75):
        """Kryty, skříně a poklopy posazené na plochy trupu ve směru jejich normály."""
        if not s.blizko: return
        vyb = [p for p in plochy if p[2] > .15 and kde(p[0], p[1])]
        if not vyb: return
        for _ in range(kolik):
            c, n, a, dx = s.r.choices(vyb, [p[2] for p in vyb])[0]
            ex = (Vector((1, 0, 0)) - n * n.x).normalized(); ey = n.cross(ex)
            sy = a / max(dx, .1)
            dl = velikost * (.5 + s.r.random() ** 2 * 2.2); si = velikost * (.3 + s.r.random() * .5); vy = velikost * (.18 + s.r.random() * .3)
            if s.r.random() > podel: dl, si = si, dl
            p = c + ex * (s.r.random() - .5) * dx * .8 + ey * (s.r.random() - .5) * max(0, sy - si) * .8
            baze = Matrix((ex, ey, n)).transposed()
            s.kvadr(p + n * vy * .3, (min(dl, dx * .9), min(si, sy * .8), vy), TRUP, s.r.choice(barvy), 0, baze)

    def okna(s, a, b, krok, plno, smer, v=.07, mat=OKNA):
        """Řada oken od a do b; některá jsou zhasnutá."""
        a, b = Vector(a), Vector(b); n = max(1, int((b - a).length / krok)); d = (b - a).normalized(); m = Vector(smer).normalized()
        if not s.blizko:
            s.kvadr((a + b) / 2, ((b - a).length, .03, v), mat, 0xFFFFFF, 0, Matrix((d, m, d.cross(m))).transposed()); return
        for i in range(n + 1):
            if s.r.random() < plno:
                s.kvadr(a.lerp(b, i / n), (krok * s.r.choice((.45, .45, .7)), .04, v), mat, 0xFFFFFF, 0, Matrix((d, m, d.cross(m))).transposed())

    def stozar(s, p, h, sklon, barva, ramena=3, tl=.09):
        """Anténní stožár s ráhny; `sklon` = o kolik se vrchol posune k zádi."""
        x, y, z = p; v = (x - sklon, y, z + h)
        s.valec(p, v, tl, TRUP, barva, 8, tl * .35)
        for i in range(ramena):
            t = .45 + .45 * i / max(1, ramena - 1); q = Vector(p).lerp(Vector(v), t); d = h * (.3 - .16 * t)
            s.valec(q - Vector((0, d, 0)), q + Vector((0, d, 0)), tl * .38, TMA, 0x30363C, 6)
            if s.blizko:
                for k in (-1, 1): s.valec(q + Vector((0, k * d, -.02)), q + Vector((0, k * d, .3)), tl * .3, TMA, 0x30363C, 5)
        s.kvadr(v, (.09, .09, .09), SVETLA, 0xFF3A28)


def okraj(profil, w, h, d, uhel):
    """Bod na obvodu průřezu v daném úhlu od osy (pro prstence impelerových uzlů)."""
    c, q = math.cos(uhel), math.sin(uhel); P = [(y * w, z * (h if z > 0 else d)) for y, z in profil]
    for (y0, z0), (y1, z1) in zip(P, P[1:] + P[:1]):
        ey, ez = y1 - y0, z1 - z0; det = c * -ez + q * ey
        if abs(det) < 1e-9: continue
        t = (y0 * -ez + z0 * ey) / det; u = (c * z0 - q * y0) / det
        if t > 0 and -1e-6 <= u <= 1 + 1e-6: return t * c, t * q
    return c * w, q * h


def uzly(s, x, profil, w, h, d, n, delka, vyska, sirka, barva, smer):
    """Prstenec impelerových uzlů: pouzdro a svítící čelo obrácené k tělu lodi."""
    for i in range(n):
        a = (i + .5) * 2 * math.pi / n; y, z = okraj(profil, w, h, d, a)
        m = Vector((0, y, z)).normalized(); t = Vector((1, 0, 0)).cross(m); b = Matrix((Vector((1, 0, 0)), t, m)).transposed()
        p = Vector((x, y, z)) + m * vyska * .3
        s.kvadr(p, (delka, sirka, vyska), TRUP, barva, .03, b)
        s.kvadr(p + Vector((smer * delka * .5, 0, 0)) + m * vyska * .12, (delka * .12, sirka * .7, vyska * .42), UZLY, 0xFFFFFF, 0, b)
        if s.blizko: s.kvadr(p + m * vyska * .5, (delka * .6, sirka * .32, .05), UZLY, 0xFFFFFF, 0, b)
        s.bod('uzly', p)


def vez(s, x, z, m, barva, tma, hlavni=2, smer=1):
    """Dělová věž stíhací palby: podstavec, klínová kopule a hlavně."""
    s.valec((x, 0, z - .1 * m), (x, 0, z + .16 * m), .95 * m, TRUP, tma, 20)
    s.hranol((x - 1.05 * m, x + .95 * m, 1.7 * m, z + .14 * m), (x - .8 * m, x + .35 * m, 1.15 * m, z + .72 * m), TRUP, barva, .05 * m)
    for i in range(hlavni):
        y = (i - (hlavni - 1) / 2) * .5 * m; b = x + smer * .5 * m
        s.valec((b, y, z + .38 * m), (b + smer * 2.3 * m, y, z + .46 * m), .1 * m, TMA, 0x3A4147, 10, .075 * m)
        s.valec((b + smer * .2, y, z + .385 * m), (b + smer * .9 * m, y, z + .41 * m), .15 * m, TRUP, tma, 10)
        s.valec((b + smer * 2.15 * m, y, z + .455 * m), (b + smer * 2.4 * m, y, z + .463 * m), .12 * m, TMA, 0x20252A, 10)


# ---------- Bastion: čisté linie, šíp, jedna skloněná věž ----------

def bastion(s):
    SV, STR, TM, PRUH = 0xA9B7C0, 0x8595A0, 0x4C5963, 0x2F8F86
    P = [(.38, 1), (.9, .58), (1, .3), (1, -.32), (.66, -.8), (.2, -1), (-.2, -1), (-.66, -.8), (-1, -.32), (-1, .3), (-.9, .58), (-.38, 1)]
    krk = (2.25, 1.6, 1.7)
    telo = s.trup([(-10.2, *krk), (-9.0, 2.5, 1.95, 2.05), (-6.5, 2.8, 2.15, 2.3), (6.0, 2.8, 2.15, 2.3), (9.0, 2.45, 1.85, 2.0), (10.4, *krk)], P, STR, .82, .026, .03)
    # příď: plochá šípová hlavice, ostrá v půdorysu i z boku
    prid = s.trup([(10.4, 3.2, 1.35, 1.5), (10.9, 4.35, 1.5, 1.65), (11.9, 4.6, 1.45, 1.6), (13.6, 3.4, 1.15, 1.35), (15.4, 1.75, .75, 1.0), (16.8, .3, .2, .4)], P, SV, .8, .026, .03)
    zad = s.trup([(-15.0, 2.7, 1.35, 1.45), (-14.2, 3.35, 1.55, 1.7), (-11.4, 3.75, 1.6, 1.75), (-10.2, 2.7, 1.35, 1.5)], P, SV, .8, .026, .03)
    # hladký hřbet přechází do věže; žádné schody jako u Impéria
    s.hranol((-9.2, 6.8, 2.0, 2.05), (-7.2, 4.4, 1.25, 2.6), TRUP, SV, .06)
    s.hranol((-10.4, -8.2, 1.7, 1.55), (-10.0, -8.8, 1.1, 2.2), TRUP, STR, .05)
    # hlavní věž: plachta skloněná k zádi
    s.hranol((-6.6, 1.4, 1.75, 2.5), (-6.7, -1.0, 1.3, 3.7), TRUP, SV, .06)
    s.hranol((-6.5, -1.4, 1.2, 3.65), (-6.9, -3.1, .95, 5.1), TRUP, SV, .05)
    s.hranol((-6.7, -3.5, .85, 5.05), (-7.2, -4.9, .55, 6.5), TRUP, SV, .04)
    s.hranol((-5.6, -2.6, 2.2, 4.55), (-5.7, -3.2, 2.0, 4.8), TRUP, STR, .04)          # můstek s křídly
    s.hranol((-6.9, -4.6, 1.5, 5.75), (-6.9, -5.0, 1.3, 5.95), TRUP, STR, .03)
    s.stozar((-6.3, 0, 6.4), 2.6, 1.3, STR, 3, .1)
    s.stozar((-9.3, 0, 2.2), 1.9, .9, STR, 2, .07)
    for k in (-1, 1):
        s.okna((-5.5, k * 1.09, 4.68), (-3.0, k * 1.09, 4.68), .16, .85, (0, k, .2))
        s.okna((-6.0, k * .82, 3.1), (-.6, k * .8, 3.1), .2, .55, (0, k, .3))
        s.okna((-6.2, k * .58, 4.1), (-2.4, k * .56, 4.1), .2, .6, (0, k, .2))
        s.okna((-6.6, k * .42, 5.4), (-4.0, k * .4, 5.4), .2, .5, (0, k, .2))
        s.okna((-6, k * 2.62, 1.12), (6, k * 2.62, 1.12), .3, .35, (0, k, .6), .06)
        s.okna((11.2, k * 3.9, .82), (13.0, k * 3.45, .72), .3, .4, (0, k, .6), .06)
        # pruh barvy strany: tenká linka, tvar lodi na ní nestojí
        s.kvadr((0, k * 2.7, .86), (13.0, .05, .12), TRUP, PRUH, 0)
        # krátké ploutve u zádi
        s.hranol((-13.8, -11.6, .16, 1.3), (-14.6, -13.4, .1, 3.0), TRUP, SV, .02, k * 2.3)
        s.hranol((-13.4, -11.6, .16, -1.4), (-14.2, -13.2, .1, -2.7), TRUP, SV, .02, k * 1.9)
    s.okna((-2.7, -.9, 4.68), (-2.7, .9, 4.68), .16, .95, (1, 0, .1))
    # kýl pod přídí (čichač) a dlouhá spodní hrana
    s.hranol((9.4, 13.0, .5, -1.2), (11.8, 13.1, .16, -3.6), TRUP, SV, .03)
    s.kvadr((12.9, 0, -3.5), (.16, .16, .16), SVETLA, 0xFFFFFF)
    s.hranol((-8.0, 6.5, .9, -2.15), (-6.5, 4.5, .4, -2.85), TRUP, STR, .05)
    vez(s, 8.6, 1.75, .8, SV, TM); vez(s, 5.4, 2.45, .8, SV, TM)
    # osm šachet na bok: zapuštěná řada pod společnou římsou
    for k in (-1, 1):
        s.kvadr((0, k * 2.86, .84 * .72), (14.2, .22, .1), TRUP, SV, .02); s.kvadr((0, k * 2.86, -.78), (14.2, .22, .1), TRUP, SV, .02)
        for i in range(8):
            x = 6.1 - i * 1.74
            s.kvadr((x + .87, k * 2.84, -.08), (.16, .2, 1.32), TRUP, SV, .02)
            s.kvadr((x, k * 2.8, -.08), (1.5, .1, 1.24), TMA, 0x14181C)
            s.valec((x, k * 2.8, -.1), (x, k * 2.93, -.1), .52, TRUP, TM, 20)
            s.valec((x, k * 2.9, -.1), (x, k * 2.95, -.1), .4, TMA, 0x0A0C0E, 20)
            if s.blizko:
                s.valec((x, k * 2.86, -.1), (x, k * 3.0, -.1), .2, TRUP, 0xC9CED2, 12, .05)
                for a in range(6):
                    q = a * math.pi / 3; s.kvadr((x + math.cos(q) * .46, k * 2.94, -.1 + math.sin(q) * .46), (.07, .05, .07), TMA, 0x30363C)
                s.kvadr((x - .6, k * 2.87, .42), (.12, .06, .07), SVETLA, 0xFF3A28)
            s.kvadr((x, k * 2.87, .5), (.8, .05, .06), SACHTA, 0xFFFFFF)
            s.bod('sachty-l' if k > 0 else 'sachty-p', (x, k * 3.0, -.1))
        s.kvadr((-7.82, k * 2.84, -.08), (.16, .2, 1.32), TRUP, SV, .02)
        # čtyři energetické zbraně na bok pod šachtami
        for i in range(4):
            x = 4.9 - i * 3.2
            s.kvadr((x, k * 2.36, -1.28), (.95, .5, .42), TRUP, TM, .05)
            s.valec((x, k * 2.55, -1.28), (x, k * 2.78, -1.36), .16, TMA, 0x1A2026, 12); s.valec((x, k * 2.74, -1.35), (x, k * 2.8, -1.37), .1, UZLY, 0xFFFFFF, 10)
        # protirakety: pět na bok na zkoseném hřbetu
        for i in range(5):
            x = 4.4 - i * 2.0; b = Matrix.Rotation(-k * .72, 3, 'X')
            s.kvadr((x, k * 1.95, 1.72), (.8, .56, .16), TRUP, TM, .02, b)
            for j in range(4 if s.blizko else 0): s.kvadr(Vector((x - .27 + j * .18, k * 1.95, 1.72)) + b @ Vector((0, 0, .085)), (.11, .36, .02), TMA, 0x0C0F12, 0, b)
            s.bod('cm-l' if k > 0 else 'cm-p', (x, k * 2.05, 1.85))
        # bodová obrana: šest věžiček na bok
        for x, y, z in ((12.4, 3.5, 1.1), (7.6, 2.0, 1.55), (2.6, 2.4, 1.4), (-5.2, 2.4, 1.4), (-9.6, 1.9, 1.45), (-12.8, 3.0, 1.25)):
            s.valec((x, k * y, z - .1), (x, k * y, z + .16), .24, TRUP, TM, 12)
            s.valec((x, k * y, z + .1), (x, k * y, z + .36), .18, TRUP, SV, 12, .1)
            if s.blizko:
                for j in (-1, 1): s.valec((x + j * .07, k * y, z + .26), (x + j * .07, k * (y + .42), z + .34), .028, TMA, 0x30363C, 6)
            s.bod('pdlc-l' if k > 0 else 'pdlc-p', (x, k * (y + .1), z + .3))
    uzly(s, 10.55, P, 3.15, 1.4, 1.55, 16, .5, .5, .34, STR, -1)
    uzly(s, -10.4, P, 2.75, 1.4, 1.5, 16, .5, .5, .34, STR, 1)
    # pohon: tři trysky vedle sebe v hladkém čele
    for y, r in ((-1.45, .62), (0, .8), (1.45, .62)):
        s.prstenec(-14.9, y, 0, r, r * .86, .9, TRUP, TM); s.valec((-15.0, y, 0), (-15.15, y, 0), r * .74, POHON, 0xFFFFFF, 20)
        s.bod('trysky', (-15.8, y, 0))
    # senzorové kopule a talíře
    s.valec((-8.0, 0, 2.5), (-8.0, 0, 2.95), .55, TRUP, SV, 18, .3)
    for k in (-1, 1):
        s.valec((3.3, k * .55, 2.55), (3.3, k * .55, 2.8), .26, TRUP, SV, 14, .16)
        s.kvadr((16.0, k * .75, .1), (.35, .1, .12), SVETLA, 0xFFFFFF); s.kvadr((-14.4, k * 3.3, .5), (.2, .1, .1), SVETLA, 0xFF3A28)
    seda = [SV, STR, STR, TM]
    s.drobnosti(telo, 130, seda, .3, lambda c, n: n.z > .3 and abs(c.x) < 9)
    s.drobnosti(telo, 90, seda, .3, lambda c, n: n.z < -.3)
    s.drobnosti(prid + zad, 90, seda, .26, lambda c, n: abs(n.z) > .5)


# ---------- Burgos: hrubá tonáž, čelisti na přídi, dvě citadely, kazematy ----------

def burgos(s):
    SV, STR, TM, REZ = 0x8A8172, 0x6E675B, 0x47433C, 0x7A3A26
    P = [(.72, 1), (1, .74), (1, -.7), (.66, -1), (-.66, -1), (-1, -.7), (-1, .74), (-.72, 1)]
    telo = s.trup([(-9.6, 3.35, 2.7, 2.9), (9.3, 3.35, 2.7, 2.9)], P, STR, 1.35, .06, .08)
    for x0, x1 in ((9.3, 10.6), (-10.8, -9.6)): s.trup([(x0, 2.7, 2.0, 2.1), (x1, 2.7, 2.0, 2.1)], P, TM, .65)
    # příď: horní a dolní čelist, mezi nimi tmavý chřtán se stíhacími zbraněmi
    prid = s.trup([(10.6, 5.3, 1.1, 1.1), (12.6, 5.3, 1.1, 1.1)], P, STR, 1.0, .06, .07)
    def celist(x0, x1, w0, w1, z0, z1, zc, sk):
        s.hranol((x0, x1 - (sk if z0 < 0 else 0), w0 * 2, z0), (x0, x1 - (0 if z0 < 0 else sk), w1 * 2, z1), TRUP, SV, .1)
    celist(10.6, 14.4, 5.4, 4.7, .95, 3.15, 0, .9)
    celist(10.6, 15.9, 4.5, 5.4, -3.6, -1.05, 0, 1.9)
    s.kvadr((12.7, 0, -.05), (.3, 8.6, 1.9), TMA, 0x0B0C0D)
    for i in range(4):
        y = -3 + i * 2; s.valec((12.7, y, -.05), (13.6, y, -.05), .5, TRUP, TM, 14); s.valec((13.5, y, -.05), (13.65, y, -.05), .36, TMA, 0x0A0A0A, 14); s.kvadr((13.0, y + 1, -.05), (.3, .12, 1.4), TRUP, TM)
    for k in (-1, 1):
        s.kvadr((12.3, k * 5.2, 0), (3.2, .5, 2.2), TRUP, STR, .06)                      # táhla čelistí
        s.kvadr((14.24, k * 3.2, 1.35), (.12, 1.0, .16), SVETLA, 0xFFF0D0); s.kvadr((15.86, k * 3.6, -1.25), (.12, .5, .14), SVETLA, 0xFF3A28)
        for i in range(3): s.kvadr((12.4, k * (1.2 + i * 1.5), 3.2), (3.0, .5, .3), TRUP, s.r.choice([STR, TM]), .04)   # plát na plát
        s.kvadr((13.0, k * 5.05, -2.4), (3.8, .3, 1.3), TRUP, STR, .05)
    # záď: krabice s pohonem
    zad = s.trup([(-14.0, 5.0, 2.9, 3.1), (-10.8, 5.0, 2.9, 3.1)], P, SV, 1.05, .07, .09)
    for y in (-3.1, -1.05, 1.05, 3.1):
        for z in (-1.35, 1.25):
            s.prstenec(-13.9, y, z, .84, .98, 1.5, TRUP, TM, 14); s.valec((-14.05, y, z), (-14.25, y, z), .72, POHON, 0xFFFFFF, 14); s.bod('trysky', (-15.4, y, z))
    s.kvadr((-14.2, 0, 0), (.5, 9.2, .4), TRUP, TM, .04)
    # kazematy: deset šachet na bok ve dvou patrech
    for k in (-1, 1):
        s.hranol((-7.6, 7.6, 2.2, -1.75), (-7.6, 7.6, 2.2, 1.75), TRUP, STR, .1, k * 3.6)
        s.hranol((-8.6, 8.6, 1.4, -2.25), (-8.2, 8.2, 1.9, -1.7), TRUP, TM, .06, k * 3.5); s.hranol((-8.2, 8.2, 1.9, 1.7), (-8.6, 8.6, 1.2, 2.2), TRUP, TM, .06, k * 3.4)
        for i in range(5):
            x = 5.9 - i * 2.95
            for j, z in enumerate((.86, -.86)):
                s.kvadr((x, k * 4.78, z), (2.3, .34, 1.45), TRUP, SV, .07)
                s.kvadr((x, k * 4.94, z), (1.75, .1, 1.05), TMA, 0x0E0D0C)
                s.kvadr((x + .72, k * 5.02, z), (.5, .12, 1.12), TRUP, TM, .03)          # odsunuté vrato
                s.valec((x - .25, k * 4.9, z), (x - .25, k * 5.06, z), .47, TRUP, TM, 16); s.valec((x - .25, k * 5.0, z), (x - .25, k * 5.09, z), .36, TMA, 0x080808, 16)
                if s.blizko:
                    s.valec((x - .25, k * 5.0, z), (x - .25, k * 5.16, z), .18, TRUP, 0xA89C86, 10, .05)
                    for a in (-1, 1): s.kvadr((x + .72, k * 5.09, z + a * .3), (.34, .05, .08), TRUP, REZ)
                s.kvadr((x - .25, k * 4.98, z + .62), (.9, .06, .07), SACHTA, 0xFFFFFF)
                s.bod('sachty-l' if k > 0 else 'sachty-p', (x - .25, k * 5.15, z))
            s.kvadr((x + 1.47, k * 4.8, 0), (.34, .5, 3.7), TRUP, TM, .05)
        s.kvadr((-7.45, k * 4.75, 0), (.3, .4, 3.7), TRUP, TM, .05)
        # energetické zbraně v rozích kazemat
        for i in range(4):
            x = 5.0 - i * 3.4
            s.kvadr((x, k * 3.5, -2.75), (1.4, .9, .7), TRUP, TM, .06); s.valec((x, k * 3.9, -2.8), (x, k * 4.35, -2.9), .22, TMA, 0x1A1A1A, 10); s.valec((x, k * 4.3, -2.89), (x, k * 4.4, -2.91), .14, UZLY, 0xFFFFFF, 8)
        for i in range(4):                                                              # protirakety: čtyři bloky na bok
            x = 7.2 - i * 4.4
            s.kvadr((x, k * 2.7, 2.75), (1.15, 1.0, .55), TRUP, STR, .05)
            for j in range(6 if s.blizko else 0): s.kvadr((x - .32 + (j % 3) * .32, k * (2.5 + (j // 3) * .4), 3.03), (.22, .28, .04), TMA, 0x0A0A0A)
            s.bod('cm-l' if k > 0 else 'cm-p', (x, k * 2.8, 3.1))
        for x, y, z in ((12.0, 4.7, 3.1), (4.6, 4.2, 2.2), (-1.8, 4.2, 2.2), (-6.8, 4.2, 2.2), (-12.4, 4.4, 2.9)):   # bodová obrana
            s.kvadr((x, k * y, z + .12), (.7, .7, .34), TRUP, TM, .04); s.valec((x, k * y, z + .2), (x, k * y, z + .56), .26, TRUP, STR, 8)
            for j in (-1, 1): s.valec((x + j * .1, k * y, z + .42), (x + j * .1, k * (y + .65), z + .5), .045, TMA, 0x26241F, 6)
            s.bod('pdlc-l' if k > 0 else 'pdlc-p', (x, k * (y + .1), z + .45))
        # vnější nádrže a potrubí pod trupem
        for x in (-5.6, 0, 5.6):
            s.valec((x - 2.2, k * 1.9, -3.35), (x + 2.2, k * 1.9, -3.35), .78, TRUP, STR, 14)
            for d in (-1.4, 0, 1.4) if s.blizko else (): s.valec((x + d - .1, k * 1.9, -3.35), (x + d + .1, k * 1.9, -3.35), .85, TRUP, TM, 14)
        s.valec((-9.2, k * 1.2, 2.85), (9.0, k * 1.2, 2.85), .15, TRUP, REZ, 8); s.valec((-9.2, k * 1.55, 2.82), (3.0, k * 1.55, 2.82), .1, TRUP, TM, 8)
        s.kvadr((0, k * 3.42, 2.35), (18.0, .1, .16), TRUP, REZ)
    # dvě hranaté citadely, zadní vyšší, mezi nimi příhradová lávka
    def citadela(x, m, pater):
        z = 2.65; d, w = 5.4 * m, 4.0 * m
        for i in range(pater):
            h = (1.25 if i else 1.5) * m; f = 1 - i * .2
            s.hranol((x - d * f / 2, x + d * f / 2, w * f, z), (x - d * f / 2, x + d * f / 2 - .25, w * f * .94, z + h), TRUP, SV if i % 2 == 0 else STR, .08)
            s.kvadr((x, 0, z + h), (d * f * 1.06, w * f * 1.04, .16), TRUP, TM, .03)
            for k in (-1, 1):
                s.okna((x - d * f * .42, k * w * f * .488, z + h * .62), (x + d * f * .4, k * w * f * .488, z + h * .62), .24, .5, (0, k, 0), .09)
                if s.blizko:
                    for j in range(3): s.kvadr((x + (j - 1) * d * f * .3, k * w * f * .5, z + h * .28), (.6, .22, h * .4), TRUP, s.r.choice([STR, TM]), .03)
            s.okna((x + d * f / 2 - .08, -w * f * .4, z + h * .62), (x + d * f / 2 - .08, w * f * .4, z + h * .62), .24, .6, (1, 0, 0), .09)
            z += h
        return z
    z1 = citadela(4.6, .82, 2); z2 = citadela(-4.8, 1.0, 3)
    s.kvadr((-4.2, 0, z2 + .35), (2.6, 4.6, .5), TRUP, STR, .05); s.okna((-2.88, -2.1, z2 + .4), (-2.88, 2.1, z2 + .4), .22, .9, (1, 0, 0), .12)   # široký můstek
    for k in (-1, 1):
        s.valec((-6.2, k * .9, z2 - .2), (-6.2, k * .9, z2 + 1.5), .5, TRUP, TM, 12); s.valec((-6.2, k * .9, z2 + 1.4), (-6.2, k * .9, z2 + 1.62), .6, TRUP, REZ, 12)   # chladicí komíny
        s.kvadr((0, k * .7, 5.0), (4.6, .12, .12), TMA, 0x35322C); s.kvadr((0, k * .7, 4.2), (4.6, .12, .12), TMA, 0x35322C)
        for i in range(6 if s.blizko else 0): s.valec((-2.2 + i * .8, k * .7, 4.2), (-1.8 + i * .8, k * .7, 5.0), .05, TMA, 0x35322C, 5); s.valec((-1.8 + i * .8, k * .7, 5.0), (-1.4 + i * .8, k * .7, 4.2), .05, TMA, 0x35322C, 5)
        s.stozar((-3.6, k * 1.7, z2 + .5), 1.7, 0, TM, 1, .06)
    s.stozar((-4.4, 0, z2 + .5), 2.5, 0, TM, 3, .13); s.stozar((4.0, 0, z1), 1.4, 0, TM, 2, .09)
    s.kvadr((5.2, 0, z1 + .3), (1.4, 2.4, .5), TRUP, TM, .05); s.kvadr((-4.4, 0, z2 + 1.5), (.3, 1.6, .7), TRUP, STR, .03)
    vez(s, 8.2, 2.75, 1.05, STR, TM, 3); vez(s, -8.4, 2.75, 1.0, STR, TM, 3, -1)
    uzly(s, 10.35, P, 3.6, 2.5, 2.6, 12, .8, .95, .8, TM, -1)
    uzly(s, -10.55, P, 3.6, 2.5, 2.6, 12, .8, .95, .8, TM, 1)
    seda = [SV, STR, STR, TM, TM, REZ]
    s.drobnosti(telo, 130, seda, .46, lambda c, n: n.z > .3 or n.z < -.3, .6)
    s.drobnosti(zad + prid, 90, seda, .44, lambda c, n: True, .6)


# ---------- zpracování a zápis ----------

def slouci(s, jmeno):
    """Spojí díly do jednoho meshe; vrátí objekt a tabulku materiálů a barev."""
    slev = bmesh.new(); lv = slev.faces.layers.int.new('dil'); meta = []
    for i, (bm, mat, barva, zkos, deleni) in enumerate(s.dily):
        roz = [max(v.co[k] for v in bm.verts) - min(v.co[k] for v in bm.verts) for k in range(3)]
        if not s.blizko and mat not in SVITI and (max(roz) < 1.0 or sorted(roz)[1] < .13):
            meta.append((mat, barva)); bm.free(); continue        # na dálku by to byl půlpixel
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if zkos > .015:
            hr = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
            bmesh.ops.bevel(bm, geom=hr, offset=zkos, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
        if deleni and mat == TRUP:                # velké plochy rozdělit, ať se na nich udrží stín
            for _ in range(3):
                dl = [e for e in bm.edges if e.calc_length() > (1.9 if s.blizko else 5.5)]
                if not dl: break
                bmesh.ops.subdivide_edges(bm, edges=dl, cuts=1, use_grid_fill=True)
        me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
        pred = len(slev.faces); slev.from_mesh(me); slev.faces.ensure_lookup_table()
        for f in slev.faces[pred:]: f[lv] = i; f.smooth = True
        bpy.data.meshes.remove(me); meta.append((mat, barva))
    for e in slev.edges:
        if len(e.link_faces) != 2 or e.calc_face_angle(0) > math.radians(32): e.smooth = False
    bmesh.ops.triangulate(slev, faces=slev.faces)
    me = bpy.data.meshes.new(jmeno); slev.to_mesh(me); slev.free()
    ob = bpy.data.objects.new(jmeno, me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    return ob, meta


def zastin(ob, vzdalenost, vzorky):
    me = ob.data; ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    me.materials.append(bpy.data.materials.new('m'))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = vzorky
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = vzdalenost
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    ao = [0.0] * (len(me.loops) * 4); me.color_attributes['ao'].data.foreach_get('color', ao)
    return ao[::4]


def uloz_glb(cesta, jmeno, ob, meta, ao, body):
    me = ob.data; dil = me.attributes['dil'].data; skup = {}
    mez = max(abs(c) for v in me.vertices for c in v.co)
    for p in me.polygons:
        mat, barva = meta[dil[p.index].value]; vrch, mapa, idx = skup.setdefault(mat, ([], {}, []))
        zaklad = lin(barva); n = p.normal; o = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; cn = me.corner_normals[li].vector; c = zaklad
            if mat not in SVITI:
                st = .16 + .84 * max(0, min(1, ao[li])) ** 1.25
                st *= 1 + .16 * noise.fractal(co * .55, 1.0, 2.0, 3)      # nerovnoměrný nátěr
                c = [max(0, min(1, x * st)) for x in zaklad]
            # UV krychlovou projekcí: podélný směr je vždy U, ať desky běží podél lodi
            u, v = ((co.y, co.z), (co.x, co.z), (co.x, co.y))[o]
            t = (*(int(round(q / mez * 32767)) for q in (co.x, co.z, -co.y)),
                 *(int(round(max(-1, min(1, q)) * 127)) for q in (cn.x, cn.z, -cn.y)),
                 *(int(round(255 * q)) for q in c), int(round(u * UV_KROK)), int(round(v * UV_KROK)))
            j = mapa.get(t)
            if j is None: j = mapa[t] = len(vrch); vrch.append(t)
            idx.append(j)
    bin_ = bytearray(); pohledy = []; pristupy = []; prim = []; troj = nv = 0
    def pohled(data, cil, krok=None):
        while len(bin_) % 4: bin_.append(0)
        v = dict(buffer=0, byteOffset=len(bin_), byteLength=len(data), target=cil)
        if krok: v['byteStride'] = krok
        bin_.extend(data); pohledy.append(v); return len(pohledy) - 1
    materialy = sorted(skup)
    for m in materialy:
        vrch, _, idx = skup[m]
        # prokládaný vrchol 20 B: poloha 3×i16 +2, normála 3×i8 +1, barva 4×u8, UV 2×i16
        pv = pohled(b''.join(struct.pack('<3hh3bb4B2h', *v[:3], 0, *v[3:6], 0, *v[6:9], 255, *v[9:]) for v in vrch), 34962, 20)
        velky = len(vrch) > 65535; pi = pohled(struct.pack('<%d%s' % (len(idx), 'I' if velky else 'H'), *idx), 34963)
        z = len(pristupy); mn = [min(v[i] for v in vrch) / 32767 for i in range(3)]; mx = [max(v[i] for v in vrch) / 32767 for i in range(3)]
        pristupy.extend([dict(bufferView=pv, byteOffset=0, componentType=5122, normalized=True, count=len(vrch), type='VEC3', min=mn, max=mx),
                         dict(bufferView=pv, byteOffset=8, componentType=5120, normalized=True, count=len(vrch), type='VEC3'),
                         dict(bufferView=pv, byteOffset=12, componentType=5121, normalized=True, count=len(vrch), type='VEC4'),
                         dict(bufferView=pv, byteOffset=16, componentType=5122, count=len(vrch), type='VEC2'),
                         dict(bufferView=pi, componentType=5125 if velky else 5123, count=len(idx), type='SCALAR')])
        prim.append(dict(attributes=dict(POSITION=z, NORMAL=z + 1, COLOR_0=z + 2, TEXCOORD_0=z + 3), indices=z + 4, material=len(prim)))
        troj += len(idx) // 3; nv += len(vrch)
    g = dict(asset=dict(version='2.0', generator='tools/blender/lode.py'), scene=0, scenes=[dict(nodes=[0])],
             extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
             nodes=[dict(name=jmeno, mesh=0, scale=[mez] * 3, extras=body)], meshes=[dict(name=jmeno, primitives=prim)],
             materials=[dict(name=m) for m in materialy], accessors=pristupy, bufferViews=pohledy, buffers=[dict(byteLength=len(bin_))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    with open(cesta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    print(f'{os.path.basename(cesta)}: {troj} trojúhelníků, {nv} vrcholů, {os.path.getsize(cesta) / 1000:.0f} kB', flush=True)


LODE = {'bastion': (bastion, 11), 'burgos': (burgos, 23)}
for jmeno in VYBER or LODE:
    stavba, seed = LODE[jmeno]
    for blizko in (True, False):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s = Lod(blizko, seed); stavba(s); ob, meta = slouci(s, jmeno)
        ao = zastin(ob, 2.6, 64 if blizko else 96)
        uloz_glb(os.path.join(VYSTUP, jmeno + ('' if blizko else '-mala') + '.glb'), jmeno, ob, meta, ao, s.body)
