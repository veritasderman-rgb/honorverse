"""Rekvizity záběrů: raketová plošina a prostředí misí. Osy a měřítko viz lode.py (loď měří 30)."""
import math
from mathutils import Matrix, Vector
from stavebnice import OKNA, SACHTA, SVETLA, TMA, TRUP, UZLY, koule, plachta, prihrada

SED, SEDT, KOV, KOVT, ZLU = 0x8E98A0, 0x5E676E, 0x4A5056, 0x2C3034, 0xB98A2E


def plosina(s):
    """Tažená plošina: šest šachet v rámu, víka vyklopená do stran, vzadu tažné oko."""
    s.kvadr((-.3, 0, 0), (4.0, 3.0, 2.0), TRUP, SED, .09)
    s.kvadr((-2.5, 0, 0), (.7, 2.3, 1.5), TRUP, SEDT, .08)
    for x in (-1.7, .1, 1.5): s.kvadr((x, 0, 0), (.26, 3.34, 2.34), TRUP, KOV, .05)
    for i in (-1, 0, 1):
        for z in (-.5, .5):
            y = i * .95
            s.valec((1.5, y, z), (2.05, y, z), .42, TRUP, KOV, 16); s.valec((1.95, y, z), (2.09, y, z), .33, TMA, 0x07080A, 16)
            s.valec((1.7, y, z), (2.32, y, z), .17, TRUP, 0xC9CED2, 10, .04); s.bod('sachty-l', (2.3, y, z))
        for k in (-1, 1):                                          # vyklopená víka
            b = Matrix.Rotation(-k * .5, 3, 'Y'); s.kvadr(Vector((2.35, i * .95, k * 1.32)), (.95, .82, .1), TRUP, ZLU if i == 0 else SEDT, .02, b)
    for k in (-1, 1):
        s.valec((-2.2, k * 1.75, 0), (1.3, k * 1.75, 0), .26, TRUP, SEDT, 12, zkos=.04); koule(s, (1.4, k * 1.75, 0), .3, KOV, n=12)
        s.kvadr((-1.0, k * 1.56, .9), (1.6, .07, .3), TRUP, ZLU, .01); s.kvadr((.9, k * 1.7, 1.05), (.14, .1, .14), SVETLA, 0xFF3A28)
        for z in (-.55, .55): s.valec((-2.85, k * .6, z), (-3.25, k * .6, z), .2, TRUP, KOVT, 12, .3); s.kvadr((-3.2, k * .6, z), (.05, .28, .28), UZLY, 0xFFFFFF)
    prihrada(s, (-2.8, 0, 0), (-5.0, 0, 0), .5, KOVT, .55, .05); s.valec((-5.0, -.32, 0), (-5.0, .32, 0), .16, TRUP, KOV, 10)
    s.kvadr((-.3, 0, 1.1), (1.5, 1.2, .24), TRUP, SEDT, .05); s.valec((-.9, 0, 1.2), (-1.1, 0, 2.3), .05, TMA, KOVT, 6); s.kvadr((.45, 0, 1.24), (.5, .16, .1), SACHTA, 0xFFFFFF)
    if s.blizko:
        for i in range(26):
            k = s.r.choice((-1, 1)); s.kvadr((-1.9 + s.r.random() * 3.3, (s.r.random() - .5) * 2.4, k * 1.03), (.2 + s.r.random() * .5, .15 + s.r.random() * .35, .1 + s.r.random() * .1), TRUP, s.r.choice((SED, SEDT, KOV)), .01)
