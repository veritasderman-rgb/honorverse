"""Detailní díly nad stavebnicí: pancéřová vrata, dělové věže, trysky, pásy strojovny, věže a desky.

Barvy se předávají jako čtveřice B = (světlá, střední, tmavá, černá). Díl s herním významem
sám zapíše úchyt (šachta, protiraketa, bodová obrana, uzel, tryska), takže počty hlídá volající.
`k` je bok: 1 = levobok (+Y), -1 = pravobok.
"""
import math
from mathutils import Matrix, Vector
from stavebnice import *

OCEL = (0x8E989F, 0x6B757D, 0x474F56, 0x1D2125)      # Avalon: studená ocel
CERN = (0x565A61, 0x3C4047, 0x272A2F, 0x0E0F11)      # Impérium: černěný pancíř
RUDA, CERVENA, BILA = 0xFF2418, 0xFF3A28, 0xFFFFFF


def pancir(s, plochy, kolik, B, vyska=.09, kde=lambda c, n: True, kryti=(.55, .95)):
    """Přídavné pancéřové desky na plochách trupu: rozbijí hladký bok a chytají světlo na hranách."""
    vyb = [p for p in plochy if p[2] > .25 and kde(p[0], p[1])]
    if not vyb: return
    for _ in range(kolik if s.blizko else 0):
        c, n, a, dx = s.r.choices(vyb, [p[2] for p in vyb])[0]
        ex = (Vector((1, 0, 0)) - n * n.x).normalized(); ey = n.cross(ex); sy = a / max(dx, .1)
        r = [dx * s.r.uniform(*kryti), sy * s.r.uniform(*kryti), vyska * s.r.uniform(.7, 1.5)]
        s.kvadr(c + n * r[2] * .3, r, TRUP, s.r.choice(B[:2]), min(.03, r[2] * .4), Matrix((ex, ey, n)).transposed())


def vrata(s, k, x, y, z, w, h, B, svetlo=CERVENA, sklon=0.0):
    """Šachta za pancéřovými vraty: hluboký rám, žebrovaný příklop, písty a světlo. Zapíše úchyt šachty."""
    b = Matrix.Rotation(-k * sklon, 3, 'X'); o = Vector((x, k * y, z)); q = lambda a, c, d: o + b @ Vector((a, k * c, d))
    s.kvadr(q(0, -.12, 0), (w, .34, h), TMA, B[3], 0, b)
    for i in (-1, 1):
        s.kvadr(q(i * w * .5, .06, 0), (w * .12, .3, h * 1.1), TRUP, B[0], .025, b)
        s.kvadr(q(0, .06, i * h * .52), (w * 1.12, .3, h * .08), TRUP, B[0], .025, b)
    s.hranol_v(q(0, .02, -h * .05), (w * .74, h * .74), (w * .6, h * .5), .2, k, B[2], b)
    if s.blizko:
        for i in (-1, 0, 1): s.kvadr(q(i * w * .2, .2, -h * .05), (w * .06, .08, h * .52), TRUP, B[1], 0, b)
        for i in (-1, 1): s.valec(q(i * w * .3, .1, -h * .46), q(i * w * .3, .22, -h * .16), .05 * min(w, h), TMA, 0xA9B0B5, 6)
        s.kvadr(q(-w * .36, .16, h * .4), (w * .1, .08, h * .06), SVETLA, svetlo, 0, b)
    s.kvadr(q(.04 * w, .14, h * .41), (w * .46, .07, h * .055), SACHTA, BILA, 0, b)
    p = q(0, .3, 0); s.bod('sachty-' + lp(k), p)


def _hranol_v(s, p, a, c, vy, k, barva, b):
    """Komolý příklop kolmo k boku: a = (šířka, výška) u trupu, c venku."""
    A = [p + b @ Vector((i * a[0] / 2, 0, j * a[1] / 2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    C = [p + b @ Vector((i * c[0] / 2, k * vy, j * c[1] / 2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    hrana(s, A, C, TRUP, barva, .02)
Lod.hranol_v = _hranol_v


def delova_vez(s, x, y, z, m, B, hlavni=2, smer=1, nahoru=1):
    """Velká dělová věž: barbeta, klínová kopule s předním štítem, dálkoměrná křídla, hlavně s pouzdry."""
    u = nahoru; Z = lambda h: z + u * h * m
    s.valec((x, y, Z(-.25)), (x, y, Z(.22)), 1.15 * m, TRUP, B[2], 22); s.valec((x, y, Z(.2)), (x, y, Z(.3)), 1.02 * m, TRUP, B[0], 22)
    X = lambda q: x + smer * q * m
    P = lambda f, hw, h, g: [Vector((X(a), y + c * m, Z(h))) for a, c in ((-1.15 * g, -hw), (f, -hw * .82), (f, hw * .82), (-1.15 * g, hw))]
    hrana(s, P(1.2, 1.0, .28, 1), P(.62, .74, 1.02, .82), TRUP, B[1], .05 * m)
    s.kvadr((X(-.35), y, Z(1.06)), (.9 * m, .8 * m, .12 * m), TRUP, B[0], .03 * m)
    s.valec((X(-.6), y - 1.12 * m, Z(.82)), (X(-.6), y + 1.12 * m, Z(.82)), .13 * m, TRUP, B[2], 10)
    for i in range(hlavni):
        yy = y + (i - (hlavni - 1) / 2) * (1.15 / max(1, hlavni - .4)) * m; e = .035 * m * i
        s.kvadr((X(.95), yy, Z(.62)), (.5 * m, .34 * m, .42 * m), TRUP, B[2], .04 * m)
        s.valec((X(1.0), yy, Z(.64)), (X(1.9), yy, Z(.7)), .15 * m, TRUP, B[1], 12, .12 * m); s.valec((X(1.85), yy, Z(.695)), (X(3.5), yy, Z(.8)), .1 * m, TMA, 0x3A4147, 12, .078 * m)
        s.valec((X(3.35), yy, Z(.79)), (X(3.62), yy, Z(.808)), .13 * m, TMA, 0x1C2024, 12)
        if s.blizko: s.valec((X(2.4), yy, Z(.73)), (X(2.52), yy, Z(.738)), .125 * m, TRUP, B[2], 12)
    if s.blizko:
        s.kvadr((X(-.7), y + .45 * m, Z(1.16)), (.2 * m, .2 * m, .14 * m), TRUP, B[2]); s.kvadr((X(.0), y - .4 * m, Z(1.13)), (.34 * m, .16 * m, .08 * m), OKNA, BILA)


def pdlc(s, p, n, m, B, k):
    """Věžička bodové obrany kolmo k plášti; n = normála. Zapíše úchyt."""
    p, n = Vector(p), Vector(n).normalized(); f = Vector((1, 0, 0)); f = (f - n * f.dot(n)).normalized(); t = n.cross(f)
    s.valec(p - n * .1 * m, p + n * .16 * m, .3 * m, TRUP, B[2], 12); s.valec(p + n * .14 * m, p + n * .4 * m, .24 * m, TRUP, B[0], 10, .13 * m)
    if s.blizko:
        for j in (-1, 1): s.valec(p + n * .27 * m + t * j * .08 * m, p + n * .34 * m + t * j * .08 * m + f * .62 * m, .035 * m, TMA, 0x30363C, 6)
    s.bod('pdlc-' + lp(k), p + n * .35 * m)


def cm_blok(s, p, n, m, B, k, sloupcu=4, rad=2):
    """Odpalovač protiraket: skříň s mřížkou komor. Zapíše úchyt."""
    p, n = Vector(p), Vector(n).normalized(); f = Vector((1, 0, 0)); f = (f - n * f.dot(n)).normalized(); t = n.cross(f); b = Matrix((f, t, n)).transposed()
    s.kvadr(p + n * .04 * m, (1.0 * m, .62 * m, .26 * m), TRUP, B[2], .03 * m, b)
    for i in range(sloupcu if s.blizko else 0):
        for j in range(rad):
            q = p + b @ Vector((((i + .5) / sloupcu - .5) * .86 * m, ((j + .5) / rad - .5) * .5 * m, .165 * m)); s.kvadr(q, (.15 * m, .17 * m, .04 * m), TMA, B[3], 0, b)
    s.bod('cm-' + lp(k), p + n * .25 * m)


def paprsek(s, p, n, m, B):
    """Energetická zbraň: lafeta v boku a svítící ústí (materiál uzly = stav zbraní na boku)."""
    p, n = Vector(p), Vector(n).normalized(); f = Vector((1, 0, 0)); b = Matrix((f, n.cross(f), n)).transposed()
    s.kvadr(p, (1.1 * m, .62 * m, .5 * m), TRUP, B[2], .06 * m, b); s.valec(p + n * .2 * m, p + n * .5 * m, .22 * m, TRUP, B[1], 12, .19 * m); s.valec(p + n * .4 * m, p + n * .62 * m, .15 * m, TMA, B[3], 12)
    s.valec(p + n * .6 * m, p + n * .66 * m, .1 * m, UZLY, BILA, 10)


def tryska_v(s, x, y, z, r, B, n=22, lamel=12):
    """Motor: límec, zvon s lamelami, vnitřní prstenec a žhavé jádro. Zapíše úchyt trysky."""
    s.valec((x + .5 * r, y, z), (x, y, z), r * 1.16, TRUP, B[1], n, r * 1.1); s.valec((x + .02, y, z), (x - .16 * r, y, z), r * 1.2, TRUP, B[2], n)
    s.prstenec(x - .1 * r, y, z, r, r * .9, 1.15 * r, TRUP, B[2], n); s.prstenec(x - .1 * r, y, z, r * .56, r * .5, .55 * r, TRUP, B[3], n)
    for i in range(lamel if s.blizko else 0):
        a = i * 2 * math.pi / lamel; m = Vector((0, math.cos(a), math.sin(a))); t = Vector((1, 0, 0)).cross(m)
        s.kvadr(Vector((x - .68 * r, y, z)) + m * r * .985, (1.0 * r, .15 * r, .09 * r), TRUP, B[1], 0, Matrix((Vector((1, 0, 0)), t, m)).transposed())
    s.valec((x - .2 * r, y, z), (x - .28 * r, y, z), r * .82, POHON, BILA, n); s.bod('trysky', (x - 1.25 * r, y, z))


def strojovna(s, a, b, n, sirka, B, hustota=1.0):
    """Zapuštěný pás odkryté strojovny od a do b (n = normála ven): trubky, skříně, příčky. Dává měřítko."""
    a, b, n = Vector(a), Vector(b), Vector(n).normalized(); d = (b - a); L = d.length; d.normalize(); t = n.cross(d); m = Matrix((d, t, n)).transposed()
    s.kvadr((a + b) / 2 - n * .1, (L, sirka, .12), TMA, B[3], 0, m)
    if not s.blizko: return
    for j in range(max(2, int(sirka / .28))):
        o = t * ((j + .5) / max(2, int(sirka / .28)) - .5) * sirka * .86; r = s.r.uniform(.03, .075); s.valec(a + o, b + o, r, TMA, s.r.choice((B[2], 0x5A4C3C, B[1])), 6)
    for i in range(int(L * 1.5 * hustota)):
        p = a.lerp(b, s.r.random()) + t * (s.r.random() - .5) * sirka * .7; v = [s.r.uniform(.15, .5), s.r.uniform(.12, min(.5, sirka * .6)), s.r.uniform(.12, .32)]
        if s.r.random() < .3: s.valec(p, p + n * v[2], v[1] * .5, TRUP, s.r.choice(B[:3]), 8)
        else: s.kvadr(p + n * v[2] * .3, v, TRUP, s.r.choice(B[:3]), 0, m)
    for i in range(max(1, int(L / 1.6))): s.kvadr(a.lerp(b, (i + .5) / max(1, int(L / 1.6))) + n * .05, (.12, sirka, .3), TRUP, B[1], 0, m)


def patro(s, x0, x1, w, z, h, B, svah=.12, okna=True, ochoz=True, y=0.0, krok=.2):
    """Jedno patro nástavby: zkosené stěny, ochoz s převisem, řady oken na bocích i vpředu. Vrátí výšku stropu."""
    d = x1 - x0; s.hranol((x0, x1, w, z), (x0 + d * svah * .5, x1 - d * svah, w * (1 - svah), z + h), TRUP, B[0], .04, y)
    if ochoz: s.hranol((x0 - .06 * d, x1 - d * svah * .4, w * 1.05, z + h * .84), (x0 - .06 * d, x1 - d * svah * .6, w * 1.02, z + h + .03), TRUP, B[1], .02, y)
    if okna:
        for r in ((.32, .6) if h > .9 else (.45,)):
            for k in (-1, 1): s.okna((x0 + d * .12, y + k * w * (.5 - svah * r * .5), z + h * r), (x1 - d * .2, y + k * w * (.5 - svah * r * .5), z + h * r), krok, .7, (0, k, .1), .075)
            s.okna((x1 - d * svah * r, y - w * .36, z + h * r), (x1 - d * svah * r, y + w * .36, z + h * r), krok, .85, (1, 0, .1), .075)
    if s.blizko:
        for i in range(int(d * 1.2)):
            k = s.r.choice((-1, 1)); s.kvadr((s.r.uniform(x0 + .1 * d, x1 - .25 * d), y + k * w * .5, z + h * s.r.uniform(.1, .7)), (s.r.uniform(.15, .5), .14, s.r.uniform(.1, .3)), TRUP, s.r.choice(B[:3]))
    return z + h


def talir(s, p, r, smer, B):
    """Parabolická anténa na noze; smer = kam se dívá."""
    p, v = Vector(p), Vector(smer).normalized(); s.valec(p, p + Vector((0, 0, r * .9)), r * .1, TMA, B[2], 6); c = p + Vector((0, 0, r * 1.1))
    s.valec(c, c + v * r * .28, r * .25, TRUP, B[0], 16, r); s.valec(c + v * r * .25, c + v * r * .7, r * .05, TMA, B[2], 5)


def zebra(s, st, profil, xs, B, tl=.18, presah=1.03):
    """Žebra (pasy) kolem trupu v řezech xs; trup dělí na sekce."""
    for x in xs:
        a = sorted(st); p, q = a[0], a[-1]
        for i, j in zip(a, a[1:]):
            if i[0] <= x <= j[0]: p, q = i, j; break
        u = (x - p[0]) / max(1e-6, q[0] - p[0]); w, h, d = (p[i] + (q[i] - p[i]) * u for i in (1, 2, 3))
        s.trup([(x - tl / 2, w * presah, h * presah, d * presah), (x + tl / 2, w * presah, h * presah, d * presah)], profil, B[0], 9, 0)


def posun(s, od, m):
    """Posune nebo otočí všechny díly přidané od indexu `od` (Matrix). Úchyty musí volající zapsat až po posunu sám."""
    for bm, *_ in s.dily[od:]: bm.transform(m)
