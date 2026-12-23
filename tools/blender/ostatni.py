"""Piráti (slepence z cizích dílů), obchodníci, Q-loď a stanice.

Šalupa je žralok s otevřenou tlamou a motorem na příhradě, korzár dva cizí trupy svařené
bokem k sobě, rychlý obchodník tanker s koulemi v kleci. Nákladní loď a Q-loď staví tatáž
funkce `vlak`: liší se jen otevřením vrat, takže zavřená Q-loď je k nerozeznání.

Nátěr obchodníků (VZHLED v src/ui/bojkamera/lode.ts) barvy ještě násobí, proto je lak tak světlý.
Materiál SVETLA kreslí hra vždy rudě; bílá a zelená světla jsou proto OKNA nebo světlý TRUP.
"""
import math, random
import bmesh
from mathutils import Matrix, Vector
from stavebnice import *
from dily import OCEL, cm_blok, delova_vez, paprsek, patro, pdlc, strojovna, talir, tryska_v, vrata

# čtveřice (světlá, střední, tmavá, černá) jako v dily.py
SEDA = (0xA3A9AB, 0x848B8E, 0x565C60, 0x1D2022)
REZAVA = (0xB06E48, 0x90563A, 0x5E3C2D, 0x1F1714)
KREM = (0xDDD6C2, 0xBDB49E, 0x7C7566, 0x211E1A)
LAK = (0xF1EDE1, 0xDAD5C6, 0x86878A, 0x25272B)
STROJ = (0x9BA0A4, 0x74797E, 0x4A4F55, 0x191B1E)
CERVENY, MODRY, ZLUTY, ZUB, DASEN = 0xA8432F, 0x3F7199, 0xD29A35, 0xEFE9D8, 0x8E2B22
ZAPLATY = [REZAVA[0], CERVENY, KREM[0], SEDA[0], 0xB4573A, KREM[1], KREM[0], 0x7D929B, SEDA[2]]
OSM = [(.6, 1), (1, .58), (1, -.58), (.6, -1), (-.6, -1), (-1, -.58), (-1, .58), (-.6, 1)]                       # osmihran strojovny
KYL = [(.82, 1), (1, .7), (1, .0), (.62, -.72), (.16, -1), (-.16, -1), (-.62, -.72), (-1, .0), (-1, .7), (-.82, 1)]   # trup s kýlem
KASNA = [(.94, 1), (1, .9), (1, -.72), (.72, -1), (-.72, -1), (-1, -.72), (-1, .9), (-.94, 1)]                      # hranatý trup se seříznutým dnem
KOLO = [(math.cos((i + .5) * math.pi / 8), math.sin((i + .5) * math.pi / 8)) for i in range(16)]


# ---------- díly společné pirátům i obchodníkům ----------

def rez(x, P, w, h, d, y=0.0, z=0.0): return [Vector((x, y + a * w, z + b * (h if b > 0 else d))) for a, b in P]


def plast(s, rezy, barva, krok=1.2, spara=.03, hloubka=.035, mat=TRUP):
    """Trup tažený libovolnými řezy (seznamy bodů). Na rozdíl od `Lod.trup` smí ležet mimo osu. Vrátí plochy."""
    st = [rezy[0]]
    for a, b in zip(rezy, rezy[1:]):
        n = max(1, round(abs(b[0].x - a[0].x) / krok)) if s.blizko else 1
        st += [[p.lerp(q, i / n) for p, q in zip(a, b)] for i in range(1, n + 1)]
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in st]; n = len(st[0]); desky = []
    for a, b in zip(V, V[1:]):
        for k in range(n): desky.append(bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n])))
    bm.faces.new(V[0]); bm.faces.new(list(reversed(V[-1]))); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    plochy = [(f.calc_center_median().copy(), f.normal.copy(), f.calc_area(), max(v.co.x for v in f.verts) - min(v.co.x for v in f.verts)) for f in desky]
    if s.blizko and spara:
        for f in desky: bmesh.ops.inset_individual(bm, faces=[f], thickness=min(spara, math.sqrt(f.calc_area()) * .12), depth=hloubka * s.r.choice((.4, 1, 1, 1.6)), use_even_offset=True)
    s.dej(bm, mat, barva, 0); return plochy


def telo(s, st, P, barva, krok=1.2, y=0.0, z=0.0, **kw): return plast(s, [rez(x, P, w, h, d, y, z) for x, w, h, d in st], barva, krok, **kw)


def dute(s, x0, x1, P, w, h, d, tl, barva, vnitrek, y=0.0, z=0.0):
    """Límec: dutý kus trupu od x0 k x1 (x1 je otevřený konec), stěna silná tl, uvnitř tma."""
    bm = bmesh.new(); u = lambda q: 1 - tl / max(q, .1); A, B = rez(x0, P, w, h, d, y, z), rez(x1, P, w, h, d, y, z)
    C, D = rez(x1, P, w * u(w), h * u(h), d * u(d), y, z), rez(x0, P, w * u(w), h * u(h), d * u(d), y, z); n = len(P)
    K = [[bm.verts.new(p) for p in r] for r in (A, B, C, D)]
    for a, b in zip(K, K[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    for i in range(n): bm.faces.new((K[3][i], K[0][i], K[0][(i + 1) % n], K[3][(i + 1) % n]))
    s.dej(bm, TRUP, barva, .03)
    plast(s, [rez(x0 + (x1 - x0) * t, P, (w - tl) * .99, (h - tl) * .99, (d - tl) * .99, y, z) for t in (.02, .12)], vnitrek, 9, 0, 0, TMA)


def obruc(s, x0, x1, r, tl, barva, n=24, y=0.0, z=0.0, mat=TRUP):
    """Prstenec obdélníkového průřezu kolem osy X."""
    if not s.blizko: n = 10
    bm = bmesh.new(); K = [[bm.verts.new((x, y + math.cos(i * 2 * math.pi / n) * q, z + math.sin(i * 2 * math.pi / n) * q)) for i in range(n)] for x, q in ((x0, r), (x1, r), (x1, r + tl), (x0, r + tl))]
    for a, b in zip(K, K[1:] + K[:1]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    s.dej(bm, mat, barva, 0)


def plat(s, c, roz, barva, baze=None, zk=.03, mat=TRUP):
    """Plát přivařený na povrch: komolý kvádr bez dna. Hrany chytají světlo jako zkosené, stojí ale čtvrtinu sítě."""
    a, b, v = roz[0] / 2, roz[1] / 2, roz[2] / 2; zk = min(zk, a * .5, b * .5); baze = baze or Matrix.Identity(3); c = Vector(c); bm = bmesh.new()
    A, B = [[bm.verts.new(c + baze @ Vector((i * (a - q), j * (b - q), h))) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, h in ((0, -v), (zk, v))]
    bm.faces.new(B)
    for i in range(4): bm.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
    s.dej(bm, mat, barva, 0, False)


def deska_k(s, p, roz, mat, barva, baze=None):
    """Kvádr, který se nedělí na menší plochy (velké schované stěny by jinak spolykaly síť)."""
    s.kvadr(p, roz, mat, barva, 0, baze); s.dily[-1] = s.dily[-1][:4] + (False,)


def bocni(k): return Matrix(((1, 0, 0), (0, 0, k), (0, 1, 0)))     # báze plátu na boku: podél, nahoru, ven


def kryty(s, plochy, kolik, barvy, velikost, kde=lambda c, n: True):
    """Drobné skříně a poklopy na trupu (úspornější obdoba `Lod.drobnosti`)."""
    vyb = [p for p in plochy if p[2] > .15 and kde(p[0], p[1])]
    for _ in range(kolik if vyb and s.blizko else 0):
        c, n, a, dx = s.r.choices(vyb, [p[2] for p in vyb])[0]; ex = (Vector((1, 0, 0)) - n * n.x).normalized(); ey = n.cross(ex); sy = a / max(dx, .1)
        d, w, v = velikost * (.5 + s.r.random() ** 2 * 2.2), velikost * (.3 + s.r.random() * .5), velikost * (.18 + s.r.random() * .3)
        if s.r.random() > .75: d, w = w, d
        plat(s, c + ex * (s.r.random() - .5) * dx * .8 + ey * (s.r.random() - .5) * max(0, sy - w) * .8 + n * v * .4, (min(d, dx * .9), min(w, sy * .8), v), s.r.choice(barvy), Matrix((ex, ey, n)).transposed(), v * .25)


def rotace(s, p, d, profil, barva, n=9, mat=TRUP):
    """Rotační plášť kolem osy d; profil = (podél osy, poloměr). Bez vík, konce musí být skryté."""
    p, d = Vector(p), Vector(d).normalized(); u = d.cross(Vector((.31, .17, 1))).normalized(); w = d.cross(u); n = n if s.blizko else 5; bm = bmesh.new()
    K = [[bm.verts.new(p + d * t + (u * math.cos(i * 2 * math.pi / n) + w * math.sin(i * 2 * math.pi / n)) * q) for i in range(n)] for t, q in profil]
    for a, b in zip(K, K[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    s.dej(bm, mat, barva, 0, False)


def nalepka(s, body, n, barva, tl=.045):
    """Barevná ploška přivařená na bok: mnohoúhelník lehce vytažený podél normály n."""
    n = Vector(n).normalized(); hrana(s, [Vector(p) - n * tl for p in body], [Vector(p) + n * tl for p in body], TRUP, barva, 0)


def hadice(s, body, r, barva=0x2B2D30, n=6):
    for a, b in zip(body, body[1:]): s.valec(a, b, r, TMA, barva, n)


def zabradli(s, body, h=.34, krok=.9, barva=0x5C605E):
    if not s.blizko: return
    for a, b in zip(body, body[1:]):
        a, b = Vector(a), Vector(b); n = max(1, round((b - a).length / krok)); v = Vector((0, 0, h))
        for u in (1, .55): s.valec(a + v * u, b + v * u, .022, TMA, barva, 4)
        for i in range(n + 1): s.valec(a.lerp(b, i / n), a.lerp(b, i / n) + v, .028, TMA, barva, 4)


def zaplaty(s, plochy, kolik, barvy=ZAPLATY, kde=lambda c, n: True, kryti=(.6, 1.25), nyty=.3):
    """Přivařené pláty v barvách cizích lodí, některé s nýty v rozích."""
    vyb = [p for p in plochy if p[2] > .3 and kde(p[0], p[1])]
    for _ in range(kolik if vyb and s.blizko else 0):
        c, n, a, dx = s.r.choices(vyb, [p[2] for p in vyb])[0]; ex = (Vector((1, 0, 0)) - n * n.x).normalized(); ey = n.cross(ex); sy = a / max(dx, .1)
        r = [dx * s.r.uniform(*kryti), min(1.5, sy * s.r.uniform(.4, .95)), s.r.uniform(.1, .17)]; c = c + ey * (s.r.random() - .5) * max(0, sy - r[1]) * .9; b = Matrix((ex, ey, n)).transposed()
        plat(s, c + n * .04, r, s.r.choice(barvy), b)
        if s.r.random() < nyty:
            for i in (-1, 1):
                for j in (-1, 1): plat(s, c + n * (.04 + r[2] / 2) + ex * i * (r[0] / 2 - .1) + ey * j * (r[1] / 2 - .1), (.08, .08, .05), 0x4A443E, b, .02, TMA)


def stekance(s, plochy, kolik, barva=0x6B3A24):
    """Rez stékající po svislých bocích: úzké klíny širší nahoře."""
    vyb = [p for p in plochy if p[2] > .3 and abs(p[1].z) < .55 and abs(p[1].x) < .6]
    for _ in range(kolik if vyb and s.blizko else 0):
        c, n, a, dx = s.r.choices(vyb, [p[2] for p in vyb])[0]; ex = (Vector((1, 0, 0)) - n * n.x).normalized(); dol = n.cross(ex); dol = dol if dol.z < 0 else -dol
        w, v = s.r.uniform(.05, .16), min(a / max(dx, .1), 1.6) * s.r.uniform(.5, .95); p = c + ex * (s.r.random() - .5) * dx * .85 - dol * v * .5
        nalepka(s, [p - ex * w, p + ex * w, p + dol * v + ex * .015, p + dol * v - ex * .015], n, barva, .068)


def prstenec_uzlu(s, x, P, w, h, d, uhly, m, B, smer, y=0.0, z=0.0):
    """Impelerové uzly na obvodu průřezu v daných úhlech (stupně od levoboku); jako `uzly`, ale i mimo osu."""
    for a in uhly:
        q, r = okraj(P, w, h, d, math.radians(a)); n = Vector((0, q, r)).normalized(); t = Vector((1, 0, 0)).cross(n); b = Matrix((Vector((1, 0, 0)), t, n)).transposed(); p = Vector((x, y + q, z + r)) + n * .14 * m
        plat(s, p, (.95 * m, .62 * m, .5 * m), B[2], b, .06 * m)
        if s.blizko: plat(s, p - Vector((smer * .1 * m, 0, 0)) + n * .3 * m, (.55 * m, .4 * m, .12 * m), B[1], b)
        plat(s, p + Vector((smer * .5 * m, 0, 0)) - n * .04 * m, (.44 * m, .26 * m, .1 * m), 0xFFFFFF, Matrix((t, n, Vector((smer, 0, 0)))).transposed(), 0, UZLY); s.bod('uzly', p)


PIXEL = {'7': '111001001001001', '-': '000000111000000', '2': '111001111100111', '0': '111101101101111', '4': '101101111001001'}   # znaky 3 × 5


def napis(s, text, p, k, v, barva):
    """Šablonové číslo lodi na boku: p = levý dolní roh při čtení, v = výška znaku."""
    if not s.blizko: return
    q = v / 5; x = Vector(p); d = Vector((-k, 0, 0))
    for zn in text:
        m = PIXEL[zn]
        for r in range(5):
            c = 0
            while c < 3:
                e = c
                while e < 3 and m[r * 3 + e] == '1': e += 1
                if e > c: plat(s, x + d * q * (c + e) / 2 + Vector((0, 0, (4.5 - r) * q)), (q * (e - c), q * 1.01, .06), barva, bocni(k), 0)
                c = max(e, c + 1)
        x = x + d * q * 4


def raketa(s, p, d, L, r, spicka=CERVENY):
    """Bojová raketa: tělo, pás, ogiva, čtyři křidélka."""
    p, d = Vector(p), Vector(d).normalized(); q = lambda t: p + d * L * t
    if not s.blizko: rotace(s, p, d, ((0, r), (L * .7, r), (L, .02)), spicka); return
    rotace(s, p, d, ((0, r * .6), (.01, r), (L * .74, r)), 0xCFCBBE, 7); rotace(s, p, d, ((L * .74, r), (L * .86, r * .75), (L, .02)), spicka, 7)
    if s.blizko:
        u = d.cross(Vector((.3, .2, 1))).normalized()
        s.kvadr(q(.07), (L * .13, r * 3.1, r * .18), TRUP, 0x8D8A80, 0, Matrix((d, u, d.cross(u))).transposed())


def motor(s, x0, x1, y, z, r, B, pruh, lamel=12):
    """Samostatná motorová gondola: sací hrdlo, tělo s pasy a poklopy, vzadu tryska. x0 = záď."""
    L = x1 - x0; t = plast(s, [rez(x, KOLO, r * q, r * q, r * q, y, z) for x, q in ((x0, .98), (x0 + L * .2, 1.04), (x0 + L * .72, 1.0), (x1 - .1 * L, .84), (x1, .72))], B[1], L / 5, .03, .035)
    dute(s, x1 - .02, x1 + .3 * r, KOLO, r * .78, r * .78, r * .78, r * .16, B[0], 0x0D0E10, y, z)
    s.valec((x1 - .1, y, z), (x1 + .5 * r, y, z), r * .3, TRUP, B[2], 12, .04)
    for u in (.24, .5, .7): obruc(s, x0 + L * u - .1, x0 + L * u + .1, r * .96, r * .13, B[0] if u != .5 else pruh, 20, y, z)
    kryty(s, t, 34, B[:3], .26, lambda c, n: abs(n.x) < .5); tryska_v(s, x0 + .06, y, z, r * .94, B, 22, lamel); return t


# ---------- Šalupa: žralok s otevřenou tlamou, jediný cizí motor na příhradě ----------

def salupa(s):
    st = [(-8.6, 1.35, 1.0, 1.0), (-7.4, 1.75, 1.35, 1.35), (.6, 1.95, 1.5, 1.6), (1.7, 1.9, 1.45, 1.55)]
    t = telo(s, st, KASNA, SEDA[1], 1.15); bok = lambda c, n: abs(n.z) < .5
    zaplaty(s, t, 34, kde=lambda c, n: n.z > -.8); stekance(s, t, 34)
    for x in (-7.0, -3.2): telo(s, [(x - .14, 1.88, 1.5, 1.52), (x + .14, 1.88, 1.5, 1.52)], KASNA, REZAVA[2], 9, spara=0)
    # hlava: horní čelist je ukradená příď, dolní vlastní výroby; mezi nimi se zeje
    H = [(1.7, 2.3, 1.95, -.35), (4.6, 2.35, 2.0, -.05), (7.6, 1.95, 1.72, .22), (10.0, 1.32, 1.3, .42), (11.6, .55, .86, .56)]
    D = [(1.7, 2.15, -1.05, -2.0), (4.4, 2.1, -1.3, -2.3), (7.2, 1.7, -1.62, -2.42), (9.4, 1.1, -1.78, -2.35), (10.3, .5, -1.8, -2.15)]
    ch = lambda x, w, a, b: [Vector((x, y * w, b + (a - b) * v)) for y, v in ((.62, 1), (.94, .72), (1, 0), (-1, 0), (-.94, .72), (-.62, 1))]
    cd = lambda x, w, a, b: [Vector((x, y * w, b + (a - b) * v)) for y, v in ((1, 1), (.92, .4), (.55, 0), (-.55, 0), (-.92, .4), (-1, 1))]
    h = plast(s, [ch(*q) for q in H], SEDA[0], 1.5, .025, .02); d = plast(s, [cd(*q) for q in D], REZAVA[1], 1.5, .025, .02)
    zaplaty(s, h, 7, kde=lambda c, n: n.z > .7 or c.x < 3.2); stekance(s, h, 20); zaplaty(s, d, 9, kde=lambda c, n: n.z < .4); stekance(s, d, 8, 0x4A2A1C)
    s.hranol((1.6, 5.2, 3.5, -1.5), (1.6, 6.4, 3.7, .1), TRUP, 0x7A221A)                    # hrdlo
    s.valec((5.6, 0, -.62), (7.6, 0, -.62), .34, TMA, 0x24262A, 12); s.valec((7.4, 0, -.62), (7.9, 0, -.62), .44, TRUP, SEDA[2], 12); s.valec((7.85, 0, -.62), (7.93, 0, -.62), .3, TMA, 0x050505, 12)
    u = lambda T, x: next(tuple(p[i] + (q[i] - p[i]) * (x - p[0]) / (q[0] - p[0]) for i in range(4)) for p, q in zip(T, T[1:]) if p[0] <= x <= q[0])
    for k in (-1, 1):
        for T, hr, dol in ((H, 3, 1), (D, 2, -1)):                                          # dásně: rudý pruh podél hrany čelisti
            xs = [2.0, 3.4, 4.6, 6.1, 7.4, 8.7, 9.9] + ([10.9] if T is H else [])
            for a, b in zip(xs, xs[1:]):
                p, q = u(T, a), u(T, b); f = lambda r, z: Vector((r[0], k * (r[1] - (.0 if z == 0 else .02) + .03), r[hr] + dol * z)); n = Vector((-(q[1] - p[1]) * k, (b - a) * k, .0)).normalized(); n = n if n.y * k > 0 else -n
                nalepka(s, [f(p, 0), f(q, 0), f(q, .26), f(p, .26)], n, DASEN, .06)
        if not s.blizko:                                                                    # z dálky méně zubů, zato velkých
            for i in range(4): x = 3.4 + i * 1.75; w, d = u(H, x), u(D, x); s.valec((x, k * (w[1] - .13), w[3] + .1), (x + .1, k * (w[1] - .2), w[3] - 1.1), .4, TRUP, ZUB, 4, .02); s.valec((x + .85, k * (d[1] - .2), d[2] - .1), (x + .9, k * (d[1] - .25), d[2] + 1.0), .36, TRUP, ZUB, 4, .02)
        for i in range(9 if s.blizko else 0):                                                                  # zuby: nahoře dlouhé, dole kratší a posunuté
            x = 3.0 + i * .84; w = u(H, x); v = (1.05, .7)[i % 2] * (1.12 - i * .05); y = k * (w[1] - .13)
            s.valec((x, y, w[3] + .06), (x + .1, y * .97, w[3] - v), .3 - i * .009, TRUP, ZUB, 4, .012)
            if i == 7: s.valec((10.4, k * 1.02, .5), (10.5, k * .98, -.05), .2, TRUP, ZUB, 4, .012)
            if i < 8: x += .42; w = u(D, x); v = (.62, .88)[i % 2] * (1.05 - i * .05); y = k * (w[1] - .13); s.valec((x, y, w[2] - .06), (x + .08, y * .97, w[2] + v), .26 - i * .008, TRUP, ZUB, 4, .012)
        # oko: bílá mandle, zornice, zlostné obočí (na šikmé tváři, kterou dává řez čelisti)
        f = lambda x, v: (lambda r: Vector((x, k * r[1] * (1 - .06 * v / .72 if v < .72 else .94 - .32 * (v - .72) / .28), r[3] + (r[2] - r[3]) * v)))(u(H, x))
        n = (f(6.0, .5) - f(7.4, .5)).cross(f(6.6, .3) - f(6.6, .65)); n = n if n.y * k > 0 else -n; n.normalize()
        E = lambda b, o: [f(x, v) + n * o for x, v in b]
        nalepka(s, E(((5.35, .42), (6.1, .24), (7.2, .28), (7.95, .46), (6.9, .6), (5.9, .63)), .03), n, ZUB, .05); nalepka(s, E(((6.4, .29), (6.95, .3), (7.12, .44), (6.95, .56), (6.4, .58), (6.25, .44)) if s.blizko else ((6.1, .28), (7.15, .3), (7.15, .56), (6.1, .58)), .09), n, 0x15120F, .04)
        nalepka(s, E(((5.0, .77), (5.3, .69), (6.9, .64), (8.15, .5), (8.25, .56), (6.9, .73)), .1), n, 0x2A2320, .07)
        for i in range(3): nalepka(s, E(((3.5 + i * .42, .3), (3.66 + i * .42, .3), (3.5 + i * .42, .66), (3.34 + i * .42, .66)), .04), n, 0x2A2320, .05)       # žábry
        # hřbet ploutve prsní
        s.hranol((2.6, 4.4, .25, -1.7), (1.4, 2.4, .1, -3.3), TRUP, REZAVA[1], .04, k * 2.2)
    plachta(s, [(.4, 1.9), (3.6, 1.9), (1.6, 3.0), (-.2, 4.6), (-.9, 4.7), (-.4, 3.2)], .0, .4, SEDA[0], .09, .03); [nalepka(s, [(-.66, k * .09, 4.1), (.3, k * .09, 4.1), (.9, k * .115, 3.55), (-.48, k * .115, 3.55)], (0, k, 0), DASEN, .03) for k in (-1, 1)]
    # kabina z cizí lodi mimo osu, za ní strojovna a komín
    z = patro(s, -4.9, -.9, 2.3, 1.45, .85, REZAVA, krok=.22, y=-.35); z = patro(s, -4.4, -1.7, 1.6, z, .7, KREM, krok=.18, y=-.35); s.stozar((-3.4, -.35, z), 2.2, .5, SEDA[2], 3, .07); talir(s, (-4.0, .1, z - .1), .42, (-.3, .8, .5), SEDA)
    s.valec((-5.7, .7, 1.2), (-5.9, .7, 2.9), .34, TRUP, CERVENY, 12); s.valec((-5.88, .7, 2.75), (-5.93, .7, 3.0), .4, TRUP, SEDA[2], 12); s.stozar((-6.8, -.8, 1.3), 1.5, .4, REZAVA[2], 2, .05)
    vez(s, .3, 1.55, .62, SEDA[0], SEDA[2], 2)
    # cizí motor na levoboku: dvě příhrady, vzpěra a přívod paliva; vlastní tryska je mrtvá a zabedněná
    motor(s, -9.0, -4.3, 4.2, .35, 1.32, OCEL, MODRY)
    for x in (-7.6, -5.2): prihrada(s, (x, 1.5, .1), (x, 3.1, .3), .62, REZAVA[2], .55, .075)
    s.kvadr((-6.4, 2.35, .55), (3.2, 1.5, .16), TRUP, CERVENY, .03); s.valec((-3.6, 1.7, -.9), (-5.6, 3.6, -.6), .13, TMA, REZAVA[2], 8)
    hadice(s, [(-2.9, 1.8, 1.1), (-3.5, 2.7, 1.5), (-4.6, 3.5, 1.65), (-5.4, 3.9, 1.6)], .11); hadice(s, [(-3.2, 1.8, .9), (-3.8, 2.6, 1.15), (-4.8, 3.3, 1.35), (-5.6, 3.7, 1.5)], .08, 0x7A3B28)
    dute(s, -8.5, -9.5, KOLO, .85, .85, .85, .14, SEDA[2], 0x0B0C0D); s.kvadr((-9.2, 0, .12), (.12, 1.7, .3), TRUP, REZAVA[0], .02, Matrix.Rotation(.45, 3, 'X')); s.kvadr((-9.3, 0, -.05), (.12, 1.7, .28), TRUP, KREM[1], .02, Matrix.Rotation(-.6, 3, 'X'))
    s.valec((-6.6, -2.35, -.5), (-3.4, -2.35, -.5), .62, TRUP, KREM[1], 14); [obruc(s, x, x + .14, .6, .09, SEDA[2], 14, -2.35, -.5) for x in (-6.2, -4.0)]; s.valec((-3.4, -2.35, -.5), (-3.1, -2.35, -.5), .62, TRUP, KREM[1], 14, .3); s.valec((-6.6, -2.35, -.5), (-6.9, -2.35, -.5), .62, TRUP, KREM[1], 14, .3)
    # výzbroj: šachty z různých vraků, každá jinak vysoko
    vrata(s, 1, .5, 1.98, .15, 1.35, 1.5, SEDA); vrata(s, 1, -1.6, 1.98, -.1, 1.35, 1.3, REZAVA); vrata(s, -1, .3, 1.98, .05, 1.35, 1.6, REZAVA); vrata(s, -1, -1.75, 1.98, .3, 1.35, 1.25, KREM)
    paprsek(s, (3.2, 2.25, -1.35), (0, 1, -.1), .8, SEDA); paprsek(s, (3.2, -2.25, -1.35), (0, -1, -.1), .8, SEDA)
    cm_blok(s, (-.2, 1.3, 1.6), (0, .1, 1), .85, SEDA, 1); cm_blok(s, (-.6, -1.4, 1.6), (0, -.1, 1), .85, REZAVA, -1); cm_blok(s, (-7.6, .1, 1.4), (0, 0, 1), .85, SEDA, 1)
    for p, n, k in (((4.4, 1.1, 2.0), (0, .1, 1), 1), ((8.3, -.2, 1.6), (.2, 0, 1), -1), ((-6.2, 4.2, 1.75), (0, .1, 1), 1), ((-5.6, -1.5, 1.35), (0, -.3, 1), -1)): pdlc(s, p, n, 1.0, SEDA, k)
    prstenec_uzlu(s, 1.55, KASNA, 1.95, 1.5, 1.6, (60, 90, 120, 235, 270, 305), .8, SEDA, -1); prstenec_uzlu(s, -8.0, KASNA, 1.6, 1.2, 1.25, (-15, 45, 90, 135, 180, 225, 270, 315), .7, REZAVA, 1)
    strojovna(s, (-7.2, 0, -1.68), (.4, 0, -1.72), (0, 0, -1), 1.5, REZAVA); kryty(s, t, 70, SEDA[:3] + REZAVA[:2], .3, lambda c, n: n.z > .2 or bok(c, n))


# ---------- Korzár: dva cizí trupy různé délky svařené bokem k sobě ----------

def svazek(s, x, y, z, m, B):
    """Hlavní dělo korzára: závěr s chladiči a otočný svazek hlavní (dvě stojí po stranách věže)."""
    X = lambda q: x + q * m
    s.kvadr((X(-.9), y, z), (2.0 * m, 1.35 * m, 1.3 * m), TRUP, B[1], .1 * m); s.kvadr((X(-.9), y, z + .72 * m), (1.3 * m, .7 * m, .2 * m), TRUP, B[0], .04 * m); s.valec((X(-2.1), y, z), (X(-1.8), y, z), .5 * m, TRUP, B[2], 14)
    if s.blizko:
        for i in range(5): s.kvadr((X(-1.6 + i * .32), y, z), (.1 * m, 1.48 * m, 1.0 * m), TMA, B[2])
    s.valec((X(.05), y, z), (X(1.5), y, z), .66 * m, TRUP, B[2], 18, .6 * m); [s.valec((X(q), y, z), (X(q + .16), y, z), .74 * m, TRUP, B[0], 18) for q in (.15, .6, 1.05)]
    for i in range(7):
        a = i * math.pi / 3; r = 0 if i == 6 else .36 * m; s.valec((X(1.4), y + math.cos(a) * r, z + math.sin(a) * r), (X(4.6), y + math.cos(a) * r, z + math.sin(a) * r), .155 * m, TMA, 0x555B60, 8)
    for q, w in ((2.3, .16), (3.4, .16), (4.25, .24)): s.valec((X(q), y, z), (X(q + w), y, z), .57 * m, TRUP, B[1], 18)


def korzar(s):
    LY, PY, PZ = 1.95, -2.55, -.45; s.meritko = max(s.meritko, 1.001)   # okna jako plošky, je jich skoro dvě stě
    A = [(-12.0, 1.3, 1.3, 1.2), (-10.6, 1.85, 1.55, 1.8), (-8, 2.05, 1.6, 2.1), (6.5, 2.05, 1.65, 2.2), (10.6, 1.65, 1.8, 1.95), (13.2, 1.0, 1.95, 1.3), (13.9, .75, 1.95, .9)]
    C = [(-15.0, 1.45, 1.15, 1.15), (-14.2, 1.85, 1.45, 1.5), (1.2, 1.85, 1.45, 1.5), (3.2, 1.35, 1.0, 1.1)]
    a = telo(s, A, KYL, SEDA[1], 1.1, LY); c = telo(s, C, KASNA, REZAVA[1], 1.3, PY, PZ)
    # záplatovaný levobok: dvě řady plátů z cizích lodí s řadami střílen
    for r, (z0, v) in enumerate(((.55, .74), (-.28, .78))):
        x = 10.4 - r * .6
        while x > -10.4 and s.blizko:
            d = s.r.uniform(.9, 2.1); b = s.r.choice(ZAPLATY); y = LY + 2.05 - max(0, x - 6.5) * .098 - max(0, -8.4 - x) * .08
            plat(s, (x - d / 2, y + .03, z0), (d - .04, v, .22), b, bocni(1))
            if s.r.random() < .5:
                for i in range(int(d / .3) - 1): plat(s, (x - .34 - i * .3, y + .15, z0 + v * .14), (.13, .14, .04), 0x16140F, bocni(1), 0, TMA)
            x -= d
        if not s.blizko:
            for i in range(9): s.kvadr((8.6 - i * 2.05, LY + 2.03 - max(0, 1 - i) * .15, z0), (2.0, .16, v), TRUP, ZAPLATY[(i * 3 + r * 2) % 8])
    zaplaty(s, c, 46, kde=lambda p, n: n.y < .5); zaplaty(s, a, 26, kde=lambda p, n: abs(n.z) > .5 or p.x > 9); stekance(s, a, 34); stekance(s, c, 34, 0x4E2C1E)
    # svar mezi trupy: roura, přeložené pláty a příhradové spony
    s.kvadr((-5.0, -.35, .2), (14.6, 1.0, 1.7), TMA, 0x26221E); s.valec((-12.6, -.4, 1.05), (3.4, -.4, 1.05), .3, TRUP, REZAVA[2], 10)
    for i in range(9): s.kvadr((-11.4 + i * 1.72 + s.r.uniform(-.3, .3), -.4 + s.r.uniform(-.25, .25), 1.12), (s.r.uniform(.6, 1.5), s.r.uniform(1.3, 2.1), .34), TRUP, s.r.choice(ZAPLATY), .04, Matrix.Rotation(s.r.uniform(-.2, .2), 3, 'Z'))
    for x in (4.4, 6.0) if s.blizko else (5.2,): prihrada(s, (x, .4, -.2), (x - 1.6, PY + .9, PZ), .5, REZAVA[2], .6, .08)
    prihrada(s, (-12.6, .9, .2), (-14.0, PY + 1.6, PZ), .5, REZAVA[2], .6, .08)
    # příď ukradené lodi: zelené reflektory, kotva, zábradlí
    if not s.blizko: [s.kvadr((14.1, LY + q, .1), (.3, .7, 1.1), TRUP, 0x58FFD2) for q in (-.42, .42)]
    for q in (-.42, .42) if s.blizko else (): s.valec((13.7, LY + q, .1), (14.25, LY + q, .1), .42, TRUP, SEDA[2], 16); s.valec((14.2, LY + q, .1), (14.3, LY + q, .1), .33, TRUP, 0x58FFD2, 14); s.valec((14.28, LY + q, .1), (14.34, LY + q, .1), .15, TRUP, 0xD8FFF2, 10)
    s.kvadr((13.3, LY, 1.98), (1.2, 1.9, .14), TRUP, REZAVA[1], .03); s.kvadr((11.8, LY + 1.52, .55), (.16, .16, 1.3), TMA, 0x33302C); s.kvadr((11.8, LY + 1.52, .0), (1.0, .18, .2), TMA, 0x33302C)
    for k in (-1, 1): zabradli(s, [(13.6, LY + k * .72, 1.95), (10.6, LY + k * 1.45, 1.82), (6.6, LY + k * 1.8, 1.66)])
    s.kvadr((10.6, LY, 1.9), (2.2, 1.3, .16), TRUP, REZAVA[2], .03, Matrix.Rotation(.04, 3, 'Y')); [s.valec((12.1, LY + q, 1.9), (12.1, LY + q, 2.35), .24, TRUP, SEDA[2], 12, .16) for q in (-.5, .5)]; [s.kvadr((5.3 + q, LY - .9, 1.78), (.6, .7, .26), TRUP, KREM[1], .03) for q in (0, .8)]
    s.stozar((13.2, LY, 2.0), 2.6, .1, SEDA[2], 1, .05)
    # stožárová věž bitevní lodi, po jejích bocích dvě svazková děla
    z = patro(s, -5.4, 1.8, 3.3, 1.6, 1.05, SEDA, y=LY); s.kvadr((2.0, LY, z - .1), (1.6, 2.4, .24), TRUP, REZAVA[0], .03)
    z = patro(s, -4.8, .9, 2.7, z, 1.0, KREM, y=LY, krok=.24); z = patro(s, -4.3, .1, 2.2, z, .9, REZAVA, y=LY); s.hranol((-2.6, .5, 3.6, z), (-2.4, .1, 3.4, z + .34), TRUP, KREM[0], .04, LY); s.okna((.36, LY - 1.6, z + .16), (.36, LY + 1.6, z + .16), .24, .9, (1, 0, .1), .13)
    z = patro(s, -3.9, -.6, 1.75, z + .32, .85, SEDA, y=LY, krok=.17); z = patro(s, -3.5, -1.2, 1.3, z, .75, KREM, y=LY, krok=.16); s.hranol((-3.1, -1.5, 1.5, z), (-2.9, -1.8, 1.0, z + .45), TRUP, CERVENY, .04, LY)
    s.stozar((-2.6, LY, z + .4), 4.2, .5, SEDA[2], 5, .1); s.stozar((-3.0, LY + .5, z + .3), 1.8, .3, SEDA[2], 2, .05); talir(s, (-3.2, LY - .5, z), .6, (-.2, -.8, .4), KREM); koule(s, (-1.2, LY + 1.05, z - 1.35), .34, KREM[0], n=14); koule(s, (-1.2, LY - 1.05, z - 1.35), .34, KREM[0], n=14)
    s.kvadr((2.6, LY + 1.35, 2.1), (2.6, .9, 1.1), TRUP, REZAVA[2], .06); s.kvadr((1.8, PY + .5, 1.35), (2.6, 1.6, .9), TRUP, SEDA[2], .06)
    svazek(s, 3.4, LY + 1.55, 3.05, 1.12, SEDA); svazek(s, 2.6, PY + .75, 2.35, 1.12, REZAVA)
    delova_vez(s, 8.0, LY, 1.75, .8, KREM, 2); delova_vez(s, -8.6, LY, 1.75, .8, SEDA, 2, -1)
    # druhý trup: skříňová nástavba, komíny s dehtem, dílna a jeřáb
    q = patro(s, -11.2, -6.6, 2.5, PZ + 1.4, 1.1, REZAVA, y=PY); q = patro(s, -10.6, -7.9, 1.8, q, .9, SEDA, y=PY); s.stozar((-9.6, PY, q), 3.2, .4, REZAVA[2], 3, .08); koule(s, (-8.6, PY + .5, q + .3), .38, KREM[0], n=14)
    for i, (x, v, b) in enumerate(((-5.4, 2.6, CERVENY), (-4.0, 1.9, SEDA[1]), (-2.8, 1.5, REZAVA[1]))): s.valec((x, PY - .3, PZ + 1.3), (x - .25, PY - .3, PZ + 1.3 + v), .46 - i * .05, TRUP, b, 14); s.valec((x - .22, PY - .3, PZ + 1.1 + v), (x - .27, PY - .3, PZ + 1.45 + v), .52 - i * .05, TRUP, SEDA[2], 14)
    prihrada(s, (-12.6, PY - .6, PZ + 1.4), (-13.6, PY - .6, PZ + 3.8), .4, ZLUTY, .6, .06); prihrada(s, (-13.6, PY - .6, PZ + 3.8), (-10.9, PY - 1.7, PZ + 4.4), .32, ZLUTY, .55, .05)
    for i in range(3 if s.blizko else 0): s.kvadr((-1.6 + i * 1.0, PY - 1.0, PZ + 1.75), (.8, .9, .6), TRUP, ZAPLATY[i * 2], .03)
    # přistávací lyže pod kýlem
    for x in (7.4, .4, -7.2):
        P = [Vector((x - .7, LY + .5, -1.7)), Vector((x + .7, LY + .5, -1.7)), Vector((x + 1.1, LY + 1.5, -3.0)), Vector((x - .3, LY + 1.5, -3.0))]
        for i in range(4): s.valec(P[i], P[(i + 1) % 4], .09, TMA, 0x46443F, 6)
        if s.blizko: s.valec(P[0].lerp(P[3], .55), P[1].lerp(P[2], .55), .06, TMA, 0x46443F, 5); s.valec(P[3].lerp(P[2], .5), P[0].lerp(P[1], .5), .06, TMA, 0x46443F, 5)
    # šachty: na každém trupu z jiné dílny
    for x, z, B in ((7.2, .1, SEDA), (4.6, .0, REZAVA), (-1.2, .1, KREM), (-6.6, .0, SEDA)): vrata(s, 1, x, LY + 2.12, z, 1.45, 1.6, B)
    for x, z, B in ((.2, .1, REZAVA), (-3.0, -.15, SEDA), (-6.2, .1, REZAVA), (-9.4, -.15, KREM)): vrata(s, -1, x, -PY + 1.9, PZ + z, 1.5, 1.6, B)
    for x in (2.0, -3.9): paprsek(s, (x, LY + 1.55, -1.2), (0, 1, -.45), .95, SEDA)
    for x in (-1.4, -7.8): paprsek(s, (x, PY - 1.85, PZ - 1.0), (0, -1, -.25), .95, REZAVA)
    cm_blok(s, (5.4, LY + 1.0, 1.7), (0, .1, 1), .95, SEDA, 1); cm_blok(s, (-7.0, LY + 1.35, 1.65), (0, .1, 1), .95, KREM, 1); cm_blok(s, (-1.2, PY + .6, PZ + 1.5), (0, 0, 1), .95, REZAVA, -1); cm_blok(s, (-12.0, PY + .9, PZ + 1.5), (0, 0, 1), .95, SEDA, -1)
    for p, k in (((10.4, LY + .9, 1.8), 1), ((-10.6, LY + .7, 1.6), 1), ((.4, LY + 1.35, 2.68), 1), ((2.0, PY - .8, PZ + 1.25), -1), ((-14.0, PY + .6, PZ + 1.4), -1)): pdlc(s, p, (0, .1 * k, 1), 1.05, SEDA, k)
    prstenec_uzlu(s, 9.6, KYL, 1.75, 1.76, 2.03, (-50, -22, 90, 200, 232, 262, 290), .85, SEDA, -1, LY); prstenec_uzlu(s, 2.4, KASNA, 1.55, 1.15, 1.25, (110, 150, 180, 210, 250, 290), .7, REZAVA, -1, PY, PZ)
    prstenec_uzlu(s, -10.9, KYL, 1.75, 1.5, 1.7, (-50, -20, 20, 60, 100, 262), .8, SEDA, 1, LY); prstenec_uzlu(s, -14.1, KASNA, 1.85, 1.45, 1.5, (0, 40, 140, 180, 220, 270, 320), .75, REZAVA, 1, PY, PZ)
    tryska_v(s, -11.95, LY, .05, 1.1, OCEL); tryska_v(s, -14.95, PY - .75, PZ, .6, REZAVA, 16, 8); tryska_v(s, -14.95, PY + .7, PZ, .6, SEDA, 16, 8)
    strojovna(s, (-9.6, LY + 1.32, -1.32), (5.8, LY + 1.32, -1.36), (0, .72, -.69), .5, SEDA); strojovna(s, (-13.4, PY, PZ - 1.58), (.4, PY, PZ - 1.58), (0, 0, -1), 1.6, REZAVA)
    kryty(s, a, 70, SEDA[:3] + REZAVA[:2], .3, lambda p, n: abs(n.z) > .3); kryty(s, c, 60, REZAVA[:3] + SEDA[:2], .32, lambda p, n: n.y < .5)


# ---------- obchodníci ----------

# Barvy, `kontejner` a `stanice` používají i kulisy (kulisy.py): neměnit.
BIL, BILT, KOV, KOVT = 0xA9A291, 0x857F72, 0x5E5B56, 0x3E3C3A
NAKLAD = [0x7C4030, 0x3F5F6B, 0x8A7A4C, 0x55614E, 0x6B6660, 0x874F2E, 0x4A5668]

def kontejner(s, x, y, z, d, w, h, barva=None, baze=None):
    b = barva or s.r.choice(NAKLAD); s.kvadr((x, y, z), (d, w, h), TRUP, b, .06, baze)
    if s.blizko and not baze:
        for i in (-.3, 0, .3): s.kvadr((x + d * i, y, z), (.1, w + .07, h + .07), TRUP, KOVT)

# paluba vlaku: šest vagonů po délce, mezi nimi mezery s příhradou
VAGON, KROK, VX = 4.3, 4.55, [-10.4 + i * 4.55 for i in range(6)]
BARVY_KONT = [0xB4573A, 0x55799A, 0xA9ACA8, 0x5E8A6A, 0xC79A4A, 0x8F4A3A, 0x6E8494]


def bedna(s, x, y, z, d, w, h, b):
    """Přepravní kontejner: vlnitý plech a dva pasy. Rohy skříně nesmí být zakryté, jinak je zapečený stín začerní."""
    s.kvadr((x, y, z), (d - .06, w - .08, h - .08), TRUP, b)
    if not s.blizko: return
    t = '%06x' % b; tm = sum(int(int(t[i:i + 2], 16) * .74) << (16 - i * 4) for i in (0, 2, 4))
    for i in (-1, 1): s.kvadr((x + i * (d / 2 - .2), y, z), (.12, w, h), TRUP, tm)
    for i in range(3): s.kvadr((x + (i - 1) * d * .19, y, z), (.1, w - .03, h - .03), TRUP, tm)


def vrata_vagonu(s, x, k, dolni, uhel, barva):
    """Půlka bočnice na pantech. Úhel 0 = zavřeno, jinak se vyklápí ven (dolní dolů, horní nahoru). Vrátí bod(podél, od pantu, ven)."""
    zh, v, o = (-2.35, 1.86, 1) if dolni else (1.12, 1.52, -1); c, q = math.cos(uhel), math.sin(uhel)
    ed = Vector((0, k * q, o * c)); en = Vector((0, k * c, -o * q)); b = Matrix((Vector((1, 0, 0)), ed, en)).transposed(); H = Vector((x, k * 3.32, zh)); bod = lambda a, d, n: H + b @ Vector((a, d, n))
    deska_k(s, bod(0, v / 2 + .02, .06), (VAGON - .48, v, .14 if s.blizko else .22), TRUP, barva, b)
    if s.blizko: plat(s, bod(0, v / 2 + .02, .17), (VAGON - .52, v - .04, .08), barva, b, .05)
    if s.blizko:
        s.valec(bod(-1.7, 0, .08), bod(1.7, 0, .08), .13, TRUP, STROJ[1], 7)
        for i in (-1, 1): plat(s, bod(i * 1.62, v / 2 + .02, .24), (.13, v * .78, .07), LAK[0], b)
        for i in (0,): plat(s, bod(i, v / 2 + .02, .23), (.08, v * .78, .05), LAK[1], b, .02)
        plat(s, bod(1.12, v * .7, .23), (.5, .3, .06), STROJ[1], b); plat(s, bod(-1.2, v * .5, .23), (.3, .2, .05), STROJ[0], b)
    return bod


def vagon(s, i, otevreny):
    """Jeden vagon trupu: skříň, bočnice, zvýšený okraj paluby a podvozek. Otevřený ukáže raketová lůžka."""
    x = VX[i]; h = VAGON / 2
    if not otevreny: telo(s, [(x - h, 3.3, 1.05, 3.5), (x + h, 3.3, 1.05, 3.5)], KASNA, LAK[1], 1.45)
    else:                                                          # jen podlaha, strop a čela; mezi nimi lůžko
        deska_k(s, (x, 0, .98), (VAGON, 6.5, .24), TRUP, LAK[1]); plast(s, [[Vector((q, y, z)) for y, z in ((3.3, -2.3), (3.3, -2.55), (2.4, -3.5), (-2.4, -3.5), (-3.3, -2.55), (-3.3, -2.3))] for q in (x - h, x + h)], LAK[1], 1.45)
        for q in (-1, 1): deska_k(s, (x + q * (h - .09), 0, -.72), (.18, 6.5, 3.2), TRUP, STROJ[1])
    for k in (-1, 1):
        s.hranol((x - h, x + h, .34, .9), (x - h, x + h, .3, 1.86), TRUP, LAK[0], 0, k * 3.2); plat(s, (x, k * 3.24, 1.9), (VAGON, .46, .16), STROJ[0])
        for q in (-1, 1) if s.blizko else (): plat(s, (x + q * (h - .1), k * 3.44, -.7), (.22, 3.7, .3), LAK[0], bocni(k), .04)
        if not s.blizko: deska_k(s, (x, k * 2.55, -3.3), (3.4, .8, .8), TRUP, STROJ[1])
        if s.blizko: s.valec((x - 1.7, k * 2.55, -3.35), (x + 1.7, k * 2.55, -3.35), .42, TRUP, STROJ[1], 10); s.kvadr((x + (i % 2 - .5) * 1.6, k * 1.4, -3.75), (1.8, 1.1, .6), TRUP, STROJ[2])
    if s.blizko: s.kvadr((x, 0, -3.7), (3.4, 1.0, .5), TRUP, STROJ[1])


def luzko(s, i, k):
    """Odhalený bok Q-lodi: šest komor s hlavicemi, vyklopená vrata a na spodních tři rakety v kolébkách."""
    x = VX[i]; deska_k(s, (x, k * 2.1, -.72), (VAGON - .4, .3, 3.1), TMA, 0x1B1714)
    if not s.blizko:                                               # na dálku stačí tři velké hlavice
        for a in (-1, 0, 1): rotace(s, (x + a * 1.24, k * 2.1, -.72), (0, k, 0), ((0, .55), (1.5, .1)), CERVENY)
    for a in (-1, 0, 1) if s.blizko else ():
        for b in (0, 1):
            p = Vector((x + a * 1.24, k * 2.2, -1.42 + b * 1.36)); v = Vector((0, k, 0)); rotace(s, p, v, ((0, .55), (.84, .55), (.84, .4)), STROJ[0 if b else 1], 8); rotace(s, p, v, ((.45, .33), (.98, .33), (1.42, .03)), CERVENY, 7)
        if s.blizko: deska_k(s, (x + a * 1.24 + .62, k * 2.7, -.72), (.09, .7, 2.9), TRUP, ZLUTY if a == 1 else STROJ[2])
    if s.blizko: s.kvadr((x, k * 2.95, -.74), (VAGON - .5, .2, .16), TRUP, ZLUTY)
    s.kvadr((x, k * 3.05, .76), (2.6, .16, .16), SACHTA, 0xFFFFFF); s.bod('sachty-' + lp(k), (x, k * 3.6, .1))
    for a in (-1.75, 1.75) if s.blizko else (): s.kvadr((x + a, k * 3.1, .6), (.18, .12, .18), SVETLA, 0xFF3A28)
    ud, uh = (2.2, 1.85, 2.45, 2.0, 2.3)[(i + (k > 0)) % 5], (2.6, 2.35, 2.75, 2.45, 2.65)[(i * 2 + (k > 0)) % 5]
    q = vrata_vagonu(s, x, k, True, ud, LAK[1])
    for j in range(3) if s.blizko else (0, 2): raketa(s, q(-1.75, .42 + j * .55, -.3), (1, 0, 0), 3.5, .21, (CERVENY, ZLUTY, CERVENY)[j])
    for a in (-1.2, 0, 1.1) if s.blizko else (): s.kvadr(q(a, .95, -.12), (.16, 1.75, .22), TRUP, STROJ[2], 0, _baze(q))
    for a in (-1.95, 1.95) if s.blizko else (): s.kvadr(q(a, .95, -.14), (.14, 1.8, .3), TRUP, ZLUTY, 0, _baze(q))
    r = vrata_vagonu(s, x, k, False, uh, LAK[1])
    for a in (-1.95, 0, 1.95) if s.blizko else (): s.kvadr(r(a, .76, -.1), (.14, 1.45, .24), TRUP, ZLUTY if a else STROJ[2], 0, _baze(r))
    if s.blizko: deska_k(s, r(0, .76, -.06), (3.6, 1.1, .1), TRUP, STROJ[1], _baze(r))
    for a in (-1.85, 1.85) if s.blizko else (): s.valec((x + a, k * 2.9, .7), r(a, .95, -.1), .07, TMA, 0xB9BDC0, 5)


def _baze(q):
    o = q(0, 0, 0); return Matrix((q(1, 0, 0) - o, q(0, 1, 0) - o, q(0, 0, 1) - o)).transposed()


def vlak(s, q=False):
    """Kontejnerový vlak. q=True je Q-loď po odhalení: tatáž loď, tentýž náklad, jen otevřené vagony 1 až 5.

    Náhoda se před každým oddílem nastavuje znovu, aby obě verze vyšly do detailu stejně."""
    znovu = lambda n: setattr(s, 'r', random.Random(610 + n))
    # páteř je vidět v mezerách mezi vagony
    znovu(1); s.kvadr((1.0, 0, -1.2), (27.6, 3.9, 4.0), TMA, 0x2B2D30); [s.valec((-12.6, k * 2.75, z), (14.6, k * 2.75, z), .16, TMA, b, 8) for k in (-1, 1) for z, b in ((.6, 0x8A4A30), (.1, 0x9BA0A4), (-2.0, 0x5C6166))] if not q else None
    for i in range(6): znovu(10 + i); vagon(s, i, q and i > 0)
    for i in range(6):
        for k in (-1, 1):
            znovu(20 + i)
            if q and i > 0: luzko(s, i, k)
            else:
                for dolni in (True, False): vrata_vagonu(s, VX[i], k, dolni, 0, LAK[0] if (i + dolni) % 3 else LAK[1])
    for k in (-1, 1):                                              # vagon 0: pruh dopravce, znak a číslo
        s.kvadr((VX[0] - 1.0, k * 3.62, -.7), (.9, .1, 3.5), TRUP, MODRY); plat(s, (VX[0] + .9, k * 3.64, .32), (2.3, .86, .14), LAK[0], bocni(k)); napis(s, '7-204', (VX[0] + .9 + k * .99, k * 3.72, .06), k, .53, 0x2F3A46)
    # kontejnery ve třech řadách; Q-loď odhodila ty nad děly
    znovu(3)
    for i in range(6):
        for a in (-1, 1):
            for j in (-1, 0, 1):
                n = 1 + (s.r.random() < .72) + (s.r.random() < .16); bar = [s.r.choice(BARVY_KONT) for _ in range(3)]
                if q and i in (2, 4): continue
                for p in range(min(n, 1) if q and i in (3, 5) else n): bedna(s, VX[i] + a * 1.06, j * 1.98, 1.72 + p * 1.24, 2.06, 1.9, 1.22, bar[p])
    for i in range(7):                                              # vodicí rámy mezi vagony
        x = VX[0] - KROK / 2 + i * KROK
        for y in (-3.0, 3.0) if s.blizko else (): s.kvadr((x, y, 2.0), (.18, .2, 2.4), TRUP, STROJ[1])
        s.kvadr((x, 0, 3.2), (.2, 6.2, .2), TRUP, STROJ[1])
        if s.blizko: [s.valec((x, k * 3.0, 1.2), (x, k * 1.0, 3.15), .045, TMA, 0x6B7075, 5) for k in (-1, 1)]
    # strojovna: osmihranný blok s hlubokým límcem a jediným obřím motorem
    znovu(4); z = telo(s, [(-18.7, 4.15, 4.0, 4.1), (-13.6, 4.15, 4.0, 4.1), (-12.75, 3.5, 3.2, 3.55)], OSM, LAK[1], 1.75, spara=.04, hloubka=.05); dute(s, -18.6, -20.7, OSM, 4.35, 4.2, 4.3, .62, LAK[0], 0x17191C)
    telo(s, [(-14.9, 4.24, 4.09, 4.19), (-14.2, 4.24, 4.09, 4.19)], OSM, MODRY, 9, spara=0); telo(s, [(-18.75, 4.42, 4.27, 4.37), (-18.3, 4.42, 4.27, 4.37)], OSM, STROJ[0], 9, spara=0)
    tryska_v(s, -18.95, 0, 0, 2.55, STROJ, 32, 20); [s.valec((-18.7, math.cos(a) * 3.05, math.sin(a) * 3.05), (-20.3, math.cos(a) * 3.05, math.sin(a) * 3.05), .22, TRUP, STROJ[1], 10) for a in [i * math.pi / 4 + math.pi / 8 for i in range(8 if s.blizko else 0)]]
    for k in (-1, 1):
        for x in (-17.4, -16.1):
            strojovna(s, (x, k * 4.3, -1.9), (x, k * 4.3, 1.9), (0, k, 0), .8, STROJ, 1.3)
            for d in (-.47, .47): plat(s, (x + d, k * 4.32, 0), (.14, 4.1, .3), LAK[0], bocni(k))
        s.okna((-13.8, k * 3.65, 3.02), (-18.2, k * 3.65, 3.02), .4, .5, (0, k, .7), .13)
        s.kvadr((-15.6, k * 2.2, 4.2), (3.8, .5, .5), TRUP, STROJ[1], .05)
    w = patro(s, -17.9, -13.9, 4.6, 3.95, .95, (LAK[0], LAK[1], STROJ[2], LAK[3]), krok=.34); w = patro(s, -17.2, -14.9, 3.0, w, .8, (LAK[0], STROJ[0], STROJ[2], LAK[3]), krok=.3); s.stozar((-16.2, 0, w), 2.6, .3, STROJ[1], 3, .1); s.stozar((-17.0, 1.1, w), 1.7, .2, STROJ[1], 1, .06); talir(s, (-15.6, -1.0, w), .7, (-.7, -.4, .5), LAK)
    kryty(s, z, 46, [LAK[0], LAK[1], STROJ[0], STROJ[1]], .42, lambda c, n: abs(n.x) < .5)
    # příď: mohutná hlava s bočními štíty, pásem oken a stykovacím límcem
    znovu(5); h = telo(s, [(14.75, 3.2, 2.7, 3.3), (15.5, 3.75, 3.25, 3.75), (18.5, 3.75, 3.25, 3.7), (20.2, 2.7, 1.55, 2.7), (20.8, 2.1, 1.0, 2.0)], OSM, LAK[1], 1.4, spara=.04, hloubka=.05)
    for k in (-1, 1):
        s.kvadr((17.0, k * 3.85, -.05), (2.7, .4, 3.5), TRUP, LAK[0], .09); s.kvadr((17.0, k * 4.06, 1.0), (1.6, .1, .7), TMA, 0x23262A, .0); s.okna((17.6, k * 4.13, 1.0), (16.4, k * 4.13, 1.0), .34, .8, (0, k, 0), .24)
        for j in range(4 if s.blizko else 0): plat(s, (16.0 + j * .6, k * 4.08, -1.1), (.36, .9, .1), STROJ[1], bocni(k))
        s.kvadr((19.7, k * 1.75, -2.2), (1.1, 1.5, .8), TRUP, STROJ[1], .08); [s.kvadr((20.27, k * (1.4 + j * .7), -2.18), (.1, .52, .42), OKNA, 0xFFFFFF) for j in (0, 1)]; s.hranol((17.2, 19.9, .5, -1.6), (17.4, 19.1, .4, 1.9), TRUP, LAK[0], .06, k * 3.35)
        s.stozar((16.2, k * 2.3, 3.2), 1.6 + .5 * k, .2, STROJ[1], 1, .05)
    s.hranol((18.2, 19.9, 4.3, 2.35), (18.0, 19.2, 4.0, 3.2), TRUP, STROJ[1], .05); s.okna((19.58, -1.8, 2.78), (19.58, 1.8, 2.78), .42, 1, (1, 0, .75), .42); s.hranol((17.6, 19.55, 4.7, 3.12), (17.7, 19.2, 4.3, 3.4), TRUP, LAK[0], .05)
    w = patro(s, 15.5, 18.0, 4.4, 3.2, .85, (LAK[0], LAK[1], STROJ[2], LAK[3]), krok=.32); talir(s, (16.5, 0, w), .75, (.6, .3, .6), LAK); s.kvadr((17.1, -1.1, w + .15), (.8, .7, .4), TRUP, STROJ[1], .04)
    s.valec((20.6, 0, -.5), (21.1, 0, -.5), 1.15, TRUP, STROJ[1], 16); s.valec((21.05, 0, -.5), (21.15, 0, -.5), .85, TMA, 0x101214, 16)
    if s.blizko: obruc(s, 20.95, 21.25, .85, .2, LAK[0], 20, 0, -.5)
    kryty(s, h, 36, [LAK[0], LAK[1], STROJ[0], STROJ[1]], .42, lambda c, n: abs(n.x) < .75 and c.x < 19)
    znovu(6); pdlc(s, (-14.4, 1.5, 4.05), (0, 0, 1), 1.7, STROJ, 1)     # proti meteorům, má ji každá nákladní loď
    kolem = (22, 58, 90, 122, 158, 202, 238, 270, 302, 338)
    prstenec_uzlu(s, 15.05, OSM, 3.45, 2.95, 3.5, kolem, .95, STROJ, -1); prstenec_uzlu(s, -12.95, OSM, 3.7, 3.4, 3.7, kolem, .95, STROJ, 1)


def freighter(s): vlak(s)


def qship(s):
    vlak(s, True); s.r = random.Random(63)
    for i in (2, 4):                                               # děla vyjela na zdvižích z nákladového prostoru
        x = VX[i]; s.kvadr((x, 0, 1.2), (4.1, 5.9, .24), TRUP, STROJ[2], .03); s.hranol((x - 1.5, x + 1.5, 3.2, 1.2), (x - 1.35, x + 1.35, 2.9, 2.5), TRUP, STROJ[1], .06)
        for a in (-1, 1):
            for k in (-1, 1): s.valec((x + a * 1.75, k * 2.2, 1.2), (x + a * 1.2, k * 1.3, 2.5), .13, TMA, 0xB9BDC0, 8)
            s.kvadr((x + a * 1.95, 0, 1.36), (.16, 5.6, .12), TRUP, ZLUTY)
        delova_vez(s, x, 0, 2.75, 1.3, OCEL, 2)
    for k in (-1, 1):
        for i in (1, 2, 4):                                        # energetické zbraně vysunuté z mezer mezi vagony
            x = VX[i] + KROK / 2; n = Vector((0, k, 0)); p = Vector((x, k * 3.2, -.7)); s.kvadr(p, (.34, 1.0, .8), TRUP, STROJ[2], .03); s.valec(p + n * .4, p + n * 1.3, .2, TRUP, OCEL[1], 9); s.valec(p + n * 1.2, p + n * 2.1, .14, TMA, 0x3A4147, 8); s.valec(p + n * 1.85, p + n * 2.1, .2, TRUP, OCEL[2], 9); s.valec(p + n * 2.08, p + n * 2.16, .13, UZLY, 0xFFFFFF, 8)
        for x in (VX[2] - 1.5, VX[4] - 1.5): cm_blok(s, (x + 1.5, k * 2.45, 1.45), (0, k * .2, 1), 1.25, STROJ, k)
    for p, k in (((16.0, 1.9, 4.05), 1), ((16.0, -1.9, 4.05), -1), ((-17.3, -2.0, 4.9), -1), ((VX[3], 0, 2.5), 1)): pdlc(s, p, (0, 0, 1), 1.35, STROJ, k)


# ---------- Rychlý obchodník: tanker, koule v kleci mezi malou kabinou a dvěma válečnými motory ----------

def runner(s):
    X, R = (5.45, .6, -4.25), 2.42
    s.valec((-8.0, 0, 0), (8.6, 0, 0), .6, TRUP, STROJ[2], 12)
    for i, x in enumerate(X):
        b = (LAK[0], 0xDC9A3C, LAK[0])[i]; koule(s, (x, 0, 0), R, b, n=28); obruc(s, x - .16, x + .16, R - .06, .2, STROJ[1], 28)
        for q in (-.98, .98): obruc(s, x + q * 1.0 - .05, x + q + .05, math.sqrt(R * R - q * q) - .05, .1, STROJ[0], 24)
        for j in range(8 if s.blizko else 0):                     # poledníkové svary
            a = j * math.pi / 4 + .2; pr = [Vector((x + math.cos(t) * (R + .01), math.sin(t) * math.cos(a) * (R + .01), math.sin(t) * math.sin(a) * (R + .01))) for t in [.35 + .4 * m for m in range(7)]]
            for p, w in zip(pr, pr[1:]): s.valec(p, w, .04, TRUP, STROJ[0], 4)
        s.valec((x, 0, R - .1), (x, 0, R + .32), .5, TRUP, STROJ[1], 16); s.valec((x, 0, R + .3), (x, 0, R + .5), .34, TRUP, CERVENY, 12); s.valec((x, 0, -R + .1), (x, 0, -R - .3), .45, TRUP, STROJ[1], 14)
        s.kvadr((x, R * .707 + .12, R * .707 + .12), (.6, .5, .1), TRUP, LAK[1], .02, Matrix.Rotation(-math.pi / 4, 3, 'X'))
    # klec: čtyři podélníky, obruče mezi nádržemi, lávka a potrubí na hřbetě
    for a in range(4):
        q = a * math.pi / 2 + math.pi / 4; y, z = 2.92 * math.cos(q), 2.92 * math.sin(q); s.valec((-7.9, y, z), (8.8, y, z), .2, TRUP, STROJ[1], 10)
        for x in (7.95, 3.02, -1.82, -6.75): s.kvadr((x, y, z), (.7, .56, .56), TRUP, STROJ[2], .05)
        if s.blizko:
            w = q + math.pi / 2; y2, z2 = 2.92 * math.cos(w), 2.92 * math.sin(w)
            for x0, x1 in ((7.95, 3.02), (3.02, -1.82), (-1.82, -6.75)):
                if abs(z + z2) > 1 and a != 0: s.valec((x0, y, z), (x1, y2, z2), .07, TMA, 0x7A8085, 6)
    for x in (7.95, 3.02, -1.82, -6.75): obruc(s, x - .2, x + .2, 2.7, .3, STROJ[0], 24)
    s.kvadr((.5, 0, 3.12), (16.0, .7, .08), TRUP, STROJ[1]); [zabradli(s, [(8.4, k * .34, 3.14), (-7.4, k * .34, 3.14)], .3, 1.0) for k in (-1, 1)]
    for y, b, r in ((.75, 0xB4573A, .13), (-.75, 0xD8D3C5, .13), (1.05, 0x8E9499, .09)): s.valec((-8.4, y, 3.0), (8.6, y, 3.0), r, TRUP, b, 8); [s.valec((x, y, 3.0), (x, y * .5, R + .1), r * .8, TRUP, b, 7) for x in X]
    s.valec((-6.4, 0, -3.25), (4.6, 0, -3.25), .3, TRUP, LAK[1], 12); s.valec((4.6, 0, -3.25), (7.6, 0, -3.25), .2, TRUP, STROJ[1], 10); s.valec((7.6, 0, -3.25), (8.5, 0, -3.25), .2, TRUP, CERVENY, 12, .5); [s.kvadr((x, 0, -3.05), (.4, .9, .5), TRUP, STROJ[2], .04) for x in (-6.0, -1.8, 3.0)]
    # kabina
    st = [(8.5, 2.0, 1.85, 1.85), (9.1, 2.35, 2.05, 2.05), (11.3, 2.15, 1.85, 1.95), (13.0, 1.35, .75, 1.35), (13.6, .95, .35, .95)]
    p = telo(s, st, OSM, LAK[1], 1.0, spara=.035, hloubka=.04); s.kvadr((12.35, 0, 1.24), (.9, 2.1, .1), TMA, 0x1A1E22, 0, Matrix.Rotation(.57, 3, 'Y')); s.okna((12.42, -.85, 1.28), (12.42, .85, 1.28), .36, 1, (.55, 0, .84), .5)
    s.hranol((9.3, 11.7, 2.3, 1.9), (9.5, 11.2, 1.9, 2.5), TRUP, LAK[0], .05); s.okna((11.5, -.7, 2.2), (11.5, .7, 2.2), .26, .9, (1, 0, .3), .16); s.stozar((9.8, .5, 2.5), 1.9, .3, STROJ[1], 2, .06); talir(s, (10.3, -.6, 2.45), .45, (.6, -.3, .6), LAK)
    telo(s, [(9.5, 2.36, 2.06, 2.08), (9.95, 2.32, 2.02, 2.05)], OSM, 0xDC9A3C, 9, spara=0)
    for k in (-1, 1): s.kvadr((10.7, k * 2.24, 0), (1.3, .16, 1.1), TRUP, LAK[0], .03); s.okna((11.1, k * 2.34, .22), (10.2, k * 2.34, .22), .28, .9, (0, k, 0), .16); s.kvadr((13.45, k * .55, -.55), (.3, .4, .22), OKNA, 0xFFFFFF)
    s.valec((13.5, 0, -.2), (14.0, 0, -.2), .34, TRUP, STROJ[1], 14); kryty(s, p, 46, [LAK[0], STROJ[0], STROJ[1]], .3, lambda c, n: abs(n.x) < .6)
    # záď a dva motory z torpédoborce, každý větší než kabina
    z = telo(s, [(-11.6, 1.7, 1.5, 1.6), (-10.8, 2.0, 1.95, 1.95), (-8.2, 2.1, 2.05, 2.05), (-7.5, 1.7, 1.7, 1.7)], KASNA, 0xB98A5E, 1.0, spara=.035, hloubka=.04); kryty(s, z, 50, [0xB98A5E, STROJ[0], STROJ[1]], .32, lambda c, n: abs(n.x) < .5 and abs(n.y) < .6 or c.z > 1)
    strojovna(s, (-11.75, -1.1, 0), (-11.75, 1.1, 0), (-1, 0, 0), 1.8, STROJ, 2)
    for k in (-1, 1):
        motor(s, -12.4, -5.9, k * 3.75, 0, 1.55, OCEL, 0xDC9A3C, 14); s.kvadr((-9.4, k * 2.3, 0), (3.2, 1.2, .7), TRUP, STROJ[1], .08); s.kvadr((-9.4, k * 2.3, .5), (1.4, 1.2, .4), TRUP, STROJ[2], .05); hadice(s, [(-7.9, k * .9, 1.95), (-7.6, k * 1.9, 2.1), (-8.2, k * 2.9, 1.7), (-8.6, k * 3.2, 1.45)], .13, 0x9A9488)
        plachta(s, [(-8.4, 1.5), (-10.9, 1.5), (-12.6, 3.3), (-11.7, 3.3)], k * 3.9, .3, OCEL[1], .08, .03, naklon=k * .5)
        # dvě „čerpací stanice" mezi nádržemi jsou odpalovací šachty; kryt je nadzvednutý
        for x in (3.02, -1.82):
            s.kvadr((x, k * 2.55, -.1), (1.75, 1.2, 2.5), TRUP, LAK[1], .06); s.kvadr((x, k * 2.6, -1.42), (1.2, .8, .3), TRUP, STROJ[1], .04); vrata(s, k, x, 3.12, -.1, 1.35, 1.75, STROJ)
            s.kvadr((x, k * 3.66, 1.2), (1.75, 1.15, .1), TRUP, LAK[0], .02, Matrix.Rotation(k * .35, 3, 'X')); [s.valec((x + a, k * 3.2, .6), (x + a, k * 3.95, 1.25), .045, TMA, 0xB9BDC0, 6) for a in (-.75, .75)]
        paprsek(s, (-9.9, k * 1.9, 1.75), (0, k * .75, .66), .8, STROJ); cm_blok(s, (-9.0, k * 1.0, 2.1), (0, 0, 1), .95, STROJ, k); pdlc(s, (-10.8, k * .9, 2.0), (0, 0, 1), 1.0, STROJ, k)
    pdlc(s, (8.9, 0, 2.05), (0, 0, 1), 1.0, STROJ, 1)
    prstenec_uzlu(s, 8.45, KOLO, 2.35, 2.35, 2.35, (0, 40, 90, 140, 180, 220, 270, 320), .75, STROJ, -1); prstenec_uzlu(s, -7.2, KOLO, 2.35, 2.35, 2.35, (40, 65, 115, 140, 220, 250, 290, 320), .75, STROJ, 1)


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
