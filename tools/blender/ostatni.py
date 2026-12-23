"""Piráti (slepenec z cizích dílů, nesymetrický), obchodníci, Q-loď a stanice."""
import math
import bmesh
from mathutils import Matrix, Vector
from stavebnice import *
from imperium import bodova, citadela, kazematy, komin, mustek, paprsky, protirakety

AV, AVT = 0x9AA5AC, 0x6F7C85                                       # plechy z avalonských vraků
IM, IMT, TM, REZ = 0x857B6B, 0x665F54, 0x403C37, 0x7A3A26          # a z imperiálních
CERV, MODR = 0x8E3B2C, 0x3F6670
VRAK = [AV, AVT, IM, IMT, TM, REZ, CERV]


def zaplaty(s, plochy, kolik, velikost):
    """Velké přivařené pláty v barvách cizích lodí."""
    vyb = [p for p in plochy if p[2] > .6]
    for _ in range(kolik):
        c, n, a, dx = s.r.choice(vyb); ex = (Vector((1, 0, 0)) - n * n.x).normalized(); ey = n.cross(ex)
        s.kvadr(c + ex * (s.r.random() - .5) * dx * .5 + n * .04, (min(dx * 1.1, velikost * (.8 + s.r.random())), min(a / max(dx, .1) * .8, velikost * (.6 + s.r.random() * .6)), .14), TRUP, s.r.choice([AV, IM, CERV, CERV, MODR, REZ]), .02, Matrix((ex, ey, n)).transposed())


# ---------- Šalupa: žraločí tlama, jediný motor na výložníku vlevo, kabina vpravo ----------

def salupa(s):
    st = [(-6.4, 1.8, 1.4, 1.5), (4.4, 2.0, 1.6, 1.7)]
    telo = s.trup(st, PI_, IMT, 1.15, .05, .07); zaplaty(s, telo, 14, 1.3)
    s.trup([(4.4, 1.6, 1.2, 1.3), (5.4, 1.6, 1.2, 1.3)], PI_, TM, .6, .04, .05)
    # tlama: horní čelist z avalonského plechu, dolní z imperiálního, mezi nimi zuby
    plachta(s, [(5.4, 1.9), (8.2, 1.7), (11.8, .5), (11.6, .1), (7.4, .1), (5.4, -.4)], 0, 4.6, AV, 3.0, .08)
    plachta(s, [(5.4, -.7), (7.4, -.9), (10.6, -1.1), (10.9, -1.5), (8.6, -2.5), (5.4, -2.4)], 0, 4.0, IM, 3.4, .08)
    s.kvadr((7.2, 0, -.5), (2.6, 3.0, .9), TMA, 0x120806)
    for k in (-1, 1):
        for i in range(5):
            x = 7.7 + i * .78; y = k * (2.05 - i * .1)
            s.valec((x, y * .93, .12), (x + .08, y * .9, -.5), .2, TRUP, 0xD8D2C0, 5, .02)
            if i < 4: s.valec((x + .3, y * .86, -.95), (x + .36, y * .84, -.42), .18, TRUP, 0xD8D2C0, 5, .02)
        s.kvadr((9.0, k * 1.98, .82), (1.3, .08, .34), TRUP, CERV, 0, Matrix.Rotation(.3, 3, 'Y')); s.kvadr((9.2, k * 2.02, .84), (.3, .08, .2), SVETLA, 0xFFFFFF)
    # výložník s motorem jen na levoboku, na pravoboku nádrž o číslo menší
    prihrada(s, (-3.0, 1.8, .4), (-3.6, 4.6, .4), .9, TM, .8, .1); s.kvadr((-5.0, 3.2, .2), (1.0, 3.0, .4), TRUP, IMT, .05)
    s.trup([(-8.2, 1.15, 1.15, 1.15), (-2.2, 1.15, 1.15, 1.15), (-1.0, .7, .7, .7)], PA, AVT, 1.0, .04, .05)
    for bm, *_ in s.dily[-1:]: bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 5.3, .4))
    tryska(s, -8.1, 5.3, .4, 1.05, TM, 1.4, 1.3, 16)
    s.valec((-4.6, -2.6, -.6), (.6, -2.6, -.6), .72, TRUP, REZ, 14); s.valec((-4.8, -2.6, -.6), (-4.4, -2.6, -.6), .8, TRUP, TM, 14); s.valec((.2, -2.6, -.6), (.6, -2.6, -.6), .8, TRUP, TM, 14)
    s.trup([(-9.4, 1.7, 1.2, 1.3), (-6.4, 1.9, 1.3, 1.4)], PI_, IM, 1.0, .05, .07); tryska(s, -9.3, -.5, 0, .85, TM, .8, .8, 14)
    # kabina mimo osu, utržená ploutev
    s.hranol((-4.4, 1.2, 1.9, 1.5), (-4.0, .2, 1.4, 2.6), TRUP, IM, .06, -.75); mustek(s, -1.9, 2.55, 2.0, 1.9, -.75)
    s.okna((-3.6, -1.62, 2.1), (.2, -1.62, 2.1), .24, .5, (0, -1, .2), .09)
    plachta(s, [(-5.4, 1.2), (-8.2, 1.2), (-10.2, 3.9), (-9.3, 4.1), (-8.7, 3.3), (-8.3, 3.8)], .9, .26, AV, .1, .02)
    s.stozar((-2.8, -.2, 3.0), 2.4, .5, TM, 2, .07); s.stozar((-1.4, -1.4, 3.0), 1.2, -.3, TM, 1, .05)
    # čtyři šachty, na každém boku jinak vysoko
    kazematy_stranou(s, 1, ((2.2, .3), (-.7, .3)), 2.1, .9); kazematy_stranou(s, -1, ((2.6, .5), (-1.4, .75)), 2.1, .9)
    paprsek1(s, 3.8, 1.9, -1.2, 1); paprsek1(s, -5.0, -1.8, .2, -1)
    protirakety(s, ((3.4, 1.0, 1.75), (1.4, -1.2, 1.75), (-5.6, .2, 1.6)), .75); bodova(s, ((6.4, 1.2, 1.75), (2.0, .4, 1.55), (-7.8, -1.0, 1.3), (-3.4, 5.3, 1.5)), .85)
    uzly(s, 5.1, PI_, 2.1, 1.6, 1.7, 8, .6, .7, .6, TM, -1); uzly(s, -6.6, PI_, 2.2, 1.6, 1.7, 8, .6, .7, .6, TM, 1)
    s.drobnosti(telo, 90, VRAK, .4, lambda c, n: True, .5)


def kazematy_stranou(s, k, mista, y, m):
    """Jednotlivé šachty z různých lodí, každá jinak přivařená; mista = (x, z)."""
    for i, (x, z) in enumerate(mista):
        s.kvadr((x, k * (y + .05), z), (2.1 * m, .5, 1.7 * m), TRUP, [IM, AVT, CERV][i % 3], .06); s.kvadr((x, k * (y + .29), z), (1.5 * m, .1, 1.2 * m), TMA, 0x0E0D0C)
        s.valec((x, k * (y + .24), z), (x, k * (y + .46), z), .52 * m, TRUP, TM, 16); s.valec((x, k * (y + .4), z), (x, k * (y + .49), z), .4 * m, TMA, 0x080808, 16)
        if s.blizko: s.valec((x, k * (y + .4), z), (x, k * (y + .56), z), .2 * m, TRUP, 0xA89C86, 8, .05)
        s.kvadr((x, k * (y + .32), z + .7 * m), (.9 * m, .06, .08), SACHTA, 0xFFFFFF); s.bod('sachty-' + lp(k), (x, k * (y + .55), z))


def paprsek1(s, x, y, z, k):
    s.kvadr((x, y, z), (1.2, .7, .6), TRUP, TM, .05); s.valec((x, y + k * .3, z), (x, y + k * .75, z - .1), .19, TMA, 0x1A1A1A, 10); s.valec((x, y + k * .7, z - .1), (x, y + k * .8, z - .11), .12, UZLY, 0xFFFFFF, 8)


# ---------- Korzár: půl avalonské přídě, imperiální trup, bitevní věž mimo osu, kontejnery na boku ----------

def korzar(s):
    st = [(-7.4, 2.5, 1.9, 2.0), (6.0, 2.5, 1.9, 2.0)]
    telo = s.trup(st, PI_, IMT, 1.25, .055, .075); zaplaty(s, telo, 24, 1.6)
    s.trup([(6.0, 2.0, 1.5, 1.6), (7.0, 2.0, 1.5, 1.6)], PI_, TM, .6, .04, .05)
    # levá půlka přídě je avalonský šíp, pravá ucpaná hranatou krabicí
    deska(s, [(7.0, -.2), (7.0, 4.1), (8.4, 4.4), (10.6, 3.0), (14.4, .5), (14.6, -.2)], 0, 1.3, AV, .06, .82); deska(s, [(7.0, -.2), (7.0, 4.1), (8.4, 4.4), (10.6, 3.0), (14.4, .5), (14.6, -.2)], 0, -1.5, AVT, .06, .82)
    s.kvadr((9.3, -1.9, -.1), (4.6, 3.4, 2.9), TRUP, IM, .12); s.kvadr((11.8, -1.7, -.2), (.6, 2.2, 1.7), TRUP, CERV, .06)
    for z in (-.6, .4): s.valec((11.9, -1.7, z), (13.6, -1.7, z), .26, TMA, 0x1A1A1A, 12); s.valec((11.9, -1.7, z), (12.5, -1.7, z), .4, TRUP, TM, 12)
    s.kvadr((12.0, 2.1, .1), (.3, .12, .14), SVETLA, 0xFFFFFF); s.kvadr((12.15, -.9, .9), (.12, .5, .2), SVETLA, 0xFF3A28)
    # kontejnery s lupem přivázané na pravoboku
    for i, (x, z, b) in enumerate(((2.6, -.9, CERV), (-.2, -.9, MODR), (1.4, .75, IM), (-3.0, -.9, REZ))): s.kvadr((x, -4.1, z), (2.6, 1.5, 1.5), TRUP, b, .05); s.kvadr((x, -4.1, z), (.14, 1.6, 1.6), TRUP, TM, 0)
    for x in (3.6, .8, -2.4): prihrada(s, (x, -2.4, 1.7), (x, -4.7, 1.7), .5, TM, .7, .07); s.valec((x, -4.75, 1.8), (x, -4.75, -1.7), .07, TMA, 0x26241F, 6)
    # levobok zádi odkrytý až na žebra
    zad = s.trup([(-12.0, 3.0, 2.0, 2.1), (-8.6, 3.0, 2.0, 2.1)], PI_, IM, 1.05, .05, .08); s.trup([(-8.6, 2.0, 1.5, 1.6), (-7.4, 2.0, 1.5, 1.6)], PI_, TM, .6, .04, .05); zaplaty(s, zad, 6, 1.4)
    for i in range(6):
        x = -7.0 + i * .95; s.valec((x, 2.6, -1.9), (x, 3.9, -1.2), .12, TRUP, REZ, 6); s.valec((x, 3.9, -1.2), (x, 3.9, .9), .12, TRUP, REZ, 6); s.valec((x, 3.9, .9), (x, 2.6, 1.6), .12, TRUP, REZ, 6)
    s.valec((-7.2, 3.95, .1), (-1.9, 3.95, .1), .1, TRUP, REZ, 6); s.valec((-7.0, 3.0, 0), (-2.4, 3.0, 0), .5, TRUP, AVT, 12)
    tryska(s, -11.9, 1.0, .1, 1.45, TM, 1.6, 1.65, 18); tryska(s, -11.9, -1.7, .9, .72, TM, .8, .7, 12); tryska(s, -11.9, -1.7, -.9, .72, TM, 1.3, .85, 12)
    # vysoká pagoda z bitevní lodi posazená vlevo od osy
    z = citadela(s, -1.2, 1.85, 3.4, 2.8, (1.2, 1.1, 1.0), .5, .2); mustek(s, -.9, z, 2.0, 3.0, .5); s.hranol((-2.0, -.2, 1.2, z + .5), (-1.9, -.6, .8, z + 2.0), TRUP, AVT, .05, .5); s.kvadr((-1.2, .5, z + 2.1), (1.7, 1.9, .24), TRUP, CERV, .03)
    s.stozar((-1.4, .5, z + 2.2), 2.6, .4, TM, 3, .1); s.stozar((-2.6, -1.2, 1.9), 4.4, 1.0, TM, 2, .08); komin(s, -4.4, -.5, 1.85, 2.6, .55); komin(s, -5.6, .7, 1.85, 1.5, .4)
    vez(s, 3.4, 1.95, 1.25, IM, TM, 3); plachta(s, [(-8.8, 1.8), (-11.4, 1.8), (-13.2, 4.7), (-12.0, 4.7)], -1.9, .3, AV, .12, .03)
    kazematy_stranou(s, 1, ((4.6, .1), (2.3, .1), (0, .5), (-1.9, -.6)), 2.55, .95); kazematy_stranou(s, -1, ((5.0, .2), (4.6, -1.3), (-5.2, .3), (-6.9, -.4)), 2.55, .8)
    paprsek1(s, 5.6, 2.5, -1.6, 1); paprsek1(s, 1.0, 2.5, -1.8, 1); paprsek1(s, -4.6, -2.5, -1.4, -1); paprsek1(s, 6.6, -2.2, .9, -1)
    protirakety(s, ((5.4, 1.4, 2.05), (5.4, -1.5, 2.05), (-6.6, 1.5, 2.05), (-9.8, .9, 2.1)), .85); bodova(s, ((8.8, 2.4, 1.2), (8.6, -2.4, 1.4), (.8, -1.9, 1.85), (-10.6, -2.2, 2.05), (-3.8, 2.0, 1.85)), .9)
    uzly(s, 6.7, PI_, 2.6, 2.0, 2.1, 10, .62, .76, .66, TM, -1); uzly(s, -7.7, PI_, 2.6, 2.0, 2.1, 9, .62, .76, .7, TM, 1)
    s.drobnosti(telo + zad, 120, VRAK, .42, lambda c, n: True, .5)


# ---------- obchodníci ----------

BIL, BILT, KOV, KOVT = 0xA9A291, 0x857F72, 0x5E5B56, 0x3E3C3A
NAKLAD = [0x7C4030, 0x3F5F6B, 0x8A7A4C, 0x55614E, 0x6B6660, 0x874F2E, 0x4A5668]


def kontejner(s, x, y, z, d, w, h, barva=None, baze=None):
    b = barva or s.r.choice(NAKLAD); s.kvadr((x, y, z), (d, w, h), TRUP, b, .06, baze)
    if s.blizko and not baze:
        for i in (-.3, 0, .3): s.kvadr((x + d * i, y, z), (.1, w + .07, h + .07), TRUP, KOVT)


def naklad(s, x0, x1, krok, ys, z0, pater, h, w, kde=lambda i, j, p: True):
    n = round((x1 - x0) / krok)
    for i in range(n):
        for j, y in enumerate(ys):
            for p in range(pater):
                if kde(i, j, p): kontejner(s, x0 + krok * (i + .5), y, z0 + h * (p + .5), krok * .93, w * .95, h * .94)


def freighter(s):
    # nosná páteř, dlouhé bílé boky a na palubě tři řady kontejnerů
    telo = s.trup([(-10.5, 6.6, 1.0, 3.6), (13.2, 6.6, 1.0, 3.6)], PI_, BIL, 2.6, .05, .06)
    for k in (-1, 1):
        s.hranol((-10.6, 13.2, .9, -3.0), (-10.6, 13.2, .9, 3.1), TRUP, BIL, .1, k * 7.0); s.kvadr((2.0, k * 7.5, 1.0), (13.0, .1, .5), TRUP, 0x3F5F7B, 0)
        for x in (-6, -1, 4, 9): s.kvadr((x, k * 7.5, -.6), (.4, .3, 5.0), TRUP, KOV, .05)
        s.okna((-9, k * 7.5, 2.4), (12, k * 7.5, 2.4), .7, .22, (0, k, 0), .12)
    naklad(s, -10.2, 13.0, 2.9, (-4.4, 0, 4.4), 1.0, 2, 1.75, 4.2, lambda i, j, p: p == 0 or (i * 7 + j * 3) % 5 != 0)
    # příď: krabice s obřím kruhovým dokem
    prid = s.trup([(13.2, 7.2, 4.1, 4.2), (17.2, 7.2, 4.1, 4.2), (19.0, 5.2, 3.0, 3.2)], PI_, BILT, 1.9, .06, .08)
    s.prstenec(19.9, 0, 0, 2.6, 2.4, 1.0, TRUP, KOVT, 24); s.valec((18.9, 0, 0), (19.2, 0, 0), 2.1, TMA, 0x101416, 24); s.valec((19.1, 0, 0), (19.25, 0, 0), .8, SVETLA, 0xFFFFFF, 16)
    # záď: strojovna, můstek a jediná obří tryska
    zad = s.trup([(-17.4, 5.8, 4.0, 4.1), (-15.6, 7.4, 4.8, 4.6), (-10.6, 7.4, 4.8, 4.6)], PI_, BILT, 1.9, .06, .08)
    z = citadela(s, -13.0, 4.75, 4.2, 8.0, (1.4, 1.2)); mustek(s, -12.4, z, 2.4, 10.4); s.stozar((-13.4, 0, z + .5), 2.6, 0, KOV, 2, .12); komin(s, -14.8, 3.0, 4.7, 2.6, .6); komin(s, -14.8, -3.0, 4.7, 2.6, .6)
    tryska(s, -17.2, 0, 0, 2.7, KOVT, 2.4, 3.1, 24)
    for k in (-1, 1): tryska(s, -17.0, k * 4.4, -1.4, .95, KOVT, 1.2, 1.05, 14); s.kvadr((18.0, k * 5.4, 2.4), (.2, .3, .2), SVETLA, 0xFF3A28)
    bodova(s, ((-9.8, 6.2, 3.1),), 1.2)
    uzly(s, 12.9, PI_, 7.0, 3.4, 3.8, 10, .9, 1.0, 1.0, KOVT, -1); uzly(s, -10.3, PI_, 7.0, 3.4, 3.8, 10, .9, 1.0, 1.0, KOVT, 1)
    s.drobnosti(prid + zad + telo, 90, [BIL, BILT, KOV, KOVT], .6, lambda c, n: abs(n.y) < .5 or True, .6)


def runner(s):
    """„Obchodník", který uteče: štíhlý, klínová příď, čtyři vojenské motory, dvě zakrytované šachty."""
    telo = s.trup([(-8.6, 3.6, 1.6, 2.6), (8.2, 3.6, 1.6, 2.6)], PI_, BILT, 1.9, .05, .06)
    for k in (-1, 1):
        s.hranol((-8.4, 8.0, .8, -2.0), (-8.4, 8.0, .8, 1.9), TRUP, BIL, .08, k * 3.9)
        for x in (2.6, -3.0):                                     # klapky šachet jsou pootevřené
            s.kvadr((x, k * 4.34, -.1), (2.3, .14, 1.9), TRUP, KOV, .03); s.kvadr((x, k * 4.42, -.1), (1.7, .1, 1.3), TMA, 0x0C0D0E); s.valec((x, k * 4.36, -.1), (x, k * 4.56, -.1), .56, TRUP, KOVT, 16); s.valec((x, k * 4.5, -.1), (x, k * 4.6, -.1), .43, TMA, 0x080808, 16)
            s.kvadr((x, k * 4.85, 1.25), (2.2, 1.0, .12), TRUP, BIL, .02, Matrix.Rotation(k * .5, 3, 'X')); s.kvadr((x, k * 4.48, .72), (1.0, .06, .08), SACHTA, 0xFFFFFF); s.bod('sachty-' + lp(k), (x, k * 4.7, -.1))
        s.okna((-7.6, k * 4.32, 1.5), (7.6, k * 4.32, 1.5), .6, .3, (0, k, 0), .1)
    naklad(s, -8.2, 5.2, 2.7, (-1.75, 1.75), 1.6, 1, 1.5, 3.2)
    prid = s.trup([(8.2, 4.6, 2.3, 2.6), (10.6, 5.4, 2.3, 2.6), (15.4, 1.6, .8, 1.2)], PA, BIL, 1.5, .05, .06)
    s.hranol((6.0, 10.2, 3.2, 1.6), (6.4, 8.6, 2.4, 3.6), TRUP, BILT, .06); s.okna((9.05, -1.1, 3.0), (9.05, 1.1, 3.0), .2, .95, (1, 0, .3), .14); s.okna((6.8, 1.36, 3.0), (8.8, 1.36, 3.0), .22, .8, (0, 1, .2), .1); s.okna((6.8, -1.36, 3.0), (8.8, -1.36, 3.0), .22, .8, (0, -1, .2), .1)
    zad = s.trup([(-12.4, 4.6, 2.6, 2.7), (-9.4, 5.0, 2.8, 2.9), (-8.6, 4.0, 2.2, 2.4)], PI_, KOV, 1.3, .06, .07)
    for k in (-1, 1):                                              # motory z torpédoborce trčí daleko za záď
        for z in (1.35, -1.35): s.valec((-14.2, k * 2.7, z), (-10.4, k * 2.7, z), 1.2, TRUP, KOVT, 16); tryska(s, -14.1, k * 2.7, z, 1.15, KOVT, 1.5, 1.35, 16)
        plachta(s, [(-9.6, 2.5), (-12.8, 2.5), (-15.2, 5.0), (-13.8, 5.0)], k * 3.6, .3, BILT, .14, .04); s.kvadr((-14.4, k * 3.6, 5.0), (.2, .16, .14), SVETLA, 0xFF3A28); s.kvadr((14.2, k * 2.2, .1), (.3, .14, .14), SVETLA, 0xFFFFFF)
    s.stozar((6.8, 0, 3.6), 2.4, .9, KOV, 2, .08); paprsek1(s, 5.6, 3.9, -2.2, 1); paprsek1(s, 5.6, -3.9, -2.2, -1)
    protirakety(s, ((-9.8, 2.2, 2.9), (-9.8, -2.2, 2.9)), .9); bodova(s, ((6.9, 3.4, 1.7), (6.9, -3.4, 1.7), (-11.4, 0, 2.6)), 1.0)
    uzly(s, 8.0, PI_, 4.5, 2.5, 2.9, 12, .7, .8, .7, KOVT, -1); uzly(s, -8.3, PI_, 4.5, 2.5, 2.9, 12, .7, .8, .7, KOVT, 1)
    s.drobnosti(telo + prid + zad, 110, [BIL, BILT, KOV, KOVT], .42, lambda c, n: True, .6)


def qship(s):
    """Q-loď po odhalení: náklad uprostřed odhozený, víka vyklopená, pod nimi raketová lůžka."""
    telo = s.trup([(-9.4, 4.4, .9, 3.4), (12.0, 4.4, .9, 3.4)], PI_, IMT, 2.2, .06, .08)
    for x0, x1 in ((-9.4, -7.4), (8.6, 12.0)):                     # zbytky původních bílých boků
        for k in (-1, 1): s.hranol((x0, x1, 1.6, -3.0), (x0, x1, 1.6, 2.9), TRUP, BIL, .1, k * 5.6)
    naklad(s, 8.6, 12.0, 1.7, (-4.0, 0, 4.0), 1.0, 2, 1.7, 3.8); naklad(s, -9.4, -7.4, 2.0, (-4.0, 0, 4.0), 1.0, 2, 1.7, 3.8, lambda i, j, p: p == 0 or j == 1)
    # pět lůžek na bok, za nimi žebra a nad nimi vyklopená víka
    for k in (-1, 1):
        for i in range(5):
            x = 6.9 - i * 3.15
            s.kvadr((x, k * 4.5, -.7), (2.6, .5, 3.4), TRUP, IM, .06); s.kvadr((x, k * 4.75, -.7), (2.2, .14, 2.9), TMA, 0x100D0A)
            for dz in (.75, 0, -.75): s.valec((x, k * 4.4, -.7 + dz), (x, k * 5.6, -.7 + dz), .3, TRUP, KOVT, 12); s.valec((x, k * 5.5, -.7 + dz), (x, k * 5.95, -.7 + dz), .2, TRUP, 0xB9AE98, 10, .03)
            s.kvadr((x, k * 4.86, .92), (1.4, .08, .1), SACHTA, 0xFFFFFF); s.bod('sachty-' + lp(k), (x, k * 6.0, -.7))
            s.kvadr((x + 1.57, k * 4.7, -.7), (.36, .9, 3.8), TRUP, KOVT, .05)
        s.kvadr((-7.3, k * 4.7, -.7), (.36, .9, 3.8), TRUP, KOVT, .05)
        for i, (x, a) in enumerate(((5.3, 1.05), (-.9, 1.25), (-5.6, .85))):   # horní víka: různě dovřená křídla
            d = (5.8, 5.8, 3.0)[i]; b = Matrix.Rotation(k * a, 3, 'X'); v = b @ Vector((0, k * 2.0, 0)); p = Vector((x, k * 4.6, 1.3))
            s.kvadr(p + v, (d, 4.0, .34), TRUP, BIL, .06, b); s.kvadr(p + v - b @ Vector((0, 0, .24)), (d * .86, 3.4, .16), TRUP, KOVT, .02, b)
            for j in (-.35, .35): s.valec(p + Vector((d * j, -k * .6, .1)), p + Vector((d * j, 0, 0)) + v * 1.1, .12, TMA, 0x26241F, 8)
        for x, a in ((3.8, .75), (-3.0, .95)):                     # spodní víka
            b = Matrix.Rotation(-k * a, 3, 'X'); v = b @ Vector((0, k * 1.7, 0)); p = Vector((x, k * 4.6, -2.7)); s.kvadr(p + v, (6.2, 3.4, .34), TRUP, BILT, .06, b); s.kvadr(p + v + b @ Vector((0, 0, .24)), (5.4, 2.8, .14), TRUP, KOVT, .02, b)
        s.valec((-7.4, k * 2.4, 1.3), (8.4, k * 2.4, 1.3), .26, TRUP, REZ, 10)
    vez(s, 4.6, .95, 1.5, IM, KOVT, 3); vez(s, -3.6, .95, 1.4, IM, KOVT, 3, -1); s.kvadr((.4, 0, 1.4), (2.6, 3.0, 1.0), TRUP, IMT, .08); s.stozar((.4, 0, 1.9), 2.6, 0, TM, 3, .1)
    prid = s.trup([(12.0, 7.0, 4.1, 4.2), (15.2, 7.0, 4.1, 4.2), (17.2, 4.6, 2.8, 3.0)], PI_, BILT, 1.9, .06, .08)
    for y in (-2.4, 0, 2.4): s.valec((17.0, y, -.6), (18.2, y, -.6), .4, TMA, 0x141414, 12); s.valec((17.0, y, -.6), (17.6, y, -.6), .62, TRUP, KOVT, 12)
    zad = s.trup([(-15.8, 5.6, 3.9, 4.0), (-14.0, 7.0, 4.6, 4.4), (-9.6, 7.0, 4.6, 4.4)], PI_, BILT, 1.9, .06, .08)
    z = citadela(s, -11.8, 4.55, 3.8, 7.0, (1.3, 1.2)); mustek(s, -11.2, z, 2.2, 8.6); s.stozar((-12.2, 0, z + .5), 2.4, 0, KOV, 3, .11)
    tryska(s, -15.6, 0, 0, 2.3, KOVT, 2.0, 2.7, 22)
    for k in (-1, 1): tryska(s, -15.4, k * 4.2, 0, 1.25, KOVT, 1.6, 1.45, 14); s.kvadr((16.2, k * 4.8, 2.2), (.2, .3, .2), SVETLA, 0xFF3A28)
    paprsky(s, (10.4, -8.4, -10.6), 5.6, -3.3, 1.0); protirakety(s, ((7.4, 3.2, 1.2), (7.4, -3.2, 1.2), (-6.2, 3.2, 1.2), (-6.2, -3.2, 1.2)), 1.1); bodova(s, ((14.0, 5.4, 4.0), (14.0, -5.4, 4.0), (-13.2, 5.6, 4.5), (-13.2, -5.6, 4.5), (1.9, 0, 1.9)), 1.15)
    uzly(s, 11.7, PI_, 6.6, 3.4, 3.7, 10, .8, .9, .9, KOVT, -1); uzly(s, -9.3, PI_, 6.6, 3.4, 3.7, 10, .8, .9, .9, KOVT, 1)
    s.drobnosti(telo + prid + zad, 90, [IM, IMT, KOV, KOVT], .5, lambda c, n: True, .6)


# ---------- stanice: obytné kolo se šesti paprsky, vysoký náboj a čtyři doky ----------

def stanice(s):
    N, R = 24, 17.0; W, H = 2.3, 1.7
    def sm(a): return Vector((math.cos(a), math.sin(a), 0))
    # kolo z článků, každý druhý vyšší
    for i in range(N):
        a = (i + .5) * 2 * math.pi / N; r = sm(a); t = sm(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); d = 2 * R * math.tan(math.pi / N)
        h = H * (1.18 if i % 2 else 1.0)
        s.kvadr(r * R, (d * 1.1, W * 2, h * 2), TRUP, BIL if i % 2 else BILT, .12, b); s.kvadr(r * R, (d * .5, W * 2 + .5, h * 1.1), TRUP, KOV, .08, b); s.kvadr(r * R + Vector((0, 0, h)), (d * .6, W, .5), TRUP, s.r.choice([KOV, KOVT, BILT]), .06, b)
        for zz in (.55, -.55):
            for k in (1, -1): s.okna(r * (R + k * (W + .02)) - t * d * .46 + Vector((0, 0, zz * h)), r * (R + k * (W + .02)) + t * d * .46 + Vector((0, 0, zz * h)), .42, .5, r * k, .14)
        if s.blizko:
            for j in range(2): s.kvadr(r * (R + (s.r.random() - .5) * 2.6) + t * (s.r.random() - .5) * d * .7 + Vector((0, 0, h * 1.04 + .1)), (.5 + s.r.random(), .4 + s.r.random() * .5, .3 + s.r.random() * .5), TRUP, s.r.choice([BIL, KOV, KOVT]), 0, b)
    # paprsky a náboj
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6; r = sm(a); s.valec(r * 3.2, r * (R - W + .2), 1.0, TRUP, BILT, 14); prihrada(s, r * 3.0 + Vector((0, 0, 1.6)), r * (R - W) + Vector((0, 0, 1.2)), .8, KOVT, 1.3, .1)
        s.kvadr(r * 9.4, (1.8, 2.8, 2.6), TRUP, KOV, .1, Matrix((r, sm(a + math.pi / 2), Vector((0, 0, 1)))).transposed())
    for z0, z1, r in ((-3.2, 3.2, 4.0), (3.2, 5.6, 3.1), (5.6, 8.6, 2.1), (8.6, 10.2, 1.3), (-5.8, -3.2, 3.2), (-9.0, -5.8, 2.0), (-11.6, -9.0, 1.1)):
        s.valec((0, 0, z0), (0, 0, z1), r, TRUP, BIL if r > 3.5 else BILT, 18, zkos=.12); s.valec((0, 0, z1 - .2), (0, 0, z1 + .1), r * 1.12, TRUP, KOVT, 18)
        for i in range(8):
            a = i * math.pi / 4; p = sm(a) * (r + .02); t = sm(a + math.pi / 2)
            if r > 1.5: s.okna(p - t * r * .3 + Vector((0, 0, (z0 + z1) / 2 + .4)), p + t * r * .3 + Vector((0, 0, (z0 + z1) / 2 + .4)), .34, .6, sm(a), .14)
    s.stozar((0, 0, 10.2), 5.2, 0, KOV, 4, .2); s.valec((0, 0, -11.6), (0, 0, -14.4), .3, TRUP, KOVT, 8, .1); s.kvadr((0, 0, -14.4), (.3, .3, .3), SVETLA, 0xFFFFFF)
    # čtyři doky vně kola, dva dlouhé a dva krátké
    for a, d in ((0, 9.0), (math.pi, 9.0), (math.pi / 2, 5.4), (-math.pi / 2, 5.4)):
        r = sm(a); t = sm(a + math.pi / 2); b = Matrix((r, t, Vector((0, 0, 1)))).transposed(); s.kvadr(r * (R + W + d / 2), (d, 2.4, 1.7), TRUP, KOV, .12, b); s.kvadr(r * (R + W + d * .82), (d * .36, 4.4, 2.6), TRUP, BILT, .14, b)
        for k in (-1, 1): prihrada(s, r * (R + W + d * .3) + t * k * 1.3, r * (R + W + d) + t * k * 3.4, .7, KOVT, 1.1, .1); s.kvadr(r * (R + W + d) + t * k * 1.4, (.2, .8, .3), SVETLA, 0xFFFFFF, 0, b)
        kontejner(s, *(r * (R + W + d * .4) + Vector((0, 0, 1.4))), 2.2, 1.7, 1.1, None, b)
    # zbraně po obvodu: šest šachet na každé polovině, dvacet protiraket a dvacet věžiček
    for k in (-1, 1):
        for i in range(6):
            a = k * math.radians(38 + i * 20.8); r = sm(a); t = sm(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); p = r * (R + W + .35)
            if abs(abs(a) - math.pi / 2) < .16: a += k * .17; r = sm(a); t = sm(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); p = r * (R + W + .35)
            s.kvadr(p, (2.5, .9, 2.4), TRUP, KOVT, .08, b); s.valec(p + r * .3, p + r * .62, .8, TRUP, KOV, 16); s.valec(p + r * .5, p + r * .68, .62, TMA, 0x080808, 16); s.kvadr(p + r * .48 + Vector((0, 0, 1.02)), (1.5, .1, .12), SACHTA, 0xFFFFFF, 0, b); s.bod('sachty-' + lp(k), p + r * .8)
        for i in range(10):
            a = k * math.radians(9 + i * 18); r = sm(a); b = Matrix((sm(a + math.pi / 2), r, Vector((0, 0, 1)))).transposed(); p = r * (R - .9) + Vector((0, 0, 2.3)); s.kvadr(p, (1.2, 1.0, .8), TRUP, KOVT, .06, b); s.bod('cm-' + lp(k), p + Vector((0, 0, .5)))
            for j in range(2 if s.blizko else 0): s.kvadr(p + b @ Vector((-.27 + j * .54, 0, .41)), (.36, .7, .04), TMA, 0x0A0A0A, 0, b)
            p = r * (R + .9) + Vector((0, 0, -2.2)); s.valec(p, p + Vector((0, 0, -.7)), .5, TRUP, KOVT, 10, .3); s.valec(p + Vector((0, 0, -.45)), p + r * 1.0 + Vector((0, 0, -.6)), .07, TMA, 0x26241F, 6); s.bod('pdlc-' + lp(k), p + r * .4 + Vector((0, 0, -.5)))
