"""Stavebnice lodí: základní tvary, okna, stožáry, uzly a věže. Osy viz lode.py."""
import math, random
import bmesh
from mathutils import Matrix, Vector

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
        s.meritko = 1.0  # hrubost sítě u velkých lodí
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

    def ploska(s, p, u, v, mat):
        bm = bmesh.new(); bm.faces.new([bm.verts.new(p + u * i / 2 + v * j / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        s.dej(bm, mat, 0xFFFFFF, 0, False)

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
        if not s.blizko and s.meritko > 1: s.ploska((a + b) / 2 + m * .03, b - a, d.cross(m) * v, mat); return
        if not s.blizko:
            s.kvadr((a + b) / 2, ((b - a).length, .03, v), mat, 0xFFFFFF, 0, Matrix((d, m, d.cross(m))).transposed()); return
        for i in range(n + 1):
            if s.r.random() < plno:
                if s.meritko > 1:                # velká loď má oken stovky: stačí ploška místo kvádru
                    s.ploska(a.lerp(b, i / n) + m * .03, d * krok * s.r.choice((.45, .45, .7)), d.cross(m) * v, mat); continue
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


# ---------- společné pro celou flotilu ----------

PA = [(.38, 1), (.9, .58), (1, .3), (1, -.32), (.66, -.8), (.2, -1), (-.2, -1), (-.66, -.8), (-1, -.32), (-1, .3), (-.9, .58), (-.38, 1)]   # průřez Avalonu
PI_ = [(.72, 1), (1, .74), (1, -.7), (.66, -1), (-.66, -1), (-1, -.7), (-1, .74), (-.72, 1)]                                                # průřez Impéria


def lp(k): return 'l' if k > 0 else 'p'


def hrana(s, a, b, mat, barva, zkos):
    """Těleso ze dvou stejně dlouhých mnohoúhelníků a, b (dno a víko)."""
    bm = bmesh.new(); A = [bm.verts.new(p) for p in a]; B = [bm.verts.new(p) for p in b]; n = len(A)
    bm.faces.new(A); bm.faces.new(list(reversed(B)))
    for i in range(n): bm.faces.new((A[i], B[i], B[(i + 1) % n], A[(i + 1) % n]))
    s.dej(bm, mat, barva, zkos)


def deska(s, body, z0, z1, barva, zkos=.04, uzi=1.0, mat=TRUP, k=1):
    """Půdorys (x, y) vytažený od z0 k z1; `uzi` = o kolik je víko menší. k=-1 zrcadlí na pravobok."""
    cx = sum(p[0] for p in body) / len(body); cy = sum(p[1] for p in body) / len(body)
    hrana(s, [(x, y * k, z0) for x, y in body], [(cx + (x - cx) * uzi, (cy + (y - cy) * uzi) * k, z1) for x, y in body], mat, barva, zkos)


def plachta(s, body, y, t0, barva, t1=None, zkos=.04, mat=TRUP, naklon=0.0):
    """Bokorys (x, z) o tloušťce t0 u kořene a t1 u špičky; `naklon` vychýlí špičku do strany."""
    zs = [abs(p[1]) for p in body]; mn, mx = min(zs), max(zs); t1 = t0 if t1 is None else t1
    def bod(x, z, k):
        u = (abs(z) - mn) / max(1e-6, mx - mn); return x, y + naklon * u + k * (t0 + (t1 - t0) * u) / 2, z
    hrana(s, [bod(x, z, -1) for x, z in body], [bod(x, z, 1) for x, z in body], mat, barva, zkos)


def koule(s, p, r, barva, mat=TRUP, n=20, z=1.0):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n if s.blizko else 8, v_segments=n // 2 if s.blizko else 5, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(p)) @ Matrix.Diagonal((1, 1, z, 1)), verts=bm.verts)
    s.dej(bm, mat, barva, 0, False)


def prihrada(s, a, b, sirka, barva, krok=1.0, tl=.08):
    """Příhradový nosník čtvercového průřezu od a do b."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((0, 0, 1)))
    u = (u if u.length > .1 else Vector((0, 1, 0))).normalized(); w = u.cross(d); r = sirka / 2
    rohy = [u * r + w * r, u * -r + w * r, u * -r - w * r, u * r - w * r]; n = max(2, round((b - a).length / krok))
    for q in rohy: s.valec(a + q, b + q, tl if s.blizko else tl * 1.6, TMA, barva, 6)
    if not s.blizko: s.valec(a, b, r * .55, TMA, barva, 10); return
    for i in range(n):
        p, q = a.lerp(b, i / n), a.lerp(b, (i + 1) / n)
        for j in range(4): s.valec(p + rohy[j], q + rohy[(j + 1) % 4], tl * .6, TMA, barva, 5)


def na_plasti(stanice, profil, x, uhel):
    """Bod na trupu v řezu x pod daným úhlem od levoboku a báze (podél, kolem, ven)."""
    st = sorted(stanice); a, b = st[0], st[-1]
    for p, q in zip(st, st[1:]):
        if p[0] <= x <= q[0]: a, b = p, q; break
    u = 0 if b[0] == a[0] else max(0, min(1, (x - a[0]) / (b[0] - a[0]))); w, h, d = (a[i] + (b[i] - a[i]) * u for i in (1, 2, 3))
    y, z = okraj(profil, w, h, d, uhel); y0, z0 = okraj(profil, w, h, d, uhel - .04); y1, z1 = okraj(profil, w, h, d, uhel + .04)
    t = Vector((0, y1 - y0, z1 - z0)).normalized(); n = Vector((1, 0, 0)).cross(t)
    if n.y * y + n.z * z < 0: n = -n
    return Vector((x, y, z)), Matrix((Vector((1, 0, 0)), n.cross(Vector((1, 0, 0))), n)).transposed()


def tryska(s, x, y, z, r, barva, delka=.9, r2=None, n=20):
    s.prstenec(x, y, z, r, r * .86 if r2 is None else r2, delka, TRUP, barva, n)
    s.valec((x - .1, y, z), (x - .25, y, z), r * .74, POHON, 0xFFFFFF, n); s.bod('trysky', (x - delka, y, z))
