"""Stavby módu Dobývání Pomezí: důl, rafinerie, obytný prstenec, laboratoř a pevnost. Osy a měřítko viz lode.py."""
import math
from mathutils import Matrix, Vector, noise
import bmesh
from stavebnice import OKNA, SACHTA, SVETLA, TMA, TRUP, UZLY, koule, prihrada, tryska

SED, SEDT, KOV, KOVT, ZLU, BILA = 0x8E98A0, 0x5E676E, 0x4A5056, 0x2C3034, 0xB98A2E, 0xC6CCD0
SKALA = (0x6A5C4E, 0x57493D, 0x7A6A58)


def _smer(a): return Vector((math.cos(a), math.sin(a), 0))


def dul(s):
    """Asteroid v železné obruči: vrtná věž nahoře, dopravníky ke skladům a skládka rudy."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5 if s.blizko else 2, radius=10)
    for v in bm.verts:
        n = v.co.normalized(); k = 1 + .30 * noise.noise(n * 1.3 + Vector((4, 1, 7))) + .13 * noise.noise(n * 3.6) + .05 * noise.noise(n * 9)
        k -= .16 * max(0, noise.noise(n * 2.3 + Vector((9, 9, 2)))) ; v.co = Vector((n.x * 1.25, n.y, n.z * .82)) * 10 * k
    s.dej(bm, TRUP, SKALA[0], 0, False)
    for i in range(12):                                            # obruč držící skálu
        a, b = i * math.pi / 6, (i + 1) * math.pi / 6; p, q = _smer(a) * 14.6, _smer(b) * 14.6
        s.valec(p, q, .75, TRUP, ZLU if i % 3 == 0 else SEDT, 10)
        s.valec(p, _smer(a) * 9.5, .3, TRUP, KOV, 8); s.kvadr(p, (1.7, 1.7, 2.2), TRUP, SED, .15, Matrix.Rotation(a, 3, 'Z'))
        if i % 2: s.kvadr(p + Vector((0, 0, 1.4)), (.35, .35, .35), SVETLA, 0xFFB040)
    for k in (-1, 1):                                              # vrtné věže
        z = k * 7; prihrada(s, (0, 0, z), (0, 0, z + k * 10), 3.2, ZLU, 1.7, .16)
        s.valec((0, 0, z - k), (0, 0, z + k * 12), .55, TRUP, KOVT, 12); s.kvadr((0, 0, z + k * 6), (4.6, 4.6, 2.0), TRUP, SED, .2)
        for a in range(4): r = _smer(a * math.pi / 2); t = _smer(a * math.pi / 2 + math.pi / 2); s.okna(r * 2.36 - t * 1.7 + Vector((0, 0, z + k * 6)), r * 2.36 + t * 1.7 + Vector((0, 0, z + k * 6)), .45, .8, r, .4)
        s.kvadr((0, 0, z + k * 12.2), (.5, .5, .5), SVETLA, 0xFF3A28)
    for i in range(4):                                             # sila na konci dopravníků
        a = .5 + i * .32; r = _smer(a); prihrada(s, r * 14, r * 22, 1.1, KOV, 1.5, .1); s.valec(r * 22 + Vector((0, 0, -2.6)), r * 22 + Vector((0, 0, 2.6)), 1.75, TRUP, SED if i % 2 else BILA, 16, zkos=.2)
        for z in (-2.7, 2.7): s.valec(r * 22 + Vector((0, 0, z)), r * 22 + Vector((0, 0, z * 1.25)), 1.7, TRUP, SEDT, 16, .5)
    for i in range(22 if s.blizko else 6):                         # vytěžené balvany
        a = 3.5 + s.r.random() * 1.5; q = _smer(a) * (17 + s.r.random() * 7) + Vector((0, 0, s.r.random() * 5 - 2.5)); koule(s, q, .35 + s.r.random() * .9, s.r.choice(SKALA), n=7)
    s.kvadr((-15, 5, 1.6), (5, 3, 2.4), TRUP, SED, .2); s.okna((-17, 6.55, 1.9), (-13, 6.55, 1.9), .45, .8, (0, 1, 0), .35)


def rafinerie(s):
    """Sběrač paliva: svazek kulových nádrží na nosníku, trychtýř a chladiče."""
    prihrada(s, (-15, 0, 0), (13, 0, 0), 2.6, KOV, 2.4, .16); s.valec((-15, 0, 0), (13, 0, 0), .7, TRUP, SEDT, 12)
    for i, x in enumerate((-10, -3.2, 3.6)):
        for j in range(3):
            a = j * 2 * math.pi / 3 + (i % 2) * math.pi / 3; c = Vector((x, math.cos(a) * 5.2, math.sin(a) * 5.2)); koule(s, c, 3.2, BILA if (i + j) % 3 else ZLU, n=28)
            s.valec((x, 0, 0), c, .5, TRUP, KOV, 10)
            for k in (-1, 1): s.valec(c + Vector((k * 3.0, 0, 0)), c + Vector((k * 3.5, 0, 0)), .8, TRUP, SEDT, 12)
            s.prstenec(x + .25, c.y, c.z, 3.27, 3.27, .5, TRUP, SEDT, 28)
    s.prstenec(20, 0, 0, 8.4, 3.0, 7.5, TRUP, SED, 32)
    for i in range(8):
        a = i * math.pi / 4; y, z = math.cos(a), math.sin(a); s.valec((12.5, y * 2.2, z * 2.2), (19.6, y * 7.9, z * 7.9), .2, TMA, KOVT, 6); s.kvadr((20.05, y * 8.0, z * 8.0), (.25, .5, .5), UZLY, 0xFFFFFF)
    s.kvadr((-16.5, 0, 0), (5, 5.4, 4.6), TRUP, SED, .3); s.kvadr((-17, 0, 3.0), (2.8, 3.2, 1.6), TRUP, SEDT, .2)
    for k in (-1, 1):
        for z in (-1, .4, 1.6): s.okna((-18.4, k * 2.75, z), (-14.6, k * 2.75, z), .45, .7, (0, k, 0), .3)
        s.kvadr((-7, k * 13.0, 0), (11, 9, .18), TRUP, KOVT, 0); prihrada(s, (-7, k * 1, 0), (-7, k * 8.6, 0), .9, KOV, 1.4, .08)
        for q in range(6): s.kvadr((-11.6 + q * 1.85, k * 13.0, .13), (.16, 8.6, .1), UZLY if q % 3 == 1 else TMA, KOV)
        s.kvadr((-7, k * 17.6, 0), (.4, .4, .4), SVETLA, 0xFF3A28 if k < 0 else 0x40FF70)
    s.stozar((-17, 0, 3.8), 6, 0, KOV, 3, .14)


def habitat(s):
    """Obytné kolo se zahradami: dva prstence, paprsky a prosklené dno obrácené ke hvězdě."""
    s.valec((0, 0, -9), (0, 0, 9), 2.2, TRUP, SED, 20, zkos=.2); koule(s, (0, 0, 9), 2.9, BILA, n=24); s.valec((0, 0, -11.5), (0, 0, -9), 3.0, TRUP, SEDT, 20, 2.3, .15)
    N = 30
    for z, R, w in ((3.4, 15.5, 3.2), (-4.0, 12.0, 2.6)):
        for i in range(N):
            a = (i + .5) * 2 * math.pi / N; r, t = _smer(a), _smer(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); d = 2 * R * math.tan(math.pi / N) * 1.06; c = r * R + Vector((0, 0, z))
            s.kvadr(c, (d, 2.4, w), TRUP, BILA if i % 5 else 0x9DB3A2, .16, b); s.kvadr(c + r * 1.25, (d * .8, .5, w * .62), TRUP, SEDT, .08, b)
            for q in (-.28, .28): s.okna(c - r * 1.24 - t * d * .42 + Vector((0, 0, q * w)), c - r * 1.24 + t * d * .42 + Vector((0, 0, q * w)), .4, .75, -r, .34)
            s.okna(c - t * d * .4 + Vector((0, 0, w / 2 + .02)), c + t * d * .4 + Vector((0, 0, w / 2 + .02)), .45, .7, (0, 0, 1), .5); s.okna(c + r * 1.53 - t * d * .36, c + r * 1.53 + t * d * .36, .5, .6, r, .3)
        for i in range(6):
            r = _smer(i * math.pi / 3 + z); s.valec(r * 2, r * (R - 1) + Vector((0, 0, z)) - Vector((0, 0, 0)), .55, TRUP, SED, 12); s.kvadr(r * (R + 1.7) + Vector((0, 0, z)), (.3, .3, .3), SVETLA, 0xFFD890)
    for i in range(4):
        r = _smer(i * math.pi / 2 + .4); s.valec(r * 2 + Vector((0, 0, -10)), r * 7 + Vector((0, 0, -10)), .3, TRUP, KOV, 8); s.kvadr(r * 9.4 + Vector((0, 0, -10)), (5.6, 3.4, .14), TMA, 0x14243A, 0, Matrix.Rotation(i * math.pi / 2 + .4, 3, 'Z'))
    s.stozar((0, 0, 11.4), 6, 0, KOV, 3, .12)


def laborator(s):
    """Hvězdárna: velká mísa, tři dlouhé výložníky s čidly a kopule s laboratořemi."""
    bm = bmesh.new(); n, k = (40, 9) if s.blizko else (16, 4); kr = []
    for j in range(k + 1):
        q = j / k; kr.append([bm.verts.new((3.5 + 5.2 * q * q, math.cos(i * 2 * math.pi / n) * 10.5 * max(q, .02), math.sin(i * 2 * math.pi / n) * 10.5 * max(q, .02))) for i in range(n)])
    for a, b in zip(kr, kr[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    geo = bmesh.ops.duplicate(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(-.3, 0, 0), verts=[g for g in geo['geom'] if isinstance(g, bmesh.types.BMVert)])
    s.dej(bm, TRUP, BILA, 0, False)
    s.prstenec(8.95, 0, 0, 10.75, 10.75, .7, TRUP, ZLU, n)
    for i in range(3):
        a = i * 2 * math.pi / 3 + .5; s.valec((7.5, math.cos(a) * 8.6, math.sin(a) * 8.6), (17, 0, 0), .16, TRUP, KOV, 8)
    s.valec((16.4, 0, 0), (18.2, 0, 0), .9, TRUP, SEDT, 14, .6); s.kvadr((18.3, 0, 0), (.3, .5, .5), UZLY, 0xFFFFFF)
    s.valec((-7, 0, 0), (3.6, 0, 0), 2.1, TRUP, SED, 20, zkos=.15); koule(s, (-9.5, 0, 0), 4.6, BILA, n=30)
    for i in range(5):
        x = -12.4 + i * 1.45; r = math.sqrt(max(.1, 4.6 ** 2 - (x + 9.5) ** 2)); m = 24 if s.blizko else 8
        for j in range(m):
            a = j * 2 * math.pi / m
            if s.r.random() < .55: v = Vector((x + 9.5, math.cos(a) * r, math.sin(a) * r)).normalized(); s.kvadr(Vector((-9.5, 0, 0)) + v * 4.6, (.5, .34, .08), OKNA, 0xFFFFFF, 0, v.to_track_quat('Z', 'X').to_matrix())
    for i in range(3):
        a = i * 2 * math.pi / 3; r = Vector((0, math.cos(a), math.sin(a))); prihrada(s, Vector((-3, 0, 0)) + r * 2, Vector((-3, 0, 0)) + r * 19, 1.0, KOV, 1.6, .09)
        s.kvadr(Vector((-3, 0, 0)) + r * 19.6, (3.2, 1.8, 1.8), TRUP, SED, .15); s.kvadr(Vector((-3, 0, 0)) + r * 20.8, (.35, .35, .35), SVETLA, 0x58B0FF); s.kvadr(Vector((-1.35, 0, 0)) + r * 19.6, (.12, 1.1, 1.1), UZLY, 0xFFFFFF)


def pevnost(s):
    """Raketová pevnost: osmiboký pancéřový disk, prstenec šachet, věže a štítové generátory."""
    P = [_smer((i + .5) * math.pi / 4) for i in range(8)]
    def disk(z0, z1, r0, r1, barva, zk):
        bm = bmesh.new(); A = [bm.verts.new(p * r0 + Vector((0, 0, z0))) for p in P]; B = [bm.verts.new(p * r1 + Vector((0, 0, z1))) for p in P]
        bm.faces.new(list(reversed(A))); bm.faces.new(B)
        for i in range(8): bm.faces.new((A[i], A[(i + 1) % 8], B[(i + 1) % 8], B[i]))
        s.dej(bm, TRUP, barva, zk)
    disk(-2.2, 2.2, 14, 14, SED, .3)
    for k in (-1, 1): disk(*((2.2, 4.4) if k > 0 else (-4.4, -2.2)), *((13.2, 9.4) if k > 0 else (9.4, 13.2)), SEDT, .25); disk(*((4.4, 7.2) if k > 0 else (-7.2, -4.4)), *((7.4, 5.2) if k > 0 else (5.2, 7.4)), SED, .2)
    for i in range(8):
        a = i * math.pi / 4; r, t = _smer(a), _smer(a + math.pi / 2); b = Matrix((t, r, Vector((0, 0, 1)))).transposed(); R = 14 * math.cos(math.pi / 8)
        for j in range(4 if i % 2 == 0 else 0):                    # raketové šachty
            c = r * R + t * (j - 1.5) * 2.3; s.kvadr(c + r * .15, (1.9, .7, 2.7), TRUP, KOV, .1, b); s.kvadr(c + r * .5, (1.2, .1, 1.7), SACHTA, 0xFFFFFF, 0, b); s.bod('sachty-l' if r.y >= 0 else 'sachty-p', c + r)
        if i % 2:                                                  # štítové generátory na výložnících
            s.kvadr(r * (R + 2.2), (3.6, 5.0, 2.4), TRUP, SEDT, .25, b); koule(s, r * (R + 5.6), 1.9, KOV, n=20)
            for z in (-.9, .9): s.kvadr(r * (R + 5.6) + Vector((0, 0, z * 2)), (1.2, 1.2, .3), UZLY, 0xFFFFFF, 0, b)
        for z in (-1.4, 1.4): s.okna(r * (R + .03) - t * 5.0 + Vector((0, 0, z * 1.25)), r * (R + .03) + t * 5.0 + Vector((0, 0, z * 1.25)), .5, .5, r, .26)
        for k in (-1, 1):
            c = r * 10.4 + Vector((0, 0, k * 4.3)); s.valec(c - Vector((0, 0, k * .6)), c + Vector((0, 0, k * .5)), 1.05, TRUP, KOV, 14); s.hranol((c.x - .8, c.x + .8, 1.5, c.z + k * .5), (c.x - .5, c.x + .4, 1.0, c.z + k * 1.3), TRUP, SED, .05, c.y)
            for q in (-.3, .3): s.valec(c + t * q + Vector((0, 0, k * .9)), c + t * q + r * 2.8 + Vector((0, 0, k * 1.2)), .12, TMA, KOVT, 8)
    for a in range(8):
        r, t = _smer(a * math.pi / 4), _smer(a * math.pi / 4 + math.pi / 2)
        for z in (5.3, 6.3): s.okna(r * 5.9 - t * 1.9 + Vector((0, 0, z)), r * 5.9 + t * 1.9 + Vector((0, 0, z)), .4, .8, r, .3)
    s.stozar((0, 0, 7.2), 9, 0, KOV, 4, .2); s.stozar((2.4, 1.2, 7.2), 5, 0, KOV, 2, .12)


def kolebka(s):
    """Archa Kolébka: ledový štít na přídi, tři obytné prstence na páteři, otevřený dok a svazek šesti motorů."""
    IV, OKR, TM = 0xCFC6B2, 0xB5762E, 0x3A4046
    def kruh(x, R, sirka, vyska, N, barva, pruh):
        for i in range(N):
            a = (i + .5) * 2 * math.pi / N; r = Vector((0, math.cos(a), math.sin(a))); t = Vector((0, -math.sin(a), math.cos(a))); b = Matrix((Vector((1, 0, 0)), t, r)).transposed(); d = 2 * R * math.tan(math.pi / N) * 1.05; c = Vector((x, 0, 0)) + r * R
            s.kvadr(c, (sirka, d, vyska), TRUP, pruh if i % 6 == 0 else barva, .18, b); s.kvadr(c + r * (vyska * .55), (sirka * .62, d * .82, vyska * .3), TRUP, SEDT, .1, b)
            for k in (-1, 1):
                for q in (-.22, .22): s.okna(c + Vector((k * (sirka / 2 + .02), 0, 0)) - t * d * .42 + r * vyska * q, c + Vector((k * (sirka / 2 + .02), 0, 0)) + t * d * .42 + r * vyska * q, .42, .72, (k, 0, 0), .3)
            if i % 3 == 0: s.kvadr(c + r * (vyska * .85), (.35, .35, .35), SVETLA, 0xFFD890)
        for i in range(6):
            a = i * math.pi / 3 + x; r = Vector((0, math.cos(a), math.sin(a))); s.valec(Vector((x, 0, 0)) + r * 2.2, Vector((x, 0, 0)) + r * (R - vyska * .4), .5, TRUP, SED, 10)
    # páteř a tlakové válce
    prihrada(s, (-26, 0, 0), (25, 0, 0), 3.4, KOV, 2.6, .2); s.valec((-26, 0, 0), (25, 0, 0), 1.7, TRUP, SEDT, 18)
    for x, r, l in ((19, 3.3, 5), (5.5, 3.6, 6), (-5.5, 3.6, 5), (-15, 3.9, 6)): s.valec((x - l / 2, 0, 0), (x + l / 2, 0, 0), r, TRUP, IV, 24, zkos=.3); s.prstenec(x - l / 2 + .4, 0, 0, r + .22, r + .22, .7, TRUP, OKR, 24); s.prstenec(x + l / 2 - 1.1, 0, 0, r + .22, r + .22, .7, TRUP, TM, 24)
    # štít z ledu a oceli
    s.valec((24.5, 0, 0), (27.2, 0, 0), 9.6, TRUP, 0xA9C2CE, 40, 8.2, .3); s.valec((23.7, 0, 0), (24.6, 0, 0), 10.1, TRUP, TM, 40, zkos=.2); s.prstenec(24.0, 0, 0, 10.4, 10.4, .8, TRUP, OKR, 40)
    for i in range(12): a = i * math.pi / 6; r = Vector((0, math.cos(a), math.sin(a))); s.valec(Vector((21, 0, 0)) + r * 3.2, Vector((23.8, 0, 0)) + r * 9.2, .26, TRUP, KOV, 8)
    for i in range(40 if s.blizko else 12): a, q = s.r.random() * 6.283, 8 * s.r.random() ** .5; s.kvadr((27.2, math.cos(a) * q, math.sin(a) * q), (.2 + .5 * s.r.random(), .6 + s.r.random(), .6 + s.r.random()), TRUP, 0x8FAAB8 if s.r.random() < .6 else 0xBFD3DC, .1)
    # prstence: školy, zahrady, dílny
    kruh(12.5, 13.6, 4.4, 2.6, 36, IV, OKR); kruh(0, 11.2, 3.8, 2.4, 30, IV, OKR); kruh(-10, 13.6, 4.4, 2.6, 36, IV, OKR)
    for x in (12.5, -10): s.prstenec(x + 2.35, 0, 0, 14.4, 14.4, .25, TMA, 0x18222A, 40)
    # dok pod páteří: osvětlený tunel, kterým vyplouvají lodě
    for k in (-1, 1): s.kvadr((3, k * 4.4, -7.6), (24, .9, 6.4), TRUP, IV, .2); s.kvadr((3, k * 4.98, -7.6), (21, .3, 3.2), TRUP, OKR, .1); s.okna((-8, k * 5.16, -5.6), (14, k * 5.16, -5.6), .5, .7, (0, k, 0), .34); s.okna((-8, k * 5.16, -9.7), (14, k * 5.16, -9.7), .5, .5, (0, k, 0), .34)
    s.kvadr((3, 0, -4.7), (24, 9.6, .8), TRUP, SED, .2); s.kvadr((3, 0, -10.6), (24, 9.6, .7), TRUP, SED, .2); s.kvadr((-7.5, 0, -7.6), (2.4, 8, 5.4), TRUP, TM, .1); s.kvadr((-6.2, 0, -7.6), (.2, 7.4, 4.6), TMA, 0x101820)
    for i in range(9):
        x = -5 + i * 2.4
        for k in (-1, 1): s.kvadr((x, k * 3.86, -5.35), (1.3, .14, .3), SVETLA, 0xFFE0A0); s.kvadr((x, k * 3.86, -9.9), (1.3, .14, .22), SVETLA, 0x70B8FF)
    for k in (-1, 1): s.kvadr((14.9, k * 4.4, -5.0), (.5, .5, .5), SVETLA, 0x40FF70 if k > 0 else 0xFF3A28)
    # nádrže
    for i in range(6): a = i * math.pi / 3 + .5; koule(s, (-19.5, math.cos(a) * 5.6, math.sin(a) * 5.6), 2.7, IV if i % 2 else OKR, n=26); s.valec((-19.5, 0, 0), (-19.5, math.cos(a) * 5, math.sin(a) * 5), .5, TRUP, KOV, 8)
    # motory
    s.valec((-28, 0, 0), (-24, 0, 0), 6.4, TRUP, TM, 28, 5.2, .3); s.prstenec(-24.4, 0, 0, 6.7, 6.7, .8, TRUP, OKR, 28)
    for i in range(6): a = i * math.pi / 3; tryska(s, -28.4, math.cos(a) * 4.0, math.sin(a) * 4.0, 1.75, SEDT, 2.6)
    tryska(s, -28.4, 0, 0, 1.75, SEDT, 2.6)
    s.stozar((8, 0, 3.6), 9, 0, KOV, 3, .16); s.stozar((-3, 0, 3.6), 6, 0, KOV, 3, .14)


def brana(s):
    """Brána domů: tři obloukovitá žebra kolem prázdného středu, každé s řadou zářičů, protizávažím a strážní věží."""
    SV, TM, MOS = 0xAEB9C2, 0x2F3A44, 0xA9792F
    R, N = 30, 15
    for z in range(3):
        a0 = z * 2 * math.pi / 3 + math.pi / 2; roz = math.radians(98)
        for i in range(N):
            u = (i + .5) / N; a = a0 + (u - .5) * roz; tl = 1 - abs(u - .5) * 1.25; Rz = R + (1 - tl) * 1.6
            r = Vector((0, math.cos(a), math.sin(a))); t = Vector((0, -math.sin(a), math.cos(a))); b = Matrix((Vector((1, 0, 0)), t, r)).transposed(); d = R * roz / N * 1.08; c = r * Rz
            s.kvadr(c, (3.4 + 5 * tl, d, 2.2 + 3.4 * tl), TRUP, SV if i % 3 else TM, .3, b)
            s.kvadr(c + r * (1.6 + 2.2 * tl), (2.2 + 3 * tl, d * .8, 1.2), TRUP, TM, .2, b)
            for k in (-1, 1): s.kvadr(c + Vector((k * (1.9 + 2.6 * tl), 0, 0)), (.7, d * .78, 1.1 + 1.6 * tl), TRUP, MOS if i % 3 == 1 else SEDT, .12, b)
            # zářiče míří do středu
            s.kvadr(c - r * (1.5 + 1.7 * tl), (2.2 + 2.4 * tl, d * .5, .7), SVETLA, 0x9FE4FF, 0, b)
            if i % 2 == 0: s.valec(c - r * (1.2 + 1.6 * tl), c - r * (3.6 + 2.4 * tl), .42, TRUP, KOV, 10, .16)
            for k in (-1, 1): s.okna(c + Vector((k * (1.75 + 2.5 * tl), 0, 0)) - t * d * .36 + r * (1.0 + 1.1 * tl), c + Vector((k * (1.75 + 2.5 * tl), 0, 0)) + t * d * .36 + r * (1.0 + 1.1 * tl), .34, .6, (k, 0, 0), .3)
        # špičky žeber: usměrňovače
        for k in (-1, 1):
            a = a0 + k * roz * .5; r = Vector((0, math.cos(a), math.sin(a))); t = Vector((0, -math.sin(a), math.cos(a))) * k; c = r * (R + 1.2)
            s.valec(c, c + t * 6 - r * 2.2, 1.3, TRUP, TM, 14, .35, .15); s.kvadr(c + t * 6.2 - r * 2.3, (.8, .8, .8), SVETLA, 0xFFB84A)
        # protizávaží a věž na vnější straně
        r = Vector((0, math.cos(a0), math.sin(a0))); s.valec(r * (R + 4), r * (R + 13), 1.3, TRUP, SV, 16); s.valec(r * (R + 12.5), r * (R + 17.5), 3.1, TRUP, TM, 20, 2.3, .3); s.valec(r * (R + 14), r * (R + 14.8), 3.5, TRUP, MOS, 20)
        s.kvadr(r * (R + 18), (.6, .6, .6), SVETLA, 0xFF4A30)
        for k in (-1, 1): s.valec(r * (R + 11), r * (R + 5) + Vector((k * 5, 0, 0)), .3, TRUP, KOV, 8)
