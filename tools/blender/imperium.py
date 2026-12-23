"""Doradské impérium: hrubá tonáž, kazematy ve dvou patrech, hranaté citadely, potrubí a rez."""
import bmesh
from mathutils import Matrix, Vector
from stavebnice import *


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


# ---------- společné díly Impéria ----------

SV, STR, TM, REZ = 0x8A8172, 0x6E675B, 0x47433C, 0x7A3A26
SEDA = [SV, STR, STR, TM, TM, REZ]


def kazematy(s, sloupce, rady, stred, krok, y, m, zadni=True):
    """Kazematy se šachtami ve dvou patrech na obou bocích; rady = výšky pater."""
    hr = 10 if m > 1.1 else 12 if m > 1 else 14
    for k in (-1, 1):
        for i in range(sloupce):
            x = stred + (sloupce - 1) / 2 * krok - i * krok
            for z in rady:
                s.kvadr((x, k * y, z), (krok * .8, .34, 1.45 * m), TRUP, SV, .07 if m < 1.1 else 0); s.kvadr((x, k * (y + .16), z), (krok * .62, .1, 1.05 * m), TMA, 0x0E0D0C)
                s.kvadr((x + krok * .25, k * (y + .24), z), (.4 * m, .12, 1.12 * m), TRUP, TM, .03 if m < 1.1 else 0)
                u = x - .25 * m
                s.valec((u, k * (y + .12), z), (u, k * (y + .28), z), .47 * m, TRUP, TM, hr); s.valec((u, k * (y + .22), z), (u, k * (y + .31), z), .36 * m, TMA, 0x080808, hr)
                if s.blizko:
                    s.valec((u, k * (y + .22), z), (u, k * (y + .38), z), .18 * m, TRUP, 0xA89C86, 8, .05)
                    for a in (-1, 1) if m < 1.1 else (): s.kvadr((x + krok * .25, k * (y + .31), z + a * .3 * m), (.28 * m, .05, .08), TRUP, REZ)
                s.kvadr((u, k * (y + .2), z + .62 * m), (.9 * m, .06, .07), SACHTA, 0xFFFFFF)
                s.bod('sachty-' + lp(k), (u, k * (y + .37), z))
        v = max(rady) - min(rady) + 2.0 * m; zs = (max(rady) + min(rady)) / 2
        for i in range(sloupce + 1): s.kvadr((stred + (sloupce / 2 - i) * krok, k * (y + .02), zs), (.32 * m, .5, v), TRUP, TM, .05)


def paprsky(s, xs, y, z, m):
    for k in (-1, 1):
        for x in xs: s.kvadr((x, k * y, z), (1.4 * m, .9 * m, .7 * m), TRUP, TM, .06); s.valec((x, k * (y + .4 * m), z - .05), (x, k * (y + .85 * m), z - .15), .22 * m, TMA, 0x1A1A1A, 10); s.valec((x, k * (y + .8 * m), z - .14), (x, k * (y + .9 * m), z - .16), .14 * m, UZLY, 0xFFFFFF, 8)


def protirakety(s, mista, m=1.0):
    """mista = (x, y, z), znaménko y určuje bok; počty bývají liché."""
    for x, y, z in mista:
        k = 1 if y > 0 else -1; s.kvadr((x, y, z), (1.15 * m, 1.0 * m, .55 * m), TRUP, STR, .05)
        n = 6 if s.meritko < 2 else 3
        for j in range(n if s.blizko else 0): s.kvadr((x + (-.32 + (j % 3) * .32) * m, y + (-.2 + (j // 3) * .4) * m if n == 6 else y, z + .28 * m), (.22 * m, (.28 if n == 6 else .7) * m, .04), TMA, 0x0A0A0A)
        s.bod('cm-' + lp(k), (x, y + k * .1, z + .35 * m))


def bodova(s, mista, m=1.0):
    for x, y, z in mista:
        k = 1 if y > 0 else -1; s.kvadr((x, y, z + .12 * m), (.7 * m, .7 * m, .34 * m), TRUP, TM, .04); s.valec((x, y, z + .2 * m), (x, y, z + .56 * m), .26 * m, TRUP, STR, 8)
        for j in (-1, 1): s.valec((x + j * .1 * m, y, z + .42 * m), (x + j * .1 * m, y + k * .65 * m, z + .5 * m), .045, TMA, 0x26241F, 6)
        s.bod('pdlc-' + lp(k), (x, y + k * .1, z + .45 * m))


def oba(mista): return [(x, k * y, z) for x, y, z in mista for k in (1, -1)]


def citadela(s, x, z, d, w, patra, y=0.0, ubyva=.2):
    """Stupňovitá hranatá věž; patra = výšky. Vrací výšku střechy."""
    for i, h in enumerate(patra):
        f = 1 - i * ubyva
        s.hranol((x - d * f / 2, x + d * f / 2, w * f, z), (x - d * f / 2, x + d * f / 2 - .25, w * f * .94, z + h), TRUP, SV if i % 2 == 0 else STR, .08, y)
        s.kvadr((x, y, z + h), (d * f * 1.06, w * f * 1.04, .16), TRUP, TM, .03)
        for k in (-1, 1):
            s.okna((x - d * f * .42, y + k * w * f * .488, z + h * .62), (x + d * f * .4, y + k * w * f * .488, z + h * .62), .26, .5, (0, k, 0), .09)
            for j in range(3 if s.blizko else 0): s.kvadr((x + (j - 1) * d * f * .3, y + k * w * f * .5, z + h * .28), (.6, .22, h * .4), TRUP, s.r.choice([STR, TM]), .03)
        s.okna((x + d * f / 2 - .08, y - w * f * .4, z + h * .62), (x + d * f / 2 - .08, y + w * f * .4, z + h * .62), .26, .6, (1, 0, 0), .09)
        z += h
    return z


def mustek(s, x, z, d, w, y=0.0):
    s.kvadr((x, y, z + .3), (d, w, .5), TRUP, STR, .05); s.okna((x + d / 2 + .02, y - w * .46, z + .35), (x + d / 2 + .02, y + w * .46, z + .35), .22, .9, (1, 0, 0), .12)


def komin(s, x, y, z, h, r):
    s.valec((x, y, z - .2), (x, y, z + h), r, TRUP, TM, 12); s.valec((x, y, z + h - .1), (x, y, z + h + .12), r * 1.2, TRUP, REZ, 12); s.valec((x, y, z + h + .1), (x, y, z + h + .14), r * .8, TMA, 0x0A0908, 12)


def nadrze(s, xs, y, z, r, d):
    for k in (-1, 1):
        for x in xs:
            s.valec((x - d / 2, k * y, z), (x + d / 2, k * y, z), r, TRUP, STR, 14)
            for o in (-.32, 0, .32) if s.blizko else (): s.valec((x + d * o - .1, k * y, z), (x + d * o + .1, k * y, z), r * 1.09, TRUP, TM, 14)


def krk(s, x0, x1, w, h): s.trup([(x0, w, h, h * 1.05), (x1, w, h, h * 1.05)], PI_, TM, .65)


# ---------- Cádiz: dláto. Klínová příď, dvě obří trysky, nízká citadela s jedním komínem ----------

def cadiz(s):
    telo = s.trup([(-6.6, 2.4, 1.95, 2.1), (4.8, 2.4, 1.95, 2.1)], PI_, STR, 1.2, .05, .06)
    krk(s, 4.8, 5.8, 2.0, 1.5); krk(s, -7.6, -6.6, 2.0, 1.5)
    for k in (-1, 1): s.hranol((-4.0, 4.2, 1.6, -1.35), (-4.0, 4.2, 1.6, 1.35), TRUP, STR, .08, k * 2.35)
    # dláto: celá příď je jeden úkos s tupým břitem dole
    plachta(s, [(5.8, 2.3), (7.9, 2.3), (12.2, -1.0), (12.2, -1.9), (10.9, -2.7), (5.8, -2.7)], 0, 6.4, SV, 5.6, .1)
    for k in (-1, 1):
        s.kvadr((7.4, k * 3.25, -.4), (2.8, .3, 3.0), TRUP, STR, .06); s.kvadr((11.9, k * 2.2, -1.2), (.7, .5, .16), SVETLA, 0xFFF0D0)
        s.kvadr((9.9, k * 1.4, .95), (2.7, .5, .3), TRUP, TM, .04, Matrix.Rotation(.655, 3, 'Y')); s.kvadr((0, k * 2.5, 1.72), (10.0, .1, .14), TRUP, REZ)
        s.valec((-6.4, k * .9, 2.05), (4.2, k * .9, 2.05), .13, TRUP, REZ, 8)
    s.kvadr((12.15, 0, -1.45), (.2, 3.4, .5), TMA, 0x0B0C0D); s.valec((12.1, 0, -1.45), (12.9, 0, -1.45), .3, TRUP, TM, 12)
    kazematy(s, 2, (.72, -.72), .3, 3.0, 3.16, .92)
    # záď: dvě trysky větší než zbytek zádi
    zad = s.trup([(-10.4, 3.1, 2.0, 2.1), (-7.6, 3.3, 2.1, 2.2)], PI_, SV, 1.0, .05, .07)
    for y in (-1.75, 1.75): tryska(s, -10.2, y, 0, 1.5, TM, 1.9, 1.75, 18); s.valec((-10.5, y, 0), (-10.9, y, 0), 1.72, TRUP, REZ, 18)
    z = citadela(s, -3.6, 1.9, 3.8, 3.0, (1.1, .9)); mustek(s, -3.3, z, 1.9, 3.3); komin(s, -5.8, 0, 1.95, 3.0, .72)
    s.stozar((-3.8, 0, z + .5), 1.8, 0, TM, 2, .09); s.stozar((-3.0, 1.2, z + .5), 1.0, 0, TM, 1, .05)
    vez(s, 2.6, 2.02, .85, STR, TM, 2)
    paprsky(s, (3.4, -3.0), 2.4, -2.05, .8); protirakety(s, ((4.0, 1.6, 2.1), (4.0, -1.6, 2.1), (-1.0, 1.9, 2.1)), .85)
    bodova(s, ((6.8, 2.5, 2.3), (6.8, -2.5, 2.3), (.4, -2.0, 1.95), (-9.0, 2.6, 2.0), (-9.0, -2.6, 2.0)), .9)
    nadrze(s, (-2.6, 2.2), 1.2, -2.4, .62, 3.8)
    uzly(s, 5.5, PI_, 2.6, 2.0, 2.1, 10, .62, .75, .62, TM, -1); uzly(s, -7.3, PI_, 2.6, 2.0, 2.1, 10, .62, .75, .62, TM, 1)
    s.drobnosti(telo, 110, SEDA, .4, lambda c, n: abs(n.z) > .3, .6); s.drobnosti(zad, 50, SEDA, .36, lambda c, n: True, .6)


# ---------- Sevilla: dlouhé příhradové ráhno na přídi, trup přerušený odkrytou páteří ----------

def sevilla(s):
    pred = s.trup([(-1.4, 2.8, 2.2, 2.3), (6.6, 2.8, 2.2, 2.3)], PI_, STR, 1.25, .05, .065)
    zadt = s.trup([(-8.6, 2.7, 2.1, 2.2), (-4.4, 2.7, 2.1, 2.2)], PI_, STR, 1.2, .05, .065)
    for y in (-1.2, 1.2): prihrada(s, (-4.6, y, .9), (-1.2, y, .9), 1.1, TM, .85, .11); prihrada(s, (-4.6, y, -1.0), (-1.2, y, -1.0), 1.1, TM, .85, .11)
    s.valec((-4.6, 0, 0), (-1.2, 0, 0), .8, TRUP, REZ, 14)
    for k in (-1, 1): s.hranol((-1.0, 6.2, 1.7, -1.5), (-1.0, 6.2, 1.7, 1.5), TRUP, STR, .08, k * 2.65); s.kvadr((2.6, k * 2.9, 1.95), (8.0, .1, .15), TRUP, REZ); s.valec((-8.4, k * 1.5, 2.2), (-4.2, k * 1.5, 2.2), .16, TRUP, REZ, 8)
    kazematy(s, 3, (.76, -.76), 2.6, 2.4, 3.46, .96)
    # příď: nízká hranatá hlavice a z ní ráhno dalekonosných čidel
    krk(s, 6.6, 7.4, 2.3, 1.7)
    prid = s.trup([(7.4, 3.8, 2.0, 2.2), (9.4, 3.8, 1.9, 2.1), (10.4, 2.7, 1.3, 1.5)], PI_, SV, .95, .05, .07)
    prihrada(s, (10.2, 0, .1), (17.2, 0, .1), 1.15, TM, 1.0, .1); s.valec((10.2, 0, .1), (17.2, 0, .1), .2, TRUP, REZ, 8)
    s.valec((17.1, 0, .1), (17.6, 0, .1), .85, TRUP, STR, 14); s.valec((17.6, 0, .1), (18.6, 0, .1), .3, TRUP, TM, 10, .06); s.kvadr((17.4, 0, 1.0), (.16, .16, .16), SVETLA, 0xFF3A28)
    for x in (12.4, 14.8): s.kvadr((x, 0, .1), (.24, 3.0, .24), TRUP, TM); s.kvadr((x, 0, .1), (.24, .24, 3.0), TRUP, TM)
    for k in (-1, 1): s.kvadr((10.45, k * 1.6, .1), (.12, .7, .3), SVETLA, 0xFFF0D0); s.valec((10.2, k * .95, -.8), (11.8, k * .95, -.8), .24, TMA, 0x1A1A1A, 10)
    # záď a vysoká citadela až vzadu
    krk(s, -9.4, -8.6, 2.2, 1.6); zad = s.trup([(-12.6, 3.7, 2.2, 2.3), (-9.4, 3.7, 2.2, 2.3)], PI_, SV, 1.05, .05, .075)
    for y in (-1.7, 1.7):
        for z in (-1.05, .95): tryska(s, -12.5, y, z, .8, TM, 1.2, .92, 14)
    z = citadela(s, -6.8, 2.05, 3.8, 3.4, (1.3, 1.1, .95)); mustek(s, -6.4, z, 2.2, 3.9)
    for k in (-1, 1): komin(s, -8.0, k * .75, z - 1.0, 2.2, .42)
    s.stozar((-6.6, 0, z + .5), 2.3, 0, TM, 3, .11); z1 = citadela(s, 1.2, 2.15, 2.8, 2.6, (1.0,)); s.stozar((1.2, 0, z1), 1.3, 0, TM, 2, .07)
    vez(s, 4.6, 2.25, .9, STR, TM, 3); paprsky(s, (4.8, 2.2, -.4), 2.6, -2.35, .9)
    protirakety(s, ((-.6, 1.9, 2.3), (-.6, -1.9, 2.3), (6.2, 1.9, 2.3), (6.2, -1.9, 2.3), (-11.0, 0, 2.35)), .85)
    s.kvadr((-11.0, 0, 2.35), (.1, .1, .1), TRUP, TM)
    bodova(s, ((8.4, 3.0, 1.95), (8.4, -3.0, 1.95), (2.8, 2.6, 2.05), (2.8, -2.6, 2.05), (-5.0, 2.3, 2.1), (-11.4, 3.0, 2.15), (-11.4, -3.0, 2.15)), .9)
    nadrze(s, (.4, 4.6), 1.5, -2.7, .7, 3.6)
    uzly(s, 7.2, PI_, 3.0, 2.2, 2.3, 12, .66, .8, .66, TM, -1); uzly(s, -9.2, PI_, 3.0, 2.2, 2.3, 12, .66, .8, .66, TM, 1)
    s.drobnosti(pred + zadt, 120, SEDA, .42, lambda c, n: abs(n.z) > .3, .6); s.drobnosti(zad + prid, 60, SEDA, .4, lambda c, n: True, .6)


# ---------- Aragon: tři citadely stoupající k zádi, předkus na přídi, gondola pod břichem ----------

def aragon(s):
    telo = s.trup([(-12.6, 3.7, 2.9, 3.1), (10.6, 3.7, 2.9, 3.1)], PI_, STR, 1.55, .06, .08)
    krk(s, 10.6, 11.8, 3.0, 2.1); krk(s, -13.8, -12.6, 3.0, 2.1)
    # předkus: horní patro hlavice přečnívá daleko před dolní
    plachta(s, [(11.8, 3.6), (18.0, 3.6), (19.6, 2.5), (19.6, 1.2), (15.6, .5), (11.8, .5)], 0, 9.8, SV, 9.4, .1); plachta(s, [(11.8, .5), (14.6, .5), (14.0, -2.6), (12.9, -3.5), (11.8, -3.5)], 0, 7.6, STR, 7.6, .1)
    for i in range(5): s.valec((15.2, -3.2 + i * 1.6, -.25), (16.6, -3.2 + i * 1.6, -.25), .34, TMA, 0x1A1A1A, 12); s.valec((14.4, -3.2 + i * 1.6, -.25), (15.4, -3.2 + i * 1.6, -.25), .52, TRUP, TM, 12)
    for k in (-1, 1):
        s.kvadr((19.55, k * 3.0, 1.85), (.14, 1.3, .2), SVETLA, 0xFFF0D0)
        for i in range(3): s.kvadr((15.2, k * (.9 + i * 1.5), 3.66), (4.6, .5, .3), TRUP, s.r.choice([STR, TM]), .04)
        s.hranol((-10.2, 9.6, 2.4, -1.85), (-10.2, 9.6, 2.4, 1.85), TRUP, STR, .1, k * 4.0); s.hranol((-11.0, 10.4, 1.4, -2.5), (-10.6, 10.0, 2.1, -1.8), TRUP, TM, .06, k * 3.8)
        s.kvadr((-.6, k * 3.8, 2.55), (21.5, .1, .16), TRUP, REZ); s.valec((-12.0, k * 1.6, 3.05), (10.0, k * 1.6, 3.05), .17, TRUP, REZ, 8); s.valec((-12.0, k * 2.0, 3.02), (4.0, k * 2.0, 3.02), .11, TRUP, TM, 8)
        # pilíře mezi trupem a gondolou
        for x in (-5.4, -1.0, 3.4): s.kvadr((x, k * 1.3, -4.0), (.7, .5, 2.2), TRUP, TM, .05)
    kazematy(s, 6, (.9, -.9), -.3, 3.05, 5.24, 1.06)
    gond = s.trup([(-8.2, 2.0, 1.2, 1.3), (-6.6, 2.4, 1.3, 1.4), (4.6, 2.4, 1.3, 1.4), (6.6, 1.5, .9, 1.0)], PI_, STR, 1.5, .05, .06)
    for bm, *_ in s.dily[-1:]: bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -5.8))
    s.okna((-6, 2.42, -5.6), (4, 2.42, -5.6), .3, .5, (0, 1, 0), .1); s.okna((-6, -2.42, -5.6), (4, -2.42, -5.6), .3, .5, (0, -1, 0), .1)
    zad = s.trup([(-17.6, 5.0, 3.1, 3.3), (-13.8, 5.0, 3.1, 3.3)], PI_, SV, 1.2, .06, .09)
    for y in (-3.2, 0, 3.2):
        for z in (-1.5, 1.4): tryska(s, -17.5, y, z, 1.05, TM, 1.6, 1.2, 14)
    z1 = citadela(s, 6.8, 2.85, 4.0, 3.4, (1.2,)); s.stozar((6.8, 0, z1), 1.3, 0, TM, 2, .08)
    z2 = citadela(s, .4, 2.85, 4.8, 3.9, (1.4, 1.2)); mustek(s, .7, z2, 2.0, 3.6); s.stozar((.2, 0, z2 + .5), 1.6, 0, TM, 2, .09)
    z3 = citadela(s, -7.2, 2.85, 6.4, 4.8, (1.7, 1.45, 1.3, 1.1)); mustek(s, -6.6, z3, 2.6, 5.0)
    for k in (-1, 1): komin(s, -9.4, k * 1.3, 2.85, 4.8, .6); s.stozar((-6.4, k * 1.9, z3 + .5), 1.7, 0, TM, 1, .06)
    s.stozar((-7.2, 0, z3 + .5), 2.8, 0, TM, 3, .14)
    vez(s, 10.0, 2.95, 1.05, STR, TM, 3); vez(s, 3.9, 2.95, .95, STR, TM, 3); vez(s, -11.6, 2.95, 1.0, STR, TM, 3, -1)
    paprsky(s, (8.6, 4.8, -9.4, 7.0, -11.0), 3.9, -3.0, .95)
    protirakety(s, oba([(x, 3.0, 3.0) for x in (8.4, 5.4, 2.6, -1.8, -4.4, -11.0)]), .95)
    bodova(s, oba([(17.0, 4.1, 3.65), (12.8, 4.1, 3.65), (6.9, 4.5, 2.35), (.6, 4.5, 2.35), (-6.4, 4.5, 2.35), (-15.8, 4.4, 3.1)]), 1.05)
    uzly(s, 11.55, PI_, 4.0, 2.8, 2.9, 12, .9, 1.05, .9, TM, -1); uzly(s, -13.55, PI_, 4.0, 2.8, 2.9, 12, .9, 1.05, .9, TM, 1)
    s.drobnosti(telo, 90, SEDA, .5, lambda c, n: abs(n.z) > .3, .6); s.drobnosti(zad, 50, SEDA, .46, lambda c, n: True, .6)


# ---------- Toledo: katedrála. Obří střední zikkurat, čtyři komíny, trojzubá příď, dva spodní trupy ----------

def toledo(s):
    telo = s.trup([(-15.0, 4.6, 3.6, 3.4), (12.0, 4.6, 3.6, 3.4)], PI_, STR, 2.25, .07, .09)
    krk(s, 12.0, 13.4, 3.8, 2.7); krk(s, -16.4, -15.0, 3.8, 2.7)
    prid = s.trup([(13.4, 6.4, 3.2, 3.3), (16.4, 6.4, 3.0, 3.1)], PI_, SV, 1.5, .07, .09)
    # trojzubec: střední kel nejdelší
    for y, x1, w in ((0, 24.0, 1.9), (-5.0, 21.6, 1.9), (5.0, 21.6, 1.9)):
        plachta(s, [(16.2, 2.4), (x1 - 2.4, 1.7), (x1, .1), (x1, -.7), (x1 - 1.6, -2.4), (16.2, -2.8)], y, w, SV, w * .7, .1)
        s.kvadr((x1 + .02, y, -.3), (.12, .7, .24), SVETLA, 0xFFF0D0); s.kvadr((18.0, y, 2.2), (3.0, .5, .3), TRUP, TM, .04)
    for y in (-2.5, 2.5): s.kvadr((16.5, y, 0), (.3, 2.6, 3.6), TMA, 0x0B0C0D); s.valec((16.4, y, .8), (18.6, y, .8), .5, TRUP, TM, 14); s.valec((16.4, y, -1.0), (18.6, y, -1.0), .5, TRUP, TM, 14)
    for k in (-1, 1):
        s.hranol((-11.8, 11.4, 2.6, -2.0), (-11.8, 11.4, 2.6, 2.0), TRUP, STR, .1, k * 5.0); s.hranol((-12.8, 12.2, 1.6, -2.7), (-12.2, 11.8, 2.3, -1.95), TRUP, TM, .06, k * 4.8); s.hranol((-12.2, 11.8, 2.3, 1.95), (-12.8, 12.2, 1.4, 2.6), TRUP, TM, .06, k * 4.7)
        s.kvadr((-.4, k * 4.72, 2.75), (25.0, .12, .18), TRUP, REZ)
        # spodní trupy: dvojice dlouhých zásobníků raket
        sp = s.trup([(-14.6, 1.5, 1.4, 1.5), (-13.0, 1.9, 1.7, 1.8), (10.0, 1.9, 1.7, 1.8), (12.4, 1.1, 1.0, 1.1)], PI_, SV, 2.4, .06, .08)
        for bm, *_ in s.dily[-1:]: bmesh.ops.translate(bm, verts=bm.verts, vec=(0, k * 3.7, -5.6))
        for x in (-11.0, -5.5, 0, 5.5): s.kvadr((x, k * 3.4, -3.7), (1.1, 1.2, 1.4), TRUP, TM, .05)
        s.okna((-12, k * 5.62, -5.4), (9, k * 5.62, -5.4), .55, .5, (0, k, 0), .11)
        # opěrné pilíře katedrály
        for x in (-6.4, -2.2, 2.0): plachta(s, [(x - .4, 3.5), (x + .4, 3.5), (x + .3, 6.6), (x - .3, 6.6)], k * 4.0, .6, TM, .5, .04, naklon=-k * 1.7)
    kazematy(s, 8, (.98, -.98), -.2, 2.8, 6.34, 1.12)
    zad = s.trup([(-20.6, 6.2, 3.7, 3.9), (-16.4, 6.2, 3.7, 3.9)], PI_, SV, 1.7, .07, .1)
    for y in (-4.4, -1.5, 1.5, 4.4):
        for z in (-1.8, 1.7): tryska(s, -20.5, y, z, 1.2, TM, 1.9, 1.38, 12)
    z = citadela(s, -2.2, 3.55, 11.4, 6.4, (1.9, 1.7, 1.55, 1.4, 1.25), ubyva=.165); mustek(s, -1.4, z, 3.4, 4.4)
    for x in (-8.9, -11.6):
        for k in (-1, 1): komin(s, x, k * 1.5, 3.5, 6.2 if x > -10 else 4.6, .85)
    s.stozar((-2.4, 0, z + .5), 3.4, 0, TM, 4, .17)
    for k in (-1, 1): s.stozar((-1.0, k * 1.8, z + .5), 2.0, 0, TM, 1, .08)
    z1 = citadela(s, 8.4, 3.55, 3.8, 3.6, (1.3, 1.1)); s.stozar((8.2, 0, z1), 1.6, 0, TM, 2, .1)
    vez(s, 12.0, 3.6, 1.2, STR, TM, 3); vez(s, 14.8, 3.2, 1.2, STR, TM, 3); vez(s, -17.6, 3.7, 1.2, STR, TM, 3, -1)
    paprsky(s, (10.4, 7.2, 4.0, .8, -2.4, -5.6, -9.0), 4.9, -3.1, .95)
    protirakety(s, oba([(x, 3.9, 3.7) for x in (11.0, 9.0, 6.0, 4.0, -.2, -4.3, -8.8, -10.8, -13.4)]), 1.0)
    bodova(s, oba([(15.0, 5.4, 3.1)] + [(x, 5.5, 2.6) for x in (10.2, 6.6, 3.0, -.6, -4.2, -7.8, -11.2)] + [(-18.6, 5.4, 3.7)]), 1.1)
    uzly(s, 13.15, PI_, 5.0, 3.5, 3.6, 12, 1.05, 1.25, 1.1, TM, -1); uzly(s, -16.15, PI_, 5.0, 3.5, 3.6, 12, 1.05, 1.25, 1.1, TM, 1)
    s.drobnosti(telo, 60, SEDA, .6, lambda c, n: abs(n.z) > .3, .6); s.drobnosti(zad + prid, 40, SEDA, .54, lambda c, n: True, .6)
