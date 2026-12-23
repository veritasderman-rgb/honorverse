"""Rekvizity záběrů: raketová plošina a prostředí misí. Osy a měřítko viz lode.py (loď měří 30)."""
import math
from mathutils import Matrix, Vector, noise
from avalon import bastion
from imperium import burgos
from ostatni import kontejner, stanice
from stavebnice import OKNA, SACHTA, SVETLA, SVITI, TMA, TRUP, UZLY, hrana, koule, prihrada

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


# ---------- vraky: skutečné lodě flotily useknuté v půli, zhaslé a ožehnuté ----------

def _vrak(s, stavba, rez, strana, zebra, r, seed):
    """Loď bez půlky; `strana` 1 nechá příď, −1 záď. V lomu trčí žebra, paluby a potrubí."""
    stavba(s); s.body.clear(); dily = []
    for bm, mat, barva, zkos, deleni in s.dily:
        pryc = [f for f in bm.faces if (f.calc_center_median().x - rez) * strana < noise.noise(f.calc_center_median() * .55 + Vector((seed, 0, 0))) * 3.4]
        for f in pryc: bm.faces.remove(f)
        for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
        if not bm.faces: bm.free(); continue
        # zhaslá světla, ožehnutý nátěr: k lomu tmavší
        x = sum(v.co.x for v in bm.verts) / len(bm.verts); u = max(0, 1 - abs(x - rez) / 9)
        c = [(barva >> k) & 255 for k in (16, 8, 0)]; c = [int(q * (.85 - .5 * u)) for q in c]
        dily.append((bm, TMA if mat in SVITI else mat, 0x050608 if mat in SVITI else c[0] << 16 | c[1] << 8 | c[2], 0, deleni))
    s.dily = dily
    for i in range(zebra):                                         # obnažená žebra ubývají směrem k lomu
        x = rez - strana * (i * 1.15 - .6); k = 1 - i * .09
        for j in range(9):
            if noise.noise(Vector((i * 3.1, j * 1.7, seed))) < -.12 + i * .05: continue
            a, b = (j * math.pi * 2 / 9, (j + 1) * math.pi * 2 / 9); s.valec((x, math.cos(a) * r[0] * k, math.sin(a) * r[1] * k), (x, math.cos(b) * r[0] * k, math.sin(b) * r[1] * k), .13, TRUP, 0x2A2622, 6)
    for j in range(7):
        a = j * 2.4 + seed; d = 1.5 + s.r.random() * 3.8; y, z = math.cos(a) * r[0] * .7 * s.r.random(), math.sin(a) * r[1] * .7 * s.r.random()
        s.valec((rez + strana * 1.5, y, z), (rez - strana * d, y + s.r.random() - .5, z + s.r.random() - .5), .1 + s.r.random() * .16, TMA, 0x1C1917, 7)
    for z in (-.9, .5): s.kvadr((rez - strana * .4, 0, z * r[1] * .5), (3.4, r[0] * 1.35, .14), TRUP, 0x34302B, .02, Matrix.Rotation(.12 * z, 3, 'X'))


def vrak(s): _vrak(s, burgos, 1.5, -1, 5, (3.4, 2.9), 4.0)


def vrak2(s): _vrak(s, bastion, -1.0, 1, 5, (3.6, 2.6), 9.0)


# ---------- Křižovatka: stanice mezi dvěma dokovými rameny ----------

def _stani(s, x, y, plno, barva):
    """Jedno dokové stání: tři příčné portály a v něm loď (`plno`)."""
    for i in range(4):
        xx = x + (i - 1.5) * 5.4
        for k in (-1, 1): s.kvadr((xx, y + k * 5.6, 0), (.8, .8, 8.4), TRUP, SEDT, .06)
        for k in (-1, 1): s.kvadr((xx, y, k * 4.2), (.8, 12.0, .8), TRUP, SED, .06)
        s.kvadr((xx, y + 5.6, 4.8), (.3, .3, .3), SVETLA, 0xFF3A28)
        for k in (-1, 1): s.okna((xx - .3, y + k * 5.15, 2.4), (xx + .3, y + k * 5.15, 2.4), .3, 1, (0, -k, 0), .3)
    for k in (-1, 1): prihrada(s, (x - 9.4, y + k * 5.6, 4.2), (x + 9.4, y + k * 5.6, 4.2), 1.0, KOV, 2.7, .12)
    if not plno: return
    hrana(s, [(x - 8, y + k * a, z) for k, a, z in ((1, 1.4, -2.2), (1, 2.8, 0), (1, 1.6, 2.0), (-1, 1.6, 2.0), (-1, 2.8, 0), (-1, 1.4, -2.2))],
          [(x + 7, y + k * a * .8, z * .8) for k, a, z in ((1, 1.4, -2.2), (1, 2.8, 0), (1, 1.6, 2.0), (-1, 1.6, 2.0), (-1, 2.8, 0), (-1, 1.4, -2.2))], TRUP, barva, .1)
    s.hranol((x - 5, x - 1, 1.8, y * 0 + 2.0), (x - 4.4, x - 2.2, 1.2, 3.6), TRUP, barva, .06, y); s.okna((x - 6, y + 2.75, .3), (x + 5, y + 2.6, .3), .7, .6, (0, 1, .1), .16); s.okna((x - 6, y - 2.75, .3), (x + 5, y - 2.6, .3), .7, .6, (0, -1, .1), .16)


def krizovatka(s):
    b = s.blizko; s.blizko = False; stanice(s); s.blizko = b; s.body.clear()      # kolo je vidět jen z dálky
    for k in (-1, 1):
        prihrada(s, (k * 24, 0, 0), (k * 82, 0, 0), 3.4, KOV, 4.2, .22); s.valec((k * 24, 0, 0), (k * 82, 0, 0), .9, TRUP, SEDT, 12)
        for i, (plno, barva) in enumerate(((True, 0xB9BEC2), (k > 0, 0x9AA7B4), (False, 0), (True, 0xA9A294))[:4]):
            x = k * (38 + (i // 2) * 24); y = 12 if i % 2 else -12
            s.valec((x, 0, 0), (x, y * .5, 0), 1.0, TRUP, SED, 12); _stani(s, x, y, plno, barva or SED)
        s.kvadr((k * 84, 0, 0), (5, 7, 5), TRUP, SED, .2); s.okna((k * 86.6, -3, .8), (k * 86.6, 3, .8), .6, .8, (k, 0, 0), .4); s.okna((k * 86.6, -3, -.8), (k * 86.6, 3, -.8), .6, .8, (k, 0, 0), .4)
        s.stozar((k * 84, 0, 2.4), 9, 0, KOV, 4, .22); s.kvadr((k * 84, 0, 12), (.7, .7, .7), SVETLA, 0xFF3A28)


# ---------- základna Cádiz: napůl hotový prstenec v lešení ----------

RZI, RZT, PIS = 0x7A6450, 0x4E3F33, 0x9A8262


def zakladna(s):
    N, R = 20, 24.0
    def sm(a): return Vector((math.cos(a), math.sin(a), 0))
    s.valec((0, 0, -9), (0, 0, 7), 6.0, TRUP, RZI, 20, zkos=.2); s.valec((0, 0, 7), (0, 0, 11), 4.2, TRUP, RZT, 16, 3.4, .15); s.valec((0, 0, -13), (0, 0, -9), 3.8, TRUP, RZT, 16, zkos=.15)
    for z in (-6, -2, 2, 5):
        s.valec((0, 0, z), (0, 0, z + .6), 6.3, TRUP, RZT, 20)
        for i in range(10):
            a = i * math.pi / 5; t = sm(a + math.pi / 2); s.okna(sm(a) * 6.05 - t * 1.2 + Vector((0, 0, z + 1.7)), sm(a) * 6.05 + t * 1.2 + Vector((0, 0, z + 1.7)), .5, .6, sm(a), .26)
    for i in range(N):
        a = (i + .5) * 2 * math.pi / N; r, t = sm(a), sm(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); d = 2 * R * math.tan(math.pi / N)
        if i < 9:                                                  # hotové: pancéřové bloky s kasematami
            s.kvadr(r * R, (d * 1.04, 6.4, 6.2), TRUP, RZI if i % 2 else PIS, .2, b); s.kvadr(r * (R + 2.8), (d * .7, 1.6, 3.4), TRUP, RZT, .12, b); s.kvadr(r * R + Vector((0, 0, 3.5)), (d * .6, 3.4, 1.2), TRUP, RZT, .12, b)
            for z in (-1.6, 1.6): s.okna(r * (R + 3.24) - t * d * .42 + Vector((0, 0, z)), r * (R + 3.24) + t * d * .42 + Vector((0, 0, z)), .6, .55, r, .24)
        elif i < 14:                                               # kostra s prvními pláty
            for z in (-2.8, 2.8):
                for k in (-2.8, 2.8): prihrada(s, r * (R + k) - t * d * .5 + Vector((0, 0, z)), r * (R + k) + t * d * .5 + Vector((0, 0, z)), .7, KOVT, 1.3, .09)
            for k in (-2.8, 2.8): s.kvadr(r * (R + k) - t * d * .5, (.4, .4, 6.2), TRUP, RZT, 0, b)
            if i % 2: s.kvadr(r * (R + 3.0) + Vector((0, 0, -.8)), (d * .8, .3, 3.2), TRUP, PIS, .03, b)
            if i % 3 == 0: s.kvadr(r * R + Vector((0, 0, -1.4)), (d * .7, 4.2, 2.2), TRUP, RZI, .1, b)
        elif i in (14, 15): prihrada(s, r * R - t * d * .5, r * R + t * d * .5, 1.2, KOVT, 1.4, .1)
        if 8 <= i <= 14:                                           # pracovní světla a jeřáby
            s.kvadr(r * (R + 3.4) + Vector((0, 0, 3.4)), (.5, .5, .5), OKNA, 0xFFFFFF, 0, b)
            if i % 3 == 2: prihrada(s, r * (R + 2) + Vector((0, 0, 3)), r * (R + 2) + Vector((0, 0, 14)), 1.1, ZLU, 1.6, .1); prihrada(s, r * (R + 9) + Vector((0, 0, 14)), r * (R - 7) + Vector((0, 0, 14)), .9, ZLU, 1.5, .09); s.valec(r * (R + 8) + Vector((0, 0, 14)), r * (R + 8) + Vector((0, 0, 7)), .08, TMA, KOVT, 5); s.kvadr(r * (R + 8) + Vector((0, 0, 6.4)), (2.4, 1.8, 1.4), TRUP, PIS, .06, b); s.kvadr(r * (R + 2) + Vector((0, 0, 14.9)), (.5, .5, .5), SVETLA, 0xFF3A28)
    for i in range(5):
        a = i * 2 * math.pi / 5 + .3; prihrada(s, sm(a) * 5.6, sm(a) * (R - 3), 2.0, KOVT, 2.2, .14)
        if i < 3: s.valec(sm(a) * 5.6, sm(a) * (R - 3), 1.3, TRUP, RZT, 12)
    s.stozar((0, 0, 11), 9, 0, KOV, 4, .24)
    for i in range(14):                                            # zásoby dílů na laně
        a = 4.7 + s.r.random() * 1.3; q = sm(a) * (R + 9 + s.r.random() * 12) + Vector((0, 0, (s.r.random() - .5) * 12)); s.kvadr(q, (2 + s.r.random() * 3, 1.4, .4 + s.r.random()), TRUP, s.r.choice((RZI, PIS, RZT)), .04, Matrix.Rotation(s.r.random() * 3, 3, 'Z'))


# ---------- loděnice: klec suchého doku s rozestavěnou lodí ----------

def lodenice(s):
    for k in (-1, 1):
        for z in (-9, 9): prihrada(s, (-34, k * 11, z), (34, k * 11, z), 1.6, KOV, 2.6, .14)
        s.kvadr((-6, k * 12.6, -2), (46, 2.4, 7), TRUP, SEDT, .16); s.kvadr((-6, k * 14.0, 0), (30, .8, 3), TRUP, SED, .1)
        for z in (-3.4, -1, 1): s.okna((-27, k * 11.36, z), (15, k * 11.36, z), .9, .6, (0, -k, 0), .32); s.okna((-27, k * 13.84, z - .6), (15, k * 13.84, z - .6), .9, .5, (0, k, 0), .28)
    for i in range(7):
        x = -33 + i * 11
        for k in (-1, 1): s.kvadr((x, k * 11, 0), (1.3, 1.3, 19), TRUP, SED, .08); s.kvadr((x, k * 11, 10.2), (.5, .5, .5), SVETLA, 0xFF3A28)
        for z in (-9.4, 9.4): s.kvadr((x, 0, z), (1.3, 22, 1.3), TRUP, SED, .08)
        for y in (-4, 0, 4): s.kvadr((x, y, 8.6), (.9, 1.6, .24), OKNA, 0xFFFFFF)
    # trup: záď opláštěná, příď jen z žeber
    def w(x): return (5.6 if x < 6 else 5.6 - (x - 6) * .26) * (1 if x > -20 else .82)
    st = [(-25, w(-25), 3.6, 3.6), (-20, 5.4, 4.0, 4.0), (-10, 5.6, 4.2, 4.0), (-2, 5.6, 4.1, 4.0)]
    P = [(1, 0), (.86, .55), (.45, 1), (-.45, 1), (-.86, .55), (-1, 0), (-.86, -.55), (-.45, -1), (.45, -1), (.86, -.55)]
    s.trup(st, P, 0x9AA7B4, 2.2, .06, .08)
    for i in range(17):
        x = -1 + i * 1.6; ww, h = w(x), 4.1 - max(0, x - 8) * .16
        for (a, b), (c, d) in zip(P, P[1:] + P[:1]): s.valec((x, a * ww, b * h), (x, c * ww, d * h), .17, TRUP, 0x8A4A2A if i % 4 else 0x6E767C, 6)
    for a, b in P[::2]: s.valec((-2, a * 5.5, b * 4), (24.6, a * w(24.6), b * 1.5), .15, TRUP, 0x8A4A2A, 6)
    s.valec((-2, 0, 0), (22, 0, 0), .8, TRUP, KOVT, 10); s.hranol((-16, -8, 3.4, 4.0), (-14.6, -10, 2.2, 7.0), TRUP, 0x9AA7B4, .08)
    for x, y in ((3, 6.6), (12, -6.2), (18, 4.6)): prihrada(s, (x, y * 1.6, 0), (x, y * .9, 1), .5, ZLU, .9, .07); koule(s, (x, y * .86, 1), .32, 0xFFFFFF, OKNA, 8)
    for y in (-3, 0, 3): s.valec((-26.6, y, 0), (-25, y, 0), 1.0, TRUP, KOVT, 14, .8)


# ---------- tábor na měsíci: kopule, přistávací plochy a strážní věže ----------

def tabor(s):
    for i in range(6):
        for j in range(4):
            x, y = (i - 2.5) * 6.4, (j - 1.5) * 5.6
            if (i, j) in ((2, 1), (3, 1), (2, 2), (3, 2)): continue
            s.kvadr((x, y, .55), (5.0, 2.2, 1.1), TRUP, 0x8E8A80, .08); s.valec((x - 2.4, y, 1.05), (x + 2.4, y, 1.05), 1.06, TRUP, 0x79766E, 12)
            s.okna((x - 2.2, y - 1.12, .7), (x + 2.2, y - 1.12, .7), .6, .7, (0, -1, 0), .22)
    koule(s, (0, 0, 0), 4.6, 0xA8A69E, n=24, z=.62); s.valec((0, 0, -.2), (0, 0, .5), 5.3, TRUP, KOV, 28)
    for i in range(12): a = i * math.pi / 6; s.kvadr((math.cos(a) * 4.45, math.sin(a) * 4.45, .95), (.3, .6, .4), OKNA, 0xFFFFFF, 0, Matrix.Rotation(a, 3, 'Z'))
    for x, y in ((-24, -4), (-24, 8), (25, 2)):
        s.valec((x, y, 0), (x, y, .3), 4.4, TRUP, KOV, 28); s.valec((x, y, .3), (x, y, .34), 3.6, TRUP, SEDT, 28)
        for i in range(8): a = i * math.pi / 4; s.kvadr((x + math.cos(a) * 4.1, y + math.sin(a) * 4.1, .42), (.35, .35, .2), OKNA, 0xFFFFFF)
    for x, y in ((-19, -14), (19, -14), (-19, 14), (19, 14), (0, -15), (0, 15)):
        prihrada(s, (x, y, 0), (x, y, 6.4), 1.0, KOVT, 1.2, .08); s.kvadr((x, y, 7), (1.9, 1.9, 1.2), TRUP, SEDT, .08); s.kvadr((x, y, 7.0), (2.0, 2.0, .4), OKNA, 0xFFFFFF); s.kvadr((x, y, 8), (.4, .4, .5), SVETLA, 0xFF3A28)
    for a, b in (((-19, -14), (19, -14)), ((-19, 14), (19, 14)), ((-19, -14), (-19, 14)), ((19, -14), (19, 14))):
        s.valec((*a, 1.2), (*b, 1.2), .09, TMA, KOV, 5); s.valec((*a, 2.2), (*b, 2.2), .09, TMA, KOV, 5)


# ---------- mina: koule se senzorovými trny a jedním okem ----------

def mina(s):
    koule(s, (0, 0, 0), 1.0, 0x5B534A, n=22); s.valec((0, 0, -.16), (0, 0, .16), 1.12, TRUP, 0x35302B, 26, zkos=.03)
    for v in [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)] + [(0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)]:
        d = Vector(v).normalized(); s.valec(d * .85, d * 1.25, .19, TRUP, 0x35302B, 10, .13); s.valec(d * 1.2, d * 1.75, .05, TMA, 0x26221E, 6)
        if sum(map(abs, v)) == 1: s.kvadr(d * 1.3, (.16, .16, .16), SVETLA, 0xFF3A28)
