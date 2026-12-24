"""Království Avalon: studená ocel, čisté linie, kýl, vrata šachet s červeným světlem, teplá okna, stupňovitá věž.

Každá třída má vlastní stavbu trupu, ne jen velikost: Vichr je nůž, Sokol trimaran, Bastion bitevní
loď s arkýři, Praporec vidlice s osovým dělem, Vladař hvězdicová pevnost, Kurýr stíhačka s motory
většími než trup. První část souboru jsou levné díly (bez zkosení, šikminu mají přímo v tvaru),
aby se detail vešel do limitu velikosti. Osy viz lode.py.

Bílé a modré světlo (světlomety, ústí osového děla) je v materiálu POHON: SVETLA hra kreslí vždy rudě.
"""
import math
import bmesh
from mathutils import Matrix, Vector
from stavebnice import *
from dily import OCEL, CERVENA, BILA, cm_blok, paprsek, patro, pdlc, plachta, posun, strojovna, talir, tryska_v, zebra

B = OCEL
ZLATO = 0xB59A5C
SKLO = 0x10161C
X_ = Vector((1, 0, 0))


# ---------- průřezy ----------

BOK = [(.86, 1), (1, .8), (1, -.06), (.9, -.34), (.42, -.88), (.12, -1), (-.12, -1), (-.42, -.88), (-.9, -.34), (-1, -.06), (-1, .8), (-.86, 1)]   # vysoký bok s kýlem
NUZ = [(.25, 1), (1, .12), (1, -.05), (.3, -1), (-.3, -1), (-1, -.05), (-1, .12), (-.25, 1)]                                                       # nůž
VRET = [(.42, 1), (.86, .62), (1, .18), (1, -.2), (.74, -.74), (.3, -1), (-.3, -1), (-.74, -.74), (-1, -.2), (-1, .18), (-.86, .62), (-.42, 1)]     # vřeteno
SKRIN = [(.7, 1), (1, .62), (1, -.55), (.62, -1), (-.62, -1), (-1, -.55), (-1, .62), (-.7, 1)]                                                       # osmihran


# ---------- levné díly ----------

def plat(s, c, b, dx, dy, h, barva, uk=None, mat=TRUP):
    """Pancéřový plát se zkosenými hranami; b = báze (podél, kolem, ven). Uzavřený: rub trupu kreslí hra jako žhavý vnitřek."""
    if not s.blizko: return
    uk = min(h * 1.1, dx * .22, dy * .22) if uk is None else min(uk, dx * .3, dy * .3); bm = bmesh.new()
    V = [bm.verts.new(c + b @ Vector((i * (dx / 2 - u), j * (dy / 2 - u), z))) for u, z in ((0, -.03), (uk, h)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([V[i] for i in f])
    s.dej(bm, mat, barva, 0, max(dx, dy) > 2.2)


def baze(n, podel=X_):
    n = Vector(n).normalized(); ex = (podel - n * n.dot(podel)).normalized(); return Matrix((ex, n.cross(ex), n)).transposed()


def pancir(s, plochy, kolik, vyska=.1, kde=lambda c, n: True, kryti=(.6, 1.0), barvy=(0, 0, 1)):
    vyb = [p for p in plochy if p[2] > .25 and kde(p[0], p[1])]
    if not vyb or not s.blizko: return
    for c, n, a, dx in s.r.sample(vyb, min(kolik, len(vyb))):
        plat(s, c, baze(n), dx * s.r.uniform(*kryti), a / max(dx, .1) * s.r.uniform(*kryti), vyska * s.r.uniform(.8, 1.5), B[s.r.choice(barvy)])


def trup2(s, st, P, barva, krok, y=0.0, z=0.0, spara=.03, hloubka=.038):
    """Trup posunutý mimo osu lodi; vrátí posunuté plochy."""
    t = s.trup(st, P, barva, krok, spara, hloubka); o = Vector((0, y, z))
    if o.length: s.dily[-1][0].transform(Matrix.Translation(o))
    return [(c + o, n, a, dx) for c, n, a, dx in t]


def rez(st, x):
    a = sorted(st); p, q = a[0], a[-1]
    for i, j in zip(a, a[1:]):
        if i[0] <= x <= j[0]: p, q = i, j; break
    u = 0 if q[0] == p[0] else max(0, min(1, (x - p[0]) / (q[0] - p[0]))); return [p[i] + (q[i] - p[i]) * u for i in (1, 2, 3)]


def naboku(st, P, x, uhel, k=1, y=0.0, z=0.0):
    """Bod a normála na plášti; k = bok, (y, z) = posun trupu."""
    p, b = na_plasti(st, P, x, uhel if k > 0 else math.pi - uhel); return p + Vector((0, y, z)), b.col[2].copy()


def vsun(poly, d):
    """Půdorys (proti směru hodin) odsazený o d dovnitř."""
    n = len(poly); ven = []
    for i in range(n):
        a, b, c = (Vector((*poly[(i + j) % n], 0)) for j in (-1, 0, 1)); u, v = (b - a).normalized(), (c - b).normalized()
        nu, nv = Vector((-u.y, u.x, 0)), Vector((-v.y, v.x, 0)); q = nu + nv; q *= 1 / max(.35, 1 + nu.dot(nv)); ven.append((b.x + q.x * d, b.y + q.y * d))
    return ven


def zrc(pul):
    """Celý půdorys z levoboční půlky (od přídě k zádi)."""
    return list(pul) + [(x, -y) for x, y in reversed(pul)]


def obrys(x0, x1, w, rp=.3, rz=.2):
    """Obdélník se seříznutými rohy: rp vpředu, rz vzadu."""
    h = w / 2; return zrc([(x1, h - rp), (x1 - rp, h), (x0 + rz, h), (x0, h - rz)])


def terasa(s, poly, z0, z1, d, barva, zkos=0.0, mat=TRUP, y=0.0):
    """Pancéřový stupeň: půdorys v z0, nahoře odsazený o d dovnitř. Bez zkosení, to by rozmazalo stínování šikmin."""
    A = [(px, py + y, z0) for px, py in poly]; C = [(px, py + y, z1) for px, py in vsun(poly, d)]; hrana(s, A, C, mat, barva, zkos); return vsun(poly, d)


def steny(poly, z0, z1, d, y=0.0):
    """Stěny terasy: (dole a, dole b, nahoře a, nahoře b, normála ven)."""
    q = vsun(poly, d); n = len(poly)
    for i in range(n):
        a, b = Vector((poly[i][0], poly[i][1] + y, z0)), Vector((poly[(i + 1) % n][0], poly[(i + 1) % n][1] + y, z0)); c, e = Vector((q[i][0], q[i][1] + y, z1)), Vector((q[(i + 1) % n][0], q[(i + 1) % n][1] + y, z1))
        m = (b - a).cross(c - a).normalized(); m = m if z1 > z0 else -m; yield a, b, c, e, m


def obklad(s, poly, z0, z1, d, krok, rad, barvy, h=.1, plno=.85, kde=lambda p: True, y=0.0):
    """Pancéřové pláty na šikmých stěnách terasy."""
    if not s.blizko: return
    for a, b, c, e, m in steny(poly, z0, z1, d, y):
        L = (b - a).length
        if L < krok * .5: continue
        n = max(1, round(L / krok)); u = (b - a).normalized(); bz = Matrix((u, m.cross(u), m)).transposed()
        for j in range(rad):
            for i in range(n):
                f, g = (i + .5) / n, (j + .5) / rad; p = a.lerp(b, f).lerp(c.lerp(e, f), g)
                if s.r.random() < plno and kde(p): plat(s, p, bz, L / n * s.r.uniform(.8, .95), (a.lerp(b, f) - c.lerp(e, f)).length / rad * s.r.uniform(.8, .93), h * s.r.uniform(.7, 1.4), B[s.r.choice(barvy)])


def uvnitr(poly, x, y):
    r = False; n = len(poly)
    for i in range(n):
        (x0, y0), (x1, y1) = poly[i], poly[(i + 1) % n]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: r = not r
    return r


def dlazba(s, poly, z, dx, dy, barvy, h=.07, plno=.8, mimo=(), kruhy=(), smer=1):
    """Pláty na vodorovné ploše půdorysu mimo zadané půdorysy a kruhy (x, y, r)."""
    if not s.blizko: return
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]; nx, ny = max(1, round((max(xs) - min(xs)) / dx)), max(1, round((max(ys) - min(ys)) / dy)); dx, dy = (max(xs) - min(xs)) / nx, (max(ys) - min(ys)) / ny
    bz = Matrix((X_, Vector((0, smer, 0)), Vector((0, 0, smer)))).transposed()
    for i in range(nx):
        for j in range(ny):
            x, y = min(xs) + (i + .5) * dx, min(ys) + (j + .5) * dy; R = [(x + a * dx * .47, y + c * dy * .47) for a in (-1, 0, 1) for c in (-1, 0, 1)]
            if s.r.random() > plno or not all(uvnitr(poly, *q) for q in R) or any(uvnitr(m, *q) for m in mimo for q in R) or any(math.hypot(x - a, y - c) < r + .35 * dx for a, c, r in kruhy): continue
            plat(s, Vector((x, y, z)), bz, dx * s.r.uniform(.84, .96), dy * s.r.uniform(.84, .96), h * s.r.uniform(.6, 1.5), B[s.r.choice(barvy)])


def predprsen(s, poly, z, kde, h=.42, tl=.26, dl=1.5):
    """Předprseň se střílnami po obvodu paluby."""
    n = len(poly)
    for i in range(n):
        a, b = Vector((*poly[i], z)), Vector((*poly[(i + 1) % n], z)); L = (b - a).length
        if L < 1.2: continue
        d = (b - a) / L; m = max(1, round(L / dl)); w = Vector((-d.y, d.x, 0)); R = Matrix((d, w, Vector((0, 0, 1)))).transposed()
        for j in range(m):
            p = a.lerp(b, (j + .5) / m)
            if kde(p.x, p.y): plat(s, p + w * tl * .7, R, L / m * .78, tl * 1.6, h, B[0], .1)


def okna2(s, a, b, m, krok=.2, plno=.7, v=.075):
    """Okna jako plošky těsně nad povrchem."""
    a, b, m = Vector(a), Vector(b), Vector(m).normalized(); L = (b - a).length
    if L < krok: return
    d = (b - a) / L; w = m.cross(d); n = int(L / krok)
    if not s.blizko: s.ploska((a + b) / 2 + m * .05, b - a, w * v * .8, OKNA); return
    i = 0
    while i < n:
        k = s.r.choice((1, 1, 2, 3))
        if s.r.random() < plno: s.ploska(a.lerp(b, min(1, (i + k / 2) / n)) + m * .035, d * krok * (k - .4), w * v, OKNA)
        i += k


def okna_boku(s, st, P, x0, x1, uhel, y=0.0, z=0.0, krok=.24, plno=.55, v=.08):
    """Řada oken po plášti trupu na obou bocích (y se zrcadlí)."""
    n = max(1, round(abs(x1 - x0) / 2.0))
    for k in (-1, 1):
        for i in range(n):
            (a, m), (b, q) = (naboku(st, P, x0 + (x1 - x0) * j / n, uhel, k, k * y, z) for j in (i, i + 1)); okna2(s, a + m * .05, b + q * .05, m + q, krok, plno, v)


def dvere(s, k, x, y, z, w, h, sklon=0.0, ram=B[0], lem=None, zebro=True):
    """Šachta: hluboký rám, žebrovaná vrata s ramenem do V, červené světlo a světlo stavu. Zapíše úchyt."""
    b = Matrix.Rotation(-k * sklon, 3, 'X'); o = Vector((x, k * y, z)); q = lambda a, c, d: o + b @ Vector((a, k * c, d)); K = lambda p, r, mat, c, zk=0, bb=b: s.kvadr(p, r, mat, c, zk, bb)
    if s.blizko: K(q(0, -.1, 0), (w, .3, h), TMA, B[3])
    else: K(q(0, -.1, 0), (w * 1.1, .3, h * 1.14), TRUP, ram); K(q(0, -.06, 0), (w * .88, .34, h * 1.03), TMA, B[3])      # na dálku stačí rám jako jeden díl
    for i in (-1, 1) if s.blizko else (): K(q(i * w * .49, .04, 0), (w * .13, .34, h * 1.12), TRUP, ram); K(q(0, .04, i * h * .53), (w * .9, .34, h * .1), TRUP, ram)
    S = [(-.38, -.45), (.38, -.45), (.38, .3), (-.38, .3)]; hrana(s, [q(i * w, .02, j * h) for i, j in S], [q(i * w * .84, .17, j * h * .88) for i, j in S], TRUP, B[2], 0)
    K(q(0, .14, h * .405), (w * .5, .07, h * .055), SACHTA, BILA)
    if s.blizko:
        for i in (-1, 1):
            if zebro: K(q(i * w * .25, .19, -h * .07), (w * .07, .06, h * .58), TRUP, B[1])
            K(q(i * w * .095, .22, -h * .06), (w * .07, .08, h * .42), TRUP, B[0], 0, b @ Matrix.Rotation(i * k * .42, 3, 'Y'))
        K(q(-w * .37, .15, h * .405), (w * .12, .09, h * .065), SVETLA, CERVENA)
        if lem: K(q(0, .22, h * .53), (w * 1.1, .03, h * .035), TRUP, lem)
    s.bod('sachty-' + lp(k), q(0, .3, 0))


def delo(s, x, y, z, m, hlavni=2, smer=1, zdvih=.05, dl=3.0):
    """Dělová věž: barbeta, plochá fasetovaná kopule, štít, dálkoměr a dlouhé hlavně."""
    s.valec((x, y, z - .2 * m), (x, y, z + .2 * m), 1.2 * m, TRUP, B[2], 16, 1.12 * m)
    P = zrc([(1.45, .55), (.8, 1.0), (-.95, 1.0), (-1.4, .62)])
    if smer < 0: P = [(-a, -c) for a, c in P]
    P = [(x + a * m, y + c * m) for a, c in P]
    terasa(s, P, z + .18 * m, z + .5 * m, -.07 * m, B[1]); terasa(s, vsun(P, -.07 * m), z + .5 * m, z + .98 * m, .4 * m, B[0])
    X = lambda a: x + smer * a * m; Z = lambda h: z + h * m
    s.kvadr((X(-.45), y, Z(1.02)), (.85 * m, .75 * m, .12 * m), TRUP, B[1]); s.kvadr((X(.92), y, Z(.56)), (.62 * m, 1.2 * m, .5 * m), TRUP, B[2])
    if s.blizko:
        s.valec((X(-.75), y - 1.16 * m, Z(.74)), (X(-.75), y + 1.16 * m, Z(.74)), .12 * m, TRUP, B[2], 8); s.kvadr((X(-.95), y + .4 * m, Z(1.12)), (.22 * m, .22 * m, .16 * m), TRUP, B[2])
        for i in (-1, 1): s.kvadr((X(.15), y + i * .62 * m, Z(.86)), (.5 * m, .05 * m, .1 * m), OKNA, BILA)
    for i in range(hlavni):
        yy = y + (i - (hlavni - 1) / 2) * (.95 / max(1, hlavni - 1)) * m if hlavni > 1 else y; e = zdvih; v = lambda a, r=0: (X(a), yy, Z(.6 + e * (a - 1)))
        if s.blizko: s.valec(v(1.0), v(1.0 + dl * .32), .17 * m, TRUP, B[1], 10, .14 * m)
        s.valec(v(1.0 + dl * .3 * s.blizko), v(1.0 + dl), .105 * m, TMA, 0x465058, 8, .08 * m)
        if s.blizko: s.valec(v(1.0 + dl * .94), v(1.0 + dl * 1.03), .13 * m, TMA, 0x20262B, 8)


def vez_patra(s, z, patra, y=0.0, krok=.19, detail=1.0):
    """Stupňovitá věž se seříznutými rohy. Patro = (x0, x1, šířka, výška, druh); druh 'o' = okna, 'p' = převislá plošina."""
    for x0, x1, w, h, druh in patra:
        r = min(.55, w * .22); o = obrys(x0, x1, w, r, max(r * .6, min(.16, w * .24)))
        if druh == 'p' and not s.blizko: terasa(s, o, z, z + h, .05, B[0], 0, TRUP, y)
        elif druh == 'p': terasa(s, vsun(o, .18), z, z + h * .5, -.18, B[2], 0, TRUP, y); terasa(s, o, z + h * .5, z + h, .07, B[0], 0, TRUP, y)
        else:
            d = h * .2; vrch = terasa(s, o, z, z + h, d, B[0], 0, TRUP, y); terasa(s, vsun(vrch, .02), z + h - .13, z + h + .03, -.13, B[1], 0, TRUP, y) if s.blizko else None
            for a, b, c, e, m in steny(o, z, z + h, d, y):
                for f in ((.34, .62) if h > .85 and s.blizko else (.5,)):
                    p, q = a.lerp(c, f), b.lerp(e, f); L = (q - p).length
                    if L > (.3 if s.blizko else .9): okna2(s, p.lerp(q, .09 if L > 1 else .16), p.lerp(q, .91 if L > 1 else .84), m, krok, .72 if abs(m.x) < .9 else .85)
                if s.blizko and abs(m.y) > .9:
                    for _ in range(int((b - a).length * .7 * detail)):
                        p = a.lerp(b, s.r.uniform(.08, .92)).lerp(c.lerp(e, .5), s.r.uniform(.1, .3)); s.kvadr(p, (s.r.uniform(.2, .6), .22, s.r.uniform(.14, .3)), TRUP, B[s.r.choice((0, 1, 2))])
        z += h
    return z


def stozar2(s, x, z, h, m=1.0, ramena=4, y=0.0, sklon=.3):
    """Věžový stožár: jehlan, ráhna s klobouky, radarový břevno a červené světlo na špici."""
    s.valec((x, y, z - .1), (x - sklon, y, z + h), .15 * m, TRUP, B[1], 6, .04 * m)
    for i in range(ramena):
        t = .22 + .62 * i / max(1, ramena - 1); p = Vector((x - sklon * t, y, z + h * t)); r = h * (.3 - .2 * t)
        s.kvadr(p, (.1 * m, 2 * r, .07 * m), TRUP, B[2])
        if s.blizko:
            for k in (-1, 1): s.kvadr(p + Vector((0, k * r, .1 * m)), (.07 * m, .07 * m, .3 * m), TMA, B[2])
            if i % 2 == 0: s.kvadr(p + Vector((.12 * m, 0, .12 * m)), (.2 * m, r * .9, .16 * m), TRUP, B[0])
    s.kvadr((x - sklon, y, z + h + .04), (.13 * m, .13 * m, .13 * m), SVETLA, CERVENA)


def uzlik(s, p, n, m, smer, barva=B[1]):
    """Impelerový uzel: šikmé pouzdro a svítící čelo obrácené k tělu lodi. Zapíše úchyt."""
    p, n = Vector(p), Vector(n).normalized(); b = baze(n); v = lambda a, c, d: p + b @ Vector((a * m * smer, c * m, d * m))
    if s.blizko: hrana(s, [v(a, c, -.12) for a, c in ((-.55, -.2), (.32, -.27), (.32, .27), (-.55, .2))], [v(a, c, d) for a, c, d in ((-.3, -.12, .3), (.26, -.2, .42), (.26, .2, .42), (-.3, .12, .3))], TRUP, barva, 0)
    s.kvadr(v(.33, 0, .17), (.07 * m, .36 * m, .3 * m), UZLY, BILA, 0, b)
    if s.blizko: s.ploska(v(-.02, 0, .385), b.col[0] * .34 * m, b.col[1] * .12 * m, UZLY)
    s.bod('uzly', p + n * .15 * m)


def prsten(s, st, P, x, n, m, smer, y=0.0, z=0.0, faze=.5):
    """Prstenec uzlů kolem průřezu trupu."""
    w, h, d = rez(st, x)
    for i in range(n):
        a = (i + faze) * 2 * math.pi / n; yy, zz = okraj(P, w, h, d, a); uzlik(s, (x, y + yy, z + zz), (0, yy / w, zz / h), m, smer)


def paprsek2(s, p, n, m):
    """Energetická zbraň velké lodi: úspornější obdoba dily.paprsek."""
    p, n = Vector(p), Vector(n).normalized(); s.kvadr(p, (1.05 * m, .6 * m, .5 * m), TRUP, B[2], 0, baze(n)); s.valec(p + n * .2 * m, p + n * .56 * m, .22 * m, TRUP, B[1], 8, .15 * m); s.valec(p + n * .52 * m, p + n * .62 * m, .11 * m, UZLY, BILA, 8)


def motor(s, x, y, z, r, B, n=22, lamel=12):
    """Kruhový motor; na dálku jen zvon a žhavé jádro. Zapíše úchyt."""
    if s.blizko: tryska_v(s, x, y, z, r, B, n, lamel); return
    s.prstenec(x + .5 * r, y, z, r * 1.12, r * .95, 1.7 * r, TRUP, B[2], 10); s.valec((x - .2 * r, y, z), (x - .4 * r, y, z), r * .8, POHON, BILA, 14); s.bod('trysky', (x - 1.25 * r, y, z))


def zmek(s, x, y, z, w, h, delka=1.0):
    """Hranatá štěrbinová tryska. Zapíše úchyt."""
    for i in (-1, 1): s.kvadr((x - delka / 2, y + i * w / 2, z), (delka, .12, h + .12), TRUP, B[2]); s.kvadr((x - delka / 2 + .1, y, z + i * h / 2), (delka, w, .12), TRUP, B[1])
    s.kvadr((x - .15, y, z), (.1, w * .92, h * .9), POHON, BILA)
    if s.blizko:
        for i in (-1, 0, 1): s.kvadr((x - delka * .55, y + i * w * .25, z), (delka * .6, .05, h * .94), TMA, B[2])
    s.bod('trysky', (x - delka, y, z))


def znak(s, p, n, m, barva=0xC3CCD2):
    """Znak Avalonu na trupu: trojúhelník a v něm šíp."""
    b = baze(n); p = Vector(p) + b.col[2] * .07; T_ = [Vector((math.cos(a) * m, math.sin(a) * m * .82, 0)) for a in (0, 2.094, 4.189)]
    U = [(T_[i], T_[(i + 1) % 3], .11) for i in range(3)] + [(Vector((.42 * m, 0, 0)), Vector((-.3 * m, i * .33 * m, 0)), .13) for i in (-1, 1)]
    for a, c, w in U:
        d = (c - a).normalized(); plat(s, p + b @ ((a + c) / 2), b @ Matrix((d, Vector((-d.y, d.x, 0)), Vector((0, 0, 1)))).transposed(), (c - a).length, w * m, .05, barva, .008)


def trubka(s, x, y, z, r, r2, delka, tl, barva, n=16):
    """Uzavřená trubka od x směrem k zádi: vstupy motorů, ústí děla."""
    if not s.blizko: n = 10
    bm = bmesh.new(); K = [[bm.verts.new((xx, y + math.cos(i * 2 * math.pi / n) * q, z + math.sin(i * 2 * math.pi / n) * q)) for i in range(n)] for xx, q in ((x, r), (x - delka, r2), (x - delka, r2 - tl), (x, r - tl))]
    for k in range(4):
        for i in range(n): bm.faces.new((K[k][i], K[(k + 1) % 4][i], K[(k + 1) % 4][(i + 1) % n], K[k][(i + 1) % n]))
    s.dej(bm, TRUP, barva, 0, False)


def svetlomet(s, p, r): s.kvadr(p, r, POHON, BILA)


def skrinky(s, x0, x1, y, w, z, kolik, vel=.4):
    """Palubní drobnosti (poklopy, větráky, skříně) v pásu paluby."""
    for _ in range(kolik if s.blizko else 0):
        r = [s.r.uniform(.35, 1.5) * vel, s.r.uniform(.3, .9) * vel, s.r.uniform(.25, .8) * vel]; p = Vector((s.r.uniform(x0, x1), y + (s.r.random() - .5) * w, z))
        if s.r.random() < .2: s.valec(p, p + Vector((0, 0, r[2])), r[1] * .5, TRUP, B[s.r.choice((0, 1, 2))], 8, r[1] * .35)
        else: plat(s, p, Matrix(), *r, B[s.r.choice((0, 1, 2))], r[2] * .3)


# ---------- Vichr, torpédoborec: nůž ----------

def vichr(s):
    s.meritko = max(s.meritko, 1.02)
    st = [(-10.4, 3.5, .8, .95), (-9, 3.85, 1.0, 1.15), (-2, 2.95, 1.12, 1.42), (5, 1.62, .86, 1.28), (12.9, .09, .12, .3)]
    t = s.trup(st, NUZ, B[1], .95, .028, .036); W = lambda x: rez(st, x)[0]
    pancir(s, t, 70, .1, lambda c, n: c.x < 9 and abs(n.z) > .3 and not (n.z > 0 and abs(c.y) < 1.7 and c.x < 3)); s.drobnosti(t, 60, B[:3], .2, lambda c, n: abs(n.z) > .3 and c.x < 8)
    # ostří: světlá lišta po celé hraně od špičky k zádi, na břiše kýlová čepel
    for k in (-1, 1):
        for a, b in zip(st, st[1:]): s.hranol((a[0], b[0], .1, -.09), (a[0], b[0], .1, .13), TRUP, B[0], 0); s.dily.pop(); hrana(s, [(a[0], k * (a[1] - .2), -.1), (b[0], k * (b[1] - .2 if b[1] > .3 else .02), -.1), (b[0], k * (b[1] - .2 if b[1] > .3 else .02), .16), (a[0], k * (a[1] - .2), .16)], [(a[0], k * (a[1] + .16), -.02), (b[0], k * (b[1] + .1), -.02), (b[0], k * (b[1] + .1), .08), (a[0], k * (a[1] + .16), .08)], TRUP, B[0], 0)
    plachta(s, [(7.4, -.95), (-7.6, -1.0), (-5.4, -2.35), (2.2, -2.6)], 0, .5, B[1], .1, .03); plachta(s, [(4.6, -1.0), (-4.0, -1.0), (-3.2, -1.75), (2.6, -1.85)], 0, .72, B[2], .5, .02)
    # hřbet a nízká nástavba s tmavým panoramatickým můstkem
    plachta(s, [(11.7, .1), (5.4, .86), (2.0, 1.2), (.6, 1.2), (.6, .1)], 0, 1.2, B[0], .66, .03); o = zrc([(2.9, .3), (.4, 1.25), (-6.4, 1.62), (-8.6, 1.2)]); v = terasa(s, o, .75, 1.62, .32, B[1]); obklad(s, o, .75, 1.62, .32, 1.35, 1, (0, 0, 1), .08, .8, lambda p: p.x < 1.5)
    M = zrc([(.35, .42), (-.75, 1.0), (-3.7, 1.12), (-4.6, .8)]); terasa(s, M, 1.55, 1.85, .05, B[0]); sk = vsun(M, .07); terasa(s, sk, 1.85, 2.4, .34, SKLO, 0, TMA); vr = vsun(sk, .3); terasa(s, vr, 2.38, 2.62, .2, B[0])
    for a, b, c, e, m in steny(sk, 1.85, 2.4, .34):
        for f in ([0, .5, 1] if (b - a).length > 1.2 else [0, 1]): p, q = a.lerp(b, f), c.lerp(e, f); s.valec(p, q + (q - p) * .04, .045, TRUP, B[0], 5)
        if m.x > .2 or abs(m.y) > .7: p, q = a.lerp(c, .3), b.lerp(e, .3); okna2(s, p.lerp(q, .1), p.lerp(q, .9), m, .16, .5, .06)
    z = vez_patra(s, 2.6, [(-3.6, -1.5, 1.05, .55, 'o'), (-3.4, -1.7, 1.25, .16, 'p'), (-3.2, -2.1, .62, .5, 'o')], detail=.4); stozar2(s, -2.8, z, 2.1, .8, 3, 0, .55); talir(s, (-4.1, 0, 2.55), .34, (-.5, 0, .8), B)
    delo(s, 4.0, 0, 1.0, .58, 2)
    terasa(s, obrys(-7.9, -5.4, 1.5, .3, .2), 1.58, 2.1, .2, B[0]); okna_ = [(-7.4, -5.9)]                                       # hangár člunu na hřbetě
    s.kvadr((-7.86, 0, 1.78), (.12, .9, .3), TMA, B[3]); skrinky(s, -7.4, -5.8, 0, 1.0, 2.1, 5, .32); skrinky(s, -.6, 1.6, 0, 1.3, 1.62, 6, .3)
    for k in (-1, 1):
        okna2(s, (-6.0, k * 1.52, 1.2), (.1, k * 1.2, 1.2), (0, k, .4), .2, .6)
        # tři stupňovité kasematy na ostří: nejsou v jedné rovině, ale jako zuby pily; náběh a výběh drží klín
        q = [(4.9, W(4.9) - .75), (4.9, W(4.9) - .12), (.85, W(-1.3) - .12)]
        for i in range(3): x = -.4 - i * 2.35; y = W(x - .9) + .2; q += [(x + .92, y), (x - 1.12, y)] + ([(x - 1.2, y - .06)] if i < 2 else [])
        q += [(-6.7, W(-6.7) + .06), (-9.3, W(-9) - .05), (-9.3, W(-9) - 1.1), (-6, W(-6) - 1.75), (.4, W(.4) - 1.5)]; Q = [(a, k * c) for a, c in (q[::-1] if k > 0 else q)]
        terasa(s, Q, 0, .7, .18, B[0]); terasa(s, Q, .02, -.76, .24, B[1])
        dlazba(s, vsun(Q, .26), .7, 1.75, .92, (0, 0, 0, 1), .05, .8); dlazba(s, vsun(Q, .34), -.76, 1.9, .8, (1, 1, 2), .06, .75, smer=-1); obklad(s, Q, 0, .7, .18, 1.3, 1, (0, 1), .06, .9, lambda p: (p.x > .9 or p.x < -6.7) and abs(p.y) > W(p.x) - .4); obklad(s, Q, 0, -.76, .24, 1.3, 1, (1, 2), .06, .9, lambda p: (p.x > .9 or p.x < -6.7) and abs(p.y) > W(p.x) - .4)
        for i in range(3):
            x = -.4 - i * 2.35; y = W(x - .9) + .2; dvere(s, k, x - .1, y - .02, -.02, 1.4, 1.08)
        paprsek(s, *naboku(st, NUZ, 2.6, -.62, k), .72, B); paprsek(s, *naboku(st, NUZ, -5.6, -.5, k), .72, B)
        for x in (.9, -1.0): cm_blok(s, (x, k * (1.2 if x > 0 else 1.5), 1.0 if x > 0 else 1.02), (0, k * .5, 1), .7, B, k, 4, 2)
        pdlc(s, *naboku(st, NUZ, 7.0, .5, k), .7, B, k); pdlc(s, *naboku(st, NUZ, -7.9, .22, k), .8, B, k); pdlc(s, (-4.9, k * .95, 1.62), (0, k * .2, 1), .75, B, k)
        # rozeklaná záď a dvě vykloněné ocasní plochy
        Q = [(-9.6, 1.75), (-9.0, 3.8), (-10.4, 4.02), (-12.6, 3.75), (-12.7, 3.3), (-11.0, 2.35), (-10.4, 1.75)]; Q = Q if k < 0 else [(a, c) for a, c in Q]
        Q = [(a, k * c) for a, c in Q]; Q = Q if k > 0 else Q[::-1]; terasa(s, Q, 0, .34, .14, B[0]); terasa(s, Q, 0, -.36, .16, B[1])
        plachta(s, [(-7.6, .45), (-10.7, .45), (-12.7, 2.9), (-11.4, 2.9)], k * 3.0, .3, B[1], .1, .02, naklon=k * .95); plachta(s, [(-9.3, .8), (-10.6, .8), (-11.7, 2.2), (-11.2, 2.2)], k * 3.24, .4, B[0], .2, .02, naklon=k * .56)
        s.kvadr((-12.55, k * 4.0, 2.86), (.22, .1, .1), SVETLA, CERVENA); svetlomet(s, (11.6, k * .2, .02), (.5, .06, .07)); s.kvadr((-12.65, k * 3.5, .0), (.1, .3, .12), SVETLA, CERVENA)
        strojovna(s, (4.4, k * 1.28, -.62), (-6.8, k * 2.35, -.82), (0, k * .75, -.7), .4, B, .7)
        znak(s, *naboku(st, NUZ, 6.4, .42, k), .5)
    okna_boku(s, st, NUZ, 9.5, 5.4, .3, krok=.24, plno=.4); okna_boku(s, st, NUZ, 9.0, 3.4, -.35, krok=.26, plno=.35)
    # jediná široká štěrbina motorů
    s.kvadr((-10.35, 0, -.05), (.5, 4.9, 1.45), TRUP, B[2], .05); s.kvadr((-10.62, 0, -.05), (.12, 4.5, 1.1), TMA, B[3])
    for y in (-1.65, -.55, .55, 1.65): zmek(s, -10.6, y, -.05, .95, .78, 1.0)
    prsten(s, st, NUZ, 5.6, 10, .62, -1); prsten(s, st, NUZ, -8.9, 12, .72, 1)


# ---------- Sokol, lehký křižník: trimaran ----------

def sokol(s):
    s.meritko = max(s.meritko, 1.02)
    st = [(-12.0, 1.05, .95, .95), (-10.9, 1.5, 1.35, 1.35), (-8.9, 1.62, 1.5, 1.5), (-8.5, 1.22, 1.12, 1.12), (-7.3, 1.22, 1.12, 1.12), (-6.9, 1.78, 1.55, 1.62), (1.4, 1.75, 1.55, 1.65), (6.4, 1.38, 1.22, 1.32), (6.7, 1.1, 1.0, 1.08), (7.7, 1.02, .92, 1.0), (8.0, 1.16, 1.02, 1.1), (13.6, .34, .32, .38)]
    t = s.trup(st, VRET, B[1], 1.05, .026, .034); pancir(s, t, 60, .09, lambda c, n: not (n.z > .8 and -6 < c.x < 2)); s.drobnosti(t, 60, B[:3], .2, lambda c, n: abs(n.z) > .3 and c.x < 9)
    zebra(s, st, VRET, (-5.4, 4.6), B, .2, 1.05)
    if s.blizko:      # malá verze drobné díly vynechá a hrot by visel ve vzduchu
        s.valec((13.4, 0, -.02), (14.2, 0, -.02), .3, TRUP, B[2], 10, .2)
        s.valec((14.1, 0, -.02), (15.6, 0, -.02), .07, TMA, 0x5A646B, 6, .03)
        s.valec((14.55, 0, -.02), (14.65, 0, -.02), .24, TRUP, ZLATO, 12)          # přední čidlo na bodci
    PY, PZ = 5.6, -1.05; sp = [(-8.8, .45, .5, .55), (-7.5, .86, .92, 1.0), (3.9, .86, .92, 1.0), (6.6, .55, .58, .68), (10.4, .07, .08, .1)]
    for k in (-1, 1):
        q = trup2(s, sp, SKRIN, B[1], 1.1, k * PY, PZ, .026, .032); pancir(s, q, 34, .08, lambda c, n: abs(n.z) > .4 and c.x < 7); s.drobnosti(q, 40, B[:3], .18, lambda c, n: abs(n.z) > .4 and c.x < 6)
        for x in (-2.3, 2.15, -6.75):                                                                         # tři oblouky: vysoké, ploché, se světlou hranou
            n = 7 if s.blizko else 4; bod = lambda u, r, dx: (x + dx, k * (1.0 + (4.6 + r) * math.sin(u)), -.45 + (1.95 + r) * math.cos(u)); bm = bmesh.new(); R = []
            for i in range(n + 1):
                u = i * math.pi / 2 / n; sir = .62 - .2 * math.sin(2 * u); R.append([bm.verts.new(bod(u, r, dx * sir)) for r, dx in ((.24, -.55), (.24, .55), (.05, 1), (-.22, .7), (-.22, -.7), (.05, -1))])
            for a, b in zip(R, R[1:]):
                for j in range(6): bm.faces.new((a[j], b[j], b[(j + 1) % 6], a[(j + 1) % 6]))
            bm.faces.new(R[0]); bm.faces.new(R[-1][::-1]); s.dej(bm, TRUP, B[0], 0, False)
            s.valec((x, k * 1.4, -.75), (x, k * 5.0, -1.25), .09, TMA, B[2], 6)
            s.kvadr((x, k * PY, PZ + 1.0), (1.7, 1.0, .3), TRUP, B[2], .04); s.kvadr((x, k * 1.15, 1.45), (1.6, .7, .4), TRUP, B[2], .04)
            if s.blizko:
                p, p2 = (Vector(bod(u, .26, 0)) for u in (.55, .95)); okna2(s, p, p2, (0, k * .7, .7), .2, .8, .09)
        for i in range(5): dvere(s, k, 3.0 - i * 1.98, PY + .84, PZ, 1.4, 1.3, 0, B[0], ZLATO)
        s.kvadr((-.95, k * (PY + .84), PZ + .84), (9.9, .3, .12), TRUP, B[0]); s.kvadr((-.95, k * (PY + .84), PZ - .84), (9.9, .3, .12), TRUP, B[0])
        for i in range(3): paprsek(s, (1.9 - i * 3.0, k * (PY + .55), PZ - 1.05), (0, k * .75, -.7), .72, B)
        for x in (.0, -1.0, -4.6): cm_blok(s, (x, k * PY, PZ + .95), (0, k * .12, 1), .85, B, k)
        pdlc(s, (5.2, k * PY, PZ + .74), (0, k * .2, 1), .8, B, k); pdlc(s, (-8.0, k * PY, PZ + .74), (0, k * .2, 1), .8, B, k); pdlc(s, *naboku(st, VRET, 4.0, .85, k), .8, B, k); pdlc(s, *naboku(st, VRET, -9.9, .8, k), .8, B, k)
        motor(s, -8.7, k * PY, PZ, .6, B, 14, 8)
        koule(s, (4.1, k * PY, PZ + .95), .42, B[0], n=12); s.valec((4.1, k * PY, PZ + .75), (4.1, k * PY, PZ + 1.0), .48, TRUP, ZLATO, 12)
        plachta(s, [(-6.4, -1.9), (-8.6, -1.9), (-9.6, -3.5), (-8.9, -3.5)], k * PY, .24, B[1], .08, .02); s.kvadr((-9.25, k * PY, -3.5), (.2, .1, .1), SVETLA, CERVENA)
        svetlomet(s, (9.3, k * (PY + .13), PZ), (.5, .08, .08)); okna_boku(s, st, VRET, -6.4, 4.2, .12, krok=.22, plno=.55); okna_boku(s, st, VRET, 8.6, 11.0, .2, krok=.24, plno=.5)
        znak(s, *naboku(st, VRET, 5.5, .42, k), .42, ZLATO)
    # nízká nástavba, na ní velká kopule dálkových čidel
    o = zrc([(3.4, .3), (1.8, .95), (-6.2, 1.1), (-6.9, .7)]); terasa(s, o, 1.3, 2.0, .2, B[1]); obklad(s, o, 1.3, 2.0, .2, 1.2, 1, (0, 1), .06, .7, lambda p: p.x > 1); dlazba(s, vsun(o, .22), 2.0, .8, .6, (0, 0, 1), .06, .9, [obrys(-5.8, .9, 1.8)]); okna2(s, (1.4, .92, 1.7), (-6.0, 1.0, 1.7), (0, 1, .25), .2, .6); okna2(s, (1.4, -.92, 1.7), (-6.0, -1.0, 1.7), (0, -1, .25), .2, .6)
    z = vez_patra(s, 2.0, [(-5.6, .7, 1.6, .75, 'o'), (-5.3, -.1, 2.3, .22, 'p'), (-5.0, -.7, 1.3, .7, 'o'), (-4.4, -1.4, 1.7, .2, 'p')])
    s.valec((-2.9, 0, z - .1), (-2.9, 0, z + .35), 1.0, TRUP, B[2], 16, .85); koule(s, (-2.9, 0, z + 1.2), 1.25, B[0], n=20); s.valec((-2.9, 0, z + 1.1), (-2.9, 0, z + 1.3), 1.31, TRUP, ZLATO, 22)
    s.valec((-2.98, 0, z + 1.2), (-2.82, 0, z + 1.2), 1.275, TRUP, B[2], 22); s.valec((-2.9, 0, z + 2.35), (-2.9, 0, z + 2.6), .2, TRUP, B[2], 8, .1)
    stozar2(s, -5.0, z - .2, 2.7, .75, 3, 0, .7)
    s.valec((-10.0, 0, 1.3), (-10.0, 0, 1.75), .7, TRUP, B[2], 14, .6); koule(s, (-10.0, 0, 2.05), .62, B[0], n=14); s.valec((-10.0, 0, 2.0), (-10.0, 0, 2.1), .66, TRUP, ZLATO, 16)
    koule(s, (-4.0, 0, -1.75), .8, B[0], n=14, z=.8); s.valec((-4, 0, -1.5), (-4, 0, -1.8), .9, TRUP, B[2], 16)                                          # břišní kopule
    delo(s, 4.4, 0, 1.36, .56, 2); plachta(s, [(9.6, -.7), (5.8, -1.1), (6.8, -2.5), (7.6, -2.5)], 0, .34, B[1], .1, .02); s.kvadr((.5, 0, -1.72), (5.6, .7, .22), TRUP, B[2], .04); strojovna(s, (3.0, 0, -1.8), (-2.2, 0, -1.8), (0, 0, -1), .5, B, .8)
    motor(s, -11.9, 0, 0, .98, B, 20, 12)
    prsten(s, st, VRET, 7.2, 14, .6, -1); prsten(s, st, VRET, -7.9, 14, .66, 1)


# ---------- Bastion, těžký křižník: klasická bitevní loď ----------

def bastion(s):
    s.meritko = max(s.meritko, 1.05)
    st = [(-16.1, 2.4, 1.75, 1.3), (-15.0, 3.0, 2.15, 2.2), (-13.3, 3.05, 2.2, 2.6), (-12.9, 2.3, 1.95, 2.3), (-11.5, 2.3, 1.95, 2.5), (-11.0, 3.2, 2.2, 3.1), (8.7, 3.2, 2.2, 3.4), (9.2, 2.5, 1.95, 3.0), (10.5, 2.42, 1.92, 2.95), (11.0, 2.75, 2.05, 3.0), (13.4, 2.3, 1.95, 2.6), (15.0, 1.75, 1.7, 1.95), (15.9, 1.2, 1.4, 1.15)]
    t = s.trup(st, BOK, B[1], 1.12, .03, .04); dv = lambda c: -7 < c.x < 9 and -1.2 < c.z < 2
    pancir(s, t, 110, .11, lambda c, n: abs(c.x) < 14.8 and not (abs(n.z) < .3 and dv(c)) and not (n.z > .9 and abs(c.x) < 14)); s.drobnosti(t, 110, B[:3], .24, lambda c, n: abs(n.z) > .2 and c.z < 1.9 or (abs(c.x) > 9 and c.z < 1.6))
    zebra(s, st, BOK, (-8.0, 13.6, -14.4), B, .24)
    for k in (-1, 1):
        for i in range(8): dvere(s, k, 7.65 - i * 1.96, 3.18, .55, 1.55, 2.15)
        s.kvadr((.8, k * 3.34, 1.92), (16.4, .56, .2), TRUP, B[0], .05); s.kvadr((.8, k * 3.26, -.78), (16.4, .42, .16), TRUP, B[0], .04); strojovna(s, (8.4, k * 3.06, -1.12), (-7.4, k * 3.06, -1.12), (0, k, -.35), .46, B, .8)
        for i in range(4): paprsek(s, (6.2 - i * 3.9, k * 2.25, -2.0), (0, k, -.62), .85, B)
        # arkýř u zádi: krakorec, na něm druhotná věž; vpředu menší střelecký výstupek
        Q = [(-6.95, 1.9), (-6.95, 3.3), (-7.7, 4.35), (-10.2, 4.5), (-11.1, 3.0), (-11.1, 1.9)]; Q = [(a, k * c) for a, c in Q]; Q = Q if k > 0 else Q[::-1]; terasa(s, Q, .5, 1.85, .16, B[0]); terasa(s, Q, .52, -1.5, .75, B[1]); obklad(s, Q, .5, 1.85, .16, 1.3, 1, (0, 1), .09, .9)
        okna2(s, (-7.95, k * 4.35, .8), (-9.9, k * 4.47, .8), (0, k, .1), .2, .8); delo(s, -9.0, k * 3.65, 1.9, .56, 2, 1)
        Q = [(13.3, 1.5), (13.0, 2.4), (12.4, 3.35), (11.2, 3.5), (10.75, 2.7), (10.75, 1.5)]; Q = [(a, k * c) for a, c in Q]; Q = Q if k > 0 else Q[::-1]; terasa(s, Q, .7, 1.75, .14, B[0]); terasa(s, Q, .72, -.7, .6, B[1])
        for i in range(5): cm_blok(s, (8.2 - i * 1.3 - (6.4 if i > 2 else 0), k * 2.82, 2.2), (0, k * .3, 1), .9, B, k)
        for x, y, z in ((14.4, 1.65, 1.8), (11.8, 3.0, 1.75), (3.6, 2.75, 2.2), (-2.2, 2.75, 2.2), (-6.4, 2.85, 2.2), (-14.2, 2.45, 2.15)): pdlc(s, (x, k * y, z), (0, k * .2, 1), .9, B, k)
        svetlomet(s, (15.62, k * 1.18, 1.05), (.5, .24, .13)); s.kvadr((15.2, k * 1.55, 1.75), (.14, .14, .14), SVETLA, CERVENA); s.kvadr((-15.6, k * 2.72, .9), (.2, .12, .12), SVETLA, CERVENA); s.kvadr(naboku(st, BOK, 14.4, -.95, k)[0], (.14, .14, .14), SVETLA, CERVENA)
        znak(s, *naboku(st, BOK, 13.0, -.42, k), .6)
    okna_boku(s, st, BOK, 14.4, 11.2, .12, krok=.24, plno=.5); okna_boku(s, st, BOK, -13.6, -14.9, .3, krok=.24, plno=.7); okna_boku(s, st, BOK, -13.6, -14.9, .1, krok=.24, plno=.5); okna_boku(s, st, BOK, 8, -10.6, -.72, krok=.3, plno=.3)
    # paluba ve stupních
    D1 = zrc([(13.6, 1.0), (12.6, 1.75), (9.8, 1.95), (8.6, 2.35), (-10.6, 2.35), (-11.6, 1.95), (-14.4, 1.85), (-15.0, 1.3)]); terasa(s, D1, 1.75, 2.52, .22, B[0]); D2 = zrc([(8.4, .8), (7.4, 1.65), (-8.8, 1.9), (-10.6, 1.4)]); terasa(s, D2, 2.45, 3.15, .24, B[1]); obklad(s, D2, 2.45, 3.15, .24, 1.5, 1, (0, 1, 1), .08, .75)
    dlazba(s, vsun(D1, .25), 2.52, 1.25, .8, (0, 0, 1), .07, .75, [D2], [(10.6, 0, 1.35), (-13.0, 0, 1.2)]); dlazba(s, vsun(D2, .3), 3.15, 1.0, .8, (0, 1), .06, .8, [obrys(-9, 3.6, 3.8)], [(5.6, 0, 1.3)])
    delo(s, 10.6, 0, 2.55, 1.0, 3); delo(s, 5.7, 0, 3.2, 1.0, 3, 1, .1); delo(s, -13.0, 0, 2.55, .82, 2, -1)
    skrinky(s, 7.4, 8.4, 0, 2.4, 3.15, 5); skrinky(s, -11.6, -10.9, 0, 3.0, 2.52, 5)
    # hlavní věž: široká pata, nad ní střídavě patra a převislé plošiny, nahoře úzký dřík
    z = vez_patra(s, 3.12, [(-8.7, 3.2, 3.7, 1.0, 'o'), (-8.2, 1.9, 3.1, .9, 'o'), (-7.3, 1.2, 3.7, .22, 'p'), (-7.2, -.2, 2.35, 1.15, 'o'), (-6.0, .5, 3.5, .3, 'p'), (-6.1, -1.0, 1.75, 1.0, 'o'), (-5.6, -1.1, 2.1, .18, 'p'), (-5.4, -1.8, 1.25, 1.25, 'o'), (-5.1, -1.4, 2.4, .26, 'p'), (-4.9, -2.3, .95, .9, 'o'), (-4.8, -2.2, 1.35, .16, 'p'), (-4.4, -2.8, .6, .6, 'o')], krok=.18)
    stozar2(s, -3.5, z, 2.5, 1.1, 5, 0, .4)
    for k in (-1, 1):
        # opěráky a věžičky po stranách věže
        [(terasa(s, [(a + X, c + k * 1.95) for a, c in obrys(-.55, .55, .8, .25, .2)], 3.1, 4.7, .12, B[1]), terasa(s, [(a + X, c + k * 1.95) for a, c in obrys(-.6, .6, .9, .25, .2)], 4.7, 4.86, .06, B[0]), okna2(s, (X - .3, k * 2.31, 4.2), (X + .3, k * 2.31, 4.2), (0, k, 0), .2, 1)) for X in (-.2, -4.4)]; s.valec((-6.2, k * 1.75, 4.1), (-6.2, k * 1.75, 4.6), .42, TRUP, B[2], 10, .36); koule(s, (-6.2, k * 1.75, 4.75), .38, B[0], n=10)
        delo(s, 2.5, k * 1.2, 4.12, .3, 2) if s.blizko else None; talir(s, (-5.6, k * 1.25, 6.95), .42, (-.5, k * .6, .5), B); s.kvadr((-2.0, k * 1.45, 6.95), (1.1, .4, .42), TRUP, B[2]); s.kvadr((.2, k * 1.55, 5.45), (1.0, .4, .4), TRUP, B[2]); s.kvadr((-2.6, k * .9, 9.75), (.6, .3, .32), TRUP, B[2])
        s.valec((-.6, k * 1.5, 6.7), (-.6, k * 1.5, 7.9), .035, TMA, B[2], 5); s.valec((-6.6, k * 1.0, 6.6), (-6.9, k * 1.2, 8.6), .035, TMA, B[2], 5)
    # zadní věž
    y = vez_patra(s, 3.1, [(-10.4, -8.9, 2.2, .9, 'o'), (-10.6, -8.8, 2.6, .2, 'p'), (-10.35, -8.95, 1.6, .85, 'o'), (-10.2, -9.1, 1.1, .8, 'o'), (-10.35, -9.0, 1.6, .18, 'p'), (-9.9, -9.3, .6, .5, 'o')], krok=.17); stozar2(s, -9.6, y, 1.9, .8, 3)
    # příď: raketomety v chřtánu, bradový kýl; břicho: páteř s hangárem
    s.kvadr((15.86, 0, .05), (.36, 1.75, 1.7), TRUP, B[2], .06); s.kvadr((16.0, 0, .05), (.14, 1.35, 1.35), TMA, B[3])
    for a in (-.34, .34):
        for b in (-.32, .4): s.valec((15.9, a, b), (16.16, a, b), .24, TRUP, B[1], 10, .2); s.valec((16.1, a, b), (16.18, a, b), .14, TMA, B[3], 10)
    plachta(s, [(10.6, -2.6), (14.2, -1.9), (13.5, -5.1), (12.8, -5.1)], 0, .8, B[1], .26, .04); plachta(s, [(11.3, -2.6), (13.7, -2.2), (13.2, -4.1), (12.6, -4.1)], 0, 1.0, B[2], .5, .03); svetlomet(s, (13.1, 0, -5.1), (.34, .16, .12))
    s.hranol((-10.4, 8.2, 1.3, -2.9), (-9.6, 7.0, .8, -3.75), TRUP, B[2], .05); s.hranol((-9.0, 1.4, .5, -3.7), (-7.8, -.6, .24, -4.5), TRUP, B[1], .04); s.kvadr((4.2, 0, -3.72), (3.0, .95, .2), TMA, B[3])
    for i in range(6 if s.blizko else 0): s.kvadr((2.9 + i * .52, 0, -3.78), (.1, 1.05, .2), TRUP, B[0])
    for k in (-1, 1): okna2(s, (6.6, k * .62, -3.3), (-9.0, k * .62, -3.3), (0, k, -.4), .26, .5)
    # záď: pancéřový límec se třemi motory, mezi nimi žebra
    s.kvadr((-16.0, 0, .1), (.5, 4.4, 2.5), TRUP, B[2], .08)
    for y, zz, r in ((-1.35, .55, .92), (1.35, .55, .92), (0, -.62, .66)): motor(s, -16.0, y, zz, r, B, 18, 12)
    prsten(s, st, BOK, 9.9, 16, .78, -1); prsten(s, st, BOK, -12.2, 16, .78, 1)


# ---------- Praporec, bitevní křižník: vidlice s osovým dělem ----------

def praporec(s):
    s.meritko = max(s.meritko, 1.15)
    Y = 3.75; st = [(-12, 1.6, 1.6, 1.7), (-3, 1.75, 1.75, 1.95), (9.3, 1.62, 1.55, 1.8), (9.7, 1.2, 1.25, 1.45), (10.8, 1.16, 1.2, 1.4), (11.2, 1.48, 1.38, 1.6), (15.6, 1.05, 1.0, 1.25), (20.6, .14, .3, .34)]
    for k in (-1, 1):
        t = trup2(s, st, BOK, B[1], 1.7, k * Y); ven = lambda c, n: k * n.y > .7 and -11 < c.x < 9.3
        pancir(s, t, 46, .1, lambda c, n: not ven(c, n) and n.z < .9 and c.x < 18); s.drobnosti(t, 30, B[:3], .28, lambda c, n: abs(n.z) > .2 and not ven(c, n) and c.x < 17)
        for i in range(10): dvere(s, k, 8.1 - i * 1.95, Y + 1.66, .32, 1.5, 1.65)
        s.kvadr((-.65, k * (Y + 1.78), 1.36), (19.8, .46, .17), TRUP, B[0], .04); s.kvadr((-.65, k * (Y + 1.72), -.72), (19.8, .36, .14), TRUP, B[0], .03)
        for i in range(5): paprsek2(s, (6.9 - i * 3.9, k * (Y + 1.2), -1.22), (0, k, -.7), .9)
        D = [(12.4, .1), (11.0, .8), (-10.6, 1.05), (-10.6, -1.05), (11.0, -.8), (12.4, -.1)]; D = [(a, c + k * Y) for a, c in zrc([(13.4, .25), (11.2, .85), (-10.6, 1.1)])]; terasa(s, D, 1.1, 2.05, .2, B[0])
        dlazba(s, vsun(D, .2), 2.05, 1.15, .85, (0, 0, 1), .07, .7, [], [(7.6, k * Y, 1.0), (1.4, k * Y, 1.0)]); delo(s, 7.6, k * Y, 2.05, .74, 2); delo(s, 1.4, k * Y, 2.05, .74, 2)
        terasa(s, [(a, c + k * Y) for a, c in obrys(-8.6, -2.2, 1.7, .4, .3)], 2.0, 2.75, .2, B[1]); okna2(s, (-8.2, k * (Y + .78), 2.4), (-2.8, k * (Y + .78), 2.4), (0, k, .3), .22, .7); okna2(s, (-8.2, k * (Y - .78), 2.4), (-2.8, k * (Y - .78), 2.4), (0, -k, .3), .22, .7); skrinky(s, -8, -2.8, k * Y, .9, 2.75, 7); s.valec((-3.0, k * Y, 2.7), (-3.0, k * Y, 3.0), .4, TRUP, B[2], 10); koule(s, (-3.0, k * Y, 3.15), .4, B[0], n=10)
        for i in range(7): cm_blok(s, (5.4 - i * 1.15 - (2.2 if i > 1 else 0) , k * (Y + 1.28), 1.72), (0, k * .5, 1), .82, B, k)
        for x in (17.2, 13.6, 9.0): p, n = naboku(st, BOK, x, 1.0, k, k * Y); pdlc(s, p, n, .85, B, k)
        for x, y, z in ((4.0, Y - 1.35, 1.72), (-6.6, Y + 1.3, 1.7), (-9.6, Y + 1.3, 1.7), (-15.4, 4.3, 2.0)): pdlc(s, (x, k * y, z), (0, k * (.2 if y > Y else -.2), 1), .9, B, k)
        prsten(s, st, BOK, 10.25, 8, .8, -1, k * Y, 0, .5); okna_boku(s, st, BOK, 12.0, 17.0, .1, k * Y * k, 0, .26, .5); okna_boku(s, st, BOK, -9, 8.4, .62, -Y, 0, .28, .4)
        # vnitřní strana hrotu: odkrytá strojovna a kolej k dělu
        strojovna(s, (8.6, k * (Y - 1.66), .3), (-1.0, k * (Y - 1.72), .3), (0, -k, 0), .62, B, .5); s.kvadr((3.8, k * (Y - 1.74), .78), (9.6, .16, .14), TRUP, B[0]); s.kvadr((3.8, k * (Y - 1.74), -.2), (9.6, .16, .14), TRUP, B[0])
        plachta(s, [(15.8, -.95), (11.6, -1.3), (12.6, -3.4), (13.5, -3.4)], k * Y, .5, B[1], .16, .03); svetlomet(s, (19.6, k * (Y + .3), .05), (.7, .1, .1)); svetlomet(s, (19.6, k * (Y - .3), .05), (.7, .1, .1)); znak(s, *naboku(st, BOK, 14.2, -.02, k, k * Y), .6)
        s.kvadr((20.55, k * Y, -.02), (.26, .36, .74), TRUP, B[2], .04)
        # praporové ploutve na zádi
        plachta(s, [(-12.6, 1.6), (-17.0, 1.6), (-19.2, 5.4), (-17.4, 5.4)], k * 4.5, .42, B[1], .14, .03, naklon=k * .9); plachta(s, [(-14.6, 1.8), (-16.8, 1.8), (-18.0, 4.0), (-17.2, 4.0)], k * 4.55, .55, B[0], .24, .03, naklon=k * .55); plachta(s, [(-13.0, -1.7), (-16.4, -1.7), (-17.6, -3.8), (-16.6, -3.8)], k * 3.4, .4, B[1], .12, .03); s.kvadr((-18.3, k * 5.4, 5.35), (.3, .12, .12), SVETLA, CERVENA)
        for x0, y0, r in ((-17.6, 3.55, 1.12), (-17.6, 1.2, .82)): motor(s, x0, k * y0, 0, r, B, 14, 8)
    # zadní blok: tady vidlice srůstá
    zs = [(-17.8, 4.4, 1.5, 1.5), (-16.8, 5.2, 1.95, 1.95), (-14.6, 5.3, 2.0, 2.05), (-14.2, 4.85, 1.75, 1.8), (-12.8, 4.85, 1.75, 1.8), (-12.4, 5.35, 2.0, 2.1), (-10.9, 5.2, 1.9, 2.0)]
    t = s.trup(zs, SKRIN, B[1], 1.4, .03, .04); pancir(s, t, 46, .11, lambda c, n: abs(n.z) > .3 and not (n.z > .9 and abs(c.y) < 2)); s.drobnosti(t, 40, B[:3], .28, lambda c, n: abs(n.z) > .4); prsten(s, zs, SKRIN, -13.5, 16, .85, 1); s.kvadr((-17.7, 0, 0), (.4, 7.6, 2.4), TRUP, B[2], .06)
    # hlaveň lodi: komora, cívky a ústí v mezeře
    terasa(s, zrc([(-1.6, 1.2), (-3.0, 2.2), (-11, 2.2)]), 0, 1.0, .3, B[0]); terasa(s, zrc([(-1.6, 1.2), (-3.0, 2.2), (-11, 2.2)]), 0.02, -1.05, .4, B[1]); obklad(s, zrc([(-1.6, 1.2), (-3.0, 2.2), (-11, 2.2)]), 0, 1.0, .3, 1.5, 1, (0, 1), .08, .8); dlazba(s, zrc([(-3.2, 1.8), (-10.6, 1.8)]), -1.05, 1.5, 1.2, (0, 1, 2), .1, .85, smer=-1); s.hranol((-10.6, -3.4, 1.0, -1.0), (-10.0, -4.6, .5, -1.6), TRUP, B[2], .04); dlazba(s, zrc([(-3.4, 1.8), (-8.4, 1.8)]), 1.0, 1.25, .9, (0, 1), .09, .85); skrinky(s, -8, -3.6, 0, 3.0, 1.0, 9, .5)
    s.valec((-2.2, 0, 0), (1.0, 0, 0), 1.15, TRUP, B[1], 14, .85, .05); s.valec((.6, 0, 0), (12.2, 0, 0), .56, TRUP, B[2], 12, .48)
    for i in range(7): x = 1.7 + i * 1.42; r = 1.08 - i * .04; s.valec((x - .22, 0, 0), (x + .22, 0, 0), r, TRUP, B[i % 2], 12)
    for a in (.785, 2.356, 3.927, 5.498) if s.blizko else (): s.valec((.6, math.cos(a) * .82, math.sin(a) * .82), (11.6, math.cos(a) * .7, math.sin(a) * .7), .07, TMA, 0x5A646B, 5)
    trubka(s, 13.4, 0, 0, 1.0, .72, 1.8, .14, B[0], 14); s.valec((12.3, 0, 0), (12.5, 0, 0), .62, POHON, BILA, 14)
    for x in (3.85, 9.5) if s.blizko else ():
        for k in (-1, 1):
            for zz in (-.5, .5): s.valec((x, k * .55, zz * .6), (x - 1.0, k * 2.3, zz), .13, TRUP, B[1], 6)
            s.kvadr((x - 1.0, k * 2.12, 0), (.9, .3, 1.5), TRUP, B[2], .04)
    # věž až nad zádí, za ní dva vlajkové stožáry
    o = zrc([(-8.6, .8), (-9.6, 2.0), (-16.4, 2.2), (-17.0, 1.6)]); terasa(s, o, 1.75, 2.6, .26, B[0]); obklad(s, o, 1.75, 2.6, .26, 1.4, 1, (0, 1), .08, .8)
    z = vez_patra(s, 2.58, [(-16.2, -9.2, 3.5, .9, 'o'), (-15.6, -10.1, 2.8, .85, 'o'), (-14.6, -9.8, 3.7, .24, 'p'), (-14.8, -10.9, 2.2, .85, 'o'), (-14.2, -11.4, 1.7, .75, 'o'), (-14.2, -10.9, 2.7, .24, 'p'), (-13.8, -11.8, 1.2, .8, 'o'), (-13.7, -11.7, 1.7, .18, 'p')], krok=.22); s.hranol((-13.4, -12.0, .8, z), (-13.2, -12.4, .5, z + .6), TRUP, B[2], .03); stozar2(s, -12.7, z + .5, 2.3, 1.1, 4)
    for k in (-1, 1): stozar2(s, -15.6, 4.2, 3.4, .8, 3, k * 1.0, .9); talir(s, (-13.9, k * 1.4, 5.4), .5, (-.5, k * .7, .4), B); s.kvadr((-12.2, k * 1.75, 5.55), (1.0, .4, .45), TRUP, B[2])
    prihrada(s, (6.6, -2.1, -.9), (6.6, 2.1, -.9), .6, B[1], 1.0, .07)


# ---------- Vladař, dreadnought: hvězdicová pevnost ----------

def vladar(s):
    s.meritko = max(s.meritko, 1.7)
    # půdorys: tupá příď, čtyři bastiony na nárožích, mezi nimi ustoupené hradby s vraty ve dvou palubách
    P0 = zrc([(20.6, 2.2), (18.4, 4.4), (12.6, 6.2), (11.2, 9.2), (7.8, 9.8), (6.4, 8.1), (-7.4, 8.5), (-9.2, 10.9), (-14.8, 11.2), (-17.4, 8.6), (-18.8, 6.6)])
    zed = lambda p: not (-7.6 < p.x < 6.6 and abs(p.y) > 7)
    terasa(s, P0, 0, 2.3, .12, B[1]); terasa(s, P0, .02, -2.3, .12, B[1]); obklad(s, P0, 0, 2.3, .12, 2.5, 2, (0, 1, 1), .14, .88, zed); obklad(s, P0, 0, -2.3, .12, 2.5, 2, (1, 1, 2), .14, .88, zed)
    H = vsun(P0, -.16); terasa(s, H, 2.2, 2.55, .1, B[0]); terasa(s, H, -2.2, -2.5, .1, B[0])
    S1 = vsun(P0, .1); D1 = terasa(s, S1, 2.5, 3.7, 1.45, B[0]); obklad(s, S1, 2.5, 3.7, 1.45, 2.0, 1, (0, 0, 1), .13, .9, zed)
    S2 = vsun(P0, .15); terasa(s, S2, -2.45, -4.7, 2.6, B[1]); obklad(s, S2, -2.45, -4.7, 2.6, 2.6, 2, (1, 1, 2, 0), .14, .86, lambda p: not (-7.6 < p.x < 6.6 and p.z > -3.4))
    Z = zrc([(15.6, 1.2), (12.6, 3.0), (-11.6, 4.2), (-15.4, 3.0)]); terasa(s, Z, -4.6, -5.6, 1.0, B[2]); obklad(s, Z, -4.6, -5.6, 1.0, 2.6, 1, (1, 2), .13, .85); terasa(s, zrc([(13.4, .5), (9, 1.3), (-9, 1.5), (-13, .7)]), -5.5, -6.7, .5, B[1]); dlazba(s, vsun(Z, 1.0), -5.6, 2.2, 1.1, (0, 1, 2), .12, .8, [zrc([(13.4, .5), (9, 1.3), (-9, 1.5), (-13, .7)])], smer=-1); dlazba(s, vsun(S2, 2.6), -4.7, 2.0, 1.15, (0, 1, 2), .12, .8, [Z], smer=-1)
    plachta(s, [(16.6, -4.0), (11.0, -5.4), (12.6, -8.0), (14.0, -8.0)], 0, 1.3, B[1], .4, .05); svetlomet(s, (13.4, 0, -8.0), (.5, .3, .16))
    T1 = zrc([(14.0, 1.5), (12.4, 3.4), (6.6, 4.9), (-9.4, 5.4), (-12.6, 6.4), (-15.4, 5.6), (-16.6, 3.6)]); D2 = terasa(s, T1, 3.6, 4.7, .85, B[1]); obklad(s, T1, 3.6, 4.7, .85, 2.0, 1, (0, 0, 1), .12, .88)
    T2 = zrc([(5.8, 1.4), (4.4, 3.2), (-9.8, 3.6), (-12.0, 2.4)]); D3 = terasa(s, T2, 4.6, 5.6, .65, B[0]); obklad(s, T2, 4.6, 5.6, .65, 1.8, 1, (0, 1), .1, .8)
    veze = [(16.2, 0, 3.7, 1.15, 3, 1), (9.9, 0, 4.7, 1.15, 3, 1), (9.2, 7.0, 3.7, .95, 2, 1), (9.2, -7.0, 3.7, .95, 2, 1), (-12.4, 8.3, 3.7, 1.0, 2, -1), (-12.4, -8.3, 3.7, 1.0, 2, -1), (-14.3, 0, 4.7, .95, 3, -1)]
    for x, y, z, m, n, k in veze: delo(s, x, y, z, m, n, k, .07, 3.0)
    predprsen(s, D1, 3.7, lambda x, y: abs(y) > 5.6 or x > 13); kr = [(x, y, 1.6 * m) for x, y, z, m, *_ in veze]; dlazba(s, D1, 3.7, 1.7, 1.0, (0, 0, 1), .1, .85, [T1], kr); dlazba(s, D2, 4.7, 1.7, 1.0, (0, 0, 1), .09, .85, [T2], kr)
    # citadela: malá proti trupu
    z = vez_patra(s, 5.55, [(-9.0, 3.0, 4.6, .9, 'o'), (-8.2, 1.7, 3.8, .85, 'o'), (-7.0, 2.0, 5.0, .26, 'p'), (-7.4, .3, 2.9, .85, 'o'), (-6.5, -.6, 2.2, .75, 'o'), (-6.5, -.1, 3.4, .24, 'p'), (-6.0, -1.4, 1.5, .75, 'o'), (-5.8, -1.7, 1.9, .16, 'p')], krok=.3, detail=.5); stozar2(s, -3.4, z, 2.0, 1.4, 4)
    y = vez_patra(s, 5.5, [(-11.2, -9.3, 2.4, .8, 'o'), (-11.3, -9.2, 2.9, .2, 'p'), (-10.9, -9.6, 1.5, .8, 'o')], krok=.28, detail=.3); stozar2(s, -10.2, y, 1.7, 1.1, 3)
    for k in (-1, 1):
        # vrata ve dvou palubách po sedmi
        for zz in (1.16, -1.16):
            for i in range(7): x = 5.25 - i * 1.93; dvere(s, k, x, 8.14 + (6.4 - x) * .029, zz, 1.5, 1.75, zebro=False)
        s.kvadr((-.55, k * 8.44, 0), (13.6, .62, .22), TRUP, B[0], .05); okna2(s, (6.0, k * 8.78, 0), (-7.1, k * 8.78, 0), (0, k, 0), .34, .7, .1)
        for x in (6.55, -7.55): s.hranol((x - .45, x + .45, .9, -2.4), (x - .35, x + .35, .7, 2.5), TRUP, B[0], .06, k * (8.2 if x > 0 else 8.6))
        for i in range(7): paprsek2(s, (5.3 - i * 1.95, k * 7.75, -2.98), (0, k, -.75), 1.1)
        for i in range(11): cm_blok(s, (5.9 - i * 1.26, k * 7.45, 3.06), (0, k * .85, 1), 1.0, B, k, 3, 2)
        for x, y, z in ((18.6, 3.1, 3.7), (13.4, 4.6, 3.7), (11.0, 8.0, 3.7), (7.2, 8.4, 3.7), (3.4, 6.3, 3.7), (-1.0, 6.3, 3.7), (-5.4, 6.3, 3.7), (-9.6, 9.3, 3.7), (-15.6, 7.6, 3.7), (6.8, 2.2, 4.7), (-13.2, 4.4, 4.7)): pdlc(s, (x, k * y, z), (0, k * .15, 1), 1.15, B, k)
        # čtyři strážní věže na bastionech
        for x, y in ((11.6, 6.4), (-16.0, 6.0)): s.valec((x, k * y, 3.4), (x, k * y, 4.7), .62, TRUP, B[1], 8, .5); s.valec((x, k * y, 4.7), (x, k * y, 5.0), .85, TRUP, B[0], 8, .75); okna2(s, (x - .4, k * (y + .58), 4.3), (x + .4, k * (y + .58), 4.3), (0, k, .1), .22, 1, .1)
        for a, b in (((18.0, 4.45), (13.0, 5.95)), ((-15.0, 11.05), (-17.1, 8.95))):
            for f in (.14, .38, .62, .86):
                x, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f; n = Vector((-(b[1] - a[1]), b[0] - a[0], 0)).normalized(); n = n if n.y > 0 else -n; sm = -1 if x > 0 else 1
                for u in (1, -1): uzlik(s, (x - n.x * .55, k * (y - n.y * .55), u * 2.95), (n.x, k * n.y, u * 1.15), 1.12, sm)
        okna2(s, (12.0, k * 3.32, 4.1), (7.0, k * 4.62, 4.1), (.2, k, .5), .3, .6, .1); okna2(s, (6.0, k * 4.7, 4.1), (-9.2, k * 5.15, 4.1), (0, k, .7), .3, .55, .1); okna2(s, (17.9, k * 4.7, .5), (13.0, k * 6.25, .5), (.3, k, 0), .32, .6, .1); okna2(s, (17.9, k * 4.7, -.4), (13.0, k * 6.25, -.4), (.3, k, 0), .32, .45, .1); okna2(s, (-9.6, k * 11.05, .4), (-14.6, k * 11.32, .4), (0, k, 0), .32, .6, .1)
        svetlomet(s, (20.2, k * 2.75, 1.5), (.6, .5, .2)); s.kvadr((19.3, k * 3.75, 2.8), (.24, .24, .24), SVETLA, CERVENA); s.kvadr((-14.9, k * 11.35, 1.6), (.3, .2, .2), SVETLA, CERVENA)
        s.kvadr((.0, k * 3.0, 6.1), (3.4, .7, .5), TRUP, B[1], .05); okna2(s, (-1.4, k * 3.36, 6.12), (1.4, k * 3.36, 6.12), (0, k, 0), .28, .8, .09); talir(s, (-8.0, k * 1.6, 6.45), .7, (-.4, k * .8, .4), B) if s.blizko else None
        skrinky(s, -8.5, 5.5, k * 4.15, .5, 4.7, 9, .6); skrinky(s, -7, 6, k * 5.6, .9, 3.7, 7, .7)
        znak(s, (15.6, k * 5.45, 1.2), (.3, k, 0), 1.0)
    # tupá příď s hlavní baterií
    s.kvadr((20.6, 0, 0), (.6, 3.9, 3.2), TRUP, B[2], .1); s.kvadr((20.86, 0, 0), (.2, 3.2, 2.5), TMA, B[3])
    for a in (-1.0, 0, 1.0):
        for b in (-.6, .6): s.valec((20.7, a, b), (21.2, a, b), .4, TRUP, B[1], 10, .34); s.valec((21.1, a, b), (21.24, a, b), .24, TMA, B[3], 10)
    # záď: hradba motorů ve dvou řadách
    s.kvadr((-18.9, 0, -.5), (1.0, 13.4, 5.2), TRUP, B[2], .12); s.kvadr((-19.2, 0, 2.1), (1.2, 13.8, .5), TRUP, B[0], .06); s.kvadr((-19.2, 0, -3.1), (1.2, 12.0, .5), TRUP, B[0], .06)
    for y, zz, r in ((-5.1, .55, 1.25), (-1.75, .55, 1.25), (1.75, .55, 1.25), (5.1, .55, 1.25), (-3.42, -1.75, .95), (0, -1.75, .95), (3.42, -1.75, .95)): motor(s, -19.3, y, zz, r, B, 14, 8)


# ---------- Kurýr: stíhačka s motory většími než trup ----------

def kuryr(s):
    st = [(-5.6, 1.0, .85, .6), (-3.8, 1.3, 1.02, .75), (-.6, 1.32, 1.0, .8), (3.6, .86, .62, .62), (7.4, .42, .3, .36), (9.0, .16, .13, .18)]
    t = s.trup(st, NUZ, B[1], .8, .022, .026); pancir(s, t, 60, .06, lambda c, n: c.x < 8 and not (n.z > .5 and -2.2 < c.x < 2.8 and abs(c.y) < .6)); s.drobnosti(t, 40, B[:3], .13, lambda c, n: abs(n.z) > .3 and c.x < 6)
    s.kvadr((9.0, 0, -.02), (.16, .34, .36), TRUP, B[2], .03)
    # dlouhá prosklená kabina s rámy
    K, R = zrc([(4.0, .3), (2.8, .56), (-1.4, .74), (-2.2, .55)]), zrc([(1.7, .16), (1.1, .3), (-1.4, .42), (-1.9, .34)]); n = len(K); z0, z1 = lambda x: .5 if x > 2 else .8, 1.62
    hrana(s, [(x, y, z0(x)) for x, y in K], [(x, y, z1) for x, y in R], TMA, SKLO, 0); terasa(s, vsun(R, -.05), z1 - .03, z1 + .07, .1, B[0]); G = vsun(K, -.09)
    for i in range(n):
        j = (i + 1) % n; a, b, c, e = Vector((*K[i], z0(K[i][0]))), Vector((*K[j], z0(K[j][0]))), Vector((*R[i], z1)), Vector((*R[j], z1)); m = (b - a).cross(c - a).normalized(); s.valec(a, b, .07, TRUP, B[0], 5)
        for f in ((0, .3, .6) if (b - a).length > 2.5 else (0,)): s.valec(a.lerp(b, f), c.lerp(e, f), .045, TRUP, B[0], 5)
        if abs(m.y) > .7 and (b - a).length > 2: okna2(s, a.lerp(c, .14).lerp(b, .05), b.lerp(e, .14).lerp(a, .05), m, .13, .5, .05)
    s.hranol((-5.4, -1.8, 1.5, .8), (-5.0, -2.2, 1.0, 1.55), TRUP, B[0], .04); s.hranol((-5.2, -2.8, .5, 1.5), (-4.9, -3.4, .34, 1.8), TRUP, B[2], .02)
    okna2(s, (-2.6, .66, 1.2), (-4.8, .66, 1.2), (0, 1, .35), .16, .7, .06); okna2(s, (-2.6, -.66, 1.2), (-4.8, -.66, 1.2), (0, -1, .35), .16, .7, .06); stozar2(s, -4.0, 1.75, 1.5, .55, 2, 0, .5)
    Y = 2.62; sm = [(-6.9, 1.12, 1.05, 1.05), (-5.4, 1.32, 1.25, 1.25), (-3.6, 1.36, 1.3, 1.3)]; sp = [(-2.4, 1.36, 1.3, 1.3), (-.2, 1.3, 1.22, 1.22), (.9, 1.06, .98, .98)]
    for k in (-1, 1):
        # motor ve dvou dílech, mezi nimi odkryté jádro
        for i, q in enumerate((sm, sp)): t = trup2(s, q, SKRIN, B[1], .8, k * Y, .05, .024, .03); pancir(s, t, 22, .07)
        s.valec((-3.8, k * Y, .05), (-2.2, k * Y, .05), 1.02, TMA, B[2], 14); s.valec((-3.15, k * Y, .05), (-2.85, k * Y, .05), 1.16, TRUP, B[0], 14)
        for i in range(8 if s.blizko else 0): a = i * math.pi / 4 + .4; s.valec((-3.8, k * Y + math.cos(a) * 1.1, .05 + math.sin(a) * 1.1), (-2.2, k * Y + math.cos(a) * 1.1, .05 + math.sin(a) * 1.1), .07, TMA, 0x5A4C3C if i % 3 == 0 else B[1], 5)
        trubka(s, 1.35, k * Y, .05, .98, 1.02, .5, .13, B[0], 16); s.valec((.85, k * Y, .05), (.95, k * Y, .05), .86, TMA, B[3], 16)
        for i in range(-2, 3): s.kvadr((1.06, k * Y, .05 + i * .32), (.2, 1.9 * math.sqrt(1 - (i * .32) ** 2), .09), TRUP, B[2], 0, Matrix.Rotation(.45, 3, 'Y'))                  # žaluzie vtoku
        s.kvadr((1.12, k * Y, .05), (.16, .12, 1.8), TRUP, B[1])
        s.hranol((-5.0, -.5, 1.6, -.35), (-4.7, -1.0, 1.6, .42), TRUP, B[2], .03, k * 1.3); s.hranol((-4.3, -3.2, 1.5, .4), (-4.2, -3.4, 1.4, .72), TRUP, B[0], .03, k * 1.3); s.hranol((-1.9, -.9, 1.2, .3), (-1.8, -1.1, 1.0, .5), TRUP, B[0], .02, k * 1.5)
        motor(s, -6.8, k * Y, .05, 1.06, B, 20, 12)
        plachta(s, [(-3.9, 1.2), (-6.2, 1.2), (-7.9, 2.9), (-7.2, 2.9)], k * (Y + .35), .2, B[0], .07, .02, naklon=k * .55); plachta(s, [(-4.4, -1.1), (-6.0, -1.1), (-7.0, -2.0), (-6.5, -2.0)], k * (Y + .3), .18, B[1], .07, .02, naklon=k * .3)
        s.kvadr((-7.5, k * (Y + .92), 2.88), (.16, .08, .08), SVETLA, CERVENA); s.kvadr((-.8, k * (Y + 1.34), .3), (.24, .07, .1), SVETLA, CERVENA); svetlomet(s, (7.3, k * .4, .05), (.8, .07, .09)); s.kvadr((8.75, k * .16, -.05), (.16, .08, .08), SVETLA, CERVENA)
        cm_blok(s, *naboku(st, NUZ, -1.6, .55, k), .6, B, k); pdlc(s, (-1.2, k * Y, 1.32), (0, k * .2, 1), .7, B, k)
        for a, b in ((-1.9, -.2),): okna2(s, (a, k * (Y + 1.36), .55), (b, k * (Y + 1.3), .55), (0, k, .1), .16, .6, .06)
        P = [(math.cos((i + .5) * math.pi / 4), math.sin((i + .5) * math.pi / 4)) for i in range(8)]; prsten(s, [(-9, 1.4, 1.3, 1.3), (0, 1.4, 1.3, 1.3)], P, -5.15, 8, .5, 1, k * Y, .05, 0)
    znak(s, *naboku(st, NUZ, 5.2, .6, 1), .3); znak(s, *naboku(st, NUZ, 5.2, .6, -1), .3); plachta(s, [(2.4, -.55), (-3.6, -.65), (-3.0, -1.35), (-.6, -1.35)], 0, .3, B[2], .1, .02)
    prsten(s, st, NUZ, 4.4, 8, .4, -1)
