"""Království Avalon: čisté linie, šípová příď, skloněná věž, šachty pod společnou římsou."""
import math
from mathutils import Matrix, Vector
from stavebnice import *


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


# ---------- společné díly Avalonu ----------

SV, STR, TM, PRUH = 0xA9B7C0, 0x8595A0, 0x4C5963, 0x2F8F86
SEDA = [SV, STR, STR, TM]


def rada_sachet(s, n, stred, krok, y, z, m, hran=18):
    """Zapuštěná řada kulatých šachet pod společnou římsou, na obou bocích."""
    d = n * krok
    for k in (-1, 1):
        for zz in (z + .7 * m, z - .7 * m): s.kvadr((stred, k * (y + .06), zz), (d + .3 * m, .24, .11 * m), TRUP, SV, .02)
        for i in range(n):
            x = stred + d / 2 - krok * (i + .5)
            s.kvadr((x + krok / 2, k * (y + .04), z), (.16 * m, .22, 1.32 * m), TRUP, SV, .02)
            s.kvadr((x, k * y, z), (krok * .88, .1, 1.24 * m), TMA, 0x14181C)
            s.valec((x, k * y, z), (x, k * (y + .13), z), .52 * m, TRUP, TM, hran); s.valec((x, k * (y + .1), z), (x, k * (y + .15), z), .4 * m, TMA, 0x0A0C0E, hran)
            if s.blizko:
                s.valec((x, k * (y + .06), z), (x, k * (y + .2), z), .2 * m, TRUP, 0xC9CED2, max(6, hran - 8), .05)
                s.kvadr((x - .34 * krok, k * (y + .07), z + .5 * m), (.12, .06, .07), SVETLA, 0xFF3A28)
            s.kvadr((x, k * (y + .07), z + .58 * m), (krok * .46, .05, .06), SACHTA, 0xFFFFFF)
            s.bod('sachty-' + lp(k), (x, k * (y + .2), z))
        s.kvadr((stred - d / 2, k * (y + .04), z), (.16 * m, .22, 1.32 * m), TRUP, SV, .02)


def paprsky(s, xs, st, uhel, m):
    """Energetické zbraně pod šachtami."""
    for k in (-1, 1):
        for x in xs:
            p, b = na_plasti(st, PA, x, uhel); p.y *= k; v = Vector((0, k * .9, -.3)).normalized()
            s.kvadr(p, (.95 * m, .5 * m, .42 * m), TRUP, TM, .05); s.valec(p + v * .1, p + v * .5 * m, .16 * m, TMA, 0x1A2026, 12); s.valec(p + v * .46 * m, p + v * .54 * m, .1 * m, UZLY, 0xFFFFFF, 10)


def protirakety(s, xs, st, uhel, m):
    for k in (-1, 1):
        for x in xs:
            p, b = na_plasti(st, PA, x, uhel if k > 0 else math.pi - uhel)
            s.kvadr(p, (.8 * m, .56 * m, .16), TRUP, TM, .02, b)
            for j in range(4 if s.blizko else 0): s.kvadr(p + b @ Vector(((-.27 + j * .18) * m, 0, .085)), (.11 * m, .36 * m, .02), TMA, 0x0C0F12, 0, b)
            s.bod('cm-' + lp(k), p + b.col[2] * .15)


def bodova(s, mista, m=1.0):
    """Věžičky bodové obrany; mista = (x, stanice, úhel)."""
    for k in (-1, 1):
        for x, st, uhel in mista:
            p, b = na_plasti(st, PA, x, uhel); y, z = p.y, p.z
            s.valec((x, k * y, z - .1), (x, k * y, z + .16 * m), .24 * m, TRUP, TM, 12); s.valec((x, k * y, z + .1 * m), (x, k * y, z + .36 * m), .18 * m, TRUP, SV, 12, .1 * m)
            if s.blizko:
                for j in (-1, 1): s.valec((x + j * .07, k * y, z + .26 * m), (x + j * .07, k * (y + .42 * m), z + .34 * m), .028, TMA, 0x30363C, 6)
            s.bod('pdlc-' + lp(k), (x, k * (y + .1), z + .3 * m))


def okna_vezi(s, rady):
    """rady = (x0, x1, y, z, krok, plnost), zrcadlí se na oba boky."""
    for k in (-1, 1):
        for x0, x1, y, z, krok, plno in rady: s.okna((x0, k * y, z), (x1, k * y, z), krok, plno, (0, k, .2))


# ---------- Vichr: jehla s nízkou kabinou a dvojicí vykloněných ocasních ploch ----------

def vichr(s):
    st = [(-7.4, 1.55, 1.1, 1.15), (-5.8, 1.95, 1.45, 1.5), (3.6, 2.0, 1.45, 1.55), (6.0, 1.6, 1.15, 1.25)]
    telo = s.trup(st, PA, STR, .72, .024, .028)
    prid = s.trup([(6.0, 2.1, .95, 1.05), (6.4, 3.0, 1.05, 1.15), (7.2, 3.3, 1.0, 1.1), (9.6, 1.55, .72, .9), (12.9, .14, .12, .22)], PA, SV, .7, .024, .028)
    zs = [(-10.3, 1.9, .95, 1.0), (-9.6, 2.35, 1.1, 1.15), (-8.0, 2.4, 1.1, 1.15), (-7.4, 1.8, .9, .95)]
    zad = s.trup(zs, PA, SV, .7, .024, .028)
    for k in (-1, 1):
        deska(s, [(-6.6, 1.7), (-8.6, 3.6), (-12.6, 4.3), (-11.2, 3.0), (-10.0, 1.9)], -.2, .14, SV, .03, .97, k=k)      # vlaštovčí ocas v půdorysu
        plachta(s, [(-7.0, .8), (-9.6, .8), (-11.8, 3.9), (-10.7, 3.9)], k * 1.2, .24, SV, .1, .02, naklon=k * 1.35)
        s.kvadr((-12.4, k * 4.2, -.03), (.2, .1, .12), SVETLA, 0xFF3A28); s.kvadr((9.2, k * 1.75, .1), (.35, .1, .1), SVETLA, 0xFFFFFF)
        s.kvadr((0, k * 1.93, .62), (8.6, .05, .1), TRUP, PRUH)
        s.hranol((-10.0, -8.2, .14, -.9), (-10.8, -9.8, .08, -2.1), TRUP, SV, .02, k * 1.2)
    # kabina: nízký klín splývající s hřbetem
    s.hranol((-5.6, 3.4, 1.7, 1.35), (-4.8, .6, 1.05, 2.0), TRUP, SV, .05)
    s.hranol((-4.6, -.2, 1.2, 1.95), (-4.4, -1.6, .8, 2.95), TRUP, SV, .04); s.hranol((-3.9, -1.7, 1.7, 2.5), (-3.9, -2.0, 1.5, 2.7), TRUP, STR, .03)
    okna_vezi(s, [(-3.8, -1.9, .84, 2.6, .15, .9), (-4.4, 0, .74, 1.72, .19, .5), (-4, 3.4, 1.84, .82, .3, .35)])
    s.okna((-1.7, -.7, 2.6), (-1.7, .7, 2.6), .15, .95, (1, 0, .1))
    s.stozar((-3.9, 0, 2.9), 2.7, 1.5, STR, 3, .08); vez(s, 4.0, 1.38, .62, SV, TM)
    rada_sachet(s, 3, -.4, 1.9, 2.0, -.06, 1.05); paprsky(s, (1.9, -2.6), st, -.55, .8)
    protirakety(s, (2.1, -5.0), st, .92, .9); bodova(s, ((8.0, [(7.2, 3.3, 1.0, 1.1), (9.6, 1.55, .72, .9)], .5), (-3.0, st, .8), (-8.7, zs, .7)), .85)
    uzly(s, 6.05, PA, 2.3, 1.0, 1.1, 12, .42, .42, .3, STR, -1); uzly(s, -7.45, PA, 1.95, 1.0, 1.05, 12, .42, .42, .3, STR, 1)
    for y in (-.85, .85): tryska(s, -10.2, y, 0, .66, TM, .8)
    s.drobnosti(telo, 90, SEDA, .25, lambda c, n: abs(n.z) > .3); s.drobnosti(prid + zad, 60, SEDA, .22, lambda c, n: abs(n.z) > .5)


# ---------- Sokol: průzkumník s rozpjatými křídly, gondolami čidel a kopulí na věži ----------

def sokol(s):
    st = [(-8.6, 1.75, 1.25, 1.3), (-6.6, 2.2, 1.7, 1.75), (4.6, 2.3, 1.75, 1.85), (7.6, 1.85, 1.35, 1.45)]
    telo = s.trup(st, PA, STR, .76, .025, .03)
    ps = [(7.6, 2.5, 1.1, 1.2), (8.0, 3.4, 1.25, 1.35), (9.4, 3.8, 1.25, 1.35), (11.6, 2.9, 1.0, 1.2), (13.2, 1.7, .7, .95), (14.0, .7, .35, .5)]
    prid = s.trup(ps, PA, SV, .76, .025, .03)
    zs = [(-12.4, 2.1, 1.1, 1.2), (-11.6, 2.75, 1.3, 1.4), (-9.6, 2.9, 1.35, 1.45), (-8.6, 2.1, 1.1, 1.2)]
    zad = s.trup(zs, PA, SV, .76, .025, .03)
    for k in (-1, 1):
        # křídla dopředu vysunutá, na koncích gondoly s čidly
        deska(s, [(-3.2, 1.9), (-8.4, 1.9), (-7.0, 6.2), (-4.6, 6.2)], .55, .9, SV, .03, .97, k=k)
        s.valec((-8.6, k * 6.3, .72), (-3.6, k * 6.3, .72), .5, TRUP, STR, 16); s.valec((-3.6, k * 6.3, .72), (-2.2, k * 6.3, .72), .5, TRUP, SV, 16, .1); s.valec((-8.6, k * 6.3, .72), (-9.3, k * 6.3, .72), .5, TRUP, TM, 16, .24)
        for i in range(4 if s.blizko else 0): s.valec((-4.2 - i * 1.1, k * 6.3, .72), (-4.4 - i * 1.1, k * 6.3, .72), .56, TRUP, TM, 16)
        s.stozar((-5.4, k * 6.3, 1.2), 1.7, .5, STR, 2, .05); s.kvadr((-2.25, k * 6.3, .72), (.14, .14, .14), SVETLA, 0xFFFFFF)
        s.okna((-4.4, k * 6.78, .8), (-8.0, k * 6.78, .8), .22, .5, (0, k, .1)); s.kvadr((0, k * 2.22, .74), (10.6, .05, .11), TRUP, PRUH)
        s.kvadr((-12.0, k * 2.6, .5), (.2, .1, .1), SVETLA, 0xFF3A28)
    plachta(s, [(-8.8, -1.2), (-11.6, -1.2), (-12.6, -3.8), (-11.6, -3.8)], 0, .3, SV, .12, .02)
    # nízká věž s velkou kopulí dálkových čidel
    s.hranol((-7.4, 5.0, 1.8, 1.65), (-6.0, 2.6, 1.15, 2.2), TRUP, SV, .05); s.hranol((-4.8, 1.2, 1.5, 2.15), (-4.4, -.8, 1.05, 3.5), TRUP, SV, .05)
    s.hranol((-3.9, -.9, 2.1, 3.0), (-3.9, -1.3, 1.9, 3.24), TRUP, STR, .03); s.valec((-3.0, 0, 3.4), (-3.0, 0, 4.0), .55, TRUP, TM, 16)
    koule(s, (-3.0, 0, 4.9), 1.25, SV, z=.86); s.valec((-3.0, 0, 4.78), (-3.0, 0, 4.98), 1.3, TRUP, TM, 24)
    okna_vezi(s, [(-3.8, -1.1, 1.04, 3.12, .15, .9), (-4.6, .6, .88, 2.5, .19, .5), (-4.4, -.5, .7, 3.3, .19, .5), (-5, 5, 2.13, .95, .3, .35)])
    s.okna((-.85, -.85, 3.12), (-.85, .85, 3.12), .15, .95, (1, 0, .1)); s.stozar((-6.4, 0, 2.1), 2.6, 1.2, STR, 3, .08)
    vez(s, 5.9, 1.6, .7, SV, TM)
    rada_sachet(s, 5, -.5, 1.72, 2.3, -.08, 1.0); paprsky(s, (3.2, 0, -3.2), st, -.55, .9)
    protirakety(s, (3.0, .6, -1.8), st, .92, .95)
    bodova(s, ((9.8, ps, .5), (4.6, st, .75), (-5.9, st, .8), (-10.4, zs, .7)), .92)
    uzly(s, 7.7, PA, 2.7, 1.2, 1.3, 14, .46, .46, .32, STR, -1); uzly(s, -8.7, PA, 2.3, 1.2, 1.3, 14, .46, .46, .32, STR, 1)
    for y, r in ((-1.25, .55), (0, .7), (1.25, .55)): tryska(s, -12.3, y, 0, r, TM, .85)
    s.drobnosti(telo, 110, SEDA, .27, lambda c, n: abs(n.z) > .3); s.drobnosti(prid + zad, 70, SEDA, .24, lambda c, n: abs(n.z) > .5)


# ---------- Praporec: rozeklaná příď jako vlajka, dvě plachty za sebou, dlouhý kýl ----------

def praporec(s):
    st = [(-12.4, 2.4, 1.75, 1.85), (-10.6, 2.8, 2.15, 2.25), (8.6, 3.0, 2.2, 2.35), (11.2, 2.5, 1.7, 1.8)]
    telo = s.trup(st, PA, STR, .9, .028, .032)
    ps = [(11.2, 3.6, 1.35, 1.5), (11.7, 4.7, 1.5, 1.65), (13.4, 4.9, 1.45, 1.6)]
    prid = s.trup(ps, PA, SV, .85, .028, .032)
    zs = [(-17.4, 3.0, 1.45, 1.55), (-16.6, 3.8, 1.7, 1.8), (-13.6, 4.1, 1.75, 1.85), (-12.4, 3.0, 1.45, 1.55)]
    zad = s.trup(zs, PA, SV, .85, .028, .032)
    s.kvadr((13.5, 0, 0), (.3, 3.4, 1.7), TMA, 0x0B0E11)
    for y in (-.8, 0, .8): s.valec((13.5, y, 0), (15.2, y, 0), .22, TMA, 0x3A4147, 12, .17)
    for k in (-1, 1):
        # dvě čepele přídě
        for z0, z1, u in ((-.05, 1.28, .8), (-.05, -1.4, .8)): deska(s, [(13.2, 1.7), (13.2, 4.75), (15.0, 4.6), (19.4, 3.0), (19.4, 2.7), (15.6, 1.9)], z0, z1, SV, .04, u, k=k)
        s.kvadr((19.3, k * 2.85, .1), (.3, .16, .12), SVETLA, 0xFFFFFF); s.kvadr((16.8, k * 3.85, .0), (2.6, .08, .1), TRUP, PRUH, 0)
        plachta(s, [(-13.2, 1.3), (-16.4, 1.3), (-18.6, 4.2), (-17.2, 4.2)], k * 2.7, .26, SV, .12, .02, naklon=k * .5); plachta(s, [(-13.4, -1.4), (-16.0, -1.4), (-17.4, -3.4), (-16.4, -3.4)], k * 2.2, .24, SV, .1, .02)
        s.kvadr((-1, k * 2.92, .95), (18.0, .05, .12), TRUP, PRUH); s.kvadr((-17.0, k * 3.7, .5), (.2, .1, .1), SVETLA, 0xFF3A28)
    # zadní velká plachta
    s.hranol((-12.0, 9.6, 2.1, 2.1), (-10.4, 7.0, 1.35, 2.75), TRUP, SV, .06)
    s.hranol((-10.0, -2.6, 1.85, 2.65), (-10.2, -4.8, 1.4, 4.1), TRUP, SV, .06); s.hranol((-10.0, -5.1, 1.3, 4.05), (-10.5, -6.8, 1.0, 5.9), TRUP, SV, .05); s.hranol((-10.3, -7.1, .9, 5.85), (-11.0, -8.6, .55, 7.8), TRUP, SV, .04)
    s.hranol((-9.4, -6.2, 2.4, 5.2), (-9.5, -6.8, 2.2, 5.46), TRUP, STR, .04); s.stozar((-10.2, 0, 7.7), 2.5, 1.3, STR, 3, .1)
    # přední menší plachta: velitelská věž flotily
    s.hranol((-.4, 5.6, 1.6, 2.7), (-.6, 3.0, 1.15, 3.9), TRUP, SV, .05); s.hranol((-.4, 2.8, 1.05, 3.85), (-.9, 1.2, .7, 5.2), TRUP, SV, .04); s.hranol((.2, 2.6, 2.0, 4.1), (.1, 2.2, 1.8, 4.34), TRUP, STR, .03); s.stozar((-.2, 0, 5.1), 1.8, .9, STR, 2, .08)
    okna_vezi(s, [(-9.4, -6.5, 1.19, 5.33, .16, .85), (-9.6, -3.4, .86, 3.3, .2, .55), (-9.8, -5.6, .62, 4.8, .2, .6), (-10, -7.4, .42, 6.6, .2, .5), (.3, 2.4, 1.0, 4.22, .15, .9), (-.2, 4.0, .74, 3.2, .2, .5), (-9, 8, 2.8, 1.2, .3, .35), (12, 13.2, 4.3, .85, .3, .4)])
    s.okna((-6.25, -1.0, 5.33), (-6.25, 1.0, 5.33), .16, .95, (1, 0, .1)); s.okna((2.65, -.8, 4.22), (2.65, .8, 4.22), .16, .95, (1, 0, .1))
    # dlouhý střední kýl
    plachta(s, [(5.4, -2.0), (-6.6, -2.0), (-4.6, -4.4), (.8, -4.4)], 0, .7, SV, .24, .04); s.kvadr((.7, 0, -4.4), (.16, .16, .16), SVETLA, 0xFFFFFF)
    vez(s, 10.4, 2.0, .85, SV, TM); vez(s, 7.3, 2.65, .85, SV, TM); vez(s, -12.0, 2.0, .75, SV, TM, 2, -1)
    rada_sachet(s, 10, -1.0, 1.72, 2.96, -.1, 1.05); paprsky(s, (7.0, 3.4, -.2, -3.8, -7.4), st, -.56, 1.0)
    protirakety(s, (6.2, 4.2, 2.2, .2, -1.8, -3.8, -5.8), st, .92, .95)
    bodova(s, ((12.6, ps, .4), (9.6, st, .75), (5.2, st, .72), (-2.8, st, .72), (-8.6, st, .72), (-11.4, st, .8), (-14.6, zs, .6)), 1.0)
    uzly(s, 11.35, PA, 3.7, 1.5, 1.65, 16, .52, .52, .36, STR, -1); uzly(s, -12.55, PA, 3.2, 1.6, 1.7, 16, .52, .52, .36, STR, 1)
    for y in (-2.1, -.72, .72, 2.1): tryska(s, -17.3, y, 0, .66, TM, 1.0)
    s.drobnosti(telo, 120, SEDA, .32, lambda c, n: abs(n.z) > .3); s.drobnosti(prid + zad, 60, SEDA, .28, lambda c, n: abs(n.z) > .5)


# ---------- Vladař: koruna ze tří plachet, široká ramena, dvě řady šachet ----------

def vladar(s):
    st = [(-14.2, 3.6, 2.9, 3.0), (-12.0, 4.2, 3.5, 3.6), (10.0, 4.3, 3.5, 3.7), (13.0, 3.6, 2.6, 2.8)]
    telo = s.trup(st, PA, STR, 1.45, .032, .036)
    ps = [(13.0, 4.8, 2.0, 2.2), (13.6, 6.2, 2.2, 2.4), (15.4, 6.4, 2.1, 2.3), (18.4, 5.0, 1.7, 2.0), (20.6, 3.0, 1.2, 1.6), (21.6, 1.7, .7, 1.0)]
    prid = s.trup(ps, PA, SV, 1.3, .032, .036)
    zs = [(-20.4, 4.2, 2.2, 2.4), (-19.4, 5.1, 2.5, 2.7), (-15.6, 5.4, 2.6, 2.8), (-14.2, 4.2, 2.2, 2.4)]
    zad = s.trup(zs, PA, SV, 1.3, .032, .036)
    s.trup([(13.2, 4.0, 2.9, 3.0), (15.6, 3.9, 2.7, 2.8), (18.0, 1.8, 1.7, 2.0)], PA, STR, 1.0, .03, .03)       # druhé patro hlavice
    for k in (-1, 1):
        # ramena: vnější galerie nad šachtami
        deska(s, [(9.8, 3.7), (7.6, 5.5), (-9.6, 5.5), (-12.0, 3.7)], 1.75, 2.35, SV, .06, .97, k=k); deska(s, [(9.0, 3.6), (7.0, 5.1), (-9.0, 5.1), (-11.2, 3.6)], -2.6, -2.1, STR, .05, .97, k=k)
        s.okna((-9.2, k * 5.5, 2.06), (7.2, k * 5.5, 2.06), .4, .55, (0, k, 0), .09)
        plachta(s, [(-14.6, 1.9), (-19.0, 1.9), (-22.0, 5.4), (-20.2, 5.4)], k * 3.8, .34, SV, .14, .03, naklon=k * .9)
        # boční věže koruny
        s.hranol((-12.2, -5.8, 1.2, 3.1), (-12.4, -7.6, .95, 5.0), TRUP, SV, .05, k * 2.2); s.hranol((-12.2, -7.9, .9, 4.95), (-13, -9.6, .5, 7.2), TRUP, SV, .04, k * 2.2); s.stozar((-12.2, k * 2.2, 7.1), 1.8, 1.0, STR, 2, .07)
        s.okna((-12.0, k * 2.78, 4.1), (-7.2, k * 2.78, 4.1), .2, .6, (0, k, .2)); s.okna((-12.2, k * 2.6, 6.0), (-9.2, k * 2.6, 6.0), .2, .5, (0, k, .2))
        s.kvadr((-1, k * 5.52, 1.86), (17, .05, .1), TRUP, PRUH, 0); s.kvadr((21.2, k * 1.7, .1), (.4, .14, .14), SVETLA, 0xFFFFFF); s.kvadr((-20.0, k * 4.9, .8), (.24, .12, .12), SVETLA, 0xFF3A28)
        s.valec((5.6, k * 1.4, 3.7), (5.6, k * 1.4, 4.1), .45, TRUP, SV, 16, .26)
    # hlavní plachta: nejvyšší bod celé flotily
    s.hranol((-13.0, 11.0, 2.6, 3.35), (-11.4, 8.4, 1.8, 4.1), TRUP, SV, .07)
    s.hranol((-6, 8, 2.4, 4.0), (-6, 5, 1.8, 5.8), TRUP, SV, .06); s.hranol((-5.8, 4.6, 1.7, 5.75), (-6.2, 1.8, 1.35, 7.9), TRUP, SV, .06); s.hranol((-6, 1.4, 1.25, 7.85), (-6.7, -1, .95, 10.0), TRUP, SV, .05); s.hranol((-6.4, -1.4, .85, 9.95), (-7.4, -4, .5, 12.0), TRUP, SV, .04)
    s.hranol((-5, 0.4, 3.0, 8.6), (-5.1, -0.4, 2.7, 8.95), TRUP, STR, .05); s.hranol((-5, 4, 2.5, 6.4), (-5, 3.4, 2.3, 6.66), TRUP, STR, .04)
    s.stozar((-6.2, 0, 11.9), 3.0, 1.5, STR, 4, .13); s.stozar((1.4, 0, 7.7), 1.9, .8, STR, 2, .09)
    okna_vezi(s, [(-4.9, 0, 1.47, 8.78, .18, .9), (-4.9, 3.7, 1.24, 6.53, .18, .85), (-5.6, 6.2, 1.1, 4.8, .22, .6), (-5.6, 3, .82, 7.2, .22, .55), (-6.2, 0, .6, 9.4, .2, .55), (-6.8, -2.8, .38, 11.0, .2, .5), (14, 16.4, 5.7, 1.3, .3, .45), (-18.6, -15.4, 4.9, 1.6, .3, .45)])
    s.okna((.35, -1.3, 8.78), (.35, 1.3, 8.78), .18, .95, (1, 0, .1)); s.okna((4.0, -1.1, 6.53), (4.0, 1.1, 6.53), .18, .95, (1, 0, .1))
    # přední plachta: malý můstek admirála
    s.hranol((9.0, 13.2, 1.5, 3.3), (8.9, 11.6, 1.1, 4.7), TRUP, SV, .05); s.hranol((9.0, 11.4, 1.0, 4.65), (8.4, 9.9, .55, 6.7), TRUP, SV, .04); s.stozar((8.9, 0, 6.6), 1.4, .7, STR, 2, .07); s.okna((9.2, .55, 5.4), (10.6, .5, 5.4), .2, .6, (0, 1, .2)); s.okna((9.2, -.55, 5.4), (10.6, -.5, 5.4), .2, .6, (0, -1, .2))
    plachta(s, [(4.0, -3.4), (-9.0, -3.4), (-8.4, -6.8), (-4.6, -6.8)], 0, 1.1, SV, .34, .05); s.hranol((11.6, 17.0, .7, -1.9), (15.4, 17.1, .2, -5.2), TRUP, SV, .04); s.kvadr((17.0, 0, -5.1), (.2, .2, .2), SVETLA, 0xFFFFFF)
    vez(s, 15.6, 2.7, 1.1, SV, TM, 3); vez(s, -14.6, 3.0, .95, SV, TM, 3, -1)
    rada_sachet(s, 7, -.9, 2.35, 4.26, .78, 1.12, 12); rada_sachet(s, 7, -.9, 2.35, 4.26, -.9, 1.12, 12)
    paprsky(s, (8.6, 5.6, 2.4, -.8, -4.0, -7.2, -10.2), st, -.78, 1.15)
    protirakety(s, [9.0 - i * 1.95 for i in range(11)], st, 1.0, .95)
    bodova(s, [(17.0, ps, .4), (14.2, ps, .45)] + [(x, st, .86) for x in (11.8, 8.0, 4.0, 0, -4.0, -11.0, -13.6)] + [(-15.8, zs, .6), (-18.8, zs, .6)], 1.15)
    uzly(s, 13.15, PA, 4.9, 2.4, 2.6, 16, .62, .66, .5, STR, -1); uzly(s, -14.35, PA, 4.4, 2.5, 2.7, 16, .62, .66, .5, STR, 1)
    for y, z, r in ((-2.7, 0, .85), (0, .95, .85), (0, -1.05, .85), (2.7, 0, .85)): tryska(s, -20.3, y, z, r, TM, 1.2)
    s.drobnosti(telo, 60, SEDA, .38, lambda c, n: abs(n.z) > .3); s.drobnosti(prid + zad, 36, SEDA, .34, lambda c, n: abs(n.z) > .5)


# ---------- Kurýr: kabina a dvě gondoly uprostřed velkého impelerového prstence ----------

def kuryr(s):
    st = [(-5.0, .95, .8, .8), (-2.0, 1.35, 1.1, 1.05), (2.4, 1.3, 1.0, 1.0), (5.6, .8, .6, .7), (8.4, .1, .08, .14)]
    telo = s.trup(st, PA, SV, .6, .02, .024)
    s.hranol((-1.8, 3.8, 1.3, .85), (-1.4, 1.6, .8, 1.5), TRUP, STR, .04); s.okna((1.9, -.42, 1.35), (1.9, .42, 1.35), .13, 1, (1, 0, .5), .1)
    okna_vezi(s, [(-1.2, 1.7, .56, 1.2, .14, .85), (-3.5, 2.0, 1.22, .4, .2, .5)])
    # prstenec je větší než trup sám
    s.prstenec(-1.2, 0, 0, 2.75, 2.75, 1.3, TRUP, STR, 28); s.prstenec(-.9, 0, 0, 2.5, 2.9, .5, TRUP, SV, 28)
    kruh = [(math.cos(i * math.pi / 8), math.sin(i * math.pi / 8)) for i in range(16)]
    uzly(s, -.75, kruh, 2.7, 2.7, 2.7, 12, .4, .4, .34, TM, 1); uzly(s, -2.75, kruh, 2.7, 2.7, 2.7, 12, .4, .4, .34, TM, -1)
    for i in range(3):
        a = math.pi / 2 + i * 2 * math.pi / 3; s.valec((-1.8, math.cos(a) * .8, math.sin(a) * .8), (-1.8, math.cos(a) * 2.7, math.sin(a) * 2.7), .2, TRUP, TM, 10)
    for k in (-1, 1):
        s.valec((-7.2, k * 1.5, -.1), (-3.4, k * 1.5, -.1), .62, TRUP, STR, 16); s.valec((-3.4, k * 1.5, -.1), (-2.4, k * 1.5, -.1), .62, TRUP, SV, 16, .3); s.kvadr((-5.2, k * .9, 0), (2.2, .8, .3), TRUP, TM, .04)
        tryska(s, -7.1, k * 1.5, -.1, .58, TM, .8)
        plachta(s, [(-4.6, .5), (-6.6, .5), (-7.9, 1.9), (-7.1, 1.9)], k * 1.5, .16, SV, .07, .02, naklon=k * .4)
        s.kvadr((4.6, k * .98, .02), (3.4, .05, .09), TRUP, PRUH, 0); s.kvadr((-7.4, k * 1.95, 1.85), (.12, .1, .1), SVETLA, 0xFF3A28)
    s.kvadr((8.2, 0, .1), (.2, .12, .1), SVETLA, 0xFFFFFF); s.stozar((-2.9, 0, 1.0), 2.9, .9, STR, 2, .06)
    protirakety(s, (3.4,), st, .95, .6); bodova(s, ((-3.6, st, .8),), .8)
    s.drobnosti(telo, 60, SEDA, .18, lambda c, n: abs(n.z) > .3)
